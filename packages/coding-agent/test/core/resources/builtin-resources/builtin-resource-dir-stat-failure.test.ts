// Regression for U01-RES-010: builtinResourceDir ran `existsSync(dir) && statSync(dir).isDirectory()` without
// try/catch, so a statSync failure after existsSync succeeded (the directory is removed or loses read permission
// between the two calls, TOCTOU) crashed resource loading instead of treating the kind as not embedded.
import type * as FsModule from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only paths under the fake root are affected; everything else delegates to the real fs so module loading is intact.
const FAKE_ROOT = "/any/root";

vi.mock("node:fs", async () => {
	const actual = await vi.importActual<typeof FsModule>("node:fs");
	const statSync = ((path: FsModule.PathLike, options?: unknown) => {
		if (String(path).startsWith(FAKE_ROOT)) {
			throw Object.assign(new Error(`EACCES: permission denied, stat '${path}'`), { code: "EACCES" });
		}
		return actual.statSync(path, options as Parameters<typeof actual.statSync>[1]);
	}) as typeof actual.statSync;
	const existsSync = ((path: FsModule.PathLike) => {
		if (String(path).startsWith(FAKE_ROOT)) return true;
		return actual.existsSync(path);
	}) as typeof actual.existsSync;
	return { ...actual, existsSync, statSync };
});

const { builtinResourceDir } = await import("../../../../src/core/resources/builtin-resources.ts");

describe("builtinResourceDir stat failure (U01-RES-010)", () => {
	it("returns undefined instead of throwing when statSync fails after existsSync succeeds", () => {
		expect(builtinResourceDir("skills", FAKE_ROOT)).toBeUndefined();
	});
});
