import { constants } from "fs";
import { access as fsAccess, readFile as fsReadFile } from "fs/promises";
import { type Static, Type } from "typebox";
import { splitBom } from "../../utils/text.ts";
import type { ExtensionContext, ToolDefinition } from "../extensions/types.ts";
import { atomicWriteUtf8, captureFileIdentity } from "./atomic-write.ts";
import {
	applyEditsToNormalizedContent,
	applyReplacementsToOriginal,
	type Edit,
	generateEditDiff,
	normalizeToLF,
} from "./edit-diff.ts";
import { withFileMutationQueue, withOrderedFileMutationQueues } from "./file-mutation-queue.ts";
import { resolveToCwd } from "./path-utils.ts";
import { type EditRenderState, editRenderers } from "./renderers/edit.ts";
import { type TypeBoxAgentTool, wrapToolDefinition } from "./tool-definition-wrapper.ts";

const replaceEditSchema = Type.Object(
	{
		oldText: Type.String({
			description:
				"Exact text for one targeted replacement. It must be unique in the original file and must not overlap with any other edits[].oldText in the same call.",
		}),
		newText: Type.String({ description: "Replacement text for this targeted edit." }),
	},
	{},
);

const editSchema = Type.Object(
	{
		path: Type.String({ description: "Path to the file to edit (relative or absolute)" }),
		edits: Type.Array(replaceEditSchema, {
			description:
				"One or more targeted replacements. Each edit is matched against the original file, not incrementally. Do not include overlapping or nested edits. If two changes touch the same block or nearby lines, merge them into one edit instead.",
		}),
	},
	{},
);

export const editToolSystemPromptContribution = {
	snippet: "Make precise file edits with exact text replacement, including multiple disjoint edits in one call",
	guidelines: [
		"Use edit for targeted changes. Batch changes to one file in a single call.",
		"Each edits[].oldText must exactly and uniquely match the original file. Keep matches short and non-overlapping; merge nearby changes without including large unchanged regions.",
	],
} as const;

export type EditToolInput = Static<typeof editSchema>;
type LegacyEditToolInput = EditToolInput & {
	oldText?: unknown;
	newText?: unknown;
};

type SingleEditInput = { oldText: string; newText: string };

function isSingleEditInput(value: unknown): value is SingleEditInput {
	if (!value || typeof value !== "object" || Array.isArray(value)) {
		return false;
	}

	const edit = value as Record<string, unknown>;
	return typeof edit.oldText === "string" && typeof edit.newText === "string";
}

export interface EditToolDetails {
	/** Display-oriented diff of the changes made */
	diff: string;
	/** Standard unified patch of the changes made */
	patch: string;
	/** Line number of the first change in the new file (for editor navigation) */
	firstChangedLine?: number;
}

export interface BatchEditTargetFailure {
	readonly path: string;
	readonly error: string;
}

export interface PartialFailureDetails {
	readonly modifiedPaths: readonly string[];
	readonly failedTargets: readonly BatchEditTargetFailure[];
	readonly recoveryHint: string;
}

export type BatchEditOutcome =
	| { readonly kind: "ok"; readonly modifiedPaths: readonly string[] }
	| ({ readonly kind: "partial_failure" } & PartialFailureDetails);

export interface BatchEditTarget {
	readonly path: string;
	readonly edits: readonly Edit[];
}

export function buildPartialFailureRecoveryHint(
	modifiedPaths: readonly string[],
	failedTargets: readonly BatchEditTargetFailure[],
): string {
	const failedList = failedTargets.map((target) => target.path).join(", ");
	if (modifiedPaths.length === 0) {
		return `Re-read the failed file(s) (${failedList}) before retrying the edit.`;
	}
	return `Do not re-apply edits to already modified file(s) (${modifiedPaths.join(", ")}). Re-read only the failed file(s) (${failedList}) and retry those targets.`;
}

/**
 * Apply multi-file edits under a deterministically ordered mutation queue lock,
 * returning a structured `BatchEditOutcome` that distinguishes full success from
 * partial failures so callers can re-read only the targets that failed.
 */
