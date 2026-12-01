/**
 * Clean-room local Egress Proxy (HTTP/CONNECT + SOCKS5) with domain filtering,
 * anti-SSRF DNS pinning, and Phase 2 selective TLS termination for `injectHosts`.
 *
 * Transport:
 * - Linux: two `0600` Unix Domain Sockets inside a `0700` session runtime dir.
 * - macOS: two `127.0.0.1` ephemeral TCP ports.
 *
 * Security invariants:
 * 1. Upstream TLS connections ALWAYS enforce `rejectUnauthorized: true` + `servername`.
 * 2. Inside a TLS-terminated `CONNECT` tunnel, the inner HTTP `Host` header MUST equal
 *    the `CONNECT` target host (blocks inner-Host smuggling / domain fronting).
 * 3. Plaintext `http://` never receives real secrets unless `allowPlaintextInject: true`.
 * 4. Upstream `3xx` redirects are returned verbatim to the client (never auto-followed).
 */

import type { LookupAddress } from "node:dns";
import { lookup as dnsLookupDefault } from "node:dns/promises";
import * as fs from "node:fs";
import * as http from "node:http";
import * as https from "node:https";
import * as net from "node:net";
import * as tls from "node:tls";
import { matchesDomainPattern, normalizeDomain, type SandboxNetworkConfig } from "./config.ts";
import { MAX_SIGV4_BODY_BYTES, type PhantomCredentialStore } from "./credentials.ts";
import type { EphemeralTlsCa } from "./tls-ca.ts";

export interface SandboxViolation {
	timestamp: number;
	kind: "domain-denied" | "ip-denied" | "ssrf-blocked" | "host-mismatch" | "plaintext-secret" | "sigv4-limit";
	host: string;
	port: number;
	reason: string;
}

export type EgressProxyTransport =
	| { kind: "uds"; httpSocketPath: string; socksSocketPath: string }
	| { kind: "tcp"; host?: string; httpPort?: number; socksPort?: number };

export type EgressProxyEndpoint =
	| { kind: "uds"; httpSocketPath: string; socksSocketPath: string }
	| { kind: "tcp"; host: string; httpPort: number; socksPort: number };

export interface EgressProxyOptions {
	network: SandboxNetworkConfig;
	credentials?: PhantomCredentialStore;
	tlsCa?: EphemeralTlsCa;
	allowPlaintextInject?: boolean;
	transport: EgressProxyTransport;
	onViolation?: (violation: SandboxViolation) => void;
	/** Explicit CA bundle for upstream TLS verification (for loopback tests; `rejectUnauthorized` stays `true`). */
	upstreamCaPem?: string | string[];
	/** Optional DNS resolver override for deterministic tests. */
	dnsLookup?: (host: string) => Promise<LookupAddress[]>;
}

const MAX_BUFFERED_BODY = MAX_SIGV4_BODY_BYTES + 1024;

