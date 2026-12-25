// Built-in file tools (read, write, edit) driven by the fake model through `-p` and `--mode json`: each has a happy
// path (result text the model sees plus the disk) and failure paths whose error goes back to the model.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, toolCalls } from "../support/fake-llm.ts";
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

const onDisk = (name: string): string => readFileSync(join(box.work, name), "utf8");

describe("read", () => {
	test("T1 returns the numbered lines of a file", async () => {
		box.write("a.txt", "alpha\nbeta\ngamma\n");
		const { results } = await runTools(box, llm, [toolCall("read", { path: "a.txt" })]);
		expect(results[0]).toContain("1\talpha\n2\tbeta\n3\tgamma");
	});

	test("T2 honours offset and limit", async () => {
		box.write("five.txt", "l1\nl2\nl3\nl4\nl5\n");
		const { results } = await runTools(box, llm, [toolCall("read", { path: "five.txt", offset: 2, limit: 2 })]);
		expect(results[0]).toContain("2\tl2\n3\tl3");
		expect(results[0]).not.toContain("l1");
		expect(results[0]).not.toContain("l4");
	});

	test("T3 a missing file comes back as an ENOENT result and the run goes on", async () => {
		const { results } = await runTools(box, llm, [toolCall("read", { path: "nope.txt" })]);
		expect(results[0]).toMatch(/ENOENT: no such file or directory.*nope\.txt/);
	});

	test("T4 a directory comes back as an EISDIR result", async () => {
		const { results } = await runTools(box, llm, [toolCall("read", { path: "." })]);
		expect(results[0]).toContain("EISDIR");
	});

	test("T5 missing arguments are rejected with a validation message naming the field", async () => {
		const { results } = await runTools(box, llm, [toolCall("read", {})]);
		expect(results[0]).toContain('Validation failed for tool "read"');
		expect(results[0]).toContain("path: missing");
	});

	test("T77 a read in the same message as the bash that writes the file waits for it", async () => {
		const { results } = await runTools(box, llm, [
			toolCalls([
				{ name: "bash", args: { command: "sleep 0.3; echo LATE > out.txt" } },
				{ name: "read", args: { path: "out.txt" } },
			]),
		]);
		expect(results[1]).toContain("LATE");
	});

	test("T6 --mode json marks the failed read as an error tool_execution_end and settles", async () => {
		llm.script(toolCall("read", { path: "nope.txt" }), reply(FINAL));
		const run = await runCli(box, ["--mode", "json", "-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const records = jsonLines(run.stdout);
		const end = records.find((r) => r.type === "tool_execution_end");
		expect(end).toMatchObject({ toolName: "read", isError: true });
		expect(records.at(-1)).toMatchObject({ type: "agent_settled", aborted: false });
	});
});

describe("write", () => {
	test("T7 creates the file, parent directories included", async () => {
		const { results } = await runTools(box, llm, [
			toolCall("write", { path: "deep/er/n.txt", content: "written\n" }),
		]);
		expect(results[0]).toContain("Successfully wrote to deep/er/n.txt");
		expect(onDisk("deep/er/n.txt")).toBe("written\n");
	});

	test("T8 overwrites an existing file once the model has read it", async () => {
		box.write("o.txt", "old\n");
		const { results } = await runTools(box, llm, [
			toolCall("read", { path: "o.txt" }),
			toolCall("write", { path: "o.txt", content: "new\n" }),
		]);
		expect(results[1]).toContain("Successfully wrote to o.txt");
		expect(onDisk("o.txt")).toBe("new\n");
	});

	test("T8b overwriting a file the model never read is refused and the file is untouched", async () => {
		box.write("o.txt", "old\n");
		const { results } = await runTools(box, llm, [toolCall("write", { path: "o.txt", content: "new\n" })]);
		expect(results[0]).toContain("File has not been read yet");
		expect(onDisk("o.txt")).toBe("old\n");
	});

	test("T9 missing content is rejected and nothing is created", async () => {
		const { results } = await runTools(box, llm, [toolCall("write", { path: "n.txt" })]);
		expect(results[0]).toContain('Validation failed for tool "write"');
		expect(results[0]).toContain("content: missing");
		expect(existsSync(join(box.work, "n.txt"))).toBe(false);
	});
});

describe("edit", () => {
	const read = toolCall("read", { path: "a.txt" });
	const edit = (oldText: string, newText: string, replaceAll?: boolean) =>
		toolCall("edit", {
			path: "a.txt",
			edits: [{ oldText, newText, ...(replaceAll === undefined ? {} : { replaceAll }) }],
		});

	beforeEach(() => {
		box.write("a.txt", "alpha\nbeta\nalpha\n");
	});

	test("T10 replaces a unique block after the file was read", async () => {
		const { results } = await runTools(box, llm, [read, edit("beta", "BETA")]);
		expect(results[1]).toContain("Successfully replaced 1 block(s) in a.txt");
		expect(onDisk("a.txt")).toBe("alpha\nBETA\nalpha\n");
	});

	test("T11 replaceAll changes every occurrence", async () => {
		await runTools(box, llm, [read, edit("alpha", "OMEGA", true)]);
		expect(onDisk("a.txt")).toBe("OMEGA\nbeta\nOMEGA\n");
	});

	test("T12 an oldText that is not in the file fails and leaves the file alone", async () => {
		const { results } = await runTools(box, llm, [read, edit("gamma", "X")]);
		expect(results[1]).toContain("Could not find the exact text in a.txt");
		expect(onDisk("a.txt")).toBe("alpha\nbeta\nalpha\n");
	});

	test("T13 an ambiguous oldText fails with the line numbers and leaves the file alone", async () => {
		const { results } = await runTools(box, llm, [read, edit("alpha", "X")]);
		expect(results[1]).toContain("Found 2 occurrences of the text in a.txt (at lines 1, 3)");
		expect(onDisk("a.txt")).toBe("alpha\nbeta\nalpha\n");
	});

	test("T14 editing a file the model never read is refused", async () => {
		const { results } = await runTools(box, llm, [edit("beta", "BETA")]);
		expect(results[0]).toContain("File has not been read yet");
		expect(onDisk("a.txt")).toBe("alpha\nbeta\nalpha\n");
	});

	test("T15 a missing file fails with ENOENT and a hint to use write", async () => {
		const { results } = await runTools(box, llm, [
			toolCall("edit", { path: "nope.txt", edits: [{ oldText: "a", newText: "b" }] }),
		]);
		expect(results[0]).toContain("Error code: ENOENT");
		expect(existsSync(join(box.work, "nope.txt"))).toBe(false);
	});

	test("T16 missing edits are rejected with a validation message", async () => {
		const { results } = await runTools(box, llm, [read, toolCall("edit", { path: "a.txt" })]);
		expect(results[1]).toContain('Validation failed for tool "edit"');
		expect(results[1]).toContain("edits: missing");
	});
});
