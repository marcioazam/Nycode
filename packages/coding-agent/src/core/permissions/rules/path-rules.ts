/**
 * Claude's Read/Edit path-rule matching, applied to allowed-tools grants and declarative
 * permission rules.
 *
 * Patterns follow gitignore syntax with four anchor forms: `//abs` from the filesystem
 * root, `~/` from home, `/` from the project root (the settings source), and bare or `./`
 * from the current directory. A bare filename matches at any depth. `*` stays within one
 * segment, `**` crosses directories. Matching is lexical, on resolved paths. Bracket
 * expressions parse per Claude's documented glob contract: `[abc]` classes with ranges
 * and `!` negation, an unreadable `[` making the pattern match nothing, and `\[` for a
 * literal bracket.
 */

import * as path from "node:path";
import { escapeRegExp } from "../../../extensions/_shared/util/values.ts";

export interface PathAnchors {
	cwd: string;
	projectRoot: string;
	home: string;
}

/** Cap on brace-expanded alternatives per pattern, mirroring Claude's ~1000
 * budget; an over-budget pattern is used unexpanded. */
const BRACE_EXPANSION_LIMIT = 1000;

interface BraceGroup {
	start: number;
	end: number;
	options: string[];
}

/** The `{...}` group opening at `open`, or null when it is unmatched or carries no
 * top-level comma (literal braces). Options are split on commas at the group's own
 * depth so a nested group stays inside one option. */
function parseBraceGroup(pattern: string, open: number): BraceGroup | null {
	let depth = 1;
	let optionStart = open + 1;
	const options: string[] = [];
	for (let i = open + 1; i < pattern.length; i += 1) {
		const ch = pattern.charAt(i);
		if (ch === "{") depth += 1;
		else if (ch === "," && depth === 1) {
			options.push(pattern.slice(optionStart, i));
			optionStart = i + 1;
		} else if (ch === "}" && --depth === 0) {
			if (options.length === 0) return null; // no top-level comma: literal braces
			options.push(pattern.slice(optionStart, i));
			return { start: open, end: i, options };
		}
	}
	return null;
}

/** The first expandable `{...}` group. A comma-less or unmatched `{` is skipped as
 * literal, so the scan can still find an expandable group nested inside it. */
function findBraceGroup(pattern: string): BraceGroup | null {
	for (let open = pattern.indexOf("{"); open !== -1; open = pattern.indexOf("{", open + 1)) {
		const group = parseBraceGroup(pattern, open);
		if (group) return group;
	}
	return null;
}

/** Bash-style brace expansion of one pattern into its alternatives: each group
 * multiplies out (Cartesian across groups, nested groups recurse). Returns null
 * when the expansion would exceed the budget. */
function expandBraces(pattern: string): string[] | null {
	const group = findBraceGroup(pattern);
	if (group === null) return [pattern];
	const expanded: string[] = [];
	for (const option of group.options) {
		const branch = expandBraces(pattern.slice(0, group.start) + option + pattern.slice(group.end + 1));
		if (branch === null) return null;
		expanded.push(...branch);
		if (expanded.length > BRACE_EXPANSION_LIMIT) return null;
	}
	return expanded;
}

/** The end index of a bracket expression starting at `start` (`[`), or -1 when it
 * cannot be read as one, which per Claude makes the whole pattern invalid. A `]`
 * directly after the opening (or after a leading negation) is a literal member. */
function bracketEnd(pattern: string, start: number): number {
	let i = start + 1;
	if (pattern.charAt(i) === "!" || pattern.charAt(i) === "^") i += 1;
	if (pattern.charAt(i) === "]") i += 1;
	for (; i < pattern.length; i += 1) {
		if (pattern.charAt(i) === "]") return i;
	}
	return -1;
}

/** A bracket expression body as a regex character class, escaping regex-relevant
 * characters while keeping `-` ranges; a leading `!` (or `^`) negates. */
