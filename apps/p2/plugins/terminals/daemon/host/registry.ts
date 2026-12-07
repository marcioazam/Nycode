// The terminal host's registry: the terminals it owns (their programs, headless screens and output rings), the
// viewers attached to them with their output flow control, and the nycode-env connections the programs run on.

import { randomBytes } from "node:crypto";
import type { Socket } from "node:net";
import { Connection, detectPlatform, openTerminal, type RemoteTerminal } from "@nycode/env";
import { connectionRevision, envConnection, loadEnvs, sandboxHost, sshOptions } from "../../envs.ts";
import type { VtTerminal } from "../../protocol/ghostty/terminal.ts";
import { OutputRing } from "../../protocol/plain.ts";
import {
	encodeFrame,
	TERMINAL_OUTPUT_WINDOW,
	type TerminalEvent,
	type TerminalInfo,
	type TerminalTheme,
} from "../../protocol/protocol.ts";
import { localSystem, requireTerminalSupport, terminalDaemon } from "../daemon.ts";
import { directory, ghostty, log, sandboxLauncher } from "./start.ts";

const SCROLLBACK = 10_000;
/** A client that falls this far behind is disconnected; reconnecting gets a fresh snapshot. */
const MAX_BACKLOG = 8 * 1024 * 1024;
/** The colors programs see until a viewer reports its theme: the browser's dark theme. */
export const DEFAULT_THEME: TerminalTheme = { foreground: 0xe6e6e6, background: 0x141414, scheme: "dark" };
/** Output each terminal keeps for the agent's reads. */
const RING_BYTES = 1024 * 1024;

/**
 * Output flow control per viewer: `sent` and `acked` count output bytes (snapshots included) since it attached. A
 * viewer with more than `TERMINAL_OUTPUT_WINDOW` unacknowledged output after its latest snapshot (see `lag`) is
 * `behind`: it gets no more output, only the headless terminal follows the program. When its acknowledgements catch up
 * it gets a fresh snapshot instead of the bytes it missed, so a flood (`find /`) costs a slow viewer one screen, not the
 * whole stream, and nothing buffers without bound.
 *
 * The snapshot itself never counts against the window, as chord lets one large frame exceed its window: a screen with
 * colored scrollback can be larger than the window, and counting it would mark the viewer behind as soon as it was sent,
 * so every catch-up would send it again, forever, without any new output.
 */
export type Client = {
	socket: Socket;
	attached?: Hosted | undefined;
	theme: TerminalTheme;
	sent: number;
	acked: number;
	/** `sent` right after the latest snapshot. */
	snapshotEnd: number;
	behind: boolean;
	/** The session it listed last: it hears about that session's terminals changing (`terminals`). */
	session?: string;
	/** Cancels of its calls still running, by call id. */
	calls: Map<number, () => void>;
	/** Frames are dispatched only once the shared secret arrived: anyone may connect to the socket. */
	authenticated: boolean;
};
export type Hosted = {
	info: TerminalInfo;
	vt: VtTerminal;
	pty?: RemoteTerminal;
	/** The colors of its latest viewer, which answer the program's color queries. */
	theme: TerminalTheme;
	/** Input that arrived before the program started. */
	pending: Uint8Array[];
	pendingBytes: number;
	clients: Set<Client>;
	connection: string;
	/** The last MiB of output, for the agent's reads. */
	ring: OutputRing;
	/** Where the agent's next read starts (an offset into `ring`). */
	cursor: number;
	/** Waits for output, called on each output, the exit and the close. */
	waiters: Set<() => void>;
};

export const terminals = new Map<string, Hosted>();
export const clients = new Set<Client>();
/** nycode-env connections by environment ("" for this machine), with the configuration they were made for. */
export const connections = new Map<string, { revision: string; connection: Promise<Connection> }>();

export function send(client: Client, message: TerminalEvent | Uint8Array): void {
	if (client.socket.destroyed) return;
	if (client.socket.writableLength > MAX_BACKLOG) {
		client.socket.destroy();
		return;
	}
	client.socket.write(encodeFrame(message));
}

/** Unacknowledged output after the latest snapshot. */
export function lag(client: Client): number {
	return client.sent - Math.max(client.acked, client.snapshotEnd);
}

function output(client: Client, bytes: Uint8Array): void {
	if (client.behind) return;
	send(client, bytes);
	client.sent += bytes.length;
	if (lag(client) > TERMINAL_OUTPUT_WINDOW) client.behind = true;
}

