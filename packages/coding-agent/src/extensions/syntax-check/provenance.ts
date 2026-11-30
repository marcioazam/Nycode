import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export interface GrammarSidecar {
	readonly npmPackage: string;
	readonly version: string;
	readonly sha256: string;
}

export interface GrammarLockEntry {
	readonly npmPackage: string;
	readonly version: string;
	readonly sha256: string;
}

export type GrammarLockManifest = Readonly<Record<string, GrammarLockEntry>>;

export type GrammarProvenanceResult =
	| { readonly kind: "verified"; readonly sha256: string; readonly sidecar: GrammarSidecar }
	| {
			readonly kind: "rejected";
			readonly reason:
				| "missing_wasm"
				| "missing_sidecar"
				| "invalid_sidecar"
				| "missing_lock_entry"
				| "sha256_mismatch"
				| "metadata_mismatch";
			readonly message: string;
	  };

const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;

export async function computeFileSha256(filePath: string): Promise<string> {
	const data = await fs.readFile(filePath);
	return createHash("sha256").update(data).digest("hex");
}

function parseGrammarSidecar(raw: unknown): GrammarSidecar | undefined {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
	const obj = raw as Record<string, unknown>;
	if (typeof obj.npmPackage !== "string" || obj.npmPackage.trim() === "") return undefined;
	if (typeof obj.version !== "string" || obj.version.trim() === "") return undefined;
	if (typeof obj.sha256 !== "string" || !SHA256_HEX_RE.test(obj.sha256)) return undefined;
	return {
		npmPackage: obj.npmPackage,
		version: obj.version,
		sha256: obj.sha256.toLowerCase(),
	};
}

/**
 * Verify a tree-sitter `.wasm` grammar against its `.wasm.json` sidecar and optional lock manifest.
 * Fails closed on missing files, malformed sidecar, missing lock entry, SHA-256 mismatch, or metadata mismatch.
 */
export async function verifyGrammarProvenance(
	wasmPath: string,
	lockManifest?: GrammarLockManifest,
): Promise<GrammarProvenanceResult> {
	let actualSha256: string;
	try {
		actualSha256 = (await computeFileSha256(wasmPath)).toLowerCase();
	} catch {
		return {
			kind: "rejected",
			reason: "missing_wasm",
			message: `Grammar WASM file not readable: ${wasmPath}`,
		};
	}

	const sidecarPath = `${wasmPath}.json`;
	let sidecarRaw: string;
	try {
		sidecarRaw = await fs.readFile(sidecarPath, "utf8");
	} catch {
		return {
			kind: "rejected",
			reason: "missing_sidecar",
			message: `Missing grammar provenance sidecar: ${sidecarPath}`,
		};
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(sidecarRaw) as unknown;
	} catch {
		return {
			kind: "rejected",
			reason: "invalid_sidecar",
			message: `Malformed JSON in grammar sidecar: ${sidecarPath}`,
		};
	}

	const sidecar = parseGrammarSidecar(parsed);
	if (!sidecar) {
		return {
			kind: "rejected",
			reason: "invalid_sidecar",
			message: `Invalid grammar sidecar fields (expected npmPackage, version, sha256): ${sidecarPath}`,
		};
	}

	if (sidecar.sha256 !== actualSha256) {
		return {
			kind: "rejected",
			reason: "sha256_mismatch",
			message: `Grammar SHA-256 mismatch for ${path.basename(wasmPath)}: expected ${sidecar.sha256}, got ${actualSha256}`,
		};
	}

	if (lockManifest !== undefined) {
		const fileName = path.basename(wasmPath);
		const lockEntry = lockManifest[fileName];
		if (!lockEntry) {
			return {
				kind: "rejected",
				reason: "missing_lock_entry",
				message: `Grammar ${fileName} is not listed in the provenance lock manifest`,
			};
		}
		if (lockEntry.sha256.toLowerCase() !== actualSha256) {
			return {
				kind: "rejected",
				reason: "sha256_mismatch",
				message: `Grammar SHA-256 mismatch against lock manifest for ${fileName}: expected ${lockEntry.sha256.toLowerCase()}, got ${actualSha256}`,
			};
		}
		if (lockEntry.npmPackage !== sidecar.npmPackage || lockEntry.version !== sidecar.version) {
			return {
				kind: "rejected",
				reason: "metadata_mismatch",
				message: `Grammar metadata mismatch for ${fileName}: sidecar (${sidecar.npmPackage}@${sidecar.version}) != lock (${lockEntry.npmPackage}@${lockEntry.version})`,
			};
		}
	}

	return { kind: "verified", sha256: actualSha256, sidecar };
}

export async function assertGrammarProvenance(
	wasmPath: string,
	lockManifest?: GrammarLockManifest,
): Promise<GrammarSidecar> {
	const result = await verifyGrammarProvenance(wasmPath, lockManifest);
	if (result.kind === "rejected") {
		throw new Error(result.message);
	}
	return result.sidecar;
}
