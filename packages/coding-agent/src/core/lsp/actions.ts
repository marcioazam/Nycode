// LSP results for the navigation and refactoring tools (experimental.lspV2): locations as `relpath:line:col`, and a
// server's WorkspaceEdit (rename, code action) checked before anything is written. An edit is refused whole when it
// reaches outside the workspace, creates, renames or deletes files, or touches a file the permission guard would not
// let the agent write; otherwise it is shown as a dry run or applied file by file under the mutation queues.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decide } from "../permissions/guard/decide.ts";
import { withOrderedFileMutationQueues } from "../tools/file-mutation-queue.ts";

interface Position {
	line: number;
	character: number;
}
interface Range {
	start: Position;
	end: Position;
}
/** One text replacement as LSP sends it. */
export interface TextEdit {
	range: Range;
	newText: string;
}

/** The files and replacements of a WorkspaceEdit, or why it is refused. */
export type EditPlan =
	| { readonly kind: "ok"; readonly files: ReadonlyArray<{ file: string; edits: TextEdit[] }> }
	| { readonly kind: "refused"; readonly reason: string };

const rel = (file: string, root: string): string => path.relative(root, file) || path.basename(file);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const toFile = (uri: string): string | undefined => {
	try {
		return fileURLToPath(uri);
	} catch {
		return undefined;
	}
};

/** Location, Location[] or LocationLink[] (server output: checked) as `relpath:line:col`, 1-based. */
export function formatLocations(result: unknown, root: string): string {
	const list = Array.isArray(result) ? result : result ? [result] : [];
	const lines: string[] = [];
	for (const item of list) {
		if (!isRecord(item)) continue;
		const uri = (item.uri ?? item.targetUri) as unknown;
		const range = (item.range ?? item.targetSelectionRange ?? item.targetRange) as Range | undefined;
		const file = typeof uri === "string" ? toFile(uri) : undefined;
		if (!file || !range?.start) continue;
		lines.push(`${rel(file, root)}:${range.start.line + 1}:${range.start.character + 1}`);
	}
	return lines.length > 0 ? lines.join("\n") : "No locations found";
}

/** The plan of a WorkspaceEdit (server output: checked) for a workspace at `root`. */
export function planWorkspaceEdit(edit: unknown, root: string): EditPlan {
	if (!isRecord(edit)) return { kind: "refused", reason: "the server returned no edit" };
	const byFile = new Map<string, TextEdit[]>();
	const add = (uri: unknown, edits: unknown): string | undefined => {
		const file = typeof uri === "string" ? toFile(uri) : undefined;
		if (!file || !Array.isArray(edits)) return "an edit without a file URI";
		const inside = path.relative(root, file);
		if (inside.startsWith("..") || path.isAbsolute(inside)) return `${file} is outside the workspace`;
		byFile.set(file, [...(byFile.get(file) ?? []), ...(edits as TextEdit[])]);
		return undefined;
	};
	if (isRecord(edit.changes)) {
		for (const [uri, edits] of Object.entries(edit.changes)) {
			const problem = add(uri, edits);
			if (problem) return { kind: "refused", reason: problem };
		}
	}
	if (Array.isArray(edit.documentChanges)) {
		for (const change of edit.documentChanges) {
			if (!isRecord(change) || !isRecord(change.textDocument))
				return { kind: "refused", reason: "the edit creates, renames or deletes files" };
			const problem = add(change.textDocument.uri, change.edits);
			if (problem) return { kind: "refused", reason: problem };
		}
	}
	if (byFile.size === 0) return { kind: "refused", reason: "the edit changes nothing" };
	for (const file of byFile.keys()) {
		const verdict = decide({ tool: "Write", input: { file_path: file }, cwd: root, project: root, bypass: false });
		if (verdict.kind !== "allow") return { kind: "refused", reason: `${rel(file, root)}: ${verdict.reason}` };
	}
	return { kind: "ok", files: [...byFile].map(([file, edits]) => ({ file, edits })) };
}

/** `text` with `edits` applied (positions in UTF-16 code units, as LSP counts them). */
export function applyTextEdits(text: string, edits: readonly TextEdit[]): string {
	const starts = [0];
	for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
	const offset = (p: Position) => Math.min(text.length, (starts[p.line] ?? text.length) + p.character);
	const sorted = [...edits].sort((a, b) => offset(b.range.start) - offset(a.range.start));
	let out = text;
	for (const e of sorted) out = out.slice(0, offset(e.range.start)) + e.newText + out.slice(offset(e.range.end));
	return out;
}

/** The dry run: each replacement as `relpath:line:col: old -> new`. */
export async function describePlan(plan: Extract<EditPlan, { kind: "ok" }>, root: string): Promise<string> {
	const lines: string[] = [];
	for (const { file, edits } of plan.files) {
		const text = await readFile(file, "utf8");
		const rows = text.split("\n");
		for (const e of edits) {
			const { start, end } = e.range;
			const old =
				start.line === end.line
					? (rows[start.line] ?? "").slice(start.character, end.character)
					: `${(rows[start.line] ?? "").slice(start.character)}…`;
			lines.push(
				`${rel(file, root)}:${start.line + 1}:${start.character + 1}: ${JSON.stringify(old)} -> ${JSON.stringify(e.newText)}`,
			);
		}
	}
	return lines.join("\n");
}

/** Writes the plan, every file held under its mutation queue so no concurrent edit interleaves. */
export async function applyPlan(plan: Extract<EditPlan, { kind: "ok" }>, root: string): Promise<string> {
	const files = plan.files.map((f) => f.file);
	await withOrderedFileMutationQueues(files, async () => {
		for (const { file, edits } of plan.files)
			await writeFile(file, applyTextEdits(await readFile(file, "utf8"), edits));
	});
	const count = plan.files.reduce((n, f) => n + f.edits.length, 0);
	return `Applied ${count} edit(s) in ${files.length} file(s): ${files.map((f) => rel(f, root)).join(", ")}`;
}

/** Call hierarchy items or calls (server output: checked) as `name relpath:line:col`. */
export function formatCalls(result: unknown, root: string, direction: "incoming" | "outgoing"): string {
	const list = Array.isArray(result) ? result : [];
	const lines: string[] = [];
	for (const call of list) {
		if (!isRecord(call)) continue;
		const item = (direction === "incoming" ? call.from : call.to) as Record<string, unknown> | undefined;
		const file = typeof item?.uri === "string" ? toFile(item.uri) : undefined;
		const range = item?.selectionRange as Range | undefined;
		if (!item || !file || !range) continue;
		lines.push(`${String(item.name)} ${rel(file, root)}:${range.start.line + 1}:${range.start.character + 1}`);
	}
	return lines.length > 0 ? lines.join("\n") : `No ${direction} calls found`;
}