/** Replays the current screen to a viewer as on attach, which also resets its terminal. */
export function resync(client: Client, hosted: Hosted): void {
	client.behind = false;
	send(client, { type: "attached", terminal: hosted.info });
	const snapshot = hosted.vt.snapshot();
	send(client, snapshot);
	client.sent += snapshot.length;
	client.snapshotEnd = client.sent;
}

export function changed(hosted: Hosted): void {
	for (const client of hosted.clients) send(client, { type: "changed", terminal: hosted.info });
	listed(hosted.info.sessionId);
}

/** The session's terminals, oldest first. */
export function sessionTerminals(sessionId: string): Hosted[] {
	return [...terminals.values()].filter((hosted) => hosted.info.sessionId === sessionId);
}

/** Tells every connection that listed the session (its viewers) its terminals now. */
function listed(sessionId: string): void {
	const list = sessionTerminals(sessionId).map((hosted) => hosted.info);
	for (const client of clients) if (client.session === sessionId) send(client, { type: "terminals", terminals: list });
}

async function connection(env: string | null): Promise<{ connection: Connection; shellEnv: Record<string, string> }> {
	if (env === null) {
		let entry = connections.get("");
		if (!entry) {
			const started = (async () => {
				const { platform, arch } = localSystem();
				const binary = await terminalDaemon(platform, arch, true);
				return new Connection({ command: [binary], onLog: (text) => log(`nycode-env: ${text}`) });
			})();
			entry = { revision: "", connection: started };
			connections.set("", entry);
			started.catch(() => {
				if (connections.get("") === entry) connections.delete("");
			});
		}
		return { connection: await entry.connection, shellEnv: {} };
	}
	const configs = await loadEnvs(directory);
	const config = configs[env];
	if (!config) throw new Error(`Unknown environment ${env}`);
	const revision = connectionRevision(configs, config);
	let entry = connections.get(env);
	if (!entry || entry.revision !== revision) {
		const started = (async () => {
			const onLog = (text: string) => log(`nycode-env ${env}: ${text}`);
			let binary: string | undefined;
			// A machine through Radius runs its own agent; over SSH, a daemon with terminals is deployed. A sandbox runs its
			// host's daemon in its VM (both Linux on the host's architecture).
			if (config.type !== "radius") {
				const target =
					config.type === "ssh"
						? sshOptions(directory, env, config)
						: await sandboxHost(directory, env, config.host);
				const remote = await detectPlatform(target);
				binary = await terminalDaemon(remote.platform, remote.arch, false);
			}
			const daemon = envConnection(directory, env, config, {
				launcher: sandboxLauncher,
				...(binary === undefined ? {} : { binary }),
				onLog,
			}).connection;
			try {
				await requireTerminalSupport(daemon);
				return daemon;
			} catch (error) {
				daemon.close();
				throw error;
			}
		})();
		entry = { revision, connection: started };
		connections.set(env, entry);
		started.catch(() => {
			if (connections.get(env) === entry) connections.delete(env);
		});
	}
	return {
		connection: await entry.connection,
		shellEnv:
			config.type === "gondolin"
				? {}
				: { ...(config.shellEnv ?? {}), ...(config.shellPath ? { SHELL: config.shellPath } : {}) },
	};
}

/** Stop a connection's daemon once none of its terminals runs. */
function release(key: string): void {
	if ([...terminals.values()].some((hosted) => hosted.connection === key && !hosted.info.exited)) return;
	const entry = connections.get(key);
	connections.delete(key);
	void entry?.connection.then((value) => value.close()).catch(() => {});
}

/** Show the terminal in a viewer's colors; programs that asked to hear about light/dark changes (mode 2031) do. */
export function applyTheme(hosted: Hosted, theme: TerminalTheme): void {
	const previous = hosted.theme;
	hosted.theme = theme;
	hosted.vt.setColors(theme);
	if (previous.scheme !== theme.scheme && hosted.vt.mode(2031))
		hosted.pty?.write(new TextEncoder().encode(`\x1b[?997;${theme.scheme === "dark" ? 1 : 2}n`));
}

export function attach(client: Client, hosted: Hosted): void {
	client.attached?.clients.delete(client);
	client.attached = hosted;
	hosted.clients.add(client);
	applyTheme(hosted, client.theme);
	client.sent = 0;
	client.acked = 0;
	resync(client, hosted);
}

