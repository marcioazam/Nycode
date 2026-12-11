// Shared pieces of the TUI E2E files: the per-test rig (fake provider, sandbox, private tmux) and screen probes.
import { afterEach, beforeEach } from "vitest";
import { type FakeLlm, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { startTui, type Tui, type TuiOptions } from "../support/tmux.ts";

/** The editor is drawn: its capsule's bottom-left corner and border. A bare run of dashes also matched the status
 * line's context gauge, which is on screen a frame before the editor at startup. */
export const ready = (screen: string): boolean => /╰─{10}/.test(screen);

/** No run is active: no status sits in the composer's top border. A status (working, retry, compaction, branch summary)
 * follows the border's corner, `╭─ ⠙ escrevendo · 0s · esc interrompe ─╮`, while the idle border runs dashes from the corner
 * on (a session name label needs 12 of them before it). At narrow widths the border cuts the status short and its
 * "esc interrompe" tail is gone (48 columns with a session name: `╭─ ⠙ escrevendo · 0s · ↓ ─ E2E Session Title ──╮`), so
 * the tail alone is no probe. */
export const idle = (screen: string): boolean =>
	!screen.includes("esc interrompe") && !/^╭─ \S[^\n]*\n│ ❯/m.test(screen);

/** Screen text with every run of whitespace (wrapping included) collapsed to one space. */
export const squash = (screen: string): string => screen.replace(/\s+/g, " ");

/** The app's exit status once it has exited. An object, because status 0 is falsy for `waitFor`. */
export const exited = (tui: Tui): { code: number } | undefined => {
	const code = tui.exitStatus();
	return code === undefined ? undefined : { code };
};

/** Types `text` and waits until the editor shows it, then presses Enter (never Enter into a half-typed line). */
export async function submit(tui: Tui, text: string): Promise<void> {
	tui.type(text);
	await tui.waitFor(`"${text}" in the editor`, (s) => s.includes(`❯ ${text}`));
	tui.keys("Enter");
}

export interface Rig {
	readonly llm: FakeLlm;
	readonly box: Sandbox;
	/** Starts the app in the rig's sandbox and resolves once the editor is up. */
	start(options?: TuiOptions): Promise<Tui>;
}

/** Registers the hooks that give every test of the file its own fake provider, sandbox and tmux server. */
export function useRig(): Rig {
	let llm: FakeLlm | undefined;
	let box: Sandbox | undefined;
	let tui: Tui | undefined;
	beforeEach(async () => {
		llm = await startFakeLlm();
		box = createSandbox({ llm });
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
		async start(options) {
			tui = startTui(need(box), options);
			await tui.waitFor("the editor", ready, 40_000);
			return tui;
		},
	};
}
