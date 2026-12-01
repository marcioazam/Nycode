import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { delimiter, isAbsolute, join, posix, resolve, sep, win32 } from "node:path";
import { spawn, spawnSync } from "child_process";
import { getBinDir } from "../config.ts";

export interface ShellConfig {
	shell: string;
	args: string[];
	commandTransport?: "argv" | "stdin";
}

// Keep in sync with packages/durable/src/env/node.ts.
function isLegacyWslBashPath(path: string): boolean {
	const normalized = win32.normalize(path).toLowerCase();
	const systemRoot = process.env.SystemRoot;
	if (systemRoot) {
		if (!/^[a-z]:[\\/]/i.test(systemRoot)) return false;
		return ["System32", "Sysnative"].some(
			(directory) => normalized === win32.join(systemRoot, directory, "bash.exe").toLowerCase(),
		);
	}
	// Fall back to conventional launcher paths only when the Windows directory is unknown.
	return /^[a-z]:\\windows\\(?:system32|sysnative)\\bash\.exe$/.test(normalized);
}

function getBashShellConfig(shell: string): ShellConfig {
	return isLegacyWslBashPath(shell) ? { shell, args: ["-s"], commandTransport: "stdin" } : { shell, args: ["-c"] };
}

// Matches harness-v2's pathExists (packages/durable/src/env/node.ts).
// On Unix this is identical to existsSync() (both are access(F_OK)), just
// spelled with try/catch. On Windows we explicitly avoid existsSync(): its
// extra stat check rejects runnable Store aliases (nodejs/node#36790).
function shellPathExists(path: string): boolean {
	try {
		accessSync(path, constants.F_OK);
		return true;
	} catch {
		return false;
	}
}

function canonicalPathForPlatform(targetPath: string, plat: NodeJS.Platform): string {
	if (plat === "win32") {
		return win32
			.resolve(targetPath)
			.replace(/[\\/]+$/, "")
			.toLowerCase();
	}
	try {
		return realpathSync(targetPath);
	} catch {
		return resolve(targetPath);
	}
}

function isPathInsideOrEqual(candidateDir: string, blockedRoot: string, plat: NodeJS.Platform): boolean {
	if (candidateDir === blockedRoot) return true;
	const separator = plat === "win32" ? "\\" : sep;
	const prefix = blockedRoot.endsWith(separator) ? blockedRoot : `${blockedRoot}${separator}`;
	return candidateDir.startsWith(prefix);
}

/**
 * Search `PATH` directly in Node without spawning `where`/`which`, skipping empty, relative,
 * or inside-`cwd` entries so an untrusted repository on `PATH` cannot hijack shell lookup.
 */