function embeddedIpv4(addr: string): string | null {
	const dotted = /^(?:::ffff:|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/.exec(addr);
	if (dotted) return dotted[1];
	const hex = /^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(addr);
	if (!hex) return null;
	const hi = Number.parseInt(hex[1], 16);
	const lo = Number.parseInt(hex[2], 16);
	return `${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`;
}

export function isLoopbackAddress(ip: string): boolean {
	const addr = ip
		.toLowerCase()
		.replace(/^\[|\]$/g, "")
		.split("%")[0];
	if (addr === "::1") return true;
	const embedded = embeddedIpv4(addr);
	if (embedded) return isLoopbackAddress(embedded);
	const parts = addr.split(".").map(Number);
	return parts.length === 4 && parts[0] === 127 && parts.every((p) => !Number.isNaN(p) && p >= 0 && p <= 255);
}

export function isPrivateAddress(ip: string): boolean {
	const addr = ip
		.toLowerCase()
		.replace(/^\[|\]$/g, "")
		.split("%")[0];
	if (addr.includes(":")) {
		const embedded = embeddedIpv4(addr);
		if (embedded) return isPrivateAddress(embedded);
		if (addr === "::1" || addr === "::") return true;
		if (/^fe[89ab]/.test(addr)) return true;
		if (/^fe[cdef]/.test(addr)) return true;
		if (addr.startsWith("ff")) return true;
		return /^f[cd]/.test(addr);
	}
	const parts = addr.split(".").map(Number);
	if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return true;
	const [a, b, c] = parts;
	if (a === 0 || a === 10 || a === 127) return true;
	if (a === 169 && b === 254) return true;
	if (a === 172 && b >= 16 && b <= 31) return true;
	if (a === 192 && b === 168) return true;
	if (a === 192 && b === 0 && c === 0) return true;
	if (a === 198 && (b === 18 || b === 19)) return true;
	if (a >= 224) return true;
	return a === 100 && b >= 64 && b <= 127;
}

export function pinnedLookup(addresses: LookupAddress[]): net.LookupFunction {
	return (_hostname, options, callback) => {
		const cb = (typeof options === "function" ? options : callback) as (
			err: Error | null,
			address: unknown,
			family?: number,
		) => void;
		if (typeof options !== "function" && options.all) return cb(null, addresses);
		const [first] = addresses;
		cb(null, first.address, first.family);
	};
}

export type DomainAccessResult =
	| { kind: "allowed" }
	| { kind: "denied"; violationKind: "domain-denied" | "ip-denied"; reason: string };

/** Domain filter with strict precedence: `deniedDomains > allowedDomains`, raw IP check. */
export function evaluateDomainAccess(host: string, network: SandboxNetworkConfig): DomainAccessResult {
	const normalized = normalizeDomain(host);
	if (!normalized) {
		return { kind: "denied", violationKind: "domain-denied", reason: "Empty destination host" };
	}

	if (network.deniedDomains.some((p) => matchesDomainPattern(normalized, p))) {
		return { kind: "denied", violationKind: "domain-denied", reason: `Host "${normalized}" matched deniedDomains` };
	}

	if (net.isIP(normalized) !== 0) {
		if (network.allowedDomains.some((p) => matchesDomainPattern(normalized, p))) {
			return { kind: "allowed" };
		}
		if (network.allowLocalBinding && isLoopbackAddress(normalized)) {
			return { kind: "allowed" };
		}
		return { kind: "denied", violationKind: "ip-denied", reason: `Raw IP target "${normalized}" is not allowlisted` };
	}

	if (network.allowedDomains.length > 0 || network.strictAllowlist) {
		if (network.allowedDomains.some((p) => matchesDomainPattern(normalized, p))) {
			return { kind: "allowed" };
		}
		if (network.allowLocalBinding && normalized === "localhost") {
			return { kind: "allowed" };
		}
		return {
			kind: "denied",
			violationKind: "domain-denied",
			reason: `Host "${normalized}" is not in allowedDomains`,
		};
	}

	return { kind: "allowed" };
}

function parseAuthority(authority: string): { host: string; port: number } | undefined {
	const trimmed = authority.trim();
	if (!trimmed) return undefined;
	if (trimmed.startsWith("[")) {
		const closeIdx = trimmed.indexOf("]");
		if (closeIdx < 0) return undefined;
		const host = trimmed.slice(1, closeIdx);
		const portStr = trimmed.slice(closeIdx + 1).replace(/^:/, "");
		const port = portStr ? Number.parseInt(portStr, 10) : 443;
		if (!Number.isInteger(port) || port < 1 || port > 65535) return undefined;
		return { host, port };
	}
	const colonIdx = trimmed.lastIndexOf(":");
	if (colonIdx < 0) return { host: trimmed, port: 443 };
	const host = trimmed.slice(0, colonIdx);
	const port = Number.parseInt(trimmed.slice(colonIdx + 1), 10);
	if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return undefined;
	return { host, port };
}

function parseHostHeader(hostHeader: string | undefined): string | undefined {
	if (!hostHeader) return undefined;
	const trimmed = hostHeader.trim();
	if (!trimmed) return undefined;
	if (trimmed.startsWith("[")) {
		const closeIdx = trimmed.indexOf("]");
		return closeIdx > 0 ? normalizeDomain(trimmed.slice(1, closeIdx)) : undefined;
	}
	const colonIdx = trimmed.lastIndexOf(":");
	return normalizeDomain(colonIdx > 0 ? trimmed.slice(0, colonIdx) : trimmed);
}

function readRequestBody(req: http.IncomingMessage, maxBytes: number): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		let total = 0;
		let overflowed = false;
		req.on("data", (chunk: Buffer) => {
			total += chunk.length;
			if (total > maxBytes) {
				overflowed = true;
				return;
			}
			chunks.push(chunk);
		});
		req.on("end", () => {
			if (overflowed) {
				// Return oversized marker buffer so caller reports sigv4-limit cleanly.
				resolve(Buffer.alloc(maxBytes + 1));
				return;
			}
			resolve(Buffer.concat(chunks));
		});
		req.on("error", reject);
	});
}

