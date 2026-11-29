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
	let initialMessage: string | undefined;
	const appendPart = (part: string) => {
		if (initialMessage === undefined) {
			initialMessage = part;
		} else if (initialMessage.length > 0 && part.length > 0 && !initialMessage.endsWith("\n")) {
			initialMessage += `\n${part}`;
		} else {
			initialMessage += part;
		}
	};

	if (stdinContent !== undefined) {
		appendPart(stdinContent);
	}
	if (fileText) {
		appendPart(fileText);
	}

	if (parsed.messages.length > 0) {
		appendPart(parsed.messages[0]);
		parsed.messages.shift();
	}

	return {
		initialMessage,
		initialImages: fileImages && fileImages.length > 0 ? fileImages : undefined,
	};
}
