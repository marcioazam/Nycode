import { EventEmitter } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import tls from "node:tls";
import * as undici from "undici";

export const DEFAULT_HTTP_IDLE_TIMEOUT_MS = 300_000;
// Node's 250ms default can terminate valid connection attempts on high-latency routes.
const DEFAULT_AUTO_SELECT_FAMILY_ATTEMPT_TIMEOUT_MS = 2_000;

export const HTTP_IDLE_TIMEOUT_CHOICES = [
	{ label: "30 sec", timeoutMs: 30_000 },
	{ label: "1 min", timeoutMs: 60_000 },
	{ label: "2 min", timeoutMs: 120_000 },
	{ label: "5 min", timeoutMs: 300_000 },
	{ label: "disabled", timeoutMs: 0 },
] as const;

const originalGlobalFetch = globalThis.fetch;
let installedGlobalFetch: typeof globalThis.fetch | undefined;

export function parseHttpIdleTimeoutMs(value: unknown): number | undefined {
	if (typeof value === "string") {
		const trimmed = value.trim();
		if (trimmed.toLowerCase() === "disabled") {
			return 0;
		}
		if (trimmed.length === 0) {
			return undefined;
		}
		return parseHttpIdleTimeoutMs(Number(trimmed));
	}

	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
		return undefined;
	}
	return Math.floor(value);
}

export function formatHttpIdleTimeoutMs(timeoutMs: number): string {
	const choice = HTTP_IDLE_TIMEOUT_CHOICES.find((item) => item.timeoutMs === timeoutMs);
	if (choice) {
		return choice.label;
	}
	return `${timeoutMs / 1000} sec`;
}

export function applyHttpProxySettings(httpProxy: string | undefined): void {
	const proxy = httpProxy?.trim();
	if (!proxy) return;
	process.env.HTTP_PROXY ??= proxy;
	process.env.HTTPS_PROXY ??= proxy;
}

const ignoreUndiciDispatcherError = (_error: unknown): void => {};

// Undici can emit an internal Client "error" while terminating a mid-stream
// fetch body. The body stream still rejects through reader.read(); this listener
// only prevents EventEmitter's unhandled "error" special case from crashing nycode.
function withUndiciErrorListener<T extends undici.Dispatcher>(dispatcher: T): T {
	if (dispatcher instanceof EventEmitter) {
		EventEmitter.prototype.on.call(dispatcher, "error", ignoreUndiciDispatcherError);
	}
	return dispatcher;
}

function createUndiciClient(origin: string | URL, options: object): undici.Dispatcher {
	return withUndiciErrorListener(new undici.Client(origin, options as undici.Client.Options));
}

function createUndiciOriginDispatcher(origin: string | URL, options: object): undici.Dispatcher {
	const dispatcherOptions = options as undici.Pool.Options;
	if (dispatcherOptions.connections === 1) {
		return createUndiciClient(origin, dispatcherOptions);
	}
	return withUndiciErrorListener(
		new undici.Pool(origin, {
			...dispatcherOptions,
			factory: createUndiciClient,
		}),
	);
}

/**
 * Merge PEM certificates from `NODE_EXTRA_CA_CERTS` (or an explicit path) onto Node's default CA list
 * (`tls.getCACertificates("default")`, which already holds `SSL_CERT_FILE` once applied) so npm `undici` honors custom corporate CAs without dropping public roots.
 */
export function resolveMergedCaCertificates(
	extraCaCertsPath: string | undefined = process.env.NODE_EXTRA_CA_CERTS,
): string[] | undefined {
	const trimmed = extraCaCertsPath?.trim();
	if (!trimmed || !existsSync(trimmed)) return undefined;
	try {
		const raw = readFileSync(trimmed, "utf-8");
		const pemBlocks = raw.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g);
		if (!pemBlocks || pemBlocks.length === 0) return undefined;
		return [...tls.getCACertificates("default"), ...pemBlocks];
	} catch {
		return undefined;
	}
}

const PEM_END = "-----END ";

/**
 * PEM certificates in `pem`, with OpenSSL `TRUSTED CERTIFICATE` blocks reduced to plain certificates
 * (their DER carries trust settings after the certificate, which Node's parser rejects).
 */