function bracketClass(body: string): string | null {
	const negated = body.startsWith("!") || body.startsWith("^");
	const members = (negated ? body.slice(1) : body).replace(/[\\\]^]/g, (ch) => `\\${ch}`);
	const source = `[${negated ? "^" : ""}${members}]`;
	return isBuildableClass(source) ? source : null;
}

/** Whether JavaScript will build this character class. */
function isBuildableClass(source: string): boolean {
	try {
		// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- only probes whether a validated character class compiles; the result is discarded
		new RegExp(source);
		return true;
	} catch {
		return false;
	}
}

/** A `*` run starting at `i`: a double star followed by a slash spans whole
 * directories, a bare double star crosses segments, and a single `*` stays within
 * one. Returns the regex source and the index after the run. */
function translateStar(pattern: string, i: number): { source: string; next: number } {
	if (pattern.charAt(i + 1) === "*") {
		const prevSlash = i === 0 || pattern.charAt(i - 1) === "/";
		if (prevSlash && pattern.charAt(i + 2) === "/") return { source: "(?:[^/]+/)*", next: i + 3 };
		return { source: ".*", next: i + 2 };
	}
	return { source: "[^/]*", next: i + 1 };
}

/** The regex source for the construct at `i` and the index after it, or null when the
 * pattern is invalid there and so matches nothing. */
function translateAt(pattern: string, i: number): { source: string; next: number } | null {
	const ch = pattern.charAt(i);
	const next = pattern.charAt(i + 1);
	if (ch === "\\" && (next === "[" || next === "]")) return { source: escapeRegExp(next), next: i + 2 };
	if (ch === "[") {
		const end = bracketEnd(pattern, i);
		if (end === -1) return null;
		const cls = bracketClass(pattern.slice(i + 1, end));
		return cls === null ? null : { source: cls, next: end + 1 };
	}
	if (ch === "*") return translateStar(pattern, i);
	if (ch === "?") return { source: "[^/]", next: i + 1 };
	return { source: escapeRegExp(ch), next: i + 1 };
}

function translateGlob(pattern: string): string | null {
	let out = "";
	let i = 0;
	while (i < pattern.length) {
		const step = translateAt(pattern, i);
		if (step === null) return null;
		out += step.source;
		i = step.next;
	}
	return out;
}

/** A regex source that matches nothing: the compiled form of an invalid pattern. */
const NEVER_MATCH = "(?!)";

/** One gitignore-style pattern as an anchored regular expression source. */
export function globToRegExpSource(pattern: string): string {
	const alternatives = expandBraces(pattern) ?? [pattern];
	const sources = alternatives.map(translateGlob);
	if (sources.includes(null)) return NEVER_MATCH;
	const complete = sources.map((source) => {
		if (source === null) throw new Error("glob translation invariant failed");
		return source;
	});
	if (complete.length === 1) return complete[0] ?? NEVER_MATCH;
	return `(?:${complete.join("|")})`;
}

type ResolvedRule = { kind: "absolute"; glob: string } | { kind: "anchored"; anchor: string; glob: string };

