// Showing a message anywhere in the loaded history (a search hit, a quoted message): `revealEntry` scrolls it into
// view and highlights it, loading older history first when it is not loaded yet; `requestReveal` hands a hit to the
// conversation it belongs to once that conversation is open.
import { revealInTranscripts } from "../use-chat-scroll.ts";

let revealGeneration = 0;

/** Shows an entry, loading older history first when it is not loaded yet (`reveal`), then waiting for its render. */
export async function revealEntry(
	entryId: number,
	reveal: ((entryId: number) => Promise<boolean>) | undefined,
): Promise<boolean> {
	const generation = ++revealGeneration;
	if (jumpToEntry(entryId)) return true;
	if (!reveal || !(await reveal(entryId)) || generation !== revealGeneration) return false;
	for (let frame = 0; frame < 60; frame++) {
		await new Promise((resolve) => requestAnimationFrame(resolve));
		if (generation !== revealGeneration) return false;
		if (jumpToEntry(entryId)) return true;
	}
	return false;
}

/** A message to show once its conversation is open (a search hit), consumed by that conversation's view. */
let pendingReveal: { session: string; conversation: number; entryId: number } | undefined;
let revealRequests = 0;
const revealListeners = new Set<() => void>();
export function requestReveal(session: string, conversation: number, entryId: number): void {
	pendingReveal = { session, conversation, entryId };
	revealRequests++;
	for (const listener of [...revealListeners]) listener();
}
/** Changes with every request (a `useSyncExternalStore` source), so an open conversation sees a hit in itself. */
export const revealRequest = {
	subscribe(listener: () => void): () => void {
		revealListeners.add(listener);
		return () => revealListeners.delete(listener);
	},
	count: (): number => revealRequests,
};
/** The pending message of this conversation, taken once its history is there. */
export function takeReveal(session: string, conversation: number, loaded: boolean): number | undefined {
	if (!loaded || pendingReveal?.session !== session || pendingReveal.conversation !== conversation) return undefined;
	const { entryId } = pendingReveal;
	pendingReveal = undefined;
	return entryId;
}

/**
 * Scrolls an entry's item into view and highlights it briefly. False when that entry is not loaded. The transcript
 * renders only the rows near the viewport, so the entry is found in its rows, not in the DOM.
 */
export function jumpToEntry(entryId: number): boolean {
	return revealInTranscripts(entryId);
}
