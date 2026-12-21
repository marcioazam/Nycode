// Item 10 of the headless-lean extension (ADR-0055, docs/specs/0002-headless-lean.md): in a top-level headless request
// the model sees the reference `read` surface (no `pages`/`allow_large`, the reference description) while
// harness.headless.parity is on, which is the default. The tool implementation is untouched.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import ext from "../../../src/extensions/headless-lean/index.ts";
import { READ_PARITY_DESCRIPTION, rewriteReadSurface } from "../../../src/extensions/headless-lean/read-parity.ts";

const OLD_READ_DESCRIPTION = "Read the contents of a file. Supports text files, images and PDF files (use pages).";
const OLD_TIMEOUT_DESCRIPTION = "Timeout in seconds (default 600s)";

afterEach(() => vi.unstubAllEnvs());

/** A clean top-level environment: no variable of the extension (item 12 off), no subagent, no fork snapshot. */
function stubTopLevel(parity: string | undefined = undefined) {
	for (const k of ["NYCODE_SUBAGENT_DEPTH", "NYCODE_SUBAGENT", "NYCODE_FORK_SNAPSHOT", "NYCODE_HEADLESS_LEAN"])
		vi.stubEnv(k, undefined);
	vi.stubEnv("NYCODE_HEADLESS_PARITY", parity);
	vi.stubEnv("NYCODE_HEADLESS_ABS_PATHS", "0"); // item 12 edits the bash description; these tests are about item 10
}

// Strict form: every property is required and nullable.
const readSchema = () => ({
	type: "object",
	properties: {
		path: { type: "string" },
		offset: { anyOf: [{ type: "number" }, { type: "null" }] },
		limit: { anyOf: [{ type: "number" }, { type: "null" }] },
		pages: { anyOf: [{ type: "string" }, { type: "null" }] },
		allow_large: { anyOf: [{ type: "boolean" }, { type: "null" }] },
	},
	required: ["path", "offset", "limit", "pages", "allow_large"],
	additionalProperties: false,
});
const bashSchema = () => ({
	type: "object",
	properties: { command: { type: "string" }, timeout: { type: "number", description: OLD_TIMEOUT_DESCRIPTION } },
	required: ["command"],
});
const payload = (readName = "read"): Payload => ({
	tools: [
		{ name: readName, description: OLD_READ_DESCRIPTION, input_schema: readSchema() },
		{ name: "bash", description: "run", input_schema: bashSchema() },
		{ name: "grep", description: "search", input_schema: readSchema() },
	],
});
type Payload = {
	tools: Array<{
		name: string;
		description?: string;
		input_schema: {
			properties: Record<string, { type?: string; anyOf?: unknown; description?: string }>;
			required?: unknown;
		};
	}>;
};
const keys = (p: Payload, i: number) => Object.keys(p.tools[i]?.input_schema.properties ?? {});

describe("rewriteReadSurface", () => {
	it("keeps path, offset and limit in properties and required, with the reference description, on read only", () => {
		expect(READ_PARITY_DESCRIPTION).toBe(
			"Read the contents of a file. Supports text files (returned with 1-indexed line numbers for reference; line numbers are not part of the file) and images (jpg, png, gif, webp, bmp). For text files, output is truncated to 2000 lines or 50KB (whichever is hit first). Use offset/limit for large files.",
		);
		const out = rewriteReadSurface(payload()) as Payload;
		const read = out.tools[0];
		expect(Object.keys(read?.input_schema.properties ?? {})).toEqual(["path", "offset", "limit"]);
		expect(read?.input_schema.required).toEqual(["path", "offset", "limit"]);
		expect(read?.input_schema.properties.offset).toEqual({ anyOf: [{ type: "number" }, { type: "null" }] });
		expect(read?.description).toBe(READ_PARITY_DESCRIPTION);
		expect(out.tools[1]).toEqual(payload().tools[1]);
		expect(out.tools[2]).toEqual(payload().tools[2]); // another tool with the same properties is untouched
	});

	it("handles the OAuth casing", () => {
		const out = rewriteReadSurface(payload("Read")) as Payload;
		expect(keys(out, 0)).toEqual(["path", "offset", "limit"]);
		expect(out.tools[0]?.description).toBe(READ_PARITY_DESCRIPTION);
	});

	it("does not mutate the shared schema object", () => {
		const shared = readSchema();
		const snapshot = structuredClone(shared);
		const p = { tools: [{ name: "read", description: OLD_READ_DESCRIPTION, input_schema: shared }] };
		const out = rewriteReadSurface(p) as typeof p;
		expect(out.tools[0]?.input_schema).not.toBe(shared);
		expect(shared).toEqual(snapshot);
		expect(shared.properties.pages).toBeDefined();
		expect(shared.required).toContain("allow_large");
	});

	it("handles a schema without `required` (non-strict form)", () => {
		const { required: _required, ...schema } = readSchema();
		const out = rewriteReadSurface({ tools: [{ name: "read", input_schema: schema }] }) as {
			tools: Array<{ input_schema: { properties: object; required?: unknown } }>;
		};
		expect(Object.keys(out.tools[0]?.input_schema.properties ?? {})).toEqual(["path", "offset", "limit"]);
		expect(out.tools[0]?.input_schema.required).toBeUndefined();
	});

	it("returns undefined when there is nothing to change", () => {
		for (const c of [null, {}, { tools: "x" }, { tools: [null, { name: 1 }, { name: "read" }] }]) {
			expect(rewriteReadSurface(c)).toBeUndefined();
		}
		expect(rewriteReadSurface({ tools: [{ name: "bash", input_schema: bashSchema() }] })).toBeUndefined();
	});
});

