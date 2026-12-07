// WebSocket channels: the loopback socket with the browser's subprotocols, a channel's own socket to Radius
// (relay protocol v5), and the two ways a WebSocket channel runs — piped over its own channel socket with a v5
// relay, or multiplexed as data frames over the host socket with older relays.

import type { RadiusBrainConfig } from "@p2/app/v1/node";
import { WebSocket } from "ws";
import type { ChannelHost, Target } from "./channels.ts";
import { pipe, sendableCode } from "./pipes.ts";
import { CHANNEL_SUBPROTOCOL, FRAME, MAX_MESSAGE_BYTES, PROTOCOL_VERSION, type RequestHead } from "./protocol.ts";

/** The loopback WebSocket of a channel, with the browser's subprotocols. */
export function loopbackSocket(head: RequestHead, headers: Record<string, string>, target: Target): WebSocket {
	const protocols = headers["sec-websocket-protocol"]?.split(",").map((protocol) => protocol.trim());
	delete headers["sec-websocket-protocol"];
	// nosemgrep: javascript.lang.security.detect-insecure-websocket.detect-insecure-websocket -- the target is the local p2 server on loopback; TLS ends at the Radius relay
	return new WebSocket(`ws://${target.host}:${target.port}${head.path}`, protocols, {
		headers,
		maxPayload: MAX_MESSAGE_BYTES,
	});
}

/** A channel's own socket to Radius (relay protocol v5), authenticated like the host socket. */
export function relayChannelSocket(config: RadiusBrainConfig, id: string, handshakeTimeoutMs: number): WebSocket {
	const url = new URL(`/v1/servers/${config.serverId}/channels/${id}`, config.gateway);
	url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
	return new WebSocket(url, CHANNEL_SUBPROTOCOL, {
		headers: { authorization: `Bearer ${config.credential.access}` },
		maxPayload: MAX_MESSAGE_BYTES,
		handshakeTimeout: handshakeTimeoutMs,
	});
}

/**
 * A WebSocket channel of a v5 relay: its own socket to Radius, piped to the loopback socket. Whichever side closes
 * first closes the other with its code. Until the channel socket is connected the relay is still waiting for it, so
 * a channel that ends before (its socket or the loopback failed) is refused on the host socket: the relay then fails
 * the client's upgrade at once instead of at its timeout.
 */
export function openChannelSocket(
	host: ChannelHost,
	id: string,
	head: RequestHead,
	headers: Record<string, string>,
	target: Target,
): void {
	let ended = false;
	let paired = false;
	const sockets: WebSocket[] = [];
	const end = (code: number, reason = "", tellRelay = !paired) => {
		if (ended) return;
		ended = true;
		host.channels.delete(id);
		if (tellRelay)
			host.sendControl({ version: PROTOCOL_VERSION, type: "connection_close", connection_id: id, code: 1011 });
		for (const socket of sockets) socket.close(sendableCode(code), reason);
	};
	host.channels.set(id, {
		data: () => {},
		// The relay ended the channel itself.
		close: () => end(1001, "", false),
		credit: () => {},
		congested: () => {},
	});
	void host.currentConfig().then(
		(config) => {
			if (ended) return;
			const channel = relayChannelSocket(config, id, host.handshakeTimeoutMs);
			const upstream = loopbackSocket(head, headers, target);
			sockets.push(channel, upstream);
			channel.on("open", () => {
				paired = true;
			});
			channel.on("error", () => {});
			upstream.on("error", () => {});
			channel.on("close", (code, reason) => end(code, reason.toString()));
			upstream.on("close", (code, reason) => end(code, reason.toString()));
			pipe(channel, upstream);
			pipe(upstream, channel);
		},
		() => end(1011),
	);
}

/** A WebSocket channel multiplexed over the host socket (relays before v5), piped to the loopback socket as frames. */
export function openWebSocketChannel(
	host: ChannelHost,
	id: string,
	head: RequestHead,
	headers: Record<string, string>,
	target: Target,
): void {
	const upstream = loopbackSocket(head, headers, target);
	const queued: { payload: Buffer; text: boolean }[] = [];
	upstream.on("open", () => {
		for (const item of queued.splice(0)) upstream.send(item.text ? item.payload.toString("utf8") : item.payload);
	});
	upstream.on("message", (data: Buffer, isBinary) => {
		host.sendData(id, data, isBinary ? FRAME.binary : FRAME.text);
	});
	const closeChannel = () => {
		if (!host.channels.delete(id)) return;
		host.sendControl({ version: PROTOCOL_VERSION, type: "connection_close", connection_id: id, code: 1000 });
	};
	upstream.on("close", closeChannel);
	upstream.on("error", closeChannel);
	host.channels.set(id, {
		data: (payload, type) => {
			if (type === "end") return;
			if (upstream.readyState === WebSocket.OPEN)
				upstream.send(type === "text" ? payload.toString("utf8") : payload);
			else queued.push({ payload: Buffer.from(payload), text: type === "text" });
		},
		close: () => upstream.close(),
		credit: () => {},
		congested: (paused) => {
			// Stops reading the loopback socket; the server's own backlog checks then see a slow reader.
			if (upstream.readyState !== WebSocket.OPEN) return;
			if (paused) upstream.pause();
			else upstream.resume();
		},
	});
}
