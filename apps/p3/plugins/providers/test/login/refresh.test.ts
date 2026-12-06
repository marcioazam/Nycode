// A refresh of a login's credential in the logins' store (`store.ts`): it keeps the token its provider rotated
// whatever ends meanwhile (its caller, the store's object in a reload) and is written over the credential it read
// only (a replacement, a removal and a new login meanwhile win); one refresh at a time across a reload, a clock set
// forward too, a refresh still running never taken over (its waiter fails), a lease of a process that is gone holding
// nothing; a rotation is stored when its account's models cannot be told, and cut over a catalog stored while it ran,
// also when its caller went away, nothing of the provider's error logged; a failed refresh refuses the login for a
// while (a request that waited for it too), then one request tries again, and a success clears it; a failed
// derivation of an unexpired token refuses nothing (Astra's and Opus's reproductions, rounds 1 to 4). Storing a
// credential and the store's statements are `store.test.ts`'s.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type Credential, BACKGROUND_CONTEXT as context, defineFacet, LoginProviders, withCancel } from "@nycode/p3/v1";
import { fauxProvider } from "@nycode/p3/v1/server";
import { eventually } from "../../../../test/until.ts";
import { cutting, gated, OLD, oauthProvider, served, valid } from "./store-fixture.ts";

describe("credentials while a refresh runs", () => {
	it("a replacement during a refresh wins over the refresh's result", async (t) => {
		const { entered, release, plugin } = gated();
		const store = await (await served(t, [plugin])).store();
		await store.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const first = store.authorize({ thing: "t" }, context);
		await entered.promise;
		const replaced = store.replace({ thing: "t", provider: "gated", credential: valid("newer-login") }, context);
		release.resolve();
		await Promise.all([first, replaced]);
		assert.equal((await store.authorize({ thing: "t" }, context)).auth.apiKey, "newer-login");
	});

	it("a refresh refused after a replacement does not refuse the newer credential", async (t) => {
		const { entered, release, plugin } = gated(true);
		const store = await (await served(t, [plugin])).store();
		await store.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const first = store.authorize({ thing: "t" }, context).catch(() => undefined);
		await entered.promise;
		await store.replace({ thing: "t", provider: "gated", credential: valid("newer-login") }, context);
		release.resolve();
		await first;
		assert.equal((await store.authorize({ thing: "t" }, context)).auth.apiKey, "newer-login");
	});

	it("a removal and a new login of the same id during a refresh win over its result", async (t) => {
		const { entered, release, plugin } = gated();
		const store = await (await served(t, [plugin])).store();
		await store.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const first = store.authorize({ thing: "t" }, context).catch(() => undefined);
		await entered.promise;
		await store.remove({ thing: "t" }, context);
		await store.create({ thing: "t", provider: "gated", credential: valid("newer") }, context);
		release.resolve();
		await first;
		assert.equal((await store.authorize({ thing: "t" }, context)).auth.apiKey, "newer");
	});

	it("a refresh whose caller went away keeps the token its provider rotated", async (t) => {
		const { entered, release, plugin } = gated();
		const store = await (await served(t, [plugin])).store();
		await store.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const caller = withCancel(context);
		const first = store.authorize({ thing: "t" }, caller.context).catch(() => undefined);
		await entered.promise;
		caller.cancel(new Error("the caller went away"));
		release.resolve();
		await first;
		assert.equal((await store.authorize({ thing: "t" }, context)).auth.apiKey, "rotated");
	});
});

