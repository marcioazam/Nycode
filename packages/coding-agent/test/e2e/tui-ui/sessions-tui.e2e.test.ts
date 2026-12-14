// Session commands that need the TUI (the -p and RPC equivalents are in sessions/): /tree with and without a branch
// summary, the /resume picker, interactive /export and /share (offline, no authenticated gh).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { exportedSessionData } from "../sessions/session-helpers.ts";
import { runCli } from "../support/cli.ts";
import { httpError, reply, toolCall, toolResults, userTexts } from "../support/fake-llm.ts";
import { NO_RECOVERY } from "../support/sandbox.ts";
import type { Tui } from "../support/tmux.ts";
import { command, fits, settled, squash, submit, useUiRig } from "./helpers.ts";

/** Two finished turns, then /tree opened with the cursor on the first answer (the "Summarize branch?" dialog up). */
async function openTreeOnFirstAnswer(tui: Tui): Promise<void> {
	await submit(tui, "one");
	await tui.waitFor("answer one", (s) => s.includes("ANS-ONE") && settled(s));
	await submit(tui, "two");
	await tui.waitFor("answer two", (s) => s.includes("ANS-TWO") && settled(s));
	await command(tui, "/tree");
	const tree = await tui.waitFor("the tree", (s) => s.includes("Session Tree") && s.includes("assistant: ANS-TWO"));
	for (const row of ["user: one", "assistant: ANS-ONE", "user: two"]) expect(tree).toContain(row);
	tui.keys("Up", "Up");
	await tui.waitFor("the cursor on the first answer", (s) => /^› • assistant: ANS-ONE/m.test(s));
	tui.keys("Enter");
	await tui.waitFor("the summary dialog", (s) => s.includes("Summarize branch?"));
}

describe("/tree", () => {
	const rig = useUiRig({ settings: NO_RECOVERY });
	const turns = (): NonNullable<ReturnType<typeof rig.llm.turns>[0]>[] =>
		rig.llm.turns() as NonNullable<ReturnType<typeof rig.llm.turns>[0]>[];

	test("H15 navigating to an earlier answer without a summary: the next prompt branches from there", async () => {
		rig.llm.script(reply("ANS-ONE"), reply("ANS-TWO"), reply("ANS-BRANCH"));
		const tui = await rig.start();
		await openTreeOnFirstAnswer(tui);
		tui.keys("Enter"); // "No summary" is the first choice
		await tui.waitFor("the navigation notice", (s) => s.includes("Navigated to selected point"));
		await submit(tui, "branch prompt");
		await tui.waitFor("the branch answer", (s) => s.includes("ANS-BRANCH"));
		const history = userTexts(turns()[2] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>);
		expect(history).toEqual(["one", "branch prompt"]);
	});

	test("H15 'Summarize' asks the model for a branch summary, shows a collapsed summary row and the next prompt carries it", async () => {
		rig.llm.script(reply("ANS-ONE"), reply("ANS-TWO"), reply("SUMMARY-OF-BRANCH-TEXT"), reply("ANS-AFTER"));
		const tui = await rig.start({ cols: 48, rows: 30 });
		await openTreeOnFirstAnswer(tui);
		tui.keys("Down", "Enter");
		const screen = await tui.waitFor(
			"the summary row",
			(s) => s.includes("Branch summary") && s.includes("Navigated"),
		);
		expect(squash(screen)).toContain("[branch]");
		expect(fits(screen, 48)).toBe(true);
		await submit(tui, "after summary");
		await tui.waitFor("the next answer", (s) => s.includes("ANS-AFTER"));
		const texts = userTexts(turns()[3] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>).join("\n");
		expect(texts).toContain("SUMMARY-OF-BRANCH-TEXT");
		expect(texts).not.toContain("two");
	});

	test("H15 failure: a provider error while summarizing leaves the session where it was", async () => {
		rig.llm.script(reply("ANS-ONE"), reply("ANS-TWO"), httpError(500, "SUMMARY-DOWN"), reply("ANS-AFTER"));
		const tui = await rig.start();
		await openTreeOnFirstAnswer(tui);
		tui.keys("Down", "Enter");
		const screen = await tui.waitFor("the failure", (s) => s.includes("SUMMARY-DOWN"));
		expect(screen).not.toContain("Navigated to selected point");
		await tui.waitFor("the editor", settled);
		await submit(tui, "after failure");
		await tui.waitFor("the next answer", (s) => s.includes("ANS-AFTER"));
		expect(userTexts(turns()[3] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>)).toEqual([
			"one",
			"two",
			"after failure",
		]);
	});

	test("H15 failure: Esc at the summary dialog cancels, nothing navigates and the history stays whole", async () => {
		rig.llm.script(reply("ANS-ONE"), reply("ANS-TWO"), reply("ANS-AFTER"));
		const tui = await rig.start();
		await openTreeOnFirstAnswer(tui);
		tui.keys("Escape");
		// session-selectors.ts: Esc at the summary dialog shows the tree again with the same entry selected.
		await tui.waitFor(
			"the tree again, on the same entry",
			(s) => !s.includes("Summarize branch?") && /^› • assistant: ANS-ONE/m.test(s),
		);
		tui.keys("Escape");
		await tui.waitFor("the tree closed", (s) => !s.includes("Session Tree") && settled(s));
		expect(tui.pane()).not.toContain("Navigated to selected point");
		await submit(tui, "after cancel");
		await tui.waitFor("the next answer", (s) => s.includes("ANS-AFTER"));
		expect(userTexts(turns()[2] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>)).toEqual([
			"one",
			"two",
			"after cancel",
		]);
	});
});

