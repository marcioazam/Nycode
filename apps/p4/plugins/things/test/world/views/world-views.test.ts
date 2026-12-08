// The World's views (`world-views.ts`, `world-view.ts`; target §14, "Views") against two oracles: after every one of
// hundreds of random commits of every kind (a session made or removed, people put in and taken out, hides, a
// workspace made private, facts and summaries for one session or many at once, marks, group memberships, renames, a
// project or a session archived and restored, the screen's `since` moved), every open view's rows equal a view built
// afresh over the same caches by a fresh World (nothing memoized) and are the current records. Then what a view's
// upkeep costs: a fact asks only the views that can hold its row, a comparison decorates and allocates nothing, a
// mass change settles in one pass, a small one row by row.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, defineSummary, eq, int, obj, opt, type Tx } from "@earendil-works/p4/v1";
import { collected } from "../../../../../test/until.ts";
import { foldName } from "../../../lists/fold.ts";
import { type SelectionRow, SelectionRowOrder } from "../../../lists/selections/selection-spec.ts";
import { isLink } from "../../../world/views/row-order.ts";
import type { Ref, View } from "../../../world/views/world-view.ts";
import { Board } from "../../kinds/kinds.ts";
import { ownFrom, readEverything } from "../rules/reference.ts";
import { seeded } from "../seeded.ts";
import {
	ALONE,
	aloneIn,
	inScope,
	keyOfRef,
	PERSONS,
	Pinned,
	PROJECTS,
	REFERENCE_KINDS,
	ReadAt,
	relevant,
	Session,
	setUp,
	specs,
	WINDOW,
} from "./views-fixture.ts";

