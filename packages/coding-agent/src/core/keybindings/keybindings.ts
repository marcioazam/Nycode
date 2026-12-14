import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	type KeybindingDefinitions,
	type KeybindingsConfig,
	type KeyId,
	TUI_KEYBINDINGS,
	KeybindingsManager as TuiKeybindingsManager,
} from "@nycode/tui";
import { Compile } from "typebox/compile";
import { isWSL } from "../../clipboard/wsl.ts";
import { getAgentDir } from "../../config.ts";
import { stripBom } from "../../text/bom.ts";
import { KeybindingValueSchema } from "./key-id-schema.ts";

export function useWindowsKeybindings(
	platform: NodeJS.Platform = process.platform,
	env: NodeJS.ProcessEnv = process.env,
): boolean {
	return platform === "win32" || isWSL(platform, env);
}

function createAppKeybindings(platform: NodeJS.Platform, windowsKeybindings: boolean) {
	return {
		"app.interrupt": { defaultKeys: "escape", description: "Cancel or abort" },
		"app.clear": { defaultKeys: "ctrl+c", description: "Clear editor" },
		"app.exit": { defaultKeys: "ctrl+d", description: "Exit when editor is empty" },
		"app.suspend": {
			defaultKeys: platform === "win32" ? [] : "ctrl+z",
			description: "Suspend to background",
		},
		"app.bg.detach": {
			defaultKeys: "ctrl+]",
			description: "Detach from background session",
		},
		"app.thinking.cycle": {
			defaultKeys: "shift+tab",
			description: "Cycle thinking level",
		},
		"app.thinking.save": {
			defaultKeys: "ctrl+s",
			description: "Save thinking level",
		},
		"app.model.cycleForward": {
			defaultKeys: "ctrl+p",
			description: "Cycle to next model",
		},
		"app.model.cycleBackward": {
			defaultKeys: windowsKeybindings ? "alt+p" : "shift+ctrl+p",
			description: "Cycle to previous model",
		},
		"app.model.select": { defaultKeys: "ctrl+l", description: "Open model selector" },
		"app.tools.expand": { defaultKeys: "ctrl+o", description: "Toggle tool output" },
		"app.thinking.toggle": {
			defaultKeys: "ctrl+t",
			description: "Toggle thinking blocks",
		},
		"app.session.toggleNamedFilter": {
			defaultKeys: "ctrl+n",
			description: "Toggle named session filter",
		},
		"app.editor.external": {
			defaultKeys: "ctrl+g",
			description: "Open external editor",
		},
		"app.message.copy": {
			defaultKeys: "ctrl+x",
			description: "Copy selection or last assistant message",
		},
		"app.message.followUp": {
			defaultKeys: windowsKeybindings ? "ctrl+q" : "alt+enter",
			description: "Queue follow-up message",
		},
		"app.message.dequeue": {
			defaultKeys: windowsKeybindings ? "alt+q" : "alt+up",
			description: "Restore queued messages",
		},
		// nycode: K22 send-now and queue keys
		"app.message.sendNow": {
			defaultKeys: "ctrl+enter",
			description: "Abort the active agent or tool and send now",
		},
		"app.message.sendNowChord": {
			defaultKeys: "ctrl+s",
			description: "Send now (second key after the copy prefix)",
		},
		"app.queue.drop": {
			defaultKeys: "shift+backspace",
			description: "Delete the chosen queued message (the last one by default)",
		},
		"app.queue.selectPrev": {
			defaultKeys: "shift+up",
			description: "Choose the previous queued message",
		},
		"app.queue.selectNext": {
			defaultKeys: "shift+down",
			description: "Choose the next queued message",
		},
		"app.clipboard.pasteImage": {
			defaultKeys: windowsKeybindings ? ["alt+v", "ctrl+v"] : "ctrl+v",
			description: "Paste files on macOS, images, or text from clipboard",
		},
		"app.session.new": { defaultKeys: [], description: "Start a new session" },
		"app.session.tree": { defaultKeys: [], description: "Open session tree" },
		"app.session.fork": { defaultKeys: [], description: "Fork current session" },
		"app.session.resume": { defaultKeys: [], description: "Resume a session" },
		"app.tree.foldOrUp": {
			defaultKeys: platform === "darwin" ? ["alt+left", "ctrl+left"] : ["ctrl+left", "alt+left"],
			description: "Fold tree branch or move up",
		},
		"app.tree.unfoldOrDown": {
			defaultKeys: platform === "darwin" ? ["alt+right", "ctrl+right"] : ["ctrl+right", "alt+right"],
			description: "Unfold tree branch or move down",
		},
		"app.tree.editLabel": {
			defaultKeys: "shift+l",
			description: "Edit tree label",
		},
		"app.tree.toggleLabelTimestamp": {
			defaultKeys: "shift+t",
			description: "Toggle tree label timestamps",
		},
		"app.session.togglePath": {
			defaultKeys: "ctrl+p",
			description: "Toggle session path display",
		},
		"app.session.toggleSort": {
			defaultKeys: "ctrl+s",
			description: "Toggle session sort mode",
		},
		"app.session.rename": {
			defaultKeys: "ctrl+r",
			description: "Rename session",
		},
		"app.session.delete": {
			defaultKeys: "ctrl+d",
			description: "Delete session",
		},
		"app.session.deleteNoninvasive": {
			defaultKeys: "ctrl+backspace",
			description: "Delete session when query is empty",
		},
		"app.models.save": {
			defaultKeys: "ctrl+s",
			description: "Save model selection",
		},
		"app.models.enableAll": {
			defaultKeys: "ctrl+a",
			description: "Enable all models",
		},
		"app.models.clearAll": {
			defaultKeys: "ctrl+x",
			description: "Clear all models",
		},
		"app.models.toggleProvider": {
			defaultKeys: "ctrl+p",
			description: "Toggle all models for provider",
		},
		"app.extensionDialog.up": {
			defaultKeys: "k",
			description: "Extension dialog: move selection up (in addition to tui.select.up)",
		},
		"app.extensionDialog.down": {
			defaultKeys: "j",
			description: "Extension dialog: move selection down (in addition to tui.select.down)",
		},
		// ctrl+j is the raw newline byte (\n) some terminals send for Enter.
		"app.extensionDialog.confirm": {
			defaultKeys: "ctrl+j",
			description: "Extension dialog: confirm (in addition to tui.select.confirm)",
		},
		"app.models.reorderUp": {
			defaultKeys: "alt+up",
			description: "Move model up in order",
		},
		"app.models.reorderDown": {
			defaultKeys: "alt+down",
			description: "Move model down in order",
		},
		"app.tree.filter.default": {
			defaultKeys: "ctrl+d",
			description: "Tree filter: default view",
		},
		"app.tree.filter.noTools": {
			defaultKeys: "ctrl+t",
			description: "Tree filter: hide tool results",
		},
		"app.tree.filter.userOnly": {
			defaultKeys: "ctrl+u",
			description: "Tree filter: user messages only",
		},
		"app.tree.filter.labeledOnly": {
			defaultKeys: "ctrl+l",
			description: "Tree filter: labeled entries only",
		},
		"app.tree.filter.all": {
			defaultKeys: "ctrl+a",
			description: "Tree filter: show all entries",
		},
		"app.tree.filter.cycleForward": {
			defaultKeys: "ctrl+o",
			description: "Tree filter: cycle forward",
		},
		"app.tree.filter.cycleBackward": {
			defaultKeys: "shift+ctrl+o",
			description: "Tree filter: cycle backward",
		},
		// alt+q, not ctrl+]: ctrl+] is tui.editor.jumpForward inside the dialog's text input.
		"app.question.toggleCollapse": {
			defaultKeys: "alt+q",
			description: "Question dialog: collapse to one line or expand",
		},
		"app.btw.toggleFocus": {
			defaultKeys: "alt+/",
			description: "/btw overlay: move focus between the overlay and the editor",
		},
		"app.btw.toggleFullWidth": {
			defaultKeys: "alt+w",
			description: "/btw overlay: toggle full-width borderless view for clean copy",
		},
	} as const satisfies KeybindingDefinitions;
}

