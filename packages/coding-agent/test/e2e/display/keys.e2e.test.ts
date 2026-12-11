// The app.session.* keys of the /resume picker (path, sort, named filter, rename, delete) and the app.tree.* keys of
// /tree (fold, label, label time, filters, copy), driven in the TUI. The default keys are the shipped ones: the
// claude-compat layer moved app.tree.filter.cycleForward to alt+shift+o (docs/claude-code-compat.md).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { runCli, waitFor } from "../support/cli.ts";
import { reply, toolCall } from "../support/fake-llm.ts";
import type { Sandbox } from "../support/sandbox.ts";
import type { Tui } from "../support/tmux.ts";
import { command, settled, squash, submit, useUiRig } from "../tui-ui/helpers.ts";

/** Kitty-protocol ctrl+backspace: tmux has no key name for it. */
const CTRL_BACKSPACE = "\x1b[127;5u";

/** Session files (*.jsonl) under the agent dir, with their text. */
function sessionFiles(box: Sandbox): { path: string; text: string }[] {
	const out: { path: string; text: string }[] = [];
	const walk = (dir: string): void => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else if (entry.name.endsWith(".jsonl")) out.push({ path, text: readFileSync(path, "utf8") });
		}
	};
	walk(box.agentDir);
	return out;
}

const fileOf = (box: Sandbox, firstPrompt: string) => sessionFiles(box).find((f) => f.text.includes(firstPrompt));

