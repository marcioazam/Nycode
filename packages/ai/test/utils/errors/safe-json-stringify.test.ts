import { describe, expect, it } from "vitest";
import { safeJsonStringify } from "../../../src/utils/errors/error-body.ts";

describe("safeJsonStringify", () => {
	it("returns the JSON of a serializable value", () => {
		expect(safeJsonStringify({ code: 7 })).toBe('{"code":7}');
		expect(safeJsonStringify(Object.assign(Object.create(null), { code: 7 }))).toBe('{"code":7}');
	});

	it("falls back to String() for values JSON cannot serialize", () => {
		expect(safeJsonStringify(10n)).toBe("10");
		expect(safeJsonStringify(undefined)).toBe("undefined");
		expect(safeJsonStringify(Symbol("s"))).toBe("Symbol(s)");
	});

	it("never throws on a cyclic object without a prototype", () => {
		const cyclic = Object.create(null) as Record<string, unknown>;
		cyclic.self = cyclic;
		expect(safeJsonStringify(cyclic)).toBe("[object Object]");
	});

	it("never throws on a prototype-less object whose toJSON returns undefined", () => {
		const value = Object.assign(Object.create(null), { toJSON: () => undefined });
		expect(safeJsonStringify(value)).toBe("[object Object]");
	});

	it("never throws on a revoked proxy", () => {
		const { proxy, revoke } = Proxy.revocable({}, {});
		revoke();
		expect(typeof safeJsonStringify(proxy)).toBe("string");
	});
});
