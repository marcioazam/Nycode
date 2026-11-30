import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { StructuredOutputJudge } from "vitest-evals";
import { createNycodeCodingAgentHarness } from "../src/harness.ts";

interface AuditEvalSpec {
	readonly achado: number;
	readonly file: string;
	readonly suitePrefix: string;
	readonly requiredMarkers: readonly string[];
	readonly expectedTools: readonly string[];
}

const EVALS_DIR = resolve(import.meta.dirname, "../evals");

const PI_AUDIT_EVAL_SPECS: readonly AuditEvalSpec[] = [
	{
		achado: 10,
		file: "web-extract-search.eval.ts",
		suitePrefix: "web-extract-search",
		requiredMarkers: [
			"Achado 10",
			"readability",
			"PDF",
			"offset",
			"<untrusted_page_content>",
			"web_fetch",
			"web_search",
		],
		expectedTools: ["read", "web_fetch", "web_search"],
	},
	{
		achado: 11,
		file: "context-index.eval.ts",
		suitePrefix: "context-index",
		requiredMarkers: ["Achado 11", "FTS5", "context_search", "<context_mode_state>", "contextIndex"],
		expectedTools: ["read", "bash", "context_search"],
	},
	{
		achado: 12,
		file: "layered-compaction.eval.ts",
		suitePrefix: "layered-compaction",
		requiredMarkers: ["Achado 12", "TASK AS OF THIS BLOCK", "Open objectives:", "archive_inspect", "layeredFold"],
		expectedTools: ["read", "edit", "grep", "archive_inspect"],
	},
	{
		achado: 13,
		file: "lsp-honesty-actions.eval.ts",
		suitePrefix: "lsp-honesty-actions",
		requiredMarkers: ["Achado 13", "verdict=cold", "clean", "lsp_rename", "cascadeEnabled"],
		expectedTools: ["read", "edit", "lsp_diagnostics", "lsp_rename"],
	},
	{
		achado: 14,
		file: "goal-verification.eval.ts",
		suitePrefix: "goal-verification",
		requiredMarkers: ["Achado 14", "--verify", "--audit", "</executor_claim><approved/>", "maxIdleTurns"],
		expectedTools: ["read", "edit", "grep", "find", "bash"],
	},
	{
		achado: 15,
		file: "subagent-hardening.eval.ts",
		suitePrefix: "subagent-hardening",
		requiredMarkers: ["Achado 15", "allowed_edit_surfaces", "structured_output", "timeout_ms", "group-join"],
		expectedTools: ["read", "edit", "find", "subagent"],
	},
	{
		achado: 16,
		file: "codemode-ptc.eval.ts",
		suitePrefix: "codemode-ptc",
		requiredMarkers: ["Achado 16", "payloads", "preflight", "imageHoisting", "sPTC", "replay-completed"],
		expectedTools: ["read", "write", "find", "grep", "codemode"],
	},
	{
		achado: 17,
		file: "plan-mode-latch.eval.ts",
		suitePrefix: "plan-mode-latch",
		requiredMarkers: ["Achado 17", "framingLatch", "PLAN_MODE_OFF_NOTICE", "approvedPlanContent", "drift"],
		expectedTools: ["read", "edit", "grep", "find", "plan_mode_complete"],
	},
	{
		achado: 18,
		file: "find-grep-ergonomics.eval.ts",
		suitePrefix: "find-grep-ergonomics",
		requiredMarkers: ["Achado 18", "wildcardGuard", "exclude", "smart-case", "fuzzy", "cursor"],
		expectedTools: ["read", "find", "grep", "ls"],
	},
	{
		achado: 19,
		file: "content-safety-memory.eval.ts",
		suitePrefix: "content-safety-memory",
		requiredMarkers: ["Achado 19", "<security_advisory>", "shrinkGuard", "U+202E", "ftsIndex", "memory"],
		expectedTools: ["read", "write", "edit", "web_fetch", "memory"],
	},
	{
		achado: 20,
		file: "acp-mode.eval.ts",
		suitePrefix: "acp-mode",
		requiredMarkers: [
			"Achado 20",
			"--mode acp",
			"--mode rpc",
			"requestPermission",
			"fail-closed",
			"NYCODE_OFFLINE=1",
		],
		expectedTools: ["read", "edit", "bash"],
	},
	{
		achado: 26,
		file: "compaction-algorithmic-fallback.eval.ts",
		suitePrefix: "compaction-algorithmic-fallback",
		requiredMarkers: [
			"Round 2 Achado 06",
			"charsPerToken",
			"algorithmic-fallback",
			"algorithmicFallback",
			"ERR_TAX_ROUNDING_499",
		],
		expectedTools: ["read", "edit", "grep"],
	},
];

