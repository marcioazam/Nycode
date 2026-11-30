/**
 * Tier-1 selective turn-range folding (clean-room implementation).
 *
 * Folds an older middle slice of the current session branch into a `compaction-fold`
 * custom entry while preserving the first user message, the recent `keepRecentTokens`
 * tail window, and intact `toolCall`/`toolResult` pairs. Escalates to global
 * `compact()` when context pressure approaches the window limit.
 */

import type { AgentMessage } from "@nycode/agent-core";
import { type SessionEntry, sessionEntryToContextMessages } from "../session-manager.ts";
import type { Settings } from "../settings-manager.ts";
import { appendArchiveBlock, type FoldBlockRecord } from "./archive-store.ts";
import { estimateTokens } from "./compaction.ts";

export const COMPACTION_FOLD_ENTRY = "compaction-fold";

export type FoldDecision =
	| { kind: "skip"; reason: "below_growth_threshold" | "protected_window" | "disabled" }
	| { kind: "fold"; startEntryId: string; endEntryId: string; estimatedTokens: number }
	| { kind: "escalate_global_compaction"; reason: "context_pressure" };

export interface LayeredFoldSettings {
	enabled: boolean;
	growthThresholdTokens: number;
	keepRecentTokens: number;
	escalateThresholdRatio: number;
	minFoldTokens: number;
}

export const DEFAULT_LAYERED_FOLD_SETTINGS: LayeredFoldSettings = {
	enabled: false,
	growthThresholdTokens: 50_000,
	keepRecentTokens: 20_000,
	escalateThresholdRatio: 0.85,
	minFoldTokens: 8_000,
};

export const FOLD_SUMMARIZATION_PROMPT = `Summarize ONLY the archived conversation span above into a compact historical block.

RULES:
- Frame all completed actions strictly in the past tense under "TASK AS OF THIS BLOCK:" so the agent does not re-execute completed work.
- Carry forward every unresolved goal or follow-up under "Open objectives:" (bullet list; write "(none)" if none remain).
- Preserve exact file:line references, symbol names, command names, and literal error messages verbatim.
- Do not invent or speculate about later turns.

Use this format:
TASK AS OF THIS BLOCK:
[Concise summary of what was investigated and completed in this span]

Key facts & literal references:
- [Exact file:line paths, symbols, decisions, and literal error messages]

Open objectives:
- [Unresolved objectives still open at the end of this block, or "(none)"]`;

function parseEnvBoolean(raw: string | undefined): boolean | undefined {
	if (raw === undefined) return undefined;
	const value = raw.trim().toLowerCase();
	if (value === "1" || value === "true" || value === "yes" || value === "on") return true;
	if (value === "0" || value === "false" || value === "no" || value === "off") return false;
	return undefined;
}

/** Resolve opt-in layered-fold settings from `NYCODE_LAYERED_FOLD` and `settings.compaction.layeredFold`. */
export function resolveLayeredFoldSettings(
	settings: Settings | undefined,
	env: Readonly<Record<string, string | undefined>> = process.env,
): LayeredFoldSettings {
	const rawCompaction = (
		settings as
			| {
					compaction?: {
						layeredFold?: unknown;
						keepRecentTokens?: unknown;
						growthThresholdTokens?: unknown;
					};
			  }
			| undefined
	)?.compaction;
	const envEnabled = parseEnvBoolean(env.NYCODE_LAYERED_FOLD);
	const enabled = envEnabled ?? (typeof rawCompaction?.layeredFold === "boolean" ? rawCompaction.layeredFold : false);
	const keepRecentTokens =
		typeof rawCompaction?.keepRecentTokens === "number" && rawCompaction.keepRecentTokens >= 0
			? rawCompaction.keepRecentTokens
			: DEFAULT_LAYERED_FOLD_SETTINGS.keepRecentTokens;
	const growthThresholdTokens =
		typeof rawCompaction?.growthThresholdTokens === "number" && rawCompaction.growthThresholdTokens > 0
			? rawCompaction.growthThresholdTokens
			: DEFAULT_LAYERED_FOLD_SETTINGS.growthThresholdTokens;
	return {
		...DEFAULT_LAYERED_FOLD_SETTINGS,
		enabled,
		keepRecentTokens,
		growthThresholdTokens,
	};
}

/** Extract `FoldBlockRecord` entries that belong strictly to the active branch. */
export function getBranchFoldRecords(branchEntries: readonly SessionEntry[]): FoldBlockRecord[] {
	const records: FoldBlockRecord[] = [];
	const entryIds = new Set(branchEntries.map((entry) => entry.id));
	for (const entry of branchEntries) {
		if (entry.type !== "custom" || entry.customType !== COMPACTION_FOLD_ENTRY) continue;
		const data = entry.data as Partial<FoldBlockRecord> | undefined;
		if (
			data &&
			typeof data.foldId === "string" &&
			data.tier === 1 &&
			typeof data.startEntryId === "string" &&
			typeof data.endEntryId === "string" &&
			entryIds.has(data.startEntryId) &&
			entryIds.has(data.endEntryId)
		) {
			records.push(data as FoldBlockRecord);
		}
	}
	return records;
}

