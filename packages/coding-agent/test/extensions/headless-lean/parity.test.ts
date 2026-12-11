// Goal 2026-12-11 H11 toggle: NYCODE_HEADLESS_PARITY=1 removes the prompt text Pi 1.8.0 does not send.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "vitest";
import ext, { dropEmptySystemBlocks, parityPrompt } from "../../../src/extensions/headless-lean/index.ts";

const CC = { type: "ephemeral" };
const SCOPE =
	"- Keep to the scope of the request: make the smallest sufficient change and stop once its acceptance criteria are met";
const AMBIGUOUS =
	"- When the task is ambiguous, read the repository's requirements and instructions before deciding what to build";
const rules = (withDropped: boolean) =>
	[
		"<rules>",
		"- Use bash for file operations like ls, rg, find",
		"- Use write only for new files or complete rewrites.",
		...(withDropped ? [SCOPE, AMBIGUOUS] : []),
		"- Be concise in your responses",
		"- Show file paths clearly when working with files",
		"</rules>",
	].join("\n");
const HEAD =
	"You are a coding assistant running inside Nycode, a coding agent harness.\n\n<tools>\n- read: Read file contents\n</tools>";
const CONTRACT = `<project_instructions path="/r/contract.md">\n# Working contract (Nycode, headless)\n\n- Act by default.\n\n- Never expose secrets.\n</project_instructions>`;
const REPO = `<project_instructions path="/work/AGENTS.md">\n# Repo rules\n\n- Run the tests.\n</project_instructions>`;
const context = (...entries: string[]) =>
	`<project_context>\nProject-specific instructions and guidelines:\n\n${entries.join("\n\n")}\n</project_context>`;
const CWD = "<cwd>\n/w\n</cwd>";
const MCP = "<mcp_servers>\nMCP servers whose tools are not declared to you.\n- a\n</mcp_servers>";
const PONYTAIL = "<ponytail>\nPONYTAIL MODE ACTIVE\n\n## Levels\n\n| full |\n</ponytail>";
const HEADLESS = "<headless>\nNobody can reply in this run.\n\nSecond paragraph.\n</headless>";
// the real order: static block, then project_context, cwd (still inside the cached block) and the custom sections
const raw = (ctx: string) => ({
	model: "m",
	system: [
		{ type: "text", text: `${HEAD}\n\n${rules(true)}\n\n`, cache_control: { ...CC } },
		{ type: "text", text: [ctx, CWD, MCP, PONYTAIL, HEADLESS].join("\n\n"), cache_control: { ...CC } },
	],
	tools: [{ name: "bash", input_schema: { properties: {} } }],
});
type Sys = { system: Array<{ type: string; text: string; cache_control?: unknown }> };
const texts = (p: unknown) => (p as Sys).system.map((b) => b.text);

test("parityPrompt removes exactly the five items; the repository context file stays", () => {
	const out = parityPrompt(raw(context(CONTRACT, REPO)));
	assert.deepEqual(texts(out), [`${HEAD}\n\n${rules(false)}\n\n`, [context(REPO), CWD].join("\n\n")]);
	assert.deepEqual(
		(out as Sys).system.map((b) => b.cache_control),
		[CC, CC],
	);
	assert.deepEqual((out as { tools: unknown }).tools, [{ name: "bash", input_schema: { properties: {} } }]);
});

test("parityPrompt drops project_context when the contract was its only entry, and the repo entry before it too", () => {
	assert.deepEqual(texts(parityPrompt(raw(context(CONTRACT)))), [`${HEAD}\n\n${rules(false)}\n\n`, CWD]);
	assert.deepEqual(texts(parityPrompt(raw(context(REPO, CONTRACT)))), [
		`${HEAD}\n\n${rules(false)}\n\n`,
		[context(REPO), CWD].join("\n\n"),
	]);
});

test("parityPrompt leaves a payload with nothing to remove, or the wrong shape, untouched", () => {
	const clean = { system: [{ type: "text", text: `${HEAD}\n\n${rules(false)}\n\n${context(REPO)}` }] };
	assert.equal(parityPrompt(clean), undefined);
	assert.equal(parityPrompt({ messages: [] }), undefined);
	assert.equal(parityPrompt({ system: "text" }), undefined);
	assert.equal(parityPrompt(null), undefined);
	// a near miss of a dropped rule stays
	const near = { system: [{ type: "text", text: `<rules>\n${SCOPE} and more\n</rules>` }] };
	assert.equal(parityPrompt(near), undefined);
});

