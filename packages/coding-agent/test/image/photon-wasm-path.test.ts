import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getFallbackWasmPaths } from "../../src/image/photon.ts";

// L12-02: when the bundled wasm was missing, a photon_rs_bg.wasm in the working directory was loaded and run.
describe("photon wasm fallback paths", () => {
	it("never looks for the wasm in the working directory", () => {
		const startCwd = process.cwd();
		const dir = realpathSync(mkdtempSync(join(tmpdir(), "nycode-photon-cwd-")));
		try {
			process.chdir(dir);

			expect(getFallbackWasmPaths().filter((candidate) => candidate.startsWith(dir))).toEqual([]);
		} finally {
			process.chdir(startCwd);
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
