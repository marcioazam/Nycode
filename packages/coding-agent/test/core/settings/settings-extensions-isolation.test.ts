import { Compile } from "typebox/compile";
import { describe, expect, it } from "vitest";
import { SettingsSchema } from "../../../src/core/settings/settings-schema.ts";

// resolveThirdPartyIsolationMode only knows "worker" and "in-process"; the schema must not offer a third value it ignores.
describe("extensionsIsolation in the settings schema", () => {
	const validator = Compile(SettingsSchema);

	it("accepts the two modes the reader honours", () => {
		expect(validator.Check({ extensionsIsolation: "worker" })).toBe(true);
		expect(validator.Check({ extensionsIsolation: "in-process" })).toBe(true);
	});

	it('rejects "auto" and other values the reader ignores', () => {
		expect(validator.Check({ extensionsIsolation: "auto" })).toBe(false);
		expect(validator.Check({ extensionsIsolation: "none" })).toBe(false);
	});
});
