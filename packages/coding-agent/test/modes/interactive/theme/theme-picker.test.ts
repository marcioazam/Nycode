import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	getAvailableThemes,
	getAvailableThemesWithPaths,
	loadThemeFromPath,
	setCustomThemesDirEnabled,
	setRegisteredThemes,
	setTheme,
} from "../../../../src/modes/interactive/theme/theme.ts";

type ThemeFile = {
	name: string;
	vars?: Record<string, string | number>;
	colors: Record<string, string | number>;
};

const darkTheme = (): ThemeFile =>
	JSON.parse(
		readFileSync(new URL("../../../../src/modes/interactive/theme/dark.json", import.meta.url), "utf-8"),
	) as ThemeFile;

describe("theme picker", () => {
	let tempRoot: string;

	beforeEach(() => {
		tempRoot = mkdtempSync(join(tmpdir(), "nycode-theme-picker-"));
		const agentDir = join(tempRoot, "agent");
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", agentDir);
		mkdirSync(join(agentDir, "themes"), { recursive: true });
		setRegisteredThemes([]);
	});

	afterEach(() => {
		setCustomThemesDirEnabled(true);
		setRegisteredThemes([]);
		rmSync(tempRoot, { recursive: true, force: true });
		vi.unstubAllEnvs();
	});

	it("uses custom theme content names instead of file names", () => {
		const customTheme: ThemeFile = {
			...darkTheme(),
			name: "bar",
		};

		const themePath = join(process.env.NYCODE_CODING_AGENT_DIR!, "themes", "foo.json");
		writeFileSync(themePath, JSON.stringify(customTheme, null, 2));

		expect(getAvailableThemes()).toContain("bar");
		expect(getAvailableThemes()).not.toContain("foo");
		expect(getAvailableThemesWithPaths()).toContainEqual({ name: "bar", path: themePath });
		expect(getAvailableThemesWithPaths().some((theme) => theme.name === "foo")).toBe(false);
	});

	it("--no-themes: the agent directory's themes are neither listed nor loaded by name; an explicit path still is (BUG-P)", () => {
		const themePath = join(process.env.NYCODE_CODING_AGENT_DIR!, "themes", "usertheme.json");
		writeFileSync(themePath, JSON.stringify({ ...darkTheme(), name: "usertheme" }, null, 2));
		expect(getAvailableThemes()).toContain("usertheme");
		expect(setTheme("usertheme").success).toBe(true);

		setCustomThemesDirEnabled(false);
		expect(getAvailableThemes()).not.toContain("usertheme");
		expect(setTheme("usertheme")).toEqual({ success: false, error: "Theme not found: usertheme" });
		// --theme <path> reaches the registry through the resource loader, which --no-themes keeps.
		setRegisteredThemes([loadThemeFromPath(themePath)]);
		expect(setTheme("usertheme").success).toBe(true);
	});
});
