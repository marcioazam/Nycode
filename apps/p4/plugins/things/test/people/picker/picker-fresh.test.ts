// The pickers (`PickerList`, `AgentsPicker`; `picker.ts`, `access-rules.ts`' offering, the invite groups; target §10,
// §14): the persons and groups picker is a whole list, live (a presence change anywhere asks it again), filtered by
// the page's word rule. "people" offers a Manage people or Manage ticks holder the persons and groups present where
// they see people (a guest none); the owner every person and group; a workspace's own groups for a put-in there, also
// put in nowhere; its check (`offers`, at a put-in's turn) is the same rule, read by key (present at the caller's
// topmost places, put in where they see people, or come down to one of their places below such a put-in), so a stale
// pick is refused there. The agents picker offers the session lines' agents a page at a time read now, newest first
// or by name from what is searched (only those the reader may name match a name), its reads counted, its orders the
// ordered cache indexes' own. A party's put-ins are read one at a time, the first that offers it ending the walk.
// Everyone here and the agents are offered to no one.
// After random commits a fresh search of every open picker equals a fresh `offeredTo` over the same caches.
// "inviteGroup" offers the groups managed at or above the workspace whose manager check the caller passes (an owner
// also `people`'s).

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, type TestContext } from "node:test";
import {
	AgentsPicker,
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type P4Principal,
	PickerList,
	type PickerRow,
	type Reference,
	until,
} from "@earendil-works/p4/v1";
import { within } from "../../../../../test/until.ts";
import { ThingsStore } from "../../../contract.server.ts";
import { type Caller, type ManagedBy, managedByKey, type Party, partyKey, type Source } from "../../../contract.ts";
import { compareNames, matchesWords } from "../../../lists/fold.ts";
import type { AgentsAfter } from "../../../lists/lists.ts";
import type { Who } from "../../../world/rules/access-rules.ts";
import { isNamedParty, seesPeople } from "../../../world/rules/rules.ts";
import type { World as Engine } from "../../../world/world.ts";
import { TestSession } from "../../kinds/kinds.ts";
import { seeded } from "../../world/seeded.ts";
import { type World, worldWithEngine } from "../../world/world.ts";
import { probe } from "../../world/world-probe.ts";

const BY: Source = { kind: "plugin", plugin: "test" };

let w: World;
let engine: Engine;
let store: Reference<typeof ThingsStore>;
let nycode: string;

beforeEach(async () => {
	({ w, engine } = await worldWithEngine(context));
	store = await w.host.get(ThingsStore, {}, context);
	nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
});

afterEach(() => w.close(context));

const plain = (parent: string, name: string) =>
	store.makeWorkspace({ kind: "things.plain", workspace: parent, name, input: {}, by: BY }, context);

/** A person put into each of `workspaces`: their principal, party and caller. */
async function person(name: string, ...workspaces: string[]) {
	const id = await store.createPerson({ name, madeBy: BY }, context);
	const party: Party = { kind: "person", person: id };
	for (const workspace of workspaces) await store.putParty({ workspace, party, source: BY }, context);
	const principal: P4Principal = { kind: "person", id, name };
	const caller: Caller = { kind: "person", person: id };
	return { id, party, principal, caller };
}

/** Gives `party` the workspace ticks `ticks` at `workspace` itself (or takes them back: `gives` false). */
const give = (workspace: string, party: Party, ticks: readonly string[], gives = true) =>
	store.setTicks(
		{ source: BY, ticks: ticks.map((tick) => ({ workspace, thing: workspace, party, tick, gives })) },
		context,
	);

/** A picker as a page holds it: its rows now, every page loaded, and a search (answered once its rows are in). */
type Held = {
	readonly ref: Reference<typeof PickerList> | Reference<typeof AgentsPicker>;
	rows(): readonly PickerRow[];
	/** Whether more may follow (the agents' pages: a cursor to read on from; a whole list: never). */
	moreAfter(): boolean;
	all(): Promise<PickerRow[]>;
	search(query: string): Promise<void>;
};

