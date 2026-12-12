// H22 (goal 2026-12-11 round 3, experiment branch only): NYCODE_HEADLESS_BASH_NO_DEFAULT_TIMEOUT=1 removes the bash
// default timeout and rewrites the request's `timeout` description, in a top-level headless run only.
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type BashOperations, createBashToolDefinition } from "../../../src/core/tools/shell/bash.ts";
import { DEFAULT_TIMEOUT_S, MAX_TIMEOUT_S } from "../../../src/core/tools/shell/bash-timeout.ts";
import { createPowerShellToolDefinition } from "../../../src/core/tools/shell/powershell.ts";
import ext from "../../../src/extensions/headless-lean/index.ts";
import {
	NO_DEFAULT_TIMEOUT_DESCRIPTION,
	noDefaultTimeoutActive,
	rewriteTimeoutDescription,
} from "../../../src/extensions/headless-lean/no-default-timeout.ts";

const TOGGLE = "NYCODE_HEADLESS_BASH_NO_DEFAULT_TIMEOUT";
const OLD_DESCRIPTION =
	"Timeout in seconds (default 120s / max 600s in interactive mode; default 600s / max 1800s in headless/subagent mode)";

afterEach(() => vi.unstubAllEnvs());

/** A clean top-level environment: no toggle, no subagent, no fork snapshot. */
function stubTopLevel(toggle: string | undefined) {
	vi.stubEnv("NYCODE_SUBAGENT_DEPTH", undefined);
	vi.stubEnv("NYCODE_SUBAGENT", undefined);
	vi.stubEnv("NYCODE_FORK_SNAPSHOT", undefined);
	vi.stubEnv(TOGGLE, toggle);
}

const ctxOf = (hasUI: boolean) =>
	({
		hasUI,
		cwd: tmpdir(),
		sessionManager: { getSessionId: () => "s1", getSessionFile: () => undefined },
	}) as never;

function recordingOps(seen: { command?: string; timeout?: number | undefined; called: boolean }): BashOperations {
	return {
		exec: async (command, _cwd, { timeout }) => {
			seen.called = true;
			seen.command = command;
			seen.timeout = timeout;
			return { exitCode: 0 };
		},
	};
}

async function handed(
	make: typeof createBashToolDefinition,
	params: { command: string; timeout?: number },
	ctx: unknown,
	backgroundOnTimeout = false,
) {
	const seen: { command?: string; timeout?: number | undefined; called: boolean } = { called: false };
	const tool = make(tmpdir(), { operations: recordingOps(seen), backgroundOnTimeout });
	await tool.execute("c1", params, undefined, undefined, ctx as never);
	return seen;
}

describe("noDefaultTimeoutActive", () => {
	const env = (extra: Record<string, string>) => ({ [TOGGLE]: "1", ...extra });
	it("is on only for the toggle set to 1 at top level without UI", () => {
		expect(noDefaultTimeoutActive(false, env({}))).toBe(true);
		expect(noDefaultTimeoutActive(false, env({ NYCODE_SUBAGENT_DEPTH: "0" }))).toBe(true);
		expect(noDefaultTimeoutActive(false, {})).toBe(false);
		expect(noDefaultTimeoutActive(false, { [TOGGLE]: "0" })).toBe(false);
		expect(noDefaultTimeoutActive(false, { [TOGGLE]: "true" })).toBe(false);
		expect(noDefaultTimeoutActive(true, env({}))).toBe(false);
		expect(noDefaultTimeoutActive(false, env({ NYCODE_SUBAGENT_DEPTH: "1" }))).toBe(false);
		expect(noDefaultTimeoutActive(false, env({ NYCODE_SUBAGENT: "1" }))).toBe(false);
		expect(noDefaultTimeoutActive(false, env({ NYCODE_FORK_SNAPSHOT: "1" }))).toBe(false);
	});
});

