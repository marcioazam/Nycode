/**
 * Context compaction for long sessions.
 *
 * Pure functions for compaction logic. The session manager handles I/O,
 * and after compaction the session is reloaded.
 */

import type { AgentMessage, StreamFn, ThinkingLevel } from "@nycode/agent-core";
import type { Api, RetryCallbacks, RetryPolicy } from "@nycode/ai";
import type { Model, Usage } from "@nycode/ai/compat";
import { redactSecretsText } from "../../text/redact-secrets.ts";
import { buildSessionProjection, type ProjectedSessionEntry, type SessionEntry } from "../session/session-manager.ts";
import { combineUsage } from "../session/usage-totals.ts";
import { itemAt } from "./cut-point/cut-point.ts";
import {
	findProjectedCutPoint,
	findProjectedTurnStartIndex,
	isProjectedTurnStart,
} from "./cut-point/projected-cut-point.ts";
import { estimateProjectedContextTokens } from "./estimation/context-tokens.ts";
import { estimateMessageChars } from "./estimation/message-tokens.ts";
import {
	type AlgorithmicSummaryOptions,
	buildAlgorithmicSummary,
	DEFAULT_CHARS_PER_TOKEN,
	estimateCalibratedCharsPerToken,
	isRecoverableCompactionError,
} from "./summary/algorithmic-summary.ts";
import { generateSummaryWithUsage, generateTurnPrefixSummary } from "./summary/llm-summary.ts";
import {
	computeFileLists,
	createFileOps,
	extractFileOpsFromMessage,
	type FileOperations,
	formatFileOperations,
	redactSecrets,
} from "./summary/summarization-input.ts";

// ============================================================================
// Types & Settings
// ============================================================================

type CompactionExecutionMode = "llm" | "algorithmic" | "algorithmic-fallback";

/** Details stored in CompactionEntry.details for file tracking */
export interface CompactionDetails {
	readFiles: string[];
	modifiedFiles: string[];
	/** Execution mode that produced this compaction summary (defaults to "llm"). */
	mode?: CompactionExecutionMode;
	/** Reason algorithmic fallback triggered when LLM compaction failed with a recoverable error. */
	fallbackReason?: string;
	/** Calibrated chars-per-token ratio used for cut-point estimation. */
	charsPerToken?: number;
	/** Why the cache-reuse summary (`NYCODE_COMPACT_CACHE_REUSE`) was not used and the textual one ran instead. */
	cacheReuseFallback?: string;
}

/** Result from compact() - SessionManager adds uuid/parentUuid when saving */
export interface CompactionResult<T = unknown> {
	summary: string;
	firstKeptEntryId: string;
	tokensBefore: number;
	estimatedTokensAfter?: number;
	/** Usage from the LLM call(s) that generated this summary, if available */
	usage?: Usage | undefined;
	/** Extension-specific data (e.g., ArtifactIndex, version markers for structured compaction) */
	details?: T;
}

export interface CompactionSettings {
	enabled: boolean;
	reserveTokens: number;
	keepRecentTokens: number;
	/** Compaction summarization mode (default: "llm"). Opt-in "algorithmic" runs 0-LLM deterministic compaction. */
	mode?: "llm" | "algorithmic";
	/** Opt-in automatic fallback to deterministic algorithmic compaction on recoverable LLM errors (default: false pending Class B eval). */
	algorithmicFallback?: boolean;
	/** Opt-in adaptive chars/token cut-point calibration from observed provider usage (default: false pending Class B eval). */
	calibrateCharsPerToken?: boolean;
}

export const DEFAULT_COMPACTION_SETTINGS: CompactionSettings = {
	enabled: true,
	reserveTokens: 16384,
	keepRecentTokens: 20000,
};

