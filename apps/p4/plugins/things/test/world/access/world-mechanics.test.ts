// The World's own mechanics on its caches, counted (split out of `world.test.ts`): what a change asks (a rename
// only the views where the thing is available, a write deciding no access nothing), what is memoized (a workspace
// with workspaces below it and a watched one, never a leaf nobody watches), answers that never change once handed
// out, group views asked only by the commits that touch them, and the meaning rules live: a person renamed is a
// label, patched by key in each list and each Locate, none asked again.

import assert from "node:assert/strict";
import { describe, it, type TestContext } from "node:test";
import { BACKGROUND_CONTEXT as context, type FollowObserver, until } from "@earendil-works/p4/v1";
import { eventually, within } from "../../../../../test/until.ts";
import { Gives, ThingsStore } from "../../../contract.server.ts";
import { type Party, partyKey, type Source } from "../../../contract.ts";
import { Group } from "../../../people/group.ts";
import { WorkspaceContractKind } from "../../../workspaces/workspace.ts";
import type { Answers } from "../../../world/world.ts";
import { Board, TestLeaf } from "../../kinds/kinds.ts";
import { answersFrom, type Caller, kindTicksOf, readEverything } from "../rules/reference.ts";
import { type World, world, worldWithEngine } from "../world.ts";
import { NO_FACTS, probe } from "../world-probe.ts";
import { ADA, counted, quiet, settle, told, watch } from "./differential.ts";

