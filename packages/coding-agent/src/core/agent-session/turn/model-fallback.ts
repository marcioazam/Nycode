/**
 * Automatic model fallback decision logic for transient overload errors and provider refusals.
 *
 * Pure policy module: enforces max-1-fallback-per-turn, abort safety, 0-delta overload guard,
 * `NYCODE_MODEL_LOCK`, context-window fit, and default Anthropic refusal fallback resolution
 * (Opus/Mythos/Fable -> latest Sonnet; Sonnet 5.5 -> Sonnet 5 for cyber and frontier_llm).
 */

import { type Api, type AssistantMessage, isContextOverflow, isRetryableAssistantError, type Model } from "@nycode/ai";
import { chave, deEnv, type Trava } from "../../../extensions/_shared/model/model-lock-policy.ts";

export type FallbackReason = "overload" | "refusal" | "sensitive";
type RefusalFallbackPolicy = "off" | "turn" | "session";

export type FallbackDecision =
	| { kind: "none" }
	| {
			kind: "switch";
			target: Model<Api>;
			reason: FallbackReason;
			scope: "turn" | "session";
			refusalCategory?: string | null;
	  };

export interface DecideModelFallbackParams {
	currentModel: Model<Api>;
	message: AssistantMessage;
	configuredFallback?: Model<Api> | undefined;
	refusalPolicy: RefusalFallbackPolicy;
	refusalTargetPattern?: string | undefined;
	availableModels: readonly Model<Api>[];
	alreadyFellBackThisTurn: boolean;
	contextTokens?: number | undefined;
	env?: NodeJS.ProcessEnv | undefined;
}

const ANTHROPIC_REFUSAL_SOURCE_PATTERN = /opus|mythos|fable/i;
const ANTHROPIC_SONNET_PATTERN = /^claude-sonnet-/i;
// Anthropic's documented fallback for a refusal of these Sonnet models, by category; a category without one stands
// (https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback/reference/fallback-models).
const SONNET_REFUSAL_FALLBACKS: ReadonlyArray<{ source: RegExp; targets: ReadonlyMap<string, string> }> = [
	{
		source: /^claude-sonnet-5-5(?:-\d{8})?$/,
		targets: new Map([
			["cyber", "claude-sonnet-5"],
			["frontier_llm", "claude-sonnet-5"],
		]),
	},
	{
		source: /^claude-sonnet-5-6(?:-\d{8})?$/,
		targets: new Map([
			["cyber", "claude-sonnet-5"],
			["frontier_llm", "claude-sonnet-5"],
			["bio", "claude-sonnet-5-5"],
			["cryptanalysis", "claude-sonnet-5-5"],
		]),
	},
];
// Declines more biology and cryptography requests than Sonnet 5.5, so it is a poor second try for a refused request.
const NO_REFUSAL_TARGET_PATTERN = /^claude-sonnet-5-6(?:-|$)/i;
const OVERLOAD_529_PATTERN = /(?<![a-z0-9])529(?![a-z0-9])/i;

function isSameModel(a: Model<Api>, b: Model<Api>): boolean {
	return a.provider === b.provider && a.id === b.id;
}

function hasStreamedOutput(message: AssistantMessage): boolean {
	return message.content.some(
		(block) =>
			block.type === "toolCall" ||
			(block.type === "text" && block.text.length > 0) ||
			(block.type === "thinking" && block.thinking.length > 0),
	);
}

/**
 * True when the provider halted with a refusal or safety-filter stop reason. A tool call streamed before a mid-stream
 * refusal is partial: the agent loop never runs the tools of an errored message and the recovery omits it, as
 * Anthropic requires ("treat any partial output as incomplete and discard it").
 */
export function isRecoverableRefusal(message: AssistantMessage): boolean {
	if (message.stopReason !== "error") return false;
	return (
		message.rawStopReason === "refusal" ||
		message.rawStopReason === "sensitive" ||
		message.stopDetails?.type === "refusal"
	);
}

