// The make path (`make.ts`, target §4, §8): a make over the wire (`Workspace.makeThing`) is made only for a kind the
// caller's `makes` offers at its commit, so Make withheld while `making` awaits refuses it; the input is checked on the
// server and the wire passes no maker, grants or fixed things; the commit is refused (after `making`, whose `deleted`
// then runs) when the parent went, when the kind's registration changed (removed, or its plugin reloaded) and by the
// tree's rules (a leaf holds no workspaces, `madeIn`, one nearest-stacking thing per workspace: two racing makes make
// one); a workspace kind's `making` answers `showsThings`, `showsPeople`, its view and `without`, written in the commit
// (no `made` job without a `made` hook); `agent: true` puts its named agent party in, which a maker's cleanup leaves;
// `without` only subtracts default ticks. Things a workspace is made with (target §8): made in its own make commit,
// each kind's `making` before it, `made` after it, every started part's `deleted` after a refused commit; an
// unregistered kind and two of one kind refused with nothing written; a starter thing (`fixed: false`) an ordinary
// thing after it; a private make in one commit; the workspace kind's requirements.

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	contribute,
	defineFacet,
	isChordError,
	type NativeWatchable,
	obj,
	type P4Principal,
	type Reference,
	type TableItem,
	until,
} from "@earendil-works/p4/v1";
import { eventually, within } from "../../../../../test/until.ts";
import { Gives, type KindHook, KindHooks, ThingsStore, WorkspaceKinds } from "../../../contract.server.ts";
import type { Party, Source } from "../../../contract.ts";
import { defineThing } from "../../../kinds/kind.ts";
import { type MakeStore, make as makeFrom } from "../../../kinds/make/make.ts";
import { MAKE_ANY } from "../../../kinds/make/makes.ts";
import { thingServer, workspaceServer } from "../../../kinds/serving/thing-server.ts";
import { PendingMakesRun } from "../../../store/jobs/pending-makes.ts";
import { defineWorkspace, Plain, Workspace, type WorkspaceKindInfo } from "../../../workspaces/workspace.ts";
import { World } from "../../../world/world.ts";
import { type World as TestWorld, world } from "../../world/world.ts";
import {
	Badge,
	Board,
	FIXED,
	FIXED_FACET,
	FIXED_PLUGIN,
	Fixture,
	MADE,
	resetFixed,
	Seeded,
	SPACES_PLUGIN,
	TestLeaf,
	TestRoom,
	TestSession,
	TestStudio,
} from "../kinds.ts";

const BY: Source = { kind: "plugin", plugin: "test" };

/** A workspace kind another plugin installs (nothing else), and that plugin. */
const Other = defineWorkspace("test.other", { leaf: true, makers: "plugin", input: obj({}) });
const _OTHER_PLUGIN = "p4-test-other";

/** The registries the probe plugin follows: the kinds' hooks and the server's workspace kinds. */
let hooks: NativeWatchable<ReadonlyMap<string, TableItem<KindHook>>> | undefined;
let members: NativeWatchable<ReadonlyMap<string, TableItem<WorkspaceKindInfo>>> | undefined;

/** A plugin that only follows the registries (see `hooks`, `members`): a test waits there for a reload's effect. */
const PROBE = {
	name: "test-probe",
	facet: defineFacet((host) =>
		contribute(host, "test.probe", (self) => {
			hooks = self.registry(KindHooks);
			members = self.registry(WorkspaceKinds);
		}),
	),
};

/** The other plugin's facet: `Other` installed, or nothing. */
const _otherFacetOf = (installed: boolean) =>
	defineFacet((host) => {
		if (installed) workspaceServer(host, Other, {});
	});

let w: TestWorld;
let store: Reference<typeof ThingsStore>;
let nycode: string;

beforeEach(async () => {
	w = await world(context);
	store = await w.host.get(ThingsStore, {}, context);
	nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
	MADE.making.length = 0;
	MADE.made.length = 0;
	MADE.deleted.length = 0;
	MADE.madeFails = 0;
	MADE.gate = undefined;
});

afterEach(() => w.close(context));

/** Closes the world and opens one with the probe plugin and `more` (a case that waits for a registry). */
async function reopen(more: readonly { readonly name: string; readonly facet: ReturnType<typeof defineFacet> }[]) {
	await w.close(context);
	w = await world(context, [PROBE, ...more]);
	store = await w.host.get(ThingsStore, {}, context);
	nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
}

