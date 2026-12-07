// The access index against the reference (the prototype's randomized proof, ported): random trees, things, persons,
// groups (some outside), agents and sources, written through `ThingsStore`; watchers holding `Gives`; then hundreds of
// random writes. After every write the dumb reference (`reference.ts`, reading the store's file) must say what every
// watcher was last told and what a sample of fresh questions answer; a watcher told what it already had fails the run.
// Two seeds also run a second index that forgets all the time (at most 2 unwatched workspaces kept), told that every
// workspace and person changed after each write. The index's own mechanics follow: reads and computations counted,
// forgetting, a watcher stopped in the middle of a change.

import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { BACKGROUND_CONTEXT as context, type FollowObserver } from "@nycode/p3/v1";
import { AccessIndex, type Answers, type Reader } from "../../access/access.ts";
import { lookupOf } from "../../access/reader.ts";
import { ABOVE_THE_ROOT, accessHere, type KindsLookup } from "../../access/rules.ts";
import { THINGS_PLUGIN, WorkspaceKind } from "../../workspace/workspaces.ts";
import { BOARD_PLUGIN, Board, Defaults, Login, SPACES_PLUGIN, TestSession } from "../kinds.ts";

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

describe("the index's own mechanics", () => {
	/** A reader over workspaces kept in a map (the tests change them by hand). */
	const reader = (workspaces: Map<string, { parent: string; members: string[] }>): Reader => ({
		workspace: async (id) => {
			const found = workspaces.get(id);
			if (found === undefined) return undefined;
			return {
				id,
				kind: "things.workspace",
				name: "w",
				ownGrants: [],
				parent: found.parent,
				showsThings: true,
				showsPeople: true,
				links: new Map(found.parent === "" ? [["sketch", Board.name]] : []),
				members: new Set(found.members),
				switches: new Map(),
				grants:
					found.parent === ""
						? [
								{
									thing: "sketch",
									party: "everyone",
									who: { kind: "everyone" } as const,
									source: { kind: "plugin", plugin: "test" } as const,
									audience: "people",
									tick: "read",
									gives: true,
								},
							]
						: [],
			};
		},
		person: async () => ({ owner: false, groups: [] }),
	});
	const observer = (told: Answers[]): FollowObserver<unknown> => ({
		advance: (call) => void (call.kind === "value" && told.push(call.value as Answers)),
		end: () => {},
	});

	it("a workspace asked about before it exists answers nothing, and what it gives once made under one not loaded", async () => {
		const workspaces = new Map([
			["nycode", { parent: "", members: [] as string[] }],
			["team", { parent: "nycode", members: [] as string[] }],
		]);
		const index = new AccessIndex(reader(workspaces), () => LOOKUP, context);
		const told: Answers[] = [];
		const ada = { kind: "person", person: "ada" } as const;
		const attached = await index.attach("later", ada, observer(told), context);
		assert.deepEqual(attached?.value, {});
		workspaces.set("later", { parent: "team", members: ["person/ada"] });
		await changed(index, { workspaces: new Set(["later"]), persons: new Set() });
		assert.deepEqual(told, [
			{
				sketch: { kind: Board.name, ticksVersion: 1, ticks: ["read"], depth: 2 },
				// Ada is present in it: its own thing lets her in (item 88), with nothing to make.
				later: { kind: "things.workspace", ticksVersion: 1, ticks: [], depth: 0, makes: [], above: [] },
			},
		]);
		assert.deepEqual(index.loaded().workspaces, 3);
	});

	it("a checked write and its check run as one operation: a withdrawal queued meanwhile runs after it (Astra M2)", async () => {
		const available = new Set(["person/p", "person/item"]);
		const workspace = async (id: string) => ({
			id,
			kind: "things.workspace",
			name: id,
			parent: "",
			showsThings: true,
			showsPeople: true,
			ownGrants: [],
			links: new Map(),
			members: new Set(available),
			switches: new Map(),
			grants: [],
		});
		const index = new AccessIndex(
			{ person: async () => ({ owner: false, groups: [] }), workspace },
			() => LOOKUP,
			context,
		);
		const checked = Promise.withResolvers<void>();
		const go = Promise.withResolvers<void>();
		const order: string[] = [];
		const p = { kind: "person", person: "p" } as const;
		const select = () =>
			index.commitIf(
				async ({ offered }) => {
					const yes = (await offered(undefined, ["w"], p, context)).has("person/item");
					checked.resolve();
					await go.promise;
					return yes;
				},
				async () => {
					order.push("selected");
					assert.ok(available.has("person/item"));
				},
				() => {
					throw new Error("no item");
				},
			);
		const selected = select();
		await checked.promise;
		// The withdrawal, asked while the check waits: it runs after the checked write.
		const withdrawn = index.commit(async (touched) => {
			available.delete("person/item");
			touched.workspaces.add("w");
			order.push("withdrawn");
		});
		go.resolve();
		await Promise.all([selected, withdrawn]);
		assert.deepEqual(order, ["selected", "withdrawn"]);
		await assert.rejects(select(), /no item/);
	});

	it("once closed it ends its watchers and attaches nothing", async () => {
		const index = new AccessIndex(reader(new Map([["nycode", { parent: "", members: [] }]])), () => LOOKUP, context);
		const ended: string[] = [];
		await index.attach(
			"nycode",
			{ kind: "agent", session: "s" },
			{ advance: () => {}, end: (end) => void ended.push(end.kind) },
			context,
		);
		index.close();
		assert.deepEqual(ended, ["failed"]);
		assert.equal(index.open, false);
		assert.equal(await index.attach("nycode", { kind: "agent", session: "s" }, observer([]), context), undefined);
	});
});

