/**
 * Trust-gated deterministic verification command for `/goal` (clean-room).
 *
 * A verify command only runs when `sha256(realpathSync(cwd) + "\0" + command.trim())`
 * is present in `<agentDir>/goal-trusted-verify.json` (`0o600`, atomic write, symlink
 * refusal). Runs in its own process group with a 5-minute default timeout and 16 KiB
 * output cap, killing the entire process group on timeout or abort.
 */

import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
	chmodSync,
	lstatSync,
	mkdirSync,
	readFileSync,
	realpathSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { getAgentDir } from "../../config.ts";
import type { ExtensionContext } from "../../core/extensions/types.ts";
import { sliceBytes } from "../_shared/web/output-guard.ts";

export const DEFAULT_VERIFY_TIMEOUT_MS = 5 * 60_000;
export const VERIFY_OUTPUT_CAP_BYTES = 16 * 1024;
export const TRUST_STORE_FILENAME = "goal-trusted-verify.json";

export type VerifyOutcome =
	| { kind: "skipped" }
	| { kind: "untrusted"; command: string }
	| { kind: "passed"; durationMs: number; outputExcerpt: string }
	| { kind: "failed"; exitCode: number | null; timedOut: boolean; outputExcerpt: string };

interface TrustStoreFile {
	version: 1;
	trusted: string[];
}

export interface RunVerifyCommandOptions {
	cwd: string;
	command: string;
	signal?: AbortSignal;
	timeoutMs?: number;
	maxOutputBytes?: number;
	storePath?: string;
}

/** Reject any symlink at `targetPath` to prevent trust-store redirection attacks. */
function assertNotSymlink(targetPath: string): void {
	const stat = lstatSync(targetPath, { throwIfNoEntry: false });
	if (stat?.isSymbolicLink()) {
		throw new Error(`Refusing symlink trust store path: ${targetPath}`);
	}
}

/** Default path for the per-user verify-command trust store (`<agentDir>/goal-trusted-verify.json`). */
export function verifyTrustStorePath(agentDir: string = getAgentDir()): string {
	return join(agentDir, TRUST_STORE_FILENAME);
}

/** Deterministic trust key `sha256(realpathSync(cwd) + "\0" + command.trim())`. */
export function trustKey(cwd: string, command: string): string {
	const realCwd = realpathSync(cwd);
	return createHash("sha256").update(realCwd, "utf-8").update("\0").update(command.trim(), "utf-8").digest("hex");
}

/** Read trusted keys from `<agentDir>/goal-trusted-verify.json` (fail-closed on symlinks or corrupt data). */
export function readVerifyTrustStore(storePath: string = verifyTrustStorePath()): Set<string> {
	assertNotSymlink(storePath);
	const stat = lstatSync(storePath, { throwIfNoEntry: false });
	if (!stat) return new Set();
	if (!stat.isFile()) {
		throw new Error(`Verify trust store is not a regular file: ${storePath}`);
	}
	const parsed = JSON.parse(readFileSync(storePath, "utf-8")) as Partial<TrustStoreFile> | null;
	if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.trusted)) {
		return new Set();
	}
	return new Set(
		parsed.trusted.filter((entry): entry is string => typeof entry === "string" && /^[0-9a-f]{64}$/.test(entry)),
	);
}

/** Return true iff `(realpath(cwd), command.trim())` has been explicitly trusted by the user. */
export function isVerifyCommandTrusted(
	cwd: string,
	command: string,
	storePath: string = verifyTrustStorePath(),
): boolean {
	const trimmed = command.trim();
	if (!trimmed) return false;
	try {
		const key = trustKey(cwd, trimmed);
		return readVerifyTrustStore(storePath).has(key);
	} catch {
		return false;
	}
}

/** Record explicit user trust for `(realpath(cwd), command.trim())` via atomic `0o600` write. */
export function trustVerifyCommand(cwd: string, command: string, storePath: string = verifyTrustStorePath()): string {
	const trimmed = command.trim();
	if (!trimmed) throw new Error("Verify command cannot be empty");
	const dir = dirname(storePath);
	assertNotSymlink(dir);
	mkdirSync(dir, { recursive: true, mode: 0o700 });
	assertNotSymlink(storePath);

	const keys = readVerifyTrustStore(storePath);
	const key = trustKey(cwd, trimmed);
	keys.add(key);

	const payload: TrustStoreFile = { version: 1, trusted: [...keys].sort() };
	const tmpPath = `${storePath}.tmp.${process.pid}.${randomBytes(6).toString("hex")}`;
	assertNotSymlink(tmpPath);
	try {
		writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, { encoding: "utf-8", mode: 0o600 });
		chmodSync(tmpPath, 0o600);
		renameSync(tmpPath, storePath);
		chmodSync(storePath, 0o600);
	} catch (error) {
		rmSync(tmpPath, { force: true });
		throw error;
	}
	return key;
}