/**
 * Runs `fn` as `principal` holding the picker of `workspace` (`purpose`, searched for `query`): a whole list followed,
 * filtered by the words searched and sorted by name as the page does (`matchesWords`, `compareNames`); for "agents"
 * the agents picker, its pages read by `agents` (each page read now, appended with a repeated key dropped, as the page
 * does).
 */
function picking(
	principal: P4Principal,
	{
		workspace,
		query = "",
		purpose = "people",
	}: { workspace: string; query?: string; purpose?: "people" | "agents" | "inviteGroup" },
	fn: (held: Held, ctx: Ctx<P4Principal>) => Promise<void>,
): Promise<void> {
	return w.host.root(
		async (ctx) => {
			if (purpose === "agents") {
				const ref = await ctx.get(AgentsPicker, { workspace }, { readyTimeout: 500 });
				let pages: { query: string; rows: PickerRow[]; next: AgentsAfter | null } = {
					query: "",
					rows: [],
					next: null,
				};
				const search = async (typed: string) => {
					const page = await ref.agents({ query: typed }, ctx);
					pages = { query: typed, rows: page.rows, next: page.next };
				};
				const all = async () => {
					while (pages.next !== null) {
						const page = await ref.agents({ query: pages.query, after: pages.next }, ctx);
						const shown = new Set(pages.rows.map(({ id }) => id));
						pages = {
							...pages,
							rows: [...pages.rows, ...page.rows.filter(({ id }) => !shown.has(id))],
							next: page.next,
						};
					}
					return [...pages.rows];
				};
				await search(query);
				await fn({ ref, rows: () => pages.rows, moreAfter: () => pages.next !== null, all, search }, ctx);
				return;
			}
			const ref = await ctx.get(PickerList, { workspace, purpose }, { readyTimeout: 500 });
			(await ref.list.watch(ctx)).start(async () => {});
			await until(ref.list, (list) => list !== undefined, within("the whole list", ctx));
			let typed = query;
			const rows = () => ref.list.value.rows.filter(({ name }) => matchesWords(name, typed)).sort(compareNames);
			const search = async (next: string) => {
				typed = next;
			};
			await fn({ ref, rows, moreAfter: () => false, all: async () => [...rows()], search }, ctx);
		},
		context,
		{ principal },
	);
}

/** The labels of `rows`, in their order (`""`: an unnamed agent). */
const _labels = (rows: readonly PickerRow[]) => rows.map(({ name }) => name);

describe("the picker's offer against a fresh one", () => {
	for (const seed of [1, 2, 3, 4]) {
		it(`equals a fresh offeredTo at a search after every random commit, seed ${seed}`, (t) =>
			randomRun(t, seed, 120));
	}
});

/**
 * What `caller` is offered now, computed fresh over the World's caches and rules (the oracle): an owner every person and
 * group; anyone else the named parties present, not hidden, in each workspace where they see people.
 */
function offeredTo(caller: Caller): ReadonlySet<string> {
	const { rules, c } = engine;
	const who: Who = rules.who(caller);
	const offered = new Set<string>();
	if (who.everything) {
		for (const { person } of c.persons.rows()) offered.add(partyKey({ kind: "person", person }));
		for (const { group } of c.groups.rows()) offered.add(partyKey({ kind: "group", group }));
		return offered;
	}
	const root = c.workspaces.get({ workspace: nycode })!;
	for (const { workspace } of c.workspaces.index("under").get(root.pathText).values()) {
		const access = rules.accessOf(workspace);
		if (!seesPeople(rules.counted(access, who))) continue;
		for (const key of access.present) if (isNamedParty(key) && !access.hidden.has(key)) offered.add(key);
	}
	return offered;
}

/** The groups `workspace` manages (a put-in there offers them). */
function ownGroups(workspace: string): string[] {
	const key = managedByKey({ kind: "workspace", workspace });
	return [...engine.c.groups.index("ofManager").get(key).values()].map(({ group }) =>
		partyKey({ kind: "group", group }),
	);
}