export function parseCaBundle(pem: string): string[] {
	const certificates: string[] = [];
	let index = 0;
	// indexOf scanning instead of a lazy regex: linear even on a file with many unterminated blocks.
	while (true) {
		const begin = pem.indexOf("-----BEGIN ", index);
		if (begin < 0) break;
		const labelEnd = pem.indexOf("-----", begin + 11);
		if (labelEnd < 0) break;
		const label = pem.slice(begin + 11, labelEnd);
		const end = pem.indexOf(`${PEM_END}${label}-----`, labelEnd);
		if (end < 0) break;
		const body = pem.slice(labelEnd + 5, end).replace(/\s+/g, "");
		index = end + PEM_END.length + label.length + 5;
		if (label === "CERTIFICATE") certificates.push(toPem(Buffer.from(body, "base64")));
		else if (label === "TRUSTED CERTIFICATE") {
			const der = firstDerElement(Buffer.from(body, "base64"));
			if (der) certificates.push(toPem(der));
		}
	}
	return certificates;
}

/** The leading DER element of `bytes` (the certificate SEQUENCE), or undefined when malformed. */
function firstDerElement(bytes: Buffer): Buffer | undefined {
	if (bytes.length < 2 || bytes[0] !== 0x30) return undefined;
	const first = bytes[1] ?? 0;
	if (first < 0x80) return bytes.subarray(0, 2 + first);
	const lengthBytes = first & 0x7f;
	if (lengthBytes === 0 || lengthBytes > 4 || bytes.length < 2 + lengthBytes) return undefined;
	let length = 0;
	for (let i = 0; i < lengthBytes; i++) length = length * 256 + (bytes[2 + i] ?? 0);
	const total = 2 + lengthBytes + length;
	return total <= bytes.length ? bytes.subarray(0, total) : undefined;
}

function toPem(der: Buffer): string {
	const lines = der.toString("base64").match(/.{1,64}/g) ?? [];
	return `-----BEGIN CERTIFICATE-----\n${lines.join("\n")}\n-----END CERTIFICATE-----\n`;
}

let appliedSslCertFile: string | undefined;

/**
 * Add the certificates of `SSL_CERT_FILE` to Node's default CA list, once per file, so corporate TLS proxies work
 * for fetch and WebSocket alike. Returns how many certificates were added; an unreadable file adds none.
 */
export function applySslCertFile(env: NodeJS.ProcessEnv = process.env): number {
	const file = env.SSL_CERT_FILE?.trim();
	if (!file || file === appliedSslCertFile) return 0;
	let extra: string[];
	try {
		extra = parseCaBundle(readFileSync(file, "utf-8"));
	} catch {
		return 0;
	}
	if (extra.length === 0) return 0;
	tls.setDefaultCACertificates([...tls.getCACertificates("default"), ...extra]);
	appliedSslCertFile = file;
	return extra.length;
}

export function configureHttpDispatcher(timeoutMs: number = DEFAULT_HTTP_IDLE_TIMEOUT_MS): void {
	applySslCertFile();
	const normalizedTimeoutMs = parseHttpIdleTimeoutMs(timeoutMs);
	if (normalizedTimeoutMs === undefined) {
		throw new Error(`Invalid HTTP idle timeout: ${String(timeoutMs)}`);
	}
	const mergedCa = resolveMergedCaCertificates();
	const dispatcher = withUndiciErrorListener(
		new undici.EnvHttpProxyAgent({
			allowH2: false,
			// Keep HTTP origins on CONNECT tunnels as they were before Undici 8.7.
			proxyTunnel: true,
			bodyTimeout: normalizedTimeoutMs,
			connect: {
				autoSelectFamilyAttemptTimeout: DEFAULT_AUTO_SELECT_FAMILY_ATTEMPT_TIMEOUT_MS,
				...(mergedCa ? { ca: mergedCa } : {}),
			},
			headersTimeout: normalizedTimeoutMs,
			clientFactory: createUndiciClient,
			factory: createUndiciOriginDispatcher,
		}),
	);
	undici.setGlobalDispatcher(dispatcher);
	// Keep fetch and the dispatcher on the same undici implementation. Node 26.0's
	// bundled fetch can otherwise consume compressed responses through npm undici's
	// dispatcher without decompressing them, causing response.json() failures.
	// If a caller replaced fetch after module load, preserve that deliberate override.
	const shouldInstallGlobals =
		installedGlobalFetch === undefined
			? globalThis.fetch === originalGlobalFetch
			: globalThis.fetch === installedGlobalFetch;
	if (shouldInstallGlobals) {
		undici.install?.();
		installedGlobalFetch = globalThis.fetch;
	}
}