describe("/resume picker keys", () => {
	const rig = useUiRig();

	/** One finished -p session per prompt (the first one named), so the picker has rows to act on. */
	async function seed(): Promise<void> {
		rig.llm.script(reply("A1"), reply("A2"), reply("A3"));
		const runs = [
			["-p", "question alpha", "--name", "n-alpha"],
			["-p", "question bravo"],
			["-p", "question charlie"],
		];
		// Parallel: the order of the rows is not relied on, tests pick their row by a typed query.
		for (const done of await Promise.all(runs.map((args) => runCli(rig.box, args)))) {
			expect(done.code, done.stderr).toBe(0);
		}
	}

	const picker = (s: string) => s.includes("Resume Session") && s.includes("n-alpha");

	test("K3-1 ctrl+p shows the session paths, ctrl+s cycles the sort, ctrl+n filters the named ones (and each toggles back)", async () => {
		await seed();
		const tui = await rig.start({ cols: 120 });
		await command(tui, "/resume");
		const first = await tui.waitFor("the picker", picker);
		expect(first).toContain("path (off)");
		expect(first).toContain("Sort: Threaded");
		expect(first).toContain("Name: All");
		expect(first).not.toContain("~/.nycode/agent/sessions");

		tui.keys("C-p");
		const shown = await tui.waitFor("the paths", (s) => s.includes("path (on)"));
		expect(shown).toContain("~/.nycode/agent/sessions/");
		tui.keys("C-p");
		const hidden = await tui.waitFor("the paths hidden", (s) => s.includes("path (off)"));
		expect(hidden).not.toContain("~/.nycode/agent/sessions");

		for (const sort of ["Recent", "Fuzzy", "Threaded"]) {
			tui.keys("C-s");
			await tui.waitFor(`Sort: ${sort}`, (s) => s.includes(`Sort: ${sort}`));
		}

		tui.keys("C-n");
		const named = await tui.waitFor("only the named session", (s) => s.includes("Name: Named"));
		expect(named).toContain("n-alpha");
		expect(named).not.toContain("question bravo");
		expect(named).not.toContain("question charlie");
		tui.keys("C-n");
		const all = await tui.waitFor("every session again", (s) => s.includes("Name: All"));
		expect(all).toContain("question bravo");
		expect(squash(all)).toContain("question charlie");
	});

	test("K3-2 ctrl+n with no named session says so and points at the key that shows them all", async () => {
		rig.llm.script(reply("A1"));
		const done = await runCli(rig.box, ["-p", "question alpha"]);
		expect(done.code, done.stderr).toBe(0);
		const tui = await rig.start({ cols: 120 });
		await command(tui, "/resume");
		await tui.waitFor("the picker", (s) => s.includes("Resume Session") && s.includes("question alpha"));
		tui.keys("C-n");
		await tui.waitFor("the empty named list", (s) =>
			squash(s).includes("No named sessions in current folder. Press ctrl+n to show all"),
		);
		tui.keys("C-n");
		await tui.waitFor("the list back", (s) => s.includes("question alpha") && s.includes("Name: All"));
	});

	test("K3-3 ctrl+r renames the selected session: the picker and the session file carry the new name; Esc and an empty name rename nothing", async () => {
		await seed();
		const tui = await rig.start({ cols: 120 });
		await command(tui, "/resume");
		await tui.waitFor("the picker", picker);
		tui.type("bravo");
		await tui.waitFor("the filtered row", (s) => s.includes("question bravo") && !s.includes("question charlie"));
		tui.keys("C-r");
		await tui.waitFor("the rename panel", (s) => s.includes("Rename Session") && s.includes("to cancel"));
		tui.type("renamed-b");
		await tui.waitFor("the typed name", (s) => s.includes("renamed-b"));
		tui.keys("Escape");
		await tui.waitFor("the list again", (s) => !s.includes("Rename Session") && s.includes("Resume Session"));
		expect(sessionFiles(rig.box).some((f) => f.text.includes("renamed-b"))).toBe(false);

		tui.keys("C-r");
		await tui.waitFor("the rename panel", (s) => s.includes("Rename Session"));
		tui.keys("Enter"); // an empty name is ignored: the panel stays
		tui.type("renamed-b");
		await tui.waitFor(
			"the name typed after the empty Enter",
			(s) => s.includes("Rename Session") && s.includes("renamed-b"),
		);
		tui.keys("Enter");
		await tui.waitFor("the renamed row", (s) => s.includes("Resume Session") && s.includes("renamed-b"));
		expect(fileOf(rig.box, "question bravo")?.text).toContain("renamed-b");
		expect(fileOf(rig.box, "question charlie")?.text).not.toContain("renamed-b");
	});

	test("K3-4 ctrl+d asks before deleting (Esc keeps the file); Enter then removes the selected session's file", async () => {
		await seed();
		const tui = await rig.start({ cols: 120 });
		await command(tui, "/resume");
		await tui.waitFor("the picker", picker);
		tui.type("charlie");
		await tui.waitFor("the filtered row", (s) => s.includes("question charlie") && !s.includes("question bravo"));
		tui.keys("C-d");
		await tui.waitFor("the confirmation", (s) => s.includes("Delete session?"));
		tui.keys("Escape");
		await tui.waitFor("the confirmation gone", (s) => !s.includes("Delete session?") && s.includes("ctrl+d delete"));
		expect(fileOf(rig.box, "question charlie")).toBeDefined();

		tui.keys("C-d");
		await tui.waitFor("the confirmation", (s) => s.includes("Delete session?"));
		tui.keys("Enter");
		await tui.waitFor("the deletion notice", (s) => /Session (moved to trash|deleted)/.test(s));
		await waitFor("the file gone", () => fileOf(rig.box, "question charlie") === undefined);
		expect(fileOf(rig.box, "question bravo")).toBeDefined();
	});

	test("K3-5 ctrl+backspace deletes only with an empty query; with a query it asks nothing and the query stays", async () => {
		rig.llm.script(reply("A1"), reply("A2"));
		for (const prompt of ["question bravo", "question charlie"]) {
			const done = await runCli(rig.box, ["-p", prompt]);
			expect(done.code, done.stderr).toBe(0);
		}
		const tui = await rig.start({ cols: 120 });
		await command(tui, "/resume");
		await tui.waitFor("the picker", (s) => s.includes("question charlie") && s.includes("question bravo"));
		tui.type("brav");
		await tui.waitFor("the filtered row", (s) => s.includes("> brav") && !s.includes("question charlie"));
		tui.type(CTRL_BACKSPACE);
		tui.type("o"); // the key before it was handled once the query grows
		const kept = await tui.waitFor("the query with the barrier", (s) => s.includes("> bravo"));
		expect(kept).not.toContain("Delete session?");
		expect(fileOf(rig.box, "question charlie")).toBeDefined();
		expect(fileOf(rig.box, "question bravo")).toBeDefined();

		tui.keys("C-u"); // the query is emptied again
		await tui.waitFor("both rows", (s) => s.includes("question charlie") && s.includes("question bravo"));
		tui.type(CTRL_BACKSPACE);
		await tui.waitFor("the confirmation", (s) => s.includes("Delete session?"));
		tui.keys("Enter");
		// The most recent session is selected first: charlie.
		await waitFor("the top session deleted", () => fileOf(rig.box, "question charlie") === undefined);
		expect(fileOf(rig.box, "question bravo")).toBeDefined();
		await tui.waitFor(
			"the row gone",
			(s) => s.includes("question bravo") && !s.includes("question charlie") && !s.includes("Delete session?"),
		);
	});
});

// Kitty-protocol sequences for keys tmux has no name for: alt+shift+o and shift+ctrl+o.
const ALT_SHIFT_O = "\x1b[111;4u";
const SHIFT_CTRL_O = "\x1b[111;6u";

