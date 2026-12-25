import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

export const MIN_CGROUP_MEMORY_BYTES = 64 * 1024 * 1024; // 64 MiB

const UNIT_MULTIPLIERS: Record<string, number> = {
	"": 1,
	b: 1,
	k: 1024,
	kb: 1024,
	kib: 1024,
	m: 1024 * 1024,
	mb: 1024 * 1024,
	mib: 1024 * 1024,
	g: 1024 * 1024 * 1024,
	gb: 1024 * 1024 * 1024,
	gib: 1024 * 1024 * 1024,
};

/**
 * Parse a memory limit string such as `"512M"`, `"4G"`, or raw bytes into an integer byte count.
 * Enforces a minimum of 64 MiB (`MIN_CGROUP_MEMORY_BYTES`) to avoid instant OOM of shells.
 */
export function parseMemoryLimit(raw: string | undefined): number | undefined {
	if (!raw) return undefined;
	const trimmed = raw.trim();
	if (!trimmed) return undefined;
	const match = /^(\d+(?:\.\d+)?)\s*([a-z]*)$/i.exec(trimmed);
	if (!match) return undefined;
	const amount = Number(match[1]);
	const mult = UNIT_MULTIPLIERS[(match[2] ?? "").toLowerCase()]; // group 2 always takes part in a match
	if (!Number.isFinite(amount) || amount <= 0 || mult === undefined) return undefined;
	const bytes = Math.floor(amount * mult);
	if (!Number.isFinite(bytes) || bytes < MIN_CGROUP_MEMORY_BYTES) return undefined;
	return bytes;
}

function resolveMemoryLimitBytes(env: Record<string, string | undefined> = process.env): number | undefined {
	return parseMemoryLimit(env.NYCODE_TOOL_MEMORY_LIMIT ?? env.CLAUDE_CODE_TOOL_MEMORY_LIMIT);
}

function matchesPattern(command: string, pattern: string): boolean {
	if (!pattern.includes("*")) {
		return command === pattern || command.startsWith(`${pattern} `) || command.startsWith(`${pattern}\t`);
	}
	const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
	// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- every literal character is escaped above; only `*` becomes `.*`
	return new RegExp(`^${escaped}$`).test(command);
}

/** Check whether `command` is exempted via `NYCODE_TOOL_MEMORY_CGROUP_EXCLUDE` / `CLAUDE_CODE_TOOL_MEMORY_CGROUP_EXCLUDE`. */
export function isCgroupExcluded(command: string, env: Record<string, string | undefined> = process.env): boolean {
	const raw = env.NYCODE_TOOL_MEMORY_CGROUP_EXCLUDE ?? env.CLAUDE_CODE_TOOL_MEMORY_CGROUP_EXCLUDE;
	if (!raw) return false;
	const trimmedCmd = command.trim();
	if (!trimmedCmd) return false;
	for (const part of raw.split(",")) {
		const pattern = part.trim();
		if (pattern && matchesPattern(trimmedCmd, pattern)) return true;
	}
	return false;
}

export interface CgroupProbeResult {
	readonly supported: boolean;
	readonly method: "systemd-run" | "none";
	readonly reason?: string;
}

export interface ProbeCgroupOptions {
	readonly platform?: NodeJS.Platform;
	readonly runSync?: typeof spawnSync;
	readonly resetCache?: boolean;
}

let cachedProbe: CgroupProbeResult | undefined;