describe("/resume", () => {
	const rig = useUiRig();

	test("H16 the picker lists an earlier session of the folder; Enter loads its conversation and the next prompt carries it", async () => {
		rig.llm.script(reply("PRIOR-ANSWER"), reply("RESUMED-ANSWER"));
		const prior = await runCli(rig.box, ["-p", "prior question"]);
		expect(prior.code, prior.stderr).toBe(0);
		const tui = await rig.start();
		await command(tui, "/resume");
		const picker = await tui.waitFor(
			"the picker",
			(s) => s.includes("Resume Session") && s.includes("prior question"),
		);
		expect(picker).toContain("tab scope");
		tui.keys("Enter");
		await tui.waitFor("the earlier conversation", (s) => s.includes("PRIOR-ANSWER") && !s.includes("Resume Session"));
		await submit(tui, "continue it");
		await tui.waitFor("the new answer", (s) => s.includes("RESUMED-ANSWER"));
		const turns = rig.llm.turns();
		expect(userTexts(turns[1] as NonNullable<(typeof turns)[0]>)).toEqual(["prior question", "continue it"]);
	});

	test("H16 failure: a filter with no match says so, and Esc closes the picker without loading anything", async () => {
		rig.llm.script(reply("PRIOR-ANSWER"));
		const prior = await runCli(rig.box, ["-p", "prior question"]);
		expect(prior.code, prior.stderr).toBe(0);
		const tui = await rig.start({ cols: 48, rows: 24, env: { NO_COLOR: "1" } });
		await command(tui, "/resume");
		await tui.waitFor("the picker", (s) => s.includes("tab scope") && s.includes("prior question"));
		tui.type("zzzzqq");
		const none = await tui.waitFor("the empty result", (s) => s.includes("No sessions in current folder"));
		expect(fits(none, 48)).toBe(true);
		// session-list.ts: Esc closes the picker at once, also with a filter typed.
		tui.keys("Escape");
		const closed = await tui.waitFor("the picker closed", (s) => !s.includes("tab scope") && settled(s));
		expect(closed).not.toContain("zzzzqq");
		expect(closed).not.toContain("PRIOR-ANSWER");
	});
});

