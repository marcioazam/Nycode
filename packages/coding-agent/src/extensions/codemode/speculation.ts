/**
 * Speculative Programmatic Tool Calling (sPTC) — opt-in via `codemode.speculativePtc`
 * or `NYCODE_CODEMODE_SPTC=1` (disabled by default).
 *
 * Scans streaming partial `codemode` JS arguments during `message_update` for strictly literal
 * read-only tool calls (`read`, `find`, `grep`, `ls`) and pre-executes them in parallel.
 * On consumption, enforces all 4 invariants:
 * 1. Same `mutationEpoch` (no mutating tool call ran since speculation).
 * 2. Unchanged `{ mtimeMs, size }` stat snapshot for file targets.
 * 3. Take-once semantics (deleted on first lookup; a second lookup is always a miss).
 * 4. Full tool_call permission/policy recheck before delivering the result.
 */

import * as fs from "node:fs";
import * as path from "node:path";

export type SpeculativeLookup =
	| { readonly kind: "miss"; readonly reason: "not_found" | "epoch_changed" | "stat_changed" | "policy_denied" }
	| { readonly kind: "hit"; readonly result: unknown };

export type ReadOnlySpeculativeTool = "read" | "find" | "grep" | "ls";

export const READ_ONLY_SPECULATIVE_TOOLS: ReadonlySet<string> = new Set<ReadOnlySpeculativeTool>([
	"read",
	"find",
	"grep",
	"ls",
]);

export interface ScannedReadOnlyCall {
	readonly toolName: ReadOnlySpeculativeTool;
	readonly args: Readonly<Record<string, unknown>>;
	readonly canonicalKey: string;
}

interface StatSnapshot {
	readonly targetPath: string;
	readonly mtimeMs: number;
	readonly size: number;
}

interface SpeculativeEntry {
	readonly mutationEpoch: number;
	readonly statSnapshot: StatSnapshot | undefined;
	readonly promise: Promise<{ readonly ok: true; readonly result: unknown } | { readonly ok: false }>;
}

/** Whether sPTC is enabled (strictly opt-in; default false). */
export function isSpeculativePtcEnabled(
	settings?: { readonly codemode?: { readonly speculativePtc?: unknown } },
	env: Record<string, string | undefined> = process.env,
): boolean {
	const rawEnv = (env.NYCODE_CODEMODE_SPTC ?? "").trim().toLowerCase();
	if (rawEnv === "1" || rawEnv === "true" || rawEnv === "yes") return true;
	if (rawEnv === "0" || rawEnv === "false" || rawEnv === "no") return false;
	return settings?.codemode?.speculativePtc === true;
}

/** Deterministic JSON key normalization with sorted object keys. */
export function canonicalJsonString(value: unknown): string {
	if (value === null || typeof value !== "object") {
		return JSON.stringify(value) ?? "undefined";
	}
	if (Array.isArray(value)) {
		return `[${value.map((item) => canonicalJsonString(item)).join(",")}]`;
	}
	const record = value as Record<string, unknown>;
	const keys = Object.keys(record)
		.filter((k) => record[k] !== undefined)
		.sort();
	return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJsonString(record[k])}`).join(",")}}`;
}

export function speculativeCallKey(toolName: string, args: unknown): string {
	return `${toolName}:${canonicalJsonString(args ?? {})}`;
}

