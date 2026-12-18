// The other app.* keys of the TUI: message copy, question and /btw dialogs, suspend, clipboard image paste, thinking
// save, model cycling backward, the unassigned app.session.* actions and branchSummary.skipPrompt. Default keys are the
// shipped ones, so the claude-compat remaps count (docs/claude-code-compat.md). Already covered elsewhere: app.interrupt,
// app.clear, app.exit (tui/interrupt-exit), app.thinking.toggle/cycle and the model cycle forward (tui/keybindings),
// app.tools.expand (tui-ui/transcript-view), app.message.followUp/dequeue (tui-ui/queue-chrome).
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { waitFor } from "../support/cli.ts";
import { reply, toolCall, toolResults, userTexts } from "../support/fake-llm.ts";
import { SAFE_PATH, type Sandbox } from "../support/sandbox.ts";
import type { Tui } from "../support/tmux.ts";
import { command, ready, settled, squash, submit, useUiRig } from "../tui-ui/helpers.ts";

const CTRL_SHIFT_DOT = "\x1b[46;6u";
const CTRL_SHIFT_COMMA = "\x1b[44;6u";
const first = <T>(list: readonly T[]): T => {
	const item = list[0];
	if (item === undefined) throw new Error("empty list");
	return item;
};

describe("app.message.copy (ctrl+x in the editor)", () => {
	const rig = useUiRig();

	test("K3-12 copies the last assistant message to the clipboard; with no answer yet it says so and copies nothing", async () => {
		rig.llm.script(reply("ANS-ONE"));
		const tui = await rig.start();
		tui.keys("C-x");
		await tui.waitFor("the empty notice", (s) => s.includes("No agent messages to copy yet."));
		expect(tui.buffer()).toBeUndefined();

		await submit(tui, "one");
		await tui.waitFor("the answer", (s) => s.includes("ANS-ONE") && settled(s));
		tui.keys("C-x");
		await waitFor("the answer in the clipboard", () => tui.buffer() === "ANS-ONE");
		expect(tui.buffer()).toBe("ANS-ONE");
	});
});

describe("app.question.toggleCollapse (alt+q)", () => {
	const rig = useUiRig();

	test("K3-13 collapses the question to one line, ignores the other keys meanwhile and expands it again", async () => {
		rig.llm.script(
			toolCall("question", { question: "Pick one?", options: [{ label: "alpha" }, { label: "beta" }] }),
			reply("DONE-Q"),
		);
		const tui = await rig.start();
		await submit(tui, "ask me");
		const open = await tui.waitFor("the dialog", (s) => s.includes("Pick one?") && s.includes("1-4 escolhe"));
		expect(open).toContain("2  beta");

		tui.keys("M-q");
		const collapsed = await tui.waitFor("the one-line dialog", (s) => s.includes("Pick one? · alt+q expande"));
		expect(collapsed).not.toContain("2  beta");
		// Collapsed, Down and Enter do nothing: the question stays open and unanswered.
		tui.keys("Down", "Enter");
		tui.keys("M-q");
		const expanded = await tui.waitFor(
			"the dialog expanded",
			(s) => s.includes("2  beta") && !s.includes("alt+q expande"),
		);
		expect(expanded).toContain("❯ 1  alpha");
		expect(rig.llm.turns()).toHaveLength(1);

		tui.keys("Enter");
		await tui.waitFor("the final answer", (s) => s.includes("DONE-Q"));
		expect(toolResults(first(rig.llm.turns().slice(1)))).toEqual(["User selected: 1. alpha"]);
	});
});

describe("/btw overlay keys", () => {
	const rig = useUiRig();
	const framed = (s: string) => /│ BTW-ANSWER/.test(s);

	test("K3-14 alt+w toggles the full-width borderless view and alt+/ moves the focus between the overlay and the editor", async () => {
		rig.llm.script(reply("BTW-ANSWER"));
		const tui = await rig.start({ cols: 100 });
		await command(tui, "/btw what is up");
		const open = await tui.waitFor("the overlay", framed);
		expect(squash(open)).toContain("alt+/ foco · alt+w largura total");

		tui.keys("M-w");
		const borderless = await tui.waitFor("the borderless view", (s) => s.includes("BTW-ANSWER") && !framed(s));
		expect(borderless).not.toContain("│ >");
		tui.keys("M-w");
		await tui.waitFor("the framed view again", framed);

		tui.type("abc");
		await tui.waitFor("the text in the overlay composer", (s) => s.includes("│ > abc"));
		expect(tui.pane()).not.toContain("❯ abc");
		tui.keys("M-/");
		tui.type("zzq");
		const editor = await tui.waitFor("the text in the editor", (s) => s.includes("❯ zzq"));
		expect(editor).toContain("│ > abc");
		tui.keys("M-/");
		tui.type("d");
		const back = await tui.waitFor("the overlay composer has the focus again", (s) => s.includes("│ > abcd"));
		expect(back).toContain("❯ zzq");
	});
});

