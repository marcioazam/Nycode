// The store's writes (`ThingsStore`): `create` runs the kind's `create` hook first, under the new id, then one commit
// (the thing, its link, the kind's default grants, every tick for its maker; item 34): a hook that throws leaves no
// thing, a commit that fails after the hook gets the kind's delete hook; a thing goes with its last link and its
// kind's `delete` hook runs, durably, until it succeeds; a kind of one workspace is linked once; Nycode exists from the
// start; `deleteEverythingFrom` takes a source's rows and the groups it manages. What is on disk is read from the file.

import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, it } from "node:test";
import type { SqliteDatabase, SqliteExecutor } from "@nycode/chord/sqlite";
import { NodeSqliteDatabase } from "@nycode/chord/sqlite/node";
import {
	constant,
	BACKGROUND_CONTEXT as context,
	createHost,
	defineFacet,
	method,
	obj,
	openStore,
	type P3Principal,
	type Reference,
	Server,
	sqliteBackend,
	str,
	until,
} from "@nycode/p3/v1";
import { eventually, within } from "../../../../test/until.ts";
import { OneThing, ThingHooks, ThingsStore } from "../../contract.server.ts";
import type { Source } from "../../contract.ts";
import { defineThing, ThingKinds } from "../../kind/kind.ts";
import { serveThing } from "../../kind/serve.ts";
import { BOARD_PLUGIN, Board, FAIL, HOOKS } from "../kinds.ts";
import { RUNTIME, storedRows, THINGS, type World, world } from "../world.ts";

const BY: Source = { kind: "plugin", plugin: "test" };

let w: World;
let store: Reference<typeof ThingsStore>;
let nycode: string;

beforeEach(async () => {
	w = await world(context);
	store = await w.host.get(ThingsStore, {}, context);
	nycode = (await store.workspaces.children.page({ parent: "" }, 10, context)).items[0]!.workspace;
	HOOKS.length = 0;
	FAIL.create = false;
});

afterEach(() => w.close(context));

/** `promise`, or a failure after `ms`: a test that waits for a hook fails instead of hanging. */
function soon<T>(promise: Promise<T>, ms = 3000): Promise<T> {
	let timer: NodeJS.Timeout | undefined;
	const late = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new Error(`not within ${ms} ms`)), ms);
	});
	return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/** The grant rows on disk of `thing` (in `workspace`, if given): party and source parsed. */
function grantsOf(thing: string, workspace?: string) {
	return w
		.rows("grants")
		.filter((row) => row.thing === thing && (workspace === undefined || row.workspace === workspace))
		.map((row) => ({
			workspace: String(row.workspace),
			party: JSON.parse(String(row.party)) as { kind: string },
			source: JSON.parse(String(row.source)) as Source,
			tick: String(row.tick),
			gives: row.gives === 1,
			ticksVersion: Number(row.ticksVersion),
		}));
}

describe("the tree", () => {
	it("starts with Nycode, the one root; a workspace is made under one that exists", async () => {
		const roots = (await store.workspaces.children.page({ parent: "" }, 10, context)).items;
		assert.deepEqual(
			roots.map(({ workspace }) => workspace),
			[nycode],
		);
		const team = await store.createWorkspace(
			{ kind: "things.workspace", name: "Team", parent: nycode, by: BY },
			context,
		);
		const [row] = (await store.workspaces.one.page({ workspace: team }, 1, context)).items;
		assert.deepEqual(row, {
			workspace: team,
			kind: "things.workspace",
			name: "Team",
			parent: nycode,
			showsThings: true,
			showsPeople: true,
			path: [nycode, team],
			pathText: `${nycode}/${team}/`,
		});
		assert.deepEqual(
			(await store.workspaces.children.page({ parent: nycode }, 10, context)).items.map(
				({ workspace }) => workspace,
			),
			[team],
		);
		await assert.rejects(
			store.createWorkspace({ kind: "things.workspace", name: "x", parent: "nowhere", by: BY }, context),
			/no workspace nowhere/,
		);
		// After a reload of the plugin Nycode is still the one root.
		await w.reload("@earendil-works/p3-things", context);
		const again = await w.host.get(ThingsStore, {}, context);
		assert.equal((await again.workspaces.children.page({ parent: "" }, 10, context)).items.length, 1);
	});
});

