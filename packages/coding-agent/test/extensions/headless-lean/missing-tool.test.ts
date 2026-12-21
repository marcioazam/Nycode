// Item 11 of the headless-lean extension (docs/specs/0002-headless-lean.md): a note when the request names an
// inactive tool between backticks, in a run without UI.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "vitest";
import ext from "../../../src/extensions/headless-lean/index.ts";
import { missingToolNotice } from "../../../src/extensions/headless-lean/missing-tool.ts";

const RUN = new Set(["run"]);
const ONE =
	"The request names `run`, which is not available in this non-interactive session. Do not stop or skip that step because of it: do it with the tools you have (for example, run a command in the foreground with `bash` and use its output where the request expected that tool's result).";
const TWO =
	"The request names `run`, `todo`, which are not available in this non-interactive session. Do not stop or skip those steps because of it: do it with the tools you have (for example, run a command in the foreground with `bash` and use its output where the request expected that tool's result).";

test("one inactive name gives the exact text", () => {
	assert.equal(missingToolNotice("start it with the `run` tool", RUN), ONE);
});

test("two inactive names give the plural text, in order of first appearance", () => {
	assert.equal(missingToolNotice("`run` first, then `todo`", new Set(["todo", "run"])), TWO);
});

test("`run wait` and `run tail` forms give run; `python3 x.py` gives python3, which is not a tool", () => {
	assert.equal(missingToolNotice("use `run wait` then `run tail` and `python3 x.py`", RUN), ONE);
});

test("a repeated name appears once", () => {
	assert.equal(missingToolNotice("`run`, `run wait`, `run`", RUN), ONE);
});

test("a backticked active tool, a bare word and a backticked non-tool give nothing", () => {
	assert.equal(missingToolNotice("use `bash`", RUN), undefined);
	assert.equal(missingToolNotice("run it in the background", RUN), undefined);
	assert.equal(missingToolNotice("see `checksum` and `Run`", RUN), undefined);
	assert.equal(missingToolNotice("use `run", RUN), undefined);
});

type Handler = (event: unknown, ctx: unknown) => unknown;
const KEYS = [
	"NYCODE_HEADLESS_LEAN",
	"NYCODE_HEADLESS_FLOOR",
	"NYCODE_HEADLESS_PARITY",
	"NYCODE_HEADLESS_TOOLS",
	"NYCODE_HEADLESS_TRIM",
	"NYCODE_HEADLESS_MISSING_TOOL",
	"NYCODE_SUBAGENT",
	"NYCODE_SUBAGENT_DEPTH",
	"NYCODE_FORK_SNAPSHOT",
	"NYCODE_CODING_AGENT_DIR",
];
let saved: NodeJS.ProcessEnv;
beforeEach(() => {
	saved = { ...process.env };
	for (const k of KEYS) delete process.env[k];
	process.env.NYCODE_CODING_AGENT_DIR = mkdtempSync(join(tmpdir(), "hlean-mt-"));
});
afterEach(() => {
	rmSync(process.env.NYCODE_CODING_AGENT_DIR as string, { recursive: true, force: true });
	for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
	Object.assign(process.env, saved);
});

/** The before_agent_start handler after a headless session_start: `run` (item 7) and `todo` (item 8) are cut, `ls` was
 * never active. */
function beforeStart(): Handler {
	const handlers = new Map<string, Handler>();
	let active = ["read", "bash", "run", "todo"];
	ext({
		on: (name: string, h: Handler) => void handlers.set(name, h),
		getAllTools: () => ["read", "bash", "run", "todo", "ls"].map((name) => ({ name })),
		getActiveTools: () => active,
		setActiveTools: (next: string[]) => {
			active = next;
		},
	} as never);
	handlers.get("session_start")?.({}, { hasUI: false });
	const handler = handlers.get("before_agent_start");
	assert.ok(handler);
	return handler;
}
const userEvent = (prompt: string, extra: Record<string, unknown> = {}) => ({
	messageType: "user",
	prompt,
	systemPrompt: "base",
	...extra,
});
const PROMPT = "Start `python3 x.py` with the `run` tool";
const MESSAGE = { customType: "headless-missing-tool", content: ONE, display: false };

test("handler: without UI an inactive cited tool is returned as a hidden message, with the systemPrompt kept", () => {
	const out = beforeStart()(userEvent(PROMPT), { hasUI: false }) as Record<string, unknown>;
	assert.equal(out.message && typeof out.message, "object");
	assert.deepEqual(out.message, MESSAGE);
	assert.match(out.systemPrompt as string, /^base\n\n<headless>/);
});

test("handler: with the headless section already present only the message is returned", () => {
	const ev = userEvent(PROMPT, { systemPrompt: "base\n<headless>x</headless>" });
	assert.deepEqual(beforeStart()(ev, { hasUI: false }), { message: MESSAGE });
});

test("handler: nothing for a prompt without an inactive cited tool (the systemPrompt path is unchanged)", () => {
	const out = beforeStart()(userEvent("use `bash`"), { hasUI: false }) as Record<string, unknown>;
	assert.deepEqual(Object.keys(out), ["systemPrompt"]);
});

test("handler: nothing for a registered tool the headless cut did not deactivate (`ls` works through bash)", () => {
	const out = beforeStart()(userEvent("Run `ls -la` first"), { hasUI: false }) as Record<string, unknown>;
	assert.deepEqual(Object.keys(out), ["systemPrompt"]);
});

test("handler: nothing with UI", () => {
	assert.equal(beforeStart()(userEvent(PROMPT), { hasUI: true }), undefined);
});

test("handler: NYCODE_HEADLESS_MISSING_TOOL=0 turns it off", () => {
	process.env.NYCODE_HEADLESS_MISSING_TOOL = "0";
	const out = beforeStart()(userEvent(PROMPT), { hasUI: false }) as Record<string, unknown>;
	assert.equal("message" in out, false);
});

test("handler: nothing for messageType custom", () => {
	const ev = { messageType: "custom", message: {}, systemPrompt: "base" };
	const out = beforeStart()(ev, { hasUI: false }) as Record<string, unknown>;
	assert.equal("message" in out, false);
});

test("handler: nothing with NYCODE_FORK_SNAPSHOT=1", () => {
	process.env.NYCODE_FORK_SNAPSHOT = "1";
	assert.equal(beforeStart()(userEvent(PROMPT), { hasUI: false }), undefined);
});
