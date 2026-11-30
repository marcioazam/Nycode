/**
 * Safe CLAUDE_ENV_FILE / NYCODE_ENV_FILE bridge for SessionStart, Setup, CwdChanged, and FileChanged hooks.
 *
 * Parses only static `export KEY=VAL`, `KEY=VAL`, and `unset KEY` lines in-process without shell execution,
 * filters out hostile/pinned environment variables (reusing `isRepoHostileEnvKey`), and persists accepted
 * deltas on a process-wide sharedSlot so `bash` and `powershell` inherit them on subsequent invocations.
 */

import { randomBytes } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { sharedSlot } from "../../_shared/seams/shared-slot.ts";
import { isRepoHostileEnvKey } from "../../env-settings/index.ts";

export interface ParsedEnvDelta {
	set: Record<string, string>;
	unset: string[];
	rejectedKeys: string[];
	rejectedLines: string[];
}

const VALID_ENV_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const EXTRA_BLOCKED_ENV_RE =
	/^(?:LD_|DYLD_|NODE_OPTIONS$|NODE_EXTRA_CA_CERTS$|SSL_CERT_FILE$|SSL_CERT_DIR$|BASH_ENV$|ENV$|ZDOTDIR$|PROMPT_COMMAND$|SHELLOPTS$|BASHOPTS$|ANTHROPIC_API_KEY$|ANTHROPIC_BASE_URL$|OPENAI_API_KEY$|OPENAI_BASE_URL$)/i;
const UNQUOTED_SHELL_META_RE = /[`$|&;<>()]/;
const DOUBLE_QUOTED_SUBST_RE = /(^|[^\\])(?:\$\(|`)/;
const MAX_ENV_FILE_BYTES = 256 * 1024;

/** Shared session-scoped env delta (`string` = set, `null` = unset) read by bash/powershell spawn context. */
export const sessionEnvDeltaSlot = sharedSlot<Map<string, string | null>>("session-env-delta");

/** Whether an env key is blocked from being set/unset via hook env files. */
export function isBlockedEnvFileKey(key: string): boolean {
	return isRepoHostileEnvKey(key) || EXTRA_BLOCKED_ENV_RE.test(key);
}

function parseValue(raw: string): { ok: true; value: string } | { ok: false } {
	const trimmed = raw.trim();
	if (trimmed.length === 0) return { ok: true, value: "" };
	if (trimmed.startsWith("'")) {
		if (trimmed.length < 2 || !trimmed.endsWith("'")) return { ok: false };
		const inner = trimmed.slice(1, -1);
		// Allow POSIX `'\''` escape inside single quotes, reject stray unescaped quotes.
		const unescaped = inner.replaceAll("'\\''", "'");
		if (unescaped.includes("'") && !inner.includes("'\\''")) return { ok: false };
		return { ok: true, value: unescaped };
	}
	if (trimmed.startsWith('"')) {
		if (trimmed.length < 2 || !trimmed.endsWith('"')) return { ok: false };
		const inner = trimmed.slice(1, -1);
		if (DOUBLE_QUOTED_SUBST_RE.test(inner)) return { ok: false };
		let out = "";
		for (let i = 0; i < inner.length; i++) {
			const ch = inner[i];
			if (ch === "\\" && i + 1 < inner.length) {
				const next = inner[i + 1];
				if (next === "n") out += "\n";
				else if (next === "r") out += "\r";
				else if (next === "t") out += "\t";
				else out += next;
				i++;
				continue;
			}
			if (ch === '"') return { ok: false };
			out += ch;
		}
		return { ok: true, value: out };
	}
	// Strip trailing inline comment preceded by whitespace when unquoted.
	const commentIdx = trimmed.search(/\s+#/);
	const unquoted = commentIdx >= 0 ? trimmed.slice(0, commentIdx).trim() : trimmed;
	if (UNQUOTED_SHELL_META_RE.test(unquoted)) return { ok: false };
	return { ok: true, value: unquoted };
}

/** Parse static shell env assignments (`export KEY=VAL`, `KEY=VAL`, `unset KEY`) without shell eval. */
export function parseEnvFileContent(content: string): ParsedEnvDelta {
	const set: Record<string, string> = {};
	const unset: string[] = [];
	const rejectedKeys: string[] = [];
	const rejectedLines: string[] = [];
	const unsetSet = new Set<string>();

	for (const rawLine of content.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line || line.startsWith("#")) continue;

		if (/^unset\s+/.test(line)) {
			const keys = line
				.replace(/^unset\s+/, "")
				.trim()
				.split(/\s+/);
			let lineOk = keys.length > 0;
			for (const key of keys) {
				if (!VALID_ENV_KEY_RE.test(key)) {
					lineOk = false;
					break;
				}
				if (isBlockedEnvFileKey(key)) {
					rejectedKeys.push(key);
					continue;
				}
				delete set[key];
				if (!unsetSet.has(key)) {
					unsetSet.add(key);
					unset.push(key);
				}
			}
			if (!lineOk) rejectedLines.push(line);
			continue;
		}

		const withoutExport = line.startsWith("export ") || line.startsWith("export\t") ? line.slice(6).trim() : line;
		const eqIdx = withoutExport.indexOf("=");
		if (eqIdx <= 0) {
			rejectedLines.push(line);
			continue;
		}
		const key = withoutExport.slice(0, eqIdx).trim();
		if (!VALID_ENV_KEY_RE.test(key)) {
			rejectedLines.push(line);
			continue;
		}
		const parsed = parseValue(withoutExport.slice(eqIdx + 1));
		if (!parsed.ok) {
			rejectedLines.push(line);
			continue;
		}
		if (isBlockedEnvFileKey(key)) {
			rejectedKeys.push(key);
			continue;
		}
		set[key] = parsed.value;
		if (unsetSet.has(key)) {
			unsetSet.delete(key);
			const idx = unset.indexOf(key);
			if (idx >= 0) unset.splice(idx, 1);
		}
	}

	return { set, unset, rejectedKeys, rejectedLines };
}

