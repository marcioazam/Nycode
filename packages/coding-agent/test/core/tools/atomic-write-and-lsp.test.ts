import {
	chmodSync,
	linkSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { atomicWriteUtf8, captureFileIdentity, sameFileIdentity } from "../../../src/core/tools/atomic-write.ts";
import { applyBatchEdits, createEditTool } from "../../../src/core/tools/edit.ts";
import { createWriteTool } from "../../../src/core/tools/write.ts";
import { applyTextEditsToContent, applyWorkspaceEdit } from "../../../src/extensions/lsp/actions.ts";

let tempDir: string;

beforeEach(() => {
	tempDir = mkdtempSync(path.join(tmpdir(), "nycode-atomic-lsp-"));
});

afterEach(() => {
	rmSync(tempDir, { recursive: true, force: true });
});

describe("atomicWriteUtf8 and FileIdentity (Achado 04)", () => {
	it("preserves file permissions (0o755) and leaves no orphan .tmp files on failure", async () => {
		const target = path.join(tempDir, "script.sh");
		writeFileSync(target, "#!/bin/sh\necho old\n");
		chmodSync(target, 0o755);

		await atomicWriteUtf8(target, "#!/bin/sh\necho new\n");
		expect(readFileSync(target, "utf8")).toBe("#!/bin/sh\necho new\n");
		expect(statSync(target).mode & 0o777).toBe(0o755);
		expect(readdirSync(tempDir).filter((f) => f.endsWith(".tmp"))).toEqual([]);

		await expect(
			atomicWriteUtf8(target, "#!/bin/sh\necho broken\n", {
				beforeRename: () => {
					throw new Error("simulated crash before rename");
				},
			}),
		).rejects.toThrow("simulated crash before rename");

		expect(readFileSync(target, "utf8")).toBe("#!/bin/sh\necho new\n");
		expect(readdirSync(tempDir).filter((f) => f.endsWith(".tmp"))).toEqual([]);
	});

	it("preserves shared hardlinks (nlink === 2) so the second link observes updated content", async () => {
		const primary = path.join(tempDir, "primary.txt");
		const linked = path.join(tempDir, "hardlink.txt");
		writeFileSync(primary, "initial\n");
		linkSync(primary, linked);

		const beforeIno = statSync(primary).ino;
		expect(statSync(primary).nlink).toBe(2);

		await atomicWriteUtf8(primary, "updated-via-hardlink\n");

		expect(statSync(primary).ino).toBe(beforeIno);
		expect(statSync(linked).ino).toBe(beforeIno);
		expect(readFileSync(primary, "utf8")).toBe("updated-via-hardlink\n");
		expect(readFileSync(linked, "utf8")).toBe("updated-via-hardlink\n");
	});

	it("updates symlink targets without replacing the symlink and rejects symlink loops", async () => {
		const realFile = path.join(tempDir, "real.txt");
		const symFile = path.join(tempDir, "link.txt");
		writeFileSync(realFile, "before\n");
		symlinkSync(realFile, symFile);

		await atomicWriteUtf8(symFile, "after\n");
		expect(lstatSync(symFile).isSymbolicLink()).toBe(true);
		expect(readFileSync(realFile, "utf8")).toBe("after\n");

		const loopA = path.join(tempDir, "loop-a");
		const loopB = path.join(tempDir, "loop-b");
		symlinkSync(loopB, loopA);
		symlinkSync(loopA, loopB);
		await expect(atomicWriteUtf8(loopA, "nope")).rejects.toThrow(/symbolic links/i);
	});

	it("rejects cross-process concurrent modification via expectedIdentity in edit tool and applyBatchEdits", async () => {
		const filePath = path.join(tempDir, "shared.ts");
		writeFileSync(filePath, "export const value = 1;\n");

		const idBefore = await captureFileIdentity(filePath);
		expect(idBefore).toBeDefined();
		expect(sameFileIdentity(idBefore!, idBefore!)).toBe(true);

		const editTool = createEditTool(tempDir, {
			beforeCommit: (absPath) => {
				writeFileSync(absPath, "export const value = 999; // external process edit\n");
			},
		});

		await expect(
			editTool.execute("call-1", { path: "shared.ts", edits: [{ oldText: "value = 1", newText: "value = 2" }] }),
		).rejects.toThrow(/modified concurrently/i);

		expect(readFileSync(filePath, "utf8")).toBe("export const value = 999; // external process edit\n");
		expect(readdirSync(tempDir).filter((f) => f.endsWith(".tmp"))).toEqual([]);

		// Same anti-TOCTOU protection in applyBatchEdits
		const batchFile = path.join(tempDir, "batch.ts");
		writeFileSync(batchFile, "const x = 'a';\n");
		const batchOutcome = await applyBatchEdits(
			tempDir,
			[{ path: "batch.ts", edits: [{ oldText: "'a'", newText: "'b'" }] }],
			{
				beforeCommit: (absPath) => {
					writeFileSync(absPath, "const x = 'external-winner';\n");
				},
			},
		);
		expect(batchOutcome.kind).toBe("partial_failure");
		if (batchOutcome.kind === "partial_failure") {
			expect(batchOutcome.failedTargets[0]?.error).toMatch(/modified concurrently/i);
		}
		expect(readFileSync(batchFile, "utf8")).toBe("const x = 'external-winner';\n");
	});

	it("writes new files cleanly through createWriteTool using atomicWriteUtf8", async () => {
		const writeTool = createWriteTool(tempDir);
		await writeTool.execute("call-w1", { path: "nested/hello.txt", content: "atomic content\n" });
		expect(readFileSync(path.join(tempDir, "nested/hello.txt"), "utf8")).toBe("atomic content\n");
		expect(readdirSync(path.join(tempDir, "nested")).filter((f) => f.endsWith(".tmp"))).toEqual([]);
	});
});

describe("LSP actions strict TextEdit validation and transactional rollback (Achado 04)", () => {
	it("rejects out-of-bounds positions, inverted ranges (end < start), and overlapping TextEdits", () => {
		const content = "const alpha = 1;\nconst beta = 2;\n";

		expect(() =>
			applyTextEditsToContent(content, [
				{
					range: { start: { line: 0, character: 10 }, end: { line: 0, character: 5 } },
					newText: "bad",
				},
			]),
		).toThrow(/precedes start/i);

		expect(() =>
			applyTextEditsToContent(content, [
				{
					range: { start: { line: 5, character: 0 }, end: { line: 5, character: 1 } },
					newText: "oob",
				},
			]),
		).toThrow(/out of bounds/i);

		expect(() =>
			applyTextEditsToContent(content, [
				{
					range: { start: { line: 0, character: 99 }, end: { line: 0, character: 100 } },
					newText: "oob-char",
				},
			]),
		).toThrow(/exceeds line/i);

		expect(() =>
			applyTextEditsToContent(content, [
				{
					range: { start: { line: 0, character: 6 }, end: { line: 0, character: 11 } },
					newText: "first",
				},
				{
					range: { start: { line: 0, character: 9 }, end: { line: 0, character: 13 } },
					newText: "overlap",
				},
			]),
		).toThrow(/Overlapping LSP TextEdits/i);

		// Valid non-overlapping edits succeed
		const updated = applyTextEditsToContent(content, [
			{ range: { start: { line: 0, character: 6 }, end: { line: 0, character: 11 } }, newText: "gamma" },
			{ range: { start: { line: 1, character: 6 }, end: { line: 1, character: 10 } }, newText: "delta" },
		]);
		expect(updated).toBe("const gamma = 1;\nconst delta = 2;\n");
	});

	it("rolls back all earlier files in reverse order if a later file fails to commit in applyWorkspaceEdit", async () => {
		const ws = path.join(tempDir, "ws");
		mkdirSync(ws, { recursive: true });
		const fileA = path.join(ws, "a.ts");
		const fileB = path.join(ws, "b.ts");
		writeFileSync(fileA, "export const foo = 1;\n");
		writeFileSync(fileB, "export const bar = foo + 1;\n");
		chmodSync(fileA, 0o750);

		const edit = {
			changes: {
				[pathToFileURL(fileA).href]: [
					{ range: { start: { line: 0, character: 13 }, end: { line: 0, character: 16 } }, newText: "baz" },
				],
				[pathToFileURL(fileB).href]: [
					{ range: { start: { line: 0, character: 19 }, end: { line: 0, character: 22 } }, newText: "baz" },
				],
			},
		};

		await expect(
			applyWorkspaceEdit(edit, ws, false, {
				beforeCommitFile: (fp) => {
					if (fp === fileB) throw new Error("simulated disk error on second file");
				},
			}),
		).rejects.toThrow("simulated disk error on second file");

		// File A was already committed, then rolled back cleanly with original content and permissions; no .tmp files remain.
		expect(readFileSync(fileA, "utf8")).toBe("export const foo = 1;\n");
		expect(readFileSync(fileB, "utf8")).toBe("export const bar = foo + 1;\n");
		expect(statSync(fileA).mode & 0o777).toBe(0o750);
		expect(readdirSync(ws).filter((f) => f.endsWith(".tmp"))).toEqual([]);
	});
});
