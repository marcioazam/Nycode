import type { ExecOptions } from "../../../core/exec.ts";

export const GIT_OPTIONAL_LOCKS_ENV_KEY = "GIT_OPTIONAL_LOCKS";
export const GIT_NO_OPTIONAL_LOCKS_FLAG = "--no-optional-locks";
export const GIT_DISABLE_FSMONITOR_ARGS: readonly string[] = ["-c", "core.fsmonitor=false"];
export const GIT_SAFE_DIFF_FLAGS: readonly string[] = ["--no-ext-diff", "--no-textconv"];

const GIT_GLOBAL_VALUE_OPTS = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--super-prefix"]);
const GIT_DIFF_SUBCOMMANDS = new Set(["diff", "show"]);

function hasConfigPair(args: readonly string[], keyValue: string): boolean {
	for (let i = 0; i < args.length - 1; i++) {
		if (args[i] === "-c" && args[i + 1] === keyValue) return true;
	}
	return false;
}

function findGitSubcommandIndex(args: readonly string[]): number {
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (a === "--") return -1;
		if (GIT_GLOBAL_VALUE_OPTS.has(a)) {
			i++;
			continue;
		}
		if (a.startsWith("-")) continue;
		return i;
	}
	return -1;
}

/**
 * Return an environment object for read-only git probes with `GIT_OPTIONAL_LOCKS=0`
 * so concurrent `git status`/`git diff`/`git rev-parse` calls never contend on `.git/index.lock`.
 */
export function gitReadEnv(baseEnv: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
	return { ...baseEnv, [GIT_OPTIONAL_LOCKS_ENV_KEY]: "0" };
}

/**
 * Prefix read-only git arguments with `--no-optional-locks` (git's CLI equivalent to
 * `GIT_OPTIONAL_LOCKS=0`) so invocations through wrappers without custom `env` still avoid index locks.
 */
export function gitReadArgs(args: readonly string[]): string[] {
	if (args[0] === GIT_NO_OPTIONAL_LOCKS_FLAG) return [...args];
	return [GIT_NO_OPTIONAL_LOCKS_FLAG, ...args];
}

/**
 * Hardened arguments for automatic/read-only git probes in potentially untrusted repositories:
 * disables optional index locks, disables `core.fsmonitor`, and injects `--no-ext-diff --no-textconv`
 * for `diff`/`show` subcommands so `.git/config` or `.gitattributes` cannot trigger external commands.
 */
export function gitSafeProbeArgs(args: readonly string[]): string[] {
	const out: string[] = [];
	if (!args.includes(GIT_NO_OPTIONAL_LOCKS_FLAG)) out.push(GIT_NO_OPTIONAL_LOCKS_FLAG);
	if (!hasConfigPair(args, "core.fsmonitor=false")) out.push(...GIT_DISABLE_FSMONITOR_ARGS);
	out.push(...args);

	const subIdx = findGitSubcommandIndex(out);
	if (subIdx >= 0 && GIT_DIFF_SUBCOMMANDS.has(out[subIdx])) {
		const endOfFlags = out.indexOf("--", subIdx + 1);
		const flagSlice = endOfFlags >= 0 ? out.slice(subIdx + 1, endOfFlags) : out.slice(subIdx + 1);
		const missing = GIT_SAFE_DIFF_FLAGS.filter((flag) => !flagSlice.includes(flag));
		if (missing.length > 0) {
			out.splice(subIdx + 1, 0, ...missing);
		}
	}
	return out;
}

/**
 * Build ExecOptions carrying both `cwd` and `env` with `GIT_OPTIONAL_LOCKS=0`.
 */
export function gitReadExecOptions(cwd: string, baseEnv?: NodeJS.ProcessEnv): ExecOptions & { env: NodeJS.ProcessEnv } {
	return { cwd, env: gitReadEnv(baseEnv) };
}