describe("app.suspend (ctrl+z)", () => {
	const rig = useUiRig();
	const paneState = (tui: Tui, format: string): string =>
		spawnSync("tmux", ["-S", tui.socket, "display-message", "-p", "-t", "main", format], {
			encoding: "utf8",
		}).stdout.trim();

	// The kernel never stops an orphaned process group (the pane's has no shell above it), so the SIGTSTP the app sends
	// itself is a no-op here; what is observable is the terminal handover: the alternate screen is left on suspend and
	// entered again by SIGCONT, which is what `fg` sends.
	test("K3-15 leaves the alternate screen; SIGCONT (fg) brings the TUI back and it takes input again", async () => {
		const tui = await rig.start();
		expect(tui.alternateScreen()).toBe(true);
		tui.keys("C-z");
		await waitFor("the terminal handed back", () => !tui.alternateScreen());
		// The pane runs a launcher whose child is the app: `fg` signals the whole group, so do the same.
		const pane = paneState(tui, "#{pane_pid}");
		spawnSync("pkill", ["-CONT", "-P", pane]);
		process.kill(Number(pane), "SIGCONT");
		await waitFor("the alternate screen again", () => tui.alternateScreen());
		await tui.waitFor("the editor", ready);
		tui.type("back");
		await tui.waitFor("input handled again", (s) => s.includes("❯ back"));
	});
});

describe("app.suspend disabled", () => {
	const rig = useUiRig();

	test("K3-16 with an empty list for app.suspend, ctrl+z does nothing", async () => {
		rig.box.writeAgent("keybindings.json", `${JSON.stringify({ "app.suspend": [] })}\n`);
		const tui = await rig.start();
		tui.keys("C-z");
		tui.type("x");
		await tui.waitFor("the barrier char", (s) => s.includes("❯ x"));
		expect(tui.alternateScreen()).toBe(true);
	});
});

describe("app.clipboard.pasteImage (ctrl+v)", () => {
	const rig = useUiRig();

	/** A fake `xclip` that logs its arguments and serves a target list, an image and a text from files in the sandbox. */
	function fakeXclip(
		box: Sandbox,
		targets: string,
		text = "",
	): { env: Record<string, string>; log: () => string[]; tmp: string } {
		const bin = join(box.root, "bin");
		const tmp = join(box.root, "tmp");
		mkdirSync(bin);
		mkdirSync(tmp);
		const log = join(box.root, "xclip.log");
		writeFileSync(join(box.root, "targets"), targets);
		writeFileSync(join(box.root, "text"), text);
		writeFileSync(join(box.root, "image"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]));
		const script = `#!/bin/sh
echo "$*" >> ${log}
case "$*" in
*TARGETS*) cat ${box.root}/targets;;
*"-t image/png"*) cat ${box.root}/image;;
*-out*) cat ${box.root}/text;;
esac
`;
		writeFileSync(join(bin, "xclip"), script);
		chmodSync(join(bin, "xclip"), 0o755);
		return {
			// DISPLAY makes the app read the X clipboard, through the fake on PATH; TMPDIR keeps its temp file in the sandbox.
			env: { PATH: `${bin}:${SAFE_PATH}`, DISPLAY: ":99", TMPDIR: tmp },
			log: () => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []),
			tmp,
		};
	}
	const pasted = (tmp: string) => readdirSync(tmp).filter((f) => f.startsWith("nycode-clipboard-"));

	test("K3-17 an image on the clipboard is saved to a temp file and its path lands in the editor; alt+v is not bound on Linux", async () => {
		const fake = fakeXclip(rig.box, "text/plain\nimage/png\n");
		const tui = await rig.start({ cols: 120, env: fake.env });
		tui.keys("M-v"); // Windows and WSL only: here it must not read the clipboard
		tui.keys("C-v");
		const screen = await tui.waitFor("the path in the editor", (s) =>
			squash(s).includes(`❯ ${fake.tmp}/nycode-clipboard-`),
		);
		expect(squash(screen)).toMatch(/\.png/);
		const files = pasted(fake.tmp);
		expect(files).toHaveLength(1);
		expect([...readFileSync(join(fake.tmp, first(files)))]).toEqual([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
		expect(fake.log()).toEqual(["-selection clipboard -t TARGETS -o", "-selection clipboard -t image/png -o"]);
	});

	test("K3-18 without an image it pastes the clipboard text and writes no temp file", async () => {
		const fake = fakeXclip(rig.box, "text/plain\n", "CLIP-TEXT-FROM-XCLIP");
		const tui = await rig.start({ cols: 120, env: fake.env });
		tui.keys("C-v");
		await tui.waitFor("the text in the editor", (s) => s.includes("❯ CLIP-TEXT-FROM-XCLIP"));
		expect(pasted(fake.tmp)).toEqual([]);
	});
});

