// H-N10: a command of a pipeline killed by a signal is reported once per call; nothing else about the call changes.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionToolContext } from "../../../../../src/core/extensions/types.ts";
import { createBashToolDefinition, createLocalBashOperations } from "../../../../../src/core/tools/shell/bash.ts";
import { withPipeCrashNote } from "../../../../../src/process/pipe-crash.ts";

const posixDescribe = process.platform === "win32" ? describe.skip : describe;

// A crash without a binary and without a core dump.
const CRASH = "sh -c 'echo out; kill -KILL $$'";
const NOTE = "[pipeline: ";

let dir: string;
beforeEach(() => {
	vi.stubEnv("NYCODE_BASH_PIPE_CRASH", undefined);
	dir = mkdtempSync(join(tmpdir(), "nycode-pipe-crash-"));
});
afterEach(() => {
	vi.unstubAllEnvs();
	rmSync(dir, { recursive: true });
});

async function run(command: string): Promise<{ exitCode: number | null; output: string }> {
	const chunks: Buffer[] = [];
	const { exitCode } = await createLocalBashOperations().exec(command, dir, {
		onData: (data) => chunks.push(data),
	});
	return { exitCode, output: Buffer.concat(chunks).toString("utf8") };
}

const lines = (output: string) => output.split("\n").filter((line) => line !== "");

posixDescribe("pipe crash note through the local bash operations", () => {
	it("notes a killed first command and keeps exit 0", async () => {
		const { exitCode, output } = await run(`${CRASH} | tail -1`);
		expect(exitCode).toBe(0);
		expect(output).toContain("out");
		expect(output).toContain("command 1 of 2 was killed by SIGKILL (status 137)");
	});

	it("keeps $? and PIPESTATUS", async () => {
		const status = await run(`${CRASH} | tail -1; echo $?`);
		expect(status.exitCode).toBe(0);
		expect(lines(status.output)).toContain("0");
		expect(status.output).toContain(NOTE);
		const pipes = await run(`${CRASH} | tail -1; echo "\${PIPESTATUS[@]}"`);
		expect(lines(pipes.output)).toContain("137 0");
		expect(pipes.output).toContain(NOTE);
	});

	it("names the position of the killed command", async () => {
		const { output } = await run(`true | ${CRASH} | cat`);
		expect(output).toContain("command 2 of 3 was killed by SIGKILL (status 137)");
	});

	it("names SIGSEGV", async () => {
		const { output } = await run("sh -c 'ulimit -c 0; echo out; kill -SEGV $$' | cat");
		expect(output).toContain("SIGSEGV (status 139)");
	});

	it("leaves pipefail and errexit semantics alone", async () => {
		const { exitCode, output } = await run(`set -euo pipefail; ${CRASH} | cat; echo no`);
		expect(exitCode).toBe(137);
		expect(lines(output)).not.toContain("no");
	});

	it("reports before the user's own EXIT trap and keeps its $?", async () => {
		const { output } = await run(`trap 'echo bye $?' EXIT; ${CRASH} | cat; echo mid`);
		expect(output).toContain(NOTE);
		expect(lines(output)).toContain("mid");
		expect(lines(output)).toContain("bye 0");
	});

	it("still reports a crash in the last command after 6,000 commands", async () => {
		const { exitCode, output } = await run(`for i in $(seq 6000); do :; done; ${CRASH} | cat`);
		expect(exitCode).toBe(0);
		expect(output).toContain("command 1 of 2 was killed by SIGKILL");
	});

	it("reports once per call", async () => {
		const { output } = await run(`for i in 1 2 3; do ${CRASH} | cat; done; ${CRASH} | cat`);
		expect(lines(output).filter((line) => line.startsWith(NOTE))).toHaveLength(1);
	});

	it.each([
		["yes | head -1"],
		["(exit 143) | cat; (exit 130) | cat; (exit 124) | cat"],
		["false | cat"],
	])("is silent for %s", async (command) => {
		const { output } = await run(command);
		expect(output).not.toContain(NOTE);
	});

	it("goes on under errexit when the note cannot be written", async () => {
		const { exitCode, output } = await run(`set -e; exec 2>&-; ${CRASH} | cat; echo after`);
		expect(exitCode).toBe(0);
		expect(lines(output)).toEqual(["out", "after"]);
	});

	it("leaves a crash in the last command to Bash", async () => {
		const { exitCode, output } = await run(`true | ${CRASH}`);
		expect(exitCode).toBe(137);
		expect(output).not.toContain(NOTE);
	});
});

