// Regression test for s06-001: fresh installs without keybindings.json must not emit
// ctrl+o / ctrl+e shortcut conflict warnings, and the claude-compat ctrl+o transcript
// shortcut must register cleanly while preserving user overrides when keybindings.json exists.
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ENV_AGENT_DIR } from "../../../src/config.ts";
import { KeybindingsManager } from "../../../src/core/keybindings/keybindings.ts";
import claudeCompatExtension from "../../../src/extensions/claude-compat/index.ts";
import { mergeKeybindings } from "../../../src/extensions/claude-compat/shortcuts.ts";
import diagnosticsExtension from "../../../src/extensions/diagnostics/index.ts";
import { runMigrations } from "../../../src/migrations.ts";
import { createHarness, createTestUiContext, type Harness } from "../../suite/harness.ts";

describe("fresh install keybindings migration and builtin shortcuts (s06-001)", () => {
	const tempDirs: string[] = [];
	const harnesses: Harness[] = [];
	const previousAgentDir = process.env[ENV_AGENT_DIR];

	afterEach(() => {
		if (previousAgentDir === undefined) delete process.env[ENV_AGENT_DIR];
		else process.env[ENV_AGENT_DIR] = previousAgentDir;
		while (harnesses.length > 0) harnesses.pop()?.cleanup();
		for (const dir of tempDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	function createEmptyAgentDir(): string {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-fresh-home-"));
		tempDirs.push(dir);
		return dir;
	}

	it("does not create keybindings.json on fresh install; once written, ctrl+o and ctrl+e register with zero conflict warnings", async () => {
		const agentDir = createEmptyAgentDir();
		const keybindingsPath = path.join(agentDir, "keybindings.json");
		expect(fs.existsSync(keybindingsPath)).toBe(false);

		process.env[ENV_AGENT_DIR] = agentDir;
		runMigrations(agentDir);

		// The migration never creates the file; the claude-compat command writes it (simulated here).
		expect(fs.existsSync(keybindingsPath)).toBe(false);
		fs.writeFileSync(keybindingsPath, `${JSON.stringify(mergeKeybindings({}), null, 2)}\n`, "utf-8");
		const saved = JSON.parse(fs.readFileSync(keybindingsPath, "utf-8")) as Record<string, unknown>;
		expect(saved["app.tools.expand"]).toBe("alt+o");
		expect(saved["app.tree.filter.cycleForward"]).toBe("alt+shift+o");
		expect(saved["tui.editor.cursorLineEnd"]).toEqual(["end"]);

		const keybindings = KeybindingsManager.create(agentDir);
		const effective = keybindings.getEffectiveConfig();
		expect(effective["app.tools.expand"]).toBe("alt+o");
		expect(effective["app.tree.filter.cycleForward"]).toBe("alt+shift+o");
		expect(keybindings.getKeys("tui.editor.cursorLineEnd")).toEqual(["end"]);

		const harness = await createHarness({
			extensionFactories: [claudeCompatExtension, diagnosticsExtension],
		});
		harnesses.push(harness);
		const notifications: string[] = [];
		await harness.session.bindExtensions({
			uiContext: createTestUiContext({
				notify: (msg) => notifications.push(msg),
			}),
		});

		const runner = harness.session.extensionRunner;
		expect(runner).toBeDefined();
		const shortcuts = runner!.getShortcuts(effective);
		expect(runner!.getShortcutDiagnostics()).toEqual([]);
		expect(shortcuts.has("ctrl+o")).toBe(true);
		expect(shortcuts.has("ctrl+e")).toBe(true);

		// Invoking the registered ctrl+o shortcut reaches the transcript handler (empty conversation notice).
		await shortcuts.get("ctrl+o")!.handler(runner!.createContext());
		expect(notifications).toContain("A conversa ainda está vazia.");
	});

	it("preserves existing user overrides in keybindings.json without overwriting them", () => {
		const agentDir = createEmptyAgentDir();
		const keybindingsPath = path.join(agentDir, "keybindings.json");
		const userConfig = {
			"app.tools.expand": "ctrl+x",
			"tui.editor.cursorLineEnd": ["end", "ctrl+shift+e"],
		};
		fs.writeFileSync(keybindingsPath, `${JSON.stringify(userConfig, null, 2)}\n`, "utf-8");

		process.env[ENV_AGENT_DIR] = agentDir;
		runMigrations(agentDir);

		const saved = JSON.parse(fs.readFileSync(keybindingsPath, "utf-8")) as Record<string, unknown>;
		expect(saved).toEqual(userConfig);

		const keybindings = KeybindingsManager.create(agentDir);
		expect(keybindings.getEffectiveConfig()["app.tools.expand"]).toBe("ctrl+x");
		expect(keybindings.getEffectiveConfig()["tui.editor.cursorLineEnd"]).toEqual(["end", "ctrl+shift+e"]);
	});

	it("mergeKeybindings keeps custom user overrides for app.tools.expand and tui.editor.cursorLineEnd", () => {
		const fresh = mergeKeybindings({});
		expect(fresh["app.tools.expand"]).toBe("alt+o");
		expect(fresh["app.tree.filter.cycleForward"]).toBe("alt+shift+o");
		expect(fresh["tui.editor.cursorLineEnd"]).toEqual(["end"]);

		const custom = mergeKeybindings({
			"app.tools.expand": "ctrl+x",
			"tui.editor.cursorLineEnd": ["ctrl+shift+e"],
			"app.exit": "ctrl+q",
		});
		expect(custom["app.tools.expand"]).toBe("ctrl+x");
		expect(custom["tui.editor.cursorLineEnd"]).toEqual(["ctrl+shift+e"]);
		expect(custom["app.exit"]).toBe("ctrl+q");

		const defaultsReplaced = mergeKeybindings({
			"app.tools.expand": "ctrl+o",
			"tui.editor.cursorLineEnd": ["end", "ctrl+e"],
		});
		expect(defaultsReplaced["app.tools.expand"]).toBe("alt+o");
		expect(defaultsReplaced["tui.editor.cursorLineEnd"]).toEqual(["end"]);
	});
});
