import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface AuditEvalSpec {
	readonly achado: number;
	readonly file: string;
	readonly requiredMarkers: readonly string[];
}

const EVALS_DIR = resolve(import.meta.dirname, "../evals");

// Only the Round 2 suite lives on this branch: the Round 1 paired suites are not part of this tree.
const AUDIT_EVAL_SPECS: readonly AuditEvalSpec[] = [
	{
		achado: 26,
		file: "compaction-algorithmic-fallback.eval.ts",
		requiredMarkers: [
			"Round 2 Achado 06",
			"charsPerToken",
			"algorithmic-fallback",
			"algorithmicFallback",
			"maxContextTokens",
			"ERR_TAX_ROUNDING_499",
		],
	},
];

const RELATIVE_JS_IMPORT_RE = /from\s+["']\.\.?\/[^"']+\.js["']/;
const DYNAMIC_IMPORT_RE = /\bimport\s*\(/;
// regex matching explicit-`any` syntax in audited sources; not a type annotation
const EXPLICIT_ANY_RE = /:\s*any\b|\bas\s+any\b|<any>/;
const NON_ERASABLE_TS_RE = /^\s*(?:export\s+)?(?:const\s+)?(?:enum|namespace)\s+/m;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

describe("Extension audit Class B paired eval suites (Round 2 Achado 06)", () => {
	it.each(AUDIT_EVAL_SPECS)("Achado $achado ($file) exists and follows describeEval + harness contracts", (spec) => {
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
});
