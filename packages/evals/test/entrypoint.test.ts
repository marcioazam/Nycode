import { describe, expect, it } from "vitest";
import { parseId } from "../docker/entrypoint.ts";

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