/** A plain workspace under `parent`, made by server code. */
const plain = (parent: string, name = "Team") =>
	store.makeWorkspace({ kind: Plain.name, workspace: parent, name, input: {}, by: BY }, context);

/** A person put into `workspace`: their principal and party. */
async function person(name: string, workspace: string): Promise<{ principal: P4Principal; party: Party }> {
	const id = await store.createPerson({ name, madeBy: BY }, context);
	const party: Party = { kind: "person", person: id };
	await store.putParty({ workspace, party, source: BY }, context);
	return { principal: { kind: "person", id, name }, party };
}

/** Gives (or withholds, `gives: false`) `party` the Make tick `tick` at workspace `workspace` itself. */
const make = (workspace: string, party: Party, tick: string, gives = true) =>
	store.setTicks({ source: BY, ticks: [{ workspace, thing: workspace, party, tick, gives }] }, context);

/** Runs `fn` as `principal` holding `workspace`'s `Workspace`. */
function holding<T>(
	principal: P4Principal,
	workspace: string,
	fn: (ref: Reference<typeof Workspace>, ctx: Ctx<P4Principal>) => Promise<T>,
): Promise<T> {
	return w.host.root(async (ctx) => fn(await ctx.get(Workspace, { workspace }, { readyTimeout: 500 }), ctx), context, {
		principal,
	});
}

/** The rejection `promise` ends in: its code and message key. */
async function refusal(promise: Promise<unknown>): Promise<string> {
	try {
		await promise;
	} catch (error) {
		if (!isChordError(error)) throw error;
		const details = error.details as { readonly message?: { readonly key?: string } } | undefined;
		return `${error.code} ${details?.message?.key ?? ""}`.trim();
	}
	throw new Error("refusal: it was not refused");
}

describe("a workspace kind's make", () => {
	it("writes `making`'s answer in the commit, puts its agent party in, and starts no `made` job", async (t) => {
		const committed = t.mock.method(PendingMakesRun.prototype, "commit");
		const team = await plain(nycode);
		const ada = await store.createPerson({ name: "Ada", madeBy: BY }, context);
		const by: Source = { kind: "person", person: ada };
		const session = await store.makeWorkspace(
			{ kind: TestSession.name, name: "S", workspace: team, input: {}, by },
			context,
		);
		const [line] = (await store.workspaces.one.page({ workspace: session }, 1, context)).items;
		assert.equal(line?.showsThings, false);
		assert.equal(line?.view, "test.view");
		const parties = w.rows("workspace-members").filter((row) => row.workspace === session);
		assert.deepEqual(
			parties.map((row) => JSON.parse(String(row.party))).sort((a, b) => (a.kind < b.kind ? -1 : 1)),
			[
				{ kind: "agent", session },
				{ kind: "person", person: ada },
			],
		);
		// A workspace kind without a `made` hook starts no job after the commit, and its make stores no input.
		assert.equal(committed.mock.callCount(), 0);
		assert.deepEqual(store.madePending.value, []);
		// The maker is put in as its own source; the session's agent with the member's plugin as its source, so nothing
		// of the maker's takes it out of its session.
		const sources = new Map(
			parties.map((row) => [JSON.parse(String(row.party)).kind, JSON.parse(String(row.source)).kind]),
		);
		assert.deepEqual([sources.get("person"), sources.get("agent")], ["person", "plugin"]);
	});

	it("subtracts the default ticks `without` names, and nothing else", async () => {
		const team = await plain(nycode);
		const seeded = await store.make(
			{ kind: Seeded.name, name: "s", workspace: team, input: {}, by: BY, without: { everyone: ["use"] } },
			context,
		);
		const ticks = w.rows("ticks").filter((row) => row.thing === seeded);
		assert.deepEqual(
			ticks.map((row) => JSON.parse(String(row.party)).kind),
			["agents"],
		);
	});
});

