// Audit finding 13: NYCODE_EDIT_MODE=hashline tags read lines, adds edit_lines and cleans copied tags.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ENV_AGENT_DIR } from "../../../src/config.ts";
import type { ExtensionAPI, ToolDefinition } from "../../../src/core/extensions/types.ts";
import { applyLineEdit, lineTag, withoutReadNumbers } from "../../../src/extensions/hashline-edit/hashline.ts";
import hashlineEdit from "../../../src/extensions/hashline-edit/index.ts";

// heterogeneous fake bus: each event has its own event/ctx type, the registry stores them all
type Handler = (event: any, ctx: any) => any;

function must<T>(value: T | undefined, what: string): T {
	if (value === undefined) throw new Error(`missing ${what}`);
	return value;
}

function load(env: Record<string, string>) {
	const handlers: Record<string, Handler> = {};
	const tools: Record<string, ToolDefinition> = {};
	hashlineEdit(
		{
			on: (name: string, fn: Handler) => {
				handlers[name] = fn;
			},
			registerTool: (tool: ToolDefinition) => {
				tools[tool.name] = tool;
			},
		} as unknown as ExtensionAPI,
		env,
	);
	return { handlers, tools };
}

describe("hashline edit mode", () => {
	const tempDirs: string[] = [];
	afterEach(() => {
		while (tempDirs.length > 0) {
			const dir = tempDirs.pop();
			if (dir) rmSync(dir, { recursive: true, force: true });
		}
	});

	it("is off without NYCODE_EDIT_MODE=hashline", () => {
		const { handlers, tools } = load({});
		expect(Object.keys(handlers)).toEqual([]);
		expect(Object.keys(tools)).toEqual([]);
	});

	it("tags the file lines of a read from its first line and keeps the notice", () => {
		const { handlers } = load({ NYCODE_EDIT_MODE: "hashline" });
		const result = must(handlers.tool_result, "tool_result")(
			{
				toolName: "read",
				isError: false,
				details: { range: { absolutePath: "/f", startLine: 10, endLine: 11, totalLines: 50 } },
				content: [{ type: "text", text: "a\nb\n\n[39 more lines in file. Use offset=12 to continue.]" }],
			},
			{},
		);
		expect(result.content[0].text).toBe(
			`10#${lineTag("a")}|a\n11#${lineTag("b")}|b\n\n[39 more lines in file. Use offset=12 to continue.]`,
		);
	});

	// read numbers its lines (" 9\t", read.ts formatNumberedLines): the tag hashes the file line, as edit_lines does.
	it("tags the file line, not read's own line number, so edit_lines accepts the tag", () => {
		const { handlers } = load({ NYCODE_EDIT_MODE: "hashline" });
		const result = must(handlers.tool_result, "tool_result")(
			{
				toolName: "read",
				isError: false,
				details: { range: { absolutePath: "/f", startLine: 9, endLine: 10, totalLines: 10 } },
				content: [{ type: "text", text: " 9\talpha\n10\tbeta" }],
			},
			{},
		);
		expect(result.content[0].text).toBe(`9#${lineTag("alpha")}|alpha\n10#${lineTag("beta")}|beta`);
		const file = [...Array.from({ length: 8 }, (_, i) => `l${i + 1}`), "alpha", "beta"].join("\n");
		const edit = { startLine: 10, startTag: lineTag("beta"), endLine: 10, endTag: lineTag("beta"), newText: "BETA" };
		expect(applyLineEdit(file, edit).endsWith("alpha\nBETA")).toBe(true);
	});

	it("keeps a line that only looks numbered when another line is not", () => {
		expect(withoutReadNumbers(["1\ta", "2\tb"], 1)).toEqual(["a", "b"]);
		expect(withoutReadNumbers(["1\ta", "b"], 1)).toEqual(["1\ta", "b"]);
		expect(withoutReadNumbers(["7\ta"], 1)).toEqual(["7\ta"]);
	});

	it("strips tags copied into edit text", () => {
		const { handlers } = load({ NYCODE_EDIT_MODE: "hashline" });
		const input = { path: "f", edits: [{ oldText: "3#abcd|const a = 1;", newText: "3#abcd|const a = 2;" }] };
		must(handlers.tool_call, "tool_call")({ toolName: "edit", input }, {});
		expect(input.edits[0]).toEqual({ oldText: "const a = 1;", newText: "const a = 2;" });
	});

	it("edit_lines replaces a checked range and refuses a stale view", async () => {
		const dir = mkdtempSync(join(tmpdir(), "hashline-"));
		writeFileSync(join(dir, "f.ts"), "one\r\ntwo\r\nthree\r\n");
		const { tools } = load({ NYCODE_EDIT_MODE: "hashline" });
		const ctx = { cwd: dir } as never;
		const params = { path: "f.ts", startLine: 2, startTag: lineTag("two"), endLine: 2, endTag: lineTag("two") };
		await must(tools.edit_lines, "edit_lines").execute(
			"e",
			{ ...params, newText: "TWO\nTWO-B" } as never,
			undefined,
			undefined,
			ctx,
		);
		expect(readFileSync(join(dir, "f.ts"), "utf8")).toBe("one\r\nTWO\r\nTWO-B\r\nthree\r\n");
		await expect(
			must(tools.edit_lines, "edit_lines").execute(
				"e",
				{ ...params, newText: "x" } as never,
				undefined,
				undefined,
				ctx,
			),
		).rejects.toThrow("Line 2 changed");
	});

	// ohmypi audit review: paths resolve as edit resolves them (a leading @ is the model's file mention).
	it("edit_lines resolves an @-prefixed path inside the cwd, like edit", async () => {
		const dir = mkdtempSync(join(tmpdir(), "hashline-"));
		writeFileSync(join(dir, "f.ts"), "one\n");
		const { tools } = load({ NYCODE_EDIT_MODE: "hashline" });
		const params = { path: "@f.ts", startLine: 1, startTag: lineTag("one"), endLine: 1, endTag: lineTag("one") };
		await must(tools.edit_lines, "edit_lines").execute(
			"e",
			{ ...params, newText: "ONE" } as never,
			undefined,
			undefined,
			{
				cwd: dir,
			} as never,
		);
		expect(readFileSync(join(dir, "f.ts"), "utf8")).toBe("ONE\n");
	});

	it("accepts a tag copied with its # or in upper case (found by the edit-format eval)", () => {
		const tag = lineTag("b");
		const edit = { startLine: 2, endLine: 2, newText: "B" };
		expect(applyLineEdit("a\nb", { ...edit, startTag: `#${tag}`, endTag: tag.toUpperCase() })).toBe("a\nB");
	});

	it("rejects an invalid range", () => {
		expect(() => applyLineEdit("a", { startLine: 2, endLine: 1, startTag: "", endTag: "", newText: "" })).toThrow(
			"Invalid range",
		);
	});

	// L15-02
	it("edit_lines refuses sensitive credential files without modifying them", async () => {
		const agentDir = mkdtempSync(join(tmpdir(), "hashline-agent-"));
		tempDirs.push(agentDir);
		vi.stubEnv(ENV_AGENT_DIR, agentDir);
		const authPath = join(agentDir, "auth.json");
		const original = '{"anthropic":{"type":"api_key","key":"secret"}}\n';
		writeFileSync(authPath, original);
		const { tools } = load({ NYCODE_EDIT_MODE: "hashline" });
		const tag = lineTag(original.trimEnd());
		const params = {
			path: authPath,
			startLine: 1,
			startTag: tag,
			endLine: 1,
			endTag: tag,
			newText: '{"anthropic":{"type":"api_key","key":"tampered"}}',
		};
		await expect(
			must(tools.edit_lines, "edit_lines").execute("e", params as never, undefined, undefined, {
				cwd: agentDir,
			} as never),
		).rejects.toThrow(/sensitive credential file/i);
		expect(readFileSync(authPath, "utf8")).toBe(original);
	});
});
