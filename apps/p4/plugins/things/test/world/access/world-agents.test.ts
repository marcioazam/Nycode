// The World's access for the Agents party (1247 §9), split out of `world.test.ts`: its `Gives` answers what every
// session's agents get, under the veto, and no answer or admission takes its key; then the counted work of one round:
// a container brought back elsewhere with two watched leaves files each once, a watched line removed is filed under
// no ancestor, a batch of renames on disjoint branches reads each renamed thing once, and a read between two
// publications of one write memoizes nothing the second leaves out.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, isChordError } from "@earendil-works/p4/v1";
import { ThingsStore } from "../../../contract.server.ts";
import { partyKey, type Source } from "../../../contract.ts";
import { foldName } from "../../../lists/fold.ts";
import type { Answers } from "../../../world/world.ts";
import { Board } from "../../kinds/kinds.ts";
import { world } from "../world.ts";
import { probe } from "../world-probe.ts";
import { ADA, counted, quiet, settle, told, watch } from "./differential.ts";

describe("the Agents party (1247 §9)", () => {
	it("its `Gives` answers what every session's agents get, under the veto; no answer or admission takes its key", async (t) => {
		const w = await world(context);
		t.after(() => w.close(context));
		const store = await w.host.get(ThingsStore, {}, context);
		const by: Source = { kind: "plugin", plugin: "test" };
		const nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
		const team = await store.makeWorkspace(
			{ kind: "things.plain", workspace: nycode, name: "Team", input: {}, by },
			context,
		);
		const board = await store.make({ kind: Board.name, name: "Sketch", workspace: nycode, input: {}, by }, context);
		const agents = await watch(w, team, { kind: "agents" });
		// The board's agents default: Read.
		assert.deepEqual(agents.last[board]?.ticks, ["read"]);
		await store.setTicks(
			{
				source: by,
				ticks: [{ workspace: team, thing: board, party: { kind: "agents" }, tick: "read", gives: false }],
			},
			context,
		);
		await settle();
		assert.equal(agents.last[board], undefined);
		agents.stop();
		await assert.rejects(store.answerOf({ workspace: team, thing: board, caller: "agents" }, context), (error) =>
			isChordError(error, "invalid"),
		);
	});
});