const NO_CRASH_TABLE: string[] = [
	"echo a | cat\necho $LINENO\necho b | cat\necho $LINENO",
	"cat <<EOF | tr a-z A-Z\nhello\nEOF",
	"set -e; echo a | cat; false; echo not-reached",
	`set -u; echo a | cat; echo "\${x-}done"`,
	'IFS=,; l=a,b,c; echo a | cat; for x in $l; do echo "[$x]"; done',
	"trap 'echo err $?' ERR; echo a | cat; false; echo after",
	"f() { echo hi | cat; return 3; }; f; echo $?",
	"echo a | cat; [[ a == b ]]; echo $?; (( 1 > 0 )); echo $?",
	"mkdir -p x && echo a | cat; cd x && echo $_",
	"echo a | cat; exec echo done",
	'shopt -s lastpipe; echo a | read v; echo "[$v]"',
	"echo a | cat; exit 5",
	"# a leading comment\necho a | cat",
	// Anchored: `set` also prints BASH_EXECUTION_STRING, which holds the text of the command and of the prefix.
	"env | grep -c '^NYCODE_BASH_PRELUDE='",
	"set | grep -c '^NYCODE_BASH_PRELUDE='",
	"echo a | cat; bash -c 'trap -p'",
];

posixDescribe("a command without a crash is not changed by the note", () => {
	it.each(NO_CRASH_TABLE)("same exit code and output with the note off: %s", async (command) => {
		expect(withPipeCrashNote("bash", command, {}).command).not.toBe(command);
		const on = await run(command);
		vi.stubEnv("NYCODE_BASH_PIPE_CRASH", "0");
		const off = await run(command);
		expect(on.exitCode).toBe(off.exitCode);
		// stdout and stderr arrive through different pipes: compare the lines, not their order
		expect(lines(on.output).sort()).toEqual(lines(off.output).sort());
	});
});

describe("withPipeCrashNote", () => {
	const env: NodeJS.ProcessEnv = { PATH: "/bin" };

	it.each([
		["/bin/bash", "a || b"],
		["/bin/sh", "a | b"],
		["/usr/bin/zsh", "a | b"],
		["C:\\Program Files\\Git\\bin\\bash.exe", "a | b"],
		["/bin/bash", "set -x; a | b"],
		["/bin/bash", "set -euxo pipefail; a | b"],
		["/bin/bash", "set -e -x; a | b"],
		["/bin/bash", "set -o xtrace; a | b"],
		["/bin/bash", "set -v; a | b"],
		["/bin/bash", "set -o verbose; a | b"],
		["/bin/bash", "trap 'x' DEBUG; a | b"],
		["/bin/bash", "trap 'x' debug; a | b"],
		["/bin/bash", "echo set; trap 'y' EXIT; trap 'x' DEBUG; a | b"],
		["/bin/bash", "set -e; b | c; set -x"],
		["/bin/bash", "a && b"],
	])("returns %s with %s unchanged", (shell, command) => {
		const result = withPipeCrashNote(shell, command, env);
		expect(result.command).toBe(command);
		expect(result.env).toBe(env);
	});

	it("returns its inputs when NYCODE_BASH_PIPE_CRASH is 0", () => {
		vi.stubEnv("NYCODE_BASH_PIPE_CRASH", "0");
		const result = withPipeCrashNote("/bin/bash", "a | b", env);
		expect(result.command).toBe("a | b");
		expect(result.env).toBe(env);
	});

	it.each([
		["/usr/local/bin/bash", "a | b"],
		["/bin/bash", "DEBUG=1 ./a | b"],
		["/bin/bash", "trap 'rm -f x' EXIT\nDEBUG=1 ./a | b"],
	])("applies for %s with %s", (shell, command) => {
		const result = withPipeCrashNote(shell, command, env);
		expect(result.command).toBe(`eval "$NYCODE_BASH_PRELUDE";${command}`);
		expect(result.env).not.toBe(env);
		expect(result.env.PATH).toBe("/bin");
		expect(result.env.NYCODE_BASH_PRELUDE).toContain("__nycode_pipe");
		expect(env.NYCODE_BASH_PRELUDE).toBeUndefined();
	});
});

describe("withPipeCrashNote on a long line", () => {
	// 50,000 repetitions took 5 to 12 s when every `trap ` and `set ` scanned to the end of the line.
	it.each([["trap "], ["set -a "], ["set "], ["-a"]])("is linear in the repetitions of %j", (word) => {
		const start = performance.now();
		const { command } = withPipeCrashNote("/bin/bash", `set ${word.repeat(50_000)}\na | b`, {});
		expect(command).toContain("NYCODE_BASH_PRELUDE");
		expect(performance.now() - start).toBeLessThan(2_000);
	});
});

posixDescribe("bash tool result", () => {
	const ctx = { hasUI: false, cwd: process.cwd() } as unknown as ExtensionToolContext;
	const runTool = () =>
		createBashToolDefinition(process.cwd(), { exposeSessionEnvironment: false }).execute(
			"t1",
			{ command: `${CRASH} | grep nothing` },
			undefined,
			undefined,
			ctx,
		);

	it("is an error that carries the note", async () => {
		const result = await runTool();
		expect(result.isError).toBe(true);
		expect(JSON.stringify(result.content)).toContain("command 1 of 2 was killed by SIGKILL (status 137)");
	});

	it("is the harmless no-match result with NYCODE_BASH_PIPE_CRASH=0", async () => {
		vi.stubEnv("NYCODE_BASH_PIPE_CRASH", "0");
		const result = await runTool();
		expect(result.isError).toBeUndefined();
		expect(JSON.stringify(result.content)).not.toContain(NOTE);
	});
});
