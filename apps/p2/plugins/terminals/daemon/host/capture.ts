// The screen as text for the agent's reads: plain, or with colors and attributes as SGR sequences (tmux's
// `capture-pane -e`).

import type { VtTerminal } from "../../protocol/ghostty/terminal.ts";
import {
	BLINK,
	BOLD,
	type Cell,
	FAINT,
	INVERSE,
	INVISIBLE,
	ITALIC,
	STRIKETHROUGH,
	UNDERLINE,
} from "../../protocol/ghostty/types.ts";
import { plainText } from "../../protocol/plain.ts";

/** Lines of scrollback `capture` returns at most. */
const MAX_CAPTURE_SCROLLBACK = 5000;

/**
 * The screen as plain text, with up to `scrollback` lines before it; trailing blank lines left out. `escapes` keeps
 * colors and attributes as SGR sequences (tmux's `capture-pane -e`).
 */
export function capture(vt: VtTerminal, scrollback: number, escapes: boolean): string {
	const { total, length } = vt.scrollbar();
	const first = Math.max(0, total - length - Math.min(scrollback, MAX_CAPTURE_SCROLLBACK));
	const lines: string[] = [];
	// The viewport shows `length` rows at a time: page from `first` to the bottom, then scroll back down.
	vt.scroll("bottom");
	vt.scroll(first - (total - length));
	let next = first;
	for (;;) {
		const shown = vt.scrollbar();
		const rows = vt.frame(true).changed.map((row) => (escapes ? styledRow(row.cells) : plainRow(row.cells)));
		lines.push(...rows.slice(next - shown.offset));
		next = shown.offset + rows.length;
		if (shown.offset + shown.length >= shown.total) break;
		vt.scroll(shown.length);
	}
	vt.scroll("bottom");
	while (lines.length > 0 && plainText(lines.at(-1) as string) === "") lines.pop();
	return lines.join("\n");
}

function plainRow(cells: readonly Cell[]): string {
	return cells
		.filter((cell) => cell.width !== 0)
		.map((cell) => cell.text || " ")
		.join("")
		.replace(/\s+$/, "");
}

/** SGR parameters of cell flags, in `Cell.flags` bit order. */
const SGR_FLAGS: [number, number][] = [
	[BOLD, 1],
	[FAINT, 2],
	[ITALIC, 3],
	[UNDERLINE, 4],
	[BLINK, 5],
	[INVERSE, 7],
	[INVISIBLE, 8],
	[STRIKETHROUGH, 9],
];

/** A row with its colors and attributes as SGR sequences, reset at its end. */
function styledRow(cells: readonly Cell[]): string {
	const color = (base: number, value: number) =>
		value < 0 ? [] : [base, 2, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
	let row = "";
	let style = "0";
	for (const cell of cells) {
		if (cell.width === 0) continue;
		const params = [
			0,
			...SGR_FLAGS.filter(([flag]) => cell.flags & flag).map(([, sgr]) => sgr),
			...color(38, cell.fg),
			...color(48, cell.bg),
		].join(";");
		if (params !== style) {
			row += `\x1b[${params}m`;
			style = params;
		}
		row += cell.text || " ";
	}
	// Unstyled trailing blanks carry nothing.
	const trimmed = style === "0" ? row.replace(/ +$/, "") : row;
	return `${trimmed}${style === "0" ? "" : "\x1b[0m"}`;
}
