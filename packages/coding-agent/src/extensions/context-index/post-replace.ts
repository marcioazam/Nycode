/**
 * Post-`tool_result` indexing and excerpt replacement (clean-room implementation).
 *
 * Large text outputs are indexed into the session SQLite FTS5 store and replaced
 * with a compact ranked excerpt plus a searchable handle, while preserving short
 * outputs, explicit `read` slices (`offset`/`limit`), short errors, images, and
 * excluded tools verbatim.
 */

import { createHash } from "node:crypto";
import type { ImageContent, TextContent } from "@nycode/ai";
import { capForContext, sliceBytes } from "../_shared/web/output-guard.ts";
import type { ContextIndexStore } from "./schema.ts";

export const DEFAULT_REPLACE_TRIGGER_BYTES = 8192;
export const SHORT_ERROR_SKIP_BYTES = 4096;
export const SYNC_INDEX_MAX_BYTES = 256 * 1024;
export const DEFAULT_EXCERPT_MAX_BYTES = 2048;

export type ReplaceOutcome =
	| { kind: "passthrough" }
	| {
			kind: "indexed";
			handleId: string;
			totalBytes: number;
			totalLines: number;
			excerpt: string;
			asyncPending: boolean;
	  };

export interface PostReplaceInput {
	toolName: string;
	toolCallId: string;
	parentToolCallId?: string;
	input: Record<string, unknown>;
	content: readonly (TextContent | ImageContent)[];
	isError: boolean;
}

export interface PostReplaceOptions {
	/** Minimum UTF-8 payload size to trigger indexing (default: 8192). */
	replaceTriggerBytes?: number;
	/** Payloads larger than this spill to disk and index asynchronously (default: 256 KiB). */
	syncIndexMaxBytes?: number;
	/** Maximum UTF-8 bytes of the inline excerpt (default: 2048). */
	excerptMaxBytes?: number;
	/** Tool names never replaced (always includes `context_search`). */
	excludeTools?: readonly string[];
	/** Latest user prompt or intent used to rank excerpts. */
	intentQuery?: string;
}

function buildFallbackExcerpt(text: string, maxBytes: number): string {
	const lines = text.split("\n");
	const headBudget = Math.floor(maxBytes * 0.65);
	const tailBudget = Math.max(128, maxBytes - headBudget - 48);

	const headLines: string[] = [];
	let headBytes = 0;
	for (const line of lines) {
		const next = Buffer.byteLength(line, "utf-8") + (headLines.length > 0 ? 1 : 0);
		if (headLines.length > 0 && headBytes + next > headBudget) break;
		headLines.push(headLines.length === 0 && next > headBudget ? sliceBytes(line, headBudget) : line);
		headBytes += next;
		if (headBytes >= headBudget) break;
	}

	const tailLines: string[] = [];
	let tailBytes = 0;
	for (let i = lines.length - 1; i >= headLines.length; i--) {
		const line = lines[i];
		const next = Buffer.byteLength(line, "utf-8") + (tailLines.length > 0 ? 1 : 0);
		if (tailLines.length > 0 && tailBytes + next > tailBudget) break;
		tailLines.unshift(tailLines.length === 0 && next > tailBudget ? sliceBytes(line, tailBudget) : line);
		tailBytes += next;
		if (tailBytes >= tailBudget) break;
	}

	if (tailLines.length === 0) return capForContext(headLines.join("\n"));
	const omitted = Math.max(0, lines.length - headLines.length - tailLines.length);
	const body =
		omitted > 0
			? `${headLines.join("\n")}\n... [${omitted} lines omitted] ...\n${tailLines.join("\n")}`
			: `${headLines.join("\n")}\n${tailLines.join("\n")}`;
	return capForContext(Buffer.byteLength(body, "utf-8") > maxBytes ? sliceBytes(body, maxBytes) : body);
}

function buildHandleId(toolName: string, toolCallId: string, text: string): string {
	const digest = createHash("sha256")
		.update(toolName)
		.update("\0")
		.update(toolCallId)
		.update("\0")
		.update(text.slice(0, 4096))
		.digest("hex")
		.slice(0, 10);
	const safeTool = toolName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 20) || "tool";
	return `ctx_${safeTool}_${digest}`;
}

