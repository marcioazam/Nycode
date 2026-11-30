import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	assertGrammarProvenance,
	type GrammarLockManifest,
	verifyGrammarProvenance,
} from "../../src/extensions/syntax-check/provenance.ts";

let tempDir: string;

beforeEach(() => {
	tempDir = mkdtempSync(path.join(tmpdir(), "syntax-provenance-"));
});

afterEach(() => {
	rmSync(tempDir, { recursive: true, force: true });
});

function sha256Of(buf: Buffer): string {
	return createHash("sha256").update(buf).digest("hex");
}

describe("verifyGrammarProvenance", () => {
	it("verifies a .wasm grammar matching its .wasm.json sidecar and lock manifest", async () => {
		const wasmPath = path.join(tempDir, "tree-sitter-python.wasm");
		const bytes = Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);
		const digest = sha256Of(bytes);
		writeFileSync(wasmPath, bytes);
		writeFileSync(
			`${wasmPath}.json`,
			JSON.stringify({ npmPackage: "@vscode/tree-sitter-wasm", version: "0.3.1", sha256: digest }),
		);

		const manifest: GrammarLockManifest = {
			"tree-sitter-python.wasm": {
				npmPackage: "@vscode/tree-sitter-wasm",
				version: "0.3.1",
				sha256: digest,
			},
		};

		const result = await verifyGrammarProvenance(wasmPath, manifest);
		expect(result).toEqual({
			kind: "verified",
			sha256: digest,
			sidecar: { npmPackage: "@vscode/tree-sitter-wasm", version: "0.3.1", sha256: digest },
		});
		const asserted = await assertGrammarProvenance(wasmPath, manifest);
		expect(asserted.sha256).toBe(digest);
	});

	it("fails closed on missing sidecar", async () => {
		const wasmPath = path.join(tempDir, "tree-sitter-go.wasm");
		writeFileSync(wasmPath, Buffer.from("wasm-bytes"));

		const result = await verifyGrammarProvenance(wasmPath);
		expect(result.kind).toBe("rejected");
		if (result.kind === "rejected") {
			expect(result.reason).toBe("missing_sidecar");
		}
		await expect(assertGrammarProvenance(wasmPath)).rejects.toThrow(/Missing grammar provenance sidecar/);
	});

	it("fails closed on SHA-256 mismatch between wasm and sidecar or lock manifest", async () => {
		const wasmPath = path.join(tempDir, "tree-sitter-rust.wasm");
		const bytes = Buffer.from("real-wasm-content");
		const realDigest = sha256Of(bytes);
		const wrongDigest = "0".repeat(64);
		writeFileSync(wasmPath, bytes);
		writeFileSync(
			`${wasmPath}.json`,
			JSON.stringify({ npmPackage: "@vscode/tree-sitter-wasm", version: "0.3.1", sha256: wrongDigest }),
		);

		const sidecarMismatch = await verifyGrammarProvenance(wasmPath);
		expect(sidecarMismatch.kind).toBe("rejected");
		if (sidecarMismatch.kind === "rejected") {
			expect(sidecarMismatch.reason).toBe("sha256_mismatch");
		}

		// Fix sidecar to match file, but mismatch lock manifest.
		writeFileSync(
			`${wasmPath}.json`,
			JSON.stringify({ npmPackage: "@vscode/tree-sitter-wasm", version: "0.3.1", sha256: realDigest }),
		);
		const lockMismatch = await verifyGrammarProvenance(wasmPath, {
			"tree-sitter-rust.wasm": {
				npmPackage: "@vscode/tree-sitter-wasm",
				version: "0.3.1",
				sha256: wrongDigest,
			},
		});
		expect(lockMismatch.kind).toBe("rejected");
		if (lockMismatch.kind === "rejected") {
			expect(lockMismatch.reason).toBe("sha256_mismatch");
		}
	});

	it("fails closed on missing lock entry or metadata mismatch", async () => {
		const wasmPath = path.join(tempDir, "tree-sitter-ts.wasm");
		const bytes = Buffer.from("ts-wasm");
		const digest = sha256Of(bytes);
		writeFileSync(wasmPath, bytes);
		writeFileSync(
			`${wasmPath}.json`,
			JSON.stringify({ npmPackage: "@vscode/tree-sitter-wasm", version: "0.3.1", sha256: digest }),
		);

		const missingLock = await verifyGrammarProvenance(wasmPath, {});
		expect(missingLock.kind).toBe("rejected");
		if (missingLock.kind === "rejected") {
			expect(missingLock.reason).toBe("missing_lock_entry");
		}

		const metaMismatch = await verifyGrammarProvenance(wasmPath, {
			"tree-sitter-ts.wasm": {
				npmPackage: "@vscode/tree-sitter-wasm",
				version: "0.4.0",
				sha256: digest,
			},
		});
		expect(metaMismatch.kind).toBe("rejected");
		if (metaMismatch.kind === "rejected") {
			expect(metaMismatch.reason).toBe("metadata_mismatch");
		}
	});
});