/** Interactive confirmation gate for `--verify`: fails closed in headless/unconfirmed sessions. */
export async function ensureVerifyCommandTrusted(
	ctx: Pick<ExtensionContext, "cwd" | "hasUI" | "ui">,
	verifyCommand: string,
	storePath?: string,
): Promise<{ kind: "trusted" } | { kind: "denied"; reason: string; level: "warning" | "error" }> {
	if (isVerifyCommandTrusted(ctx.cwd, verifyCommand, storePath)) {
		return { kind: "trusted" };
	}
	if (!ctx.hasUI || typeof ctx.ui.confirm !== "function") {
		return {
			kind: "denied",
			reason: `untrusted_verify_command: comando "${verifyCommand}" precisa ser aprovado interativamente antes de rodar em modo headless.`,
			level: "error",
		};
	}
	const approved = await ctx.ui.confirm(
		"Confiar no comando de verificação?",
		`Executar automaticamente em ${ctx.cwd}:\n${verifyCommand}`,
	);
	if (!approved) {
		return { kind: "denied", reason: "Comando --verify não aprovado; objetivo não definido.", level: "warning" };
	}
	trustVerifyCommand(ctx.cwd, verifyCommand, storePath);
	return { kind: "trusted" };
}

function killProcessGroup(pid: number | undefined, fallbackKill: () => void): void {
	if (pid !== undefined && pid > 0) {
		try {
			process.kill(-pid, "SIGKILL");
			return;
		} catch {
			// Fall back to direct child kill when process group already exited or platform lacks negative-pid kill.
		}
	}
	try {
		fallbackKill();
	} catch {
		// Already dead.
	}
}

function capVerifyOutput(chunks: readonly Buffer[], totalBytes: number, maxOutputBytes: number): string {
	const joined = Buffer.concat(chunks).toString("utf-8");
	if (totalBytes <= maxOutputBytes) return joined;
	const notice = `\n...[truncated to ${maxOutputBytes} bytes; ${totalBytes} bytes total]`;
	const bodyBudget = Math.max(0, maxOutputBytes - Buffer.byteLength(notice, "utf-8"));
	return `${sliceBytes(joined, bodyBudget)}${notice}`;
}

/**
 * Execute a trusted verify command with timeout, 16 KiB output cap, and process-group kill on abort.
 * Fails closed (`{ kind: "untrusted" }`) when the command is not in the trust store.
 */
export async function runVerifyCommand(options: RunVerifyCommandOptions): Promise<VerifyOutcome> {
	const command = options.command.trim();
	if (!command) return { kind: "skipped" };

	const storePath = options.storePath ?? verifyTrustStorePath();
	if (!isVerifyCommandTrusted(options.cwd, command, storePath)) {
		return { kind: "untrusted", command };
	}

	const timeoutMs = Math.max(100, options.timeoutMs ?? DEFAULT_VERIFY_TIMEOUT_MS);
	const maxOutputBytes = Math.max(256, options.maxOutputBytes ?? VERIFY_OUTPUT_CAP_BYTES);
	const startedAt = Date.now();

	return new Promise<VerifyOutcome>((resolve) => {
		const child = spawn("sh", ["-c", command], {
			cwd: options.cwd,
			detached: true,
			stdio: ["ignore", "pipe", "pipe"],
		});

		const collected: Buffer[] = [];
		let collectedBytes = 0;
		let totalBytes = 0;
		let timedOut = false;
		let settled = false;

		const appendChunk = (chunk: Buffer): void => {
			totalBytes += chunk.length;
			if (collectedBytes >= maxOutputBytes) return;
			const remaining = maxOutputBytes - collectedBytes;
			const slice = chunk.length <= remaining ? chunk : chunk.subarray(0, remaining);
			collected.push(slice);
			collectedBytes += slice.length;
		};

		child.stdout?.on("data", appendChunk);
		child.stderr?.on("data", appendChunk);

		const finish = (outcome: VerifyOutcome): void => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			options.signal?.removeEventListener("abort", onAbort);
			resolve(outcome);
		};

		const onAbort = (): void => {
			killProcessGroup(child.pid, () => child.kill("SIGKILL"));
			finish({
				kind: "failed",
				exitCode: null,
				timedOut: false,
				outputExcerpt: capVerifyOutput(collected, totalBytes, maxOutputBytes) || "aborted",
			});
		};

		if (options.signal?.aborted) {
			onAbort();
			return;
		}
		options.signal?.addEventListener("abort", onAbort, { once: true });

		const timer = setTimeout(() => {
			timedOut = true;
			killProcessGroup(child.pid, () => child.kill("SIGKILL"));
		}, timeoutMs);
		timer.unref?.();

		child.on("error", (error) => {
			finish({
				kind: "failed",
				exitCode: null,
				timedOut,
				outputExcerpt: error.message,
			});
		});

		child.on("close", (code) => {
			const outputExcerpt = capVerifyOutput(collected, totalBytes, maxOutputBytes);
			if (!timedOut && code === 0) {
				finish({
					kind: "passed",
					durationMs: Date.now() - startedAt,
					outputExcerpt,
				});
			} else {
				finish({
					kind: "failed",
					exitCode: code,
					timedOut,
					outputExcerpt,
				});
			}
		});
	});
}
