// The guard's verdict for one tool call: a TypeScript port of the former Python guard's `decide` (same verdicts and
// reasons; the Python guard is gone).
import * as fs from "node:fs";
import * as path from "node:path";
import { checkBash } from "./bash/rules.ts";
import { segments } from "./lex/segments.ts";
import { joinContinuations, tokenize } from "./lex/tokens.ts";
import { currentMode, decideMode, type Mode } from "./modes/decide.ts";
import { checkPowerShell } from "./powershell.ts";
import { abspath } from "./py-path.ts";
import { checkFile } from "./rules/edit.ts";
import { checkGrep, checkRead, readDenied } from "./rules/read.ts";

/** What the guard decides: let the call run, ask the user, or block it. */
export type GuardVerdict = { kind: "allow" } | { kind: "ask"; reason: string } | { kind: "deny"; reason: string };

/** A tool call in Claude's vocabulary (`Bash`, `PowerShell`, `Edit`, `Write`, `MultiEdit`, `Read`, `Grep`, `run`), as the Python guard read it. */
export interface GuardCall {
	tool: string;
	input: Record<string, unknown>;
	cwd: string;
	/** The project root (CLAUDE_PROJECT_DIR for the script); the cwd when empty. */
	project: string;
	/** Bypass Permissions: every ask becomes allow, denies stay. */
	bypass: boolean;
	/** NYCODE_PERMISSION_MODE as set (undefined or empty: the legacy guard without modes). */
	mode?: string;
}

/** Python `x or ""` on a tool input field: falsy is empty, text stays, anything else is a malformed call. */
function text(value: unknown): string {
	if (!value) return "";
	if (typeof value !== "string") throw new TypeError(`tool input field is ${typeof value}, expected text`);
	return value;
}

const unique = (reasons: string[]): string => [...new Set(reasons)].join("; ");
type Found = ReturnType<typeof checkBash>;

/** The findings of the tool, or a verdict when the call is decided without them (an unknown `run` action). */
function findings(call: GuardCall, cwd: string, project: string): Found | GuardVerdict | undefined {
	const abs = abspath(cwd);
	if (call.tool === "Bash") return checkBash(text(call.input.command), abs);
	if (call.tool === "PowerShell") return checkPowerShell(text(call.input.command), abs);
	if (call.tool === "Edit" || call.tool === "Write" || call.tool === "MultiEdit")
		return checkFile(text(call.input.file_path), abs, abspath(project));
	if (call.tool === "Read") return checkRead(text(call.input.file_path), abs);
	if (call.tool === "Grep") return checkGrep((call.input.path as string | undefined) || undefined, abs);
	if (call.tool === "run") {
		const action = call.input.action;
		if (action === "start") return checkBash(text(call.input.command), abs);
		if (action === "list" || action === "tail" || action === "stop" || action === "wait") return [];
		return { kind: "deny", reason: "ação desconhecida da tool run" };
	}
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
	if (!cleaned || cleaned === "-" || cleaned.startsWith("$")) return false;
	const abs = canonicalOrNearest(path.resolve(baseCwd, cleaned));
	return isWithinDir(abs, mainRoot) && !isWithinDir(abs, worktreeRoot);
}

/**
 * Lexer-based check for shell/PowerShell commands escaping a linked worktree into `mainRoot`.
 * Resolves paths against the running `cwd` (tracking `cd`/`pushd` across segments) and checks
 * `isWithinDir(abs, mainRoot) && !isWithinDir(abs, worktreeRoot)` so nested worktrees inside
 * `mainRoot` never false-positive while relative/flag/redirect escapes are all blocked.
 */
