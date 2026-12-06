// The World's views under commits that remove or redeclare (split out of `world-views.test.ts`): cutting a view's
// scope empties it in the cut's commit, as a fresh World builds it; cutting a leaf takes the things linked there out
// of every view above it, and putting it back brings them back; a workspace kinds' change rebuilds the open views
// with the new catalog; a summary's change reaches a view that no longer resolved; a children list's level and its
// rows.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isDeepStrictEqual } from "node:util";
import {
	bool,
	BACKGROUND_CONTEXT as context,
	defineMark,
	defineSummary,
	defineWorkspace,
	obj,
	type Tx,
} from "@earendil-works/p4/v1";
import type { ViewSpec } from "../../../lists/selections/selection-spec.ts";
import { Plain } from "../../../workspaces/workspace.ts";
import { isLink } from "../../../world/views/row-order.ts";
import { Board } from "../../kinds/kinds.ts";
import { probe, probeKinds } from "../world-probe.ts";
import { KINDS, Pinned, PROJECTS, ReadAt, Session, setUp, specs } from "./views-fixture.ts";

describe("views and what a commit removes or redeclares", () => {
	it("cutting a view's scope empties it in the cut's commit, as a fresh World builds it", async (t) => {
		const { world, fresh, write, tables } = await setUp(t);
		const spec = specs(0).get("projects-owner")!;
		const live = world.views.open("held", spec);
		const before = live.rows.length;
		let told = 0;
		live.observers.add(() => told++);
		// The container cut (its line gone; the lines below stay until the removal's clear sweeps them).
		await write((tx) => tx.delete(tables.workspaces, { workspace: "coding" }));
		const other = fresh();
		const built = other.views.open("oracle", spec).rows.length;
		other.close();
		assert.deepEqual([before, live.rows.length, built, told], [PROJECTS.length, 0, 0, 1]);
	});

	it("cutting a leaf takes the things linked there out of every view above it in the cut's commit", async (t) => {
		const { world, fresh, write, tables, put } = await setUp(t);
		await write((tx) => put.board(tx, "board", "p1"));
		const spec: ViewSpec = {
			viewer: { kind: "person", person: "owner" },
			under: "nycode",
			depth: "everything",
			of: { kind: "kinds", kinds: [Board.name] },
			sort: [],
		};
		const live = world.views.open("held", spec);
		let told = 0;
		live.observers.add(() => told++);
		const before = live.rows.length;
		await write((tx) => tx.delete(tables.workspaces, { workspace: "p1" }));
		const other = fresh();
		const built = other.views.open("oracle", spec).rows.length;
		other.close();
		assert.deepEqual([before, live.rows.length, built, told], [1, 0, 0, 1]);
	});

	it("a workspace kinds' change rebuilds the open views with the new catalog", async (t) => {
		const kinds: { -readonly [K in keyof typeof KINDS]: (typeof KINDS)[K] } = { ...KINDS };
		const { world, fresh, write, put } = await setUp(t, kinds);
		await write((tx) => put.line(tx, "s", "p1", { kind: Session.name }));
		const spec: ViewSpec = {
			viewer: { kind: "person", person: "owner" },
			under: "p1",
			depth: "here",
			of: { kind: "kinds", kinds: [Session.name] },
			sort: [],
		};
		const live = world.views.open("held", spec);
		const before = live.rows.length;
		// The session kind's plugin gone: the catalog without it.
		kinds.catalog = probeKinds([], [Pinned, ReadAt]).catalog;
		world.catalogChanged([]);
		const other = fresh();
		const built = other.views.open("oracle", spec).rows.length;
		other.close();
		assert.deepEqual([before, live.rows.length, built], [1, 0, 0]);
	});

	it("a leaf put back after its cut brings the things linked there back into every view above it", async (t) => {
		const { world, fresh, write, tables, put } = await setUp(t);
		await write((tx) => put.board(tx, "board", "p1"));
		const spec: ViewSpec = {
			viewer: { kind: "person", person: "owner" },
			under: "nycode",
			depth: "everything",
			of: { kind: "kinds", kinds: [Board.name] },
			sort: [],
		};
		const live = world.views.open("held", spec);
		const line = await tables.workspaces.get({ workspace: "p1" }, context);
		const counts: [number, number][] = [];
		const step = async (change: (tx: Tx) => void) => {
			await write(change);
			const other = fresh();
			counts.push([live.rows.length, other.views.open("oracle", spec).rows.length]);
			other.close();
		};
		// Cut, then put back while its link is still cached (the removal's clear hasn't swept it).
		await step((tx) => tx.delete(tables.workspaces, { workspace: "p1" }));
		await step((tx) => tx.put(tables.workspaces, line!));
		assert.deepEqual(counts, [
			[0, 0],
			[1, 1],
		]);
	});

	for (const cut of ["coding", "p1"]) {
		it(`a line put back under another name after its cut (${cut}) orders the rows below it by the new name`, async (t) => {
			const { world, fresh, write, tables, put } = await setUp(t);
			await write((tx) => {
				for (const project of PROJECTS) {
					put.line(tx, `s-${project}`, project, { kind: Session.name });
					put.board(tx, `b-${project}`, project);
					put.board(tx, `b-s-${project}`, `s-${project}`);
				}
			});
			const owner = { kind: "person", person: "owner" } as const;
			const specs: ViewSpec[] = [cut, "p1", "s-p1", "p3", "nycode"].flatMap((under) =>
				(["here", "everything"] as const).map((depth) => ({
					viewer: owner,
					under,
					depth,
					of: { kind: "all" } as const,
					sort: [],
					group: "where" as const,
				})),
			);
			const held = specs.map((spec, i) => world.views.open(`held-${i}`, spec));
			const line = await tables.workspaces.get({ workspace: cut }, context);
			// Every held view's rows as a page shows them, against a fresh World's.
			const differing = () => {
				const other = fresh();
				const ids = held.filter((view, i) => {
					const oracle = other.views.open(`oracle-${i}`, specs[i]!);
					return !isDeepStrictEqual(
						view.rows.map((ref) => view.project(ref)),
						oracle.rows.map((ref) => oracle.project(ref)),
					);
				});
				other.close();
				return ids.map((view) => view.id);
			};
			await write((tx) => tx.delete(tables.workspaces, { workspace: cut }));
			const afterCut = differing();
			await write((tx) => tx.put(tables.workspaces, { ...line!, name: "new place", sort: "new place" }));
			assert.deepEqual([afterCut, differing()], [[], []]);
		});
	}

	it("a summary's change reaches a view that no longer resolved: the change restoring its field rebuilds it", async (t) => {
		const { world, fresh, write, put, summaries } = await setUp(t);
		await write((tx) => put.line(tx, "s", "p1", { kind: Session.name }));
		const spec: ViewSpec = {
			viewer: { kind: "person", person: "owner" },
			under: "p1",
			depth: "here",
			of: { kind: "kinds", kinds: [Session.name] },
			sort: [{ by: "summary", field: "answeredAt", dir: "desc" }],
		};
		const live = world.views.open("held", spec);
		let told = 0;
		live.observers.add(() => told++);
		t.mock.method(console, "error", () => {});
		const before = live.rows.length;
		// The kind declares no summary: `answeredAt` is no field of it, the view holds nothing.
		summaries.judge(Session.name, undefined, context);
		world.views.redeclaredFor([Session.name]);
		const during = live.rows.length;
		summaries.judge(Session.name, Session.info.summary, context);
		world.views.redeclaredFor([Session.name]);
		const other = fresh();
		const built = other.views.open("oracle", spec).rows.length;
		other.close();
		assert.deepEqual([before, during, live.rows.length, built, told], [1, 0, 1, 1, 2]);
	});

	it("a workspace kind's summary changed, the catalog alike: only the views selecting that kind are rebuilt", async (t) => {
		const kinds: { -readonly [K in keyof typeof KINDS]: (typeof KINDS)[K] } = { ...KINDS };
		const { world, write, put, summaries } = await setUp(t, kinds);
		await write((tx) => {
			for (let i = 0; i < 8; i++) {
				put.line(tx, `s${i}`, "p1", { kind: Session.name });
				put.board(tx, `b${i}`, "p1");
			}
		});
		const spec = (kind: string): ViewSpec => ({
			viewer: { kind: "person", person: "owner" },
			under: "p1",
			depth: "here",
			of: { kind: "kinds", kinds: [kind] },
			sort: [],
		});
		const sessions = world.views.open("sessions", spec(Session.name));
		const boards = world.views.open("boards", spec(Board.name));
		const told = [0, 0];
		sessions.observers.add(() => told[0]!++);
		boards.observers.add(() => told[1]!++);
		const evaluated = boards.counts.evaluated;
		const next = defineSummary({ ...Session.info.summary!, version: 2, migrate: () => ({ answeredAt: 0 }) });
		kinds.catalog = probeKinds(
			[defineWorkspace(Session.name, { leaf: true, makers: "anyone", input: obj({}), summary: next })],
			[Pinned, ReadAt],
		).catalog;
		// What the store's workspace kinds' handler does: the summaries judged, the catalog built again.
		world.catalogChanged(summaries.notify(new Map([[Session.name, next]]), context));
		assert.deepEqual([told, boards.counts.evaluated - evaluated], [[1, 0], 0]);
	});

	it("a view whose mark is no longer declared keeps no copy of it", async (t) => {
		const marks = new Map(KINDS.marks);
		const { world, write, tables, put } = await setUp(t, { ...KINDS, marks });
		await write((tx) => {
			for (let i = 0; i < 32; i++) {
				put.line(tx, `s${i}`, "p1", { kind: Session.name });
				tx.put(tables.marks, { person: "owner", row: `s${i}`, mark: Pinned.name, value: true });
			}
		});
		const view = world.views.open("pinned", {
			viewer: { kind: "person", person: "owner" },
			under: "p1",
			depth: "here",
			of: { kind: "kinds", kinds: [Session.name] },
			where: { op: "mine", mark: Pinned.name, value: true },
			sort: [],
		});
		const before = world.views.held().marks;
		marks.delete(Pinned.name);
		t.mock.method(console, "error", () => {});
		world.views.redeclared();
		assert.deepEqual([before, view.readsMark(Pinned.name), world.views.held().marks], [32, false, 0]);
	});
});

