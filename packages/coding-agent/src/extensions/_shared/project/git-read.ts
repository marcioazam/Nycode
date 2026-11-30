import type { ExecOptions } from "../../../core/exec.ts";

export const GIT_OPTIONAL_LOCKS_ENV_KEY = "GIT_OPTIONAL_LOCKS";
export const GIT_NO_OPTIONAL_LOCKS_FLAG = "--no-optional-locks";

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
 * Build ExecOptions carrying both `cwd` and `env` with `GIT_OPTIONAL_LOCKS=0`.
 */
export function gitReadExecOptions(cwd: string, baseEnv?: NodeJS.ProcessEnv): ExecOptions & { env: NodeJS.ProcessEnv } {
	return { cwd, env: gitReadEnv(baseEnv) };
}
