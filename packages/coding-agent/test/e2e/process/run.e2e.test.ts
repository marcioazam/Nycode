// The `run` and `task_stop` tools (extension `run`): background shell jobs the model starts, follows and stops, and the
// notice that wakes the model when a job it awaits finishes. -p needs harness.headless.tools=all to offer `run`.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli, waitFor } from "../support/cli.ts";
import { type FakeLlm, lastUserText, reply, startFakeLlm, toolCall, userTexts } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS, followId, HEADLESS_ALL, liveCommands, toolEnds, turnAt } from "./helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm, settings: { ...HEADLESS_ALL, ...ALLOW_MUTATIONS } });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const START_ID = /iniciado (\S+)/;
/** `-p` in JSON mode: the tool results with their error flag. */
const runJson = async () => {
	const run = await runCli(box, ["--mode", "json", "-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	return toolEnds(jsonLines(run.stdout));
};

describe("run tool", () => {
	test("E2-1 start returns an id at once; wait reports state, exit code and output; tail takes the last lines; list shows it", async () => {
		followId(
			llm,
			toolCall("run", { action: "start", command: "printf 'L1\\nL2\\nL3\\n'; exit 3", name: "job" }),
			START_ID,
			[
				(id) => toolCall("run", { action: "wait", id, timeout_s: 20 }),
				(id) => toolCall("run", { action: "tail", id, lines: 2 }),
				() => toolCall("run", { action: "list" }),
				() => reply("RUN-DONE"),
			],
		);
		const [start, wait, tail, list] = await runJson();
		expect(start).toMatchObject({ name: "run", isError: false });
		expect(start?.text).toMatch(/^iniciado \S+ \(pid \d+\)\nlog: .*\.log\n/);
		expect(wait?.isError).toBe(false);
		expect(wait?.text).toMatch(/\[shell\] failed exit 3 · .* · job/);
		expect(wait?.text).toContain("L1\nL2\nL3");
		expect(tail?.text).toContain("L2\nL3");
		expect(tail?.text).not.toContain("L1");
		expect(list?.text).toMatch(/\[shell\] failed exit 3 · .* · job/);
	});

	test("E2-2 stop sends SIGINT: the job ends as stopped and its process is gone", async () => {
		followId(llm, toolCall("run", { action: "start", command: "exec sleep 61.31", name: "sleeper" }), START_ID, [
			(id) => toolCall("run", { action: "stop", id }),
			(id) => toolCall("run", { action: "wait", id, timeout_s: 20 }),
			() => reply("STOP-DONE"),
		]);
		const [start, stop, wait] = await runJson();
		expect(start?.isError).toBe(false);
		expect(stop?.text).toMatch(/^parando \S+: SIGINT agora/);
		expect(wait?.text).toMatch(/\[shell\] stopped sinal SIGINT/);
		await waitFor("the sleep process to be gone", () => liveCommands("sleep\x0061.31").length === 0);
	});

	test("E2-3 an unknown id, a missing id or command, and a stop on a finished job are errors the model reads", async () => {
		followId(llm, toolCall("run", { action: "start", command: "true", name: "quick" }), START_ID, [
			(id) => toolCall("run", { action: "wait", id, timeout_s: 20 }),
			(id) => toolCall("run", { action: "stop", id }),
			() => toolCall("run", { action: "tail", id: "nope" }),
			() => toolCall("run", { action: "wait" }),
			() => toolCall("run", { action: "start" }),
			() => toolCall("task_stop", { task_id: "nope" }),
			() => toolCall("task_stop", {}),
			() => reply("ERRORS-DONE"),
		]);
		const [, wait, stop, tail, noId, noCommand, taskStop, noTaskId] = await runJson();
		expect(wait).toMatchObject({ isError: false });
		expect(wait?.text).toContain("[shell] done exit 0");
		expect(stop).toMatchObject({ isError: true });
		expect(stop?.text).toMatch(/ não está rodando$/);
		expect(tail).toMatchObject({ isError: true, text: "run desconhecido: nope" });
		expect(noId).toMatchObject({ isError: true, text: "falta id" });
		expect(noCommand).toMatchObject({ isError: true, text: "start precisa de command" });
		expect(taskStop).toMatchObject({ name: "task_stop", isError: true });
		expect(taskStop?.text).toContain("No background command with ID nope");
		expect(noTaskId).toMatchObject({ name: "task_stop", isError: true });
		expect(noTaskId?.text).toContain("task_id is required");
	});

	test("E2-4 the default -p run does not offer run or task_stop (headless lean)", async () => {
		box.setSettings({ ...ALLOW_MUTATIONS, harness: { headless: { tools: "lean" } } });
		llm.script(toolCall("run", { action: "list" }), reply("NO-RUN"));
		const run = await runCli(box, ["--mode", "json", "-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		expect(toolEnds(jsonLines(run.stdout))[0]).toMatchObject({ isError: true, text: "Tool run not found" });
	});

	// headless-lean item 11 (docs/specs/0002-headless-lean.md)
	test("E2-4b a -p prompt naming `run` gets the missing-tool note after it; tools all, missingTool false, the variable at 0 and `ls` get none", async () => {
		const note = "The request names `run`, which is not available in this non-interactive session.";
		const ask = "Start `python3 job.py` with the `run` tool.";
		const sent = async (prompt: string, env: Record<string, string> = {}) => {
			llm.script(reply("OK"));
			const run = await runCli(box, ["-p", prompt], { env });
			expect(run.code, run.stderr).toBe(0);
			const request = llm.turns().at(-1);
			if (!request) throw new Error("the model got no request");
			return userTexts(request).join("\n");
		};
		expect(await sent(ask)).not.toContain(note); // beforeEach: tools all keeps `run` active
		box.setSettings({ ...ALLOW_MUTATIONS, harness: { headless: { tools: "lean" } } });
		const lean = await sent(ask);
		expect(lean.indexOf(ask)).toBeGreaterThanOrEqual(0);
		expect(lean.indexOf(note)).toBeGreaterThan(lean.indexOf(ask));
		expect(await sent("List with `ls -la` and `grep -rn x .` first.")).not.toContain("The request names");
		expect(await sent(ask, { NYCODE_HEADLESS_MISSING_TOOL: "0" })).not.toContain(note);
		box.setSettings({ ...ALLOW_MUTATIONS, harness: { headless: { tools: "lean", missingTool: false } } });
		expect(await sent(ask)).not.toContain(note);
		expect(await sent(ask, { NYCODE_HEADLESS_MISSING_TOOL: "1" })).toContain(note); // the variable beats the file
	});

	// headless-lean item 12 (docs/specs/0002-headless-lean.md)
	test("E2-4c a top-level -p request ends the `bash` description with the absolute-path sentence once; the variable at 0 and absPaths false drop it, the variable at 1 beats the file", async () => {
		const sentence =
			"Try to keep the current working directory for the whole session: use absolute paths and avoid `cd`, unless the user explicitly asks for `cd`.";
		const bashDescription = async (env: Record<string, string> = {}) => {
			llm.script(reply("OK"));
			const run = await runCli(box, ["--model", "fakeant/a1", "-p", "go"], { env }); // the hook is anthropic-messages only
			expect(run.code, run.stderr).toBe(0);
			const request = llm.turns().at(-1);
			if (!request) throw new Error("the model got no request");
			const tools = Array.isArray(request.body.tools) ? request.body.tools : [];
			const bash = tools.find((t: { name?: unknown }) => t.name === "bash") as { description?: string } | undefined;
			if (typeof bash?.description !== "string") throw new Error("the request has no bash description");
			return bash.description;
		};
		const on = await bashDescription();
		expect(on.endsWith(sentence)).toBe(true);
		expect(on.split(sentence).length).toBe(2);
		expect(await bashDescription({ NYCODE_HEADLESS_ABS_PATHS: "0" })).not.toContain(sentence);
		box.setSettings({ ...ALLOW_MUTATIONS, harness: { headless: { absPaths: false } } });
		expect(await bashDescription()).not.toContain(sentence);
		expect((await bashDescription({ NYCODE_HEADLESS_ABS_PATHS: "1" })).endsWith(sentence)).toBe(true); // the variable beats the file
	});

	// BUG-AH: in -p nothing but the wait holds the process while the agent waits on a job (the job is detached and
	// unref'd by design, and no request is in flight). E2-2's rare failure under load was the same exit: the wait
	// started before the stopped job's exit was seen.
	test("E2-51 in -p a wait on a job still running holds the CLI until the job ends, then the run goes on", async () => {
		followId(llm, toolCall("run", { action: "start", command: "sleep 1.5; echo LATE-OUT", name: "slow" }), START_ID, [
			(id) => toolCall("run", { action: "wait", id, timeout_s: 20 }),
			() => reply("WAIT-DONE"),
		]);
		const run = await runCli(box, ["--mode", "json", "-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const [start, wait] = toolEnds(jsonLines(run.stdout));
		expect(start?.isError).toBe(false);
		expect(wait, "the wait never ended: the CLI exited while it was pending").toMatchObject({ isError: false });
		expect(wait?.text).toMatch(/\[shell\] done exit 0 · .* · slow/);
		expect(wait?.text).toContain("LATE-OUT");
		expect(run.stdout).toContain("WAIT-DONE");
	});
});

describe("run finish notice (rpc)", () => {
	test.each([
		["exit 0", "echo FIN-OUT; exit 0", "done exit 0"],
		["a non-zero exit", "echo FIN-OUT; exit 3", "failed exit 3"],
	])("E2-5 an awaited job that ends with %s starts a new turn that carries its state and output", async (_name, command, state) => {
		const rpc = startRpc(box);
		try {
			llm.script(
				toolCall("run", { action: "start", command, name: "awaited", await: true }),
				reply("STARTED"),
				reply("NOTICED"),
			);
			const records = await rpc.prompt("go");
			expect(toolEnds(records)[0]?.text).toContain("Você será avisado quando terminar");
			await waitFor("the finish notice reaching the model", () => llm.turns().length >= 3);
			const notice = lastUserText(turnAt(llm, 2));
			expect(notice).toContain("Run terminou:");
			expect(notice).toContain(`[shell] ${state}`);
			expect(notice).toContain("aguardado");
			expect(notice).toContain("FIN-OUT");
			expect(notice).toContain('trust="untrusted-tool-data"');
		} finally {
			await rpc.close();
		}
	});
});
