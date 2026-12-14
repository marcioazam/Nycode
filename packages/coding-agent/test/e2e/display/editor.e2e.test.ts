// Editor, interaction and rendering settings: the external editor, double Escape, the /tree filter, hidden thinking,
// editor padding, the autocomplete list size, code block indent and mermaid diagrams. The padding, indent and mermaid
// cases run on the core UI (`-ne`) too: the default extensions replace its editor and code block renderer.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { reply, stall, toolCall } from "../support/fake-llm.ts";
import { SAFE_PATH } from "../support/sandbox.ts";
import { idle, squash, submit } from "../tui-ui/helpers.ts";
import { fakeBinary, scenario, sendCore, startCoreTui } from "./j1-helpers.ts";

const readIfThere = (path: string): string | undefined => (existsSync(path) ? readFileSync(path, "utf8") : undefined);

// Every scenario owns its sandbox, fake provider and tmux server, so the groups run side by side.
vi.setConfig({ maxConcurrency: 6 });

describe.concurrent("editor and rendering settings", () => {
	describe("J1-22 externalEditor (ctrl+g)", () => {
		type Kind = "edits" | "fails" | "missing";
		const edit = (kind: Kind) =>
			scenario({}, async (rig) => {
				const argsFile = join(rig.box.root, "args.txt");
				const seenFile = join(rig.box.root, "seen.txt");
				// The editor gets its arguments and the prompt file last: record both, then write its own text.
				const body =
					kind === "fails"
						? "exit 1"
						: `printf '%s\\n' "$@" > '${argsFile}'\nfor f; do :; done\ncat "$f" > '${seenFile}'\nprintf 'from-editor' > "$f"`;
				const editor = fakeBinary(rig.box, "fakeed", body);
				const command = kind === "missing" ? join(rig.box.root, "no-such-editor") : editor.path;
				rig.box.setSettings({ externalEditor: `${command} --wait` });
				const tui = await rig.start({ env: { PATH: `${editor.dir}:${SAFE_PATH}` } });
				tui.type("draft text");
				await tui.waitFor("the draft", (s) => s.includes("❯ draft text"));
				tui.keys("C-g");
				const done: Record<Kind, string> = {
					edits: "❯ from-editor",
					fails: "External editor exited with code 1; prompt unchanged",
					missing: "Failed to launch external editor",
				};
				const screen = await tui.waitFor("the editor's outcome", (s) => squash(s).includes(done[kind]));
				return { screen, args: readIfThere(argsFile)?.split("\n"), seen: readIfThere(seenFile) };
			});

		test("the editor named by the setting gets the prompt in a file and its edit comes back into the input", async () => {
			const run = await edit("edits");
			expect(run.args?.[0]).toBe("--wait");
			expect(run.args?.[1]).toMatch(/prompt\.md$/);
			expect(run.seen).toBe("draft text");
			expect(run.screen).toContain("❯ from-editor");
		});

		test("an editor that exits non-zero or cannot start leaves the draft alone and says why", async () => {
			const [fails, missing] = await Promise.all([edit("fails"), edit("missing")]);
			expect(fails.screen).toContain("❯ draft text");
			expect(squash(fails.screen)).toContain("External editor exited with code 1; prompt unchanged");
			expect(missing.screen).toContain("❯ draft text");
			expect(squash(missing.screen)).toContain("Failed to launch external editor");
		});
	});

	describe("J1-23 doubleEscapeAction", () => {
		const SESSION_TREE = "Session Tree";
		const FORK = "Fork from Message";
		/** Presses Escape `presses` times in quick succession with an empty editor; resolves with the screen to judge. */
		const pressEscape = (settings: Record<string, unknown>, presses: number, opens: string | undefined) =>
			scenario(settings, async (rig) => {
				const tui = await rig.start();
				rig.llm.script(reply("first-answer"));
				await submit(tui, "first-prompt");
				await tui.waitFor("the reply", (s) => s.includes("first-answer") && idle(s));
				// Separate presses (two Escapes in one write are one Alt+Escape) must land within the 500 ms window; under
				// load tmux may be slower than that, so a pair that opens nothing is repeated. A stray first Escape of a
				// missed pair only pairs with the next one.
				const press = async (): Promise<void> => {
					tui.keys("Escape");
					await new Promise((resolve) => setTimeout(resolve, 60));
				};
				if (opens !== undefined) {
					for (let attempt = 0; attempt < 6; attempt++) {
						await press();
						await press();
						try {
							return await tui.waitFor(`${opens} on screen`, (s) => s.includes(opens), 3000);
						} catch {
							// try the pair again
						}
					}
					return tui.waitFor(`${opens} on screen`, (s) => s.includes(opens), 1000);
				}
				for (let i = 0; i < presses; i++) await press();
				// A resize reaches the app outside the input stream: once the frame has the new width, the lone Escape
				// (flushed after its 10 ms window) was handled before it.
				tui.resize(70, 30);
				return tui.waitFor("a 70-column frame", (s) =>
					s.split("\n").some((line) => line.startsWith("╭") && line.endsWith("╮") && [...line].length === 70),
				);
			});

		test("the default opens the session tree; fork opens the fork picker", async () => {
			const [tree, fork] = await Promise.all([
				pressEscape({}, 2, SESSION_TREE),
				pressEscape({ doubleEscapeAction: "fork" }, 2, FORK),
			]);
			expect(tree).not.toContain(FORK);
			expect(fork).not.toContain(SESSION_TREE);
		});

		test("none opens nothing, and a single Escape opens nothing either", async () => {
			const [none, single] = await Promise.all([
				pressEscape({ doubleEscapeAction: "none" }, 2, undefined),
				pressEscape({}, 1, undefined),
			]);
			for (const screen of [none, single]) {
				expect(screen).not.toContain(SESSION_TREE);
				expect(screen).not.toContain(FORK);
			}
		});
	});

	describe("J1-24 treeFilterMode", () => {
		const tree = (settings: Record<string, unknown>) =>
			scenario(settings, async (rig) => {
				const tui = await rig.start();
				rig.llm.script(toolCall("read", { path: "nope.txt" }), reply("first-answer"));
				await submit(tui, "first-prompt");
				await tui.waitFor("the reply", (s) => s.includes("first-answer") && idle(s));
				await submit(tui, "/tree");
				return tui.waitFor("the tree", (s) => s.includes("Session Tree") && /\(\d+\/\d+\)/.test(s));
			});

		test("user-only starts /tree on the user entries; the default lists the assistant too; an unknown mode is the default", async () => {
			const [userOnly, standard, unknown] = await Promise.all([
				tree({ treeFilterMode: "user-only" }),
				tree({}),
				tree({ treeFilterMode: "everything" }),
			]);
			expect(userOnly).toContain("[user]");
			expect(userOnly).toContain("user: first-prompt");
			expect(userOnly).not.toContain("assistant: first-answer");
			for (const screen of [standard, unknown]) {
				expect(screen).toContain("assistant: first-answer");
				expect(screen).not.toMatch(/\(\d+\/\d+\) \[/);
			}
		});
	});

	describe("J1-25 hideThinkingBlock", () => {
		const REASONING = "my private reasoning here";
		const answer = (settings: Record<string, unknown>) =>
			scenario(settings, async (rig) => {
				const tui = await rig.start();
				rig.llm.script(reply("ANSWER-OK", REASONING));
				await submit(tui, "hi");
				return tui.waitFor("the reply", (s) => s.includes("ANSWER-OK") && idle(s));
			});

		test("true starts with the reasoning collapsed to a one-line summary; the default shows it", async () => {
			const [hidden, shown] = await Promise.all([answer({ hideThinkingBlock: true }), answer({})]);
			expect(hidden).not.toContain(REASONING);
			expect(hidden).toContain("alt+t abre");
			expect(shown).toContain(REASONING);
			expect(shown).not.toContain("alt+t abre");
		});
	});

	describe("J1-4 editorPaddingX", () => {
		/** Column of the typed text in the input. */
		const column = (settings: Record<string, unknown>, core: boolean) =>
			scenario(settings, async (rig) => {
				const tui = core ? await startCoreTui(rig) : await rig.start();
				tui.type("abc");
				const screen = await tui.waitFor("the text", (s) => s.split("\n").some((l) => /\babc\b/.test(l)));
				return screen.split("\n").flatMap((l) => (/\babc\b/.test(l) ? [l.indexOf("abc")] : []))[0];
			});

		test("the core editor pads 0 cells by default and the configured number otherwise", async () => {
			const [none, three] = await Promise.all([column({}, true), column({ editorPaddingX: 3 }, true)]);
			expect(none).toBeDefined();
			expect((three ?? 0) - (none ?? 0)).toBe(3);
		});
	});

	describe("J1-5 autocompleteMaxVisible", () => {
		/** Entries on screen in the open slash-command list. */
		const entries = (settings: Record<string, unknown>) =>
			scenario(settings, async (rig) => {
				const tui = await rig.start({ cols: 80, rows: 40 });
				tui.type("/");
				const screen = await tui.waitFor("the command list", (s) => /\(1\/\d+\)/.test(s));
				return screen.split("\n").filter((l) => /^ {4,6}(?:→ )?[\w:.-]+ {2,}\S+ · /.test(l)).length;
			});

		test("the list shows 5 entries by default, the configured count otherwise, and never fewer than 3", async () => {
			const [standard, three, eight, one] = await Promise.all([
				entries({}),
				entries({ autocompleteMaxVisible: 3 }),
				entries({ autocompleteMaxVisible: 8 }),
				entries({ autocompleteMaxVisible: 1 }),
			]);
			expect([standard, three, eight, one]).toEqual([5, 3, 8, 3]);
		});
	});

	describe("J1-16 markdown.codeBlockIndent", () => {
		const CODE = "```python\nprint(1)\n```\nend-of-reply";
		const codeLine = (settings: Record<string, unknown>, core: boolean) =>
			scenario(settings, async (rig) => {
				const tui = core ? await startCoreTui(rig) : await rig.start();
				rig.llm.script(reply(CODE));
				if (core) {
					await sendCore(tui, "go");
					await tui.waitFor("the run over", (s) => s.includes("end-of-reply") && /↑\d+/.test(s));
				} else {
					await submit(tui, "go");
					await tui.waitFor("the run over", (s) => s.includes("end-of-reply") && idle(s));
				}
				return tui
					.pane()
					.split("\n")
					.find((l) => l.includes("print(1)"));
			});

		test("the configured prefix indents the code on the core renderer; the default is two spaces", async () => {
			const [custom, standard] = await Promise.all([
				codeLine({ markdown: { codeBlockIndent: ">>" } }, true),
				codeLine({}, true),
			]);
			expect(custom).toMatch(/^\s*>>print\(1\)/);
			expect(standard).toMatch(/^ +print\(1\)/);
			expect(standard).not.toContain(">>");
		});
	});

	describe("J1-17 markdown.mermaid", () => {
		const MERMAID = "```mermaid\ngraph TD\n  A[Start] --> B[End]\n```\nend-of-reply";
		const BOX = "┌───────┐";
		/** The screen while the reply is still streaming (`streaming`) or once it has finished. */
		const diagram = (mode: string, phase: "streaming" | "finished", core: boolean) =>
			scenario({ markdown: { mermaid: mode } }, async (rig) => {
				const tui = core ? await startCoreTui(rig) : await rig.start();
				rig.llm.script(phase === "streaming" ? stall(MERMAID) : reply(MERMAID));
				if (core) await sendCore(tui, "go");
				else await submit(tui, "go");
				await tui.waitFor("the whole reply", (s) => s.includes("end-of-reply"));
				if (phase === "finished") {
					// The usage line of the footer appears when the message is complete.
					await tui.waitFor("the run over", (s) => (core ? /↑\d+/.test(s) : idle(s)));
				}
				return tui.pane();
			});

		test("streaming draws the diagram as the reply arrives; off and final show the source until the end", async () => {
			const [streaming, off, final] = await Promise.all([
				diagram("streaming", "streaming", true),
				diagram("off", "streaming", true),
				diagram("final", "streaming", true),
			]);
			expect(streaming).toContain(BOX);
			for (const screen of [off, final]) {
				expect(screen).not.toContain(BOX);
				expect(screen).toContain("A[Start] --> B[End]");
			}
		});

		test("once the reply is complete, final and streaming draw the diagram and off keeps the source", async () => {
			const [off, final, streaming] = await Promise.all([
				diagram("off", "finished", true),
				diagram("final", "finished", true),
				diagram("streaming", "finished", true),
			]);
			expect(off).not.toContain(BOX);
			expect(off).toContain("A[Start] --> B[End]");
			for (const screen of [final, streaming]) {
				expect(screen).toContain(BOX);
				expect(screen).not.toContain("A[Start] --> B[End]");
			}
		});
	});
});
