/**
 * Shared sanitization helpers for invisible Unicode smuggling characters,
 * bidirectional display spoofing (Trojan Source), reserved XML-like tags,
 * and hidden HTML comments outside code spans/fences.
 */

const INVISIBLE_UNICODE_RE =
	/(?:[\u200B\u200C\u2060\uFEFF\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C\u{E0000}-\u{E007F}]|\u200D|[\uFE00-\uFE0F]|[\u{E0100}-\u{E01EF}])/gu;

const SYSTEM_REMINDER_TAG_RE = /<(\/?system-reminder\b[^>]*)>/gi;

/** Strip invisible Unicode tag, zero-width, variation-selector, and bidi control characters. */
export function stripInvisibleChars(text: string): string {
	return text.replace(INVISIBLE_UNICODE_RE, "");
}

/**
 * Neutralize `<system-reminder>` and `</system-reminder>` tags in untrusted text
 * (hooks, memory, subagent outputs), after stripping invisible chars that could split the tag name.
 */
export function escapeSystemReminderTags(text: string): string {
	return stripInvisibleChars(text).replace(SYSTEM_REMINDER_TAG_RE, "&lt;$1&gt;");
}

/**
 * `escapeSystemReminderTags` for tool output (MCP, web): text without a reminder tag comes back unchanged, so a
 * BOM or a zero-width joiner the model must reproduce in a later edit survives.
 */
export function neutralizeSystemReminderTags(text: string): string {
	const stripped = stripInvisibleChars(text);
	const escaped = stripped.replace(SYSTEM_REMINDER_TAG_RE, "&lt;$1&gt;");
	return escaped === stripped ? text : escaped;
}

/**
 * Strip `<!-- ... -->` HTML comments from markdown text while preserving comments
 * inside fenced code blocks (``` or ~~~) and inline backtick code spans.
 */
export function stripHiddenHtmlComments(markdown: string): string {
	const lines = markdown.split("\n");
	const out: string[] = [];
	let inFence = false;
	let fenceChar = "";
	let fenceLen = 0;

	// Track multi-line HTML comments outside code blocks.
	let inComment = false;

	for (const line of lines) {
		if (!inComment) {
			const trimmed = line.trimStart();
			const fenceMatch = /^(`{3,}|~{3,})/.exec(trimmed);
			if (fenceMatch) {
				const ticks = fenceMatch[1]!;
				if (!inFence) {
					inFence = true;
					fenceChar = ticks[0]!;
					fenceLen = ticks.length;
					out.push(line);
					continue;
				}
				if (ticks[0] === fenceChar && ticks.length >= fenceLen && trimmed.slice(ticks.length).trim() === "") {
					inFence = false;
					out.push(line);
					continue;
				}
			}
		}

		if (inFence) {
			out.push(line);
			continue;
		}

		let result = "";
		let i = 0;
		let inlineTicks = 0;
		while (i < line.length) {
			if (inComment) {
				const endIdx = line.indexOf("-->", i);
				if (endIdx === -1) {
					i = line.length;
					break;
				}
				inComment = false;
				i = endIdx + 3;
				continue;
			}

			if (line[i] === "`") {
				let j = i;
				while (j < line.length && line[j] === "`") j++;
				const count = j - i;
				if (inlineTicks === 0) inlineTicks = count;
				else if (inlineTicks === count) inlineTicks = 0;
				result += line.slice(i, j);
				i = j;
				continue;
			}

			if (inlineTicks === 0 && line.startsWith("<!--", i)) {
				const endIdx = line.indexOf("-->", i + 4);
				if (endIdx === -1) {
					inComment = true;
					i = line.length;
					break;
				}
				i = endIdx + 3;
				continue;
			}

			result += line[i]!;
			i++;
		}
		out.push(result);
	}

	return out.join("\n");
}
