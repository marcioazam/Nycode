import type { ImageContent, SystemMessage, TextContent, ThinkingContent, ToolCall } from "../../types/messages.ts";

/**
 * Explicit boundary dividing static, globally cacheable system prompt content from dynamic,
 * session- or workspace-specific content. Providers that support multiple system blocks (such as
 * Anthropic Messages) split on this marker to place independent prompt-cache breakpoints.
 */
export const SYSTEM_PROMPT_DYNAMIC_BOUNDARY = "__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__";

type Content = TextContent | ImageContent | ThinkingContent | ToolCall;

/** Extract and join text from message content. */
export function contentText(content: string | readonly Content[], separator = "\n"): string {
	if (typeof content === "string") return content;
	return content
		.filter((block) => block.type === "text")
		.map((block) => block.text)
		.join(separator);
}

/** Render a system message as a complete prompt: its content followed by its sections. */
export function getSystemMessageText(message: SystemMessage): string {
	const parts = [contentText(message.content)];
	for (const text of Object.values(message.sections ?? {})) {
		if (text !== null) parts.push(text);
	}
	return parts.filter((part) => part.length > 0).join("\n\n");
}

/**
 * Render a later system message for APIs that accept system messages mid-conversation.
 * Section changes are framed by name so the model can relate them to the leading prompt.
 * A `sectionUpdates` note replaces the full text of its section here, and only here.
 * This framing is request-time only and may change between versions.
 */
export function renderSystemMessageUpdate(message: SystemMessage): string {
	const parts: string[] = [];
	const text = contentText(message.content);
	if (text.length > 0) parts.push(text);
	for (const [name, value] of Object.entries(message.sections ?? {})) {
		const note = message.sectionUpdates?.[name];
		if (value === null) parts.push(`Removed system prompt section "${name}".`);
		else if (note === undefined) parts.push(`Updated system prompt section "${name}":\n\n${value}`);
		// A note describes the change; the model still holds the section as it last saw it.
		else
			parts.push(
				`Changes to system prompt section "${name}" (apply them to the section as you last saw it):\n\n${note}`,
			);
	}
	return parts.join("\n\n");
}

/**
 * `text.slice(start, end)` as a string of its own. V8 represents a slice of 13 or more characters as a view that keeps
 * all of `text` alive, so a short excerpt kept from a large text (a 500-character error message cut from a megabyte
 * response body) would keep the whole text alive as long as the excerpt lives. Appending a character and slicing it off
 * again makes V8 copy just the slice.
 */
export function ownedSlice(text: string, start: number, end = text.length): string {
	return `${text.slice(start, end)} `.slice(0, -1);
}

/** `String(value)` that never throws: falls back to the `Object.prototype.toString` tag, then to a constant. */
export function safeString(value: unknown): string {
	try {
		return String(value);
	} catch {
		// An object without a prototype has no primitive conversion.
	}
	try {
		return Object.prototype.toString.call(value);
	} catch {
		return "[unserializable]"; // a revoked Proxy or a throwing `Symbol.toStringTag`
	}
}

const SENSITIVE_QUERY_PARAM =
	/(?:^|[-_])(api[-_]?key|access[-_]?token|refresh[-_]?token|id[-_]?token|client[-_]?secret|secret|token|password|passwd|credential|authorization|sig|signature|x-amz-signature)(?:$|[-_])/i;

function maskUrlCredentials(rawUrl: string): string {
	try {
		const url = new URL(rawUrl);
		let changed = false;
		if (url.username || url.password) {
			url.username = "***";
			url.password = "";
			changed = true;
		}
		// One rebuild of the query: `searchParams.set` re-serializes the whole query for each sensitive key (quadratic).
		const query = new URLSearchParams();
		let queryChanged = false;
		for (const [key, value] of url.searchParams) {
			const sensitive = SENSITIVE_QUERY_PARAM.test(key);
			query.append(key, sensitive ? "<redacted>" : value);
			queryChanged ||= sensitive;
		}
		if (queryChanged) {
			url.search = query.toString();
			changed = true;
		}
		return changed ? url.toString() : rawUrl;
	} catch {
		return rawUrl.replace(/\/\/([^/@\s]+):([^/@\s]*)@/g, "//***@");
	}
}

const SECRET_KEYS =
	"api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|secret|authorization";
// A key may carry a prefix (`openai_api_key`, `x-api-key`). The prefix class excludes quotes, so each quote starts at
// most one run and the scans below stay linear.
const SECRET_KEY = `[A-Za-z0-9_-]*(?:${SECRET_KEYS})`;
// JSON fields, plain and escaped inside a string (`\"key\":\"value\"`). The value runs to its closing quote or the end
// of a truncated text. In the escaped form `\"` closes the value, `\\\"` is a quote inside it, `\\x` an inner escape and
// `\x` an outer one: each unit starts differently, so no quantifier is ambiguous and matching stays linear.
const JSON_SECRET_FIELD = new RegExp(`("${SECRET_KEY}"\\s*:\\s*)"(?:[^"\\\\]|\\\\[\\s\\S])+(?:"|$)`, "gi");
const ESCAPED_JSON_SECRET_FIELD = new RegExp(
	`(\\\\"${SECRET_KEY}\\\\"\\s*:\\s*)\\\\"(?:[^"\\\\]|\\\\\\\\(?:\\\\["\\\\]|[^"\\\\])|\\\\[^"\\\\])+(?:\\\\"|$)`,
	"gi",
);
// Python repr of a dict: single-quoted key, value in single quotes (or double quotes when it holds a single quote).
const REPR_SECRET_FIELD = new RegExp(`('${SECRET_KEY}'\\s*:\\s*)(['"])(?:(?!\\2)[^\\\\]|\\\\[\\s\\S])+(?:\\2|$)`, "gi");
const KEY_VALUE_SECRET = new RegExp(
	`((?:${SECRET_KEYS})\\s*[:=]\\s*["']?)(?!(?:Bearer|Basic)\\b|<redacted>|%3Credacted%3E)([^\\s"'&,;}{]{6,})`,
	"gi",
);

/**
 * Redact bearer tokens, API keys, cloud credentials, PEM private keys, and URL secrets from an
 * untrusted error string, returning an owned slice bounded to `maxChars`.
 */
export function sanitizeErrorText(text: string, maxChars = 500): string {
	if (!text) return "";
	const redacted = text
		// `|$` closes an unterminated key at the end, so the lazy scan never fails and rescans: linear, not quadratic.
		.replace(
			/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g,
			"<redacted-key>",
		)
		.replace(/https?:\/\/[^\s"'<>)\]]+/gi, maskUrlCredentials)
		.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 <redacted>")
		.replace(
			/\b(?:sk-(?:ant-|proj-|live-|test-)?[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g,
			"<redacted>",
		)
		.replace(JSON_SECRET_FIELD, '$1"<redacted>"')
		.replace(ESCAPED_JSON_SECRET_FIELD, '$1\\"<redacted>\\"')
		.replace(REPR_SECRET_FIELD, "$1$2<redacted>$2")
		.replace(KEY_VALUE_SECRET, "$1<redacted>");
	return ownedSlice(redacted, 0, maxChars);
}

/** Remove trailing `/` characters in linear time (a `/\/+$/` replace is quadratic on long slash runs). */
export function stripTrailingSlashes(value: string): string {
	let end = value.length;
	while (end > 0 && value.charCodeAt(end - 1) === 47) end--;
	return value.slice(0, end);
}