describe("app.thinking.save", () => {
	const rig = useUiRig();
	const settings = () => {
		const file = join(rig.box.agentDir, "settings.json");
		return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>) : {};
	};

	test("K3-19 a key assigned to it saves the selected level as the default; the compat layer leaves ctrl+s unbound", async () => {
		const tui = await rig.start();
		await command(tui, "/thinking");
		const plain = await tui.waitFor(
			"the selector",
			(s) => s.includes("Thinking Level") && s.includes("Enter to select"),
		);
		// BUG-AD: with no key bound the hint leaves the set-as-default part out; it showed an empty key name before.
		expect(plain).not.toContain("to set as default");
		expect(squash(plain)).toMatch(/Enter to select · [^·]+ to cancel/);
		tui.type("high");
		await tui.waitFor("the filtered level", (s) => s.includes("> high"));
		tui.keys("C-s");
		tui.keys("Enter");
		// ctrl+s was a no-op: Enter only selected the level for this session.
		await tui.waitFor("the session-only notice", (s) => squash(s).includes("Thinking level: high"));
		expect(settings().defaultThinkingLevel).toBeUndefined();

		rig.box.writeAgent("keybindings.json", `${JSON.stringify({ "app.thinking.save": "alt+s" })}\n`);
		await command(tui, "/reload");
		await tui.waitFor("the reload", (s) => s.includes("recarregado") && settled(s));
		await command(tui, "/thinking");
		await tui.waitFor("the selector with the key", (s) => /alt\+s to set as default/i.test(squash(s)));
		tui.type("low");
		await tui.waitFor("the filtered level", (s) => s.includes("> low"));
		tui.keys("M-s");
		await tui.waitFor("the default notice", (s) => squash(s).includes("Default thinking level: low"));
		// The keypress renders the notice on nextTick, before the queued settings write runs: wait for the file.
		await waitFor("the saved default", () => settings().defaultThinkingLevel === "low");
		expect(settings().defaultThinkingLevel).toBe("low");
	});
});

describe("model cycling backward", () => {
	const rig = useUiRig();
	const footer = (model: string) => (s: string) => new RegExp(`^Fake ${model} `, "m").test(s);

	test("K3-20 a key the user binds to app.model.cycleBackward goes back one model; ctrl+p is not the forward key", async () => {
		rig.box.writeAgent("keybindings.json", `${JSON.stringify({ "app.model.cycleBackward": "alt+m" })}\n`);
		const tui = await rig.start();
		await tui.waitFor("the model in the footer", footer("m1"));
		tui.keys("C-p");
		tui.type(CTRL_SHIFT_DOT);
		await tui.waitFor("the next model", (s) => s.includes("Switched to Fake m2") && footer("m2")(s));
		tui.keys("M-m");
		await tui.waitFor("the previous model", (s) => s.includes("Switched to Fake m1") && footer("m1")(s));
	});

	// docs/claude-code-compat.md (Ctrl+P / Ctrl+N row): "ciclo de modelo foi para ctrl+shift+. e ctrl+shift+,". The shipped
	// default of app.model.cycleBackward, shift+ctrl+p (docs/keybindings.md), is the plan-mode key.
	test("K3-21 ctrl+shift+, cycles back to the previous model (documented compat key)", async () => {
		const tui = await rig.start();
		await tui.waitFor("the model in the footer", footer("m1"));
		tui.type(CTRL_SHIFT_DOT);
		await tui.waitFor("the next model", (s) => s.includes("Switched to Fake m2") && footer("m2")(s));
		tui.type(CTRL_SHIFT_COMMA);
		await tui.waitFor("the previous model", (s) => s.includes("Switched to Fake m1") && footer("m1")(s), 8_000);
	});
});

