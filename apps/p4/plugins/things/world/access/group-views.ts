// What a caller may do with a group (`GroupAccess`, `world.ts`): one attached group view's answer, found anew where
// the group and its caller meet when one's placement changes, else judged at the meetings it kept — the manager check
// gives `change`; a manager, an owner, a member, or one the group is present for where they meet may `see`. Filed
// under the workspaces it looked at and the keys a commit must touch to change it, so a commit asks only the views it
// can change.

import type { FollowObserver } from "@earendil-works/p4/v1";
import { reportError } from "@earendil-works/p4/v1";
import { type Caller, partyKey } from "../../contract.ts";
import type { Pending } from "../commits/commit-scan.ts";
import { addTo, removeFrom } from "../keyed-sets.ts";
import type { GroupAccess, Who } from "../rules/access-rules.ts";
import { NO_STRINGS, type World } from "../world.ts";

/**
 * One attached group view (`GroupAccess`): what `caller` may do with group `group`; the workspaces whose change can
 * change its answer (where it looked), the keys a commit must touch to change it besides those (the group's party key,
 * the caller's, its person's id and their groups' keys), where the group and the caller meet (kept while neither's
 * placements change: `meetings`), and what it told last.
 */
export type GroupView = {
	readonly group: string;
	readonly caller: Caller;
	readonly observer: FollowObserver<unknown>;
	looked: ReadonlySet<string>;
	keys: ReadonlySet<string>;
	meetings: ReadonlySet<string>;
	last: GroupAccess;
};

/** Stops group view `view`. */
export function detachGroup(world: World, view: GroupView): void {
	if (!world.groupViews.delete(view)) return;
	unindexGroupView(world, view);
}

/** Files `view` under the workspaces it looked at and the keys a commit must touch to change it. */
export function indexGroupView(world: World, view: GroupView): void {
	for (const at of view.looked) {
		if (!world.watched(at)) world.fileWatched(at);
		addTo(world.groupViewsAt, at, view);
	}
	for (const key of view.keys) addTo(world.groupViewsOf, key, view);
}

/** Takes `view` out of both indexes. */
function unindexGroupView(world: World, view: GroupView): void {
	for (const at of view.looked) {
		removeFrom(world.groupViewsAt, at, view);
		if (!world.watched(at)) world.unfileWatched(at);
	}
	for (const key of view.keys) removeFrom(world.groupViewsOf, key, view);
}

/**
 * Asks again the group views `pending` can change, found through their indexes: one whose person, party, group or
 * one of the person's groups changed looks anew (where they meet too); one that looked at a changed workspace
 * (`watched`: at and below the changed ones) looks again where they meet.
 */
export function askGroups(world: World, pending: Pending, watched: ReadonlySet<string>): void {
	const anew = new Set<GroupView>();
	for (const key of pending.persons) for (const view of world.groupViewsOf.get(key) ?? []) anew.add(view);
	for (const key of pending.parties) for (const view of world.groupViewsOf.get(key) ?? []) anew.add(view);
	const again = new Set<GroupView>();
	for (const at of watched) {
		for (const view of world.groupViewsAt.get(at) ?? []) if (!anew.has(view)) again.add(view);
	}
	for (const view of anew) askGroup(world, view, true);
	for (const view of again) askGroup(world, view, false);
}

/**
 * Asks group view `view` again (`anew`: where the group and its caller meet too, else at the meetings it kept):
 * tells its observer a changed access.
 */
export function askGroup(world: World, view: GroupView, anew: boolean): void {
	if (!world.groupViews.has(view)) return;
	world.context.telemetry.metrics?.counter("things.world.group_asks").add(1);
	const before = view.last;
	unindexGroupView(world, view);
	const who = world.rules.who(view.caller);
	if (anew) groupAccessOf(world, view, who);
	else judgeGroup(world, view, who);
	indexGroupView(world, view);
	if (view.last === before) return;
	try {
		view.observer.advance(
			{ kind: "value", value: view.last, ops: [["r", view.last]], retired: false },
			world.context,
		);
	} catch (error) {
		reportError("things: a watcher of the World failed", error, world.context);
	}
}

/**
 * What `view`'s caller (`who`) may do with its group now (target §10), where they meet found anew (`meetings`:
 * keyed reads of their lines), then judged (`judgeGroup`).
 */
export function groupAccessOf(world: World, view: GroupView, who: Who): void {
	const target = partyKey({ kind: "group", group: view.group });
	const { caller } = view;
	const { entries } = who;
	const keys = new Set([target]);
	if (caller.kind !== "server") keys.add(partyKey(caller));
	if (caller.kind === "person") keys.add(caller.person);
	for (const { party } of entries?.groups ?? []) keys.add(party);
	view.keys = keys;
	const parties =
		caller.kind === "person" ? [partyKey(caller), ...(entries?.groups ?? []).map(({ party }) => party)] : [];
	view.meetings = parties.length === 0 ? NO_STRINGS : world.rules.meetings(parties, target);
	judgeGroup(world, view, who);
}

/**
 * `view`'s access at its kept meetings: the manager check (an owner for a `people`-managed group; Manage people at
 * the managing workspace itself for a workspace-managed one; nobody here for one a share, a provider or a plugin
 * manages) gives `change`; a manager, an owner, a member, or a person the group is present for where they meet and
 * they see people (`seesPeople`) may `see`. Records where it looked.
 */
function judgeGroup(world: World, view: GroupView, who: Who): void {
	const looked = new Set<string>();
	view.looked = looked;
	view.last = world.rules.groupAccess(view.group, who, { kind: "meetings", meetings: view.meetings, looked });
}
