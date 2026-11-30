import type { ImageContent } from "@nycode/ai";
import type { Args } from "./args.ts";

export interface InitialMessageInput {
	parsed: Args;
	fileText?: string;
	fileImages?: ImageContent[];
	stdinContent?: string;
}

export interface InitialMessageResult {
	initialMessage?: string;
	initialImages?: ImageContent[];
}

/**
 * Combine stdin content, @file text, and the first CLI message into a single
 * initial prompt for non-interactive mode.
 */
export function buildInitialMessage({
	parsed,
	fileText,
	fileImages,
	stdinContent,
}: InitialMessageInput): InitialMessageResult {
	const parts: string[] = [];
	const prompt = parsed.messages.length > 0 ? parsed.messages.shift() : undefined;
	// NYCODE_STDIN_FRAMING=1: the prompt first, then the piped data as clearly delimited input (Codex's exec framing).
	if (stdinContent !== undefined && prompt !== undefined && process.env.NYCODE_STDIN_FRAMING === "1") {
		parts.push(fileText ?? "", prompt, `\n\n<stdin>\n${stdinContent.replace(/\n$/, "")}\n</stdin>`);
		return {
			initialMessage: parts.join(""),
			initialImages: fileImages && fileImages.length > 0 ? fileImages : undefined,
		};
	}
	if (stdinContent !== undefined) {
		// The caller trims stdin: without a line break it would run straight into the prompt.
		const followed = fileText !== undefined || prompt !== undefined;
		parts.push(followed && !stdinContent.endsWith("\n") ? `${stdinContent}\n` : stdinContent);
	}
	if (fileText) {
		parts.push(fileText);
	}
	if (prompt !== undefined) {
		parts.push(prompt);
	}

	return {
		initialMessage: parts.length > 0 ? parts.join("") : undefined,
		initialImages: fileImages && fileImages.length > 0 ? fileImages : undefined,
	};
}

/** Text of piped stdin, decoded by its byte order mark (UTF-8, UTF-16LE, UTF-16BE); UTF-8 without one. */
export function decodeStdinBytes(bytes: Buffer): string {
	if (bytes[0] === 0xff && bytes[1] === 0xfe) return bytes.subarray(2).toString("utf16le");
	if (bytes[0] === 0xfe && bytes[1] === 0xff) return Buffer.from(bytes.subarray(2)).swap16().toString("utf16le");
	if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return bytes.subarray(3).toString("utf8");
	return bytes.toString("utf8");
}