describe("the jobs of a make", () => {
	it("are started only for a phase its kind has a hook for: none, `making` only, `made` only, both", async (t) => {
		const begun = t.mock.method(PendingMakesRun.prototype, "begin");
		const committed = t.mock.method(PendingMakesRun.prototype, "commit");
		/** The jobs one make started: the `making` job, the `made` job. */
		const jobsOf = async (make: () => Promise<unknown>) => {
			const [before, after] = [begun.mock.callCount(), committed.mock.callCount()];
			await make();
			return [begun.mock.callCount() - before, committed.mock.callCount() - after];
		};
		const asked = (kind: string) => ({ kind, name: "x", workspace: nycode, input: {}, by: BY });
		const inNycode = (kind: string) => () => store.make(asked(kind), context);
		const workspaceInNycode = (kind: string) => () => store.makeWorkspace(asked(kind), context);
		// A plain workspace has no hook: no job, no record to write or clear.
		assert.deepEqual(await jobsOf(workspaceInNycode(Plain.name)), [0, 0]);
		// The leaf has a `making` only.
		assert.deepEqual(await jobsOf(workspaceInNycode(TestLeaf.name)), [1, 0]);
		// The seeded kind has both; the board a `making` only.
		assert.deepEqual(await jobsOf(inNycode(Seeded.name)), [1, 1]);
		assert.deepEqual(await jobsOf(inNycode(Board.name)), [1, 0]);
		// A kind with a `made` only.
		const Later = defineThing("test.later", {
			version: 1,
			makers: "anyone",
			ticks: { use: { label: { namespace: "test", key: "use", params: [] } } },
		});
		const ran: string[] = [];
		await reopen([
			{
				name: "test-later",
				facet: defineFacet((host) =>
					thingServer(host, Later, { implement: () => ({}), made: async ({ thing }) => void ran.push(thing) }),
				),
			},
		]);
		await until(hooks!, (table) => table.has(Later.name), context);
		assert.deepEqual(await jobsOf(inNycode(Later.name)), [0, 1]);
		await eventually(
			() => ran.length,
			(n) => n === 1,
		);
	});
});