describe("making and deleting a thing", () => {
	it("create runs the kind's hook, then one commit: the thing, its link, the default grants and the maker's", async () => {
		const ada = await store.createPerson({ name: "Ada", madeBy: BY }, context);
		const by: Source = { kind: "person", person: ada };
		const thing = await store.create({ kind: Board.name, name: "Sketch", workspace: nycode, by }, context);
		const [row] = (await store.things.one.page({ thing }, 1, context)).items;
		assert.deepEqual([row?.kind, row?.name, row?.madeBy], [Board.name, "Sketch", by]);
		assert.deepEqual((await store.links.here.page({ workspace: nycode }, 10, context)).items, [
			{ workspace: nycode, thing, of: Board.name },
		]);
		const grants = grantsOf(thing, nycode);
		// One row per tick (item 112).
		const summary = grants.map(({ party, source, tick }) => `${party.kind} ${source.kind} ${tick}`).sort();
		assert.deepEqual(summary, [
			"agents plugin read",
			"everyone plugin read",
			"person person draw",
			"person person look",
			"person person moderate",
			"person person read",
			"person person write",
		]);
		assert.ok(grants.every(({ ticksVersion, gives }) => ticksVersion === 1 && gives));
		assert.deepEqual(grants.find(({ party }) => party.kind === "everyone")?.source, {
			kind: "plugin",
			plugin: BOARD_PLUGIN,
		});
		assert.deepEqual(HOOKS, [`create ${thing}`]);
	});

	it("a create hook that throws leaves nothing: no thing, no link, no grant", async () => {
		FAIL.create = true;
		await assert.rejects(
			store.create({ kind: Board.name, name: "x", workspace: nycode, by: BY }, context),
			/could not be made/,
		);
		assert.equal(HOOKS.length, 1);
		assert.deepEqual(
			w.rows("things").filter(({ kind }) => kind === Board.name),
			[],
		);
		assert.deepEqual((await store.links.here.page({ workspace: nycode }, 10, context)).items, []);
		assert.deepEqual((await store.grants.here.page({ workspace: nycode }, 10, context)).items, []);
	});

	it("refuses a kind no plugin registers; a commit refused after the hook (no such workspace) runs the delete hook", async () => {
		await assert.rejects(
			store.create({ kind: "nobody.kind", name: "x", workspace: nycode, by: BY }, context),
			/no kind nobody.kind/,
		);
		await assert.rejects(
			store.create({ kind: Board.name, name: "x", workspace: "nowhere", by: BY }, context),
			/no workspace/,
		);
		const thing = HOOKS[0]!.slice("create ".length);
		await eventually(
			() => HOOKS,
			(hooks) => hooks.join() === [`create ${thing}`, `delete ${thing}`].join(),
		);
		assert.deepEqual(
			w.rows("things").filter(({ kind }) => kind === Board.name),
			[],
		);
		await eventually(
			() => w.rows("pending").length,
			(count) => count === 0,
		);
	});

	it("a thing goes with its last link: its grants and switches everywhere, then its kind's delete hook", async () => {
		const team = await store.createWorkspace(
			{ kind: "things.workspace", name: "Team", parent: nycode, by: BY },
			context,
		);
		const thing = await store.create({ kind: Board.name, name: "x", workspace: nycode, by: BY }, context);
		await store.link({ workspace: team, thing }, context);
		await store.setSwitch({ workspace: team, item: { kind: "thing", thing }, shown: false }, context);
		await store.unlink({ workspace: nycode, thing }, context);
		assert.equal((await store.things.one.page({ thing }, 1, context)).items.length, 1);
		await store.unlink({ workspace: team, thing }, context);
		assert.deepEqual((await store.things.one.page({ thing }, 1, context)).items, []);
		assert.deepEqual(grantsOf(thing), []);
		assert.deepEqual((await store.switches.here.page({ workspace: team }, 10, context)).items, []);
		await eventually(
			() => HOOKS,
			(hooks) => hooks.includes(`delete ${thing}`),
		);
		await eventually(
			() => w.rows("pending").length,
			(count) => count === 0,
		);
	});
});

describe("a refused write", () => {
	it("leaves the disk as it was: of several grants refused for one, none is written", async () => {
		const ada = await store.createPerson({ name: "Ada", madeBy: BY }, context);
		const thing = await store.create({ kind: Board.name, name: "x", workspace: nycode, by: BY }, context);
		const party = { kind: "person", person: ada } as const;
		const before = grantsOf(thing);
		await assert.rejects(
			store.setGrants(
				{
					source: BY,
					grants: [
						{ workspace: nycode, thing, party, tick: "read", gives: true },
						{ workspace: nycode, thing, party: { kind: "everyone" }, tick: "read" },
						{ workspace: nycode, thing, party, tick: "fly", gives: true },
					],
				},
				context,
			),
			/has no tick fly/,
		);
		assert.deepEqual(grantsOf(thing), before);
	});
});