/**
 * Seed `seed`'s run: a tree, persons, groups and sessions' agents; three callers, each holding the picker of the
 * workspace they manage (put in there for good); then `writes` random commits (put-ins and take-outs of anyone,
 * people hidden and shown, people defaults, group memberships, workspaces made and removed), after each every picker's
 * rows (every page) compared with a fresh `offeredTo` and the workspace's own groups.
 */
async function randomRun(t: TestContext, seed: number, writes: number): Promise<void> {
	const random = seeded(seed);
	const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
	const workspaces = [nycode];
	for (let i = 0; i < 8; i++) workspaces.push(await plain(pick(workspaces), `w${i}`));
	const fixed = new Set(workspaces.slice(0, 4));
	const persons: Awaited<ReturnType<typeof person>>[] = [];
	for (let i = 0; i < 6; i++) persons.push(await person(`p${i}`));
	const groups: string[] = [];
	for (let i = 0; i < 3; i++) {
		const managedBy: ManagedBy = i === 0 ? { kind: "people" } : { kind: "workspace", workspace: workspaces[i]! };
		groups.push(await store.makeGroup({ name: `g${i}`, managedBy, outside: i === 2 }, context));
	}
	const callers = persons.slice(0, 3).map((p, i) => ({ ...p, at: workspaces[i + 1]! }));
	for (const { party, at } of callers) {
		await store.putParty({ workspace: at, party, source: { kind: "plugin", plugin: "anchor" } }, context);
		await give(at, party, ["managePeople"]);
	}
	// Sessions of the test kind (their named agent put in at their make), beside the plain workspaces.
	const sessions: string[] = [];
	for (let i = 0; i < 4; i++) {
		sessions.push(
			await store.makeWorkspace(
				{ kind: TestSession.name, workspace: pick(workspaces), name: `s${i}`, input: {}, by: BY },
				context,
			),
		);
	}
	const parties = (): Party[] => [
		...persons.map(({ party }) => party),
		...groups.map((group): Party => ({ kind: "group", group })),
		...[...workspaces.slice(1), ...sessions].map((session): Party => ({ kind: "agent", session })),
	];
	const write = async () => {
		const roll = random();
		const at = pick(workspaces);
		if (roll < 0.35) return store.putParty({ workspace: at, party: pick(parties()), source: BY }, context);
		if (roll < 0.55) {
			const party = pick(parties());
			// A caller stays put in where they manage (their picker stays theirs).
			if (callers.some((caller) => caller.at === at && partyKey(caller.party) === partyKey(party))) return;
			return store.removeParty({ workspace: at, party }, context);
		}
		if (roll < 0.7) {
			const shown = random() < 0.5 ? false : undefined;
			return store.setSwitch(
				{
					workspace: at,
					item: { kind: "party", party: pick(parties()) },
					...(shown === undefined ? {} : { shown }),
				},
				context,
			);
		}
		if (roll < 0.78) return store.setDefaults({ workspace: at, showsPeople: random() < 0.5 }, context);
		if (roll < 0.88) {
			const [group, { id }] = [pick(groups), pick(persons)];
			return random() < 0.6
				? store.addToGroup({ group, person: id, source: BY }, context)
				: store.removeFromGroup({ group, person: id, source: BY }, context);
		}
		if (roll < 0.94) {
			workspaces.push(await plain(at, `w${workspaces.length}`));
			return;
		}
		const gone = pick(workspaces.filter((workspace) => !fixed.has(workspace)));
		if (gone === undefined) return;
		await store.removeWorkspace({ workspace: gone }, context);
		// Its subtree goes with it: the writes name only workspaces whose lines reach the root.
		workspaces.splice(0, workspaces.length, ...workspaces.filter(reachesRoot));
		sessions.splice(0, sessions.length, ...sessions.filter(reachesRoot));
	};
	const check = async (held: readonly { caller: Caller; at: string; picker: Held; agents: Held }[], step: number) => {
		for (const { caller, at, picker, agents } of held) {
			const expected = new Set([...offeredTo(caller), ...ownGroups(at)]);
			// A party no longer there has no row (its label is gone): compared among the parties that exist.
			const want = [...expected].filter(labelled).sort();
			await picker.search("");
			await agents.search("");
			const people = (await picker.all()).map(({ id }) => id);
			const agentKeys = (await agents.all()).map(({ id }) => id);
			const offered = [...people, ...agentKeys].sort();
			const of = `seed ${seed}, step ${step}, ${caller.kind === "person" ? caller.person : ""}`;
			// The agents' picker offers the session lines' agents (the test kind's); the people's the rest.
			assert.deepEqual(
				offered,
				want.filter((key) => !key.startsWith("agent/") || isSession(key)),
				of,
			);
		}
	};
	const held: { caller: Caller; at: string; picker: Held; agents: Held }[] = [];
	const open = async (index: number): Promise<void> => {
		if (index === callers.length) {
			await check(held, 0);
			for (let step = 1; step <= writes; step++) {
				await write().catch((error: { code?: string }) => {
					if (error.code !== "invalid") throw error;
				});
				await check(held, step);
			}
			return;
		}
		const { principal, caller, at } = callers[index]!;
		await picking(principal, { workspace: at }, async (picker) => {
			await picking(principal, { workspace: at, purpose: "agents" }, async (agents) => {
				held.push({ caller, at, picker, agents });
				await open(index + 1);
			});
		});
	};
	await open(0);
	t.diagnostic(`seed ${seed}: ${workspaces.length} workspaces, ${writes} writes`);
}

