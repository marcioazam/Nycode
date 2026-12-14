// The resources that ship with the CLI: the 13 command files (resources/commands, loaded by claude-commands), the 12
// skills (resources/skills), the Ralph loop (Stop hook + state file) and the /plan-todos and /todos-widget commands.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect } from "vitest";
import { HEADLESS_ALL_TOOLS, notifications, agenticTest as test } from "../agentic/helpers.ts";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, lastUserText, reply, toolCall, toolNames, toolResults, userTexts } from "../support/fake-llm.ts";
import type { Rpc } from "../support/rpc.ts";
import type { Tui } from "../support/tmux.ts";
import { ALLOW_MUTATIONS } from "../tools/helpers.ts";
import { command, inEditor, squash, useUiRig } from "../tui-ui/helpers.ts";

/** The user message of the newest request that holds `mark` (an injected diagnostics note may be the last one). */
function userTextWith(llm: FakeLlm, mark: string): string {
	const request = llm.turns().at(-1);
	const found = request ? userTexts(request).findLast((t) => t.includes(mark)) : undefined;
	if (found === undefined) throw new Error(`no user message holds ${mark}`);
	return found;
}

/** Sends a slash command and waits for the turn it starts: an extension command is "handled" at once, its turn follows. */
async function runCommand(rpc: Rpc, text: string): Promise<void> {
	const from = rpc.proc.records.length;
	const response = await rpc.request({ type: "prompt", message: text });
	if (response.success !== true) throw new Error(`prompt refused: ${JSON.stringify(response)}`);
	await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
}

const RESOURCES = join(import.meta.dirname, "..", "..", "..", "resources");
const ls = (dir: string): string[] => readdirSync(join(RESOURCES, dir)).sort();

/** A phrase from each command body (after the HTML comment) that no other command has, and whether the body reads
 * `$ARGUMENTS` itself (else the expander appends `ARGUMENTS: <text>` after it). */
const COMMANDS: { name: string; phrase: string; inline: boolean }[] = [
	{ name: "batch", phrase: "Esta invocação é o opt-in do usuário para lanes paralelas", inline: false },
	{ name: "cancel-ralph", phrase: "# Cancelar o Ralph", inline: false },
	{ name: "claude-hud-configure", phrase: "# Configurar o claude-hud do Nycode", inline: false },
	{ name: "claude-hud-setup", phrase: "Configure o claude-hud como status line do Nycode", inline: false },
	{ name: "code-review", phrase: "Argumentos: `", inline: true },
	{ name: "revise-agents-md", phrase: "Foco pedido: `", inline: true },
	{ name: "run", phrase: "Objetivo: ver a mudança funcionando no app real", inline: false },
	{ name: "run-skill-generator", phrase: "Objetivo: gravar `.nycode/skills/run/SKILL.md`", inline: false },
	{ name: "statusline", phrase: "**Estado atual.**", inline: false },
	{ name: "team-onboarding", phrase: "Objetivo: um guia em markdown que um colega cola", inline: false },
	{ name: "update-config", phrase: "A invocação autoriza **somente** a mudança descrita acima", inline: false },
	{ name: "verify", phrase: "Objetivo: provar por observação que a mudança", inline: false },
];