/** Split a rule into its literal filesystem anchor (if any) and user-controlled glob suffix. */
function resolveRule(rule: string, anchors: PathAnchors): ResolvedRule {
	if (/^\/?[A-Za-z]:[\\/]/.test(rule)) return { kind: "absolute", glob: rule.replace(/^\//, "") };
	if (rule.startsWith("//")) return { kind: "absolute", glob: rule.slice(1) };
	if (rule.startsWith("~/")) return { kind: "anchored", anchor: anchors.home, glob: rule.slice(2) };
	if (rule.startsWith("/")) return { kind: "anchored", anchor: anchors.projectRoot, glob: rule.slice(1) };
	const rel = rule.startsWith("./") ? rule.slice(2) : rule;
	const glob = !rel.includes("/") ? (rel === "" ? "**" : `**/${rel}`) : rel;
	return { kind: "anchored", anchor: anchors.cwd, glob };
}

/** One rule glob precompiled for repeated matching: its anchored regex. */
export interface CompiledGlob {
	regex: RegExp;
}

let globsCompiled = 0;
let globsEvaluated = 0;

/** Test seam: cumulative compiled-glob work. */
export function globCompileStats(): { compiled: number; evaluated: number } {
	return { compiled: globsCompiled, evaluated: globsEvaluated };
}

/** Claude's shared list budget: rule patterns past ~1000 compiled entries are ignored. */
const LIST_PATTERN_BUDGET = 1000;

/** Rule `paths:` globs compiled once for repeated matching. */
export function compileGlobs(globs: string[]): CompiledGlob[] {
	const compiled: CompiledGlob[] = [];
	for (const raw of globs) {
		if (compiled.length >= LIST_PATTERN_BUDGET) break;
		let glob = raw.trim();
		if (!glob) continue;
		if (glob.startsWith("./")) glob = glob.slice(2);
		else if (glob.startsWith("/")) glob = glob.slice(1);
		if (glob.endsWith("/")) glob += "**";
		globsCompiled += 1;
		// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- globToRegExpSource escapes every literal glob character
		compiled.push({ regex: new RegExp(`^${globToRegExpSource(glob)}$`) });
	}
	return compiled;
}

/** Whether a root-relative path matches at least one compiled glob. No globs means no match. */
export function matchesCompiledGlobs(relPath: string, globs: CompiledGlob[]): boolean {
	globsEvaluated += 1;
	const posix = relPath.split(path.sep).join("/");
	return globs.some((glob) => glob.regex.test(posix));
}

const toPosix = (target: string): string => {
	const withSlashes = target.split(path.sep).join("/");
	return withSlashes.replace(/^\/?[A-Za-z]:\//, "/");
};

/** Drop a drive from a RESOLVED rule on Windows so it meets toPosix-stripped targets. */
export function stripRuleDrive(rule: string, windows: boolean): string {
	if (!windows) return rule;
	return rule.replace(/^([A-Za-z]):\//, "/").replace(/^\/[A-Za-z]\//, "/");
}

function anchoredRuleToRegExpSource(anchor: string, glob: string, windows: boolean): string {
	const base = path.posix.normalize(stripRuleDrive(toPosix(anchor), windows));
	const segments = base.split("/").filter(Boolean);
	const rawGlob = glob.split(path.sep).join("/").replace(/^\/+/, "");
	if (rawGlob === "") return escapeRegExp(`/${segments.join("/")}`);
	let suffix = path.posix.normalize(rawGlob);
	while (suffix === ".." || suffix.startsWith("../")) {
		segments.pop();
		suffix = suffix === ".." ? "." : suffix.slice(3);
	}
	const prefix = `/${segments.join("/")}`;
	if (suffix === ".") return escapeRegExp(prefix);
	if (suffix === "") return escapeRegExp(prefix === "/" ? "/" : `${prefix}/`);
	const globSource = globToRegExpSource(suffix);
	if (globSource === NEVER_MATCH) return NEVER_MATCH;
	const sep = prefix === "/" ? "" : "/";
	return `${escapeRegExp(prefix)}${sep}${globSource}`;
}

/** Whether the accessed file matches at least one rule. No rules means no match. */
export function matchesPathRules(filePath: string, rules: string[], anchors: PathAnchors): boolean {
	const target = toPosix(path.resolve(anchors.cwd, filePath));
	const windows = path.sep === "\\";
	return rules.some((rule) => {
		const trimmed = rule.trim();
		if (trimmed === "") return false;
		const normalized = trimmed.endsWith("/") ? `${trimmed}**` : trimmed;
		const resolved = resolveRule(normalized, anchors);
		const source =
			resolved.kind === "absolute"
				? globToRegExpSource(stripRuleDrive(toPosix(resolved.glob), windows))
				: anchoredRuleToRegExpSource(resolved.anchor, resolved.glob, windows);
		// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- anchor is regex-escaped as literal text and globToRegExpSource escapes every literal glob character
		return new RegExp(`^${source}$`).test(target);
	});
}