/** Two answered prompts (the first reads a file), then /tree open with the cursor on the last answer. */
async function openTree(rig: ReturnType<typeof useUiRig>): Promise<Tui> {
	rig.box.write("data.txt", "hello\n");
	rig.llm.script(toolCall("read", { path: "data.txt" }), reply("ANS-ONE"), reply("ANS-TWO"));
	const tui = await rig.start({ rows: 40 });
	await submit(tui, "one");
	await tui.waitFor("answer one", (s) => s.includes("ANS-ONE") && settled(s));
	await submit(tui, "two");
	await tui.waitFor("answer two", (s) => s.includes("ANS-TWO") && settled(s));
	await command(tui, "/tree");
	await tui.waitFor("the tree", (s) => s.includes("Session Tree") && /^› • assistant: ANS-TWO/m.test(s));
	return tui;
}

describe("/tree filter keys", () => {
	const rig = useUiRig();
	test("K3-6 ctrl+t, ctrl+u, ctrl+a, ctrl+l and ctrl+d pick a filter; the old ctrl+o does not cycle", async () => {
		const tui = await openTree(rig);
		const first = tui.pane();
		expect(first).toContain("[read: data.txt]");
		expect(first).toMatch(/\(6\/6\)\s*$/m);

		// ctrl+o is not bound in the tree any more: were it the cycle, ctrl+t below would toggle back to the default view.
		tui.keys("C-o", "C-t");
		const noTools = await tui.waitFor("the no-tools filter", (s) => s.includes("(5/5) [no-tools]"));
		expect(noTools).not.toContain("[read: data.txt]");
		tui.keys("C-t");
		await tui.waitFor("the default view", (s) => /\(6\/6\)\s*$/m.test(s) && s.includes("[read: data.txt]"));

		tui.keys("C-u");
		const user = await tui.waitFor("the user-only filter", (s) => s.includes("(2/2) [user]"));
		expect(user).toContain("user: one");
		expect(user).toContain("user: two");
		expect(user).not.toContain("assistant: ANS");
		tui.keys("C-u");
		await tui.waitFor("the default view", (s) => /\(\d+\/6\)\s*$/m.test(s));

		tui.keys("C-l");
		const labeled = await tui.waitFor("the labeled-only filter", (s) => s.includes("(0/0) [labeled]"));
		expect(labeled).toContain("No entries found");
		tui.keys("C-a");
		const all = await tui.waitFor("the all filter", (s) => /\(\d+\/\d+\) \[all\]/.test(s));
		expect(Number(/\(\d+\/(\d+)\) \[all\]/.exec(all)?.[1])).toBeGreaterThan(6);
		tui.keys("C-d");
		const back = await tui.waitFor("the default view", (s) => /\(\d+\/6\)\s*$/m.test(s));
		expect(back).not.toContain("[all]");
	});

	test("K3-7 alt+shift+o cycles the filter forward through every mode and shift+ctrl+o cycles it backward", async () => {
		const tui = await openTree(rig);
		for (const label of ["[no-tools]", "[user]", "[labeled]", "[all]"]) {
			tui.type(ALT_SHIFT_O);
			await tui.waitFor(`the ${label} filter`, (s) => s.includes(`) ${label}`));
		}
		tui.type(ALT_SHIFT_O);
		await tui.waitFor("the default view again", (s) => /\(\d+\/6\)\s*$/m.test(s));

		tui.type(SHIFT_CTRL_O);
		await tui.waitFor("the all filter", (s) => s.includes(") [all]"));
		tui.type(SHIFT_CTRL_O);
		await tui.waitFor("the labeled filter", (s) => s.includes("(0/0) [labeled]"));
	});
});

