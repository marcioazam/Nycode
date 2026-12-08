import { randomUUID } from "node:crypto";
import { requireRadiusGateway } from "@nycode/ai/providers/radius-config";
import {
	type RadiusBrainConfig,
	radiusCredentialExpiring,
	radiusCredentials,
	radiusOAuth,
	readRadiusConfig,
	secureRadiusGateway,
	writeRadiusConfig,
} from "@p2/app/v1/node";
import { WebSocket } from "ws";
import type { Forwards } from "../ports/contract.ts";
import { type AdmissionHost, admitConnection } from "./brain/admission.ts";
import type { Channel, Target } from "./brain/channels.ts";
import { CLIENT_ORIGIN } from "./brain/client.ts";
import { CONGESTION_POLL_MS } from "./brain/pipes.ts";
import {
	CHANNEL_HOST_SUBPROTOCOL,
	DATA_HEADER_BYTES,
	FLOW_SUBPROTOCOLS,
	FRAME,
	HOST_SUBPROTOCOLS,
	MAX_MESSAGE_BYTES,
	type Owner,
	type ParsedControl,
	PROTOCOL_VERSION,
	parseControl,
	REPLACED_CODE,
	REPLACED_REASON,
	type RequestHead,
} from "./brain/protocol.ts";
import { openChannelSocket, openWebSocketChannel } from "./brain/websockets.ts";
import type { RelayAccess } from "./relay-access.ts";

