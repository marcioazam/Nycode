/**
 * Runtime safety caps, `/goal` flag parsing, and stop-reason classification (clean-room).
 */

import type { ExtensionContext } from "../../core/extensions/types.ts";
import type { Settings } from "../../core/settings-manager.ts";
import {
	type AuditorMode,
	classifyUnrecoverable,
	EVALUATOR_SYSTEM,
	evaluatorPrompt,
	type GoalVerdict,
	parseVerdict,
	renderTranscript,
	VERDICT_TOOL,
	VERDICT_TOOL_NOTE,
	verdictFromArgs,
} from "../_shared/goal/goal-evaluator.ts";
import { canForceTool, completeText, completeToolCall, modelOutputLimit } from "../_shared/model/model-complete.ts";
import { errorMessage } from "../_shared/util/values.ts";
import { modelLabel, transcriptBudget } from "./evaluator-model.ts";
import { type ActiveGoal, branchMessages, type TokenUsage, usageTokens } from "./session.ts";

export const EVALUATOR_TIMEOUT_MS = 90_000;
export const EVALUATOR_RETRY_MAX_TOKENS = 4096;
export const EVALUATOR_ATTEMPTS = 3;
export const EVALUATOR_BACKOFF_MS = 2_000;

/** The evaluator's reply hit its token cap before a verdict could be read. */
export class TruncatedVerdict extends Error {
	constructor(text: string) {
		super(
			text
				? `verdict cut off at the token cap: ${text.slice(0, 200)}`
				: "verdict cut off at the token cap before any text",
		);
	}
}

export type GoalStopClassification =
	| { kind: "user_abort" }
	| { kind: "transient_provider_error"; message: string }
	| { kind: "budget_exhausted"; limit: "max_iterations" | "max_minutes" | "max_idle_turns" }
	| { kind: "evaluate" };

export interface GoalRuntimeCaps {
	maxIterations: number;
	maxGoalMinutes: number;
	maxIdleTurns: number;
	auditorMode: AuditorMode;
	auditorTimeoutMinutes: number;
	auditorMaxToolCalls: number;
}

export const DEFAULT_GOAL_CAPS: GoalRuntimeCaps = {
	maxIterations: 30,
	maxGoalMinutes: 120,
	maxIdleTurns: 4,
	auditorMode: "transcript",
	auditorTimeoutMinutes: 2,
	auditorMaxToolCalls: 8,
};

export type ParsedGoalArgs =
	| {
			kind: "ok";
			condition: string;
			verifyCommand?: string;
			caps: GoalRuntimeCaps;
	  }
	| {
			kind: "error";
			message: string;
	  };

interface RawGoalSettings {
	maxIterations?: unknown;
	maxGoalMinutes?: unknown;
	maxIdleTurns?: unknown;
	auditorMode?: unknown;
	auditorTimeoutMinutes?: unknown;
	auditorMaxToolCalls?: unknown;
}

const READONLY_QUERY_TOOLS = new Set([
	"read",
	"grep",
	"find",
	"ls",
	"tool_search",
	"context_search",
	"lsp_diagnostics",
	"lsp_hover",
	"lsp_definition",
	"lsp_references",
	"lsp_symbols",
]);

