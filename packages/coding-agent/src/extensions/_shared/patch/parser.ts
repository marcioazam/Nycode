// Parser of the `*** Begin Patch` text format the `apply_patch` tool takes (experimental.applyPatch). It only turns text
// into operations; finding the lines in the files and writing them is `apply.ts`.

/** One line of a hunk: kept as context, removed, or added. */
export type HunkLine = { kind: "keep"; text: string } | { kind: "del"; text: string } | { kind: "add"; text: string };

/** A hunk: lines located after `anchor` (a line of the file, from `@@ anchor`), at the end of the file if `atEnd`. */
export interface Chunk {
	anchor: string | undefined;
	lines: HunkLine[];
	atEnd: boolean;
}

export type PatchOp =
	| { kind: "add"; path: string; lines: string[] }
	| { kind: "delete"; path: string }
	| { kind: "update"; path: string; moveTo: string | undefined; chunks: Chunk[] };

const BEGIN = "*** Begin Patch";
const END = "*** End Patch";
const ADD = "*** Add File: ";
const DELETE = "*** Delete File: ";
const UPDATE = "*** Update File: ";
const MOVE = "*** Move to: ";
const END_OF_FILE = "*** End of File";

/** Parse a patch into operations; every malformed input throws an error that names the patch line. */
export function parsePatch(patchText: string): PatchOp[] {
	const lines = patchText.replace(/\r\n?/g, "\n").split("\n");
	while (lines.length > 0 && lines[lines.length - 1]?.trim() === "") lines.pop();
	if (lines[0]?.trim() !== BEGIN) throw new Error(`Invalid patch: the first line must be "${BEGIN}".`);
	if (lines.length < 2 || lines[lines.length - 1]?.trim() !== END) {
		throw new Error(`Invalid patch: the last line must be "${END}".`);
	}

	const ops: PatchOp[] = [];
	let i = 1;
	const last = lines.length - 1;
	while (i < last) {
		const line = lines[i] ?? "";
		if (line.startsWith(ADD)) {
			const body = takeWhile(lines, i + 1, last, (l) => l.startsWith("+"));
			ops.push({ kind: "add", path: pathOf(line, ADD, i), lines: body.map((l) => l.slice(1)) });
			i += 1 + body.length;
		} else if (line.startsWith(DELETE)) {
			ops.push({ kind: "delete", path: pathOf(line, DELETE, i) });
			i += 1;
		} else if (line.startsWith(UPDATE)) {
			const update = parseUpdate(lines, i, last);
			ops.push(update.op);
			i = update.next;
		} else {
			throw new Error(
				`Invalid patch line ${i + 1}: expected "${ADD.trim()}", "${UPDATE.trim()}" or "${DELETE.trim()}", got "${clip(line)}".`,
			);
		}
	}
	if (ops.length === 0) throw new Error("Invalid patch: it contains no operations.");
	return ops;
}

/** The `*** Update File:` operation starting at `lines[start]`: an optional move, then its hunks up to the next header. */
function parseUpdate(lines: string[], start: number, last: number): { op: PatchOp; next: number } {
	const path = pathOf(lines[start] ?? "", UPDATE, start);
	let i = start + 1;
	let moveTo: string | undefined;
	if (lines[i]?.startsWith(MOVE)) {
		moveTo = pathOf(lines[i] ?? "", MOVE, i);
		i++;
	}
	const chunks: Chunk[] = [];
	let current: Chunk | undefined;
	// Models separate operations with an empty line; one only counts as a context line when more hunk lines follow it.
	let blanks = 0;
	for (; i < last; i++) {
		const line = lines[i] ?? "";
		if (line === "") {
			blanks++;
			continue;
		}
		if (line === END_OF_FILE) {
			if (!current) throw new Error(`Invalid patch line ${i + 1}: "${END_OF_FILE}" outside a hunk.`);
			current.atEnd = true;
		} else if (line.startsWith("@@")) {
			current = { anchor: line.slice(2).trim() || undefined, lines: [], atEnd: false };
			chunks.push(current);
		} else if (line.startsWith("*** ")) {
			break;
		} else {
			// The first hunk may omit its `@@` line.
			if (!current) {
				current = { anchor: undefined, lines: [], atEnd: false };
				chunks.push(current);
			}
			for (; blanks > 0; blanks--) current.lines.push({ kind: "keep", text: "" });
			current.lines.push(hunkLine(line, i));
		}
		blanks = 0;
	}
	for (const chunk of chunks) {
		if (chunk.lines.length === 0) throw new Error(`Invalid patch: an empty hunk in "${path}".`);
	}
	if (chunks.length === 0 && moveTo === undefined) {
		throw new Error(`Invalid patch: "${path}" is updated but has no hunks.`);
	}
	return { op: { kind: "update", path, moveTo, chunks }, next: i };
}

function hunkLine(line: string, index: number): HunkLine {
	const text = line.slice(1);
	switch (line[0]) {
		case " ":
			return { kind: "keep", text };
		case "-":
			return { kind: "del", text };
		case "+":
			return { kind: "add", text };
		default:
			throw new Error(
				`Invalid patch line ${index + 1}: a hunk line must start with " ", "-" or "+", got "${clip(line)}".`,
			);
	}
}

function pathOf(line: string, prefix: string, index: number): string {
	const path = line.slice(prefix.length).trim();
	if (path === "") throw new Error(`Invalid patch line ${index + 1}: "${prefix.trim()}" needs a path.`);
	return path;
}

function takeWhile(lines: string[], from: number, to: number, keep: (line: string) => boolean): string[] {
	const taken: string[] = [];
	for (let i = from; i < to && keep(lines[i] ?? ""); i++) taken.push(lines[i] ?? "");
	return taken;
}

const clip = (line: string): string => (line.length > 60 ? `${line.slice(0, 60)}...` : line);
