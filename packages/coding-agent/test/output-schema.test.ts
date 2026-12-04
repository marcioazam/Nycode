import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseArgs } from "../src/cli/args.ts";
import type { AgentSessionRuntime } from "../src/core/agent-session-runtime.ts";
import {
	buildOutputSchemaPromptSuffix,
	buildOutputSchemaRepairPrompt,
	loadOutputSchema,
	validateOutputAgainstSchema,
} from "../src/modes/output-schema.ts";
import { runPrintMode } from "../src/modes/print-mode.ts";

describe("WP-11 (#100): --output-schema / --json-schema parsing and deterministic validation", () => {
	const tmpDirs: string[] = [];
	const makeTmp = (): string => {
		const d = mkdtempSync(path.join(tmpdir(), "nycode-out-schema-"));
		tmpDirs.push(d);
		return d;
	};

	afterEach(() => {
		for (const d of tmpDirs.splice(0)) rmSync(d, { recursive: true, force: true });
	});

	it("parses --output-schema and --json-schema flags in both space and equals forms", () => {
		const a = parseArgs(["-p", "--output-schema", "schema.json", "hello"]);
		expect(a.outputSchema).toBe("schema.json");
		expect(a.diagnostics).toEqual([]);

		const b = parseArgs(["-p", '--json-schema={"type":"object"}', "hello"]);
		expect(b.outputSchema).toBe('{"type":"object"}');
		expect(b.diagnostics).toEqual([]);

		const c = parseArgs(["-p", "--output-schema"]);
		expect(c.outputSchema).toBeUndefined();
		expect(c.diagnostics[0]?.type).toBe("error");
	});

	it("loads inline JSON Schema and schema files, rejecting invalid inputs", () => {
		const inline = loadOutputSchema('{"type":"object","properties":{"ok":{"type":"boolean"}},"required":["ok"]}');
		expect(inline.schema.type).toBe("object");

		const dir = makeTmp();
		const file = path.join(dir, "result.schema.json");
		writeFileSync(
			file,
			JSON.stringify({
				type: "object",
				properties: { status: { type: "string" }, count: { type: "number" } },
				required: ["status", "count"],
				additionalProperties: false,
			}),
		);
		const fromFile = loadOutputSchema(file);
		expect(fromFile.schema.type).toBe("object");

		expect(() => loadOutputSchema("{bad json")).toThrow(/Invalid JSON/);
		expect(() => loadOutputSchema("[]")).toThrow(/must be a JSON Schema object|Failed to read/);
		expect(() => loadOutputSchema(path.join(dir, "missing.json"))).toThrow(/Failed to read/);
	});

	it("validates plain and fenced JSON deterministically and reports dotted field paths on errors", () => {
		const compiled = loadOutputSchema(
			JSON.stringify({
				type: "object",
				properties: {
					summary: { type: "string" },
					meta: {
						type: "object",
						properties: { score: { type: "number" } },
						required: ["score"],
					},
				},
				required: ["summary", "meta"],
				additionalProperties: false,
			}),
		);

		const okPlain = validateOutputAgainstSchema('{"summary":"good","meta":{"score":42}}', compiled);
		expect(okPlain.ok).toBe(true);
		if (okPlain.ok) expect(okPlain.canonicalJson).toBe('{"summary":"good","meta":{"score":42}}');

		const okFenced = validateOutputAgainstSchema('```json\n{"summary":"fenced","meta":{"score":7}}\n```', compiled);
		expect(okFenced.ok).toBe(true);

		const badJson = validateOutputAgainstSchema("not json at all", compiled);
		expect(badJson.ok).toBe(false);
		if (!badJson.ok) expect(badJson.errors[0]).toMatch(/not valid JSON/);

		const badFields = validateOutputAgainstSchema('{"summary":"ok","meta":{"score":"wrong"}}', compiled);
		expect(badFields.ok).toBe(false);
		if (!badFields.ok) expect(badFields.errors.some((e) => e.startsWith("meta.score:"))).toBe(true);

		expect(buildOutputSchemaPromptSuffix(compiled)).toContain('"required":["summary","meta"]');
		expect(buildOutputSchemaRepairPrompt(["meta.score: Expected number"], compiled)).toContain("meta.score");
	});

	it("C9: runPrintMode exits 1 when --output-schema is set and no assistant response is produced", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		try {
			const fakeSession = {
				state: { messages: [] },
				sessionManager: { getHeader: () => undefined },
				subscribe: () => () => {},
				agent: { subscribe: () => () => {} },
				bindExtensions: async () => {},
				prompt: async () => {},
				waitForIdle: async () => {},
				navigateTree: async () => ({ cancelled: true }),
				reload: async () => {},
			};
			const fakeRuntime = {
				session: fakeSession,
				setRebindSession: () => {},
				takeUnreportedDiagnostics: () => [],
				dispose: async () => {},
				newSession: async () => ({ cancelled: true }),
				fork: async () => ({ cancelled: true }),
				switchSession: async () => ({ cancelled: true }),
			} as unknown as AgentSessionRuntime;

			const code = await runPrintMode(fakeRuntime, {
				mode: "text",
				outputSchema: '{"type":"object","properties":{"ok":{"type":"boolean"}},"required":["ok"]}',
			});
			expect(code).toBe(1);
			expect(errSpy).toHaveBeenCalledWith(expect.stringContaining("no assistant response produced"));
		} finally {
			errSpy.mockRestore();
		}
	});
});
