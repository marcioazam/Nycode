// Item 15 of the headless-lean extension (docs/specs/0002-headless-lean.md): harness.headless.savings, on by default,
// names the common programs missing from PATH, drops two rules lines and refreshes the prompt cache while a tool runs.
// The first part tests the transforms; the second the setting and the scope of the two handlers.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "vitest";
import { SETTINGS_DEFAULTS } from "../../../src/core/settings/settings-defaults.ts";
import { editToolSystemPromptContribution } from "../../../src/core/tools/file-mutation/edit.ts";
import { bashToolSystemPromptContribution } from "../../../src/core/tools/shell/bash.ts";
import { sessionEnvDeltaSlot } from "../../../src/extensions/_shared/hooks/slots.ts";
import ext, { splitCwd } from "../../../src/extensions/headless-lean/index.ts";
import { dropEmptySystemBlocks, parityPrompt, safetyLines } from "../../../src/extensions/headless-lean/parity.ts";
import {
	environmentLine,
	missingProgramsLine,
	SAVINGS_DROPPED_RULES,
	savingsPrompt,
} from "../../../src/extensions/headless-lean/savings.ts";

const PROGRAMS = [
	"python3",
	"python",
	"pip",
	"git",
	"gcc",
	"make",
	"file",
	"xxd",
	"strings",
	"ps",
	"pgrep",
	"pkill",
	"bc",
	"sqlite3",
];
const tmp = () => mkdtempSync(join(tmpdir(), "hlean-savings-"));
/** A directory with an executable stub per name. */
function stubs(names: readonly string[], dir = tmp()): string {
	for (const name of names) writeFileSync(join(dir, name), "#!/bin/sh\n", { mode: 0o755 });
	return dir;
}
const without = (...names: string[]) => PROGRAMS.filter((p) => !names.includes(p));

test("missingProgramsLine lists the programs found in no PATH entry, in a fixed order", () => {
	const dir = stubs(without("xxd", "python3", "file"));
	assert.equal(missingProgramsLine("/", dir), "Not on PATH at start: python3, file, xxd");
	// a program found in a later entry counts as present
	const other = stubs(["xxd"]);
	assert.equal(missingProgramsLine("/", [dir, other].join(delimiter)), "Not on PATH at start: python3, file");
});

test("missingProgramsLine is silent when all are present or there is no PATH", () => {
	assert.equal(missingProgramsLine("/", stubs(PROGRAMS)), undefined);
	assert.equal(missingProgramsLine("/", undefined), undefined);
});

test("a non-executable file and a directory with the name of a program count as missing", () => {
	const dir = stubs(without("git", "make"));
	writeFileSync(join(dir, "git"), "", { mode: 0o644 });
	mkdirSync(join(dir, "make"), { mode: 0o755 });
	assert.equal(missingProgramsLine("/", dir), "Not on PATH at start: git, make");
});

test("empty and relative PATH entries resolve against the cwd, as Bash does", () => {
	const cwd = stubs(without("git"));
	assert.equal(missingProgramsLine(cwd, ""), "Not on PATH at start: git");
	assert.equal(missingProgramsLine(cwd, `${delimiter}/nonexistent`), "Not on PATH at start: git");
	const root = tmp();
	mkdirSync(join(root, "bin"));
	stubs(PROGRAMS, join(root, "bin"));
	assert.equal(missingProgramsLine(root, "bin"), undefined);
	assert.equal(missingProgramsLine(root, "./bin"), undefined);
	assert.equal(missingProgramsLine(root, "nope"), `Not on PATH at start: ${PROGRAMS.join(", ")}`);
});

test("an entry that starts with ~ makes the scan silent: Bash expands it, the scan does not", () => {
	const dir = stubs(without("python3"));
	for (const path of ["~/bin", "~", `${dir}${delimiter}~/bin`, `~${delimiter}${dir}`]) {
		assert.equal(missingProgramsLine("/", path), undefined, path);
	}
	// a ~ inside an entry is an ordinary directory name
	const root = tmp();
	const odd = join(root, "~", "bin");
	mkdirSync(odd, { recursive: true });
	stubs(without("python3"), odd);
	assert.equal(missingProgramsLine("/", odd), "Not on PATH at start: python3");
});

