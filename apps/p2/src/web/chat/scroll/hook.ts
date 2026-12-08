// The transcript scroll controller's React face: the row and range types `useChatScroll` speaks in, and the hook
// itself. The controller it drives is TranscriptScroll (../use-chat-scroll.ts).
import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { TranscriptScroll } from "../use-chat-scroll.ts";
import { type ListRow, NO_ESTIMATES, NO_ROWS, type RowEstimates } from "./rows.ts";

/**
 * The transcript's scroll controller for React: `rows` are rendered as `range` (see `Messages`), `cache` names the
 * conversation whose measured row heights are kept. Without rows it only keeps room for the composer dock.
 */
export function useChatScroll<Row extends ListRow>(
	options: {
		cache?: string;
		rows?: readonly Row[];
		estimates?: RowEstimates<Row>;
		history?: { more: boolean; loading: boolean; size?: number };
		onEarlier?: () => void;
	} = {},
) {
	const [scroll] = useState(() => new TranscriptScroll());
	scroll.history = options.history;
	scroll.onEarlier = options.onEarlier;
	useSyncExternalStore(scroll.subscribe, scroll.snapshot);
	const rows = options.rows ?? NO_ROWS;
	const range = scroll.prepare(
		options.cache,
		rows,
		(options.estimates as RowEstimates<ListRow> | undefined) ?? NO_ESTIMATES,
	);
	// biome-ignore lint/correctness/useExhaustiveDependencies: new rows in the same range move the anchor too.
	useLayoutEffect(() => scroll.committed(range), [scroll, range, rows]);
	return {
		scroller: scroll.scrollerRef,
		dock: scroll.dockRef,
		atBottom: scroll.atBottom,
		toBottom: scroll.toBottom,
		list: scroll,
		range,
	};
}
