/**
 * Memory store concurrency locking and deterministic hygiene auditing (#28, #95).
 */

import * as fs from "node:fs";
import * as path from "node:path";

export const STALE_MEMORY_DAYS = 30;

const LOCK_FILE = ".memory.lock";
const DEFAULT_LOCK_TIMEOUT_MS = 5_000;
const DEFAULT_LOCK_STALE_MS = 10_000;
const LOCK_RETRY_MS = 15;
const INDEX_MAX_LINES = 200;
const INDEX_MAX_BYTES = 25_000;

export interface StaleMemoryNote {
	file: string;
	modified: string;
	ageDays: number;
}

export interface MemoryStoreAudit {
	brokenLinks: string[];
	orphanFiles: string[];
	staleFiles: StaleMemoryNote[];
	indexLines: number;
	indexBytes: number;
}

function isPidAlive(pid: number): boolean {
	if (!Number.isInteger(pid) || pid <= 0) return false;
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

function readLockHolder(lockPath: string): { pid?: number; token?: string } | undefined {
	try {
		return JSON.parse(fs.readFileSync(lockPath, "utf-8")) as { pid?: number; token?: string };
	} catch {
		return undefined;
	}
}

/**
 * Serialize cross-process memory store mutations with an exclusive lockfile (`O_CREAT | O_EXCL`)
 * and automatic stale-lock reclamation (dead PID or age > `staleMs`).
 */
export async function withMemoryStoreLock<T>(
	dir: string,
	fn: () => Promise<T> | T,
	options: { timeoutMs?: number; staleMs?: number } = {},
): Promise<T> {
	const timeoutMs = options.timeoutMs ?? DEFAULT_LOCK_TIMEOUT_MS;
	const staleMs = options.staleMs ?? DEFAULT_LOCK_STALE_MS;
	fs.mkdirSync(dir, { recursive: true });
	const lockPath = path.join(dir, LOCK_FILE);
	const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
	const deadline = Date.now() + timeoutMs;

	for (;;) {
		try {
			fs.writeFileSync(lockPath, JSON.stringify({ pid: process.pid, token, t: Date.now() }), {
				flag: "wx",
				mode: 0o600,
			});
			break;
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
		}

		const holder = readLockHolder(lockPath);
		let stale = false;
		if (typeof holder?.pid === "number" && !isPidAlive(holder.pid)) {
			stale = true;
		} else {
			try {
				if (Date.now() - fs.statSync(lockPath).mtimeMs > staleMs) stale = true;
			} catch {
				// Lock removed concurrently; retry immediately.
				continue;
			}
		}

		if (stale) {
			const reclaimPath = `${lockPath}.reclaim`;
			let reclaimed = false;
			let removed = false;
			try {
				fs.writeFileSync(reclaimPath, token, { flag: "wx", mode: 0o600 });
				reclaimed = true;
			} catch (err) {
				if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
				try {
					if (Date.now() - fs.statSync(reclaimPath).mtimeMs > staleMs) {
						fs.rmSync(reclaimPath, { force: true });
					}
				} catch {
					// Contender finished reclaiming.
				}
			}
			if (reclaimed) {
				try {
					// Re-verify staleness while holding the exclusive reclaim mutex so we never
					// remove a fresh lock acquired concurrently by another process.
					const currentHolder = readLockHolder(lockPath);
					const sameHolder =
						holder?.token !== undefined
							? currentHolder?.token === holder.token
							: currentHolder?.pid === holder?.pid;
					let stillStale = false;
					if (sameHolder) {
						if (typeof currentHolder?.pid === "number" && !isPidAlive(currentHolder.pid)) {
							stillStale = true;
						} else {
							try {
								if (Date.now() - fs.statSync(lockPath).mtimeMs > staleMs) stillStale = true;
							} catch {
								stillStale = false;
							}
						}
					}
					if (stillStale) {
						const tomb = `${lockPath}.stale.${token}`;
						try {
							fs.renameSync(lockPath, tomb);
							fs.rmSync(tomb, { force: true });
							removed = true;
						} catch {
							// Already removed concurrently or transient failure; retry after backoff below.
						}
					}
				} finally {
					fs.rmSync(reclaimPath, { force: true });
				}
			}
			if (removed && Date.now() < deadline) continue;
		}
		if (Date.now() >= deadline) {
			throw new Error("memory store lock busy; retry");
		}
		await new Promise((resolve) => setTimeout(resolve, LOCK_RETRY_MS));
	}

	try {
		return await fn();
	} finally {
		if (readLockHolder(lockPath)?.token === token) {
			fs.rmSync(lockPath, { force: true });
		}
	}
}

function isDirectStoreFile(absDir: string, target: string): string | undefined {
	if (!target || target.includes("\0")) return undefined;
	const resolved = path.resolve(absDir, target);
	if (path.dirname(resolved) !== absDir) return undefined;
	return resolved;
}

function extractNoteModifiedMs(filePath: string, body?: string): number | undefined {
	try {
		const head = (body ?? fs.readFileSync(filePath, "utf-8")).slice(0, 2000).replace(/\r\n/g, "\n");
		const fm = /^---\n([\s\S]*?)(?:\n---|$)/.exec(head)?.[1] ?? "";
		const raw = /^\s*modified\s*:\s*["']?([^\s"'#]+)/m.exec(fm)?.[1];
		if (raw) {
			const parsed = Date.parse(raw);
			if (Number.isFinite(parsed)) return parsed;
		}
	} catch {
		// Fall back to stat mtime below.
	}
	try {
		return fs.statSync(filePath).mtimeMs;
	} catch {
		return undefined;
	}
}

/**
 * Deterministic, zero-LLM inspection of a memory store directory against its `MEMORY.md` index.
 */
export function auditMemoryStore(dir: string, indexText: string, nowMs = Date.now()): MemoryStoreAudit {
	const absDir = path.resolve(dir);
	const brokenLinks: string[] = [];
	const referenced = new Set<string>();

	const lines = indexText.split(/\r?\n/);
	if (lines.at(-1) === "") lines.pop();

	for (const line of lines) {
		if (!line.startsWith("- ")) continue;
		const target = /\]\(([^)]+)\)/.exec(line)?.[1]?.trim();
		if (!target) continue;
		const resolved = isDirectStoreFile(absDir, target);
		if (!resolved || !target.toLowerCase().endsWith(".md") || path.basename(resolved).toLowerCase() === "memory.md") {
			brokenLinks.push(target);
			continue;
		}
		try {
			const stat = fs.lstatSync(resolved);
			if (!stat.isFile()) {
				brokenLinks.push(target);
				continue;
			}
			referenced.add(path.basename(resolved));
		} catch {
			brokenLinks.push(target);
		}
	}

	const orphanFiles: string[] = [];
	const staleFiles: StaleMemoryNote[] = [];
	let entries: string[] = [];
	try {
		entries = fs.readdirSync(absDir).sort();
	} catch {
		entries = [];
	}

	for (const name of entries) {
		if (!name.toLowerCase().endsWith(".md") || name.toLowerCase() === "memory.md") continue;
		const fullPath = path.join(absDir, name);
		try {
			if (!fs.lstatSync(fullPath).isFile()) continue;
		} catch {
			continue;
		}
		if (!referenced.has(name)) orphanFiles.push(name);
		const modMs = extractNoteModifiedMs(fullPath);
		if (modMs !== undefined) {
			const ageDays = Math.max(0, Math.floor((nowMs - modMs) / 86_400_000));
			if (ageDays >= STALE_MEMORY_DAYS) {
				staleFiles.push({ file: name, modified: new Date(modMs).toISOString().slice(0, 10), ageDays });
			}
		}
	}

	return {
		brokenLinks,
		orphanFiles,
		staleFiles,
		indexLines: lines.length,
		indexBytes: Buffer.byteLength(indexText, "utf-8"),
	};
}

