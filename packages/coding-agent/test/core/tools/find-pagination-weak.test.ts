import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	createFindTool,
	createFindToolDefinition,
	FIND_WEAK_SAMPLE_SIZE,
	type FindOperations,
} from "../../../src/core/tools/find.ts";

let testDir: string;

beforeEach(() => {
	testDir = mkdtempSync(path.join(tmpdir(), "nycode-find-page-"));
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

describe("find exclude, cursor pagination, and weak-match sampling", () => {
	it("excludes matching paths safely including patterns starting with '-'", async () => {
		mkdirSync(path.join(testDir, "dist"), { recursive: true });
		mkdirSync(path.join(testDir, "src"), { recursive: true });
		writeFileSync(path.join(testDir, "src", "keep.ts"), "export const a = 1;\n");
		writeFileSync(path.join(testDir, "dist", "drop.ts"), "export const b = 2;\n");
		writeFileSync(path.join(testDir, "-flag.ts"), "export const c = 3;\n");

		const tool = createFindTool(testDir);
		const res = await tool.execute("f1", {
			pattern: "*.ts",
			path: testDir,
			exclude: ["dist/**", "-flag.ts"],
		});
		const out = getText(res);
		expect(out).toContain("src/keep.ts");
		expect(out).not.toContain("dist/drop.ts");
		expect(out).not.toContain("-flag.ts");
	});

	it("paginates via opaque cursor and rejects cursor query mismatch", async () => {
		for (const name of ["a.txt", "b.txt", "c.txt", "d.txt", "e.txt"]) {
			writeFileSync(path.join(testDir, name), name);
		}
		const tool = createFindTool(testDir);

		const seen = new Set<string>();
		let cursor: string | undefined = "";
		let pages = 0;
		while (cursor !== undefined) {
			pages++;
			const res = await tool.execute(`page-${pages}`, { pattern: "*.txt", path: testDir, limit: 2, cursor });
			const body = getText(res).split("\n\n")[0]!;
			for (const line of body.split("\n").filter(Boolean)) {
				seen.add(line);
			}
			const nextCursor = res.details?.nextCursor;
			if (pages === 1 && nextCursor) {
				await expect(
					tool.execute("bad-cursor", { pattern: "*.md", path: testDir, limit: 2, cursor: nextCursor }),
				).rejects.toThrow(/query_mismatch/);
			}
			cursor = nextCursor;
		}
		expect(pages).toBe(3);
		expect([...seen].sort()).toEqual(["a.txt", "b.txt", "c.txt", "d.txt", "e.txt"]);
	});

	it("samples results dominated by weak matches down to FIND_WEAK_SAMPLE_SIZE (5)", async () => {
		expect(FIND_WEAK_SAMPLE_SIZE).toBe(5);
		const deepDir = path.join(testDir, "dist", "nested");
		mkdirSync(deepDir, { recursive: true });
		for (let i = 0; i < 9; i++) {
			writeFileSync(path.join(deepDir, `gen-${i}.js`), "");
		}

		const tool = createFindTool(testDir);
		const res = await tool.execute("weak", { pattern: "*.js", path: testDir, sampleWeak: true });
		const [listing, notice] = getText(res).split("\n\n");
		expect(listing!.split("\n")).toHaveLength(FIND_WEAK_SAMPLE_SIZE);
		expect(notice).toContain("4 omitted");
		expect(res.details?.weakSampled).toBe(true);
		expect(res.details?.omittedWeakCount).toBe(4);
	});

	it("preserves custom FindOperations with exclude and cursor pagination", async () => {
		const files = ["a.ts", "b.ts", "c.ts", "d.ts"];
		let seenIgnore: string[] = [];
		const operations: FindOperations = {
			exists: () => true,
			glob: (_pattern, _cwd, opts) => {
				seenIgnore = opts.ignore;
				return files.slice(0, opts.limit);
			},
		};
		const def = createFindToolDefinition(testDir, { operations });
		const fakeCtx = { cwd: testDir } as never;
		const page1 = await def.execute(
			"c-p1",
			{ pattern: "*.ts", exclude: ["dist/**"], limit: 2, cursor: "" },
			undefined,
			undefined,
			fakeCtx,
		);
		expect(seenIgnore).toContain("dist/**");
		expect(getText(page1)).toContain("a.ts\nb.ts");
		expect(page1.details?.nextCursor).toBeDefined();

		const page2 = await def.execute(
			"c-p2",
			{
				pattern: "*.ts",
				exclude: ["dist/**"],
				limit: 2,
				cursor: page1.details!.nextCursor,
			},
			undefined,
			undefined,
			fakeCtx,
		);
		expect(getText(page2)).toBe("c.ts\nd.ts");
		expect(page2.details?.nextCursor).toBeUndefined();
	});
});
