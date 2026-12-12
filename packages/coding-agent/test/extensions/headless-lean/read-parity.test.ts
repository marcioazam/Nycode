// H23 (goal 2026-12-11 round 3, experiment branch only): NYCODE_HEADLESS_READ_PARITY=1 shows the model the reference
// agent's `read` surface (no `pages`/`allow_large`, the reference description) in a top-level headless request only.
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import ext from "../../../src/extensions/headless-lean/index.ts";
import { NO_DEFAULT_TIMEOUT_DESCRIPTION } from "../../../src/extensions/headless-lean/no-default-timeout.ts";
import {
	READ_PARITY_DESCRIPTION,
	readParityActive,
	rewriteReadSurface,
} from "../../../src/extensions/headless-lean/read-parity.ts";

const TOGGLE = "NYCODE_HEADLESS_READ_PARITY";
const H22_TOGGLE = "NYCODE_HEADLESS_BASH_NO_DEFAULT_TIMEOUT";
const OLD_READ_DESCRIPTION = "Read the contents of a file. Supports text files, images and PDF files (use pages).";
const OLD_TIMEOUT_DESCRIPTION = "Timeout in seconds (default 600s)";

afterEach(() => vi.unstubAllEnvs());

/** A clean top-level environment: no toggles, no subagent, no fork snapshot. */
function stubTopLevel(toggle: string | undefined, h22: string | undefined = undefined) {
	vi.stubEnv("NYCODE_SUBAGENT_DEPTH", undefined);
	vi.stubEnv("NYCODE_SUBAGENT", undefined);
	vi.stubEnv("NYCODE_FORK_SNAPSHOT", undefined);
	vi.stubEnv(TOGGLE, toggle);
	vi.stubEnv(H22_TOGGLE, h22);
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

describe("readParityActive", () => {
	const env = (extra: Record<string, string>) => ({ [TOGGLE]: "1", ...extra });
	it("is on only for the toggle set to 1 at top level without UI", () => {
		expect(readParityActive(false, env({}))).toBe(true);
		expect(readParityActive(false, env({ NYCODE_SUBAGENT_DEPTH: "0" }))).toBe(true);
		expect(readParityActive(false, {})).toBe(false);
		expect(readParityActive(false, { [TOGGLE]: "0" })).toBe(false);
		expect(readParityActive(false, { [TOGGLE]: "true" })).toBe(false);
		expect(readParityActive(true, env({}))).toBe(false);
		expect(readParityActive(false, env({ NYCODE_SUBAGENT_DEPTH: "1" }))).toBe(false);
		expect(readParityActive(false, env({ NYCODE_SUBAGENT: "1" }))).toBe(false);
		expect(readParityActive(false, env({ NYCODE_FORK_SNAPSHOT: "1" }))).toBe(false);
	});
});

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

/** Runs headless-lean's `before_provider_request` on a payload in a hermetic environment. */
function request(ctx: unknown, extraEnv: Record<string, string | undefined>): Payload {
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
	return out as Payload;
}
const ANTHROPIC = { model: { api: "anthropic-messages" } };
const FULL = ["path", "offset", "limit", "pages", "allow_large"];
const REDUCED = ["path", "offset", "limit"];

describe("headless-lean request rewrite", () => {
	it("off: the payload is unchanged (deep-equal)", () => {
		stubTopLevel(undefined);
		expect(request({ hasUI: false, ...ANTHROPIC }, {})).toEqual(payload());
		stubTopLevel("0");
		expect(request({ hasUI: false, ...ANTHROPIC }, {})).toEqual(payload());
	});

	it("on at top level: read has exactly path, offset and limit and the reference description", () => {
		stubTopLevel("1");
		const out = request({ hasUI: false, ...ANTHROPIC }, {});
		expect(keys(out, 0)).toEqual(REDUCED);
		expect(out.tools[0]?.input_schema.required).toEqual(REDUCED);
		expect(out.tools[0]?.description).toBe(READ_PARITY_DESCRIPTION);
		expect(out.tools[1]?.input_schema.properties.timeout?.description).toBe(OLD_TIMEOUT_DESCRIPTION);
		expect(out.tools[2]).toEqual(payload().tools[2]);
	});

	it("on, but in a UI session, at depth 1, as subagent or in a fork child: unchanged", () => {
		stubTopLevel("1");
		expect(request({ hasUI: true, ...ANTHROPIC }, {})).toEqual(payload());
		for (const extra of [{ NYCODE_SUBAGENT_DEPTH: "1" }, { NYCODE_SUBAGENT: "1" }, { NYCODE_FORK_SNAPSHOT: "1" }]) {
			const out = request({ hasUI: false, ...ANTHROPIC }, extra);
			expect(keys(out, 0)).toEqual(FULL);
			expect(out.tools[0]?.description).toBe(OLD_READ_DESCRIPTION);
		}
	});

	it("on: another provider api is untouched", () => {
		stubTopLevel("1");
		expect(request({ hasUI: false, model: { api: "openai-responses" } }, {})).toEqual(payload());
	});

	it("H22 and H23 together: each rewrites only its own tool", () => {
		stubTopLevel("1", "1");
		const out = request({ hasUI: false, ...ANTHROPIC }, {});
		expect(keys(out, 0)).toEqual(REDUCED);
		expect(out.tools[0]?.description).toBe(READ_PARITY_DESCRIPTION);
		expect(out.tools[1]?.input_schema.properties.timeout?.description).toBe(NO_DEFAULT_TIMEOUT_DESCRIPTION);
		expect(out.tools[2]).toEqual(payload().tools[2]);
	});
});