describe("things a workspace is made with", () => {
	/** A world with the fixed things' fixtures, `FIXED` reset; answers a person, Ada, as a source. */
	async function fixedWorld(): Promise<Source> {
		await reopen([FIXED_FACET]);
		resetFixed();
		await until(members!, (table) => table.has(TestRoom.name), context);
		return { kind: "person", person: await store.createPerson({ name: "Ada", madeBy: BY }, context) };
	}

	/** A room named `name` made in `parent` by `by` (`shared: false`: privately). */
	const room = (parent: string, by: Source, shared?: boolean, name = "Room") =>
		store.makeWorkspace(
			{ kind: TestRoom.name, name, workspace: parent, input: shared === undefined ? {} : { shared }, by },
			context,
		);

	/** The things of kind `kind` on disk. */
	const thingsOf = (kind: string) => w.rows("things").filter((row) => row.kind === kind);

	it("are made in their workspace's make commit, each kind's `making` before it and its `made` after it", async (t) => {
		const ada = await fixedWorld();
		// What each commit the World follows brings: new lines, things and links.
		const commits: { lines: string[]; things: string[]; links: string[] }[] = [];
		const apply = World.prototype.apply;
		t.mock.method(World.prototype, "apply", function (this: World, commit: Parameters<World["apply"]>[0]) {
			const added = <T>(changes: readonly { before: T | undefined; after: T | undefined }[]) =>
				changes.flatMap(({ before, after }) => (before === undefined && after !== undefined ? [after] : []));
			commits.push({
				lines: added(commit.changes(this.c.workspaces)).map(({ workspace }) => workspace),
				things: added(commit.changes(this.c.things)).map(({ thing }) => thing),
				links: added(commit.changes(this.c.links)).map(({ workspace, thing }) => `${workspace} ${thing}`),
			});
			return apply.call(this, commit);
		});
		const made = await room(nycode, ada);
		const fixture = String(thingsOf(Fixture.name)[0]?.thing);
		// One commit: the room's line, its fixed thing and the thing's one link; no World value holds one without the
		// other.
		assert.deepEqual(
			commits.filter(({ lines, things }) => lines.length > 0 || things.length > 0),
			[{ lines: [made], things: [fixture], links: [`${made} ${fixture}`] }],
		);
		const row = thingsOf(Fixture.name)[0];
		assert.deepEqual([row?.name, row?.fixed, row?.linkCount, JSON.parse(String(row?.madeBy))], ["Agent", 1, 1, ada]);
		// Its kind's default ticks at its link, and its maker's rows.
		const ticks = w
			.rows("ticks")
			.filter((tick) => tick.thing === fixture)
			.map((tick) => `${JSON.parse(String(tick.party)).kind} ${tick.tick}`)
			.sort();
		assert.deepEqual(ticks, ["agents use", "everyone use", "person use"]);
		// The room's `making`, then the fixture's; the fixture's `made` after the commit, in the room.
		assert.deepEqual(FIXED.making, [made, fixture]);
		await eventually(
			() => FIXED.made,
			(ran) => ran.join() === `${fixture} ${made}`,
		);
	});

	it("refuses an unregistered kind, two of one kind and an input its kind refuses: nothing written, the room's `deleted` run", async () => {
		const ada = await fixedWorld();
		const refused = [
			[{ kind: { of: "thing", name: "test.nowhere" }, name: "x", input: {}, fixed: true }],
			[
				{ kind: Fixture, name: "a", input: {}, fixed: true },
				{ kind: Fixture, name: "b", input: {}, fixed: false },
			],
			[{ kind: Fixture, name: "a", input: { text: 1 }, fixed: true }],
		] as const;
		for (const things of refused) {
			FIXED.things = things;
			assert.equal(await refusal(room(nycode, ada)), "invalid");
		}
		assert.deepEqual(
			[w.rows("workspaces").filter((line) => line.kind === TestRoom.name), thingsOf(Fixture.name)],
			[[], []],
		);
		// Only the rooms' `making` started (none of a fixed thing's): their `deleted` run.
		assert.equal(FIXED.making.length, 3);
		await eventually(
			() => [...FIXED.deleted].sort(),
			(deleted) => deleted.join() === [...FIXED.making].sort().join(),
		);
	});

	it("a commit refused after the parts' `making` runs every started part's `deleted`, the fixed thing's too", async () => {
		const ada = await fixedWorld();
		const team = await plain(nycode);
		const gate = Promise.withResolvers<void>();
		FIXED.fixtureGate = gate.promise;
		const made = refusal(room(team, ada));
		await eventually(
			() => FIXED.making.length,
			(n) => n === 2,
		);
		await store.removeWorkspace({ workspace: team }, context);
		gate.resolve();
		assert.match(await made, /^invalid/);
		await eventually(
			() => [...FIXED.deleted].sort(),
			(deleted) => deleted.join() === [...FIXED.making].sort().join(),
		);
		assert.deepEqual(thingsOf(Fixture.name), []);
	});

	it("a fixed thing's kind's plugin reloaded during its `making` refuses the make; nothing is retried", async () => {
		const ada = await fixedWorld();
		// The fixed thing's kind of another plugin than the room's: only its registration changes.
		FIXED.things = [{ kind: Seeded, name: "Seed", input: {}, fixed: true }];
		const before = hooks!.value.get(Seeded.name)?.value;
		const gate = Promise.withResolvers<void>();
		MADE.gate = gate.promise;
		const made = refusal(room(nycode, ada));
		await eventually(
			() => MADE.making.length,
			(n) => n === 1,
		);
		await w.reload(SPACES_PLUGIN, context);
		await until(hooks!, (table) => table.get(Seeded.name)?.value !== before, context);
		gate.resolve();
		assert.equal(await made, "invalid makeRefused");
		// Both started parts' `deleted`: the room's, and the seeded thing's.
		await eventually(
			() => [FIXED.deleted.length, MADE.deleted.length],
			(counts) => counts.join() === "1,1",
		);
		assert.deepEqual([thingsOf(Seeded.name), store.madePending.value], [[], []]);
	});

	it("a make keeps the registrations of both fixed kinds checked before the first hook", async () => {
		const ada = await fixedWorld();
		// Two fixed kinds; the second's plugin reloads (same code, same schema) while the first's `making` waits.
		FIXED.things = [
			{ kind: Fixture, name: "First", input: {}, fixed: true },
			{ kind: Seeded, name: "Second", input: {}, fixed: true },
		];
		const before = hooks!.value.get(Seeded.name)?.value;
		const gate = Promise.withResolvers<void>();
		FIXED.fixtureGate = gate.promise;
		const made = refusal(room(nycode, ada));
		await eventually(
			() => FIXED.making.length,
			(n) => n === 2,
		);
		await w.reload(SPACES_PLUGIN, context);
		await until(hooks!, (table) => table.get(Seeded.name)?.value !== before, context);
		gate.resolve();
		assert.equal(await made, "invalid makeRefused");
		// The second part's `making` never started, so it has no `deleted`; the room's and the first's run.
		await eventually(
			() => [...FIXED.deleted].sort().join(),
			(deleted) => deleted === [...FIXED.making].sort().join(),
		);
		assert.deepEqual([MADE.making, MADE.deleted], [[], []]);
	});

	it("the kind of the requested workspace is captured before waiting for its offer", async () => {
		await fixedWorld();
		const kinds = await w.host.registry(WorkspaceKinds, context);
		const before = hooks!.value.get(TestRoom.name)?.value;
		// A store whose offer read waits for a reload of the room's plugin (same code): the make must keep to the
		// registration it checked the input by, and start no `making`.
		const reloading: MakeStore = {
			kinds: () => new Map(),
			workspaceKinds: () => kinds.value,
			hooks: () => hooks!.value,
			makes: async () => {
				await w.reload(FIXED_PLUGIN, context);
				await until(hooks!, (table) => table.get(TestRoom.name)?.value !== before, context);
				return [TestRoom.name];
			},
			write: async () => {
				throw new Error("reached the commit");
			},
			offered: async () => {
				throw new Error("reached the model check");
			},
			tree: undefined as never,
			pending: { begin: async () => {}, settled: () => {}, undo: async () => {} } as unknown as PendingMakesRun,
		};
		const caller = { kind: "person", person: "p" } as const;
		const asked = {
			of: "workspace",
			kind: TestRoom.name,
			workspace: nycode,
			name: "r",
			input: {},
			by: caller,
			caller,
		} as const;
		const made = w.host.root((ctx) => makeFrom(reloading, asked, ctx), context);
		assert.equal(await refusal(made), "invalid makeRefused");
		assert.deepEqual(FIXED.making, []);
	});

	it("a starter thing (`fixed: false`) is made in the workspace's commit, then an ordinary thing: moved, linked, unlinked", async () => {
		const ada = await fixedWorld();
		const team = await plain(nycode);
		const studio = await store.makeWorkspace(
			{ kind: TestStudio.name, name: "Studio", workspace: team, input: {}, by: ada },
			context,
		);
		const row = thingsOf(Badge.name)[0];
		const starter = String(row?.thing);
		assert.deepEqual([row?.name, row?.fixed, JSON.parse(String(row?.madeBy))], ["Starter", 0, ada]);
		/** Where the starter is linked, on disk. */
		const linkedIn = () =>
			w
				.rows("links")
				.filter((link) => link.thing === starter)
				.map((link) => String(link.workspace))
				.sort();
		assert.deepEqual(linkedIn(), [studio]);
		// No fixed refusal: it moves up to Team, is linked into the studio again, and its Team link goes.
		await store.move({ workspace: team, from: studio, thing: starter }, context);
		assert.deepEqual(linkedIn(), [team]);
		await store.link({ workspace: studio, thing: starter }, context);
		assert.deepEqual(linkedIn(), [studio, team].sort());
		assert.deepEqual(await store.unlink({ workspace: team, thing: starter }, context), { kind: "removed" });
		assert.deepEqual(linkedIn(), [studio]);
	});

	// Astra, ERNDL-1408 round 1.
	it("a fixed and a starter thing keep their own default ticks and link rules; the removal keeps a starter linked elsewhere", async () => {
		const ann = await fixedWorld();
		FIXED.things = [
			{ kind: Badge, name: "Fixed", input: {}, fixed: true },
			{ kind: Fixture, name: "Starter", input: { text: "part" }, without: { everyone: "all" }, fixed: false },
		];
		const made = await room(nycode, ann);
		const starter = String(thingsOf(Fixture.name)[0]?.thing);
		const fixed = String(thingsOf(Badge.name)[0]?.thing);
		/** `thing`'s tick rows on disk, as `<party kind> <tick>`. */
		const ticks = (thing: string) =>
			w
				.rows("ticks")
				.filter((tick) => tick.thing === thing)
				.map((tick) => `${JSON.parse(String(tick.party)).kind} ${tick.tick}`)
				.sort();
		assert.deepEqual(ticks(starter), ["agents use", "person use"]);
		assert.deepEqual(ticks(fixed), ["everyone use", "person use"]);
		await store.link({ workspace: nycode, thing: starter }, context);
		assert.equal(await refusal(store.link({ workspace: nycode, thing: fixed }, context)), "invalid fixedHereOnly");
		await store.removeWorkspace({ workspace: made }, context);
		await eventually(
			() => w.runs("things.remove"),
			(n) => n === 0,
		);
		assert.deepEqual(thingsOf(Badge.name), []);
		assert.deepEqual(
			w
				.rows("links")
				.filter((link) => link.thing === starter)
				.map((link) => link.workspace),
			[nycode],
		);
	});

	it("only a workspace kind's `making` names them: the wire's makes take no `fixed`", async () => {
		const team = await plain(nycode);
		const ada = await person("Ada", team);
		await make(team, ada.party, MAKE_ANY);
		await holding(ada.principal, team, async (ref, ctx) => {
			await until(ref.state, () => ref.makeWorkspace !== undefined, within("Make", ctx));
			const fixed = [{ kind: Seeded.name, name: "s", input: {} }];
			const asked = { kind: Plain.name, name: "p", input: {}, fixed } as Parameters<
				NonNullable<typeof ref.makeWorkspace>
			>[0];
			assert.match(await refusal(ref.makeWorkspace!(asked, ctx)), /^invalid/);
			assert.match(await refusal(ref.makeThing!({ ...asked, kind: Seeded.name }, ctx)), /^invalid/);
			// The same calls without `fixed` are made: the field alone is refused.
			const { fixed: _, ...plainAsk } = asked as typeof asked & { fixed: unknown };
			assert.ok((await ref.makeWorkspace!(plainAsk, ctx)).workspace);
			assert.ok((await ref.makeThing!({ ...plainAsk, kind: Seeded.name }, ctx)).thing);
		});
	});

	it("a private make is one commit: Leo, present in Team, never sees the room or its fixed thing", async (t) => {
		const ada = await fixedWorld();
		const team = await plain(nycode);
		const leo = await person("Leo", team);
		const leoKey = `person:${leo.party.kind === "person" ? leo.party.person : ""}`;
		// What Team gives Leo, live, its first value and every change kept (server code's view of his answers there).
		const gives = await w.host.get(Gives, { workspace: team, caller: leoKey }, context);
		t.after(() => gives.release());
		const given: string[][] = [Object.keys(gives.answers.value)];
		(await gives.answers.watch(context)).start(async (call) => {
			if (call.kind === "value") given.push(Object.keys(call.value));
		});
		let secret = "";
		let fixture = "";
		await w.host.root(
			async (ctx) => {
				const held = await ctx.get(Workspace, { workspace: team });
				const seen: string[][] = [];
				(await held.children.watch(ctx)).start(async (call) => {
					if (call.kind === "value") seen.push(call.value.rows.map(({ id }) => id));
				});
				secret = await room(team, ada, false, "Secret");
				fixture = String(thingsOf(Fixture.name)[0]?.thing);
				// What the secret room gives Leo: nothing, from its first value on.
				const inSecret = await w.host.get(Gives, { workspace: secret, caller: leoKey }, context);
				t.after(() => inSecret.release());
				assert.deepEqual(inSecret.answers.value, {});
				const [line] = (await store.workspaces.one.page({ workspace: secret }, 1, context)).items;
				assert.equal(line?.showsPeople, false);
				// Neither the room's own rows nor its fixed thing's give Everyone anything.
				const everyone = w
					.rows("ticks")
					.filter(
						(tick) => (tick.thing === secret || tick.thing === fixture) && tick.party === '{"kind":"everyone"}',
					);
				assert.deepEqual(everyone, []);
				assert.equal(await store.answerOf({ workspace: secret, thing: fixture, caller: leoKey }, context), null);
				// A shared room made after it shows: every value Leo's list held, through both commits, lacks the secret
				// one, and the shared one was seen.
				const shared = await room(team, ada);
				await until(held.children, (value) => value.rows.length === 1, within("the shared room", ctx));
				assert.ok(
					seen.every((ids) => !ids.includes(secret)),
					JSON.stringify(seen),
				);
				assert.ok(seen.some((ids) => ids.includes(shared)));
			},
			context,
			{ principal: leo.principal },
		);
		// Nothing Team gave Leo ever named the secret room or its fixed thing; he can't hold the room at all.
		assert.ok(
			given.every((keys) => !keys.includes(secret) && !keys.includes(fixture)),
			JSON.stringify(given),
		);
		await assert.rejects(holding(leo.principal, secret, async () => {}));
	});
});
