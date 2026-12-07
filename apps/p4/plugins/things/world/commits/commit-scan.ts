// What one adopted commit changed that decides access (`world.ts`'s `apply`): the scan mapping its rows to
// `pending` — workspaces, things renamed, persons, parties, labels, sessions, shown fields; the watched workspaces to
// file again, the memos to drop (the memo tree) — and the rows' helpers: whether a workspace line's change decides
// access, whether a thing's change changes what a list row shows.

import type { CachedChange, CommitChanges } from "@earendil-works/p4/v1";
import { namesParty, partyKey } from "../../contract.ts";
import { dropMemo, forgetMemo, keepsMemo } from "../access/access-index.ts";
import type { GroupLine, LinkLine, MemberLine, SwitchLine, ThingLine, TickLine, WorkspaceLine } from "../caches.ts";
import type { World } from "../world.ts";

/**
 * What a commit changed that decides access: workspaces, things renamed, persons, parties; and the watched
 * workspaces whose line or an ancestor's was made or moved (filed again once, from their final path).
 */
export type Pending = {
	readonly workspaces: Set<string>;
	readonly refiled: Set<string>;
	/**
	 * Whether what decides presence changed (a line made, moved, gone or changed in what decides access; a member row,
	 * a switch, a person, a group or a group's member): whom a session's agent is named for may have changed.
	 */
	presence: boolean;
	/** The sessions whose line was made, gone or back: an agent row may appear or go in any list of parties. */
	readonly sessions: Set<string>;
	readonly renamed: Set<string>;
	/** Things whose fields a list row shows changed (name, view, link count, fixed mark). */
	readonly shown: Set<string>;
	readonly persons: Set<string>;
	readonly parties: Set<string>;
	/**
	 * The parties whose row a list shows may change with no access changing where it is shown: their label, or (a
	 * person) the groups their Who may line's routes pass. The lists showing them are patched (by key).
	 */
	readonly labels: Set<string>;
};

function emptyPending(): Pending {
	return {
		workspaces: new Set(),
		refiled: new Set(),
		presence: false,
		sessions: new Set(),
		renamed: new Set(),
		shown: new Set(),
		persons: new Set(),
		parties: new Set(),
		labels: new Set(),
	};
}

/** Whether a thing's change changes what a list row shows: its name, view, link count or fixed mark. */
function showsOtherwise(before: ThingLine, after: ThingLine): boolean {
	return (
		before.name !== after.name ||
		before.view !== after.view ||
		before.linkCount !== after.linkCount ||
		before.fixed !== after.fixed
	);
}

/** Whether a workspace line's change decides access: anything the rules or an own answer read (not `view`, a maker). */
function decidesAccess(before: WorkspaceLine, after: WorkspaceLine): boolean {
	return (
		before.kind !== after.kind ||
		before.name !== after.name ||
		before.parent !== after.parent ||
		before.pathText !== after.pathText ||
		before.showsThings !== after.showsThings ||
		before.showsPeople !== after.showsPeople
	);
}

/**
 * A changed workspace line: a change of what decides access drops the memos at and below it; a line made, moved or
 * gone marks the watched workspaces at and below it to be filed under their ancestors again in `apply` (once each,
 * from their final path, however many of their lines a commit restores; a gone one under none, its watch kept for
 * its return); a parent left without workspaces below it and unwatched forgets its memo.
 */
function scanLine(
	world: World,
	pending: Pending,
	before: WorkspaceLine | undefined,
	after: WorkspaceLine | undefined,
): void {
	if (before !== undefined && after !== undefined && !decidesAccess(before, after)) return;
	pending.presence = true;
	const workspace = (after ?? before)!.workspace;
	changedAt(world, pending, workspace);
	if (after === undefined) world.make.delete(workspace);
	const moved = before === undefined || after === undefined || before.pathText !== after.pathText;
	if (moved) {
		if (world.watched(workspace)) pending.refiled.add(workspace);
		for (const below of world.watchedBelow.under(workspace)) pending.refiled.add(below);
	}
	const left = before?.parent;
	if (left !== undefined && left !== after?.parent && !keepsMemo(world, left)) forgetMemo(world, left);
}

