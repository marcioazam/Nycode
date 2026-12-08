// A viewer as the views keep it while one of its views is open (`world-views.ts`): its key (its party's, or
// `server`), its state made once — owner flag, parties, its marks read into its own map by name — and filled again as
// its parties change.

import { partyKey } from "../../../contract.ts";
import type { MarkValue } from "../../../lists/facts/marks.ts";
import type { ViewSpec } from "../../../lists/selections/selection-spec.ts";
import type { Caches } from "../../caches.ts";
import { addTo, removeFrom } from "../../keyed-sets.ts";
import type { ViewerState } from "../world-view.ts";
import type { ViewsWorld } from "../world-views.ts";
import { markValue } from "./commit-mapping.ts";

/** A viewer's key: its party's key (`person/<id>`, `group/<id>`, `agent/<session>`), or `server`. */
export function viewerKey(viewer: ViewSpec["viewer"]): string {
	return viewer.kind === "server" ? "server" : partyKey(viewer);
}

/** The viewer state of `viewer`, made once while a view of it is open. */
export function viewerOf(
	w: ViewsWorld,
	viewers: Map<string, ViewerState>,
	viewersOf: Map<string, Set<ViewerState>>,
	viewer: ViewSpec["viewer"],
): ViewerState {
	const key = viewerKey(viewer);
	let state = viewers.get(key);
	if (state === undefined) {
		state = { key, viewer, owner: false, parties: [], marks: new Map(), paths: new Map() };
		fillViewerState(w, viewersOf, state);
		viewers.set(key, state);
	}
	return state;
}

/** Reads `state`'s owner flag and parties again, filed under each party. */
export function fillViewerState(w: ViewsWorld, viewersOf: Map<string, Set<ViewerState>>, state: ViewerState): void {
	for (const party of state.parties) removeFrom(viewersOf, party, state);
	const { viewer } = state;
	switch (viewer.kind) {
		case "person":
			state.owner = w.isOwner(viewer.person);
			state.parties = w.partiesOf(viewer.person);
			break;
		case "group":
		case "agent":
			state.parties = [state.key];
			break;
		case "server":
			state.owner = true;
			break;
	}
	for (const party of state.parties) addTo(viewersOf, party, state);
}

/**
 * `state`'s marks of `name`, read into its own map once (index `mine`); kept by each commit's `apply` from then on.
 */
export function readViewerMarks(c: Caches, state: ViewerState, name: string): void {
	if (state.viewer.kind !== "person" || state.marks.has(name)) return;
	const rows = new Map<string, MarkValue>();
	for (const mark of c.marks.index("mine").get(state.viewer.person, name).values()) {
		rows.set(mark.row, markValue(mark));
	}
	state.marks.set(name, rows);
}
