// What a workspace ends up with (`WorkspaceAccess`), memoized (`world.ts`): computed from its parent's and its own
// entries, memoized only where it is asked again and again — a workspace with workspaces below it, or one a view
// watches — and dropped at and below the workspace a commit touches (the memo tree); a parent left unwatched and
// without workspaces below forgets its memo and Make rows. Also the views' admissions over it: whether a viewer sees
// a line (the owner always; anyone else counted there, the line's own rows read by key), and whether the owner sees
// a thing at its link.

import { sameMakeRows } from "../../kinds/make/makes.ts";
import type { ThingLine, WorkspaceLine } from "../caches.ts";
import { entriesOfRow } from "../entries.ts";
import { addTo, removeFrom } from "../keyed-sets.ts";
import { computeAccess } from "../rules/access-rules.ts";
import {
	ABOVE_THE_ROOT,
	countsAt,
	GONE,
	type KindsLookup,
	makeRowsOf,
	type OwnHere,
	ownerAnswer,
	ownHere,
	type WorkspaceAccess,
	type WorkspaceEntries,
} from "../rules/rules.ts";
import type { ViewerState } from "../views/world-view.ts";
import type { World } from "../world.ts";

/** Drops `workspace`'s memo and every memo below it (the memo tree). */
export function dropMemo(world: World, workspace: string): void {
	const memo = world.memos.get(workspace);
	if (memo !== undefined) {
		world.memos.delete(workspace);
		removeFrom(world.memoKids, memo.parent, workspace);
	}
	const kids = world.memoKids.get(workspace);
	if (kids === undefined) return;
	world.memoKids.delete(workspace);
	for (const kid of kids) dropMemo(world, kid);
}

/** Forgets `workspace`'s memo and Make rows (it no longer meets `keeps`). */
export function forgetMemo(world: World, workspace: string): void {
	dropMemo(world, workspace);
	world.make.delete(workspace);
}

/**
 * What workspace `id` ends up with: from its memo, else computed from its parent's and its entries, memoized where
 * it is asked again (`keeps`).
 */
export function accessOf(world: World, id: string): WorkspaceAccess {
	const memo = world.memos.get(id);
	if (memo !== undefined) return memo.access;
	const kinds = world.kinds();
	const computed = computeAccess(
		world.c,
		id,
		kinds,
		(parent) => accessOf(world, parent),
		(entries) => ownHereOf(world, id, entries, kinds),
		world.reported,
		world.context,
	);
	// A workspace that does not exist, or whose line above is cut (a removal under way), gives nothing.
	if (computed === undefined) return GONE;
	world.context.telemetry.metrics?.counter("things.world.computes").add(1);
	if (keepsMemo(world, id)) {
		world.memos.set(id, computed);
		addTo(world.memoKids, computed.parent, id);
	}
	return computed.access;
}

/** Whether `id`'s result is memoized: workspaces below it ask for it, or a view watches it. */
export function keepsMemo(world: World, id: string): boolean {
	return world.givesAt.has(id) || world.listsAt.has(id) || world.c.workspaces.index("children").get(id).size > 0;
}

/**
 * Whether viewer `state` sees line `line` (a view's admission of a line, rule 4 for one viewer): not under a cut
 * line; the owner always; anyone else counted there, from the parent's memoized result and the line's own member
 * and switch rows read by key for the viewer's parties (a leaf builds no entries).
 */
export function seesLine(world: World, state: ViewerState, line: WorkspaceLine): boolean {
	const above = line.parent === "" ? ABOVE_THE_ROOT : accessOf(world, line.parent);
	if (above === GONE) return false;
	if (state.owner) return true;
	const workspace = line.workspace;
	return countsAt(
		above,
		line.showsPeople,
		state.parties,
		state.viewer.kind === "person",
		(party) => world.c.members.get({ workspace, partyKey: party }) !== undefined,
		(party) => world.c.switches.get({ workspace, itemKey: party })?.shown,
	);
}

/**
 * Whether owner `state` sees thing `row` at its link in `workspace` (a view's admission of a link): the line is
 * seen, and a tick of the kind for people is left after what is withheld from the owner's person there.
 */
export function ownerSeesLink(world: World, state: ViewerState, row: ThingLine, workspace: string): boolean {
	if (!state.owner) return false;
	const line = world.c.workspaces.get({ workspace });
	if (line === undefined || !seesLine(world, state, line)) return false;
	const kinds = world.kinds();
	// The owner's route at the link: the rows there withholding from their person (rule 5 for an owner).
	const taken = new Set<string>();
	for (const tick of world.c.ticks.index("at").get(workspace, row.thing).values()) {
		if (tick.gives || tick.partyKey !== state.key) continue;
		for (const entry of entriesOfRow(tick, kinds, world.reported, world.context)) taken.add(entry.tick);
	}
	return ownerAnswer(row.kind, kinds, 0, row, taken) !== undefined;
}

/** Workspace `id`'s own thing from its entries, its Make rows kept when they equal those it had (`make`). */
function ownHereOf(world: World, id: string, entries: WorkspaceEntries, kinds: KindsLookup): OwnHere {
	const rows = makeRowsOf(entries.ownTicks);
	const kept = world.make.get(id);
	if (kept !== undefined && sameMakeRows(kept, rows)) return ownHere(entries, kinds, kept);
	if (keepsMemo(world, id)) world.make.set(id, rows);
	return ownHere(entries, kinds, rows);
}
