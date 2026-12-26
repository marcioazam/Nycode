// A Python call that a library refuses for a missing required argument is often silenced with any value that runs, and
// the result is then wrong without an error: the `bash` result says to read what the argument does first (ADR-0067).
import { afterEach, describe, expect, it, vi } from "vitest";
import { withMissingArgumentNote } from "../../../../src/core/agent-session/tools/missing-argument-note.ts";

const text = (value: string) => ({ type: "text" as const, text: value });
const traceback = (error: string) => [
	text(
		`Traceback (most recent call last):\n  File "/app/r.py", line 5, in <module>\n${error}\n\nCommand exited with code 1`,
	),
];
const noteOf = (error: string, toolName = "bash") => {
	const content = traceback(error);
	const noted = withMissingArgumentNote(toolName, content);
	if (noted === content) return undefined;
	expect(noted.slice(0, -1)).toEqual(content);
	return (noted.at(-1) as { text: string }).text;
};

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("withMissingArgumentNote", () => {
	it("adds one block that names the argument and leaves the result as it was", () => {
		expect(noteOf("TypeError: Model.encode() missing 1 required keyword-only argument: 'task_name'")).toBe(
			"[`task_name`: a required argument that you did not set can change what the call returns. Read what it and the arguments next to it do (help(), the docstring or the source), then set every one that describes your input, the optional ones too: a placeholder, or one left out, can give a wrong result without an error. If the library has a setting for your kind of input, use it even when the task does not mention it.]",
		);
	});

	it("names every argument of a call that misses several", () => {
		expect(noteOf("TypeError: f() missing 2 required positional arguments: 'left' and 'right'")).toMatch(
			/^\[`left`, `right`: /,
		);
		expect(noteOf("TypeError: f() missing 3 required keyword-only arguments: 'a', 'b', and 'c'")).toMatch(
			/^\[`a`, `b`, `c`: /,
		);
	});

	it("reads the last error when the output holds several", () => {
		expect(
			noteOf(
				"TypeError: f() missing 1 required positional argument: 'first'\nTypeError: f() missing 1 required positional argument: 'last'",
			),
		).toMatch(/^\[`last`: /);
	});

	it("reads pytest's error line, not the summary line that pytest cuts at the terminal width", () => {
		expect(
			noteOf(
				"E       TypeError: f() missing 1 required positional argument: 'task_name'\nFAILED t.py::test_t - TypeError: f() missing 1 required positional argument: ...",
			),
		).toMatch(/^\[`task_name`: /);
	});

	it("names an argument whose name is not ASCII", () => {
		expect(noteOf("TypeError: média() missing 2 required positional arguments: 'início' and 'fim'")).toMatch(
			/^\[`início`, `fim`: /,
		);
	});

	it("says nothing when the last error is of the agent's own code, whatever came before it", () => {
		const library = "TypeError: f() missing 1 required positional argument: 'x'";
		expect(noteOf(`${library}\nTypeError: <lambda>() missing 1 required positional argument: 'y'`)).toBeUndefined();
		expect(noteOf(`${library}\nTypeError: A.m() missing 1 required positional argument: 'self'`)).toBeUndefined();
	});

	it.each([
		["another TypeError", "TypeError: f() takes 1 positional argument but 2 were given"],
		[
			"a lambda or a local function: the agent's own code",
			"TypeError: <lambda>() missing 1 required positional argument: 'b'",
		],
		[
			"a function defined inside another",
			"TypeError: run.<locals>.step() missing 1 required positional argument: 'b'",
		],
		["a method called on its class", "TypeError: Model.encode() missing 1 required positional argument: 'self'"],
		["prose that quotes only part of the error", "it says missing 1 required positional argument: 'b'"],
		[
			"source code or prose that quotes the error",
			"raise X(\"TypeError: f() missing 1 required positional argument: 'b'\")",
		],
	])("says nothing for %s", (_case, error) => {
		expect(noteOf(error)).toBeUndefined();
	});

	it("says nothing for another tool, an image block or NYCODE_BASH_ARG_NOTE=0", () => {
		const error = "TypeError: f() missing 1 required positional argument: 'x'";
		expect(noteOf(error, "read")).toBeUndefined();
		const image = [{ type: "image" as const, data: "", mimeType: "image/png" }];
		expect(withMissingArgumentNote("bash", image)).toBe(image);
		vi.stubEnv("NYCODE_BASH_ARG_NOTE", "0");
		expect(noteOf(error)).toBeUndefined();
	});
});
