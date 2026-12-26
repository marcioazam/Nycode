// Built-in bash tool and the search tools (grep, find, ls) through `-p`. The search tools are off by default, so
// every scenario that uses them offers them with --tools.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, type RecordedRequest, reply, startFakeLlm, toolCall, toolResults } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS, FINAL, runTools } from "./helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm, settings: ALLOW_MUTATIONS });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

describe("bash", () => {
	test("T17 runs the command for real: its output reaches the model and its file effect lands on disk", async () => {
		const { results } = await runTools(box, llm, [
			toolCall("bash", { command: "echo from-bash > made.txt && cat made.txt && pwd" }),
		]);
		expect(readFileSync(join(box.work, "made.txt"), "utf8")).toBe("from-bash\n");
		expect(results[0]).toContain("from-bash");
		expect(results[0]).toContain(box.work);
	});

	test("T18 a non-zero exit code is reported with the merged output, and the run goes on", async () => {
		const { results } = await runTools(box, llm, [
			toolCall("bash", { command: "echo to-stdout; echo to-stderr >&2; exit 3" }),
		]);
		expect(results[0]).toContain("to-stdout");
		expect(results[0]).toContain("to-stderr");
		expect(results[0]).toContain("Command exited with code 3");
	});

	test("T19 a command past its timeout is stopped and says so", async () => {
		const { results } = await runTools(box, llm, [toolCall("bash", { command: "sleep 30", timeout: 1 })]);
		expect(results[0]).toContain("Command timed out after 1 seconds");
	});

	test("T20 a missing command is rejected with a validation message", async () => {
		const { results } = await runTools(box, llm, [toolCall("bash", {})]);
		expect(results[0]).toContain('Validation failed for tool "bash"');
		expect(results[0]).toContain("command: missing");
	});

	test("T76 a pipeline command killed by a signal is reported; NYCODE_BASH_PIPE_CRASH=0 turns it off", async () => {
		const command = "sh -c 'ulimit -c 0; echo out; kill -SEGV $$' | tail -1";
		const { results } = await runTools(box, llm, [toolCall("bash", { command })]);
		expect(results[0]).toContain("out");
		expect(results[0]).toContain("command 1 of 2 was killed by SIGSEGV (status 139)");
		const off = await runTools(box, llm, [toolCall("bash", { command })], [], { NYCODE_BASH_PIPE_CRASH: "0" });
		expect(off.results[0]).toContain("out");
		expect(off.results[0]).not.toContain("[pipeline:");
	});

	test("T81 a Python call refused for a missing argument gets a note; NYCODE_BASH_ARG_NOTE=0 turns it off", async () => {
		const error = "TypeError: f() missing 1 required keyword-only argument: 'mode'";
		const step = () => toolCall("bash", { command: `echo "${error}"` });
		const { results } = await runTools(box, llm, [step()]);
		expect(results[0]).toContain(`${error}\n`);
		expect(results[0]).toContain("[`mode`: a required argument that you did not set");
		const off = await runTools(box, llm, [step()], [], { NYCODE_BASH_ARG_NOTE: "0" });
		expect(off.results[0]).toContain(error);
		expect(off.results[0]).not.toContain("[`mode`");
	});

	test.skipIf(process.platform !== "linux")(
		"T82 a process left with a relative path to a file of the request brings a reminder after the result; the variable turns it off",
		async () => {
			box.write("app.log", "one\n");
			const path = join(box.work, "app.log");
			const command = "node -e 'setTimeout(() => {}, 20000)' app.log >/dev/null 2>&1 & echo pid=$!; sleep 0.5";
			const lastRequest = async (env: Record<string, string> = {}) => {
				llm.script(toolCall("bash", { command }), reply(FINAL));
				const run = await runCli(box, ["-p", `Follow ${path}`], { env });
				const last = llm.turns().at(-1) as RecordedRequest;
				const [result = ""] = toolResults(last);
				const pid = /pid=(\d+)/.exec(result)?.[1];
				if (pid) process.kill(Number(pid)); // before any assertion: a failed one must not leave it behind
				expect(run.code, run.stderr).toBe(0);
				expect(pid).toBeDefined();
				expect(result).not.toContain("left process");
				return JSON.stringify(last.body);
			};
			expect(await lastRequest()).toContain(
				`a relative path to ${path}. Start it again with the path as the request writes it`,
			);
			expect(await lastRequest({ NYCODE_HEADLESS_LEFT_RUNNING: "0" })).not.toContain("left process");
		},
	);
});

