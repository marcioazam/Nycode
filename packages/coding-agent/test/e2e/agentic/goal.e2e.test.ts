// /goal: the evaluator is a model request the fake provider answers with a scripted verdict; `-p` maps the outcome to
// the exit code (docs/cli.md "Goal in print mode") and `--mode json` ends with a `goal_result` record.
import { expect } from "vitest";
import { jsonLines, runCli } from "../support/cli.ts";
import { lastUserText, reply } from "../support/fake-llm.ts";
import {
	agentTurns,
	IMPOSSIBLE,
	isEvaluatorRequest,
	MET,
	NOT_MET,
	type Rec,
	scriptVerdicts,
	agenticTest as test,
} from "./helpers.ts";

const goalResult = (records: Rec[]): Rec | undefined => records.find((r) => r.type === "goal_result");

test("E1-1 a met goal exits 0 with goal_result met after one judged turn", async ({ llm, box }) => {
	scriptVerdicts(llm, MET("the transcript shows DONE-MARK"));
	llm.script(reply("DONE-MARK reached"));
	const run = await runCli(box, ["--mode", "json", "-p", "/goal print DONE-MARK"]);
	expect(run.code, run.stderr).toBe(0);
	const records = jsonLines(run.stdout);
	expect(records.at(-1)).toMatchObject({ type: "goal_result", state: "met", iterations: 1 });
	expect(run.stderr).toContain("Objetivo definido: print DONE-MARK");
	// The kickoff turn carries the condition; the evaluator got a separate request with the condition and transcript.
	const [kickoff] = llm.turns();
	expect(kickoff && lastUserText(kickoff)).toContain('condition: "print DONE-MARK"');
	const judge = llm.requests.filter(isEvaluatorRequest);
	expect(judge).toHaveLength(1);
	expect(lastUserText(judge[0] as NonNullable<(typeof judge)[0]>)).toContain(
		"<goal_condition>\nprint DONE-MARK\n</goal_condition>",
	);
	expect(lastUserText(judge[0] as NonNullable<(typeof judge)[0]>)).toContain("DONE-MARK reached");
});

test("E1-1 text mode: a met goal prints the answer and exits 0", async ({ llm, box }) => {
	scriptVerdicts(llm, MET("ok"));
	llm.script(reply("TEXT-MODE-ANSWER"));
	const run = await runCli(box, ["-p", "/goal answer"]);
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).toContain("TEXT-MODE-ANSWER");
});

test("E1-1 a not-met verdict feeds its reason back as the next turn; the second verdict meets the goal (iterations 2)", async ({
	llm,
	box,
}) => {
	scriptVerdicts(llm, NOT_MET("STILL-MISSING-PIECE"), MET("now complete"));
	llm.script(reply("first attempt"), reply("second attempt"));
	const run = await runCli(box, ["--mode", "json", "-p", "/goal finish the thing"]);
	expect(run.code, run.stderr).toBe(0);
	expect(goalResult(jsonLines(run.stdout))).toMatchObject({ state: "met", iterations: 2 });
	const turns = agentTurns(llm);
	expect(turns).toHaveLength(2);
	expect(lastUserText(turns[1] as NonNullable<(typeof turns)[0]>)).toMatch(
		/Goal not yet met \(turn 1[^)]*\): STILL-MISSING-PIECE\nGoal: finish the thing/,
	);
});

test("E1-1 over RPC /goal runs the loop and records the achieved goal in the transcript", async ({
	llm,
	startRpcWith,
}) => {
	scriptVerdicts(llm, MET("RPC-EVIDENCE"));
	llm.script(reply("rpc goal turn"));
	const rpc = startRpcWith();
	const response = await rpc.request({ type: "prompt", message: "/goal reply with a sentence" });
	expect(response).toMatchObject({ success: true });
	const achieved = await rpc.proc.waitForRecord(
		"the achieved goal message",
		(r) => r.type === "message_end" && JSON.stringify(r.message).includes('"kind":"achieved"'),
		30_000,
	);
	expect(JSON.stringify(achieved.message)).toContain("RPC-EVIDENCE");
	expect(llm.requests.filter(isEvaluatorRequest)).toHaveLength(1);
});

test("E1-2 an impossible verdict exits 3 with goal_result impossible", async ({ llm, box }) => {
	scriptVerdicts(llm, IMPOSSIBLE("mars is unreachable from this sandbox"));
	llm.script(reply("I tried"));
	const run = await runCli(box, ["--mode", "json", "-p", "/goal reach mars"]);
	expect(run.code, run.stderr).toBe(3);
	expect(goalResult(jsonLines(run.stdout))).toMatchObject({ state: "impossible", iterations: 1 });
	expect(agentTurns(llm)).toHaveLength(1);
});

test("E1-2 an exhausted --budget-tokens exits 6 with goal_result budget, no further turn", async ({ llm, box }) => {
	scriptVerdicts(llm, NOT_MET("not yet"));
	llm.script(reply("attempt one"), reply("MUST-NOT-RUN"));
	const run = await runCli(box, ["--mode", "json", "-p", "/goal --budget-tokens 20 never satisfied"]);
	expect(run.code, run.stderr).toBe(6);
	expect(goalResult(jsonLines(run.stdout))).toMatchObject({ state: "budget", iterations: 1 });
	expect(agentTurns(llm)).toHaveLength(1);
});

test("E1-2 --max-budget-usd with a priced model stops the run after the first turn (exit 1, budget message)", async ({
	llm,
	box,
}) => {
	llm.script(reply("one priced turn"), reply("MUST-NOT-RUN"));
	const run = await runCli(box, ["--model", "fake/mcost", "--max-budget-usd", "0.00001", "-p", "hi"]);
	expect(run.code).toBe(1);
	expect(run.stderr).toContain("Budget limit reached");
	expect(agentTurns(llm)).toHaveLength(1);
});

test("E1-2 a provider error keeps its exit code 1: never replaced by the goal codes", async ({ llm, box }) => {
	box.setSettings({ retry: { enabled: false }, harness: { autoResume: false } });
	scriptVerdicts(llm, MET("unused"));
	llm.script({ kind: "error", status: 500, message: "GOAL-RUN-BROKE" });
	const run = await runCli(box, ["-p", "/goal anything"]);
	expect(run.code).toBe(1);
	expect(`${run.stdout}${run.stderr}`).toContain("GOAL-RUN-BROKE");
});

test("E1-1 a condition over 4000 characters is refused without a model request", async ({ llm, box }) => {
	const run = await runCli(box, ["-p", `/goal ${"x".repeat(4001)}`]);
	expect(`${run.stdout}${run.stderr}`).toContain("limitada a 4000");
	expect(llm.requests).toHaveLength(0);
});
