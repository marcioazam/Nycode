// The Radius brain against a relay whose network fails: heartbeats and silence, reconnects and stalled handshakes,
// replacing and yielding to another brain, the server's name at connect and renames, the status lines Nycode Mobile
// logs. The relayed server itself: radius.test.ts.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Duplex } from "node:stream";
import { type TestContext, test } from "node:test";
import { type WebSocket, WebSocketServer } from "ws";
import { RadiusBrain, type RadiusStatus } from "../../../plugins/radius/brain.ts";
import { RelayAccess } from "../../../plugins/radius/relay-access.ts";
import { radiusStatusText } from "../../../plugins/radius/server.ts";
import { writeRadiusConfig } from "../../../src/runtime/radius/radius-config.ts";
import { poll } from "../helpers.ts";
import { OWNER } from "./radius-fixture.ts";

/**
 * A relay whose network can fail: `silent` drops everything in both directions without closing (as a lost network
 * does), `stallHandshakes` leaves upgrade requests unanswered, `drop()` closes the host socket. `occupied` answers
 * upgrades with 409 as while another host is connected, and `replace()` closes the host as a relay does when another
 * brain with the same server ID takes over. `urls` records every upgrade request, `renames` every name the brain sent
 * with `PUT /v1/servers/<id>/name`, which answers `renameStatus`. The brain starts under `name`.
 */
