// The computed lists and keyed values (`world-rows.ts`, `list-rows.ts`) the World keeps current (`world.ts`): asked
// again as the `Gives` views are — those at a watched workspace a change reached, those of a person it touched, the
// whole pickers by every presence change — then patched by key, in those not asked, for what only changed what a row
// shows: a thing's shown fields, a party's label, every shown agent after a presence change, a session made, gone or
// back. Filed where commits find them, the parties each shows under their keys; a label's change patches by key.

import { partyKey, partyOf } from "../../contract.ts";
import { forgetMemo, keepsMemo } from "../access/access-index.ts";
import { addTo, removeFrom } from "../keyed-sets.ts";
import type { AskedSource, Shows } from "../views/world-rows.ts";
import type { World } from "../world.ts";
import type { Pending } from "./commit-scan.ts";

/**
 * Asks again the computed lists `pending` reaches: those at a watched workspace a change reached (`watched`), those
 * of a person it touched, and those reading groups at and below a workspace whose own groups changed (every one for
 * owners' groups); then patches by key, in those not asked, what only changed what a row shows: a thing whose shown
 * fields changed in the lists of things at and below the workspaces linking it, a party's label in the lists
 * showing it, every shown agent in every list after a presence change (whom an agent is named for), and a session
 * made, gone or back in every list of parties (its agent's row may come or go there).
 */
export function askLists(world: World, pending: Pending, watched: ReadonlySet<string>): void {
	const asked = new Set<AskedSource>();
	// A people picker reads presence only, never the access rows of its own workspace (a thing's switch or tick
	// there): it is asked by a presence change alone, below. The invite groups' one reads the manager check at and
	// above its workspace (ticks there) too.
	for (const at of watched)
		for (const list of world.listsAt.get(at) ?? []) if (world.pickers.get(list) !== "people") asked.add(list);
	for (const person of pending.persons) for (const list of world.listsOf.get(person) ?? []) asked.add(list);
	// A picker offers what is present anywhere the caller sees people, or the groups made: any presence change asks
	// it again (a few hundred person and group lines, keyed checks; pickers are open only while someone picks).
	if (pending.presence) for (const list of world.pickers.keys()) asked.add(list);
	for (const list of asked) askList(world, list);
	const patches = new Map<AskedSource, Set<string>>();
	const patch = (list: AskedSource, shows: Shows, key: string) => {
		if (list.shows !== shows || asked.has(list) || !list.patches(key)) return;
		const keys = patches.get(list);
		if (keys === undefined) patches.set(list, new Set([key]));
		else keys.add(key);
	};
	for (const thing of pending.shown) {
		const linking = new Set<string>();
		for (const { workspace } of world.c.links.index("byThing").get(thing).values()) linking.add(workspace);
		for (const at of world.watchedUnder(linking)) {
			for (const list of world.listsAt.get(at) ?? []) patch(list, "things", thing);
		}
	}
	const label = (key: string) => {
		for (const list of world.showing.get(key) ?? []) patch(list, "parties", key);
	};
	for (const key of pending.labels) label(key);
	// The hidden-names rule reads presence (`presentAt`): any presence change re-rows every shown agent, keyed;
	// correct by construction, no record of which presence a label read.
	if (pending.presence)
		for (const [list, keys] of world.agentsShown) for (const key of keys) patch(list, "parties", key);
	// A session made, gone or back: its agent may be a row of any list of parties (its member rows stood).
	for (const session of pending.sessions) {
		const key = partyKey({ kind: "agent", session });
		for (const list of world.lists) patch(list, "parties", key);
	}
	for (const [list, keys] of patches) patchList(world, list, keys);
}

/** Asks `list` again (counted: `things.world.lists`), filing the parties it shows anew. */
export function askList(world: World, list: AskedSource): void {
	world.context.telemetry.metrics?.counter("things.world.lists").add(1);
	list.ask(world.context);
	showList(world, list);
}

/** Patches `keys` in `list` (counted: `things.world.patches`), filing anew only whether it shows each of them. */
function patchList(world: World, list: AskedSource, keys: ReadonlySet<string>): void {
	world.context.telemetry.metrics?.counter("things.world.patches").add(1);
	list.patch(keys, world.context);
	// Its holder may have let go of it while told (`detach` inside the observer's call, which forgot what it
	// showed): nothing to file then.
	const shown = world.shown.get(list);
	if (shown === undefined) return;
	for (const key of keys) {
		if (list.showsParty(key)) showsKey(world, list, shown, key);
		else hidesKey(world, list, shown, key);
	}
}

/**
 * Files the parties `list` shows now under their keys (`showing`): what a label's change patches by key. A list
 * its holder let go of while told (`detach` inside the observer's call) is filed no more.
 */
export function showList(world: World, list: AskedSource): void {
	const shown = list.partyKeys();
	if (shown === undefined || !world.lists.has(list)) return;
	const keys = new Set(shown);
	const before = world.shown.get(list) ?? new Set<string>();
	world.shown.set(list, before);
	for (const key of [...before]) if (!keys.has(key)) hidesKey(world, list, before, key);
	for (const key of keys) showsKey(world, list, before, key);
}

/** `list` shows party `key` (kept in `shown`, its keys): filed under it, and among its agents for an agent's. */
function showsKey(world: World, list: AskedSource, shown: Set<string>, key: string): void {
	if (shown.has(key)) return;
	shown.add(key);
	addTo(world.showing, key, list);
	if (partyOf(key).kind === "agent") addTo(world.agentsShown, list, key);
}

/** `list` no longer shows party `key`: unfiled. */
function hidesKey(world: World, list: AskedSource, shown: Set<string>, key: string): void {
	if (!shown.delete(key)) return;
	removeFrom(world.showing, key, list);
	removeFrom(world.agentsShown, list, key);
}

/**
 * Files `source` where commits find it, its workspace watched, before the caller starts it (its first computation
 * keeps that workspace's result from then on: `keeps`).
 */
export function fileList<A extends AskedSource>(world: World, source: A): A {
	const { workspace, asker } = source.spec;
	if (!world.watched(workspace)) world.fileWatched(workspace);
	world.lists.add(source);
	addTo(world.listsAt, workspace, source);
	if (asker.kind === "person") addTo(world.listsOf, asker.person, source);
	world.context.telemetry.metrics?.counter("things.world.attaches").add(1);
	return source;
}

/** Stops `list`; its workspace's memo goes with the last watcher unless workspaces below keep it. */
export function detachList(world: World, list: AskedSource): void {
	if (!world.lists.delete(list)) return;
	world.pickers.delete(list);
	for (const key of world.shown.get(list) ?? []) removeFrom(world.showing, key, list);
	world.shown.delete(list);
	world.agentsShown.delete(list);
	const { workspace, asker } = list.spec;
	removeFrom(world.listsAt, workspace, list);
	if (asker.kind === "person") removeFrom(world.listsOf, asker.person, list);
	if (!world.watched(workspace)) world.unfileWatched(workspace);
	if (!keepsMemo(world, workspace)) forgetMemo(world, workspace);
}