describe("app.session.new, .tree, .fork and .resume", () => {
	const rig = useUiRig();
	const KEYS = {
		"app.session.new": "alt+n",
		"app.session.tree": "alt+g",
		"app.session.fork": "alt+k",
		"app.session.resume": "alt+r",
	};

	test("K3-22 have no default key; once assigned (and /reload ed) each opens its selector or starts the session", async () => {
		rig.llm.script(reply("ANS-ONE"));
		const tui = await rig.start();
		await submit(tui, "one");
		await tui.waitFor("the answer", (s) => s.includes("ANS-ONE") && settled(s));
		tui.keys("M-g", "M-k", "M-r", "M-n");
		tui.type("x");
		const unbound = await tui.waitFor("a typed barrier", (s) => s.includes("❯ x"));
		for (const text of ["Session Tree", "Fork from Message", "Resume Session", "New session started"]) {
			expect(unbound).not.toContain(text);
		}
		expect(unbound).toContain("ANS-ONE");
		tui.keys("BSpace");

		rig.box.writeAgent("keybindings.json", `${JSON.stringify(KEYS)}\n`);
		await command(tui, "/reload");
		await tui.waitFor("the reload", (s) => s.includes("recarregado") && settled(s));
		tui.keys("M-g");
		await tui.waitFor("the tree", (s) => s.includes("Session Tree") && s.includes("assistant: ANS-ONE"));
		tui.keys("Escape");
		await tui.waitFor("the tree closed", (s) => !s.includes("Session Tree") && settled(s));
		tui.keys("M-k");
		await tui.waitFor("the fork selector", (s) => s.includes("Fork from Message") && s.includes("Message 1 of 1"));
		tui.keys("Escape");
		await tui.waitFor("the fork selector closed", (s) => !s.includes("Fork from Message") && settled(s));
		tui.keys("M-r");
		await tui.waitFor("the resume picker", (s) => s.includes("Resume Session"));
		tui.keys("Escape");
		await tui.waitFor("the picker closed", (s) => !s.includes("Resume Session") && settled(s));
		tui.keys("M-n");
		const fresh = await tui.waitFor("the new session", (s) => s.includes("New session started"));
		expect(fresh).not.toContain("ANS-ONE");
	});
});

describe("branchSummary.skipPrompt", () => {
	/** Two answers, then /tree with the cursor on the first one and Enter: the point where the dialog may open. */
	async function navigateToFirstAnswer(rig: ReturnType<typeof useUiRig>): Promise<Tui> {
		rig.llm.script(reply("ANS-ONE"), reply("ANS-TWO"), reply("ANS-BRANCH"));
		const tui = await rig.start();
		await submit(tui, "one");
		await tui.waitFor("answer one", (s) => s.includes("ANS-ONE") && settled(s));
		await submit(tui, "two");
		await tui.waitFor("answer two", (s) => s.includes("ANS-TWO") && settled(s));
		await command(tui, "/tree");
		await tui.waitFor("the tree", (s) => s.includes("Session Tree") && /^› • assistant: ANS-TWO/m.test(s));
		tui.keys("Up", "Up");
		await tui.waitFor("the cursor on the first answer", (s) => /^› • assistant: ANS-ONE/m.test(s));
		tui.keys("Enter");
		return tui;
	}

	describe("true", () => {
		const rig = useUiRig({ settings: { branchSummary: { skipPrompt: true } } });

		test("K3-skip-1 navigating to another branch does not ask; it goes without a summary", async () => {
			const tui = await navigateToFirstAnswer(rig);
			const screen = await tui.waitFor("the navigation", (s) => squash(s).includes("Navigated to selected point"));
			expect(screen).not.toContain("Summarize branch?");
			await submit(tui, "branch prompt");
			await tui.waitFor("the branch answer", (s) => s.includes("ANS-BRANCH"));
			const turns = rig.llm.turns();
			expect(turns).toHaveLength(3);
			expect(userTexts(first(turns.slice(2)))).toEqual(["one", "branch prompt"]);
		});
	});

	describe("default", () => {
		const rig = useUiRig();

		test("K3-skip-2 without the key the TUI asks whether to summarize the branch", async () => {
			const tui = await navigateToFirstAnswer(rig);
			const screen = await tui.waitFor("the dialog", (s) => s.includes("Summarize branch?"));
			expect(screen).toContain("No summary");
			expect(squash(screen)).not.toContain("Navigated to selected point");
		});
	});
});