/** Changed rows of a table filed by workspace: each drops the memos at and below its workspace. */
function scanRows(
	world: World,
	pending: Pending,
	changes: readonly CachedChange<{ readonly workspace: string }>[],
): void {
	for (const { before, after } of changes) changedAt(world, pending, (after ?? before)!.workspace);
}

/** Something that decides access changed at `workspace`: its memo and the memos below it dropped (the memo tree). */
function changedAt(world: World, pending: Pending, workspace: string): void {
	pending.workspaces.add(workspace);
	dropMemo(world, workspace);
}

/**
 * What adopted commit `commit` changed that decides access (`world.ts`'s `apply`): the memos its rows invalidate
 * dropped (`scanLine`, `scanRows`: the memo tree), the watched workspaces a line was made, moved or gone at or above
 * marked to be filed again, the persons, parties, labels, sessions, renames and shown fields `pending` gathers; the
 * workspaces' line infos follow the lines first. Answers the change arrays the rest of `apply` settles the views with.
 */
export function scanCommit(
	world: World,
	commit: CommitChanges,
): {
	readonly pending: Pending;
	readonly lines: readonly CachedChange<WorkspaceLine>[];
	readonly things: readonly CachedChange<ThingLine>[];
	readonly links: readonly CachedChange<LinkLine>[];
	readonly members: readonly CachedChange<MemberLine>[];
	readonly switches: readonly CachedChange<SwitchLine>[];
	readonly ticks: readonly CachedChange<TickLine>[];
	readonly groups: readonly CachedChange<GroupLine>[];
} {
	const { c } = world;
	const pending = emptyPending();
	const lines = commit.changes(c.workspaces);
	world.infos.apply(lines);
	for (const { before, after } of lines) {
		scanLine(world, pending, before, after);
		const session = (after ?? before)!.workspace;
		// A session's agent is labelled by its session's name; one made, gone or back may be a row anywhere.
		if (before === undefined || after === undefined) pending.sessions.add(session);
		else if (before.name !== after.name) pending.labels.add(partyKey({ kind: "agent", session }));
	}
	const things = commit.changes(c.things);
	for (const { before, after } of things) {
		if (before === undefined || after === undefined) continue;
		// A thing's name is the one fact an answer carries that no access row does.
		if (before.name !== after.name) pending.renamed.add(after.thing);
		if (showsOtherwise(before, after)) pending.shown.add(after.thing);
	}
	const links = commit.changes(c.links);
	const members = commit.changes(c.members);
	const switches = commit.changes(c.switches);
	const ticks = commit.changes(c.ticks);
	// A new line of a party (or one gone): where it may be present changed, which its group views follow.
	for (const { before, after } of members) pending.parties.add((after ?? before)!.partyKey);
	// A thing's switch decides where it comes down, nobody's presence (no picker or agent label reads it).
	if (members.length > 0 || switches.some(({ before, after }) => namesParty((after ?? before)!.itemKey)))
		pending.presence = true;
	for (const changes of [links, members, switches, ticks]) scanRows(world, pending, changes);
	const groups = commit.changes(c.groups);
	// A group made or gone; its members' own rows tell their persons.
	for (const { before, after } of groups) {
		const row = (after ?? before)!;
		pending.parties.add(partyKey({ kind: "group", group: row.group }));
		pending.labels.add(partyKey({ kind: "group", group: row.group }));
	}
	const persons = commit.changes(c.persons);
	const groupMembers = commit.changes(c.groupMembers);
	for (const { before, after } of persons) {
		const { person } = (after ?? before)!;
		pending.labels.add(partyKey({ kind: "person", person }));
		// A name decides nobody's access: a renamed person is only a label, patched by key where shown.
		if (before !== undefined && after !== undefined && before.owner === after.owner) continue;
		pending.persons.add(person);
		pending.presence = true;
	}
	if (groups.length > 0 || groupMembers.length > 0) pending.presence = true;
	for (const { before, after } of groupMembers) {
		const { person } = (after ?? before)!;
		pending.persons.add(person);
		pending.labels.add(partyKey({ kind: "person", person }));
	}
	return { pending, lines, things, links, members, switches, ticks, groups };
}