export interface CompactionPreparation {
	/** UUID of first entry to keep */
	firstKeptEntryId: string;
	/** Messages that will be summarized and discarded */
	messagesToSummarize: AgentMessage[];
	/** Messages that will be turned into turn prefix summary (if splitting) */
	turnPrefixMessages: AgentMessage[];
	/** Whether this is a split turn (cut point in middle of turn) */
	isSplitTurn: boolean;
	tokensBefore: number;
	/** Summary from previous compaction, for iterative update */
	previousSummary?: string;
	/** File operations extracted from messagesToSummarize */
	fileOps: FileOperations;
	/** Compaction settings from settings.json */
	settings: CompactionSettings;
	/** Calibrated chars/token ratio clamped to [2, 6] derived from observed provider usage (or default 4). */
	charsPerToken?: number;
}

const AUTO_COMPACT_MAX_CONSECUTIVE_FAILURES = 3;

/**
 * Pure circuit-breaker decision for auto-compaction.
 * Trips after `AUTO_COMPACT_MAX_CONSECUTIVE_FAILURES` consecutive failures to prevent infinite retry loops.
 */
export function shouldTripAutoCompactCircuitBreaker(consecutiveFailures: number): boolean {
	return consecutiveFailures >= AUTO_COMPACT_MAX_CONSECUTIVE_FAILURES;
}

/**
 * Check if compaction should trigger based on context usage.
 */
export function shouldCompact(contextTokens: number, contextWindow: number, settings: CompactionSettings): boolean {
	if (!settings.enabled) return false;
	return contextTokens > contextWindow - settings.reserveTokens;
}

// ============================================================================
// File Operation & Message Extraction
// ============================================================================

/**
 * Extract file operations from messages and previous compaction entries.
 */
function extractFileOperations(
	messages: AgentMessage[],
	entries: SessionEntry[],
	prevCompactionIndex: number,
): FileOperations {
	const fileOps = createFileOps();

	// Collect from previous compaction's details (if nycode-generated)
	if (prevCompactionIndex >= 0) {
		const prevEntry = entries[prevCompactionIndex];
		if (prevEntry?.type === "compaction" && !prevEntry.fromHook && prevEntry.details) {
			// fromHook field kept for session file compatibility
			const details = prevEntry.details as Partial<CompactionDetails>;
			if (Array.isArray(details.readFiles)) {
				for (const f of details.readFiles) fileOps.read.add(f);
			}
			if (Array.isArray(details.modifiedFiles)) {
				for (const f of details.modifiedFiles) fileOps.edited.add(f);
			}
		}
	}

	// Extract from tool calls in messages
	for (const msg of messages) {
		extractFileOpsFromMessage(msg, fileOps);
	}

	return fileOps;
}

function getMessagesFromProjectedEntryForCompaction(entry: ProjectedSessionEntry): AgentMessage[] {
	if (entry.sourceEntry.type === "compaction") return [];
	// System messages are prompt state, not conversation; the compaction entry carries their replay.
	return entry.messages.filter((message) => message.role !== "system");
}

// ============================================================================
// Compaction Preparation (for extensions)
// ============================================================================

