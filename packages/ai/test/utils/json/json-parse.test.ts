import { describe, expect, it } from "vitest";
import { parseStreamingJson, parseToolCallArguments } from "../../../src/utils/json/json-parse.ts";

describe("parseStreamingJson", () => {
	// partial-json assigns `obj["__proto__"] = value`, which swaps the prototype; JSON.parse keeps an own member.
	it("keeps an own `__proto__` member of a truncated object, as JSON.parse does", () => {
		const parsed = parseStreamingJson<Record<string, unknown>>('{"__proto__":{"polluted":true},"a":1');
		expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
		expect(Object.hasOwn(parsed, "__proto__")).toBe(true);
		expect(Object.getOwnPropertyDescriptor(parsed, "__proto__")?.value).toEqual({ polluted: true });
		expect(parsed.polluted).toBeUndefined();
		expect(parsed.a).toBe(1);
		expect(({} as Record<string, unknown>).polluted).toBeUndefined();
	});

	it("keeps a nested `__proto__` member and an array value", () => {
		const parsed = parseStreamingJson<{ list: Array<Record<string, unknown>>; inner: Record<string, unknown> }>(
			'{"list":[{"__proto__":{"x":1},"k":2}],"inner":{"__proto__":[1,2]},"z":',
		);
		const item = parsed.list[0] as Record<string, unknown>;
		expect(Object.getPrototypeOf(item)).toBe(Object.prototype);
		expect(Object.getOwnPropertyDescriptor(item, "__proto__")?.value).toEqual({ x: 1 });
		expect(item.k).toBe(2);
		expect(Object.getPrototypeOf(parsed.inner)).toBe(Object.prototype);
		expect(Object.getOwnPropertyDescriptor(parsed.inner, "__proto__")?.value).toEqual([1, 2]);
	});

	// #10868
	it("keeps invalid \\u escapes as literal text without dropping fields", () => {
		expect(parseStreamingJson(String.raw`{"text":"\url{x}"}`)).toEqual({ text: "\\url{x}" });
		expect(parseStreamingJson(String.raw`{"path":"a.tex","content":"\usepackage{x}","mode":"w"}`)).toEqual({
			path: "a.tex",
			content: "\\usepackage{x}",
			mode: "w",
		});
	});

	it("decodes valid \\u escapes", () => {
		expect(parseStreamingJson(String.raw`{"text":"caf\u00e9 \url"}`)).toEqual({ text: "café \\url" });
	});

	it("omits a \\u escape that is cut off mid-stream", () => {
		expect(parseStreamingJson(String.raw`{"text":"ab\u00`)).toEqual({ text: "ab" });
	});
});

// #10897
describe("parseToolCallArguments", () => {
	it("parses complete JSON and repairs invalid escapes", () => {
		expect(parseToolCallArguments(String.raw`{"kind":"seek","note":"\url"}`)).toEqual({
			arguments: { kind: "seek", note: "\\url" },
		});
	});

	it("uses empty arguments for empty text", () => {
		expect(parseToolCallArguments("")).toEqual({ arguments: {} });
	});

	it("does not keep the valid prefix of malformed JSON", () => {
		const raw = '{"action":"apply","actions":[{"kind":"seek","time":.5}]}';
		const result = parseToolCallArguments(raw);
		expect(result.arguments).toEqual({});
		expect(result.argumentsError).toMatch(/\n\nReceived arguments:\n/);
		expect(result.argumentsError?.endsWith(raw)).toBe(true);
	});

	it("does not complete cut-off JSON", () => {
		const raw = '{"kind":"seek","clipId":"clip-fl';
		const result = parseToolCallArguments(raw);
		expect(result.arguments).toEqual({});
		expect(result.argumentsError?.endsWith(raw)).toBe(true);
	});

	it("rejects JSON that is not an object", () => {
		expect(parseToolCallArguments("[1,2]")).toEqual({
			arguments: {},
			argumentsError: "Tool arguments must be a JSON object\n\nReceived arguments:\n[1,2]",
		});
	});
});
