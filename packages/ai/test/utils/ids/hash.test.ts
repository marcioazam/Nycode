import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { sha256Hex } from "../../../src/utils/ids/hash.ts";

/** Runs `sha256Hex` with `process.getBuiltinModule` hidden, so the pure-JS fallback is the path under test. */
function sha256HexPure(input: string): string {
	const saved = Object.getOwnPropertyDescriptor(process, "getBuiltinModule");
	Object.defineProperty(process, "getBuiltinModule", { value: undefined, configurable: true, writable: true });
	try {
		// Guards against a silent pass through node:crypto.
		expect(process.getBuiltinModule).toBeUndefined();
		return sha256Hex(input);
	} finally {
		if (saved) {
			Object.defineProperty(process, "getBuiltinModule", saved);
		} else {
			Reflect.deleteProperty(process, "getBuiltinModule");
		}
	}
}

describe("sha256Hex", () => {
	// NIST FIPS 180-4 examples (CSRC).
	const knownAnswers = [
		["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
		[
			"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
			"248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
		],
	] as const;

	it.each(knownAnswers)("pure path matches the CSRC digest of %j", (input, digest) => {
		expect(sha256HexPure(input)).toBe(digest);
	});

	it.each(knownAnswers)("default path matches the CSRC digest of %j", (input, digest) => {
		expect(sha256Hex(input)).toBe(digest);
	});

	it("restores process.getBuiltinModule after the pure path", () => {
		const before = process.getBuiltinModule;
		sha256HexPure("abc");
		expect(process.getBuiltinModule).toBe(before);
	});

	const boundaryInputs = [
		["empty", ""],
		["55 bytes", "a".repeat(55)],
		["56 bytes", "a".repeat(56)],
		["64 bytes", "a".repeat(64)],
		["119 bytes", "a".repeat(119)],
		["120 bytes", "a".repeat(120)],
		["multibyte UTF-8", "áéíõç 日本語のテキスト 😀🚀 ñ"],
	] as const;

	it.each(boundaryInputs)("pure path matches node:crypto for %s", (_name, input) => {
		expect(sha256HexPure(input)).toBe(createHash("sha256").update(input, "utf8").digest("hex"));
	});
});