/** Parse a strictly literal JS object expression `{ key: "val", num: 1 }` with no expressions or variables. */
function parseLiteralObject(source: string): Record<string, unknown> | undefined {
	const trimmed = source.trim();
	if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return undefined;
	const inner = trimmed.slice(1, -1).trim();
	if (!inner) return {};

	const result: Record<string, unknown> = {};
	let i = 0;
	const len = inner.length;

	const skipWs = (): void => {
		while (i < len && /\s/.test(inner[i]!)) i++;
	};

	const parseString = (): string | undefined => {
		const quote = inner[i];
		if (quote !== '"' && quote !== "'") return undefined;
		i++;
		let out = "";
		while (i < len) {
			const ch = inner[i]!;
			if (ch === "\\") {
				if (i + 1 >= len) return undefined;
				const next = inner[i + 1]!;
				if (next === "n") out += "\n";
				else if (next === "r") out += "\r";
				else if (next === "t") out += "\t";
				else if (next === "\\" || next === '"' || next === "'") out += next;
				else return undefined;
				i += 2;
				continue;
			}
			if (ch === quote) {
				i++;
				return out;
			}
			out += ch;
			i++;
		}
		return undefined;
	};

	const parsePrimitive = (): { readonly ok: true; readonly value: unknown } | { readonly ok: false } => {
		skipWs();
		if (i >= len) return { ok: false };
		const ch = inner[i]!;
		if (ch === '"' || ch === "'") {
			const str = parseString();
			return str === undefined ? { ok: false } : { ok: true, value: str };
		}
		if (inner.startsWith("true", i) && !/[A-Za-z0-9_$]/.test(inner[i + 4] ?? "")) {
			i += 4;
			return { ok: true, value: true };
		}
		if (inner.startsWith("false", i) && !/[A-Za-z0-9_$]/.test(inner[i + 5] ?? "")) {
			i += 5;
			return { ok: true, value: false };
		}
		if (inner.startsWith("null", i) && !/[A-Za-z0-9_$]/.test(inner[i + 4] ?? "")) {
			i += 4;
			return { ok: true, value: null };
		}
		const numMatch = /^-?(?:0|[1-9]\d*)(?:\.\d+)?/.exec(inner.slice(i));
		if (numMatch) {
			const end = i + numMatch[0].length;
			if (!/[A-Za-z0-9_$]/.test(inner[end] ?? "")) {
				i = end;
				return { ok: true, value: Number(numMatch[0]) };
			}
		}
		return { ok: false };
	};

	while (i < len) {
		skipWs();
		if (i >= len) break;
		let key: string | undefined;
		if (inner[i] === '"' || inner[i] === "'") {
			key = parseString();
		} else {
			const keyMatch = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(inner.slice(i));
			if (keyMatch) {
				key = keyMatch[0];
				i += key.length;
			}
		}
		if (!key) return undefined;
		skipWs();
		if (inner[i] !== ":") return undefined;
		i++;
		const val = parsePrimitive();
		if (!val.ok) return undefined;
		result[key] = val.value;
		skipWs();
		if (i < len) {
			if (inner[i] !== ",") return undefined;
			i++;
			skipWs();
			if (i === len) break; // trailing comma
		}
	}
	return result;
}

/**
 * Scan streaming/partial codemode JS text and extract complete literal calls to
 * `tools.read(...)`, `tools.find(...)`, `tools.grep(...)`, or `tools.ls(...)`.
 */
