import { parse } from "yaml";
import { stripBom } from "./bom.ts";

type ParsedFrontmatter<T extends Record<string, unknown>> = {
	frontmatter: T;
	body: string;
};

const normalizeNewlines = (value: string): string => value.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

// A delimiter is a whole `---` line (trailing blanks allowed): `---- rule` or `--- text` open nothing.
const OPENING_DELIMITER = /^---[ \t]*\n/;
const CLOSING_DELIMITER = /\n---[ \t]*(?=\n|$)/;

const extractFrontmatter = (content: string): { yamlString: string | null; body: string } => {
	const normalized = normalizeNewlines(stripBom(content));

	const opening = OPENING_DELIMITER.exec(normalized);
	if (!opening) {
		return { yamlString: null, body: normalized };
	}

	// Search from the opener's newline, so `---\n---` is an empty header.
	const headerStart = opening[0].length;
	const closing = CLOSING_DELIMITER.exec(normalized.slice(headerStart - 1));
	if (!closing) {
		return { yamlString: null, body: normalized };
	}
	const endIndex = headerStart - 1 + closing.index;

	return {
		// A slice keeps the whole file alive (JSC and V8 substrings point into their source), and so would every
		// parsed value: copying the header lets callers keep `name`/`description` without the body (170 skills: ~4 MB).
		yamlString: Buffer.from(normalized.slice(headerStart, Math.max(headerStart, endIndex))).toString(),
		body: normalized.slice(endIndex + closing[0].length).trim(),
	};
};

// yaml rejects an implicit key over 1024 characters, so a longer one falls back to it. One separating space, then the
// rest: a ` +(.*)` group backtracks over the whole run of spaces when `$` fails (a U+2028 in the value), which is
// quadratic, so the remaining separation spaces are trimmed by `trimSpaces` instead.
const PLAIN_LINE = /^([A-Za-z_][A-Za-z0-9_-]{0,1023}):(?: (.*))?$/;
const BLANK_LINE = /^ *$/;
// A key YAML resolves to a non-string, or `__proto__`, falls back to the parser.
const SPECIAL_KEY = /^(?:true|false|null|__proto__)$/i;
// The spellings of the YAML 1.2 core schema; every other spelling (`yes`, `TRUE_`, `nUll`) is a plain string.
const TRUE_VALUE = /^(?:true|True|TRUE)$/;
const FALSE_VALUE = /^(?:false|False|FALSE)$/;
const NULL_VALUE = /^(?:null|Null|NULL|~)?$/;
// Anything a plain scalar cannot start with, and numbers (decimal, hex, octal, floats, `.inf`, `.nan`).
const NON_PLAIN_START = /^[-+.\d"'[\]{}|>&*!%@`#,?:=]/;
// `: ` starts a nested mapping and ` #` a comment; `a:b` and `a#b` stay plain text.
const NON_PLAIN_SEQUENCE = /:(?: |$)| #/;
const NON_PLAIN_CHARACTER = /[\t\u0000-\u001f\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/;

/** `value` without leading and trailing ASCII spaces, in linear time: `/ +$/` backtracks quadratically on spaces before
 * a non-space, and `trim()` would also strip the Unicode spaces YAML keeps as content. */
const trimSpaces = (value: string): string => {
	let start = 0;
	let end = value.length;
	while (start < end && value.charCodeAt(start) === 32) start++;
	while (end > start && value.charCodeAt(end - 1) === 32) end--;
	return value.slice(start, end);
};

/**
 * Fast path for the plain subset: every line is `key: value` with a single-line plain string, boolean or null value.
 * Anything else (quotes, `: ` or ` #` in a value, lists, block scalars, anchors, indentation, numbers, duplicate keys)
 * returns undefined and the caller falls back to the `yaml` parser, so the result is always what `yaml` would produce
 * (checked on every skill, agent, command and prompt file in the repo and the agent home).
 */
export const parsePlainFrontmatter = (yamlString: string): Record<string, string | boolean | null> | undefined => {
	const result: Record<string, string | boolean | null> = {};
	let count = 0;
	for (const line of yamlString.split("\n")) {
		// YAML ignores only space and tab: other Unicode whitespace (NBSP, U+3000, ...) is content, so `trim()` would diverge.
		if (BLANK_LINE.test(line)) continue;
		const match = PLAIN_LINE.exec(line);
		if (!match) return undefined;
		const key = match[1] as string;
		if (SPECIAL_KEY.test(key) || Object.hasOwn(result, key)) return undefined;
		const value = trimSpaces(match[2] ?? "");
		if (TRUE_VALUE.test(value)) result[key] = true;
		else if (FALSE_VALUE.test(value)) result[key] = false;
		else if (NULL_VALUE.test(value)) result[key] = null;
		else if (
			NON_PLAIN_START.test(value) ||
			NON_PLAIN_CHARACTER.test(value) ||
			NON_PLAIN_SEQUENCE.test(value) ||
			/^(?:true|false|null)$/i.test(value)
		)
			return undefined;
		else result[key] = value;
		count++;
	}
	return count > 0 ? result : undefined;
};

export const parseFrontmatter = <T extends Record<string, unknown> = Record<string, unknown>>(
	content: string,
): ParsedFrontmatter<T> => {
	const { yamlString, body } = extractFrontmatter(content);
	if (!yamlString) {
		return { frontmatter: {} as T, body };
	}
	const parsed = parsePlainFrontmatter(yamlString) ?? parse(yamlString);
	return { frontmatter: (parsed ?? {}) as T, body };
};

export const stripFrontmatter = (content: string): string => parseFrontmatter(content).body;
