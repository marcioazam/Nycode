// Context files: AGENTS.md and CLAUDE.md of the agent dir and the project, claude-rules (.claude/rules), the
// context-imports extension (@imports, approval gate) and the switches that turn them off. What the model receives is
// the system prompt of the request.
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply, systemText, toolCall, toolResults } from "../support/fake-llm.ts";
import { APPROVABLE, printRun, test, writeWork } from "./helpers.ts";

const PROJECT = {
	"AGENTS.md": "PROJ-AGENTS-MARK\n",
	"CLAUDE.md": "PROJ-CLAUDE-MARK\n",
	"CLAUDE.local.md": "PROJ-LOCAL-MARK\n",
	".claude/CLAUDE.md": "PROJ-DOTCLAUDE-MARK\n",
	".claude/rules/always.md": "PROJ-RULE-MARK\n",
	...APPROVABLE,
};

test("F2-1 AGENTS.md and CLAUDE.md of the agent dir and the project, plus a global rule, reach the system prompt", async ({
	llm,
	box,
}) => {
	box.writeAgent("AGENTS.md", "AGENT-AGENTS-MARK\n");
	box.writeAgent("CLAUDE.md", "AGENT-CLAUDE-MARK\n");
	box.writeAgent("rules/global.md", "GLOBAL-RULE-MARK\n");
	box.write("AGENTS.md", "PROJ-AGENTS-MARK\n");
	const { system } = await printRun(box, llm);
	for (const mark of ["AGENT-AGENTS-MARK", "AGENT-CLAUDE-MARK", "GLOBAL-RULE-MARK", "PROJ-AGENTS-MARK"]) {
		expect(system, mark).toContain(mark);
	}
	// The user's files come before the project's.
	expect(system.indexOf("AGENT-AGENTS-MARK")).toBeLessThan(system.indexOf("PROJ-AGENTS-MARK"));
});

test("F2-1 a project with only CLAUDE.md still loads it; with both and no other Claude config there is nothing to gate, so both load", async ({
	llm,
	box,
}) => {
	box.write("CLAUDE.md", "PROJ-CLAUDE-MARK\n");
	const only = await printRun(box, llm);
	expect(only.system).toContain("PROJ-CLAUDE-MARK");
	box.write("AGENTS.md", "PROJ-AGENTS-MARK\n");
	const both = await printRun(box, llm);
	expect(both.system).toContain("PROJ-AGENTS-MARK");
	expect(both.system).toContain("PROJ-CLAUDE-MARK");
});

test("F2-2 an unapproved project keeps its sibling CLAUDE.md, .claude/CLAUDE.md, CLAUDE.local.md and rules out; --approve loads them", async ({
	llm,
	box,
}) => {
	writeWork(box, PROJECT);
	const plain = await printRun(box, llm);
	expect(plain.system).toContain("PROJ-AGENTS-MARK");
	for (const mark of ["PROJ-CLAUDE-MARK", "PROJ-LOCAL-MARK", "PROJ-DOTCLAUDE-MARK", "PROJ-RULE-MARK"]) {
		expect(plain.system, mark).not.toContain(mark);
	}
	const approved = await printRun(box, llm, ["--approve"]);
	for (const mark of [
		"PROJ-AGENTS-MARK",
		"PROJ-CLAUDE-MARK",
		"PROJ-LOCAL-MARK",
		"PROJ-DOTCLAUDE-MARK",
		"PROJ-RULE-MARK",
	]) {
		expect(approved.system, mark).toContain(mark);
	}
});

test("F2-1 --no-context-files drops every context file and rule, the agent dir's included", async ({ llm, box }) => {
	box.writeAgent("AGENTS.md", "AGENT-AGENTS-MARK\n");
	box.writeAgent("rules/global.md", "GLOBAL-RULE-MARK\n");
	writeWork(box, PROJECT);
	const { system } = await printRun(box, llm, ["--approve", "-nc"]);
	for (const mark of [
		"AGENT-AGENTS-MARK",
		"GLOBAL-RULE-MARK",
		"PROJ-AGENTS-MARK",
		"PROJ-RULE-MARK",
		"PROJ-CLAUDE-MARK",
	]) {
		expect(system, mark).not.toContain(mark);
	}
});