function stripProxyHeaders(headers: http.IncomingHttpHeaders): Record<string, string | string[] | undefined> {
	const out: Record<string, string | string[] | undefined> = {};
	for (const [k, v] of Object.entries(headers)) {
		const lower = k.toLowerCase();
		if (lower === "proxy-connection" || lower === "proxy-authorization") continue;
		out[k] = v;
	}
	return out;
}

interface MitmTunnelContext {
	connectHost: string;
	connectPort: number;
	lookup: net.LookupFunction;
}

export class EgressProxy {
	private readonly options: EgressProxyOptions;
	private readonly httpServer: http.Server;
	private readonly mitmHttpServer: http.Server;
	private readonly socksServer: net.Server;
	private readonly sockets = new Set<net.Socket>();
	private readonly mitmContexts = new WeakMap<net.Socket, MitmTunnelContext>();
	private endpoint: EgressProxyEndpoint | undefined;

	constructor(options: EgressProxyOptions) {
		this.options = options;
		this.httpServer = http.createServer((req, res) => {
			void this.handleHttpRequest(req, res);
		});
		this.httpServer.on("connect", (req, clientSocket, head) => {
			void this.handleConnect(req, clientSocket as net.Socket, head);
		});
		this.httpServer.on("connection", (sock) => this.trackSocket(sock));

		this.mitmHttpServer = http.createServer((req, res) => {
			void this.handleMitmRequest(req, res);
		});

		this.socksServer = net.createServer((sock) => {
			this.trackSocket(sock);
			this.handleSocksConnection(sock);
		});
	}

	private trackSocket(sock: net.Socket): void {
		this.sockets.add(sock);
		sock.once("close", () => this.sockets.delete(sock));
	}

	private recordViolation(kind: SandboxViolation["kind"], host: string, port: number, reason: string): void {
		this.options.onViolation?.({
			timestamp: Date.now(),
			kind,
			host,
			port,
			reason,
		});
	}

	private async resolveAndPin(
		host: string,
		port: number,
	): Promise<{ kind: "ok"; lookup: net.LookupFunction } | { kind: "blocked"; reason: string }> {
		const clean = normalizeDomain(host);
		const ipFamily = net.isIP(clean);
		let addresses: LookupAddress[];
		if (ipFamily !== 0) {
			addresses = [{ address: clean, family: ipFamily }];
		} else {
			try {
				addresses = this.options.dnsLookup
					? await this.options.dnsLookup(clean)
					: await dnsLookupDefault(clean, { all: true, verbatim: true });
			} catch (err) {
				return {
					kind: "blocked",
					reason: `DNS resolution failed for "${clean}": ${err instanceof Error ? err.message : String(err)}`,
				};
			}
		}
		if (addresses.length === 0) {
			return { kind: "blocked", reason: `Host "${clean}" resolved to no addresses` };
		}
		for (const { address } of addresses) {
			if (isLoopbackAddress(address)) {
				if (!this.options.network.allowLocalBinding) {
					const reason = `Refused loopback target "${clean}" (${address}) with allowLocalBinding=false`;
					this.recordViolation("ssrf-blocked", clean, port, reason);
					return { kind: "blocked", reason };
				}
				continue;
			}
			if (isPrivateAddress(address)) {
				const reason = `Refused private/internal address for "${clean}" (${address})`;
				this.recordViolation("ssrf-blocked", clean, port, reason);
				return { kind: "blocked", reason };
			}
		}
		return { kind: "ok", lookup: pinnedLookup(addresses) };
	}

