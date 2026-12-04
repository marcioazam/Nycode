/**
 * Completion gate (2026-11-13, the preamble-diet record): if the turn edited code and no
 * executed check passed after the last edit, the end of the turn is blocked once, asking for the check or for an
 * explicit statement that it is deferred (the "verify once" rule).
 *
 * Evidence: a type checker blocking delivery took accepted correct results from 1 to 11 of 12, while per-edit
 * diagnostics were neutral (github.com/ianbarber/lsps-for-llms); LangChain +13.7 pp on Terminal-Bench 2 with a
 * checklist before finishing.
 *
 * Scope: since the last user message. Edit = `edit`/`write` on a code file (`bash` does not count, as in plan-gate).
 * Check = `bash` whose command preserves the exit status of a matching CHECK segment (rejecting exit-masking
 * pipes without `pipefail`, `||` fallbacks, or trailing `; <non-check>` without `set -e`) and ended without error
 * or non-zero `EXIT=` marker, or `subagent` running `gate-runner` whose result is neither a background launch stub
 * nor a failure/incomplete report. Blocks at most once per turn (a `custom` entry `completion-gate`). Stays out
 * of `subagent` workers, whose orchestrator runs the gate, and of plan mode. `harness.completionGate`
 * (NYCODE_COMPLETION_GATE wins) switches it off. On failure, releases.
 */

import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { resolveNycodeSettings } from "../../core/settings-nycode.ts";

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

type ShellOp = "&&" | "||" | "|" | ";" | "\n" | "";

interface ShellSegment {
	text: string;
	afterOp: ShellOp;
}

/** Linear O(n) shell segment splitter respecting quotes so operators inside arguments do not split. */
function splitShellSegments(command: string): ShellSegment[] {
	const segments: ShellSegment[] = [];
	let start = 0;
	let quote: "'" | '"' | undefined;
	for (let i = 0; i < command.length; i++) {
		const ch = command[i];
		if (quote) {
			if (ch === "\\" && quote === '"' && i + 1 < command.length) {
				i++;
				continue;
			}
			if (ch === quote) quote = undefined;
			continue;
		}
		if (ch === "\\" && i + 1 < command.length) {
			i++;
			continue;
		}
		if (ch === "'" || ch === '"') {
			quote = ch;
			continue;
		}
		if (ch === "&" && command[i + 1] === "&") {
			segments.push({ text: command.slice(start, i), afterOp: "&&" });
			i++;
			start = i + 1;
			continue;
		}
		if (ch === "|" && command[i + 1] === "|") {
			segments.push({ text: command.slice(start, i), afterOp: "||" });
			i++;
			start = i + 1;
			continue;
		}
		if (ch === "|" || ch === ";" || ch === "\n") {
			segments.push({ text: command.slice(start, i), afterOp: ch });
			start = i + 1;
		}
	}
	segments.push({ text: command.slice(start), afterOp: "" });
	return segments;
}

function updateShellOpts(segment: string, opts: { pipefail: boolean; errexit: boolean }): void {
	const cleaned = segment.replace(/^[(\s]+|[)\s]+$/g, "");
	const words = cleaned.split(/\s+/).filter(Boolean);
	if (words[0] !== "set") return;
	for (let i = 1; i < words.length; i++) {
		const w = words[i];
		if (w === "-o" && words[i + 1] === "pipefail") {
			opts.pipefail = true;
			i++;
		} else if (w === "+o" && words[i + 1] === "pipefail") {
			opts.pipefail = false;
			i++;
		} else if (w === "-o" && words[i + 1] === "errexit") {
			opts.errexit = true;
			i++;
		} else if (w === "+o" && words[i + 1] === "errexit") {
			opts.errexit = false;
			i++;
		} else if (/^-[a-zA-Z]+$/.test(w)) {
			if (w.includes("e")) opts.errexit = true;
			if (w.endsWith("o") && words[i + 1] === "pipefail") {
				opts.pipefail = true;
				i++;
			} else if (w.endsWith("o") && words[i + 1] === "errexit") {
				opts.errexit = true;
				i++;
			}
		} else if (/^\+[a-zA-Z]+$/.test(w)) {
			if (w.includes("e")) opts.errexit = false;
		}
	}
}