/**
 * Filter out bullet entries from `MEMORY.md` whose linked topic file is missing or escapes `dir`
 * so dead links never waste per-turn system-prompt tokens.
 */
export function filterMissingIndexEntries(dir: string, indexText: string): string {
	const absDir = path.resolve(dir);
	const kept: string[] = [];
	for (const line of indexText.split(/\r?\n/)) {
		if (line.startsWith("- ")) {
			const target = /\]\(([^)]+)\)/.exec(line)?.[1]?.trim();
			if (target) {
				const resolved = isDirectStoreFile(absDir, target);
				if (!resolved) continue;
				try {
					if (!fs.lstatSync(resolved).isFile()) continue;
				} catch {
					continue;
				}
			}
		}
		kept.push(line);
	}
	return kept.join("\n");
}

/**
 * One-line modification-age metadata header prepended to `memory { action: "read" }` results.
 */
export function formatMemoryAgeHeader(filePath: string, body: string, nowMs = Date.now()): string {
	const modMs = extractNoteModifiedMs(filePath, body);
	if (modMs === undefined) return "";
	const isoDate = new Date(modMs).toISOString().slice(0, 10);
	const ageDays = Math.max(0, Math.floor((nowMs - modMs) / 86_400_000));
	if (ageDays >= STALE_MEMORY_DAYS) {
		return `[modified: ${isoDate} (${ageDays}d ago — stale; verify against current code/git before relying on it)]\n`;
	}
	return `[modified: ${isoDate} (${ageDays}d ago)]\n`;
}

