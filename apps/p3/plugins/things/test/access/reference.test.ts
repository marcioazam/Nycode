// The access index against the reference (the prototype's randomized proof, ported): random trees, things, persons,
// groups (some outside), agents and sources, written through `ThingsStore`; watchers holding `Gives`; then hundreds of
// random writes. After every write the dumb reference (`reference.ts`, reading the store's file) must say what every
// watcher was last told and what a sample of fresh questions answer; a watcher told what it already had fails the run.
// Two seeds also run a second index that forgets all the time (at most 2 unwatched workspaces kept), told that every
// workspace and person changed after each write. The index's own mechanics follow: reads and computations counted,
// forgetting, a watcher stopped in the middle of a change.

import assert from "node:assert/strict";
import { describe, it, type TestContext } from "node:test";
import { BACKGROUND_CONTEXT as context, type FollowObserver, isChordError, type Reference } from "@nycode/p3/v1";
import { AccessIndex, type Answers } from "../../access/access.ts";
import { lookupOf, readerOf } from "../../access/reader.ts";
import { Gives, ThingsStore } from "../../contract.server.ts";
import { MAKE_ANY, makeTick, OPEN, type Party, type Source } from "../../contract.ts";
import { THINGS_PLUGIN, WorkspaceKind } from "../../workspace/workspaces.ts";
import { BOARD_PLUGIN, Board, Defaults, Login, SPACES, SPACES_PLUGIN, TestSession } from "../kinds.ts";
import {
	answersFrom,
	type Caller,
	type Everything,
	type KindTicks,
	kindTicksOf,
	readEverything,
} from "../reference.ts";
import { type World, world } from "../world.ts";

const TICKS = ["read", "write", "draw", "moderate", "read", "write", "draw", "moderate", "bash", "look"];
const KINDS: KindTicks = kindTicksOf([Board, WorkspaceKind, Defaults, TestSession, Login]);
/** The ticks a workspace's own grants name in the random writes: its workspace ticks and Make ticks. */
const OWN_TICKS = [
	makeTick(Defaults),
	makeTick(TestSession),
	"link",
	"hide",
	"configure",
	"managePeople",
	"manageAccess",
	MAKE_ANY,
	makeTick(Board),
	makeTick(WorkspaceKind),
	OPEN,
];
const MAX_DEPTH = 6;

/** A small seeded random number generator (mulberry32). */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** The answers in a stable order, for comparing. */
const sorted = (answers: Readonly<Record<string, unknown>>) =>
	Object.entries(answers).sort(([a], [b]) => (a < b ? -1 : 1));

/** A caller as `Gives` names it. */
function callerKey(caller: Caller): string {
	return caller.kind === "person" ? `person:${caller.person}` : `worker:${caller.session}`;
}

/** One watcher: what it holds, what it was told last and how often. */
type Watcher = { workspace: string; caller: Caller; last: Answers; calls: number; stop: () => void };

/** One random world and its run. */
class Run {
	readonly random: () => number;
	readonly workspaces: string[] = [];
	readonly parents = new Map<string, string>();
	readonly depth = new Map<string, number>();
	readonly things: string[] = [];
	readonly persons: string[] = [];
	readonly groups: string[] = [];
	readonly links: { workspace: string; thing: string }[] = [];
	readonly sources: Source[];
	readonly w: World;
	store!: Reference<typeof ThingsStore>;

	constructor(w: World, seed: number) {
		this.w = w;
		this.random = seeded(seed);
		this.sources = [
			{ kind: "plugin", plugin: BOARD_PLUGIN },
			{ kind: "thing", thing: "share-one" },
			{ kind: "thing", thing: "share-two" },
			{ kind: "plugin", plugin: "mario" },
		];
	}

	below = (n: number) => Math.floor(this.random() * n);
	pick = <T>(list: readonly T[]): T => list[this.below(list.length)] as T;
	chance = (p: number) => this.random() < p;
	/** A workspace, more often one made early (near the root). */
	nearTheRoot = () => this.pick(this.workspaces.slice(0, 1 + this.below(1 + this.below(this.workspaces.length))));
	someTicks = () => [...new Set(TICKS.filter(() => this.chance(0.2)))];
	/** A tick of the test kind, or now and then `OPEN`. */
	someTick = () => (this.chance(0.12) ? OPEN : this.pick(TICKS));

