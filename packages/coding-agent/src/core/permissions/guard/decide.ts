// The guard's verdict for one tool call: Bash, PowerShell, Edit/Write/MultiEdit, Read,
// Grep, Find/Glob, LS, run, WebFetch, WebSearch, Agent/Subagent, Skill, Codemode, mcp__*.
import { checkBash } from "./bash/rules.ts";
import type { Finding, GuardRuleId } from "./lex/tokens.ts";
import { currentMode, decideMode, type Mode } from "./modes/decide.ts";
import { checkPowerShell } from "./powershell.ts";
import { abspath } from "./py-path.ts";
import { checkFile } from "./rules/edit.ts";
import { checkDirListing, checkGrep, checkRead, readDenied } from "./rules/read.ts";

/** What the guard decides: let the call run, ask the user, or block it; `ruleIds` names the rules that fired (when they have ids). */
export type GuardVerdict =
	| { kind: "allow" }
	| { kind: "ask"; reason: string; ruleIds?: readonly GuardRuleId[] }
	| { kind: "deny"; reason: string; ruleIds?: readonly GuardRuleId[] };

/** A verdict with every finding behind it: the dry-run view of a decision. */
export interface GuardExplanation {
	verdict: GuardVerdict;
	findings: readonly Finding[];
}

/** A tool call in Claude/nycode vocabulary evaluated by the native guard. */
export interface GuardCall {
	tool: string;
	input: Record<string, unknown>;
	cwd: string;
	/** The project root; the cwd when empty. */
	project: string;
	/** Bypass Permissions: asks become allow (hard denies and working-dir locks stay). */
	bypass: boolean;
	/** NYCODE_PERMISSION_MODE as set (undefined or empty: legacy guard without modes). */
	mode?: string;
	additionalDirectories?: string[];
	blockWritesOutsideWorkingDirectories?: boolean;
	workingDirectoriesExclude?: string[];
	/** For MCP tools: true when the tool carries readOnlyHint: true. */
	mcpReadOnly?: boolean;
	/** The call comes from a subagent child (NYCODE_SUBAGENT=1): bypass does not waive CHILD_NON_WAIVABLE rules. */
	child?: boolean;
	/** The child runs in its own isolated git worktree (NYCODE_SUBAGENT_ISOLATED=1): nothing shared is at risk, so bypass waives CHILD_NON_WAIVABLE. */
	isolated?: boolean;
	/** The isolated child's worktree root (NYCODE_SUBAGENT_WORKTREE): Edit/Write outside it are denied. */
	isolatedWorktreeRoot?: string;
}

/**
 * Asks a subagent may not waive with bypass: they throw away work in the worktree it shares with the parent and other
 * sessions (the repository's multi-session rule), and a child has no user to confirm them. The parent still may.
 */
const CHILD_NON_WAIVABLE: ReadonlySet<GuardRuleId> = new Set([
	"git.reset-hard",
	"git.clean-force",
	"git.checkout-discard",
	"git.branch-force-delete",
	"git.stash-drop",
	"git.restore",
	"git.switch-discard",
	"git.worktree-remove-force",
	"git.reflog-delete",
	"fs.git-metadata",
]);

/** Detailed split of native guard evaluation so gate.ts can interleave declarative rules
 * in strict order: declarative deny > native deny > declarative ask > declarative allow > mode verdict. */
export interface NativeGuardEvaluation {
	nativeDeny?: string;
	nativeAsks: string[];
	modeVerdict: GuardVerdict;
}

/** Python `x or ""` on a tool input field: falsy is empty, text stays, anything else is a malformed call. */
function text(value: unknown): string {
	if (!value) return "";
	if (typeof value !== "string") throw new TypeError(`tool input field is ${typeof value}, expected text`);
	return value;
}

const unique = (reasons: string[]): string => [...new Set(reasons)].join("; ");
type Found = ReturnType<typeof checkBash>;

/** The ids of `found` at `level`, or nothing when none of those rules has an id (the field stays off the verdict). */
function ids(found: readonly Finding[], level: "ask" | "deny"): { ruleIds?: readonly GuardRuleId[] } {
	const list = [...new Set(found.filter((f) => f[0] === level).flatMap((f) => (f[2] === undefined ? [] : [f[2]])))];
	return list.length > 0 ? { ruleIds: list } : {};
}

const PASSTHROUGH_TOOLS = new Set(["WebFetch", "WebSearch", "Agent", "Subagent", "Skill", "Codemode"]);

