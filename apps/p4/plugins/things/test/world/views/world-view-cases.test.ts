// The World's views, fixed and counted cases (split out of `world-views.test.ts`): sorting by a summary's text
// field ascending, folded as names are, a missing one last; a descending sort by a text field refused; ordering by
// the folded name, case and accents dropped, the id breaking ties; what a group viewer sees that a person in that
// group alone would.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	defineSummary,
	defineWorkspace,
	int,
	isChordError,
	obj,
	oneOf,
	opt,
	str,
} from "@earendil-works/p4/v1";
import { collected } from "../../../../../test/until.ts";
import { foldName } from "../../../lists/fold.ts";
import { SelectionRowOrder, type ViewSpec } from "../../../lists/selections/selection-spec.ts";
import { Plain } from "../../../workspaces/workspace.ts";
import { isLink } from "../../../world/views/row-order.ts";
import type { ViewOp } from "../../../world/views/world-view.ts";
import { Board } from "../../kinds/kinds.ts";
import { probeKinds } from "../world-probe.ts";
import { keyOfRef, Pinned, PROJECTS, ReadAt, relevant, Session, sessionsIn, setUp, specs } from "./views-fixture.ts";

describe("views, fixed cases", () => {
	// Astra, round 9: target §14's example sorts by a summary's text field (`title`).
	it("sorts by a summary's text field ascending, folded as names are, a missing one last; the folded text held per summary", async (t) => {
		const Titled = defineWorkspace("test.titled", {
			leaf: true,
			makers: "anyone",
			input: obj({}),
			summary: defineSummary({ version: 1, schema: obj({ title: opt(str()) }), fields: ["title"] }),
		});
		const { world, write, tables, put, caches } = await setUp(t, probeKinds([Titled]));
		await write((tx) => {
			for (const [id, title] of [
				["a", "Zebra"],
				["b", "apple"],
				["c", undefined],
				["d", "Ärger"],
			] as const) {
				put.line(tx, id, "coding", { kind: Titled.name });
				tx.update(
					tables.workspaces,
					{ workspace: id },
					{ summaryVersion: 1, summary: title === undefined ? {} : { title } },
				);
			}
		});
		const view = world.views.open("title", {
			viewer: { kind: "person", person: "owner" },
			under: "coding",
			of: { kind: "kinds", kinds: [Titled.name] },
			depth: "here",
			sort: [{ by: "summary", field: "title", dir: "asc" }],
		});
		assert.deepEqual(view.rows.map(keyOfRef), ["b", "d", "a", "c"]);
		// Projected inside a function: a projected row holds its summary.
		(() => {
			const projected = view.rows.map((ref) => view.project(ref));
			assert.deepEqual(
				projected.map(({ m1, s1 }) => [m1, s1]),
				[
					[false, "apple"],
					[false, foldName("Ärger")],
					[false, "zebra"],
					[true, ""],
				],
			);
		})();
		// A title written again moves its row; the summary it replaced, folded once, is let go of with its record.
		const old = (() => new WeakRef(caches.workspaces.get({ workspace: "a" })!.summary as object))();
		await write((tx) => tx.update(tables.workspaces, { workspace: "a" }, { summary: { title: "aardvark" } }));
		assert.deepEqual(view.rows.map(keyOfRef), ["a", "b", "d", "c"]);
		assert.ok(await collected([old]), "a replaced summary is held by its folded text");
	});

	// Astra, round 10: a field of texts in any form the schema allows (`oneOf`, `lit`) is a text.
	it("sorts by a summary field declared as a `oneOf` of texts by its text", async (t) => {
		const Titled = defineWorkspace("test.titled", {
			leaf: true,
			makers: "anyone",
			input: obj({}),
			summary: defineSummary({ version: 1, schema: obj({ title: oneOf("Zebra", "Apple") }), fields: ["title"] }),
		});
		const { world, write, tables, put } = await setUp(t, probeKinds([Titled]));
		await write((tx) => {
			for (const [id, title] of [
				["a", "Zebra"],
				["b", "Apple"],
			] as const) {
				put.line(tx, id, "coding", { kind: Titled.name });
				tx.update(tables.workspaces, { workspace: id }, { summaryVersion: 1, summary: { title } });
			}
		});
		const view = world.views.open("title", {
			viewer: { kind: "person", person: "owner" },
			under: "coding",
			of: { kind: "kinds", kinds: [Titled.name] },
			depth: "here",
			sort: [{ by: "summary", field: "title", dir: "asc" }],
		});
		assert.deepEqual(view.rows.map(keyOfRef), ["b", "a"]);
	});

	it("refuses a descending sort by a summary's text field, and a field that is a text in one kind and a number in another", async (t) => {
		const Titled = defineWorkspace("test.titled", {
			leaf: true,
			makers: "anyone",
			input: obj({}),
			summary: defineSummary({ version: 1, schema: obj({ title: str() }), fields: ["title"] }),
		});
		const Numbered = defineWorkspace("test.numbered", {
			leaf: true,
			makers: "anyone",
			input: obj({}),
			summary: defineSummary({ version: 1, schema: obj({ title: int() }), fields: ["title"] }),
		});
		const { world } = await setUp(t, probeKinds([Titled, Numbered]));
		const open = (kinds: string[], dir: "asc" | "desc") =>
			world.views.open(`title-${dir}-${kinds.length}`, {
				viewer: { kind: "person", person: "owner" },
				under: "coding",
				of: { kind: "kinds", kinds },
				depth: "here",
				sort: [{ by: "summary", field: "title", dir }],
			});
		assert.throws(() => open([Titled.name], "desc"), /is a text: it sorts ascending/);
		assert.throws(() => open([Titled.name, Numbered.name], "asc"), /holds texts and numbers/);
		assert.equal(open([Numbered.name], "desc").rows.length, 0);
	});

	it("orders by the folded name: case and accents dropped, the id breaking ties", async (t) => {
		const { world, write, put } = await setUp(t);
		await write((tx) => {
			for (const name of ["Zebra", "apple", "Ärger", "Arm"]) put.line(tx, name, "p2");
		});
		const view = world.views.open("by-name", {
			viewer: { kind: "person", person: "owner" },
			under: "p2",
			depth: "here",
			of: { kind: "kinds", kinds: [Plain.name] },
			sort: [{ by: "name", dir: "asc" }],
		});
		assert.deepEqual(view.rows.map(keyOfRef), ["apple", "Ärger", "Arm", "Zebra"]);
	});

	it("a group viewer sees what a person in that group alone would: a private session it is put in, not another", async (t) => {
		const { world, write, put } = await setUp(t);
		await write((tx) => {
			put.line(tx, "shared", "p1", { kind: Session.name, showsPeople: false });
			put.member(tx, "shared", { kind: "group", group: "team" });
			put.line(tx, "private", "p1", { kind: Session.name, showsPeople: false });
			put.member(tx, "private", { kind: "person", person: "cy" });
		});
		const view = world.views.open("team", specs(0).get("team-projects")!);
		assert.deepEqual(view.rows.map(keyOfRef), ["shared"]);
	});

	it("a mass change of what rows show tells their windows, though their records are the same", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			for (let i = 0; i < 16; i++) put.board(tx, `b${i}`, "p1");
		});
		const view = world.views.open("everything", specs(0).get("everything")!);
		const told: ViewOp[] = [];
		view.observers.add((op) => told.push(op));
		await write((tx) => {
			for (let i = 0; i < 16; i++) tx.update(tables.things, { thing: `b${i}` }, { touchedAt: 9000 + i });
		});
		assert.ok(view.counts.passes > 0);
		// One pass, the rows told whole: the same records, what they show changed.
		assert.deepEqual(
			told.map((op) => op[0]),
			["r"],
		);
	});

	it("a summary's meaning changing re-resolves and rebuilds the views reading it", async (t) => {
		const { world, write, put, tables, summaries } = await setUp(t);
		await write((tx) => {
			sessionsIn(put, tx, "p1", ["aa", "bb", "cc"]);
			for (const id of ["aa", "bb", "cc"])
				tx.update(tables.workspaces, { workspace: id }, { summary: { answeredAt: 5 }, summaryVersion: 1 });
		});
		const answered: ViewSpec = {
			viewer: { kind: "person", person: "ada" },
			of: { kind: "kinds", kinds: [Session.name] },
			under: "p1",
			depth: "here",
			where: { op: "since", field: "summary.answeredAt" },
			sort: [{ by: "name", dir: "asc" }],
			since: 0,
		};
		const view = world.views.open("answered", answered);
		assert.deepEqual(view.rows.map(keyOfRef), ["aa", "bb", "cc"]);
		// The kind's next summary judged: every row reads migrated (answeredAt 5 becomes 0), the view built again at once.
		summaries.judge(
			Session.name,
			defineSummary({
				version: 2,
				schema: obj({ answeredAt: opt(int()) }),
				fields: ["answeredAt"],
				migrate: () => ({ answeredAt: 0 }),
			}),
			context,
		);
		world.views.redeclared();
		assert.deepEqual(view.rows.map(keyOfRef), []);
		await write((tx) =>
			tx.update(tables.workspaces, { workspace: "aa" }, { summary: { answeredAt: 9 }, summaryVersion: 2 }),
		);
		assert.deepEqual(view.rows.map(keyOfRef), ["aa"]);
	});

	it("a container that lost its last child is ordered by its own name again; removed subtrees keep no names", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			put.line(tx, "a", "p1");
			put.line(tx, "child", "a");
			put.board(tx, "in-a", "a");
			put.board(tx, "in-child", "child");
			put.line(tx, "m", "p1");
			put.board(tx, "in-m", "m");
		});
		const view = world.views.open("everything", {
			...specs(0).get("everything")!,
			of: { kind: "kinds", kinds: [Board.name] },
		});
		const paths = world.views.held().paths;
		await write((tx) => {
			tx.delete(tables.workspaces, { workspace: "child" });
			tx.delete(tables.links, { workspace: "child", thing: "in-child" });
		});
		await write((tx) => tx.update(tables.workspaces, { workspace: "a" }, { name: "z", sort: "z" }));
		assert.deepEqual(view.rows.map(keyOfRef), ["in-m@m", "in-a@a"]);
		assert.ok(world.views.held().paths <= paths, `${world.views.held().paths} names kept, ${paths} before`);
	});

	it("a commit's tables are applied together, once: a session made and its person put in reach the view in it", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		const view = world.views.open("project-ada", relevant("ada", "p1", 0));
		let told = 0;
		view.observers.add(() => told++);
		const apply = t.mock.method(world, "apply");
		await write((tx) => {
			put.line(tx, "s-new", "p1", { kind: Session.name });
			put.member(tx, "s-new", { kind: "person", person: "ada" });
			tx.update(tables.workspaces, { workspace: "s-new" }, { touchedAt: 10 });
		});
		assert.equal(apply.mock.callCount(), 1);
		assert.equal(told, 1);
		assert.ok(view.rows.map(keyOfRef).includes("s-new"));
	});

	it("sorts every number, the largest safe one and negatives too, and missing ones last either way", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		const values: Record<string, number | undefined> = {
			none: undefined,
			one: 1,
			big: Number.MAX_SAFE_INTEGER,
			low: -Number.MAX_SAFE_INTEGER,
		};
		await write((tx) => {
			sessionsIn(put, tx, "p1", Object.keys(values));
			for (const [id, answeredAt] of Object.entries(values))
				tx.update(
					tables.workspaces,
					{ workspace: id },
					{ summary: answeredAt === undefined ? {} : { answeredAt }, summaryVersion: 1 },
				);
		});
		const by = (dir: "asc" | "desc") =>
			world.views
				.open(`n-${dir}`, {
					viewer: { kind: "person", person: "ada" },
					of: { kind: "kinds", kinds: [Session.name] },
					under: "p1",
					depth: "here",
					sort: [{ by: "summary", field: "answeredAt", dir }],
				})
				.rows.map(keyOfRef);
		assert.deepEqual(by("desc"), ["big", "one", "low", "none"]);
		assert.deepEqual(by("asc"), ["low", "one", "big", "none"]);
	});

	it("refuses a summary field a selected kind doesn't declare, a kind with no summary too", async (t) => {
		const { world } = await setUp(t);
		assert.throws(
			() =>
				world.views.open("plain", {
					viewer: { kind: "person", person: "ada" },
					of: { kind: "kinds", kinds: [Plain.name] },
					under: "coding",
					depth: "here",
					sort: [{ by: "summary", field: "fictional", dir: "asc" }],
				}),
			(error) => isChordError(error, "invalid"),
		);
	});

	it("unread (a read-at before its activity, none stored) and pinned at its fallback mean what they say", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			sessionsIn(put, tx, "p1", ["read", "unread", "never"]);
			for (const id of ["read", "unread", "never"])
				tx.update(tables.workspaces, { workspace: id }, { touchedAt: 100 });
			tx.put(tables.marks, { person: "ada", row: "read", mark: ReadAt.name, value: 150 });
			tx.put(tables.marks, { person: "ada", row: "unread", mark: ReadAt.name, value: 50 });
			tx.put(tables.marks, { person: "ada", row: "read", mark: Pinned.name, value: true });
		});
		const base: Omit<ViewSpec, "where"> = {
			viewer: { kind: "person", person: "ada" },
			of: { kind: "kinds", kinds: [Session.name] },
			under: "p1",
			depth: "here",
			sort: [{ by: "name", dir: "asc" }],
		};
		const unread = world.views.open("unread", {
			...base,
			where: { op: "before", mark: ReadAt.name, field: "touchedAt" },
		});
		assert.deepEqual(unread.rows.map(keyOfRef), ["unread"]);
		const notPinned = world.views.open("not-pinned", {
			...base,
			where: { op: "mine", mark: Pinned.name, value: false },
		});
		assert.deepEqual(notPinned.rows.map(keyOfRef), ["never", "unread"]);
	});
});