describe("/export and /share", () => {
	const rig = useUiRig();
	const exported = (): string[] => readdirSync(rig.box.work).filter((f) => f.endsWith(".html"));

	test("H17 /export writes an HTML file in the folder with the conversation and prints its name", async () => {
		rig.llm.script(reply("ANS-ONE"));
		const tui = await rig.start();
		await submit(tui, "one");
		await tui.waitFor("the answer", (s) => s.includes("ANS-ONE") && settled(s));
		await command(tui, "/export");
		const screen = await tui.waitFor("the notice", (s) => squash(s).includes("Session exported to:"));
		const [file] = exported();
		expect(file).toMatch(/^nycode-session-.*\.html$/);
		expect(squash(screen)).toContain((file as string).slice(0, 30));
		const html = readFileSync(join(rig.box.work, file as string), "utf8");
		expect(exportedSessionData(html)).toContain("ANS-ONE");
	});

	test("H17 failure: with nothing to export, and to an unwritable path, it reports the error and writes no file", async () => {
		rig.llm.script(reply("ANS-ONE"));
		const tui = await rig.start({ cols: 48, rows: 24, env: { NO_COLOR: "1" } });
		await command(tui, "/export");
		const empty = await tui.waitFor("the empty notice", (s) =>
			squash(s).includes("Failed to export session: Nothing to export yet"),
		);
		expect(fits(empty, 48)).toBe(true);
		await submit(tui, "one");
		await tui.waitFor("the answer", (s) => s.includes("ANS-ONE") && settled(s));
		await command(tui, "/export /nonexistent-dir/x.html");
		await tui.waitFor("the path error", (s) => squash(s).includes("ENOENT: no such file or directory"));
		expect(exported()).toEqual([]);
	});

	test("H18 failure: /share offline without an authenticated gh reports it on screen and shares nothing", async () => {
		rig.llm.script(reply("ANS-ONE"));
		const tui = await rig.start();
		await submit(tui, "one");
		await tui.waitFor("the answer", (s) => s.includes("ANS-ONE") && settled(s));
		await command(tui, "/share");
		// Either answer is the documented refusal: gh missing from the sandbox PATH, or present without a login.
		const screen = await tui.waitFor("the refusal", (s) =>
			/GitHub CLI is not logged in|GitHub CLI \(gh\) is not installed/.test(squash(s)),
		);
		expect(squash(screen)).not.toMatch(/https:\/\/gist\.github\.com/);
		expect(rig.llm.turns()).toHaveLength(1);
	});

	test("H18 /share without a conversation shares nothing", async () => {
		const tui = await rig.start();
		await command(tui, "/share");
		const screen = await tui.waitFor("the refusal", (s) =>
			/Nothing to export|not logged in|not installed/.test(squash(s)),
		);
		expect(squash(screen)).not.toMatch(/gist\.github\.com/);
	});
});

// The interactive side of /cd: -p, JSON and RPC refuse it (context/compat-commands.e2e.test.ts, F2-20).
describe("/cd (interactive)", () => {
	const rig = useUiRig({ settings: { permissions: { allow: ["Bash"] } } });

	/** One finished turn, so the session has its file. */
	async function firstTurn(tui: Tui): Promise<void> {
		await submit(tui, "one");
		await tui.waitFor("the answer", (s) => s.includes("ANS-ONE") && settled(s));
	}

	/** A prompt whose scripted tool call runs `pwd`: the output the model got back. */
	async function pwd(tui: Tui): Promise<string[]> {
		await submit(tui, "where are you?");
		await tui.waitFor("the next answer", (s) => s.includes("WHERE-DONE") && settled(s));
		const last = rig.llm.turns().at(-1);
		return last ? toolResults(last) : [];
	}

	test("H22 /cd moves the same session to the directory: Enter takes the completion, a second Enter runs it", async () => {
		const target = rig.box.write("sub/keep.txt", "x\n").replace(/\/keep\.txt$/, "");
		rig.llm.script(reply("ANS-ONE"), toolCall("bash", { command: "pwd" }), reply("WHERE-DONE"));
		const tui = await rig.start();
		await firstTurn(tui);
		tui.type(`/cd ${target}`);
		// The typed text has no "sub/" yet, so a row with it is the directory completion.
		await tui.waitFor("the directory completion", (s) => s.includes(`❯ /cd ${target}`) && s.includes("sub/"));
		tui.keys("Enter");
		await tui.waitFor("the completion taken", (s) => s.includes(`❯ /cd ${target}/`));
		tui.keys("Enter");
		await tui.waitFor("the new directory", (s) => squash(s).includes(`Diretório de trabalho: ${target}`));
		expect(await pwd(tui)).toEqual([`${target}\n`]);
		// The same conversation goes on: the model still gets the first turn.
		expect(userTexts(rig.llm.turns().at(-1) as NonNullable<ReturnType<typeof rig.llm.turns>[0]>)).toContain("one");
	});

	test("H22 failure: /cd to a missing directory reports it and the tools keep running where they were", async () => {
		rig.llm.script(reply("ANS-ONE"), toolCall("bash", { command: "pwd" }), reply("WHERE-DONE"));
		const tui = await rig.start();
		await firstTurn(tui);
		await command(tui, "/cd /nonexistent-e2e");
		const screen = await tui.waitFor("the refusal", (s) =>
			squash(s).includes("/cd: /nonexistent-e2e não existe ou não é acessível"),
		);
		expect(screen).not.toContain("Diretório de trabalho:");
		expect(await pwd(tui)).toEqual([`${rig.box.work}\n`]);
	});
});
