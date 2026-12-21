// H-N6 (headless-lean item 12) through the real session path: the session's extension runner, which the Agent's
// `onPayload` calls on every request, rewrites the `bash` description of an Anthropic request in a top-level
// headless run. The faux provider never builds or reports a provider payload, so the payload here is a hand-made
// Anthropic-shaped one; the model the session reports to the hook is switched to the `anthropic-messages` api.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ABS_PATHS_SENTENCE } from "../../../src/extensions/headless-lean/bash-paths.ts";
import headlessLean from "../../../src/extensions/headless-lean/index.ts";
import { createHarness, type Harness } from "../harness.ts";

const ENV = [
	"NYCODE_HEADLESS_LEAN",
	"NYCODE_HEADLESS_ABS_PATHS",
	"NYCODE_HEADLESS_PARITY",
	"NYCODE_SUBAGENT",
	"NYCODE_SUBAGENT_DEPTH",
	"NYCODE_FORK_SNAPSHOT",
	"NYCODE_CODING_AGENT_DIR",
];
const BASH = "Execute a bash command.";
let saved: NodeJS.ProcessEnv;
let agentDir: string;
const harnesses: Harness[] = [];

beforeEach(() => {
	saved = { ...process.env };
	for (const k of ENV) delete process.env[k];
	agentDir = mkdtempSync(join(tmpdir(), "hn6-suite-"));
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

/** The `bash` description after the session's before_provider_request handlers ran on an Anthropic request. */
async function bashDescription(): Promise<string | undefined> {
	const harness = await createHarness({ extensionFactories: [headlessLean] });
	harnesses.push(harness);
	await harness.session.bindExtensions({}); // no UI: a top-level headless session
	harness.session.agent.state.model = { ...harness.session.agent.state.model, api: "anthropic-messages" };
	const payload = {
		system: [{ type: "text", text: "base" }],
		tools: [
			{ name: "read", description: "read a file" },
			{ name: "bash", description: BASH },
		],
		messages: [],
	};
	const out = (await harness.session.extensionRunner.emitBeforeProviderRequest(payload)) as typeof payload;
	return out.tools.find((t) => t.name === "bash")?.description;
}

describe("headless absolute-path sentence (suite)", () => {
	it("ends the bash description with the sentence in a top-level headless run", async () => {
		const description = await bashDescription();
		expect(description).toBe(`${BASH} ${ABS_PATHS_SENTENCE}`);
		expect(description?.endsWith(ABS_PATHS_SENTENCE)).toBe(true);
	});

	it("leaves it out with NYCODE_HEADLESS_ABS_PATHS=0", async () => {
		process.env.NYCODE_HEADLESS_ABS_PATHS = "0";
		expect(await bashDescription()).toBe(BASH);
	});

	it("leaves it out in a subagent child (NYCODE_SUBAGENT_DEPTH=1)", async () => {
		process.env.NYCODE_SUBAGENT_DEPTH = "1";
		expect(await bashDescription()).toBe(BASH);
	});
});
