// The World against the reference model (the differential test of `world.test.ts`): random trees, things, persons,
// groups, agents and sources written through `ThingsStore`, watchers holding `Gives`, then random writes, renames,
// archives and restores; after every write the dumb reference (`reference.ts`, reading the store's file) must say
// what every watcher was last told and what a sample of fresh questions answer, and after the run the store's next
// object answers the same. Every answer read as data equals the ticks a reference held as that caller is granted
// (Write given alone answers Read too); an uninstalled kind's things answer by the kind's recorded ticks.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { BACKGROUND_CONTEXT as context, defineFacet, type P4Principal } from "@earendil-works/p4/v1";
import { eventually } from "../../../../../test/until.ts";
import { whoMayList } from "../../../access/who-may-lines.ts";
import { ThingsStore } from "../../../contract.server.ts";
import type { Source } from "../../../contract.ts";
import { EVERY_THING, hereOf, thingAt } from "../../../world/views/list-rows.ts";
import type { Answers } from "../../../world/world.ts";
import { BOARD_PLUGIN, Board } from "../../kinds/kinds.ts";
import { answersFrom, type Caller, readEverything } from "../rules/reference.ts";
import { type World, world, worldWithEngine } from "../world.ts";
import {
	asked,
	callerKey,
	grantedTicks,
	KINDS,
	MAKE_KINDS,
	principalOf,
	Run,
	run,
	sorted,
	type Watcher,
	watch,
} from "./differential.ts";

describe("the World against the reference", () => {
	for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
		it(`random writes agree with the reference, seed ${seed}`, (t) => run(t, seed, 150));
	}
});

describe("answers read as data against a reference's granted ticks", () => {
	it("lists a tick and every tick it gives: Write given alone answers Read too, as the reference is granted", async (t) => {
		const w = await world(context);
		t.after(() => w.close(context));
		const store = await w.host.get(ThingsStore, {}, context);
		const nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
		const by: Source = { kind: "plugin", plugin: "test" };
		const bob = await store.createPerson({ name: "Bob", madeBy: by }, context);
		await store.putParty({ workspace: nycode, party: { kind: "person", person: bob }, source: by }, context);
		const board = await store.make({ kind: Board.name, name: "B", workspace: nycode, input: {}, by }, context);
		await store.setTicks(
			{
				source: { kind: "manual" },
				ticks: [
					{ workspace: nycode, thing: board, party: { kind: "everyone" }, tick: "read", gives: false },
					{ workspace: nycode, thing: board, party: { kind: "person", person: bob }, tick: "write", gives: true },
				],
			},
			context,
		);
		const answer = await store.answerOf({ workspace: nycode, thing: board, caller: `person:${bob}` }, context);
		assert.deepEqual(answer?.ticks, ["read", "write"]);
		const principal: P4Principal = { kind: "person", id: bob, name: "Bob" };
		assert.deepEqual(await grantedTicks(w, principal, nycode, board), ["read", "write"]);
	});

	for (const seed of [1, 2, 3]) {
		it(`equal for every person's and agent's answer on a board after random writes, seed ${seed}`, async (t) => {
			const w = await world(context);
			t.after(() => w.close(context));
			const r = new Run(w, seed, { archiving: true });
			await r.setUp();
			for (let i = 0; i < 200; i++) await r.write();
			const live = new Set(readEverything(w.path).workspaces.map(({ id }) => id));
			let compared = 0;
			let closed = 0;
			for (let i = 0; i < 60; i++) {
				const workspace = r.pick(r.workspaces.filter((id) => live.has(id)));
				const caller = r.someCaller();
				const principal = principalOf(caller);
				if (principal === undefined) continue;
				const answers = await asked(w, workspace, caller);
				for (const [thing, answer] of Object.entries(answers)) {
					if (answer.kind !== Board.name) continue;
					assert.deepEqual(
						[...answer.ticks],
						await grantedTicks(w, principal, workspace, thing),
						`${callerKey(caller)} on ${thing} at ${workspace}`,
					);
					compared++;
					if (answer.ticks.includes("write")) closed++;
				}
			}
			// Enough answers compared, some through a tick that gives another (Write giving Read).
			assert.ok(compared > 50, `only ${compared} answers compared`);
			assert.ok(closed > 0, "no answer held Write");
			t.diagnostic(`seed ${seed}: ${compared} answers compared, ${closed} with Write`);
		});
	}
});