// the real <rules> lines of the two tools plus neighbours
const BASH_RULE = `- ${bashToolSystemPromptContribution.guidelines[0]}`;
const EDIT_RULE = `- ${editToolSystemPromptContribution.guidelines[1]}`;
const RULES = (withDropped: boolean) =>
	[
		"<rules>",
		"- Use bash for file operations like ls, rg, find",
		...(withDropped ? [BASH_RULE] : []),
		"- Use edit for targeted changes. Batch changes to one file in a single call.",
		...(withDropped ? [EDIT_RULE] : []),
		"- Be concise in your responses",
		"</rules>",
	].join("\n");
const HEAD = "You are a coding assistant running inside Nycode.";
const CC = { type: "ephemeral" };
const CWD = "<cwd>\n/w\n</cwd>";
const REPO = `<project_instructions path="/work/AGENTS.md">\n# Repo rules\n\n${RULES(true)}\n</project_instructions>`;
const CONTEXT = `<project_context>\nProject-specific instructions and guidelines:\n\n${REPO}\n</project_context>`;
const LINE = "Not on PATH at start: python3, file";
type Sys = { system: Array<{ type: string; text: string; cache_control?: unknown }> };
const texts = (p: unknown) => (p as Sys).system.map((b) => b.text);
// the shape splitCwd leaves: cached blocks, then the unmarked cwd block
const split = () => ({
	system: [
		{ type: "text", text: `${HEAD}\n\n${RULES(true)}\n\n${CONTEXT}`, cache_control: { ...CC } },
		{ type: "text", text: CWD },
	],
});

test("the two lines and the program line change only the real rules and the uncached cwd block", () => {
	const out = savingsPrompt(split(), LINE);
	assert.deepEqual(texts(out), [`${HEAD}\n\n${RULES(false)}\n\n${CONTEXT}`, `${CWD}\n\n${LINE}`]);
	assert.deepEqual(
		(out as Sys).system.map((b) => b.cache_control),
		[CC, undefined],
	);
});

test("the two literals are the guidelines of the bash and edit tools", () => {
	assert.deepEqual([...SAVINGS_DROPPED_RULES], [BASH_RULE, EDIT_RULE]);
});

test("without a line only the rules go; without an uncached cwd block nothing is added", () => {
	assert.deepEqual(texts(savingsPrompt(split(), undefined)), [`${HEAD}\n\n${RULES(false)}\n\n${CONTEXT}`, CWD]);
	const cached = { system: [{ type: "text", text: CWD, cache_control: { ...CC } }] };
	assert.equal(savingsPrompt(cached, LINE), undefined);
	// the last uncached cwd block takes the line
	const two = {
		system: [
			{ type: "text", text: CWD },
			{ type: "text", text: "x" },
			{ type: "text", text: CWD },
		],
	};
	assert.deepEqual(texts(savingsPrompt(two, LINE)), [CWD, "x", `${CWD}\n\n${LINE}`]);
});

test("a rules copy inside <project_context> stays", () => {
	const text = `${RULES(false)}\n\n${CONTEXT}`;
	assert.equal(savingsPrompt({ system: [{ type: "text", text }] }, undefined), undefined);
	const out = texts(savingsPrompt({ system: [{ type: "text", text: `${RULES(true)}\n\n${CONTEXT}` }] }, undefined));
	assert.deepEqual(out, [text]);
});

test("savingsPrompt builds new blocks: the input blocks are not mutated", () => {
	const payload = split();
	const blocks = payload.system;
	const before = blocks.map((b) => b.text);
	savingsPrompt(payload, LINE);
	assert.notEqual(payload.system, blocks);
	assert.deepEqual(
		blocks.map((b) => b.text),
		before,
	);
});

test("savingsPrompt has nothing to do: undefined", () => {
	assert.equal(
		savingsPrompt({ system: [{ type: "text", text: `${HEAD}\n\n${RULES(false)}` }] }, undefined),
		undefined,
	);
	assert.equal(savingsPrompt({ messages: [] }, LINE), undefined);
	assert.equal(savingsPrompt({ system: "text" }, LINE), undefined);
	assert.equal(savingsPrompt(null, LINE), undefined);
});