	someMember(): Party {
		const roll = this.random();
		if (roll < 0.4) return { kind: "person", person: this.pick(this.persons) };
		if (roll < 0.75) return { kind: "group", group: this.pick(this.groups) };
		return { kind: "agent", session: this.pick(this.workspaces) };
	}

	someParty(): Party {
		const roll = this.random();
		if (roll < 0.3) return { kind: "everyone" };
		if (roll < 0.5) return { kind: "agents" };
		return this.someMember();
	}

	someCaller(): Caller {
		const roll = this.random();
		if (roll < 0.6) return { kind: "person", person: this.pick(this.persons) };
		if (roll < 0.65) return { kind: "person", person: "nobody-made-this-person" };
		return { kind: "agent", session: this.pick(this.workspaces) };
	}

	/** A place where a thing is linked (if any is), so grants land where they count. */
	someLink() {
		return this.links.length > 0 && this.chance(0.85)
			? this.pick(this.links)
			: { workspace: this.pick(this.workspaces), thing: this.pick(this.things) };
	}

	/** A workspace at or below `workspace`, often. */
	atOrBelow(workspace: string): string {
		const under = this.workspaces.filter((w) => this.isAtOrBelow(w, workspace));
		return this.chance(0.8) ? this.pick(under) : this.pick(this.workspaces);
	}

	isAtOrBelow(w: string, above: string): boolean {
		for (let at: string | undefined = w; at !== undefined; at = this.parents.get(at)) if (at === above) return true;
		return false;
	}

	async setUp(): Promise<void> {
		this.store = await this.w.host.get(ThingsStore, {}, context);
		const [nycode] = (await this.store.workspaces.children.page({ parent: "" }, 1, context)).items;
		this.workspaces.push(nycode!.workspace);
		this.depth.set(nycode!.workspace, 0);
		const plugin: Source = { kind: "plugin", plugin: "test" };
		for (let i = 0; i < 8; i++)
			this.persons.push(await this.store.createPerson({ name: `p${i}`, madeBy: plugin }, context));
		await this.store.setOwner({ person: this.persons[7]!, owner: true }, context);
		for (let i = 0; i < 5; i++) {
			const managedBy = i === 3 ? ({ kind: "thing", thing: "share-one" } as const) : ({ kind: "people" } as const);
			this.groups.push(await this.store.makeGroup({ name: `g${i}`, managedBy, outside: i % 2 === 1 }, context));
		}
		for (let i = 0; i < 10; i++) {
			this.things.push(
				await this.store.create(
					{ kind: Board.name, name: `t${i}`, workspace: nycode!.workspace, by: plugin },
					context,
				),
			);
			this.links.push({ workspace: nycode!.workspace, thing: this.things[i]! });
		}
		// Three of a kind that stacks `nearest` (decision 75): linked nearer later, they replace the farther below.
		for (let i = 0; i < 3; i++) {
			const thing = await this.store.create(
				{ kind: Defaults.name, name: `d${i}`, workspace: nycode!.workspace, by: plugin },
				context,
			);
			this.things.push(thing);
			this.links.push({ workspace: nycode!.workspace, thing });
		}
	}

	/** One random write; one the store refuses (`invalid`) leaves the disk as it was. */
	async write(): Promise<void> {
		try {
			await this.#write();
		} catch (error) {
			if (!isChordError(error, "invalid")) throw error;
		}
	}