/** The findings of the tool, or a verdict when decided without findings (an unknown `run` action). */
function findings(call: GuardCall, cwd: string, project: string): Found | GuardVerdict | undefined {
	const abs = abspath(cwd);
	if (call.tool === "Bash") return checkBash(text(call.input.command), abs);
	if (call.tool === "PowerShell") return checkPowerShell(text(call.input.command), abs);
	if (call.tool === "Edit" || call.tool === "Write" || call.tool === "MultiEdit") {
		return checkFile(text(call.input.file_path ?? call.input.path), abs, abspath(project), {
			bypass: call.bypass,
			additionalDirectories: call.additionalDirectories,
			blockWritesOutsideWorkingDirectories: call.blockWritesOutsideWorkingDirectories,
			workingDirectoriesExclude: call.workingDirectoriesExclude,
			isolatedWorktreeRoot: call.isolatedWorktreeRoot,
		});
	}
	if (call.tool === "Read") return checkRead(text(call.input.file_path ?? call.input.path), abs);
	if (call.tool === "Grep") return checkGrep((call.input.path as string | undefined) || undefined, abs);
	if (call.tool === "Glob" || call.tool === "Find") {
		return checkDirListing(
			(call.input.path as string | undefined) || undefined,
			abs,
			"Find",
			typeof call.input.pattern === "string" ? call.input.pattern : undefined,
		);
	}
	if (call.tool === "LS" || call.tool === "ls") {
		return checkDirListing((call.input.path as string | undefined) || undefined, abs, "LS");
	}
	if (call.tool === "run") {
		const action = call.input.action;
		if (action === "start") return checkBash(text(call.input.command), abs);
		if (action === "list" || action === "tail" || action === "stop" || action === "wait") return [];
		return { kind: "deny", reason: "ação desconhecida da tool run" };
	}
	if (PASSTHROUGH_TOOLS.has(call.tool) || call.tool.startsWith("mcp__")) return [];
	return undefined;
}

/** Evaluates native guard findings and mode decision separately for layered gate evaluation. */
export function evaluateNativeGuard(call: GuardCall): NativeGuardEvaluation {
	const cwd = call.cwd || process.cwd();
	const project = call.project || cwd;
	const found = findings(call, cwd, project);
	if (found === undefined) return { nativeAsks: [], modeVerdict: { kind: "allow" } };
	if (!Array.isArray(found)) {
		return found.kind === "deny"
			? { nativeDeny: found.reason, nativeAsks: [], modeVerdict: found }
			: { nativeAsks: [], modeVerdict: found };
	}

	const denies = found.filter(([level]) => level === "deny").map(([, reason]) => reason);
	const asks = found.filter(([level]) => level === "ask").map(([, reason]) => reason);
	if (denies.length > 0) {
		const reason = `Bloqueado pelo guard: ${unique(denies)}`;
		return { nativeDeny: reason, nativeAsks: asks, modeVerdict: { kind: "deny", reason, ...ids(found, "deny") } };
	}
	if (call.child && call.bypass && !call.isolated) {
		const kept = found.filter((f) => f[0] === "ask" && f[2] !== undefined && CHILD_NON_WAIVABLE.has(f[2]));
		if (kept.length > 0) {
			const reason = `Bloqueado pelo guard em subagente (bypass não vale): ${unique(kept.map(([, why]) => why))}`;
			return { nativeDeny: reason, nativeAsks: asks, modeVerdict: { kind: "deny", reason, ...ids(kept, "ask") } };
		}
	}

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
			additionalDirectories: call.additionalDirectories,
			workingDirectoriesExclude: call.workingDirectoriesExclude,
			mcpReadOnly: call.mcpReadOnly,
		});
		const modeVerdict: GuardVerdict = result
			? { kind: result[0], reason: result[1], ...ids(found, "ask") }
			: { kind: "allow" };
		return { nativeAsks: asks, modeVerdict };
	}

	if (asks.length > 0 && !call.bypass) {
		return {
			nativeAsks: asks,
			modeVerdict: { kind: "ask", reason: `Confirmação necessária: ${unique(asks)}`, ...ids(found, "ask") },
		};
	}
	return { nativeAsks: asks, modeVerdict: { kind: "allow" } };
}

/** The guard's verdict for `call`. Throws on a malformed input; the caller fails closed. */
export function decide(call: GuardCall): GuardVerdict {
	return evaluateNativeGuard(call).modeVerdict;
}

/** The verdict for `call` and every finding behind it, with no side effect. Throws on a malformed input. */
export function explainDecision(call: GuardCall): GuardExplanation {
	const cwd = call.cwd || process.cwd();
	const found = findings(call, cwd, call.project || cwd);
	return { verdict: evaluateNativeGuard(call).modeVerdict, findings: Array.isArray(found) ? found : [] };
}
