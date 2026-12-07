import {
	BOLD,
	type Cell,
	FAINT,
	INVERSE,
	INVISIBLE,
	ITALIC,
	OVERLINE,
	STRIKETHROUGH,
	UNDERLINE,
} from "../../protocol/ghostty/types.ts";

// Drawing terminal cells into DOM rows: ASCII runs of equal style as text, other characters in boxes of their cell
// width, block elements as CSS background layers, and copying a selection as a terminal does.

export function hex(color: number): string {
	return `#${color.toString(16).padStart(6, "0")}`;
}

/** A CSS color as 0xRRGGBB, resolved by the browser (custom properties, names, rgb()). */
export function cssColor(element: HTMLElement, property: string, fallback: number): number {
	const probe = document.createElement("span");
	probe.style.color = `var(${property})`;
	element.append(probe);
	const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(probe).color);
	probe.remove();
	return match ? (Number(match[1]) << 16) | (Number(match[2]) << 8) | Number(match[3]) : fallback;
}

/**
 * Block elements (U+2580–U+259F) as rectangles of the cell in eighths, [left, top, right, bottom], or a shade's
 * opacity. Font glyphs for them stop short of the line box and come from fallback fonts with other metrics, so half
 * block art (Nycode's logo) gets gaps and offsets; terminals draw these themselves.
 */
const BLOCKS: Record<string, [number, number, number, number][] | number> = {
	"▀": [[0, 0, 8, 4]],
	"▁": [[0, 7, 8, 8]],
	"▂": [[0, 6, 8, 8]],
	"▃": [[0, 5, 8, 8]],
	"▄": [[0, 4, 8, 8]],
	"▅": [[0, 3, 8, 8]],
	"▆": [[0, 2, 8, 8]],
	"▇": [[0, 1, 8, 8]],
	"█": [[0, 0, 8, 8]],
	"▉": [[0, 0, 7, 8]],
	"▊": [[0, 0, 6, 8]],
	"▋": [[0, 0, 5, 8]],
	"▌": [[0, 0, 4, 8]],
	"▍": [[0, 0, 3, 8]],
	"▎": [[0, 0, 2, 8]],
	"▏": [[0, 0, 1, 8]],
	"▐": [[4, 0, 8, 8]],
	"░": 0.25,
	"▒": 0.5,
	"▓": 0.75,
	"▔": [[0, 0, 8, 1]],
	"▕": [[7, 0, 8, 8]],
	"▖": [[0, 4, 4, 8]],
	"▗": [[4, 4, 8, 8]],
	"▘": [[0, 0, 4, 4]],
	"▙": [
		[0, 0, 4, 8],
		[4, 4, 8, 8],
	],
	"▚": [
		[0, 0, 4, 4],
		[4, 4, 8, 8],
	],
	"▛": [
		[0, 0, 8, 4],
		[0, 4, 4, 8],
	],
	"▜": [
		[0, 0, 8, 4],
		[4, 4, 8, 8],
	],
	"▝": [[4, 0, 8, 4]],
	"▞": [
		[4, 0, 8, 4],
		[0, 4, 4, 8],
	],
	"▟": [
		[4, 0, 8, 8],
		[0, 4, 4, 8],
	],
};

/** CSS background layers that draw a block element in `color` over a cell `cellWidth` pixels wide. */
function blockBackground(block: [number, number, number, number][] | number, color: string, cellWidth: number): string {
	if (typeof block === "number")
		return `linear-gradient(color-mix(in srgb, ${color} ${block * 100}%, transparent), color-mix(in srgb, ${color} ${block * 100}%, transparent))`;
	return block
		.map(([left, top, right, bottom]) => {
			const x = `${(left / 8) * cellWidth}px`;
			const y = `calc(var(--cell-height) * ${top / 8})`;
			const width = `${((right - left) / 8) * cellWidth}px`;
			const height = `calc(var(--cell-height) * ${(bottom - top) / 8})`;
			return `linear-gradient(${color}, ${color}) ${x} ${y} / ${width} ${height} no-repeat`;
		})
		.join(", ");
}

