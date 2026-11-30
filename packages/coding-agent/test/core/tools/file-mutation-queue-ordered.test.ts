import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyBatchEdits } from "../../../src/core/tools/edit.ts";
import { withOrderedFileMutationQueues } from "../../../src/core/tools/file-mutation-queue.ts";

let tempDir: string;

beforeEach(() => {
	tempDir = mkdtempSync(path.join(tmpdir(), "nycode-ordered-queue-"));
});

afterEach(() => {
	rmSync(tempDir, { recursive: true, force: true });
});

describe("withOrderedFileMutationQueues", () => {
	it("serializes concurrent cross-ordered [a, b] and [b, a] mutations without deadlock", async () => {
		const fileA = path.join(tempDir, "a.txt");
		const fileB = path.join(tempDir, "b.txt");
		writeFileSync(fileA, "init\n");
		writeFileSync(fileB, "init\n");

		const events: string[] = [];

		const op1 = withOrderedFileMutationQueues([fileA, fileB], async () => {
			events.push("op1:start");
			await new Promise((resolve) => setTimeout(resolve, 25));
			events.push("op1:end");
			return "first";
		});

		const op2 = withOrderedFileMutationQueues([fileB, fileA], async () => {
			events.push("op2:start");
			await new Promise((resolve) => setTimeout(resolve, 10));
			events.push("op2:end");
			return "second";
		});

		const results = await Promise.all([op1, op2]);
		expect(results).toEqual(["first", "second"]);
		expect(events).toEqual(["op1:start", "op1:end", "op2:start", "op2:end"]);
	});

	it("deduplicates duplicate paths and symlinks targeting the same file without self-deadlock", async () => {
		const realFile = path.join(tempDir, "real.txt");
		const linkFile = path.join(tempDir, "link.txt");
		writeFileSync(realFile, "content");
		symlinkSync(realFile, linkFile);

		const result = await withOrderedFileMutationQueues([realFile, linkFile, realFile], async () => "no-deadlock");
		expect(result).toBe("no-deadlock");
	});

	it("runs empty path lists immediately", async () => {
		expect(await withOrderedFileMutationQueues([], async () => 42)).toBe(42);
	});
});

describe("applyBatchEdits", () => {
	it("returns ok outcome when all targets succeed", async () => {
		writeFileSync(path.join(tempDir, "one.txt"), "hello world\n");
		writeFileSync(path.join(tempDir, "two.txt"), "foo bar\n");

		const outcome = await applyBatchEdits(tempDir, [
			{ path: "one.txt", edits: [{ oldText: "world", newText: "nycode" }] },
			{ path: "two.txt", edits: [{ oldText: "bar", newText: "baz" }] },
		]);

		expect(outcome).toEqual({ kind: "ok", modifiedPaths: ["one.txt", "two.txt"] });
		expect(readFileSync(path.join(tempDir, "one.txt"), "utf8")).toBe("hello nycode\n");
		expect(readFileSync(path.join(tempDir, "two.txt"), "utf8")).toBe("foo baz\n");
	});

	it("returns structured partial_failure separating modifiedPaths and failedTargets with recoveryHint", async () => {
		writeFileSync(path.join(tempDir, "good.txt"), "alpha beta\n");
		writeFileSync(path.join(tempDir, "bad.txt"), "gamma delta\n");

		const outcome = await applyBatchEdits(tempDir, [
			{ path: "good.txt", edits: [{ oldText: "beta", newText: "BETA" }] },
			{ path: "bad.txt", edits: [{ oldText: "nonexistent", newText: "X" }] },
		]);

		expect(outcome.kind).toBe("partial_failure");
		if (outcome.kind === "partial_failure") {
			expect(outcome.modifiedPaths).toEqual(["good.txt"]);
			expect(outcome.failedTargets).toHaveLength(1);
			expect(outcome.failedTargets[0]?.path).toBe("bad.txt");
			expect(outcome.recoveryHint).toContain("good.txt");
			expect(outcome.recoveryHint).toContain("bad.txt");
		}
		expect(readFileSync(path.join(tempDir, "good.txt"), "utf8")).toBe("alpha BETA\n");
	});
});
