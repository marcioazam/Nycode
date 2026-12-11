// The npm package: `npm pack` of the workspace, installed offline into a throwaway prefix (the install lock's versions,
// the local tarballs for @nycode/*), then the installed `nycode` bin run against the fake provider. Nothing is
// written under the repository: tarballs, the consumer and npm's logs live in the sandbox root.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { type FakeLlm, httpError, lastUserText, reply, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, NO_RECOVERY, type Sandbox } from "../support/sandbox.ts";
import { CODING_AGENT_VERSION, installFromTarballs, runProcess } from "./helpers.ts";

let installBox: Sandbox;
let consumer: string;
let llm: FakeLlm;
let box: Sandbox;

beforeAll(async () => {
	installBox = createSandbox();
	const installed = await installFromTarballs(installBox, join(installBox.root, "pkg"));
	consumer = installed.consumer;
	// The child runs the repository's smoke tests too (exports resolve, the lock resolved from the local tarballs, the
	// SDK imports, `--version` of the bin): any of them failing fails the install.
	expect(installed.run.code, `${installed.run.stdout}\n${installed.run.stderr}`).toBe(0);
	expect(installed.run.stdout).toContain("Coding-agent policy smoke tests passed");
}, 290_000);

afterAll(() => {
	installBox?.cleanup();
});

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const nycode = () => join(consumer, "node_modules", ".bin", "nycode");

describe("npm install of the packed package", () => {
	test("the installed bin reports the package version", async () => {
		expect(existsSync(nycode())).toBe(true);
		const run = await runProcess(box, nycode(), ["--version"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout.trim()).toBe(CODING_AGENT_VERSION);
	});

	test("the installed bin answers a -p prompt from the fake provider", async () => {
		llm.script(reply("INSTALLED-PONG"));
		const run = await runProcess(box, nycode(), ["-p", "ping from the installed package"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("INSTALLED-PONG");
		const [request] = llm.turns();
		expect(request && lastUserText(request)).toContain("ping from the installed package");
		expect(llm.turns()).toHaveLength(1);
	});

	test("the installed bin fails with exit 1 and the provider's message on a 500, and on an unknown model before any request", async () => {
		box.setSettings(NO_RECOVERY);
		llm.script(httpError(500, "E2E-INSTALLED-UPSTREAM-BROKE"));
		const broken = await runProcess(box, nycode(), ["-p", "ping"]);
		expect(broken.code).toBe(1);
		expect(`${broken.stdout}${broken.stderr}`).toContain("E2E-INSTALLED-UPSTREAM-BROKE");

		const before = llm.requests.length;
		const unknown = await runProcess(box, nycode(), ["--model", "nowhere/no-such-model", "-p", "ping"]);
		expect(unknown.code).toBe(1);
		expect(`${unknown.stdout}${unknown.stderr}`).toContain('Model "nowhere/no-such-model" not found');
		expect(llm.requests).toHaveLength(before);
	});
});
