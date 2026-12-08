// The terminal host: owns the nycode-env connections and the programs running in terminals, independent of the server and
// the session workers, so terminals survive their restarts (detached.ts). A headless libghostty terminal
// follows each one, so a browser that attaches later gets the current screen. It exits when it has had no terminals
// and no connections for a while. One per data directory. It is its own program, started by path (not a facet built by
// the plugin loader), so it and the files only it runs (daemon.ts, envs.ts, log-preload.ts) import p2's base code and
// Chord directly.
//
// The agent's terminal tool reaches the same terminals through calls with replies (`call`, see `HostCall`): each
// terminal keeps its last MiB of output and a read cursor for it here, so reads continue where the last one ended,
// also across server and worker restarts.

import { createServer } from "node:net";
import { readFrames, TERMINAL_OUTPUT_WINDOW, type TerminalRequest } from "../protocol/protocol.ts";
import { call } from "./host/calls.ts";
import {
	applyTheme,
	attach,
	type Client,
	changed,
	clients,
	close,
	connections,
	create,
	DEFAULT_THEME,
	input,
	lag,
	resync,
	send,
	sessionTerminals,
	terminals,
} from "./host/registry.ts";
import { address, log, token, version } from "./host/start.ts";

const IDLE_EXIT_MS = 10 * 60_000;
let idleSince = Date.now();

function handle(client: Client, message: unknown): void {
	if (message instanceof Uint8Array) {
		const hosted = client.attached;
		if (!hosted || hosted.info.exited) return;
		if (!input(hosted, message)) client.socket.destroy();
		return;
	}
	const request = message as TerminalRequest;
	switch (request.type) {
		case "list":
			client.session = request.sessionId;
			send(client, { type: "list", terminals: sessionTerminals(request.sessionId).map((hosted) => hosted.info) });
			return;
		case "open":
			attach(client, create(request, client.theme).hosted);
			return;
		case "call":
			call(client, request.id, request.call);
			return;
		case "cancel":
			client.calls.get(request.id)?.();
			return;
		case "attach": {
			const hosted = terminals.get(request.terminalId);
			if (hosted) attach(client, hosted);
			else send(client, { type: "error", message: "This terminal no longer exists" });
			return;
		}
		case "ack": {
			client.acked = Math.min(client.sent, client.acked + request.bytes);
			const hosted = client.attached;
			if (hosted && client.behind && lag(client) <= TERMINAL_OUTPUT_WINDOW / 4) resync(client, hosted);
			return;
		}
		case "theme":
			client.theme = { foreground: request.foreground, background: request.background, scheme: request.scheme };
			if (client.attached) applyTheme(client.attached, client.theme);
			return;
		case "resize": {
			const hosted = client.attached;
			if (!hosted) return;
			if (hosted.info.cols === request.cols && hosted.info.rows === request.rows) return;
			hosted.info.cols = request.cols;
			hosted.info.rows = request.rows;
			hosted.vt.resize(request.cols, request.rows);
			hosted.pty?.resize(request.cols, request.rows);
			changed(hosted);
			return;
		}
		case "close": {
			const hosted = client.attached;
			if (!hosted) return;
			if (request.force || !hosted.pty || hosted.info.exited) {
				close(hosted);
				return;
			}
			// A job in front of the shell (an editor, a build): the viewer asks before killing it. Background jobs do not
			// count. When the daemon cannot tell (it predates `ptyForeground`, or the terminal just ended), close.
			void hosted.pty
				.foreground()
				.catch(() => undefined)
				.then((job) => {
					if (terminals.get(hosted.info.id) !== hosted) return;
					if (job && !hosted.info.exited)
						send(client, {
							type: "busy",
							terminalId: hosted.info.id,
							...(job.name ? { program: job.name } : {}),
						});
					else close(hosted);
				});
			return;
		}
		case "shutdown":
			log("shutting down on request");
			for (const hosted of terminals.values()) close(hosted);
			for (const entry of connections.values()) void entry.connection.then((value) => value.close()).catch(() => {});
			// Let the daemons see their input end before this process goes.
			setTimeout(() => process.exit(0), 100);
			return;
		default:
			send(client, { type: "error", message: "Unknown request" });
	}
}

const server = createServer((socket) => {
	const client: Client = {
		socket,
		theme: DEFAULT_THEME,
		sent: 0,
		acked: 0,
		snapshotEnd: 0,
		behind: false,
		calls: new Map(),
		authenticated: false,
	};
	clients.add(client);
	readFrames(socket, (message) => {
		if (!client.authenticated) {
			// Anyone may connect (an abstract socket has no filesystem permissions): the first frame must be the
			// shared secret, which only readers of the private data directory know. Nothing is sent before it.
			if (
				!(message instanceof Uint8Array) &&
				(message as TerminalRequest).type === "auth" &&
				(message as Extract<TerminalRequest, { type: "auth" }>).token === token
			) {
				client.authenticated = true;
				send(client, {
					type: "hello",
					version,
					pid: process.pid,
					running: [...terminals.values()].filter((hosted) => !hosted.info.exited).length,
				});
				return;
			}
			socket.destroy();
			return;
		}
		try {
			handle(client, message);
		} catch (error) {
			send(client, { type: "error", message: error instanceof Error ? error.message : String(error) });
		}
	});
	socket.on("error", () => socket.destroy());
	socket.on("close", () => {
		clients.delete(client);
		client.attached?.clients.delete(client);
		for (const cancel of client.calls.values()) cancel();
		idleSince = Date.now();
	});
});
server.listen(address, () => log(`terminal host ${process.pid} (${version}) listening`));

setInterval(() => {
	const running = [...terminals.values()].some((hosted) => !hosted.info.exited);
	if (running || clients.size > 0) idleSince = Date.now();
	else if (Date.now() - idleSince > IDLE_EXIT_MS) {
		log("idle, exiting");
		process.exit(0);
	}
}, 30_000).unref();
