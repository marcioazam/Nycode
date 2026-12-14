// Skills (skills-compat) and prompt commands (prompt templates, user Claude commands): what reaches the model.
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { lastUserText, reply, systemText, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { HEADLESS_ALL_TOOLS, type Rec, agenticTest as test } from "./helpers.ts";

const PDF_SKILL =
	"---\nname: pdf-tools\ndescription: Extract PDF text. Use for PDFs.\n---\n\n# PDF tools\n\nSKILL-BODY-MARKER $ARGUMENTS\n";

test("E1-5 a user skill is loaded by /skill:<name> with the arguments; the skill tool lists it only with headless tools: all", async ({
	llm,
	box,
}) => {
	box.writeAgent("skills/pdf-tools/SKILL.md", PDF_SKILL);
	llm.script(reply("lean"), reply("loaded"), reply("listed"));
	// A top-level headless run drops the `skill` tool (ADR-0052, #595): the model is not offered the list.
	expect((await runCli(box, ["-p", "hello"])).code).toBe(0);
	const [lean] = llm.turns();
	// The default -p request still carries tools, so the absences below are not vacuous.
	expect(lean && toolNames(lean)).toContain("bash");
	expect(lean && toolNames(lean)).not.toContain("skill");
	expect(JSON.stringify(lean?.body.tools)).not.toContain("/pdf-tools - ");
	// The user-typed /skill:<name> still loads the body.
	expect((await runCli(box, ["-p", "/skill:pdf-tools extract report.pdf"])).code).toBe(0);
	const loaded = lastUserText(llm.turns()[1] as NonNullable<ReturnType<typeof llm.turns>[0]>);
	expect(loaded).toContain('<skill name="pdf-tools"');
	expect(loaded).toContain("SKILL-BODY-MARKER extract report.pdf");
	// harness.headless.tools: "all" keeps the tool, and the skill list rides in its description.
	box.setSettings(HEADLESS_ALL_TOOLS);
	expect((await runCli(box, ["-p", "hello"])).code).toBe(0);
	const [, , all] = llm.turns();
	expect(all && toolNames(all)).toContain("skill");
	expect(JSON.stringify(all?.body.tools)).toContain("/pdf-tools - Extract PDF text. Use for PDFs.");
});

test("E1-5 without the lean headless prompt the skills appear in the system prompt; a project skill needs --approve", async ({
	llm,
	box,
}) => {
	box.setSettings({ harness: { headless: { lean: false } } });
	box.writeAgent("skills/pdf-tools/SKILL.md", PDF_SKILL);
	box.write(
		".nycode/skills/proj-skill/SKILL.md",
		"---\nname: proj-skill\ndescription: A project skill about widgets.\n---\nPROJ-BODY\n",
	);
	llm.script(reply("one"), reply("two"));
	await runCli(box, ["-p", "hello"]);
	await runCli(box, ["--approve", "-p", "hello"]);
	const [plain, approved] = llm.turns().map(systemText);
	expect(plain).toContain("<name>pdf-tools</name>");
	expect(plain).not.toContain("proj-skill");
	expect(approved).toContain("<name>proj-skill</name>");
});

test("E1-5 a skill without a description is kept out of the prompt while a valid one still loads", async ({
	llm,
	box,
}) => {
	box.setSettings({ harness: { headless: { lean: false } } });
	box.writeAgent("skills/pdf-tools/SKILL.md", PDF_SKILL);
	box.writeAgent("skills/nodesc/SKILL.md", "---\nname: nodesc\n---\nBODY\n");
	box.writeAgent("skills/broken/SKILL.md", "---\nname: broken\ndescription: [unclosed\n---\nBODY\n");
	llm.script(reply("ok"));
	const run = await runCli(box, ["-p", "hello"]);
	expect(run.code, run.stderr).toBe(0);
	const system = systemText(llm.turns()[0] as NonNullable<ReturnType<typeof llm.turns>[0]>);
	expect(system).toContain("<name>pdf-tools</name>");
	expect(system).not.toContain("<name>nodesc</name>");
	expect(system).not.toContain("<name>broken</name>");
});

test("E1-5 over RPC get_commands lists the valid skill and omits the invalid ones", async ({ box, startRpcWith }) => {
	box.writeAgent("skills/pdf-tools/SKILL.md", PDF_SKILL);
	box.writeAgent("skills/nodesc/SKILL.md", "---\nname: nodesc\n---\nBODY\n");
	const rpc = startRpcWith();
	const response = await rpc.request({ type: "get_commands" });
	const names = ((response.data as Rec).commands as Rec[]).map((c) => c.name);
	expect(names).toContain("skill:pdf-tools");
	expect(names).not.toContain("skill:nodesc");
});

test("E1-6 a prompt template expands $ARGUMENTS and positionals in the text sent to the model", async ({
	llm,
	box,
}) => {
	box.writeAgent(
		"prompts/review.md",
		// biome-ignore lint/suspicious/noTemplateCurlyInString: prompt-template syntax, not a JS template
		"---\ndescription: Review things\n---\nReview now. Focus on ${1:-correctness}. All: $ARGUMENTS\n",
	);
	llm.script(reply("r1"), reply("r2"));
	await runCli(box, ["-p", "/review concurrency bugs"]);
	await runCli(box, ["-p", "/review"]);
	const [first, second] = llm.turns().map(lastUserText);
	expect(first).toBe("Review now. Focus on concurrency. All: concurrency bugs");
	expect(second).toBe("Review now. Focus on correctness. All: ");
});

test("E1-6 a user Claude command (<agentDir>/commands) expands with its arguments", async ({ llm, box }) => {
	box.writeAgent("commands/ucmd.md", "---\ndescription: user command\n---\nUSER-CMD-BODY for $ARGUMENTS\n");
	llm.script(reply("r1"));
	const run = await runCli(box, ["-p", "/ucmd the-target"]);
	expect(run.code, run.stderr).toBe(0);
	expect(lastUserText(llm.turns()[0] as NonNullable<ReturnType<typeof llm.turns>[0]>)).toBe(
		"USER-CMD-BODY for the-target",
	);
});

test("E1-6 an unknown command and a project command of an unapproved project reach the model as the typed text", async ({
	llm,
	box,
}) => {
	box.write(".claude/commands/greet.md", "---\ndescription: greet\n---\nGREET-BODY $ARGUMENTS\n");
	llm.script(reply("r1"), reply("r2"));
	expect((await runCli(box, ["-p", "/nosuchcmd arg"])).code).toBe(0);
	expect((await runCli(box, ["-p", "/greet world"])).code).toBe(0);
	expect(llm.turns().map(lastUserText)).toEqual(["/nosuchcmd arg", "/greet world"]);
});

test("I3-12 the slash_command tool is described with the command list and returns the command expanded with its argument", async ({
	llm,
	box,
}) => {
	box.writeAgent(
		"commands/ship.md",
		"---\ndescription: Ship a release\nargument-hint: <version>\n---\nSHIP-BODY version=$ARGUMENTS first=$ARGUMENTS[0]\n",
	);
	llm.script(toolCall("slash_command", { command: "/ship 2.4.0 now" }), reply("SHIPPED"));
	const run = await runCli(box, ["-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	const [first, second] = llm.turns();
	expect(first && toolNames(first)).toContain("slash_command");
	expect(JSON.stringify(first?.body.tools)).toContain("/ship - Ship a release (<version>)");
	expect(second && toolResults(second)).toEqual([
		"Contents of /ship (expanded):\n\nSHIP-BODY version=2.4.0 now first=2.4.0",
	]);
});

test("I3-12 slash_command refuses an unknown command and a user-only one with the exact text", async ({ llm, box }) => {
	box.writeAgent("commands/ship.md", "---\ndescription: Ship a release\n---\nSHIP-BODY\n");
	box.writeAgent(
		"commands/wipe.md",
		"---\ndescription: Wipe things\ndisable-model-invocation: true\n---\nWIPE-BODY\n",
	);
	llm.script(
		toolCall("slash_command", { command: "/nosuch arg" }),
		toolCall("slash_command", { command: "wipe" }),
		reply("REFUSED"),
	);
	const run = await runCli(box, ["-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	const last = llm.turns().at(-1);
	expect(last && toolResults(last)).toEqual([
		"Unknown command: /nosuch. Only the custom commands listed in the slash_command tool description can be run.",
		"/wipe is user-only (disable-model-invocation: true) and was not run. Do not reproduce this command's steps or try to achieve its effect another way; only the user can invoke it.",
	]);
	expect(JSON.stringify(llm.turns()[0]?.body.tools)).not.toContain("/wipe - ");
});
