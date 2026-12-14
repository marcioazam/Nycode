// Terminal and display settings: fullscreen exit output, scrollbar, copy-on-select, the terminal capability overrides
// (hyperlinks, true color, inline images, progress, hardware cursor), clear-on-shrink, image limits, icons and motion.
// Escape sequences are read from the raw bytes the app writes (tmux pipe-pane), the rest from the screen.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { runCli, waitFor } from "../support/cli.ts";
import { hang, reply, toolCall } from "../support/fake-llm.ts";
import { exited, idle, submit } from "../tui-ui/helpers.ts";
import { drag, makePng, pngWidth, recordOutput, scenario, sendCore, startCoreTui } from "./j1-helpers.ts";

const count = (text: string, needle: string | RegExp): number => text.match(new RegExp(needle, "g"))?.length ?? 0;

// Every scenario owns its sandbox, fake provider and tmux server, so the groups run side by side.
vi.setConfig({ maxConcurrency: 6 });

describe.concurrent("terminal display settings", () => {
	describe("J1-1 fullscreenExitOutput", () => {
		const quit = (settings: Record<string, unknown>) =>
			scenario(settings, async (rig) => {
				const tui = await rig.start();
				rig.llm.script(reply("EXIT-REPLY-TEXT"));
				await submit(tui, "hi");
				await tui.waitFor("the reply", (s) => s.includes("EXIT-REPLY-TEXT") && idle(s));
				await submit(tui, "/quit");
				const { code } = await waitFor("the app to exit", () => exited(tui));
				return { code, after: tui.pane({ history: 200 }), alternate: tui.alternateScreen() };
			});

		test("the default prints the transcript on the normal screen; resume-hint prints only the resume command", async () => {
			const [transcript, hint] = await Promise.all([quit({}), quit({ fullscreenExitOutput: "resume-hint" })]);
			for (const run of [transcript, hint]) {
				expect(run.code).toBe(0);
				expect(run.alternate).toBe(false);
				expect(run.after).toContain("To resume this session:");
			}
			expect(transcript.after).toContain("EXIT-REPLY-TEXT");
			expect(hint.after).not.toContain("EXIT-REPLY-TEXT");
		});
	});

	describe("J1-2 fullscreenScrollbar", () => {
		const topRows = (settings: Record<string, unknown>) =>
			scenario(settings, async (rig) => {
				const tui = await rig.start({ cols: 100, rows: 30 });
				rig.llm.script(reply("SCROLL-REPLY"));
				await submit(tui, "hi");
				const screen = await tui.waitFor("the reply", (s) => s.includes("SCROLL-REPLY") && idle(s));
				return screen.split("\n").slice(0, 3);
			});

		test("always draws the scrollbar track in the last column even when nothing scrolls; auto leaves it out", async () => {
			const [always, auto] = await Promise.all([topRows({ fullscreenScrollbar: "always" }), topRows({})]);
			for (const row of always) expect(row).toMatch(/[│┃]$/);
			for (const row of auto) expect(row).not.toMatch(/[│┃]$/);
		});
	});

	describe("J1-3 fullscreenCopyOnSelect", () => {
		const select = (settings: Record<string, unknown>) =>
			scenario(settings, async (rig) => {
				const tui = await rig.start({ cols: 100, rows: 30 });
				rig.llm.script(reply("alpha bravo charlie delta"));
				await submit(tui, "hi");
				const screen = await tui.waitFor("the reply", (s) => s.includes("alpha bravo") && idle(s));
				const lines = screen.split("\n");
				const row = lines.findIndex((l) => l.includes("alpha bravo"));
				drag(tui, row + 1, (lines[row] ?? "").indexOf("alpha") + 1, (lines[row] ?? "").indexOf("alpha") + 11);
				// Input is handled in order: once this letter shows, the whole drag has been handled too.
				tui.type("z");
				await tui.waitFor("the barrier letter", (s) => s.includes("❯ z"));
				return { buffer: tui.buffer(), screen: tui.pane() };
			});

		test("by default a drag copies the selected text; false selects without copying", async () => {
			const [copying, plain] = await Promise.all([select({}), select({ fullscreenCopyOnSelect: false })]);
			expect(copying.buffer).toBe("alpha bravo");
			expect(plain.buffer).toBeUndefined();
			expect(plain.screen).not.toContain("Copied!");
		});
	});

	describe("terminal capability overrides", () => {
		const LINK = "https://example.invalid/x";
		const capture = (settings: Record<string, unknown>, env: Record<string, string> = {}) =>
			scenario(settings, async (rig) => {
				writeFileSync(join(rig.box.work, "pic.png"), makePng(1200, 40));
				const tui = await rig.start({ cols: 100, rows: 30, env });
				const raw = recordOutput(rig.box, tui);
				rig.llm.script(toolCall("read", { path: "pic.png" }), reply(`see [the link](${LINK}) end-of-reply`));
				await submit(tui, "go");
				const screen = await tui.waitFor("the reply", (s) => s.includes("end-of-reply") && idle(s));
				const escapes = tui.pane({ escapes: true });
				const editorRow = escapes.split("\n").find((l) => l.includes("Pergunte")) ?? "";
				return { raw: raw(), screen, editorRow };
			});
		type Run = Awaited<ReturnType<typeof capture>>;
		let forced: Run; // every override on
		let plain: Run; // no overrides: the sandbox terminal is unknown, so nothing is detected
		let envKitty: Run; // inline images from the environment, default width
		let noImages: Run; // kitty forced, terminal.showImages false
		let imagesOff: Run; // kitty from the environment, terminal.images false
		let envOff: Run; // hyperlinks and true color from the environment, both turned off in settings
		const kitty = (run: Run) => run.raw.match(/\x1b_Ga=T[^;]*,c=(\d+)/);

		beforeAll(async () => {
			[forced, plain, envKitty, noImages, imagesOff, envOff] = await Promise.all([
				capture({
					showHardwareCursor: true,
					terminal: {
						hyperlinks: true,
						trueColor: true,
						images: "kitty",
						showTerminalProgress: true,
					},
				}),
				capture({}),
				capture({}, { NYCODE_IMAGE_PROTOCOL: "kitty" }),
				capture({ terminal: { images: "kitty", showImages: false } }),
				capture({ terminal: { images: false } }, { NYCODE_IMAGE_PROTOCOL: "kitty" }),
				capture(
					{ terminal: { hyperlinks: false, trueColor: false } },
					{ NYCODE_HYPERLINKS: "1", NYCODE_TRUE_COLOR: "1" },
				),
			]);
		}, 120_000);

		test("J1-6 showHardwareCursor puts the terminal cursor on the input and drops the drawn one", () => {
			expect(forced.raw).toContain("\x1b[?25h");
			expect(forced.editorRow).not.toContain("\x1b[7m");
			expect(plain.raw).not.toContain("\x1b[?25h");
			expect(plain.editorRow).toContain("\x1b[7m"); // the drawn cursor: one reverse-video cell
		});

		test("J1-7 terminal.showImages false keeps a forced image protocol from drawing the image", () => {
			expect(kitty(envKitty)).not.toBeNull();
			expect(kitty(noImages)).toBeNull();
			expect(noImages.raw).not.toContain("\x1b_Ga=T");
		});

		test("J1-10 terminal.showTerminalProgress writes OSC 9;4 progress while the agent works", () => {
			expect(forced.raw).toContain("\x1b]9;4;3");
			expect(plain.raw).not.toContain("\x1b]9;4;");
		});

		test("J1-11 terminal.hyperlinks true emits OSC 8 links; the unknown terminal's default prints the URL instead", () => {
			expect(forced.raw).toContain(`\x1b]8;;${LINK}`);
			expect(forced.screen).toContain("see the link end-of-reply");
			expect(plain.raw).not.toContain(`\x1b]8;;${LINK}`);
			expect(plain.screen).toContain(`the link (${LINK})`);
		});

		test("J1-11 terminal.hyperlinks false wins over NYCODE_HYPERLINKS=1", () => {
			expect(envOff.raw).not.toContain(`\x1b]8;;${LINK}`);
			expect(envOff.screen).toContain(`the link (${LINK})`);
		});

		test("J1-12 terminal.images kitty draws the image through the kitty protocol; the default does not", () => {
			expect(kitty(forced)).not.toBeNull();
			expect(kitty(plain)).toBeNull();
		});

		test("J1-12 terminal.images false turns off a protocol the environment asked for", () => {
			expect(kitty(envKitty)).not.toBeNull();
			expect(kitty(imagesOff)).toBeNull();
		});

		test("J1-13 terminal.trueColor true draws 24-bit colors only; the default uses the 256-color palette", () => {
			expect(count(forced.raw, /38;5;/)).toBe(0);
			expect(count(forced.raw, /38;2;/)).toBeGreaterThan(0);
			expect(count(plain.raw, /38;5;/)).toBeGreaterThan(count(plain.raw, /38;2;/));
		});

		test("J1-13 terminal.trueColor false wins over NYCODE_TRUE_COLOR=1", () => {
			expect(count(envOff.raw, /38;5;/)).toBeGreaterThan(count(envOff.raw, /38;2;/));
		});
	});

	describe("J1-8 terminal.imageWidthCells", () => {
		/** The width in cells of the kitty image drawn by the core read tool output. */
		const cells = (imageWidthCells: number | undefined) =>
			scenario(
				{ terminal: { images: "kitty", ...(imageWidthCells === undefined ? {} : { imageWidthCells }) } },
				async (rig) => {
					writeFileSync(join(rig.box.work, "pic.png"), makePng(1200, 400));
					const tui = await startCoreTui(rig, { cols: 100, rows: 30 });
					const raw = recordOutput(rig.box, tui);
					rig.llm.script(toolCall("read", { path: "pic.png" }), reply("end-of-reply"));
					await sendCore(tui, "go");
					await tui.waitFor("the run over", (s) => s.includes("end-of-reply") && /↑\d+/.test(s));
					return /\x1b_Ga=T[^;]*,c=(\d+)/.exec(raw())?.[1];
				},
			);

		test("the core UI draws the image at the configured width, 60 cells by default", async () => {
			const [narrow, standard] = await Promise.all([cells(20), cells(undefined)]);
			expect(narrow).toBe("20");
			expect(standard).toBe("60");
		});
	});

	describe("images read by the model", () => {
		const widths = (settings: Record<string, unknown>) =>
			scenario(settings, async (rig) => {
				writeFileSync(join(rig.box.work, "big.png"), makePng(2400, 100));
				rig.llm.script(toolCall("read", { path: "big.png" }), reply("done-img"));
				const result = await runCli(rig.box, ["-p", "--tools", "read", "look at big.png"]);
				expect(result.code).toBe(0);
				const sent = rig.llm.turns()[1];
				const body = JSON.stringify(sent?.body);
				const sizes = [...body.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g)].map((m) =>
					pngWidth(Buffer.from(m[1] ?? "", "base64")),
				);
				return { sizes, body };
			});

		test("J1-14 images.autoResize shrinks a 2400 px image to 2000 px before it is sent; false sends it as is", async () => {
			const [resized, original] = await Promise.all([widths({}), widths({ images: { autoResize: false } })]);
			expect(resized.sizes).toEqual([2000]);
			expect(original.sizes).toEqual([2400]);
		});

		test("J1-15 images.blockImages keeps the image out of the request and says so in the tool result", async () => {
			const [blocked, allowed] = await Promise.all([widths({ images: { blockImages: true } }), widths({})]);
			expect(blocked.sizes).toEqual([]);
			expect(blocked.body).toContain("Image reading is disabled.");
			expect(allowed.sizes).toHaveLength(1);
			expect(allowed.body).not.toContain("Image reading is disabled.");
		});
	});

	describe("J1-18 terminal.uiState", () => {
		const readJson = (path: string): unknown => {
			try {
				return JSON.parse(readFileSync(path, "utf8"));
			} catch {
				return undefined;
			}
		};
		/** Runs `/movimento reduzido`, which stores its choice in the UI state file, and returns what each file holds. */
		const movimento = () =>
			scenario({}, async (rig) => {
				const custom = join(rig.box.root, "custom-state.json");
				const tui = await rig.start({ env: { NYCODE_UI_STATE: custom } });
				tui.type("/movimento reduzido");
				await tui.waitFor("the command typed", (s) => s.includes("❯ /movimento reduzido"));
				tui.keys("Enter"); // the first Enter accepts the argument suggestion
				await tui.waitFor("the suggestion closed", (s) => !s.includes("→ reduzido"));
				tui.keys("Enter");
				await tui.waitFor("the notice", (s) => s.includes("Movimento: reduzido"));
				return { custom: readJson(custom), standard: readJson(join(rig.box.agentDir, "ui-state.json")) };
			});

		test("NYCODE_UI_STATE moves the file that stores the UI state", async () => {
			const run = await movimento();
			expect(run.custom).toEqual({ movimento: "reduzido" });
			expect(run.standard).toBeUndefined();
		});
	});

	describe("J1-19 terminal.reducedMotion", () => {
		/** The glyph in front of "pensando" in the editor border while the model has not answered. */
		const spinner = (settings: Record<string, unknown>, env: Record<string, string> = {}) =>
			scenario(settings, async (rig) => {
				const tui = await rig.start({ env });
				rig.llm.script(hang());
				await submit(tui, "hi");
				const screen = await tui.waitFor("the working status", (s) => /╭─ \S pensando/.test(s));
				return /╭─ (\S) pensando/.exec(screen)?.[1];
			});

		test("NYCODE_REDUCED_MOTION=1 replaces the braille spinner with a still dot", async () => {
			const [animated, reduced] = await Promise.all([spinner({}), spinner({}, { NYCODE_REDUCED_MOTION: "1" })]);
			expect(animated).toMatch(/[\u2800-\u28ff]/);
			expect(reduced).toBe("●");
		});
	});

	describe("J1-20 terminal.nerdFont and J1-21 terminal.asciiIcons", () => {
		/** The icon in front of the read tool line. */
		const readIcon = (terminal: Record<string, unknown>) =>
			scenario({ terminal }, async (rig) => {
				rig.box.write("README.md", "hi\n");
				const tui = await rig.start();
				rig.llm.script(toolCall("read", { path: "README.md" }), reply("end-of-reply"));
				await submit(tui, "go");
				const screen = await tui.waitFor("the reply", (s) => s.includes("end-of-reply") && idle(s));
				return /^ {2}(\S) read · README\.md/m.exec(screen)?.[1];
			});

		test("the icon set is Unicode by default and for nerdFont false, a Nerd Font glyph for true, plain ASCII for asciiIcons", async () => {
			const [auto, off, nerd, ascii, both] = await Promise.all([
				readIcon({}),
				readIcon({ nerdFont: false }),
				readIcon({ nerdFont: true }),
				readIcon({ asciiIcons: true }),
				readIcon({ asciiIcons: true, nerdFont: true }),
			]);
			expect(auto).toBe("○");
			expect(off).toBe("○");
			expect(nerd).toBe("\ueabc");
			expect(ascii).toBe(">");
			expect(both).toBe(">"); // ASCII wins over the Nerd Font
		});
	});
});
