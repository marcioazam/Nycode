import type { ResponseReasoningItem } from "openai/resources/responses/responses.js";

/** Parses persisted OpenAI Responses reasoning replay data; malformed or foreign session data is ignored. */
export function parseResponseReasoningSignature(signature: string): ResponseReasoningItem | undefined {
	try {
		const parsed = JSON.parse(signature) as ResponseReasoningItem | undefined;
		return parsed?.type === "reasoning" ? parsed : undefined;
	} catch {
		return undefined;
	}
}