describe("views, counted", () => {
	for (const [n, held] of [
		[16, false],
		[32, false],
		[32, true],
	] as const) {
		it(`${n} lines made at once (place names held: ${held}) walk no subtree for their names`, async (t) => {
			const { world, caches, put, write } = await setUp(t);
			if (held) await write((tx) => put.line(tx, "other-session", "p2", { kind: Session.name }));
			world.views.open("other", {
				viewer: { kind: "person", person: "owner" },
				under: "p2",
				depth: "here",
				of: { kind: "kinds", kinds: [Session.name] },
				sort: [],
				...(held ? { group: "where" as const } : {}),
			});
			assert.equal(world.views.held().paths > 0, held);
			// Every row read through index `under` (a subtree's lines).
			const under = caches.workspaces.index("under");
			const get = under.get.bind(under);
			let visited = 0;
			t.mock.method(under, "get", (...args: Parameters<typeof get>) => {
				const rows = get(...args);
				visited += rows.size;
				return rows;
			});
			// A chain of `n` lines, each below the one before, in one commit (a nested subtree put back).
			await write((tx) => {
				let parent = "p1";
				for (let i = 0; i < n; i++) {
					put.line(tx, `d${i}`, parent);
					parent = `d${i}`;
				}
			});
			assert.equal(visited, 0);
		});
	}

	it("a summary changed asks each view's spec whether it selects the kind: no walk of the kinds per view", async (t) => {
		const extras = Array.from({ length: 64 }, (_, i) =>
			defineWorkspace(`test.extra-${i}`, { leaf: true, makers: "anyone", input: obj({}) }),
		);
		const kinds = probeKinds([Session, ...extras], [Pinned, ReadAt]);
		let visited = 0;
		const listed = kinds.catalog.kinds;
		const counted = new Proxy(listed, {
			get: (target, key) => {
				if (key !== Symbol.iterator) return Reflect.get(target, key);
				return function* () {
					for (const kind of target) {
						visited++;
						yield kind;
					}
				};
			},
		});
		const { world, summaries } = await setUp(t, { ...kinds, catalog: { ...kinds.catalog, kinds: counted } });
		for (const [i, kind] of extras.slice(0, 32).entries()) {
			world.views.open(`v${i}`, {
				viewer: { kind: "person", person: "owner" },
				under: "p1",
				depth: "here",
				of: { kind: "kinds", kinds: [kind.name] },
				sort: [],
			});
		}
		visited = 0;
		const next = defineSummary({ ...Session.info.summary!, version: 2, migrate: () => ({ answeredAt: 0 }) });
		world.views.redeclaredFor(summaries.notify(new Map([[Session.name, next]]), context));
		assert.equal(visited, 0);
	});

	// The kept-end order (a row carries its order as fields): a key compares as its projected id does, `<thing>@<workspace>` for a link.
	it("orders rows of equal fields by their projected ids: a link's `<thing>@<workspace>`, code unit by code unit", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			for (const thing of ["t1", "t10", "t1-"]) {
				put.board(tx, thing, "p1");
				tx.update(tables.things, { thing }, { name: "same" });
			}
		});
		const view = world.views.open("same", {
			...specs(0).get("everything")!,
			depth: "everything",
			of: { kind: "kinds", kinds: [Board.name] },
		});
		// "t1-@p1" < "t10@p1" < "t1@p1": '-' and '0' before '@'.
		assert.deepEqual(
			view.rows.map((ref) => view.project(ref).id),
			["t1-@p1", "t10@p1", "t1@p1"],
		);
		// One more placed by a settle's search (no build): "t1@p0" after "t10@p1", "t1-@p0" first.
		await write((tx) => {
			for (const thing of ["t1@", "t1-a"]) {
				put.board(tx, thing, "p1");
				tx.update(tables.things, { thing }, { name: "same" });
			}
		});
		assert.deepEqual(
			view.rows.map((ref) => view.project(ref).id),
			["t1-@p1", "t1-a@p1", "t10@p1", "t1@@p1", "t1@p1"],
		);
	});

	// A missing number is its own order field, so it sorts last either way.
	it("carries a missing number as its own field: last ascending, and so in its projected order too", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			sessionsIn(put, tx, "p1", ["aa", "bb", "cc"]);
			tx.update(tables.workspaces, { workspace: "aa" }, { summary: { answeredAt: 5 }, summaryVersion: 1 });
			tx.update(tables.workspaces, { workspace: "cc" }, { summary: { answeredAt: 1 }, summaryVersion: 1 });
		});
		const view = world.views.open("answered-asc", {
			viewer: { kind: "person", person: "owner" },
			of: { kind: "kinds", kinds: [Session.name] },
			under: "p1",
			depth: "here",
			sort: [{ by: "summary", field: "answeredAt", dir: "asc" }],
		});
		const projected = view.rows.map((ref) => view.project(ref));
		assert.deepEqual(
			projected.map(({ id, m1, n1 }) => [id, m1, n1]),
			[
				["cc", false, 1],
				["aa", false, 5],
				["bb", true, 0],
			],
		);
		assert.ok(projected.every((row, i) => i === 0 || SelectionRowOrder.compare(projected[i - 1]!, row) < 0));
	});

	// The place key per viewer (round 4, Opus S2): a person's comparisons read their memoized key of a container.
	it("a comparison over a person's view grouped by place builds no place key: a row changed reads the memo", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			for (let i = 0; i < 64; i++) put.line(tx, `s${i}`, PROJECTS[i % 4]!, { kind: Session.name });
		});
		const view = world.views.open("places-cy", specs(0).get("places-cy")!);
		assert.equal(view.rows.length, 64);
		const pathNames = t.mock.method(world.views, "pathNames");
		const { compared } = view.counts;
		await write((tx) => tx.update(tables.workspaces, { workspace: "s9" }, { name: "zz", sort: "zz", touchedAt: 1 }));
		assert.ok(view.counts.compared - compared >= 6, `${view.counts.compared - compared} comparisons`);
		assert.equal(pathNames.mock.callCount(), 0);
		// Last in its place's group (p1), by its new name.
		const p1 = view.rows.filter((ref) => !isLink(ref) && ref.parent === "p1");
		assert.equal(keyOfRef(p1.at(-1)!), "s9");
	});

	it("names a container in a person's place key only while they are present there, its id otherwise", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			put.line(tx, "s0", "p1", { kind: Session.name });
			put.member(tx, "s0", { kind: "person", person: "cy" });
			tx.update(tables.workspaces, { workspace: "p1" }, { name: "Project One", sort: foldName("Project One") });
		});
		const view = world.views.open("places-cy", specs(0).get("places-cy")!);
		const key = () => view.project(view.rows.find((ref) => keyOfRef(ref) === "s0")!).g;
		assert.equal(key(), ["coding", "project one"].join("\u0001"));
		// Cy hidden at p1 (she comes from Nycode): present in s0 alone (put in there), p1 is named by its id now.
		await write((tx) =>
			tx.put(tables.switches, {
				workspace: "p1",
				itemKey: "person/cy",
				item: { kind: "party", party: { kind: "person", person: "cy" } },
				shown: false,
			}),
		);
		assert.equal(key(), ["coding", "p1"].join("\u0001"));
		assert.ok(world.views.held().paths > 0);
	});

	it("a comparison builds no lookup key: things in leaves, grouped by place, read their places by one reused key", async (t) => {
		const { world, write, put, tables, caches } = await setUp(t);
		await write((tx) => {
			for (let i = 0; i < 128; i++) {
				put.line(tx, `leaf${i}`, "nycode", { kind: Session.name });
				put.board(tx, `b${i}`, `leaf${i}`);
			}
		});
		const view = world.views.open("everything", {
			...specs(0).get("everything")!,
			depth: "everything",
			of: { kind: "kinds", kinds: [Board.name] },
		});
		assert.equal(view.rows.length, 128);
		const keys = new Set<object>();
		const get = caches.workspaces.get.bind(caches.workspaces);
		t.mock.method(caches.workspaces, "get", (key: { readonly workspace: string }) => {
			if (key.workspace.startsWith("leaf")) keys.add(key);
			return get(key);
		});
		const { compared } = view.counts;
		await write((tx) => tx.update(tables.things, { thing: "b7" }, { name: "b7-renamed" }));
		const comparisons = view.counts.compared - compared;
		// The flush's and the evaluation's own reads of the changed row's place (a few, once each), and the comparisons'
		// one reused key: no key made per comparison.
		assert.ok(comparisons >= 7 && keys.size <= 4, `${keys.size} keys for ${comparisons} comparisons`);
	});

	it("an empty view filled by many rows at once is one sorted batch, and every comparison is counted", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		const view = world.views.open("project-ada", relevant("ada", "p1", 0));
		await write((tx) =>
			sessionsIn(
				put,
				tx,
				"p1",
				Array.from({ length: 512 }, (_, i) => `s${511 - i}`),
			),
		);
		assert.equal(view.rows.length, 0);
		const { passes, sorted } = view.counts;
		await write((tx) => {
			for (let i = 0; i < 512; i++)
				tx.put(tables.marks, { person: "ada", row: `s${i}`, mark: Pinned.name, value: true });
		});
		assert.equal(view.rows.length, 512);
		// One pass: the 512 sorted once (about n log2 n comparisons, counted), no splice per row.
		assert.equal(view.counts.passes - passes, 1);
		const sorting = view.counts.sorted - sorted;
		assert.ok(sorting > 512 && sorting < 512 * 12, `${sorting} sorted`);
	});

	it("an `and` plans through one of its conditions: 2 of 512 evaluated", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			sessionsIn(
				put,
				tx,
				"p1",
				Array.from({ length: 512 }, (_, i) => `s${i}`),
			);
			for (const id of ["s3", "s300"])
				tx.update(
					tables.workspaces,
					{ workspace: id },
					{ attention: "working", summary: { answeredAt: 7 }, summaryVersion: 1 },
				);
		});
		const view = world.views.open("busy", {
			viewer: { kind: "person", person: "ada" },
			of: { kind: "kinds", kinds: [Session.name] },
			under: "p1",
			depth: "here",
			where: {
				op: "and",
				of: [
					{ op: "since", field: "summary.answeredAt" },
					{ op: "attention", values: ["working"] },
				],
			},
			sort: [{ by: "name", dir: "asc" }],
			since: 0,
		});
		assert.deepEqual(view.rows.map(keyOfRef), ["s3", "s300"]);
		assert.equal(view.counts.evaluated, 2);
	});

	it("a presence change at a child of a view's scope re-checks its row, and builds nothing again", async (t) => {
		const { world, write, put } = await setUp(t);
		const view = world.views.open("projects-ada", specs(0).get("projects-ada")!);
		const { evaluated } = view.counts;
		await write((tx) => put.member(tx, "p2", { kind: "person", person: "ada" }));
		assert.equal(view.counts.evaluated - evaluated, 1);
	});

	it("a World closed leaves no feed of its views on caches that outlive it: its views and itself collected", async (t) => {
		const { fresh } = await setUp(t);
		const worlds: WeakRef<object>[] = [];
		const round = () => {
			const other = fresh();
			other.views.open("one", relevant("ada", "p1", 0));
			worlds.push(new WeakRef(other));
			other.close();
		};
		for (let i = 0; i < 8; i++) round();
		assert.ok(await collected(worlds), "a closed World is still held by the caches' feeds");
	});
});