/**
 * Decide whether a `tool_result` should be indexed and replaced with a ranked excerpt + handle.
 * Never throws: any SQLite or I/O error falls back cleanly to `{ kind: "passthrough" }`.
 */
export function postReplaceToolResult(
	event: PostReplaceInput,
	getStore: () => ContextIndexStore | undefined,
	options: PostReplaceOptions = {},
): ReplaceOutcome {
	if (event.parentToolCallId) return { kind: "passthrough" };
	const excluded = new Set(["context_search", ...(options.excludeTools ?? [])]);
	if (excluded.has(event.toolName)) return { kind: "passthrough" };

	// Preserve explicit read slices verbatim so targeted inspection is never hidden.
	if (event.toolName === "read" && (event.input.offset !== undefined || event.input.limit !== undefined)) {
		return { kind: "passthrough" };
	}

	// Never replace results carrying images.
	if (event.content.some((part) => part.type === "image")) {
		return { kind: "passthrough" };
	}

	const fullText = event.content
		.filter((part): part is TextContent => part.type === "text")
		.map((part) => part.text)
		.join("\n");

	if (fullText.trimStart().startsWith("[context-index]")) {
		return { kind: "passthrough" };
	}

	const totalBytes = Buffer.byteLength(fullText, "utf-8");
	if (event.isError && totalBytes < SHORT_ERROR_SKIP_BYTES) {
		return { kind: "passthrough" };
	}

	const triggerBytes = options.replaceTriggerBytes ?? DEFAULT_REPLACE_TRIGGER_BYTES;
	if (totalBytes <= triggerBytes) {
		return { kind: "passthrough" };
	}

	let store: ContextIndexStore | undefined;
	try {
		store = getStore();
	} catch {
		return { kind: "passthrough" };
	}
	if (!store) return { kind: "passthrough" };

	const syncMaxBytes = options.syncIndexMaxBytes ?? SYNC_INDEX_MAX_BYTES;
	const excerptMaxBytes = options.excerptMaxBytes ?? DEFAULT_EXCERPT_MAX_BYTES;
	const handleId = buildHandleId(event.toolName, event.toolCallId, fullText);

	try {
		if (totalBytes > syncMaxBytes) {
			const meta = store.indexTextAsync(handleId, event.toolName, fullText);
			const excerpt = buildFallbackExcerpt(fullText, excerptMaxBytes);
			return {
				kind: "indexed",
				handleId: meta.handleId,
				totalBytes: meta.totalBytes,
				totalLines: meta.totalLines,
				excerpt,
				asyncPending: true,
			};
		}

		const meta = store.indexText(handleId, event.toolName, fullText);
		const query = options.intentQuery?.trim();
		const hits = query ? store.search(query, { handleId, limit: 4 }) : [];

		let excerpt: string;
		if (hits.length > 0) {
			const combined = hits.map((hit) => `[lines ${hit.lineStart}-${hit.lineEnd}]\n${hit.snippet}`).join("\n---\n");
			excerpt = capForContext(
				Buffer.byteLength(combined, "utf-8") > excerptMaxBytes ? sliceBytes(combined, excerptMaxBytes) : combined,
			);
		} else {
			excerpt = buildFallbackExcerpt(fullText, excerptMaxBytes);
		}

		return {
			kind: "indexed",
			handleId: meta.handleId,
			totalBytes: meta.totalBytes,
			totalLines: meta.totalLines,
			excerpt,
			asyncPending: false,
		};
	} catch {
		return { kind: "passthrough" };
	}
}

/** Format an indexed `ReplaceOutcome` into a compact text replacement for the transcript. */
export function formatIndexedReplacement(
	outcome: Extract<ReplaceOutcome, { kind: "indexed" }>,
	toolName: string,
): string {
	const asyncNote = outcome.asyncPending ? " (indexing in background)" : "";
	const header = `[context-index] ${toolName} output indexed (${outcome.totalBytes} B, ${outcome.totalLines} lines, handle: ${outcome.handleId})${asyncNote}. Use context_search(query, handleId="${outcome.handleId}") to inspect more.`;
	return capForContext(`${header}\n\n${outcome.excerpt}`);
}
