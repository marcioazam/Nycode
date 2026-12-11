import assert from "node:assert";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const packageRoot = fileURLToPath(new URL("../../", import.meta.url));
const repositoryRoot = join(packageRoot, "../..");
const manifest = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")) as {
	main: string;
	exports?: Record<string, unknown>;
};

describe("@nycode/tui package manifest", () => {
	it("declares the entry point with exports for ESM, types and require.resolve", () => {
		assert.strictEqual(manifest.main, "dist/index.js");
		// native-module-path.ts finds the package with createRequire(...).resolve, which only reads the "default" or
		// "require" condition: an exports map with just "import" would make that lookup fail without a message.
		assert.deepStrictEqual(manifest.exports?.["."], {
			types: "./dist/index.d.ts",
			import: "./dist/index.js",
			default: "./dist/index.js",
		});
	});

	it("resolves the root entry and package.json, and keeps internal files private", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-tui-exports-"));
		try {
			const installed = join(root, "node_modules", "@nycode", "tui");
			mkdirSync(join(installed, "dist"), { recursive: true });
			mkdirSync(join(installed, "src"), { recursive: true });
			cpSync(join(packageRoot, "package.json"), join(installed, "package.json"));
			writeFileSync(join(installed, "dist", "index.js"), "export {};\n");
			writeFileSync(join(installed, "src", "index.ts"), "export {};\n");
			const require = createRequire(join(root, "consumer.js"));
			assert.strictEqual(require.resolve("@nycode/tui"), join(installed, "dist", "index.js"));
			assert.strictEqual(require.resolve("@nycode/tui/package.json"), join(installed, "package.json"));
			assert.throws(() => require.resolve("@nycode/tui/src/index.ts"), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
		} finally {
			rmSync(root, { recursive: true });
		}
	});

	it("ships the repository license text", () => {
		const license = join(packageRoot, "LICENSE");
		assert.ok(existsSync(license), "packages/tui/LICENSE is missing");
		assert.strictEqual(readFileSync(license, "utf8"), readFileSync(join(repositoryRoot, "LICENSE"), "utf8"));
	});
});
