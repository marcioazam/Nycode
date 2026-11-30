/**
 * Input normalization for the `question` tool:
 * - Decodes double-encoded JSON strings in `questions` and `options` (common on vLLM/LiteLLM gateways).
 * - Normalizes `\r\n` to `\n` and strips lone `\r` to prevent terminal line overwrite spoofing.
 */

import type { DisplayOption, QuestionSpec } from "./types.ts";

/** Replaces CRLF with LF and removes standalone carriage returns. */
export function normalizeLineTerminators(text: string): string {
	return text.replace(/\r\n/g, "\n").replace(/\r/g, "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function tryParseJson(value: unknown): unknown {
	if (typeof value !== "string") return value;
	const trimmed = value.trim();
	if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) return value;
	try {
		return JSON.parse(trimmed) as unknown;
	} catch {
		return value;
	}
}

function normalizeOption(raw: unknown): DisplayOption | undefined {
	const unwrapped = tryParseJson(raw);
	if (typeof unwrapped === "string") {
		const label = normalizeLineTerminators(unwrapped);
		return label ? { label } : undefined;
	}
	if (!isRecord(unwrapped) || typeof unwrapped.label !== "string") return undefined;
	const option: DisplayOption = {
		label: normalizeLineTerminators(unwrapped.label),
	};
	if (typeof unwrapped.description === "string") {
		option.description = normalizeLineTerminators(unwrapped.description);
	}
	if (typeof unwrapped.preview === "string") {
		option.preview = normalizeLineTerminators(unwrapped.preview);
	}
	if (unwrapped.isOther === true) option.isOther = true;
	if (unwrapped.isChat === true) option.isChat = true;
	return option;
}

function normalizeOptionsList(raw: unknown): DisplayOption[] | undefined {
	const unwrapped = tryParseJson(raw);
	if (!Array.isArray(unwrapped)) return undefined;
	const out: DisplayOption[] = [];
	for (const item of unwrapped) {
		const opt = normalizeOption(item);
		if (opt) out.push(opt);
	}
	return out;
}

function normalizeQuestionEntry(raw: unknown): QuestionSpec | undefined {
	const unwrapped = tryParseJson(raw);
	if (!isRecord(unwrapped) || typeof unwrapped.question !== "string") return undefined;
	const options = normalizeOptionsList(unwrapped.options) ?? [];
	const spec: QuestionSpec = {
		question: normalizeLineTerminators(unwrapped.question),
		options,
	};
	if (typeof unwrapped.header === "string") {
		spec.header = normalizeLineTerminators(unwrapped.header);
	}
	if (typeof unwrapped.multiSelect === "boolean") {
		spec.multiSelect = unwrapped.multiSelect;
	}
	return spec;
}

/**
 * Decodes double-encoded `questions`/`options` fields and sanitizes carriage returns across all strings.
 */
export function prepareQuestionArguments(raw: unknown): Partial<QuestionSpec> & { questions?: QuestionSpec[] } {
	const root = tryParseJson(raw);
	if (!isRecord(root)) return {};

	const prepared: Partial<QuestionSpec> & { questions?: QuestionSpec[] } = {};

	if (typeof root.question === "string") {
		prepared.question = normalizeLineTerminators(root.question);
	}
	if (typeof root.header === "string") {
		prepared.header = normalizeLineTerminators(root.header);
	}
	if (typeof root.multiSelect === "boolean") {
		prepared.multiSelect = root.multiSelect;
	}
	const options = normalizeOptionsList(root.options);
	if (options !== undefined) {
		prepared.options = options;
	}

	const rawQuestions = tryParseJson(root.questions);
	if (Array.isArray(rawQuestions)) {
		const normalizedQuestions: QuestionSpec[] = [];
		for (const item of rawQuestions) {
			const entry = normalizeQuestionEntry(item);
			if (entry) normalizedQuestions.push(entry);
		}
		if (normalizedQuestions.length > 0) {
			prepared.questions = normalizedQuestions;
		}
	}

	return prepared;
}
