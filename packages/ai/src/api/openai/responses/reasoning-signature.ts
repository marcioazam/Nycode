import type { ResponseReasoningItem } from "openai/resources/responses/responses.js";

function isValidSummaryItem(entry: unknown): boolean {
	if (!entry || typeof entry !== "object") {
		return false;
	}
	const candidate = entry as { type?: unknown; text?: unknown };
	return candidate.type === "summary_text" && typeof candidate.text === "string";
}

/**
 * Parses persisted OpenAI Responses reasoning replay data; malformed or foreign session data is ignored.
 * Validates the fields the Responses API requires (`id`, `summary`, optional `encrypted_content` and
 * `content`): replaying a truncated object fails continuation with a provider validation error.
 */
export function parseResponseReasoningSignature(signature: string): ResponseReasoningItem | undefined {
	let parsed: unknown;
	try {
		parsed = JSON.parse(signature);
	} catch {
		return undefined;
	}
	if (!parsed || typeof parsed !== "object") {
		return undefined;
	}
	const candidate = parsed as {
		type?: unknown;
		id?: unknown;
		summary?: unknown;
		encrypted_content?: unknown;
		content?: unknown;
	};
	if (candidate.type !== "reasoning" || typeof candidate.id !== "string" || candidate.id.length === 0) {
		return undefined;
	}
	if (!Array.isArray(candidate.summary) || !candidate.summary.every(isValidSummaryItem)) {
		return undefined;
	}
	if (
		candidate.encrypted_content !== undefined &&
		candidate.encrypted_content !== null &&
		typeof candidate.encrypted_content !== "string"
	) {
		return undefined;
	}
	if (candidate.content !== undefined && !Array.isArray(candidate.content)) {
		return undefined;
	}
	return parsed as ResponseReasoningItem;
}
