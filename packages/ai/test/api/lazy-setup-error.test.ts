import { describe, expect, it } from "vitest";
import { lazyStream } from "../../src/api/lazy.ts";
import type { Api, Model } from "../../src/types/model-types.ts";

const model = { id: "m", provider: "p", api: "openai-responses" } as unknown as Model<Api>;

/** A stream that never ends would hang the awaiting caller: fail fast instead. */
async function endOf(setup: () => Promise<never>) {
	const guard = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("stream never ended")), 1000));
	return Promise.race([lazyStream(model, setup).result(), guard]);
}

describe("lazyStream setup failures", () => {
	it.each([
		["a string", () => "boom", "boom"],
		["a plain object", () => ({ code: 7 }), "[object Object]"],
		["null", () => null, "null"],
		["an object without a prototype", () => Object.create(null), "[object Object]"],
	])("ends the stream with an error when setup throws %s", async (_name, thrown, errorMessage) => {
		const result = await endOf(async () => {
			throw thrown();
		});
		expect(result.stopReason).toBe("error");
		expect(result.errorMessage).toBe(errorMessage);
	});
});