export function findExecutableOnPath(
	executable: string,
	options?: { env?: NodeJS.ProcessEnv; cwd?: string; platform?: NodeJS.Platform },
): string | null {
	const env = options?.env ?? process.env;
	const plat = options?.platform ?? process.platform;
	const cwd = options?.cwd ?? process.cwd();
	const pathMod = plat === "win32" ? win32 : posix;
	const pathDelimiter = plat === "win32" ? ";" : delimiter;
	const pathKey = Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH";
	const rawPath = env[pathKey];
	if (!rawPath) return null;

	const blockedCwd = canonicalPathForPlatform(cwd, plat);
	const rawEntries = rawPath.split(pathDelimiter);

	for (const rawEntry of rawEntries) {
		const trimmed = plat === "win32" ? rawEntry.trim().replace(/^"+|"+$/g, "") : rawEntry.trim();
		if (!trimmed || trimmed === "." || !pathMod.isAbsolute(trimmed)) {
			continue;
		}
		const canonicalDir = canonicalPathForPlatform(trimmed, plat);
		if (isPathInsideOrEqual(canonicalDir, blockedCwd, plat)) {
			continue;
		}

		if (plat === "win32") {
			const hasExt = pathMod.extname(executable).length > 0;
			const exts = hasExt
				? [""]
				: (env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD")
						.split(";")
						.map((ext) => ext.trim())
						.filter(Boolean);
			for (const ext of exts) {
				const candidate = pathMod.join(trimmed, `${executable}${ext}`);
				if (!shellPathExists(candidate)) continue;
				try {
					if (statSync(candidate).isDirectory()) continue;
				} catch {
					// Keep Windows Store execution aliases whose stat reparse may fail while F_OK succeeds.
				}
				return candidate;
			}
			continue;
		}

		const candidate = isAbsolute(trimmed) ? join(trimmed, executable) : pathMod.join(trimmed, executable);
		try {
			accessSync(candidate, constants.X_OK);
			if (!statSync(candidate).isDirectory()) {
				return candidate;
			}
		} catch {
			// Ignore missing or non-executable candidates.
		}
	}

	return null;
}

/**
 * Resolve shell configuration based on platform and an optional explicit shell path.
 * Resolution order:
 * 1. User-specified shellPath
 * 2. On Windows: Git Bash in known locations, then bash on PATH
 * 3. On Unix: /bin/bash, then bash on PATH, then fallback to sh
 */
export function getShellConfig(customShellPath?: string): ShellConfig {
	// 1. Check user-specified shell path
	if (customShellPath) {
		if (shellPathExists(customShellPath)) {
			return getBashShellConfig(customShellPath);
		}
		throw new Error(`Custom shell path not found: ${customShellPath}`);
	}

	if (process.platform === "win32") {
		// 2. Try Git Bash in known locations
		const paths: string[] = [];
		const programFiles = process.env.ProgramFiles;
		if (programFiles) {
			paths.push(`${programFiles}\\Git\\bin\\bash.exe`);
		}
		const programFilesX86 = process.env["ProgramFiles(x86)"];
		if (programFilesX86) {
			paths.push(`${programFilesX86}\\Git\\bin\\bash.exe`);
		}

		for (const path of paths) {
			if (shellPathExists(path)) {
				return getBashShellConfig(path);
			}
		}

		// 3. Fallback: search bash.exe on PATH (Cygwin, MSYS2, WSL, etc.)
		const bashOnPath = findExecutableOnPath("bash.exe");
		if (bashOnPath) {
			return getBashShellConfig(bashOnPath);
		}

		throw new Error(
			`No bash shell found. Options:\n` +
				`  1. Install Git for Windows: https://git-scm.com/download/win\n` +
				`  2. Add your bash to PATH (Cygwin, MSYS2, etc.)\n` +
				"  3. Set shellPath in settings.json\n\n" +
				`Searched Git Bash in:\n${paths.map((p) => `  ${p}`).join("\n")}`,
		);
	}

	// Unix: try /bin/bash, then bash on PATH, then fallback to sh
	if (shellPathExists("/bin/bash")) {
		return getBashShellConfig("/bin/bash");
	}

	const bashOnPath = findExecutableOnPath("bash");
	if (bashOnPath) {
		return getBashShellConfig(bashOnPath);
	}

	return { shell: "sh", args: ["-c"] };
}

export const POWERSHELL_ARGS = ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command"] as const;

/** Resolve PowerShell on Windows, preferring PowerShell 7 when available. */
export function getPowerShellConfig(): ShellConfig {
	if (process.platform !== "win32") {
		throw new Error("The powershell tool is only available on Windows.");
	}

	let shell = findExecutableOnPath("pwsh.exe");
	// Installation directories may be on any drive and need not be on PATH.
	const programFiles = process.env.ProgramFiles;
	if (!shell && programFiles) {
		const pwsh7 = win32.join(programFiles, "PowerShell", "7", "pwsh.exe");
		if (shellPathExists(pwsh7)) shell = pwsh7;
	}

	shell ??= findExecutableOnPath("powershell.exe");
	const systemRoot = process.env.SystemRoot;
	if (!shell && systemRoot) {
		const windowsPowerShell = win32.join(systemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
		if (shellPathExists(windowsPowerShell)) shell = windowsPowerShell;
	}

	if (!shell) {
		throw new Error("No PowerShell executable found. Install PowerShell or add powershell.exe/pwsh.exe to PATH.");
	}

	return { shell, args: [...POWERSHELL_ARGS] };
}

export const NON_INTERACTIVE_ENV_DEFAULTS: Readonly<Record<string, string>> = {
	PAGER: "cat",
	GIT_PAGER: "cat",
};

export function getShellEnv(baseEnv: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
	const binDir = getBinDir();
	const pathKey = Object.keys(baseEnv).find((key) => key.toLowerCase() === "path") ?? "PATH";
	const currentPath = baseEnv[pathKey] ?? "";
	const pathEntries = currentPath.split(delimiter).filter(Boolean);
	const hasBinDir = pathEntries.includes(binDir);
	const updatedPath = hasBinDir ? currentPath : [binDir, currentPath].filter(Boolean).join(delimiter);

	const env = process.env.NYCODE_SHELL_ENV_FILTER === "1" ? withoutSecretEnv(baseEnv) : baseEnv;
	const merged: NodeJS.ProcessEnv = {
		...NON_INTERACTIVE_ENV_DEFAULTS,
		...env,
		[pathKey]: updatedPath,
	};
	if (baseEnv.PAGER === undefined) merged.PAGER = NON_INTERACTIVE_ENV_DEFAULTS.PAGER;
	if (baseEnv.GIT_PAGER === undefined) merged.GIT_PAGER = NON_INTERACTIVE_ENV_DEFAULTS.GIT_PAGER;
	return merged;
}

// Names that carry credentials (Codex's default shell_environment_policy excludes the same patterns).
// Not AUTH: SSH_AUTH_SOCK and XAUTHORITY are sockets and paths the shell needs.
const SECRET_ENV_NAME = /(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL)/i;

/**
 * `env` without credential-looking variables (`*KEY*`, `*TOKEN*`, `*SECRET*`, ...), so commands the model runs cannot
 * read the provider keys nycode itself uses. Opt-in through NYCODE_SHELL_ENV_FILTER=1: many workflows (gh, cloud
 * CLIs, scripts calling APIs) need those variables.
 */
export function withoutSecretEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
	return Object.fromEntries(Object.entries(env).filter(([name]) => !SECRET_ENV_NAME.test(name)));
}

/**
 * Sanitize binary output for display/storage.
 * Removes characters that crash string-width or cause display issues:
 * - Control characters (except tab, newline, carriage return)
 * - Unicode interlinear annotation characters U+FFF9..U+FFFB (crash string-width due to a bug)
 */
export function sanitizeBinaryOutput(str: string): string {
	// All removed characters are single UTF-16 code units, so surrogate pairs are never split.
	return str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFF9-\uFFFB]/g, "");
}

