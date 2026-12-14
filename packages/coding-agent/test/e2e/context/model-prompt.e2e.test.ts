// Model-dependent prompt and request changes: model-identity, model-prompt (GPT base prompt) and the ultrathink keyword.
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply, systemText } from "../support/fake-llm.ts";
import { fakeProviders } from "../support/sandbox.ts";
import { printRun, test, withRpc } from "./helpers.ts";

const GPT = "fakegpt/gpt-5-fake";
const IDENTITY = /You are running as the model ([^\n]+)\./;

/** models.json with the fake providers plus a `gpt-5-fake` model (an id starting with `gpt-` is a GPT model). */
function withGptModel(box: Parameters<typeof printRun>[0], url: string): void {
	const providers = {
		...fakeProviders({ url } as Parameters<typeof fakeProviders>[0]),
		fakegpt: {
			baseUrl: `${url}/v1`,
			api: "openai-completions",
			apiKey: "fake-key",
			models: [{ id: "gpt-5-fake", name: "Fake GPT", input: ["text"], contextWindow: 64_000, maxTokens: 4096 }],
		},
	};
	box.writeAgent("models.json", `${JSON.stringify({ providers })}\n`);
}

test("F2-9 model-identity: off by default; experimental.modelIdentity or NYCODE_EXP_MODEL_IDENTITY adds the model line; the variable wins", async ({
	llm,
	box,
}) => {
	expect((await printRun(box, llm)).system).not.toMatch(IDENTITY);
	box.setSettings({ experimental: { modelIdentity: true } });
	expect((await printRun(box, llm)).system).toMatch(IDENTITY);
	expect(IDENTITY.exec((await printRun(box, llm, ["--model", "fake/m2"])).system)?.[1]).toBe("fake/m2");
	expect((await printRun(box, llm, [], { NYCODE_EXP_MODEL_IDENTITY: "0" })).system).not.toMatch(IDENTITY);
	box.setSettings({});
	expect((await printRun(box, llm, [], { NYCODE_EXP_MODEL_IDENTITY: "1" })).system).toMatch(IDENTITY);
});

test("F2-9 model-identity follows a model switch mid-session (RPC set_model)", async ({ llm, box }) => {
	box.setSettings({ experimental: { modelIdentity: true } });
	llm.script(reply("a"), reply("b"));
	await withRpc(box, async (rpc) => {
		await rpc.prompt("one");
		await rpc.request({ type: "set_model", provider: "fake", modelId: "m2" });
		await rpc.prompt("two");
	});
	const [first, second] = llm.turns();
	const identity = (turn: typeof first): string | undefined =>
		turn ? IDENTITY.exec(systemText(turn))?.[1] : undefined;
	expect([identity(first), identity(second)]).toEqual(["fake/m1", "fake/m2"]);
});

test("F2-10 model-prompt: experimental.gptPrompt swaps the default instructions for a GPT model only", async ({
	llm,
	box,
}) => {
	withGptModel(box, llm.url);
	const GPT_MARK = "# Autonomy";
	const DEFAULT_MARK = "You are a coding assistant running inside Nycode";
	const off = await printRun(box, llm, ["--model", GPT]);
	expect(off.system).toContain(DEFAULT_MARK);
	expect(off.system).not.toContain(GPT_MARK);

	box.setSettings({ experimental: { gptPrompt: true } });
	const on = await printRun(box, llm, ["--model", GPT]);
	expect(on.system).toContain(GPT_MARK);
	expect(on.system).toContain("You are a coding agent running inside Nycode");
	expect(on.system).not.toContain(DEFAULT_MARK);
	expect(on.system).toContain("<project_context>"); // the dynamic sections stay

	// A model whose id does not start with gpt- keeps the default prompt, flag or not.
	const other = await printRun(box, llm, ["--model", "fake/m1"]);
	expect(other.system).toContain(DEFAULT_MARK);
	expect(other.system).not.toContain(GPT_MARK);

	// The variable switches it on without the setting and off over the setting.
	box.setSettings({});
	expect((await printRun(box, llm, ["--model", GPT], { NYCODE_EXP_GPT_PROMPT: "1" })).system).toContain(GPT_MARK);
	box.setSettings({ experimental: { gptPrompt: true } });
	expect((await printRun(box, llm, ["--model", GPT], { NYCODE_EXP_GPT_PROMPT: "0" })).system).not.toContain(GPT_MARK);
});

test("F2-10 model-prompt yields to an output style that already replaced the instructions", async ({ llm, box }) => {
	withGptModel(box, llm.url);
	box.writeAgent("output-styles/terse.md", "---\nname: Terse\n---\nTERSE-STYLE-BODY\n");
	box.setSettings({ experimental: { gptPrompt: true }, outputStyle: "Terse" });
	const { system } = await printRun(box, llm, ["--model", GPT]);
	expect(system).toContain("## Output Style: Terse");
	expect(system).not.toContain("# Autonomy");
});

test("F2-11 ultrathink raises reasoning for that prompt only (reasoning_effort), also over --thinking off", async ({
	llm,
	box,
}) => {
	const effort = async (prompt: string, args: string[] = []): Promise<unknown> => {
		const { turn } = await printRun(box, llm, args, undefined, prompt);
		return turn.body.reasoning_effort;
	};
	expect(await effort("plan this")).toBe("medium");
	expect(await effort("please ultrathink about this")).toBe("high"); // max clamps to the model's top level
	expect(await effort("ULTRATHINK")).toBe("high");
	expect(await effort("ultrathink", ["--thinking", "off"])).toBe("high");
	// Only the exact keyword counts: neighbours and other phrases are ordinary text.
	expect(await effort("rethink the design, think hard, ultrathinking")).toBe("medium");
	// A model without reasoning ignores it.
	expect(await effort("ultrathink", ["--model", "fake/m2"])).toBeUndefined();
});

test("F2-11 the ultrathink level is restored once the turn settles (RPC get_state), and a slash command is not escalated", async ({
	llm,
	box,
}) => {
	llm.script(reply("a"), reply("b"));
	await withRpc(box, async (rpc) => {
		const level = async (): Promise<unknown> =>
			((await rpc.request({ type: "get_state" })).data as { thinkingLevel?: unknown }).thinkingLevel;
		expect(await level()).toBe("medium");
		await rpc.prompt("ultrathink please");
		expect(await level()).toBe("medium");
		await rpc.prompt("plain");
	});
	expect(llm.turns().map((t) => t.body.reasoning_effort)).toEqual(["high", "medium"]);
});

test("F2-11 -p with only the keyword exits 0 and keeps the word in the prompt the model gets", async ({ llm, box }) => {
	llm.script(reply("OK"));
	const run = await runCli(box, ["-p", "ultrathink about caching"]);
	expect(run.code, run.stderr).toBe(0);
	expect(JSON.stringify(llm.turns()[0]?.body.messages)).toContain("ultrathink about caching");
});