describe("a rotation", () => {
	it("keeps its cut over a catalog stored meanwhile when its caller went away (Astra, catalog round 2)", async (t) => {
		const { entered, release, plugin } = cutting();
		const host = await served(t, [plugin]);
		const store = await host.store();
		await store.create({ thing: "t", provider: "cutting", credential: OLD }, context);
		const caller = withCancel(context);
		const first = store.authorize({ thing: "t" }, caller.context).catch(() => undefined);
		await entered.promise;
		const catalogs = await host.catalogs();
		const shipped = fauxProvider({
			provider: "cutting",
			api: "cutting",
			models: [{ id: "m" }],
		}).provider.getModels()[0]!;
		const models = [{ ...shipped, id: "new" }];
		await catalogs.write(
			{ provider: "cutting", entry: { models, lastModified: Date.now() }, at: Date.now() },
			context,
		);
		await store.recut({ provider: "cutting" }, context);
		caller.cancel(new Error("left"));
		release.resolve();
		await first;
		// The rotation and its cut are written after the caller left, under a context of their own.
		const row = await eventually(
			async () => ({ stored: host.stored("t"), credential: await host.credential("t") }),
			(found) => found.credential.access === "rotated" && found.stored.models === '["m","new"]',
		);
		assert.deepEqual(JSON.parse(String(row.stored.models)), ["m", "new"]);
	});

	it("is cut over the catalog stored while its refresh ran (Astra, round 1 of the catalog)", async (t) => {
		const { entered, release, plugin } = cutting();
		const host = await served(t, [plugin]);
		const store = await host.store();
		await store.create({ thing: "t", provider: "cutting", credential: OLD }, context);
		const first = store.authorize({ thing: "t" }, context);
		await entered.promise;
		// A new catalog of the type, stored and recut as its run does, while the refresh holds the old credential.
		const catalogs = await host.catalogs();
		const shipped = fauxProvider({
			provider: "cutting",
			api: "cutting",
			models: [{ id: "m" }],
		}).provider.getModels()[0]!;
		const models = [
			{ ...shipped, id: "new" },
			{ ...shipped, id: "drop-new" },
		];
		await catalogs.write(
			{ provider: "cutting", entry: { models, lastModified: Date.now() }, at: Date.now() },
			context,
		);
		await store.recut({ provider: "cutting" }, context);
		release.resolve();
		assert.equal((await first).auth.apiKey, "rotated");
		const [row] = (await store.logins.one.page({ thing: "t" }, 1, context)).items;
		assert.deepEqual(row?.models, ["m", "new"]);
	});

	it("is stored, its lease released, when its provider cannot tell the account's models (Astra)", async (t) => {
		const base = fauxProvider({ provider: "unlisted", api: "unlisted", models: [{ id: "m" }] }).provider;
		const unlisted = {
			name: "unlisted",
			facet: defineFacet((_host, self) =>
				self.contribute(LoginProviders, [
					{
						...base,
						filterModels: (models, credential) => {
							if (credential?.type === "oauth" && credential.access === "fresh")
								throw new Error("no account list");
							return models;
						},
						auth: {
							oauth: {
								name: "unlisted",
								login: async () => {
									throw new Error("no sign-in");
								},
								refresh: async (credential) => ({
									...credential,
									access: "fresh",
									refresh: "fresh",
									expires: Date.now() + 3_600_000,
								}),
								toAuth: async (credential) => ({ apiKey: credential.access }),
							},
						},
					},
				]),
			),
		};
		const host = await served(t, [unlisted]);
		const store = await host.store();
		await store.create({ thing: "t", provider: "unlisted", credential: OLD }, context);
		assert.equal((await store.authorize({ thing: "t" }, context)).auth.apiKey, "fresh");
		const row = host.stored("t");
		assert.equal((await host.credential("t")).refresh, "fresh");
		assert.equal(row.holder, "");
		// The models known before stay.
		assert.deepEqual(JSON.parse(String(row.models)), ["m"]);
	});

	it("is stored, nothing of its error logged, when the error's name is private or throws (Astra)", async (t) => {
		const base = fauxProvider({ provider: "named", api: "named", models: [{ id: "m" }] }).provider;
		let throws = false;
		const named = {
			name: "named",
			facet: defineFacet((_host, self) =>
				self.contribute(LoginProviders, [
					{
						...base,
						filterModels: (models, credential) => {
							if (credential?.type !== "oauth" || credential.access !== "fresh") return models;
							const error = new Error("listing failed");
							Object.defineProperty(error, "name", {
								get: () => {
									if (throws) throw new Error("no name");
									return "PRIVATE-MARKER";
								},
							});
							throw error;
						},
						auth: {
							oauth: {
								name: "named",
								login: async () => {
									throw new Error("no sign-in");
								},
								refresh: async (credential) => ({
									...credential,
									access: "fresh",
									refresh: "fresh",
									expires: Date.now() + 3_600_000,
								}),
								toAuth: async (credential) => ({ apiKey: credential.access }),
							},
						},
					},
				]),
			),
		};
		const host = await served(t, [named]);
		const store = await host.store();
		const lines: string[] = [];
		const log = console.error;
		console.error = (...args: unknown[]) => lines.push(args.join(" "));
		try {
			for (const thing of ["private", "throwing"]) {
				throws = thing === "throwing";
				await store.create({ thing, provider: "named", credential: OLD }, context);
				assert.equal((await store.authorize({ thing }, context)).auth.apiKey, "fresh");
				assert.equal((await host.credential(thing)).refresh, "fresh");
			}
		} finally {
			console.error = log;
		}
		assert.ok(!lines.join("\n").includes("PRIVATE-MARKER"), lines.join("\n"));
	});
});

