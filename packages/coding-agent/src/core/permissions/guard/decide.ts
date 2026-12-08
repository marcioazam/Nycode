// The guard's verdict for one tool call: Bash, PowerShell, Edit/Write/MultiEdit, Read,
// Grep, Find/Glob, LS, run, WebFetch, WebSearch, Agent/Subagent, Skill, Codemode, mcp__*.
import * as fs from "node:fs";
import * as path from "node:path";
import { checkBash } from "./bash/rules.ts";
import { at } from "./index-at.ts";
import { segments } from "./lex/segments.ts";
import { type Finding, type GuardRuleId, joinContinuations, tokenize } from "./lex/tokens.ts";
import { currentMode, decideMode, type Mode } from "./modes/decide.ts";
import { checkPowerShell } from "./ps/powershell.ts";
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
	mode?: string | undefined;
	additionalDirectories?: string[] | undefined;
	blockWritesOutsideWorkingDirectories?: boolean | undefined;
	workingDirectoriesExclude?: string[] | undefined;
	/** For MCP tools: true when the tool carries readOnlyHint: true. */
	mcpReadOnly?: boolean | undefined;
	/** The call comes from a subagent child (NYCODE_SUBAGENT=1): bypass does not waive CHILD_NON_WAIVABLE rules. */
	child?: boolean | undefined;
	/** The child runs in its own isolated git worktree (NYCODE_SUBAGENT_ISOLATED=1): nothing shared is at risk, so bypass waives CHILD_NON_WAIVABLE. */
	isolated?: boolean | undefined;
	/** The isolated child's worktree root (NYCODE_SUBAGENT_WORKTREE): Edit/Write outside it are denied. */
	isolatedWorktreeRoot?: string | undefined;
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

/** Canonicalize a path or its nearest existing ancestor so symlinks cannot bypass worktree checks. */
function canonicalOrNearest(target: string): string {
	const resolved = path.resolve(target);
	try {
		return fs.realpathSync(resolved);
	} catch {
		const parts: string[] = [];
		let cur = resolved;
		while (true) {
			const parent = path.dirname(cur);
			parts.unshift(path.basename(cur));
			if (parent === cur) return resolved;
			cur = parent;
			try {
				return path.join(fs.realpathSync(cur), ...parts);
			} catch {
				// walk up to nearest existing ancestor
			}
		}
	}
}

function isWithinDir(target: string, root: string): boolean {
	return target === root || target.startsWith(root + path.sep);
}

const REDIRECT_OUT_TOKENS = new Set([">", ">>", ">|", "<>", "&>", "&>>", "1>", "1>>", "2>", "2>>"]);
const ATTACHED_REDIRECT_OUT = /^(?:\d|&)?(?:>>|>\||<>|>)(.+)$/;
const ENV_WORKTREE_KEYS = new Set(["GIT_DIR", "GIT_WORK_TREE"]);
const CHDIR_CMDS = new Set(["cd", "pushd", "set-location", "sl"]);
const DEST_ONLY_WRITE_CMDS = new Set(["cp", "ln", "copy-item"]);
const ALL_PATH_WRITE_CMDS = new Set([
	"mv",
	"rm",
	"tee",
	"touch",
	"mkdir",
	"rmdir",
	"chmod",
	"chown",
	"chgrp",
	"truncate",
	"install",
	"set-content",
	"add-content",
	"out-file",
	"remove-item",
	"move-item",
]);