describe("an uninstalled kind's things against the reference", () => {
	/** The kinds to make while the board's plugin is uninstalled: the board can't be made. */
	const makeKinds = MAKE_KINDS.filter(({ name }) => name !== Board.name);
	/** `answers` (the reference's) as they are while the board's plugin is uninstalled: its things at version 0. */
	const uninstalled = (answers: Answers) =>
		Object.fromEntries(
			Object.entries(answers).map(([thing, answer]) => [
				thing,
				answer !== undefined && answer.kind === Board.name ? { ...answer, version: 0 } : answer,
			]),
		);

	/** The reference's answers at `workspace` for `caller` over the store as it is, the board's plugin uninstalled. */
	const expectedOf = (w: World) => {
		const all = readEverything(w.path);
		return (workspace: string, caller: Caller) =>
			sorted(uninstalled(answersFrom(all, KINDS, makeKinds, workspace, caller)));
	};

	/** Once `watcher`'s answers are `expected`'s. */
	const agreed = (watcher: Watcher, expected: ReturnType<typeof expectedOf>) =>
		eventually(
			() => Promise.resolve(sorted(watcher.last)),
			(last) => isDeepStrictEqual(last, expected(watcher.workspace, watcher.caller)),
		);

	/** Uninstalls the board's plugin from `w`'s host. */
	const uninstall = (w: World) =>
		w.reload(
			BOARD_PLUGIN,
			context,
			defineFacet(() => {}),
		);

	// The kind's ticks, guests and stacking recorded at its registration answer its things while it is gone.
	it("keeps the agents' veto: the agent of S keeps Read, not Draw, as the reference says", async (t) => {
		const w = await world(context);
		t.after(() => w.close(context));
		const r = new Run(w, 11);
		await r.setUp();
		const vetoed = await watch(w, r.veto.session, { kind: "agent", session: r.veto.session });
		assert.deepEqual(vetoed.last[r.veto.board]?.ticks, ["read"]);
		await uninstall(w);
		await agreed(vetoed, expectedOf(w));
		assert.deepEqual(vetoed.last[r.veto.board], { ...vetoed.last[r.veto.board], version: 0, ticks: ["read"] });
		vetoed.stop();
	});

	it("answers them by the kind's recorded ticks as before it went, at version 0; also after a restart with it still gone", async (t) => {
		const w = await world(context);
		t.after(() => w.close(context));
		const r = new Run(w, 11);
		await r.setUp();
		for (let i = 0; i < 200; i++) await r.write();
		const watchers: Watcher[] = [];
		for (let i = 0; i < 20; i++) watchers.push(await watch(w, r.pick(r.workspaces), r.someCaller()));
		await uninstall(w);
		const expected = expectedOf(w);
		let boards = 0;
		let agents = 0;
		for (const watcher of watchers) {
			await agreed(watcher, expected);
			const held = Object.values(watcher.last).filter((answer) => answer?.kind === Board.name).length;
			boards += held;
			if (watcher.caller.kind !== "person") agents += held;
		}
		assert.ok(boards > 0 && agents > 0, `boards held: ${boards}, to agents: ${agents}`);
		for (const watcher of watchers) watcher.stop();
		const questions = r.workspaces.slice(0, 30).map((workspace) => [workspace, r.someCaller()] as const);
		for (const [workspace, caller] of questions)
			assert.deepEqual(sorted(await asked(w, workspace, caller)), expected(workspace, caller));
		// A restart with the kind's plugin still gone: the same answers, from the recorded ticks the store loaded.
		await w.stop(context);
		const next = await world(context, [], { at: w.path, without: [BOARD_PLUGIN] });
		t.after(() => next.close(context));
		for (const [workspace, caller] of questions)
			assert.deepEqual(sorted(await asked(next, workspace, caller)), expected(workspace, caller));
		assert.deepEqual(next.errors, []);
	});
});

describe("the Agents party against Who may's Agents line", () => {
	for (const seed of [21, 22, 23]) {
		it(`agrees cell by cell after random commits, and with the reference, seed ${seed}`, async (t) => {
			const { w, engine } = await worldWithEngine(context);
			t.after(() => w.close(context));
			const r = new Run(w, seed);
			await r.setUp();
			for (let i = 0; i < 120; i++) await r.write();
			const all = readEverything(w.path);
			let compared = 0;
			for (const workspace of r.workspaces) {
				const answers = await asked(w, workspace, { kind: "agents" });
				assert.deepEqual(
					sorted(answers),
					sorted(answersFrom(all, KINDS, MAKE_KINDS, workspace, { kind: "agents" })),
				);
				const shown = [...engine.rules.accessOf(workspace).things.keys(), workspace];
				for (const thing of shown) {
					const source = {
						workspace,
						thing,
						asker: { kind: "server" },
						persons: false,
						groups: false,
						agents: false,
					} as const;
					const line = whoMayList(engine.listReads(), source).rows.find(({ key }) => key === "agents");
					if (line === undefined) continue;
					const effective = Object.entries(line.cells)
						.filter(([name, cell]) => cell.effective && !name.startsWith("@make:"))
						.map(([name]) => name)
						.sort();
					assert.deepEqual(effective, [...(answers[thing]?.ticks ?? [])].sort(), `${workspace} ${thing}`);
					compared++;
				}
			}
			assert.ok(compared > 20, `only ${compared} lines compared`);
		});
	}
});

describe("a hidden row's answer against the reference", () => {
	for (const seed of [31, 32, 33, 35]) {
		it(`equals the reference's answer with the thing shown there, after random commits, seed ${seed}`, async (t) => {
			const { w, engine } = await worldWithEngine(context);
			t.after(() => w.close(context));
			const r = new Run(w, seed);
			await r.setUp();
			for (let i = 0; i < 150; i++) await r.write();
			const all = readEverything(w.path);
			const reads = engine.listReads();
			let compared = 0;
			for (const workspace of r.workspaces) {
				for (const thing of r.things) {
					const item = `thing/${thing}`;
					// The thing shown there by its switch (one put in, or the one there turned on).
					const switches = all.switches.filter((row) => !(row.workspace === workspace && row.item === item));
					const asShown = { ...all, switches: [...switches, { workspace, item, person: false, shown: true }] };
					for (const person of r.persons) {
						const here = hereOf(reads, workspace, { kind: "person", person });
						if (here === undefined) continue;
						// As a Hide holder there sees it (the rows' rule), whatever their own ticks.
						const holder = { ...here, own: { ...here.own, ticks: [...here.own.ticks, "hide"] } };
						const at = thingAt(reads, holder, thing, EVERY_THING);
						if (at === undefined || !at.hidden) continue;
						const expected = answersFrom(asShown, KINDS, MAKE_KINDS, workspace, { kind: "person", person })[
							thing
						];
						assert.deepEqual(at.answer?.ticks ?? [], expected?.ticks ?? [], `${workspace} ${thing} ${person}`);
						compared++;
					}
				}
			}
			assert.ok(compared > 0, "no hidden row compared");
			t.diagnostic(`seed ${seed}: ${compared} hidden rows compared`);
		});
	}
});
