import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyAttestation, verifyAcceptance } from "../../src/extensions/subagent/core/hardening/acceptance.ts";
import {
	ALLOWED_EDIT_SURFACES_ENV,
	enforceChildEditSurface,
	isPathWithinEditSurfaces,
	maskSecrets,
	parseAllowedEditSurfacesSection,
	serializeEditSurfacesEnv,
	validateEditSurfaces,
} from "../../src/extensions/subagent/core/hardening/edit-surfaces.ts";
import {
	lintJsonSchemaUnsatisfiability,
	resolveStructuredOutput,
	validateAgainstJsonSchema,
} from "../../src/extensions/subagent/core/hardening/structured-output.ts";

describe("subagent structured output, edit surfaces, and acceptance (Achado 15)", () => {
	const tempDirs: string[] = [];

	afterEach(() => {
		for (const dir of tempDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	describe("structured output linter and bounded repair loop", () => {
		it("flags unsatisfiable JSON Schemas statically before calling any model", async () => {
			const missingRequired = lintJsonSchemaUnsatisfiability({
				type: "object",
				properties: { a: { type: "string" } },
				required: ["a", "ghost"],
				additionalProperties: false,
			});
			expect(missingRequired.some((d) => d.includes("ghost"))).toBe(true);

			const badRange = lintJsonSchemaUnsatisfiability({
				type: "object",
				properties: {
					count: { type: "number", minimum: 10, maximum: 5 },
					name: { type: "string", minLength: 8, maxLength: 3 },
				},
			});
			expect(badRange.some((d) => d.includes("minimum"))).toBe(true);
			expect(badRange.some((d) => d.includes("minLength"))).toBe(true);

			// Excessive depth
			let deep: Record<string, unknown> = { type: "string" };
			for (let i = 0; i < 20; i++) deep = { type: "object", properties: { next: deep } };
			expect(lintJsonSchemaUnsatisfiability(deep, 8).some((d) => d.includes("depth"))).toBe(true);

			const requestRepair = vi.fn();
			const res = await resolveStructuredOutput({
				schema: { type: "object", properties: {}, required: ["x"], additionalProperties: false },
				initialOutput: "{}",
				requestRepair,
			});
			expect(res.kind).toBe("schema_unsatisfiable");
			expect(requestRepair).not.toHaveBeenCalled();
		});

		it("repairs invalid output in at most 2 bounded tool-less attempts", async () => {
			const schema = {
				type: "object",
				properties: { status: { type: "string", enum: ["ok", "fail"] }, count: { type: "integer", minimum: 0 } },
				required: ["status", "count"],
				additionalProperties: false,
			};

			const requestRepair = vi
				.fn<(prompt: string, attempt: number) => Promise<string>>()
				.mockResolvedValueOnce('{"status":"ok"}')
				.mockResolvedValueOnce('{"status":"ok","count":3}');

			const okResult = await resolveStructuredOutput({
				schema,
				initialOutput: "not json at all",
				requestRepair,
			});
			expect(okResult).toEqual({ kind: "valid", value: { status: "ok", count: 3 }, repairAttempts: 2 });
			expect(requestRepair).toHaveBeenCalledTimes(2);

			// Never exceeds 2 repairs even when caller asks for more
			const alwaysBad = vi.fn(async () => "still invalid");
			const failed = await resolveStructuredOutput({
				schema,
				initialOutput: "bad",
				maxRepairAttempts: 5,
				requestRepair: alwaysBad,
			});
			expect(failed.kind).toBe("validation_failed");
			if (failed.kind === "validation_failed") {
				expect(failed.repairAttempts).toBe(2);
			}
			expect(alwaysBad).toHaveBeenCalledTimes(2);
		});

		it("validates safe string patterns and rejects overly long or nested-quantifier regex patterns", () => {
			expect(validateAgainstJsonSchema("abc-123", { type: "string", pattern: "^[a-z]+-[0-9]+$" })).toEqual([]);
			expect(validateAgainstJsonSchema("bad", { type: "string", pattern: "^[0-9]+$" })).toHaveLength(1);
			// Construct nested-quantifier test fixture via char codes so static ReDoS scanners do not treat it as an executed regex literal.
			const unsafeNested = validateAgainstJsonSchema("aaaaaaaaaaaaaaaaaaaa!", {
				type: "string",
				pattern: String.fromCharCode(40, 97, 43, 41, 43, 36),
			});
			expect(unsafeNested[0]).toContain("unsafe or overly long");
			const tooLong = validateAgainstJsonSchema("x", {
				type: "string",
				pattern: "a".repeat(300),
			});
			expect(tooLong[0]).toContain("unsafe or overly long");
		});
	});

	describe("allowed_edit_surfaces and maskSecrets", () => {
		it("rejects absolutes, traversal, and root wildcards while masking secrets in diagnostics", () => {
			const token = "sk-proj-secretValue1234567890";
			const ghp = "ghp_abcdef123456789012345678";
			expect(maskSecrets(`use ${token} and ${ghp}`)).not.toContain(token);
			expect(maskSecrets(`use ${token} and ${ghp}`)).not.toContain(ghp);

			const bad = validateEditSurfaces([`/etc/${token}`, "../escape", ".", "**/*", "src/ok.ts"]);
			expect(bad.kind).toBe("invalid");
			if (bad.kind === "invalid") {
				const joined = bad.diagnostics.join("\n");
				expect(joined).toContain("absolute");
				expect(joined).toContain("..");
				expect(joined).toContain("root-wide");
				expect(joined).not.toContain(token);
				expect(joined).toContain("[REDACTED_SECRET]");
			}

			const good = validateEditSurfaces(["packages/coding-agent/src/extensions/subagent/**", "docs/notes.md"]);
			expect(good.kind).toBe("valid");
		});

		it("parses ## Allowed edit surfaces section and enforces child tool_call writes", () => {
			const surfaces = parseAllowedEditSurfacesSection(
				"Fix bug.\n\n## Allowed edit surfaces\n- `src/modA/**`\n- src/index.ts\n\n## Notes\nDo not touch other files.",
			);
			expect(surfaces).toEqual(["src/modA/**", "src/index.ts"]);

			const cwd = "/tmp/workspace";
			expect(isPathWithinEditSurfaces("src/modA/nested/file.ts", cwd, surfaces!)).toBe(true);
			expect(isPathWithinEditSurfaces("src/index.ts", cwd, surfaces!)).toBe(true);
			expect(isPathWithinEditSurfaces("src/modB/other.ts", cwd, surfaces!)).toBe(false);
			expect(isPathWithinEditSurfaces("../outside.ts", cwd, surfaces!)).toBe(false);

			const env = serializeEditSurfacesEnv(surfaces!);
			expect(env[ALLOWED_EDIT_SURFACES_ENV]).toBeDefined();
			expect(enforceChildEditSurface("write", { path: "src/modA/a.ts" }, cwd, env)).toEqual({ kind: "allow" });
			expect(enforceChildEditSurface("edit", { path: "src/modB/b.ts" }, cwd, env).kind).toBe("block");
			expect(enforceChildEditSurface("read", { path: "src/modB/b.ts" }, cwd, env)).toEqual({ kind: "allow" });
		});
	});

	describe("acceptance status (none vs attested vs verified)", () => {
		it("distinguishes none, self-reported attested, and independently verified without shell: true", async () => {
			expect(classifyAttestation("")).toEqual({ kind: "none" });
			expect(classifyAttestation("Still investigating the issue.")).toEqual({ kind: "none" });

			const attested = classifyAttestation("Implemented the feature and all tests pass.");
			expect(attested.kind).toBe("attested");

			const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-acceptance-test-"));
			tempDirs.push(dir);
			fs.writeFileSync(path.join(dir, "output.txt"), "hello", "utf8");

			const verified = await verifyAcceptance({
				cwd: dir,
				output: "Implemented output.txt",
				files: ["output.txt"],
				commands: [{ command: process.execPath, args: ["-e", "process.exit(0)"] }],
			});
			expect(verified).toEqual({
				kind: "verified",
				checkedFiles: ["output.txt"],
				checksPassed: 2,
			});

			// Failed independent verification never falsely claims verified
			const failedVerify = await verifyAcceptance({
				cwd: dir,
				output: "Completed successfully",
				files: ["output.txt"],
				commands: [{ command: process.execPath, args: ["-e", "process.exit(1)"] }],
			});
			expect(failedVerify.kind).toBe("attested");
		});
	});
});