function escapesToMain(rawTarget: string, baseCwd: string, mainRoot: string, worktreeRoot: string): boolean {
	const cleaned = rawTarget.trim().replace(/^['"]|['"]$/g, "");
	// A `-` target is a file named `-` (`> -`); callers drop stdio `-` operands (`cd -`, flags) before calling.
	if (!cleaned || cleaned.startsWith("$")) return false;
	const abs = canonicalOrNearest(path.resolve(baseCwd, cleaned));
	return isWithinDir(abs, mainRoot) && !isWithinDir(abs, worktreeRoot);
}

/**
 * Lexer-based check for shell/PowerShell commands escaping a linked worktree into `mainRoot`.
 * Resolves paths against the running `cwd` (tracking `cd`/`pushd` across segments) and checks
 * `isWithinDir(abs, mainRoot) && !isWithinDir(abs, worktreeRoot)` so nested worktrees inside
 * `mainRoot` never false-positive while relative/flag/redirect escapes are all blocked.
 */
function shellEscapesWorktree(
	cmd: string,
	cwd: string,
	worktreeRoot: string,
	mainRoot: string,
): "deny" | "ask" | undefined {
	let curCwd = canonicalOrNearest(cwd);
	// A `$VAR` redirect target written from a cwd inside main may land in main: its value is unknown here.
	let unknownTarget = false;
	const noteUnknown = (target: string) => {
		if (/^['"]?\$/.test(target) && isWithinDir(curCwd, mainRoot) && !isWithinDir(curCwd, worktreeRoot)) {
			unknownTarget = true;
		}
	};
	const parsedSegments = segments(tokenize(joinContinuations(cmd)));

	for (const [rawArgv] of parsedSegments) {
		const argv: string[] = [];
		// 1. Inspect output redirections anywhere in the segment and strip them from argv.
		for (let i = 0; i < rawArgv.length; i++) {
			const tok = at(rawArgv, i);
			if (REDIRECT_OUT_TOKENS.has(tok)) {
				const target = rawArgv[i + 1];
				if (target && escapesToMain(target, curCwd, mainRoot, worktreeRoot)) return "deny";
				if (target) noteUnknown(target);
				i++;
				continue;
			}
			const attached = ATTACHED_REDIRECT_OUT.exec(tok);
			if (attached && !tok.includes("=")) {
				const attachedTarget = attached[1];
				if (attachedTarget === undefined) throw new Error("redirect match without target");
				if (escapesToMain(attachedTarget, curCwd, mainRoot, worktreeRoot)) return "deny";
				noteUnknown(attachedTarget);
				continue;
			}
			argv.push(tok);
		}

		// 2. Inspect leading env assignments (`GIT_DIR=...`, `GIT_WORK_TREE=...`) and `env` wrapper.
		let idx = 0;
		while (idx < argv.length) {
			const tok = at(argv, idx);
			if (tok === "env" || tok === "command" || tok === "sudo") {
				idx++;
				while (idx < argv.length && at(argv, idx).startsWith("-")) idx++;
				continue;
			}
			const eq = tok.indexOf("=");
			if (eq > 0 && /^[A-Za-z_]\w*$/.test(tok.slice(0, eq))) {
				const key = tok.slice(0, eq);
				const val = tok.slice(eq + 1);
				if (ENV_WORKTREE_KEYS.has(key) && escapesToMain(val, curCwd, mainRoot, worktreeRoot)) return "deny";
				idx++;
				continue;
			}
			break;
		}
		if (idx >= argv.length) continue;

		const cmdName = path.basename(at(argv, idx)).toLowerCase();
		const args = argv.slice(idx + 1);

		// 3. Directory changes (`cd`, `pushd`, PowerShell `Set-Location`).
		if (CHDIR_CMDS.has(cmdName)) {
			let target: string | undefined;
			for (let i = 0; i < args.length; i++) {
				const a = at(args, i);
				if (a === "--") {
					target = args[i + 1];
					break;
				}
				if (/^-(?:path|literalpath)$/i.test(a)) {
					target = args[i + 1];
					break;
				}
				if (a.startsWith("-")) continue;
				target = a;
				break;
			}
			if (target && target !== "-") {
				if (escapesToMain(target, curCwd, mainRoot, worktreeRoot)) return "deny";
				curCwd = canonicalOrNearest(path.resolve(curCwd, target.replace(/^['"]|['"]$/g, "")));
			}
			continue;
		}

		// 4. `git` directory overrides anywhere in args (`-C <dir>`, `-C<dir>`, `--git-dir`, `--work-tree`).
		if (cmdName === "git") {
			for (let i = 0; i < args.length; i++) {
				const a = at(args, i);
				if (a === "-C" || a === "--git-dir" || a === "--work-tree") {
					const target = args[++i];
					if (target && escapesToMain(target, curCwd, mainRoot, worktreeRoot)) return "deny";
				} else if (a.startsWith("-C") && a.length > 2) {
					if (escapesToMain(a.slice(2), curCwd, mainRoot, worktreeRoot)) return "deny";
				} else if (a.startsWith("--git-dir=")) {
					if (escapesToMain(a.slice("--git-dir=".length), curCwd, mainRoot, worktreeRoot)) return "deny";
				} else if (a.startsWith("--work-tree=")) {
					if (escapesToMain(a.slice("--work-tree=".length), curCwd, mainRoot, worktreeRoot)) return "deny";
				}
			}
			continue;
		}

		// 5. Direct mutating file commands targeting paths inside mainRoot outside worktreeRoot.
		if (cmdName === "dd") {
			for (const a of args) {
				if (a.startsWith("of=") && escapesToMain(a.slice(3), curCwd, mainRoot, worktreeRoot)) return "deny";
			}
			continue;
		}
		if (DEST_ONLY_WRITE_CMDS.has(cmdName)) {
			const positionals: string[] = [];
			let afterDoubleDash = false;
			for (let i = 0; i < args.length; i++) {
				const a = at(args, i);
				if (!afterDoubleDash && a === "--") {
					afterDoubleDash = true;
					continue;
				}
				if (!afterDoubleDash && (a === "-t" || /^-(?:target-directory|destination)$/i.test(a))) {
					const target = args[++i];
					if (target && escapesToMain(target, curCwd, mainRoot, worktreeRoot)) return "deny";
					continue;
				}
				if (!afterDoubleDash && a.startsWith("--target-directory=")) {
					if (escapesToMain(a.slice("--target-directory=".length), curCwd, mainRoot, worktreeRoot)) return "deny";
					continue;
				}
				if (!afterDoubleDash && a.startsWith("-")) continue;
				positionals.push(a);
			}
			const dest = positionals.at(-1);
			if (dest && escapesToMain(dest, curCwd, mainRoot, worktreeRoot)) return "deny";
			continue;
		}
		if (cmdName === "sed") {
			const inPlace = args.some(
				(a) => a === "-i" || a.startsWith("-i") || a === "--in-place" || a.startsWith("--in-place="),
			);
			if (inPlace) {
				for (const a of args) {
					if (!a.startsWith("-") && escapesToMain(a, curCwd, mainRoot, worktreeRoot)) return "deny";
				}
			}
			continue;
		}
		if (ALL_PATH_WRITE_CMDS.has(cmdName)) {
			for (const a of args) {
				if (!a.startsWith("-") && escapesToMain(a, curCwd, mainRoot, worktreeRoot)) return "deny";
			}
		}
	}

	return unknownTarget ? "ask" : undefined;
}

/**
 * Enforce `isolation: worktree` confinement when `NYCODE_WORKTREE_ROOT` and `NYCODE_MAIN_REPO_ROOT`
 * are both set and distinct: block edits and shell commands targeting the main checkout outside the worktree, and
 * ask for a `$VAR` redirect written from a cwd inside main.
 */
function checkWorktreeEscape(
	call: GuardCall,
	cwd: string,
	env: Record<string, string | undefined> = process.env,
): Extract<GuardVerdict, { kind: "deny" | "ask" }> | undefined {
	const wtRaw = env.NYCODE_WORKTREE_ROOT?.trim();
	const mainRaw = env.NYCODE_MAIN_REPO_ROOT?.trim();
	if (!wtRaw || !mainRaw) return undefined;
	const worktreeRoot = canonicalOrNearest(wtRaw);
	const mainRoot = canonicalOrNearest(mainRaw);
	if (worktreeRoot === mainRoot) return undefined;

	if (call.tool === "Edit" || call.tool === "Write" || call.tool === "MultiEdit") {
		const rawPath = text(call.input.file_path ?? call.input.path);
		if (!rawPath) return undefined;
		const absTarget = canonicalOrNearest(path.resolve(cwd, rawPath));
		if (isWithinDir(absTarget, mainRoot) && !isWithinDir(absTarget, worktreeRoot)) {
			return {
				kind: "deny",
				reason: `Bloqueado pelo guard: subagente isolado em worktree não pode alterar arquivos no checkout principal (${mainRoot})`,
			};
		}
		return undefined;
	}

	if (call.tool === "Bash" || call.tool === "PowerShell" || (call.tool === "run" && call.input.action === "start")) {
		const cmd = text(call.input.command);
		if (!cmd) return undefined;
		const shellEscape = shellEscapesWorktree(cmd, cwd, worktreeRoot, mainRoot);
		if (shellEscape === "deny") {
			return {
				kind: "deny",
				reason: `Bloqueado pelo guard: subagente isolado em worktree não pode executar comandos no checkout principal (${mainRoot})`,
			};
		}
		if (shellEscape === "ask") {
			return {
				kind: "ask",
				reason: `Confirmação necessária: redirecionamento para variável com a pasta atual no checkout principal (${mainRoot})`,
			};
		}
	}
	return undefined;
}

/** Evaluates native guard findings and mode decision separately for layered gate evaluation. */
export function evaluateNativeGuard(call: GuardCall): NativeGuardEvaluation {
	const cwd = call.cwd || process.cwd();
	const project = call.project || cwd;
	const worktree = checkWorktreeEscape(call, cwd);
	// Worktree confinement answers before modes and bypass: neither waives it.
	if (worktree?.kind === "deny") return { nativeDeny: worktree.reason, nativeAsks: [], modeVerdict: worktree };
	if (worktree) return { nativeAsks: [worktree.reason], modeVerdict: worktree };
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