/**
 * Parse field 22 (`starttime` in clock ticks) from Linux `/proc/<pid>/stat` content.
 * `comm` is enclosed in `(...)` and may itself contain spaces or parentheses, so split after the last `)`.
 */
export function parseLinuxProcStatStartTime(statText: string): string | null {
	const closeParen = statText.lastIndexOf(")");
	if (closeParen === -1) return null;
	const fieldsAfterComm = statText
		.slice(closeParen + 1)
		.trim()
		.split(/\s+/);
	// Field 3 is state (index 0), so field 22 (`starttime`) is index 19.
	const startTime = fieldsAfterComm[19];
	return startTime && /^\d+$/.test(startTime) ? startTime : null;
}

export function readProcessStartMarker(pid: number): string | null {
	if (pid <= 0) return null;
	if (process.platform === "linux") {
		try {
			return parseLinuxProcStatStartTime(readFileSync(`/proc/${pid}/stat`, "utf-8"));
		} catch {
			return null;
		}
	}
	if (process.platform === "darwin") {
		try {
			const res = spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], {
				encoding: "utf-8",
				timeout: 1000,
			});
			const marker = res.status === 0 ? res.stdout.trim() : "";
			return marker || null;
		} catch {
			return null;
		}
	}
	return null;
}

/**
 * Detached child processes are tracked alongside their kernel start-time marker (`{ pid, started }`)
 * so shutdown cleanup never signals an unrelated process if the OS recycled `pid`.
 */
const trackedDetachedChildPids = new Map<number, string | null>();
let processStartReader: (pid: number) => string | null = readProcessStartMarker;

export function setProcessStartReaderForTests(reader?: (pid: number) => string | null): void {
	processStartReader = reader ?? readProcessStartMarker;
}

export function trackDetachedChildPid(pid: number): void {
	trackedDetachedChildPids.set(pid, processStartReader(pid));
}

export function untrackDetachedChildPid(pid: number): void {
	trackedDetachedChildPids.delete(pid);
}

function isSameTrackedProcess(pid: number, recordedStart: string | null): boolean {
	if (recordedStart === null) return true;
	const currentStart = processStartReader(pid);
	return currentStart === recordedStart;
}