/** Concise notice appended to `memory { action: "list" }` ONLY when anomalies exist. */
export function formatListAnomalyNotice(audit: MemoryStoreAudit): string {
	const parts: string[] = [];
	if (audit.brokenLinks.length > 0) parts.push(`broken links: ${audit.brokenLinks.join(", ")}`);
	if (audit.orphanFiles.length > 0) parts.push(`orphan topic files: ${audit.orphanFiles.join(", ")}`);
	if (parts.length === 0) return "";
	return `\n\n[Memory store hygiene: ${parts.join("; ")}. Run /memory check or /memory consolidate to repair.]`;
}

/** Deterministic report for `/memory check` (zero LLM calls). */
export function formatAuditReport(dir: string, audit: MemoryStoreAudit): string {
	const lines = [
		`Memory check (${dir})`,
		`  Index usage:  ${audit.indexLines}/${INDEX_MAX_LINES} lines, ${audit.indexBytes}/${INDEX_MAX_BYTES} bytes`,
		`  Broken links: ${audit.brokenLinks.length === 0 ? "none" : audit.brokenLinks.join(", ")}`,
		`  Orphan files: ${audit.orphanFiles.length === 0 ? "none" : audit.orphanFiles.join(", ")}`,
		`  Stale (>=${STALE_MEMORY_DAYS}d): ${
			audit.staleFiles.length === 0
				? "none"
				: audit.staleFiles.map((s) => `${s.file} (${s.modified}, ${s.ageDays}d)`).join(", ")
		}`,
	];
	if (audit.brokenLinks.length > 0 || audit.orphanFiles.length > 0 || audit.staleFiles.length > 0) {
		lines.push("Run /memory consolidate to review and clean up these findings.");
	}
	return lines.join("\n");
}

/** Bounded single-turn prompt for explicit user-invoked `/memory consolidate`. */
export function buildConsolidatePrompt(dir: string, audit: MemoryStoreAudit, sessionDir?: string): string {
	const findings = [
		`Memory store: ${dir}`,
		`Index usage: ${audit.indexLines}/${INDEX_MAX_LINES} lines, ${audit.indexBytes}/${INDEX_MAX_BYTES} bytes`,
		`Broken links (${audit.brokenLinks.length}): ${audit.brokenLinks.join(", ") || "none"}`,
		`Orphan files (${audit.orphanFiles.length}): ${audit.orphanFiles.join(", ") || "none"}`,
		`Stale notes >=${STALE_MEMORY_DAYS}d (${audit.staleFiles.length}): ${
			audit.staleFiles.map((s) => `${s.file} (${s.modified})`).join(", ") || "none"
		}`,
		...(sessionDir ? [`Project session transcripts dir: ${sessionDir}`] : []),
	].join("\n");
	return [
		"Perform one bounded memory consolidation pass on the project memory store:",
		"",
		findings,
		"",
		"Instructions:",
		"1. Inspect MEMORY.md and any broken links, orphan files, or stale notes above.",
		"2. Verify factual claims in suspect/stale notes against current repository files and git state; remove or update contradicted/obsolete notes using the `memory` tool.",
		"3. Re-index useful orphan topic files or delete redundant ones; fix or remove broken links in MEMORY.md.",
		"4. Keep MEMORY.md concise (one line per entry, under 200 lines / 25KB) by demoting detail into topic files.",
		"5. Report a short summary of what changed.",
	].join("\n");
}
