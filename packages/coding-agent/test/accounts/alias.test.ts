import { createAssistantMessageEventStream, type Provider, type ProviderAuthInteraction } from "@nycode/ai";
import { afterEach, describe, expect, it } from "vitest";
import { accountNumber, aliasProvider, canLogin, OTHER_ACCOUNT } from "../../src/extensions/accounts/alias.ts";
import {
	makeAmbientOnlyProvider,
	makeAssistantMessage,
	makeAuthContext,
	makeBaseProvider,
	makeModel,
	makeTranscriptContext,
} from "./fakes.ts";

describe("accounts/alias", () => {
	const prevAmbient = process.env.MULTI_ACCOUNTS_CHECK_AMBIENT;

	afterEach(() => {
		if (prevAmbient === undefined) delete process.env.MULTI_ACCOUNTS_CHECK_AMBIENT;
		else process.env.MULTI_ACCOUNTS_CHECK_AMBIENT = prevAmbient;
	});

	it("validates accountNumber and canLogin", () => {
		const { provider: base } = makeBaseProvider();
		expect(accountNumber("anthropic", "anthropic2")).toBe(2);
		expect(accountNumber("anthropic", "anthropic1")).toBeUndefined();
		expect(accountNumber("anthropic", "anthropic02")).toBeUndefined();
		expect(accountNumber("anthropic", "anthropicx")).toBeUndefined();

		expect(canLogin(base)).toBe(true);
		expect(canLogin(makeAmbientOnlyProvider("ambient", "Ambient"))).toBe(false);
		expect(canLogin(undefined)).toBe(false);
		expect(() => aliasProvider(base, "other2", () => base)).toThrow(/not an account id/);
	});

	it("builds alias metadata, memoized non-virtual models, and delegates filterModels", () => {
		const { provider: base, models, seen } = makeBaseProvider();
		const alias = aliasProvider(base, "base2", () => base);

		expect(alias.id).toBe("base2");
		expect(alias.name).toBe("Base #2");
		expect(alias.auth.oauth?.name).toBe("Base account #2");
		expect(alias.auth.oauth?.isSubscription).toBe(true);
		expect(alias.auth.apiKey?.name).toBe("Base key #2");

		const aliasModels = alias.getModels();
		expect(aliasModels).toHaveLength(1);
		expect(aliasModels[0]?.id).toBe("m1");
		expect(aliasModels[0]?.provider).toBe("base2");
		expect(alias.getModels()).toBe(aliasModels);
		expect(models[0]?.provider).toBe("base");

		const filtered = alias.filterModels!(aliasModels, { type: "oauth", access: "A", refresh: "R", expires: 1 });
		expect(filtered).toHaveLength(1);
		expect(filtered[0]?.provider).toBe("base2");
		expect(seen.filterProvider).toBe("base");
	});

	it("isolates API key auth from ambient env and files, and delegates OAuth", async () => {
		const { provider: base, seen } = makeBaseProvider();
		const alias = aliasProvider(base, "base2", () => base);
		const ctx = makeAuthContext({ BASE_KEY: "AMBIENT" }, true);
		const signal = new AbortController().signal;

		process.env.MULTI_ACCOUNTS_CHECK_AMBIENT = "DIRECT";
		expect(await alias.auth.apiKey!.resolve({ ctx, credential: undefined, signal })).toBeUndefined();
		expect(await alias.auth.apiKey!.check!({ ctx, credential: undefined, signal })).toBeUndefined();
		expect(await alias.auth.apiKey!.resolve({ ctx, credential: { type: "api_key", key: "K2" }, signal })).toEqual({
			auth: { apiKey: "K2" },
			source: "stored",
		});
		expect(
			await alias.auth.apiKey!.resolve({ ctx, credential: { type: "api_key", env: {} }, signal }),
		).toBeUndefined();
		expect(
			await alias.auth.apiKey!.resolve({ ctx, credential: { type: "api_key", key: "" }, signal }),
		).toBeUndefined();

		let observedEnv: { BASE_KEY: string | undefined; REGION: string | undefined; file: boolean } | undefined;
		const probe: Provider = {
			...base,
			auth: {
				apiKey: {
					name: "probe",
					login: async () => ({ type: "api_key", key: "K5" }),
					resolve: async ({ ctx: c, credential }) => {
						observedEnv = {
							BASE_KEY: await c.env("BASE_KEY"),
							REGION: await c.env("REGION"),
							file: await c.fileExists("/x"),
						};
						return { auth: { apiKey: credential?.key ?? "" }, source: "stored" };
					},
				},
			},
		};
		await aliasProvider(probe, "base5", () => probe).auth.apiKey!.resolve({
			ctx,
			credential: { type: "api_key", key: "K5", env: { REGION: "eu" } },
			signal,
		});
		expect(observedEnv).toEqual({ BASE_KEY: undefined, REGION: "eu", file: false });

		expect(await alias.auth.apiKey!.check!({ ctx, credential: { type: "api_key", key: "K2" }, signal })).toEqual({
			type: "api_key",
			source: "stored",
		});

		const interaction = { signal } as unknown as ProviderAuthInteraction;
		const cred = await alias.auth.oauth!.login(interaction, { agentName: "x" });
		expect(seen.loginOptions).toEqual({ agentName: "x" });
		expect((await alias.auth.oauth!.refresh(cred, signal)).access).toBe("A2");
		expect(await alias.auth.oauth!.toAuth(cred)).toEqual({ apiKey: "A" });
	});

	it("rewrites stream history per account, tags outputs as alias, and leaves caller context untouched", async () => {
		const { provider: base, seen } = makeBaseProvider();
		const alias = aliasProvider(base, "base2", () => base);

		const history = makeTranscriptContext([
			makeAssistantMessage("base2"),
			makeAssistantMessage("base"),
			makeAssistantMessage("base3"),
			{ role: "user", content: "hi", timestamp: 0 },
		]);

		const out = alias.streamSimple(makeModel("base2", "m1"), history, { apiKey: "K2" });
		const tags: string[] = [];
		for await (const event of out) {
			const message = event.type === "done" ? event.message : event.type === "error" ? event.error : event.partial;
			tags.push(message.provider);
		}
		const final = await out.result();

		expect(seen.model?.provider).toBe("base");
		expect(seen.context?.messages.map((m) => (m.role === "assistant" ? m.provider : undefined))).toEqual([
			"base",
			`base${OTHER_ACCOUNT}`,
			"base3",
			undefined,
		]);
		expect(history.messages[0]?.role === "assistant" ? history.messages[0].provider : undefined).toBe("base2");
		expect(seen.options?.apiKey).toBe("K2");
		expect(tags).toEqual(["base2", "base2"]);
		expect(final.provider).toBe("base2");
		expect(out.constructor).toBe(createAssistantMessageEventStream().constructor);
	});

	it("fails loudly when the base provider is no longer loaded", () => {
		const { provider: base } = makeBaseProvider();
		const gone = aliasProvider(base, "base4", () => {
			throw new Error("multi-accounts: provider base is not loaded");
		});
		expect(() => gone.getModels()).toThrow(/not loaded/);
	});

	it("rejects env-only or empty-key apiKey.login credentials and allows explicit keys", async () => {
		const signal = new AbortController().signal;
		const interaction = { signal } as unknown as ProviderAuthInteraction;
		const { provider: base } = makeBaseProvider({ id: "amazon-bedrock", name: "Bedrock" });

		const envOnlyBase: Provider = {
			...base,
			auth: {
				apiKey: {
					name: "Bedrock",
					login: async () => ({ type: "api_key", env: { AWS_PROFILE: "work" } }),
					resolve: async () => undefined,
				},
			},
		};
		const envAlias = aliasProvider(envOnlyBase, "amazon-bedrock2", () => envOnlyBase);
		await expect(envAlias.auth.apiKey!.login!(interaction)).rejects.toThrow(
			"amazon-bedrock2: contas extras precisam de uma chave explícita; perfis e cadeias de credencial do ambiente não são isolados por conta",
		);

		const emptyKeyBase: Provider = {
			...base,
			auth: {
				apiKey: {
					name: "Bedrock",
					login: async () => ({ type: "api_key", key: "" }),
					resolve: async () => undefined,
				},
			},
		};
		const emptyAlias = aliasProvider(emptyKeyBase, "amazon-bedrock3", () => emptyKeyBase);
		await expect(emptyAlias.auth.apiKey!.login!(interaction)).rejects.toThrow(
			"amazon-bedrock3: contas extras precisam de uma chave explícita; perfis e cadeias de credencial do ambiente não são isolados por conta",
		);

		const explicitKeyBase: Provider = {
			...base,
			auth: {
				apiKey: {
					name: "Bedrock",
					login: async () => ({ type: "api_key", key: "K-explicit", env: { AWS_REGION: "us-east-1" } }),
					resolve: async () => undefined,
				},
			},
		};
		const explicitAlias = aliasProvider(explicitKeyBase, "amazon-bedrock4", () => explicitKeyBase);
		await expect(explicitAlias.auth.apiKey!.login!(interaction)).resolves.toEqual({
			type: "api_key",
			key: "K-explicit",
			env: { AWS_REGION: "us-east-1" },
		});
	});
});