/**
 * p2 as a Radius brain
 * ===========================
 *
 * The brain keeps one outbound WebSocket to its relay in Radius (relay protocol
 * v4, `radius/packages/gateway/src/servers/protocol.ts`). Radius multiplexes
 * every browser connection over it as a channel and tells the brain who opened
 * it. Each channel becomes a loopback request to this server, marked with the
 * relay secret so the server treats it as the owner on the brain's cortex origin
 * (see relay-access.ts). No port is exposed and nothing listens publicly.
 *
 * The brain's Radius identity is separate from model providers: `radius.json`
 * in the data directory holds the gateway, a stable server ID, and an OAuth
 * credential from `npm run radius:login`.
 *
 * Who may open a channel. The owner reaches everything the owner reaches
 * locally. Radius also admits people, in any organization, to the brain's UI
 * when the brain shared a session with their email (`reportShares`): Radius
 * verifies the email, and the brain passes such a user on as a Radius user (not
 * an owner), whom p2's sharing maps to the sessions shared with that email now.
 * Guests Radius admitted through one of the brain's invites reach its UI too
 * (see "Guests"). A user without an email, service accounts, and everyone but
 * the owner on forward origins are refused. Browser cookies never reach the server through
 * the brain's UI channels.
 *
 * Shares. Radius admits and lists a brain for the emails the brain reports with
 * `PUT /v1/servers/<id>/shares`, which replaces the whole set. The brain reports
 * whenever the set changes and after every connect, so a report lost while
 * offline is repaired by the next connection. Radius learns nothing else: not
 * which sessions, nor their titles.
 *
 * Backpressure. Nothing may buffer without bound between a loopback source and
 * a slow browser; the relay itself cannot see a slow WebSocket reader.
 *
 * - HTTP channels use the relay's credit flow control (`nycode-server.host.v3`):
 *   response bodies stop at the window until the relay returns credit as the
 *   browser reads, and request bodies earn the relay credit as the loopback
 *   request takes them.
 * - WebSocket channels rely on the application acknowledging end to end (the
 *   terminal does; see shared/terminals.ts; chord links do too).
 * - Whatever the case, while more than CONGESTION_HIGH_BYTES are unsent on the
 *   socket to Radius, every loopback source on it is paused, so a slow uplink
 *   slows the server down instead of growing this process's memory.
 *
 * Channel sockets (relay protocol v5). One socket to Radius is one TCP stream:
 * a 500 KiB transcript snapshot in one tab delays the echo of a terminal in
 * another by the time the snapshot takes to cross the uplink, and the pause
 * above stops every channel at once. A v5 relay therefore has the brain open
 * one socket per WebSocket channel (`/v1/servers/<id>/channels/<connection>`,
 * authenticated like the host socket), and the brain pipes it to the loopback
 * socket unchanged. Each direction pauses its source while its destination has
 * more than PIPE_HIGH_BYTES unsent, so a slow reader slows only its own
 * channel. HTTP channels stay on the host socket with credit flow control.
 *
 * Port forwards (relay protocol v4). A channel whose `connection_open` names a
 * `forward` comes from that forward's own origin
 * (`fwd--<label>--<forward>.rdtun.com`, see shared/forwards.ts), not from the
 * brain's UI. It goes to `localhost:<port>` of the forward, never to this
 * server: it carries no relay secret, `Host` is the target's own, and `Origin`
 * and redirects to `localhost` are translated between the two origins. A
 * forward ID this server does not know answers 404 (HTTP) or closes the
 * channel. `stream` channels, end-to-end forwards whose TLS terminates in the
 * environment, are not supported yet and are closed at once.
 *
 * Reconnecting. A network loss rarely closes the socket: packets just stop, and
 * TCP may take many minutes to notice (after a laptop sleeps, the socket can look
 * open indefinitely). The brain therefore watches for anything from the relay.
 * After HEARTBEAT_IDLE_MS of silence it sends a `ping`, which the relay answers
 * with `pong`; after HEARTBEAT_TIMEOUT_MS of silence it terminates the socket and
 * reconnects with backoff. The handshake has its own timeout, so a connection
 * attempt into a dead network fails instead of hanging. The relay keeps a lost
 * host until its own heartbeat expires (90 s by default) and refuses a second
 * one meanwhile with 409. A brain that noticed the loss first would stay
 * offline until then, up to 90 s, while browsers opened channels into the
 * dead socket and waited for them to time out. The brain therefore connects with
 * `?replace=1`: the relay fails the old host and its channels and takes the new
 * socket at once. Relays that predate the parameter ignore it and answer 409,
 * which the backoff retries until the old host expires.
 *
 * Name. The server owns its name (`ServerName`, src/runtime/server/server-name-file.ts);
 * Radius keeps a copy for its shell and never changes it. Every host connect
 * carries the current name (`?name=`), which Radius records when it claims the
 * server, and a rename while connected is sent with `PUT /v1/servers/<id>/name`
 * at once, without a reconnect: a reconnect would drop every channel, the
 * browser's that made the rename among them. A rename that fails or happens
 * while offline goes with the next connect. A server without any name connects
 * without `name`, which keeps the name Radius has (else Radius shows the server
 * ID). Relays that predate names ignore the parameter; relays without the
 * endpoint answer 404 and get the name with the next connect.
 *
 * Two p2 processes with the same `radius.json` share one server ID, so they
 * would replace each other in turn. The relay closes a replaced host with 1012
 * "Server host replaced", and that is always another process: this one gives up
 * its own socket before it reconnects. The brain then yields: it reconnects
 * without `replace`, gets 409 until the other process is gone, and replaces
 * again once it is connected. So the most recently started process wins.
 *
 * Guests. People without a Radius account join through invites (Radius
 * gateway `servers/guests.ts`). `invite` asks Radius for one, for one of
 * sharing's links (`ref`), and makes it a link to `/__join` on the brain's
 * origin with the token in the fragment; anyone may open it for as long as
 * the owner picked (at most 7 days), until `withdrawInvites` ends every invite
 * of that link (it was reset). Whoever redeems it gets an admission, and their channels
 * arrive with the principal `{ kind: "guest", id, invite }`, which the brain
 * passes on with the guest header for sharing to decide, on the brain's UI
 * only. Radius refuses an admission once its lease (10 minutes) lapses, and
 * only the brain extends leases: it renews the admissions `reportGuests`
 * names (the guests whose pages are open now) when that set changes, after
 * every connect, and every GUEST_RENEW_MS. A guest who closed their page
 * lapses within a lease and needs a new invite.
 *
 * Public forwards. Radius opens channels from a forward's public origin
 * (`pub--<label>--<forward>`) without a principal: nobody signed in. Such a
 * channel reaches only a forward the owner marked public; for any other
 * forward, and for the brain's own UI, it is refused like an unknown forward.
 *
 * Client channels. A Nycode client of the owner, the TUI launcher with `--radius`
 * (src/hosts/tui/launcher/tui-radius.ts), connects to Radius with its own bearer credential
 * (`nycode-server.client.v2`). Radius then opens a `ws` channel with the principal
 * but without a request or public origin: there is no browser request to
 * describe. The client's first message is its request instead, JSON
 * `{ type: "http" | "websocket", method, path, headers }`, and the brain makes
 * it a loopback request marked like the owner's browser requests, except
 * without a shell origin: no page frames a client. HTTP request bodies follow
 * as binary messages and a text end marker. The brain answers with one text
 * message `{ status, headers, origin }` (`origin`: what the server sees as this
 * client's origin), then for HTTP the response body as binary messages and a
 * close with 1000; for `websocket`, status 101 turns the channel into the piped
 * loopback socket. Only relays with channel sockets (v5) carry them.
 *
 * Temporary: one channel per request. Radius limits new connections (120 a
 * minute per user, shared with this brain's reconnects), so the launcher polls
 * rarely. The proper form carries all of a client's requests and its chord link
 * over one channel (docs/p2-notes.md "TUI through Radius").
 */

