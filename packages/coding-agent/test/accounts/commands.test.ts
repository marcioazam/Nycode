import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAssistantMessageEventStream, type Provider } from "@nycode/ai";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { accounts } from "../../src/extensions/accounts/commands.ts";
import { emptyMeta, writeAccounts } from "../../src/extensions/accounts/config.ts";
import accountsExtension from "../../src/extensions/accounts/index.ts";
import type { PoolRegistry } from "../../src/extensions/accounts/pool.ts";
import { readState } from "../../src/extensions/accounts/state.ts";
import {
	authStatusFromSets,
	createFakeExtensionApi,
	type FakeRegistryLike,
	makeAmbientOnlyProvider,
	makeAssistantMessage,
	makeBaseProvider,
	makeExtensionContext,
	makeModel,
	makeTranscriptContext,
} from "./fakes.ts";

describe("accounts/commands and extension registration", () => {
	let dir: string;
	let path: string;
	let prevAgentDir: string | undefined;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "nycode-accounts-cmd-"));
		path = join(dir, "multi-accounts.json");
		prevAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
	});

	afterEach(() => {
		if (prevAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
		else process.env.NYCODE_CODING_AGENT_DIR = prevAgentDir;
		rmSync(dir, { recursive: true, force: true });
	});

	it("default export registers the /accounts command using NYCODE_CODING_AGENT_DIR", () => {
		process.env.NYCODE_CODING_AGENT_DIR = dir;
		const harness = createFakeExtensionApi();
		accountsExtension(harness.api);
		expect(harness.commands.has("accounts")).toBe(true);
		expect(harness.commands.get("accounts")?.description).toContain("list");
	});

	it("lists no accounts on a fresh setup even with Devin loaded (no owner defaults in Core)", async () => {
		const harness = createFakeExtensionApi();
		const { provider: anthropic } = makeBaseProvider({ id: "anthropic", name: "Anthropic" });
		accounts(harness.api, [anthropic], path);
		const notes: Array<[string, string]> = [];
		const devin = { getModels: () => [makeModel("devin", "swe")] } as unknown as Provider;
		const ctx = makeExtensionContext(
			{
				getProvider: (id: string) => (id === "devin" ? devin : id === "anthropic" ? anthropic : undefined),
				getProviderAuthStatus: authStatusFromSets(new Set()),
			},
			notes,
		);
		await harness.commands.get("accounts")!.handler("list", ctx);
		expect(notes[0]?.[1]).toMatch(/^Nenhuma conta extra/);
	});

	it("handles load, session_start, /accounts add|remove|list|rename|enable|disable|pool and refusals (AC1, AC3)", async () => {
		writeAccounts(
			path,
			{
				anthropic: ["anthropic2"],
				"antigravity-acp": ["antigravity-acp2"],
				"some-ext": ["some-ext2"],
				devin: ["devin2", "devin3"],
			},
			emptyMeta(),
		);

		const devinLive = new Set(["devin", "devin2", "devin3"]);
		const harness = createFakeExtensionApi((_name, data) => {
			const payload = data as { action: string; id: string };
			if (payload.action === "add") devinLive.add(payload.id);
			else devinLive.delete(payload.id);
		});

		const { provider: anthropic } = makeBaseProvider({ id: "anthropic", name: "Anthropic" });
		const bedrock = makeAmbientOnlyProvider("amazon-bedrock", "Bedrock");
		accounts(harness.api, [anthropic, bedrock], path);

		expect([...harness.regs.keys()]).toEqual(["anthropic2"]);
		expect(harness.emitted).toEqual([]);

		const notes: Array<[string, string]> = [];
		const stored = new Set(["anthropic2"]);
		const devinProvider = { getModels: () => [makeModel("devin", "swe")] } as unknown as Provider;
		const live: FakeRegistryLike = {
			getProvider: (id: string) =>
				id === "anthropic" ? anthropic : devinLive.has(id) ? devinProvider : harness.regs.get(id),
			getProviderAuthStatus: authStatusFromSets(stored),
		};
		const uiCtx = makeExtensionContext(live, notes);

		harness.regs.clear();
		harness.triggerSessionStart(uiCtx);
		expect([...harness.regs.keys()]).toEqual(["anthropic2"]);
		expect(notes).toHaveLength(1);
		expect(notes[0]?.[1]).toMatch(/some-ext.*não é um provider de login do Core/);

		const command = harness.commands.get("accounts")!;
		const run = async (args: string): Promise<[string, string]> => {
			notes.length = 0;
			await command.handler(args, uiCtx);
			return notes[0]!;
		};
		const file = () => JSON.parse(readFileSync(path, "utf-8"));

		// AC1: /accounts add anthropic
		expect((await run("add anthropic"))[0]).toBe("info");
		expect(harness.regs.has("anthropic3")).toBe(true);
		expect(file().anthropic).toEqual(["anthropic2", "anthropic3"]);

		// Devin: edits file and emits multi-accounts:changed without registering locally
		expect((await run("add devin"))[1]).toMatch(/Conta devin4 criada[\s\S]*\/model devin4\/swe/);
		expect(harness.emitted).toEqual([["multi-accounts:changed", { action: "add", base: "devin", id: "devin4" }]]);
		expect(file().devin).toEqual(["devin2", "devin3", "devin4"]);
		expect(harness.regs.has("devin4")).toBe(false);
		expect((await run(""))[1]).toMatch(
			/devin: devin \(principal, sem login\), devin2 \(sem login\), devin3 \(sem login\), devin4/,
		);

		stored.add("devin3");
		expect((await run("remove devin3"))[1]).toMatch(/Rode \/logout devin3/);
		expect((await run("remove devin2"))[0]).toBe("info");
		expect((await run("remove devin4"))[0]).toBe("info");
		expect(harness.emitted.slice(1).map((e) => (e[1] as { id: string }).id)).toEqual(["devin2", "devin4"]);
		expect([...devinLive]).toEqual(["devin", "devin3"]);
		expect(file().devin).toEqual(["devin3"]);

		stored.delete("devin3");
		await run("remove devin3");
		expect(file().devin).toEqual([]); // empty list kept, not reset to default pair
		await run("add devin");
		expect(file().devin).toEqual(["devin2"]);
		stored.add("devin3");
		await run("add devin");
		expect(file().devin).toEqual(["devin2", "devin3"]);
		expect(command.getArgumentCompletions?.("remove d")?.some((i) => i.value === "remove devin3")).toBe(true);

		// antigravity-acp: external base announces via event
		expect((await run("add antigravity-acp"))[1]).toMatch(/Conta antigravity-acp3 criada/);
		expect(harness.emitted.at(-1)).toEqual([
			"multi-accounts:changed",
			{ action: "add", base: "antigravity-acp", id: "antigravity-acp3" },
		]);
		expect(harness.regs.has("antigravity-acp3")).toBe(false);
		expect((await run("remove antigravity-acp3"))[0]).toBe("info");
		expect(harness.emitted.at(-1)).toEqual([
			"multi-accounts:changed",
			{ action: "remove", base: "antigravity-acp", id: "antigravity-acp3" },
		]);
		expect(file()["antigravity-acp"]).toEqual(["antigravity-acp2"]);

		// Refusals and basic removal/listing
		expect((await run("add amazon-bedrock"))[1]).toMatch(/não tem \/login/);
		expect((await run("add nope"))[1]).toMatch(/não é um provider de login/);
		expect((await run("remove anthropic2"))[1]).toMatch(/Rode \/logout anthropic2/);
		expect(harness.regs.has("anthropic2")).toBe(true);
		expect(await run("remove anthropic3")).toEqual(["info", "Conta anthropic3 removida."]);
		expect(harness.regs.has("anthropic3")).toBe(false);
		expect((await run(""))[1]).toMatch(/anthropic2 \(conectada\)/);
		expect((await run("bogus x y"))[1]).toMatch(/^Uso:/);

		// Labels, rename, enable/disable, and pool on/off (AC3)
		expect((await run("add anthropic pessoal"))[1]).toMatch(/^Conta anthropic3 \[pessoal\] criada/);
		expect(file().$meta.labels).toEqual({ anthropic3: "pessoal" });
		expect((await run("add anthropic pessoal"))[1]).toMatch(/já nomeia anthropic3/);
		expect(file().anthropic).toEqual(["anthropic2", "anthropic3"]);

		expect((await run("rename anthropic2 trabalho"))[1]).toMatch(/anthropic2 agora se chama trabalho/);
		expect((await run("rename anthropic principal"))[1]).toMatch(/anthropic agora se chama principal/);
		expect((await run("rename trabalho pessoal"))[1]).toMatch(/já nomeia anthropic3/);

		expect((await run("disable pessoal"))[1]).toMatch(/anthropic3 desativada/);
		expect(file().$meta.disabled).toEqual(["anthropic3"]);
		expect((await run(""))[1]).toMatch(/anthropic3 \[pessoal\] \(sem login, desativada\)/);
		expect((await run(""))[1]).toMatch(/anthropic \[principal\] \(principal, sem login\)/);
		expect(command.getArgumentCompletions?.("enable ")?.some((i) => i.value === "enable anthropic3")).toBe(true);
		expect((await run("enable anthropic3"))[1]).toMatch(/anthropic3 ativada/);
		expect(file().$meta.disabled).toBeUndefined();

		// AC3: pool on without --aceito-tos warns and writes nothing
		expect((await run("pool on anthropic"))[1]).toMatch(/^Aviso: juntar contas[\s\S]*--aceito-tos/);
		expect(file().$meta.pools).toBeUndefined();
		expect(harness.regs.has("anthropic-pool")).toBe(false);

		expect((await run("pool on anthropic --aceito-tos"))[1]).toMatch(/Pool anthropic-pool ligado/);
		expect(file().$meta.pools).toEqual(["anthropic"]);
		expect(harness.regs.has("anthropic-pool")).toBe(true);
		expect((await run(""))[1]).toMatch(/pool anthropic-pool ligado/);
		expect((await run("pool on devin --aceito-tos"))[1]).toMatch(/só para providers de login do Core/);
		expect((await run("pool off anthropic"))[1]).toMatch(/desligado/);
		expect(file().$meta.pools).toBeUndefined();
		expect(harness.regs.has("anthropic-pool")).toBe(false);

		expect((await run("remove anthropic"))[1]).toMatch(/conta principal/);
		expect((await run("remove nada"))[1]).toMatch(/não é uma conta/);
		expect(await run("remove pessoal")).toEqual(["info", "Conta anthropic3 removida."]);
		expect(file().$meta.labels).toEqual({ anthropic: "principal", anthropic2: "trabalho" });
		expect((await run("rename trabalho -"))[1]).toMatch(/anthropic2 ficou sem nome/);

		await run("rename anthropic2 dup");
		expect((await run("rename devin3 dup"))[1]).toMatch(/devin3 agora se chama dup/);
		expect((await run("disable dup"))[1]).toMatch(/dup nomeia várias contas \(anthropic2, devin3\); use o id/);
		expect((await run("rename anthropic2 devin2"))[1]).toMatch(/"devin2" parece um id de conta/);
		expect((await run("add anthropic -"))[1]).toMatch(/"-" parece um id de conta/);

		// Malformed file is never rewritten
		writeFileSync(path, JSON.stringify({ anthropic: ["anthropic2"], broken: 1 }));
		expect((await run("add anthropic"))[1]).toMatch(/^Corrija/);
		expect(file().broken).toBe(1);

		expect(command.getArgumentCompletions?.("add a")?.map((i) => i.value)).toEqual([
			"add anthropic",
			"add antigravity-acp",
		]);
	});

	it("wires pool provider from config file, excluding disabled accounts and storing state next to config (AC6)", async () => {
		writeAccounts(
			path,
			{ anthropic: ["anthropic2", "anthropic3"] },
			{ labels: {}, disabled: ["anthropic2"], pools: ["anthropic"] },
		);

		const harness = createFakeExtensionApi();
		const { provider: anthropic } = makeBaseProvider({ id: "anthropic", name: "Anthropic" });
		const bedrock = makeAmbientOnlyProvider("amazon-bedrock", "Bedrock");
		accounts(harness.api, [anthropic, bedrock], path);
		expect(harness.regs.has("anthropic-pool")).toBe(true);

		const ready = new Set(["anthropic", "anthropic2", "anthropic3"]);
		const calledIds: string[] = [];
		const poolRegistry: FakeRegistryLike & PoolRegistry = {
			getProvider: (id: string) => (id === "anthropic" ? anthropic : harness.regs.get(id)),
			getProviderAuthStatus: authStatusFromSets(ready),
			streamSimple: (model, _context, options) => {
				const id = model.provider;
				calledIds.push(id);
				const s = createAssistantMessageEventStream();
				const msg = makeAssistantMessage(id, model.id);
				queueMicrotask(async () => {
					s.push({ type: "start", partial: msg });
					await options?.onResponse?.({ status: 429, headers: { "retry-after": "120" } }, model);
					s.push({
						type: "error",
						reason: "error",
						error: makeAssistantMessage(id, model.id, {
							stopReason: "error",
							errorMessage: "429 This request would exceed your account's rate limit",
						}),
					});
				});
				return s;
			},
			stream: () => createAssistantMessageEventStream(),
		};

		const notes: Array<[string, string]> = [];
		harness.triggerSessionStart(makeExtensionContext(poolRegistry, notes));

		const wired = harness.regs
			.get("anthropic-pool")!
			.streamSimple(makeModel("anthropic-pool", "m1"), makeTranscriptContext(), { sessionId: "w" });
		await wired.result();

		expect(calledIds).toEqual(["anthropic", "anthropic3"]); // anthropic2 is disabled
		expect(readState(join(dir, "multi-accounts-state.json"), Date.now()).cooldowns.anthropic).toBeDefined();
	});

	it("prefers exact id over label match in account() and refuses future account/pool ids in idLike()", async () => {
		writeAccounts(
			path,
			{ anthropic: ["anthropic2"], devin: ["devin2"] },
			{ labels: { anthropic2: "devin2" }, disabled: [], pools: [] },
		);

		const harness = createFakeExtensionApi();
		const { provider: anthropic } = makeBaseProvider({ id: "anthropic", name: "Anthropic" });
		const { provider: openai } = makeBaseProvider({ id: "openai", name: "OpenAI" });
		const bedrock = makeAmbientOnlyProvider("amazon-bedrock", "Bedrock");
		accounts(harness.api, [anthropic, openai, bedrock], path);

		const notes: Array<[string, string]> = [];
		const ctx = makeExtensionContext(
			{
				getProvider: (id: string) =>
					id === "anthropic" ? anthropic : id === "openai" ? openai : harness.regs.get(id),
				getProviderAuthStatus: authStatusFromSets(new Set()),
			},
			notes,
		);
		const command = harness.commands.get("accounts")!;
		const run = async (args: string): Promise<[string, string]> => {
			notes.length = 0;
			await command.handler(args, ctx);
			return notes[0]!;
		};

		// Exact id match wins over anthropic2's label "devin2"
		expect(await run("disable devin2")).toEqual([
			"info",
			"devin2 desativada: fora do pool e dos subagentes (ainda usável como /model devin2/…).",
		]);
		expect(JSON.parse(readFileSync(path, "utf-8")).$meta.disabled).toEqual(["devin2"]);

		// idLike refuses <knownBase><n> and <knownBase>-pool for all byId + EXTERNAL bases
		expect((await run("rename anthropic2 openai9"))[1]).toMatch(/"openai9" parece um id de conta/);
		expect((await run("rename anthropic2 devin9"))[1]).toMatch(/"devin9" parece um id de conta/);
		expect((await run("rename anthropic2 amazon-bedrock2"))[1]).toMatch(/"amazon-bedrock2" parece um id de conta/);
		expect((await run("rename anthropic2 anthropic-pool"))[1]).toMatch(/"anthropic-pool" parece um id de conta/);
		expect((await run("rename anthropic2 openai-pool"))[1]).toMatch(/"openai-pool" parece um id de conta/);
		expect((await run("rename anthropic2 devin-pool"))[1]).toMatch(/"devin-pool" parece um id de conta/);
		expect((await run("add anthropic antigravity-acp-pool"))[1]).toMatch(
			/"antigravity-acp-pool" parece um id de conta/,
		);
	});

	it("keeps bases referenced only in $meta visible in list, addressable, and in autocomplete after removing last extra", async () => {
		writeAccounts(
			path,
			{ anthropic: ["anthropic2"] },
			{ labels: { anthropic: "principal" }, disabled: ["anthropic"], pools: ["anthropic"] },
		);

		const harness = createFakeExtensionApi();
		const { provider: anthropic } = makeBaseProvider({ id: "anthropic", name: "Anthropic" });
		const { provider: openai } = makeBaseProvider({ id: "openai", name: "OpenAI" });
		const bedrock = makeAmbientOnlyProvider("amazon-bedrock", "Bedrock");
		accounts(harness.api, [anthropic, openai, bedrock], path);

		const notes: Array<[string, string]> = [];
		const ctx = makeExtensionContext(
			{
				getProvider: (id: string) =>
					id === "anthropic" ? anthropic : id === "openai" ? openai : harness.regs.get(id),
				getProviderAuthStatus: authStatusFromSets(new Set()),
			},
			notes,
		);
		const command = harness.commands.get("accounts")!;
		const run = async (args: string): Promise<[string, string]> => {
			notes.length = 0;
			await command.handler(args, ctx);
			return notes[0]!;
		};

		// Remove the last extra account -> cfg no longer has "anthropic", but $meta retains pool, disabled, label
		expect(await run("remove anthropic2")).toEqual(["info", "Conta anthropic2 removida."]);
		expect(JSON.parse(readFileSync(path, "utf-8")).anthropic).toBeUndefined();

		// Visible in /accounts list
		expect((await run("list"))[1]).toBe(
			"anthropic: anthropic [principal] (principal, sem login, desativada) · pool anthropic-pool ligado",
		);

		// Present in autocomplete
		expect(command.getArgumentCompletions?.("enable ")?.map((i) => i.value)).toContain("enable anthropic");
		expect(command.getArgumentCompletions?.("rename ")?.map((i) => i.value)).toContain("rename anthropic");
		expect(command.getArgumentCompletions?.("pool off ")?.map((i) => i.value)).toContain("pool off anthropic");

		// Addressable by enable and rename (both by label and by id)
		expect(await run("enable principal")).toEqual(["info", "anthropic ativada."]);
		expect(await run("rename principal main")).toEqual(["info", "anthropic agora se chama main."]);
		expect(await run("rename main -")).toEqual(["info", "anthropic ficou sem nome."]);

		// Pool alone still keeps anthropic visible and in pool off completions
		expect((await run("list"))[1]).toBe("anthropic: anthropic (principal, sem login) · pool anthropic-pool ligado");
		expect(command.getArgumentCompletions?.("pool off ")?.map((i) => i.value)).toContain("pool off anthropic");

		// Invalid/non-login bases in $meta are not surfaced
		writeAccounts(
			path,
			{},
			{ labels: { openai: "work", "amazon-bedrock": "bad" }, disabled: ["some-ext"], pools: [] },
		);
		expect((await run("list"))[1]).toBe("openai: openai [work] (principal, sem login)");
		expect(command.getArgumentCompletions?.("rename ")?.map((i) => i.value)).toEqual(["rename openai"]);
	});
});
