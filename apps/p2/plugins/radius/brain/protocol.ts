// The relay wire protocol between the brain and Radius (relay protocol v2 control messages, host subprotocols
// v3-v5), and the binary frame format of the data channels. Parsing validates at this trust boundary: a
// malformed `connection_open` rejects only its channel, anything else invalid fails the host socket.

import { SERVER_PART_LIMITS } from "@p2/app/v1";
import {
	RELAY_GUEST_HEADER,
	RELAY_ORIGIN_HEADER,
	RELAY_SECRET_HEADER,
	RELAY_SHELL_HEADER,
	RELAY_USER_HEADER,
} from "../relay-access.ts";

/** Offered newest first; v3 adds credit flow control for HTTP channels, v4 port forwards, v5 channel sockets. */
export const HOST_SUBPROTOCOLS = [
	"nycode-server.host.v5",
	"nycode-server.host.v4",
	"nycode-server.host.v3",
	"nycode-server.host.v2",
];
export const FLOW_SUBPROTOCOLS = new Set(["nycode-server.host.v5", "nycode-server.host.v4", "nycode-server.host.v3"]);
export const CHANNEL_HOST_SUBPROTOCOL = "nycode-server.host.v5";
export const CHANNEL_SUBPROTOCOL = "nycode-server.channel.v1";
/**
 * A WebSocket message the brain carries: the largest part the server sends a page. The relay has its own limit per data
 * message (32 MiB by default since Radius ee560a41, `SERVER_MAX_DATA_MESSAGE_BYTES`), which a larger part fails at.
 */
export const MAX_MESSAGE_BYTES = SERVER_PART_LIMITS.part;
/** The relay's default window, for relays that do not state it in `connection_open`. */
export const DEFAULT_HTTP_WINDOW = 256 * 1024;
export const PROTOCOL_VERSION = 2;
export const DATA_HEADER_BYTES = 18;
export const FRAME = { binary: 1, text: 2, end: 3 } as const;
export const BODY_CHUNK_BYTES = 256 * 1024;
/** The relay's close of a host socket another brain with this server ID replaced (relay protocol). */
export const REPLACED_CODE = 1012;
export const REPLACED_REASON = "Server host replaced";
/** Request headers the brain sets itself on loopback requests. */
export const DROPPED_HEADERS = new Set([
	"host",
	"connection",
	"upgrade",
	"content-length",
	"transfer-encoding",
	"x-radius-shell-origin",
	RELAY_SECRET_HEADER,
	RELAY_ORIGIN_HEADER,
	RELAY_SHELL_HEADER,
	RELAY_USER_HEADER,
	RELAY_GUEST_HEADER,
]);

/**
 * Who opened a channel: a Radius principal (`email`, normalized and verified, is set for people other than the owner),
 * or a guest admitted through an invite (see brain.ts, "Guests"), whose `invite` is the reference this brain gave it.
 */
type Principal =
	| { kind: "user" | "service_account"; id: string; organization_id: string; email?: string }
	| { kind: "guest"; id: string; invite?: string };
/** The brain's owner: never a guest. */
export type Owner = { kind: string; id: string; organization_id: string };
export type RequestHead = { method: string; path: string; headers: [string, string][] };
export type Control =
	| {
			version: 2;
			type: "connection_open";
			connection_id: string;
			kind: "ws" | "http" | "stream";
			/** Absent on `stream` channels, which nobody has authenticated. */
			principal?: Principal;
			public_origin?: string;
			request?: RequestHead;
			/** HTTP channels with flow control: initial window of body bytes in each direction. */
			window?: number;
			/** Channels from a forward's origin: the forward ID. */
			forward?: string;
	  }
	| { version: 2; type: "connection_close"; connection_id: string; code?: number }
	| { version: 2; type: "credit"; connection_id: string; bytes: number }
	| { version: 2; type: "ping" }
	| { version: 2; type: "pong" };