	async #write(): Promise<void> {
		const s = this.store;
		const roll = this.below(100);
		if (roll < 8) {
			const parent = this.pick(this.workspaces.filter((w) => (this.depth.get(w) ?? 0) < MAX_DEPTH));
			const by: Source = { kind: "plugin", plugin: "test" };
			// Some are leaves (sessions): a workspace under one is refused; the agents may make what anyone makes there.
			const kind = this.chance(0.25) ? TestSession.name : "things.workspace";
			const id = await s.createWorkspace({ kind, name: "w", parent, by }, context);
			this.workspaces.push(id);
			this.parents.set(id, parent);
			this.depth.set(id, (this.depth.get(parent) ?? 0) + 1);
			if (this.chance(0.1)) await s.setDefaults({ workspace: id, showsThings: false }, context);
			if (this.chance(0.1)) await s.setDefaults({ workspace: id, showsPeople: false }, context);
			if (this.chance(0.7))
				await s.putParty({ workspace: id, party: { kind: "agent", session: id }, source: by }, context);
		} else if (roll < 12) {
			const shown = this.chance(0.7);
			await s.setDefaults(
				{
					workspace: this.pick(this.workspaces),
					...(this.chance(0.5) ? { showsThings: shown } : { showsPeople: shown }),
				},
				context,
			);
		} else if (roll < 24) {
			const workspace = this.nearTheRoot();
			const index = this.below(this.things.length);
			const exists = (await s.things.one.page({ thing: this.things[index]! }, 1, context)).items.length > 0;
			if (exists) await s.link({ workspace, thing: this.things[index]! }, context);
			else
				this.things[index] = await s.create(
					{
						// Some of a kind that stacks `nearest` (decision 75): a nearer one replaces it below.
						kind: this.chance(0.3) ? Defaults.name : Board.name,
						name: "t",
						workspace,
						by: { kind: "person", person: this.pick(this.persons) },
					},
					context,
				);
			const thing = this.things[index]!;
			this.links.push({ workspace, thing });
			const plugin: Source = { kind: "plugin", plugin: BOARD_PLUGIN };
			for (const party of [{ kind: "everyone" }, { kind: "agents" }] as const) {
				if (this.chance(0.8)) {
					const grants = this.someTicks().map((tick) => ({ workspace, thing, party, tick, gives: true }));
					await s.setGrants({ source: plugin, grants }, context);
				}
			}
		} else if (roll < 27) {
			await s.unlink(this.someLink(), context);
		} else if (roll < 39) {
			await s.putParty(
				{
					workspace: this.chance(0.7) ? this.nearTheRoot() : this.pick(this.workspaces),
					party: this.someMember(),
					source: this.pick(this.sources),
				},
				context,
			);
		} else if (roll < 43) {
			await s.removeParty({ workspace: this.pick(this.workspaces), party: this.someMember() }, context);
		} else if (roll < 53) {
			const item = this.chance(0.5)
				? ({ kind: "thing", thing: this.pick(this.things) } as const)
				: ({ kind: "party", party: this.someMember() } as const);
			await s.setSwitch(
				{ workspace: this.pick(this.workspaces), item, ...(this.chance(0.2) ? {} : { shown: this.chance(0.5) }) },
				context,
			);
		} else if (roll < 66 && this.chance(0.25)) {
			// A workspace's own grants (item 88): its workspace ticks and Make ticks, given or withheld, or removed.
			const workspace = this.pick(this.workspaces);
			const grants = Array.from({ length: this.chance(0.3) ? 2 : 1 }, () => ({
				workspace,
				thing: workspace,
				party: this.someParty(),
				tick: this.pick(OWN_TICKS),
				...(this.chance(0.85) ? { gives: this.chance(0.75) } : {}),
			}));
			await s.setGrants({ source: this.pick(this.sources), grants }, context);
		} else if (roll < 66) {
			const link = this.someLink();
			// Given, or the source's row removed.
			const grants = Array.from({ length: this.chance(0.2) ? 3 : 1 }, () => ({
				...link,
				party: this.someParty(),
				tick: this.someTick(),
				...(this.chance(0.85) ? { gives: true } : {}),
			}));
			await s.setGrants({ source: this.pick(this.sources), grants }, context);
		} else if (roll < 76) {
			const link = this.someLink();
			// Withheld at or below the link, or the source's row removed.
			const [workspace, party] = [this.atOrBelow(link.workspace), this.someParty()];
			const grants = Array.from({ length: this.chance(0.3) ? 2 : 1 }, () => ({
				workspace,
				thing: link.thing,
				party,
				tick: this.someTick(),
				...(this.chance(0.85) ? { gives: false } : {}),
			}));
			await s.setGrants({ source: this.pick(this.sources), grants }, context);
		} else if (roll < 84) {
			await s.addToGroup(
				{ group: this.pick(this.groups), person: this.pick(this.persons), source: this.pick(this.sources) },
				context,
			);
		} else if (roll < 88) {
			await s.removeFromGroup(
				{ group: this.pick(this.groups), person: this.pick(this.persons), source: this.pick(this.sources) },
				context,
			);
		} else if (roll < 93) {
			await s.setOwner({ person: this.pick(this.persons), owner: this.chance(0.15) }, context);
		} else if (roll < 94) {
			await s.deleteEverythingFrom({ source: this.pick(this.sources) }, context);
		} else {
			await s.create(
				{
					kind: Board.name,
					name: "t",
					workspace: this.pick(this.workspaces),
					by: this.chance(0.5)
						? { kind: "person", person: this.pick(this.persons) }
						: { kind: "agent", session: this.pick(this.workspaces) },
				},
				context,
			);
		}
	}
}