export async function applyBatchEdits(
	cwd: string,
	targets: readonly BatchEditTarget[],
	options?: EditToolOptions & { signal?: AbortSignal },
): Promise<BatchEditOutcome> {
	const ops = options?.operations ?? defaultEditOperations;
	const signal = options?.signal;
	const resolvedTargets = targets.map((target) => ({
		...target,
		absolutePath: resolveToCwd(target.path, cwd),
	}));

	return withOrderedFileMutationQueues(
		resolvedTargets.map((target) => target.absolutePath),
		async () => {
			const modifiedPaths: string[] = [];
			const failedTargets: BatchEditTargetFailure[] = [];

			for (const target of resolvedTargets) {
				if (signal?.aborted) {
					failedTargets.push({ path: target.path, error: "Operation aborted" });
					continue;
				}
				try {
					if (target.edits.length === 0) {
						throw new Error("Edit tool input is invalid. edits must contain at least one replacement.");
					}
					await ops.access(target.absolutePath);
					const identity =
						ops === defaultEditOperations ? await captureFileIdentity(target.absolutePath) : undefined;
					const buffer = await ops.readFile(target.absolutePath);
					const rawContent = buffer.toString("utf-8");
					const { bom, text: content } = splitBom(rawContent);
					const normalizedContent = normalizeToLF(content);
					const { newContent, replacements } = applyEditsToNormalizedContent(
						normalizedContent,
						[...target.edits],
						target.path,
					);
					const finalContent =
						bom +
						(content === normalizedContent ? newContent : applyReplacementsToOriginal(content, replacements));
					if (ops === defaultEditOperations) {
						await atomicWriteUtf8(target.absolutePath, finalContent, {
							expectedIdentity: identity,
							beforeRename: options?.beforeCommit ? () => options.beforeCommit!(target.absolutePath) : undefined,
						});
					} else {
						await ops.writeFile(target.absolutePath, finalContent);
					}
					modifiedPaths.push(target.path);
				} catch (error: unknown) {
					const message = error instanceof Error ? error.message : String(error);
					failedTargets.push({ path: target.path, error: message });
				}
			}

			if (failedTargets.length === 0) {
				return { kind: "ok", modifiedPaths };
			}
			return {
				kind: "partial_failure",
				modifiedPaths,
				failedTargets,
				recoveryHint: buildPartialFailureRecoveryHint(modifiedPaths, failedTargets),
			};
		},
	);
}

/**
 * Pluggable operations for the edit tool.
 * Override these to delegate file editing to remote systems (for example SSH).
 */
export interface EditOperations {
	/** Read file contents as a Buffer */
	readFile: (absolutePath: string) => Promise<Buffer>;
	/** Write content to a file */
	writeFile: (absolutePath: string, content: string) => Promise<void>;
	/** Check if file is readable and writable (throw if not) */
	access: (absolutePath: string) => Promise<void>;
}

const defaultEditOperations: EditOperations = {
	readFile: (path) => fsReadFile(path),
	writeFile: (path, content) => atomicWriteUtf8(path, content),
	access: (path) => fsAccess(path, constants.R_OK | constants.W_OK),
};

export interface EditToolOptions {
	/** Custom operations for file editing. Default: local filesystem */
	operations?: EditOperations;
	/** Optional internal hook invoked right before atomic commit (for deterministic concurrency tests). */
	beforeCommit?: (absolutePath: string) => Promise<void> | void;
}

function prepareEditArguments(input: unknown): EditToolInput {
	if (!input || typeof input !== "object") {
		return input as EditToolInput;
	}

	const args = input as Record<string, unknown>;

	// Some models (Opus 4.6, GLM-5.1) send edits as a JSON string instead of an array.
	// Others send a single edit object instead of a one-element edits array.
	if (typeof args.edits === "string") {
		try {
			const parsed = JSON.parse(args.edits);
			if (Array.isArray(parsed)) {
				args.edits = parsed;
			} else if (isSingleEditInput(parsed)) {
				args.edits = [parsed];
			}
		} catch {}
	} else if (isSingleEditInput(args.edits)) {
		args.edits = [args.edits];
	}

	const legacy = args as LegacyEditToolInput;
	if (typeof legacy.oldText !== "string" || typeof legacy.newText !== "string") {
		return args as EditToolInput;
	}

	const edits = Array.isArray(legacy.edits) ? [...legacy.edits] : [];
	edits.push({ oldText: legacy.oldText, newText: legacy.newText });
	const { oldText: _oldText, newText: _newText, ...rest } = legacy;
	return { ...rest, edits } as EditToolInput;
}

