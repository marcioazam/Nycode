// Codex SSE response parsing and processing.

import type { AssistantMessage } from "../../../types/messages.ts";
import type { Model } from "../../../types/model-types.ts";
import { formatThrownValue } from "../../../utils/errors/diagnostics.ts";
import type { AssistantMessageEventStream } from "../../../utils/stream/event-stream.ts";
import { withEnvStreamIdleTimeout } from "../../../utils/stream/stream-idle.ts";
import { processResponsesStream } from "../../openai/responses/process-stream.ts";
import { CodexProtocolError } from "../codex-errors.ts";
import type { OpenAICodexResponsesOptions } from "../codex-types.ts";
import { mapCodexEvents } from "./codex-events.ts";
import { applyServiceTierPricing, resolveCodexServiceTier } from "./service-tier.ts";

export async function processStream(
	response: Response,
	output: AssistantMessage,
	stream: AssistantMessageEventStream,
	model: Model<"openai-codex-responses">,
	grammarToolInputProperties: ReadonlyMap<string, string>,
	options?: OpenAICodexResponsesOptions,
): Promise<void> {
	await processResponsesStream(
		mapCodexEvents(
			withEnvStreamIdleTimeout(parseSSE(response, options?.signal), options?.env, options?.signal),
			output,
			model,
			options?.onProviderStreamEvent,
		),
		output,
		stream,
		model,
		{
			...(options?.serviceTier === undefined ? {} : { serviceTier: options.serviceTier }),
			grammarToolInputProperties,
			resolveServiceTier: resolveCodexServiceTier,
			applyServiceTierPricing: (usage, serviceTier) => applyServiceTierPricing(usage, serviceTier, model),
		},
	);
}

const SSE_EVENT_BOUNDARY = /\r\n\r\n|\r\n\r|\r\n\n|\r\r\n|\n\r\n|\r\r|\n\r|\n\n/u;

const SSE_LINE_BREAK = /\r\n|\r|\n/u;

// Bound on the text of one event still waiting for its blank-line terminator: a server that never ends an event must not
// grow the buffer without limit. Complete events in one chunk are drained first, so only the unfinished remainder counts.
const MAX_SSE_PENDING_EVENT_CHARS = 16 * 1024 * 1024;

function findSSEEventBoundary(buffer: string, done: boolean): { index: number; length: number } | undefined {
	const match = SSE_EVENT_BOUNDARY.exec(buffer);
	if (match?.index === undefined) return undefined;
	// A trailing CR may be the first byte of a CRLF sequence split across chunks.
	if (!done && match.index + match[0].length === buffer.length && buffer.endsWith("\r")) {
		return undefined;
	}
	return { index: match.index, length: match[0].length };
}

function parseSSEChunk(chunk: string): Record<string, unknown> | undefined {
	const dataLines = chunk
		.split(SSE_LINE_BREAK)
		.filter((l) => l.startsWith("data:"))
		.map((l) => l.slice(5).trim());
	if (dataLines.length === 0) return undefined;
	const data = dataLines.join("\n").trim();
	if (!data || data === "[DONE]") return undefined;
	try {
		return JSON.parse(data) as Record<string, unknown>;
	} catch (cause) {
		throw new CodexProtocolError(`Invalid Codex SSE JSON: ${formatThrownValue(cause)}`, {
			cause,
			payload: data,
		});
	}
}

async function* parseSSE(response: Response, signal?: AbortSignal): AsyncGenerator<Record<string, unknown>> {
	if (!response.body) return;

	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	const onAbort = () => {
		void reader.cancel().catch(() => {});
	};
	signal?.addEventListener("abort", onAbort, { once: true });

	try {
		while (true) {
			if (signal?.aborted) {
				throw new Error("Request was aborted");
			}
			const { done, value } = await reader.read();
			if (signal?.aborted) {
				throw new Error("Request was aborted");
			}
			buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });

			let boundary = findSSEEventBoundary(buffer, done);
			while (boundary) {
				const chunk = buffer.slice(0, boundary.index);
				buffer = buffer.slice(boundary.index + boundary.length);
				const parsed = parseSSEChunk(chunk);
				if (parsed) yield parsed;
				boundary = findSSEEventBoundary(buffer, done);
			}

			if (!done && buffer.length > MAX_SSE_PENDING_EVENT_CHARS) {
				throw new CodexProtocolError(
					`Codex SSE event larger than ${MAX_SSE_PENDING_EVENT_CHARS} characters without a terminator`,
				);
			}

			if (done) {
				if (buffer.trim()) {
					const parsed = parseSSEChunk(buffer);
					if (parsed) yield parsed;
				}
				break;
			}
		}
	} finally {
		signal?.removeEventListener("abort", onAbort);
		try {
			await reader.cancel();
		} catch {
			// The stream already errored or closed: there is nothing left to cancel.
		}
		try {
			reader.releaseLock();
		} catch {
			// Nothing to release when the reader no longer holds the lock.
		}
	}
}