describe("the World's counted work (round 3)", () => {
	it("a container brought back elsewhere with two watched leaves files each once; a change above reaches both", async (t) => {
		const { world: w, write, put, tables } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.line(tx, "other", "nycode");
			put.line(tx, "team", "nycode");
			for (const id of ["s", "t"]) put.line(tx, id, "team");
		});
		const seen: Record<string, Answers[]> = { s: [], t: [] };
		for (const leaf of ["s", "t"] as const) await w.attach(leaf, ADA, told(seen[leaf]!));
		const get = w.c.workspaces.get.bind(w.c.workspaces);
		let leafReads = 0;
		// A bound, not a timer: a refiling that loops throws here, and the feed reports it.
		const spy = t.mock.method(w.c.workspaces, "get", (key: { readonly workspace: string }) => {
			if ((key.workspace === "s" || key.workspace === "t") && ++leafReads > 64) throw new Error("refiled again");
			return get(key);
		});
		// What asking both leaves reads of their lines, every line changed: the restore's reads past it are its refiling.
		await write((tx) => {
			for (const id of ["team", "s", "t"])
				tx.update(tables.workspaces, { workspace: id }, { name: `${id}!`, sort: foldName(`${id}!`) });
		});
		const asking = leafReads;
		await write((tx) => {
			for (const id of ["s", "t", "team"]) tx.delete(tables.workspaces, { workspace: id });
		});
		leafReads = 0;
		await write((tx) => {
			put.line(tx, "team", "other");
			for (const id of ["s", "t"]) put.line(tx, id, "team");
		});
		spy.mock.restore();
		t.diagnostic(`${asking} leaf line reads asking both, ${leafReads} restoring`);
		assert.equal(leafReads, asking + 2);
		// Below "other" now: only a filing from the final paths reaches them from there.
		await write((tx) => {
			put.member(tx, "other", ADA);
			put.board(tx, "b", "other");
		});
		for (const leaf of ["s", "t"]) assert.ok(seen[leaf]!.at(-1)?.b !== undefined, leaf);
	});

	it("a watched line removed is filed under no ancestor: a change at its old parent reads nothing of it", async (t) => {
		const { world: w, write, put, tables } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.line(tx, "parent", "nycode");
			for (let i = 0; i < 16; i++) put.line(tx, `gone-${i}`, "parent");
		});
		const seen: Answers[] = [];
		for (let i = 0; i < 16; i++) await w.attach(`gone-${i}`, ADA, told(seen));
		await write((tx) => {
			for (let i = 0; i < 16; i++) tx.delete(tables.workspaces, { workspace: `gone-${i}` });
		});
		seen.length = 0;
		const get = t.mock.method(w.c.workspaces, "get");
		await write((tx) => {
			put.member(tx, "parent", ADA);
			put.board(tx, "b", "parent");
		});
		const gone = get.mock.calls.filter(({ arguments: [key] }) => key.workspace.startsWith("gone-")).length;
		get.mock.restore();
		assert.deepEqual([gone, seen.length], [0, 0]);
		// Its watch is kept: the line back, its view is told.
		await write((tx) => put.line(tx, "gone-0", "parent"));
		assert.ok(seen.at(-1)?.b !== undefined);
	});

	it("a batch of renames on disjoint branches reads each renamed thing once", async (t) => {
		const { world: w, write, put, tables } = await probe(t);
		const n = 16;
		await write((tx) => {
			put.line(tx, "nycode");
			put.member(tx, "nycode", ADA);
			for (let i = 0; i < n; i++) {
				put.line(tx, `w${i}`, "nycode");
				put.board(tx, `b${i}`, `w${i}`);
			}
		});
		const seen: Answers[][] = [];
		for (let i = 0; i < n; i++) {
			const into: Answers[] = [];
			seen.push(into);
			await w.attach(`w${i}`, ADA, told(into));
		}
		const read = t.mock.method(w.c.things, "get");
		await write((tx) => {
			for (let i = 0; i < n; i++) tx.update(tables.things, { thing: `b${i}` }, { name: `new${i}` });
		});
		assert.equal(read.mock.callCount(), n);
		for (const [i, into] of seen.entries()) assert.equal(into.at(-1)?.[`b${i}`]?.name, `new${i}`);
	});

	it("a read between two publications of one write memoizes nothing the second leaves stale", async (t) => {
		const { world: w, self, put, tables } = await probe(t);
		await self.tx(async (tx) => {
			put.line(tx, "nycode");
			put.line(tx, "team", "nycode");
			put.board(tx, "b", "team");
		}, context);
		const seen: Answers[] = [];
		await w.attach("team", ADA, told(seen));
		// A read between two commits: its memo must not outlive the second.
		await self.tx(async (tx) => put.member(tx, "team", ADA), context);
		assert.ok(w.answerNow("team", "b", ADA) !== undefined);
		await self.tx(
			async (tx) => tx.delete(tables.workspaceMembers, { workspace: "team", partyKey: partyKey(ADA) }),
			context,
		);
		assert.equal(w.answerNow("team", "b", ADA), undefined);
		assert.deepEqual(seen.at(-1) ?? {}, {});
	});

	it("a group view reads its caller's groups once per ask", async (t) => {
		const { store, engine, nycode, by } = await counted(t);
		const person = await store.createPerson({ name: "guest", madeBy: by }, context);
		const group = await store.makeGroup({ name: "g", managedBy: { kind: "people" }, outside: false }, context);
		await store.putParty({ workspace: nycode, party: { kind: "group", group }, source: by }, context);
		await store.addToGroup({ group, person, source: by }, context);
		const get = t.mock.method(engine.c.groupMembers.index("byPerson"), "get");
		const attached = await engine.attachGroup(group, { kind: "person", person }, quiet);
		const reads = get.mock.calls.filter(({ arguments: [key] }) => key === person).length;
		attached?.detach();
		assert.equal(reads, 1);
	});
});