export type ParsedControl = { kind: "control"; message: Control } | { kind: "reject_channel"; connectionId: string };

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePrincipal(value: unknown): Principal | undefined {
	if (!isRecord(value) || typeof value.kind !== "string" || typeof value.id !== "string") return undefined;
	if (value.kind === "guest") {
		if (value.invite !== undefined && typeof value.invite !== "string") return undefined;
		return {
			kind: "guest",
			id: value.id,
			...(value.invite === undefined ? {} : { invite: value.invite }),
		};
	}
	if (value.kind !== "user" && value.kind !== "service_account") return undefined;
	if (typeof value.organization_id !== "string") return undefined;
	if (value.email !== undefined && typeof value.email !== "string") return undefined;
	return {
		kind: value.kind,
		id: value.id,
		organization_id: value.organization_id,
		...(value.email === undefined ? {} : { email: value.email }),
	};
}

function parseRequestHead(value: unknown): RequestHead | undefined {
	if (!isRecord(value)) return undefined;
	if (typeof value.method !== "string" || typeof value.path !== "string" || !Array.isArray(value.headers))
		return undefined;
	const headers: [string, string][] = [];
	for (const entry of value.headers) {
		if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string" || typeof entry[1] !== "string")
			return undefined;
		headers.push([entry[0], entry[1]]);
	}
	return { method: value.method, path: value.path, headers };
}

export function parseControl(raw: unknown): ParsedControl {
	if (!isRecord(raw) || raw.version !== PROTOCOL_VERSION || typeof raw.type !== "string")
		throw new Error("Invalid Radius control message");
	if (raw.type === "ping" || raw.type === "pong")
		return { kind: "control", message: { version: PROTOCOL_VERSION, type: raw.type } };
	if (typeof raw.connection_id !== "string" || raw.connection_id.length === 0)
		throw new Error("Invalid Radius control message");
	const connectionId = raw.connection_id;
	if (raw.type === "connection_close") {
		if (raw.code !== undefined && (typeof raw.code !== "number" || !Number.isFinite(raw.code)))
			throw new Error("Invalid Radius control message");
		return {
			kind: "control",
			message: {
				version: PROTOCOL_VERSION,
				type: "connection_close",
				connection_id: connectionId,
				...(raw.code === undefined ? {} : { code: raw.code }),
			},
		};
	}
	if (raw.type === "credit") {
		if (typeof raw.bytes !== "number" || !Number.isFinite(raw.bytes) || raw.bytes < 0)
			return { kind: "reject_channel", connectionId };
		return {
			kind: "control",
			message: { version: PROTOCOL_VERSION, type: "credit", connection_id: connectionId, bytes: raw.bytes },
		};
	}
	if (raw.type === "connection_open") {
		if (raw.kind !== "ws" && raw.kind !== "http" && raw.kind !== "stream")
			return { kind: "reject_channel", connectionId };
		if (
			raw.window !== undefined &&
			(typeof raw.window !== "number" || !Number.isFinite(raw.window) || raw.window < 0)
		)
			return { kind: "reject_channel", connectionId };
		if (raw.public_origin !== undefined && typeof raw.public_origin !== "string")
			return { kind: "reject_channel", connectionId };
		if (raw.forward !== undefined && typeof raw.forward !== "string") return { kind: "reject_channel", connectionId };
		const principal = raw.principal === undefined ? undefined : parsePrincipal(raw.principal);
		if (raw.principal !== undefined && !principal) return { kind: "reject_channel", connectionId };
		const request = raw.request === undefined ? undefined : parseRequestHead(raw.request);
		if (raw.request !== undefined && !request) return { kind: "reject_channel", connectionId };
		return {
			kind: "control",
			message: {
				version: PROTOCOL_VERSION,
				type: "connection_open",
				connection_id: connectionId,
				kind: raw.kind,
				...(principal === undefined ? {} : { principal }),
				...(raw.public_origin === undefined ? {} : { public_origin: raw.public_origin }),
				...(request === undefined ? {} : { request }),
				...(raw.window === undefined ? {} : { window: raw.window }),
				...(raw.forward === undefined ? {} : { forward: raw.forward }),
			},
		};
	}
	throw new Error("Invalid Radius control message");
}
