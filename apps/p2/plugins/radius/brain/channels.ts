// What a channel between the relay and a loopback connection is, and what the brain offers the channel
// implementations (http.ts, websockets.ts, client.ts): the channel registry, control and data frames back to the
// relay, made-up responses, the current credential, and the loopback target.

import type { RadiusBrainConfig } from "@p2/app/v1/node";
import type { RelayAccess } from "../relay-access.ts";

/** Where a channel's loopback connection goes. */
export type Target = {
	host: string;
	port: number;
	/** Rewrites a response's `Location`; forwards map `http://localhost:<port>` to their public origin. */
	location?: (value: string) => string;
	/** Forwards answer with this instead of closing when nothing listens on the port. */
	unavailable?: string;
};

export type Channel = {
	data(payload: Buffer, type: "binary" | "text" | "end"): void;
	close(): void;
	/** The relay's credit for response body bytes (HTTP channels with flow control). */
	credit(bytes: number): void;
	/** Stop or restart reading the loopback source while the socket to Radius is congested. */
	congested(paused: boolean): void;
};

/** The brain as the channel implementations see it. */
export type ChannelHost = {
	readonly channels: Map<string, Channel>;
	sendControl(message: object): void;
	sendData(id: string, payload: Buffer, type: number): void;
	/** A short plain-text response the brain makes up itself; well within any flow-control window. */
	respond(id: string, status: number, text: string): void;
	/** The configuration the connection uses, its credential refreshed when about to expire. */
	currentConfig(): Promise<RadiusBrainConfig>;
	readonly relay: RelayAccess;
	/** The loopback port of this server. */
	port(): number;
	/** A client channel's origin: the brain's Radius origin, or CLIENT_ORIGIN while it is unknown. */
	clientOrigin(): string;
	readonly handshakeTimeoutMs: number;
};