const CONGESTION_HIGH_BYTES = 1024 * 1024;
const CONGESTION_LOW_BYTES = 256 * 1024;
const SHELL_ORIGIN = /^https?:\/\/[^/\s]+$/;
const RETRY_INITIAL_MS = 1_000;
const RETRY_MAX_MS = 30_000;
/** Silence from the relay after which the brain pings it; the relay pings an idle host itself only after 30 s. */
const HEARTBEAT_IDLE_MS = 20_000;
/** Silence from the relay after which the connection counts as lost and is replaced. */
const HEARTBEAT_TIMEOUT_MS = 60_000;
const HANDSHAKE_TIMEOUT_MS = 30_000;
/** How often the brain renews its guests' admissions: well within Radius's 10-minute lease, so one lost renewal is harmless. */
const GUEST_RENEW_MS = 3 * 60_000;

export type RadiusStatus =
	/** No radius.json: this p2 is local only. Checked again periodically, so a later login connects. */
	| { status: "signed_out" }
	| { status: "connecting" }
	| { status: "connected"; serverId: string; organizationId: string; name?: string }
	| { status: "retrying"; error: string };

/**
 * A saved shell page in the shell's current URL form: pages saved before its URLs dropped `/brains`
 * (`<shell>/nycode/brains/<organization>/<server>`) no longer resolve. The next relayed request saves the current form.
 */