function shellEscapesWorktree(cmd: string, cwd: string, worktreeRoot: string, mainRoot: string): boolean {
	let curCwd = canonicalOrNearest(cwd);
	const parsedSegments = segments(tokenize(joinContinuations(cmd)));

	for (const [rawArgv] of parsedSegments) {
		const argv: string[] = [];
		// 1. Inspect output redirections anywhere in the segment and strip them from argv.
		for (let i = 0; i < rawArgv.length; i++) {
			const tok = rawArgv[i];
			if (REDIRECT_OUT_TOKENS.has(tok)) {
				const target = rawArgv[i + 1];
				if (target && escapesToMain(target, curCwd, mainRoot, worktreeRoot)) return true;
				i++;
				continue;
			}
			const attached = ATTACHED_REDIRECT_OUT.exec(tok);
			if (attached && !tok.includes("=")) {
				if (escapesToMain(attached[1], curCwd, mainRoot, worktreeRoot)) return true;
				continue;
			}
			argv.push(tok);
		}

		// 2. Inspect leading env assignments (`GIT_DIR=...`, `GIT_WORK_TREE=...`) and `env` wrapper.
		let idx = 0;
		while (idx < argv.length) {
			const tok = argv[idx];
			if (tok === "env" || tok === "command" || tok === "sudo") {
				idx++;
				while (idx < argv.length && argv[idx].startsWith("-")) idx++;
				continue;
			}
			const eq = tok.indexOf("=");
			if (eq > 0 && /^[A-Za-z_]\w*$/.test(tok.slice(0, eq))) {
				const key = tok.slice(0, eq);
				const val = tok.slice(eq + 1);
				if (ENV_WORKTREE_KEYS.has(key) && escapesToMain(val, curCwd, mainRoot, worktreeRoot)) return true;
				idx++;
				continue;
			}
			break;
		}
		if (idx >= argv.length) continue;

		const cmdName = path.basename(argv[idx]).toLowerCase();
		const args = argv.slice(idx + 1);

		// 3. Directory changes (`cd`, `pushd`, PowerShell `Set-Location`).
		if (CHDIR_CMDS.has(cmdName)) {
			let target: string | undefined;
			for (let i = 0; i < args.length; i++) {
				const a = args[i];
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
				if (escapesToMain(target, curCwd, mainRoot, worktreeRoot)) return true;
				curCwd = canonicalOrNearest(path.resolve(curCwd, target.replace(/^['"]|['"]$/g, "")));
			}
			continue;
		}

		// 4. `git` directory overrides anywhere in args (`-C <dir>`, `-C<dir>`, `--git-dir`, `--work-tree`).
		if (cmdName === "git") {
			for (let i = 0; i < args.length; i++) {
				const a = args[i];
				if (a === "-C" || a === "--git-dir" || a === "--work-tree") {
					const target = args[++i];
					if (target && escapesToMain(target, curCwd, mainRoot, worktreeRoot)) return true;
				} else if (a.startsWith("-C") && a.length > 2) {
					if (escapesToMain(a.slice(2), curCwd, mainRoot, worktreeRoot)) return true;
				} else if (a.startsWith("--git-dir=")) {
					if (escapesToMain(a.slice("--git-dir=".length), curCwd, mainRoot, worktreeRoot)) return true;
				} else if (a.startsWith("--work-tree=")) {
					if (escapesToMain(a.slice("--work-tree=".length), curCwd, mainRoot, worktreeRoot)) return true;
				}
			}
			continue;
		}

		// 5. Direct mutating file commands targeting paths inside mainRoot outside worktreeRoot.
		if (cmdName === "dd") {
			for (const a of args) {
				if (a.startsWith("of=") && escapesToMain(a.slice(3), curCwd, mainRoot, worktreeRoot)) return true;
			}
			continue;
		}
		if (DEST_ONLY_WRITE_CMDS.has(cmdName)) {
			const positionals: string[] = [];
			let afterDoubleDash = false;
			for (let i = 0; i < args.length; i++) {
				const a = args[i];
				if (!afterDoubleDash && a === "--") {
					afterDoubleDash = true;
					continue;
				}
				if (!afterDoubleDash && (a === "-t" || /^-(?:target-directory|destination)$/i.test(a))) {
					const target = args[++i];
					if (target && escapesToMain(target, curCwd, mainRoot, worktreeRoot)) return true;
					continue;
				}
				if (!afterDoubleDash && a.startsWith("--target-directory=")) {
					if (escapesToMain(a.slice("--target-directory=".length), curCwd, mainRoot, worktreeRoot)) return true;
					continue;
				}
				if (!afterDoubleDash && a.startsWith("-")) continue;
				positionals.push(a);
			}
			const dest = positionals.at(-1);
			if (dest && escapesToMain(dest, curCwd, mainRoot, worktreeRoot)) return true;
			continue;
		}
		if (cmdName === "sed") {
			const inPlace = args.some(
				(a) => a === "-i" || a.startsWith("-i") || a === "--in-place" || a.startsWith("--in-place="),
			);
			if (inPlace) {
				for (const a of args) {
					if (!a.startsWith("-") && escapesToMain(a, curCwd, mainRoot, worktreeRoot)) return true;
				}
			}
			continue;
		}
		if (ALL_PATH_WRITE_CMDS.has(cmdName)) {
			for (const a of args) {
				if (!a.startsWith("-") && escapesToMain(a, curCwd, mainRoot, worktreeRoot)) return true;
			}
		}
	}

	return false;
}

/**
 * Enforce `isolation: worktree` confinement when `NYCODE_WORKTREE_ROOT` and `NYCODE_MAIN_REPO_ROOT`
 * are both set and distinct: block edits and shell commands targeting the main checkout outside the worktree.
 */
function checkWorktreeEscape(
	call: GuardCall,
	cwd: string,
	env: Record<string, string | undefined> = process.env,
): GuardVerdict | undefined {
	const wtRaw = env.NYCODE_WORKTREE_ROOT?.trim();
	const mainRaw = env.NYCODE_MAIN_REPO_ROOT?.trim();
	if (!wtRaw || !mainRaw) return undefined;
	const worktreeRoot = canonicalOrNearest(wtRaw);
	const mainRoot = canonicalOrNearest(mainRaw);
	if (worktreeRoot === mainRoot) return undefined;

	if (call.tool === "Edit" || call.tool === "Write" || call.tool === "MultiEdit") {
		const rawPath = text(call.input.file_path);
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
		if (shellEscapesWorktree(cmd, cwd, worktreeRoot, mainRoot)) {
			return {
				kind: "deny",
				reason: `Bloqueado pelo guard: subagente isolado em worktree não pode executar comandos no checkout principal (${mainRoot})`,
			};
		}
	}
	return undefined;
}

/** The guard's verdict for `call`. Throws on a malformed input; the caller fails closed. */
export function decide(call: GuardCall): GuardVerdict {
	const cwd = call.cwd || process.cwd();
	const project = call.project || cwd;
	const worktreeDeny = checkWorktreeEscape(call, cwd);
	if (worktreeDeny) return worktreeDeny;
	const found = findings(call, cwd, project);
	if (found === undefined) return { kind: "allow" };
	if (!Array.isArray(found)) return found as GuardVerdict;
	const denies = found.filter(([level]) => level === "deny").map(([, reason]) => reason);
	if (denies.length > 0) return { kind: "deny", reason: `Bloqueado pelo guard: ${unique(denies)}` };
	const asks = found.filter(([level]) => level === "ask").map(([, reason]) => reason);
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
		return result ? { kind: result[0] as "ask", reason: result[1] } : { kind: "allow" };
	}
	if (asks.length > 0 && !call.bypass) return { kind: "ask", reason: `Confirmação necessária: ${unique(asks)}` };
	return { kind: "allow" };
}