describe("what a change asks", () => {
	const BY: Source = { kind: "plugin", plugin: "test" };

	/** A world with Ada present in Team and Club (each a plain workspace under Nycode), a board in each. */
	async function teamAndClub(w: World) {
		const store = await w.host.get(ThingsStore, {}, context);
		const nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
		const ada = await store.createPerson({ name: "Ada", madeBy: BY }, context);
		const plain = (name: string) =>
			store.makeWorkspace({ kind: "things.plain", workspace: nycode, name, input: {}, by: BY }, context);
		const [team, club] = [await plain("Team"), await plain("Club")];
		for (const at of [team, club])
			await store.putParty({ workspace: at, party: { kind: "person", person: ada }, source: BY }, context);
		const board = (workspace: string, name: string) =>
			store.make({ kind: Board.name, name, workspace, input: {}, by: BY }, context);
		const [plan, log] = [await board(team, "Plan"), await board(club, "Log")];
		return { store, nycode, ada, team, club, plan, log };
	}

	it("a rename patches only the views where the thing is available, asks none again, and keeps the other answers", async (t) => {
		const w = await world(context);
		t.after(() => w.close(context));
		const { store, nycode, ada, team, club, plan, log } = await teamAndClub(w);
		await store.link({ workspace: club, thing: plan }, context);
		const views = await Promise.all(
			[nycode, team, club].map((workspace) => watch(w, workspace, { kind: "person", person: ada })),
		);
		const [team0, club0] = [views[1]!.last, views[2]!.last];
		const [asks, renames] = [w.count("things.world.asks"), w.count("things.world.renames")];
		await store.rename({ thing: plan, name: "Plan B" }, context);
		await settle();
		// Two views patched by key, none computed again; Nycode's view shows nothing of it (Ada is not present in Nycode).
		assert.deepEqual([w.count("things.world.asks") - asks, w.count("things.world.renames") - renames], [0, 2]);
		assert.equal(views[1]!.last[plan]?.name, "Plan B");
		assert.equal(views[2]!.last[plan]?.name, "Plan B");
		assert.deepEqual(
			views.map(({ calls }) => calls),
			[0, 1, 1],
		);
		assert.equal(views[2]!.last[log], club0[log]);
		assert.notEqual(views[1]!.last[plan], team0[plan]);
		for (const view of views) view.stop();
	});

	it("a write that decides no access asks no view; a member put in asks the views at and below its workspace only", async (t) => {
		const w = await world(context);
		t.after(() => w.close(context));
		const { store, ada, team, club, plan } = await teamAndClub(w);
		const views = await Promise.all(
			[team, club].map((workspace) => watch(w, workspace, { kind: "person", person: ada })),
		);
		let asks = w.count("things.world.asks");
		await store.setView({ thing: plan, view: "board.big" }, context);
		await settle();
		assert.equal(w.count("things.world.asks") - asks, 0);
		asks = w.count("things.world.asks");
		const bo = await store.createPerson({ name: "Bo", madeBy: BY }, context);
		await store.putParty({ workspace: team, party: { kind: "person", person: bo }, source: BY }, context);
		await settle();
		assert.equal(w.count("things.world.asks") - asks, 1);
		for (const view of views) view.stop();
	});

	it("memoizes a workspace with workspaces below it and a watched one; a leaf nobody watches is computed each time", async (t) => {
		const w = await world(context);
		t.after(() => w.close(context));
		const { store, ada, team } = await teamAndClub(w);
		const leaf = await store.makeWorkspace(
			{ kind: TestLeaf.name, workspace: team, name: "s", input: {}, by: BY },
			context,
		);
		const caller = `person:${ada}`;
		const computes = () => w.count("things.world.computes");
		// Team (a workspace below it) is memoized: asking twice computes nothing the second time.
		await store.answerOf({ workspace: team, thing: team, caller }, context);
		let before = computes();
		await store.answerOf({ workspace: team, thing: team, caller }, context);
		assert.equal(computes() - before, 0);
		// The leaf, watched by nobody, is computed for each question and kept nowhere.
		before = computes();
		for (let i = 0; i < 3; i++) await store.answerOf({ workspace: leaf, thing: leaf, caller }, context);
		assert.equal(computes() - before, 3);
		// Watched, it is memoized while the view lasts; released, computed again.
		const view = await watch(w, leaf, { kind: "person", person: ada });
		before = computes();
		await store.answerOf({ workspace: leaf, thing: leaf, caller }, context);
		assert.equal(computes() - before, 0);
		view.stop();
		await settle();
		before = computes();
		await store.answerOf({ workspace: leaf, thing: leaf, caller }, context);
		assert.equal(computes() - before, 1);
	});

	it("an answer handed out never changes; an unchanged thing's answer keeps its object", async (t) => {
		const w = await world(context);
		t.after(() => w.close(context));
		const { store, ada, team, plan } = await teamAndClub(w);
		const view = await watch(w, team, { kind: "person", person: ada });
		const old = view.last;
		const copy = structuredClone(old);
		await store.make({ kind: Board.name, name: "More", workspace: team, input: {}, by: BY }, context);
		await settle();
		assert.deepEqual(old, copy);
		assert.notEqual(view.last, old);
		assert.equal(view.last[plan], old[plan]);
		view.stop();
	});

	it("a person renamed is a label: patched by key in each list and each Locate, none asked anew", async (t) => {
		// ERNDL-1273 (moved from ERNDL-1247): names decide no access.
		const { w, engine } = await worldWithEngine(context);
		t.after(() => w.close(context));
		const { store, ada, team, club } = await teamAndClub(w);
		const leo = await store.createPerson({ name: "Leo", madeBy: BY }, context);
		await store.putParty({ workspace: team, party: { kind: "person", person: leo }, source: BY }, context);
		await store.putParty({ workspace: club, party: { kind: "agent", session: club }, source: BY }, context);
		const asker = { kind: "person", person: ada } as const;
		const told: string[] = [];
		const observer = (name: string) => ({ advance: () => void told.push(name), end: () => {} });
		const attached = [
			await engine.attachList({ list: "people", workspace: team, asker }, observer("people")),
			await engine.attachList({ list: "people", workspace: club, asker }, observer("club")),
			await engine.attachList({ list: "picker", workspace: team, asker, purpose: "people" }, observer("picker")),
			await engine.attachList(
				{ list: "whoMay", workspace: team, thing: team, asker, persons: true, groups: true, agents: true },
				observer("whoMay"),
			),
			await engine.attachValue(
				{ of: "locate", workspace: team, asker, thing: "", person: leo, group: "", under: "" },
				observer("locate"),
			),
		];
		const [lists, patches] = [w.count("things.world.lists"), w.count("things.world.patches")];
		await store.renamePerson({ person: leo, name: "Leonardo" }, context);
		await settle();
		// Each source showing Leo patched once (Club's list shows him not); none asked again, no agent re-rowed.
		assert.deepEqual(told.sort(), ["locate", "people", "picker", "whoMay"]);
		assert.deepEqual([w.count("things.world.lists") - lists, w.count("things.world.patches") - patches], [0, 4]);
		// The same name tells nothing.
		told.length = 0;
		await store.renamePerson({ person: leo, name: "Leonardo" }, context);
		await settle();
		assert.deepEqual(told, []);
		// A membership still decides presence: the people lists and the picker are asked again.
		const kids = await store.makeGroup({ name: "Kids", managedBy: { kind: "people" }, outside: false }, context);
		const asked = w.count("things.world.lists");
		await store.addToGroup({ group: kids, person: leo, source: BY }, context);
		await settle();
		assert.ok(w.count("things.world.lists") - asked >= 1);
		for (const each of attached) each?.detach();
	});

	it("a group view is asked only by the commits that touch where it looked or whom it names", async (t) => {
		const w = await world(context);
		t.after(() => w.close(context));
		const { store, ada, team, club } = await teamAndClub(w);
		const kids = await store.makeGroup({ name: "Kids", managedBy: { kind: "people" }, outside: false }, context);
		await store.putParty({ workspace: team, party: { kind: "group", group: kids }, source: BY }, context);
		const principal = { kind: "person", id: ada, name: "Ada" } as const;
		await w.host.root(
			async (ctx) => {
				const group = await ctx.get(Group, { group: kids }, { readyTimeout: 500 });
				const asks = () => w.count("things.world.group_asks");
				let before = asks();
				await store.putParty({ workspace: club, party: { kind: "agent", session: club }, source: BY }, context);
				await settle();
				assert.equal(asks() - before, 0, "a commit elsewhere asks no group view");
				before = asks();
				await store.removeParty({ workspace: team, party: { kind: "group", group: kids } }, context);
				await settle();
				assert.ok(asks() - before >= 1);
				await until(group.state, (state) => state.kind !== "live", within("Ada no longer sees Kids", context));
			},
			context,
			{ principal },
		);
	});
});