test("parityPrompt builds new blocks: the input blocks are not mutated", () => {
	const payload = raw(context(CONTRACT, REPO));
	const blocks = payload.system;
	const before = blocks.map((b) => b.text);
	parityPrompt(payload);
	assert.notEqual(payload.system, blocks);
	assert.deepEqual(
		blocks.map((b) => b.text),
		before,
	);
});

test("dropEmptySystemBlocks drops an emptied block and hands its marker to the previous unmarked block", () => {
	const marked = {
		system: [
			{ type: "text", text: "a", cache_control: CC },
			{ type: "text", text: "" },
		],
	};
	assert.deepEqual((dropEmptySystemBlocks(marked) as Sys).system, [{ type: "text", text: "a", cache_control: CC }]);
	const moved = {
		system: [
			{ type: "text", text: "a" },
			{ type: "text", text: "\n\n", cache_control: CC },
			{ type: "text", text: "c" },
		],
	};
	assert.deepEqual((dropEmptySystemBlocks(moved) as Sys).system, [
		{ type: "text", text: "a", cache_control: CC },
		{ type: "text", text: "c" },
	]);
	assert.equal(dropEmptySystemBlocks({ system: [{ type: "text", text: "a" }] }), undefined);
});

type Handler = (event: unknown, ctx: unknown) => unknown;
function hook(env: Record<string, string | undefined>, ctx: { hasUI: boolean }, payload: unknown) {
	const saved = { ...process.env };
	for (const k of ["NYCODE_HEADLESS_PARITY", "NYCODE_SUBAGENT_DEPTH", "NYCODE_HEADLESS_FLOOR", "NYCODE_HEADLESS_TRIM"])
		delete process.env[k];
	process.env.NYCODE_CODING_AGENT_DIR = mkdtempSync(join(tmpdir(), "hlean-parity-"));
	for (const [k, v] of Object.entries(env)) if (v !== undefined) process.env[k] = v;
	const handlers: Record<string, Handler> = {};
	try {
		ext({ on: (name: string, h: Handler) => (handlers[name] = h) } as never);
		const handler = handlers.before_provider_request;
		if (!handler) throw new Error("missing before_provider_request");
		return handler({ payload }, { ...ctx, model: { api: "anthropic-messages" } }) ?? payload;
	} finally {
		for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
		Object.assign(process.env, saved);
	}
}

test("before_provider_request applies parity only with the toggle, no UI and depth 0", () => {
	const off = (env: Record<string, string | undefined>, hasUI: boolean) => {
		const out = hook(
			{ NYCODE_HEADLESS_FLOOR: "0", NYCODE_HEADLESS_TRIM: "0", ...env },
			{ hasUI },
			raw(context(CONTRACT, REPO)),
		);
		return (out as Sys).system.map((b) => b.text).join("\n");
	};
	for (const [env, hasUI] of [
		[{}, false],
		[{ NYCODE_HEADLESS_PARITY: "0" }, false],
		[{ NYCODE_HEADLESS_PARITY: "1" }, true],
		[{ NYCODE_HEADLESS_PARITY: "1", NYCODE_SUBAGENT_DEPTH: "1" }, false],
	] as const) {
		const all = off(env, hasUI);
		assert.ok(
			all.includes("# Working contract (Nycode, headless)") && all.includes("<ponytail>"),
			JSON.stringify(env),
		);
		assert.ok(all.includes(SCOPE));
	}
	for (const depth of [undefined, "0"]) {
		const all = off({ NYCODE_HEADLESS_PARITY: "1", NYCODE_SUBAGENT_DEPTH: depth }, false);
		assert.ok(!/Working contract|<ponytail>|<headless>|<mcp_servers>/.test(all) && !all.includes(SCOPE));
		assert.ok(all.includes("# Repo rules"));
	}
});

test("before_provider_request: contract-only context leaves cwd as the last, unmarked block and no empty block", () => {
	const out = hook({ NYCODE_HEADLESS_PARITY: "1" }, { hasUI: false }, raw(context(CONTRACT))) as Sys;
	assert.deepEqual(
		out.system.map((b) => [b.text.length > 0, b.cache_control]),
		[
			[true, CC],
			[true, undefined],
		],
	);
	assert.equal(out.system.at(-1)?.text, CWD);
});
