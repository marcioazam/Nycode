import type { Readable } from "node:stream";
import { StringDecoder } from "node:string_decoder";

/**
 * Serialize a single strict JSONL record.
 *
 * Framing is LF-only. Payload strings may contain other Unicode separators such as
 * U+2028 and U+2029. Clients must split records on `\n` only.
 */
export function serializeJsonLine(value: unknown): string {
	return `${JSON.stringify(value)}\n`;
}

/**
 * Attach an LF-only JSONL reader to a stream.
 *
 * This intentionally does not use Node readline. Readline splits on additional
 * Unicode separators that are valid inside JSON strings and therefore does not
 * implement strict JSONL framing.
 */
export function attachJsonlLineReader(stream: Readable, onLine: (line: string) => void): () => void {
	const decoder = new StringDecoder("utf8");
	let pendingChunks: string[] = [];

	const emitLine = (line: string) => {
		onLine(line.endsWith("\r") ? line.slice(0, -1) : line);
	};

	const onData = (chunk: string | Buffer) => {
		const text = typeof chunk === "string" ? chunk : decoder.write(chunk);
		if (text.length === 0) return;

		let newlineIndex = text.indexOf("\n");
		if (newlineIndex === -1) {
			pendingChunks.push(text);
			return;
		}

		const prefix = pendingChunks.length > 0 ? pendingChunks.join("") : "";
		pendingChunks = [];
		emitLine(prefix + text.slice(0, newlineIndex));

		let start = newlineIndex + 1;
		while (true) {
			newlineIndex = text.indexOf("\n", start);
			if (newlineIndex === -1) break;
			emitLine(text.slice(start, newlineIndex));
			start = newlineIndex + 1;
		}

		if (start < text.length) {
			pendingChunks.push(text.slice(start));
		}
	};

	const onEnd = () => {
		const tail = decoder.end();
		if (tail.length > 0) pendingChunks.push(tail);
		if (pendingChunks.length > 0) {
			const finalLine = pendingChunks.join("");
			pendingChunks = [];
			if (finalLine.length > 0) {
				emitLine(finalLine);
			}
		}
	};

	stream.on("data", onData);
	stream.on("end", onEnd);

	return () => {
		stream.off("data", onData);
		stream.off("end", onEnd);
	};
}
