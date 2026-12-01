// The `apply_patch` tool: add, update, move and delete several files from one patch text. It passes the same
// permission gate as `edit`/`write` for every file it touches, and the same read-before-edit rule as `edit`.

import { realpath, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";
import { Type } from "typebox";
import { defineTool, type ExtensionContext } from "../../core/extensions/types.ts";
import { gateToolCall } from "../../core/permissions/gate.ts";
import { withFileMutationQueue } from "../../core/tools/file-mutation-queue.ts";
import { readBeforeEditEnabled, recordWrite, staleReadReason } from "../../core/tools/file-read-state.ts";
import { resolveToCwd } from "../../core/tools/path-utils.ts";
import { assertSafeLocalFilePath } from "../../utils/safe-file-io.ts";
import { commitChanges, planPatch, type ResolvedOp } from "./apply.ts";
import { type PatchOp, parsePatch } from "./parser.ts";

const DESCRIPTION = `Add, update, move and delete files with one patch. The patch text is:

*** Begin Patch
*** Add File: <path>
+<every line of the new file, each starting with +>
*** Update File: <path>
*** Move to: <new path>        (optional, renames the file)
@@ <optional line of the file that precedes the change>
 <context line, starting with a space>
-<line to remove>
+<line to add>
*** Delete File: <path>
*** End Patch

Rules: paths are relative to the working directory. Give 3 lines of context around each change, and an "@@ <line>" anchor when the context alone could match several places: a hunk that matches nowhere or in several places is rejected, and nothing is written. Several "@@" hunks may follow one "*** Update File:", in file order; "*** End of File" after a hunk pins it to the end of the file. All operations apply together or not at all. Read a file before updating it.`;

const ParamsSchema = Type.Object(
	{ patchText: Type.String({ description: "The full patch text, from *** Begin Patch to *** End Patch" }) },
	{ additionalProperties: false },
);

/** What a successful call changed: one entry per operation, as `A`dded, `M`odified, `D`eleted or `R`enamed. */
export interface ApplyPatchDetails {
	files: string[];
}

/** The `apply_patch` tool definition. */
export function createApplyPatchTool() {
	return defineTool({
		name: "apply_patch",
		label: "apply_patch",
		description: DESCRIPTION,
		promptSnippet: "Add, update, move or delete several files with one patch",
		parameters: ParamsSchema,
		// A read or edit later in the same batch must observe the patch, not race it.
		concurrency: "exclusive",
		// Registered only to stand in for edit/write on models trained on this format (see index.ts).
		defaultActive: false,
		async execute(_id, params, _signal, _onUpdate, ctx) {
			const cwd = await canonical(ctx.cwd);
			const ops = await Promise.all(parsePatch(params.patchText).map((op) => resolveOp(op, ctx.cwd, cwd)));
			for (const { abs, moveAbs } of ops) {
				for (const target of moveAbs === undefined ? [abs] : [abs, moveAbs])
					assertSafeLocalFilePath(target, "write");
			}
			await gateEveryFile(ops, ctx);

			const sessionManager = ctx.sessionManager;
			const requireRead = readBeforeEditEnabled();
			const staleReason = (abs: string, stamp: { mtimeMs: number; size: number }) =>
				requireRead ? staleReadReason(sessionManager, abs, stamp) : undefined;
			const targets = ops.flatMap(({ abs, moveAbs }) => (moveAbs === undefined ? [abs] : [abs, moveAbs]));
			const plan = await withMutationQueues(targets, async () => {
				const planned = await planPatch(ops, staleReason);
				await commitChanges(planned.changes);
				return planned;
			});
			for (const change of plan.changes) {
				const info = requireRead && change.kind === "write" ? await stat(change.abs) : undefined;
				recordWrite(sessionManager, change.abs, info && { mtimeMs: info.mtimeMs, size: info.size });
			}
			return {
				content: [{ type: "text" as const, text: `Applied patch:\n${plan.summary.join("\n")}` }],
				details: { files: plan.summary } satisfies ApplyPatchDetails,
			};
		},
	});
}

/**
 * Resolve the patch's paths to real ones and refuse any that leave the working directory, symlinks included. Real
 * paths also make two spellings of one file collide in the duplicate check and in the mutation queues.
 */
async function resolveOp(op: PatchOp, cwd: string, realCwd: string): Promise<ResolvedOp> {
	const inside = async (path: string): Promise<string> => {
		const abs = await canonical(resolveToCwd(path, cwd));
		const rel = relative(realCwd, abs);
		if (rel === "" || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
			throw new Error(
				`Patch path "${path}" is outside the working directory; apply_patch only changes files inside it.`,
			);
		}
		return abs;
	};
	const moveAbs = op.kind === "update" && op.moveTo ? await inside(op.moveTo) : undefined;
	return { op, abs: await inside(op.path), moveAbs };
}

/** `abs` with its nearest existing ancestor resolved through symlinks; the rest, not created yet, stays as written. */
async function canonical(abs: string): Promise<string> {
	try {
		return await realpath(abs);
	} catch {
		const parent = dirname(abs);
		return parent === abs ? abs : join(await canonical(parent), basename(abs));
	}
}

/**
 * Judge each file as the call `edit` or `write` would be (the gate cannot see inside a patch): a created file is a
 * Write, a changed, moved or deleted one an Edit, a move target a Write. The first refusal ends the call.
 */
async function gateEveryFile(ops: ResolvedOp[], ctx: ExtensionContext): Promise<void> {
	const host = { runner: { createContext: () => ctx } };
	const judged: Array<[tool: "edit" | "write", input: Record<string, unknown>]> = [];
	for (const { op, abs, moveAbs } of ops) {
		if (op.kind === "add") {
			judged.push(["write", { path: abs, content: `${op.lines.join("\n")}\n` }]);
		} else if (op.kind === "delete") {
			judged.push(["edit", { path: abs, edits: [{ oldText: "", newText: "" }] }]);
		} else {
			const added = op.chunks.flatMap((c) => c.lines.filter((l) => l.kind === "add").map((l) => l.text));
			const removed = op.chunks.flatMap((c) => c.lines.filter((l) => l.kind === "del").map((l) => l.text));
			judged.push(["edit", { path: abs, edits: [{ oldText: removed.join("\n"), newText: added.join("\n") }] }]);
			if (moveAbs !== undefined) judged.push(["write", { path: moveAbs, content: "" }]);
		}
	}
	for (const [tool, input] of judged) {
		const decision = await gateToolCall(tool, input, host);
		if (decision?.block) {
			throw new Error(
				`Patch refused by the permission gate for ${String(input.path)}: ${decision.reason ?? "denied"}`,
			);
		}
	}
}

/** Hold the mutation queue of every path at once, in a fixed order so two patches cannot wait on each other. */
async function withMutationQueues<T>(paths: string[], run: () => Promise<T>): Promise<T> {
	const [first, ...rest] = [...new Set(paths)].sort();
	if (first === undefined) return run();
	return withFileMutationQueue(first, () => withMutationQueues(rest, run));
}
