// The transcript scroll list's row contract: what a row carries for the controller, the range of rows rendered,
// and the estimates a transcript teaches it. Shared by the controller (../use-chat-scroll.ts) and its React hook
// (hook.ts); a leaf module, so neither depends on the other for them.

/** The rendered rows, inclusive; `end < start` for none. */
export type RowRange = { readonly start: number; readonly end: number };
/** A row of the list: its stable key, and the entry it shows (for revealing it). */
/** A row of the list: its key, and the entry it shows, or the entries (a turn's activity holds several responses). */
export type ListRow = { readonly key: string; readonly entryId?: number; readonly entryIds?: readonly number[] };

export const NO_ROWS: readonly ListRow[] = [];
export const NONE: RowRange = { start: 0, end: -1 };
/** Estimates for rows never rendered, learning from the rows that were (`RowEstimator`). */
export type RowEstimates<Row> = {
	estimate(row: Row, width: number): number;
	measured(row: Row, width: number, height: number): void;
};
export const NO_ESTIMATES: RowEstimates<ListRow> = { estimate: () => 0, measured: () => {} };
