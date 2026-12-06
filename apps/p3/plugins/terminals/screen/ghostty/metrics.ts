// Measurements of the Ghostty screen: its cell size in the page's font, how many cells fit, and the terminal colors
// the page's theme resolves to.

import { MAX_CELLS } from "../../kind.ts";

/** Measures the cells in the screen's font and publishes their size as the screen's CSS variables. */
export function measureCell(rows: HTMLElement, screen: HTMLElement): { width: number; height: number } {
	const probe = document.createElement("span");
	probe.textContent = "W".repeat(100);
	probe.style.visibility = "hidden";
	rows.append(probe);
	const box = probe.getBoundingClientRect();
	probe.remove();
	const lineHeight = Number.parseFloat(getComputedStyle(screen).lineHeight);
	const cell = {
		width: box.width / 100 || 8,
		height: Number.isFinite(lineHeight) ? lineHeight : box.height || 16,
	};
	screen.style.setProperty("--cell-width", `${cell.width}px`);
	screen.style.setProperty("--cell-height", `${cell.height}px`);
	return cell;
}

/** How many cells fit the screen. */
export function cellsIn(
	screen: HTMLElement,
	cell: { width: number; height: number },
): { columns: number; rows: number } {
	return {
		columns: Math.max(10, Math.min(MAX_CELLS, Math.floor(screen.clientWidth / cell.width))),
		rows: Math.max(3, Math.min(MAX_CELLS, Math.floor(screen.clientHeight / cell.height))),
	};
}

/** The screen's colours, as the page's style resolves them. */
export function themeOf(screen: HTMLElement): { foreground: number; background: number } {
	const style = getComputedStyle(screen);
	return { foreground: rgbOf(style.color, 0xe6e6e6), background: rgbOf(style.backgroundColor, 0x141414) };
}

/** A computed CSS colour (`rgb(…)`) as 0xRRGGBB, `fallback` for one that is not (transparent). */
function rgbOf(color: string, fallback: number): number {
	const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(color);
	if (match === null || match[4] === "0") return fallback;
	return (Number(match[1]) << 16) | (Number(match[2]) << 8) | Number(match[3]);
}