export function scanLiteralReadOnlyCalls(partialCode: string): ScannedReadOnlyCall[] {
	const found: ScannedReadOnlyCall[] = [];
	const seen = new Set<string>();
	const callPattern = /\btools\.(read|find|grep|ls)\s*\(/g;
	let match: RegExpExecArray | null = callPattern.exec(partialCode);

	while (match !== null) {
		const toolName = match[1] as ReadOnlySpeculativeTool;
		const openParenEnd = match.index + match[0].length;
		let i = openParenEnd;
		while (i < partialCode.length && /\s/.test(partialCode[i]!)) i++;
		if (partialCode[i] === "{") {
			const objStart = i;
			let depth = 0;
			let quote: string | undefined;
			let objEnd = -1;
			while (i < partialCode.length) {
				const ch = partialCode[i]!;
				if (quote) {
					if (ch === "\\") {
						i += 2;
						continue;
					}
					if (ch === quote) quote = undefined;
					i++;
					continue;
				}
				if (ch === '"' || ch === "'") {
					quote = ch;
				} else if (ch === "{") {
					depth++;
				} else if (ch === "}") {
					depth--;
					if (depth === 0) {
						objEnd = i + 1;
						break;
					}
				}
				i++;
			}
			if (objEnd !== -1) {
				let after = objEnd;
				while (after < partialCode.length && /\s/.test(partialCode[after]!)) after++;
				if (partialCode[after] === ")") {
					const parsed = parseLiteralObject(partialCode.slice(objStart, objEnd));
					if (parsed) {
						const canonicalKey = speculativeCallKey(toolName, parsed);
						if (!seen.has(canonicalKey)) {
							seen.add(canonicalKey);
							found.push({ toolName, args: parsed, canonicalKey });
						}
					}
				}
			}
		}
		match = callPattern.exec(partialCode);
	}
	return found;
}

function captureStat(args: Readonly<Record<string, unknown>>, cwd: string): StatSnapshot | undefined {
	const rawPath = typeof args.path === "string" ? args.path : undefined;
	if (!rawPath) return undefined;
	const targetPath = path.resolve(cwd, rawPath);
	try {
		const st = fs.statSync(targetPath);
		return { targetPath, mtimeMs: st.mtimeMs, size: st.size };
	} catch {
		return undefined;
	}
}

function statMatches(snapshot: StatSnapshot): boolean {
	try {
		const st = fs.statSync(snapshot.targetPath);
		return st.mtimeMs === snapshot.mtimeMs && st.size === snapshot.size;
	} catch {
		return false;
	}
}

export class SpeculativePtcManager {
	private mutationEpoch = 0;
	private readonly entries = new Map<string, SpeculativeEntry>();

	getMutationEpoch(): number {
		return this.mutationEpoch;
	}

	/** Increment mutationEpoch whenever any mutating tool call occurs. */
	recordMutation(toolName?: string): void {
		if (toolName && READ_ONLY_SPECULATIVE_TOOLS.has(toolName)) return;
		this.mutationEpoch += 1;
	}

	/** Scan partial codemode source and launch parallel speculative read-only calls. */
	speculateFromPartialCode(
		partialCode: string,
		options: {
			readonly cwd: string;
			readonly executeReadOnly: (
				toolName: ReadOnlySpeculativeTool,
				args: Readonly<Record<string, unknown>>,
			) => Promise<unknown>;
		},
	): readonly ScannedReadOnlyCall[] {
		const calls = scanLiteralReadOnlyCalls(partialCode);
		const launched: ScannedReadOnlyCall[] = [];
		for (const call of calls) {
			if (this.entries.has(call.canonicalKey)) continue;
			const capturedEpoch = this.mutationEpoch;
			const statSnapshot = captureStat(call.args, options.cwd);
			let callPromise: Promise<unknown>;
			try {
				callPromise = Promise.resolve(options.executeReadOnly(call.toolName, call.args));
			} catch (error) {
				callPromise = Promise.reject(error);
			}
			const promise = callPromise.then(
				(result): { readonly ok: true; readonly result: unknown } => ({ ok: true, result }),
				(): { readonly ok: false } => ({ ok: false }),
			);
			this.entries.set(call.canonicalKey, {
				mutationEpoch: capturedEpoch,
				statSnapshot,
				promise,
			});
			launched.push(call);
		}
		return launched;
	}

	/**
	 * Consume a speculative result if and only if ALL 4 invariants hold:
	 * (1) same mutationEpoch, (2) same { mtimeMs, size }, (3) take-once, (4) full policy recheck.
	 */
	async takeSpeculativeResult(options: {
		readonly toolName: string;
		readonly args: unknown;
		readonly checkPolicy: () => Promise<boolean> | boolean;
	}): Promise<SpeculativeLookup> {
		if (!READ_ONLY_SPECULATIVE_TOOLS.has(options.toolName)) {
			return { kind: "miss", reason: "not_found" };
		}
		const key = speculativeCallKey(options.toolName, options.args);
		const entry = this.entries.get(key);
		if (!entry) {
			return { kind: "miss", reason: "not_found" };
		}
		// Invariant 3 (take-once): always delete on first lookup before any await.
		this.entries.delete(key);

		// Invariant 1 (mutationEpoch): invalidate if any mutation happened since speculation.
		if (entry.mutationEpoch !== this.mutationEpoch) {
			return { kind: "miss", reason: "epoch_changed" };
		}

		// Invariant 2 (file stat { mtimeMs, size }): invalidate if file changed or vanished.
		if (entry.statSnapshot && !statMatches(entry.statSnapshot)) {
			return { kind: "miss", reason: "stat_changed" };
		}

		// Invariant 4 (full policy recheck): always run tool_call permission policy before delivery.
		let allowed = false;
		try {
			allowed = await options.checkPolicy();
		} catch {
			allowed = false;
		}
		if (!allowed) {
			return { kind: "miss", reason: "policy_denied" };
		}

		// Anti-TOCTOU re-verification after async policy check.
		if (entry.mutationEpoch !== this.mutationEpoch) {
			return { kind: "miss", reason: "epoch_changed" };
		}
		if (entry.statSnapshot && !statMatches(entry.statSnapshot)) {
			return { kind: "miss", reason: "stat_changed" };
		}

		const settled = await entry.promise;
		if (!settled.ok) {
			return { kind: "miss", reason: "not_found" };
		}
		return { kind: "hit", result: settled.result };
	}

	/** Clear cached entries (e.g., at turn_end or session_shutdown). */
	clear(): void {
		this.entries.clear();
	}
}
