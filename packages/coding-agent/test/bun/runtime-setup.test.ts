import { afterAll, describe, expect, it, vi } from "vitest";
import "../../src/bun/runtime-setup.ts";

const hoisted = vi.hoisted(() => ({
	title: process.title,
	emitWarning: process.emitWarning,
	registerLazyOAuthFlows: vi.fn(),
	registerLazyBedrockProvider: vi.fn(),
}));

vi.mock("@nycode/ai/lazy-oauth", () => ({ registerLazyOAuthFlows: hoisted.registerLazyOAuthFlows }));
vi.mock("@nycode/ai/lazy-bedrock-provider", () => ({
	registerLazyBedrockProvider: hoisted.registerLazyBedrockProvider,
}));
// The eager entry points evaluate every OAuth flow, the AWS SDK and the model catalog in each binary process, the
// interactive supervisor included, which never uses them.
vi.mock("@nycode/ai/bun-oauth", () => {
	throw new Error("runtime setup imported the eager OAuth flows");
});
vi.mock("@nycode/ai/bedrock-provider", () => {
	throw new Error("runtime setup imported the eager Bedrock module");
});
vi.mock("@nycode/ai/compat", () => {
	throw new Error("runtime setup imported @nycode/ai/compat");
});
vi.mock("quickjs-wasi/quickjs.wasm", () => ({ default: "/embedded/quickjs.wasm" }));

afterAll(() => {
	process.title = hoisted.title;
	process.emitWarning = hoisted.emitWarning;
});

describe("Bun runtime setup", () => {
	it("registers the OAuth flows and the Bedrock provider through lazy loaders", () => {
		expect(hoisted.registerLazyOAuthFlows).toHaveBeenCalledTimes(1);
		expect(hoisted.registerLazyBedrockProvider).toHaveBeenCalledTimes(1);
	});
});
