// Closing an archived session's terminals (`TerminalService.closeSession`): no host is started when none runs, and a
// host running older code, which does not know `closeSession`, has them closed with the viewer protocol (list, then
// attach and force-close each). The old host here is a fake speaking that protocol.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
	connectRunningTerminalHost,
	terminalHostAddress,
	terminalHostToken,
} from "../../../plugins/terminals/daemon/detached.ts";
import { HostCalls, TerminalService } from "../../../plugins/terminals/daemon/service.ts";
import {
	encodeFrame,
	readFrames,
	type TerminalInfo,
	type TerminalRequest,
} from "../../../plugins/terminals/protocol/protocol.ts";
import { APP } from "../helpers.ts";

const terminal = (id: string, sessionId: string): TerminalInfo => ({
	id,
	sessionId,
	index: 0,
	cwd: "/",
	env: null,
	title: "",
	createdAt: 0,
	cols: 80,
	rows: 24,
});

test("closing a session starts no host, and closes an outdated host's terminals as the panel does", async (t) => {
	const directory = await mkdtemp(join(tmpdir(), "p2-terminal-service-"));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const service = new TerminalService(directory, APP);
	t.after(() => service.close());

	// No host runs: nothing to close, and none is started.
	await service.closeSession("s1");
	assert.equal(await connectRunningTerminalHost(directory), undefined);

	// A host running older code: it only knows the viewer requests (plus the auth handshake).
	const token = await terminalHostToken(directory);
	const terminals = [terminal("a", "s1"), terminal("b", "s1"), terminal("c", "s2")];
	const requests: TerminalRequest[] = [];
	const host = createServer((socket: Socket) => {
		let attached: string | undefined;
		let authed = false;
		readFrames(socket, (frame) => {
			const request = frame as TerminalRequest;
			if (!authed) {
				if (request.type === "auth" && request.token === token) {
					authed = true;
					socket.write(encodeFrame({ type: "hello", version: "older", running: terminals.length, pid: 1 }));
					return;
				}
				socket.destroy();
				return;
			}
			requests.push(request);
			if (request.type === "list")
				socket.write(
					encodeFrame({
						type: "list",
						terminals: terminals.filter((each) => each.sessionId === request.sessionId),
					}),
				);
			else if (request.type === "attach") attached = request.terminalId;
			else if (request.type === "close" && request.force && attached) {
				terminals.splice(
					terminals.findIndex((each) => each.id === attached),
					1,
				);
				socket.write(encodeFrame({ type: "closed", terminalId: attached }));
				attached = undefined;
			} else socket.write(encodeFrame({ type: "error", message: "Unknown request" }));
		});
	});
	const address = await terminalHostAddress(directory);
	await new Promise<void>((resolve) => host.listen(address, resolve));
	t.after(() => new Promise<void>((resolve) => host.close(() => resolve())));
	await service.closeSession("s1");
	assert.deepEqual(requests, [
		{ type: "list", sessionId: "s1" },
		{ type: "attach", terminalId: "a" },
		{ type: "close", force: true },
		{ type: "attach", terminalId: "b" },
		{ type: "close", force: true },
	]);
	assert.deepEqual(
		terminals.map((each) => each.id),
		["c"],
	);
	// A session without terminals: one listing, nothing closed.
	requests.length = 0;
	await service.closeSession("s3");
	assert.deepEqual(requests, [{ type: "list", sessionId: "s3" }]);
});

test("TerminalService.close produces no unhandled rejection when terminalHostVersion fails and awaits HostCalls cleanup", async (t) => {
	const directory = await mkdtemp(join(tmpdir(), "p2-terminal-service-close-"));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const unhandled: unknown[] = [];
	const onUnhandled = (reason: unknown) => unhandled.push(reason);
	process.on("unhandledRejection", onUnhandled);
	t.after(() => process.off("unhandledRejection", onUnhandled));

	// Missing app directory makes terminalHostVersion reject while close() runs.
	const broken = new TerminalService(directory, join(directory, "missing-app"));
	const failedCall = broken.call({ op: "list", sessionId: "s1" });
	const closePromise = broken.close();
	await assert.rejects(failedCall);
	await closePromise;
	await new Promise((resolve) => setTimeout(resolve, 25));
	assert.deepEqual(unhandled, [], "close() must not emit an unhandled rejection from #calls");

	// When terminalHostVersion resolves, close() waits for HostCalls.close() to run before resolving.
	const service = new TerminalService(directory, APP);
	let hostCallsClosed = false;
	const originalClose = HostCalls.prototype.close;
	t.mock.method(HostCalls.prototype, "close", function (this: HostCalls) {
		hostCallsClosed = true;
		return originalClose.call(this);
	});
	const pending = service.call({ op: "list", sessionId: "s1" });
	const closing = service.close();
	await assert.rejects(pending, /closed/i);
	await closing;
	assert.equal(hostCallsClosed, true, "close() must await HostCalls.close() before resolving");
	await assert.rejects(service.call({ op: "list", sessionId: "s1" }), /closed/i);
});
