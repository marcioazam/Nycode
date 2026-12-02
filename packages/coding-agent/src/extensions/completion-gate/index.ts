/**
 * Completion gate (2026-11-13, the preamble-diet record): if the turn edited code and no
 * executed check passed after the last edit, the end of the turn is blocked once, asking for the check or for an
 * explicit statement that it is deferred (the "verify once" rule).
 *
 * Evidence: a type checker blocking delivery cut accepted bad completions from 11 to 1 of 12, while per-edit
 * diagnostics were neutral (github.com/ianbarber/lsps-for-llms); LangChain +13.7 pp on Terminal-Bench 2 with a
 * package of harness changes that includes a checklist before finishing (no ablation of the checklist alone).
 *
 * Scope: since the last user message. Edit = `edit`/`write` on a code file (`bash` does not count, as in plan-gate),
 * except scratch files in a temp directory outside the session directory. Check = `bash` whose command matches CHECK,
 * or `subagent` running `gate-runner`, that passed on evidence (`checkFailure`): not `isError`, no non-zero exit in a
 * gate-runner report, and, when the command masks its status (pipe without pipefail, `|| true`, `$?`), no failure
 * marker in the output (quality audit 2026-12-01, Q-01). Limits: a check of another file or language still counts,
 * and code changed only through `bash` is not seen. Blocks at most once per turn (a `custom` entry
 * `completion-gate`). Stays out of `subagent` workers, whose orchestrator runs the gate, and of plan mode.
 * `harness.completionGate` (NYCODE_COMPLETION_GATE wins) switches it off. On failure, releases.
 */

import { tmpdir } from "node:os";
import { isAbsolute, relative, resolve } from "node:path";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { resolveNycodeSettings } from "../../core/settings/settings-nycode.ts";

type Entry = Record<string, any>;
export interface CompletionDecision {
	action: "none" | "block";
	files?: string[];
	message?: string;
}

const CODE =
	/\.(py|pyi|ts|tsx|mts|cts|js|jsx|mjs|cjs|go|rs|java|kt|kts|scala|rb|php|c|h|cc|cpp|hpp|cs|swift|dart|lua|sh|bash|zsh|sql|tf|proto|vue|svelte|astro|zig|ex|exs|erl|hs|ml|r|jl|nim)$/i;
// Anchored at the start of each command segment (after wrappers), so `rg pytest` or `cat eslint.config.js` do not
// count as a check.
// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- fixed literal alternatives joined at load
const CHECK = new RegExp(
	"^(" +
		[
			"pytest",
			"unittest",
			"py_compile",
			"mypy",
			"pyright",
			"ruff",
			"flake8",
			"pylint",
			"tox",
			"nox",
			"go\\s+(test|vet|build)",
			"golangci-lint",
			"staticcheck",
			"cargo\\s+(test|check|clippy|build|nextest)",
			"(npm|pnpm|yarn|bun)\\s+(run\\s+)?[\\w:-]*(test|lint|build|check|type)[\\w:-]*",
			"npm\\s+t\\b",
			"vitest",
			"jest",
			"playwright\\s+test",
			"tsc",
			"tsgo",
			"eslint",
			"biome",
			"oxlint",
			"prettier\\s+--check",
			"(make|just|task)\\s+[\\w:-]*(test|check|lint|build|verify)[\\w:-]*",
			"gradlew?\\s+[\\w:-]*(test|check|build)",
			"mvnw?\\s+[\\w:-]*(test|verify)",
			"dotnet\\s+(test|build)",
			"terraform\\s+validate",
			"tofu\\s+validate",
			"tflint",
			"shellcheck",
			"(ba)?sh\\s+-n",
			// Each option is a whole token (`-\\S*` does not cross a space): no exponential ambiguity (CodeQL js/redos).
			"node(?:\\s+-\\S*)*?\\s+--(?:test|check)\\b",
			"deno\\s+(test|check|lint)",
			"php\\s+-l",
			"phpunit",
			"rspec",
			"swift\\s+(test|build)",
			"buf\\s+(lint|build)",
			"\\S*git-deliver",
			"python3?\\s+\\S*(structure|check-[\\w-]+|test_[\\w-]+)\\.py",
		].join("|") +
		")(\\s|$)",
	"i",
);
// Prefixes that only wrap the real command.
const WRAP =
	/^(\w+=\S*|env|time|nice|sudo|timeout\s+\S+|npx|bunx|pnpm\s+(exec|dlx)|yarn\s+dlx|poetry\s+run|pipenv\s+run|python3?\s+-m|systemd-run(?:\s+(?!--(?:\s|$))\S+)*\s+--|uv\s+run(\s+(--(with|python|project|directory|package|extra|group)\s+\S+|-p\s+\S+|-\S+))*)\s+/i;