type Handler = (event: unknown, ctx: unknown) => unknown;
type Ctx = { hasUI: boolean; api?: string };
const ENV_KEYS = [
	"NYCODE_HEADLESS_SAVINGS",
	"NYCODE_HEADLESS_PARITY",
	"NYCODE_SUBAGENT_DEPTH",
	"NYCODE_FORK_SNAPSHOT",
	"NYCODE_HEADLESS_FLOOR",
	"NYCODE_HEADLESS_TRIM",
	"NYCODE_HEADLESS_LEAN",
	"NYCODE_HEADLESS_TOOLS",
	"NYCODE_SUBAGENT",
	"BASH_ENV",
];
const BUILTIN_BASH = [{ name: "bash", sourceInfo: { source: "builtin" } }];
const fakeApi = (active: string[], getAllTools: () => unknown = () => BUILTIN_BASH) => ({
	getActiveTools: () => active,
	getAllTools,
});
const restoreEnv = (saved: NodeJS.ProcessEnv) => {
	for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
	Object.assign(process.env, saved);
};
/** An agent dir holding `settings` and the variables of `env` for the duration of `fn`. */
function inAgentDir<T>(env: Record<string, string | undefined>, settings: Record<string, unknown>, fn: () => T): T {
	const saved = { ...process.env };
	for (const k of ENV_KEYS) delete process.env[k];
	for (const k of Object.keys(process.env)) if (k.startsWith("BASH_FUNC_")) delete process.env[k];
	const dir = tmp();
	process.env.NYCODE_CODING_AGENT_DIR = dir;
	writeFileSync(join(dir, "settings.json"), JSON.stringify(settings));
	for (const [k, v] of Object.entries(env)) if (v !== undefined) process.env[k] = v;
	try {
		return fn();
	} finally {
		restoreEnv(saved);
	}
}
const lineCtx = (cwd = tmp()) => ({ cwd, isProjectTrusted: () => false }) as never;
const PATH_WITH_GAPS = stubs(without("python3", "file"));
const environment = (
	settings: Record<string, unknown>,
	env: Record<string, string | undefined> = {},
	api = fakeApi(["bash"]),
) => inAgentDir({ PATH: PATH_WITH_GAPS, ...env }, settings, () => environmentLine(api as never, lineCtx()));

test("environmentLine speaks for the default prefix, an empty prefix and another plain export", () => {
	assert.equal(environment({}), LINE);
	assert.equal(environment({ shellCommandPrefix: SETTINGS_DEFAULTS.shellCommandPrefix }), LINE);
	assert.equal(environment({ shellCommandPrefix: "" }), LINE);
	assert.equal(environment({ shellCommandPrefix: "export FOO=bar LANG=C.UTF-8" }), LINE);
});

test("environmentLine is silent when the scan would not prove what bash sees", () => {
	const silent = (what: string, line: string | undefined) => assert.equal(line, undefined, what);
	silent("shellPath", environment({ shellPath: "/bin/zsh" }));
	silent("source", environment({ shellCommandPrefix: "source x" }));
	silent("PATH export", environment({ shellCommandPrefix: "export PATH=/x" }));
	silent("PATH export after another", environment({ shellCommandPrefix: "export A=1 PATH=/x" }));
	silent("second command", environment({ shellCommandPrefix: "export A=1; ./setup" }));
	silent("BASH_ENV", environment({}, { BASH_ENV: "/etc/profile" }));
	silent(
		"bash replaced",
		environment(
			{},
			{},
			fakeApi(["bash"], () => [{ name: "bash", sourceInfo: { source: "ext" } }]),
		),
	);
	silent(
		"bash not declared",
		environment(
			{},
			{},
			fakeApi(["bash"], () => []),
		),
	);
});

test("an exported Bash function named like one of the programs silences the line; an unrelated one does not", () => {
	assert.equal(environment({}, { "BASH_FUNC_git%%": "() { :; }" }), undefined);
	assert.equal(environment({}, { "BASH_FUNC_xxd%%": "() { :; }" }), undefined);
	// Fedora and RHEL login shells export this one
	assert.equal(environment({}, { "BASH_FUNC_which%%": "() { :; }" }), LINE);
});

