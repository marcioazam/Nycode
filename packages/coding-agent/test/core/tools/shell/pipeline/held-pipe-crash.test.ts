// The note about a crash in a pipeline (process/pipe-crash.ts) in a command that `wrapForBackground` runs, as a held `timeout N` of a headless run:
// its traps have to be set in the subshell that runs the pipeline, next to the one that writes the exit code.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { wrapForBackground } from "../../../../../src/core/tools/shell/bash-timeout.ts";
import { withPipeCrashNote } from "../../../../../src/process/pipe-crash.ts";

const NOTE = "[pipeline: command 1 of 2 was killed by SIGKILL (status 137); reported once per call]";
const CRASH = "bash -c 'kill -KILL $$'";

describe.skipIf(process.platform === "win32")("a crash in the pipeline of a held command", () => {
	let dir: string;
	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "nycode-held-"));
	});
	afterEach(() => {
		rmSync(dir, { recursive: true });
	});
	const held = (command: string) => {
		const { command: script, env } = withPipeCrashNote(
			"bash",
			wrapForBackground(command, 120, "call", dir),
			process.env,
		);
		const { status, stdout } = spawnSync("bash", ["-c", script], { env, encoding: "utf8" });
		return { status, stdout, saved: readFileSync(join(dir, "call.log.rc"), "utf8").trim() };
	};

	it("is said in the output, once, and changes neither exit code", () => {
		const { status, stdout, saved } = held(`${CRASH} | cat; ${CRASH} | cat`);
		expect(stdout.split(NOTE)).toHaveLength(2);
		expect([status, saved]).toEqual([0, "0"]);
	});

	it("is said when the pipeline is the last command", () => {
		expect(held(`echo start; ${CRASH} | cat`).stdout).toContain(NOTE);
	});

	it("is said when the command has the word DEBUG: the traps of the wrapper are not a DEBUG trap of the command", () => {
		expect(held(`DEBUG=1 ${CRASH} | cat`).stdout).toContain(NOTE);
	});

	it.each([
		["a pipeline without a crash", "false | cat; exit 3", 3],
		["no pipeline", "exit 4", 4],
		["a pipeline that fails at its end", "echo a | grep -q b", 1],
	])("%s: no note, and the exit code of the command", (_, command, code) => {
		const { status, stdout, saved } = held(command);
		expect(stdout).not.toContain("[pipeline:");
		expect([status, saved]).toEqual([code, String(code)]);
	});
});
