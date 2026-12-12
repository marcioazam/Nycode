// Documented display settings that used to have no effect with the default extensions (J5): terminal.uiState,
// terminal.reducedMotion, terminal.clearOnShrink, editorPaddingX and markdown.mermaid.
// Escape sequences come from the raw bytes the app writes (tmux pipe-pane), the rest from the screen.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { hang, reply } from "../support/fake-llm.ts";
import { idle, submit } from "../tui-ui/helpers.ts";
import { recordOutput, scenario, startCoreTui } from "./j1-helpers.ts";

vi.setConfig({ maxConcurrency: 6 });

const readJson = (path: string): unknown => {
	try {
		return JSON.parse(readFileSync(path, "utf8"));
	} catch {
		return undefined;
	}
};

describe.concurrent("display settings with the default extensions", () => {
	describe("J5-1 terminal.uiState", () => {
		/** Runs `/movimento reduzido`, which stores its choice in the UI state file, and returns what each file holds. */
		const movimento = (custom: boolean, env: Record<string, string> = {}) =>
			scenario({}, async (rig) => {
				const chosen = join(rig.box.root, "chosen-state.json");
				if (custom) rig.box.setSettings({ terminal: { uiState: chosen } });
				const tui = await rig.start({ env });
				tui.type("/movimento reduzido");
				await tui.waitFor("the command typed", (s) => s.includes("❯ /movimento reduzido"));
				tui.keys("Enter"); // the first Enter accepts the argument suggestion
				await tui.waitFor("the suggestion closed", (s) => !s.includes("→ reduzido"));
				tui.keys("Enter");
				await tui.waitFor("the notice", (s) => s.includes("Movimento: reduzido"));
				return { chosen: readJson(chosen), standard: readJson(join(rig.box.agentDir, "ui-state.json")) };
			});

		test("the setting moves the file that stores the UI state; without it the file is in the agent directory", async () => {
			const [set, unset] = await Promise.all([movimento(true), movimento(false)]);
			expect(set.chosen).toEqual({ movimento: "reduzido" });
			expect(set.standard).toBeUndefined();
			expect(unset.standard).toEqual({ movimento: "reduzido" });
		});

		test("NYCODE_UI_STATE wins over the setting", async () => {
			const run = await scenario({}, async (rig) => {
				const fromSetting = join(rig.box.root, "from-setting.json");
				const fromEnv = join(rig.box.root, "from-env.json");
				rig.box.setSettings({ terminal: { uiState: fromSetting } });
				const tui = await rig.start({ env: { NYCODE_UI_STATE: fromEnv } });
				tui.type("/movimento reduzido");
				await tui.waitFor("the command typed", (s) => s.includes("❯ /movimento reduzido"));
				tui.keys("Enter");
				await tui.waitFor("the suggestion closed", (s) => !s.includes("→ reduzido"));
				tui.keys("Enter");
				await tui.waitFor("the notice", (s) => s.includes("Movimento: reduzido"));
				return { setting: readJson(fromSetting), env: readJson(fromEnv) };
			});
			expect(run.env).toEqual({ movimento: "reduzido" });
			expect(run.setting).toBeUndefined();
		});
	});

	describe("J5-2 terminal.reducedMotion", () => {
		/** The glyph in front of the working status in the editor border while the model has not answered. The status
		 * reads "pensando" for 10 s, then "sem resposta há Ns" (working.ts TRAVA_MS); both phases draw the glyph from the same
		 * motion level, so the wait takes either and a slow start cannot miss the first one. */
		const STATUS = /╭─ (\S) (?:pensando|sem resposta há)/;
		const spinner = (settings: Record<string, unknown>, env: Record<string, string> = {}) =>
			scenario(settings, async (rig) => {
				const tui = await rig.start({ env });
				rig.llm.script(hang());
				await submit(tui, "hi");
				const screen = await tui.waitFor("the working status", (s) => STATUS.test(s));
				return STATUS.exec(screen)?.[1];
			});

		test("true swaps the braille spinner for a still dot; false and the default keep it; the environment wins", async () => {
			const [on, off, standard, envOff] = await Promise.all([
				spinner({ terminal: { reducedMotion: true } }),
				spinner({ terminal: { reducedMotion: false } }),
				spinner({}),
				spinner({ terminal: { reducedMotion: true } }, { NYCODE_REDUCED_MOTION: "0" }),
			]);
			expect(on).toBe("●");
			expect(off).toMatch(/[\u2800-\u28ff]/);
			expect(standard).toMatch(/[\u2800-\u28ff]/);
			expect(envOff).toMatch(/[\u2800-\u28ff]/);
		});
	});

	describe("J5-3 terminal.clearOnShrink", () => {
		const CLEAR = /\x1b\[2J/g;
		/** Screen clears written after the command list opened and closed again (the content shrank by its rows). */
		const clears = (settings: Record<string, unknown>, env: Record<string, string> = {}) =>
			scenario({ tuiMode: "regular", ...settings }, async (rig) => {
				const tui = await rig.start({ env });
				const raw = recordOutput(rig.box, tui);
				const before = raw().match(CLEAR)?.length ?? 0;
				tui.type("/");
				await tui.waitFor("the command list", (s) => /\(1\/\d+\)/.test(s));
				tui.keys("BSpace");
				await tui.waitFor("the list closed", (s) => !/\(1\/\d+\)/.test(s));
				// Input is handled in order: once this letter shows, the shrink has been rendered too.
				tui.type("z");
				await tui.waitFor("the barrier letter", (s) => s.includes("❯ z"));
				return (raw().match(CLEAR)?.length ?? 0) - before;
			});

		test("true clears the screen when the content shrinks; the default does not; NYCODE_CLEAR_ON_SHRINK=1 enables it", async () => {
			const [on, off, env, envLoses] = await Promise.all([
				clears({ terminal: { clearOnShrink: true } }),
				clears({}),
				clears({}, { NYCODE_CLEAR_ON_SHRINK: "1" }),
				clears({ terminal: { clearOnShrink: false } }, { NYCODE_CLEAR_ON_SHRINK: "1" }),
			]);
			expect(on).toBeGreaterThan(0);
			expect(off).toBe(0);
			expect(env).toBeGreaterThan(0);
			expect(envLoses).toBe(0); // the setting wins over the environment
		});
	});

	describe("J5-5 editorPaddingX", () => {
		/** Column of the typed text in the core editor. */
		const column = (settings: Record<string, unknown>) =>
			scenario(settings, async (rig) => {
				const tui = await startCoreTui(rig);
				tui.type("abc");
				const screen = await tui.waitFor("the text", (s) => s.split("\n").some((l) => /\babc\b/.test(l)));
				return screen.split("\n").flatMap((l) => (/\babc\b/.test(l) ? [l.indexOf("abc")] : []))[0] ?? -1;
			});

		test("a value above 3 in the file is limited to 3, like the setter does", async () => {
			const [none, three, nine] = await Promise.all([
				column({}),
				column({ editorPaddingX: 3 }),
				column({ editorPaddingX: 9 }),
			]);
			expect(three - none).toBe(3);
			expect(nine - none).toBe(3);
		});
	});

	describe("J5-7 markdown.mermaid", () => {
		const MERMAID = "```mermaid\ngraph TD\n  A[Start] --> B[End]\n```\nend-of-reply";
		const BOX = "┌───────┐";
		const finished = (mermaid: string | undefined) =>
			scenario(mermaid === undefined ? {} : { markdown: { mermaid } }, async (rig) => {
				const tui = await rig.start();
				rig.llm.script(reply(MERMAID));
				await submit(tui, "go");
				return tui.waitFor("the run over", (s) => s.includes("end-of-reply") && idle(s));
			});

		test("off keeps the source of a finished diagram; final and the default draw it", async () => {
			const [off, final, standard] = await Promise.all([finished("off"), finished("final"), finished(undefined)]);
			expect(off).not.toContain(BOX);
			expect(off).toContain("A[Start] --> B[End]");
			for (const screen of [final, standard]) {
				expect(screen).toContain(BOX);
				expect(screen).not.toContain("A[Start] --> B[End]");
			}
		});
	});
});