describe("the views against a fresh build and the reference", () => {
	for (const seed of [1, 2, 3]) {
		it(`random commits leave every view equal to one built afresh, seed ${seed}`, async (t) => {
			const { world, write, put, tables, fresh, archive, file, owner, caches } = await setUp(t);
			// A view holds the cached records themselves, current: never one a commit replaced.
			const current = (ref: Ref) =>
				isLink(ref)
					? caches.links.get({ workspace: ref.workspace, thing: ref.thing }) === ref
					: caches.workspaces.get({ workspace: ref.workspace }) === ref;
			const random = seeded(seed);
			const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
			const chance = (p: number) => random() < p;
			let now = 1000;
			let since = 0;
			const sessions: string[] = [];
			// Each session's and project's parent (Coding's projects; a session's container).
			const parents = new Map<string, string>(PROJECTS.map((project) => [project, "coding"]));
			const removed = new Set<string>();
			let archives = 0;
			let restores = 0;
			const boards: { thing: string; at: string }[] = [];
			const open = new Map<string, View>();
			// Each view's rows as its observers are told them, projected as told (as a window takes them): each splice
			// applied to the rows told before, the rows whole replacing them.
			const windows = new Map<string, SelectionRow[]>();
			for (const [id, spec] of specs(since)) {
				const view = world.views.open(id, spec);
				open.set(id, view);
				windows.set(
					id,
					view.rows.map((ref) => view.project(ref)),
				);
				view.observers.add((op) => {
					if (op[0] === "r")
						windows.set(
							id,
							op[1].map((ref) => view.project(ref)),
						);
					else windows.get(id)!.splice(op[2], op[3], ...op[4].map((ref) => view.project(ref)));
				});
			}
			const containers = ["coding", ...PROJECTS];
			const party = () =>
				chance(0.3)
					? ({ kind: "group", group: "team" } as const)
					: ({ kind: "person", person: pick(PERSONS) } as const);
			const commits: (() => Promise<unknown>)[] = [
				// A session made, with its maker put in (private: only them, else people from above too).
				() => {
					const session = `s${sessions.length}`;
					sessions.push(session);
					const maker = pick(PERSONS);
					const container = pick(containers);
					parents.set(session, container);
					return write((tx) => {
						put.line(tx, session, container, { kind: Session.name, showsPeople: chance(0.5) });
						put.member(tx, session, { kind: "person", person: maker });
						now += 10;
						tx.update(
							tables.workspaces,
							{ workspace: session },
							{ touchedAt: now, attention: pick(["none", "working"]) },
						);
					});
				},
				// Activity, attention, a summary: for one session, or for many in one commit (a settle in one pass).
				() => {
					if (sessions.length === 0) return Promise.resolve();
					const touched = chance(0.2) ? sessions.filter(() => chance(0.6)) : [pick(sessions)];
					return write((tx) => {
						for (const session of touched) {
							now += 10;
							tx.update(
								tables.workspaces,
								{ workspace: session },
								{
									touchedAt: now,
									attention: pick(["none", "working", "needs-you", "failed"]),
									...(chance(0.5) ? { summary: { answeredAt: now }, summaryVersion: 1 } : {}),
								},
							);
						}
					});
				},
				// Many boards' facts in one commit (their links' records the same, what they show not), or many marks.
				() => {
					if (boards.length === 0 || sessions.length === 0) return Promise.resolve();
					return write((tx) => {
						if (chance(0.5)) {
							for (const { thing } of boards) {
								now += 1;
								if (chance(0.7)) tx.update(tables.things, { thing }, { touchedAt: now });
							}
						} else {
							const person = pick(PERSONS);
							for (const row of sessions) {
								if (chance(0.5)) tx.put(tables.marks, { person, row, mark: ReadAt.name, value: now - 5 });
							}
						}
					});
				},
				// What no view reads or shows changed (a line's view, its maker's key): the new record swapped in.
				() =>
					write((tx) =>
						tx.update(
							tables.workspaces,
							{ workspace: chance(0.7) && sessions.length > 0 ? pick(sessions) : pick(containers) },
							{ view: `v${Math.floor(random() * 5)}`, madeByKey: `plugin/${pick(["a", "b"])}` },
						),
					),
				// Someone put in or taken out at a session or a container.
				() => {
					const at = chance(0.6) && sessions.length > 0 ? pick(sessions) : pick(containers);
					const who = party();
					return write((tx: Tx) => {
						if (chance(0.4))
							tx.delete(tables.workspaceMembers, {
								workspace: at,
								partyKey: who.kind === "group" ? "group/team" : `person/${who.person}`,
							});
						else put.member(tx, at, who);
					});
				},
				// A person hidden, shown, or the switch cleared, at a container.
				() => {
					const at = pick(containers);
					const person = `person/${pick(PERSONS)}`;
					return write((tx) => {
						if (chance(0.3)) tx.delete(tables.switches, { workspace: at, itemKey: person });
						else
							tx.put(tables.switches, {
								workspace: at,
								itemKey: person,
								item: { kind: "party", party: { kind: "person", person: person.slice(7) } },
								shown: chance(0.5),
							});
					});
				},
				// A workspace made private or shared again.
				() =>
					write((tx) =>
						tx.update(
							tables.workspaces,
							{ workspace: chance(0.5) && sessions.length > 0 ? pick(sessions) : pick(containers) },
							{ showsPeople: chance(0.5) },
						),
					),
				// A mark set or cleared.
				() => {
					if (sessions.length === 0) return Promise.resolve();
					const [person, row] = [pick(PERSONS), pick(sessions)];
					const mark = chance(0.5) ? Pinned.name : ReadAt.name;
					return write((tx) => {
						if (chance(0.3)) tx.delete(tables.marks, { person, row, mark });
						else
							tx.put(tables.marks, {
								person,
								row,
								mark,
								value: mark === Pinned.name ? true : now - Math.floor(random() * 50),
							});
					});
				},
				// A group membership.
				() => {
					const person = pick(PERSONS);
					return write((tx) => {
						if (chance(0.5)) tx.delete(tables.groupMembers, { group: "team", person, sourceKey: "manual" });
						else
							tx.put(tables.groupMembers, {
								group: "team",
								person,
								source: { kind: "manual" },
								sourceKey: "manual",
							});
					});
				},
				// A rename (a container's changes `where`).
				() =>
					write((tx) =>
						tx.update(
							tables.workspaces,
							{ workspace: chance(0.5) && sessions.length > 0 ? pick(sessions) : pick(PROJECTS) },
							((name) => ({ name, sort: foldName(name) }))(`n${Math.floor(random() * 100)}`),
						),
					),
				// A session removed.
				() => {
					if (sessions.length === 0) return Promise.resolve();
					const session = pick(sessions);
					removed.add(session);
					return write((tx) => {
						tx.delete(tables.workspaces, { workspace: session });
						tx.deleteWhere(tables.workspaceMembers, (m) => eq(m.workspace, session));
					});
				},
				// A board linked; an owner's tick withheld or given back at a link.
				() => {
					if (boards.length > 0 && chance(0.5)) {
						const { thing, at } = pick(boards);
						const key = {
							workspace: at,
							thing,
							partyKey: "person/owner",
							tick: pick(["read", "write", "draw", "moderate", "look"]),
							sourceKey: "manual",
						};
						return write((tx) => {
							if (chance(0.4)) tx.delete(tables.ticks, key);
							else
								tx.put(tables.ticks, {
									...key,
									kind: Board.name,
									party: { kind: "person", person: "owner" },
									gives: false,
									version: Board.contract.version,
									source: { kind: "manual" },
								});
						});
					}
					const board = { thing: `b${boards.length}`, at: pick(containers) };
					boards.push(board);
					return write((tx) => put.board(tx, board.thing, board.at));
				},
				// A project or a session archived with its subtree, or an archived one restored through the nearest live
				// workspace above it (the store's archive writes).
				async () => {
					// Half as often as the other commits: an archive takes whole subtrees out of the views.
					if (chance(0.5)) return;
					const live = (id: string) => caches.workspaces.get({ workspace: id }) !== undefined;
					const known = [...PROJECTS, ...sessions];
					const archived = known.filter((id) => !live(id) && !removed.has(id));
					// Restored once a few are archived (the tree stays mostly live), else now and then.
					if (archived.length > 2 || (archived.length > 0 && chance(0.5))) {
						const thing = pick(archived);
						let through = parents.get(thing)!;
						while (!live(through)) through = parents.get(through)!;
						await archive(through, thing, false);
						if (live(thing)) restores++;
						return;
					}
					// A project now and then (its sessions with it), mostly a session.
					const thing = pick((chance(0.25) || sessions.length === 0 ? PROJECTS : sessions).filter(live));
					if (thing === undefined) return;
					await archive(parents.get(thing)!, thing, true);
					archives++;
				},
				// The screen moves `since` on.
				async () => {
					since = now - 30 - Math.floor(random() * 30);
					for (const view of open.values()) if (view.spec.since !== undefined) world.views.moveSince(view, since);
				},
			];
			// The commits made, by their place in `commits`: a failure names them, to replay.
			const made: number[] = [];
			// The most rows the views held after a commit (an archive takes many out for a while).
			let peak = 0;
			for (let step = 0; step < 250; step++) {
				const which = Math.floor(random() * commits.length);
				made.push(which);
				await commits[which]!();
				peak = Math.max(
					peak,
					[...open.values()].reduce((sum, view) => sum + view.rows.length, 0),
				);
				const other = fresh();
				try {
					const all = readEverything(file, owner);
					for (const [id, view] of open) {
						const built = other.views.open(id, { ...view.spec, since: view.since });
						assert.deepEqual(
							view.rows.map(keyOfRef),
							built.rows.map(keyOfRef),
							`step ${step}: view ${id} after commits ${made.join()}`,
						);
						assert.ok(view.rows.every(current), `step ${step}: view ${id} holds a replaced record`);
						// The order fields each row carries sort as the view does (what a kept end is compared by).
						const projected = view.rows.map((ref) => view.project(ref));
						assert.ok(
							projected.every((row, i) => i === 0 || SelectionRowOrder.compare(projected[i - 1]!, row) < 0),
							`step ${step}: view ${id}'s rows out of their declared order`,
						);
						const told = windows.get(id)!;
						assert.equal(told.length, built.rows.length, `step ${step}: view ${id}'s rows told`);
						assert.deepEqual(
							told.slice(0, WINDOW),
							built.rows.slice(0, WINDOW).map((ref) => built.project(ref)),
							`step ${step}: view ${id}'s window after commits ${made.join()}`,
						);
						// Without `where`, a view of lines holds every line of its scope its viewer is let into; a group
						// viewer sees as a person in that group alone would.
						const viewer = view.spec.viewer;
						if (view.spec.where !== undefined || view.spec.of.kind === "all") continue;
						const [seen, caller] =
							viewer.kind === "person"
								? [all, viewer.person]
								: [aloneIn(all, viewer.kind === "group" ? viewer.group : ""), ALONE];
						const expected = all.workspaces
							.filter((line) => view.spec.of.kind === "kinds" && view.spec.of.kinds.includes(line.kind))
							.filter((line) => inScope(all.workspaces, line, view.spec))
							.filter(
								(line) =>
									ownFrom(seen, REFERENCE_KINDS, [], line.id, { kind: "person", person: caller }) !==
									undefined,
							)
							.map((line) => line.id)
							.sort();
						assert.deepEqual(
							[...view.rows.map(keyOfRef)].sort(),
							expected,
							`step ${step}: view ${id} against the reference`,
						);
					}
				} finally {
					other.close();
				}
			}
			assert.ok(sessions.length > 10, "few sessions were made");
			assert.ok(archives > 0 && restores > 0, `${archives} archives, ${restores} restores`);
			assert.ok(peak > 40, `the views held only ${peak} rows at most`);
		});
	}
});

