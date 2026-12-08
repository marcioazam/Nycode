// A row's order, computed from its record (a link's: from its thing's), its summary and its viewer's marks, never
// stored (`world-view.ts`): the sort keys a spec resolves to, the decorated row a comparison computes once, the
// comparisons allocating nothing — the row it is compared with read field by field, its records through reused keys,
// its viewer's marks from the viewer's own map, the place names compared in parts — and the reads behind them (a
// line's or a link's record; before the commit, inside a settle's lookup). Text sorts compare the folded names the
// records keep, so "apple" comes before "Zebra".

import type { MarkValue } from "../../lists/facts/marks.ts";
import type { Summary } from "../../lists/facts/summaries.ts";
import { foldName } from "../../lists/fold.ts";
import type { Sort } from "../../lists/selections/selection-spec.ts";
import type { LinkLine, ThingLine, WorkspaceLine } from "../caches.ts";
import type { Ref, View } from "./world-view.ts";

/** What joins the names of a place's path: below every character a name holds. */
const PATH_SEPARATOR = "\u0001";

/** A row with its order computed once: the row being placed or found, and every row of a build's sort. */
export type Decorated = {
	readonly ref: Ref;
	readonly g: string;
	readonly n1: number;
	readonly s1: string;
	readonly n2: number;
	readonly s2: string;
	readonly t: string;
	/** The key: a line's id or a link's thing, then its workspace (`""` for a line). */
	readonly id: string;
	readonly second: string;
};

/**
 * A key sort, resolved once: a fact, a summary's field (a number, or a text: `text`, ascending) or a mark, and its
 * direction.
 */
export type NumberKey =
	| { readonly kind: "fact"; readonly field: "touchedAt" | "madeAt"; readonly desc: boolean }
	| { readonly kind: "summary"; readonly field: string; readonly text: boolean; readonly desc: boolean }
	| { readonly kind: "mark"; readonly name: string; readonly desc: boolean };

/** A text sort key. */
export type TextSort = Extract<Sort, { readonly by: "name" | "kind" | "where" }>;

/** A missing number: sorts last both ways (no stored number is infinite: facts, summaries and marks are JSON). */
export const MISSING = Number.POSITIVE_INFINITY;

export const SUMMARY = "summary.";

const SEPARATOR_CODE = PATH_SEPARATOR.charCodeAt(0);

const AT_CODE = "@".charCodeAt(0);

/** A link's id as a page shows it (`<thing>@<workspace>`). */
export function linkKey(thing: string, workspace: string): string {
	return `${thing}@${workspace}`;
}

/**
 * Whether `ref` is a link: a view holds two cached tables' records, told apart by the column only links have (the
 * tables' stored row shapes: a version of either that changed it would change this).
 */
export function isLink(ref: Ref): ref is LinkLine {
	return "of" in ref;
}

/** `head` and `tail` joined by `PATH_SEPARATOR` (`head` empty: `tail`). */
export function join(head: string, tail: string): string {
	return head === "" ? tail : `${head}${PATH_SEPARATOR}${tail}`;
}

/**
 * The texts `a`, `b`, `c` joined by `PATH_SEPARATOR` (an empty one left out with its separator) against `other`, code
 * unit by code unit as comparing the joined text would, without building it.
 */
function compareJoined(a: string, b: string, c: string, other: string): number {
	let at = 0;
	let first = true;
	for (let part = 0; part < 3; part++) {
		const text = part === 0 ? a : part === 1 ? b : c;
		if (text === "") continue;
		if (!first) {
			if (at === other.length) return 1;
			const order = SEPARATOR_CODE - other.charCodeAt(at++);
			if (order !== 0) return order;
		}
		first = false;
		for (let i = 0; i < text.length; i++, at++) {
			if (at === other.length) return 1;
			const order = text.charCodeAt(i) - other.charCodeAt(at);
			if (order !== 0) return order;
		}
	}
	return at === other.length ? 0 : -1;
}

function compareText(a: string, b: string): number {
	return a === b ? 0 : a < b ? -1 : 1;
}

/** The folded text fields of each summary object (`foldedField`). */
const FOLDED = new WeakMap<Summary, Map<string, string>>();

/**
 * Text field `field` of summary `summary` folded as names are (`""`: not a text), made once per summary object (a
 * record's, or its migration's, collected with it) so comparisons allocate nothing.
 */