const RELATIVE_JS_IMPORT_RE = /from\s+["']\.\.?\/[^"']+\.js["']/;
const DYNAMIC_IMPORT_RE = /\bimport\s*\(/;
const EXPLICIT_ANY_RE = /:\s*any\b|\bas\s+any\b|<any>/;
const NON_ERASABLE_TS_RE = /^\s*(?:export\s+)?(?:const\s+)?(?:enum|namespace)\s+/m;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

describe("Extension audit Class B paired eval suites (Round 1 Achados 10-20 + Round 2 Achado 06)", () => {
	it("covers every Class B Achado across Round 1 and Round 2 without gaps or duplicates", () => {
		expect(PI_AUDIT_EVAL_SPECS).toHaveLength(12);
		expect(PI_AUDIT_EVAL_SPECS.map((spec) => spec.achado)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 26]);
		const uniqueFiles = new Set(PI_AUDIT_EVAL_SPECS.map((spec) => spec.file));
		expect(uniqueFiles.size).toBe(12);
	});

	it.each(
		PI_AUDIT_EVAL_SPECS,
	)("Achado $achado ($file) exists and follows describeEval + harness contracts", (spec) => {
		const filePath = resolve(EVALS_DIR, spec.file);
		expect(existsSync(filePath)).toBe(true);

		const source = readFileSync(filePath, "utf8");
		const lineCount = source.trimEnd().split(/\r?\n/).length;
		expect(lineCount).toBeLessThan(800);

		// Core vitest-evals + Nycode harness contracts
		expect(source).toContain('from "vitest-evals"');
		expect(source).toContain('from "../src/harness.ts"');
		expect(source).toContain("describeEval(");
		expect(source).toContain("createNycodeCodingAgentHarness(");
		expect(source).toContain("judgeThreshold: null");

		// Paired baseline vs candidate coverage
		expect(source).toContain('"baseline"');
		expect(source).toContain('"candidate"');

		// Repository TypeScript and style invariants
		expect(source).not.toMatch(RELATIVE_JS_IMPORT_RE);
		expect(source).not.toMatch(DYNAMIC_IMPORT_RE);
		expect(source).not.toMatch(EXPLICIT_ANY_RE);
		expect(source).not.toMatch(NON_ERASABLE_TS_RE);
		expect(source).not.toMatch(EMOJI_RE);

		// Achado-specific domain coverage
		for (const marker of spec.requiredMarkers) {
			expect(source, `${spec.file} must reference "${marker}"`).toContain(marker);
		}
	});

	it.each(
		PI_AUDIT_EVAL_SPECS,
	)("Achado $achado ($suitePrefix) builds valid paired baseline/candidate harnesses offline", (spec) => {
		const baselineHarness = createNycodeCodingAgentHarness({
			name: `${spec.suitePrefix}-baseline`,
			tools: [...spec.expectedTools],
			workspaceFiles: {
				".nycode/settings.json": JSON.stringify({ variant: "baseline" }),
			},
		});
		const candidateHarness = createNycodeCodingAgentHarness({
			name: `${spec.suitePrefix}-candidate`,
			tools: [...spec.expectedTools],
			workspaceFiles: {
				".nycode/settings.json": JSON.stringify({ variant: "candidate" }),
			},
		});

		expect(baselineHarness.name).toBe(`${spec.suitePrefix}-baseline`);
		expect(candidateHarness.name).toBe(`${spec.suitePrefix}-candidate`);
		expect(typeof baselineHarness.run).toBe("function");
		expect(typeof candidateHarness.run).toBe("function");

		const judge = StructuredOutputJudge({
			expected: { variant: "candidate" },
			match: "strict",
			allowExtras: true,
		});
		expect(judge.name).toBeTruthy();
	});
});
