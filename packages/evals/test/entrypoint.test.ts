import { mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
	assertInternalDependenciesHideDocumentation,
	chownTree,
	resolveTaskTimeoutMs,
	restoreArtifactOwnership,
	runBounded,
} from "../docker/entrypoint.ts";

describe("eval docker entrypoint assertInternalDependenciesHideDocumentation (U10F-001)", () => {
	function withScope(files: readonly string[], check: (scope: string) => void): void {
		const scope = mkdtempSync(join(tmpdir(), "nycode-eval-scope-"));
		try {
			for (const file of files) {
				mkdirSync(join(scope, file, ".."), { recursive: true });
				writeFileSync(join(scope, file), "x");
			}
			check(scope);
		} finally {
			rmSync(scope, { recursive: true });
		}
	}

	it("lets the with_docs coding-agent keep its documentation", () => {
		withScope(["coding-agent/README.md", "coding-agent/docs/models.md", "ai/dist/index.js"], (scope) => {
			expect(() => assertInternalDependenciesHideDocumentation(scope, join(scope, "coding-agent"))).not.toThrow();
		});
	});

	it("rejects documentation or source in any other internal dependency", () => {
		withScope(["coding-agent/dist/index.js", "ai/README.md"], (scope) => {
			expect(() => assertInternalDependenciesHideDocumentation(scope, join(scope, "coding-agent"))).toThrow(
				"model-visible: ai/README.md",
			);
		});
		withScope(["tui/src/index.ts"], (scope) => {
			expect(() => assertInternalDependenciesHideDocumentation(scope, join(scope, "coding-agent"))).toThrow(
				"model-visible: tui/src",
			);
		});
	});
});

describe("eval docker entrypoint chownTree (U10F-013)", () => {
	it("re-owns a tree the sandbox user wrote to without following the symlinks it planted", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-eval-artifacts-"));
		try {
			mkdirSync(join(root, "nested"));
			writeFileSync(join(root, "nested", "vitest.json"), "{}");
			// A link to a path that does not exist: chown (which follows links) fails on it, lchown does not.
			symlinkSync(join(root, "missing-target"), join(root, "planted-link"));
			const { uid, gid } = statSync(root);
			expect(() => chownTree(root, uid, gid)).not.toThrow();
		} finally {
			rmSync(root, { recursive: true });
		}
	});
});

describe("eval docker entrypoint resolveTaskTimeoutMs (soteiros F1)", () => {
	it("defaults to 30 minutes and accepts a positive integer override", () => {
		expect(resolveTaskTimeoutMs({})).toBe(1_800_000);
		expect(resolveTaskTimeoutMs({ NYCODE_EVAL_TASK_TIMEOUT_MS: "1" })).toBe(1);
	});

	it.each(["0", "abc", "", "-5", "1.5"])("rejects %j", (value) => {
		expect(() => resolveTaskTimeoutMs({ NYCODE_EVAL_TASK_TIMEOUT_MS: value })).toThrow(
			"NYCODE_EVAL_TASK_TIMEOUT_MS must be a positive integer.",
		);
	});
});

describe("eval docker entrypoint runBounded (soteiros F1, F2)", () => {
	const options = { cwd: tmpdir(), env: process.env, timeoutMs: 10_000 };

	it("kills a busy child that ignores SIGTERM at the limit and still runs the cleanup", () => {
		// The child spins for at most 10 s, so a missing limit or kill signal fails this test instead of hanging it.
		const busy = "process.on('SIGTERM', () => {}); const end = Date.now() + 10_000; while (Date.now() < end) {}";
		const cleanup = vi.fn();
		const started = Date.now();

		let failure: unknown;
		try {
			runBounded(process.execPath, ["-e", busy], { ...options, timeoutMs: 1_000 }, cleanup);
		} catch (error) {
			failure = error;
		}

		expect(failure).toBeInstanceOf(Error);
		expect(failure).toHaveProperty("cause.code", "ETIMEDOUT");
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(Date.now() - started).toBeLessThan(5_000);
	});

	it("returns the child's exit status and runs the cleanup once", () => {
		const cleanup = vi.fn();
		expect(runBounded(process.execPath, ["-e", "process.exit(3)"], options, cleanup)).toBe(3);
		expect(cleanup).toHaveBeenCalledTimes(1);
	});

	it("throws when the command cannot start and still runs the cleanup", () => {
		const cleanup = vi.fn();
		expect(() => runBounded(join(tmpdir(), "nycode-eval-missing-command"), [], options, cleanup)).toThrow(
			"failed to run or exceeded",
		);
		expect(cleanup).toHaveBeenCalledTimes(1);
	});
});

describe("eval docker entrypoint restoreArtifactOwnership (soteiros F2)", () => {
	it("does nothing without the host ids and re-owns the tree with them", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-eval-artifacts-"));
		try {
			writeFileSync(join(root, "vitest.json"), "{}");
			const missing = join(root, "missing");
			const { uid, gid } = statSync(root);
			const hostIds = { NYCODE_EVAL_ARTIFACT_UID: String(uid), NYCODE_EVAL_ARTIFACT_GID: String(gid) };

			expect(() => restoreArtifactOwnership(missing, {})).not.toThrow();
			expect(() => restoreArtifactOwnership(root, hostIds)).not.toThrow();
			expect(() => restoreArtifactOwnership(missing, hostIds)).toThrow("ENOENT");
			expect(() => restoreArtifactOwnership(root, { ...hostIds, NYCODE_EVAL_ARTIFACT_UID: "x" })).toThrow(
				"NYCODE_EVAL_ARTIFACT_UID must be a non-negative integer.",
			);
		} finally {
			rmSync(root, { recursive: true });
		}
	});
});
