/**
 * Claude's argument scopes for tools whose specifier is neither a bash command nor a
 * file path: `WebFetch(domain:host)`, `Skill(name)`, `Agent(AgentName)`, and
 * `Tool(param:value)` (restricted to declarative `deny` and `ask` rules per CC 2.1.178).
 */

import { isRecord } from "../../../extensions/_shared/util/values.ts";

/** Regex specials except `*`, which carries the rule's own wildcard meaning. */
const escapeExceptStar = (text: string): string => text.replaceAll(/[.+?^${}()|[\]\\]/g, String.raw`\$&`);

/** A hostname pattern segment: `*` matches any text that does not cross a dot. */
const hostPattern = (pattern: string): string => escapeExceptStar(pattern).replaceAll("*", "[^.]*");

/** Lowercased, with the trailing `.` the reference strips from both sides removed. */
const canonicalHost = (host: string): string => host.trim().toLowerCase().replace(/\.$/, "");

/** The hostname of a fetch target, or '' when the url does not parse. */
function hostnameOf(url: string): string {
	try {
		return canonicalHost(new URL(url).hostname);
	} catch {
		return "";
	}
}

/** The host pattern of one `domain:` scope, or undefined for any other spelling. */
function domainPattern(rule: string): string | undefined {
	const trimmed = rule.trim();
	const colon = trimmed.indexOf(":");
	if (colon === -1 || trimmed.slice(0, colon).trim().toLowerCase() !== "domain") return undefined;
	const pattern = canonicalHost(trimmed.slice(colon + 1));
	return pattern === "" ? undefined : pattern;
}

function matchesDomainRule(host: string, rule: string): boolean {
	const pattern = domainPattern(rule);
	if (pattern === undefined) return false;
	if (pattern === "*") return true;
	if (pattern.startsWith("*."))
		// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- hostPattern escapes the domain rule; only `*` becomes a label wildcard
		return new RegExp(String.raw`^(?:[^.]+\.)+${hostPattern(pattern.slice(2))}$`).test(host);
	// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- hostPattern escapes the domain rule; only `*` becomes a label wildcard
	return new RegExp(`^${hostPattern(pattern)}$`).test(host);
}

/** `WebFetch(domain:host)` matching against the URL hostname. */
export function matchesDomainRules(url: string, rules: string[]): boolean {
	const host = hostnameOf(url);
	if (host === "") return false;
	return rules.some((rule) => matchesDomainRule(host, rule));
}

/** `Skill(name)` for exact match, `Skill(name *)` for prefix match with any arguments. */
export function matchesSkillRules(invocation: string, rules: string[]): boolean {
	const call = invocation.trim().replace(/^\//, "").trim();
	if (call === "") return false;
	return rules.some((raw) => {
		const rule = raw.trim();
		if (rule === "") return false;
		if (!rule.endsWith(" *")) return rule === call;
		const prefix = rule.slice(0, -2).trimEnd();
		return prefix !== "" && (call === prefix || call.startsWith(`${prefix} `));
	});
}

/** The `agent` of one call or task entry, when it has one. */
const agentNameOf = (value: unknown): string | undefined => {
	const record = isRecord(value) ? value : undefined;
	return typeof record?.agent === "string" ? record.agent : undefined;
};

/** Every agent name one subagent call names across `agent`, `tasks[].agent` and `chain[].agent`. */
export function agentNamesIn(input: unknown): string[] {
	const raw = isRecord(input) ? input : {};
	const listed = ["tasks", "chain"].flatMap((key) => (Array.isArray(raw[key]) ? (raw[key] as unknown[]) : []));
	return [input, ...listed].map(agentNameOf).filter((name): name is string => name !== undefined);
}

/** `Agent(AgentName)` rules: every agent named in the call must match. */
export function matchesAgentRules(names: string[], rules: string[]): boolean {
	if (names.length === 0) return false;
	return names.every((name) => rules.some((rule) => rule.trim() !== "" && rule.trim() === name.trim()));
}

/** Parsed `Tool(param:value)` rule (only valid in `deny` and `ask` permission lists). */
export interface ParsedParamRule {
	kind: "param";
	param: string;
	pattern: string;
}

/** Primary content fields disallowed in `Tool(param:value)` per CC 2.1.178 (must use native specifier syntax). */
export const CONTENT_PARAMS: ReadonlySet<string> = new Set([
	"command",
	"file_path",
	"path",
	"content",
	"old_string",
	"new_string",
	"edits",
	"code",
]);

const PARAM_NAME_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const WINDOWS_DRIVE_RE = /^[A-Za-z]:[\\/]/;

/** Parses `<param>:<value>` when the specifier uses parameter-match syntax, or undefined otherwise. */
export function parseParamRule(specifier: string): ParsedParamRule | undefined {
	const trimmed = specifier.trim();
	if (trimmed === "" || WINDOWS_DRIVE_RE.test(trimmed)) return undefined;
	const colon = trimmed.indexOf(":");
	if (colon <= 0) return undefined;
	const param = trimmed.slice(0, colon).trim();
	const pattern = trimmed.slice(colon + 1).trim();
	if (!PARAM_NAME_RE.test(param) || pattern === "") return undefined;
	return { kind: "param", param: param.toLowerCase(), pattern };
}

function wildcardMatches(value: string, pattern: string): boolean {
	const regexSource = escapeExceptStar(pattern).replaceAll("*", "[^]*");
	// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- escapeExceptStar escapes all regex metacharacters; only `*` becomes `[^]*`
	return new RegExp(`^${regexSource}$`, "i").test(value);
}

function scalarMatches(value: unknown, pattern: string): boolean {
	if (typeof value === "string") return wildcardMatches(value, pattern);
	if (typeof value === "number" || typeof value === "boolean") return wildcardMatches(String(value), pattern);
	if (Array.isArray(value)) return value.some((item) => scalarMatches(item, pattern));
	return false;
}

function lookupParamValues(record: Record<string, unknown>, paramLower: string): unknown[] {
	const found: unknown[] = [];
	for (const [key, value] of Object.entries(record)) {
		if (key.toLowerCase() === paramLower) found.push(value);
	}
	return found;
}

/**
 * Evaluates a `Tool(param:value)` rule against raw tool `input`.
 * Performs case-insensitive parameter lookup on `input` (and on every `tasks[]` / `chain[]`
 * item for `subagent`/`Agent` calls) and wildcard `*` matching on stringified scalar values.
 */
export function matchesParamRule(input: Record<string, unknown>, rule: ParsedParamRule, isSubagent = false): boolean {
	const records: Record<string, unknown>[] = [input];
	if (isSubagent) {
		for (const key of ["tasks", "chain"] as const) {
			const list = input[key];
			if (!Array.isArray(list)) continue;
			for (const entry of list) {
				if (isRecord(entry)) records.push(entry);
			}
		}
	}
	for (const rec of records) {
		for (const val of lookupParamValues(rec, rule.param)) {
			if (scalarMatches(val, rule.pattern)) return true;
		}
	}
	return false;
}