export function isCheckCommand(command: string): boolean {
	return command.split(/&&|\|\||[;|\n(]/).some((segment) => {
		let s = segment.trim().replace(/^\.\//, "");
		for (let prev = ""; prev !== s; ) {
			prev = s;
			s = s.replace(WRAP, "").replace(/^\.\//, "");
		}
		return CHECK.test(s);
	});
}

// Failure lines of common runners (vitest/jest, pytest, tsc, cargo, go, node:test, npm, eslint, maven,
// ruff/mypy/biome). Counts start at 1 so green summaries (`0 failed`, `# fail 0`, `Found 0 errors`) do not match.
// Line starts allow only spaces and tabs: `\s` there would cross blank lines and make the scan quadratic.
const FAILURE =
	/\b[1-9]\d* (?:failed|errors?)\b|error TS\d+|test result: FAILED|^--- FAIL|^[ \t]*FAIL(?:ED)?\s|^error(?:\[E\d+\])?: |npm ERR!|^# fail [1-9]|^✖ [1-9]\d* problems?|BUILD FAILURE|\bEXIT=[1-9]\d*/m;
const PIPE = /(^|[^|])\|(?!\|)/;
const MASKED = /\|\|\s*(true|:)(\s|$)|\$\?/;
// gate-runner reports `{name, exit, secs}` per check and prints `EXIT=$?`.
const GATE_RED = /\bexit(?:[ _]code)?\b["']?\s*[:=]\s*["']?[1-9]\d*/i;

const resultText = (e: Entry): string =>
	Array.isArray(e.message?.content)
		? e.message.content.map((b: Entry) => (b?.type === "text" ? String(b.text ?? "") : "")).join("\n")
		: "";

/** Why a check result that the tool reported as successful still did not pass; undefined when it passed. */
export function checkFailure(call: Entry, text: string): string | undefined {
	if (call.name === "subagent") {
		const exit = text.match(GATE_RED)?.[0];
		return exit && `the gate-runner reported \`${exit}\``;
	}
	const command = String(call.arguments?.command ?? "");
	const masked = (PIPE.test(command) && !/pipefail/.test(command)) || MASKED.test(command);
	const marker = masked ? text.match(FAILURE)?.[0] : undefined;
	return marker && `its exit status was masked and the output shows \`${marker.trim().slice(0, 80)}\``;
}

// macOS: /tmp and /var are symlinks into /private, and either spelling may reach us.
const plain = (path: string): string => path.replace(/^\/private(?=\/(?:tmp|var)(?:\/|$))/, "");
const inside = (child: string, parent: string): boolean => {
	const rel = relative(plain(parent), plain(child));
	return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
};
// A scratch script in a temp directory has no project check to run (61 of 184 blocks in 14 days, audit Q-01).
const isScratch = (file: string, cwd: string): boolean =>
	[...new Set([tmpdir(), "/tmp", "/var/tmp"])].some((t) => inside(resolve(cwd, file), t) && !inside(cwd, t));

const role = (e: Entry): string | undefined => (e.type === "message" ? e.message?.role : undefined);
const calls = (e: Entry): Entry[] =>
	role(e) === "assistant" && Array.isArray(e.message?.content)
		? e.message.content.filter((b: Entry) => b?.type === "toolCall")
		: [];

function isCheckCall(b: Entry): boolean {
	if (b.name === "bash") return isCheckCommand(String(b.arguments?.command ?? ""));
	if (b.name !== "subagent") return false;
	const a = b.arguments ?? {};
	const many = [...(Array.isArray(a.tasks) ? a.tasks : []), ...(Array.isArray(a.chain) ? a.chain : [])];
	return a.agent === "gate-runner" || many.some((t: Entry) => t?.agent === "gate-runner");
}

export function decideCompletionGate(entries: Entry[], cwd: string = process.cwd()): CompletionDecision {
	let start = 0;
	let planMode = false;
	for (let i = 0; i < entries.length; i++) {
		if (role(entries[i]) === "user") start = i + 1;
		if (entries[i].type === "custom" && entries[i].customType === "plan-mode")
			planMode = entries[i].data?.enabled === true;
	}
	if (planMode) return { action: "none" };

	let lastEdit = -1;
	let lastPass = -1;
	const edited = new Set<string>();
	const pending = new Map<string, { at: number; call: Entry }>();
	let lastRed: { at: number; command: string; reason: string } | undefined;
	for (let i = start; i < entries.length; i++) {
		const e = entries[i];
		if (e.type === "custom" && e.customType === "completion-gate") return { action: "none" }; // already blocked this turn
		for (const b of calls(e)) {
			const file = String(b.arguments?.path ?? b.arguments?.file_path ?? "");
			if ((b.name === "edit" || b.name === "write") && CODE.test(file) && !isScratch(file, cwd)) {
				lastEdit = i;
				edited.add(file);
			} else if (isCheckCall(b)) pending.set(String(b.id), { at: i, call: b });
		}
		const check = role(e) === "toolResult" ? pending.get(String(e.message?.toolCallId)) : undefined;
		if (check) {
			const reason =
				e.message?.isError === true ? "it ended with an error" : checkFailure(check.call, resultText(e));
			if (!reason) lastPass = Math.max(lastPass, check.at);
			else if (check.at > (lastRed?.at ?? -1)) {
				const command = String(check.call.arguments?.command ?? check.call.arguments?.agent ?? "gate-runner");
				lastRed = { at: check.at, command: command.slice(0, 120), reason };
			}
		}
	}
	if (lastEdit < 0 || lastPass > lastEdit) return { action: "none" };

	const files = [...edited].slice(-5);
	const red =
		lastRed && lastRed.at > lastEdit ? ` The check \`${lastRed.command}\` did not pass: ${lastRed.reason}.` : "";
	const message =
		`Completion gate: code was edited this turn (${files.join(", ")}) and no check passed after the last edit.${red} ` +
		"If this ends the task, run the relevant checks now (tests, type check, lint, build, or the gate-runner) and " +
		"report their result. If the work is not finished or verification is deferred on purpose (verify-once before " +
		"the commit), say so in one line and stop. This gate blocks once per turn.";
	return { action: "block", files, message };
}

export default function completionGateExtension(nycode: ExtensionAPI): void {
	if (process.env.NYCODE_SUBAGENT === "1") return; // workers: the orchestrator verifies
	nycode.on("agent_before_settle", async (event: any, ctx: any) => {
		try {
			if (!resolveNycodeSettings(nycode.getSettings(), process.env).harness.completionGate) return;
			const decision = decideCompletionGate(ctx.sessionManager.getBranch() as Entry[], ctx.cwd);
			if (decision.action !== "block") return;
			return {
				entries: [
					...event.entries,
					{ type: "custom", customType: "completion-gate", data: { files: decision.files } },
					{ type: "custom_message", customType: "completion-gate", content: decision.message, display: true },
				],
				continue: true,
			};
		} catch {
			return; // fail open: never traps the session
		}
	});
}