function positiveInt(value: unknown, fallback: number): number {
	return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

/** Resolve default goal runtime caps from `settings.goal` and optional env overrides. */
export function resolveGoalCaps(
	settings: Settings | undefined,
	env: Readonly<Record<string, string | undefined>> = process.env,
): GoalRuntimeCaps {
	const raw = (settings as { goal?: RawGoalSettings } | undefined)?.goal;
	const envMode = env.NYCODE_GOAL_AUDITOR_MODE?.trim();
	const auditorMode: AuditorMode =
		envMode === "readonly_tools" || envMode === "transcript"
			? envMode
			: raw?.auditorMode === "readonly_tools" || raw?.auditorMode === "transcript"
				? raw.auditorMode
				: DEFAULT_GOAL_CAPS.auditorMode;
	return {
		maxIterations: positiveInt(raw?.maxIterations, DEFAULT_GOAL_CAPS.maxIterations),
		maxGoalMinutes: positiveInt(raw?.maxGoalMinutes, DEFAULT_GOAL_CAPS.maxGoalMinutes),
		maxIdleTurns: positiveInt(raw?.maxIdleTurns, DEFAULT_GOAL_CAPS.maxIdleTurns),
		auditorMode,
		auditorTimeoutMinutes: positiveInt(raw?.auditorTimeoutMinutes, DEFAULT_GOAL_CAPS.auditorTimeoutMinutes),
		auditorMaxToolCalls: positiveInt(raw?.auditorMaxToolCalls, DEFAULT_GOAL_CAPS.auditorMaxToolCalls),
	};
}

/** Tokenize leading CLI flags preserving quoted strings (`--verify "npm test"`). */
function readToken(text: string, start: number): { token: string; next: number } | undefined {
	let i = start;
	while (i < text.length && /\s/.test(text[i])) i++;
	if (i >= text.length) return undefined;

	const quote = text[i] === '"' || text[i] === "'" ? text[i] : undefined;
	if (quote) {
		i++;
		let value = "";
		while (i < text.length && text[i] !== quote) {
			if (text[i] === "\\" && quote === '"' && i + 1 < text.length) {
				i++;
			}
			value += text[i];
			i++;
		}
		if (i < text.length && text[i] === quote) i++;
		return { token: value, next: i };
	}

	let value = "";
	while (i < text.length && !/\s/.test(text[i])) {
		value += text[i];
		i++;
	}
	return { token: value, next: i };
}

function parsePositiveFlagInt(flag: string, raw: string | undefined): number | string {
	if (!raw || !/^\d+$/.test(raw) || Number(raw) <= 0) {
		return `${flag} expects a positive integer`;
	}
	return Number(raw);
}

/**
 * Parse `/goal` command arguments, supporting leading `--verify "<cmd>"`, `--audit`,
 * `--max-minutes <N>`, `--max-idle-turns <N>`, and `--max-iterations <N>`.
 */
export function parseGoalArgs(rawArgs: string, defaults: GoalRuntimeCaps = DEFAULT_GOAL_CAPS): ParsedGoalArgs {
	const caps: GoalRuntimeCaps = { ...defaults };
	let verifyCommand: string | undefined;
	const trimmed = rawArgs.trim();
	let pos = 0;

	while (pos < trimmed.length) {
		while (pos < trimmed.length && /\s/.test(trimmed[pos])) pos++;
		if (!trimmed.slice(pos).startsWith("--")) break;

		const read = readToken(trimmed, pos);
		if (!read) break;
		const { token, next } = read;
		if (token === "--") {
			pos = next;
			break;
		}

		const eqIdx = token.indexOf("=");
		const flag = eqIdx >= 0 ? token.slice(0, eqIdx) : token;
		const inlineVal = eqIdx >= 0 ? token.slice(eqIdx + 1) : undefined;

		if (flag === "--audit") {
			caps.auditorMode = "readonly_tools";
			pos = next;
			continue;
		}

		if (
			flag === "--verify" ||
			flag === "--max-minutes" ||
			flag === "--max-idle-turns" ||
			flag === "--max-iterations"
		) {
			let value = inlineVal;
			let afterValue = next;
			if (value === undefined) {
				const valTok = readToken(trimmed, next);
				if (!valTok) return { kind: "error", message: `${flag} requires a value` };
				value = valTok.token;
				afterValue = valTok.next;
			}
			if (flag === "--verify") {
				if (!value.trim()) return { kind: "error", message: "--verify requires a non-empty command" };
				verifyCommand = value.trim();
			} else if (flag === "--max-minutes") {
				const parsed = parsePositiveFlagInt(flag, value);
				if (typeof parsed === "string") return { kind: "error", message: parsed };
				caps.maxGoalMinutes = parsed;
			} else if (flag === "--max-idle-turns") {
				const parsed = parsePositiveFlagInt(flag, value);
				if (typeof parsed === "string") return { kind: "error", message: parsed };
				caps.maxIdleTurns = parsed;
			} else if (flag === "--max-iterations") {
				const parsed = parsePositiveFlagInt(flag, value);
				if (typeof parsed === "string") return { kind: "error", message: parsed };
				caps.maxIterations = parsed;
			}
			pos = afterValue;
			continue;
		}

		break;
	}

	return {
		kind: "ok",
		condition: trimmed.slice(pos).trim(),
		verifyCommand,
		caps,
	};
}

/** Return true when a tool execution represents mutating or verifying progress (not pure read-only lookup). */
export function isProgressTool(toolName: string | undefined): boolean {
	if (!toolName) return true;
	return !READONLY_QUERY_TOOLS.has(toolName);
}

/**
 * Deterministically classify an ending goal turn:
 * - `user_abort` pauses immediately without counting as an error.
 * - `transient_provider_error` routes to bounded backoff retry.
 * - `budget_exhausted` stops on `max_iterations`, `max_minutes`, or `max_idle_turns`.
 * - `evaluate` proceeds to verify-command and evaluator/auditor.
 */
export function classifyGoalStop(input: {
	stopReason?: string;
	errorMessage?: string;
	iterations: number;
	elapsedMs: number;
	idleTurns: number;
	caps: GoalRuntimeCaps;
}): GoalStopClassification {
	if (input.stopReason === "aborted") {
		return { kind: "user_abort" };
	}
	if (input.stopReason === "error") {
		return { kind: "transient_provider_error", message: input.errorMessage ?? "unknown error" };
	}
	if (input.caps.maxIterations > 0 && input.iterations >= input.caps.maxIterations) {
		return { kind: "budget_exhausted", limit: "max_iterations" };
	}
	if (input.caps.maxGoalMinutes > 0 && input.elapsedMs >= input.caps.maxGoalMinutes * 60_000) {
		return { kind: "budget_exhausted", limit: "max_minutes" };
	}
	if (input.caps.maxIdleTurns > 0 && input.idleTurns >= input.caps.maxIdleTurns) {
		return { kind: "budget_exhausted", limit: "max_idle_turns" };
	}
	return { kind: "evaluate" };
}

/** Human-readable warning message when a goal safety budget is exhausted. */
export function formatBudgetExhausted(
	limit: "max_iterations" | "max_minutes" | "max_idle_turns",
	caps: GoalRuntimeCaps,
): string {
	switch (limit) {
		case "max_iterations":
			return `Objetivo pausado: limite de ${caps.maxIterations} iterações atingido. O objetivo continua definido; envie uma mensagem para retomar.`;
		case "max_minutes":
			return `Objetivo pausado: limite de tempo de ${caps.maxGoalMinutes} minutos atingido. O objetivo continua definido; envie uma mensagem para retomar.`;
		case "max_idle_turns":
			return `Objetivo pausado após ${caps.maxIdleTurns} turnos ociosos consecutivos sem progresso. O objetivo continua definido; envie uma mensagem para retomar.`;
	}
}

/** Resolves after `ms`, or rejects at once when the signal fires. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) return reject(signal.reason);
		const timer = setTimeout(resolve, ms);
		signal?.addEventListener(
			"abort",
			() => {
				clearTimeout(timer);
				reject(signal.reason);
			},
			{ once: true },
		);
	});
}

async function askEvaluator(
	ctx: ExtensionContext,
	active: ActiveGoal,
	model: NonNullable<ExtensionContext["model"]>,
	maxTokens: number | undefined,
	structured: boolean,
	verifyOutput?: string,
): Promise<GoalVerdict> {
	const transcript = renderTranscript(branchMessages(ctx), transcriptBudget(model));
	const deadline = AbortSignal.timeout(EVALUATOR_TIMEOUT_MS);
	const signal = ctx.signal ? AbortSignal.any([ctx.signal, deadline]) : deadline;
	const progress = { turn: active.iterations + 1, elapsedMs: Date.now() - active.setAt };
	const prompt = evaluatorPrompt(transcript, active.condition, progress, verifyOutput);
	const { text, usage, stopReason, args } = structured
		? await completeToolCall(model, prompt, VERDICT_TOOL, {
				system: `${EVALUATOR_SYSTEM}\n${VERDICT_TOOL_NOTE}`,
				maxTokens,
				signal,
				registry: ctx.modelRegistry,
			})
		: {
				...(await completeText(model, prompt, {
					system: EVALUATOR_SYSTEM,
					maxTokens,
					signal,
					registry: ctx.modelRegistry,
				})),
				args: undefined,
			};
	active.evaluatorTokens += usageTokens(usage as TokenUsage | undefined);
	const verdict = verdictFromArgs(args) ?? parseVerdict(text);
	if (verdict) return verdict;
	if (stopReason === "length") throw new TruncatedVerdict(text);
	throw new Error(text ? `unreadable verdict: ${text.slice(0, 200)}` : `empty verdict (stop reason ${stopReason})`);
}

/** Up to EVALUATOR_ATTEMPTS calls before pausing on evaluator error. */
export async function judgeGoalVerdict(input: {
	ctx: ExtensionContext;
	active: ActiveGoal;
	first: NonNullable<ExtensionContext["model"]>;
	isCurrentGeneration: () => boolean;
	onFallbackWarning: (text: string) => void;
	verifyOutput?: string;
}): Promise<GoalVerdict> {
	const { ctx, active, isCurrentGeneration, onFallbackWarning, verifyOutput } = input;
	let model = input.first;
	let maxTokens = modelOutputLimit(model);
	let toolAllowed = true;
	let lastError: unknown;
	for (let attempt = 1; attempt <= EVALUATOR_ATTEMPTS; attempt++) {
		try {
			const verdict = await askEvaluator(
				ctx,
				active,
				model,
				maxTokens,
				toolAllowed && canForceTool(model),
				verifyOutput,
			);
			active.evaluator = modelLabel(model);
			return verdict;
		} catch (error) {
			lastError = error;
			if (ctx.signal?.aborted || !isCurrentGeneration()) throw error;
			if (error instanceof TruncatedVerdict && maxTokens === undefined) {
				maxTokens = EVALUATOR_RETRY_MAX_TOKENS;
				continue;
			}
			const unrecoverable = classifyUnrecoverable(errorMessage(error));
			if (unrecoverable && ctx.model && model !== ctx.model) {
				onFallbackWarning(
					`O avaliador ${modelLabel(model)} falhou (${unrecoverable}); avaliando com o modelo da sessão ${modelLabel(ctx.model)}.`,
				);
				model = ctx.model;
				maxTokens = modelOutputLimit(model);
				continue;
			}
			if (unrecoverable) throw error;
			if (toolAllowed && canForceTool(model)) {
				toolAllowed = false;
				continue;
			}
			if (attempt < EVALUATOR_ATTEMPTS) await sleep(EVALUATOR_BACKOFF_MS * attempt, ctx.signal);
		}
	}
	throw lastError;
}