function foldedField(summary: Summary, field: string): string {
	let fields = FOLDED.get(summary);
	if (fields === undefined) {
		fields = new Map();
		FOLDED.set(summary, fields);
	}
	let folded = fields.get(field);
	if (folded === undefined) {
		const value = summary[field];
		folded = typeof value === "string" ? foldName(value) : "";
		fields.set(field, folded);
	}
	return folded;
}

/** The key's order against `d`'s (see `compareIds`). */
function compareKey(id: string, second: string, d: Decorated): number {
	return compareIds(id, second, d.id, d.second);
}

/**
 * Key `a` (`second` its link's workspace, `""` for a line) against key `b` as their projected ids compare (`linkKey`'s
 * `<thing>@<workspace>`, a line's id alone: what a kept end compares), code unit by code unit, building neither.
 */
function compareIds(a: string, aSecond: string, b: string, bSecond: string): number {
	const aLength = aSecond === "" ? a.length : a.length + 1 + aSecond.length;
	const bLength = bSecond === "" ? b.length : b.length + 1 + bSecond.length;
	const shorter = Math.min(aLength, bLength);
	for (let i = 0; i < shorter; i++) {
		const order = idCodeAt(a, aSecond, i) - idCodeAt(b, bSecond, i);
		if (order !== 0) return order;
	}
	return aLength - bLength;
}

/** The code unit at `i` of a key's projected id (`id`, then `@` and `second` when there is one). */
function idCodeAt(id: string, second: string, i: number): number {
	if (i < id.length) return id.charCodeAt(i);
	return i === id.length ? AT_CODE : second.charCodeAt(i - id.length - 1);
}

/** Ascending by group, the numbers, the text, then the key. */
export function compareDecorated(a: Decorated, b: Decorated): number {
	if (a.g !== b.g) return a.g < b.g ? -1 : 1;
	if (a.n1 !== b.n1) return a.n1 < b.n1 ? -1 : 1;
	if (a.s1 !== b.s1) return a.s1 < b.s1 ? -1 : 1;
	if (a.n2 !== b.n2) return a.n2 < b.n2 ? -1 : 1;
	if (a.s2 !== b.s2) return a.s2 < b.s2 ? -1 : 1;
	if (a.t !== b.t) return a.t < b.t ? -1 : 1;
	return compareIds(a.id, a.second, b.id, b.second);
}

/** Whether two records are one row of a view (a line by its id, a link by its thing and workspace). */
function sameRow(a: Ref, b: Ref): boolean {
	if (isLink(a)) return isLink(b) && a.thing === b.thing && a.workspace === b.workspace;
	return !isLink(b) && a.workspace === b.workspace;
}

export function isText(sort: Sort): sort is TextSort {
	return sort.by === "name" || sort.by === "kind" || sort.by === "where";
}

/** The place of `ref` among `rows` by its order (before, inside a lookup): -1 when it is not there. */
export function findIn(view: View, rows: readonly Ref[], ref: Ref): number {
	const at = placeIn(view, rows, decorate(view, ref));
	const found = rows[at];
	return found !== undefined && sameRow(found, ref) ? at : -1;
}

/** Where a row of order `d` goes in `rows`: the first place whose row does not sort before it (a binary search). */
export function placeIn(view: View, rows: readonly Ref[], d: Decorated): number {
	let low = 0;
	let high = rows.length;
	while (low < high) {
		const middle = (low + high) >>> 1;
		if (compareWith(view, rows[middle]!, d) < 0) low = middle + 1;
		else high = middle;
	}
	return low;
}

/**
 * `ref`'s order against `d`'s (negative: before it): `ref`'s group, numbers, text and key read field by field, only
 * as far as they decide, allocating nothing.
 */
export function compareWith(view: View, ref: Ref, d: Decorated): number {
	view.counts.compared++;
	const link = isLink(ref);
	const id = link ? ref.thing : ref.workspace;
	const row = rowOf(view, ref);
	if (row === undefined) return compareKey(id, link ? ref.workspace : "", d);
	const at = link ? ref.workspace : ref.parent;
	if (view.spec.group !== undefined) {
		const order = view.spec.group === "kind" ? compareText(row.kind, d.g) : comparePlaceKey(view, at, "", d.g);
		if (order !== 0) return order;
	}
	for (let i = 0; i < view.numbers.length; i++) {
		const key = view.numbers[i]!;
		const n = keyValue(view, key, id, row);
		const other = i === 0 ? d.n1 : d.n2;
		if (n !== other) return n < other ? -1 : 1;
		const order = compareText(keyText(view, key, row), i === 0 ? d.s1 : d.s2);
		if (order !== 0) return order;
	}
	if (view.textSort !== undefined) {
		const order = compareTextKey(view, view.textSort, ref, at, row, d.t);
		if (order !== 0) return order;
	}
	return compareKey(id, link ? ref.workspace : "", d);
}