describe("/tree label and copy keys", () => {
	const rig = useUiRig();

	test("K3-8 shift+l labels the selected entry (Esc cancels), shift+t shows the label time, ctrl+l lists the labeled entries", async () => {
		const tui = await openTree(rig);
		tui.type("L");
		await tui.waitFor("the label input", (s) => s.includes("Label (empty to remove):"));
		tui.type("mark");
		await tui.waitFor("the typed label", (s) => s.includes("> mark"));
		tui.keys("Escape");
		const cancelled = await tui.waitFor(
			"the tree back",
			(s) => !s.includes("Label (empty to remove):") && s.includes("Session Tree"),
		);
		expect(cancelled).not.toContain("[mark]");
		expect(sessionFiles(rig.box).some((f) => f.text.includes('"label":"mark"'))).toBe(false);

		tui.type("L");
		await tui.waitFor("the label input", (s) => s.includes("Label (empty to remove):"));
		tui.type("mark");
		await tui.waitFor("the typed label", (s) => s.includes("> mark"));
		tui.keys("Enter");
		const labeled = await tui.waitFor("the label on the row", (s) => /^› .*\[mark\] assistant: ANS-TWO/m.test(s));
		expect(labeled).not.toContain("[+label time]");
		await waitFor("the label in the session file", () =>
			sessionFiles(rig.box).some((f) => f.text.includes('"label":"mark"')),
		);

		tui.type("T");
		await tui.waitFor(
			"the label time",
			(s) => /^› .*\[mark\] \d\d:\d\d assistant: ANS-TWO/m.test(s) && s.includes("[+label time]"),
		);
		tui.type("T");
		await tui.waitFor(
			"the label time hidden",
			(s) => /^› .*\[mark\] assistant: ANS-TWO/m.test(s) && !s.includes("[+label time]"),
		);

		tui.keys("C-l");
		const only = await tui.waitFor("only the labeled entry", (s) => s.includes("(1/1) [labeled]"));
		expect(only).toContain("[mark] assistant: ANS-TWO");
		expect(only).not.toContain("user: one");
	});

	test("K3-9 ctrl+x copies the selected message to the clipboard", async () => {
		const tui = await openTree(rig);
		tui.keys("C-x");
		await tui.waitFor("the copy notice", (s) => s.includes("Copied selected message to clipboard"));
		expect(tui.buffer()).toBe("ANS-TWO");
		tui.keys("Up", "Up", "Up", "Up");
		await tui.waitFor("the cursor on the first user message", (s) => /^› • user: one/m.test(s));
		tui.keys("C-x");
		await waitFor("the first message in the clipboard", () => tui.buffer() === "one");
		expect(tui.buffer()).toBe("one");
	});
});

describe("/tree branch keys", () => {
	const rig = useUiRig({ settings: { branchSummary: { skipPrompt: true } } });
	const selected = (text: string) => (s: string) => new RegExp(`^› .*${text}`, "m").test(s);

	/** Two answered prompts, then back to the first answer and a prompt of its own: a tree with two branches. */
	async function branched(): Promise<Tui> {
		rig.llm.script(reply("ANS-ONE"), reply("ANS-TWO"), reply("ANS-BRANCH"));
		const tui = await rig.start({ rows: 40 });
		await submit(tui, "one");
		await tui.waitFor("answer one", (s) => s.includes("ANS-ONE") && settled(s));
		await submit(tui, "two");
		await tui.waitFor("answer two", (s) => s.includes("ANS-TWO") && settled(s));
		await command(tui, "/tree");
		await tui.waitFor("the tree", (s) => s.includes("Session Tree") && selected("assistant: ANS-TWO")(s));
		tui.keys("Up", "Up");
		await tui.waitFor("the cursor on the first answer", selected("assistant: ANS-ONE"));
		tui.keys("Enter");
		await tui.waitFor("the navigation", (s) => squash(s).includes("Navigated to selected point"));
		await submit(tui, "branch");
		await tui.waitFor("the branch answer", (s) => s.includes("ANS-BRANCH") && settled(s));
		await command(tui, "/tree");
		await tui.waitFor("the tree", (s) => s.includes("Session Tree") && selected("assistant: ANS-BRANCH")(s));
		return tui;
	}

	for (const [id, name, left, right] of [
		["K3-10", "ctrl+left and ctrl+right", "C-Left", "C-Right"],
		["K3-11", "alt+left and alt+right", "M-Left", "M-Right"],
	] as const) {
		test(`${id} ${name} jump to the branch start, fold it and unfold it, then jump to the branch end`, async () => {
			const tui = await branched();
			const start = await tui.waitFor("the branch start", (s) => s.includes("(6/8)"));
			expect(start).not.toContain("⊞");
			tui.keys(left);
			const atStart = await tui.waitFor(
				"the cursor on the branch start",
				(s) => s.includes("(4/8)") && selected("\\[system\\]")(s),
			);
			expect(atStart).toContain("assistant: ANS-BRANCH");
			tui.keys(left);
			const folded = await tui.waitFor("the branch folded", (s) => s.includes("(4/6)") && s.includes("⊞"));
			expect(folded).not.toContain("assistant: ANS-BRANCH");
			expect(folded).toContain("assistant: ANS-TWO");
			tui.keys(right);
			await tui.waitFor("the branch unfolded", (s) => s.includes("(4/8)") && !s.includes("⊞"));
			tui.keys(right);
			await tui.waitFor(
				"the cursor on the branch end",
				(s) => s.includes("(6/8)") && selected("assistant: ANS-BRANCH")(s),
			);
		});
	}
});
