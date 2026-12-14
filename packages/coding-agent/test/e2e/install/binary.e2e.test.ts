// The standalone binary: `bun build --compile` of the `build:binary` entrypoints (dist/bun/cli.js, its lazily loaded
// dist/bun/cli-main.js and the workers), without its `npm run build` (which would rewrite the shared dist/bundle),
// compiled into a sandbox directory with the assets that sit next to it in a release. NYCODE_E2E_BINARY names a ready
// binary instead. Bun comes from PATH; without it the suite fails.
import { statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { type FakeLlm, httpError, lastUserText, reply, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, NO_RECOVERY, type Sandbox } from "../support/sandbox.ts";
import { CODING_AGENT_VERSION, compileBinary, runProcess } from "./helpers.ts";

const SMOKE = fileURLToPath(new URL("../../../../../scripts/build/smoke-test-codemode-binary.mjs", import.meta.url));

let buildBox: Sandbox;
let binary: string;
let llm: FakeLlm;
let box: Sandbox;

beforeAll(async () => {
	buildBox = createSandbox();
	binary = process.env.NYCODE_E2E_BINARY ?? (await compileBinary(buildBox, join(buildBox.root, "bin")));
}, 290_000);

afterAll(() => {
	buildBox?.cleanup();
});

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

describe("standalone binary", () => {
	test("is a native executable that reports the package version", async () => {
		expect(statSync(binary).mode & 0o111).not.toBe(0);
		const run = await runProcess(box, binary, ["--version"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout.trim()).toBe(CODING_AGENT_VERSION);
	});

	test("answers a -p prompt from the fake provider without node", async () => {
		llm.script(reply("BINARY-PONG"));
		// PATH without node's directory: the binary carries its own runtime.
		const run = await runProcess(box, binary, ["-p", "ping the binary"], { env: { PATH: "/usr/bin:/bin" } });
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("BINARY-PONG");
		const [request] = llm.turns();
		expect(request && lastUserText(request)).toContain("ping the binary");
	});

	test("the codemode worker runs inside the binary (scripts/build/smoke-test-codemode-binary.mjs)", async () => {
		const run = await runProcess(box, process.execPath, [SMOKE, binary]);
		expect(run.code, `${run.stdout}\n${run.stderr}`).toBe(0);
		expect(run.stdout).toContain("NYCODE_CODEMODE_BINARY_SMOKE_OK");
	});

	test("a provider 500 exits 1 with the provider's message, and an unknown provider exits 1 before any request", async () => {
		box.setSettings(NO_RECOVERY);
		llm.script(httpError(500, "E2E-BINARY-UPSTREAM-BROKE"));
		const broken = await runProcess(box, binary, ["-p", "ping"]);
		expect(broken.code).toBe(1);
		expect(`${broken.stdout}${broken.stderr}`).toContain("E2E-BINARY-UPSTREAM-BROKE");

		const before = llm.requests.length;
		const unknown = await runProcess(box, binary, ["--model", "nowhere/no-such-model", "-p", "ping"]);
		expect(unknown.code).toBe(1);
		expect(`${unknown.stdout}${unknown.stderr}`).toContain('Model "nowhere/no-such-model" not found');
		expect(llm.requests).toHaveLength(before);
	});
});
