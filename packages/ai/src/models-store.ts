import type { Credential } from "./auth/types.ts";
import type { AnyModel } from "./types.ts";
import { stripTrailingSlashes } from "./utils/text/text.ts";

type NodeCryptoModule = {
	createHash(algorithm: string): {
		update(data: string, encoding: "utf8"): { digest(encoding: "hex"): string };
	};
};

const SHA256_K = new Uint32Array([
	0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
	0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
	0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
	0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
	0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
	0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
	0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
	0xc67178f2,
]);

function rotr(value: number, bits: number): number {
	return (value >>> bits) | (value << (32 - bits));
}

function sha256HexLocal(input: string): string {
	// Feature detection at runtime boundary (`process.getBuiltinModule` on Node >=22.3); kept local so `./models` stays within its 20-file entry budget.
	const getBuiltinModule =
		typeof process === "object" && process !== null && "getBuiltinModule" in process
			? (process as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule
			: undefined;
	const nodeCrypto =
		typeof getBuiltinModule === "function"
			? (getBuiltinModule("node:crypto") as NodeCryptoModule | undefined)
			: undefined;
	if (nodeCrypto?.createHash) {
		return nodeCrypto.createHash("sha256").update(input, "utf8").digest("hex");
	}

	const data = new TextEncoder().encode(input);
	const bitLength = data.length * 8;
	const paddedLength = ((data.length + 9 + 63) >> 6) << 6;
	const buffer = new Uint8Array(paddedLength);
	buffer.set(data);
	buffer[data.length] = 0x80;
	const view = new DataView(buffer.buffer);
	view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000), false);
	view.setUint32(paddedLength - 4, bitLength >>> 0, false);

	let h0 = 0x6a09e667;
	let h1 = 0xbb67ae85;
	let h2 = 0x3c6ef372;
	let h3 = 0xa54ff53a;
	let h4 = 0x510e527f;
	let h5 = 0x9b05688c;
	let h6 = 0x1f83d9ab;
	let h7 = 0x5be0cd19;

	const w = new Uint32Array(64);
	for (let offset = 0; offset < paddedLength; offset += 64) {
		for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4, false);
		for (let i = 16; i < 64; i += 1) {
			const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
			const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
			w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
		}
		let a = h0;
		let b = h1;
		let c = h2;
		let d = h3;
		let e = h4;
		let f = h5;
		let g = h6;
		let h = h7;
		for (let i = 0; i < 64; i += 1) {
			const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
			const ch = (e & f) ^ (~e & g);
			const temp1 = (h + s1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
			const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
			const maj = (a & b) ^ (a & c) ^ (b & c);
			const temp2 = (s0 + maj) >>> 0;
			h = g;
			g = f;
			f = e;
			e = (d + temp1) >>> 0;
			d = c;
			c = b;
			b = a;
			a = (temp1 + temp2) >>> 0;
		}
		h0 = (h0 + a) >>> 0;
		h1 = (h1 + b) >>> 0;
		h2 = (h2 + c) >>> 0;
		h3 = (h3 + d) >>> 0;
		h4 = (h4 + e) >>> 0;
		h5 = (h5 + f) >>> 0;
		h6 = (h6 + g) >>> 0;
		h7 = (h7 + h) >>> 0;
	}

	return [h0, h1, h2, h3, h4, h5, h6, h7].map((word) => word.toString(16).padStart(8, "0")).join("");
}

export interface ModelsStoreIdentityHint {
	/** Provider base URL or gateway origin. */
	readonly baseUrl?: string;
	/** Non-secret account or credential fingerprint (never a raw secret). */
	readonly credentialFingerprint?: string;
}

export type ModelsStoreIdentityInput = string | ModelsStoreIdentityHint;

export function computeModelsStoreIdentityHash(identityHint: ModelsStoreIdentityInput | undefined): string | undefined {
	if (identityHint === undefined) return undefined;
	if (typeof identityHint === "string") {
		const trimmed = identityHint.trim();
		return trimmed ? sha256HexLocal(`v1\0raw\0${trimmed}`) : undefined;
	}
	const normalizedBaseUrl = stripTrailingSlashes((identityHint.baseUrl ?? "").trim());
	const normalizedFingerprint = (identityHint.credentialFingerprint ?? "").trim();
	if (!normalizedBaseUrl && !normalizedFingerprint) {
		return undefined;
	}
	return sha256HexLocal(`v1\0${normalizedBaseUrl}\0${normalizedFingerprint}`);
}

