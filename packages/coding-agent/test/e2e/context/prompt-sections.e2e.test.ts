// What extensions add to or take from the system prompt: /init, output styles, the docs pointer and ponytail.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { waitFor } from "../support/cli.ts";
import { lastUserText, reply, systemText, toolCall } from "../support/fake-llm.ts";
import { ALLOW_MUTATIONS } from "../tools/helpers.ts";
import { APPROVABLE, command, printRun, test, withRpc, writeWork } from "./helpers.ts";

const lastSystem = (llm: { turns(): Parameters<typeof systemText>[0][] }): string =>
	systemText(llm.turns().at(-1) as Parameters<typeof systemText>[0]);

test("F2-5 /init sends the analysis prompt (focus and foreign rule files included) and the model writes AGENTS.md", async ({
	llm,
	box,
}) => {
	box.setSettings(ALLOW_MUTATIONS);
	writeWork(box, {
		".cursorrules": "be nice\n",
		".github/copilot-instructions.md": "copilot\n",
		"package.json": "{}\n",
	});
	llm.script(toolCall("write", { path: "AGENTS.md", content: "# Written by init\n" }), reply("INIT-DONE"));
	await withRpc(box, async (rpc) => {
		const from = rpc.proc.records.length;
		const response = await rpc.request({ type: "prompt", message: "/init the build scripts" });
		expect(response).toMatchObject({ success: true, data: { disposition: "handled" } });
		await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
	});
	const first = llm.turns()[0];
	const prompt = first ? lastUserText(first) : "";
	expect(prompt).toContain("Please analyze this codebase");
	expect(prompt).toContain("Focus area requested by the user: the build scripts");
	expect(prompt).toContain("Cursor rules exist");
	expect(prompt).toContain("Copilot instructions exist");
	expect(prompt).not.toContain("Windsurf rules exist");
	expect(prompt).toContain("Write the result to AGENTS.md at the project root");
	expect(llm.turns()).toHaveLength(2);
	await waitFor("AGENTS.md written", () => existsSync(join(box.work, "AGENTS.md")));
	expect(readFileSync(join(box.work, "AGENTS.md"), "utf8")).toBe("# Written by init\n");
});

test("F2-5 /init with a context file already at the root asks to improve it instead of writing a new one", async ({
	llm,
	box,
}) => {
	box.write("CLAUDE.md", "# existing\n");
	llm.script(reply("REVIEWED"));
	await withRpc(box, async (rpc) => {
		const from = rpc.proc.records.length;
		await rpc.request({ type: "prompt", message: "/init" });
		await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
	});
	const prompt = lastUserText(llm.turns()[0] as NonNullable<ReturnType<typeof llm.turns>[0]>);
	expect(prompt).toContain("A context file already exists at the project root: CLAUDE.md");
	expect(prompt).not.toContain("Write the result to AGENTS.md at the project root");
	expect(prompt).not.toContain("Focus area requested");
	expect(existsSync(join(box.work, "AGENTS.md"))).toBe(false);
});