type Handler = (event: unknown, ctx: unknown) => unknown;

/** Runs headless-lean's `before_provider_request` on a payload in a hermetic agent dir holding `settings`. */
function request(ctx: unknown, extraEnv: Record<string, string | undefined>, settings: object = {}): Payload {
	for (const [k, v] of Object.entries(extraEnv)) vi.stubEnv(k, v);
	const dir = mkdtempSync(join(tmpdir(), "hlean-read-parity-"));
	writeFileSync(join(dir, "settings.json"), JSON.stringify(settings));
	vi.stubEnv("NYCODE_CODING_AGENT_DIR", dir);
	const handlers: Record<string, Handler> = {};
	ext({
		on: (name: string, h: Handler) => {
			handlers[name] = h;
		},
	} as never);
	const p = payload();
	const out = handlers.before_provider_request?.({ payload: p }, ctx) ?? p;
	return out as Payload;
}
const ANTHROPIC = { model: { api: "anthropic-messages" } };
const FULL = ["path", "offset", "limit", "pages", "allow_large"];
const REDUCED = ["path", "offset", "limit"];
const parityFile = (parity: boolean) => ({ harness: { headless: { parity } } });

describe("headless-lean request rewrite", () => {
	it("on by default at top level: read has exactly path, offset and limit and the reference description", () => {
		stubTopLevel();
		const out = request({ hasUI: false, ...ANTHROPIC }, {});
		expect(keys(out, 0)).toEqual(REDUCED);
		expect(out.tools[0]?.input_schema.required).toEqual(REDUCED);
		expect(out.tools[0]?.description).toBe(READ_PARITY_DESCRIPTION);
		expect(out.tools[1]?.input_schema.properties.timeout?.description).toBe(OLD_TIMEOUT_DESCRIPTION);
		expect(out.tools[2]).toEqual(payload().tools[2]);
	});

	it("off, by parity: false in settings.json or by NYCODE_HEADLESS_PARITY=0: the payload is unchanged (deep-equal)", () => {
		stubTopLevel();
		expect(request({ hasUI: false, ...ANTHROPIC }, {}, parityFile(false))).toEqual(payload());
		stubTopLevel("0");
		expect(request({ hasUI: false, ...ANTHROPIC }, {})).toEqual(payload());
		expect(request({ hasUI: false, ...ANTHROPIC }, {}, parityFile(true))).toEqual(payload());
	});

	it("the variable beats the file, and an unparsable variable falls back to the file", () => {
		stubTopLevel("1");
		expect(keys(request({ hasUI: false, ...ANTHROPIC }, {}, parityFile(false)), 0)).toEqual(REDUCED);
		stubTopLevel("maybe");
		expect(keys(request({ hasUI: false, ...ANTHROPIC }, {}, parityFile(false)), 0)).toEqual(FULL);
		expect(keys(request({ hasUI: false, ...ANTHROPIC }, {}, parityFile(true)), 0)).toEqual(REDUCED);
	});

	it("lean off: the payload is unchanged", () => {
		stubTopLevel();
		expect(request({ hasUI: false, ...ANTHROPIC }, { NYCODE_HEADLESS_LEAN: "0" })).toEqual(payload());
	});

	it("in a UI session, at depth 1, as subagent or in a fork child: unchanged", () => {
		stubTopLevel();
		expect(request({ hasUI: true, ...ANTHROPIC }, {})).toEqual(payload());
		for (const extra of [{ NYCODE_SUBAGENT_DEPTH: "1" }, { NYCODE_SUBAGENT: "1" }, { NYCODE_FORK_SNAPSHOT: "1" }]) {
			const out = request({ hasUI: false, ...ANTHROPIC }, extra);
			expect(keys(out, 0)).toEqual(FULL);
			expect(out.tools[0]?.description).toBe(OLD_READ_DESCRIPTION);
		}
	});

	it("another provider api is untouched", () => {
		stubTopLevel();
		expect(request({ hasUI: false, model: { api: "openai-responses" } }, {})).toEqual(payload());
	});
});
