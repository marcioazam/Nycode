/**
 * Per-session isolated scratch TMPDIR (0o700) with PID + process start-token manifest and
 * safe orphan sweeping that verifies ESRCH or PID recycling before removing anything.
 * Fail-closed: if the owning process identity cannot be verified as dead, the directory is kept.
 */

import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const SCRATCH_PREFIX = "nycode-scratch-";
const MANIFEST_FILENAME = ".nycode-scratch.json";

export interface ScratchLease {
	readonly dir: string;
	readonly pid: number;
	readonly processStartToken: string;
}

export interface ScratchManifest {
	readonly pid: number;
	readonly processStartToken: string;
	readonly createdAt: number;
}

export type ProcessLivenessVerdict =
	| { readonly kind: "dead"; readonly reason: "esrch" | "pid_recycled" }
	| { readonly kind: "alive" }
	| { readonly kind: "unverifiable"; readonly reason: string };

export interface ProcessIdentityProbe {
	signalZero(pid: number): "alive" | "esrch" | "eperm";
	readStartToken(pid: number): string | undefined;
}

/**
 * Parse field 22 (starttime in clock ticks since boot) from Linux `/proc/<pid>/stat`.
 * The comm field (field 2) can contain spaces and parentheses, so we locate the last `)`.
 */
export function parseProcStatStartToken(statContent: string): string | undefined {
	const closeParen = statContent.lastIndexOf(")");
	if (closeParen === -1) return undefined;
	const rest = statContent.slice(closeParen + 1).trim();
	if (!rest) return undefined;
	const fields = rest.split(/\s+/);
	// Field 3 (state) is index 0, so field 22 (starttime) is index 19.
	const startTime = fields[19];
	return startTime && /^\d+$/.test(startTime) ? `proc:${startTime}` : undefined;
}

/** Read a stable start-time token for `pid`, or undefined if unverifiable. */
export function readProcessStartToken(pid: number = process.pid): string | undefined {
	if (!Number.isInteger(pid) || pid <= 0) return undefined;
	if (process.platform === "linux") {
		try {
			const stat = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
			return parseProcStatStartToken(stat);
		} catch {
			return undefined;
		}
	}
	try {
		const out = execFileSync("ps", ["-p", String(pid), "-o", "lstart="], {
			encoding: "utf8",
			timeout: 1500,
			stdio: ["ignore", "pipe", "ignore"],
		}).trim();
		return out ? `ps:${out}` : undefined;
	} catch {
		return undefined;
	}
}

export const defaultProcessProbe: ProcessIdentityProbe = {
	signalZero(pid: number): "alive" | "esrch" | "eperm" {
		try {
			process.kill(pid, 0);
			return "alive";
		} catch (error) {
			const code = (error as NodeJS.ErrnoException).code;
			if (code === "ESRCH") return "esrch";
			return "eperm";
		}
	},
	readStartToken(pid: number): string | undefined {
		return readProcessStartToken(pid);
	},
};

/**
 * Determine whether the original owner of a scratch directory is dead.
 * Fail-closed: returns `unverifiable` (never `dead`) when liveness or start token cannot be proven.
 */
export function checkProcessOwnerLiveness(
	pid: number,
	expectedStartToken: string,
	probe: ProcessIdentityProbe = defaultProcessProbe,
): ProcessLivenessVerdict {
	if (!Number.isInteger(pid) || pid <= 0) {
		return { kind: "unverifiable", reason: "invalid_pid" };
	}
	const sig = probe.signalZero(pid);
	if (sig === "esrch") {
		return { kind: "dead", reason: "esrch" };
	}
	if (!expectedStartToken.trim()) {
		return { kind: "unverifiable", reason: "missing_expected_token" };
	}
	const currentToken = probe.readStartToken(pid);
	if (!currentToken) {
		return { kind: "unverifiable", reason: "token_unreadable" };
	}
	if (currentToken !== expectedStartToken) {
		return { kind: "dead", reason: "pid_recycled" };
	}
	return { kind: "alive" };
}

/** Create an isolated per-session scratch directory (0o700) with owner manifest. */
export function createSessionScratchDir(
	baseDir: string = os.tmpdir(),
	pid: number = process.pid,
	probe: ProcessIdentityProbe = defaultProcessProbe,
): ScratchLease {
	fs.mkdirSync(baseDir, { recursive: true, mode: 0o700 });
	const dir = path.join(baseDir, `${SCRATCH_PREFIX}${pid}-${randomUUID().slice(0, 8)}`);
	fs.mkdirSync(dir, { mode: 0o700 });
	const processStartToken = probe.readStartToken(pid) ?? "";
	const manifest: ScratchManifest = {
		pid,
		processStartToken,
		createdAt: Date.now(),
	};
	fs.writeFileSync(path.join(dir, MANIFEST_FILENAME), JSON.stringify(manifest), {
		encoding: "utf8",
		mode: 0o600,
	});
	return { dir, pid, processStartToken };
}

function readScratchManifest(dir: string): ScratchManifest | undefined {
	try {
		const raw = fs.readFileSync(path.join(dir, MANIFEST_FILENAME), "utf8");
		const parsed = JSON.parse(raw) as Partial<ScratchManifest> | null;
		if (
			!parsed ||
			typeof parsed !== "object" ||
			typeof parsed.pid !== "number" ||
			typeof parsed.processStartToken !== "string" ||
			typeof parsed.createdAt !== "number"
		) {
			return undefined;
		}
		return {
			pid: parsed.pid,
			processStartToken: parsed.processStartToken,
			createdAt: parsed.createdAt,
		};
	} catch {
		return undefined;
	}
}

export interface SweepScratchResult {
	readonly removed: readonly string[];
	readonly kept: readonly string[];
}

/**
 * Sweep orphaned scratch directories under `baseDir`.
 * Fail-closed: directories without a valid manifest, belonging to a live process,
 * or whose start token cannot be verified are never deleted.
 */
export function sweepOrphanScratchDirs(
	baseDir: string = os.tmpdir(),
	options?: { ownDir?: string; probe?: ProcessIdentityProbe },
): SweepScratchResult {
	const removed: string[] = [];
	const kept: string[] = [];
	const probe = options?.probe ?? defaultProcessProbe;
	let entries: string[];
	try {
		entries = fs.readdirSync(baseDir);
	} catch {
		return { removed, kept };
	}
	for (const name of entries) {
		if (!name.startsWith(SCRATCH_PREFIX)) continue;
		const full = path.join(baseDir, name);
		if (options?.ownDir && path.resolve(full) === path.resolve(options.ownDir)) {
			kept.push(full);
			continue;
		}
		let stat: fs.Stats;
		try {
			stat = fs.lstatSync(full);
		} catch {
			continue;
		}
		if (!stat.isDirectory() || stat.isSymbolicLink()) {
			kept.push(full);
			continue;
		}
		const manifest = readScratchManifest(full);
		if (!manifest) {
			kept.push(full);
			continue;
		}
		const verdict = checkProcessOwnerLiveness(manifest.pid, manifest.processStartToken, probe);
		if (verdict.kind !== "dead") {
			kept.push(full);
			continue;
		}
		try {
			fs.rmSync(full, { recursive: true, force: true });
			removed.push(full);
		} catch {
			kept.push(full);
		}
	}
	return { removed, kept };
}

/** Remove a scratch lease directory owned by the current process. */
export function releaseSessionScratchDir(lease: ScratchLease | undefined): void {
	if (!lease) return;
	try {
		fs.rmSync(lease.dir, { recursive: true, force: true });
	} catch {
		// best-effort cleanup
	}
}
