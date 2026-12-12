// Alternative edit tools: hashline-edit (NYCODE_EDIT_MODE=hashline), apply_patch (GPT-5+ models) and notebook_edit.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import {
	type FakeLlm,
	type RecordedRequest,
	reply,
	startFakeLlm,
	toolCall,
	toolNames,
	toolResults,
} from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;

const gpt5 = (llmUrl: string): Record<string, unknown> => ({
	fakegpt: {
		baseUrl: `${llmUrl}/v1`,
		api: "openai-completions",
		apiKey: "fake-key",
		models: [{ id: "gpt-5-fake", name: "Fake GPT-5", input: ["text"], contextWindow: 64_000, maxTokens: 4096 }],
	},
});

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({
		llm,
		settings: { permissions: { allow: ["Write", "Edit", "apply_patch", "edit_lines", "notebook_edit"] } },
	});
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const lastResult = (): string => {
	const last = llm.turns().at(-1);
	if (!last) throw new Error("the model got no request");
	return toolResults(last).join("\n");
};

/** The `N#TAG` marker the read result showed for line `n`, pulled from the request the model got. */
const tagOf = (request: RecordedRequest, n: number): string => {
	const match = new RegExp(`${n}#([0-9a-f]{4})\\|`).exec(toolResults(request).join("\n"));
	if (!match?.[1]) throw new Error(`no tag for line ${n} in the read result`);
	return match[1];
};

