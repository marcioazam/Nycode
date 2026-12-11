// Interactive-only flags in a private tmux (docs/cli.md "Resources" and "Prompt and display options"): --theme,
// --use-theme, --no-themes and --verbose. Colors are read from the SGR escapes of capture-pane (COLORTERM=truecolor).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply } from "../support/fake-llm.ts";
import { idle, ready, squash, submit, useRig } from "../tui/helpers.ts";

const BUILTIN_DARK = join(import.meta.dirname, "../../../src/modes/interactive/theme/dark.json");
/** `#ff0099` as a truecolor foreground SGR parameter list. */
const PINK = "38;2;255;0;153";
const TRUECOLOR = { COLORTERM: "truecolor" };

/** A complete theme (the built-in dark one) whose accent and borders are PINK. */
function pinkTheme(name: string): string {
	const base = JSON.parse(readFileSync(BUILTIN_DARK, "utf8")) as { colors: Record<string, string> };
	const colors = { ...base.colors, accent: "#ff0099", border: "#ff0099", borderAccent: "#ff0099" };
	return JSON.stringify({ ...base, name, colors });
}

describe("themes", () => {
	const rig = useRig();

	test.for([
		{ name: "a theme file", path: "themes/pink.json" },
		{ name: "a theme directory", path: "themes" },
	])("G3-15 --theme loads $name and --use-theme selects it", async ({ path }) => {
		rig.box.write("themes/pink.json", pinkTheme("pink"));
		const plain = await rig.start({ env: TRUECOLOR });
		expect(plain.pane({ escapes: true })).not.toContain(PINK);
		plain.close();
		const tui = await rig.start({ args: ["--theme", path, "--use-theme", "pink"], env: TRUECOLOR });
		await tui.waitFor("the pink theme on screen", () => tui.pane({ escapes: true }).includes(PINK));
	});

	test("G3-15 --use-theme with an unknown name reports it on screen and falls back to the system theme", async () => {
		const tui = await rig.start({ args: ["--use-theme", "nosuch"], env: TRUECOLOR });
		const screen = await tui.waitFor("the theme error", (pane) => pane.includes("Failed to load theme"));
		expect(squash(screen)).toContain('Failed to load theme "nosuch": Theme not found: nosuch');
		expect(squash(screen)).toContain("Fell back to the system theme.");
		expect(tui.pane({ escapes: true })).not.toContain(PINK);
		expect(tui.exitStatus()).toBeUndefined(); // still running
	});

	test("G3-15 an invalid --theme file is reported at startup and the app still comes up", async () => {
		rig.box.write("bad/bad.json", JSON.stringify({ name: "badtheme", colors: { accent: "#fff" }, extra: 1 }));
		const tui = await rig.start({ args: ["--theme", "bad/bad.json"] });
		const screen = await tui.waitFor("the invalid theme report", (pane) => pane.includes("Invalid theme"));
		expect(squash(screen)).toContain(`Invalid theme "${join(rig.box.work, "bad/bad.json")}"`);
		expect(ready(screen)).toBe(true);
	});

	test("G3-15 --use-theme without a name exits 1 naming the missing value", async () => {
		const run = await runCli(rig.box, ["--use-theme", "-p", "hi"]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("--use-theme requires a theme name");
		expect(rig.llm.requests).toHaveLength(0);
	});

	test("G3-15 --no-themes: the agent directory's theme is not used (documented: discovered themes are disabled)", async () => {
		rig.box.writeAgent("themes/usertheme.json", pinkTheme("usertheme"));
		const discovered = await rig.start({ args: ["--use-theme", "usertheme"], env: TRUECOLOR });
		await discovered.waitFor("the discovered theme", () => discovered.pane({ escapes: true }).includes(PINK));
		discovered.close();

		const off = await rig.start({ args: ["--no-themes", "--use-theme", "usertheme"], env: TRUECOLOR });
		// Settles on the error when the theme is disabled, or on the pink theme when it is (wrongly) still loaded.
		await off.waitFor(
			"the theme to settle",
			(pane) => pane.includes("Failed to load theme") || off.pane({ escapes: true }).includes(PINK),
		);
		expect(squash(off.pane())).toContain("Theme not found: usertheme");
		expect(off.pane({ escapes: true })).not.toContain(PINK);
	});

	test("G3-15 --no-themes still loads an explicit --theme path", async () => {
		rig.box.write("themes/pink.json", pinkTheme("pink"));
		const tui = await rig.start({
			args: ["--no-themes", "--theme", "themes/pink.json", "--use-theme", "pink"],
			env: TRUECOLOR,
		});
		await tui.waitFor("the explicit theme", () => tui.pane({ escapes: true }).includes(PINK));
	});
});

describe("--verbose", () => {
	const rig = useRig();

	test("G3-16 with quietStartup the loaded-resource listing is hidden; --verbose forces it back", async () => {
		const quiet = await rig.start();
		await quiet.waitFor("the header", (pane) => pane.includes("atalhos"));
		expect(quiet.pane()).not.toContain("SKILL.md");
		quiet.close();

		// The listing names every loaded skill file, so it shows on the first screen once the flag asks for it.
		const verbose = await rig.start({ args: ["--verbose"] });
		const screen = await verbose.waitFor("the loaded-resource listing", (pane) => pane.includes("SKILL.md"));
		expect(ready(screen)).toBe(true);
	});

	test("G3-16 --verbose does not change -p output: the answer is still the only stdout", async () => {
		rig.llm.script(reply("VERBOSE-ANSWER"));
		const run = await runCli(rig.box, ["--verbose", "-p", "hi"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout.trim()).toBe("VERBOSE-ANSWER");
	});
});

describe("--tui-mode", () => {
	const rig = useRig();
	/** A reply long enough to scroll past the top of a 12-row terminal. */
	const LONG = Array.from({ length: 40 }, (_, i) => `SCROLL-LINE-${String(i + 1).padStart(2, "0")}`).join("\n\n");

	async function runLong(args: string[]) {
		const tui = await rig.start({ args, rows: 12 });
		rig.llm.script(reply(LONG));
		tui.type("print the long answer");
		tui.keys("Enter");
		await rig.llm.waitForRequests(1); // the run is under way, so an idle composer afterwards means it settled
		await tui.waitFor("the run to settle", idle, 30_000);
		return tui;
	}

	test("I1-4 the default is fullscreen on the alternate screen; the transcript has no terminal scrollback", async () => {
		const tui = await runLong([]);
		expect(tui.alternateScreen()).toBe(true);
		expect(tui.pane({ history: 500 })).not.toContain("SCROLL-LINE-01");
	});

	test("I1-4 --tui-mode regular stays off the alternate screen and the transcript scrolls into the terminal history", async () => {
		const tui = await runLong(["--tui-mode", "regular"]);
		expect(tui.alternateScreen()).toBe(false);
		await tui.waitFor("the whole answer in the scrollback", () =>
			tui.pane({ history: 500 }).includes("SCROLL-LINE-40"),
		);
		expect(tui.pane()).not.toContain("SCROLL-LINE-01"); // scrolled off the 12 visible rows...
		expect(tui.pane({ history: 500 })).toContain("SCROLL-LINE-01"); // ...but kept in the scrollback
	});

	test("I1-4 --tui-mode fullscreen is the same as the default, and the tuiMode setting picks regular without the flag", async () => {
		const explicit = await runLong(["--tui-mode", "fullscreen"]);
		expect(explicit.alternateScreen()).toBe(true);
		explicit.close();

		rig.box.setSettings({ tuiMode: "regular" });
		const saved = await rig.start({ rows: 12 });
		expect(saved.alternateScreen()).toBe(false);
		saved.close();
		// The flag beats the saved setting.
		const flagged = await rig.start({ args: ["--tui-mode", "fullscreen"], rows: 12 });
		expect(flagged.alternateScreen()).toBe(true);
	});
});

describe("/tui-set (claude-compat): the screen mode, live or at the next start", () => {
	const rig = useRig();
	const saved = (): unknown =>
		(JSON.parse(readFileSync(join(rig.box.agentDir, "settings.json"), "utf8")) as { tuiMode?: unknown }).tuiMode;

	test("X2 /tui-set fullscreen switches a regular session to the alternate screen live and saves the mode", async () => {
		const tui = await rig.start({ args: ["--tui-mode", "regular"], rows: 20 });
		expect(tui.alternateScreen()).toBe(false);
		await submit(tui, "/tui-set fullscreen");
		await tui.waitFor(
			"the live switch",
			(s) => squash(s).includes("Modo de tela fullscreen aplicado agora.") && tui.alternateScreen(),
		);
		expect(saved()).toBe("fullscreen");
	});

	// The command's contract: "aplica ao vivo; senão no próximo início". Leaving fullscreen takes the second branch today: the
	// sticky prompt keeps a non-capturing overlay open there, and switchTuiMode refuses while any overlay is open
	// (spec 0013, observation). A change that lets the switch happen live makes this test fail on purpose.
	test("X2 in fullscreen /tui-set regular is saved for the next start and the screen stays as it is", async () => {
		const tui = await rig.start({ rows: 20 });
		expect(tui.alternateScreen()).toBe(true);
		await submit(tui, "/tui-set regular");
		const screen = await tui.waitFor("the outcome", (s) => squash(s).includes("o modo não foi trocado agora"));
		expect(squash(screen)).toContain('tuiMode = "regular" (gravado em settings.json)');
		expect(squash(screen)).toContain("o core recusou a troca");
		expect(tui.alternateScreen()).toBe(true);
		expect(saved()).toBe("regular");
		tui.close();
		const next = await rig.start({ rows: 20 });
		expect(next.alternateScreen()).toBe(false); // the saved mode applies at the next start
	});
});