export type Opening = {
	sessionId: string;
	cwd: string;
	env: string | null;
	cols: number;
	rows: number;
	name?: string;
	agent?: true;
};

/** A new terminal, listed at once; `started` settles once its program started or failed to. */
export function create(request: Opening, theme: TerminalTheme): { hosted: Hosted; started: Promise<void> } {
	const id = randomBytes(6).toString("base64url");
	const taken = new Set(sessionTerminals(request.sessionId).map((each) => each.info.index));
	let index = 1;
	while (taken.has(index)) index++;
	const info: TerminalInfo = {
		id,
		sessionId: request.sessionId,
		index,
		...(request.name ? { name: request.name } : {}),
		...(request.agent ? { agent: true as const } : {}),
		cwd: request.cwd,
		env: request.env,
		title: "",
		createdAt: Date.now(),
		cols: request.cols,
		rows: request.rows,
	};
	let pty: RemoteTerminal | undefined;
	const vt = ghostty.terminal({
		cols: request.cols,
		rows: request.rows,
		scrollback: SCROLLBACK,
		colors: theme,
		colorScheme: () => hosted.theme.scheme,
		// Answers to queries (cursor position, device attributes) come from here, never from the browsers.
		onReply: (bytes) => {
			if (terminals.has(id)) pty?.write(bytes);
		},
	});
	const hosted: Hosted = {
		info,
		vt,
		theme,
		pending: [],
		pendingBytes: 0,
		clients: new Set(),
		connection: request.env ?? "",
		ring: new OutputRing(RING_BYTES),
		cursor: 0,
		waiters: new Set(),
	};
	terminals.set(id, hosted);
	listed(request.sessionId);
	const end = (exited: NonNullable<TerminalInfo["exited"]>) => {
		if (terminals.get(id) !== hosted) return;
		info.exited = exited;
		changed(hosted);
		poke(hosted);
		release(hosted.connection);
	};
	const started = (async () => {
		try {
			const { connection: daemon, shellEnv } = await connection(request.env);
			pty = await openTerminal(daemon, {
				cwd: request.cwd,
				// COLORFGBG: light or dark for programs that only look at the environment.
				env: {
					...shellEnv,
					TERM: "xterm-256color",
					COLORTERM: "truecolor",
					COLORFGBG: theme.scheme === "dark" ? "15;0" : "0;15",
				},
				cols: request.cols,
				rows: request.rows,
				onData: (bytes) => {
					// Output racing a close: the headless terminal is already freed.
					if (!terminals.has(id)) return;
					vt.write(bytes);
					hosted.ring.append(bytes);
					for (const viewer of hosted.clients) output(viewer, bytes);
					const title = vt.title();
					if (title !== info.title) {
						info.title = title;
						changed(hosted);
					}
					poke(hosted);
				},
			});
			hosted.pty = pty;
			// Closed meanwhile: the program must not outlive its terminal.
			if (!terminals.has(id)) pty.close();
			if (info.cols !== request.cols || info.rows !== request.rows) pty.resize(info.cols, info.rows);
			for (const bytes of hosted.pending.splice(0)) pty.write(bytes);
			hosted.pendingBytes = 0;
			pty.exited.then(
				(code) => end({ code }),
				(error: unknown) => end({ error: error instanceof Error ? error.message : String(error) }),
			);
		} catch (error) {
			end({ error: error instanceof Error ? error.message : String(error) });
		}
	})();
	return { hosted, started };
}

/** Wakes the terminal's waits. */
function poke(hosted: Hosted): void {
	for (const waiter of hosted.waiters) waiter();
}

/** Input for the program; held until it started. False when too much is held already. */
export function input(hosted: Hosted, bytes: Uint8Array): boolean {
	if (hosted.pty) {
		hosted.pty.write(bytes);
		return true;
	}
	if (hosted.pendingBytes + bytes.length > MAX_BACKLOG) return false;
	hosted.pending.push(bytes);
	hosted.pendingBytes += bytes.length;
	return true;
}

export function close(hosted: Hosted): void {
	if (terminals.get(hosted.info.id) !== hosted) return;
	terminals.delete(hosted.info.id);
	hosted.pty?.close();
	for (const client of hosted.clients) {
		send(client, { type: "closed", terminalId: hosted.info.id });
		client.attached = undefined;
	}
	hosted.clients.clear();
	hosted.vt.free();
	release(hosted.connection);
	poke(hosted);
	listed(hosted.info.sessionId);
}