/** The store's answers for (`workspace`, `caller`) now: a `Gives` held for the question and released. */
async function asked(w: World, workspace: string, caller: Caller): Promise<Answers> {
	const gives = await w.host.get(Gives, { workspace, caller: callerKey(caller) }, context);
	try {
		return gives.answers.value;
	} finally {
		gives.release();
	}
}

/** A watcher of `Gives`: checks each call tells something new. */
async function watch(w: World, workspace: string, caller: Caller): Promise<Watcher> {
	const gives = await w.host.get(Gives, { workspace, caller: callerKey(caller) }, context);
	const watching = await gives.answers.watch(context);
	const watcher: Watcher = { workspace, caller, last: watching.value, calls: 0, stop: () => {} };
	watching.start(async (call) => {
		if (call.kind !== "value") return;
		assert.notDeepEqual(sorted(call.value), sorted(watcher.last), "told the answers it already had");
		watcher.last = call.value;
		watcher.calls++;
	});
	watcher.stop = () => {
		void watching.stop();
		gives.release();
	};
	return watcher;
}

/** A turn for followed values to reach their watches. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

/** Runs seed `seed`: `writes` random writes after the setup; with `forgetting`, the second index too. */
async function run(t: TestContext, seed: number, writes: number, forgetting: boolean): Promise<void> {
	const w = await world(context, [SPACES]);
	t.after(() => w.close(context));
	const r = new Run(w, seed);
	await r.setUp();
	for (let i = 0; i < 250; i++) await r.write();
	const watchers = new Set<Watcher>();
	const startWatcher = async () => watchers.add(await watch(w, r.pick(r.workspaces), r.someCaller()));
	for (let i = 0; i < 40; i++) await startWatcher();
	const second = forgetting ? new SecondIndex(r) : undefined;
	await second?.start(10);
	let sampled = 0;
	let withTicks = 0;
	let withOwn = 0;
	for (let step = 0; step < writes; step++) {
		await r.write();
		await second?.changed();
		await settle();
		if (r.chance(0.1)) {
			const stopped = r.pick([...watchers]);
			stopped.stop();
			watchers.delete(stopped);
			await startWatcher();
		}
		const all = readEverything(w.path);
		for (const watcher of watchers) {
			assert.deepEqual(
				sorted(watcher.last),
				sorted(answersFrom(all, KINDS, watcher.workspace, watcher.caller)),
				`step ${step}: a watcher is behind`,
			);
		}
		for (let i = 0; i < 5; i++) {
			const [workspace, caller] = [r.pick(r.workspaces), r.someCaller()];
			const answers = await asked(w, workspace, caller);
			assert.deepEqual(
				sorted(answers),
				sorted(answersFrom(all, KINDS, workspace, caller)),
				`step ${step}: a question`,
			);
			sampled++;
			if (Object.values(answers).some((answer) => answer.ticks.length > 0)) withTicks++;
			const own = answers[workspace];
			if (own !== undefined && (own.ticks.length > 0 || (own.makes?.length ?? 0) > 0)) withOwn++;
		}
		second?.check(all, step);
	}
	// A fresh index (the store's next object, after a reload) answers the same, for every workspace and caller.
	await w.reload("@earendil-works/p3-things", context);
	const all = readEverything(w.path);
	for (const workspace of r.workspaces) {
		for (const caller of [
			...r.persons.map((person) => ({ kind: "person", person }) as const),
			{ kind: "agent", session: workspace } as const,
		]) {
			assert.deepEqual(
				sorted(await asked(w, workspace, caller)),
				sorted(answersFrom(all, KINDS, workspace, caller)),
			);
		}
	}
	const calls = [...watchers].reduce((sum, watcher) => sum + watcher.calls, 0);
	for (const watcher of watchers) watcher.stop();
	assert.ok(withTicks / sampled > 0.1, `only ${withTicks} of ${sampled} questions gave ticks`);
	// The world had leaves (their ceiling) and things of a `nearest` kind (their stacking) in it.
	assert.ok([...all.workspaceKinds.values()].includes(TestSession.name), "no leaf was made");
	assert.ok(
		all.links.some((link) => link.of === Defaults.name),
		"no nearest thing was linked",
	);
	assert.ok(withOwn / sampled > 0.05, `only ${withOwn} of ${sampled} questions gave a workspace's own ticks or makes`);
	assert.ok(calls > 30, `watchers were told only ${calls} times`);
	assert.deepEqual(w.errors, []);
	t.diagnostic(
		`seed ${seed}: ${r.workspaces.length} workspaces, ${sampled} questions (${Math.round((100 * withTicks) / sampled)}% with ticks, ${Math.round((100 * withOwn) / sampled)}% with own ticks or makes), ${calls} watcher calls`,
	);
}