describe("a children list's level and its rows (Astra, round 1)", () => {
	const asker = { kind: "person", person: "ann" } as const;
	const by = { kind: "plugin", plugin: "test" } as const;
	const ann = { person: "ann", name: "Ann", owner: 1, madeBy: by, madeByKey: "plugin/test" } as const;
	const quiet = { advance() {}, end() {} };

	// Astra 3: projecting walked the mark registry and put each fallback on every row.
	it("carries on each row only the marks its viewer has stored, however many marks are declared", async (t) => {
		const marks = ["coding.pin", "coding.read", "notes.star"].map((name) => defineMark(name, bool(), false));
		const { world, put, write, tables } = await probe(t, probeKinds([], marks));
		await write((tx) => {
			put.line(tx, "nycode");
			tx.put(tables.persons, ann);
		});
		for (let batch = 0; batch < 10; batch++) {
			await write((tx) => {
				for (let i = 1000 * batch; i < 1000 * (batch + 1); i++) put.line(tx, `w${i}`, "nycode");
			});
		}
		await write((tx) => tx.put(tables.marks, { person: "ann", row: "w0", mark: "coding.pin", value: true }));
		const held = (await world.attachChildren({ viewer: asker, workspace: "nycode" }, quiet))!;
		assert.equal(held.value.length, 10_000);
		let entries = 0;
		for (const ref of held.value) {
			assert.ok(!isLink(ref));
			const { presence } = held.projectChild(ref);
			if (presence.kind === "present") entries += Object.keys(presence.marks).length;
		}
		held.detach();
		assert.equal(entries, 1);
	});

	// Astra 6: a pin evaluated its row in every view of its person, wherever it sat.
	it("evaluates a mark's row only in its person's views whose scope can hold it", async (t) => {
		const pin = defineMark("test.pinned", bool(), false);
		const { world, put, write, tables } = await probe(t, probeKinds([], [pin]));
		await write((tx) => {
			put.line(tx, "nycode");
			tx.put(tables.persons, ann);
			for (let i = 0; i < 12; i++) {
				put.line(tx, `p${i}`, "nycode");
				put.line(tx, `s${i}`, `p${i}`);
			}
		});
		const holds = await Promise.all(
			Array.from(
				{ length: 12 },
				async (_, i) => (await world.attachChildren({ viewer: asker, workspace: `p${i}` }, quiet))!,
			),
		);
		const before = holds.map((hold) => hold.view.counts.evaluated);
		await write((tx) => tx.put(tables.marks, { person: "ann", row: "s0", mark: pin.name, value: true }));
		assert.deepEqual(
			holds.map((hold, i) => hold.view.counts.evaluated - before[i]!),
			[1, ...Array(11).fill(0)],
		);
		for (const hold of holds) hold.detach();
	});

	// Astra 2, round 2: a mark on a thing linked in twelve workspaces read each link's place in every view and
	// evaluated it in views selecting no things (144 place reads, 12 evaluations).
	it("routes a mark on a thing once per link, to the views selecting its kind only", async (t) => {
		const pin = defineMark("test.pinned", bool(), false);
		const { world, put, write, tables, caches } = await probe(t, probeKinds([], [pin]));
		const size = 12;
		await write((tx) => {
			put.line(tx, "nycode");
			tx.put(tables.persons, ann);
			for (let i = 0; i < size; i++) {
				put.line(tx, `p${i}`, "nycode");
				put.line(tx, `s${i}`, `p${i}`);
			}
			put.board(tx, "board", "p0");
			for (let i = 1; i < size; i++) tx.put(tables.links, { workspace: `p${i}`, thing: "board", of: Board.name });
			tx.update(tables.things, { thing: "board" }, { linkCount: size });
		});
		const holds = await Promise.all(
			Array.from(
				{ length: size },
				async (_, i) => (await world.attachChildren({ viewer: asker, workspace: `p${i}` }, quiet))!,
			),
		);
		const keyed = t.mock.method(caches.workspaces, "get");
		const before = holds.map((hold) => hold.view.counts.evaluated);
		await write((tx) => tx.put(tables.marks, { person: "ann", row: "board", mark: pin.name, value: true }));
		const evaluated = holds.reduce((n, hold, i) => n + hold.view.counts.evaluated - before[i]!, 0);
		const places = keyed.mock.calls.filter(({ arguments: [key] }) => /^p\d+$/.test(key.workspace)).length;
		for (const hold of holds) hold.detach();
		assert.equal(evaluated, 0);
		assert.ok(places <= size, `${places} reads of the links' places`);
	});

	// Astra, round 3: a mark on a thing linked in twelve workspaces read the scope of each of twelve board Selections
	// elsewhere once per link (144 reads, 576 at 24).
	it("routes a mark on a thing by its links' places: no Selection elsewhere is read per link", async (t) => {
		const pin = defineMark("test.pinned", bool(), false);
		const { world, put, write, tables, caches } = await probe(t, probeKinds([], [pin]));
		const size = 12;
		await write((tx) => {
			put.line(tx, "nycode");
			tx.put(tables.persons, ann);
			for (let i = 0; i < size; i++) {
				put.line(tx, `link${i}`, "nycode");
				put.line(tx, `else${i}`, "nycode");
			}
			put.board(tx, "board", "link0");
			for (let i = 1; i < size; i++) tx.put(tables.links, { workspace: `link${i}`, thing: "board", of: Board.name });
			tx.update(tables.things, { thing: "board" }, { linkCount: size });
		});
		const views = Array.from({ length: size }, (_, i) =>
			world.views.open(`view${i}`, {
				viewer: asker,
				of: { kind: "kinds", kinds: [Board.name] },
				depth: "everything",
				under: `else${i}`,
				sort: [],
				since: 0,
			}),
		);
		const keyed = t.mock.method(caches.workspaces, "get");
		const before = views.map((view) => view.counts.evaluated);
		await write((tx) => tx.put(tables.marks, { person: "ann", row: "board", mark: pin.name, value: true }));
		const elsewhere = keyed.mock.calls.filter(({ arguments: [key] }) => key.workspace.startsWith("else")).length;
		const evaluated = views.map((view, i) => view.counts.evaluated - before[i]!);
		for (const view of views) world.views.close(view);
		assert.deepEqual(evaluated, Array(size).fill(0));
		assert.equal(elsewhere, 0);
	});

	it("is built again when a registered workspace kind's summary in use changes (its rows' summaries read anew)", async (t) => {
		const { world, put, write, tables } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.line(tx, "a", "nycode");
			tx.put(tables.persons, ann);
		});
		let told = 0;
		const held = (await world.attachChildren(
			{ viewer: asker, workspace: "nycode" },
			{
				advance: () => {
					told++;
				},
				end() {},
			},
		))!;
		world.views.redeclaredFor([Plain.name]);
		assert.equal(told, 1);
		held.detach();
	});

	// Astra 4: a workspace whose kind no plugin registers dropped out of its parent's level.
	it("keeps a workspace of a kind no plugin registers in its parent's level, the way to what is below it", async (t) => {
		const { world, put, write, tables } = await probe(t);
		await write((tx) => {
			put.line(tx, "nycode");
			put.line(tx, "project", "nycode", { kind: "absent.project" });
			put.line(tx, "notes", "project");
			tx.put(tables.persons, ann);
		});
		const level = async (workspace: string) => {
			const held = (await world.attachChildren({ viewer: asker, workspace }, quiet))!;
			const names = held.value.map((ref) => held.project(ref).name);
			held.detach();
			return names;
		};
		assert.deepEqual(await level("project"), ["notes"]);
		assert.deepEqual(await level("nycode"), ["project"]);
	});
});