async function flakyRelay(t: TestContext, name?: string) {
	const sockets = new WebSocketServer({ noServer: true, handleProtocols: () => "nycode-server.host.v4" });
	const server = createServer((request, response) => {
		if (request.method === "PUT" && /^\/v1\/servers\/[^/]+\/name$/.test(request.url ?? "")) {
			let body = "";
			request.on("data", (chunk: Buffer) => {
				body += chunk.toString("utf8");
			});
			request.on("end", () => {
				state.renames.push((JSON.parse(body) as { name: string }).name);
				response.writeHead(state.renameStatus);
				response.end();
			});
			return;
		}
		response.writeHead(request.url === "/v1/context" ? 200 : 404, { "content-type": "application/json" });
		response.end(
			JSON.stringify({
				actor: { principal_id: OWNER.id, principal_kind: OWNER.kind },
				organization: { id: OWNER.organization_id },
			}),
		);
	});
	const state = {
		silent: false,
		stallHandshakes: false,
		occupied: false,
		connections: 0,
		pings: 0,
		stalled: 0,
		urls: [] as string[],
		renames: [] as string[],
		renameStatus: 204,
	};
	let host: WebSocket | undefined;
	const stalled: Duplex[] = [];
	server.on("upgrade", (request, socket, head) => {
		state.urls.push(request.url ?? "");
		if (state.occupied) {
			const body = JSON.stringify({ error: "A server host is already connected" });
			socket.end(
				`HTTP/1.1 409 Conflict\r\ncontent-type: application/json\r\ncontent-length: ${Buffer.byteLength(body)}\r\n\r\n${body}`,
			);
			return;
		}
		if (state.stallHandshakes) {
			state.stalled++;
			stalled.push(socket);
			return;
		}
		sockets.handleUpgrade(request, socket, head, (connection) => {
			state.connections++;
			host = connection;
			connection.on("message", (data: Buffer, binary) => {
				if (state.silent || binary) return;
				if ((JSON.parse(data.toString("utf8")) as { type: string }).type !== "ping") return;
				state.pings++;
				connection.send(JSON.stringify({ version: 2, type: "pong" }));
			});
		});
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const address = server.address();
	assert(address && typeof address !== "string");
	const directory = await mkdtemp(join(tmpdir(), "p2-radius-flaky-"));
	await writeRadiusConfig(directory, {
		gateway: `http://127.0.0.1:${address.port}`,
		serverId: randomUUID(),
		credential: {
			type: "oauth",
			access: "fixture-token",
			refresh: "fixture-refresh",
			expires: Date.now() + 3_600_000,
		},
	});
	const statuses: RadiusStatus[] = [];
	const brain = new RadiusBrain({
		directory,
		port: () => 1,
		relay: new RelayAccess(),
		...(name === undefined ? {} : { name }),
		onStatus: (status) => statuses.push(status),
		// The silence timeout leaves ample margin for event-loop stalls on a loaded machine.
		timing: { heartbeatIdleMs: 250, heartbeatTimeoutMs: 2_000, handshakeTimeoutMs: 300 },
	});
	t.after(async () => {
		brain.close();
		for (const client of sockets.clients) client.terminate();
		for (const socket of stalled) socket.destroy();
		await new Promise<void>((resolve) => server.close(() => resolve()));
		await rm(directory, { recursive: true, force: true });
	});
	return {
		state,
		statuses,
		brain,
		directory,
		drop: () => host?.close(1001),
		replace: () => host?.close(1012, "Server host replaced"),
	};
}

const connectedCount = (statuses: RadiusStatus[]) => statuses.filter((status) => status.status === "connected").length;
test("Radius brain pings a quiet relay and reconnects when the network goes silent", async (t) => {
	const f = await flakyRelay(t);
	f.brain.start();
	await poll(() => connectedCount(f.statuses) === 1);
	// Answered pings keep the connection well past the silence timeout.
	await new Promise((resolve) => setTimeout(resolve, 3_000));
	assert.ok(f.state.pings >= 3, `pings: ${f.state.pings}`);
	assert.equal(f.state.connections, 1);
	assert.equal(connectedCount(f.statuses), 1);
	// A lost network: no close, just no traffic. The brain gives up on the socket and connects again.
	f.state.silent = true;
	await poll(() => f.statuses.some((status) => status.status === "retrying"));
	assert.match(String(f.statuses.find((status) => status.status === "retrying")?.error), /no message from Radius/);
	f.state.silent = false;
	await poll(() => connectedCount(f.statuses) === 2);
	assert.equal(f.state.connections, 2);
});

test("Radius brain reconnects after the relay drops it or a handshake hangs", async (t) => {
	const f = await flakyRelay(t);
	f.state.stallHandshakes = true;
	f.brain.start();
	await poll(() => f.state.stalled >= 1);
	await poll(() => f.statuses.some((status) => status.status === "retrying"));
	f.state.stallHandshakes = false;
	await poll(() => connectedCount(f.statuses) === 1);
	f.drop();
	await poll(() => connectedCount(f.statuses) === 2);
	assert.equal(f.state.connections, 2);
});

test("Radius brain replaces its lost host socket, and yields to another brain that replaced it", async (t) => {
	const f = await flakyRelay(t);
	const replaces = () => f.state.urls.map((url) => new URL(url, "http://relay").searchParams.get("replace"));
	f.brain.start();
	await poll(() => connectedCount(f.statuses) === 1);
	assert.deepEqual(replaces(), ["1"]);
	// Another brain with this server ID took over. This one waits, without replacing, until the relay is free again.
	f.state.occupied = true;
	f.replace();
	const errors = () => f.statuses.flatMap((status) => (status.status === "retrying" ? [status.error] : []));
	await poll(() => errors().length >= 3);
	assert.ok(
		replaces()
			.slice(1)
			.every((replace) => replace === null),
	);
	const firstError = errors()[0];
	assert(firstError !== undefined);
	assert.match(firstError, /another p2/);
	assert.ok(
		errors()
			.slice(1)
			.every((error) => error.startsWith("409: ")),
	);
	f.state.occupied = false;
	await poll(() => connectedCount(f.statuses) === 2);
	// Once connected, a later loss reconnects by replacing again.
	const before = f.state.urls.length;
	f.drop();
	await poll(() => connectedCount(f.statuses) === 3);
	assert.deepEqual(replaces().slice(before), ["1"]);
});

test("Radius brain keeps replacing against a relay that ignores replace and answers 409", async (t) => {
	const f = await flakyRelay(t);
	const replaces = () => f.state.urls.map((url) => new URL(url, "http://relay").searchParams.get("replace"));
	f.state.occupied = true;
	f.brain.start();
	await poll(() => f.state.urls.length >= 2);
	// The old host is still held: a plain conflict, not another brain, so the brain neither yields nor says it does.
	assert.deepEqual(replaces(), ["1", "1"]);
	assert.ok(f.statuses.some((status) => status.status === "retrying"));
	assert.ok(f.statuses.every((status) => status.status !== "retrying" || /^409: /.test(status.error)));
	f.state.occupied = false;
	await poll(() => connectedCount(f.statuses) === 1);
});

test("Radius brain connects under the server's name and sends a rename at once, without reconnecting", async (t) => {
	const f = await flakyRelay(t, "Studio");
	const names = () => f.state.urls.map((url) => new URL(url, "http://relay").searchParams.get("name"));
	f.brain.start();
	await poll(() => connectedCount(f.statuses) === 1);
	assert.deepEqual(names(), ["Studio"]);
	assert.equal(f.statuses.findLast((status) => status.status === "connected")?.name, "Studio");
	// Radius has the name the connect carried: nothing to send.
	f.brain.rename("Studio");
	f.brain.rename("Lab");
	await poll(() => f.state.renames.length === 1);
	assert.deepEqual(f.state.renames, ["Lab"]);
	assert.equal(f.state.connections, 1);
	// A relay without the endpoint gets the name with the next connect.
	f.state.renameStatus = 404;
	f.brain.rename("Attic");
	await poll(() => f.state.renames.length === 2);
	f.drop();
	await poll(() => connectedCount(f.statuses) === 2);
	assert.equal(names().at(-1), "Attic");
	// A rename while offline goes with the next connect, without a request of its own.
	f.state.silent = true;
	await poll(() => f.statuses.at(-1)?.status === "retrying");
	f.brain.rename("Cellar");
	f.state.silent = false;
	await poll(() => connectedCount(f.statuses) === 3);
	assert.equal(names().at(-1), "Cellar");
	assert.equal(f.state.renames.length, 2);
});
test("Radius brain without a name connects without one, and sends its first name once connected", async (t) => {
	const f = await flakyRelay(t);
	f.brain.start();
	await poll(() => connectedCount(f.statuses) === 1);
	assert.equal(new URL(f.state.urls[0] ?? "", "http://relay").searchParams.has("name"), false);
	f.brain.rename("Studio");
	await poll(() => f.state.renames.length === 1);
	assert.deepEqual(f.state.renames, ["Studio"]);
});

test("Radius status lines as Nycode Mobile logs them, retries with their error", () => {
	assert.equal(
		radiusStatusText({ status: "connected", serverId: "brain-1", organizationId: "org", name: "Studio" }),
		'connected as brain "Studio" (brain-1)',
	);
	assert.equal(
		radiusStatusText({ status: "connected", serverId: "brain-1", organizationId: "org" }),
		"connected as brain brain-1",
	);
	assert.equal(radiusStatusText({ status: "retrying", error: "offline" }), "not connected (offline)");
	assert.equal(radiusStatusText({ status: "connecting" }), "");
	assert.equal(radiusStatusText({ status: "signed_out" }), "");
});