describe("bundled commands", () => {
	test("J4-17 the table covers every command file, ralph-loop (own tests below) included", () => {
		expect(
			ls("commands")
				.map((f) => f.replace(/\.md$/, ""))
				.sort(),
		).toEqual([...COMMANDS.map((c) => c.name), "ralph-loop"].sort());
	});

	test("J4-17 each command reaches the model as its expanded body with the argument substituted or appended", async ({
		llm,
		startRpcWith,
	}) => {
		const rpc = startRpcWith();
		for (const { name, phrase, inline } of COMMANDS) {
			llm.script(reply(`ok ${name}`));
			await runCommand(rpc, `/${name} ARGMARK-${name}`);
			const text = userTextWith(llm, phrase);
			expect(text, name).toContain(phrase);
			expect(text, name).toContain(`ARGMARK-${name}`);
			// An inline command shows the text where `$ARGUMENTS` stood and has no appended tail.
			expect(text.endsWith(`\n\nARGUMENTS: ARGMARK-${name}`), name).toBe(!inline);
			expect(text, name).not.toContain("$ARGUMENTS");
		}
		expect(llm.turns()).toHaveLength(COMMANDS.length);
	});

	test("J4-17 with no argument nothing is appended and an inline command shows an empty placeholder", async ({
		llm,
		startRpcWith,
	}) => {
		const rpc = startRpcWith();
		llm.script(reply("a"), reply("b"));
		await runCommand(rpc, "/verify");
		await runCommand(rpc, "/code-review");
		const verify = userTextWith({ turns: () => llm.turns().slice(0, 1) } as FakeLlm, "Objetivo: provar");
		const review = userTextWith(llm, "Argumentos: `");
		expect(verify).toContain("Objetivo: provar por observação");
		expect(verify).not.toMatch(/\n\nARGUMENTS: /);
		expect(review).toContain("Argumentos: ``.");
	});

	test("J4-17 the bundled commands are user-only: the model gets no slash_command tool for them", async ({
		llm,
		box,
	}) => {
		llm.script(reply("ok"));
		const run = await runCli(box, ["-p", "hello"]);
		expect(run.code, run.stderr).toBe(0);
		expect(toolNames(llm.turns()[0] as NonNullable<ReturnType<typeof llm.turns>[0]>)).not.toContain("slash_command");
	});
});

