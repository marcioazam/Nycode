import { parse as partialParse } from "partial-json";
import type { ToolCall } from "../../types/messages.ts";

const VALID_JSON_ESCAPES = new Set(['"', "\\", "/", "b", "f", "n", "r", "t"]);

function isControlCharacter(char: string): boolean {
	const codePoint = char.codePointAt(0);
	return codePoint !== undefined && codePoint >= 0x00 && codePoint <= 0x1f;
}

function escapeControlCharacter(char: string): string {
	switch (char) {
		case "\b":
			return "\\b";
		case "\f":
			return "\\f";
		case "\n":
			return "\\n";
		case "\r":
			return "\\r";
		case "\t":
			return "\\t";
		default:
			return `\\u${char.codePointAt(0)?.toString(16).padStart(4, "0") ?? "0000"}`;
	}
}

/**
 * Repairs malformed JSON string literals by:
 * - escaping raw control characters inside strings
 * - doubling backslashes before invalid escape characters
 */
function repairJson(json: string): string {
	let repaired = "";
	let inString = false;

	for (let index = 0; index < json.length; index++) {
		const char = json.charAt(index);

		if (!inString) {
			repaired += char;
			if (char === '"') {
				inString = true;
			}
			continue;
		}

		if (char === '"') {
			repaired += char;
			inString = false;
			continue;
		}

		if (char === "\\") {
			const nextChar = json[index + 1];
			if (nextChar === undefined) {
				repaired += "\\\\";
				continue;
			}

			if (nextChar === "u") {
				const unicodeDigits = json.slice(index + 2, index + 6);
				if (/^[0-9a-fA-F]{4}$/.test(unicodeDigits)) {
					repaired += `\\u${unicodeDigits}`;
					index += 5;
					continue;
				}
			}

			if (VALID_JSON_ESCAPES.has(nextChar)) {
				repaired += `\\${nextChar}`;
				index += 1;
				continue;
			}

			repaired += "\\\\";
			continue;
		}

		repaired += isControlCharacter(char) ? escapeControlCharacter(char) : char;
	}

	return repaired;
}

export function parseJsonWithRepair<T>(json: string): T {
	try {
		return JSON.parse(json) as T;
	} catch (error) {
		const repairedJson = repairJson(json);
		if (repairedJson !== json) {
			return JSON.parse(repairedJson) as T;
		}
		throw error;
	}
}

/**
 * Parses the model's complete arguments text of a finished tool call.
 *
 * Unlike {@link parseStreamingJson}, this never keeps a partially parsed prefix: once the call is
 * finished, text that is not a valid JSON object means the model sent malformed arguments. In that
 * case `arguments` is `{}` and `argumentsError` describes the problem, including the text the
 * model sent, so tool validation can report it back to the model.
 */
export function parseToolCallArguments(json: string | undefined): Pick<ToolCall, "arguments" | "argumentsError"> {
	if (!json?.trim()) return { arguments: {} };
	try {
		let parsed = parseJsonWithRepair<ToolCall["arguments"] | string | null>(json);
		// Some models send the whole object as a JSON string: unwrap one level, and only when it holds an object.
		if (typeof parsed === "string") {
			try {
				const inner: unknown = JSON.parse(parsed);
				if (typeof inner === "object" && inner !== null && !Array.isArray(inner)) {
					parsed = inner as ToolCall["arguments"];
				}
			} catch {
				// Not JSON: the check below rejects the string as before.
			}
		}
		if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
			throw new Error("Tool arguments must be a JSON object");
		}
		return { arguments: parsed };
	} catch (error) {
		return {
			arguments: {},
			argumentsError: `${error instanceof Error ? error.message : String(error)}\n\nReceived arguments:\n${json}`,
		};
	}
}

/**
 * partial-json assigns `obj["__proto__"] = value`, which swaps the object's prototype (an object value) or drops the
 * member (any other value). Moves a swapped prototype back into an own `__proto__` member, as `JSON.parse` keeps it.
 * A `__proto__` member with a non-object value is already lost when partial-json returns, so it stays dropped.
 */
function ownProtoMembers(value: unknown): unknown {
	if (typeof value !== "object" || value === null) return value;
	const container = value as Record<string, unknown>;
	if (!Array.isArray(value)) {
		const proto: unknown = Object.getPrototypeOf(value);
		if (proto !== Object.prototype && proto !== null) {
			Object.setPrototypeOf(value, Object.prototype);
			Object.defineProperty(value, "__proto__", {
				value: proto,
				writable: true,
				enumerable: true,
				configurable: true,
			});
		}
	}
	for (const key of Object.keys(container)) container[key] = ownProtoMembers(container[key]);
	return value;
}

/**
 * Attempts to parse potentially incomplete JSON during streaming.
 * Always returns a valid object, even if the JSON is incomplete.
 *
 * @param partialJson The partial JSON string from streaming
 * @returns Parsed object or empty object if parsing fails
 */
export function parseStreamingJson<T = Record<string, unknown>>(partialJson: string | undefined): T {
	if (!partialJson || partialJson.trim() === "") {
		return {} as T;
	}

	try {
		return parseJsonWithRepair<T>(partialJson);
	} catch {
		try {
			const result = ownProtoMembers(partialParse(partialJson));
			return (result ?? {}) as T;
		} catch {
			try {
				const result = ownProtoMembers(partialParse(repairJson(partialJson)));
				return (result ?? {}) as T;
			} catch {
				return {} as T;
			}
		}
	}
}
