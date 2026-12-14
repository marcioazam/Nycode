import { NodeHttp2Handler, NodeHttpHandler } from "@smithy/node-http-handler";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBedrockClientConfig } from "../../../../src/api/bedrock/bedrock-client-config.ts";
import { getBuiltinModel } from "../../../../src/providers/all.ts";

const model = getBuiltinModel("amazon-bedrock", "us.anthropic.claude-opus-4-8");

/**
 * The options a smithy handler was built with: it resolves them on a private promise, read at the first request.
 * Depends on the private `configProvider` of the installed @smithy/node-http-handler 4.14.2; recheck on SDK upgrades.
 */
async function handlerOptions(handler: unknown): Promise<Record<string, unknown>> {
	return await (handler as { configProvider: Promise<Record<string, unknown>> }).configProvider;
}

describe("Bedrock honors the caller's maxRetries and timeoutMs", () => {
	beforeEach(() => {
		for (const name of ["HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy", "NO_PROXY", "no_proxy"]) {
			vi.stubEnv(name, undefined);
		}
		vi.stubEnv("AWS_BEDROCK_FORCE_HTTP1", undefined);
		vi.stubEnv("AWS_REGION", "us-east-1");
		vi.stubEnv("AWS_ACCESS_KEY_ID", "AKIAEXAMPLE");
		vi.stubEnv("AWS_SECRET_ACCESS_KEY", "example-secret");
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("leaves the SDK defaults alone when the caller set neither", () => {
		const { config } = buildBedrockClientConfig(model, {});
		expect(config.maxAttempts).toBeUndefined();
		expect(config.requestHandler).toBeUndefined();
	});

	it("passes maxRetries as maxAttempts (the first try counts)", () => {
		expect(buildBedrockClientConfig(model, { maxRetries: 0 }).config.maxAttempts).toBe(1);
		expect(buildBedrockClientConfig(model, { maxRetries: 4 }).config.maxAttempts).toBe(5);
	});

	it("passes timeoutMs to the default HTTP/2 handler and keeps its one-stream-per-session setting", async () => {
		const { config } = buildBedrockClientConfig(model, { timeoutMs: 12_345 });
		expect(config.requestHandler).toBeInstanceOf(NodeHttp2Handler);
		expect(await handlerOptions(config.requestHandler)).toMatchObject({
			requestTimeout: 12_345,
			disableConcurrentStreams: true,
		});
	});

	it("passes timeoutMs to the HTTP/1 handler and makes it throw", async () => {
		vi.stubEnv("AWS_BEDROCK_FORCE_HTTP1", "1");
		const { config } = buildBedrockClientConfig(model, { timeoutMs: 12_345 });
		expect(config.requestHandler).toBeInstanceOf(NodeHttpHandler);
		expect(await handlerOptions(config.requestHandler)).toMatchObject({
			requestTimeout: 12_345,
			throwOnRequestTimeout: true,
		});
	});

	it("passes timeoutMs to the proxy handler", async () => {
		vi.stubEnv("HTTPS_PROXY", "http://127.0.0.1:3128");
		const { config } = buildBedrockClientConfig(model, { timeoutMs: 12_345 });
		expect(await handlerOptions(config.requestHandler)).toMatchObject({
			requestTimeout: 12_345,
			throwOnRequestTimeout: true,
		});
	});

	it("leaves the proxy handler without a timeout when the caller set none", async () => {
		vi.stubEnv("HTTPS_PROXY", "http://127.0.0.1:3128");
		const { config } = buildBedrockClientConfig(model, {});
		const resolved = await handlerOptions(config.requestHandler);
		expect(resolved.requestTimeout).toBeUndefined();
		expect(resolved.throwOnRequestTimeout).toBeUndefined();
	});

	it("treats timeoutMs 0 as no deadline and floors a fractional value", async () => {
		const zero = buildBedrockClientConfig(model, { timeoutMs: 0 });
		expect(zero.setupError).toBeUndefined();
		expect(await handlerOptions(zero.config.requestHandler)).toMatchObject({ requestTimeout: 0 });
		const fractional = buildBedrockClientConfig(model, { timeoutMs: 1500.9 });
		expect(await handlerOptions(fractional.config.requestHandler)).toMatchObject({ requestTimeout: 1500 });
	});

	it.each([
		-1,
		Number.NaN,
		Number.POSITIVE_INFINITY,
	])("reports an invalid timeoutMs %s as the setup error", (timeoutMs) => {
		const { config, setupError } = buildBedrockClientConfig(model, { timeoutMs });
		expect(setupError).toBeInstanceOf(Error);
		expect((setupError as Error).message).toBe(`Invalid timeoutMs: ${String(timeoutMs)}`);
		expect(config.requestHandler).toBeUndefined();
	});

	it.each([
		-1,
		1.5,
		Number.NaN,
		Number.POSITIVE_INFINITY,
	])("reports an invalid maxRetries %s as the setup error", (maxRetries) => {
		const { config, setupError } = buildBedrockClientConfig(model, { maxRetries });
		expect(setupError).toBeInstanceOf(Error);
		expect((setupError as Error).message).toBe(`Invalid maxRetries: ${String(maxRetries)}`);
		expect(config.maxAttempts).toBeUndefined();
	});
});