describe("ralph-loop and cancel-ralph", () => {
	const BYPASS = { NYCODE_BYPASS_PERMISSIONS: "1" };
	const STATE = ".claude/ralph-loop.local.md";

	function writeState(work: string, frontmatter: string, prompt = "loop prompt"): void {
		mkdirSync(join(work, ".claude"), { recursive: true });
		writeFileSync(join(work, STATE), `---\n${frontmatter}\n---\n\n${prompt}\n`);
	}
	const FRONT = (iteration: number, max: number, extra = "") =>
		`active: true\niteration: ${iteration}\nmax_iterations: ${max}\ncompletion_promise: null\n${extra}`.trimEnd();

	test("J4-18 the Stop hook resends the same prompt every stop and ends on the promise, removing the state file", async ({
		llm,
		box,
	}) => {
		llm.script(reply("one"), reply("two"), reply("done <promise>DONE</promise>"), reply("never reached"));
		const run = await runCli(box, ["-p", "/ralph-loop fix the bug --max-iterations 9 --completion-promise DONE"], {
			env: BYPASS,
		});
		expect(run.code, run.stderr).toBe(0);
		const turns = llm.turns();
		expect(turns).toHaveLength(3);
		expect(lastUserText(turns[1] as (typeof turns)[0]).trim()).toBe("fix the bug");
		expect(lastUserText(turns[2] as (typeof turns)[0]).trim()).toBe("fix the bug");
		expect(existsSync(join(box.work, STATE))).toBe(false);
	});

	test("J4-18 a promise that differs from the declared one does not end the loop; --max-iterations does", async ({
		llm,
		box,
	}) => {
		llm.script(
			reply("<promise>WRONG</promise>"),
			reply("<promise>NOPE</promise>"),
			reply("c"),
			reply("never reached"),
		);
		const run = await runCli(box, ["-p", "/ralph-loop task --max-iterations 3 --completion-promise RIGHT"], {
			env: BYPASS,
		});
		expect(run.code, run.stderr).toBe(0);
		expect(llm.turns()).toHaveLength(3);
		expect(existsSync(join(box.work, STATE))).toBe(false);
	});

	test("J4-18 the state file records the default limit of 20, the prompt and the iteration count", async ({
		llm,
		box,
	}) => {
		llm.script(
			toolCall("bash", { command: `cat ${STATE}` }),
			toolCall("bash", { command: `rm ${STATE}` }),
			reply("stopped"),
		);
		const run = await runCli(box, ["-p", "/ralph-loop write the docs --completion-promise 'ALL GOOD'"], {
			env: BYPASS,
		});
		expect(run.code, run.stderr).toBe(0);
		const [state] = toolResults(llm.turns().at(-1) as NonNullable<ReturnType<typeof llm.turns>[0]>);
		expect(state).toContain("iteration: 1");
		expect(state).toContain("max_iterations: 20");
		expect(state).toContain('completion_promise: "ALL GOOD"');
		expect(state).toContain("write the docs");
		// The model removed the state file itself: the next stop ends the loop (3 turns, not 20).
		expect(llm.turns()).toHaveLength(3);
	});

	test("J4-18 /cancel-ralph hands the model the removal steps; once it removes the file the loop stops, while the same state loops to its limit", async ({
		llm,
		box,
	}) => {
		writeState(box.work, FRONT(1, 4));
		llm.script(reply("a"), reply("b"), reply("c"), reply("d"));
		expect((await runCli(box, ["-p", "go on"])).code).toBe(0);
		// No cancel: it loops from iteration 1 to the limit of 4.
		expect(llm.turns()).toHaveLength(4);
		expect(existsSync(join(box.work, STATE))).toBe(false);

		writeState(box.work, FRONT(1, 4));
		const before = llm.turns().length;
		llm.script(toolCall("bash", { command: `rm ${STATE}` }), reply("Ralph Loop cancelado (estava na iteração 1)"));
		expect((await runCli(box, ["-p", "/cancel-ralph"], { env: BYPASS })).code).toBe(0);
		const cancel = llm.turns().slice(before);
		expect(cancel).toHaveLength(2);
		expect(lastUserText(cancel[0] as (typeof cancel)[0])).toContain("rm .claude/ralph-loop.local.md");
		expect(existsSync(join(box.work, STATE))).toBe(false);
	});

	test("J4-19 a state file of another session is left alone: one turn, and the file stays", async ({ llm, box }) => {
		writeState(box.work, FRONT(1, 4, "session_id: some-other-session"));
		llm.script(reply("a"), reply("never reached"));
		expect((await runCli(box, ["-p", "go on"])).code).toBe(0);
		expect(llm.turns()).toHaveLength(1);
		expect(readFileSync(join(box.work, STATE), "utf8")).toContain("some-other-session");
	});

	test("J4-19 a corrupted state file (non-numeric iteration) ends the loop and is removed", async ({ llm, box }) => {
		writeState(box.work, "active: true\niteration: abc\nmax_iterations: 4\ncompletion_promise: null");
		llm.script(reply("a"), reply("never reached"));
		expect((await runCli(box, ["-p", "go on"])).code).toBe(0);
		expect(llm.turns()).toHaveLength(1);
		expect(existsSync(join(box.work, STATE))).toBe(false);
	});

	test("J4-19 no state file, no Stop hook: a plain run ends after one turn", async ({ llm, box }) => {
		llm.script(reply("a"), reply("never reached"));
		expect((await runCli(box, ["-p", "go on"])).code).toBe(0);
		expect(llm.turns()).toHaveLength(1);
	});

	test("J4-19 /ralph-loop with no prompt fails with the script's error and starts no loop", async ({ llm, box }) => {
		llm.script(reply("never reached"));
		const run = await runCli(box, ["-p", "/ralph-loop"], { env: BYPASS });
		expect(run.code).not.toBe(0);
		expect(run.stderr).toContain("No prompt provided");
		expect(llm.turns()).toHaveLength(0);
		expect(existsSync(join(box.work, STATE))).toBe(false);
	});

	test("J4-19 without bypass the command's shell step needs confirmation: the permission guard stops it, no state is written", async ({
		llm,
		box,
	}) => {
		llm.script(reply("never reached"));
		const run = await runCli(box, ["-p", "/ralph-loop task"]);
		expect(run.code).not.toBe(0);
		expect(run.stderr).toContain("blocked by permission guard");
		expect(llm.turns()).toHaveLength(0);
		expect(existsSync(join(box.work, STATE))).toBe(false);
	});

	test("J4-19 a prompt with shell metacharacters reaches the state file literally (no redirection, no execution)", async ({
		llm,
		box,
	}) => {
		llm.script(
			toolCall("bash", { command: `cat ${STATE}` }),
			toolCall("bash", { command: `rm ${STATE}` }),
			reply("x"),
		);
		const prompt = "echo <promise>DONE</promise>; $(touch pwned.txt) it's";
		const run = await runCli(box, ["-p", `/ralph-loop ${prompt}`], { env: BYPASS });
		expect(run.code, run.stderr).toBe(0);
		expect(existsSync(join(box.work, "pwned.txt"))).toBe(false);
		const [state] = toolResults(llm.turns().at(-1) as NonNullable<ReturnType<typeof llm.turns>[0]>);
		expect(state).toContain("<promise>DONE</promise>");
		expect(state).toContain("$(touch pwned.txt)");
	});
});

