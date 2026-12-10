import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDockerContext, discoverCases, requireEvalAuthFile, runTask } from "../src/docker.ts";
import type { EvalTask } from "../src/plan.ts";

vi.mock("node:child_process", () => ({ spawnSync: vi.fn() }));

const temporaryDirectories: string[] = [];

function stageHostAuth(text: string | undefined): { agentDir: string; scratch: string } {
	const agentDir = mkdtempSync(join(tmpdir(), "nycode-eval-host-agent-"));
	const scratch = mkdtempSync(join(tmpdir(), "nycode-eval-scratch-"));
	temporaryDirectories.push(agentDir, scratch);
	if (text !== undefined) writeFileSync(join(agentDir, "auth.json"), text, { mode: 0o600 });
	vi.stubEnv("NYCODE_CODING_AGENT_DIR", agentDir);
	vi.stubEnv("TMPDIR", scratch);
	return { agentDir, scratch };
}

beforeEach(() => {
	vi.spyOn(process, "once").mockReturnValue(process);
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	for (const directory of temporaryDirectories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("requireEvalAuthFile (soteiros F5, F6)", () => {
	it("copies only the selected provider's entry to a 0600 file in a 0700 directory", () => {
		const hostText = JSON.stringify({
			anthropic: { type: "api_key", key: "leak_keep" },
			openai: { type: "api_key", key: "leak_other" },
		});
		const { agentDir, scratch } = stageHostAuth(hostText);

		const filtered = requireEvalAuthFile("anthropic");

		const text = readFileSync(filtered, "utf8");
		expect(text).not.toContain("leak_other");
		expect(JSON.parse(text)).toEqual({ anthropic: { type: "api_key", key: "leak_keep" } });
		expect(dirname(dirname(filtered))).toBe(scratch);
		expect(basename(dirname(filtered))).toMatch(/^nycode-eval-auth-/);
		expect(statSync(filtered).mode & 0o777).toBe(0o600);
		expect(statSync(dirname(filtered)).mode & 0o777).toBe(0o700);
		expect(readFileSync(join(agentDir, "auth.json"), "utf8")).toBe(hostText);
	});

	it("removes the filtered copy's directory when the process exits", () => {
		stageHostAuth(JSON.stringify({ anthropic: { type: "api_key", key: "leak_keep" } }));

		const directory = dirname(requireEvalAuthFile("anthropic"));

		const exitCall = vi.mocked(process.once).mock.calls.find(([event]) => event === "exit");
		expect(exitCall).toBeDefined();
		exitCall?.[1]();
		expect(existsSync(directory)).toBe(false);
	});

	it("rejects invalid JSON without echoing the file content", () => {
		stageHostAuth('{"anthropic": leak_secret}');

		let failure: unknown;
		try {
			requireEvalAuthFile("anthropic");
		} catch (error) {
			failure = error;
		}

		expect(failure).toBeInstanceOf(Error);
		const messages: string[] = [];
		for (let link: unknown = failure; link instanceof Error; link = link.cause) messages.push(link.message);
		expect(messages.join("\n")).not.toContain("leak_");
		expect(failure).toHaveProperty("message", expect.stringContaining("is not valid JSON"));
		expect(failure).not.toHaveProperty("cause");
	});

	it.each([
		{ name: "a missing file", text: undefined },
		{ name: "an array", text: "[]" },
		{ name: "null", text: "null" },
		{ name: "no entry for the provider", text: JSON.stringify({ openai: { type: "api_key", key: "x" } }) },
	])("rejects $name before creating a filtered copy", ({ text }) => {
		const { scratch } = stageHostAuth(text);

		expect(() => requireEvalAuthFile("anthropic")).toThrow(/^Eval authentication file /);
		expect(readdirSync(scratch).filter((entry) => entry.startsWith("nycode-eval-auth-"))).toEqual([]);
	});
});

describe("eval docker run arguments (soteiros F1, F4, F7)", () => {
	const task: EvalTask = {
		file: "evals/docs/models.docs.eval.ts",
		fullName: "docs adds the model",
		evalSet: "docs",
		caseId: "adds the model",
		variant: "with_docs",
		model: "anthropic/claude-haiku-5-5",
		runNumber: 1,
	};

	const images = {
		without_docs: { name: "eval-without-docs:local", id: "without" },
		with_docs: { name: "eval-with-docs:local", id: "with" },
	};

	function dockerContext(): ReturnType<typeof createDockerContext> {
		const artifactDirectory = mkdtempSync(join(tmpdir(), "nycode-eval-artifacts-"));
		temporaryDirectories.push(artifactDirectory);
		return createDockerContext(images, artifactDirectory, "/tmp/auth.json", "anthropic", "claude-haiku-5-5", 1);
	}

	/** The `docker run` options: the arguments before the image name, since Docker hands the rest to the entrypoint. */
	function optionsBeforeImage(args: readonly string[]): string[] {
		const imageIndex = args.findIndex(
			(argument) => argument === images.without_docs.name || argument === images.with_docs.name,
		);
		expect(imageIndex).toBeGreaterThan(0);
		return args.slice(0, imageIndex);
	}

	/** Fakes `docker run`: exits with `status` and, when asked, writes the report into the /artifacts bind source. */
	function dockerExits(status: number, writeReport = false): void {
		vi.mocked(spawnSync).mockImplementation((_command, args) => {
			const source = args
				?.map((argument) => /^type=bind,source=(.+),target=\/artifacts$/.exec(argument)?.[1])
				.find(Boolean);
			if (writeReport && source) writeFileSync(join(source, "vitest.json"), "{}");
			return { pid: 1, output: [], stdout: "", stderr: "", status, signal: null };
		});
	}

	function dockerCalls(): string[][] {
		return vi.mocked(spawnSync).mock.calls.map(([, args]) => [...(args ?? [])]);
	}

	beforeEach(() => {
		vi.mocked(spawnSync).mockReset();
	});

	it("hardens the container before the image name and does not export NYCODE_EVAL_ARTIFACT_DIR", () => {
		dockerExits(0);

		runTask(dockerContext(), task);

		const [args = []] = dockerCalls();
		const beforeImage = optionsBeforeImage(args);
		const pairs = beforeImage.map((argument, index) => `${argument} ${beforeImage[index + 1]}`);
		expect(beforeImage).toContain("--read-only");
		expect(pairs).toEqual(
			expect.arrayContaining([
				"--security-opt no-new-privileges",
				"--cap-drop ALL",
				"--pids-limit 1024",
				"--memory 4g",
				"--memory-swap 4g",
				"--mount type=bind,source=/tmp/auth.json,target=/run/nycode-eval-secrets/auth.json,readonly",
			]),
		);
		expect(
			beforeImage.flatMap((argument, index) => (argument === "--cap-add" ? [beforeImage[index + 1]] : [])),
		).toEqual(["CHOWN", "DAC_OVERRIDE", "FOWNER", "KILL", "SETUID", "SETGID"]);
		expect(args.join(" ")).not.toContain("NYCODE_EVAL_ARTIFACT_DIR");
	});

	it("passes NYCODE_EVAL_TASK_TIMEOUT_MS to discovery and task containers only when the host sets it", () => {
		dockerExits(0);
		const context = dockerContext();

		vi.stubEnv("NYCODE_EVAL_TASK_TIMEOUT_MS", "5000");
		discoverCases(context, "without_docs", [task.file], []);
		runTask(context, task);
		vi.stubEnv("NYCODE_EVAL_TASK_TIMEOUT_MS", undefined);
		runTask(context, task);

		const calls = dockerCalls().map((args) => optionsBeforeImage(args).join(" "));
		expect(calls).toHaveLength(3);
		const [discovery, bounded, unbounded] = calls;
		expect(discovery).toContain("--env NYCODE_EVAL_TASK_TIMEOUT_MS=5000");
		expect(bounded).toContain("--env NYCODE_EVAL_TASK_TIMEOUT_MS=5000");
		expect(unbounded).not.toContain("NYCODE_EVAL_TASK_TIMEOUT_MS");
	});

	it("returns the report path only when the container wrote vitest.json", () => {
		const context = dockerContext();

		dockerExits(1);
		expect(runTask(context, task)).toBeUndefined();

		dockerExits(0, true);
		const report = runTask(context, task);
		expect(report).toMatch(/\/tasks\/[0-9a-f]{64}\/vitest\.json$/);
		expect(report !== undefined && existsSync(report)).toBe(true);
	});

	it("throws when discovery exits non-zero", () => {
		dockerExits(2);

		expect(() => discoverCases(dockerContext(), "with_docs", [task.file], [])).toThrow(
			"with_docs eval discovery failed.",
		);
	});
});
