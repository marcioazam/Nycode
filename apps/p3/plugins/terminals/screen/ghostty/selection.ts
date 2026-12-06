// Output selection on the Ghostty screen: copying soft-wrapped rows as a terminal does, and whether a point is on
// output text (a long press there selects; on a blank spot it asks for Paste).

/** Selected rows as plain text: soft-wrapped lines joined, blanks filling each row trimmed; undefined outside rows. */
export function copyText(rowsElement: HTMLElement, range: Range): string | undefined {
	if (!rowsElement.contains(range.commonAncestorContainer)) return undefined;
	const rows = [...rowsElement.children].filter((row) => range.intersectsNode(row));
	let text = "";
	for (const [index, row] of rows.entries()) {
		const part = document.createRange();
		part.selectNodeContents(row);
		if (row.contains(range.startContainer)) part.setStart(range.startContainer, range.startOffset);
		if (row.contains(range.endContainer)) part.setEnd(range.endContainer, range.endOffset);
		const last = index === rows.length - 1;
		if (row.hasAttribute("data-wrapped") && !last) text += part.toString();
		else text += part.toString().trimEnd() + (last ? "" : "\n");
	}
	return text;
}

/**
 * Whether a character of the output is under a point. Columns come from the row's spans: ASCII runs have a character
 * per column, other characters are cell boxes of their width (ghostty-rows.ts).
 */
export function outputTextAt(
	rowsElement: HTMLElement,
	cell: { width: number; height: number },
	x: number,
	y: number,
	cellClass: string | undefined,
): boolean {
	const box = rowsElement.getBoundingClientRect();
	const row = rowsElement.children[Math.floor((y - box.top) / cell.height)];
	const column = Math.floor((x - box.left) / cell.width);
	let start = 0;
	for (const span of row?.children ?? []) {
		const text = span.textContent ?? "";
		const cellBox = span instanceof HTMLElement && span.classList.contains(cellClass ?? "");
		const width = cellBox ? Math.round(Number.parseFloat(span.style.width) / cell.width) : text.length;
		if (column < start + width) return /\S/.test(cellBox ? text : (text[column - start] ?? ""));
		start += width;
	}
	return false;
}