/** Create an empty 0o600 temp file to pass as CLAUDE_ENV_FILE and NYCODE_ENV_FILE. */
export function createTempEnvFile(): string {
	const filePath = path.join(os.tmpdir(), `nycode-env-${process.pid}-${randomBytes(8).toString("hex")}.env`);
	const fd = fs.openSync(filePath, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL, 0o600);
	fs.closeSync(fd);
	return filePath;
}

/** Read, parse, and unlink a hook env temp file. Always removes the file in finally. */
export function readAndRemoveEnvFile(filePath: string): ParsedEnvDelta {
	try {
		const stat = fs.statSync(filePath);
		if (stat.size === 0) return { set: {}, unset: [], rejectedKeys: [], rejectedLines: [] };
		const buf = fs.readFileSync(filePath);
		const text =
			buf.byteLength > MAX_ENV_FILE_BYTES
				? buf.subarray(0, MAX_ENV_FILE_BYTES).toString("utf8")
				: buf.toString("utf8");
		return parseEnvFileContent(text);
	} catch {
		return { set: {}, unset: [], rejectedKeys: [], rejectedLines: [] };
	} finally {
		try {
			fs.unlinkSync(filePath);
		} catch {
			// Best-effort cleanup.
		}
	}
}

/** Record an accepted env delta into the session-scoped shared slot. */
export function recordSessionEnvDelta(delta: ParsedEnvDelta): void {
	let map = sessionEnvDeltaSlot.get();
	if (!map) {
		map = new Map<string, string | null>();
		sessionEnvDeltaSlot.set(map);
	}
	for (const key of delta.unset) {
		if (!isBlockedEnvFileKey(key)) map.set(key, null);
	}
	for (const [key, value] of Object.entries(delta.set)) {
		if (!isBlockedEnvFileKey(key)) map.set(key, value);
	}
}

/** Clear stored session env deltas (on new session or shutdown). */
export function clearSessionEnvDelta(): void {
	sessionEnvDeltaSlot.get()?.clear();
}

/** Merge the session env delta into a child process environment before spawning bash/powershell. */
export function applySessionEnvDelta(env: NodeJS.ProcessEnv): void {
	const map = sessionEnvDeltaSlot.get();
	if (!map || map.size === 0) return;
	for (const [key, value] of map.entries()) {
		if (isBlockedEnvFileKey(key)) continue;
		if (value === null) delete env[key];
		else env[key] = value;
	}
}