/** True when a 0-delta error response indicates transient overload / server unavailability. */
export function isOverloadFallbackError(message: AssistantMessage, contextWindow = 0): boolean {
	if (message.stopReason !== "error" || hasStreamedOutput(message)) return false;
	if (!message.errorMessage) return false;
	if (isContextOverflow(message, contextWindow)) return false;
	return isRetryableAssistantError(message) || OVERLOAD_529_PATTERN.test(message.errorMessage);
}

function isAllowedCandidate(
	candidate: Model<Api>,
	currentModel: Model<Api>,
	lock: Trava | undefined,
	contextTokens: number | undefined,
): boolean {
	if (isSameModel(candidate, currentModel)) return false;
	if (lock && !Object.hasOwn(lock.models, chave(candidate))) return false;
	if (contextTokens !== undefined && candidate.contextWindow > 0 && contextTokens >= candidate.contextWindow) {
		return false;
	}
	return true;
}

interface ParsedModelVersion {
	major: number;
	minor: number;
	date: number;
	isAlias: boolean;
}

function parseAnthropicVersion(id: string): ParsedModelVersion {
	const match = /-(\d+)(?:-(\d{1,2}))?(?:-(\d{8}))?(?:$|-)/.exec(id);
	if (!match) return { major: 0, minor: 0, date: 0, isAlias: false };
	const major = Number(match[1]);
	const minor = match[2] ? Number(match[2]) : 0;
	const date = match[3] ? Number(match[3]) : 0;
	return { major, minor, date, isAlias: match[3] === undefined };
}

function compareAnthropicVersionDesc(a: Model<Api>, b: Model<Api>): number {
	const va = parseAnthropicVersion(a.id);
	const vb = parseAnthropicVersion(b.id);
	if (va.major !== vb.major) return vb.major - va.major;
	if (va.minor !== vb.minor) return vb.minor - va.minor;
	if (va.isAlias !== vb.isAlias) return va.isAlias ? -1 : 1;
	if (va.date !== vb.date) return vb.date - va.date;
	return b.id.localeCompare(a.id);
}

/** Resolve a user-configured fallback model spec (`provider/id`, exact `id`, or substring). */
export function resolveFallbackPattern(
	pattern: string,
	availableModels: readonly Model<Api>[],
	preferredProvider?: string,
): Model<Api> | undefined {
	const trimmed = pattern.trim();
	if (!trimmed) return undefined;

	const slash = trimmed.indexOf("/");
	if (slash > 0 && slash < trimmed.length - 1) {
		const provider = trimmed.slice(0, slash).toLowerCase();
		const id = trimmed.slice(slash + 1).toLowerCase();
		const scoped = availableModels.filter((m) => m.provider.toLowerCase() === provider);
		return (
			scoped.find((m) => m.id === trimmed.slice(slash + 1)) ??
			scoped.find((m) => m.id.toLowerCase() === id) ??
			scoped.filter((m) => m.id.toLowerCase().includes(id)).sort(compareAnthropicVersionDesc)[0]
		);
	}

	const lower = trimmed.toLowerCase();
	const preferred = preferredProvider ? availableModels.filter((m) => m.provider === preferredProvider) : [];
	return (
		preferred.find((m) => m.id === trimmed) ??
		availableModels.find((m) => m.id === trimmed) ??
		preferred.find((m) => m.id.toLowerCase() === lower) ??
		availableModels.find((m) => m.id.toLowerCase() === lower) ??
		preferred.filter((m) => m.id.toLowerCase().includes(lower)).sort(compareAnthropicVersionDesc)[0] ??
		availableModels.filter((m) => m.id.toLowerCase().includes(lower)).sort(compareAnthropicVersionDesc)[0]
	);
}

/**
 * Default refusal fallback for Anthropic: Opus/Mythos/Fable -> latest allowed `claude-sonnet-*` other than Sonnet 5.6;
 * Sonnet 5.5 and 5.6 -> the older Sonnet that Anthropic names for the category (`SONNET_REFUSAL_FALLBACKS`).
 */
