// Item 12 of the headless-lean extension (docs/specs/0002-headless-lean.md): in a top-level headless request the
// `bash` description ends with the absolute-path sentence while harness.headless.absPaths is on (the default).
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ABS_PATHS_SENTENCE, addAbsPathsSentence } from "../../../src/extensions/headless-lean/bash-paths.ts";
import ext from "../../../src/extensions/headless-lean/index.ts";

const SENTENCE =
	"Try to keep the current working directory for the whole session: use absolute paths and avoid `cd`, unless the user explicitly asks for `cd`.";

type Tool = { name?: unknown; description?: unknown };
type Payload = { tools: Tool[] };
const payload = (bashName = "bash"): Payload => ({
	tools: [
		{ name: "read", description: "read a file" },
		{ name: bashName, description: "Execute a bash command." },
		{ name: "grep", description: "search" },
	],
});

describe("addAbsPathsSentence", () => {
	it("exports the exact sentence the A/B tooling greps for", () => {
		expect(ABS_PATHS_SENTENCE).toBe(SENTENCE);
	});

	it("appends the sentence once, after one space, to the bash description", () => {
		const out = addAbsPathsSentence(payload()) as Payload;
		expect(out.tools[1]?.description).toBe(`Execute a bash command. ${SENTENCE}`);
	});

	it("is idempotent: a second call changes nothing and returns undefined", () => {
		const p = payload();
		expect(addAbsPathsSentence(p)).toBe(p);
		expect(addAbsPathsSentence(p)).toBeUndefined();
		expect((p.tools[1]?.description as string).split(SENTENCE).length).toBe(2);
	});

	it("matches the OAuth casing `Bash` and every bash declaration", () => {
		const p = payload("Bash");
		p.tools.push({ name: "bash", description: "second" });
		const out = addAbsPathsSentence(p) as Payload;
		expect(out.tools[1]?.description).toBe(`Execute a bash command. ${SENTENCE}`);
		expect(out.tools[3]?.description).toBe(`second ${SENTENCE}`);
	});

	it("leaves other tools and a non-string description alone", () => {
		const p = payload();
		p.tools.push({ name: "powershell", description: "ps" }, { name: 1, description: "x" });
		(p.tools[1] as Tool).description = undefined;
		expect(addAbsPathsSentence(p)).toBeUndefined();
		expect(p.tools.map((t) => t.description)).toEqual(["read a file", undefined, "search", "ps", "x"]);
		expect(addAbsPathsSentence({ tools: [{ name: "bash", description: 5 }] })).toBeUndefined();
	});

	it("returns undefined for a payload without tools, a non-object or no bash tool", () => {
		for (const c of [undefined, null, "x", 3, {}, { tools: "x" }, { tools: [null, 4, { name: "bash" }] }]) {
			expect(addAbsPathsSentence(c)).toBeUndefined();
		}
		expect(addAbsPathsSentence({ tools: [{ name: "read", description: "r" }] })).toBeUndefined();
	});
});

type Handler = (event: unknown, ctx: unknown) => unknown;
afterEach(() => vi.unstubAllEnvs());

/** A clean top-level environment: no variable of the extension, no subagent, no fork snapshot. */
function stubTopLevel(env: Record<string, string | undefined> = {}) {
	for (const k of [
		"NYCODE_SUBAGENT_DEPTH",
		"NYCODE_SUBAGENT",
		"NYCODE_FORK_SNAPSHOT",
		"NYCODE_HEADLESS_LEAN",
		"NYCODE_HEADLESS_PARITY",
		"NYCODE_HEADLESS_ABS_PATHS",
	])
		vi.stubEnv(k, undefined);
	for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
}

