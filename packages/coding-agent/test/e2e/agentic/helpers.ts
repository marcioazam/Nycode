// Shared pieces of the agentic-flow scenarios (goal, plan, delegation, skills, hooks, reload).

import { sessionTest } from "../sessions/session-helpers.ts";
import { type FakeLlm, type RecordedRequest, reply, systemText } from "../support/fake-llm.ts";
import { type Rpc, startRpc } from "../support/rpc.ts";
import { NO_RECOVERY } from "../support/sandbox.ts";

export type Rec = Record<string, unknown>;

/** The goal evaluator's request: its system prompt is the stop-condition instructions (OpenAI models get text JSON). */
export const isEvaluatorRequest = (request: RecordedRequest): boolean =>
	systemText(request).includes("evaluating a stop-condition hook");

/** Answers the goal evaluator with the given verdict replies in order (the last one repeats); never consumes the script. */
export function scriptVerdicts(llm: FakeLlm, ...verdicts: object[]): void {
	let next = 0;
	llm.route((request) => {
		if (!isEvaluatorRequest(request)) return undefined;
		const verdict = verdicts[Math.min(next, verdicts.length - 1)];
		next++;
		return reply(JSON.stringify(verdict));
	});
}

/** The agent's own model requests: neither session-title nor goal-evaluator calls. */
export const agentTurns = (llm: FakeLlm): RecordedRequest[] => llm.turns().filter((r) => !isEvaluatorRequest(r));

export const MET = (reason: string): object => ({ ok: true, reason });
export const NOT_MET = (reason: string): object => ({ ok: false, reason });
export const IMPOSSIBLE = (reason: string): object => ({ ok: false, impossible: true, reason });

/** Keeps `subagent`, `memory` and `lsp_*` in a headless (-p) run: harness.headless.lean hides them by default. */
export const HEADLESS_ALL_TOOLS = { harness: { headless: { tools: "all" } } };

/** A provider error ends the run, and a headless run still offers `subagent`. */
export const NO_RECOVERY_ALL_TOOLS = {
	...NO_RECOVERY,
	harness: { ...NO_RECOVERY.harness, headless: { tools: "all" } },
};

/** A child that fails is not respawned (the respawn waits 20 s and again 20+ s before giving the error back). */
export const NO_RESPAWN = { NYCODE_SUBAGENT_RESPAWN: "0" };

/** The `message` of every `notify` request an extension sent over RPC. */
export const notifications = (records: readonly Rec[]): string[] =>
	records.filter((r) => r.type === "extension_ui_request" && r.method === "notify").map((r) => String(r.message));

/** `sessionTest` plus `startRpcWith`: starts an RPC server on the test's sandbox (after the test configured it). */
export const agenticTest = sessionTest.extend<{ startRpcWith: (args?: string[], env?: Record<string, string>) => Rpc }>(
	{
		startRpcWith: async ({ box }, use) => {
			const started: Rpc[] = [];
			await use((args = [], env) => {
				const rpc = startRpc(box, args, env);
				started.push(rpc);
				return rpc;
			});
			for (const rpc of started) await rpc.close();
		},
	},
);
