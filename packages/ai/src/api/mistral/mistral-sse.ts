// Mistral server-sent event reading: bounded buffering, event boundaries and event parsing.

import { truncateErrorText } from "../../utils/errors/error-body.ts";
import { isMistralRecord, MAX_MISTRAL_ERROR_BODY_CHARS, type MistralCompletionEvent } from "./mistral-wire.ts";

const MISTRAL_STREAM_DONE = Symbol("mistral-stream-done");

/** A completion chunk is a few kilobytes; an event that grows past this is a broken or hostile stream. */
const MAX_MISTRAL_EVENT_CHARS = 16 * 1024 * 1024;

const MISTRAL_EVENT_BOUNDARY = /\r\n\r\n|\r\n\r|\r\n\n|\r\r\n|\n\r\n|\r\r|\n\r|\n\n/gu;

/** The longest boundary is four characters, so a rescan of a grown buffer may start three characters back. */
const MISTRAL_BOUNDARY_OVERLAP = 3;

function oversizedEventError(): Error {
	return new Error(`Mistral stream event exceeded ${MAX_MISTRAL_EVENT_CHARS} characters`);
}

export async function* readMistralEvents(
	body: ReadableStream<Uint8Array>,
	signal: AbortSignal,
): AsyncGenerator<MistralCompletionEvent> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	let scanFrom = 0;
	const onAbort = () => {
		void reader.cancel().catch(() => {});
	};
	signal.addEventListener("abort", onAbort, { once: true });

	try {
		while (true) {
			if (signal.aborted) throw signal.reason;
			const { done, value } = await reader.read();
			if (signal.aborted) throw signal.reason;
			buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });

			let boundary = findMistralEventBoundary(buffer, scanFrom);
			while (boundary) {
				if (boundary.index > MAX_MISTRAL_EVENT_CHARS) throw oversizedEventError();
				const event = parseMistralEvent(buffer.slice(0, boundary.index));
				buffer = buffer.slice(boundary.index + boundary.length);
				if (event === MISTRAL_STREAM_DONE) return;
				if (event) yield event;
				boundary = findMistralEventBoundary(buffer, 0);
			}
			if (buffer.length > MAX_MISTRAL_EVENT_CHARS) throw oversizedEventError();
			scanFrom = Math.max(0, buffer.length - MISTRAL_BOUNDARY_OVERLAP);

			if (done) break;
		}

		if (buffer.trim()) {
			const event = parseMistralEvent(buffer);
			if (event !== MISTRAL_STREAM_DONE && event) yield event;
		}
	} finally {
		signal.removeEventListener("abort", onAbort);
		await reader.cancel().catch(() => {});
		reader.releaseLock();
	}
}

function findMistralEventBoundary(buffer: string, from: number): { index: number; length: number } | undefined {
	MISTRAL_EVENT_BOUNDARY.lastIndex = from;
	const match = MISTRAL_EVENT_BOUNDARY.exec(buffer);
	return match === null ? undefined : { index: match.index, length: match[0].length };
}

function parseMistralEvent(raw: string): MistralCompletionEvent | typeof MISTRAL_STREAM_DONE | undefined {
	const data = raw
		.split(/\r\n|\r|\n/u)
		.filter((line) => line.startsWith("data:"))
		.map((line) => line.slice(5).trimStart())
		.join("\n")
		.trim();
	if (!data) return undefined;
	if (data === "[DONE]") return MISTRAL_STREAM_DONE;

	const parsed: unknown = JSON.parse(data);
	if (!isMistralRecord(parsed) || !Array.isArray(parsed.choices)) {
		// Mistral reports a failure in the middle of a stream as `{"object":"error","message":...}`.
		if (isMistralRecord(parsed) && typeof parsed.message === "string") {
			throw new Error(`Mistral stream error: ${truncateErrorText(parsed.message, MAX_MISTRAL_ERROR_BODY_CHARS)}`);
		}
		throw new Error("Invalid Mistral streaming event");
	}
	// Wire input: the checks above are the whole validation; the rest is read defensively by the consumer.
	return { data: parsed as MistralCompletionEvent["data"] };
}