const APP_KEYBINDINGS = createAppKeybindings(process.platform, useWindowsKeybindings());

export type AppKeybinding = keyof typeof APP_KEYBINDINGS;
type AppKeybindings = { [K in AppKeybinding]: true };

declare module "@nycode/tui" {
	interface Keybindings extends AppKeybindings {}
}

export function createDefaultKeybindings(
	platform: NodeJS.Platform = process.platform,
	env: NodeJS.ProcessEnv = process.env,
) {
	const windowsKeybindings = useWindowsKeybindings(platform, env);
	return {
		...TUI_KEYBINDINGS,
		"tui.editor.undo": {
			...TUI_KEYBINDINGS["tui.editor.undo"],
			defaultKeys: platform === "win32" ? "ctrl+z" : windowsKeybindings ? "alt+z" : "ctrl+-",
		},
		"tui.altScreen.previousPrompt": {
			...TUI_KEYBINDINGS["tui.altScreen.previousPrompt"],
			defaultKeys: windowsKeybindings ? "ctrl+up" : ["ctrl+shift+up", "ctrl+up"],
		},
		"tui.altScreen.nextPrompt": {
			...TUI_KEYBINDINGS["tui.altScreen.nextPrompt"],
			defaultKeys: windowsKeybindings ? "ctrl+down" : ["ctrl+shift+down", "ctrl+down"],
		},
		"tui.altScreen.search": {
			...TUI_KEYBINDINGS["tui.altScreen.search"],
			defaultKeys: windowsKeybindings ? "ctrl+f" : "ctrl+shift+f",
		},
		...createAppKeybindings(platform, windowsKeybindings),
	} as const satisfies KeybindingDefinitions;
}

