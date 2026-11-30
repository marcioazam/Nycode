// The guard's verdict for one tool call: a TypeScript port of the former Python guard's `decide` (same verdicts and
// reasons; the Python guard is gone), extended with stable ruleIds, subagent non-waivable rules, and optional audit logging.
import { appendGuardAuditLog } from "./audit-log.ts";
import { checkBash } from "./bash/rules.ts";
import { type Finding, findingMeta, type GuardRuleId } from "./lex/tokens.ts";
import { currentMode, decideMode, type Mode } from "./modes/decide.ts";
import { checkPowerShell } from "./powershell.ts";
import { abspath } from "./py-path.ts";
import { checkFile } from "./rules/edit.ts";
import { checkGrep, checkRead, readDenied } from "./rules/read.ts";

/** What the guard decides: let the call run, ask the user, or block it. */
export type GuardVerdict =
	| { kind: "allow"; ruleId?: GuardRuleId }
	| { kind: "ask"; reason: string; ruleId: GuardRuleId; ruleIds: readonly GuardRuleId[] }
	| { kind: "deny"; reason: string; ruleId: GuardRuleId; ruleIds: readonly GuardRuleId[] };

/** A tool call in Claude's vocabulary (`Bash`, `PowerShell`, `Edit`, `Write`, `MultiEdit`, `Read`, `Grep`, `run`, `WebFetch`, `WebSearch`). */
export interface GuardCall {
	tool: string;
	input: Record<string, unknown>;
	cwd: string;
	/** The project root (CLAUDE_PROJECT_DIR for the script); the cwd when empty. */
	project: string;
	/** Bypass Permissions: every ask becomes allow, denies stay (and nonWaivableInChild stays blocked in subagents). */
	bypass: boolean;
	/** NYCODE_PERMISSION_MODE as set (undefined or empty: the legacy guard without modes). */
	mode?: string;
	/** True when running inside a spawned subagent (`NYCODE_SUBAGENT=1`), where destructive rules are non-waivable. */
	isSubagent?: boolean;
}

export interface NormalizedFinding {
	readonly level: "ask" | "deny";
	readonly reason: string;
	readonly ruleId: GuardRuleId;
	readonly nonWaivableInChild: boolean;
}

export type CollectedFindings =
	| { readonly kind: "unhandled" }
	| { readonly kind: "verdict"; readonly verdict: GuardVerdict }
	| { readonly kind: "findings"; readonly items: readonly NormalizedFinding[] };

/** Python `x or ""` on a tool input field: falsy is empty, text stays, anything else is a malformed call. */
function text(value: unknown): string {
	if (!value) return "";
	if (typeof value !== "string") throw new TypeError(`tool input field is ${typeof value}, expected text`);
	return value;
}

const uniqueStrings = (values: readonly string[]): string[] => [...new Set(values)];
const uniqueReasons = (reasons: readonly string[]): string => uniqueStrings(reasons).join("; ");

/** Deterministic fallback ruleId for legacy findings that do not carry explicit metadata. */
function inferRuleId(reason: string): GuardRuleId {
	const lower = reason.toLowerCase();
	if (lower.startsWith("git ") || lower.includes("git ")) return "git.command";
	if (lower.includes("gh pr merge")) return "git.pr-merge-admin";
	if (lower.includes("segredo") || lower.includes("grep em área")) return "secret.access";
	if (
		lower.includes("rm ") ||
		lower.includes("remove-item") ||
		lower.includes("mkfs") ||
		lower.includes("formatação") ||
		lower.includes("dispositivo") ||
		lower.includes("wipefs") ||
		lower.includes("parted") ||
		lower.includes("sfdisk") ||
		lower.includes("sgdisk") ||
		lower.includes("blkdiscard") ||
		lower.includes("cryptsetup") ||
		lower.includes("chmod") ||
		lower.includes("chown") ||
		lower.includes("chgrp") ||
		lower.includes("shred") ||
		lower.includes("fora do projeto") ||
		lower.includes("arquivo sensível")
	) {
		return "fs.destructive";
	}
	if (
		lower.includes("kill") ||
		lower.includes("pkill") ||
		lower.includes("pgrep") ||
		lower.includes("desliga/reinicia") ||
		lower.includes("fork bomb") ||
		lower.includes("privilégio") ||
		lower.includes("shell") ||
		lower.includes("download")
	) {
		return "process.control";
	}
	return "process.guard";
}

function normalizeFinding(finding: Finding): NormalizedFinding {
	const meta = findingMeta(finding);
	return {
		level: finding[0],
		reason: finding[1],
		ruleId: meta?.ruleId ?? inferRuleId(finding[1]),
		nonWaivableInChild: meta?.nonWaivableInChild ?? false,
	};
}

