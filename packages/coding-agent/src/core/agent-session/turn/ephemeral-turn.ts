import { type AgentMessage, filterProviderReplayMessages } from "@nycode/agent-core";
import {
	type Api,
	type Context,
	getCurrentTools,
	type ImageContent,
	type ModelsApiStreamOptions,
	normalizeContext,
} from "@nycode/ai";
import { convertToLlm } from "../../session/messages.ts";

/** Whether `messages` begins with a persisted leading `system` transcript message whose prefix can be reused warm. */
export function hasWarmSessionPrefix(messages: readonly { role?: string }[]): boolean {
	return messages.length > 0 && messages[0]?.role === "system";
}

export interface BuildWarmEphemeralRequestOptions {
	sessionMessages: AgentMessage[];
	promptText: string;
	promptImages?: ImageContent[];
	signal?: AbortSignal;
	sessionId?: string;
}

export interface WarmEphemeralRequest {
	context: Context;
	options: ModelsApiStreamOptions<Api>;
}

/**
 * Build an ephemeral side-turn request that preserves the active session's cached prefix
 * (`system` + `toolsAdded` + conversation messages) without mutating session history or
 * server-side continuation threads (`disableContinuation: true`).
 */
export function buildWarmEphemeralRequest(input: BuildWarmEphemeralRequestOptions): WarmEphemeralRequest {
	const replayMessages = filterProviderReplayMessages(convertToLlm(input.sessionMessages));
	const hasTools = getCurrentTools(replayMessages).length > 0;
	const userContent = [{ type: "text" as const, text: input.promptText }, ...(input.promptImages ?? [])];
	const context = normalizeContext({
		messages: [
			...replayMessages,
			{
				role: "user",
				content: userContent,
				timestamp: Date.now(),
			},
		],
	});
	const options: ModelsApiStreamOptions<Api> = {
		disableContinuation: true,
		...(input.signal ? { signal: input.signal } : {}),
		...(input.sessionId ? { sessionId: input.sessionId } : {}),
		...(hasTools ? { toolChoice: "none" as const } : {}),
	};
	return { context, options };
}