describe("the World's own mechanics, on its caches", () => {
	// D680: a kind's record landing after its plugin went (the registration's commit behind others) answers its things.
	it("answers a kind no plugin registers once its recorded ticks land, at version 0", async (t) => {
		const { world: w, write, put, tables } = await probe(t);
		const GONE = "test.gone";
		const by = { kind: "plugin", plugin: "test" } as const;
		await write((tx) => {
			put.line(tx, "nycode");
			put.member(tx, "nycode", ADA);
			tx.put(tables.things, {
				thing: "relic",
				kind: GONE,
				name: "relic",
				view: "",
				madeBy: by,
				madeByKey: "plugin/test",
				madeAt: 0,
				linkCount: 1,
				fixed: false,
				...NO_FACTS,
			});
			tx.put(tables.links, { workspace: "nycode", thing: "relic", of: GONE });
			tx.put(tables.ticks, {
				workspace: "nycode",
				thing: "relic",
				kind: GONE,
				partyKey: "everyone",
				party: { kind: "everyone" },
				tick: "use",
				gives: true,
				version: 3,
				source: by,
				sourceKey: "plugin/test",
			});
		});
		const heard: Answers[] = [];
		const attached = await w.attach("nycode", ADA, told(heard));
		// Never recorded: its rows count for nobody.
		assert.equal(attached?.value.relic, undefined);
		await write((tx) =>
			tx.put(tables.kindForms, {
				kind: GONE,
				version: 0,
				fingerprint: "",
				ticks: {
					version: 3,
					ticks: [{ name: "use", for: "all", gives: [] }],
					guests: [],
					stacking: "all",
					history: [],
				},
			}),
		);
		assert.deepEqual(heard.at(-1)?.relic, { ...heard.at(-1)?.relic, kind: GONE, version: 0, ticks: ["use"] });
		attached?.detach();
	});

	it("a workspace watched before it exists answers nothing; made, its view is told what it gives", async (t) => {
		const { world: w, write, put } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.board(tx, "sketch", "nycode");
		});
		const heard: Answers[] = [];
		const attached = await w.attach("later", ADA, told(heard));
		assert.deepEqual(attached?.value, {});
		await write((tx) => {
			put.line(tx, "later", "nycode");
			put.member(tx, "later", { kind: "person", person: "ada" });
		});
		assert.deepEqual(Object.keys(heard.at(-1) ?? {}).sort(), ["later", "sketch"]);
		assert.deepEqual(heard.at(-1)?.sketch?.ticks, ["read"]);
		// Present in it, Ada is let in on its own thing with no tick (item 88).
		assert.deepEqual(heard.at(-1)?.later?.ticks, []);
	});

	it("a watcher detached by another's advance is not told; one that throws keeps no other from being told", async (t) => {
		const { world: w, write, put } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.member(tx, "nycode", { kind: "person", person: "ada" });
		});
		let detachSecond = () => {};
		let [second, third] = [0, 0];
		const bad: FollowObserver<unknown> = {
			advance: () => {
				detachSecond();
				throw new Error("observer failed");
			},
			end() {},
		};
		await w.attach("nycode", ADA, bad);
		const attached = await w.attach("nycode", ADA, { advance: () => void second++, end() {} });
		await w.attach("nycode", ADA, { advance: () => void third++, end() {} });
		detachSecond = attached!.detach;
		const reported = t.mock.method(console, "error", () => {});
		await write((tx) => put.board(tx, "sketch", "nycode"));
		reported.mock.restore();
		assert.deepEqual([second, third], [0, 1]);
		assert.equal(reported.mock.callCount(), 1);
	});

	it("a write deciding no access visits no memo and asks no view", async (t) => {
		const { world: w, write, put, tables, count } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.member(tx, "nycode", { kind: "person", person: "ada" });
			put.board(tx, "sketch", "nycode");
			for (let i = 0; i < 64; i++) put.line(tx, `w${i}`, "nycode");
		});
		for (let i = 0; i < 64; i++) await w.attach(`w${i}`, ADA, told([]));
		const asks = count("things.world.asks");
		// Every memo is a Map entry: a walk would visit them.
		const iterate = Map.prototype[Symbol.iterator];
		let visited = 0;
		Map.prototype[Symbol.iterator] = function (this: Map<unknown, unknown>) {
			visited += this.size;
			return iterate.call(this);
		};
		try {
			await write((tx) => tx.update(tables.things, { thing: "sketch" }, { view: "test.board.full" }));
		} finally {
			Map.prototype[Symbol.iterator] = iterate;
		}
		assert.ok(visited < 16, `${visited} Map entries visited`);
		assert.equal(count("things.world.asks") - asks, 0);
	});

	it("a link among 50 watched workspaces asks the one view there", async (t) => {
		const { world: w, write, put, count } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.member(tx, "nycode", { kind: "person", person: "ada" });
			for (let i = 0; i < 50; i++) put.line(tx, `w${i}`, "nycode");
		});
		for (let i = 0; i < 50; i++) await w.attach(`w${i}`, ADA, told([]));
		const asks = count("things.world.asks");
		await write((tx) => put.board(tx, "sketch", "w17"));
		assert.equal(count("things.world.asks") - asks, 1);
	});

	it("a burst of held callers at leaves released leaves only the containers' memos", async (t) => {
		const { world: w, write, put } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			for (let i = 0; i < 256; i++) put.line(tx, `s${i}`, "nycode");
		});
		const held = [];
		for (let i = 0; i < 256; i++) held.push(await w.attach(`s${i}`, { kind: "person", person: `p${i}` }, told([])));
		assert.equal(w.held().memos, 257);
		for (const attached of held) attached?.detach();
		assert.deepEqual(w.held(), { memos: 1, views: 0, watched: 0, paths: 0 });
	});

	it("a group put in where its caller is present tells their group view (a new line of the party's)", async (t) => {
		const { world: w, write, put, tables } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.line(tx, "team", "nycode");
			put.member(tx, "team", { kind: "person", person: "ada" });
			tx.put(tables.groups, {
				group: "kids",
				name: "Kids",
				managedBy: { kind: "people" },
				managedByKey: "people",
				outside: false,
			});
		});
		const heard: string[] = [];
		const attached = await w.attachGroup("kids", ADA, {
			advance: (call) => void (call.kind === "value" && heard.push(call.value as string)),
			end() {},
		});
		// Kids is put in nowhere: nothing is where Ada and Kids meet.
		assert.equal(attached?.value, "none");
		await write((tx) => put.member(tx, "team", { kind: "group", group: "kids" }));
		assert.deepEqual(heard, ["see"]);
	});

	it("a group view detached by another's advance in the same flush is not told", async (t) => {
		const { world: w, write, put, tables } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.member(tx, "nycode", { kind: "person", person: "ada" });
			tx.put(tables.groups, {
				group: "kids",
				name: "Kids",
				managedBy: { kind: "people" },
				managedByKey: "people",
				outside: false,
			});
		});
		let detachSecond = () => {};
		let second = 0;
		await w.attachGroup("kids", ADA, { advance: () => detachSecond(), end() {} });
		const attached = await w.attachGroup("kids", ADA, { advance: () => void second++, end() {} });
		detachSecond = attached!.detach;
		await write((tx) => put.member(tx, "nycode", { kind: "group", group: "kids" }));
		assert.equal(second, 0);
	});

	it("once closed it ends its watchers failed and attaches nothing", async (t) => {
		const { world: w, write, put } = await probe(t);
		await write((tx) => put.line(tx, "nycode"));
		const ended: string[] = [];
		await w.attach("nycode", { kind: "agent", session: "s" }, told([], ended));
		w.close();
		assert.deepEqual(ended, ["failed"]);
		assert.equal(w.open, false);
		assert.equal(await w.attach("nycode", { kind: "agent", session: "s" }, told([])), undefined);
	});
});

