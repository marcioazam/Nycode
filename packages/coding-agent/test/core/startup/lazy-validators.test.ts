import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getKeybindingValueValidator, KeybindingsManager } from "../../../src/core/keybindings/keybindings.ts";
import { getModelsConfigValidator, ModelConfig } from "../../../src/core/models/model-config.ts";
import { getThemeSchemaValidator, validateThemeJson } from "../../../src/modes/interactive/theme/theme-schema.ts";

const tempDirs: string[] = [];

afterEach(() => {
	vi.doUnmock("typebox/compile");
	vi.resetModules();
	for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(): string {
	const dir = mkdtempSync(join(tmpdir(), "nycode-lazy-validators-"));
	tempDirs.push(dir);
	return dir;
}

describe("validators compiled on first use", () => {
	it("models.json: one memoized validator, invalid documents keep the same error text", async () => {
		expect(getModelsConfigValidator()).toBe(getModelsConfigValidator());
		const path = join(tempDir(), "models.json");
		writeFileSync(
			path,
			JSON.stringify({
				providers: { local: { baseUrl: "http://127.0.0.1:9/v1", models: [{ id: "m", contextWindow: "32000" }] } },
			}),
		);
		const config = await ModelConfig.load(path);
		expect(config.getError()).toBe(
			`Invalid models.json schema:\n  - providers.local.models.0.contextWindow: must be number\n\nFile: ${path}`,
		);
	});

	it("theme: one memoized validator, invalid documents keep the same error text", () => {
		expect(getThemeSchemaValidator()).toBe(getThemeSchemaValidator());
		expect(() => validateThemeJson("t.json", { name: 3 })).toThrow(
			'Invalid theme "t.json":\n\n\nOther errors:\n  - /: must have required properties colors\n  - /name: must be string',
		);
		expect(() => validateThemeJson("t.json", { name: "a/b" })).toThrow(
			'Invalid theme name "a/b": theme names cannot contain "/"',
		);
	});

	it("keybindings: one memoized validator shared by the loader and claude-compat, invalid values still dropped", () => {
		const validator = getKeybindingValueValidator();
		expect(getKeybindingValueValidator()).toBe(validator);
		expect(validator.Check("ctrl+x")).toBe(true);
		expect(validator.Check(["ctrl+x", "alt+y"])).toBe(true);
		expect(validator.Check("ctrl+ctrl+x")).toBe(false);
		expect(validator.Check(5)).toBe(false);

		const dir = tempDir();
		writeFileSync(
			join(dir, "keybindings.json"),
			JSON.stringify({ "app.tools.expand": "ctrl+ctrl+x", "app.interrupt": "ctrl+g" }),
		);
		const bindings = KeybindingsManager.create(dir).getUserBindings();
		expect(bindings["app.interrupt"]).toBe("ctrl+g");
		expect(bindings["app.tools.expand"]).toBeUndefined();
	});

	it("compiles nothing at import and exactly once per validator on first use", async () => {
		vi.resetModules();
		let compiles = 0;
		vi.doMock("typebox/compile", async (importOriginal) => {
			const actual = await importOriginal<typeof import("typebox/compile")>();
			return {
				...actual,
				Compile: ((...args: Parameters<typeof actual.Compile>) => {
					compiles++;
					return actual.Compile(...args);
				}) as typeof actual.Compile,
			};
		});
		const models = await import("../../../src/core/models/model-config.ts");
		const theme = await import("../../../src/modes/interactive/theme/theme-schema.ts");
		const keybindings = await import("../../../src/core/keybindings/keybindings.ts");
		await import("../../../src/extensions/claude-compat/keybindings.ts");
		expect(compiles).toBe(0);

		for (const getValidator of [
			models.getModelsConfigValidator,
			theme.getThemeSchemaValidator,
			keybindings.getKeybindingValueValidator,
		]) {
			const before = compiles;
			const first = getValidator();
			expect(compiles).toBe(before + 1);
			expect(getValidator()).toBe(first);
			expect(compiles).toBe(before + 1);
		}
		expect(compiles).toBe(3);
	});
});