test("F2-1 CLAUDE_CODE_DISABLE_CLAUDE_MDS=1 keeps the rules (and the Claude-only memory files) out of the prompt", async ({
	llm,
	box,
}) => {
	box.writeAgent("rules/global.md", "GLOBAL-RULE-MARK\n");
	writeWork(box, PROJECT);
	const on = await printRun(box, llm, ["--approve"]);
	expect(on.system).toContain("GLOBAL-RULE-MARK");
	expect(on.system).toContain("PROJ-RULE-MARK");
	const off = await printRun(box, llm, ["--approve"], { CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1" });
	expect(off.system).not.toContain("GLOBAL-RULE-MARK");
	expect(off.system).not.toContain("PROJ-RULE-MARK");
	expect(off.system).not.toContain("PROJ-AGENTS-MARK");
});

test("F2-1 claudeMdExcludes in the user settings removes a matching rule and context file", async ({ llm, box }) => {
	box.setSettings({ claudeMdExcludes: ["**/skip-me.md", "**/AGENTS.md"] });
	box.writeAgent("rules/skip-me.md", "SKIPPED-RULE-MARK\n");
	box.writeAgent("rules/keep.md", "KEPT-RULE-MARK\n");
	box.write("AGENTS.md", "EXCLUDED-AGENTS-MARK\n");
	const { system } = await printRun(box, llm);
	expect(system).toContain("KEPT-RULE-MARK");
	expect(system).not.toContain("SKIPPED-RULE-MARK");
	expect(system).not.toContain("EXCLUDED-AGENTS-MARK");
});

test("F2-3 a path-scoped rule is a pointer in the prompt and its body attaches once, to the read of a matching file", async ({
	llm,
	box,
}) => {
	writeWork(box, {
		...APPROVABLE,
		".claude/rules/api.md": "---\npaths: src/**/*.ts\n---\nSCOPED-RULE-BODY\n",
		"src/a.ts": "export const a = 1;\n",
		"src/b.ts": "export const b = 2;\n",
		"docs/n.txt": "notes\n",
	});
	llm.script(
		toolCall("read", { path: "docs/n.txt" }),
		toolCall("read", { path: "src/a.ts" }),
		toolCall("read", { path: "src/b.ts" }),
		reply("DONE"),
	);
	const run = await runCli(box, ["--approve", "-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	const turns = llm.turns();
	expect(turns).toHaveLength(4);
	const system = systemText(turns[0] as NonNullable<(typeof turns)[number]>);
	expect(system).toContain(".claude/rules/api.md — applies when working on: src/**/*.ts");
	expect(system).not.toContain("SCOPED-RULE-BODY");
	const results = toolResults(turns[3] as NonNullable<(typeof turns)[number]>);
	expect(results).toHaveLength(3);
	expect(results[0]).not.toContain("SCOPED-RULE-BODY"); // docs/n.txt is outside the glob
	expect(results[1]).toContain("SCOPED-RULE-BODY");
	expect(results[2]).not.toContain("SCOPED-RULE-BODY"); // once per rule per session
});

test("F2-4 an @import is resolved after its importer, nested imports follow and a cycle loads each file once", async ({
	llm,
	box,
}) => {
	writeWork(box, {
		"AGENTS.md": "ROOT-MARK @docs/one.md\n",
		"docs/one.md": "ONE-MARK @two.md\n",
		"docs/two.md": "TWO-MARK @one.md\n",
	});
	const { system } = await printRun(box, llm);
	for (const mark of ["ROOT-MARK", "ONE-MARK", "TWO-MARK"]) expect(system, mark).toContain(mark);
	expect(system.indexOf("ROOT-MARK")).toBeLessThan(system.indexOf("ONE-MARK"));
	expect(system.indexOf("ONE-MARK")).toBeLessThan(system.indexOf("TWO-MARK"));
	expect(system.split("TWO-MARK")).toHaveLength(2);
	expect(system).not.toContain("Imports not loaded");
});

test("F2-4 a broken @import: outside the project it is named in an 'Imports not loaded' notice; a missing file inside stays silent", async ({
	llm,
	box,
}) => {
	writeWork(box, {
		"AGENTS.md": "ROOT-MARK @/nonexistent-e2e/outside.md @missing-inside.md\n",
	});
	const { system } = await printRun(box, llm);
	expect(system).toContain("ROOT-MARK");
	expect(system).toContain("## Imports not loaded (@)");
	expect(system).toContain("- /nonexistent-e2e/outside.md");
	const notice = system.slice(system.indexOf("## Imports not loaded (@)")).split("</addendum>")[0] ?? "";
	expect(notice.split("\n").filter((line) => line.startsWith("- "))).toEqual(["- /nonexistent-e2e/outside.md"]);
});

test("F2-4 an @import inside a fenced code block is text, not an import", async ({ llm, box }) => {
	writeWork(box, {
		"AGENTS.md": "ROOT-MARK\n```\n@fenced.md\n```\n",
		"fenced.md": "FENCED-IMPORT-MARK\n",
	});
	const { system } = await printRun(box, llm);
	expect(system).toContain("ROOT-MARK");
	expect(system).not.toContain("FENCED-IMPORT-MARK");
});