export function prepareCompaction(
	pathEntries: SessionEntry[],
	settings: CompactionSettings,
): CompactionPreparation | undefined {
	if (pathEntries.at(-1)?.type === "compaction") {
		return undefined;
	}

	const projection = buildSessionProjection(pathEntries);
	const projectedEntries = projection.entries;
	const sourceEntries = projectedEntries.map((entry) => entry.sourceEntry);
	// The newest compaction is projected first. Older compaction entries can still
	// occur in its retained raw range, but their projected contribution is empty.
	const prevCompactionIndex = projectedEntries.findIndex(
		(entry) => entry.sourceEntry.type === "compaction" && entry.messages.length > 0,
	);

	let previousSummary: string | undefined;
	let boundaryStart = 0;
	if (prevCompactionIndex >= 0) {
		const prevEntry = projectedEntries[prevCompactionIndex]?.sourceEntry;
		if (prevEntry?.type === "compaction") {
			previousSummary = prevEntry.summary;
		}
		// The canonical projection has already selected the previous compaction's retained tail.
		boundaryStart = prevCompactionIndex + 1;
	}
	const boundaryEnd = projectedEntries.length;
	const projectedUsage = estimateProjectedContextTokens(projection, pathEntries);
	const tokensBefore = projectedUsage.tokens;
	let charsPerToken = DEFAULT_CHARS_PER_TOKEN;
	if (projectedUsage.usageTokens > 0 && projectedUsage.lastUsageIndex !== null) {
		let sourceChars = 0;
		for (const message of projection.messages.slice(0, projectedUsage.lastUsageIndex + 1)) {
			sourceChars += estimateMessageChars(message);
		}
		charsPerToken = estimateCalibratedCharsPerToken(sourceChars, projectedUsage.usageTokens);
	}
	const cutPoint = findProjectedCutPoint(
		projectedEntries,
		boundaryStart,
		boundaryEnd,
		settings.keepRecentTokens,
		settings.calibrateCharsPerToken === true ? charsPerToken : DEFAULT_CHARS_PER_TOKEN,
	);

	const firstKeptEntry = projectedEntries[cutPoint.firstKeptEntryIndex]?.sourceEntry;
	if (!firstKeptEntry?.id) return undefined;
	const firstKeptEntryId = firstKeptEntry.id;
	const historyEnd = cutPoint.isSplitTurn ? cutPoint.turnStartIndex : cutPoint.firstKeptEntryIndex;

	const messagesToSummarize = projectedEntries
		.slice(boundaryStart, historyEnd)
		.flatMap(getMessagesFromProjectedEntryForCompaction);
	const turnPrefixMessages = cutPoint.isSplitTurn
		? projectedEntries
				.slice(cutPoint.turnStartIndex, cutPoint.firstKeptEntryIndex)
				.flatMap(getMessagesFromProjectedEntryForCompaction)
		: [];

	if (messagesToSummarize.length === 0 && turnPrefixMessages.length === 0) return undefined;

	// Extract file operations from edited model-visible messages and the previous compaction.
	const fileOps = extractFileOperations(messagesToSummarize, sourceEntries, prevCompactionIndex);

	// Also extract file ops from turn prefix if splitting
	if (cutPoint.isSplitTurn) {
		for (const msg of turnPrefixMessages) {
			extractFileOpsFromMessage(msg, fileOps);
		}
	}

	return {
		firstKeptEntryId,
		messagesToSummarize,
		turnPrefixMessages,
		isSplitTurn: cutPoint.isSplitTurn,
		tokensBefore,
		...(previousSummary !== undefined ? { previousSummary } : {}),
		fileOps,
		settings,
		charsPerToken,
	};
}

/**
 * Prepare a partial compaction summarizing entries strictly before `firstKeptEntryId`,
 * keeping `firstKeptEntryId` through the current leaf intact (used by `/rewind` "Summarize up to here").
 */
