// The server host's error reporting: owner notices, log lines and the protocol error log's once-a-minute limit.
import { isChordError } from "@nycode/chord";
import { type HostError, hostErrorCause, hostErrorText } from "../../runtime/chord.ts";
import { processLogs } from "../../runtime/net/logs.ts";
import type { P2Principal } from "../../runtime/principals.ts";

/** Who a principal is, for the owner's notices: the owner's access (and device) or a guest's name and ID. */
export function principalText(principal: P2Principal): string {
	switch (principal.kind) {
		case "owner":
			return principal.access === "device"
				? `the owner's device ${principal.device}`
				: `the owner (${principal.access})`;
		case "guest":
			return `guest ${principal.name} (${principal.id})`;
		case "worker":
			return `session ${principal.session}'s worker`;
		default:
			return principal.kind;
	}
}

/** An error's message. */
export const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Error lines of the server's and the workers' logs since `since` (the last few). */
export function recentErrors(since: number): string[] {
	const lines: { time: number; text: string }[] = [];
	for (const { id } of processLogs.sources())
		for (const line of processLogs.lines(id))
			if (line.time >= since && (line.level === "error" || line.level === "stderr"))
				lines.push({ time: line.time, text: `${id}: ${line.text}` });
	return lines
		.sort((a, b) => a.time - b.time)
		.slice(-20)
		.map((line) => line.text.slice(0, 2000));
}

/**
 * Whether a server host error is an owner notice: not an object that ended, a hold its factory refused (`forbidden`:
 * the caller is told) or a worker's start (the session's own notice has it).
 */
export function isOwnerNotice(error: HostError): boolean {
	// A page or worker whose link the heartbeat closed (a sleeping laptop, a lost phone) is no news for the owner.
	if (error.kind === "resolve_failed" || error.kind === "link_closed") return false;
	const failure = hostErrorCause(error);
	return !isChordError(failure, "released") && !isChordError(failure, "forbidden");
}

/**
 * Logs links' protocol errors, each text at most once a minute: an outdated client retries its refused hello every few
 * seconds, and Chord's report names no peer (its text names the peer's protocol).
 */
export class ProtocolErrorLog {
	/** When each text was logged last, within the last minute. */
	readonly #logged = new Map<string, number>();

	/** Logs `error` unless its text was logged within the last minute. */
	log(error: Extract<HostError, { kind: "protocol_error" }>): void {
		const text = hostErrorText(error);
		const now = Date.now();
		for (const [each, at] of this.#logged) if (now - at >= PROTOCOL_ERROR_LOG_MS) this.#logged.delete(each);
		if (this.#logged.has(text)) return;
		this.#logged.set(text, now);
		console.error("p2 server:", error);
	}
}

/** How often one protocol error is logged at most. */
const PROTOCOL_ERROR_LOG_MS = 60_000;
