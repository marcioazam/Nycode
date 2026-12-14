import { describe, expect, it } from "vitest";
import {
	type CodemodeRemoteExchange,
	type CodemodeRemoteMessage,
	type CodemodeRemoteRequest,
	loadQuickJSWasm,
	serveCodemodeRemote,
} from "../../src/index.ts";

const wasm = loadQuickJSWasm();

function request(code: string, tools: string[] = []): CodemodeRemoteRequest {
	return {
		data: {
			code,
			tools: tools.map((name) => ({ name, jsName: name, description: "" })),
			globals: [],
			memoryLimitBytes: undefined,
			store: {},
		},
	};
}

/** An exchange whose transport is down: every call rejects, as a dropped RPC would. */
function brokenExchange(): { exchange: CodemodeRemoteExchange; seen: CodemodeRemoteMessage[][] } {
	const seen: CodemodeRemoteMessage[][] = [];
	return {
		seen,
		exchange: async (messages) => {
			seen.push(messages);
			throw new Error("transport down");
		},
	};
}

// serveCodemodeRemote "never rejects": a dead transport must end the execution, not hang or throw.
describe("serveCodemodeRemote when the transport fails", () => {
	it("resolves when it cannot even report an unusable operator limit", async () => {
		const { exchange, seen } = brokenExchange();
		await expect(
			serveCodemodeRemote(request("return 1"), exchange, { wasm, maxMemoryLimitBytes: 0 }),
		).resolves.toBeUndefined();
		expect(seen).toHaveLength(1);
		expect(seen[0]).toMatchObject([{ type: "failure", error: { kind: "sandbox" } }]);
	});

	it("resolves when it cannot deliver the final result", async () => {
		const { exchange, seen } = brokenExchange();
		await expect(serveCodemodeRemote(request("return 1"), exchange, { wasm })).resolves.toBeUndefined();
		expect(seen).toHaveLength(1);
		expect(seen[0]?.at(-1)).toMatchObject({ type: "done", ok: true, value: "1" });
	});

	it("stops the execution when a tool call cannot be delivered", async () => {
		const { exchange, seen } = brokenExchange();
		await expect(
			serveCodemodeRemote(request("return await tools.echo({})", ["echo"]), exchange, { wasm }),
		).resolves.toBeUndefined();
		expect(seen).toHaveLength(1);
		expect(seen[0]?.at(-1)).toMatchObject({ type: "call", name: "echo" });
	});

	it("stops the execution when a batch of output cannot be delivered", async () => {
		const { exchange, seen } = brokenExchange();
		// 1000 items is the size at which the buffered output is sent before the script ends.
		const code = "for (let i = 0; i < 1500; i++) console.log('x'); return 1";
		await expect(serveCodemodeRemote(request(code), exchange, { wasm })).resolves.toBeUndefined();
		// The script is synchronous, so its end is delivered (and fails) after the first batch.
		expect(seen[0]).toHaveLength(1000);
	});

	it("reports a wasm module that fails to load as a sandbox failure", async () => {
		const sent: CodemodeRemoteMessage[][] = [];
		await serveCodemodeRemote(
			request("return 1"),
			async (messages) => {
				sent.push(messages);
				return null;
			},
			{ wasm: Promise.reject(new Error("no wasm")) },
		);
		expect(sent).toMatchObject([
			[{ type: "failure", error: { kind: "sandbox", message: expect.stringContaining("no wasm") } }],
		]);
	});
});