export function prepareCompactionUpTo(
	pathEntries: SessionEntry[],
	firstKeptEntryId: string,
	settings: CompactionSettings = DEFAULT_COMPACTION_SETTINGS,
): CompactionPreparation | undefined {
	if (!firstKeptEntryId) return undefined;

	const projection = buildSessionProjection(pathEntries);
	const projectedEntries = projection.entries;
	const sourceEntries = projectedEntries.map((entry) => entry.sourceEntry);
	const prevCompactionIndex = projectedEntries.findIndex(
		(entry) => entry.sourceEntry.type === "compaction" && entry.messages.length > 0,
	);

	let previousSummary: string | undefined;
	let boundaryStart = 0;
	if (prevCompactionIndex >= 0) {
		const prevEntry = projectedEntries[prevCompactionIndex]?.sourceEntry;
		if (prevEntry?.type === "compaction") {
			previousSummary = prevEntry.summary;
		}
		boundaryStart = prevCompactionIndex + 1;
	}

	const targetIndex = projectedEntries.findIndex((entry) => entry.sourceEntry.id === firstKeptEntryId);
	if (targetIndex < 0 || targetIndex <= boundaryStart) return undefined;

	const startsTurn = isProjectedTurnStart(itemAt(projectedEntries, targetIndex));
	const turnStartIndex = startsTurn ? -1 : findProjectedTurnStartIndex(projectedEntries, targetIndex, boundaryStart);
	const isSplitTurn = !startsTurn && turnStartIndex !== -1;
	const historyEnd = isSplitTurn ? turnStartIndex : targetIndex;

	const messagesToSummarize = projectedEntries
		.slice(boundaryStart, historyEnd)
		.flatMap(getMessagesFromProjectedEntryForCompaction);
	const turnPrefixMessages = isSplitTurn
		? projectedEntries.slice(turnStartIndex, targetIndex).flatMap(getMessagesFromProjectedEntryForCompaction)
		: [];

	if (messagesToSummarize.length === 0 && turnPrefixMessages.length === 0) return undefined;

	const tokensBefore = estimateProjectedContextTokens(projection, pathEntries).tokens;
	const fileOps = extractFileOperations(messagesToSummarize, sourceEntries, prevCompactionIndex);
	if (isSplitTurn) {
		for (const msg of turnPrefixMessages) {
			extractFileOpsFromMessage(msg, fileOps);
		}
	}

	return {
		firstKeptEntryId,
		messagesToSummarize,
		turnPrefixMessages,
		isSplitTurn,
		tokensBefore,
		...(previousSummary !== undefined ? { previousSummary } : {}),
		fileOps,
		settings,
	};
}

// ============================================================================
// Main compaction function
// ============================================================================

/**
 * The deterministic summary of `preparation`, built with no model call: `compaction.mode: "algorithmic"`, or, with
 * `fallbackReason`, the fallback for a failed LLM summary.
 */
export function algorithmicCompaction(
	preparation: CompactionPreparation,
	customInstructions: string | undefined,
	fallbackReason?: string,
): CompactionResult {
	if (!preparation.firstKeptEntryId) {
		throw new Error("First kept entry has no UUID - session may need migration");
	}
	const { messagesToSummarize, turnPrefixMessages, isSplitTurn, previousSummary, fileOps, charsPerToken } =
		preparation;
	const { readFiles, modifiedFiles } = computeFileLists(fileOps);
	const messages = isSplitTurn ? [...messagesToSummarize, ...turnPrefixMessages] : messagesToSummarize;
	const options: AlgorithmicSummaryOptions = {
		...(previousSummary !== undefined ? { previousSummary } : {}),
		...(customInstructions !== undefined ? { customInstructions } : {}),
	};
	const details: CompactionDetails = {
		readFiles,
		modifiedFiles,
		mode: fallbackReason === undefined ? "algorithmic" : "algorithmic-fallback",
		...(fallbackReason ? { fallbackReason } : {}),
		...(charsPerToken !== undefined ? { charsPerToken } : {}),
	};
	return {
		summary:
			redactSecrets(buildAlgorithmicSummary(messages, options)) + formatFileOperations(readFiles, modifiedFiles),
		firstKeptEntryId: preparation.firstKeptEntryId,
		tokensBefore: preparation.tokensBefore,
		details,
	};
}

/**
 * The algorithmic summary in place of an LLM summary that failed with `error`: only for a recoverable error with
 * `compaction.algorithmicFallback` on (ADR-0026); any other error is rethrown.
 */
export function algorithmicFallback(
	preparation: CompactionPreparation,
	customInstructions: string | undefined,
	error: unknown,
	signal: AbortSignal | undefined,
): CompactionResult {
	if (preparation.settings.algorithmicFallback !== true || !isRecoverableCompactionError(error, signal)) throw error;
	return algorithmicCompaction(
		preparation,
		customInstructions,
		redactSecretsText(error instanceof Error ? error.message : String(error)), // provider errors may echo a credential
	);
}