function isCheckSegment(segment: string): boolean {
	let s = segment.replace(/^[(\s]+|[)\s]+$/g, "").replace(/^\.\//, "");
	for (let prev = ""; prev !== s; ) {
		prev = s;
		s = s.replace(WRAP, "").replace(/^\.\//, "");
	}
	return CHECK.test(s);
}

export function isCheckCommand(command: string): boolean {
	const segments = splitShellSegments(command);
	const opts = { pipefail: false, errexit: false };
	for (let i = 0; i < segments.length; i++) {
		const seg = segments[i];
		updateShellOpts(seg.text, opts);
		if (!isCheckSegment(seg.text)) continue;

		// Verify the check segment's exit status is not masked by a subsequent shell operator.
		let masked = false;
		for (let k = i; k < segments.length; k++) {
			const op = segments[k].afterOp;
			if (op === "") break;
			if (op === "||") {
				masked = true;
				break;
			}
			if (op === "|") {
				if (!opts.pipefail) {
					masked = true;
					break;
				}
				continue;
			}
			if (op === ";" || op === "\n") {
				const hasLaterNonEmpty = segments.slice(k + 1).some((later) => later.text.trim().length > 0);
				if (hasLaterNonEmpty && !opts.errexit) {
					masked = true;
					break;
				}
				break;
			}
			// `&&` preserves a failing exit status; keep checking downstream operators on the same chain.
		}
		if (!masked) return true;
	}
	return false;
}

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
	if (FAILURE_EXIT_MARKER.test(trimmed)) return false;
	if (GATE_RUNNER_FAIL_LINE.test(trimmed)) return false;
	if (GATE_RUNNER_TIMEOUT.test(trimmed)) return false;
	const firstLine = trimmed.split(/\r?\n/, 1)[0]?.trim() ?? "";
	if (GATE_RUNNER_BAD_STATUS.test(firstLine)) return false;
	return true;
}

type CheckKind = "bash" | "gate-runner";

function checkCallKind(b: Entry): CheckKind | undefined {
	if (b.name === "bash") return isCheckCommand(String(b.arguments?.command ?? "")) ? "bash" : undefined;
	if (b.name !== "subagent") return undefined;
	const a = b.arguments ?? {};
	const many = [...(Array.isArray(a.tasks) ? a.tasks : []), ...(Array.isArray(a.chain) ? a.chain : [])];
	return a.agent === "gate-runner" || many.some((t: Entry) => t?.agent === "gate-runner") ? "gate-runner" : undefined;
}

const TEST_FILE_RE = /(?:^|\/)(?:test_[^/]+\.py|[^/]+_test\.[^/]+|[^/]+\.(?:test|spec)\.[^/]+|tests?\/.+\.[^/]+)$/i;
const TEST_SKIP_EXCLUDE_PATH_RE = /(?:^|\/)(?:__snapshots__|fixtures?|testdata)\/|\.snap$/i;
const COMMENT_LINE_RE = /^\s*(?:\/\/|#(?!\[)|\/\*|\*)/;
const UNCONDITIONAL_SKIP_MARKERS: ReadonlyArray<{ label: string; re: RegExp }> = [
	{ label: ".skip(", re: /\b(?:it|test|describe|suite|context|specify)\.skip\s*\(/g },
	{ label: ".only(", re: /\b(?:it|test|describe|suite|context|specify)\.only\s*\(/g },
	{ label: "xit/xtest/xdescribe", re: /\b(?:xit|xtest|xdescribe|fit|fdescribe)\s*\(/g },
	{ label: "@pytest.mark.skip/xfail", re: /@pytest\.mark\.(?:skip|xfail)\b(?!\s*\([^)]*condition)/g },
	{ label: "pytest.skip(", re: /\bpytest\.skip\s*\(/g },
	{ label: "@unittest.skip", re: /@unittest\.skip\b(?!If|Unless)/g },
	{ label: "t.Skip(", re: /\bt\.Skip(?:f|Now)?\s*\(/g },
	{ label: "#[ignore]", re: /#\[ignore\b/g },
	{ label: "@Disabled/@Ignore", re: /@(?:Disabled|Ignore)\b/g },
];

function isTestFilePath(filePath: string): boolean {
	const normalized = filePath.replace(/\\/g, "/");
	return TEST_FILE_RE.test(normalized) && !TEST_SKIP_EXCLUDE_PATH_RE.test(normalized);
}

function countSkipMarkersByLabel(text: string): Map<string, number> {
	const counts = new Map<string, number>();
	for (const line of text.split(/\r?\n/)) {
		if (COMMENT_LINE_RE.test(line)) continue;
		// Skip conditional forms like test.skipIf(...) / pytest.mark.skipif(...)
		if (/\.(?:skipIf|runIf)\s*\(|@pytest\.mark\.skipif\b/i.test(line)) continue;
		for (const { label, re } of UNCONDITIONAL_SKIP_MARKERS) {
			re.lastIndex = 0;
			let count = 0;
			while (re.exec(line) !== null) count++;
			if (count > 0) counts.set(label, (counts.get(label) ?? 0) + count);
		}
	}
	return counts;
}

/** Detect net-added unconditional test-weakening markers in `edit`/`write` calls to test files during this turn. */
export function detectAddedTestSkips(entries: Entry[], start: number): Array<{ file: string; markers: string[] }> {
	const failedCallIds = new Set<string>();
	for (let i = start; i < entries.length; i++) {
		const msg = entries[i]?.message;
		if (msg?.role === "toolResult" && msg.isError === true && typeof msg.toolCallId === "string") {
			failedCallIds.add(msg.toolCallId);
		}
	}
	const addDelta = (target: Map<string, number>, oldText: string, newText: string): void => {
		const oldCounts = countSkipMarkersByLabel(oldText);
		const newCounts = countSkipMarkersByLabel(newText);
		for (const [label, n] of newCounts) {
			const delta = n - (oldCounts.get(label) ?? 0);
			if (delta !== 0) target.set(label, (target.get(label) ?? 0) + delta);
		}
		for (const [label, o] of oldCounts) {
			if (!newCounts.has(label)) target.set(label, (target.get(label) ?? 0) - o);
		}
	};

	const perFile = new Map<string, Map<string, number>>();
	for (let i = start; i < entries.length; i++) {
		for (const b of calls(entries[i])) {
			if (b.name !== "edit" && b.name !== "write") continue;
			if (typeof b.id === "string" && failedCallIds.has(b.id)) continue;
			const file = String(b.arguments?.path ?? b.arguments?.file_path ?? "");
			if (!file || !isTestFilePath(file)) continue;
			const acc = perFile.get(file) ?? new Map<string, number>();
			if (b.name === "edit") {
				const batchEdits = b.arguments?.edits;
				if (Array.isArray(batchEdits)) {
					for (const ed of batchEdits) {
						if (!ed || typeof ed !== "object") continue;
						const rec = ed as Record<string, unknown>;
						addDelta(
							acc,
							String(rec.oldText ?? rec.old_string ?? ""),
							String(rec.newText ?? rec.new_string ?? ""),
						);
					}
				} else {
					addDelta(
						acc,
						String(b.arguments?.oldText ?? b.arguments?.old_string ?? ""),
						String(b.arguments?.newText ?? b.arguments?.new_string ?? ""),
					);
				}
			} else {
				for (const [label, n] of countSkipMarkersByLabel(String(b.arguments?.content ?? ""))) {
					acc.set(label, (acc.get(label) ?? 0) + n);
				}
			}
			perFile.set(file, acc);
		}
	}
	const findings: Array<{ file: string; markers: string[] }> = [];
	for (const [file, counts] of perFile) {
		const markers = [...counts.entries()].filter(([, delta]) => delta > 0).map(([label]) => label);
		if (markers.length > 0) findings.push({ file, markers });
	}
	return findings;
}

export function decideCompletionGate(entries: Entry[]): CompletionDecision {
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
	let bgGateLaunchAt = -1;
	const edited = new Set<string>();
	const pending = new Map<string, { at: number; kind: CheckKind }>();
	for (let i = start; i < entries.length; i++) {
		const e = entries[i];
		if (e.type === "custom" && e.customType === "completion-gate") return { action: "none" }; // already blocked this turn
		for (const b of calls(e)) {
			const file = String(b.arguments?.path ?? b.arguments?.file_path ?? "");
			if ((b.name === "edit" || b.name === "write") && CODE.test(file)) {
				lastEdit = i;
				edited.add(file);
			} else {
				const kind = checkCallKind(b);
				if (kind) pending.set(String(b.id), { at: i, kind });
			}
		}
		if (role(e) === "toolResult") {
			const callInfo = pending.get(String(e.message?.toolCallId));
			if (callInfo && e.message?.isError !== true) {
				const text = textOf(e);
				if (callInfo.kind === "bash") {
					if (!BASH_FAILURE_EXIT_LINE.test(text)) {
						lastPass = Math.max(lastPass, callInfo.at);
					}
				} else if (BG_LAUNCH_STUB.test(text)) {
					bgGateLaunchAt = Math.max(bgGateLaunchAt, callInfo.at);
				} else if (isPassingGateRunnerOutput(text)) {
					lastPass = Math.max(lastPass, callInfo.at);
				}
			}
		}
		if (e.type === "custom_message" && e.customType === "subagent-background") {
			const text = textOf(e);
			const header = BG_HEADER.exec(text);
			let isPassingBg = false;
			if (header) {
				const [, agentName, runState, body] = header;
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
	const addedSkips = detectAddedTestSkips(entries, start);
	if (addedSkips.length > 0) {
		const files = addedSkips.map((item) => item.file).slice(-5);
		const summary = addedSkips.map((item) => `${item.file} (${item.markers.join(", ")})`).join("; ");
		const message =
			`Completion gate: unconditional test-skip/disable marker(s) added this turn (${summary}). ` +
			"Re-enable the skipped tests and re-run verification, or explain explicitly why disabling them is intentional. " +
			"This gate blocks once per turn.";
		return { action: "block", files, message };
	}

	if (lastEdit < 0 || lastPass > lastEdit) return { action: "none" };

	const files = [...edited].slice(-5);
	const message =
		`Completion gate: code was edited this turn (${files.join(", ")}) and no check passed after the last edit. ` +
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
			const decision = decideCompletionGate(ctx.sessionManager.getBranch() as Entry[]);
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
