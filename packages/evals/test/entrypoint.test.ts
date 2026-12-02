import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assertInternalDependenciesHideDocumentation, parseId } from "../docker/entrypoint.ts";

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

describe("eval docker entrypoint parseId (S03R1-1)", () => {
	it("accepts UID/GID 0 for artifact ownership when allowZero is enabled", () => {
		const env = { NYCODE_EVAL_ARTIFACT_UID: "0", NYCODE_EVAL_ARTIFACT_GID: "0" };
		expect(parseId("NYCODE_EVAL_ARTIFACT_UID", { allowZero: true, env })).toBe(0);
		expect(parseId("NYCODE_EVAL_ARTIFACT_GID", { allowZero: true, env })).toBe(0);
	});

	it("rejects UID/GID 0 for the sandbox user by default", () => {
		const env = { NYCODE_EVAL_SANDBOX_UID: "0", NYCODE_EVAL_SANDBOX_GID: "0" };
		expect(() => parseId("NYCODE_EVAL_SANDBOX_UID", { env })).toThrow(/positive integer/);
		expect(() => parseId("NYCODE_EVAL_SANDBOX_GID", { env })).toThrow(/positive integer/);
	});

	it("accepts positive integer IDs and rejects empty, negative, or non-integer values", () => {
		expect(parseId("NYCODE_EVAL_SANDBOX_UID", { env: { NYCODE_EVAL_SANDBOX_UID: "65532" } })).toBe(65532);
		expect(parseId("NYCODE_EVAL_ARTIFACT_UID", { allowZero: true, env: { NYCODE_EVAL_ARTIFACT_UID: "1000" } })).toBe(
			1000,
		);
		for (const invalid of [undefined, "", " ", "-1", "1.5", "abc", "1e2"]) {
			expect(() =>
				parseId("NYCODE_EVAL_ARTIFACT_UID", { allowZero: true, env: { NYCODE_EVAL_ARTIFACT_UID: invalid } }),
			).toThrow();
		}
	});
});
