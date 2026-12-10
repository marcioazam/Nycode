import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createGrepTool } from "../../../../src/core/tools/search/grep.ts";
import type { GrepOperations } from "../../../../src/index.ts";

const expectedContent = [{ type: "text", text: "file.txt-1- before\nfile.txt:2: needle\nfile.txt-3- after" }];

describe("GrepOperations", () => {
	const cwd = mkdtempSync(join(tmpdir(), "nycode-grep-operations-"));
	writeFileSync(join(cwd, "file.txt"), "before\nneedle\nafter\n");
	afterAll(() => rmSync(cwd, { recursive: true, force: true }));

	// #9276: context lines come from ripgrep; custom operations never bring back whole-file reads for context.
	it("takes context lines from ripgrep with custom operations", async () => {
		const operations: GrepOperations = { isDirectory: () => true };
		const tool = createGrepTool(cwd, { operations });

		const result = await tool.execute("grep", { pattern: "needle", context: 1 });

		expect(result.content).toEqual(expectedContent);
	});
});
