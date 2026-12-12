import { afterEach, describe, expect, it, vi } from "vitest";
import { StdioTransport } from "../../src/index.ts";
import type { StdioTransportOptions } from "../../src/transports/stdio.ts";

/** Starts a child that reports on stderr which of two variables it sees, and returns that report. */
async function seenByChild(options: Partial<StdioTransportOptions>): Promise<Record<string, string | null>> {
	const chunks: string[] = [];
	const script =
		"console.error(JSON.stringify({ secret: process.env.MCP_TEST_SECRET ?? null, home: process.env.HOME ?? null }))";
	const transport = new StdioTransport({
		command: process.execPath,
		args: ["-e", script],
		onStderr: (chunk) => chunks.push(chunk),
		...options,
	});
	await transport.start();
	const deadline = Date.now() + 5_000;
	while (!chunks.join("").includes("}") && Date.now() < deadline) await new Promise((r) => setTimeout(r, 10));
	await transport.close();
	return JSON.parse(chunks.join(""));
}

describe("StdioTransport environment", () => {
	afterEach(() => vi.unstubAllEnvs());

	it.skipIf(process.platform === "win32")("passes only the safe default list unless inheritEnv is true", async () => {
		vi.stubEnv("MCP_TEST_SECRET", "s3cret");
		vi.stubEnv("HOME", "/home/test");
		expect(await seenByChild({})).toEqual({ secret: null, home: "/home/test" });
		expect(await seenByChild({ inheritEnv: true })).toEqual({ secret: "s3cret", home: "/home/test" });
		expect(await seenByChild({ inheritEnv: false })).toEqual({ secret: null, home: null });
		// A declared `env` always reaches the child, whatever the inheritance.
		expect(await seenByChild({ env: { MCP_TEST_SECRET: "declared" } })).toEqual({
			secret: "declared",
			home: "/home/test",
		});
	});

	it.skipIf(process.platform === "win32")("skips an exported bash function in a default variable", async () => {
		vi.stubEnv("HOME", "() { :; }");
		expect((await seenByChild({})).home).toBeNull();
	});
});