describe("hashline-edit", () => {
	const HASHLINE = { NYCODE_EDIT_MODE: "hashline" };

	/** The tag the edit side computes for a line: sha1 of the line without trailing whitespace, 4 hex digits. */
	const editTag = (line: string): string => createHash("sha1").update(line.trimEnd()).digest("hex").slice(0, 4);

	test("edit_lines replaces a range checked against the line's tag", async () => {
		const file = box.write("h.txt", "alpha\nbeta\ngamma\n");
		const tag = editTag("beta");
		llm.script(
			toolCall("edit_lines", {
				path: file,
				startLine: 2,
				startTag: tag,
				endLine: 2,
				endTag: tag,
				newText: "BETA-EDITED",
			}),
			reply("HASHLINE-DONE"),
		);
		const run = await runCli(box, ["--tools", "read,edit_lines", "-p", "go"], { env: HASHLINE });
		expect(run.code, run.stderr).toBe(0);
		expect(lastResult()).toContain("Replaced lines 2-2");
		expect(readFileSync(file, "utf8")).toBe("alpha\nBETA-EDITED\ngamma\n");
		const [first] = llm.turns();
		expect(first && toolNames(first)).toContain("edit_lines");
	});

	// Defect found by this suite: read already prefixes each line with "N<TAB>", and hashline hashed that numbered
	// line ("2\tbeta") while edit_lines hashes the file line ("beta"), so the tag read showed never matched.
	test("the tag that read shows is accepted by edit_lines", async () => {
		const file = box.write("h.txt", "alpha\nbeta\ngamma\n");
		llm.route((request) => {
			if (request.background) return undefined;
			const results = toolResults(request);
			if (results.length === 0) return toolCall("read", { path: file });
			if (results.length === 1) {
				const tag = tagOf(request, 2);
				return toolCall("edit_lines", {
					path: file,
					startLine: 2,
					startTag: tag,
					endLine: 2,
					endTag: tag,
					newText: "BETA-EDITED",
				});
			}
			return reply("HASHLINE-DONE");
		});
		const run = await runCli(box, ["--tools", "read,edit_lines", "-p", "go"], { env: HASHLINE });
		expect(run.code, run.stderr).toBe(0);
		expect(readFileSync(file, "utf8")).toBe("alpha\nBETA-EDITED\ngamma\n");
	});

	test("read shows N#TAG| on every file line", async () => {
		const file = box.write("h.txt", "alpha\nbeta\n");
		llm.script(toolCall("read", { path: file }), reply("TAGGED-DONE"));
		const run = await runCli(box, ["--tools", "read,edit_lines", "-p", "go"], { env: HASHLINE });
		expect(run.code, run.stderr).toBe(0);
		expect(lastResult()).toMatch(/1#[0-9a-f]{4}\|.*alpha\n2#[0-9a-f]{4}\|.*beta/);
	});

	test("a stale tag is refused and the file stays as it was", async () => {
		const file = box.write("h.txt", "alpha\nbeta\ngamma\n");
		llm.script(
			toolCall("edit_lines", {
				path: file,
				startLine: 2,
				startTag: "dead",
				endLine: 2,
				endTag: "dead",
				newText: "X",
			}),
			reply("STALE-DONE"),
		);
		const run = await runCli(box, ["--tools", "read,edit_lines", "-p", "go"], { env: HASHLINE });
		expect(run.code, run.stderr).toBe(0);
		expect(lastResult()).toMatch(/Line 2 changed \(tag [0-9a-f]{4}, expected dead\)/);
		expect(readFileSync(file, "utf8")).toBe("alpha\nbeta\ngamma\n");
	});

	test("without NYCODE_EDIT_MODE the read result has no tags and edit_lines is not offered", async () => {
		const file = box.write("h.txt", "alpha\nbeta\n");
		llm.script(toolCall("read", { path: file }), reply("PLAIN-DONE"));
		const run = await runCli(box, ["--tools", "read,edit_lines", "-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		expect(llm.turns()[0] && toolNames(llm.turns()[0] as RecordedRequest)).not.toContain("edit_lines");
		expect(lastResult()).not.toMatch(/\d+#[0-9a-f]{4}\|/);
	});
});

describe("apply_patch", () => {
	const PATCH = { NYCODE_EXP_APPLY_PATCH: "1" };

	beforeEach(() => {
		box.cleanup();
		box = createSandbox({
			llm,
			providers: gpt5(llm.url),
			settings: { permissions: { allow: ["Write", "Edit", "apply_patch"] } },
		});
	});

	test("on a gpt-5 model apply_patch stands in for edit and write, and a patch adds and updates files", async () => {
		const file = box.write("old.txt", "one\ntwo\nthree\n");
		const patch = [
			"*** Begin Patch",
			"*** Add File: new.txt",
			"+NEW-FILE-LINE",
			"*** Update File: old.txt",
			"@@",
			" one",
			"-two",
			"+TWO-PATCHED",
			" three",
			"*** End Patch",
		].join("\n");
		llm.script(toolCall("read", { path: file }), toolCall("apply_patch", { patchText: patch }), reply("PATCH-DONE"));
		const run = await runCli(box, ["--model", "fakegpt/gpt-5-fake", "-p", "go"], {
			env: PATCH,
		});
		expect(run.code, run.stderr).toBe(0);
		const [first] = llm.turns();
		expect(first && toolNames(first)).toEqual(expect.arrayContaining(["apply_patch", "read"]));
		expect(first && toolNames(first)).not.toContain("edit");
		expect(first && toolNames(first)).not.toContain("write");
		expect(readFileSync(join(box.work, "new.txt"), "utf8")).toBe("NEW-FILE-LINE\n");
		expect(readFileSync(file, "utf8")).toBe("one\nTWO-PATCHED\nthree\n");
		expect(lastResult()).toContain("Applied patch:");
	});

	test("a patch whose context matches nowhere fails and leaves the file alone", async () => {
		const file = box.write("old.txt", "one\ntwo\nthree\n");
		const patch = ["*** Begin Patch", "*** Update File: old.txt", "@@", " zzz", "-qqq", "+www", "*** End Patch"].join(
			"\n",
		);
		llm.script(
			toolCall("read", { path: file }),
			toolCall("apply_patch", { patchText: patch }),
			reply("PATCH-FAIL-DONE"),
		);
		const run = await runCli(box, ["--model", "fakegpt/gpt-5-fake", "-p", "go"], {
			env: PATCH,
		});
		expect(run.code, run.stderr).toBe(0);
		expect(lastResult()).not.toContain("Applied patch:");
		expect(readFileSync(file, "utf8")).toBe("one\ntwo\nthree\n");
	});

	test("a model before GPT-5 keeps edit and write", async () => {
		llm.script(reply("KEEP-EDIT"));
		const run = await runCli(box, ["-p", "go"], { env: PATCH });
		expect(run.code, run.stderr).toBe(0);
		const [first] = llm.turns();
		expect(first && toolNames(first)).toEqual(expect.arrayContaining(["edit", "write"]));
		expect(first && toolNames(first)).not.toContain("apply_patch");
	});
});

describe("notebook_edit", () => {
	const notebook = (): string =>
		JSON.stringify(
			{
				cells: [{ cell_type: "code", metadata: {}, source: ["print(1)\n"], outputs: [], execution_count: 3 }],
				metadata: {},
				nbformat: 4,
				nbformat_minor: 4,
			},
			null,
			1,
		);

	test("reading a notebook activates notebook_edit, which then replaces and inserts cells", async () => {
		const file = box.write("nb.ipynb", notebook());
		llm.script(
			toolCall("read", { path: file }),
			toolCall("notebook_edit", { notebook_path: file, cell_number: 0, new_source: "print(2)" }),
			toolCall("notebook_edit", {
				notebook_path: file,
				cell_number: 1,
				edit_mode: "insert",
				cell_type: "markdown",
				new_source: "# NOTE",
			}),
			reply("NOTEBOOK-DONE"),
		);
		const run = await runCli(box, ["-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const turns = llm.turns();
		expect(turns[0] && toolNames(turns[0])).not.toContain("notebook_edit");
		expect(turns[1] && toolNames(turns[1])).toContain("notebook_edit");
		const saved = JSON.parse(readFileSync(file, "utf8")) as { cells: Array<Record<string, unknown>> };
		expect(saved.cells).toHaveLength(2);
		expect(saved.cells[0]).toMatchObject({
			cell_type: "code",
			source: ["print(2)"],
			execution_count: null,
			outputs: [],
		});
		expect(saved.cells[1]).toMatchObject({ cell_type: "markdown", source: ["# NOTE"] });
	});

	test("a cell index out of range is an error result and the notebook is untouched", async () => {
		const file = box.write("nb.ipynb", notebook());
		llm.script(
			toolCall("read", { path: file }),
			toolCall("notebook_edit", { notebook_path: file, cell_number: 9, new_source: "x" }),
			reply("NOTEBOOK-FAIL-DONE"),
		);
		const run = await runCli(box, ["-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		expect(lastResult()).toMatch(/cell|index|9/i);
		expect(readFileSync(file, "utf8")).toBe(notebook());
	});
});
