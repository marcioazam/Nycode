// The World's access against the reference model (testing.md: the differential test, main's randomized proof ported
// from the access index): random trees (plain workspaces and leaves), things (some of a `nearest` kind), persons (the
// machine's owner among them), groups (some outside), agents and sources, written through `ThingsStore`; watchers
// holding `Gives`; then random writes, renames, archives and restores among them. After every write the dumb reference
// (`reference.ts`, reading the store's file) must say what every watcher was last told and what a sample of fresh
// questions answer; a watcher told what it already had fails the run; after the run the store's next object (a reload)
// answers the same. Every answer read as data equals the ticks a reference held as that caller is granted (Chord's
// closure: Write given alone answers Read too), after random writes. The World's own mechanics follow, counted: what a
// change asks (a rename only the views showing the thing, a write deciding no access nothing), what is memoized
// (containers and watched workspaces, never a leaf nobody watches), group views asked only by the commits that touch
// them, answers that never change once handed out, the end of an attempt.

import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	type FollowObserver,
	isChordError,
	type P4Principal,
	type Reference,
	ticksOf,
} from "@earendil-works/p4/v1";
import { Gives, ThingsStore } from "../../../contract.server.ts";
import type { CleanupSource, Party, Source } from "../../../contract.ts";
import { Workspace, WorkspaceContractKind } from "../../../workspaces/workspace.ts";
import type { Answers, World as TheWorld } from "../../../world/world.ts";
import {
	BOARD_PLUGIN,
	Board,
	Defaults,
	Login,
	Seeded,
	TestArea,
	TestLeaf,
	TestSession,
	Tools,
} from "../../kinds/kinds.ts";
import {
	answersFrom,
	type Caller,
	type KindTicks,
	kindTicksOf,
	type MakeKinds,
	readEverything,
} from "../rules/reference.ts";
import { seeded } from "../seeded.ts";
import { type World, world, worldWithEngine } from "../world.ts";

/** The workspace ticks a row may name, as `Workspace` declares them (its internal `make` never), and Make ticks. */
const WORKSPACE_TICKS = [
	...ticksOf(Workspace)
		.map(({ name }) => name)
		.filter((name) => name !== "make"),
	"@make:*",
	"@make:test.board",
	"@make:test.login",
	"@make:things.plain",
	"@make:test.leaf",
	"@make:test.area",
];

const TICKS = ["read", "write", "draw", "moderate", "read", "write", "draw", "moderate", "bash", "look"];
export const KINDS: KindTicks = kindTicksOf([Board, WorkspaceContractKind, Defaults, Login]);

/** The kinds as `makes` reads them, written out (no code of the plugin): the world's registered ones. */
export const MAKE_KINDS: MakeKinds = [
	{ name: Board.name, makers: "anyone", agents: true },
	{ name: Defaults.name, makers: "anyone", agents: true },
	{ name: Login.name, makers: "people", agents: true },
	{ name: Tools.name, makers: "plugin", agents: true },
	{ name: Seeded.name, makers: "anyone", agents: true },
	{ name: "things.nycode", makers: "plugin", agents: true, workspace: { leaf: false } },
	{ name: "things.plain", makers: "people", agents: true, workspace: { leaf: false } },
	{ name: TestLeaf.name, makers: "anyone", agents: true, workspace: { leaf: true } },
	{
		name: TestArea.name,
		makers: "anyone",
		agents: true,
		workspace: { leaf: false, madeIn: ["things.plain"] },
	},
	{ name: TestSession.name, makers: "anyone", agents: true, workspace: { leaf: true } },
];
const MAX_DEPTH = 6;

/** The answers in a stable order, for comparing. */
export const sorted = (answers: Readonly<Record<string, unknown>>) =>
	Object.entries(answers).sort(([a], [b]) => (a < b ? -1 : 1));

