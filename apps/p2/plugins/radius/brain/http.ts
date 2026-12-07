// An HTTP channel: one relayed request tunneled to a loopback target, with the relay's credit flow control.
// Body chunks beyond the window wait here, and the loopback response is paused, so the server only produces
// what the browser actually reads.

import { request as httpRequest, type IncomingMessage } from "node:http";
import type { ChannelHost, Target } from "./channels.ts";
import { BODY_CHUNK_BYTES, FRAME, PROTOCOL_VERSION, type RequestHead } from "./protocol.ts";

/**
 * Tunnels one HTTP request. `window` is how many response body bytes may be in flight before the relay returns
 * credit (infinite without flow control). Body chunks beyond it wait here, and the loopback response is paused, so
 * the server only produces what the browser actually reads.
 */
export function openHttpChannel(
	host: ChannelHost,
	id: string,
	head: RequestHead,
	headers: Record<string, string>,
	window: number,
	target: Target,
): void {
	let available = window;
	const pending: Buffer[] = [];
	let source: IncomingMessage | undefined;
	let ended = false;
	let waitingForCredit = false;
	let congested = false;
	const pace = () => {
		if (!source) return;
		if (waitingForCredit || congested) source.pause();
		else source.resume();
	};
	const flush = () => {
		while (pending.length && available > 0) {
			let chunk = pending[0] as Buffer;
			if (chunk.length > available) {
				pending[0] = chunk.subarray(available);
				chunk = chunk.subarray(0, available);
			} else pending.shift();
			available -= chunk.length;
			for (let offset = 0; offset < chunk.length; offset += BODY_CHUNK_BYTES)
				host.sendData(id, chunk.subarray(offset, offset + BODY_CHUNK_BYTES), FRAME.binary);
		}
		if (!pending.length && ended && host.channels.has(id)) {
			host.sendData(id, Buffer.alloc(0), FRAME.end);
			host.channels.delete(id);
		}
		waitingForCredit = pending.length > 0;
		pace();
	};
	const upstream = httpRequest(
		{
			host: target.host,
			port: target.port,
			method: head.method,
			path: head.path,
			headers: { ...headers, host: `${target.host}:${target.port}` },
		},
		(response) => {
			source = response;
			const responseHeaders: [string, string][] = [];
			for (let index = 0; index + 1 < response.rawHeaders.length; index += 2) {
				const [name, value] = response.rawHeaders.slice(index, index + 2);
				if (name !== undefined && value !== undefined)
					responseHeaders.push([
						name,
						target.location && name.toLowerCase() === "location" ? target.location(value) : value,
					]);
			}
			host.sendControl({
				version: PROTOCOL_VERSION,
				type: "response",
				connection_id: id,
				status: response.statusCode ?? 502,
				headers: responseHeaders,
			});
			response.on("data", (chunk: Buffer) => {
				pending.push(chunk);
				flush();
			});
			response.on("end", () => {
				ended = true;
				flush();
			});
			pace();
		},
	);
	upstream.on("error", () => {
		if (!host.channels.has(id)) return;
		host.channels.delete(id);
		if (!source && target.unavailable) host.respond(id, 502, target.unavailable);
		else host.sendControl({ version: PROTOCOL_VERSION, type: "connection_close", connection_id: id });
	});
	const flowControl = Number.isFinite(window);
	host.channels.set(id, {
		data: (payload, type) => {
			if (type === "end") {
				upstream.end();
				return;
			}
			// Credit the relay once the loopback request has taken the bytes, not when they arrive here.
			const bytes = payload.length;
			upstream.write(payload, () => {
				if (flowControl && host.channels.has(id))
					host.sendControl({ version: PROTOCOL_VERSION, type: "credit", connection_id: id, bytes });
			});
		},
		close: () => upstream.destroy(),
		credit: (bytes) => {
			available += bytes;
			flush();
		},
		congested: (paused) => {
			congested = paused;
			pace();
		},
	});
}