export function resolveDefaultRefusalFallback(
	currentModel: Model<Api>,
	availableModels: readonly Model<Api>[],
	lock?: Trava,
	contextTokens?: number,
	refusalCategory?: string | null,
): Model<Api> | undefined {
	if (currentModel.provider !== "anthropic") return undefined;
	const documented = SONNET_REFUSAL_FALLBACKS.find(({ source }) => source.test(currentModel.id));
	if (documented) {
		const targetId = documented.targets.get(refusalCategory ?? "");
		return availableModels.find(
			(model) =>
				model.provider === "anthropic" &&
				model.id === targetId &&
				isAllowedCandidate(model, currentModel, lock, contextTokens),
		);
	}
	if (!ANTHROPIC_REFUSAL_SOURCE_PATTERN.test(currentModel.id)) return undefined;
	const candidates = availableModels
		.filter(
			(model) =>
				model.provider === "anthropic" &&
				ANTHROPIC_SONNET_PATTERN.test(model.id) &&
				!NO_REFUSAL_TARGET_PATTERN.test(model.id) &&
				isAllowedCandidate(model, currentModel, lock, contextTokens),
		)
		.sort(compareAnthropicVersionDesc);
	return candidates[0];
}

/**
 * Resolve server-side Anthropic fallback model IDs for the configured fallback pattern.
 * Respects `NYCODE_MODEL_LOCK` and only returns Anthropic Messages model IDs distinct from `currentModel.id`.
 */
export function resolveAnthropicServerFallbackIds(
	currentModel: Model<Api>,
	fallbackPattern: string | undefined,
	availableModels: readonly Model<Api>[],
	env: NodeJS.ProcessEnv = process.env,
): string[] | undefined {
	if (currentModel.api !== "anthropic-messages" || !fallbackPattern?.trim()) return undefined;
	const lock = deEnv(env);
	if (lock.erro) return undefined;
	const resolved = resolveFallbackPattern(fallbackPattern, availableModels, currentModel.provider);
	if (
		!resolved ||
		resolved.provider !== "anthropic" ||
		resolved.api !== "anthropic-messages" ||
		!isAllowedCandidate(resolved, currentModel, lock.trava, undefined)
	) {
		return undefined;
	}
	return [resolved.id];
}

export function decideModelFallback(params: DecideModelFallbackParams): FallbackDecision {
	const {
		currentModel,
		message,
		configuredFallback,
		refusalPolicy,
		refusalTargetPattern,
		availableModels,
		alreadyFellBackThisTurn,
		contextTokens,
	} = params;

	if (alreadyFellBackThisTurn) return { kind: "none" };
	if (message.stopReason !== "error") return { kind: "none" };

	const env = params.env ?? process.env;
	const lock = deEnv(env);
	if (lock.erro) return { kind: "none" };

	if (isRecoverableRefusal(message)) {
		if (refusalPolicy === "off" || env.NYCODE_REFUSAL_FALLBACK === "0") {
			return { kind: "none" };
		}
		const reason: FallbackReason = message.rawStopReason === "sensitive" ? "sensitive" : "refusal";
		let target: Model<Api> | undefined;
		if (refusalTargetPattern?.trim()) {
			const resolved = resolveFallbackPattern(refusalTargetPattern, availableModels, currentModel.provider);
			if (resolved && isAllowedCandidate(resolved, currentModel, lock.trava, contextTokens)) {
				target = resolved;
			}
		} else if (configuredFallback) {
			if (isAllowedCandidate(configuredFallback, currentModel, lock.trava, contextTokens)) {
				target = configuredFallback;
			}
		} else {
			target = resolveDefaultRefusalFallback(
				currentModel,
				availableModels,
				lock.trava,
				contextTokens,
				message.stopDetails?.category,
			);
		}
		if (!target) return { kind: "none" };
		return {
			kind: "switch",
			target,
			reason,
			scope: refusalPolicy,
			refusalCategory: message.stopDetails?.category ?? null,
		};
	}

	if (isOverloadFallbackError(message, currentModel.contextWindow)) {
		if (!configuredFallback) return { kind: "none" };
		if (!isAllowedCandidate(configuredFallback, currentModel, lock.trava, contextTokens)) {
			return { kind: "none" };
		}
		return {
			kind: "switch",
			target: configuredFallback,
			reason: "overload",
			scope: "turn",
		};
	}

	return { kind: "none" };
}
