/**
 * Claude's `Bash(...)` argument scopes, enforced at tool_call time for allowed-tools,
 * hook `if` filters, and declarative `permissions.{allow,ask,deny}` rules.
 *
 * Matching follows Claude's documented forms:
 * - a bare specifier is an exact match
 * - `prefix:*` is equivalent to a trailing ` *`
 * - `*` elsewhere is a wildcard
 * - For `allow` rules (`matchesBashRules`), every segment of a compound command must
 *   match some rule, and substitution or an unbalanced quote fails closed.
 * - For `deny`/`ask` rules (`matchesBashActionRule`), leading assignments and wrapper
 *   prefixes (`sudo`, `env`, `nohup`, `timeout`, `nice`, `ionice`, `setsid`, `command`)
 *   are stripped and any matching segment or substitution body triggers the rule.
 */

import { hasSubstitution, splitSegments } from "../../../extensions/_shared/shell/shell-split.ts";
import { escapeRegExp } from "../../../extensions/_shared/util/values.ts";
import { tokenize } from "../guard/lex/tokens.ts";
import { stripPrefixes } from "../guard/lex/wrappers.ts";

/**
 * One rule against one command segment, per Claude's permission table:
 * - `*` stands in for whatever text is in its place.
 * - a trailing `*` with a space before it also matches the bare command, but only when
 *   it is the rule's only wildcard (`* --help *` does not match `npm --help`).
 * - that space is part of the rule, so `ls *` does not match `lsof` while `ls*` does.
 * - `:*` is an equivalent spelling of a trailing ` *`, recognized only at the end; a
 *   colon anywhere else is a literal character.
 */
function matchesRule(segment: string, rule: string): boolean {
	if (rule === "") return false;
	const normalized = rule.endsWith(":*") ? `${rule.slice(0, -2)} *` : rule;
	if (
		normalized.endsWith(" *") &&
		normalized.indexOf("*") === normalized.length - 1 &&
		segment === normalized.slice(0, -2)
	)
		return true;
	if (normalized.includes("*"))
		// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- every piece of the rule is escaped by escapeRegExp; only `*` becomes `[^]*`
		return new RegExp(`^${normalized.split("*").map(escapeRegExp).join("[^]*")}$`).test(segment);
	return segment === normalized;
}

/** Leading `VAR=value` assignments, which Claude strips before matching. */
const LEADING_ASSIGNMENTS = /^(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|\S*)\s+)+/;

/** The bodies of `$(...)`, `` `...` ``, `<(...)` and `>(...)`, which run commands of their own. */
function substitutionBodies(command: string): string[] {
	const bodies: string[] = [];
	for (const match of command.matchAll(/\$\(([^()]*)\)|`([^`]*)`|[<>]\(([^()]*)\)/g)) {
		const body = match[1] ?? match[2] ?? match[3];
		if (body?.trim()) bodies.push(body.trim());
	}
	return bodies;
}

/** Whether the first word of a segment is something only the shell can resolve. */
const headUnresolvable = (segment: string): boolean => /[$`]/.test(segment.split(/\s+/, 1)[0] ?? "");

/** Whether a pattern names more than the command itself, like `git push *` against `git *`. */
const namesMoreThanCommand = (rule: string): boolean => {
	const [head = rule] = rule.split("*", 1);
	return head.trim().includes(" ");
};

/** Strips leading `VAR=val` and wrapper commands (`sudo`, `env`, `timeout`, `nohup`, etc.) from a segment. */
function candidateForms(segment: string): string[] {
	const forms: string[] = [];
	const stripped = segment.replace(LEADING_ASSIGNMENTS, "").trim();
	if (stripped) forms.push(stripped);
	const tokens = tokenize(segment);
	if (tokens.length > 0) {
		const [real] = stripPrefixes(tokens);
		const unwrapped = real.join(" ").trim();
		if (unwrapped && unwrapped !== stripped) forms.push(unwrapped);
	}
	return forms;
}

/**
 * Claude's `if` filter for a Bash call, which decides whether a hook gets to SEE the call.
 * Runs the hook when any segment matches and when the input cannot be resolved at all.
 */
export function matchesBashIfFilter(command: string, rule: string): boolean {
	const trimmed = rule.trim();
	const candidates = splitSegments(command).flatMap((segment) => {
		const stripped = segment.replace(LEADING_ASSIGNMENTS, "");
		return [
			stripped,
			...substitutionBodies(stripped).flatMap((body) =>
				splitSegments(body).map((inner) => inner.replace(LEADING_ASSIGNMENTS, "")),
			),
		];
	});
	if (candidates.some((candidate) => matchesRule(candidate, trimmed))) return true;
	if (candidates.some(headUnresolvable)) return true;
	return namesMoreThanCommand(trimmed) && (hasSubstitution(command) || /\$[A-Za-z_{]/.test(command));
}

/**
 * Evaluates a declarative `deny` or `ask` Bash rule against `command`.
 * Strips leading assignments and wrapper prefixes (`sudo`, `env`, `nohup`, `timeout`,
 * `nice`, `ionice`, `setsid`, `command`) and returns true if ANY segment or substitution
 * body matches `rule`. When `action === "ask"` and the command head is an unresolvable
 * expansion (`$VAR`), errs safe by returning true for command-scoped rules.
 */
export function matchesBashActionRule(command: string, rule: string, action: "deny" | "ask" = "deny"): boolean {
	const trimmed = rule.trim();
	if (trimmed === "") return false;
	const topSegments = splitSegments(command);
	const rawSegments = topSegments.length > 0 ? topSegments : [command.trim()].filter(Boolean);
	const candidates: string[] = [];
	for (const segment of rawSegments) {
		candidates.push(...candidateForms(segment));
		for (const body of substitutionBodies(segment)) {
			const innerSegs = splitSegments(body);
			for (const inner of innerSegs.length > 0 ? innerSegs : [body]) {
				candidates.push(...candidateForms(inner));
			}
		}
	}
	if (candidates.some((candidate) => matchesRule(candidate, trimmed))) return true;
	if (action === "ask" && trimmed !== "*" && candidates.some(headUnresolvable)) return true;
	return false;
}

/** Strict allow matcher: rejects substitutions and unbalanced quotes; every segment must match some rule. */
export function matchesBashRules(command: string, rules: string[]): boolean {
	if (hasSubstitution(command)) return false;
	const segments = splitSegments(command);
	return segments.length > 0 && segments.every((segment) => rules.some((rule) => matchesRule(segment, rule.trim())));
}
