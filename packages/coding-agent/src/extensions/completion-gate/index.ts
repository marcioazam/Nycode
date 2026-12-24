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
 * or `subagent` running `gate-runner`, that passed on evidence (`checkFailure`): not `isError`, no standalone non-zero
 * `EXIT=` line, no non-zero exit or stub/failure/partial marker in a gate-runner report (including real
 * `subagent-background` completions launched this turn), and, when the command masks its status (pipe without pipefail,
 * `|| true`, `$?`), no failure marker in the output (quality audit 2026-12-01, Q-01). Limits: a check of another file
 * or language still counts, and code changed only through `bash` is not seen. Blocks at most once per turn (a `custom`
 * entry `completion-gate`). Stays out of `subagent` workers, whose orchestrator runs the gate, and of plan mode.
 * It also blocks once when the turn net-added an unconditional skip marker to a test file (test-skips.ts), even after a
 * passing check. `harness.completionGate` (NYCODE_COMPLETION_GATE wins) switches it off. On failure, releases.
 *
 * Verification reminder (hypothesis H-N1 of the goal of 2026-12-18, on by default: `harness.verifyReminder`, default
 * `true`, NYCODE_VERIFY_REMINDER wins): in a top-level headless run (no UI, not a subagent), the first time the turn
 * would end after at least one tool call, one message asks for a check of the current state against each requirement
 * of the task before the final answer. Once per turn (a `custom` entry `verify-reminder`), never after the completion
 * gate blocked in the same turn, never in plan mode, never after a run that ended in an error or an abort. Evidence:
 * stored Terminal-Bench runs end with 90% or more of the time budget left, most failures with a caveat ("I haven't
 * tested"); LangChain's PreCompletionChecklistMiddleware. Adoption rests on the pre-registered A/B (ADR-0061).
 * Gated by turn length: only a turn with at least VERIFY_REMINDER_MIN_CALLS (8) assistant messages gets it, so short
 * tasks keep their model-call count (bench-pr turns limit 1.25).
 * The reminder also lists the files that the run named and that did not exist before it (created-paths.ts, H-N18): what the
 * run's own checks leave behind breaks the first real use, and the model cannot tell it from what was there. Nycode itself
 * deletes nothing.
 * The reminder lets the model answer only `OK` when its previous answer still holds: a `message_end` handler then
 * swaps the reply text for that answer (`keptAnswer`), because in the screen the model always checked and then wrote
 * the same final answer again (366 tokens at the median, 23.5% of the reminder's cost).
 *
 * Typed result (H-N19, ADR-0070; `harness.typedResultCheck`, default `true`, NYCODE_TYPED_RESULT_CHECK wins): a turn that
 * typed its result into a file and ran no program (typed-result.ts) gets `TYPED_REMINDER` instead, whatever its length. The
 * general reminder does not help there: the model reads its answer again and says OK.
 */

import { tmpdir } from "node:os";
import { isAbsolute, relative, resolve } from "node:path";
import type { AgentBeforeSettleEvent, ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import { resolveNycodeSettings } from "../../core/settings/settings-nycode.ts";
import { splitSegments } from "../_shared/shell/shell-split.ts";
import { isTopLevelHeadless } from "../headless-lean/index.ts";
import { createPathLog } from "./created-paths.ts";
import { detectAddedTestSkips, type TestEditCall } from "./test-skips.ts";
import { typedResult } from "./typed-result.ts";

type Entry = Record<string, any>;
export type CompletionDecision = { action: "none" } | { action: "block"; files: string[]; message: string };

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
	return splitSegments(command).some((segment) => {
		let s = segment
			.trim()
			.replace(/^\(+\s*/, "")
			.replace(/\s*\)+$/, "")
			.replace(/^\.\//, "");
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
const FAILURE_EXIT_MARKER = /\bEXIT=[1-9]\d*\b|"exit"\s*:\s*[1-9]\d*\b|\bexit:\s*[1-9]\d*\b/i;
const BASH_FAILURE_EXIT_LINE = /^\s*EXIT=[1-9]\d*\s*$/m;
const BG_LAUNCH_STUB =
	/\b(?:Started background run|runs in the background|moved this subagent call to the background)\b/i;
const BG_HEADER =
	/^(?:Report only,[^\n]*\r?\n\r?\n)?Background subagent run \S+ \(([^)]+)\) (\S+) after \d+ turns\.\r?\n\r?\n([\s\S]*)$/;
const BG_PARTIAL_MARKER = /\[Output is partial:/i;
const GATE_RUNNER_FAIL_LINE = /^\s*Agent (?:failed|error|aborted):/im;
const GATE_RUNNER_BAD_STATUS = /^(?:incomplete|blocked|cancelled|failed)\b/i;
const GATE_RUNNER_TIMEOUT = /\btimed out\b/i;

function isPassingGateRunnerOutput(text: string): boolean {
	const trimmed = text.trim();
	if (trimmed.length === 0 || trimmed === "(no output)") return false;
	if (BG_LAUNCH_STUB.test(trimmed)) return false;
	if (BG_PARTIAL_MARKER.test(trimmed)) return false;
	if (FAILURE_EXIT_MARKER.test(trimmed) || GATE_RED.test(trimmed)) return false;
	if (GATE_RUNNER_FAIL_LINE.test(trimmed)) return false;
	if (GATE_RUNNER_TIMEOUT.test(trimmed)) return false;
	const firstLine = trimmed.split(/\r?\n/, 1)[0]?.trim() ?? "";
	if (GATE_RUNNER_BAD_STATUS.test(firstLine)) return false;
	return true;
}

/** Why a check result that the tool reported as successful still did not pass; undefined when it passed. */
function checkFailure(call: Entry, text: string): string | undefined {
	if (call.name === "subagent") {
		const exit = text.match(GATE_RED)?.[0];
		return exit && `the gate-runner reported \`${exit}\``;
	}
	const command = String(call.arguments?.command ?? "");
	const masked = (PIPE.test(command) && !/pipefail/.test(command)) || MASKED.test(command);
	const marker = masked ? text.match(FAILURE)?.[0] : text.match(BASH_FAILURE_EXIT_LINE)?.[0];
	if (!marker) return undefined;
	return masked
		? `its exit status was masked and the output shows \`${marker.trim().slice(0, 80)}\``
		: `the output shows \`${marker.trim().slice(0, 80)}\``;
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

function textOf(e: Entry): string {
	if (typeof e.content === "string") return e.content;
	const content = e.message?.content ?? e.content;
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content
		.filter((b: Entry) => b?.type === "text" && typeof b.text === "string")
		.map((b: Entry) => String(b.text))
		.join("\n");
}

type CheckKind = "bash" | "gate-runner";

function checkCallKind(b: Entry): CheckKind | undefined {
	if (b.name === "bash") return isCheckCommand(String(b.arguments?.command ?? "")) ? "bash" : undefined;
	if (b.name !== "subagent") return undefined;
	const a = b.arguments ?? {};
	const many = [...(Array.isArray(a.tasks) ? a.tasks : []), ...(Array.isArray(a.chain) ? a.chain : [])];
	return a.agent === "gate-runner" || many.some((t: Entry) => t?.agent === "gate-runner") ? "gate-runner" : undefined;
}

export function decideCompletionGate(entries: Entry[], cwd: string = process.cwd()): CompletionDecision {
	let start = 0;
	let planMode = false;
	for (let i = 0; i < entries.length; i++) {
		const entry = entries[i];
		if (entry === undefined) continue;
		if (role(entry) === "user") start = i + 1;
		if (entry.type === "custom" && entry.customType === "plan-mode") planMode = entry.data?.enabled === true;
	}
	if (planMode) return { action: "none" };

	let lastEdit = -1;
	let lastPass = -1;
	let bgGateLaunchAt = -1;
	const edited = new Set<string>();
	const testEdits: (TestEditCall & { id: string })[] = [];
	const failedCallIds = new Set<string>();
	const pending = new Map<string, { at: number; kind: CheckKind; call: Entry }>();
	let lastRed: { at: number; command: string; reason: string } | undefined;
	const recordRed = (at: number, call: Entry, reason: string) => {
		if (at <= (lastRed?.at ?? -1)) return;
		const command = String(call.arguments?.command ?? call.arguments?.agent ?? "gate-runner");
		lastRed = { at, command: command.slice(0, 120), reason };
	};
	for (let i = start; i < entries.length; i++) {
		const e = entries[i];
		if (e === undefined) continue;
		if (e.type === "custom" && e.customType === "completion-gate") return { action: "none" }; // already blocked this turn
		for (const b of calls(e)) {
			const file = String(b.arguments?.path ?? b.arguments?.file_path ?? "");
			if ((b.name === "edit" || b.name === "write") && file)
				testEdits.push({ id: String(b.id), name: b.name, path: file, args: b.arguments ?? {} });
			if ((b.name === "edit" || b.name === "write") && CODE.test(file) && !isScratch(file, cwd)) {
				lastEdit = i;
				edited.add(file);
			} else {
				const kind = checkCallKind(b);
				if (kind) pending.set(String(b.id), { at: i, kind, call: b });
			}
		}
		if (role(e) === "toolResult") {
			if (e.message?.isError === true) failedCallIds.add(String(e.message.toolCallId));
			const check = pending.get(String(e.message?.toolCallId));
			if (check) {
				const text = textOf(e);
				if (e.message?.isError === true) {
					recordRed(check.at, check.call, "it ended with an error");
				} else if (check.kind === "bash") {
					const reason = checkFailure(check.call, text);
					if (!reason) lastPass = Math.max(lastPass, check.at);
					else recordRed(check.at, check.call, reason);
				} else if (BG_LAUNCH_STUB.test(text)) {
					bgGateLaunchAt = Math.max(bgGateLaunchAt, check.at);
				} else {
					const reason =
						checkFailure(check.call, text) ??
						(isPassingGateRunnerOutput(text) ? undefined : "the gate-runner did not report a passing result");
					if (!reason) lastPass = Math.max(lastPass, check.at);
					else recordRed(check.at, check.call, reason);
				}
			}
		}
		if (e.type === "custom_message" && e.customType === "subagent-background") {
			const text = textOf(e);
			const header = BG_HEADER.exec(text);
			let isPassingBg = false;
			if (header) {
				const agentName = header[1] ?? "";
				const runState = header[2] ?? "";
				const body = header[3] ?? "";
				isPassingBg =
					agentName === "gate-runner" && runState.toLowerCase() === "done" && isPassingGateRunnerOutput(body);
			} else {
				isPassingBg = e.details?.agent === "gate-runner" && isPassingGateRunnerOutput(text);
			}
			// Only a background gate-runner launched in this turn can verify this turn's edits.
			if (isPassingBg && bgGateLaunchAt >= 0) {
				lastPass = Math.max(lastPass, bgGateLaunchAt);
			}
		}
	}
	const addedSkips = detectAddedTestSkips(testEdits.filter((call) => !failedCallIds.has(call.id)));
	if (addedSkips.length > 0) {
		const summary = addedSkips.map((item) => `${item.file} (${item.markers.join(", ")})`).join("; ");
		return {
			action: "block",
			files: addedSkips.map((item) => item.file).slice(-5),
			message:
				`Completion gate: unconditional test-skip/disable marker(s) added this turn (${summary}). ` +
				"Re-enable the skipped tests and re-run verification, or say explicitly why disabling them is intentional. " +
				"This gate blocks once per turn.",
		};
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

/** Model-facing text of the verification reminder (H-N1). "Check by running" because a recheck that only re-reads the
 * work gained +0.7 pp on Terminal-Bench 2.1, against +4.1 to +4.8 pp for one that runs it (arXiv 2610.34577, seven
 * non-Claude models); re-reading the task covers requirements the run left out ("print all winning moves"). "Must not
 * undo the result": in an emulator screen the reminded model re-ran a deploy test and then deleted the pushed branch,
 * the served file and the keys it had set up, failing a task it had solved. "Exactly as the task has it": a run checked the
 * model it had trained on text that its own script had cleaned, and delivered only the model; without the sentence 2 of 32
 * stored runs checked it on the text as given, with it 32 of 32. */
export const VERIFY_REMINDER =
	"Before you finish: re-read the task and check each of its requirements (every requested output, file, path, format " +
	"and item) against the actual current state. Check by running what you built the way it is really used and reading " +
	"the real output, not by re-reading your own code. Give it the input exactly as the task has it, without any step that " +
	"only your own scripts do (cleaning, conversion, settings): whoever uses the result will not do that step. Checking " +
	"must not undo the result: leave every file, commit, key, service and setting the task needs in place. If anything is " +
	"missing, wrong or not yet verified and you can still fix or check it, do that now. This does not override a safety " +
	"decision you made. Then finish: if your previous answer still holds as written, reply with only `OK` and it is " +
	"delivered unchanged; otherwise give your final answer in full.";

const SAFETY = "This does not override a safety decision you made.";

/** The reminder of a turn that typed its result (H-N19). Checked by a program, not by a second reading: on MATH a check that
 * runs code gained 3.85 points and one in prose lost 0.40 (Zhou et al., ICLR 2024, GPT-4 Code Interpreter). In the emulator
 * screen 2 of 15 runs of the target task were right before it and 15 of 15 after it (2 of 9 after the general reminder);
 * outside the benchmark 39 of 45 before and 45 of 45 after. "If a program can": a summary has nothing to compute. */
export const TYPED_REMINDER =
	"Before you finish: you worked this result out yourself; no program that you ran computed or checked it. If a program " +
	"can (a library, a solver, a short script; install one if none is there), work it out again with one, compare the two, " +
	`and correct the file if they differ or if yours is not complete. ${VERIFY_REMINDER.slice(VERIFY_REMINDER.indexOf(SAFETY))}`;

/** `VERIFY_REMINDER`, with the files that the run created when there are any. */
export function reminderText(created: string[]): string {
	if (created.length === 0) return VERIFY_REMINDER;
	const files =
		`These files did not exist before your run: ${created.join(", ")}. When your checks are done, delete by name the ` +
		"ones that only they needed, so that the first real use starts clean; keep what the task asks for.";
	return VERIFY_REMINDER.replace(SAFETY, () => `${files} ${SAFETY}`);
}

/** Shortest turn (assistant messages since the last user message, as the bench counts `turns`) that gets the reminder.
 * The bench-pr gate fails a per-task turns ratio above 1.25 (ADR-0060) and round (i) internal tasks mostly end in 2 to
 * 4 model calls, so the reminder stays out of them. The check costs about the same time whatever the length of the turn:
 * below 8 it eats the wall-time margin of the goal (the D2 screen cannot tell 6 from 8). */
export const VERIFY_REMINDER_MIN_CALLS = 8;

/** The tool calls and the number of assistant messages of the turn (since the last user message), or undefined when it can
 * get no reminder: it has one or a completion-gate block already, or the session is in plan mode. */
function openTurn(entries: Entry[]): { calls: Entry[]; messages: number } | undefined {
	let start = 0;
	let planMode = false;
	for (let i = 0; i < entries.length; i++) {
		const entry = entries[i];
		if (entry === undefined) continue;
		if (role(entry) === "user") start = i + 1;
		if (entry.type === "custom" && entry.customType === "plan-mode") planMode = entry.data?.enabled === true;
	}
	if (planMode) return undefined;
	const turn: { calls: Entry[]; messages: number } = { calls: [], messages: 0 };
	for (let i = start; i < entries.length; i++) {
		const e = entries[i];
		if (e === undefined) continue;
		if (e.type === "custom" && (e.customType === "verify-reminder" || e.customType === "completion-gate"))
			return undefined;
		turn.calls.push(...calls(e));
		if (role(e) === "assistant") turn.messages++;
	}
	return turn;
}

/** The turn can get the reminder, called a tool and has at least `VERIFY_REMINDER_MIN_CALLS` assistant messages. */
export function shouldRemindToVerify(entries: Entry[]): boolean {
	const turn = openTurn(entries);
	return turn !== undefined && turn.calls.length > 0 && turn.messages >= VERIFY_REMINDER_MIN_CALLS;
}

// Only OK, with spaces, backticks, quotes or asterisks around it and at most one full stop or exclamation mark. The
// length cap bounds the two adjacent `*` runs (no catastrophic backtracking on a long reply).
const OK_REPLY = /^[\s`'"*]*ok[\s`'"*]*[.!]?[\s`'"*]*$/i;
const OK_REPLY_MAX_LENGTH = 32;
const isOkReply = (reply: string): boolean => reply.length <= OK_REPLY_MAX_LENGTH && OK_REPLY.test(reply);

/** The last final answer of the turn, when the turn had the verification reminder and `reply` is only OK (see
 * `VERIFY_REMINDER`); undefined when the reply is anything else, the turn had no reminder or no final answer has text. It
 * may come after the reminder (the completion gate asked later); the reply itself is not in `entries` yet. */
export function keptAnswer(entries: Entry[], reply: string): string | undefined {
	if (!isOkReply(reply)) return undefined;
	const turn = entries.slice(entries.findLastIndex((e) => role(e) === "user") + 1);
	if (!turn.some((e) => e.type === "custom" && e.customType === "verify-reminder")) return undefined;
	const previous = turn.findLast(
		(e) => role(e) === "assistant" && e.message?.stopReason === "stop" && textOf(e).trim() !== "",
	);
	return previous && textOf(previous);
}

export default function completionGateExtension(nycode: ExtensionAPI): void {
	if (process.env.NYCODE_SUBAGENT === "1") return; // workers: the orchestrator verifies
	const headless = (ctx: ExtensionContext) => isTopLevelHeadless(ctx.hasUI, process.env.NYCODE_SUBAGENT_DEPTH);
	let paths = createPathLog(); // sees each request and command before it is acted on
	nycode.on("before_agent_start", (event, ctx) => {
		if (event.messageType !== "user" || !headless(ctx)) return;
		paths = createPathLog(); // `-p` takes several requests: what an earlier one made is not of this one
		paths.see(event.prompt);
	});
	nycode.on("tool_call", (event, ctx) => {
		if (event.toolName === "bash" && headless(ctx)) paths.see(String(event.input.command));
	});
	nycode.on("agent_before_settle", async (event: AgentBeforeSettleEvent, ctx: ExtensionContext) => {
		try {
			const harness = resolveNycodeSettings(nycode.getSettings(), process.env).harness;
			const entries = ctx.sessionManager.getBranch() as Entry[];
			if (harness.completionGate) {
				const decision = decideCompletionGate(entries, ctx.cwd);
				if (decision.action === "block") {
					return {
						entries: [
							...event.entries,
							{ type: "custom", customType: "completion-gate", data: { files: decision.files } },
							{
								type: "custom_message",
								customType: "completion-gate",
								content: decision.message,
								display: true,
							},
						],
						continue: true,
					};
				}
			}
			if (event.outcome !== "completed" || !headless(ctx)) return;
			let content: string;
			if (harness.typedResultCheck && typedResult(openTurn(entries)?.calls ?? [])) content = TYPED_REMINDER;
			else if (harness.verifyReminder && shouldRemindToVerify(entries)) content = reminderText(paths.created());
			else return;
			return {
				entries: [
					...event.entries,
					{ type: "custom", customType: "verify-reminder", data: {} },
					{
						type: "custom_message",
						customType: "verify-reminder",
						content,
						display: true,
					},
				],
				continue: true,
			};
		} catch {
			return; // fail open: never traps the session
		}
	});
	nycode.on("message_end", (event, ctx) => {
		try {
			const message = event.message;
			if (message.role !== "assistant" || message.stopReason !== "stop") return;
			const reply = textOf(message as Entry);
			if (!isOkReply(reply)) return; // this handler runs for every message: read the branch only for an OK
			const kept = keptAnswer(ctx.sessionManager.getBranch() as Entry[], reply);
			if (kept === undefined) return;
			// The kept answer takes the place of the first text block; thinking and any other block stay in order.
			const content: typeof message.content = [];
			for (const block of message.content) {
				if (block.type !== "text") content.push(block);
				else if (!content.some((b) => b.type === "text")) content.push({ type: "text", text: kept });
			}
			return { message: { ...message, content } };
		} catch {
			return; // fail open: the reply stays as the model wrote it
		}
	});
}