describe("bash tool with the toggle", () => {
	it("off (unset): a call without timeout still gets 600 s", async () => {
		stubTopLevel(undefined);
		const seen = await handed(createBashToolDefinition, { command: "ls" }, ctxOf(false));
		expect(seen.timeout).toBe(DEFAULT_TIMEOUT_S);
	});

	it("off (any other value): a call without timeout still gets 600 s", async () => {
		stubTopLevel("true");
		expect((await handed(createBashToolDefinition, { command: "ls" }, ctxOf(false))).timeout).toBe(DEFAULT_TIMEOUT_S);
	});

	it("on at top level: a call without timeout reaches the backend with none, command untouched", async () => {
		stubTopLevel("1");
		const seen = await handed(createBashToolDefinition, { command: "make" }, ctxOf(false));
		expect(seen).toEqual({ called: true, command: "make", timeout: undefined });
	});

	it("on at top level: no background wrapper either, even with the background-on-timeout option", async () => {
		stubTopLevel("1");
		const seen = await handed(createBashToolDefinition, { command: "make" }, ctxOf(false), true);
		expect(seen).toEqual({ called: true, command: "make", timeout: undefined });
		const direct = await handed(createBashToolDefinition, { command: "make" }, undefined, true);
		expect(direct.command).toMatch(/__nycodebg_p/); // a direct caller (no context) is not a headless-run call
	});

	it("on at top level: a given timeout keeps today's handling, cap included", async () => {
		stubTopLevel("1");
		expect((await handed(createBashToolDefinition, { command: "x", timeout: 30 }, ctxOf(false))).timeout).toBe(30);
		expect((await handed(createBashToolDefinition, { command: "x", timeout: 9000 }, ctxOf(false))).timeout).toBe(
			MAX_TIMEOUT_S,
		);
		expect((await handed(createBashToolDefinition, { command: "x", timeout: 0 }, ctxOf(false))).timeout).toBe(
			DEFAULT_TIMEOUT_S,
		);
	});

	it("on, but in a UI session, at depth 1 or in a fork child: unchanged", async () => {
		stubTopLevel("1");
		expect((await handed(createBashToolDefinition, { command: "x" }, ctxOf(true))).timeout).toBe(DEFAULT_TIMEOUT_S);
		vi.stubEnv("NYCODE_SUBAGENT_DEPTH", "1");
		expect((await handed(createBashToolDefinition, { command: "x" }, ctxOf(false))).timeout).toBe(DEFAULT_TIMEOUT_S);
		vi.stubEnv("NYCODE_SUBAGENT_DEPTH", undefined);
		vi.stubEnv("NYCODE_FORK_SNAPSHOT", "1");
		expect((await handed(createBashToolDefinition, { command: "x" }, ctxOf(false))).timeout).toBe(DEFAULT_TIMEOUT_S);
	});

	it("on: powershell is untouched", async () => {
		stubTopLevel("1");
		const seen = await handed(createPowerShellToolDefinition, { command: "Get-Process" }, ctxOf(false));
		expect(seen.timeout).toBe(DEFAULT_TIMEOUT_S);
	});

	// Real process: a tiny injected default (0.2 s) kills a 0.8 s command when off and lets it finish when on.
	it("real process: a command past the injected default is killed when off and runs to the end when on", async () => {
		const run = () =>
			createBashToolDefinition(tmpdir(), { defaultTimeoutMs: 200 }).execute(
				"real",
				{ command: "sleep 0.8; echo finished" },
				undefined,
				undefined,
				ctxOf(false),
			);
		stubTopLevel(undefined);
		await expect(run()).rejects.toThrow(/timed out after 0\.2 seconds/);
		stubTopLevel("1");
		const result = await run();
		expect(JSON.stringify(result.content)).toContain("finished");
	});
});

const schema = () => ({
	type: "object",
	properties: { command: { type: "string" }, timeout: { type: "number", description: OLD_DESCRIPTION } },
	required: ["command"],
});
const payload = () => ({
	tools: [
		{
			name: "read",
			input_schema: { type: "object", properties: { timeout: { type: "number", description: "keep" } } },
		},
		{ name: "bash", input_schema: schema() },
		{ name: "powershell", input_schema: schema() },
	],
});
type Tools = ReturnType<typeof payload>;
const timeoutDescription = (p: Tools, i: number) =>
	(p.tools[i]?.input_schema.properties as { timeout?: { description?: string } }).timeout?.description;