/**
 * A second index over the store's named queries that keeps at most 2 unwatched workspaces, told that everything
 * changed after each write: forgetting all the time must keep every answer right.
 */
class SecondIndex {
	readonly #r: Run;
	readonly #index: AccessIndex;
	readonly #watchers: { workspace: string; caller: Caller; last: Answers }[] = [];

	constructor(r: Run) {
		this.#r = r;
		this.#index = new AccessIndex(
			readerOf(r.store, () => LOOKUP, new Set()),
			() => LOOKUP,
			context,
			2,
		);
	}

	async start(count: number): Promise<void> {
		for (let i = 0; i < count; i++) {
			const [workspace, caller] = [this.#r.pick(this.#r.workspaces), this.#r.someCaller()];
			const watcher = { workspace, caller, last: {} as Answers };
			const observer: FollowObserver<unknown> = {
				advance: (call) => {
					if (call.kind !== "value") return;
					assert.notDeepEqual(
						sorted(call.value as Answers),
						sorted(watcher.last),
						"the second index told what it had",
					);
					watcher.last = call.value as Answers;
				},
				end: () => assert.fail("the second index ended a watcher"),
			};
			const attached = await this.#index.attach(workspace, caller, observer, context);
			watcher.last = attached!.value;
			this.#watchers.push(watcher);
		}
	}

	async changed(): Promise<void> {
		await changed(this.#index, { workspaces: new Set(this.#r.workspaces), persons: new Set(this.#r.persons) });
		this.#index.forgetUnwatched();
	}

	check(all: Everything, step: number): void {
		for (const watcher of this.#watchers) {
			assert.deepEqual(
				sorted(watcher.last),
				sorted(answersFrom(all, KINDS, watcher.workspace, watcher.caller)),
				`step ${step}: the second index is behind`,
			);
		}
		assert.ok(this.#index.loaded().workspaces <= this.#watched() + 2 + MAX_DEPTH * this.#watchers.length);
	}

	#watched(): number {
		return new Set(this.#watchers.map(({ workspace }) => workspace)).size;
	}
}

/** Tells `index` that a commit wrote `touched` (a commit of nothing, followed as one that touched them). */
function changed(index: AccessIndex, touched: { workspaces: Set<string>; persons: Set<string> }): Promise<null> {
	return index.commit(async (into) => {
		for (const id of touched.workspaces) into.workspaces.add(id);
		for (const id of touched.persons) into.persons.add(id);
		return null;
	});
}

/** The test kind as the store's index looks kinds up. */
const LOOKUP = lookupOf(
	new Map([
		[Board.name, { plugin: BOARD_PLUGIN, value: Board.info }],
		[WorkspaceKind.name, { plugin: THINGS_PLUGIN, value: WorkspaceKind.info }],
		[Defaults.name, { plugin: SPACES_PLUGIN, value: Defaults.info }],
		[TestSession.name, { plugin: SPACES_PLUGIN, value: TestSession.info }],
		[Login.name, { plugin: SPACES_PLUGIN, value: Login.info }],
	]),
);

describe("the index against the reference", () => {
	for (const seed of [1, 2, 3, 4, 5, 6]) {
		it(`random writes agree with the reference, seed ${seed}`, (t) => run(t, seed, 150, false));
	}
	for (const seed of [7, 8]) {
		it(`the same with an index that forgets all the time, seed ${seed}`, (t) => run(t, seed, 150, true));
	}
});