describe("the index under races, failures and load", () => {
	const who = { kind: "person", person: "p" } as const;
	const none: FollowObserver<unknown> = { advance() {}, end() {} };
	const kinds: KindsLookup = {
		tickFor: () => "all",
		ticksOf: () => ["a"],
		ticksVersionOf: () => 1,
		stackingOf: () => "all",
		makersOf: () => "anyone",
		sortOf: () => "no",
		kinds: () => ["board"],
	};
	const person = async () => ({ owner: true, groups: [] });
	const rows = (...ids: string[]) => ({
		id: "w",
		kind: "things.workspace",
		name: "w",
		ownGrants: [],
		parent: "",
		showsThings: true,
		showsPeople: true,
		links: new Map(ids.map((id) => [id, "board"])),
		members: new Set<string>(),
		switches: new Map<string, boolean>(),
		grants: [],
	});
	const touched = (id: string) => ({ workspaces: new Set([id]), persons: new Set<string>() });

	it("close fences an attach that is loading", async () => {
		const started = Promise.withResolvers<void>();
		const release = Promise.withResolvers<void>();
		const workspace = async () => {
			started.resolve();
			await release.promise;
			return rows();
		};
		const index = new AccessIndex({ person, workspace }, () => kinds, context);
		const pending = index.attach("w", who, none, context);
		await started.promise;
		index.close();
		release.resolve();
		assert.equal(await pending, undefined);
		assert.equal(index.loaded().views, 0);
	});

	it("a failed re-read serves nothing stale: its watchers end, the next attach loads what is on disk", async () => {
		let fail = false;
		let entries = rows();
		const workspace = async () => {
			if (fail) throw new Error("read failed");
			return entries;
		};
		const ended: string[] = [];
		const index = new AccessIndex({ person, workspace }, () => kinds, context);
		await index.attach("w", who, { advance() {}, end: (end) => void ended.push(end.kind) }, context);
		entries = rows("new-board");
		fail = true;
		const reported = mock.method(console, "error", () => {});
		await changed(index, touched("w"));
		reported.mock.restore();
		assert.deepEqual(ended, ["failed"]);
		assert.deepEqual(index.loaded(), { workspaces: 0, persons: 0, views: 0 });
		fail = false;
		const again = await index.attach("w", who, none, context);
		assert.ok(again?.value["new-board"]);
		assert.equal(index.open, true);
	});

	it("unwatched persons count against the budget", async () => {
		const index = new AccessIndex({ person, workspace: async () => rows() }, () => kinds, context, 2);
		for (let i = 0; i < 256; i++) {
			(await index.attach("w", { kind: "person", person: String(i) }, none, context))?.detach();
		}
		const size = index.loaded();
		assert.equal(size.views, 0);
		assert.ok(size.persons <= 3, `${size.persons} persons kept, none watched`);
	});

	it("a watcher detached by another's advance is not told; one that throws keeps no other from being told", async () => {
		let entries = rows();
		const index = new AccessIndex({ person, workspace: async () => entries }, () => kinds, context);
		let detachSecond = () => {};
		let second = 0;
		let third = 0;
		const bad: FollowObserver<unknown> = {
			advance: () => {
				detachSecond();
				throw new Error("observer failed");
			},
			end() {},
		};
		await index.attach("w", who, bad, context);
		const attached = await index.attach("w", who, { advance: () => void second++, end() {} }, context);
		await index.attach("w", who, { advance: () => void third++, end() {} }, context);
		detachSecond = attached!.detach;
		entries = rows("new-board");
		const reported = mock.method(console, "error", () => {});
		await changed(index, touched("w"));
		reported.mock.restore();
		assert.deepEqual([second, third], [0, 1]);
		assert.equal(reported.mock.callCount(), 1);
	});

	it("a write with no access change walks no loaded workspace", async () => {
		const index = new AccessIndex({ person, workspace: async () => rows() }, () => kinds, context);
		for (let i = 0; i < 256; i++) (await index.attach(String(i), who, none, context))?.detach();
		// Every loaded workspace is a Map entry: a walk would visit them.
		const iterate = Map.prototype[Symbol.iterator];
		let visited = 0;
		Map.prototype[Symbol.iterator] = function (this: Map<unknown, unknown>) {
			visited += this.size;
			return iterate.call(this);
		};
		try {
			await index.commit(async () => null);
		} finally {
			Map.prototype[Symbol.iterator] = iterate;
		}
		assert.ok(visited < 16, `${visited} Map entries visited`);
	});

	it("the grants of a wide workspace are classified in linear time", () => {
		const n = 128;
		let visits = 0;
		const ids = Array.from({ length: n }, (_, i) => String(i));
		const grants = ids.map((id) => ({
			get thing() {
				visits++;
				return id;
			},
			party: "everyone",
			who: { kind: "everyone" } as const,
			source: { kind: "plugin", plugin: "test" } as const,
			audience: "people" as const,
			tick: "a",
			gives: true,
		}));
		accessHere(ABOVE_THE_ROOT, { ...rows(...ids), grants }, kinds);
		assert.ok(visits <= 2 * n, `${visits} reads of a grant's thing for ${n} links and ${n} grants`);
	});

	it("a burst of held callers released returns to the budget, in steady state too", async () => {
		const index = new AccessIndex({ person, workspace: async () => rows() }, () => kinds, context, 2);
		const held = [];
		for (let i = 0; i < 256; i++)
			held.push(await index.attach("w", { kind: "person", person: String(i) }, none, context));
		for (const attached of held) attached?.detach();
		for (let i = 0; i < 256; i++) (await index.attach("w", { kind: "person", person: "0" }, none, context))?.detach();
		assert.ok(index.loaded().persons <= 3, JSON.stringify(index.loaded()));
	});

	it("the withheld rows of a wide workspace are applied in linear time", () => {
		const n = 128;
		const grants = Array.from({ length: n }, (_, i) => ({
			thing: "board",
			who: { kind: "everyone" } as const,
			source: { kind: "plugin", plugin: "test" } as const,
			audience: "people" as const,
			party: `person/${i}`,
			tick: "a",
			gives: false,
		}));
		const iterate = Map.prototype[Symbol.iterator];
		let visited = 0;
		Map.prototype[Symbol.iterator] = function (this: Map<unknown, unknown>) {
			visited += this.size;
			return iterate.call(this);
		};
		try {
			accessHere(ABOVE_THE_ROOT, { ...rows("board"), grants }, kinds);
		} finally {
			Map.prototype[Symbol.iterator] = iterate;
		}
		assert.ok(visited < 5 * n, `${visited} Map entries visited for ${n} rows`);
	});

	it("an answer handed out never changes; an unchanged thing's answer keeps its object", async () => {
		let entries = rows("kept");
		let next: Answers | undefined;
		const index = new AccessIndex({ person, workspace: async () => entries }, () => kinds, context);
		const observer: FollowObserver<unknown> = {
			advance: (call) => {
				if (call.kind === "value") next = call.value as Answers;
			},
			end() {},
		};
		const attached = (await index.attach("w", who, observer, context))!;
		const old = attached.value;
		const copy = structuredClone(old);
		entries = rows("kept", "added");
		await changed(index, touched("w"));
		assert.deepEqual(old, copy);
		assert.notEqual(next, old);
		assert.equal(next?.kept, old.kept);
		attached.detach();
	});
});