/** Draw one row: ASCII runs of equal style as text, other characters in boxes of their cell width. */
export function drawRow(element: HTMLElement, cells: readonly Cell[], cellWidth: number): void {
	const fragment = document.createDocumentFragment();
	let run: HTMLSpanElement | undefined;
	let runKey = "";
	for (const cell of cells) {
		if (cell.width === 0) continue;
		let color = cell.fg === -1 ? "" : hex(cell.fg);
		let background = cell.bg === -1 ? "" : hex(cell.bg);
		if (cell.flags & INVERSE) {
			const foreground = color || "var(--term-fg)";
			color = background || "var(--term-bg)";
			background = foreground;
		}
		const text = cell.flags & INVISIBLE || !cell.text ? " " : cell.text;
		const style = cell.flags & (BOLD | ITALIC | FAINT | UNDERLINE | STRIKETHROUGH | OVERLINE);
		const key = `${color}|${background}|${style}`;
		const ascii = cell.width === 1 && text.length === 1 && text.charCodeAt(0) < 0x7f;
		if (ascii && run && key === runKey) {
			run.textContent += text;
			continue;
		}
		const block = BLOCKS[text];
		if (block !== undefined) {
			const span = document.createElement("span");
			span.className = "cell block";
			span.style.width = `${cell.width * cellWidth}px`;
			const layers = blockBackground(block, color || "var(--term-fg)", cell.width * cellWidth);
			span.style.background = background ? `${layers}, ${background}` : layers;
			fragment.append(span);
			run = undefined;
			continue;
		}
		const span = document.createElement("span");
		span.textContent = text;
		if (color) span.style.color = color;
		if (background) span.style.background = background;
		if (style & BOLD) span.style.fontWeight = "bold";
		if (style & ITALIC) span.style.fontStyle = "italic";
		if (style & FAINT) span.style.opacity = "0.6";
		const lines = [
			style & UNDERLINE && "underline",
			style & STRIKETHROUGH && "line-through",
			style & OVERLINE && "overline",
		]
			.filter(Boolean)
			.join(" ");
		if (lines) span.style.textDecoration = lines;
		if (!ascii) {
			// Fallback fonts have other advances: keep every non-ASCII character on its cells.
			span.className = "cell";
			span.style.width = `${cell.width * cellWidth}px`;
			run = undefined;
		} else {
			run = span;
			runKey = key;
		}
		fragment.append(span);
	}
	element.replaceChildren(fragment);
}

/** The document's selection, when it is a range of the output rows. */
export function outputSelection(rows: HTMLElement): Range | undefined {
	const selection = window.getSelection();
	if (!selection || selection.isCollapsed || selection.rangeCount === 0) return undefined;
	const range = selection.getRangeAt(0);
	return range.intersectsNode(rows) ? range : undefined;
}

/**
 * Copy selected output as a terminal does: a soft-wrapped line (a long command) as one line, without the blanks
 * that fill each row to the terminal's width.
 */
export function copyOutput(rows: HTMLElement, event: ClipboardEvent): void {
	const range = outputSelection(rows);
	if (!range || !event.clipboardData || !rows.contains(range.commonAncestorContainer)) return;
	const selected = [...rows.children].filter((row) => range.intersectsNode(row));
	let text = "";
	for (const [index, row] of selected.entries()) {
		const part = document.createRange();
		part.selectNodeContents(row);
		if (row.contains(range.startContainer)) part.setStart(range.startContainer, range.startOffset);
		if (row.contains(range.endContainer)) part.setEnd(range.endContainer, range.endOffset);
		const last = index === selected.length - 1;
		if (row.hasAttribute("data-wrapped") && !last) text += part.toString();
		else text += part.toString().trimEnd() + (last ? "" : "\n");
	}
	event.preventDefault();
	event.clipboardData.setData("text/plain", text);
}

/**
 * Whether a character of the output is under a point: a long press there selects it natively; on a blank cell (the
 * cursor's, the rest of a line) the textarea goes under the finger for Paste. Columns come from the row's spans:
 * ASCII runs have a character per column, other characters are `.cell` boxes of their width (drawRow).
 */
export function textAt(rows: HTMLElement, cell: { width: number; height: number }, x: number, y: number): boolean {
	const box = rows.getBoundingClientRect();
	const row = rows.children[Math.floor((y - box.top) / cell.height)];
	const column = Math.floor((x - box.left) / cell.width);
	let start = 0;
	for (const span of row?.children ?? []) {
		const text = span.textContent ?? "";
		const boxed = span instanceof HTMLElement && span.classList.contains("cell");
		const width = boxed ? Math.round(Number.parseFloat(span.style.width) / cell.width) : text.length;
		if (column < start + width) return /\S/.test(boxed ? text : (text[column - start] ?? ""));
		start += width;
	}
	return false;
}
