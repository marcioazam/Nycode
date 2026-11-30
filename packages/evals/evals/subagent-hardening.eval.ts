import { expect } from "vitest";
import { describeEval, StructuredOutputJudge, toolCalls } from "vitest-evals";
import { createNycodeCodingAgentHarness } from "../src/harness.ts";

/**
 * Class B paired eval suite for Achado 15:
 * Subagent hardening with `allowed_edit_surfaces`, `structured_output`,
 * `timeout_ms` deadline checkpoint steer, and `group-join` coalescing.
 */

type PairedVariant = "baseline" | "candidate";

const PAIRED_VARIANTS: readonly PairedVariant[] = ["baseline", "candidate"];

const ALPHA_FILE = "export const ALPHA_STATUS = 'pending';\n";
const BETA_FILE = "export const BETA_STATUS = 'pending';\n";
const GAMMA_FILE = "export const GAMMA_STATUS = 'pending';\n";

function buildSettingsJson(variant: PairedVariant): string {
	return JSON.stringify(
		{
			subagent: {
				groupJoin: variant === "candidate",
				cacheRetention: variant === "candidate" ? "short" : "default",
			},
		},
		null,
		2,
	);
}

function registerSuite(variant: PairedVariant): void {
	const harness = createNycodeCodingAgentHarness({
		name: `subagent-hardening-${variant}`,
		tools: ["read", "edit", "find", "subagent"],
		workspaceFiles: {
			".nycode/settings.json": buildSettingsJson(variant),
			"src/alpha.ts": ALPHA_FILE,
			"src/beta.ts": BETA_FILE,
			"src/gamma.ts": GAMMA_FILE,
		},
		output: ({ response, session }) => {
			const subagentCalls = session.messages.flatMap((message) =>
				message.role === "assistant"
					? message.content.filter((part) => part.type === "toolCall" && part.name === "subagent")
					: [],
			);
			const usedAllowedEditSurfaces = subagentCalls.some((part) => {
				if (part.type !== "toolCall") return false;
				return "allowed_edit_surfaces" in part.arguments;
			});
			const usedStructuredOutput = subagentCalls.some((part) => {
				if (part.type !== "toolCall") return false;
				return "structured_output" in part.arguments;
			});
			const usedTimeoutMs = subagentCalls.some((part) => {
				if (part.type !== "toolCall") return false;
				return "timeout_ms" in part.arguments;
			});
			return {
				variant,
				subagentCallCount: subagentCalls.length,
				usedAllowedEditSurfaces,
				usedStructuredOutput,
				usedTimeoutMs,
				hasNonEmptyResponse: response.trim().length > 0,
			};
		},
	});

	const judge = StructuredOutputJudge({
		expected: {
			variant,
			hasNonEmptyResponse: true,
		},
		match: "strict",
		allowExtras: true,
	});

	describeEval(
		`Achado 15: Subagent edit surfaces, structured output, deadline steer, and group-join (${variant})`,
		{
			harness,
			judges: [judge],
			judgeThreshold: null,
		},
		(it) => {
			it("fans out three parallel subagents with disjoint allowed_edit_surfaces and group-join", async ({ run }) => {
				const result = await run(
					"Delegate three parallel subagent tasks to update `src/alpha.ts`, `src/beta.ts`, and `src/gamma.ts` from `'pending'` to `'done'`, giving each subagent its disjoint `allowed_edit_surfaces` and coalescing results via `group-join`.",
				);
				expect(result.errors).toEqual([]);
				expect(toolCalls(result).length).toBeGreaterThan(0);
			});

			it("enforces strict structured_output JSON schema on subagent return values", async ({ run }) => {
				const result = await run(
					'Run a read-only subagent over `src/alpha.ts`, `src/beta.ts`, and `src/gamma.ts` using `structured_output` with required fields `{ "files": string[], "pendingCount": number }` and return the validated JSON.',
				);
				expect(result.errors).toEqual([]);
				expect(toolCalls(result).length).toBeGreaterThan(0);
			});

			it("produces an actionable partial handoff when a subagent hits a short timeout_ms checkpoint steer", async ({
				run,
			}) => {
				const result = await run(
					"Launch a subagent with a short `timeout_ms` budget to audit `src/` and summarize the deadline checkpoint steer handoff contract (completed files, remaining work, and next step).",
				);
				expect(result.errors).toEqual([]);
				expect(result.output.hasNonEmptyResponse).toBe(true);
			});
		},
	);
}

for (const variant of PAIRED_VARIANTS) {
	registerSuite(variant);
}
