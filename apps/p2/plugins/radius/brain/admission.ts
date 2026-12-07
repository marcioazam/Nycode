// Admitting a channel: who may open one (brain.ts, "Who may open a channel") and where it goes — the brain's UI
// on this server, or a forward's port as if the browser had opened `http://localhost:<port>`. Client channels of
// the owner go to client.ts; everyone else is refused.

import type { Forwards } from "../../ports/contract.ts";
import {
	encodeRelayHeader,
	RELAY_GUEST_HEADER,
	RELAY_ORIGIN_HEADER,
	RELAY_SECRET_HEADER,
	RELAY_SHELL_HEADER,
	RELAY_USER_HEADER,
} from "../relay-access.ts";
import type { ChannelHost, Target } from "./channels.ts";
import { openClientChannel } from "./client.ts";
import { openHttpChannel } from "./http.ts";
import {
	type Control,
	DEFAULT_HTTP_WINDOW,
	DROPPED_HEADERS,
	type Owner,
	PROTOCOL_VERSION,
	type RequestHead,
} from "./protocol.ts";

/** What the brain offers admission beyond the channel host: connection flags, the forwards, and the openings. */
export type AdmissionHost = ChannelHost & {
	readonly forwards: Forwards | undefined;
	/** The relay accepted `nycode-server.host.v3` (credit flow control for HTTP channels). */
	flowControl(): boolean;
	/** The relay accepted `nycode-server.host.v5`: WebSocket channels get their own sockets. */
	channelSockets(): boolean;
	openSocket(id: string, head: RequestHead, headers: Record<string, string>, target: Target): void;
	/** Keeps the brain's Radius addresses, in memory and in radius.json. */
	remember(origin: string, shellOrigin: string, owner: Owner): void;
	/** The host socket is congested: a channel opened now starts paused. */
	hostCongested(): boolean;
};

/** A `connection_open` control message: admit it as a channel, or refuse it with a close. */
export function admitConnection(
	host: AdmissionHost,
	owner: Owner,
	message: Control & { type: "connection_open" },
): void {
	const id = message.connection_id;
	const principal = message.principal;
	const isOwner =
		principal !== undefined &&
		principal.kind !== "guest" &&
		principal.kind === owner.kind &&
		principal.id === owner.id &&
		principal.organization_id === owner.organization_id;
	if (isOwner && message.kind === "ws" && message.request === undefined && message.forward === undefined) {
		// Only relays with channel sockets (v5) carry client channels.
		if (host.channelSockets()) openClientChannel(host, id);
		else host.sendControl({ version: PROTOCOL_VERSION, type: "connection_close", connection_id: id, code: 1008 });
		return;
	}
	// Someone a session is shared with, on the brain's UI only: sharing decides what they reach.
	const member = !isOwner && principal?.kind === "user" && !!principal.email && message.forward === undefined;
	// Someone admitted through an invite, on the brain's UI only: sharing decides what they joined.
	const guest = principal?.kind === "guest" && principal.invite !== undefined && message.forward === undefined;
	// Only a public forward's origin connects without a principal; openForward checks the forward is public.
	const anonymous = principal === undefined && message.forward !== undefined;
	if (
		message.kind === "stream" ||
		!(isOwner || member || guest || anonymous) ||
		!message.request ||
		!message.public_origin
	) {
		host.sendControl({ version: PROTOCOL_VERSION, type: "connection_close", connection_id: id, code: 1008 });
		return;
	}
	const head = message.request;
	const window = host.flowControl() ? (message.window ?? DEFAULT_HTTP_WINDOW) : Number.POSITIVE_INFINITY;
	const headers: Record<string, string> = {};
	let shellOrigin = "";
	for (const [rawName, value] of head.headers) {
		const name = rawName.toLowerCase();
		if (name === "x-radius-shell-origin") shellOrigin = value;
		if (!DROPPED_HEADERS.has(name)) headers[name] = value;
	}
	if (message.forward !== undefined) {
		openForward(host, id, message.kind, message.forward, head, headers, message.public_origin, window, anonymous);
	} else {
		host.remember(message.public_origin, shellOrigin, owner);
		// The brain's UI authenticates by Radius alone: no browser cookie may make a member the owner.
		delete headers.cookie;
		headers[RELAY_SECRET_HEADER] = host.relay.secret;
		headers[RELAY_ORIGIN_HEADER] = message.public_origin;
		headers[RELAY_SHELL_HEADER] = shellOrigin;
		if (member && principal?.kind === "user" && principal.email)
			headers[RELAY_USER_HEADER] = encodeRelayHeader({ id: principal.id, email: principal.email });
		if (guest && principal?.kind === "guest" && principal.invite !== undefined)
			headers[RELAY_GUEST_HEADER] = encodeRelayHeader({ admission: principal.id, invite: principal.invite });
		const port = host.port();
		const target = { host: "127.0.0.1", port };
		if (message.kind === "http") openHttpChannel(host, id, head, headers, window, target);
		else host.openSocket(id, head, headers, target);
	}
	// A channel opened while congested starts paused.
	if (host.hostCongested()) host.channels.get(id)?.congested(true);
}

/**
 * A channel from a forward's origin, relayed to the forward's port as if the browser had opened
 * `http://localhost:<port>`: dev servers check `Host` and `Origin` against their own address. The
 * `X-Forwarded-*` headers tell frameworks the public address, and make this server refuse the request
 * should a forward ever point at it.
 */
function openForward(
	host: AdmissionHost,
	id: string,
	kind: "ws" | "http",
	forwardId: string,
	head: RequestHead,
	headers: Record<string, string>,
	publicOrigin: string,
	window: number,
	anonymous: boolean,
): void {
	const forward = host.forwards?.get(forwardId);
	// An anonymous visitor learns nothing about forwards that are not public: they look unknown.
	if (!forward || forward.port === host.port() || (anonymous && !forward.public)) {
		if (kind === "http") host.respond(id, 404, "This port forward does not exist (any more).\n");
		else host.sendControl({ version: PROTOCOL_VERSION, type: "connection_close", connection_id: id, code: 1008 });
		return;
	}
	const local = `localhost:${forward.port}`;
	const url = new URL(publicOrigin);
	delete headers["x-radius-shell-origin"];
	if (headers.origin === publicOrigin) headers.origin = `http://${local}`;
	headers["x-forwarded-host"] = url.host;
	headers["x-forwarded-proto"] = url.protocol.slice(0, -1);
	const prefixes = [`http://${local}`, `http://127.0.0.1:${forward.port}`];
	const target: Target = {
		host: "localhost",
		port: forward.port,
		location: (value) => {
			const prefix = prefixes.find(
				(candidate) =>
					value === candidate || value.startsWith(`${candidate}/`) || value.startsWith(`${candidate}?`),
			);
			return prefix ? `${publicOrigin}${value.slice(prefix.length)}` : value;
		},
		unavailable: `Nothing is listening on port ${forward.port} of this device.\n`,
	};
	if (kind === "http") openHttpChannel(host, id, head, headers, window, target);
	else host.openSocket(id, head, headers, target);
}