test("environmentLine does not look at the tool registry when bash is inactive", () => {
	let called = false;
	const api = fakeApi(["read"], () => {
		called = true;
		return BUILTIN_BASH;
	});
	assert.equal(environment({}, {}, api), undefined);
	assert.equal(called, false);
});

test("a PATH set by a session hook is the one scanned", () => {
	const hooked = stubs(PROGRAMS);
	sessionEnvDeltaSlot.set(new Map([["PATH", hooked]]));
	try {
		assert.equal(environment({}), undefined);
		sessionEnvDeltaSlot.set(new Map([["PATH", stubs(without("bc"))]]));
		assert.equal(environment({}), "Not on PATH at start: bc");
	} finally {
		sessionEnvDeltaSlot.set(undefined);
	}
});

const SAFETY = safetyLines();
const NO_FLOOR_TRIM = { NYCODE_HEADLESS_FLOOR: "0", NYCODE_HEADLESS_TRIM: "0" };
const input = () => ({
	model: "m",
	system: [
		{ type: "text", text: `${HEAD}\n\n${RULES(true)}\n\n`, cache_control: { ...CC } },
		{ type: "text", text: `${CONTEXT}\n\n${CWD}`, cache_control: { ...CC } },
	],
	tools: [{ name: "bash", input_schema: { properties: {} } }],
});
/** What the request handler produced before item 15, built from the item 10 transforms. */
function today(): string {
	const p = input();
	parityPrompt(p, SAFETY);
	splitCwd(p);
	dropEmptySystemBlocks(p);
	return JSON.stringify(p);
}
/** Loads the extension and runs `fn` with its handlers, in a hermetic agent dir. */
function session<T>(
	env: Record<string, string | undefined>,
	settings: Record<string, unknown>,
	fn: (handlers: Record<string, Handler>) => T,
): T {
	return inAgentDir({ ...NO_FLOOR_TRIM, PATH: PATH_WITH_GAPS, ...env }, settings, () => {
		const handlers: Record<string, Handler> = {};
		ext({ on: (name: string, h: Handler) => (handlers[name] = h), ...fakeApi(["bash"]) } as never);
		return fn(handlers);
	});
}
const eventCtx = (ctx: Ctx) => ({
	hasUI: ctx.hasUI,
	model: { api: ctx.api ?? "anthropic-messages" },
	cwd: tmp(),
	isProjectTrusted: () => false,
});
const request = (
	env: Record<string, string | undefined>,
	ctx: Ctx,
	settings: Record<string, unknown> = {},
	payload: unknown = input(),
) => JSON.stringify(session(env, settings, (h) => h.before_provider_request?.({ payload }, eventCtx(ctx)) ?? payload));
const savingsFile = (savings: boolean) => ({ harness: { headless: { savings } } });

const outTexts = (json: string) => texts(JSON.parse(json));
const ON = [`${HEAD}\n\n${RULES(false)}\n\n`, CONTEXT, `${CWD}\n\n${LINE}`];

test("savings is on by default in a top-level headless Anthropic session; the cached blocks keep their marker", () => {
	const out = request({}, { hasUI: false });
	assert.deepEqual(outTexts(out), ON);
	assert.deepEqual(
		(JSON.parse(out) as Sys).system.map((b) => b.cache_control),
		[CC, CC, undefined],
	);
});

test("savings off, by the setting or by NYCODE_HEADLESS_SAVINGS, sends the request as before item 15", () => {
	for (const [env, settings] of [
		[{ NYCODE_HEADLESS_SAVINGS: "0" }, {}],
		[{ NYCODE_HEADLESS_SAVINGS: "false" }, {}],
		[{}, savingsFile(false)],
		[{ NYCODE_HEADLESS_SAVINGS: "0" }, savingsFile(true)],
		[{ NYCODE_HEADLESS_SAVINGS: "maybe" }, savingsFile(false)],
	] as const) {
		assert.equal(request(env, { hasUI: false }, settings), today(), JSON.stringify([env, settings]));
	}
	assert.ok(today().includes(BASH_RULE) && today().includes(EDIT_RULE));
});

