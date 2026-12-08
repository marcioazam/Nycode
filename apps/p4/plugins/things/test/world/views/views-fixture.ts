// The World's views (`world-views.ts`, `world-view.ts`; target §14, "Views"), against two oracles: after every one of
// hundreds of random commits of every kind (a session made or removed, people put in and taken out, hides, a workspace
// made private, facts and summaries for one session or many at once, what no view reads, marks, group memberships,
// renames, a board linked or an owner's tick withheld, a project or a session archived and restored, the screen's
// `since` moved), every open view's rows equal a view built afresh over the same caches by a fresh World
// (nothing memoized) and are the current records, and the lines a view without `where` holds are those the reference
// model (`reference.ts`, reading the store's file) lets its viewer into. Then counted cases: a fact asks only the views
// that can hold its row, a mark only its person's; a chain of commits with no event between them leaves no view stale;
// a comparison decorates and allocates nothing (one row changed: three orders computed, no mark read from the cache); a
// mass change settles in one pass, a small one row by row; a row not migrated shows no summary; views opened and closed
// leave nothing held.

import type { TestContext } from "node:test";
import { bool, defineMark, defineSummary, defineWorkspace, int, obj, opt, type Tx } from "@earendil-works/p4/v1";
import type { ViewSpec } from "../../../lists/selections/selection-spec.ts";
import { Plain, WorkspaceContractKind } from "../../../workspaces/workspace.ts";
import { isLink } from "../../../world/views/row-order.ts";
import type { Ref } from "../../../world/views/world-view.ts";
import { kindTicksOf, type readEverything } from "../rules/reference.ts";
import { probe, probeKinds } from "../world-probe.ts";

export const Session = defineWorkspace("test.view-session", {
	leaf: true,
	makers: "anyone",
	input: obj({}),
	summary: defineSummary({ version: 1, schema: obj({ answeredAt: opt(int()) }), fields: ["answeredAt"] }),
});
export const Pinned = defineMark("test.pinned", bool(), false);
export const ReadAt = defineMark("test.read-at", int(), 0);
export const KINDS = probeKinds([Session], [Pinned, ReadAt]);
/** How many rows a window of the oracle's holds. */
export const WINDOW = 20;
export const REFERENCE_KINDS = kindTicksOf([WorkspaceContractKind]);

export const PERSONS = ["ada", "bo", "cy", "owner"];
export const PROJECTS = ["p0", "p1", "p2", "p3"];

/** The sidebar's relevant sessions right in `under`, pinned first, then newest. */
export function relevant(person: string, under: string, since: number): ViewSpec {
	return {
		viewer: { kind: "person", person },
		of: { kind: "kinds", kinds: [Session.name] },
		under,
		depth: "here",
		where: {
			op: "or",
			of: [
				{ op: "since", field: "touchedAt" },
				{ op: "attention", values: ["working", "needs-you", "failed"] },
				{ op: "mine", mark: Pinned.name, value: true },
				{ op: "before", mark: ReadAt.name, field: "touchedAt" },
			],
		},
		sort: [
			{ by: "mark", mark: Pinned.name, dir: "desc" },
			{ by: "touchedAt", dir: "desc" },
		],
		since,
	};
}