describe("the World's counted work (Astra's round 1)", () => {
	it("a parent whose last child went, unwatched, forgets its memo", async (t) => {
		const { w, store, engine, nycode, plain } = await counted(t);
		const owner = (await store.machineOwner({}, context)).person;
		const parent = await plain(nycode, "parent");
		const child = await plain(parent, "child");
		await store.answerOf({ workspace: parent, thing: parent, caller: `person:${owner}` }, context);
		await store.removeWorkspace({ workspace: child }, context);
		await eventually(
			async () => engine.c.workspaces.index("children").get(parent).size,
			(size) => size === 0,
		);
		const computes = w.count("things.world.computes");
		for (let i = 0; i < 3; i++)
			await store.answerOf({ workspace: parent, thing: parent, caller: `person:${owner}` }, context);
		assert.equal(w.count("things.world.computes") - computes, 3);
	});

	it("a write deciding no access reads no workspace a group view looked at", async (t) => {
		const { store, engine, nycode, by, plain, board } = await counted(t);
		const owner = (await store.machineOwner({}, context)).person;
		const looked = new Set<string>();
		const held = [];
		for (let i = 0; i < 20; i++) {
			const at = await plain(nycode, "group-home");
			looked.add(at);
			const group = await store.makeWorkspaceGroup({ workspace: at, name: "group", source: by }, context);
			held.push(await engine.attachGroup(group, { kind: "person", person: owner }, quiet));
		}
		const b = await board(nycode, "board");
		const get = t.mock.method(engine.c.workspaces, "get");
		await store.setView({ thing: b, view: "board.detail" }, context);
		const reads = get.mock.calls.filter(({ arguments: [key] }) => looked.has(key.workspace)).length;
		for (const attached of held) attached?.detach();
		assert.equal(reads, 0);
	});

	it("a commit of many rows in one workspace drops its memos once and walks no unrelated branch", async (t) => {
		const { store, engine, nycode, by, plain, board } = await counted(t);
		const a = await plain(nycode, "affected");
		await plain(a, "child");
		const held = [];
		const others = new Set<string>();
		for (let i = 0; i < 16; i++) {
			const p = await plain(nycode, "other");
			others.add(engine.c.workspaces.get({ workspace: p })!.pathText);
			held.push(await engine.attach(p, { kind: "server" }, quiet));
		}
		const targets = [];
		for (let i = 0; i < 20; i++) targets.push(await board(a, `b${i}`));
		const startsWith = String.prototype.startsWith;
		let unrelated = 0;
		String.prototype.startsWith = function (this: string, prefix: string, position?: number) {
			if (others.has(this.valueOf())) unrelated++;
			return startsWith.call(this, prefix, position);
		};
		try {
			await store.setTicks(
				{
					source: by,
					ticks: targets.map((thing) => ({
						workspace: a,
						thing,
						party: { kind: "everyone" },
						tick: "read",
						gives: true,
					})),
				},
				context,
			);
		} finally {
			String.prototype.startsWith = startsWith;
		}
		for (const attached of held) attached?.detach();
		assert.equal(unrelated, 0);
	});

	it("a change at a meeting looks there again without finding where the parties meet anew", async (t) => {
		const { store, engine, nycode, by, plain } = await counted(t);
		const home = await plain(nycode, "home");
		const leaf = await plain(home, "leaf");
		const g = await store.makeGroup({ name: "G", outside: false, managedBy: { kind: "people" } }, context);
		await store.putParty({ workspace: home, party: { kind: "group", group: g }, source: by }, context);
		const held = [];
		for (let i = 0; i < 8; i++) {
			const p = await store.createPerson({ name: `P${i}`, madeBy: by }, context);
			await store.putParty({ workspace: leaf, party: { kind: "person", person: p }, source: by }, context);
			held.push(await engine.attachGroup(g, { kind: "person", person: p }, quiet));
		}
		const meetings = t.mock.method(engine.rules, "meetings");
		await store.setDefaults({ workspace: leaf, showsPeople: false }, context);
		for (const attached of held) attached?.detach();
		assert.equal(meetings.mock.callCount(), 0);
	});

	it("a rename reads no other thing's row of a held workspace", async (t) => {
		const { store, engine, nycode, board } = await counted(t);
		const targets = [];
		for (let i = 0; i < 32; i++) targets.push(await board(nycode, `B${i}`));
		const held = await engine.attach(nycode, { kind: "server" }, quiet);
		const get = t.mock.method(engine.c.things, "get");
		await store.rename({ thing: targets[0]!, name: "updated" }, context);
		held?.detach();
		const others = new Set(targets.slice(1));
		assert.equal(get.mock.calls.filter(({ arguments: [key] }) => others.has(key.thing)).length, 0);
	});

	it("a write's views are told before the write answers", async (t) => {
		const { store, engine, nycode, board } = await counted(t);
		const b = await board(nycode, "old");
		const told: string[] = [];
		const held = await engine.attach(
			nycode,
			{ kind: "server" },
			{ advance: (call) => void (call.kind === "value" && told.push((call.value as Answers)[b]!.name)), end() {} },
		);
		await store.rename({ thing: b, name: "new" }, context);
		assert.deepEqual(told, ["new"]);
		held?.detach();
	});
});

