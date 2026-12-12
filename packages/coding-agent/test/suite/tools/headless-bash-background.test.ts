// H9 (ADR-0053): a top-level headless session built through extension-host.ts applies the 120 s / 600 s background
// policy unless the user set `tools.timeouts.bash`.
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fauxAssistantMessage, fauxToolCall } from "@nycode/ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Settings } from "../../../src/core/settings/settings-manager.ts";
import { createHarness, type Harness } from "../harness.ts";

const harnesses: Harness[] = [];
const dirs: string[] = [];

beforeEach(() => {
	vi.stubEnv("NYCODE_SUBAGENT_DEPTH", undefined);
	vi.stubEnv("NYCODE_FORK_SNAPSHOT", undefined);
	vi.stubEnv("CLAUDE_CODE_DISABLE_BACKGROUND_TASKS", undefined);
	vi.stubEnv("BASH_DEFAULT_TIMEOUT_MS", undefined);
	vi.stubEnv("BASH_MAX_TIMEOUT_MS", undefined);
});

afterEach(() => {
	vi.unstubAllEnvs();
	for (const harness of harnesses.splice(0)) harness.cleanup();
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true });
});

/** Runs one `bash` call through a session whose shell only records its arguments; returns that record. */
async function recordedShellArgs(settings: Partial<Settings>): Promise<string> {
	const dir = mkdtempSync(join(tmpdir(), "h9-bash-"));
	dirs.push(dir);
	const record = join(dir, "record.txt");
	const shell = join(dir, "bash");
	writeFileSync(shell, `#!/bin/sh\nprintf '%s\\n' "$@" >> '${record}'\nexit 0\n`);
	chmodSync(shell, 0o755);
	const harness = await createHarness({ settings: { shellPath: shell, ...settings } });
	harnesses.push(harness);
	harness.setResponses([
		fauxAssistantMessage(
			[fauxToolCall("bash", { command: "python3 -c 'import time; time.sleep(300)'", timeout: 150 })],
			{ stopReason: "toolUse" },
		),
		fauxAssistantMessage("done"),
	]);
	await harness.session.prompt("run it");
	return readFileSync(record, "utf8");
}

describe("headless bash background wiring", () => {
	it("wraps a long command in the background trap when the user set no tools.timeouts.bash", async () => {
		const record = await recordedShellArgs({});
		expect(record).toContain("__nycodebg_");
		expect(record).toMatch(/trap '[\s\S]*USR1/);
	});

	it("leaves the command alone when the user set tools.timeouts.bash", async () => {
		const record = await recordedShellArgs({ tools: { timeouts: { bash: 300_000 } } });
		expect(record).toContain("time.sleep(300)");
		expect(record).not.toContain("__nycodebg_");
	});
});