/** Probe once whether user-scoped Linux cgroup memory limits via `systemd-run` are available. */
export function probeCgroupSupport(options?: ProbeCgroupOptions): CgroupProbeResult {
	const useCache = !options || (!options.platform && !options.runSync && !options.resetCache);
	if (useCache && cachedProbe) return cachedProbe;

	const platform = options?.platform ?? process.platform;
	if (platform !== "linux") {
		const res: CgroupProbeResult = {
			supported: false,
			method: "none",
			reason: `cgroup memory limits require Linux (current platform: ${platform})`,
		};
		if (useCache) cachedProbe = res;
		return res;
	}

	const runner = options?.runSync ?? spawnSync;
	try {
		const probe = runner(
			"systemd-run",
			["--user", "--scope", "--quiet", "-p", `MemoryMax=${MIN_CGROUP_MEMORY_BYTES}`, "--", "/bin/true"],
			{ timeout: 2_000, stdio: "ignore" },
		);
		const res: CgroupProbeResult =
			!probe.error && probe.status === 0
				? { supported: true, method: "systemd-run" }
				: {
						supported: false,
						method: "none",
						reason: probe.error ? probe.error.message : `systemd-run exited with status ${String(probe.status)}`,
					};
		if (useCache) cachedProbe = res;
		return res;
	} catch (e) {
		const res: CgroupProbeResult = {
			supported: false,
			method: "none",
			reason: e instanceof Error ? e.message : String(e),
		};
		if (useCache) cachedProbe = res;
		return res;
	}
}

export interface WrappedSpawn {
	readonly command: string;
	readonly args: string[];
	readonly wrapped: boolean;
	readonly limitBytes?: number;
}

export interface WrapSpawnOptions {
	readonly commandText?: string;
	readonly probe?: () => CgroupProbeResult;
	readonly onUnsupported?: (reason: string) => void;
}

let unsupportedWarned = false;

/**
 * Optionally wrap a child spawn command in a user-scoped `systemd-run` cgroup
 * enforcing `NYCODE_TOOL_MEMORY_LIMIT` (or `CLAUDE_CODE_TOOL_MEMORY_LIMIT`).
 * Degrades cleanly to the original command when unconfigured, excluded, or unsupported.
 */
export function wrapSpawnWithMemoryLimit(
	cmd: string,
	args: string[],
	env: Record<string, string | undefined> = process.env,
	options: WrapSpawnOptions = {},
): WrappedSpawn {
	const limitBytes = resolveMemoryLimitBytes(env);
	if (limitBytes === undefined) return { command: cmd, args, wrapped: false };
	if (isCgroupExcluded(options.commandText ?? cmd, env)) {
		return { command: cmd, args, wrapped: false };
	}
	const probe = (options.probe ?? probeCgroupSupport)();
	if (!probe.supported) {
		if (!unsupportedWarned || options.onUnsupported) {
			unsupportedWarned = true;
			options.onUnsupported?.(probe.reason ?? "cgroup memory limit unavailable");
		}
		return { command: cmd, args, wrapped: false };
	}
	return {
		command: "systemd-run",
		args: ["--user", "--scope", "--quiet", "-p", `MemoryMax=${limitBytes}`, "--", cmd, ...args],
		wrapped: true,
		limitBytes,
	};
}

/**
 * Starts a command as what the kernel ends first when memory runs out on Linux. By size alone that is often the agent:
 * a parallel build is many processes smaller than it. `start` is one synchronous spawn. The agent raises its own score
 * around it and the child inherits it at birth; a write after the spawn would miss what the child has already forked
 * (bwrap does so at once). Neither step needs privilege. 500 of 1000 keeps a larger program of the user a worse
 * candidate than a small command. Memory that outlives the command (files in /dev/shm) can still end the agent.
 * The score is of the whole process: call it from the main thread only.
 */
export function spawnAsOomCandidate<T>(start: () => T): T {
	const file = "/proc/self/oom_score_adj";
	let own: string | undefined;
	if (process.platform === "linux") {
		try {
			const score = readFileSync(file, "utf8").trim();
			writeFileSync(file, String(Math.min(1000, Number(score) + 500)));
			own = score;
		} catch {
			// /proc is missing or read-only: the command keeps the agent's score.
		}
	}
	try {
		return start();
	} finally {
		try {
			if (own !== undefined) writeFileSync(file, own);
		} catch {
			// The command already runs: an error here would lose its handle. The agent keeps the raised score.
		}
	}
}
