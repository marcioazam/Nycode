/**
 * Isolated environment and argument helpers for harness-spawned git subprocesses.
 *
 * Untrusted repositories can configure `core.fsmonitor`, `core.hooksPath`, `diff.external`, or
 * `textconv` filters in `.git/config` and `.gitattributes`, and parent hooks can leak `GIT_DIR` or
 * `GIT_WORK_TREE` into child processes. Internal git queries use these helpers so repository config
 * cannot execute commands during passive inspection. Builds on `SAFE_INTERNAL_GIT_CONFIG_ARGS` and
 * `scrubRepoLocalGitEnv` (`git.ts`), adding the patch guards and the variables those leave in place.
 */

import { SAFE_INTERNAL_GIT_CONFIG_ARGS, scrubRepoLocalGitEnv } from "./git.ts";

// Not repo-local per `git rev-parse --local-env-vars`, but each can run or redirect a program.
const EXTRA_GIT_ENV_VARS = ["GIT_EXEC_PATH", "GIT_EXTERNAL_DIFF", "GIT_PAGER"] as const;

const PATCH_SUBCOMMANDS = new Set(["diff", "show", "log"]);
const PATCH_GUARD_ARGS = ["--no-ext-diff", "--no-textconv"] as const;

/** Copy `baseEnv` with repository-scoped and program-selecting `GIT_*` variables removed and prompts disabled. */
export function cleanGitEnv(baseEnv: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
	const env: NodeJS.ProcessEnv = { ...scrubRepoLocalGitEnv(baseEnv), GIT_TERMINAL_PROMPT: "0" };
	for (const key of EXTRA_GIT_ENV_VARS) {
		delete env[key];
	}
	return env;
}

/**
 * Prepend `SAFE_INTERNAL_GIT_CONFIG_ARGS` before git global flags and add `--no-ext-diff --no-textconv`
 * immediately after `diff`/`show`/`log` subcommands.
 */
export function buildSafeGitArgs(args: readonly string[]): string[] {
	const result: string[] = [...SAFE_INTERNAL_GIT_CONFIG_ARGS];
	let subcommandInjected = false;
	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (arg === undefined) continue; // a hole in a sparse array; never produced by the callers
		result.push(arg);
		if (subcommandInjected) continue;
		// Skip global options before the git subcommand (`-C <dir>`, `-c <k=v>`, `--git-dir <dir>`, `--work-tree <dir>`).
		if (arg === "-C" || arg === "-c" || arg === "--git-dir" || arg === "--work-tree" || arg === "--namespace") {
			const value = args[i + 1];
			if (value !== undefined) {
				result.push(value);
				i++;
			}
			continue;
		}
		if (arg.startsWith("-")) continue;
		subcommandInjected = true;
		if (PATCH_SUBCOMMANDS.has(arg)) {
			for (const guard of PATCH_GUARD_ARGS) {
				if (!args.includes(guard)) result.push(guard);
			}
		}
	}
	return result;
}
