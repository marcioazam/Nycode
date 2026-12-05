/**
 * Wire protocol for local cross-session UDS messaging.
 * Tagged union `CrossSessionFrame` (discriminated on `kind`) serialized as JSONL.
 */

export type CrossSessionInboundPolicy = "accept" | "hold" | "refuse";

export interface CrossSessionSettings {
	enabled?: boolean | undefined;
	crossSessionInbound?: CrossSessionInboundPolicy;
}

export type CrossSessionAckStatus = "accepted" | "held" | "refused" | "idle";

export type CrossSessionFrame =
	| {
			kind: "hello";
			token: string;
			fromSessionId: string;
			fromName?: string;
			cwd: string;
	  }
	| {
			kind: "send";
			id: string;
			text: string;
			notifyWhenIdle?: boolean;
	  }
	| {
			kind: "subscribe_idle";
			id: string;
			maxWaitMs: number;
	  }
	| {
			kind: "ack";
			id: string;
			status: CrossSessionAckStatus;
			reason?: string;
	  };

export interface SessionAgentMetadata {
	sessionId: string;
	name?: string;
	cwd: string;
	pid: number;
	socketPath: string;
	state: "busy" | "idle";
	crossSessionInbound: CrossSessionInboundPolicy;
	updatedAt: number;
}

/** Hard ceiling for `notify_when_idle` / `subscribe_idle` waits: 12 hours. */
export const MAX_NOTIFY_IDLE_MS = 12 * 60 * 60 * 1000;

export function encodeFrame(frame: CrossSessionFrame): string {
	return `${JSON.stringify(frame)}\n`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validate an untrusted JSONL wire line at the socket trust boundary. */
export function parseFrame(line: string): CrossSessionFrame | undefined {
	let parsed: unknown;
	try {
		parsed = JSON.parse(line);
	} catch {
		return undefined;
	}
	if (!isRecord(parsed) || typeof parsed.kind !== "string") return undefined;

	switch (parsed.kind) {
		case "hello":
			if (
				typeof parsed.token !== "string" ||
				typeof parsed.fromSessionId !== "string" ||
				typeof parsed.cwd !== "string"
			) {
				return undefined;
			}
			return {
				kind: "hello",
				token: parsed.token,
				fromSessionId: parsed.fromSessionId,
				...(typeof parsed.fromName === "string" ? { fromName: parsed.fromName } : {}),
				cwd: parsed.cwd,
			};
		case "send":
			if (typeof parsed.id !== "string" || typeof parsed.text !== "string") return undefined;
			return {
				kind: "send",
				id: parsed.id,
				text: parsed.text,
				...(typeof parsed.notifyWhenIdle === "boolean" ? { notifyWhenIdle: parsed.notifyWhenIdle } : {}),
			};
		case "subscribe_idle":
			if (
				typeof parsed.id !== "string" ||
				typeof parsed.maxWaitMs !== "number" ||
				!Number.isFinite(parsed.maxWaitMs)
			) {
				return undefined;
			}
			return {
				kind: "subscribe_idle",
				id: parsed.id,
				maxWaitMs: Math.max(1, Math.min(Math.floor(parsed.maxWaitMs), MAX_NOTIFY_IDLE_MS)),
			};
		case "ack":
			if (
				typeof parsed.id !== "string" ||
				(parsed.status !== "accepted" &&
					parsed.status !== "held" &&
					parsed.status !== "refused" &&
					parsed.status !== "idle")
			) {
				return undefined;
			}
			return {
				kind: "ack",
				id: parsed.id,
				status: parsed.status,
				...(typeof parsed.reason === "string" ? { reason: parsed.reason } : {}),
			};
		default:
			return undefined;
	}
}