/** A caller as `Gives` names it. */
export function callerKey(caller: Caller): string {
	switch (caller.kind) {
		case "person":
			return `person:${caller.person}`;
		case "agent":
			return `worker:${caller.session}`;
		case "agents":
			return "agents";
	}
}

/** One watcher: what it holds, what it was told last and how often. */
export type Watcher = { workspace: string; caller: Caller; last: Answers; calls: number; stop: () => void };

/** One random world and its run. */
export class Run {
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
	renames = 0;
	/** Whether the random writes archive and restore workspaces too (the differential run's). */
	readonly archiving: boolean;
	/** Archives and restores that took or brought back a workspace. */
	archives = 0;
	restores = 0;

	constructor(w: World, seed: number, writes: { readonly archiving: boolean } = { archiving: false }) {
		this.w = w;
		this.archiving = writes.archiving;
		this.random = seeded(seed);
		this.sources = [
			{ kind: "plugin", plugin: BOARD_PLUGIN },
			{ kind: "thing", thing: "share-one" },
			{ kind: "thing", thing: "share-two" },
			{ kind: "manual" },
		];
	}

	below = (n: number) => Math.floor(this.random() * n);
	pick = <T>(list: readonly T[]): T => list[this.below(list.length)] as T;
	chance = (p: number) => this.random() < p;
	/** A workspace, more often one made early (near the root). */
	nearTheRoot = () => this.pick(this.workspaces.slice(0, 1 + this.below(1 + this.below(this.workspaces.length))));
	someTicks = () => [...new Set(TICKS.filter(() => this.chance(0.2)))];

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
		// The Agents party: what every session's agents get (`Gives` for the key `agents`).
		if (roll < 0.72) return { kind: "agents" };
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
		for (let i = 0; i < 7; i++)
			this.persons.push(await this.store.createPerson({ name: `p${i}`, madeBy: plugin }, context));
		// The machine's owner, the one person with the owner flag.
		this.persons.push((await this.store.machineOwner({}, context)).person);
		for (let i = 0; i < 5; i++) {
			const managedBy = i === 3 ? ({ kind: "thing", thing: "share-one" } as const) : ({ kind: "people" } as const);
			this.groups.push(await this.store.makeGroup({ name: `g${i}`, managedBy, outside: i % 2 === 1 }, context));
		}
		// Nycode's own Guests group (an outside group Nycode manages, put in there): its members count as it only, its ticks
		// live (the board's guests defaults where the Everyone row gives them).
		const guests = await this.store.makeGroup(
			{ name: "Guests", managedBy: { kind: "workspace", workspace: nycode!.workspace }, outside: true },
			context,
		);
		await this.store.putParty(
			{ workspace: nycode!.workspace, party: { kind: "group", group: guests }, source: plugin },
			context,
		);
		this.groups.push(guests);
		for (let i = 0; i < 10; i++) {
			this.things.push(await this.make(Board.name, `t${i}`, nycode!.workspace, plugin));
			this.links.push({ workspace: nycode!.workspace, thing: this.things[i]! });
		}
		// One of a kind that stacks `nearest` (decision 75; one per workspace: a second here is refused): the random
		// writes make and link more of it nearer, which replace it below.
		const thing = await this.make(Defaults.name, "d0", nycode!.workspace, plugin);
		this.things.push(thing);
		this.links.push({ workspace: nycode!.workspace, thing });
		await this.vetoCase(nycode!.workspace);
	}

	/** The Agents veto's case, for every seed: where it is, the session whose agent sees it, the board. */
	veto!: { readonly session: string; readonly board: string };

	/**
	 * The Agents veto, written for every seed (the random writes seldom line it up): board t0 at Nycode gives session S's
	 * agent Draw by name and the Agents Read; a ✕ Draw on the Agents row in V, S's parent, takes Draw from every agent
	 * route below it, the named one too. Its source is no source the random writes name: they never undo it.
	 */
	async vetoCase(nycode: string): Promise<void> {
		const by: Source = { kind: "thing", thing: "veto-case" };
		const plugin: Source = { kind: "plugin", plugin: "test" };
		const v = await this.store.makeWorkspace(
			{ kind: "things.plain", workspace: nycode, name: "V", input: {}, by: plugin },
			context,
		);
		const session = await this.store.makeWorkspace(
			{ kind: TestLeaf.name, workspace: v, name: "S", input: {}, by: plugin },
			context,
		);
		for (const [id, parent, depth] of [
			[v, nycode, 1],
			[session, v, 2],
		] as const) {
			this.workspaces.push(id);
			this.parents.set(id, parent);
			this.depth.set(id, depth);
		}
		await this.store.putParty({ workspace: session, party: { kind: "agent", session }, source: plugin }, context);
		const board = this.things[0]!;
		await this.store.setTicks(
			{
				source: by,
				ticks: [
					{ workspace: nycode, thing: board, party: { kind: "agent", session }, tick: "draw", gives: true },
					{ workspace: nycode, thing: board, party: { kind: "agents" }, tick: "read", gives: true },
					{ workspace: v, thing: board, party: { kind: "agents" }, tick: "draw", gives: false },
				],
			},
			context,
		);
		this.veto = { session, board };
		// A nearest-stacking thing no random write names (in no list of the run's): its stacking is compared all along.
		await this.make(Defaults.name, "d-fixed", v, by);
	}

	/** The run's workspaces an archive took (`Things.archivedOf`). */
	async archived(): Promise<ReadonlySet<string>> {
		const answers = await this.store.archivedOf({ workspaces: this.workspaces }, context);
		return new Set(answers.filter((a) => a.archived).map((a) => a.workspace));
	}

	make(kind: string, name: string, workspace: string, by: Source): Promise<string> {
		return this.store.make({ kind, name, workspace, input: {}, by }, context);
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
			// Some are leaves (sessions): a workspace under one is refused; some have an app (made in a plain one only).
			const kind = this.chance(0.25) ? TestLeaf.name : this.chance(0.15) ? TestArea.name : "things.plain";
			const id = await s.makeWorkspace({ kind, workspace: parent, name: "w", input: {}, by }, context);
			this.workspaces.push(id);
			this.parents.set(id, parent);
			this.depth.set(id, (this.depth.get(parent) ?? 0) + 1);
			if (this.chance(0.1)) await s.setDefaults({ workspace: id, showsThings: false }, context);
			if (this.chance(0.1)) await s.setDefaults({ workspace: id, showsPeople: false }, context);
			if (this.chance(0.7))
				await s.putParty({ workspace: id, party: { kind: "agent", session: id }, source: by }, context);
		} else if (roll < 12 && this.archiving && this.chance(0.6)) {
			// Archived with its subtree (no workspace of anyone's until restored; below the first level, so most of the
			// tree stays asked), or an archived one restored through the nearest live workspace above it.
			const archived = await this.archived();
			if (this.chance(0.5)) {
				const thing = this.pick(this.workspaces.filter((w) => (this.depth.get(w) ?? 0) >= 2 && !archived.has(w)));
				const parent = this.parents.get(thing);
				if (thing !== undefined && parent !== undefined) {
					await s.setArchived({ parent, thing, archived: true }, context);
					this.archives++;
				}
			} else {
				const thing = this.pick(this.workspaces.filter((w) => archived.has(w)));
				let parent = this.parents.get(thing);
				while (parent !== undefined && archived.has(parent)) parent = this.parents.get(parent);
				if (thing !== undefined && parent !== undefined) {
					await s.setArchived({ parent, thing, archived: false }, context);
					this.restores++;
				}
			}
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
				this.things[index] = await this.make(this.chance(0.3) ? Defaults.name : Board.name, "t", workspace, {
					kind: "person",
					person: this.pick(this.persons),
				});
			const thing = this.things[index]!;
			this.links.push({ workspace, thing });
			const plugin: Source = { kind: "plugin", plugin: BOARD_PLUGIN };
			for (const party of [{ kind: "everyone" }, { kind: "agents" }] as const) {
				if (this.chance(0.8)) {
					const grants = this.someTicks().map((tick) => ({ workspace, thing, party, tick, gives: true }));
					await s.setTicks({ source: plugin, ticks: grants }, context);
				}
			}
		} else if (roll < 27) {
			await s.unlink(this.someLink(), context);
		} else if (roll < 30) {
			// A rename: a fact that decides no access, patched by key (decision 176).
			const thing = this.chance(0.3) ? this.pick(this.workspaces) : this.pick(this.things);
			await s.rename({ thing, name: `n${this.below(1000)}` }, context);
			this.renames++;
		} else if (roll < 40) {
			await s.putParty(
				{
					workspace: this.chance(0.7) ? this.nearTheRoot() : this.pick(this.workspaces),
					party: this.someMember(),
					source: this.pick(this.sources),
				},
				context,
			);
		} else if (roll < 44) {
			await s.removeParty({ workspace: this.pick(this.workspaces), party: this.someMember() }, context);
		} else if (roll < 54) {
			const item = this.chance(0.5)
				? ({ kind: "thing", thing: this.pick(this.things) } as const)
				: ({ kind: "party", party: this.someMember() } as const);
			await s.setSwitch(
				{ workspace: this.pick(this.workspaces), item, ...(this.chance(0.2) ? {} : { shown: this.chance(0.5) }) },
				context,
			);
		} else if (roll < 66 && this.chance(0.25)) {
			// A workspace's own grants (item 88): its workspace ticks, given or withheld, or removed.
			const workspace = this.pick(this.workspaces);
			const grants = Array.from({ length: this.chance(0.3) ? 2 : 1 }, () => ({
				workspace,
				thing: workspace,
				party: this.someParty(),
				tick: this.pick(WORKSPACE_TICKS),
				...(this.chance(0.85) ? { gives: this.chance(0.75) } : {}),
			}));
			await s.setTicks({ source: this.pick(this.sources), ticks: grants }, context);
		} else if (roll < 66) {
			const link = this.someLink();
			// Given, or the source's row removed.
			const grants = Array.from({ length: this.chance(0.2) ? 3 : 1 }, () => ({
				...link,
				party: this.someParty(),
				tick: this.pick(TICKS),
				...(this.chance(0.85) ? { gives: true } : {}),
			}));
			await s.setTicks({ source: this.pick(this.sources), ticks: grants }, context);
		} else if (roll < 76) {
			const link = this.someLink();
			// Withheld at or below the link, or the source's row removed.
			const [workspace, party] = [this.atOrBelow(link.workspace), this.someParty()];
			const grants = Array.from({ length: this.chance(0.3) ? 2 : 1 }, () => ({
				workspace,
				thing: link.thing,
				party,
				tick: this.pick(TICKS),
				...(this.chance(0.85) ? { gives: false } : {}),
			}));
			await s.setTicks({ source: this.pick(this.sources), ticks: grants }, context);
		} else if (roll < 86) {
			await s.addToGroup(
				{ group: this.pick(this.groups), person: this.pick(this.persons), source: this.pick(this.sources) },
				context,
			);
		} else if (roll < 91) {
			await s.removeFromGroup(
				{ group: this.pick(this.groups), person: this.pick(this.persons), source: this.pick(this.sources) },
				context,
			);
		} else if (roll < 92) {
			// An automated source: what was done by hand (`manual`) is no cleanup's.
			const automated = this.sources.filter((source): source is CleanupSource => source.kind !== "manual");
			await s.deleteEverythingFrom({ source: this.pick(automated) }, context);
		} else {
			await this.make(
				Board.name,
				"t",
				this.pick(this.workspaces),
				this.chance(0.5)
					? { kind: "person", person: this.pick(this.persons) }
					: { kind: "agent", session: this.pick(this.workspaces) },
			);
		}
	}
}