function entryMessages(entry: SessionEntry): AgentMessage[] {
	if (entry.type === "compaction") return [];
	return sessionEntryToContextMessages(entry).filter((msg) => msg.role !== "system");
}

function entryTokens(entry: SessionEntry): number {
	return entryMessages(entry).reduce((sum, message) => sum + estimateTokens(message), 0);
}

function isUserEntry(entry: SessionEntry): boolean {
	return entryMessages(entry).some((msg) => msg.role === "user");
}

function isToolResultEntry(entry: SessionEntry): boolean {
	const msgs = entryMessages(entry);
	return msgs.length > 0 && msgs.every((msg) => msg.role === "toolResult");
}

function collectToolCallIds(entry: SessionEntry): string[] {
	const ids: string[] = [];
	for (const msg of entryMessages(entry)) {
		if (msg.role !== "assistant") continue;
		for (const part of msg.content) {
			if (part.type === "toolCall") ids.push(part.id);
		}
	}
	return ids;
}

function collectToolResultIds(entry: SessionEntry): string[] {
	const ids: string[] = [];
	for (const msg of entryMessages(entry)) {
		if (msg.role === "toolResult") ids.push(msg.toolCallId);
	}
	return ids;
}

/** Build the set of entry indices already covered by branch-local tier-1 folds. */
function foldedEntryIndices(entries: readonly SessionEntry[], folds: readonly FoldBlockRecord[]): Set<number> {
	const idToIdx = new Map<string, number>();
	for (let i = 0; i < entries.length; i++) idToIdx.set(entries[i].id, i);
	const covered = new Set<number>();
	for (const fold of folds) {
		const start = idToIdx.get(fold.startEntryId);
		const end = idToIdx.get(fold.endEntryId);
		if (start === undefined || end === undefined || start > end) continue;
		for (let i = start; i <= end; i++) covered.add(i);
	}
	return covered;
}

/** Check that a candidate slice `[start, end]` never splits a `toolCall` from its `toolResult`s. */
function hasBalancedToolPairs(entries: readonly SessionEntry[], start: number, end: number): boolean {
	const openCalls = new Set<string>();
	for (let i = start; i <= end; i++) {
		for (const callId of collectToolCallIds(entries[i])) openCalls.add(callId);
		for (const resultId of collectToolResultIds(entries[i])) {
			if (!openCalls.has(resultId)) return false;
			openCalls.delete(resultId);
		}
	}
	return openCalls.size === 0;
}

/**
 * Decide whether the current branch should skip, perform a tier-1 fold over an older turn range,
 * or escalate to global compaction (`compact()`).
 */
export function planLayeredFold(input: {
	entries: readonly SessionEntry[];
	contextWindow: number;
	reserveTokens?: number;
	settings: LayeredFoldSettings;
}): FoldDecision {
	const { entries, contextWindow, settings } = input;
	if (!settings.enabled) {
		return { kind: "skip", reason: "disabled" };
	}

	const reserveTokens = input.reserveTokens ?? 16_384;
	const folds = getBranchFoldRecords(entries);
	const covered = foldedEntryIndices(entries, folds);

	let activeTokens = 0;
	for (let i = 0; i < entries.length; i++) {
		if (!covered.has(i)) activeTokens += entryTokens(entries[i]);
	}
	for (const fold of folds) activeTokens += fold.summaryTokens;

	const usableWindow = Math.max(1, contextWindow - reserveTokens);
	if (activeTokens >= Math.floor(usableWindow * settings.escalateThresholdRatio)) {
		return { kind: "escalate_global_compaction", reason: "context_pressure" };
	}

	// Protect the first user message and the last user message on this branch.
	let firstUserIdx = -1;
	let lastUserIdx = -1;
	for (let i = 0; i < entries.length; i++) {
		if (isUserEntry(entries[i])) {
			if (firstUserIdx < 0) firstUserIdx = i;
			lastUserIdx = i;
		}
	}
	if (firstUserIdx < 0) {
		return { kind: "skip", reason: "protected_window" };
	}

	// Determine the start of the protected recent tail window (`keepRecentTokens`),
	// never cutting inside a toolResult or after the last user message.
	let recentTokens = 0;
	let recentStartIdx = entries.length;
	for (let i = entries.length - 1; i > firstUserIdx; i--) {
		if (covered.has(i)) continue;
		recentTokens += entryTokens(entries[i]);
		recentStartIdx = i;
		if (recentTokens >= settings.keepRecentTokens && !isToolResultEntry(entries[i])) {
			break;
		}
	}
	if (lastUserIdx > firstUserIdx && recentStartIdx > lastUserIdx) {
		recentStartIdx = lastUserIdx;
	}
	// Back up across any leading toolResult so recent tail never starts with an orphaned result.
	while (recentStartIdx > firstUserIdx + 1 && isToolResultEntry(entries[recentStartIdx])) {
		recentStartIdx--;
	}

	// Find the earliest unfolded candidate start strictly after the first user message.
	let candidateStart = firstUserIdx + 1;
	while (
		candidateStart < recentStartIdx &&
		(covered.has(candidateStart) ||
			entryTokens(entries[candidateStart]) === 0 ||
			isToolResultEntry(entries[candidateStart]))
	) {
		candidateStart++;
	}

	// Shrink candidate end backwards until it is strictly before recentStartIdx and tool pairs are balanced.
	let candidateEnd = recentStartIdx - 1;
	while (candidateEnd >= candidateStart && (covered.has(candidateEnd) || entryTokens(entries[candidateEnd]) === 0)) {
		candidateEnd--;
	}

	while (candidateEnd >= candidateStart && !hasBalancedToolPairs(entries, candidateStart, candidateEnd)) {
		candidateEnd--;
	}

	if (candidateStart > candidateEnd) {
		return { kind: "skip", reason: "protected_window" };
	}

	let estimatedTokens = 0;
	for (let i = candidateStart; i <= candidateEnd; i++) {
		if (covered.has(i)) return { kind: "skip", reason: "protected_window" };
		estimatedTokens += entryTokens(entries[i]);
	}

	const threshold = Math.max(settings.minFoldTokens, settings.growthThresholdTokens);
	if (estimatedTokens < threshold) {
		return { kind: "skip", reason: "below_growth_threshold" };
	}

	return {
		kind: "fold",
		startEntryId: entries[candidateStart].id,
		endEntryId: entries[candidateEnd].id,
		estimatedTokens,
	};
}

