// Line-anchored edit format (audit finding 13): each line read carries `N#TAG|` (line number and a
// 4-hex hash of the line), and an edit names a line range plus the tags of its first and last line,
// so a stale view fails instead of editing the wrong lines.

import { createHash } from "node:crypto";

/** 4-hex tag of a line, trailing whitespace ignored. */
export function lineTag(line: string): string {
	return createHash("sha1").update(line.trimEnd()).digest("hex").slice(0, 4);
}

/** `text` with each line prefixed `N#TAG|`, numbering from `firstLine` (1-based). */
export function formatTagged(text: string, firstLine = 1): string {
	return text
		.split("\n")
		.map((line, index) => `${firstLine + index}#${lineTag(line)}|${line}`)
		.join("\n");
}

/** A `N#TAG|` prefix as `formatTagged` writes it; the model sometimes copies it into edit text. */
export const TAG_PREFIX = /^\d+#[0-9a-f]{4}\|/gm;

/**
 * The file lines of a read result whose first line is `firstLine`: `read` prefixes each line with its padded number and
 * a tab (read.ts formatNumberedLines) unless NYCODE_READ_LINE_NUMBERS=0. The tag must hash the file line, as
 * `applyLineEdit` does, so the prefix goes only when every line carries its own number.
 */
export function withoutReadNumbers(lines: string[], firstLine: number): string[] {
	const stripped = lines.map((line, index) => {
		const match = /^ *(\d+)\t/.exec(line);
		return match && Number(match[1]) === firstLine + index ? line.slice(match[0].length) : undefined;
	});
	return stripped.every((line): line is string => line !== undefined) ? stripped : lines;
}

/** A replacement of lines `startLine..endLine` (1-based, inclusive) checked against their tags. */
export interface LineEdit {
	startLine: number;
	startTag: string;
	endLine: number;
	endTag: string;
	newText: string;
}

/** `content` with the edit applied; throws when a tag no longer matches or the range is invalid. */
export function applyLineEdit(content: string, edit: LineEdit): string {
	const lines = content.split("\n");
	const { startLine, endLine } = edit;
	if (
		!Number.isInteger(startLine) ||
		!Number.isInteger(endLine) ||
		startLine < 1 ||
		endLine < startLine ||
		endLine > lines.length
	) {
		throw new Error(`Invalid range ${startLine}-${endLine} (file has ${lines.length} lines)`);
	}
	for (const [line, tag] of [
		[startLine, edit.startTag],
		[endLine, edit.endTag],
	] as const) {
		const targetLine = lines[line - 1];
		if (targetLine === undefined)
			throw new Error(`Invalid range ${startLine}-${endLine} (file has ${lines.length} lines)`);
		const actual = lineTag(targetLine);
		// Models copy the tag as displayed (`27#8e3f|`), so `#8e3f` and `8E3F` name the same tag.
		const wanted = tag.replace(/^#/, "").toLowerCase();
		if (actual !== wanted)
			throw new Error(`Line ${line} changed (tag ${actual}, expected ${wanted}); read the file again`);
	}
	// A CRLF file keeps its line endings: split on \n leaves the \r on each kept line.
	const cr = content.includes("\r\n") ? "\r" : "";
	const replacement =
		edit.newText === ""
			? []
			: edit.newText
					.replace(TAG_PREFIX, "")
					.split("\n")
					.map((line) => `${line.replace(/\r$/, "")}${cr}`);
	return [...lines.slice(0, startLine - 1), ...replacement, ...lines.slice(endLine)].join("\n");
}