/** Kill every tracked shell process tree whose start-time marker still matches. */
export function killTrackedDetachedChildren(): void {
	if (trackedDetachedChildPids.size === 0) return;
	const verifiedPids: number[] = [];
	for (const [pid, recordedStart] of trackedDetachedChildPids.entries()) {
		if (isSameTrackedProcess(pid, recordedStart)) {
			verifiedPids.push(pid);
		}
	}
	trackedDetachedChildPids.clear();
	if (verifiedPids.length === 0) return;

	if (process.platform === "win32") {
		// Callers exit right after this. Exiting kills the shell (libuv's job object), and taskkill /T
		// then no longer finds the shell's descendants, so wait for taskkill. windowsHide gives it its own
		// console, so a console close (SIGHUP) does not end it too.
		const pidArgs = verifiedPids.flatMap((pid) => ["/PID", String(pid)]);
		spawnSync(getTaskkillPath(), ["/F", "/T", ...pidArgs], {
			stdio: "ignore",
			timeout: 2000,
			windowsHide: true,
		});
	} else {
		for (const pid of verifiedPids) {
			killProcessTree(pid);
		}
	}
}

// Use the trusted System32 executable so cleanup does not depend on PATH.
function getTaskkillPath(): string {
	return join(process.env.SystemRoot || "C:\\Windows", "System32", "taskkill.exe");
}

/**
 * Kill a process and all its children (cross-platform)
 */
export function killProcessTree(pid: number): void {
	if (process.platform === "win32") {
		try {
			const child = spawn(getTaskkillPath(), ["/F", "/T", "/PID", String(pid)], {
				stdio: "ignore",
				detached: true,
				windowsHide: true,
			});
			// A failed spawn emits "error" asynchronously; consume it to avoid crashing Node.
			child.once("error", () => {});
		} catch {
			// Ignore errors if taskkill fails.
		}
	} else {
		if (process.platform === "darwin") {
			// macOS signals group members individually after releasing the group lock. A killed
			// child can wake its waiting shell before that shell is signalled, letting `a; b`
			// start b during cancellation (#11252). Stop the group first to reduce this race;
			// this is best-effort, not an atomic freeze. SIGKILL also kills stopped processes.
			// Linux holds tasklist_lock across group signalling; child exit notification needs
			// its write lock, so the shell is signalled before observing the killed child's exit.
			try {
				process.kill(-pid, "SIGSTOP");
			} catch {
				// A failed stop must not prevent the kill attempt or its single-process fallback.
			}
		}
		// Use SIGKILL on Unix/Linux/Mac
		try {
			process.kill(-pid, "SIGKILL");
		} catch {
			// Fallback to killing just the child if process group kill fails
			try {
				process.kill(pid, "SIGKILL");
			} catch {
				// Process already dead
			}
		}
	}
}

function isProcessGroupAlive(pid: number): boolean {
	try {
		process.kill(-pid, 0);
		return true;
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === "EPERM") return true;
	}
	try {
		process.kill(pid, 0);
		return true;
	} catch (err) {
		return (err as NodeJS.ErrnoException).code === "EPERM";
	}
}

/**
 * Gracefully terminate a process tree: sends SIGTERM and waits up to `graceMs`
 * for the process group to exit cleanly (removing locks and flushing buffers),
 * then escalates to SIGKILL via `killProcessTree`. On Windows sends `taskkill /T`
 * before escalating to `taskkill /F /T`.
 */
export async function killProcessTreeGraceful(pid: number, graceMs = 2000): Promise<void> {
	if (graceMs <= 0) {
		killProcessTree(pid);
		return;
	}
	if (process.platform === "win32") {
		try {
			const soft = spawn(getTaskkillPath(), ["/T", "/PID", String(pid)], {
				stdio: "ignore",
				detached: true,
				windowsHide: true,
			});
			soft.once("error", () => {});
		} catch {
			// Fall through to forced kill.
		}
		await new Promise<void>((resolve) => {
			const timer = setTimeout(resolve, Math.min(graceMs, 500));
			timer.unref?.();
		});
		killProcessTree(pid);
		return;
	}

	let signaled = false;
	try {
		process.kill(-pid, "SIGTERM");
		signaled = true;
	} catch {
		try {
			process.kill(pid, "SIGTERM");
			signaled = true;
		} catch {
			// Already exited.
			return;
		}
	}
	if (!signaled) return;

	const deadline = Date.now() + graceMs;
	const pollMs = 50;
	while (Date.now() < deadline) {
		if (!isProcessGroupAlive(pid)) return;
		const remaining = deadline - Date.now();
		if (remaining <= 0) break;
		await new Promise<void>((resolve) => {
			const timer = setTimeout(resolve, Math.min(pollMs, remaining));
			timer.unref?.();
		});
	}

	if (isProcessGroupAlive(pid)) {
		killProcessTree(pid);
	}
}
