/**
 * Isolated environment and argument helpers for harness-spawned git subprocesses.
 *
 * Untrusted repositories can configure `core.fsmonitor`, `core.hooksPath`, `diff.external`, or
 * `textconv` filters in `.git/config` and `.gitattributes`, and parent hooks can leak `GIT_DIR` or
 * `GIT_WORK_TREE` into child processes. Internal git queries use these helpers so repository config
 * cannot execute commands during passive inspection.
 */

const LOCAL_GIT_ENV_VARS = [
	"GIT_DIR",
	"GIT_WORK_TREE",
	"GIT_INDEX_FILE",
	"GIT_OBJECT_DIRECTORY",
	"GIT_ALTERNATE_OBJECT_DIRECTORIES",
	"GIT_COMMON_DIR",
	"GIT_CONFIG",
	"GIT_CONFIG_PARAMETERS",
	"GIT_CONFIG_COUNT",
	"GIT_EXEC_PATH",
	"GIT_EXTERNAL_DIFF",
	"GIT_PAGER",
] as const;

export const SAFE_GIT_PREFIX_ARGS = ["-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null"] as const;

const PATCH_SUBCOMMANDS = new Set(["diff", "show", "log"]);
const PATCH_GUARD_ARGS = ["--no-ext-diff", "--no-textconv"] as const;

/** Copy `baseEnv` with repository-scoped `GIT_*` overrides removed and interactive prompts disabled. */
export function cleanGitEnv(baseEnv: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
	const env: NodeJS.ProcessEnv = { ...baseEnv, GIT_TERMINAL_PROMPT: "0" };
	for (const key of LOCAL_GIT_ENV_VARS) {
		delete env[key];
	}
	return env;
}

/**
 * Prepend `core.fsmonitor=false` and `core.hooksPath=/dev/null` before git global flags and add
 * `--no-ext-diff --no-textconv` immediately after `diff`/`show`/`log` subcommands.
 */
export function buildSafeGitArgs(args: readonly string[]): string[] {
	const result: string[] = [...SAFE_GIT_PREFIX_ARGS];
	let subcommandInjected = false;
	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		result.push(arg);
		if (subcommandInjected) continue;
		// Skip global options before the git subcommand (`-C <dir>`, `-c <k=v>`, `--git-dir <dir>`, `--work-tree <dir>`).
		if (arg === "-C" || arg === "-c" || arg === "--git-dir" || arg === "--work-tree" || arg === "--namespace") {
			if (i + 1 < args.length) {
				result.push(args[++i]);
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
