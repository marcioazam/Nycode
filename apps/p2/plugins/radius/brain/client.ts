// Client channels (brain.ts, "Client channels"): a Nycode client of the owner — the TUI launcher with `--radius` —
// connects to Radius with its own bearer credential, and its channel's first message is the request, JSON
// `{ type: "http" | "websocket", method, path, headers }`. The brain makes it a loopback request marked like the
// owner's browser requests, except without a shell origin: no page frames a client.

import { request as httpRequest } from "node:http";
import type { WebSocket } from "ws";
import { RELAY_ORIGIN_HEADER, RELAY_SECRET_HEADER } from "../relay-access.ts";
import type { ChannelHost, Target } from "./channels.ts";
import { drained, PIPE_HIGH_BYTES, pipe, sendableCode } from "./pipes.ts";
import { DROPPED_HEADERS, PROTOCOL_VERSION } from "./protocol.ts";
import { loopbackSocket, relayChannelSocket } from "./websockets.ts";

/** A client channel's origin while the brain's Radius origin is unknown (nobody opened it in a browser yet). */
export const CLIENT_ORIGIN = "https://radius.invalid";

/** A client channel's request (see "Client channels"). */
type ClientChannelRequest = {
	type: "http" | "websocket";
	method: string;
	path: string;
	headers: Record<string, string>;
};

/** A client channel's first message, from the wire: undefined unless it is a request for a path on this server. */
function clientRequest(data: Buffer): ClientChannelRequest | undefined {
	let value: Partial<ClientChannelRequest>;
	try {
		value = JSON.parse(data.toString("utf8")) as Partial<ClientChannelRequest>;
	} catch {
		return undefined;
	}
	const headers = value.headers;
	if (
		(value.type !== "http" && value.type !== "websocket") ||
		(value.type === "http" && (typeof value.method !== "string" || !/^[A-Z]{1,16}$/.test(value.method))) ||
		typeof value.path !== "string" ||
		!value.path.startsWith("/") ||
		value.path.startsWith("//") ||
		!headers ||
		typeof headers !== "object" ||
		Array.isArray(headers) ||
		!Object.values(headers).every((header) => typeof header === "string")
	)
		return undefined;
	return { type: value.type, method: value.method ?? "GET", path: value.path, headers };
}

/**
 * A client channel of the owner (see "Client channels"): its own socket to Radius, whose first message is the
 * request. Ends like `openChannelSocket`: refused on the host socket until the channel socket is connected.
 */
export function openClientChannel(host: ChannelHost, id: string): void {
	let ended = false;
	let paired = false;
	let channel: WebSocket | undefined;
	let stop = (): void => {};
	const end = (code: number, tellRelay = !paired) => {
		if (ended) return;
		ended = true;
		host.channels.delete(id);
		if (tellRelay)
			host.sendControl({ version: PROTOCOL_VERSION, type: "connection_close", connection_id: id, code: 1011 });
		stop();
		// A request body may have left it paused (a full loopback request); the close handshake must read.
		channel?.resume();
		channel?.close(sendableCode(code));
	};
	host.channels.set(id, { data: () => {}, close: () => end(1001, false), credit: () => {}, congested: () => {} });
	void host.currentConfig().then(
		(config) => {
			if (ended) return;
			const socket = relayChannelSocket(config, id, host.handshakeTimeoutMs);
			channel = socket;
			socket.on("open", () => {
				paired = true;
			});
			socket.on("error", () => {});
			socket.on("close", (code) => end(code));
			socket.once("message", (data: Buffer, binary) => {
				const request = binary ? undefined : clientRequest(data);
				if (!request) return end(1008);
				const origin = host.clientOrigin();
				const headers: Record<string, string> = {};
				for (const [rawName, value] of Object.entries(request.headers)) {
					const name = rawName.toLowerCase();
					if (!DROPPED_HEADERS.has(name) && name !== "cookie" && name !== "origin") headers[name] = value;
				}
				// The owner by Radius alone, as on the brain's UI, at the origin it reports back to the client.
				headers[RELAY_SECRET_HEADER] = host.relay.secret;
				headers[RELAY_ORIGIN_HEADER] = origin;
				headers.origin = origin;
				const target = { host: "127.0.0.1", port: host.port() };
				const answer = (status: number, pairs: [string, string][] = []) =>
					socket.send(JSON.stringify({ status, headers: pairs, origin }));
				stop =
					request.type === "websocket"
						? clientSocket(socket, request.path, headers, target, answer, end)
						: clientHttp(socket, request, headers, target, answer, end);
			});
		},
		() => end(1011),
	);
}

/** A client channel's HTTP request; returns how to abandon it. */
function clientHttp(
	channel: WebSocket,
	request: ClientChannelRequest,
	headers: Record<string, string>,
	target: Target,
	answer: (status: number, headers: [string, string][]) => void,
	end: (code: number, tellRelay?: boolean) => void,
): () => void {
	const upstream = httpRequest(
		{
			host: target.host,
			port: target.port,
			method: request.method,
			path: request.path,
			headers: { ...headers, host: `${target.host}:${target.port}` },
		},
		(response) => {
			const pairs: [string, string][] = [];
			for (let index = 0; index + 1 < response.rawHeaders.length; index += 2)
				pairs.push([response.rawHeaders[index]!, response.rawHeaders[index + 1]!]);
			answer(response.statusCode ?? 502, pairs);
			response.on("data", (chunk: Buffer) => {
				channel.send(chunk);
				if (!response.isPaused() && channel.bufferedAmount > PIPE_HIGH_BYTES) {
					response.pause();
					drained(channel, () => response.resume());
				}
			});
			response.on("end", () => end(1000, false));
			response.on("error", () => end(1011, false));
		},
	);
	upstream.on("error", () => end(1011, false));
	// The request body, then the client's text end marker.
	channel.on("message", (data: Buffer, binary) => {
		if (!binary) upstream.end();
		else if (!upstream.write(data)) {
			channel.pause();
			upstream.once("drain", () => channel.resume());
		}
	});
	return () => upstream.destroy();
}

/** A client channel's WebSocket: answered 101 once the loopback socket is open, then piped both ways. */
function clientSocket(
	channel: WebSocket,
	path: string,
	headers: Record<string, string>,
	target: Target,
	answer: (status: number) => void,
	end: (code: number, tellRelay?: boolean) => void,
): () => void {
	const upstream = loopbackSocket({ method: "GET", path, headers: [] }, headers, target);
	upstream.on("open", () => answer(101));
	// With this listener `ws` leaves a refused upgrade open; `end` closes it.
	upstream.on("unexpected-response", (_request, response) => {
		response.resume();
		answer(response.statusCode ?? 502);
		end(1000, false);
	});
	upstream.on("error", () => {});
	upstream.on("close", (code) => end(code, false));
	pipe(channel, upstream);
	pipe(upstream, channel);
	return () => upstream.terminate();
}