/** Text sort `sort` of row `ref` (at `at`, its fields `row`) against `other`, building no text. */
function compareTextKey(
	view: View,
	sort: TextSort,
	ref: Ref,
	at: string,
	row: WorkspaceLine | ThingLine,
	other: string,
): number {
	switch (sort.by) {
		case "name":
			return compareText(row.sort, other);
		case "kind":
			return compareText(row.kind, other);
		case "where":
			// The names down to the row, the row's own last (a line's from its own record).
			if (isLink(ref)) return comparePlaceKey(view, at, row.sort, other);
			return ref.parent === "" ? compareText("", other) : comparePlaceKey(view, ref.parent, ref.sort, other);
	}
}

/**
 * The place key of workspace `workspace` for its viewer (`WorldReads.pathNames`), then `tail` (`""`: none), against
 * `other`: a container's is kept, a leaf's is its parent's and its own part (its line before, inside a lookup),
 * compared in parts.
 */
function comparePlaceKey(view: View, workspace: string, tail: string, other: string): number {
	const known = containerKey(view, workspace);
	if (known !== undefined) return compareJoined(known, tail, "", other);
	const line = lineOf(view, workspace);
	if (line === undefined || line.parent === "") return compareJoined("", tail, "", other);
	return compareJoined(view.world.pathNames(view.state, line.parent), partOf(view, line), tail, other);
}

/** The place key of workspace `workspace` (see `#comparePlace`), built: a decorated row's. */
function placeKey(view: View, workspace: string): string {
	const known = containerKey(view, workspace);
	if (known !== undefined) return known;
	const line = lineOf(view, workspace);
	return line === undefined || line.parent === ""
		? ""
		: join(view.world.pathNames(view.state, line.parent), partOf(view, line));
}

/**
 * The place key of `workspace` when it holds workspaces, memoized for its viewer (made at the first comparison that
 * reads it, then read: no comparison builds one), else `undefined`: a leaf (its key built from its parent's, in
 * parts), or a workspace this commit changed, read as it was inside a lookup.
 */
function containerKey(view: View, workspace: string): string | undefined {
	const known = view.world.knownNames(view.state, workspace);
	if (known !== undefined || view.old?.lines.has(workspace) === true) return known;
	const holds = view.world.c.workspaces.index("children").get(workspace).size > 0;
	return holds ? view.world.pathNames(view.state, workspace) : undefined;
}

/** A leaf's own part of its place key: its folded name where its viewer is present, else its id. */
function partOf(view: View, line: WorkspaceLine): string {
	return view.world.seesLine(view.state, line) ? line.sort : line.workspace;
}

/** Workspace `workspace`'s line: before the commit inside a lookup, else now. */
function lineOf(view: View, workspace: string): WorkspaceLine | undefined {
	if (view.old?.lines.has(workspace)) return view.old.lines.get(workspace);
	view.lineKey.workspace = workspace;
	return view.world.c.workspaces.get(view.lineKey);
}

/**
 * `ref` with its order computed once (from its record, its thing's, its viewer's marks; before, inside a lookup):
 * counted, a comparison's.
 */
export function decorate(view: View, ref: Ref): Decorated {
	view.counts.decorated++;
	return orderOf(view, ref);
}

/** `ref` with its order computed (see `#decorate`; a projection's, not counted). */
export function orderOf(view: View, ref: Ref): Decorated {
	const link = isLink(ref);
	const id = link ? ref.thing : ref.workspace;
	const second = link ? ref.workspace : "";
	const row = rowOf(view, ref);
	if (row === undefined) return { ref, g: "", n1: 0, s1: "", n2: 0, s2: "", t: "", id, second };
	const at = link ? ref.workspace : ref.parent;
	const n1 = view.numbers[0];
	const n2 = view.numbers[1];
	return {
		ref,
		g: view.spec.group === undefined ? "" : view.spec.group === "kind" ? row.kind : placeKey(view, at),
		n1: n1 === undefined ? 0 : keyValue(view, n1, id, row),
		s1: n1 === undefined ? "" : keyText(view, n1, row),
		n2: n2 === undefined ? 0 : keyValue(view, n2, id, row),
		s2: n2 === undefined ? "" : keyText(view, n2, row),
		t: view.textSort === undefined ? "" : textOf(view, view.textSort, ref, at, row),
		id,
		second,
	};
}

