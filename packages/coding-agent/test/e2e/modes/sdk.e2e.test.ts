// The SDK (`dist/index.js`, the package's main export) driven by a child Node process with the sandbox's env, so it
// never inherits vitest's HOME: createAgentSession against the sandbox's models.json and the fake provider.
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runnerRecords, runProcess } from "../install/helpers.ts";
import { NODE } from "../support/cli.ts";
import { type FakeLlm, lastUserText, reply, startFakeLlm, userTexts } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

const DIST = fileURLToPath(new URL("../../../dist/index.js", import.meta.url));
const RUNNER = fileURLToPath(new URL("../install/sdk-runner.mjs", import.meta.url));

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

function runSdk(config: { provider: string; modelId: string; prompts: string[] }) {
	const options = { dist: DIST, cwd: box.work, agentDir: box.agentDir, ...config };
	return runProcess(box, NODE, [RUNNER, JSON.stringify(options)]);
}

const byKind = (records: Record<string, unknown>[], kind: string) => records.filter((r) => r.kind === kind);

describe("sdk createAgentSession", () => {
	test("a prompt streams text deltas and the answer; a second prompt keeps the conversation", async () => {
		llm.script(reply("SDK-ONE"), reply("SDK-TWO"));
		const run = await runSdk({ provider: "fake", modelId: "m1", prompts: ["first question", "second question"] });
		expect(run.code, run.stderr).toBe(0);
		const records = runnerRecords(run);
		expect(byKind(records, "model")).toEqual([{ kind: "model", found: true }]);
		expect(byKind(records, "session")[0]).toMatchObject({ model: "fake/m1" });
		expect(
			byKind(records, "delta")
				.map((r) => r.text)
				.join(""),
		).toBe("SDK-ONESDK-TWO");
		expect(byKind(records, "answer").map((r) => r.text)).toEqual(["SDK-ONE", "SDK-TWO"]);

		const turns = llm.turns();
		expect(turns).toHaveLength(2);
		expect(turns[0] && lastUserText(turns[0])).toContain("first question");
		expect(turns[1] && userTexts(turns[1]).join("\n")).toContain("first question");
		expect(turns[1] && lastUserText(turns[1])).toContain("second question");
		expect(turns[0]?.headers.authorization).toBe("Bearer fake-key");
		expect(llm.unscripted).toHaveLength(0);
	});

	test("a model id the models.json does not define is not found; the session falls back to the settings default", async () => {
		llm.script(reply("FALLBACK-ANSWER"));
		const run = await runSdk({ provider: "fake", modelId: "no-such-model", prompts: ["hello"] });
		expect(run.code, run.stderr).toBe(0);
		const records = runnerRecords(run);
		expect(byKind(records, "model")).toEqual([{ kind: "model", found: false }]);
		expect(byKind(records, "session")[0]).toMatchObject({ model: "fake/m1" });
		expect(llm.turns().map((turn) => turn.body.model)).toEqual(["m1"]);
	});

	test("with no model configured the session has none and prompt() rejects without any request", async () => {
		box.cleanup();
		box = createSandbox(); // no models.json: only built-in providers, none with credentials in the allowlisted env
		const run = await runSdk({ provider: "fake", modelId: "m1", prompts: ["hello"] });
		expect(run.code).toBe(3);
		const records = runnerRecords(run);
		expect(byKind(records, "model")).toEqual([{ kind: "model", found: false }]);
		expect(byKind(records, "session")[0]).toMatchObject({ model: null });
		expect(byKind(records, "error")[0]).toMatchObject({ message: expect.stringContaining("No model selected") });
		expect(byKind(records, "answer")).toHaveLength(0);
		expect(llm.requests).toHaveLength(0);
	});
});
