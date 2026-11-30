/**
 * Explicit separation between unverified (`none`), self-reported (`attested`), and independently
 * harness-checked (`verified`) subagent acceptance status.
 * Independent checks NEVER use `shell: true`.
 */

import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type AcceptanceStatus =
	| { readonly kind: "none" }
	| { readonly kind: "attested"; readonly claim: string }
	| { readonly kind: "verified"; readonly checkedFiles: readonly string[]; readonly checksPassed: number };

export interface VerificationCommand {
	readonly command: string;
	readonly args: readonly string[];
}

export interface VerifyAcceptanceOptions {
	readonly cwd: string;
	readonly output: string;
	readonly files?: readonly string[];
	readonly commands?: readonly VerificationCommand[];
	readonly timeoutMs?: number;
}

const ATTESTATION_RE = /\b(completed|done|fixed|implemented|verified|passed|all tests pass|ready for review)\b/i;

/** Classify a child's textual output into `attested` (self-reported) or `none`. Never returns `verified`. */
export function classifyAttestation(output: string): AcceptanceStatus {
	const trimmed = output.trim();
	if (!trimmed) return { kind: "none" };
	const lines = trimmed
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
	const claimLine = lines.find((line) => ATTESTATION_RE.test(line));
	if (!claimLine) return { kind: "none" };
	return { kind: "attested", claim: claimLine.slice(0, 240) };
}

/**
 * Independently verify declared files and structured verification commands (`shell: false`).
 * Returns `{ kind: "verified", ... }` ONLY when at least one independent check ran and every check succeeded;
 * otherwise falls back to `classifyAttestation(output)` (`attested` or `none`).
 */
export async function verifyAcceptance(options: VerifyAcceptanceOptions): Promise<AcceptanceStatus> {
	const files = options.files ?? [];
	const commands = options.commands ?? [];
	if (files.length === 0 && commands.length === 0) {
		return classifyAttestation(options.output);
	}

	const resolvedCwd = path.resolve(options.cwd);
	const checkedFiles: string[] = [];
	let checksPassed = 0;

	for (const relFile of files) {
		const target = path.resolve(resolvedCwd, relFile);
		const relative = path.relative(resolvedCwd, target);
		if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
			return classifyAttestation(options.output);
		}
		try {
			const stat = await fs.promises.stat(target);
			if (!stat.isFile()) return classifyAttestation(options.output);
			checkedFiles.push(relative.replaceAll("\\", "/"));
			checksPassed++;
		} catch {
			return classifyAttestation(options.output);
		}
	}

	const timeout = options.timeoutMs ?? 30_000;
	for (const spec of commands) {
		if (!spec.command || spec.command.includes("\0")) {
			return classifyAttestation(options.output);
		}
		try {
			await execFileAsync(spec.command, [...spec.args], {
				cwd: resolvedCwd,
				timeout,
				// Strictly never shell: true — independent verification runs explicit argv only.
				windowsHide: true,
			});
			checksPassed++;
		} catch {
			return classifyAttestation(options.output);
		}
	}

	if (checksPassed === 0) {
		return classifyAttestation(options.output);
	}
	return {
		kind: "verified",
		checkedFiles,
		checksPassed,
	};
}
