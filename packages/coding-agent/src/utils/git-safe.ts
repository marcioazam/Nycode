/**
 * Hardened read-only Git invocation helpers.
 * Prevents `.git/config` external diff / textconv / fsmonitor / hook execution
 * and strips dangerous Git environment variables while pinning C locale.
 */

import { isAbsolute, relative, resolve } from "node:path";

/** Leading `git` flags that block hooks, fsmonitor, external diff drivers, pagers, and optional index locks. */
export const SAFE_GIT_READONLY_FLAGS: readonly string[] = [
	"--no-optional-locks",
	"-c",
	"core.fsmonitor=false",
	"-c",
	"core.hooksPath=/dev/null",
	"-c",
	"core.quotepath=off",
	"-c",
	"diff.relative=false",
	"-c",
	"diff.external=",
	"-c",
	"core.pager=cat",
];

/** Subcommand flags for `git diff` that block external diff drivers and textconv filters. */
export const SAFE_GIT_DIFF_ARGS: readonly string[] = [
	"--no-ext-diff",
	"--no-textconv",
	"--ita-visible-in-index",
	"--ignore-submodules=dirty",
];

const STRIPPED_GIT_ENV_KEYS: readonly string[] = [
	"GIT_EXTERNAL_DIFF",
	"GIT_DIFF_OPTS",
	"GIT_PAGER",
	"PAGER",
	"GIT_SSH",
	"GIT_SSH_COMMAND",
	"GIT_ASKPASS",
	"GIT_EXEC_PATH",
	"GIT_TEMPLATE_DIR",
	"GIT_CONFIG_PARAMETERS",
	"GIT_CONFIG_COUNT",
];

/** Return a copy of `baseEnv` hardened for non-interactive, deterministic read-only Git commands. */
export function safeGitEnv(baseEnv: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
	const env: NodeJS.ProcessEnv = { ...baseEnv };
	for (const key of STRIPPED_GIT_ENV_KEYS) {
		delete env[key];
	}
	env.GIT_TERMINAL_PROMPT = "0";
	env.GIT_OPTIONAL_LOCKS = "0";
	env.LC_ALL = "C";
	env.LANGUAGE = "";
	return env;
}

/** Whether `relPath` stays strictly inside `root` without escaping via `..` or absolute paths. */
export function isPathInsideRoot(root: string, relPath: string): boolean {
	if (!relPath || isAbsolute(relPath)) return false;
	const resolvedRoot = resolve(root);
	const target = resolve(resolvedRoot, relPath);
	const rel = relative(resolvedRoot, target);
	return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}