describe("what a view's upkeep costs", () => {
	it("an activity report re-checks the row in the views that can hold it only, and a mark only its person's", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			put.line(tx, "s0", "p1", { kind: Session.name });
			put.member(tx, "s0", { kind: "person", person: "ada" });
		});
		const views = [...specs(0)].map(([id, spec]) => world.views.open(id, spec));
		const told = new Map<View, number>();
		for (const view of views) view.observers.add(() => told.set(view, (told.get(view) ?? 0) + 1));
		await write((tx) => tx.update(tables.workspaces, { workspace: "s0" }, { touchedAt: 5000 }));
		// Only views whose scope holds s0 and that hold it: Ada's project view and newest, the team's and the owner's.
		for (const [view, n] of told)
			assert.ok(n > 0 && (view.spec.under === "p1" || view.spec.depth !== "here"), view.id);
		told.clear();
		await write((tx) => tx.put(tables.marks, { person: "ada", row: "s0", mark: Pinned.name, value: true }));
		// Rows carry every mark their viewer has: each of Ada's views holding s0, and no one else's.
		assert.deepEqual([...told.keys()].map((view) => view.id).sort(), ["newest-ada", "places-ada", "project-ada"]);
		assert.equal(world.views.held().views, views.length);
	});

	it("a view a commit reaches whole is built again inside that commit, however commits chain", async (t) => {
		const { world, write, put, tables, fresh } = await setUp(t);
		const view = world.views.open("sidebar-ada", relevant("ada", "coding", 0));
		await write((tx) => {
			put.line(tx, "s0", "coding", { kind: Session.name });
			put.member(tx, "s0", { kind: "person", person: "ada" });
			tx.update(tables.workspaces, { workspace: "s0" }, { touchedAt: 10 });
		});
		assert.deepEqual(view.rows.map(keyOfRef), ["s0"]);
		// The team taken out of Coding and put back makes Coding's views stale; commits chained on microtasks follow.
		for (let i = 0; i < 20; i++) {
			await write((tx) => tx.delete(tables.workspaceMembers, { workspace: "coding", partyKey: "group/team" }));
			await write((tx) => tx.update(tables.workspaces, { workspace: "s0" }, { touchedAt: 20 + i }));
			const other = fresh();
			assert.deepEqual(view.rows, other.views.open("sidebar-ada", view.spec).rows, `round ${i}`);
			other.close();
			await write((tx) => put.member(tx, "coding", { kind: "group", group: "team" }));
		}
		assert.deepEqual(view.rows.map(keyOfRef), ["s0"]);
	});

	it("a comparison allocates nothing: a change of one row decorates it alone and reads no mark from the cache", async (t) => {
		const { world, write, put, tables, caches } = await setUp(t);
		const n = 512;
		await write((tx) => {
			for (let i = 0; i < n; i++) {
				put.line(tx, `s${i}`, "p1", { kind: Session.name });
				put.member(tx, `s${i}`, { kind: "person", person: "ada" });
				tx.update(tables.workspaces, { workspace: `s${i}` }, { touchedAt: 100 + i });
				if (i % 3 === 0) tx.put(tables.marks, { person: "ada", row: `s${i}`, mark: Pinned.name, value: true });
			}
		});
		const view = world.views.open("project-ada", relevant("ada", "p1", 0));
		assert.equal(view.rows.length, n);
		const { decorated, compared } = view.counts;
		const marks = [t.mock.method(caches.marks, "get"), t.mock.method(caches.marks, "index")];
		await write((tx) => tx.update(tables.workspaces, { workspace: "s7" }, { touchedAt: 10_000 }));
		assert.equal(view.rows[0]!.workspace === "s7" || view.rows.some((ref) => ref.workspace === "s7"), true);
		// Found where it was (one order), its order now compared with that (one), placed anew (one).
		assert.ok(view.counts.decorated - decorated <= 3, `${view.counts.decorated - decorated} decorated`);
		assert.ok(
			view.counts.compared - compared <= 3 * Math.ceil(Math.log2(n + 1)),
			`${view.counts.compared - compared}`,
		);
		assert.deepEqual(
			marks.map((spy) => spy.mock.callCount()),
			[0, 0],
		);
	});

	it("a mass change settles in one pass over the view, a small one row by row (k log2 n against n)", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		const n = 400;
		await write((tx) => {
			for (let i = 0; i < n; i++) {
				put.line(tx, `s${i}`, "p1", { kind: Session.name });
				put.member(tx, `s${i}`, { kind: "person", person: "ada" });
				tx.update(tables.workspaces, { workspace: `s${i}` }, { touchedAt: 100 + i });
			}
		});
		const view = world.views.open("project-ada", relevant("ada", "p1", 0));
		// Three touched: 3 * log2(401) < 400, row by row.
		await write((tx) => {
			for (const i of [1, 2, 3]) tx.update(tables.workspaces, { workspace: `s${i}` }, { touchedAt: 5000 + i });
		});
		assert.equal(view.counts.passes, 0);
		// 300 touched (an archive's batch, the team taken out): one pass, about a comparison a row, not 300 searches.
		const { compared } = view.counts;
		await write((tx) => {
			for (let i = 0; i < 300; i++) tx.delete(tables.workspaces, { workspace: `s${i}` });
		});
		assert.equal(view.counts.passes, 1);
		assert.equal(view.rows.length, n - 300);
		assert.ok(view.counts.compared - compared <= n, `${view.counts.compared - compared} comparisons`);
	});

	it("a row written below its kind's summary in use is read in that shape, migrated once per record", async (t) => {
		const { world, write, put, tables, summaries } = await setUp(t);
		let migrations = 0;
		const NextSummary = defineSummary({
			version: 2,
			schema: obj({ answeredAt: opt(int()) }),
			fields: ["answeredAt"],
			migrate: (old) => {
				migrations++;
				return { answeredAt: (old as { answeredAt: number }).answeredAt * 10 };
			},
		});
		await write((tx) => {
			for (const [id, answeredAt] of [
				["old", 50],
				["new", 10],
			] as const) {
				put.line(tx, id, "p1", { kind: Session.name });
				put.member(tx, id, { kind: "person", person: "ada" });
				tx.update(
					tables.workspaces,
					{ workspace: id },
					{ summary: { answeredAt }, summaryVersion: id === "new" ? 2 : 1 },
				);
			}
		});
		summaries.judge(Session.name, NextSummary, context);
		const view = world.views.open("answered", {
			viewer: { kind: "person", person: "ada" },
			of: { kind: "kinds", kinds: [Session.name] },
			under: "p1",
			depth: "here",
			sort: [{ by: "summary", field: "answeredAt", dir: "desc" }],
		});
		// "old" (50 at version 1) reads as 500 at version 2.
		assert.deepEqual(view.rows.map(keyOfRef), ["old", "new"]);
		assert.deepEqual(
			view.rows.map((ref) => view.project(ref).summary),
			[{ answeredAt: 500 }, { answeredAt: 10 }],
		);
		const once = migrations;
		view.project(view.rows[0]!);
		assert.equal(migrations, once);
		// Written again in the shape in use, it is read as written.
		await write((tx) =>
			tx.update(tables.workspaces, { workspace: "old" }, { summary: { answeredAt: 5 }, summaryVersion: 2 }),
		);
		assert.deepEqual(view.rows.map(keyOfRef), ["new", "old"]);
	});

	it("a migrated summary is held per record and declaration: a changed row and a new declaration let it go", async (t) => {
		const { write, put, tables, summaries, caches } = await setUp(t);
		const NextSummary = () =>
			defineSummary({
				version: 2,
				schema: obj({ answeredAt: opt(int()) }),
				fields: ["answeredAt"],
				migrate: (old) => old as never,
			});
		await write((tx) => {
			put.line(tx, "s", "p1", { kind: Session.name });
			tx.update(tables.workspaces, { workspace: "s" }, { summary: { answeredAt: 1 }, summaryVersion: 1 });
		});
		const declared = (() => {
			const next = NextSummary();
			summaries.judge(Session.name, next, context);
			return new WeakRef(next);
		})();
		const record = (() => {
			const line = caches.workspaces.get({ workspace: "s" })!;
			assert.deepEqual(summaries.summaryOf(line, context), { answeredAt: 1 });
			return new WeakRef(line);
		})();
		// The row changed, the declaration still in use: the old record's memo goes with it.
		await write((tx) => tx.update(tables.workspaces, { workspace: "s" }, { name: "renamed", sort: "renamed" }));
		assert.ok(await collected([record]), "a changed row's record is held by its migrated summary");
		assert.ok(declared.deref() !== undefined);
		// Another declaration of the same shape (a reloaded plugin's): the one before goes, with its memo.
		summaries.judge(Session.name, NextSummary(), context);
		assert.ok(await collected([declared]), "a declaration no longer in use is held");
	});

	it("views opened and closed leave nothing held: no viewer, party file, mark copy or path name, the views collected", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => {
			put.line(tx, "s0", "p1", { kind: Session.name });
			put.member(tx, "s0", { kind: "person", person: "ada" });
			tx.put(tables.marks, { person: "ada", row: "s0", mark: Pinned.name, value: true });
		});
		const refs: WeakRef<object>[] = [];
		// Opened and closed in a function of their own: nothing of the test's frame keeps them.
		const round = (n: number) => {
			for (const [id, spec] of specs(0)) refs.push(new WeakRef(world.views.open(`${id}-${n}`, spec)));
			assert.ok(world.views.held().viewers > 0 && world.views.held().marks > 0);
			for (const ref of refs.slice(-specs(0).size)) world.views.close(ref.deref() as View);
			assert.deepEqual(world.views.held(), { views: 0, viewers: 0, parties: 0, marks: 0, paths: 0 });
		};
		for (let n = 0; n < 3; n++) round(n);
		assert.ok(await collected(refs), "a closed view is still held");
	});

	it("an owner's Everything leaves out a thing whose every people tick is withheld from them at its link", async (t) => {
		const { world, write, put, tables } = await setUp(t);
		await write((tx) => put.board(tx, "b", "coding"));
		const view = world.views.open("everything", specs(0).get("everything")!);
		const holds = () => view.rows.some((ref) => isLink(ref) && ref.thing === "b");
		assert.ok(holds());
		const withheld = (tick: string) => ({
			workspace: "coding",
			thing: "b",
			partyKey: "person/owner",
			tick,
			sourceKey: "manual",
		});
		const people = ["read", "write", "draw", "moderate", "look"];
		await write((tx) => {
			for (const tick of people)
				tx.put(tables.ticks, {
					...withheld(tick),
					kind: Board.name,
					party: { kind: "person", person: "owner" },
					gives: false,
					version: Board.contract.version,
					source: { kind: "manual" },
				});
		});
		assert.equal(holds(), false);
		await write((tx) => tx.delete(tables.ticks, withheld("look")));
		assert.ok(holds());
	});
});
