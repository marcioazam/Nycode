// Drives the built CLI's interactive TUI in a PRIVATE tmux server (its own socket under the sandbox root, `-f /dev/null`,
// so no user config or server is touched). `set-clipboard on` turns the app's OSC 52 copies into tmux paste buffers,
// so copy features are asserted without the real clipboard. A missing tmux fails, never skips.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { CLI, NODE, waitFor } from "./cli.ts";
import type { Sandbox } from "./sandbox.ts";

export interface TuiOptions {
	cols?: number;
	rows?: number;
	/** CLI arguments after the binary (the startup model comes from the sandbox settings). */
	args?: string[];
	/** Extra environment for the app, e.g. NO_COLOR or NYCODE_HYPERLINKS. */
	env?: Record<string, string>;
}

export interface Tui {
	readonly socket: string;
	/** Visible screen (plus `history` scrollback lines); `escapes` keeps SGR and OSC sequences. */
	pane(options?: { escapes?: boolean; history?: number }): string;
	/** tmux key names: "Enter", "C-c", "Escape", "S-Left"... */
	keys(...keys: string[]): void;
	/** Literal text, bytes as given (escape sequences included). */
	type(text: string): void;
	/** SGR mouse left click at a 1-based cell: press then release. */
	click(col: number, row: number): void;
	/** Resolves with the pane once `probe(pane)` holds; the error carries the last screen. */
	waitFor(what: string, probe: (pane: string) => boolean, timeoutMs?: number): Promise<string>;
	/** Newest tmux paste buffer (what OSC 52 copied), undefined when there is none. */
	buffer(): string | undefined;
	resize(cols: number, rows: number): void;
	/** Whether the app is on the terminal's alternate screen (tmux `#{alternate_on}`): fullscreen yes, regular no. */
	alternateScreen(): boolean;
	/** The app's exit status once it has exited, undefined while it runs. */
	exitStatus(): number | undefined;
	close(): void;
}

function resolveTmux(): string {
	const found = spawnSync("sh", ["-c", "command -v tmux"], { encoding: "utf8" });
	const path = found.stdout.trim();
	if (found.status !== 0 || !path) throw new Error("tmux not found on PATH (prerequisite of the TUI E2E)");
	return path;
}

const TMUX = resolveTmux();

/**
 * Exit status from `#{pane_dead}:#{pane_dead_status}:#{pane_dead_signal}`: the status, 128 plus the signal for a
 * process a signal killed, undefined while the app runs. tmux marks a pane dead when its pty closes, before the
 * server collects the status (waitpid runs on another event): a dead pane with neither field is still undefined, so
 * a poll never reads that window as an exit (it read NaN and failed a gate, 2026-12-17).
 */
export function paneExitStatus(shown: string): number | undefined {
	const [dead, status, signal] = shown.trim().split(":");
	if (dead !== "1") return undefined;
	if (status) return Number(status);
	return signal ? 128 + Number(signal) : undefined;
}

const quote = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;

/** TUIs started per sandbox: a server that `close` is ending still answers on its socket, so the next one needs its own. */
const servers = new WeakMap<Sandbox, number>();

export function startTui(sandbox: Sandbox, options: TuiOptions = {}): Tui {
	const count = servers.get(sandbox) ?? 0;
	servers.set(sandbox, count + 1);
	const socket = join(sandbox.root, `t${count || ""}.sock`);
	const cols = options.cols ?? 80;
	const rows = options.rows ?? 30;
	const run = (args: string[]) => {
		const result = spawnSync(TMUX, ["-S", socket, "-f", "/dev/null", ...args], {
			env: sandbox.env(),
			encoding: "utf8",
		});
		if (result.error) throw result.error;
		return result;
	};
	const appEnv = Object.entries(sandbox.env(options.env))
		.map(([key, value]) => quote(`${key}=${value}`))
		.join(" ");
	const command = `cd ${quote(sandbox.work)} && exec env -i ${appEnv} ${quote(NODE)} ${quote(CLI)} ${(options.args ?? []).map(quote).join(" ")}`;
	// One tmux invocation: the options apply before the app (a Node startup away) can print anything.
	const started = run([
		"new-session",
		"-d",
		"-s",
		"main",
		"-x",
		String(cols),
		"-y",
		String(rows),
		command,
		";",
		"set-option",
		"-s",
		"set-clipboard",
		"on",
		";",
		"set-option",
		"-g",
		"remain-on-exit",
		"on",
	]);
	if (started.status !== 0) throw new Error(`tmux new-session failed: ${started.stderr}`);

	const pane = (opts: { escapes?: boolean; history?: number } = {}): string => {
		const args = ["capture-pane", "-p", "-t", "main"];
		if (opts.escapes) args.push("-e");
		if (opts.history) args.push("-S", String(-opts.history));
		return run(args).stdout;
	};
	const tui: Tui = {
		socket,
		pane,
		keys: (...keys) => void run(["send-keys", "-t", "main", ...keys]),
		type: (text) => void run(["send-keys", "-t", "main", "-l", "--", text]),
		click: (col, row) => {
			run(["send-keys", "-t", "main", "-l", "--", `\x1b[<0;${col};${row}M`]);
			run(["send-keys", "-t", "main", "-l", "--", `\x1b[<0;${col};${row}m`]);
		},
		waitFor: (what, probe, timeoutMs = 20_000) =>
			waitFor(
				what,
				() => {
					const screen = pane();
					return probe(screen) ? screen : undefined;
				},
				timeoutMs,
				() => `--- screen\n${pane()}`,
			),
		buffer: () => {
			const shown = run(["show-buffer"]);
			return shown.status === 0 ? shown.stdout : undefined;
		},
		resize: (c, r) => void run(["resize-window", "-t", "main", "-x", String(c), "-y", String(r)]),
		alternateScreen: () => run(["display-message", "-p", "-t", "main", "#{alternate_on}"]).stdout.trim() === "1",
		exitStatus: () =>
			paneExitStatus(
				run(["display-message", "-p", "-t", "main", "#{pane_dead}:#{pane_dead_status}:#{pane_dead_signal}"]).stdout,
			),
		close: () => void run(["kill-server"]),
	};
	return tui;
}
