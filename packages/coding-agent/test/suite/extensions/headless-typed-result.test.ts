// H-N19 (ADR-0070) through the real session path: a top-level headless turn that typed its result and ran no program is
// asked once, before its final answer, to work the result out again with one. Which turns those are: typed-result.test.ts.
import { fauxAssistantMessage, fauxToolCall } from "@nycode/ai";
import { Type } from "typebox";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Settings } from "../../../src/core/settings/settings-manager.ts";
import completionGate, { TYPED_REMINDER, VERIFY_REMINDER } from "../../../src/extensions/completion-gate/index.ts";
import { createHarness, getMessageText, type Harness } from "../harness.ts";

const ENV = [
	"NYCODE_COMPLETION_GATE",
	"NYCODE_SUBAGENT",
	"NYCODE_SUBAGENT_DEPTH",
	"NYCODE_TYPED_RESULT_CHECK",
	"NYCODE_VERIFY_REMINDER",
];
const TYPED = "echo e2g4 > /app/move.txt";
let saved: NodeJS.ProcessEnv;
const harnesses: Harness[] = [];

beforeEach(() => {
	saved = { ...process.env };
	for (const k of ENV) delete process.env[k];
});
afterEach(() => {
	try {
		for (const harness of harnesses.splice(0)) harness.cleanup();
	} finally {
		for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
		Object.assign(process.env, saved);
	}
});

/** Runs `commands`, one call each, then answers FIRST; replies `then` to each message that comes after that. */
async function run(commands: string[], then: string[] = [], settings?: Partial<Settings>) {
	const harness = await createHarness({
		...(settings && { settings }),
		extensionFactories: [
			(nycode) =>
				nycode.registerTool({
					name: "bash",
					label: "bash",
					description: "fake",
					parameters: Type.Object({ command: Type.String() }),
					execute: async () => ({ content: [{ type: "text", text: "ok" }], details: undefined }),
				}),
			completionGate,
		],
	});
	harnesses.push(harness);
	await harness.session.bindExtensions({}); // no UI
	const asked: string[] = [];
	const replies = then.map((text) => (context: { messages: unknown[] }) => {
		asked.push(getMessageText(context.messages.at(-1) as Parameters<typeof getMessageText>[0]));
		return text.startsWith("$ ")
			? fauxAssistantMessage([fauxToolCall("bash", { command: text.slice(2) })], { stopReason: "toolUse" })
			: fauxAssistantMessage(text);
	});
	harness.setResponses([
		...commands.map((command) =>
			fauxAssistantMessage([fauxToolCall("bash", { command })], { stopReason: "toolUse" }),
		),
		fauxAssistantMessage("FIRST"),
		...replies,
	]);
	await harness.session.prompt("Write the best move to /app/move.txt.");
	const last = harness.session.messages.at(-1);
	return { asked, answer: last && getMessageText(last) };
}

describe("a typed result, at the end of a headless turn (suite)", () => {
	it("asks once for a program to work it out, and the turn goes on from there", async () => {
		const { asked, answer } = await run([TYPED], ["$ python3 search.py", `$ ${TYPED}`, "SECOND"]);
		expect(asked).toEqual([TYPED_REMINDER, "ok", "ok"]);
		expect(answer).toBe("SECOND");
	});

	it("keeps the first answer when the reply is only OK", async () => {
		expect(await run([TYPED], ["OK"])).toEqual({ asked: [TYPED_REMINDER], answer: "FIRST" });
	});

	it("lets the turn end when a program ran", async () => {
		expect(await run(["python3 search.py", TYPED])).toEqual({ asked: [], answer: "FIRST" });
	});

	it("comes instead of the reminder of a long turn, which knows nothing of how the result came to be", async () => {
		const looks = Array.from({ length: 7 }, (_, i) => `cat part${i}.txt`);
		expect((await run([...looks, TYPED], ["OK"])).asked).toEqual([TYPED_REMINDER]);
		expect((await run(looks, ["OK"])).asked).toEqual([VERIFY_REMINDER]);
	});

	it("has a switch of its own, in the settings and in the environment, which wins", async () => {
		const off = { harness: { typedResultCheck: false } } as Partial<Settings>;
		expect((await run([TYPED], ["OK"], off)).asked).toEqual([]);
		process.env.NYCODE_TYPED_RESULT_CHECK = "1";
		expect((await run([TYPED], ["OK"], off)).asked).toEqual([TYPED_REMINDER]);
		process.env.NYCODE_TYPED_RESULT_CHECK = "0";
		expect((await run([TYPED], ["OK"])).asked).toEqual([]);
		delete process.env.NYCODE_TYPED_RESULT_CHECK;
		process.env.NYCODE_VERIFY_REMINDER = "0"; // the other reminder off
		expect((await run([TYPED], ["OK"])).asked).toEqual([TYPED_REMINDER]);
	});

	it("stays out of a subagent", async () => {
		process.env.NYCODE_SUBAGENT_DEPTH = "1";
		expect((await run([TYPED], ["OK"])).asked).toEqual([]);
	});
});
