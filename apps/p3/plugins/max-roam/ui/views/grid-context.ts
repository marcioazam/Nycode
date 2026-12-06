import type { PointerEvent, ReactNode, Ref } from "react";
import { createContext, useContext } from "react";
import type { DropTarget } from "./drag.ts";
import type { ViewGridLayout } from "./layout.ts";

/** What the grid shows of a view: its tab (an icon and a title) and its content. */
export interface ViewGridView {
	readonly title: string;
	readonly icon?: ReactNode;
	readonly content: ReactNode;
	/** Whether the reader may close it (its tab's close button, Delete on its tab). True by default. */
	readonly closable?: boolean | undefined;
}

export interface ViewGridProps {
	readonly ref?: Ref<HTMLElement> | undefined;
	/** The arrangement (layout.ts). The grid shows it as it is; every change by the reader goes to `onLayoutChange`. */
	readonly layout: ViewGridLayout;
	readonly onLayoutChange: (layout: ViewGridLayout) => void;
	/** A view by its ID; a view it does not know is left out. */
	readonly view: (id: string) => ViewGridView | undefined;
	/**
	 * One view at a time, whatever the arrangement: one row of tabs with every view, and the one in use showing; tabs
	 * are reordered by dragging, groups are not split. For a narrow screen; the arrangement stays as it was.
	 */
	readonly oneAtATime?: boolean | undefined;
	/** What shows when there is no view. */
	readonly empty?: ReactNode;
	/**
	 * Where a swipe back from the first view goes (where views show one at a time), such as the list the reader came
	 * from: the whole screen goes with the finger (the page's `main`, the grid's nearest; it has `data-back-peek`
	 * meanwhile, for the page to show beneath it what it goes back to). Without it, the first view gives a little and
	 * comes back.
	 */
	readonly onBack?: (() => void) | undefined;
	readonly className?: string | undefined;
	readonly "aria-label"?: string | undefined;
}

/** The one group shown where views show one at a time. */
export const ALL = "*";
/** A group or a pane is no smaller than this (px) when the reader resizes it. */
export const LEAST = 160;
/** A sash moved with the keyboard moves this far (px) a press. */
export const STEP = 24;

export interface Drag {
	readonly view: string;
	readonly from: string;
	readonly target: DropTarget | undefined;
}

export interface GridContextValue {
	readonly layout: ViewGridLayout;
	readonly change: (layout: ViewGridLayout) => void;
	readonly view: (id: string) => ViewGridView | undefined;
	readonly drag: Drag | undefined;
	readonly startDrag: (event: PointerEvent<HTMLElement>, view: string, from: string) => void;
	/** Whether the last press on a tab was a drag (its click then does nothing). */
	readonly dragged: () => boolean;
	readonly ids: string;
	readonly back: (() => void) | undefined;
}

export const GridContext = createContext<GridContextValue | null>(null);

export function useGrid(): GridContextValue {
	const context = useContext(GridContext);
	if (!context) throw new Error("A part of a view grid outside ViewGrid");
	return context;
}

/** A DOM ID for a view's tab or panel. */
export const domId = (prefix: string, kind: "tab" | "panel", view: string): string =>
	`${prefix}-${kind}-${view.replace(/[^A-Za-z0-9_-]/g, "_")}`;
