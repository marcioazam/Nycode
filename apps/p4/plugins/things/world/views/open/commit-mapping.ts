// How one commit's changed rows map to the views' re-checks (`world-views.ts`'s `apply`): the rows and marks as
// they were before it (`Befores`: where a settle finds them, their order computed from these), whether a line's
// change leaves everything a view reads as it was, and the workspace right below a scope on a line's path.

import type { MarkValue } from "../../../lists/facts/marks.ts";
import type { LinkLine, MarkLine, ThingLine, WorkspaceLine } from "../../caches.ts";
import type { Befores } from "../world-view.ts";
import type { ViewsCommit } from "../world-views.ts";

/** The workspace right below `scope` on the path of `line`, a line below it (the path text holds the ids). */
export function childOnPath(line: WorkspaceLine, scope: WorkspaceLine): string {
	return line.pathText.slice(scope.pathText.length).split("/", 1)[0]!;
}

/** Whether a line's change leaves everything a view reads, shows or admits by as it was. */
export function sameShown(before: WorkspaceLine, after: WorkspaceLine): boolean {
	return (
		before.name === after.name &&
		before.kind === after.kind &&
		before.touchedAt === after.touchedAt &&
		before.attention === after.attention &&
		before.madeAt === after.madeAt &&
		before.summary === after.summary &&
		before.summaryVersion === after.summaryVersion &&
		before.showsPeople === after.showsPeople &&
		before.parent === after.parent
	);
}

/** The rows and marks of commit `b` as they were before it. */
export function beforesOf(b: ViewsCommit): Befores {
	const lines = new Map<string, WorkspaceLine | undefined>();
	for (const { before, after } of b.lines.values()) lines.set((before ?? after)!.workspace, before);
	const links = new Map<string, Map<string, LinkLine | undefined>>();
	for (const { before, after } of b.links.values()) {
		const row = (before ?? after)!;
		nested(links, row.thing).set(row.workspace, before);
	}
	const things = new Map<string, ThingLine | undefined>();
	for (const { before, after } of b.things.values()) things.set((before ?? after)!.thing, before);
	const marks = new Map<string, Map<string, Map<string, MarkValue | undefined>>>();
	for (const { before, after } of b.marks.values()) {
		const row = (before ?? after)!;
		nested(nested(marks, row.person), row.mark).set(row.row, before === undefined ? undefined : markValue(before));
	}
	return { lines, links, things, marks };
}

/**
 * A stored mark's value: a value of its mark's schema (a flag, a number or a text), which `MarkWrites.set` checked when
 * it was written; the column's own type is any JSON.
 */
export function markValue(row: MarkLine): MarkValue {
	return row.value as MarkValue;
}

/** The map under `key` in `maps`, made when absent. */
function nested<V>(maps: Map<string, Map<string, V>>, key: string): Map<string, V> {
	let map = maps.get(key);
	if (map === undefined) {
		map = new Map();
		maps.set(key, map);
	}
	return map;
}