describe("a reload while a refresh runs", () => {
	it("keeps the rotation that finishes while the reload drains the old store (Astra)", async (t) => {
		const { entered, release, plugin } = gated();
		const host = await served(t, [plugin]);
		await (await host.store()).create({ thing: "t", provider: "gated", credential: OLD }, context);
		const first = (await host.store()).authorize({ thing: "t" }, context).catch(() => undefined);
		await entered.promise;
		const reload = host.reload();
		await new Promise((resolve) => setImmediate(resolve));
		release.resolve();
		await Promise.all([first, reload]);
		assert.equal((await (await host.store()).authorize({ thing: "t" }, context)).auth.apiKey, "rotated");
	});

	it("keeps the rotation that finishes after the reload returned (Astra)", async (t) => {
		const { entered, release, plugin } = gated();
		const host = await served(t, [plugin]);
		await (await host.store()).create({ thing: "t", provider: "gated", credential: OLD }, context);
		const first = (await host.store()).authorize({ thing: "t" }, context).catch(() => undefined);
		await entered.promise;
		await host.reload();
		release.resolve();
		await first;
		assert.equal((await (await host.store()).authorize({ thing: "t" }, context)).auth.apiKey, "rotated");
	});

	it("lets the next object's request wait for the older one's refresh, not refresh the used token (Opus)", async (t) => {
		const { entered, release, plugin } = gated();
		const host = await served(t, [plugin]);
		const older = await host.store();
		await older.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const first = older.authorize({ thing: "t" }, context).catch(() => undefined);
		await entered.promise;
		await host.reload();
		const next = (await host.store()).authorize({ thing: "t" }, context);
		release.resolve();
		await first;
		assert.equal((await next).auth.apiKey, "rotated");
	});

	it("lets the next object, live once the reload cut the older call, wait for that call's refresh", async (t) => {
		const { entered, release, plugin } = gated();
		const host = await served(t, [plugin]);
		const older = await host.store();
		await older.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const first = older.authorize({ thing: "t" }, context).catch(() => undefined);
		await entered.promise;
		await host.reload();
		// The next object goes live once the reload stopped waiting for the older call (5 s); the refresh runs on.
		await new Promise((resolve) => setTimeout(resolve, 5_500));
		const next = (await host.store()).authorize({ thing: "t" }, context);
		await new Promise((resolve) => setTimeout(resolve, 200));
		release.resolve();
		await first;
		assert.equal((await next).auth.apiKey, "rotated");
	});

	it("lets a refresh of an older credential that failed refuse nothing the rotation wrote", async (t) => {
		// Each refresh waits for its own gate; the first rotates the token, the second (the spent token) is refused.
		const gates = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
		const entered = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
		let refreshes = 0;
		const slow = oauthProvider("slow", {
			refresh: async (credential) => {
				const call = refreshes++;
				entered[call]!.resolve();
				await gates[call]!.promise;
				if (call > 0) throw new Error("invalid_grant");
				return { ...credential, access: "rotated", refresh: "rotated", expires: Date.now() + 3_600_000 };
			},
			toAuth: async (credential) => ({ apiKey: credential.access }),
		});
		const host = await served(t, [slow]);
		const older = await host.store();
		await older.create({ thing: "t", provider: "slow", credential: OLD }, context);
		const first = older.authorize({ thing: "t" }, context).catch(() => undefined);
		await entered[0]!.promise;
		await host.reload();
		await new Promise((resolve) => setTimeout(resolve, 5_500));
		// The lease as a process that is gone would have left it: the next object's request refreshes the token it read too.
		const next = await host.store();
		await next.settle({ thing: "t", version: String(host.stored("t").version), change: { holder: "1@0" } }, context);
		const second = next.authorize({ thing: "t" }, context);
		await entered[1]!.promise;
		gates[0]!.resolve();
		await first;
		// The older call answered its caller at the reload's drain; its rotation is written once its provider answers.
		await eventually(
			async () => (await host.credential("t")).access,
			(access) => access === "rotated",
		);
		// Its refusal comes after the rotation was written: it read the older credential, so it marks nothing.
		gates[1]!.resolve();
		await assert.rejects(second, { code: "providers.signInAgain" });
		assert.equal((await (await host.store()).authorize({ thing: "t" }, context)).auth.apiKey, "rotated");
	});
});