/**
 * Generate summaries for compaction using prepared data.
 * Returns CompactionResult - SessionManager adds uuid/parentUuid when saving.
 *
 * @param preparation - Pre-calculated preparation from prepareCompaction()
 * @param customInstructions - Optional custom focus for the summary
 * @param sessionId - Optional routing session ID forwarded without enabling prompt caching
 */
export async function compact(
	preparation: CompactionPreparation,
	model: Model<Api>,
	apiKey: string | undefined,
	headers?: Record<string, string>,
	customInstructions?: string,
	signal?: AbortSignal,
	thinkingLevel?: ThinkingLevel,
	streamFn?: StreamFn,
	env?: Record<string, string>,
	retry?: RetryPolicy,
	callbacks?: RetryCallbacks,
	sessionId?: string,
): Promise<CompactionResult> {
	const {
		firstKeptEntryId,
		messagesToSummarize,
		turnPrefixMessages,
		isSplitTurn,
		tokensBefore,
		previousSummary,
		fileOps,
		settings,
		charsPerToken,
	} = preparation;

	if (!firstKeptEntryId) {
		throw new Error("First kept entry has no UUID - session may need migration");
	}

	if (settings.mode === "algorithmic") return algorithmicCompaction(preparation, customInstructions);

	// Generate summaries and merge into one (with automatic algorithmic fallback on recoverable provider errors)
	let summary: string;
	let summaryUsage: Usage | undefined;

	try {
		if (isSplitTurn && turnPrefixMessages.length > 0) {
			let historyText = previousSummary ?? "No prior history.";
			let historyUsage: Usage | undefined;
			if (messagesToSummarize.length > 0) {
				const historyResult = await generateSummaryWithUsage(
					messagesToSummarize,
					model,
					undefined,
					apiKey,
					headers,
					signal,
					customInstructions,
					previousSummary,
					thinkingLevel,
					streamFn,
					env,
					retry,
					callbacks,
					sessionId,
				);
				historyText = historyResult.text;
				historyUsage = historyResult.usage;
			}
			const turnPrefixResult = await generateTurnPrefixSummary(
				turnPrefixMessages,
				model,
				apiKey,
				headers,
				env,
				signal,
				thinkingLevel,
				streamFn,
				retry,
				callbacks,
				sessionId,
				customInstructions,
			);
			// Merge into single summary
			summary = `${historyText}\n\n---\n\n**Turn Context (split turn):**\n\n${turnPrefixResult.text}`;
			summaryUsage = historyUsage ? combineUsage(historyUsage, turnPrefixResult.usage) : turnPrefixResult.usage;
		} else {
			// Just generate history summary
			const result = await generateSummaryWithUsage(
				messagesToSummarize,
				model,
				undefined,
				apiKey,
				headers,
				signal,
				customInstructions,
				previousSummary,
				thinkingLevel,
				streamFn,
				env,
				retry,
				callbacks,
				sessionId,
			);
			summary = result.text;
			summaryUsage = result.usage;
		}
	} catch (error) {
		return algorithmicFallback(preparation, customInstructions, error, signal);
	}

	// Redact any echoed secrets before appending file lists
	const { readFiles, modifiedFiles } = computeFileLists(fileOps);
	summary = redactSecrets(summary);
	summary += formatFileOperations(readFiles, modifiedFiles);

	const details: CompactionDetails = {
		readFiles,
		modifiedFiles,
		...(charsPerToken !== undefined ? { charsPerToken } : {}),
	};

	return {
		summary,
		firstKeptEntryId,
		tokensBefore,
		...(summaryUsage ? { usage: summaryUsage } : {}),
		details,
	};
}
