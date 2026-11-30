// `/memory` slash-command handlers: locations, editor launch, auto-memory toggle,
// and user-only standing instructions (`/memory pin`, `/memory unpin`, `/memory standing`).
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { getAgentDir } from "../../config.ts";
import type { ExtensionCommandContext } from "../../core/extensions/types.ts";
import { SettingsManager } from "../../core/settings-manager.ts";
import { isProjectApprovedSilently } from "../_shared/project/project-approval.ts";
import { userConfigDir } from "../_shared/settings/config-dir.ts";
import { atomicWriteFile } from "../_shared/util/atomic-write.ts";
import { errorMessage } from "../_shared/util/values.ts";
import { type MemoryStorage, memoryStorageSetting } from "./claude-store.ts";
import { addStanding, listStanding, removeStanding, STANDING_FILE, standingFilePath } from "./standing.ts";

/** Write `autoMemoryEnabled` into the user settings file, preserving every other key. */
export function setAutoMemoryEnabledSetting(value: boolean): { ok: true } | { ok: false; error: string } {
	const dir = userConfigDir();
	const file = path.join(dir, "settings.json");
	let current: Record<string, unknown> = {};
	let raw: string | undefined;
	try {
		raw = fs.readFileSync(file, "utf-8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
	}
	if (raw !== undefined) {
		try {
			const parsed = JSON.parse(raw);
			if (parsed !== null && typeof parsed === "object") current = parsed as Record<string, unknown>;
		} catch {
			return { ok: false, error: "settings.json is not valid JSON; not modified" };
		}
	}
	current.autoMemoryEnabled = value;
	fs.mkdirSync(dir, { recursive: true });
	atomicWriteFile(file, `${JSON.stringify(current, null, 2)}\n`);
	return { ok: true };
}

export interface MemoryCommandDeps {
	readonly indexFile: string;
	readonly memorySettingsFiles: (cwd: string, home: string, approved: boolean) => string[];
	readonly readMemorySettings: (files: string[]) => {
		autoMemoryEnabled?: unknown;
		autoMemoryDirectory?: unknown;
		autoMemoryStorage?: unknown;
	};
	readonly autoMemoryEnabled: (setting: unknown, env: NodeJS.ProcessEnv) => boolean;
	readonly resolveMemoryDir: (cwd: string, override?: string, storage?: MemoryStorage) => string;
	readonly onStandingChanged: () => void;
}

const MEMORY_USAGE = "Usage: /memory [edit|on|off|pin <text>|unpin <index>|standing]";

function resolveLiveStore(
	ctx: ExtensionCommandContext,
	home: string,
	deps: MemoryCommandDeps,
): {
	readonly store: string;
	readonly isEnabled: boolean;
} {
	const approved = isProjectApprovedSilently(ctx);
	const settings = deps.readMemorySettings(deps.memorySettingsFiles(ctx.cwd, home, approved));
	const isEnabled = deps.autoMemoryEnabled(settings.autoMemoryEnabled, process.env);
	const override = typeof settings.autoMemoryDirectory === "string" ? settings.autoMemoryDirectory : undefined;
	const store = deps.resolveMemoryDir(ctx.cwd, override, memoryStorageSetting(settings.autoMemoryStorage));
	return { store, isEnabled };
}

/** Handles all `/memory` subcommands. */
export async function handleMemoryCommand(
	args: string,
	ctx: ExtensionCommandContext,
	deps: MemoryCommandDeps,
): Promise<void> {
	const home = os.homedir();
	const trimmed = args.trim();
	const firstSpace = trimmed.search(/\s/);
	const sub = (firstSpace < 0 ? trimmed : trimmed.slice(0, firstSpace)).toLowerCase();
	const rest = firstSpace < 0 ? "" : trimmed.slice(firstSpace + 1).trim();

	if (sub === "on" || sub === "off") {
		if (rest.length > 0) {
			ctx.ui.notify(MEMORY_USAGE, "error");
			return;
		}
		toggleAutoMemory(ctx, sub === "on");
		return;
	}

	if (sub === "edit") {
		if (rest.length > 0) {
			ctx.ui.notify(MEMORY_USAGE, "error");
			return;
		}
		const { store } = resolveLiveStore(ctx, home, deps);
		await editMemoryFile(ctx, store);
		deps.onStandingChanged();
		return;
	}

	if (sub === "pin") {
		if (rest.length === 0) {
			ctx.ui.notify("Usage: /memory pin <instruction>", "error");
			return;
		}
		const { store } = resolveLiveStore(ctx, home, deps);
		const result = addStanding(store, rest);
		if (result.kind === "error") {
			ctx.ui.notify(result.reason, "error");
			return;
		}
		deps.onStandingChanged();
		ctx.ui.notify(`Pinned standing instruction #${result.entries.length} in ${standingFilePath(store)}.`, "info");
		return;
	}

	if (sub === "unpin") {
		const idx = Number.parseInt(rest, 10);
		if (!/^\d+$/.test(rest) || !Number.isInteger(idx)) {
			ctx.ui.notify("Usage: /memory unpin <index>", "error");
			return;
		}
		const { store } = resolveLiveStore(ctx, home, deps);
		const result = removeStanding(store, idx);
		if (result.kind === "error") {
			ctx.ui.notify(result.reason, "error");
			return;
		}
		deps.onStandingChanged();
		ctx.ui.notify(`Removed standing instruction #${idx} (${result.entries.length} remaining).`, "info");
		return;
	}

	if (sub === "standing") {
		const { store } = resolveLiveStore(ctx, home, deps);
		const entries = listStanding(store);
		if (entries.length === 0) {
			ctx.ui.notify("No standing instructions pinned. Add one with /memory pin <text>.", "info");
			return;
		}
		const lines = [
			`Standing instructions (${standingFilePath(store)}):`,
			...entries.map((entry) => `  ${entry.index}. ${entry.text}`),
			"Remove one with /memory unpin <index>.",
		];
		ctx.ui.notify(lines.join("\n"), "info");
		return;
	}

	if (trimmed.length > 0) {
		ctx.ui.notify(MEMORY_USAGE, "error");
		return;
	}

	showMemoryLocations(ctx, home, deps);
}

/** `/memory on|off`: write autoMemoryEnabled to the user settings file. */
function toggleAutoMemory(ctx: ExtensionCommandContext, next: boolean): void {
	let result: { ok: true } | { ok: false; error: string };
	try {
		result = setAutoMemoryEnabledSetting(next);
	} catch (error) {
		ctx.ui.notify(`Could not update auto memory: ${errorMessage(error)}`, "error");
		return;
	}
	if (!result.ok) {
		ctx.ui.notify(result.error, "error");
		return;
	}
	ctx.ui.notify(
		`Auto memory ${next ? "enabled" : "disabled"} in ${path.join(userConfigDir(), "settings.json")} (applies next session).`,
		"info",
	);
}

/** `/memory` with no argument: memory locations, standing file, and auto-memory status. */
function showMemoryLocations(ctx: ExtensionCommandContext, home: string, deps: MemoryCommandDeps): void {
	const { store, isEnabled } = resolveLiveStore(ctx, home, deps);
	const standingCount = listStanding(store).length;
	const lines = [
		"Memory",
		`  Auto memory: ${isEnabled ? "on" : "off"}`,
		`  Store:       ${store}`,
		`  Index:       ${path.join(store, deps.indexFile)}`,
		`  Standing:    ${standingFilePath(store)} (${standingCount} pinned)`,
		...memoryFiles(ctx.cwd, store).map(({ label, file }) => `  ${label}: ${file}`),
		"Edit one with /memory edit. Pin directives with /memory pin <text> or /memory standing. Toggle with /memory on or /memory off.",
	];
	ctx.ui.notify(lines.join("\n"), "info");
}

function memoryFiles(cwd: string, store: string): Array<{ label: string; file: string }> {
	return [
		{ label: `Standing instructions (${STANDING_FILE})`, file: standingFilePath(store) },
		{ label: "User memory (AGENTS.md)", file: path.join(userConfigDir(), "AGENTS.md") },
		{ label: "Project memory (CLAUDE.md)", file: path.join(cwd, "CLAUDE.md") },
		{ label: "Project memory (CLAUDE.local.md)", file: path.join(cwd, "CLAUDE.local.md") },
		{ label: "Project memory (alternate)", file: path.join(cwd, ".claude", "CLAUDE.md") },
	];
}

function pickerEntry({ label, file }: { label: string; file: string }): string {
	try {
		if (fs.lstatSync(file).isSymbolicLink()) return `${label}: ${file} -> ${fs.realpathSync(file)}`;
	} catch {
		// Missing or unreadable: listed by its own path.
	}
	return `${label}: ${file}`;
}

async function editMemoryFile(ctx: ExtensionCommandContext, store: string): Promise<void> {
	if (!ctx.hasUI) {
		ctx.ui.notify("/memory edit needs the interactive UI", "error");
		return;
	}
	const files = memoryFiles(ctx.cwd, store);
	const options = files.map(pickerEntry);
	const choice = await ctx.ui.select("Edit which memory file?", options);
	const picked = files[options.indexOf(choice ?? "")];
	if (!picked) return;
	const command = SettingsManager.create(ctx.cwd, getAgentDir()).getExternalEditorCommand();
	try {
		fs.mkdirSync(path.dirname(picked.file), { recursive: true });
	} catch (error) {
		ctx.ui.notify(`Could not create ${path.dirname(picked.file)}: ${errorMessage(error)}`, "error");
		return;
	}
	const code = await ctx.ui.custom<number | null>((tui, _theme, _keybindings, done) => {
		tui.stop();
		let finished = false;
		const finish = (exit: number | null): void => {
			if (finished) return;
			finished = true;
			tui.start();
			tui.requestRender(true);
			done(exit);
		};
		const [editor, ...editorArgs] = command.split(" ");
		// nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true -- the editor comes from the user's own $VISUAL/$EDITOR; the shell is only used on win32, as in modes/interactive/external-editor.ts
		const child = spawn(editor, [...editorArgs, picked.file], {
			stdio: "inherit",
			shell: process.platform === "win32",
		});
		child.on("error", () => finish(null));
		child.on("close", (exit) => finish(exit));
		return { render: () => [], invalidate: () => {} };
	});
	if (code === 0) return;
	ctx.ui.notify(
		code === null ? `Could not start the editor (${command})` : `The editor (${command}) exited with code ${code}`,
		"error",
	);
}