describe("the meaning rules, live (Astra's round 1)", () => {
	/** Team holding a board, Weekly shop below it; Kim in Team's Guests group (made, not yet put in). */
	async function guests(t: TestContext) {
		const w = await world(context);
		t.after(() => w.close(context));
		const store = await w.host.get(ThingsStore, {}, context);
		const by: Source = { kind: "plugin", plugin: "test" };
		const nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
		const plain = (workspace: string, name: string) =>
			store.makeWorkspace({ kind: "things.plain", workspace, name, input: {}, by }, context);
		const team = await plain(nycode, "Team");
		const shop = await plain(team, "Weekly shop");
		const board = await store.make({ kind: Board.name, name: "Sketch", workspace: team, input: {}, by }, context);
		const row = (party: Party, tick: string, gives?: boolean) =>
			store.setTicks(
				{
					source: by,
					ticks: [{ workspace: team, thing: board, party, tick, ...(gives === undefined ? {} : { gives }) }],
				},
				context,
			);
		const kim = await store.createPerson({ name: "Kim", madeBy: by }, context);
		const group = await store.makeGroup(
			{ name: "Guests", managedBy: { kind: "workspace", workspace: team }, outside: true },
			context,
		);
		await store.addToGroup({ group, person: kim, source: by }, context);
		const party: Party = { kind: "group", group };
		const hold = async (caller: string) => {
			const gives = await w.host.get(Gives, { workspace: shop, caller }, context);
			t.after(() => gives.release());
			const watching = await gives.answers.watch(context);
			t.after(() => watching.stop());
			const calls: string[][] = [];
			watching.start(async (call) => {
				if (call.kind === "value") calls.push(call.value[board]?.ticks ?? []);
			});
			return { calls, read: () => gives.answers.value[board]?.ticks ?? [] };
		};
		const reference = (caller: Caller) =>
			answersFrom(readEverything(w.path), kindTicksOf([Board, WorkspaceContractKind]), [], shop, caller)[board]
				?.ticks ?? [];
		return { w, store, team, shop, board, row, kim, party, hold, reference, by };
	}

	it("a Guests group's ticks follow its placement and Everyone's row, never written per thing", async (t) => {
		const { w, store, team, board, row, kim, party, hold, reference, by } = await guests(t);
		const g = await hold(`person:${kim}`);
		const check = async (expected: string[]) => {
			await settle();
			assert.deepEqual(g.read(), expected);
			assert.deepEqual(reference({ kind: "person", person: kim }), expected);
		};
		await store.putParty({ workspace: team, party, source: by }, context);
		await check(["read"]);
		await store.removeParty({ workspace: team, party }, context);
		await check([]);
		await store.putParty({ workspace: team, party, source: by }, context);
		await check(["read"]);
		await row({ kind: "everyone" }, "read", false);
		await check([]);
		await row({ kind: "everyone" }, "read");
		await check(["read"]);
		assert.equal(w.rows("ticks").filter((r) => r.thing === board && r.partyKey === partyKey(party)).length, 0);
		assert.deepEqual(g.calls, [["read"], [], ["read"], [], ["read"]]);
	});

	it("a tick given by name reaches a person present only through the Guests group (tutorial ch. 7's Kim)", async (t) => {
		const { store, team, row, kim, party, hold, reference, by } = await guests(t);
		await store.putParty({ workspace: team, party, source: by }, context);
		const g = await hold(`person:${kim}`);
		assert.deepEqual(g.read(), ["read"]);
		await row({ kind: "person", person: kim }, "draw", true);
		await settle();
		assert.deepEqual(g.read(), ["draw", "read"]);
		assert.deepEqual(reference({ kind: "person", person: kim }), ["draw", "read"]);
	});

	it("the Agents veto takes a named agent's tick, never a person's; cleared, the row counts again", async (t) => {
		const { store, team, shop, row, hold, reference, by } = await guests(t);
		const agent: Party = { kind: "agent", session: shop };
		const person = await store.createPerson({ name: "P", madeBy: by }, context);
		await store.putParty({ workspace: team, party: agent, source: by }, context);
		await store.putParty({ workspace: team, party: { kind: "person", person }, source: by }, context);
		await row(agent, "draw", true);
		await row({ kind: "person", person }, "draw", true);
		const a = await hold(`worker:${shop}`);
		const p = await hold(`person:${person}`);
		assert.deepEqual(a.read(), ["draw", "read"]);
		await row({ kind: "agents" }, "draw", false);
		await settle();
		assert.deepEqual(a.read(), ["read"]);
		assert.deepEqual(reference({ kind: "agent", session: shop }), ["read"]);
		assert.deepEqual(p.read(), ["draw", "read"]);
		await row({ kind: "agents" }, "draw");
		await settle();
		assert.deepEqual(a.read(), ["draw", "read"]);
		assert.deepEqual(a.calls, [["read"], ["draw", "read"]]);
		assert.equal(p.calls.length, 0);
	});
});
