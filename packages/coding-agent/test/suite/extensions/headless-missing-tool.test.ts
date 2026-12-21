// H-N7 (headless-lean item 11) through the real session path: a hidden notice reaches the model when the prompt
// names, between backticks, a registered tool that the headless floor deactivated (item 7: `run`).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TranscriptContext } from "@nycode/ai";
import { fauxAssistantMessage } from "@nycode/ai";
import { Type } from "typebox";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import headlessLean from "../../../src/extensions/headless-lean/index.ts";
import { missingToolNotice } from "../../../src/extensions/headless-lean/missing-tool.ts";
import { createHarness, getMessageText, type Harness } from "../harness.ts";

const PROMPT = "Start `python3 tools/checksum.py` with the `run` tool, then fix the test.";
const ENV = [
	"NYCODE_HEADLESS_LEAN",
	"NYCODE_HEADLESS_MISSING_TOOL",
	"NYCODE_HEADLESS_TOOLS",
	"NYCODE_SUBAGENT",
	"NYCODE_SUBAGENT_DEPTH",
	"NYCODE_FORK_SNAPSHOT",
	"NYCODE_CODING_AGENT_DIR",
];
let saved: NodeJS.ProcessEnv;
let agentDir: string;
const harnesses: Harness[] = [];

beforeEach(() => {
	saved = { ...process.env };
	for (const k of ENV) delete process.env[k];
	agentDir = mkdtempSync(join(tmpdir(), "hn7-suite-"));
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
});
afterEach(() => {
	try {
		for (const harness of harnesses.splice(0)) harness.cleanup();
	} finally {
		rmSync(agentDir, { recursive: true, force: true });
		for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
		Object.assign(process.env, saved);
	}
});

function runTool(nycode: ExtensionAPI): void {
	nycode.registerTool({
		name: "run",
		label: "run",
		description: "Run a command in the background.",
		parameters: Type.Object({}),
		execute: async () => ({ content: [{ type: "text", text: "ok" }], details: {} }),
	});
}

/** Texts of the user-role messages of the first request the model received, for `prompt`. */
async function firstRequestUserTexts(prompt: string): Promise<{ texts: string[]; active: string[]; all: string[] }> {
	const harness = await createHarness({ extensionFactories: [runTool, headlessLean] });
	harnesses.push(harness);
	await harness.session.bindExtensions({}); // no UI: session_start applies the headless tool cut
	let first: TranscriptContext | undefined;
	harness.setResponses([
		(context) => {
			first ??= context;
			return fauxAssistantMessage("done");
		},
	]);
	await harness.session.prompt(prompt);
	const texts = (first?.messages ?? []).filter((m) => m.role === "user").map((m) => getMessageText(m));
	const all = harness.session.getAllTools().map((t) => t.name);
	return { texts, active: harness.session.getActiveToolNames(), all };
}

describe("headless missing-tool notice (suite)", () => {
	it("sends the notice after the user prompt when the prompt names a registered but inactive tool", async () => {
		const { texts, active } = await firstRequestUserTexts(PROMPT);
		expect(active).not.toContain("run");
		const notice = missingToolNotice(PROMPT, new Set(["run"]));
		expect(notice).toBeDefined();
		expect(texts.indexOf(PROMPT)).toBeGreaterThanOrEqual(0);
		expect(texts.indexOf(notice as string)).toBeGreaterThan(texts.indexOf(PROMPT));
	});

	it("sends nothing with NYCODE_HEADLESS_MISSING_TOOL=0", async () => {
		process.env.NYCODE_HEADLESS_MISSING_TOOL = "0";
		const { texts } = await firstRequestUserTexts(PROMPT);
		expect(texts).toEqual([PROMPT]);
	});

	it("sends nothing for registered tools the headless cut did not deactivate (`ls`, `grep`)", async () => {
		const prompt = "Run `ls -la` and `grep -rn TODO src`, then fix the test.";
		const { texts, active, all } = await firstRequestUserTexts(prompt);
		expect(all).toEqual(expect.arrayContaining(["ls", "grep"]));
		expect(active).not.toContain("ls");
		expect(active).not.toContain("grep");
		expect(texts).toEqual([prompt]);
	});

	it("sends nothing when the prompt names only an active tool", async () => {
		const prompt = "Use `bash` to list the files.";
		const { texts, active } = await firstRequestUserTexts(prompt);
		expect(active).toContain("bash");
		expect(texts).toEqual([prompt]);
	});
});
