// Append-only 0o600 JSONL audit log for permission guard ask/deny decisions, with secret redaction
// and retention pruning (max age in days and max entries per log file).
import * as fs from "node:fs";
import * as path from "node:path";
import { getAgentDir } from "../../../config.ts";
import type { GuardRuleId } from "./lex/tokens.ts";

export const DEFAULT_AUDIT_MAX_AGE_DAYS = 14;
export const DEFAULT_AUDIT_MAX_ENTRIES = 5_000;
export const MAX_AUDIT_SUMMARY_CHARS = 1_024;

export interface GuardAuditRecord {
	readonly ts: string;
	readonly decision: "ask" | "deny";
	readonly tool: string;
	readonly ruleId: GuardRuleId;
	readonly ruleIds: readonly GuardRuleId[];
	readonly reason: string;
	readonly cwd: string;
	readonly isSubagent: boolean;
	readonly summary?: string;
}

export interface GuardAuditOptions {
	/** Directory where `YYYY-MM-DD.jsonl` files are written. Defaults to `<agentDir>/audit/guard`. */
	readonly dir?: string;
	/** Maximum age of daily log files in days before pruning. Defaults to 14. */
	readonly maxAgeDays?: number;
	/** Maximum number of JSONL entries kept in a daily log file. Defaults to 5000. */
	readonly maxEntries?: number;
	/** Override current timestamp (for deterministic tests). */
	readonly now?: Date;
}

const DATE_FILE_RE = /^(\d{4}-\d{2}-\d{2})\.jsonl$/;

const REDACT_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
	[/\bsk-ant-api\d{2}-[A-Za-z0-9_-]{12,}\b/g, "[REDACTED_ANTHROPIC_KEY]"],
	[/\bsk-(?:proj-|live-|svcacct-)?[A-Za-z0-9_-]{20,}\b/g, "[REDACTED_API_KEY]"],
	[/\b(?:AKIA|ASIA|AGPA|AIDA|AROA)[0-9A-Z]{16}\b/g, "[REDACTED_AWS_KEY]"],
	[/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g, "[REDACTED_GH_TOKEN]"],
	[/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, "[REDACTED_GH_TOKEN]"],
	[/\bglpat-[A-Za-z0-9_-]{16,}\b/g, "[REDACTED_GL_TOKEN]"],
	[/\bxox[baprs]-[0-9]{8,}-[0-9A-Za-z-]{8,}\b/g, "[REDACTED_SLACK_TOKEN]"],
	[/\bnpm_[A-Za-z0-9]{20,}\b/g, "[REDACTED_NPM_TOKEN]"],
	[/\bBearer\s+[A-Za-z0-9._~+/=-]{16,}\b/g, "Bearer [REDACTED]"],
	[/([a-z][a-z0-9+.-]{1,15}:\/\/[^:\s/@]{1,64}):([^@\s/]{3,128})@/gi, "$1:[REDACTED]@"],
	[/(\b[A-Z][A-Z0-9_]{1,40}_(?:API_KEY|TOKEN|SECRET|PASSWORD)\s*=\s*['"]?)([^\s'"`]{6,128})/g, "$1[REDACTED]"],
	[/(\b(?:password|passwd|secret|token|api_key)\s*[:=]\s*['"]?)([^\s'"`]{6,128})/gi, "$1[REDACTED]"],
];

/** Redacts secret literals and truncates to `maxLen` characters. */
export function redactAuditText(raw: string, maxLen = MAX_AUDIT_SUMMARY_CHARS): string {
	let text = raw.length > maxLen ? `${raw.slice(0, maxLen)}...[truncated]` : raw;
	for (const [pattern, replacement] of REDACT_PATTERNS) {
		text = text.replace(pattern, replacement);
	}
	return text;
}

/** Default audit directory under `<agentDir>/audit/guard`. */
export function defaultGuardAuditDir(): string {
	return path.join(getAgentDir(), "audit", "guard");
}

function isoDateUtc(now: Date): string {
	return now.toISOString().slice(0, 10);
}

/** Removes daily JSONL files older than `maxAgeDays` from `dir`. */
export function pruneGuardAuditLogs(
	dir: string,
	maxAgeDays = DEFAULT_AUDIT_MAX_AGE_DAYS,
	now: Date = new Date(),
): number {
	if (!fs.existsSync(dir)) return 0;
	const cutoffMs = now.getTime() - Math.max(0, maxAgeDays) * 86_400_000;
	let removed = 0;
	let entries: string[];
	try {
		entries = fs.readdirSync(dir);
	} catch {
		return 0;
	}
	for (const name of entries) {
		const match = DATE_FILE_RE.exec(name);
		if (!match) continue;
		const fileDateMs = Date.parse(`${match[1]}T00:00:00.000Z`);
		if (!Number.isFinite(fileDateMs) || fileDateMs >= cutoffMs) continue;
		try {
			fs.rmSync(path.join(dir, name), { force: true });
			removed++;
		} catch {
			// Best-effort pruning; never fail a guard decision.
		}
	}
	return removed;
}

function trimMaxEntries(filePath: string, maxEntries: number): void {
	if (maxEntries <= 0) return;
	let content: string;
	try {
		content = fs.readFileSync(filePath, "utf-8");
	} catch {
		return;
	}
	const lines = content.split("\n").filter((line) => line.length > 0);
	if (lines.length <= maxEntries) return;
	const kept = `${lines.slice(lines.length - maxEntries).join("\n")}\n`;
	const tmp = `${filePath}.${process.pid}.tmp`;
	fs.rmSync(tmp, { force: true });
	fs.writeFileSync(tmp, kept, { flag: "wx", mode: 0o600 });
	fs.chmodSync(tmp, 0o600);
	fs.renameSync(tmp, filePath);
}

/** Appends one redacted `GuardAuditRecord` to `<dir>/YYYY-MM-DD.jsonl` with `0o600` permissions. */
export function appendGuardAuditLog(record: GuardAuditRecord, options: GuardAuditOptions = {}): string {
	const dir = options.dir ?? defaultGuardAuditDir();
	const now = options.now ?? new Date();
	const maxAgeDays = options.maxAgeDays ?? DEFAULT_AUDIT_MAX_AGE_DAYS;
	const maxEntries = options.maxEntries ?? DEFAULT_AUDIT_MAX_ENTRIES;

	fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
	try {
		fs.chmodSync(dir, 0o700);
	} catch {
		// Ignore chmod failure on platforms/filesystems that disallow it.
	}

	const sanitized: GuardAuditRecord = {
		ts: record.ts,
		decision: record.decision,
		tool: record.tool,
		ruleId: record.ruleId,
		ruleIds: [...record.ruleIds],
		reason: redactAuditText(record.reason),
		cwd: record.cwd,
		isSubagent: record.isSubagent,
		...(record.summary !== undefined ? { summary: redactAuditText(record.summary) } : {}),
	};

	const filePath = path.join(dir, `${isoDateUtc(now)}.jsonl`);
	const line = `${JSON.stringify(sanitized)}\n`;
	const fd = fs.openSync(filePath, "a", 0o600);
	try {
		fs.writeSync(fd, line, null, "utf-8");
	} finally {
		fs.closeSync(fd);
	}
	try {
		fs.chmodSync(filePath, 0o600);
	} catch {
		// Best effort.
	}

	trimMaxEntries(filePath, maxEntries);
	pruneGuardAuditLogs(dir, maxAgeDays, now);
	return filePath;
}
