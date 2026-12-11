// Interactive-only flags in a private tmux (docs/cli.md "Resources" and "Prompt and display options"): --theme,
// --use-theme, --no-themes and --verbose. Colors are read from the SGR escapes of capture-pane (COLORTERM=truecolor).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply } from "../support/fake-llm.ts";
import { ready, squash, useRig } from "../tui/helpers.ts";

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