test("F2-6 an output style replaces the coding instructions; keep-coding-instructions keeps them; Default restores", async ({
	llm,
	box,
}) => {
	box.writeAgent("output-styles/terse.md", "---\nname: Terse\ndescription: short\n---\nTERSE-STYLE-BODY\n");
	box.writeAgent("output-styles/keep.md", "---\nname: Keep\nkeep-coding-instructions: true\n---\nKEEP-STYLE-BODY\n");
	const plain = await printRun(box, llm);
	expect(plain.system).toContain("You are a coding assistant running inside Nycode");
	expect(plain.system).not.toContain("Output Style");

	box.setSettings({ outputStyle: "Terse" });
	const terse = await printRun(box, llm);
	expect(terse.system).toMatch(/^## Output Style: Terse\n\nTERSE-STYLE-BODY/);
	expect(terse.system).not.toContain("You are a coding assistant running inside Nycode");
	expect(terse.system).toContain("<project_context>"); // what follows the coding instructions survives

	box.setSettings({ outputStyle: "Keep" });
	const keep = await printRun(box, llm);
	expect(keep.system).toContain("You are a coding assistant running inside Nycode");
	expect(keep.system).toContain("## Output Style: Keep\n\nKEEP-STYLE-BODY");
});

test("F2-6 an unknown outputStyle changes nothing; a project style needs an approved project", async ({ llm, box }) => {
	writeWork(box, { ...APPROVABLE, ".claude/output-styles/proj.md": "---\nname: Proj\n---\nPROJ-STYLE-BODY\n" });
	box.setSettings({ outputStyle: "Nonexistent" });
	const unknown = await printRun(box, llm, ["--approve"]);
	expect(unknown.system).not.toContain("Output Style");
	expect(unknown.system).toContain("You are a coding assistant running inside Nycode");

	box.setSettings({ outputStyle: "Proj" });
	const unapproved = await printRun(box, llm);
	expect(unapproved.system).not.toContain("PROJ-STYLE-BODY");
	const approved = await printRun(box, llm, ["--approve"]);
	expect(approved.system).toContain("## Output Style: Proj\n\nPROJ-STYLE-BODY");
});

test("F2-6 /output-style <name> switches the style for the next turn and saves it in the project's settings.local.json", async ({
	llm,
	box,
}) => {
	writeWork(box, APPROVABLE);
	box.writeAgent("output-styles/terse.md", "---\nname: Terse\n---\nTERSE-STYLE-BODY\n");
	llm.script(reply("one"), reply("two"), reply("three"));
	await withRpc(
		box,
		async (rpc) => {
			expect(await command(rpc, "/output-style Terse")).toEqual(["Output style set to Terse (applies next turn)"]);
			await rpc.prompt("hello");
			expect(lastSystem(llm)).toContain("## Output Style: Terse");
			expect(JSON.parse(readFileSync(join(box.work, ".claude/settings.local.json"), "utf8"))).toEqual({
				outputStyle: "Terse",
			});
			expect(await command(rpc, "/output-style Default")).toEqual([
				"Output style reset to Default (applies next turn)",
			]);
			await rpc.prompt("again");
			expect(lastSystem(llm)).not.toContain("Output Style");
			const unknown = await command(rpc, "/output-style Nope");
			expect(unknown).toHaveLength(1);
			expect(unknown[0]).toMatch(/^Unknown output style: Nope\. Available: Default, .*Terse/);
		},
		["--approve"],
	);
});

test("F2-7 docs pointer: a compact pointer outside Nycode's own repo; /docs-pointer on|off|auto and an invalid argument", async ({
	llm,
	box,
}) => {
	llm.script(reply("a"), reply("b"), reply("c"), reply("d"));
	await withRpc(box, async (rpc) => {
		await rpc.prompt("one");
		expect(lastSystem(llm)).toContain("read them only when the task is about Nycode itself");
		expect(lastSystem(llm)).not.toContain("Main documentation:");

		expect(await command(rpc, "/docs-pointer on")).toEqual(["docs-pointer: on (seção completa de docs)"]);
		await rpc.prompt("two");
		expect(lastSystem(llm)).toContain("Main documentation:");
		expect(lastSystem(llm)).not.toContain("read them only when the task is about Nycode itself");

		expect(await command(rpc, "/docs-pointer zzz")).toEqual(["Uso: /docs-pointer on|off|auto"]);
		expect(await command(rpc, "/docs-pointer off")).toEqual(["docs-pointer: off (ponteiro compacto)"]);
		await rpc.prompt("three");
		expect(lastSystem(llm)).toContain("read them only when the task is about Nycode itself");
		expect(await command(rpc, "/docs-pointer auto")).toEqual(["docs-pointer: auto (ponteiro compacto)"]);
	});
});

test("F2-7 docs pointer: a project whose package.json names Nycode keeps the full docs section (auto)", async ({
	llm,
	box,
}) => {
	box.write("package.json", '{"name":"@nycode/coding-agent"}\n');
	const { system } = await printRun(box, llm);
	expect(system).toContain("Main documentation:");
	expect(system).not.toContain("read them only when the task is about Nycode itself");
});

test("F2-8 ponytail is on by default (full) and its level follows env, the headless setting and PONYTAIL_HEADLESS_MODE", async ({
	llm,
	box,
}) => {
	const level = (system: string): string => /PONYTAIL MODE ACTIVE — level: (\w+)/.exec(system)?.[1] ?? "none";
	expect(level((await printRun(box, llm)).system)).toBe("full");
	expect(level((await printRun(box, llm, [], { PONYTAIL_DEFAULT_MODE: "lite" })).system)).toBe("lite");
	expect(level((await printRun(box, llm, [], { PONYTAIL_DEFAULT_MODE: "off" })).system)).toBe("none");
	box.setSettings({ harness: { headless: { ponytail: "lite" } } });
	expect(level((await printRun(box, llm)).system)).toBe("lite");
	// The variable beats the headless setting; an invalid value is ignored.
	expect(level((await printRun(box, llm, [], { PONYTAIL_HEADLESS_MODE: "off" })).system)).toBe("none");
	expect(level((await printRun(box, llm, [], { PONYTAIL_HEADLESS_MODE: "bogus" })).system)).toBe("lite");
});

test("F2-8 /ponytail lite changes the next turn's rules and is recorded; an invalid mode warns and keeps the level; 'stop ponytail' turns it off", async ({
	llm,
	box,
}) => {
	const level = (): string => /PONYTAIL MODE ACTIVE — level: (\w+)/.exec(lastSystem(llm))?.[1] ?? "none";
	llm.script(reply("a"), reply("b"), reply("c"), reply("d"));
	await withRpc(box, async (rpc) => {
		await rpc.prompt("first");
		expect(level()).toBe("full");
		expect(await command(rpc, "/ponytail lite")).toEqual(["Ponytail mode set to lite."]);
		expect(await command(rpc, "/ponytail bogus")).toEqual(["Unknown or unsupported /ponytail mode."]);
		expect(await command(rpc, "/ponytail status")).toEqual(["Ponytail: current lite • default full"]);
		await rpc.prompt("second");
		expect(level()).toBe("lite");
		await rpc.prompt("stop ponytail");
		expect(level()).toBe("none");
		expect(await command(rpc, "/ponytail ultra")).toEqual(["Ponytail mode set to ultra."]);
		await rpc.prompt("fourth");
		expect(level()).toBe("ultra");
		const entries = rpc.proc.records.filter(
			(r) => r.type === "entry_appended" && (r.entry as { customType?: string }).customType === "ponytail-mode",
		);
		expect(entries.map((r) => (r.entry as { data: { mode: string } }).data.mode)).toEqual(["lite", "off", "ultra"]);
	});
});