describe("bundled skills", () => {
	const SKILLS = ls("skills");
	/** Frontmatter `disable-model-invocation: true` keeps a skill out of the tool's list; /skill:name still loads it. */
	const modelVisible = (name: string): boolean =>
		!/^disable-model-invocation:\s*true/m.test(readFileSync(join(RESOURCES, "skills", name, "SKILL.md"), "utf8"));

	test("J4-20 the 12 skills are the ones listed here", () => {
		expect(SKILLS).toEqual([
			"code-simplification",
			"diagnose",
			"plan-workflow",
			"ponytail",
			"ponytail-audit",
			"ponytail-debt",
			"ponytail-gain",
			"ponytail-help",
			"ponytail-review",
			"pr-review",
			"security-audit",
			"skill-creator",
		]);
	});

	test("J4-20 /skill:<name> arg carries each skill's body to the model, with the argument after it", async ({
		llm,
		startRpcWith,
	}) => {
		const rpc = startRpcWith();
		for (const name of SKILLS) {
			llm.script(reply(`ok ${name}`));
			await runCommand(rpc, `/skill:${name} SKILLARG-${name}`);
			const text = userTextWith(llm, `<skill name="${name}"`);
			expect(text, name).toContain(`<skill name="${name}"`);
			expect(text, name).toContain(`SKILLARG-${name}`);
			// The body after the frontmatter: its first heading.
			const body = readFileSync(join(RESOURCES, "skills", name, "SKILL.md"), "utf8").replace(
				/^---\n[\s\S]*?\n---\n/,
				"",
			);
			const heading = body.split("\n").find((l) => l.trim().length > 0) ?? "";
			expect(text, name).toContain(heading.trim());
		}
	});

	test("J4-20 the skill tool lists the model-invocable ones; --no-skills drops them all; a default headless run has no skill tool", async ({
		llm,
		box,
	}) => {
		llm.script(reply("lean"), reply("one"), reply("two"));
		// Top-level headless runs drop the `skill` tool (ADR-0052, #595); harness.headless.tools: "all" keeps it.
		expect((await runCli(box, ["-p", "hello"])).code).toBe(0);
		box.setSettings(HEADLESS_ALL_TOOLS);
		expect((await runCli(box, ["-p", "hello"])).code).toBe(0);
		expect((await runCli(box, ["--no-skills", "-p", "hello"])).code).toBe(0);
		const [lean, withSkills, without] = llm.turns().map((t) => JSON.stringify(t.body.tools));
		for (const name of SKILLS) {
			expect(lean?.includes(`/${name} - `), name).toBe(false);
			expect(withSkills?.includes(`/${name} - `), name).toBe(modelVisible(name));
			expect(without?.includes(`/${name} - `), name).toBe(false);
		}
		expect(withSkills).toContain("/diagnose - ");
	});

	test("J4-20 with --no-skills /skill:<name> is not expanded: the text goes to the model as typed", async ({
		llm,
		box,
	}) => {
		llm.script(reply("ok"));
		const run = await runCli(box, ["--no-skills", "-p", "/skill:diagnose why"]);
		expect(run.code, run.stderr).toBe(0);
		const text = lastUserText(llm.turns()[0] as NonNullable<ReturnType<typeof llm.turns>[0]>);
		expect(text).not.toContain('<skill name="diagnose"');
	});
});