/** Every view the run keeps open, by id. */
export function specs(since: number): Map<string, ViewSpec> {
	const all = new Map<string, ViewSpec>();
	for (const person of PERSONS) {
		all.set(`sidebar-${person}`, relevant(person, "coding", since));
		all.set(`project-${person}`, relevant(person, "p1", since));
		all.set(`projects-${person}`, {
			viewer: { kind: "person", person },
			of: { kind: "kinds", kinds: [Plain.name] },
			under: "coding",
			depth: "here",
			sort: [{ by: "name", dir: "asc" }],
		});
		// Grouped by where they are, named only where the person is present (their place key: the folded names of the workspaces they are present in).
		all.set(`places-${person}`, {
			viewer: { kind: "person", person },
			of: { kind: "kinds", kinds: [Session.name] },
			under: "nycode",
			depth: "everything",
			group: "where",
			sort: [{ by: "name", dir: "asc" }],
		});
		all.set(`newest-${person}`, {
			viewer: { kind: "person", person },
			of: { kind: "kinds", kinds: [Session.name] },
			under: "nycode",
			depth: "below",
			sort: [
				{ by: "summary", field: "answeredAt", dir: "desc" },
				{ by: "touchedAt", dir: "desc" },
			],
		});
	}
	all.set("team-projects", {
		viewer: { kind: "group", group: "team" },
		of: { kind: "kinds", kinds: [Session.name] },
		under: "coding",
		depth: "below",
		sort: [{ by: "name", dir: "asc" }],
	});
	all.set("team-newest", {
		viewer: { kind: "group", group: "team" },
		of: { kind: "kinds", kinds: [Session.name] },
		under: "nycode",
		depth: "everything",
		sort: [{ by: "touchedAt", dir: "desc" }],
	});
	all.set("everything", {
		viewer: { kind: "person", person: "owner" },
		of: { kind: "all" },
		under: "nycode",
		depth: "below",
		group: "where",
		sort: [{ by: "name", dir: "asc" }],
	});
	return all;
}

/** The key of a row a view holds. */
export const keyOfRef = (ref: Ref) => (isLink(ref) ? `${ref.thing}@${ref.workspace}` : ref.workspace);

/** A world: Nycode › Coding › four projects, four persons (one the owner), the team group (Ada, Bo) put into Coding. */
export async function setUp(t: TestContext, kinds = KINDS) {
	const p = await probe(t, kinds);
	const { write, put, tables } = p;
	await write((tx) => {
		put.line(tx, "nycode");
		put.line(tx, "coding", "nycode");
		for (const project of PROJECTS) put.line(tx, project, "coding");
		for (const person of PERSONS) {
			tx.put(tables.persons, {
				person,
				name: person,
				owner: person === "owner" ? 1 : 0,
				madeBy: { kind: "plugin", plugin: "test" },
				madeByKey: "plugin/test",
			});
		}
		tx.put(tables.groups, {
			group: "team",
			name: "Team",
			managedBy: { kind: "people" },
			managedByKey: "people",
			outside: false,
		});
		for (const person of ["ada", "bo"])
			tx.put(tables.groupMembers, { group: "team", person, source: { kind: "manual" }, sourceKey: "manual" });
		put.member(tx, "coding", { kind: "group", group: "team" });
		put.member(tx, "nycode", { kind: "person", person: "cy" });
	});
	return p;
}

/** A person only the reference knows of, in one group alone: what a group viewer sees as. */
export const ALONE = "~alone";

/** `all` with `ALONE` a person in group `group` alone. */
export function aloneIn(all: ReturnType<typeof readEverything>, group: string): ReturnType<typeof readEverything> {
	return {
		...all,
		persons: [...all.persons, { id: ALONE, owner: false }],
		memberships: [...all.memberships, { group, person: ALONE }],
	};
}

/** Whether reference line `line` is in `spec`'s scope (right in its workspace, or anywhere below it). */
export function inScope(
	lines: ReturnType<typeof readEverything>["workspaces"],
	line: { id: string; parent: string },
	spec: ViewSpec,
): boolean {
	if (spec.depth === "here") return line.parent === spec.under;
	for (let at = line.parent; at !== ""; at = lines.find((each) => each.id === at)?.parent ?? "")
		if (at === spec.under) return true;
	return false;
}

/** Sessions `ids` right in `under`, each with Ada put in, touched at `at(i)`. */
export function sessionsIn(
	put: Awaited<ReturnType<typeof setUp>>["put"],
	tx: Tx,
	under: string,
	ids: readonly string[],
) {
	for (const id of ids) {
		put.line(tx, id, under, { kind: Session.name });
		put.member(tx, id, { kind: "person", person: "ada" });
	}
}