/** Runs headless-lean's `before_provider_request` on a payload in a hermetic agent dir holding `settings`. */
function request(ctx: unknown, settings: object = {}): Payload {
	const dir = mkdtempSync(join(tmpdir(), "hlean-bash-paths-"));
	try {
		writeFileSync(join(dir, "settings.json"), JSON.stringify(settings));
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", dir);
		const handlers: Record<string, Handler> = {};
		ext({
			on: (name: string, h: Handler) => {
				handlers[name] = h;
			},
		} as never);
		const p = payload();
		return (handlers.before_provider_request?.({ payload: p }, ctx) ?? p) as Payload;
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}
const ANTHROPIC = { model: { api: "anthropic-messages" } };
const WITH = `Execute a bash command. ${SENTENCE}`;
const bashText = (p: Payload) => p.tools[1]?.description;
const absPaths = (absPaths: boolean, parity?: boolean) => ({
	harness: { headless: { absPaths, ...(parity === undefined ? {} : { parity }) } },
});

describe("headless-lean request rewrite (item 12)", () => {
	it("on by default at top level", () => {
		stubTopLevel();
		expect(bashText(request({ hasUI: false, ...ANTHROPIC }))).toBe(WITH);
	});

	it("applies with parity off too", () => {
		stubTopLevel();
		expect(bashText(request({ hasUI: false, ...ANTHROPIC }, absPaths(true, false)))).toBe(WITH);
		stubTopLevel({ NYCODE_HEADLESS_PARITY: "0" });
		expect(bashText(request({ hasUI: false, ...ANTHROPIC }))).toBe(WITH);
	});

	it("not with a UI", () => {
		stubTopLevel();
		expect(request({ hasUI: true, ...ANTHROPIC })).toEqual(payload());
	});

	it("not at depth 1, not as NYCODE_SUBAGENT=1, not in a fork child", () => {
		for (const env of [{ NYCODE_SUBAGENT_DEPTH: "1" }, { NYCODE_SUBAGENT: "1" }, { NYCODE_FORK_SNAPSHOT: "1" }]) {
			stubTopLevel(env);
			expect(bashText(request({ hasUI: false, ...ANTHROPIC }))).toBe("Execute a bash command.");
		}
	});

	it("depth 0 is top level", () => {
		stubTopLevel({ NYCODE_SUBAGENT_DEPTH: "0" });
		expect(bashText(request({ hasUI: false, ...ANTHROPIC }))).toBe(WITH);
	});

	it("off by absPaths: false and by NYCODE_HEADLESS_ABS_PATHS=0", () => {
		stubTopLevel();
		expect(bashText(request({ hasUI: false, ...ANTHROPIC }, absPaths(false)))).toBe("Execute a bash command.");
		stubTopLevel({ NYCODE_HEADLESS_ABS_PATHS: "0" });
		expect(bashText(request({ hasUI: false, ...ANTHROPIC }))).toBe("Execute a bash command.");
	});

	it("NYCODE_HEADLESS_ABS_PATHS=1 beats absPaths: false", () => {
		stubTopLevel({ NYCODE_HEADLESS_ABS_PATHS: "1" });
		expect(bashText(request({ hasUI: false, ...ANTHROPIC }, absPaths(false)))).toBe(WITH);
	});

	it("keeps an earlier change when the transform has nothing to do", () => {
		stubTopLevel();
		// no description: addAbsPathsSentence returns undefined, the run_in_background drop must still be returned
		const p = { tools: [{ name: "bash", input_schema: { properties: { run_in_background: {} } } }] };
		const dir = mkdtempSync(join(tmpdir(), "hlean-bash-paths-"));
		try {
			writeFileSync(join(dir, "settings.json"), "{}");
			vi.stubEnv("NYCODE_CODING_AGENT_DIR", dir);
			const handlers: Record<string, Handler> = {};
			ext({
				on: (name: string, h: Handler) => {
					handlers[name] = h;
				},
			} as never);
			expect(handlers.before_provider_request?.({ payload: p }, { hasUI: false, ...ANTHROPIC })).toBe(p);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("another provider api is untouched", () => {
		stubTopLevel();
		expect(request({ hasUI: false, model: { api: "openai-responses" } })).toEqual(payload());
	});
});