/** Extract carried-forward `Open objectives:` lines from a fold summary. */
export function extractOpenObjectives(summary: string): string[] {
	const lines = summary.split("\n");
	const objectives: string[] = [];
	let inSection = false;
	for (const line of lines) {
		const trimmed = line.trim();
		if (/^(?:#{1,3}\s*)?open objectives\s*:?$/i.test(trimmed)) {
			inSection = true;
			continue;
		}
		if (inSection) {
			if (trimmed === "") continue;
			if (/^#{1,3}\s/.test(trimmed) || /^[A-Z][A-Z0-9 _-]+:$/.test(trimmed)) break;
			const cleaned = trimmed.replace(/^[-*•]\s+|\d+[.)]\s+/, "").trim();
			if (cleaned && !/^\(none\)$/i.test(cleaned)) {
				objectives.push(cleaned);
			}
		}
	}
	return objectives;
}

/**
 * Execute a planned tier-1 fold: archive original messages to NDJSON (0o600, SHA-256),
 * summarize the span, and return a `FoldBlockRecord` ready to persist as a `compaction-fold` entry.
 */
export async function executeLayeredFold(input: {
	entries: readonly SessionEntry[];
	decision: Extract<FoldDecision, { kind: "fold" }>;
	archivePath: string;
	foldId?: string;
	summarize: (messages: readonly AgentMessage[], prompt: string) => Promise<string>;
}): Promise<FoldBlockRecord> {
	const { entries, decision, archivePath, summarize } = input;
	const startIdx = entries.findIndex((entry) => entry.id === decision.startEntryId);
	const endIdx = entries.findIndex((entry) => entry.id === decision.endEntryId);
	if (startIdx < 0 || endIdx < 0 || startIdx > endIdx) {
		throw new Error(`Invalid fold entry range: ${decision.startEntryId}..${decision.endEntryId}`);
	}

	const slice = entries.slice(startIdx, endIdx + 1);
	const messages = slice.flatMap(entryMessages);
	const existingFolds = getBranchFoldRecords(entries);
	const foldId = input.foldId ?? `b${existingFolds.length + 1}`;

	const archived = appendArchiveBlock(archivePath, {
		foldId,
		startEntryId: decision.startEntryId,
		endEntryId: decision.endEntryId,
		tokenEstimate: decision.estimatedTokens,
		messages,
	});

	const summary = (await summarize(messages, FOLD_SUMMARIZATION_PROMPT)).trim();
	const summaryTokens = Math.ceil(summary.length / 4);
	const openObjectives = extractOpenObjectives(summary);

	return {
		foldId,
		tier: 1,
		startEntryId: decision.startEntryId,
		endEntryId: decision.endEntryId,
		originalTokens: decision.estimatedTokens,
		summaryTokens,
		summary,
		openObjectives,
		archiveOffset: archived.archiveOffset,
		archiveBytes: archived.archiveBytes,
		sha256: archived.payload.sha256,
	};
}