	private async forwardToUpstream(params: {
		req: http.IncomingMessage;
		res: http.ServerResponse;
		host: string;
		port: number;
		protocol: "http:" | "https:";
		reqPath: string;
		lookup: net.LookupFunction;
	}): Promise<void> {
		const { req, res, host, port, protocol, reqPath, lookup } = params;
		const body = await readRequestBody(req, MAX_BUFFERED_BODY);
		const rawHeaders = stripProxyHeaders(req.headers);

		let outHeaders: Record<string, string | string[] | undefined> = rawHeaders;
		let outPath = reqPath;
		if (this.options.credentials) {
			const rewritten = this.options.credentials.rewriteOutboundRequest({
				host,
				protocol,
				method: req.method ?? "GET",
				path: reqPath,
				headers: rawHeaders,
				body,
				allowPlaintextInject: this.options.allowPlaintextInject ?? false,
			});
			if (rewritten.blockedReason) {
				this.recordViolation(
					rewritten.violationKind ?? (protocol === "http:" ? "plaintext-secret" : "sigv4-limit"),
					host,
					port,
					rewritten.blockedReason,
				);
				res.writeHead(403, { "X-Nycode-Sandbox": "blocked-credential" });
				res.end(rewritten.blockedReason);
				return;
			}
			outHeaders = rewritten.headers;
			outPath = rewritten.path;
		}

		// Security invariant 1: upstream TLS ALWAYS verifies certificate with servername + pinned DNS.
		const upstreamReq =
			protocol === "https:"
				? https.request({
						hostname: host,
						port,
						path: outPath,
						method: req.method ?? "GET",
						headers: outHeaders,
						lookup,
						...(net.isIP(host) === 0 ? { servername: host } : {}),
						rejectUnauthorized: true,
						...(this.options.upstreamCaPem ? { ca: this.options.upstreamCaPem } : {}),
					})
				: http.request({
						hostname: host,
						port,
						path: outPath,
						method: req.method ?? "GET",
						headers: outHeaders,
						lookup,
					});

		upstreamReq.on("response", (upstreamRes) => {
			// Security invariant 4: return redirects raw without following.
			res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
			upstreamRes.pipe(res);
		});
		upstreamReq.on("error", (err) => {
			if (!res.headersSent) {
				res.writeHead(502, {
					"X-Nycode-Sandbox": protocol === "https:" ? "upstream-tls-error" : "upstream-error",
				});
				res.end(`Upstream error: ${err.message}`);
			} else {
				res.destroy();
			}
		});
		if (body.length > 0) upstreamReq.end(body);
		else upstreamReq.end();
	}

	private async handleHttpRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
		let target: URL;
		try {
			const rawUrl = req.url ?? "";
			target =
				rawUrl.startsWith("http://") || rawUrl.startsWith("https://")
					? new URL(rawUrl)
					: new URL(rawUrl, `http://${req.headers.host ?? ""}`);
		} catch {
			res.writeHead(400, { "X-Nycode-Sandbox": "bad-request" });
			res.end("Invalid proxy request URL");
			return;
		}

		const host = normalizeDomain(target.hostname);
		const port = target.port ? Number.parseInt(target.port, 10) : target.protocol === "https:" ? 443 : 80;
		const access = evaluateDomainAccess(host, this.options.network);
		if (access.kind === "denied") {
			this.recordViolation(access.violationKind, host, port, access.reason);
			res.writeHead(403, { "X-Nycode-Sandbox": "blocked-domain" });
			res.end(access.reason);
			return;
		}

		const resolved = await this.resolveAndPin(host, port);
		if (resolved.kind === "blocked") {
			res.writeHead(403, { "X-Nycode-Sandbox": "blocked-ssrf" });
			res.end(resolved.reason);
			return;
		}