test("NYCODE_HEADLESS_SAVINGS=1 beats savings: false in the file; an invalid value falls back to the file", () => {
	assert.deepEqual(outTexts(request({ NYCODE_HEADLESS_SAVINGS: "1" }, { hasUI: false }, savingsFile(false))), ON);
	assert.deepEqual(outTexts(request({ NYCODE_HEADLESS_SAVINGS: "maybe" }, { hasUI: false }, savingsFile(true))), ON);
});

test("outside the scope of item 10 the request is the one it was with savings off, byte by byte", () => {
	const cases: Array<[Record<string, string | undefined>, Ctx, Record<string, unknown>]> = [
		[{ NYCODE_HEADLESS_PARITY: "0" }, { hasUI: false }, {}],
		[{}, { hasUI: false }, { harness: { headless: { parity: false } } }],
		[{}, { hasUI: true }, {}],
		[{ NYCODE_SUBAGENT_DEPTH: "1" }, { hasUI: false }, {}],
		[{ NYCODE_SUBAGENT: "1" }, { hasUI: false }, {}],
		[{ NYCODE_FORK_SNAPSHOT: "1" }, { hasUI: false }, {}],
		[{}, { hasUI: false, api: "openai-completions" }, {}],
	];
	for (const [env, ctx, settings] of cases) {
		const off = request({ ...env, NYCODE_HEADLESS_SAVINGS: "0" }, ctx, settings);
		assert.equal(request(env, ctx, settings), off, JSON.stringify([env, ctx, settings]));
		assert.ok(!off.includes("Not on PATH"));
	}
});

test("the line is computed once: a program that shows up between two requests does not change it", () => {
	const dir = stubs(without("python3", "file"));
	const [first, second] = session({ PATH: dir }, {}, (h) => {
		const send = () => {
			const payload = input();
			return JSON.stringify(h.before_provider_request?.({ payload }, eventCtx({ hasUI: false })) ?? payload);
		};
		const a = send();
		stubs(["python3"], dir);
		return [a, send()];
	});
	assert.deepEqual(outTexts(first ?? ""), ON);
	assert.equal(second, first);
});

test("a request with every program present gets no line, and still loses the two rules", () => {
	const out = outTexts(request({ PATH: stubs(PROGRAMS) }, { hasUI: false }));
	assert.deepEqual(out, [`${HEAD}\n\n${RULES(false)}\n\n`, CONTEXT, CWD]);
});

const STOP = { action: "stop", continuationProbability: 1, missCost: 0.2, warmCost: 0.1 };
const decide = (
	env: Record<string, string | undefined>,
	ctx: Ctx,
	event: Record<string, unknown> = {},
	settings: Record<string, unknown> = {},
) =>
	session(env, settings, (h) =>
		h.cache_warming_decision?.({ type: "cache_warming_decision", ...STOP, ...event }, eventCtx(ctx)),
	);

test("a stopped refresh becomes a warm one while a tool runs and a miss costs more than the refresh", () => {
	assert.deepEqual(decide({}, { hasUI: false }), { action: "warm" });
});

test("the refresh keeps Nycode's decision when the stop is not certain to be wrong", () => {
	const kept = (event: Record<string, unknown>) => assert.equal(decide({}, { hasUI: false }, event), undefined);
	kept({ continuationProbability: 0.3 });
	kept({ warmCost: 0.2 });
	kept({ warmCost: 0.3 });
	kept({ missCost: 0, warmCost: 0 });
	kept({ action: "warm" });
});

test("the refresh override is limited to the scope of item 10 and to savings on", () => {
	const kept = (env: Record<string, string | undefined>, ctx: Ctx, settings: Record<string, unknown> = {}) =>
		assert.equal(decide(env, ctx, {}, settings), undefined, JSON.stringify([env, ctx, settings]));
	kept({}, { hasUI: true });
	kept({ NYCODE_SUBAGENT_DEPTH: "1" }, { hasUI: false });
	kept({ NYCODE_SUBAGENT: "1" }, { hasUI: false });
	kept({ NYCODE_FORK_SNAPSHOT: "1" }, { hasUI: false });
	kept({ NYCODE_HEADLESS_SAVINGS: "0" }, { hasUI: false });
	kept({}, { hasUI: false }, savingsFile(false));
	kept({ NYCODE_HEADLESS_PARITY: "0" }, { hasUI: false });
	kept({}, { hasUI: false, api: "openai-completions" });
});
