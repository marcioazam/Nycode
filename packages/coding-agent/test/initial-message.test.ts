import { describe, expect, test } from "vitest";
import type { Args } from "../src/cli/args.ts";
import { buildInitialMessage } from "../src/cli/initial-message.ts";

function createArgs(messages: string[] = []): Args {
	return {
		messages: [...messages],
		fileArgs: [],
		unknownFlags: new Map(),
		diagnostics: [],
	};
}

describe("buildInitialMessage", () => {
	test("merges piped stdin with the first CLI message into one prompt", () => {
		const parsed = createArgs(["Summarize the text given"]);
		const result = buildInitialMessage({
			parsed,
			stdinContent: "README contents\n",
		});

		expect(result.initialMessage).toBe("README contents\nSummarize the text given");
		expect(parsed.messages).toEqual([]);
	});

	test("uses stdin as the initial prompt when no CLI message is present", () => {
		const parsed = createArgs();
		const result = buildInitialMessage({
			parsed,
			stdinContent: "README contents",
		});

		expect(result.initialMessage).toBe("README contents");
		expect(parsed.messages).toEqual([]);
	});

	test("combines stdin, file text, and first CLI message in one prompt", () => {
		const parsed = createArgs(["Explain it", "Second message"]);
		const result = buildInitialMessage({
			parsed,
			stdinContent: "stdin\n",
			fileText: "file\n",
		});

		expect(result.initialMessage).toBe("stdin\nfile\nExplain it");
		expect(parsed.messages).toEqual(["Second message"]);
	});

	test("inserts a newline separator when stdin or file text lacks a trailing newline", () => {
		const fromStdin = buildInitialMessage({
			parsed: createArgs(["summarize this"]),
			stdinContent: "data",
		});
		expect(fromStdin.initialMessage).toBe("data\nsummarize this");

		const fromAll = buildInitialMessage({
			parsed: createArgs(["explain"]),
			stdinContent: "stdin",
			fileText: "file",
		});
		expect(fromAll.initialMessage).toBe("stdin\nfile\nexplain");

		const withEmptyStdin = buildInitialMessage({
			parsed: createArgs(["summarize this"]),
			stdinContent: "",
		});
		expect(withEmptyStdin.initialMessage).toBe("summarize this");
	});
});