function validateEditInput(input: EditToolInput): { path: string; edits: Edit[] } {
	if (!Array.isArray(input.edits) || input.edits.length === 0) {
		throw new Error("Edit tool input is invalid. edits must contain at least one replacement.");
	}
	return { path: input.path, edits: input.edits };
}

export function createEditToolDefinition(
	cwd: string,
	options?: EditToolOptions,
): ToolDefinition<typeof editSchema, EditToolDetails | undefined, EditRenderState> {
	const ops = options?.operations ?? defaultEditOperations;
	return {
		name: "edit",
		label: "edit",
		description:
			"Edit a single file using exact text replacement. Every edits[].oldText must match a unique, non-overlapping region of the original file. If two changes affect the same block or nearby lines, merge them into one edit instead of emitting overlapping edits. Do not include large unchanged regions just to connect distant changes.",
		promptSnippet: editToolSystemPromptContribution.snippet,
		promptGuidelines: [...editToolSystemPromptContribution.guidelines],
		parameters: editSchema,
		constrainedSampling: { type: "json_schema", strict: "prefer" },
		renderShell: "self",
		prepareArguments: prepareEditArguments,
		async execute(_toolCallId, input: EditToolInput, signal?: AbortSignal, _onUpdate?, ctx?: ExtensionContext) {
			const { path, edits } = validateEditInput(input);
			const absolutePath = resolveToCwd(path, ctx?.cwd || cwd);

			return withFileMutationQueue(absolutePath, async () => {
				// Do not reject from an abort event listener here: that would release the
				// mutation queue while an in-flight filesystem operation may still finish.
				// Checking signal.aborted after each await observes the same aborts while
				// keeping the queue locked until the current operation has settled.
				const throwIfAborted = (): void => {
					if (signal?.aborted) throw new Error("Operation aborted");
				};

				throwIfAborted();

				// Check if file exists.
				try {
					await ops.access(absolutePath);
				} catch (error: unknown) {
					throwIfAborted();
					const errorMessage =
						error instanceof Error && "code" in error ? `Error code: ${error.code}` : String(error);
					throw new Error(`Could not edit file: ${path}. ${errorMessage}.`);
				}
				throwIfAborted();

				// Capture identity and read the file.
				const identity = ops === defaultEditOperations ? await captureFileIdentity(absolutePath) : undefined;
				const buffer = await ops.readFile(absolutePath);
				const rawContent = buffer.toString("utf-8");
				throwIfAborted();

				// Strip BOM before matching. The model will not include an invisible BOM in oldText.
				const { bom, text: content } = splitBom(rawContent);
				const normalizedContent = normalizeToLF(content);
				const { baseContent, newContent, replacements } = applyEditsToNormalizedContent(
					normalizedContent,
					edits,
					path,
				);
				// Diff before writing, so diff computation cannot fail after the write.
				const editDiff = generateEditDiff(path, baseContent, newContent, replacements);
				throwIfAborted();

				// Splice into the original text, so untouched lines keep their line endings. Without any CR
				// the original is the normalized text, and the normalized result is already final.
				const finalContent =
					bom + (content === normalizedContent ? newContent : applyReplacementsToOriginal(content, replacements));
				if (ops === defaultEditOperations) {
					await atomicWriteUtf8(absolutePath, finalContent, {
						expectedIdentity: identity,
						beforeRename: options?.beforeCommit ? () => options.beforeCommit!(absolutePath) : undefined,
					});
				} else {
					await ops.writeFile(absolutePath, finalContent);
				}
				throwIfAborted();

				return {
					content: [
						{
							type: "text",
							text: `Successfully replaced ${edits.length} block(s) in ${path}.`,
						},
					],
					details: editDiff,
				};
			});
		},
		...editRenderers,
	};
}

export function createEditTool(cwd: string, options?: EditToolOptions): TypeBoxAgentTool<typeof editSchema> {
	return wrapToolDefinition(createEditToolDefinition(cwd, options));
}