		await this.forwardToUpstream({
			req,
			res,
			host,
			port,
			protocol: target.protocol === "https:" ? "https:" : "http:",
			reqPath: `${target.pathname}${target.search}`,
			lookup: resolved.lookup,
		});
	}

	private shouldTerminateTls(host: string): boolean {
		return (
			this.options.network.tlsTerminate?.enabled === true &&
			this.options.tlsCa !== undefined &&
			this.options.credentials !== undefined &&
			this.options.credentials.hasInjectHost(host)
		);
	}

	private async handleConnect(req: http.IncomingMessage, clientSocket: net.Socket, head: Buffer): Promise<void> {
		clientSocket.on("error", () => {});
		const parsed = parseAuthority(req.url ?? "");
		if (!parsed) {
			clientSocket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
			return;
		}
		const { host, port } = parsed;
		const normalizedHost = normalizeDomain(host);
		const access = evaluateDomainAccess(normalizedHost, this.options.network);
		if (access.kind === "denied") {
			this.recordViolation(access.violationKind, normalizedHost, port, access.reason);
			clientSocket.end(
				`HTTP/1.1 403 Forbidden\r\nX-Nycode-Sandbox: blocked-domain\r\nConnection: close\r\n\r\n${access.reason}`,
			);
			return;
		}

		const resolved = await this.resolveAndPin(normalizedHost, port);
		if (resolved.kind === "blocked") {
			clientSocket.end(
				`HTTP/1.1 403 Forbidden\r\nX-Nycode-Sandbox: blocked-ssrf\r\nConnection: close\r\n\r\n${resolved.reason}`,
			);
			return;
		}

		if (this.shouldTerminateTls(normalizedHost) && this.options.tlsCa) {
			const tlsCa = this.options.tlsCa;
			clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
			if (head.length > 0) clientSocket.unshift(head);
			const tlsSocket = new tls.TLSSocket(clientSocket, {
				isServer: true,
				secureContext: tlsCa.getSecureContextForHost(normalizedHost),
				SNICallback: (servername, cb) => {
					const sniHost = servername ? normalizeDomain(servername) : normalizedHost;
					if (sniHost !== normalizedHost) {
						this.recordViolation(
							"host-mismatch",
							normalizedHost,
							port,
							`TLS SNI "${sniHost}" does not match CONNECT host "${normalizedHost}"`,
						);
						cb(new Error("SNI host mismatch"));
						return;
					}
					cb(null, tlsCa.getSecureContextForHost(normalizedHost));
				},
			});
			tlsSocket.on("error", () => {});
			this.mitmContexts.set(tlsSocket, {
				connectHost: normalizedHost,
				connectPort: port,
				lookup: resolved.lookup,
			});
			this.mitmHttpServer.emit("connection", tlsSocket);
			return;
		}

		// Blind TCP pass-through for non-injectHosts
		const upstream = net.connect({ host: normalizedHost, port, lookup: resolved.lookup });
		this.trackSocket(upstream);
		upstream.once("connect", () => {
			clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
			if (head.length > 0) upstream.write(head);
			upstream.pipe(clientSocket);
			clientSocket.pipe(upstream);
		});
		upstream.on("error", () => {
			if (!clientSocket.destroyed) {
				clientSocket.end("HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n");
			}
		});
		clientSocket.on("close", () => upstream.destroy());
		upstream.on("close", () => clientSocket.destroy());
	}

	private async handleMitmRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
		const ctx = this.mitmContexts.get(req.socket);
		if (!ctx) {
			res.writeHead(500);
			res.end("Missing tunnel context");
			return;
		}

		// Security invariant 2: inner HTTP Host MUST match the CONNECT host.
		const innerHost = parseHostHeader(req.headers.host);
		if (!innerHost || innerHost !== ctx.connectHost) {
			const reason = `Inner Host header "${req.headers.host ?? ""}" does not match CONNECT host "${ctx.connectHost}"`;
			this.recordViolation("host-mismatch", ctx.connectHost, ctx.connectPort, reason);
			res.writeHead(403, { "X-Nycode-Sandbox": "host-mismatch" });
			res.end(reason);
			return;
		}

		await this.forwardToUpstream({
			req,
			res,
			host: ctx.connectHost,
			port: ctx.connectPort,
			protocol: "https:",
			reqPath: req.url ?? "/",
			lookup: ctx.lookup,
		});
	}

	private handleSocksConnection(sock: net.Socket): void {
		sock.on("error", () => {});
		let stage: "greeting" | "request" | "tunnel" = "greeting";
		let buf = Buffer.alloc(0);

		const failSocks = (rep: number) => {
			sock.end(Buffer.from([0x05, rep, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
		};

		const onData = (chunk: Buffer) => {
			if (stage === "tunnel") return;
			buf = Buffer.concat([buf, chunk]);

			if (stage === "greeting") {
				if (buf.length < 2) return;
				const ver = buf[0];
				const nmethods = buf[1];
				if (ver !== 0x05) {
					sock.destroy();
					return;
				}
				if (buf.length < 2 + nmethods) return;
				buf = buf.subarray(2 + nmethods);
				stage = "request";
				sock.write(Buffer.from([0x05, 0x00]));
				if (buf.length === 0) return;
			}

			if (stage === "request") {
				if (buf.length < 4) return;
				const ver = buf[0];
				const cmd = buf[1];
				const atyp = buf[3];
				if (ver !== 0x05) {
					sock.destroy();
					return;
				}
				if (cmd !== 0x01) {
					failSocks(0x07);
					return;
				}

				let host: string;
				let headerEnd: number;
				if (atyp === 0x01) {
					headerEnd = 4 + 4 + 2;
					if (buf.length < headerEnd) return;
					host = `${buf[4]}.${buf[5]}.${buf[6]}.${buf[7]}`;
				} else if (atyp === 0x03) {
					if (buf.length < 5) return;
					const len = buf[4];
					headerEnd = 5 + len + 2;
					if (buf.length < headerEnd) return;
					host = buf.subarray(5, 5 + len).toString("ascii");
				} else if (atyp === 0x04) {
					headerEnd = 4 + 16 + 2;
					if (buf.length < headerEnd) return;
					const groups: string[] = [];
					for (let i = 0; i < 16; i += 2) {
						groups.push(buf.readUInt16BE(4 + i).toString(16));
					}
					host = groups.join(":");
				} else {
					failSocks(0x08);
					return;
				}

				const port = buf.readUInt16BE(headerEnd - 2);
				const remainder = buf.subarray(headerEnd);
				stage = "tunnel";
				sock.off("data", onData);

				void this.connectSocksUpstream(sock, host, port, remainder, failSocks);
			}
		};

		sock.on("data", onData);
	}

	private async connectSocksUpstream(
		sock: net.Socket,
		host: string,
		port: number,
		remainder: Buffer,
		failSocks: (rep: number) => void,
	): Promise<void> {
		const normalized = normalizeDomain(host);
		const access = evaluateDomainAccess(normalized, this.options.network);
		if (access.kind === "denied") {
			this.recordViolation(access.violationKind, normalized, port, access.reason);
			failSocks(0x02);
			return;
		}
		const resolved = await this.resolveAndPin(normalized, port);
		if (resolved.kind === "blocked") {
			failSocks(0x02);
			return;
		}

		const upstream = net.connect({ host: normalized, port, lookup: resolved.lookup });
		this.trackSocket(upstream);
		upstream.once("connect", () => {
			sock.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
			if (remainder.length > 0) upstream.write(remainder);
			upstream.pipe(sock);
			sock.pipe(upstream);
		});
		upstream.on("error", () => {
			if (!sock.destroyed) failSocks(0x05);
		});
		sock.on("close", () => upstream.destroy());
		upstream.on("close", () => sock.destroy());
	}

	private listenOnSocket(server: net.Server, socketPath: string): Promise<void> {
		fs.rmSync(socketPath, { force: true });
		return new Promise((resolve, reject) => {
			server.once("error", reject);
			server.listen(socketPath, () => {
				server.off("error", reject);
				fs.chmodSync(socketPath, 0o600);
				resolve();
			});
		});
	}

	private listenOnTcp(server: net.Server, port: number, host: string): Promise<number> {
		return new Promise((resolve, reject) => {
			server.once("error", reject);
			server.listen(port, host, () => {
				server.off("error", reject);
				const addr = server.address();
				resolve(typeof addr === "object" && addr ? addr.port : 0);
			});
		});
	}

	async start(): Promise<EgressProxyEndpoint> {
		if (this.endpoint) return this.endpoint;

		if (this.options.transport.kind === "uds") {
			const { httpSocketPath, socksSocketPath } = this.options.transport;
			await this.listenOnSocket(this.httpServer, httpSocketPath);
			await this.listenOnSocket(this.socksServer, socksSocketPath);
			this.endpoint = { kind: "uds", httpSocketPath, socksSocketPath };
			return this.endpoint;
		}

		const host = this.options.transport.host ?? "127.0.0.1";
		const httpPort = await this.listenOnTcp(this.httpServer, this.options.transport.httpPort ?? 0, host);
		const socksPort = await this.listenOnTcp(this.socksServer, this.options.transport.socksPort ?? 0, host);
		this.endpoint = { kind: "tcp", host, httpPort, socksPort };
		return this.endpoint;
	}

	getEndpoint(): EgressProxyEndpoint | undefined {
		return this.endpoint;
	}

	async close(): Promise<void> {
		for (const sock of this.sockets) sock.destroy();
		this.sockets.clear();
		await Promise.all([
			new Promise<void>((resolve) =>
				this.httpServer.listening ? this.httpServer.close(() => resolve()) : resolve(),
			),
			new Promise<void>((resolve) =>
				this.socksServer.listening ? this.socksServer.close(() => resolve()) : resolve(),
			),
		]);
		if (this.endpoint?.kind === "uds") {
			fs.rmSync(this.endpoint.httpSocketPath, { force: true });
			fs.rmSync(this.endpoint.socksSocketPath, { force: true });
		}
		this.endpoint = undefined;
	}
}
