// Attachments to the detached terminal host: their lifetime is a socket, not ownership of the host process.
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { encodeFrame, MAX_BACKLOG, readFrames, type TerminalEvent } from "../protocol/protocol.ts";

export async function terminalHostAddress(directory: string): Promise<string> {
	await mkdir(directory, { recursive: true, mode: 0o700 });
	const key = createHash("sha256")
		.update(`${await realpath(directory)}:p2-terminals`)
		.digest("hex")
		.slice(0, 32);
	if (process.platform === "win32") return `\\\\.\\pipe\\p2-terminals-${key}`;
	if (process.platform === "linux" || process.platform === "android") return `\0p2-terminals-${key}`;
	return join(tmpdir(), `p2-${key}-t.sock`);
}

/**
 * The shared secret the data directory's terminal host authenticates its clients with, read or created atomically.
 * Linux abstract sockets and Windows pipes have no filesystem permissions, so the address alone does not protect the
 * host: the token lives in the private data directory (0600), which only the owner reads. Only the host creates it —
 * a client never does, or a deleted file would make it authenticate with a secret the running host does not know.
 */
export async function terminalHostToken(directory: string): Promise<string> {
	await mkdir(directory, { recursive: true, mode: 0o700 });
	const path = join(directory, "terminals-host.token");
	try {
		const existing = (await readFile(path, "utf8")).trim();
		if (/^[0-9a-f]{64}$/.test(existing)) return existing;
	} catch {
		// Missing or unreadable: created below.
	}
	const token = randomBytes(32).toString("hex");
	try {
		await writeFile(path, token, { mode: 0o600, flag: "wx" });
		return token;
	} catch {
		// Another host incarnation won the creation: fall through to reading what it wrote.
	}
	const winner = (await readFile(path, "utf8")).trim();
	if (!/^[0-9a-f]{64}$/.test(winner)) throw new Error("Corrupt terminal host token");
	return winner;
}

/** The token as a client reads it: it only ever exists once a host can be connected to (created before it listens). */
async function readTerminalHostToken(directory: string): Promise<string> {
	const token = (await readFile(join(directory, "terminals-host.token"), "utf8")).trim();
	if (!/^[0-9a-f]{64}$/.test(token)) throw new Error("Missing terminal host token");
	return token;
}

/** Writes the authentication frame first: every frame the host accepts follows it. */
async function authenticated(socket: Socket, directory: string): Promise<Socket> {
	try {
		socket.write(encodeFrame({ type: "auth", token: await readTerminalHostToken(directory) }));
		return socket;
	} catch (error) {
		socket.destroy();
		throw error;
	}
}

/** The terminal host's code version: a hash of the files it runs, under the p2 app directory `app`. */
export async function terminalHostVersion(app: string): Promise<string> {
	const hash = createHash("sha256");
	for (const file of [
		"daemon/main.ts",
		"daemon/log-preload.ts",
		"../../src/runtime/net/logs.ts",
		"daemon/daemon.ts",
		"protocol/protocol.ts",
		"daemon/detached.ts",
		"daemon/host/start.ts",
		"daemon/host/calls.ts",
		"daemon/host/capture.ts",
		"daemon/host/registry.ts",
		"envs.ts",
		"protocol/ghostty/loader.ts",
		"protocol/ghostty/terminal.ts",
		"protocol/ghostty/abi.ts",
		"protocol/ghostty/types.ts",
		"protocol/keys.ts",
		"protocol/plain.ts",
		"vendor/ghostty/ghostty-vt.wasm",
	]) {
		hash.update(file);
		hash.update(await readFile(join(app, "plugins/terminals", file)));
	}
	return hash.digest("hex").slice(0, 16);
}

function connectOnce(address: string): Promise<Socket> {
	return new Promise((resolve, reject) => {
		const socket = connect(address);
		socket.once("error", reject);
		socket.once("connect", () => {
			socket.removeListener("error", reject);
			resolve(socket);
		});
	});
}

/** Connects to the data directory's terminal host when one runs; undefined when none does (none is started). */
export async function connectRunningTerminalHost(directory: string): Promise<Socket | undefined> {
	try {
		return await authenticated(await connectOnce(await terminalHostAddress(directory)), directory);
	} catch {
		return undefined;
	}
}

/** Connects to the data directory's terminal host, starting it from the p2 app directory `app` when none runs. */
export async function connectTerminalHost(directory: string, app: string): Promise<Socket> {
	const address = await terminalHostAddress(directory);
	let existing: Socket | undefined;
	try {
		existing = await connectOnce(address);
	} catch {
		// No host listening: started below.
	}
	if (existing) return authenticated(existing, directory);
	{
		const child = spawn(
			process.execPath,
			[
				"--import",
				pathToFileURL(join(app, "src/source.ts")).href,
				"--import",
				pathToFileURL(join(app, "plugins/terminals/daemon/log-preload.ts")).href,
				join(app, "plugins/terminals/daemon/main.ts"),
				directory,
			],
			{
				detached: true,
				// The preload keeps a bounded, redacted snapshot, including main.ts parse/startup failures.
				stdio: ["ignore", "ignore", "ignore"],
			},
		);
		child.on("error", () => {});
		child.unref();
	}
	const deadline = Date.now() + 10_000;
	let failure: unknown;
	for (;;) {
		let socket: Socket | undefined;
		try {
			socket = await connectOnce(address);
		} catch (error) {
			failure = error;
		}
		if (socket) {
			try {
				return await authenticated(socket, directory);
			} catch (error) {
				socket.destroy();
				throw error;
			}
		}
		if (Date.now() > deadline)
			throw new Error("Terminal host did not start (see Terminal host in Logs)", { cause: failure });
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
}

/** One attachment to the detached terminal host: a socket whose end never stops the host or its programs. */
export type TerminalAttachment = {
	/** Resolves once the host said hello; rejects when it could not be reached or the socket closed before. */
	readonly ready: Promise<void>;
	write(message: object | Uint8Array): void;
	/** Closes the socket; `onDetached` is not called for it. */
	detach(): void;
};

/**
 * Attaches to the data directory's terminal host (starting it when none runs): frames go to `onFrame`, and
 * `onDetached` learns when the socket closed on its own (the host exited, a connection error).
 */
export function attachTerminalHost(
	directory: string,
	app: string,
	onFrame: (frame: unknown) => void,
	onDetached: () => void,
): TerminalAttachment {
	let socket: Socket | undefined;
	let ended = false;
	const ready = Promise.withResolvers<void>();
	ready.promise.catch(() => {});
	const end = (notify: boolean): void => {
		if (ended) return;
		ended = true;
		socket?.destroy();
		socket = undefined;
		ready.reject(new Error("Terminal host is disconnected"));
		if (notify) onDetached();
	};
	void connectTerminalHost(directory, app).then(
		(connected) => {
			if (ended) {
				connected.destroy();
				return;
			}
			socket = connected;
			connected.on("error", () => end(true));
			connected.on("close", () => end(true));
			readFrames(connected, (frame) => {
				if (!(frame instanceof Uint8Array) && (frame as TerminalEvent).type === "hello") ready.resolve();
				onFrame(frame);
			});
		},
		(error: unknown) => {
			ready.reject(error);
			end(true);
		},
	);
	return {
		ready: ready.promise,
		write(message) {
			if (!socket || socket.destroyed) throw new Error("Terminal host is disconnected");
			if (socket.writableLength > MAX_BACKLOG) {
				socket.destroy();
				throw new Error("Terminal input backlog");
			}
			socket.write(encodeFrame(message));
		},
		detach: () => end(false),
	};
}