/** The store's answers for (`workspace`, `caller`) now: a `Gives` held for the question and released. */
export async function asked(w: World, workspace: string, caller: Caller): Promise<Answers> {
	const gives = await w.host.get(Gives, { workspace, caller: callerKey(caller) }, context);
	try {
		return gives.answers.value;
	} finally {
		gives.release();
	}
}

/** A watcher of `Gives`: checks each call tells something new. */
export async function watch(w: World, workspace: string, caller: Caller): Promise<Watcher> {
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
export const settle = () => new Promise((resolve) => setImmediate(resolve));

/** Runs seed `seed`: `writes` random writes after the setup. */
export async function run(t: TestContext, seed: number, writes: number): Promise<void> {
	const w = await world(context);
	t.after(() => w.close(context));
	const r = new Run(w, seed, { archiving: true });
	await r.setUp();
	// The veto's case, before any random write: the agent of S gets Read, not Draw, and the reference agrees.
	const agentOfS: Caller = { kind: "agent", session: r.veto.session };
	const vetoed = await watch(w, r.veto.session, agentOfS);
	assert.deepEqual(vetoed.last[r.veto.board]?.ticks, ["read"]);
	assert.deepEqual(
		answersFrom(readEverything(w.path), KINDS, MAKE_KINDS, r.veto.session, agentOfS)[r.veto.board]?.ticks,
		["read"],
	);
	for (let i = 0; i < 250; i++) await r.write();
	// Kept for the whole run: checked after every write as the others are.
	const watchers = new Set<Watcher>([vetoed]);
	const startWatcher = async () => watchers.add(await watch(w, r.pick(r.workspaces), r.someCaller()));
	for (let i = 0; i < 40; i++) await startWatcher();
	let sampled = 0;
	let nearest = 0;
	let withTicks = 0;
	let withOwn = 0;
	let sampledLive = 0;
	for (let step = 0; step < writes; step++) {
		await r.write();
		await settle();
		if (r.chance(0.1)) {
			const stopped = r.pick([...watchers].filter((watcher) => watcher !== vetoed));
			stopped.stop();
			watchers.delete(stopped);
			await startWatcher();
		}
		const all = readEverything(w.path);
		if (all.links.some((link) => link.of === Defaults.name)) nearest++;
		for (const watcher of watchers) {
			assert.deepEqual(
				sorted(watcher.last),
				sorted(answersFrom(all, KINDS, MAKE_KINDS, watcher.workspace, watcher.caller)),
				`step ${step}: a watcher is behind`,
			);
		}
		for (let i = 0; i < 5; i++) {
			const [workspace, caller] = [r.pick(r.workspaces), r.someCaller()];
			const answers = await asked(w, workspace, caller);
			assert.deepEqual(
				sorted(answers),
				sorted(answersFrom(all, KINDS, MAKE_KINDS, workspace, caller)),
				`step ${step}: a question`,
			);
			sampled++;
			// An archived workspace is asked too (it answers nothing); the own ticks are counted over live ones.
			if (all.workspaces.some(({ id }) => id === workspace)) sampledLive++;
			if (Object.entries(answers).some(([thing]) => thing !== workspace)) withTicks++;
			if ((answers[workspace]?.ticks.length ?? 0) > 0) withOwn++;
		}
	}
	// A fresh World (the store's next object, after a reload) answers the same, for every workspace and caller.
	await w.reload("@earendil-works/p4-things", context);
	const all = readEverything(w.path);
	for (const workspace of r.workspaces) {
		for (const caller of [
			...r.persons.map((person) => ({ kind: "person", person }) as const),
			{ kind: "agent", session: workspace } as const,
		]) {
			assert.deepEqual(
				sorted(await asked(w, workspace, caller)),
				sorted(answersFrom(all, KINDS, MAKE_KINDS, workspace, caller)),
			);
		}
	}
	const calls = [...watchers].reduce((sum, watcher) => sum + watcher.calls, 0);
	for (const watcher of watchers) watcher.stop();
	assert.ok(withTicks / sampled > 0.1, `only ${withTicks} of ${sampled} questions gave things`);
	// The world had leaves and things of a `nearest` kind (their stacking) in it, and renames.
	const leaves = w.rows("workspaces").some((row) => row.kind === TestLeaf.name);
	assert.ok(leaves, "no leaf was made");
	assert.ok(nearest > 0, "no nearest thing was linked while the watchers were checked");
	assert.ok(r.renames > 0, "no rename");
	assert.ok(r.archives > 0 && r.restores > 0, `${r.archives} archives, ${r.restores} restores`);
	assert.ok(withOwn / sampledLive > 0.05, `only ${withOwn} of ${sampledLive} questions gave a workspace's own ticks`);
	assert.ok(calls > 30, `watchers were told only ${calls} times`);
	assert.deepEqual(w.errors, []);
	t.diagnostic(
		`seed ${seed}: ${r.workspaces.length} workspaces, ${sampled} questions (${Math.round((100 * withTicks) / sampled)}% with things, ${Math.round((100 * withOwn) / sampled)}% with own ticks), ${r.renames} renames, ${r.archives} archives, ${r.restores} restores, ${calls} watcher calls`,
	);
}

/** The ticks of `Board` (`granted` holds them beside the members they give). */
const BOARD_TICKS: ReadonlySet<string> = new Set(ticksOf(Board.contract).map(({ name }) => name));

/** The principal behind `caller` (no principal is the Agents party). */
export function principalOf(caller: Caller): P4Principal | undefined {
	switch (caller.kind) {
		case "person":
			return { kind: "person", id: caller.person, name: caller.person };
		case "agent":
			return { kind: "worker", session: caller.session };
		case "agents":
			return undefined;
	}
}

/** The ticks a reference to board `thing` in `workspace`, held as `principal`, is granted: Chord's closure. */
export function grantedTicks(w: World, principal: P4Principal, workspace: string, thing: string): Promise<string[]> {
	return w.host.root(
		async (ctx) => {
			const ref = await ctx.get(Board.contract, { workspace, thing }, { readyTimeout: 2000 });
			try {
				return [...ref.granted].filter((name) => BOARD_TICKS.has(name)).sort();
			} finally {
				ref.release();
			}
		},
		context,
		{ principal },
	);
}

/** An observer that keeps what it is told. */
export function told(into: Answers[], ended: string[] = []): FollowObserver<unknown> {
	return {
		advance: (call) => void (call.kind === "value" && into.push(call.value as Answers)),
		end: (end) => void ended.push(end.kind),
	};
}

export const ADA = { kind: "person", person: "ada" } as const;

/** A things host with its World caught at its first commit (counted work reads the World's own indexes). */
export async function counted(t: TestContext): Promise<{
	readonly w: World;
	readonly engine: TheWorld;
	readonly store: Reference<typeof ThingsStore>;
	readonly nycode: string;
	readonly by: Source;
	readonly plain: (parent: string, name: string) => Promise<string>;
	readonly board: (workspace: string, name: string) => Promise<string>;
}> {
	const { w, engine } = await worldWithEngine(context);
	t.after(() => w.close(context));
	const store: Reference<typeof ThingsStore> = await w.host.get(ThingsStore, {}, context);
	const nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
	const by: Source = { kind: "plugin", plugin: "test" };
	const plain = (parent: string, name: string) =>
		store.makeWorkspace({ kind: "things.plain", workspace: parent, name, input: {}, by }, context);
	const board = (workspace: string, name: string) =>
		store.make({ kind: Board.name, workspace, name, input: {}, by }, context);
	return { w, store, engine, nycode, by, plain, board };
}

export const quiet: FollowObserver<unknown> = { advance() {}, end() {} };
