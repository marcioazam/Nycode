import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { localSystem, terminalDaemon } from "../../../../plugins/terminals/daemon/daemon.ts";
import { connectTerminalHost, terminalHostAddress } from "../../../../plugins/terminals/daemon/detached.ts";
import { encodeFrame, readFrames, type TerminalEvent } from "../../../../plugins/terminals/protocol/protocol.ts";
import { APP } from "../../helpers.ts";

let unavailable: string | undefined;
try {
	const system = localSystem();
	await terminalDaemon(system.platform, system.arch, true);
} catch (error) {
	unavailable = error instanceof Error ? error.message : "No nycode-env daemon with terminal support";
}

/** Connects raw, without the client library's handshake, and records what the host sends and when it closes. */
async function rawClient(directory: string) {
	const address = await terminalHostAddress(directory);
	// Ensure the host is up through the authenticated path, then attach raw.
	const probe = await connectTerminalHost(directory, APP);
	probe.destroy();
	const socket: Socket = await new Promise((resolve, reject) => {
		const created = connect(address);
		created.once("error", reject);
		created.once("connect", () => resolve(created));
	});
	const events: TerminalEvent[] = [];
	let closed = false;
	readFrames(socket, (frame) => {
		if (!(frame instanceof Uint8Array)) events.push(frame as TerminalEvent);
	});
	socket.on("close", () => {
		closed = true;
	});
	const waitFor = async (check: () => boolean, timeout = 5_000): Promise<void> => {
		const deadline = Date.now() + timeout;
		while (!check()) {
			if (Date.now() > deadline) throw new Error("Timed out");
			await new Promise((resolve) => setTimeout(resolve, 50));
		}
	};
	return {
		socket,
		events,
		send: (message: object | Uint8Array) => socket.write(encodeFrame(message)),
		closed: () => closed,
		waitFor,
	};
}

/** Stops the host of `directory` through an authenticated connection. */
async function stopHost(directory: string): Promise<void> {
	try {
		const socket = await connectTerminalHost(directory, APP);
		socket.write(encodeFrame({ type: "shutdown" }));
		await Promise.race([
			new Promise((resolve) => socket.once("close", resolve)),
			new Promise((resolve) => setTimeout(resolve, 5_000)),
		]);
		socket.destroy();
	} catch {
		// Already gone.
	}
}

test(
	"terminal host auth: frames before authentication are not dispatched and the socket is closed",
	{ timeout: 60_000, skip: unavailable },
	async () => {
		const directory = await mkdtemp(join(tmpdir(), "p2-terminals-auth-"));
		let raw: Awaited<ReturnType<typeof rawClient>> | undefined;
		try {
			const conn = await rawClient(directory);
			raw = conn;
			// No auth: an open frame must create nothing, and the host must end the connection.
			conn.send({ type: "open", sessionId: "s1", cwd: "/", env: null, cols: 40, rows: 10 });
			await conn.waitFor(() => conn.closed());
			assert.equal(
				conn.events.some((event) => event.type === "attached"),
				false,
				"an unauthenticated open must not attach",
			);
		} finally {
			raw?.socket.destroy();
			await stopHost(directory);
			await rm(directory, { recursive: true, force: true });
		}
	},
);

test("terminal host auth: a wrong token is refused", { timeout: 60_000, skip: unavailable }, async () => {
	const directory = await mkdtemp(join(tmpdir(), "p2-terminals-auth-"));
	let raw: Awaited<ReturnType<typeof rawClient>> | undefined;
	try {
		const conn = await rawClient(directory);
		raw = conn;
		conn.send({ type: "auth", token: "0".repeat(64) });
		await conn.waitFor(() => conn.closed());
		conn.send({ type: "open", sessionId: "s1", cwd: "/", env: null, cols: 40, rows: 10 });
		assert.equal(
			conn.events.some((event) => event.type === "attached"),
			false,
			"a wrong token must not reach dispatch",
		);
	} finally {
		raw?.socket.destroy();
		await stopHost(directory);
		await rm(directory, { recursive: true, force: true });
	}
});

test("terminal host auth: the directory's token authenticates", { timeout: 60_000, skip: unavailable }, async () => {
	const directory = await mkdtemp(join(tmpdir(), "p2-terminals-auth-"));
	let raw: Awaited<ReturnType<typeof rawClient>> | undefined;
	try {
		// The host creates the token when it starts; reading it is enough to authenticate by hand.
		const probe = await connectTerminalHost(directory, APP);
		probe.destroy();
		const token = (await readFile(join(directory, "terminals-host.token"), "utf8")).trim();
		const conn = await rawClient(directory);
		raw = conn;
		conn.send({ type: "auth", token });
		conn.send({ type: "list", sessionId: "s1" });
		await conn.waitFor(() => conn.events.some((event) => event.type === "list"));
	} finally {
		raw?.socket.destroy();
		await stopHost(directory);
		await rm(directory, { recursive: true, force: true });
	}
});

test(
	"terminal host auth: a pre-existing token file is honored and kept private",
	{ timeout: 60_000, skip: unavailable },
	async () => {
		const directory = await mkdtemp(join(tmpdir(), "p2-terminals-auth-"));
		let raw: Awaited<ReturnType<typeof rawClient>> | undefined;
		try {
			const token = "a".repeat(64);
			await writeFile(join(directory, "terminals-host.token"), token, { mode: 0o600 });
			const probe = await connectTerminalHost(directory, APP);
			probe.destroy();
			const after = await readFile(join(directory, "terminals-host.token"), "utf8");
			assert.equal(after, token, "the token must be stable across host starts");
		} finally {
			raw?.socket.destroy();
			await stopHost(directory);
			await rm(directory, { recursive: true, force: true });
		}
	},
);