export function createModelsStoreIdentityHint(
	baseUrl: string | undefined,
	credential: Credential | undefined,
): ModelsStoreIdentityHint | undefined {
	let credentialFingerprint: string | undefined;
	let effectiveBaseUrl = baseUrl;
	if (credential?.type === "oauth") {
		const gatewayConfig = (credential as Credential & { gatewayConfig?: { baseUrl?: unknown } }).gatewayConfig;
		if (!effectiveBaseUrl && typeof gatewayConfig?.baseUrl === "string" && gatewayConfig.baseUrl.trim()) {
			effectiveBaseUrl = gatewayConfig.baseUrl;
		}
		const stableParts = [
			credential.accountId ? `acct:${credential.accountId}` : undefined,
			credential.clientId ? `client:${credential.clientId}` : undefined,
			credential.enterpriseUrl ? `ent:${credential.enterpriseUrl}` : undefined,
		].filter((part): part is string => part !== undefined);
		if (stableParts.length > 0) {
			credentialFingerprint = `oauth:${stableParts.join("|")}`;
		} else if (credential.refresh) {
			credentialFingerprint = `oauth-refresh:${sha256HexLocal(credential.refresh).slice(0, 16)}`;
		} else {
			credentialFingerprint = `oauth-access:${sha256HexLocal(credential.access).slice(0, 16)}`;
		}
	} else if (credential?.type === "api_key") {
		const rawKeyMaterial =
			credential.key ??
			(credential.env
				? Object.entries(credential.env)
						.sort(([a], [b]) => a.localeCompare(b))
						.map(([k, v]) => `${k}=${v}`)
						.join("&")
				: "");
		if (rawKeyMaterial) {
			credentialFingerprint = `api-key:${sha256HexLocal(rawKeyMaterial).slice(0, 16)}`;
		}
	}

	const normalizedBaseUrl = (effectiveBaseUrl ? stripTrailingSlashes(effectiveBaseUrl.trim()) : "") || undefined;
	if (!normalizedBaseUrl && !credentialFingerprint) {
		return undefined;
	}
	return {
		...(normalizedBaseUrl ? { baseUrl: normalizedBaseUrl } : {}),
		...(credentialFingerprint ? { credentialFingerprint } : {}),
	};
}

export interface ModelsStoreEntry {
	/** Persisted models of every type. */
	models: readonly AnyModel[];
	/** Unix timestamp from the remote catalog's Last-Modified header. */
	lastModified?: number;
	/** Unix timestamp of the last completed remote check. */
	checkedAt?: number;
	/**
	 * Opaque validator from the remote catalog's ETag header, stored verbatim
	 * (quotes included) and echoed back as If-None-Match.
	 */
	etag?: string;
	/** SHA-256 digest of the `(baseUrl, credentialFingerprint)` identity that produced this catalog. */
	identityHash?: string;
}

export interface ModelsStoreOperationOptions {
	signal?: AbortSignal;
	/** Optional `(baseUrl, credentialFingerprint)` hint; mismatches invalidate stale cached catalogs. */
	identityHint?: ModelsStoreIdentityInput;
}

/** Persistent model catalogs keyed by provider ID. */
export interface ModelsStore {
	read(providerId: string, options?: ModelsStoreOperationOptions): Promise<ModelsStoreEntry | undefined>;
	write(providerId: string, entry: ModelsStoreEntry, options?: ModelsStoreOperationOptions): Promise<void>;
	delete(providerId: string, options?: ModelsStoreOperationOptions): Promise<void>;
}

export class InMemoryModelsStore implements ModelsStore {
	private readonly entries = new Map<string, ModelsStoreEntry>();

	async read(providerId: string, options?: ModelsStoreOperationOptions): Promise<ModelsStoreEntry | undefined> {
		options?.signal?.throwIfAborted();
		const entry = this.entries.get(providerId);
		if (!entry) return undefined;
		if (options?.identityHint !== undefined) {
			const expectedHash = computeModelsStoreIdentityHash(options.identityHint);
			if (expectedHash !== undefined && entry.identityHash !== expectedHash) {
				return undefined;
			}
		}
		return structuredClone(entry);
	}

	async write(providerId: string, entry: ModelsStoreEntry, options?: ModelsStoreOperationOptions): Promise<void> {
		options?.signal?.throwIfAborted();
		const cloned = structuredClone(entry);
		const identityHash = computeModelsStoreIdentityHash(options?.identityHint) ?? cloned.identityHash;
		if (identityHash !== undefined) {
			cloned.identityHash = identityHash;
		}
		this.entries.set(providerId, cloned);
	}

	async delete(providerId: string, options?: ModelsStoreOperationOptions): Promise<void> {
		options?.signal?.throwIfAborted();
		this.entries.delete(providerId);
	}
}