/**
 * A key's text (`SelectionRow`'s `s`): a text summary field's value folded as names are (`""`: missing, which its
 * number part orders last), `""` for every other key.
 */
function keyText(view: View, key: NumberKey, row: WorkspaceLine | ThingLine): string {
	if (key.kind !== "summary" || !key.text) return "";
	const summary = view.summaryOf(row);
	return summary === null ? "" : foldedField(summary, key.field);
}

/** A key's number (a descending one negated; missing: last either way; a present text 0, its text deciding). */
function keyValue(view: View, key: NumberKey, id: string, row: WorkspaceLine | ThingLine): number {
	const n = keyNumber(view, key, id, row);
	// `0 - n`, not `-n`: a descending 0 stays 0 (a row's order field is JSON, which has no -0).
	return n === MISSING ? MISSING : key.desc ? 0 - n : n;
}

/** The record whose fields `ref` shows: the line itself, a link's thing (before, inside a lookup). */
export function rowOf(view: View, ref: Ref): WorkspaceLine | ThingLine | undefined {
	if (!isLink(ref)) return ref;
	if (view.old?.things.has(ref.thing)) return view.old.things.get(ref.thing);
	view.thingKey.thing = ref.thing;
	return view.world.c.things.get(view.thingKey);
}

/** A number field of `row`: a fact, or its summary's in its kind's summary in use (`undefined`: missing). */
export function numberField(view: View, field: string, row: WorkspaceLine | ThingLine): number | undefined {
	if (field === "touchedAt") return row.touchedAt;
	if (field === "madeAt") return row.madeAt;
	const summary = view.summaryOf(row);
	const value = summary === null ? undefined : summary[field.slice(SUMMARY.length)];
	return typeof value === "number" ? value : undefined;
}

/**
 * Its viewer's value of mark `name` on row `row` (a line's id, a thing's): its own map's, else the fallback; inside
 * a lookup, the value before the commit.
 */
export function markOn(view: View, name: string, row: string): MarkValue {
	const fallback = view.resolved.marks.get(name)!.fallback;
	const before = view.oldMarks?.get(name);
	if (before?.has(row) === true) return before.get(row) ?? fallback;
	return view.state.marks.get(name)?.get(row) ?? fallback;
}

/** Whether its viewer's (number) mark `name` on the row is before the row's `field` (at its fallback: no). */
export function markBefore(
	view: View,
	name: string,
	field: string,
	id: string,
	row: WorkspaceLine | ThingLine,
): boolean {
	const stored = markOn(view, name, id);
	const value = numberField(view, field, row);
	return typeof stored === "number" && value !== undefined && stored !== view.resolved.marks.get(name)!.fallback
		? stored < value
		: false;
}

/** A number key's value for row `id` (record `row`), read in place (no text built). */
function keyNumber(view: View, key: NumberKey, id: string, row: WorkspaceLine | ThingLine): number {
	switch (key.kind) {
		case "mark": {
			const value = markOn(view, key.name, id);
			return typeof value === "boolean" ? (value ? 1 : 0) : typeof value === "number" ? value : MISSING;
		}
		case "fact":
			return row[key.field];
		case "summary": {
			const value = view.summaryOf(row)?.[key.field];
			if (key.text) return typeof value === "string" ? 0 : MISSING;
			return typeof value === "number" ? value : MISSING;
		}
	}
}

function textOf(view: View, sort: TextSort, ref: Ref, at: string, row: WorkspaceLine | ThingLine): string {
	switch (sort.by) {
		case "name":
			return row.sort;
		case "kind":
			return row.kind;
		case "where":
			// The names down to the row, the row's own last (a line's from its own record).
			if (isLink(ref)) return join(placeKey(view, at), row.sort);
			return ref.parent === "" ? "" : join(placeKey(view, ref.parent), ref.sort);
	}
}