export function currentShellPage(saved: string): string {
	return saved.replace(/^(https?:\/\/[^/]+)\/nycode\/brains\//, "$1/nycode/");
}

/** Gateway for new logins: `NYCODE_RADIUS_GATEWAY`, as in the coding agent; there is no default. */
export function radiusGatewayFromEnv(): string {
	return secureRadiusGateway(requireRadiusGateway(process.env.NYCODE_RADIUS_GATEWAY));
}

export function newServerId(): string {
	return randomUUID();
}

export function loginToRadius(gateway: string, onDeviceCode: (url: string, code: string) => void, signal: AbortSignal) {
	return radiusOAuth(gateway).login({
		signal,
		prompt: async () => "device-code",
		notify: (event) => {
			if (event.type === "device_code") onDeviceCode(event.verificationUri, event.userCode);
		},
	});
}

/** Maintains the brain's relay connection until closed. */
export class RadiusBrain {
	readonly #directory: string;
	readonly #port: () => number;
	readonly #relay: RelayAccess;
	readonly #forwards: Forwards | undefined;
	readonly #onStatus: (status: RadiusStatus) => void;
	readonly #onOrigin: (origin: string) => void;
	readonly #channels = new Map<string, Channel>();
	readonly #host: AdmissionHost;
	#socket: WebSocket | undefined;
	/** The relay accepted `nycode-server.host.v3`. */
	#flowControl = false;
	/** The relay accepted `nycode-server.host.v5`: WebSocket channels get their own sockets. */
	#channelSockets = false;
	/** The configuration the host socket connected with; channel sockets authenticate with its credential. */
	#config: RadiusBrainConfig | undefined;
	/** The account the current credential signs in as (`account()`), asked of Radius once per credential. */
	#account: { readonly token: string; readonly account: Promise<string> } | undefined;
	#congestion: NodeJS.Timeout | undefined;
	#closed = false;
	readonly #abort = new AbortController();
	#retryMs = RETRY_INITIAL_MS;
	#retryTimer: NodeJS.Timeout | undefined;
	/** Connect with `?replace=1`; false while another brain with this server ID holds the relay. */
	#replace = true;
	#shellPage: string | undefined;
	/** The brain's own Radius origin (`RadiusBrainConfig.publicOrigin`), once known: invite links point there. */
	#publicOrigin: string | undefined;
	/** The admissions to keep renewing (see "Guests"); renewals run one at a time. */
	#guests: readonly string[] = [];
	#renewing: Promise<void> = Promise.resolve();
	#renewTimer: NodeJS.Timeout | undefined;
	/** The emails to report (see "Shares"), once known; `#reported` while Radius has them. */
	#shares: readonly string[] | undefined;
	#reported = false;
	/** Reports run one at a time, so an older set never lands after a newer one. */
	#reporting: Promise<void> = Promise.resolve();
	/** The server's name (see "Name"), and the one Radius has as far as this brain knows (undefined: unknown). */
	#name: string | undefined;
	#radiusName: string | undefined;
	/** Renames are sent one at a time, so an older name never lands after a newer one. */
	#naming: Promise<void> = Promise.resolve();
	readonly #heartbeatIdleMs: number;
	readonly #heartbeatTimeoutMs: number;
	readonly #handshakeTimeoutMs: number;

	constructor(options: {
		directory: string;
		port: () => number;
		relay: RelayAccess;
		/** The server's name at the start; `rename` follows it. */
		name?: string | undefined;
		/** Port forwards; without them, forward channels answer as unknown forwards. */
		forwards?: Forwards;
		onStatus?: (status: RadiusStatus) => void;
		/** Learns the brain's own Radius origin: from radius.json when connecting, then from relayed requests. */
		onOrigin?: (origin: string) => void;
		/** Overrides for tests. */
		timing?: { heartbeatIdleMs?: number; heartbeatTimeoutMs?: number; handshakeTimeoutMs?: number };
	}) {
		this.#directory = options.directory;
		this.#port = options.port;
		this.#relay = options.relay;
		this.#forwards = options.forwards;
		this.#name = options.name;
		this.#onStatus = options.onStatus ?? (() => {});
		this.#onOrigin = options.onOrigin ?? (() => {});
		this.#heartbeatIdleMs = options.timing?.heartbeatIdleMs ?? HEARTBEAT_IDLE_MS;
		this.#heartbeatTimeoutMs = options.timing?.heartbeatTimeoutMs ?? HEARTBEAT_TIMEOUT_MS;
		this.#handshakeTimeoutMs = options.timing?.handshakeTimeoutMs ?? HANDSHAKE_TIMEOUT_MS;
		this.#host = {
			channels: this.#channels,
			sendControl: (message) => this.#sendControl(message),
			sendData: (id, payload, type) => this.#sendData(id, payload, type),
			respond: (id, status, text) => this.#respond(id, status, text),
			currentConfig: () => this.#currentConfig(),
			relay: options.relay,
			port: () => this.#port(),
			clientOrigin: () => this.#forwards?.radiusOrigin ?? this.#config?.publicOrigin ?? CLIENT_ORIGIN,
			handshakeTimeoutMs: this.#handshakeTimeoutMs,
			forwards: options.forwards,
			flowControl: () => this.#flowControl,
			channelSockets: () => this.#channelSockets,
			openSocket: (id, head, headers, target) => this.#openSocket(id, head, headers, target),
			remember: (origin, shellOrigin, owner) => this.#remember(origin, shellOrigin, owner),
			hostCongested: () => this.#congestion !== undefined,
		};
	}

	start(): void {
		this.#renewTimer = setInterval(() => this.#renew(), GUEST_RENEW_MS);
		void this.#connect();
	}

	/**
	 * An invite to the link `ref` of sharing (see "Guests"), landing on `path` and opening for `validFor` seconds: its
	 * URL and when it stops opening. Rejects while not connected, or before the brain knows its Radius origin.
	 */
	async invite(ref: string, path: string, validFor: number): Promise<{ url: string; expiresAt: number }> {
		const origin = this.#publicOrigin;
		if (this.#socket?.readyState !== WebSocket.OPEN || origin === undefined)
			throw new Error("Radius is not connected; open Nycode through Radius first");
		const response = await this.#post("invites", { ref, path, ttl_seconds: validFor });
		const { token, expires_at } = (await response.json()) as { token: string; expires_at: string };
		return { url: `${origin}/__join#${token}`, expiresAt: Date.parse(expires_at) };
	}

	/** Withdraws every invite to the link `ref` (see "Guests"); rejects unless Radius confirms. */
	async withdrawInvites(ref: string): Promise<void> {
		await this.#post("invites/withdraw", { ref });
	}

	/** Keeps renewing the admissions of `ids` (and no others), starting now (see "Guests"). */
	reportGuests(ids: readonly string[]): void {
		this.#guests = ids;
		this.#renew();
	}

	/** Reports the emails sessions are shared with now if connected, else after the next connect (see "Shares"). */
	reportShares(emails: readonly string[]): void {
		this.#shares = emails;
		this.#reported = false;
		this.#report();
	}

	/** Follows a rename of the server: sent to Radius now if connected, else with the next connect (see "Name"). */
	rename(name: string | undefined): void {
		this.#name = name;
		this.#sendName();
	}

	/** This brain's page in the Radius shell, once known (see `RadiusBrainConfig.shellPage`). */
	get shellPage(): string | undefined {
		return this.#shellPage;
	}

	/**
	 * What a request to this brain's gateway on its own behalf needs (backup, `plugins/backup/radius/radius-remote.ts`): the gateway, this
	 * brain's server ID and a current access token, refreshed as the connection refreshes it. Rejects while not signed in.
	 */
	async syncAccess(): Promise<{ readonly gateway: string; readonly serverId: string; readonly token: string }> {
		const config = await this.#currentConfig();
		return { gateway: config.gateway, serverId: config.serverId, token: config.credential.access };
	}

	/**
	 * The Radius account this brain is signed in as, `<organization ID>/<principal ID>` (Radius's context for the current
	 * credential): a backup belongs to the account that made it (`plugins/backup`). Rejects while not signed in.
	 */
	async account(): Promise<string> {
		const config = await this.#currentConfig();
		const token = config.credential.access;
		let cached = this.#account;
		if (cached?.token !== token) {
			const account = this.#owner(config).then((owner) => `${owner.organization_id}/${owner.id}`);
			cached = { token, account };
			this.#account = cached;
			// A failed ask is asked again next time, not remembered.
			account.catch(() => {
				if (this.#account?.account === account) this.#account = undefined;
			});
		}
		return cached.account;
	}

	close(): void {
		this.#closed = true;
		this.#abort.abort();
		clearTimeout(this.#retryTimer);
		clearInterval(this.#renewTimer);
		clearInterval(this.#congestion);
		this.#socket?.close(1000);
		for (const channel of this.#channels.values()) channel.close();
		this.#channels.clear();
	}

	async #connect(): Promise<void> {
		if (this.#closed) return;
		let config: RadiusBrainConfig;
		let owner: Owner;
		let name: string | undefined;
		try {
			if (!(await readRadiusConfig(this.#directory))) {
				this.#onStatus({ status: "signed_out" });
				this.#retryTimer = setTimeout(() => void this.#connect(), RETRY_MAX_MS);
				return;
			}
			this.#onStatus({ status: "connecting" });
			config = await this.#freshConfig();
			owner = await this.#owner(config);
			name = this.#name;
			if (this.#forwards && !this.#forwards.radiusOrigin && config.publicOrigin)
				this.#forwards.radiusOrigin = config.publicOrigin;
			this.#shellPage ??= config.shellPage && currentShellPage(config.shellPage);
			if (this.#publicOrigin === undefined && config.publicOrigin !== undefined)
				this.#learnOrigin(config.publicOrigin);
		} catch (error) {
			this.#retry(error);
			return;
		}
		if (this.#closed) return;
		this.#config = config;
		const url = new URL(`/v1/servers/${config.serverId}/connect`, config.gateway);
		url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
		if (this.#replace) url.searchParams.set("replace", "1");
		if (name !== undefined) url.searchParams.set("name", name);
		const socket = new WebSocket(url, HOST_SUBPROTOCOLS, {
			headers: { authorization: `Bearer ${config.credential.access}` },
			maxPayload: MAX_MESSAGE_BYTES + DATA_HEADER_BYTES,
			handshakeTimeout: this.#handshakeTimeoutMs,
		});
		socket.binaryType = "nodebuffer";
		this.#socket = socket;
		let failure: unknown;
		// Wall-clock time on purpose: after a sleep the elapsed time includes it, so a stale socket is replaced at once.
		let lastReceived = Date.now();
		let lastPing = 0;
		let heartbeat: NodeJS.Timeout | undefined;
		socket.on("open", () => {
			this.#retryMs = RETRY_INITIAL_MS;
			this.#replace = true;
			this.#flowControl = FLOW_SUBPROTOCOLS.has(socket.protocol);
			this.#channelSockets = socket.protocol === CHANNEL_HOST_SUBPROTOCOL;
			lastReceived = Date.now();
			heartbeat = setInterval(
				() => {
					const now = Date.now();
					// A backward clock step (NTP, manual change) would otherwise stop pings and the timeout until it caught up.
					if (now < Math.max(lastReceived, lastPing)) lastReceived = lastPing = now;
					if (now - lastReceived >= this.#heartbeatTimeoutMs) {
						failure ??= new Error(`no message from Radius for ${Math.round((now - lastReceived) / 1000)} s`);
						socket.terminate();
					} else if (now - Math.max(lastReceived, lastPing) >= this.#heartbeatIdleMs) {
						lastPing = now;
						socket.send(JSON.stringify({ version: PROTOCOL_VERSION, type: "ping" }));
					}
				},
				Math.max(10, Math.min(this.#heartbeatIdleMs, this.#heartbeatTimeoutMs) / 4),
			);
			this.#onStatus({
				status: "connected",
				serverId: config.serverId,
				organizationId: owner.organization_id,
				...(name === undefined ? {} : { name }),
			});
			this.#reported = false;
			this.#report();
			this.#renew();
			// Radius has the name this connect carried; a rename during the handshake is sent now.
			this.#radiusName = name;
			this.#sendName();
		});
		// With this listener `ws` leaves a rejected handshake open; record why and abort it, which closes the socket.
		socket.on("unexpected-response", (_request, response) => {
			let body = "";
			response.on("data", (chunk: Buffer) => {
				body += chunk.toString("utf8");
			});
			response.on("end", () => {
				failure = new Error(`${response.statusCode}: ${body.slice(0, 200)}`);
				socket.terminate();
			});
		});
		socket.on("message", (data: Buffer, isBinary) => {
			lastReceived = Date.now();
			try {
				if (isBinary) this.#onData(data);
				else this.#onControl(socket, owner, parseControl(JSON.parse(data.toString("utf8")) as unknown));
			} catch {
				failure = new Error("Invalid Radius relay message");
				socket.terminate();
			}
		});
		socket.on("error", (error) => {
			failure ??= error;
		});
		socket.on("close", (code, reason) => {
			if (this.#socket === socket) this.#socket = undefined;
			clearInterval(heartbeat);
			clearInterval(this.#congestion);
			this.#congestion = undefined;
			for (const channel of this.#channels.values()) channel.close();
			this.#channels.clear();
			if (!failure && code === REPLACED_CODE && reason.toString("utf8") === REPLACED_REASON) {
				this.#replace = false;
				failure = new Error("another p2 with this server ID took over; waiting for it to disconnect");
			}
			this.#retry(failure ?? new Error(`relay closed (${code}${reason.length ? ` ${reason}` : ""})`));
		});
	}

	#retry(error: unknown): void {
		if (this.#closed) return;
		this.#onStatus({ status: "retrying", error: error instanceof Error ? error.message : String(error) });
		this.#retryTimer = setTimeout(() => void this.#connect(), this.#retryMs);
		this.#retryMs = Math.min(this.#retryMs * 2, RETRY_MAX_MS);
	}

	#report(): void {
		this.#reporting = this.#reporting
			.then(async () => {
				const shares = this.#shares;
				if (shares === undefined || this.#reported || this.#socket?.readyState !== WebSocket.OPEN) return;
				const config = await this.#currentConfig();
				const response = await fetch(new URL(`/v1/servers/${config.serverId}/shares`, config.gateway), {
					method: "PUT",
					headers: { authorization: `Bearer ${config.credential.access}`, "content-type": "application/json" },
					body: JSON.stringify({ emails: shares }),
					signal: AbortSignal.any([this.#abort.signal, AbortSignal.timeout(30_000)]),
				});
				if (!response.ok) throw new Error(`${response.status}: ${(await response.text()).slice(0, 200)}`);
				if (this.#shares === shares) this.#reported = true;
			})
			// The next change or connect reports again.
			.catch((error: unknown) => {
				if (!this.#closed)
					console.warn(`Radius: reporting shares failed (${error instanceof Error ? error.message : error})`);
			});
	}

	/** Renews the reported guests' admissions while connected; a failure waits for the next change, connect or tick. */
	#renew(): void {
		this.#renewing = this.#renewing
			.then(async () => {
				const ids = this.#guests;
				if (ids.length === 0 || this.#socket?.readyState !== WebSocket.OPEN) return;
				await this.#post("admissions", { ids });
			})
			.catch((error: unknown) => {
				if (!this.#closed)
					console.warn(`Radius: renewing guests failed (${error instanceof Error ? error.message : error})`);
			});
	}

	/** POSTs `body` to this server's `path` at the gateway, as the owner; rejects unless it succeeds. */
	async #post(path: string, body: unknown): Promise<Response> {
		const config = await this.#currentConfig();
		const response = await fetch(new URL(`/v1/servers/${config.serverId}/${path}`, config.gateway), {
			method: "POST",
			headers: { authorization: `Bearer ${config.credential.access}`, "content-type": "application/json" },
			body: JSON.stringify(body),
			signal: AbortSignal.any([this.#abort.signal, AbortSignal.timeout(30_000)]),
		});
		if (!response.ok) throw new Error(`${response.status}: ${(await response.text()).slice(0, 200)}`);
		return response;
	}

	#sendName(): void {
		this.#naming = this.#naming
			.then(async () => {
				const name = this.#name;
				if (name === undefined || name === this.#radiusName || this.#socket?.readyState !== WebSocket.OPEN) return;
				const config = await this.#currentConfig();
				const response = await fetch(new URL(`/v1/servers/${config.serverId}/name`, config.gateway), {
					method: "PUT",
					headers: { authorization: `Bearer ${config.credential.access}`, "content-type": "application/json" },
					body: JSON.stringify({ name }),
					signal: AbortSignal.any([this.#abort.signal, AbortSignal.timeout(30_000)]),
				});
				if (!response.ok) throw new Error(`${response.status}: ${(await response.text()).slice(0, 200)}`);
				this.#radiusName = name;
			})
			// The next connect carries the name.
			.catch((error: unknown) => {
				if (!this.#closed)
					console.warn(`Radius: sending the name failed (${error instanceof Error ? error.message : error})`);
			});
	}

	/** radius.json as it is now, its credential refreshed (and saved) when about to expire; undefined while signed out. */
	readonly #credentials = radiusCredentials(() => readRadiusConfig(this.#directory), {
		// Read again: the public origin may have been saved while the refresh ran.
		save: async (current, credential) => {
			const refreshed = { ...((await readRadiusConfig(this.#directory)) ?? current), credential };
			await writeRadiusConfig(this.#directory, refreshed);
			return refreshed;
		},
		signal: this.#abort.signal,
	});

	/** Reads radius.json again for every attempt and refreshes the access token when it is about to expire. */
	async #freshConfig(): Promise<RadiusBrainConfig> {
		const config = await this.#credentials();
		if (!config) throw new Error("Not signed in to Radius; run npm run radius:login");
		return config;
	}

	/** The configuration the connection uses, its credential refreshed when about to expire. */
	async #currentConfig(): Promise<RadiusBrainConfig> {
		const config = this.#config;
		if (config && !radiusCredentialExpiring(config.credential)) return config;
		this.#config = await this.#freshConfig();
		return this.#config;
	}

	/** The principal the credential authenticates: the only principal this brain serves. */
	async #owner(config: RadiusBrainConfig): Promise<Owner> {
		const response = await fetch(new URL("/v1/context", config.gateway), {
			headers: { authorization: `Bearer ${config.credential.access}`, accept: "application/json" },
			signal: AbortSignal.any([this.#abort.signal, AbortSignal.timeout(30_000)]),
		});
		if (!response.ok) throw new Error(`Radius context: ${response.status} ${(await response.text()).slice(0, 200)}`);
		const context = (await response.json()) as {
			actor: { principal_id: string; principal_kind: string };
			organization: { id: string };
		};
		return {
			kind: context.actor.principal_kind,
			id: context.actor.principal_id,
			organization_id: context.organization.id,
		};
	}

	#onControl(socket: WebSocket, owner: Owner, parsed: ParsedControl): void {
		if (parsed.kind === "reject_channel") {
			this.#channels.get(parsed.connectionId)?.close();
			this.#channels.delete(parsed.connectionId);
			this.#sendControl({
				version: PROTOCOL_VERSION,
				type: "connection_close",
				connection_id: parsed.connectionId,
				code: 1008,
			});
			return;
		}
		const message = parsed.message;
		if (message.type === "ping") {
			socket.send(JSON.stringify({ version: PROTOCOL_VERSION, type: "pong" }));
			return;
		}
		if (message.type === "pong") return;
		if (message.type === "connection_close") {
			this.#channels.get(message.connection_id)?.close();
			this.#channels.delete(message.connection_id);
			return;
		}
		if (message.type === "credit") {
			this.#channels.get(message.connection_id)?.credit(message.bytes);
			return;
		}
		admitConnection(this.#host, owner, message);
	}

	/**
	 * Keeps the brain's Radius addresses, in memory and in radius.json: its origin for forward links, and its page in the
	 * shell that framed the request for share links.
	 */
	#remember(origin: string, shellOrigin: string, owner: Owner): void {
		if (this.#publicOrigin !== origin) this.#learnOrigin(origin);
		const shellPage =
			SHELL_ORIGIN.test(shellOrigin) && this.#config
				? `${shellOrigin}/nycode/${encodeURIComponent(owner.organization_id)}/${encodeURIComponent(this.#config.serverId)}`
				: this.#shellPage;
		const newOrigin = this.#forwards !== undefined && this.#forwards.radiusOrigin !== origin;
		if (!newOrigin && shellPage === this.#shellPage) return;
		if (this.#forwards) this.#forwards.radiusOrigin = origin;
		this.#shellPage = shellPage;
		void (async () => {
			const config = await readRadiusConfig(this.#directory);
			if (config && (config.publicOrigin !== origin || config.shellPage !== shellPage))
				await writeRadiusConfig(this.#directory, {
					...config,
					publicOrigin: origin,
					...(shellPage ? { shellPage } : {}),
				});
		})().catch(() => {});
	}

	#learnOrigin(origin: string): void {
		this.#publicOrigin = origin;
		this.#onOrigin(origin);
	}

	/** A short plain-text response the brain makes up itself; well within any flow-control window. */
	#respond(id: string, status: number, text: string): void {
		this.#sendControl({
			version: PROTOCOL_VERSION,
			type: "response",
			connection_id: id,
			status,
			headers: [["content-type", "text/plain; charset=utf-8"]],
		});
		this.#sendData(id, Buffer.from(text), FRAME.binary);
		this.#sendData(id, Buffer.alloc(0), FRAME.end);
	}

	#onData(frame: Buffer): void {
		if (frame.length < DATA_HEADER_BYTES || frame[0] !== PROTOCOL_VERSION) return;
		const hex = frame.subarray(2, DATA_HEADER_BYTES).toString("hex");
		const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
		const type = frame[1] === FRAME.text ? "text" : frame[1] === FRAME.end ? "end" : "binary";
		this.#channels.get(id)?.data(frame.subarray(DATA_HEADER_BYTES), type);
	}

	#openSocket(id: string, head: RequestHead, headers: Record<string, string>, target: Target): void {
		if (this.#channelSockets) openChannelSocket(this.#host, id, head, headers, target);
		else openWebSocketChannel(this.#host, id, head, headers, target);
	}

	#sendControl(message: object): void {
		if (this.#socket?.readyState === WebSocket.OPEN) this.#socket.send(JSON.stringify(message));
	}

	#sendData(id: string, payload: Buffer, type: number): void {
		const socket = this.#socket;
		if (socket?.readyState !== WebSocket.OPEN) return;
		const frame = Buffer.alloc(DATA_HEADER_BYTES + payload.length);
		frame[0] = PROTOCOL_VERSION;
		frame[1] = type;
		Buffer.from(id.replaceAll("-", ""), "hex").copy(frame, 2);
		payload.copy(frame, DATA_HEADER_BYTES);
		socket.send(frame);
		if (!this.#congestion && socket.bufferedAmount > CONGESTION_HIGH_BYTES) this.#congested(socket);
	}

	/** Pauses every loopback source on the host socket until it has drained below CONGESTION_LOW_BYTES. */
	#congested(socket: WebSocket): void {
		for (const channel of this.#channels.values()) channel.congested(true);
		this.#congestion = setInterval(() => {
			if (this.#socket === socket && socket.bufferedAmount > CONGESTION_LOW_BYTES) return;
			clearInterval(this.#congestion);
			this.#congestion = undefined;
			for (const channel of this.#channels.values()) channel.congested(false);
		}, CONGESTION_POLL_MS);
	}
}