describe("the lease of a refresh", () => {
	it("refuses a request waiting for a refresh that failed, without a refresh of its own (Astra)", async (t) => {
		const entered = Promise.withResolvers<void>();
		const release = Promise.withResolvers<void>();
		let refreshes = 0;
		const failing = oauthProvider("failing", {
			refresh: async () => {
				refreshes++;
				entered.resolve();
				await release.promise;
				throw new TypeError("fetch failed");
			},
			toAuth: async (credential) => ({ apiKey: credential.access }),
		});
		const host = await served(t, [failing]);
		const older = await host.store();
		await older.create({ thing: "t", provider: "failing", credential: OLD }, context);
		const first = older.authorize({ thing: "t" }, context).catch(() => undefined);
		await entered.promise;
		await host.reload();
		await new Promise((resolve) => setTimeout(resolve, 5_500));
		const next = (await host.store()).authorize({ thing: "t" }, context);
		await new Promise((resolve) => setTimeout(resolve, 200));
		release.resolve();
		await first;
		await assert.rejects(next, { code: "providers.signInAgain" });
		assert.equal(refreshes, 1);
	});

	it("is not taken over by a clock set forward while its refresh runs (Astra)", async (t) => {
		const { entered, release, plugin } = gated();
		const host = await served(t, [plugin]);
		const older = await host.store();
		await older.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const first = older.authorize({ thing: "t" }, context).catch(() => undefined);
		await entered.promise;
		await host.reload();
		await new Promise((resolve) => setTimeout(resolve, 5_500));
		const now = Date.now;
		Date.now = () => now() + 61_000;
		try {
			const next = (await host.store()).authorize({ thing: "t" }, context);
			await new Promise((resolve) => setTimeout(resolve, 200));
			release.resolve();
			await first;
			// A second refresh of the same token would be refused ("already rotated").
			assert.equal((await next).auth.apiKey, "rotated");
		} finally {
			Date.now = now;
		}
	});

	it("of a running refresh is never taken: a request waiting a minute fails, sending nothing (Astra)", async (t) => {
		const { entered, release, plugin } = gated();
		const host = await served(t, [plugin]);
		const older = await host.store();
		await older.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const first = older.authorize({ thing: "t" }, context).catch(() => undefined);
		await entered.promise;
		await host.reload();
		await new Promise((resolve) => setTimeout(resolve, 5_500));
		const next = (await host.store()).authorize({ thing: "t" }, context);
		await new Promise((resolve) => setTimeout(resolve, 200));
		// A minute on the process's clock: the first refresh (its provider ignoring the abort) still runs.
		const now = performance.now.bind(performance);
		performance.now = () => now() + 61_000;
		try {
			// A second refresh of the same token would be refused ("already rotated") and mark the login.
			await assert.rejects(next, { code: "providers.authFailed" });
		} finally {
			performance.now = now;
		}
		release.resolve();
		await first;
		assert.equal((await (await host.store()).authorize({ thing: "t" }, context)).auth.apiKey, "rotated");
	});

	it("of a server process that is gone (a restart) holds nothing", { timeout: 5_000 }, async (t) => {
		const { release, plugin } = gated();
		release.resolve();
		const host = await served(t, [plugin]);
		const store = await host.store();
		await store.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const { version } = host.stored("t");
		const change = { holder: "1@0" };
		await store.settle({ thing: "t", version: String(version), change }, context);
		assert.equal((await store.authorize({ thing: "t" }, context)).auth.apiKey, "rotated");
	});
});

