// Shared pieces of the TUI part 2 files: a rig like tui/helpers.ts that also takes sandbox options (git, settings),
// and screen probes for the dialogs and panels these files drive.
import { afterEach, beforeEach } from "vitest";
import { type FakeLlm, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox, type SandboxOptions } from "../support/sandbox.ts";
import { startTui, type Tui, type TuiOptions } from "../support/tmux.ts";
import { ready, squash } from "../tui/helpers.ts";

export { exited, idle, ready, squash, submit } from "../tui/helpers.ts";

export interface UiRig {
	readonly llm: FakeLlm;
	readonly box: Sandbox;
	/** Starts the app and resolves once the editor is up. */
	start(options?: TuiOptions): Promise<Tui>;
}

/** One fake provider, sandbox and private tmux server per test; `options` reach createSandbox (git, settings...). */
export function useUiRig(options: Omit<SandboxOptions, "llm"> = {}): UiRig {
	let llm: FakeLlm | undefined;
	let box: Sandbox | undefined;
	let tui: Tui | undefined;
	beforeEach(async () => {
		llm = await startFakeLlm();
		box = createSandbox({ ...options, llm });
	});
	afterEach(async () => {
		tui?.close();
		tui = undefined;
		box?.cleanup();
		await llm?.close();
	});
	const need = <T>(value: T | undefined): T => {
		if (value === undefined) throw new Error("rig used outside a test");
		return value;
	};
	return {
		get llm() {
			return need(llm);
		},
		get box() {
			return need(box);
		},
		async start(startOptions) {
			tui = startTui(need(box), startOptions);
			await tui.waitFor("the editor", ready, 40_000);
			return tui;
		},
	};
}

/** True when the screen shows `text` in the editor line, e.g. a slash command typed but not yet sent. */
export const inEditor = (text: string) => (screen: string) => squash(screen).includes(`❯ ${text}`);

/** Types a slash command and sends it once the editor shows it whole. */
export async function command(tui: Tui, text: string): Promise<void> {
	tui.type(text);
	await tui.waitFor(`"${text}" in the editor`, inEditor(text));
	tui.keys("Enter");
}

/** True when no screen line is wider than `cols` (the layout contract of every narrow scenario). */
export const fits = (screen: string, cols: number): boolean => screen.split("\n").every((l) => [...l].length <= cols);

/** The editor frame is back and no run is active. */
export const settled = (screen: string): boolean => ready(screen) && !screen.includes("esc interrompe");

export interface OpenRig extends UiRig {
	/** Stops the app, removes the sandbox and closes the fake provider. */
	dispose(): Promise<void>;
}

/** A rig outside the per-test hooks, for a test that runs the app more than once with different settings. */
export async function openRig(options: Omit<SandboxOptions, "llm"> = {}): Promise<OpenRig> {
	const llm = await startFakeLlm();
	const box = createSandbox({ ...options, llm });
	let tui: Tui | undefined;
	return {
		llm,
		box,
		async start(startOptions) {
			tui = startTui(box, startOptions);
			await tui.waitFor("the editor", ready, 40_000);
			return tui;
		},
		async dispose() {
			tui?.close();
			box.cleanup();
			await llm.close();
		},
	};
}
