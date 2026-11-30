import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createGrepTool } from "../../../src/core/tools/grep.ts";
import { clearGitModifiedFilesCache, isWildcardOnlyPattern } from "../../../src/core/tools/search-format.ts";

let testDir: string;

beforeEach(() => {
	clearGitModifiedFilesCache();
	testDir = mkdtempSync(path.join(tmpdir(), "nycode-grep-guards-"));
});

afterEach(() => {
	rmSync(testDir, { recursive: true, force: true });
});

function getText(result: { content: Array<{ type: string; text?: string }> }): string {
	return result.content
		.filter((c): c is { type: "text"; text: string } => c.type === "text" && typeof c.text === "string")
		.map((c) => c.text)
		.join("\n");
}

describe("grep wildcard guards", () => {
	it.each([
		"*",
		".*",
		".+",
		"^.*$",
		"^.+$",
		"\\s*",
		"[\\s\\S]*",
	])("rejects wildcard-only pattern %s", async (pattern) => {
		expect(isWildcardOnlyPattern(pattern)).toBe(true);
		writeFileSync(path.join(testDir, "a.txt"), "hello\n");
		const tool = createGrepTool(testDir);
		await expect(tool.execute("c1", { pattern, path: testDir })).rejects.toThrow(/wildcard-only/i);
	});

	it("allows wildcard-looking strings when literal=true", async () => {
		writeFileSync(path.join(testDir, "a.txt"), "regex .* here\n");
		const tool = createGrepTool(testDir);
		const res = await tool.execute("c2", { pattern: ".*", path: testDir, literal: true });
		expect(getText(res)).toContain("a.txt:1: regex .* here");
	});
});

describe("grep exclude, smart-case, fallback, grouping, and cursor pagination", () => {
	it("applies exclude globs safely including leading dash patterns without flag injection", async () => {
		mkdirSync(path.join(testDir, "dist"), { recursive: true });
		writeFileSync(path.join(testDir, "src.ts"), "targetToken = 1\n");
		writeFileSync(path.join(testDir, "dist", "bundle.ts"), "targetToken = 2\n");
		writeFileSync(path.join(testDir, "-dash.ts"), "targetToken = 3\n");

		const tool = createGrepTool(testDir);
		const res = await tool.execute("c3", {
			pattern: "targetToken",
			path: testDir,
			exclude: ["dist/**", "-dash.ts", "--pre=evil"],
		});
		const out = getText(res);
		expect(out).toContain("src.ts:1: targetToken = 1");
		expect(out).not.toContain("bundle.ts");
		expect(out).not.toContain("-dash.ts");
	});

	it("uses --smart-case by default and runs bounded identifier fallback on 0 exact hits", async () => {
		writeFileSync(path.join(testDir, "auth.ts"), "export class AuthHandler {}\nexport const user_profile = 1;\n");
		const tool = createGrepTool(testDir);

		// All-lowercase query matches AuthHandler directly via --smart-case.
		const smart = await tool.execute("c4", { pattern: "authhandler", path: testDir });
		expect(getText(smart)).toContain("AuthHandler");
		expect(smart.details?.fallbackUsed).toBeUndefined();

		// Mixed-case identifier query misses exact smart-case match against snake_case, triggers labeled fallback.
		const fallback = await tool.execute("c5", { pattern: "userProfile", path: testDir });
		expect(getText(fallback)).toContain("[fallback: case-insensitive/fuzzy matches — 0 exact hits]");
		expect(getText(fallback)).toContain("user_profile");
		expect(fallback.details?.fallbackUsed).toBe(true);

		// When fallback finds 0 hits, returns plain "No matches found".
		const none = await tool.execute("c6", { pattern: "totallyMissingSymbol", path: testDir });
		expect(getText(none)).toBe("No matches found");
	});

	it("groups matches by file and annotates [modified in git] when groupByFile=true", async () => {
		execFileSync("git", ["init", "-q", "-b", "main"], { cwd: testDir });
		writeFileSync(path.join(testDir, "clean.ts"), "needle one\nneedle two\n");
		writeFileSync(path.join(testDir, "dirty.ts"), "initial\n");
		execFileSync("git", ["add", "."], { cwd: testDir });
		execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "init"], { cwd: testDir });
		writeFileSync(path.join(testDir, "dirty.ts"), "needle three\nneedle four\n");

		const tool = createGrepTool(testDir);
		const res = await tool.execute("c7", { pattern: "needle", path: testDir, groupByFile: true });
		const out = getText(res);
		expect(out).toContain("dirty.ts [modified in git]");
		expect(out).toContain("  1: needle three");
		expect(out).toContain("  2: needle four");
		expect(out).toContain("clean.ts\n  1: needle one");
		expect(res.details?.grouped).toBe(true);
	});

	it("paginates matches with cursor and rejects mismatched query cursors", async () => {
		writeFileSync(path.join(testDir, "lines.txt"), "hit 1\nhit 2\nhit 3\nhit 4\nhit 5\n");
		const tool = createGrepTool(testDir);

		const page1 = await tool.execute("p1", { pattern: "hit", path: testDir, limit: 2 });
		expect(getText(page1)).toContain("lines.txt:1: hit 1");
		expect(getText(page1)).toContain("lines.txt:2: hit 2");
		expect(page1.details?.nextCursor).toBeDefined();

		const page2 = await tool.execute("p2", {
			pattern: "hit",
			path: testDir,
			limit: 2,
			cursor: page1.details!.nextCursor,
		});
		expect(getText(page2)).toContain("lines.txt:3: hit 3");
		expect(getText(page2)).toContain("lines.txt:4: hit 4");
		expect(page2.details?.nextCursor).toBeDefined();

		const page3 = await tool.execute("p3", {
			pattern: "hit",
			path: testDir,
			limit: 2,
			cursor: page2.details!.nextCursor,
		});
		expect(getText(page3)).toContain("lines.txt:5: hit 5");
		expect(page3.details?.nextCursor).toBeUndefined();

		// Cursor bound to queryHash rejects a different pattern.
		await expect(
			tool.execute("p-bad", { pattern: "other", path: testDir, limit: 2, cursor: page1.details!.nextCursor }),
		).rejects.toThrow(/query_mismatch/);
	});
});