// A CPU affinity of one CPU lowers availableParallelism() to 1 the way a container quota does. Skipped without
// `taskset` or when a cpuset leaves CPU 0 out.
const canPin = cpus().length > 1 && spawnSync("taskset", ["-c", "0", "true"]).status === 0;
describe.skipIf(!canPin)("bash CPU limit", () => {
	async function cpuLine(env?: Record<string, string>): Promise<string | undefined> {
		llm.script(toolCall("bash", { command: 'echo "cpu=$OMP_NUM_THREADS $(nproc)"' }), reply(FINAL));
		const run = await runCli(box, ["-p", "go"], { env, wrapper: ["taskset", "-c", "0"] });
		expect(run.code, run.stderr).toBe(0);
		const last = llm.turns().at(-1);
		return last && toolResults(last)[0];
	}

	test("T75 a command in a one-CPU container is told the limit, and NYCODE_SHELL_CPU_LIMIT=0 turns it off", async () => {
		expect(await cpuLine()).toContain("cpu=1 1");
		expect(await cpuLine({ NYCODE_SHELL_CPU_LIMIT: "0" })).toContain("cpu= 1");
	});
});

const SEARCH = ["--tools", "read,grep,find,ls"];

describe("grep", () => {
	beforeEach(() => {
		box.write("src/one.ts", "const needle = 1;\nconst hay = 2;\n");
		box.write("src/two.md", "a needle in prose\n");
	});

	test("T21 lists matches as file:line: text across the tree", async () => {
		const { results } = await runTools(box, llm, [toolCall("grep", { pattern: "needle" })], SEARCH);
		expect(results[0]).toContain("src/one.ts:1: const needle = 1;");
		expect(results[0]).toContain("src/two.md:1: a needle in prose");
	});

	test("T22 the glob argument narrows the files searched", async () => {
		const { results } = await runTools(box, llm, [toolCall("grep", { pattern: "needle", glob: "*.ts" })], SEARCH);
		expect(results[0]).toContain("src/one.ts:1");
		expect(results[0]).not.toContain("two.md");
	});

	test("T23 no match, a broken regex and a missing path each come back as a result text", async () => {
		const { results } = await runTools(
			box,
			llm,
			[
				toolCall("grep", { pattern: "zzz-absent" }),
				toolCall("grep", { pattern: "([" }),
				toolCall("grep", { pattern: "needle", path: "nodir" }),
			],
			SEARCH,
		);
		expect(results[0]).toContain("No matches found");
		expect(results[1]).toContain("regex parse error");
		expect(results[2]).toContain("Path not found");
	});
});

describe("find", () => {
	beforeEach(() => {
		box.write("src/one.ts", "1\n");
		box.write("src/deep/two.ts", "2\n");
		box.write("notes.md", "n\n");
	});

	test("T24 finds files by glob (fd, resolved from PATH: fd or fdfind, never downloaded)", async () => {
		const { results } = await runTools(box, llm, [toolCall("find", { pattern: "**/*.ts" })], SEARCH);
		expect(results[0]).toContain("src/one.ts");
		expect(results[0]).toContain("src/deep/two.ts");
		expect(results[0]).not.toContain("notes.md");
	});

	test("T25 a pattern without matches says so", async () => {
		const { results } = await runTools(box, llm, [toolCall("find", { pattern: "*.nope" })], SEARCH);
		expect(results[0]).toContain("No files found matching pattern");
	});

	test("T26 offline with neither fd/fdfind nor rg on PATH the search tools fail with a message, no download", async () => {
		const { results } = await runTools(
			box,
			llm,
			[toolCall("find", { pattern: "*.ts" }), toolCall("grep", { pattern: "x" })],
			SEARCH,
			{ PATH: dirname(process.execPath) },
		);
		expect(results[0]).toContain("fd is not available and could not be downloaded");
		expect(results[1]).toContain("ripgrep (rg) is not available and could not be downloaded");
	});
});

describe("ls", () => {
	test("T27 lists a directory, subdirectories with a trailing slash", async () => {
		box.write("src/one.ts", "1\n");
		box.write("top.txt", "t\n");
		const { results } = await runTools(box, llm, [toolCall("ls", {}), toolCall("ls", { path: "src" })], SEARCH);
		expect(results[0]).toContain("src/");
		expect(results[0]).toContain("top.txt");
		expect(results[1]).toContain("one.ts");
	});

	test("T28 a missing directory comes back as Path not found", async () => {
		const { results } = await runTools(box, llm, [toolCall("ls", { path: "nodir" })], SEARCH);
		expect(results[0]).toContain("Path not found");
	});
});