/** Whether agent party `key`'s workspace is a session line (of the test session kind). */
function isSession(key: string): boolean {
	return engine.c.workspaces.get({ workspace: key.slice("agent/".length) })?.kind === TestSession.name;
}

/** Whether `workspace`'s line and every line above it exist (not removed, nor below a removed one). */
function reachesRoot(workspace: string): boolean {
	for (let at = workspace; at !== ""; ) {
		const line = engine.c.workspaces.get({ workspace: at });
		if (line === undefined) return false;
		at = line.parent;
	}
	return true;
}

/** Whether the party with key `key` still exists (a person's, a group's or a session's row is cached). */
function labelled(key: string): boolean {
	const { c } = engine;
	const id = key.slice(key.indexOf("/") + 1);
	if (key.startsWith("person/")) return c.persons.get({ person: id }) !== undefined;
	if (key.startsWith("group/")) return c.groups.get({ group: id }) !== undefined;
	return c.workspaces.get({ workspace: id }) !== undefined;
}

describe("what asks a whole picker again", () => {
	// Astra 5, round 1 (a sibling workspace) and Astra 1, round 2 (the picker's own): a thing's switch, which decides
	// nobody's presence, re-read every open picker.
	it("asks no people picker again for a thing-only switch in a sibling workspace or its own", async (t) => {
		const by = { kind: "plugin", plugin: "test" } as const;
		const owner = { person: "ann", name: "Ann", owner: 1, madeBy: by, madeByKey: "plugin/test" } as const;
		const { world, put, write, tables, count } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.line(tx, "a", "nycode");
			put.line(tx, "b", "nycode");
			put.board(tx, "board", "nycode");
			for (let i = 0; i < 50; i++) tx.put(tables.persons, { ...owner, person: `p${i}`, owner: 0 });
			tx.put(tables.persons, owner);
		});
		const quiet = { advance() {}, end() {} };
		const asker = { kind: "person", person: "ann" } as const;
		const held = (await world.attachList({ list: "picker", workspace: "a", purpose: "people", asker }, quiet))!;
		assert.equal(held.value.length, 51);
		for (const workspace of ["b", "a"]) {
			const before = count("things.picker.reads");
			await write((tx) =>
				tx.put(tables.switches, {
					workspace,
					itemKey: "thing/board",
					item: { kind: "thing", thing: "board" },
					shown: false,
				}),
			);
			assert.equal(count("things.picker.reads") - before, 0, workspace);
		}
		held.detach();
	});
});
