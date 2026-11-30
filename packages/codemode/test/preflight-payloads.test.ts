import { describe, expect, it } from "vitest";
import { CodemodeSandbox, preflightCodemodeSource, wrapCodemodeSourceWithPayloads } from "../src/index.ts";

describe("codemode preflight and out-of-band payloads (Achado 16)", () => {
	describe("preflightCodemodeSource", () => {
		it("accepts valid scripts and matching payload keys", () => {
			expect(
				preflightCodemodeSource('const x = payloads.template;\nreturn payloads["file-2"];', ["template", "file-2"]),
			).toEqual({ kind: "ok" });
		});

		it("ignores payload-like identifiers inside comments, strings, or property chains", () => {
			const code = [
				"// payloads.commentedOut",
				'const s = "payloads.inString";',
				"const obj = { payloads: { nested: 1 } };",
				"return obj.payloads.nested;",
			].join("\n");
			expect(preflightCodemodeSource(code, [])).toEqual({ kind: "ok" });
		});

		it("detects missing payload keys (dot, bracket, and inside template expressions)", () => {
			expect(preflightCodemodeSource("return payloads.missing;", ["present"])).toEqual({
				kind: "missing_payload_key",
				key: "missing",
			});
			expect(preflightCodemodeSource('return payloads["missing-key"];', ["present"])).toEqual({
				kind: "missing_payload_key",
				key: "missing-key",
			});
			const tplExpr = "$" + "{payloads.missingTpl}";
			expect(preflightCodemodeSource(`return \`prefix ${tplExpr}\`;`, [])).toEqual({
				kind: "missing_payload_key",
				key: "missingTpl",
			});
		});

		it("reports syntax errors with line/column before VM startup", () => {
			const res = preflightCodemodeSource("const a = 1;\nconst b = (;\nreturn a;");
			expect(res.kind).toBe("syntax_error");
			if (res.kind === "syntax_error") {
				expect(res.line).toBeGreaterThanOrEqual(1);
				expect(res.column).toBeGreaterThanOrEqual(1);
				expect(res.message.length).toBeGreaterThan(0);
			}
		});
	});

	describe("QuickJS WASM frozen payloads injection and heap isolation", () => {
		it("injects read-only frozen payloads with quotes, backticks, backslashes, and newlines", async () => {
			const sandbox = new CodemodeSandbox({ memoryLimitBytes: 32 * 1024 * 1024 });
			try {
				const notInterp = "$" + "{notInterp}";
				const raw = `Line 1 "quoted" 'single' \`backtick ${notInterp}\` \\n \\\\ end\nLine 2`;
				const wrapped = wrapCodemodeSourceWithPayloads(
					`
					const frozen = Object.isFrozen(payloads);
					const sameGlobal = globalThis.payloads === payloads;
					try { payloads.script = "mutated"; } catch {}
					return {
						frozen,
						sameGlobal,
						value: payloads.script,
						unchanged: payloads.script === globalThis.payloads.script,
					};
				`,
					{ script: raw },
				);
				const result = await sandbox.execute(wrapped);
				expect(result.ok).toBe(true);
				if (result.ok) {
					expect(result.value).toEqual({
						frozen: true,
						sameGlobal: true,
						value: raw,
						unchanged: true,
					});
				}
			} finally {
				await sandbox.close();
			}
		});

		it("enforces QuickJS WASM memoryLimitBytes isolation", async () => {
			const sandbox = new CodemodeSandbox({ memoryLimitBytes: 4 * 1024 * 1024 });
			try {
				const wrapped = wrapCodemodeSourceWithPayloads(
					'const chunks = []; while (true) chunks.push("x".repeat(256 * 1024));',
					{ note: "bounded" },
				);
				const result = await sandbox.execute(wrapped);
				expect(result.ok).toBe(false);
				if (!result.ok) {
					expect(result.error.kind).toBe("script");
					expect(result.error.message.toLowerCase()).toContain("memory");
				}
			} finally {
				await sandbox.close();
			}
		});
	});
});