describe("/plan-todos", () => {
	const PLAN =
		"Tier: T0 (docs only)\n\nPlan:\n1. Create the marker file\n   - write marker.txt. Done when it exists.\n";

	test("J4-21 with no plan it says so; after a plan is accepted it lists the numbered tasks", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		box.setSettings(ALLOW_MUTATIONS);
		const rpc = startRpcWith();
		let from = rpc.proc.records.length;
		await rpc.request({ type: "prompt", message: "/plan-todos" });
		await rpc.proc.waitForRecord("a notification", (r) => r.method === "notify", 30_000, from);
		expect(notifications(rpc.proc.records)).toContain("No todos. Create a plan first with /plan");

		llm.script(toolCall("plan_mode_complete", { plan: PLAN }));
		from = rpc.proc.records.length;
		await rpc.request({ type: "prompt", message: "/plan make a marker" });
		const menu = await rpc.proc.waitForRecord(
			"the plan menu",
			(r) => r.type === "extension_ui_request" && r.title === "Plan mode - what next?",
			30_000,
			from,
		);
		llm.script(reply("executing"), reply("PLAN BLOCKED: nothing else to do in this sandbox"));
		from = rpc.proc.records.length;
		rpc.proc.send({ type: "extension_ui_response", id: menu.id, value: "Execute the plan (track progress)" });
		await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
		from = rpc.proc.records.length;
		await rpc.request({ type: "prompt", message: "/plan-todos" });
		await rpc.proc.waitForRecord(
			"the list",
			(r) => String(r.message ?? "").startsWith("Plan Progress:"),
			30_000,
			from,
		);
		expect(notifications(rpc.proc.records).at(-1)).toMatch(/^Plan Progress:\n1\. \S/);
	});
});

describe("/todos-widget", () => {
	const rig = useUiRig();

	/** Sends `/todos-widget <arg>`; the argument completion list takes the first Enter, so Enter again while the line stays. */
	async function widget(tui: Tui, arg: string): Promise<void> {
		const line = `/todos-widget${arg ? ` ${arg}` : ""}`;
		await command(tui, line);
		await tui.waitFor("the command to leave the editor or the completion to close", (s) => {
			if (inEditor(line)(s)) tui.keys("Enter");
			return !inEditor(line)(s);
		});
	}
	const said = (tui: Tui, text: string) => tui.waitFor(`"${text}"`, (s) => squash(s).includes(text));

	test("J4-22 in the terminal UI: no argument reports the mode, an unknown one the usage, off and compact change it", async () => {
		const tui = await rig.start({ rows: 40 });
		await widget(tui, "");
		await said(tui, "Todo widget: full. Usage: /todos-widget off|compact|full");
		await widget(tui, "sideways");
		await tui.waitFor(
			"the usage line twice",
			(s) => squash(s).split("Usage: /todos-widget off|compact|full").length >= 3,
		);
		await widget(tui, "compact");
		await said(tui, "Todo widget: compact");
		await widget(tui, "off");
		await said(tui, "Todo widget: off");
		await widget(tui, "");
		await said(tui, "Todo widget: off. Usage:");
		expect(rig.llm.turns()).toHaveLength(0);
	});
});

describe("/todos-widget outside the terminal UI", () => {
	test("J4-23 over RPC it refuses with a warning that points at /todos, and runs no turn", async ({
		llm,
		startRpcWith,
	}) => {
		const rpc = startRpcWith();
		const from = rpc.proc.records.length;
		await rpc.request({ type: "prompt", message: "/todos-widget off" });
		await rpc.proc.waitForRecord("a notification", (r) => r.method === "notify", 30_000, from);
		expect(notifications(rpc.proc.records)).toContain("/todos-widget needs the terminal UI; /todos lists the todos");
		expect(llm.turns()).toHaveLength(0);
	});
});
