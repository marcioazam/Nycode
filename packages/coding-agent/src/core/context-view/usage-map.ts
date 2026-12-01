// A one-line proportional map of the context: each category takes cells in proportion to its tokens. `window` scales to
// the model's whole window, so free space shows; `fit` scales to 115% of what is used (at least 10,000 tokens), so a
// small session in a 1M window is still readable.
import type { CategoryUsage, ContextCategoryId } from "./breakdown.ts";

export type UsageMapMode = "window" | "fit";

/** The cell glyph of each category; free space is `·`. */
const GLYPHS: Readonly<Record<ContextCategoryId, string>> = {
	"system-base": "S",
	"project-docs": "D",
	capabilities: "K",
	"tools-builtin": "T",
	"tools-mcp": "M",
	"tools-extension": "X",
	"messages-user": "U",
	"messages-assistant": "A",
	thinking: "H",
	"tool-io": "I",
	"compaction-reserve": "R",
};
const FREE = "·";
const FIT_FLOOR = 10_000;
const FIT_HEADROOM = 1.15;

/** The tokens one map spans: the window, or (fit) the used tokens plus headroom with a floor. */
export function mapScale(mode: UsageMapMode, used: number, window: number): number {
	if (mode === "window" && window > 0) return window;
	return Math.max(Math.ceil(used * FIT_HEADROOM), FIT_FLOOR);
}

/**
 * `width` cells: every category with tokens gets at least one cell, the rest of the scale is free space, and the
 * compaction reserve sits at the end, where it is kept back.
 */
export function usageMap(categories: readonly CategoryUsage[], scale: number, width: number): string {
	const shown = categories.filter((c) => c.tokens > 0);
	const ordered = [
		...shown.filter((c) => c.id !== "compaction-reserve"),
		...shown.filter((c) => c.id === "compaction-reserve"),
	];
	const cells = ordered.map((c) => Math.max(1, Math.round((c.tokens / scale) * width)));
	// shrink the largest runs until the categories fit, so no category disappears and the line keeps its width
	while (cells.reduce((a, b) => a + b, 0) > width && cells.some((n) => n > 1)) {
		const largest = cells.indexOf(Math.max(...cells));
		cells[largest] = (cells[largest] as number) - 1;
	}
	const used = cells.reduce((a, b) => a + b, 0);
	const reserveAt = ordered.findIndex((c) => c.id === "compaction-reserve");
	const runs = ordered.map((c, i) => GLYPHS[c.id].repeat(cells[i] as number));
	const free = FREE.repeat(Math.max(0, width - used));
	return reserveAt < 0 ? runs.join("") + free : runs.slice(0, reserveAt).join("") + free + runs[reserveAt];
}

/** The legend of the glyphs that appear in a map. */
export function mapLegend(categories: readonly CategoryUsage[]): string {
	return categories
		.filter((c) => c.tokens > 0)
		.map((c) => `${GLYPHS[c.id]} ${c.label}`)
		.concat(`${FREE} free`)
		.join(", ");
}