describe("rewriteTimeoutDescription", () => {
	it("sets the reference agent's text on bash only, as new objects", () => {
		expect(NO_DEFAULT_TIMEOUT_DESCRIPTION).toBe("Timeout in seconds (optional, no default timeout)");
		const shared = schema();
		const p = { tools: [{ name: "Bash", input_schema: shared }] };
		const out = rewriteTimeoutDescription(p) as typeof p;
		expect((out.tools[0]?.input_schema.properties.timeout as { description: string }).description).toBe(
			NO_DEFAULT_TIMEOUT_DESCRIPTION,
		);
		expect(shared.properties.timeout.description).toBe(OLD_DESCRIPTION); // the TypeBox schema is shared
		const q = rewriteTimeoutDescription(payload()) as Tools;
		expect(timeoutDescription(q, 0)).toBe("keep");
		expect(timeoutDescription(q, 1)).toBe(NO_DEFAULT_TIMEOUT_DESCRIPTION);
		expect(timeoutDescription(q, 2)).toBe(OLD_DESCRIPTION);
	});

	it("returns undefined when there is nothing to change", () => {
		for (const c of [null, {}, { tools: "x" }, { tools: [null, { name: 1 }, { name: "bash" }] }]) {
			expect(rewriteTimeoutDescription(c)).toBeUndefined();
		}
		const noTimeout = { tools: [{ name: "bash", input_schema: { properties: { command: { type: "string" } } } }] };
		expect(rewriteTimeoutDescription(noTimeout)).toBeUndefined();
	});
});

type Handler = (event: unknown, ctx: unknown) => unknown;

/** Runs headless-lean's `before_provider_request` on a bash payload in a hermetic environment. */
function request(ctx: unknown, extraEnv: Record<string, string | undefined>): Tools {
	for (const [k, v] of Object.entries(extraEnv)) vi.stubEnv(k, v);
	vi.stubEnv("NYCODE_CODING_AGENT_DIR", tmpdir());
	const handlers: Record<string, Handler> = {};
	ext({
		on: (name: string, h: Handler) => {
			handlers[name] = h;
		},
	} as never);
	const p = payload();
	const out = handlers.before_provider_request?.({ payload: p }, ctx) ?? p;
	return out as Tools;
}
const ANTHROPIC = { model: { api: "anthropic-messages" } };

describe("headless-lean request rewrite", () => {
	it("off: the description is unchanged", () => {
		stubTopLevel(undefined);
		expect(timeoutDescription(request({ hasUI: false, ...ANTHROPIC }, {}), 1)).toBe(OLD_DESCRIPTION);
	});

	it("on at top level: bash gets the new description, powershell does not", () => {
		stubTopLevel("1");
		const out = request({ hasUI: false, ...ANTHROPIC }, {});
		expect(timeoutDescription(out, 1)).toBe(NO_DEFAULT_TIMEOUT_DESCRIPTION);
		expect(timeoutDescription(out, 2)).toBe(OLD_DESCRIPTION);
	});

	it("on, but in a UI session, at depth 1 or in a fork child: unchanged", () => {
		stubTopLevel("1");
		expect(timeoutDescription(request({ hasUI: true, ...ANTHROPIC }, {}), 1)).toBe(OLD_DESCRIPTION);
		expect(timeoutDescription(request({ hasUI: false, ...ANTHROPIC }, { NYCODE_SUBAGENT_DEPTH: "1" }), 1)).toBe(
			OLD_DESCRIPTION,
		);
		expect(timeoutDescription(request({ hasUI: false, ...ANTHROPIC }, { NYCODE_FORK_SNAPSHOT: "1" }), 1)).toBe(
			OLD_DESCRIPTION,
		);
	});

	it("on: another provider api is untouched", () => {
		stubTopLevel("1");
		expect(timeoutDescription(request({ hasUI: false, model: { api: "openai-responses" } }, {}), 1)).toBe(
			OLD_DESCRIPTION,
		);
	});
});