export const KEYBINDINGS = createDefaultKeybindings();

/** Set an own key; a plain assignment of `__proto__` (a key JSON.parse can produce) would set the prototype. */
function setOwn(target: Record<string, unknown>, key: string, value: unknown): void {
	Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}

let keybindingValueValidator: ReturnType<typeof Compile<typeof KeybindingValueSchema>> | undefined;

/** Compiled on first use: compiling at module load cost startup time, and only reading a keybindings file needs it. */
export function getKeybindingValueValidator(): ReturnType<typeof Compile<typeof KeybindingValueSchema>> {
	keybindingValueValidator ??= Compile(KeybindingValueSchema);
	return keybindingValueValidator;
}

function toKeybindingsConfig(value: Record<string, unknown>): KeybindingsConfig {
	const config: KeybindingsConfig = {};
	const validateKeybindingValue = getKeybindingValueValidator();
	for (const [key, binding] of Object.entries(value)) {
		if (key === "$schema") continue;
		if (validateKeybindingValue.Check(binding)) {
			Object.defineProperty(config, key, { value: binding, enumerable: true, writable: true, configurable: true });
		}
	}
	return config;
}

/** The raw config with the known ids first, in `KEYBINDINGS` order, then the other keys sorted; every key stays an own key. */
export function migrateKeybindingsConfig(rawConfig: Record<string, unknown>): Record<string, unknown> {
	const ordered: Record<string, unknown> = {};
	for (const keybinding of Object.keys(KEYBINDINGS)) {
		if (Object.hasOwn(rawConfig, keybinding)) {
			setOwn(ordered, keybinding, rawConfig[keybinding]);
		}
	}

	const extras = Object.keys(rawConfig)
		.filter((key) => !Object.hasOwn(ordered, key))
		.sort();
	for (const key of extras) {
		setOwn(ordered, key, rawConfig[key]);
	}

	return ordered;
}

export interface KeybindingsLoadError {
	path: string;
	error: Error;
}

function loadRawConfig(path: string): { raw?: Record<string, unknown>; error?: Error } {
	if (!existsSync(path)) return {};
	try {
		const parsed = JSON.parse(stripBom(readFileSync(path, "utf-8"))) as unknown;
		if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
			return { error: new Error("top-level value is not a keybindings object") };
		}
		return { raw: parsed as Record<string, unknown> };
	} catch (error) {
		return { error: error instanceof Error ? error : new Error(String(error)) };
	}
}

export class KeybindingsManager extends TuiKeybindingsManager {
	private configPath: string | undefined;
	private loadErrors: KeybindingsLoadError[] = [];

	constructor(userBindings: KeybindingsConfig = {}, configPath?: string) {
		super(KEYBINDINGS, userBindings);
		this.configPath = configPath;
	}

	static create(agentDir: string = getAgentDir()): KeybindingsManager {
		const configPath = join(agentDir, "keybindings.json");
		const { config, error } = KeybindingsManager.loadFromFile(configPath);
		const manager = new KeybindingsManager(config, configPath);
		if (error) manager.loadErrors.push({ path: configPath, error });
		return manager;
	}

	reload(): void {
		if (!this.configPath) return;
		const { config, error } = KeybindingsManager.loadFromFile(this.configPath);
		if (error) this.loadErrors.push({ path: this.configPath, error });
		this.setUserBindings(config);
	}

	/** Load errors since the last drain, mirroring `SettingsManager.drainErrors`; the manager keeps the defaults. */
	drainErrors(): KeybindingsLoadError[] {
		return this.loadErrors.splice(0);
	}

	getEffectiveConfig(): KeybindingsConfig {
		return this.getResolvedBindings();
	}

	private static loadFromFile(path: string): { config: KeybindingsConfig; error?: Error } {
		const { raw, error } = loadRawConfig(path);
		if (!raw) return error === undefined ? { config: {} } : { config: {}, error };
		return { config: toKeybindingsConfig(migrateKeybindingsConfig(raw)) };
	}
}

export type { KeyId, KeybindingsConfig };
