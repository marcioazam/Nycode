/**
 * Built-in session-aware read deduplication extension (B02).
 *
 * Intercepts top-level `read` tool results (never nested/codemode calls, never images or errors)
 * and replaces exact unchanged re-reads (>= 1024 chars) with a compact pointer stub ONLY when the
 * prior read result is still live and uncleared in the active session projection within a recency
 * window. Preserves 100% of prompt-prefix cache stability (append-only, never mutates prior turns)
 * and includes a consecutive-stub escape hatch so a model insisting on re-reading gets full text.
 *
 * Set `NYCODE_READ_DEDUP=0` to disable (e.g. for A/B ablations in `bench/`).
 */

import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { CLEARED_PREFIX } from "../../core/compaction/prune-tool-results.ts";
import type { ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import { buildSessionProjection, type SessionEntry } from "../../core/session-manager.ts";

export const READ_DEDUP_MIN_CHARS = 1024;
export const READ_DEDUP_RECENCY_MESSAGES = 40;
export const READ_DEDUP_PREFIX = "[Unchanged since earlier read in this session";

interface CachedReadEntry {
	sha256: string;
	toolCallId: string;
	lines: number;
	bytes: number;
	suppressedLast: boolean;
}

function canonicalReadPath(rawPath: string, cwd: string): string {
	let cleaned = rawPath.replace(/^@/, "");
	if (cleaned === "~") cleaned = homedir();
	else if (cleaned.startsWith("~/")) cleaned = join(homedir(), cleaned.slice(2));
	const abs = resolve(cwd, cleaned);
	try {
		return realpathSync(abs);
	} catch {
		return abs;
	}
}

function cacheKey(canonicalPath: string, offset: unknown, limit: unknown): string {
	const normOffset = typeof offset === "number" && Number.isFinite(offset) ? offset : 1;
	const normLimit = typeof limit === "number" && Number.isFinite(limit) ? String(limit) : "eof";
	return `${canonicalPath}\0${normOffset}\0${normLimit}`;
}

function formatByteCount(bytes: number): string {
	return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)}KB` : `${bytes}B`;
}

function textFromBlocks(content: readonly { type: string; text?: string }[]): string | undefined {
	const parts: string[] = [];
	for (const block of content) {
		if (block.type === "image") return undefined;
		if (block.type === "text" && typeof block.text === "string") parts.push(block.text);
	}
	return parts.join("\n");
}

function isPriorReadLiveInProjection(branch: readonly SessionEntry[], toolCallId: string): boolean {
	const projection = buildSessionProjection(branch as SessionEntry[]);
	const recent = projection.messages.slice(-READ_DEDUP_RECENCY_MESSAGES);
	for (let i = recent.length - 1; i >= 0; i--) {
		const msg = recent[i];
		if (msg.role !== "toolResult" || msg.toolCallId !== toolCallId || msg.isError) continue;
		const text = textFromBlocks(msg.content);
		if (!text) return false;
		if (text.startsWith(CLEARED_PREFIX) || text.startsWith(READ_DEDUP_PREFIX)) return false;
		return true;
	}
	return false;
}

function isEnabled(): boolean {
	const raw = process.env.NYCODE_READ_DEDUP?.trim().toLowerCase();
	return raw !== "0" && raw !== "false" && raw !== "off" && raw !== "no";
}

export default function readDedupExtension(nycode: ExtensionAPI): void {
	const cache = new Map<string, CachedReadEntry>();
	const clearCache = () => cache.clear();

	const invalidatePath = (canonicalPath: string) => {
		const prefix = `${canonicalPath}\0`;
		for (const key of cache.keys()) {
			if (key.startsWith(prefix)) cache.delete(key);
		}
	};

	nycode.on("session_start", clearCache);
	nycode.on("session_tree", clearCache);
	nycode.on("session_compact", clearCache);

	nycode.on("tool_result", (event, ctx: ExtensionContext) => {
		if (!isEnabled()) return undefined;
		// Never alter nested tool calls (e.g. codemode scripts consuming structuredContent).
		if (event.parentToolCallId !== undefined) return undefined;

		const input = event.input as Record<string, unknown>;
		const rawPath =
			typeof input.path === "string" ? input.path : typeof input.file_path === "string" ? input.file_path : "";

		// On any edit/write to this path (success or error), invalidate cached reads so subsequent reads reflect fresh state.
		if ((event.toolName === "edit" || event.toolName === "write") && rawPath) {
			invalidatePath(canonicalReadPath(rawPath, ctx.cwd));
			return undefined;
		}

		if (event.toolName !== "read" || event.isError || !rawPath) return undefined;
		const text = textFromBlocks(event.content);
		if (text === undefined || text.length < READ_DEDUP_MIN_CHARS) return undefined;

		const canonicalPath = canonicalReadPath(rawPath, ctx.cwd);
		const key = cacheKey(canonicalPath, input.offset, input.limit);
		const sha256 = createHash("sha256").update(text).digest("hex");
		const lines = text.split("\n").length;
		const bytes = Buffer.byteLength(text, "utf-8");

		const existing = cache.get(key);
		if (
			existing &&
			existing.sha256 === sha256 &&
			!existing.suppressedLast &&
			isPriorReadLiveInProjection(ctx.sessionManager.getBranch(), existing.toolCallId)
		) {
			existing.suppressedLast = true;
			return {
				content: [
					{
						type: "text" as const,
						text: `${READ_DEDUP_PREFIX} (${existing.lines} lines, ${formatByteCount(existing.bytes)}); full content is already in context above. Call read again or pass a specific offset/limit if you need to re-view it.]`,
					},
				],
			};
		}

		cache.set(key, {
			sha256,
			toolCallId: event.toolCallId,
			lines,
			bytes,
			suppressedLast: false,
		});
		return undefined;
	});
}
