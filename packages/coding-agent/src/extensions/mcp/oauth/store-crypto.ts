/**
 * Optional AES-256-GCM at-rest encryption envelope for `mcp-auth.json`.
 *
 * When `NYCODE_MCP_AUTH_KEY` (or an explicit `encryptionKey`) is supplied, credentials are sealed
 * with AES-256-GCM (12-byte random IV, 16-byte authentication tag, and AAD bound to the store path
 * or scope). When unset, plaintext storage remains backward-compatible. Decryption fails closed on
 * any GCM tag, IV, ciphertext, or AAD mismatch.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export type AuthStorePayload =
	| { readonly kind: "plaintext"; readonly entries: Record<string, unknown> }
	| {
			readonly kind: "aes-256-gcm";
			readonly ivBase64: string;
			readonly tagBase64: string;
			readonly ciphertextBase64: string;
	  };

export interface AuthStoreCryptoOptions {
	/** Explicit encryption key material; overrides `NYCODE_MCP_AUTH_KEY`. */
	readonly encryptionKey?: string | Buffer;
	/** Additional Authenticated Data bound to the store path or scope. */
	readonly aad?: string;
}

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const DEFAULT_AAD = "nycode:mcp-auth:v1";

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Derive a 32-byte AES-256 key from raw bytes, 64-char hex, or an arbitrary passphrase. */
function deriveAes256Key(keyMaterial: string | Buffer): Buffer {
	if (Buffer.isBuffer(keyMaterial)) {
		if (keyMaterial.byteLength === 32) return keyMaterial;
		return createHash("sha256").update(keyMaterial).digest();
	}
	if (/^[0-9a-fA-F]{64}$/.test(keyMaterial)) {
		return Buffer.from(keyMaterial, "hex");
	}
	return createHash("sha256").update(keyMaterial, "utf8").digest();
}

function resolveKeyMaterial(explicit?: string | Buffer): string | Buffer | undefined {
	if (explicit !== undefined) {
		if (Buffer.isBuffer(explicit)) return explicit.byteLength > 0 ? explicit : undefined;
		return explicit.length > 0 ? explicit : undefined;
	}
	const fromEnv = process.env.NYCODE_MCP_AUTH_KEY;
	return fromEnv && fromEnv.length > 0 ? fromEnv : undefined;
}

/** Encrypt credential entries into an `aes-256-gcm` envelope bound to `aad`. */
export function encryptAuthStore(
	entries: Record<string, unknown>,
	keyMaterial: string | Buffer,
	aad: string = DEFAULT_AAD,
): Extract<AuthStorePayload, { readonly kind: "aes-256-gcm" }> {
	const key = deriveAes256Key(keyMaterial);
	const iv = randomBytes(IV_BYTES);
	const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
	cipher.setAAD(Buffer.from(aad, "utf8"));
	const plaintext = Buffer.from(JSON.stringify(entries), "utf8");
	const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
	const tag = cipher.getAuthTag();
	return {
		kind: "aes-256-gcm",
		ivBase64: iv.toString("base64"),
		tagBase64: tag.toString("base64"),
		ciphertextBase64: ciphertext.toString("base64"),
	};
}

/** Decrypt an `aes-256-gcm` envelope; fails closed on tag, IV, ciphertext, or AAD tampering. */
export function decryptAuthStore(
	payload: Extract<AuthStorePayload, { readonly kind: "aes-256-gcm" }>,
	keyMaterial: string | Buffer,
	aad: string = DEFAULT_AAD,
): Record<string, unknown> {
	const iv = Buffer.from(payload.ivBase64, "base64");
	const tag = Buffer.from(payload.tagBase64, "base64");
	const ciphertext = Buffer.from(payload.ciphertextBase64, "base64");
	if (iv.byteLength !== IV_BYTES) {
		throw new Error("Invalid encrypted MCP auth store: malformed IV length");
	}
	if (tag.byteLength !== TAG_BYTES) {
		throw new Error("Invalid encrypted MCP auth store: malformed GCM authentication tag length");
	}
	const key = deriveAes256Key(keyMaterial);
	const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
	decipher.setAAD(Buffer.from(aad, "utf8"));
	decipher.setAuthTag(tag);
	const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
	const parsed: unknown = JSON.parse(plaintext);
	if (!isRecord(parsed)) {
		throw new Error("Invalid encrypted MCP auth store: decrypted payload is not an object");
	}
	return parsed;
}

function isEncryptedEnvelope(
	value: Record<string, unknown>,
): value is Extract<AuthStorePayload, { readonly kind: "aes-256-gcm" }> {
	return (
		value.kind === "aes-256-gcm" &&
		typeof value.ivBase64 === "string" &&
		typeof value.tagBase64 === "string" &&
		typeof value.ciphertextBase64 === "string"
	);
}

/**
 * Serialize MCP auth store entries. Uses an `aes-256-gcm` envelope when an encryption key is
 * configured; otherwise writes backward-compatible plaintext JSON.
 */
export function serializeAuthStore(entries: Record<string, unknown>, options: AuthStoreCryptoOptions = {}): string {
	const key = resolveKeyMaterial(options.encryptionKey);
	if (!key) {
		return `${JSON.stringify(entries, null, 2)}\n`;
	}
	const envelope = encryptAuthStore(entries, key, options.aad ?? DEFAULT_AAD);
	return `${JSON.stringify(envelope, null, 2)}\n`;
}

/**
 * Deserialize MCP auth store content. Supports legacy plaintext objects, `{ kind: "plaintext" }`
 * envelopes, and `{ kind: "aes-256-gcm" }` envelopes (failing closed when the key is missing or
 * authentication fails).
 */
export function deserializeAuthStore(
	raw: string | undefined,
	options: AuthStoreCryptoOptions = {},
): Record<string, unknown> {
	if (!raw?.trim()) return {};
	const parsed: unknown = JSON.parse(raw);
	if (!isRecord(parsed)) return {};

	if (parsed.kind === "aes-256-gcm") {
		if (!isEncryptedEnvelope(parsed)) {
			throw new Error("Invalid encrypted MCP auth store envelope");
		}
		const key = resolveKeyMaterial(options.encryptionKey);
		if (!key) {
			throw new Error("MCP auth store is encrypted; set NYCODE_MCP_AUTH_KEY or sign in again with /mcp");
		}
		return decryptAuthStore(parsed, key, options.aad ?? DEFAULT_AAD);
	}

	if (parsed.kind === "plaintext" && isRecord(parsed.entries)) {
		return parsed.entries;
	}

	return parsed;
}
