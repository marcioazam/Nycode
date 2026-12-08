// Bounded piping between two WebSockets (a channel socket and its loopback socket): each direction pauses its
// source while its destination has too much unsent, so a backlog stays in the TCP buffers instead of growing here.

import { WebSocket } from "ws";

/** A channel socket's direction pauses its source above this many unsent bytes, and resumes below the low mark. */
export const PIPE_HIGH_BYTES = 256 * 1024;
const PIPE_LOW_BYTES = 64 * 1024;
export const CONGESTION_POLL_MS = 10;

/**
 * Passes `from`'s messages to `to` unchanged (text stays text), holding the few that arrive before `to` is open. While
 * `to` has more than PIPE_HIGH_BYTES unsent, `from` is not read, so a backlog stays in the TCP buffers behind it
 * instead of growing here; reading resumes below PIPE_LOW_BYTES.
 */
export function pipe(from: WebSocket, to: WebSocket): void {
	const waiting: { data: Buffer; binary: boolean }[] = [];
	let draining = false;
	const send = (data: Buffer, binary: boolean) => {
		to.send(data, { binary });
		if (draining || to.bufferedAmount <= PIPE_HIGH_BYTES) return;
		draining = true;
		from.pause();
		drained(to, () => {
			draining = false;
			if (from.readyState === WebSocket.OPEN) from.resume();
		});
	};
	to.on("open", () => {
		for (const item of waiting.splice(0)) send(item.data, item.binary);
	});
	from.on("message", (data: Buffer, binary) => {
		if (to.readyState === WebSocket.OPEN) send(data, binary);
		else if (to.readyState === WebSocket.CONNECTING) waiting.push({ data, binary });
	});
}

/** Calls `then` once `socket` has at most PIPE_LOW_BYTES unsent, or is no longer open. */
export function drained(socket: WebSocket, then: () => void): void {
	const poll = setInterval(() => {
		if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount > PIPE_LOW_BYTES) return;
		clearInterval(poll);
		then();
	}, CONGESTION_POLL_MS);
}

/** A close code one side reported, as one the other side may send (1005 and 1006 are never sent). */
export function sendableCode(code: number): number {
	if (code === 1005) return 1000;
	const valid = (code >= 1000 && code <= 1014 && code !== 1004 && code !== 1006) || (code >= 3000 && code <= 4999);
	return valid ? code : 1011;
}
