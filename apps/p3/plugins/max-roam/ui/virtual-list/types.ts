import type { ReactNode, Ref } from "react";

/** What the reader can do with the list from outside it. */
export interface VirtualListHandle {
	/**
	 * Scrolls to the end and, with `followEnd`, follows it again: at once, or with `glide` by the glide that following
	 * has (the last screen's way is glided, what is further is skipped), for when the reader asks to be taken there.
	 */
	scrollToEnd(options?: { readonly glide?: boolean | undefined }): void;
}

export interface VirtualListProps<Item> {
	readonly ref?: Ref<VirtualListHandle> | undefined;
	/** The rows, in order. Rows may be added at either end, change, merge or go; a row is known by its key. */
	readonly items: readonly Item[];
	/** A row's key: unique, and the same for as long as the row is the same thing. */
	readonly itemKey: (item: Item) => string;
	/**
	 * Draws a row; `last` is true for the list's last row. Give the same function at every render: a row is drawn again
	 * only when its item is another object or its `last` changes.
	 */
	readonly children: (item: Item, last: boolean) => ReactNode;
	/**
	 * Starts at the end, and stays there while the list grows, as long as the reader is there: a conversation. The
	 * reader leaves the end by scrolling away and comes back by scrolling to it.
	 */
	readonly followEnd?: boolean | undefined;
	/**
	 * Called when the reader comes near the start (some screens away, so more rows can arrive before the reader does):
	 * load the rows before the first one. Called again when rows arrived and the start is still near.
	 */
	readonly onStartReached?: (() => void) | undefined;
	/**
	 * What stands before the first row while `onStartReached` is given, such as a line saying that earlier rows are
	 * loading. It stays in view while the reader waits in the space kept for those rows.
	 */
	readonly startPlaceholder?: ReactNode;
	/** What comes after the last row, such as rows that are not part of the list yet. */
	readonly footer?: ReactNode;
	/**
	 * Row heights by key that outlive the list: what is in it when the list starts is taken as measured (rows are
	 * laid out at once as they were, before they are drawn), and the list writes what it measures into it. For a
	 * list that is shown again later, such as a conversation opened again. The map the list starts with is used.
	 */
	readonly heights?: Map<string, number> | undefined;
	/**
	 * Called when the list comes to its end or leaves it, and once at the start: whether the reader sees the end
	 * (or the list is on its way there, following it). For a "to the end" button.
	 */
	readonly onEndChange?: ((atEnd: boolean) => void) | undefined;
	/**
	 * The last row grows by itself (an answer streaming in): its growth glides into view as a new row does. Else
	 * only rows added at the end glide; anything else that moves the end (a row measured anew, a font arriving, the
	 * rows taken whole again) keeps the end where it is at once, with nothing seen moving.
	 */
	readonly growing?: boolean | undefined;
	/**
	 * The rows at the end are being written (an agent's turn): while this is true, what they take never gets shorter.
	 * Where they do (a row replaced by a shorter one), the room stays below them, empty, and what comes next fills it
	 * first, so nothing the reader sees at the end moves down and back up. Once it is false, the room closes, softly.
	 */
	readonly holdEnd?: boolean | undefined;
	/**
	 * When the rows were last taken whole from where they come from (`performance.now()`: a conversation opened, a
	 * connection back): what changes with that was not seen arriving. Where the reader is at the end, what it added
	 * there comes in by one slide (see `SLIDE`); what changes after it for a moment comes into view at once.
	 */
	readonly resyncedAt?: number | undefined;
	readonly className?: string | undefined;
}