/** Collects normalized findings for `call`, shared between `decide` and `explainDecision`. */
export function collectGuardFindings(call: GuardCall): CollectedFindings {
	const cwd = call.cwd || process.cwd();
	const project = call.project || cwd;
	const abs = abspath(cwd);

	let raw: Finding[] | undefined;
	if (call.tool === "Bash") {
		raw = checkBash(text(call.input.command), abs);
	} else if (call.tool === "PowerShell") {
		raw = checkPowerShell(text(call.input.command), abs);
	} else if (call.tool === "Edit" || call.tool === "Write" || call.tool === "MultiEdit") {
		raw = checkFile(text(call.input.file_path), abs, abspath(project));
	} else if (call.tool === "Read") {
		raw = checkRead(text(call.input.file_path), abs);
	} else if (call.tool === "Grep") {
		raw = checkGrep((call.input.path as string | undefined) || undefined, abs);
	} else if (call.tool === "WebFetch" || call.tool === "WebSearch") {
		raw = [];
	} else if (call.tool === "run") {
		const action = call.input.action;
		if (action === "start") raw = checkBash(text(call.input.command), abs);
		else if (action === "list" || action === "tail" || action === "stop" || action === "wait") raw = [];
		else {
			const ruleId: GuardRuleId = "run.unknown-action";
			return {
				kind: "verdict",
				verdict: { kind: "deny", reason: "ação desconhecida da tool run", ruleId, ruleIds: [ruleId] },
			};
		}
	} else {
		return { kind: "unhandled" };
	}

	return { kind: "findings", items: raw.map(normalizeFinding) };
}

function summarizeInput(call: GuardCall): string | undefined {
	if (typeof call.input.command === "string") return call.input.command;
	if (typeof call.input.file_path === "string") return call.input.file_path;
	if (typeof call.input.path === "string") return call.input.path;
	if (typeof call.input.url === "string") return call.input.url;
	return undefined;
}

/** Pure decision evaluation without audit side effects (used by both `decide` and `explainDecision`). */
export function evaluateGuardDecision(call: GuardCall, collected: CollectedFindings): GuardVerdict {
	if (collected.kind === "unhandled") return { kind: "allow" };
	if (collected.kind === "verdict") return collected.verdict;

	const items = collected.items;
	const denies = items.filter((item) => item.level === "deny");
	if (denies.length > 0) {
		const ruleIds = uniqueStrings(denies.map((d) => d.ruleId)) as GuardRuleId[];
		return {
			kind: "deny",
			reason: `Bloqueado pelo guard: ${uniqueReasons(denies.map((d) => d.reason))}`,
			ruleId: ruleIds[0],
			ruleIds,
		};
	}

	if (call.isSubagent) {
		const nonWaivable = items.filter((item) => item.level === "ask" && item.nonWaivableInChild);
		if (nonWaivable.length > 0) {
			const ruleIds = uniqueStrings(nonWaivable.map((d) => d.ruleId)) as GuardRuleId[];
			return {
				kind: "deny",
				reason: `Bloqueado pelo guard (subagente): ${uniqueReasons(nonWaivable.map((d) => d.reason))}`,
				ruleId: ruleIds[0],
				ruleIds,
			};
		}
	}

	const askItems = items.filter((item) => item.level === "ask");
	const asks = askItems.map((item) => item.reason);
	const cwd = call.cwd || process.cwd();
	const project = call.project || cwd;
	const mode: Mode | undefined = currentMode(call.mode);
	if (mode !== undefined) {
		const result = decideMode({
			mode,
			tool: call.tool === "PowerShell" ? "Bash" : call.tool,
			input: call.input,
			cwd: abspath(cwd),
			project: abspath(project),
			asks,
			readDenied,
			bypass: call.bypass,
		});
		if (!result) return { kind: "allow" };
		const ruleIds = (
			askItems.length > 0 ? uniqueStrings(askItems.map((item) => item.ruleId)) : [`mode.${mode}`]
		) as GuardRuleId[];
		return { kind: result[0] as "ask", reason: result[1], ruleId: ruleIds[0], ruleIds };
	}

	if (askItems.length > 0 && !call.bypass) {
		const ruleIds = uniqueStrings(askItems.map((item) => item.ruleId)) as GuardRuleId[];
		return {
			kind: "ask",
			reason: `Confirmação necessária: ${uniqueReasons(asks)}`,
			ruleId: ruleIds[0],
			ruleIds,
		};
	}
	return { kind: "allow" };
}

/** The guard's verdict for `call`. Throws on a malformed input; the caller fails closed. */
export function decide(call: GuardCall): GuardVerdict {
	const collected = collectGuardFindings(call);
	const verdict = evaluateGuardDecision(call, collected);

	if (process.env.NYCODE_GUARD_AUDIT_LOG === "1" && verdict.kind !== "allow") {
		try {
			appendGuardAuditLog({
				ts: new Date().toISOString(),
				decision: verdict.kind,
				tool: call.tool,
				ruleId: verdict.ruleId,
				ruleIds: verdict.ruleIds,
				reason: verdict.reason,
				cwd: call.cwd || process.cwd(),
				isSubagent: Boolean(call.isSubagent),
				summary: summarizeInput(call),
			});
		} catch {
			// Audit logging is best-effort and must never weaken or break the guard decision.
		}
	}

	return verdict;
}