describe("a failed refresh", () => {
	it("refuses the login for a while, then one request tries again, and success clears it (Opus, Fable)", async (t) => {
		let refreshes = 0;
		const flaky = oauthProvider("flaky", {
			refresh: async (credential) => {
				if (++refreshes === 1) throw new TypeError("fetch failed");
				return { ...credential, access: "fresh", expires: Date.now() + 3_600_000 };
			},
			toAuth: async (credential) => ({ apiKey: credential.access }),
		});
		const store = await (await served(t, [flaky])).store();
		await store.create({ thing: "t", provider: "flaky", credential: OLD }, context);
		const status = async () => (await store.logins.one.page({ thing: "t" }, 1, context)).items[0]?.status;
		await assert.rejects(store.authorize({ thing: "t" }, context), { code: "providers.signInAgain" });
		await assert.rejects(store.authorize({ thing: "t" }, context), { code: "providers.signInAgain" });
		assert.equal(refreshes, 1, "refused at once, no refresh on every request");
		assert.equal(await status(), "signInAgain");
		const now = Date.now;
		Date.now = () => now() + 2 * 60_000 + 1000;
		try {
			assert.equal((await store.authorize({ thing: "t" }, context)).auth.apiKey, "fresh");
		} finally {
			Date.now = now;
		}
		assert.equal(await status(), "signedIn");
	});

	it("is forgotten when a request succeeds again without a refresh (Astra)", async (t) => {
		let resolves = false;
		const base = fauxProvider({ provider: "keyed", api: "keyed", models: [{ id: "m" }] }).provider;
		const resolve = async ({ credential }: { credential?: Extract<Credential, { type: "api_key" }> | undefined }) =>
			resolves && credential?.type === "api_key" ? { auth: { apiKey: credential.key } } : undefined;
		const keyed = {
			name: "keyed",
			facet: defineFacet((_host, self) =>
				self.contribute(LoginProviders, [{ ...base, auth: { apiKey: { name: "keyed", resolve } } }]),
			),
		};
		const store = await (await served(t, [keyed])).store();
		await store.create({ thing: "t", provider: "keyed", credential: { type: "api_key", key: "k" } }, context);
		await assert.rejects(store.authorize({ thing: "t" }, context), { code: "providers.signInAgain" });
		resolves = true;
		const now = Date.now;
		Date.now = () => now() + 2 * 60_000 + 1000;
		try {
			assert.equal((await store.authorize({ thing: "t" }, context)).auth.apiKey, "k");
		} finally {
			Date.now = now;
		}
		assert.equal((await store.logins.one.page({ thing: "t" }, 1, context)).items[0]?.status, "signedIn");
	});

	it("a failed derivation of an unexpired token refuses nothing (Astra)", async (t) => {
		let derived = 0;
		const flaky = oauthProvider("flaky", {
			refresh: async (credential) => credential,
			toAuth: async (credential) => {
				if (++derived === 1) throw new Error("temporarily unavailable");
				return { apiKey: credential.access };
			},
		});
		const store = await (await served(t, [flaky])).store();
		await store.create({ thing: "t", provider: "flaky", credential: valid("still") }, context);
		await assert.rejects(store.authorize({ thing: "t" }, context), { code: "providers.authFailed" });
		assert.equal((await store.authorize({ thing: "t" }, context)).auth.apiKey, "still");
	});
});