describe("a plugin's one thing", () => {
	const label = { namespace: "test", key: "use", params: [] };
	const Machine = defineThing("test.machine", {
		version: 1,
		methods: { doUse: method() },
		state: { folder: str() },
		ticks: { use: { label, gives: ["doUse"] } },
		settings: ["folder"],
	});
	/** A world with the machine kind's plugin, its hooks recorded in `calls`; `create` runs before each create hook. */
	const machineWorld = async (calls: string[], one?: { name: string }, create?: () => Promise<void>) => {
		const facet = defineFacet((host) =>
			serveThing(host, Machine, {
				implement: () => ({ folder: constant("/"), doUse: async () => null }),
				create: async ({ thing }) => {
					calls.push(`create ${thing}`);
					await create?.();
				},
				configure: async (thing, settings) => void calls.push(`configure ${thing} ${JSON.stringify(settings)}`),
				delete: async (thing) => void calls.push(`delete ${thing}`),
				...(one === undefined ? {} : { one }),
			}),
		);
		const at = await world(context, [{ name: "machine", facet }]);
		const things = await at.host.get(ThingsStore, {}, context);
		const root = (await things.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
		return { w: at, store: things, nycode: root, facet };
	};
	const machines = (path: string) => storedRows(path, "things").filter(({ kind }) => kind === Machine.name);

	it("is seeded in Nycode at the start, made by its plugin, once; ensure answers it; a reload makes no second", async (t) => {
		const calls: string[] = [];
		const at = await machineWorld(calls, { name: "This machine" });
		t.after(() => at.w.close(context));
		// Seeded at the start, before anyone asks.
		await eventually(
			() => machines(at.w.path).length,
			(count) => count === 1,
		);
		const [row] = machines(at.w.path);
		assert.deepEqual([row?.name, row?.madeByKey], ["This machine", "plugin/machine"]);
		assert.deepEqual(
			at.w
				.rows("links")
				.filter((link) => link.thing === row?.thing)
				.map(({ workspace }) => workspace),
			[at.nycode],
		);
		const [a, b] = await Promise.all([
			at.store.ensure({ kind: Machine.name }, context),
			at.store.ensure({ kind: Machine.name }, context),
		]);
		assert.deepEqual([a, b], [row?.thing, row?.thing]);
		assert.equal(calls.filter((call) => call.startsWith("create")).length, 1);
		await at.w.reload(THINGS.name, context);
		await at.w.reload("machine", context, at.facet);
		assert.equal(await (await at.w.host.get(ThingsStore, {}, context)).ensure({ kind: Machine.name }, context), a);
		assert.equal(machines(at.w.path).length, 1);
	});

	it("a kind's create input is checked against its schema and reaches its hook; one without takes none", async (t) => {
		const label = { namespace: "test", key: "use", params: [] };
		const Inbox = defineThing("test.inbox", {
			version: 1,
			ticks: { use: { label } },
			create: { input: obj({ signIn: str() }) },
		});
		const inputs: unknown[] = [];
		const at = await world(context, [
			{
				name: "inbox",
				facet: defineFacet((host) =>
					serveThing(host, Inbox, {
						implement: () => ({}),
						create: async ({ input }) => {
							// Typed by the kind's schema.
							const signIn: string = input.signIn;
							inputs.push(signIn);
						},
					}),
				),
			},
		]);
		t.after(() => at.close(context));
		const things = await at.host.get(ThingsStore, {}, context);
		const root = (await things.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
		const make = (input: unknown) =>
			things.create({ kind: Inbox.name, name: "i", workspace: root, by: BY, input }, context);
		await make({ signIn: "ann" });
		await assert.rejects(make({ signIn: 1 }), /input of test.inbox/);
		// A required input left out is refused too, before the hook runs.
		await assert.rejects(make(undefined), /input of test.inbox/);
		await assert.rejects(
			things.create({ kind: Board.name, name: "b", workspace: root, by: BY, input: {} }, context),
			/takes no input/,
		);
		assert.deepEqual(inputs, ["ann"]);
	});

	it("a seeded kind with a required create input is made with the input its `one` gives (harness2)", async (t) => {
		const Inbox = defineThing("test.seeded-inbox", {
			version: 1,
			ticks: { use: { label } },
			create: { input: obj({ signIn: str() }) },
		});
		const inputs: string[] = [];
		const at = await world(context, [
			{
				name: "seeded-inbox",
				facet: defineFacet((host) =>
					serveThing(host, Inbox, {
						implement: () => ({}),
						create: async ({ input }) => void inputs.push(input.signIn),
						one: { name: "Inbox", input: { signIn: "owner" } },
					}),
				),
			},
		]);
		t.after(() => at.close(context));
		const things = await at.host.get(ThingsStore, {}, context);
		const seeded = await things.ensure({ kind: Inbox.name }, context);
		assert.ok(storedRows(at.path, "things").some(({ thing }) => thing === seeded));
		assert.deepEqual(inputs, ["owner"]);
		assert.deepEqual(at.errors, []);
	});

	/**
	 * A host on a store whose first lookup of the things of kind `test.seed` waits until `go`; `reached` resolves when
	 * it starts waiting. `generation(name, input)` is the kind's plugin, its `one` named `name` with `input`.
	 */
	const gatedSeed = async () => {
		const reached = Promise.withResolvers<void>();
		const go = Promise.withResolvers<void>();
		let held = false;
		const database = new NodeSqliteDatabase(new DatabaseSync(":memory:"));
		const hold = async (sql: string, params: readonly unknown[]) => {
			if (held || !sql.includes("things.store:things.things") || !params.includes("test.seed")) return;
			held = true;
			reached.resolve();
			await go.promise;
		};
		const wrap = (on: SqliteExecutor): SqliteExecutor => ({
			exec: (sql) => on.exec(sql),
			run: (sql, ...params) => on.run(sql, ...params),
			runCounted: (sql, ...params) => on.runCounted(sql, ...params),
			get: async (sql, ...params) => {
				await hold(sql, params);
				return on.get(sql, ...params);
			},
			all: async (sql, ...params) => {
				await hold(sql, params);
				return on.all(sql, ...params);
			},
		});
		const db: SqliteDatabase = {
			...wrap(database),
			transaction: (callback) => database.transaction((tx) => callback(wrap(tx))),
			close: () => database.close(),
		};
		const opened = await openStore(sqliteBackend(db), context);
		const host = createHost<P3Principal>({
			address: Server(),
			principal: { kind: "server" },
			store: opened,
			onError: (error) => assert.fail(error.kind),
		});
		const Seeded = defineThing("test.seed", { version: 1, ticks: { use: { label } }, create: { input: str() } });
		const calls: unknown[][] = [];
		const generation = (name: string, input: unknown) => ({
			name: "seed",
			facet: defineFacet((h) =>
				serveThing(h, Seeded, {
					implement: () => ({}),
					create: async ({ input: given }) => void calls.push([name, given]),
					one: { name, input: input as string },
				}),
			),
		});
		/** Loads v1, waits for the held lookup, reloads to v2 and lets the lookup go once v2's hooks are in. */
		const reloadDuringLookup = async (v1: unknown, v2: unknown) => {
			await host.load([THINGS, RUNTIME, generation("v1", v1)], context);
			await reached.promise;
			const hooks = await host.registry(ThingHooks, context);
			const reloaded = host.reload([THINGS, RUNTIME, generation("v2", v2)], context);
			await until(hooks, (table) => table.get(Seeded.name)?.value.one?.name === "v2", within("v2", context));
			go.resolve();
			await reloaded;
			return host.get(ThingsStore, {}, context);
		};
		const close = async () => {
			go.resolve();
			await host.close(context);
			await opened.close(context);
		};
		return { Seeded, calls, reloadDuringLookup, close };
	};

	it("a reload during the seed's lookup seeds with the new generation's input and hook (Astra)", async () => {
		const at = await gatedSeed();
		try {
			const things = await at.reloadDuringLookup("v1", "v2");
			const id = await things.ensure({ kind: at.Seeded.name }, context);
			const row = (await things.things.one.page({ thing: id }, 1, context)).items[0];
			assert.deepEqual([at.calls, row?.name], [[["v2", "v2"]], "v2"]);
		} finally {
			await at.close();
		}
	});

	it("a reload to a bad input during the seed's lookup is reported once, for the new generation (Astra)", async (t) => {
		const reports = t.mock.method(console, "error", () => {});
		const at = await gatedSeed();
		try {
			const things = await at.reloadDuringLookup("v1", 22);
			await assert.rejects(things.ensure({ kind: at.Seeded.name }, context), /input of test.seed/);
			await new Promise((done) => setTimeout(done, 50));
			assert.deepEqual([at.calls, reports.mock.callCount()], [[], 1]);
		} finally {
			await at.close();
		}
	});

	it("a deleted seed whose input is now bad is reported once, also after another plugin reloads (Astra)", async (t) => {
		const reports = t.mock.method(console, "error", () => {});
		const Seeded = defineThing("test.seed", { version: 1, ticks: { use: { label } }, create: { input: str() } });
		const facet = (input: unknown) =>
			defineFacet((h) =>
				serveThing(h, Seeded, { implement: () => ({}), one: { name: "seed", input: input as string } }),
			);
		const at = await world(context, [{ name: "seed", facet: facet("good") }]);
		t.after(() => at.close(context));
		const things = await at.host.get(ThingsStore, {}, context);
		const root = (await things.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
		const id = await things.ensure({ kind: Seeded.name }, context);
		// The plugin reloaded with a bad input: the seed there stands, nothing to report.
		await at.reload("seed", context, facet(37));
		assert.equal(await things.ensure({ kind: Seeded.name }, context), id);
		assert.equal(reports.mock.callCount(), 0);
		// Deleted, it is made again with the bad input: reported once, and not again when another plugin reloads.
		await things.unlink({ workspace: root, thing: id }, context);
		await eventually(
			() => reports.mock.callCount(),
			(n) => n > 0,
		);
		await at.reload(BOARD_PLUGIN, context);
		await assert.rejects(things.ensure({ kind: Seeded.name }, context), /input of test.seed/);
		await new Promise((done) => setTimeout(done, 50));
		assert.equal(reports.mock.callCount(), 1);
	});

	it("a seed's bad input is reported once per generation; a corrected reload seeds, a later one keeps it (Astra)", async (t) => {
		const reports = t.mock.method(console, "error", () => {});
		const reported = () =>
			reports.mock.calls.filter((call) => call.arguments.join(" ").includes("the seeded thing of test.seed")).length;
		const Seeded = defineThing("test.seed", {
			version: 1,
			ticks: { use: { label } },
			create: { input: obj({ value: str() }) },
		});
		const calls: unknown[] = [];
		const facet = (input: unknown) =>
			defineFacet((h) =>
				serveThing(h, Seeded, {
					implement: () => ({}),
					create: async ({ input: given }) => void calls.push(given),
					one: { name: "seed", input: input as { value: string } },
				}),
			);
		const at = await world(context, [{ name: "seed", facet: facet({ value: 37 }) }]);
		t.after(() => at.close(context));
		const things = await at.host.get(ThingsStore, {}, context);
		const seeds = () => at.rows("things").filter((row) => row.kind === Seeded.name);
		await eventually(reported, (n) => n > 0);
		// The start's three passes (live, the kinds, the hooks) and a refused ensure: one report.
		await assert.rejects(things.ensure({ kind: Seeded.name }, context), /input of test.seed/);
		await new Promise((done) => setTimeout(done, 50));
		assert.equal(reported(), 1);
		await at.reload("seed", context, facet(undefined));
		await eventually(reported, (n) => n > 1);
		await new Promise((done) => setTimeout(done, 50));
		assert.equal(reported(), 2);
		assert.deepEqual([calls, seeds()], [[], []]);
		await at.reload("seed", context, facet({ value: "first" }));
		await eventually(seeds, (rows) => rows.length === 1);
		const first = await things.ensure({ kind: Seeded.name }, context);
		await at.reload("seed", context, facet({ value: "second" }));
		assert.equal(await things.ensure({ kind: Seeded.name }, context), first);
		assert.deepEqual(calls, [{ value: "first" }]);
	});

	it("ensure refuses a kind that asks for none, and `OneThing` names none of its things", async (t) => {
		const at = await machineWorld([]);
		t.after(() => at.w.close(context));
		await assert.rejects(at.store.ensure({ kind: Machine.name }, context), /has no seeded thing/);
		// A thing its plugin made: no seeded thing all the same.
		await at.store.create(
			{ kind: Machine.name, name: "made", workspace: at.nycode, by: { kind: "plugin", plugin: "machine" } },
			context,
		);
		const one = await at.w.host.get(OneThing, { kind: Machine.name }, context);
		assert.equal(one.thing.value, "");
		one.release();
	});

	it("while the start's seed is still being made, deletes run: the lifecycle does not wait for it", async (t) => {
		const calls: string[] = [];
		const held = Promise.withResolvers<void>();
		let first = true;
		const at = await machineWorld(calls, { name: "This machine" }, async () => {
			if (first) {
				first = false;
				await held.promise;
			}
		});
		t.after(async () => {
			held.resolve();
			await at.w.close(context);
		});
		await eventually(
			() => calls.length,
			(count) => count === 1,
		);
		// An ensure meanwhile waits for the same seed: one thing, one create hook.
		const ensured = at.store.ensure({ kind: Machine.name }, context);
		const other = await at.store.create({ kind: Board.name, name: "other", workspace: at.nycode, by: BY }, context);
		HOOKS.length = 0;
		await at.store.unlink({ workspace: at.nycode, thing: other }, context);
		await eventually(
			() => HOOKS,
			(hooks) => hooks.includes(`delete ${other}`),
		);
		held.resolve();
		assert.equal(await ensured, machines(at.w.path)[0]?.thing);
		assert.equal(calls.filter((call) => call.startsWith("create")).length, 1);
	});

	it("a seed that does not stand (the plugin made its thing meanwhile) has its hook's work cleared", async (t) => {
		const calls: string[] = [];
		const held = Promise.withResolvers<void>();
		let first = true;
		const at = await machineWorld(calls, { name: "This machine" }, async () => {
			if (first) {
				first = false;
				await held.promise;
			}
		});
		t.after(async () => {
			held.resolve();
			await at.w.close(context);
		});
		await eventually(
			() => calls.length,
			(count) => count === 1,
		);
		const seeded = calls[0]!.slice("create ".length);
		// Its plugin makes the thing itself while the seed's hook still prepares: that one stands.
		const made = await at.store.create(
			{ kind: Machine.name, name: "made", workspace: at.nycode, by: { kind: "plugin", plugin: "machine" } },
			context,
		);
		held.resolve();
		// A deadline: a seed whose undo waits for a lifecycle that does not serve yet never ends.
		assert.equal(await soon(at.store.ensure({ kind: Machine.name }, context)), made);
		await eventually(
			() => calls,
			(done) => done.includes(`delete ${seeded}`),
		);
		assert.ok(!calls.includes(`delete ${made}`));
	});

	it("`OneThing` names it live: deleted, it is made again at once and `OneThing` names the new one", async (t) => {
		const calls: string[] = [];
		const at = await machineWorld(calls, { name: "This machine" });
		t.after(() => at.w.close(context));
		const one = await at.w.host.get(OneThing, { kind: Machine.name }, context);
		const first = await until(one.thing, (thing) => thing !== "", within("seeded", context));
		await at.store.unlink({ workspace: at.nycode, thing: first }, context);
		const second = await until(one.thing, (thing) => thing !== "" && thing !== first, within("made again", context));
		assert.deepEqual(
			machines(at.w.path).map(({ thing }) => thing),
			[second],
		);
		await eventually(
			() => calls,
			(done) => done.includes(`delete ${first}`),
		);
		one.release();
	});

	it("unlinked from Nycode but linked elsewhere, it stays the seeded thing", async (t) => {
		const at = await machineWorld([], { name: "This machine" });
		t.after(() => at.w.close(context));
		const leaf = await at.store.createWorkspace(
			{ kind: "things.workspace", name: "leaf", parent: at.nycode, by: BY },
			context,
		);
		const thing = await at.store.ensure({ kind: Machine.name }, context);
		await at.store.link({ workspace: leaf, thing }, context);
		await at.store.unlink({ workspace: at.nycode, thing }, context);
		await at.w.reload(THINGS.name, context);
		const again = await at.w.host.get(ThingsStore, {}, context);
		assert.equal(await again.ensure({ kind: Machine.name }, context), thing);
		const one = await at.w.host.get(OneThing, { kind: Machine.name }, context);
		assert.equal(await until(one.thing, (id) => id !== "", within("named", context)), thing);
		one.release();
	});

	it("a kind's settings and its configure hook are registered with it", async (t) => {
		const calls: string[] = [];
		const at = await machineWorld(calls);
		t.after(() => at.w.close(context));
		const kinds = await at.w.host.registry(ThingKinds, context);
		assert.deepEqual(kinds.value.get(Machine.name)?.value.settings, ["folder"]);
		const hooks = await at.w.host.registry(ThingHooks, context);
		const configure = hooks.value.get(Machine.name)?.value.configure;
		await at.w.host.root((ctx) => configure!("m", { folder: "/tmp" }, ctx), context);
		assert.deepEqual(calls, ['configure m {"folder":"/tmp"}']);
	});
});
