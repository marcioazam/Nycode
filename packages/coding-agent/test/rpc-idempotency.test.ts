import { afterEach, describe, expect, it, vi } from "vitest";
import { PROMPT_ID_CAPACITY, PromptIdStore } from "../src/modes/rpc/rpc-idempotency.ts";
import { runRpcMode } from "../src/modes/rpc/rpc-mode.ts";
import type { RpcResponse } from "../src/modes/rpc/rpc-types.ts";
import { createRpcHarness, type RpcHarness } from "./rpc-harness.ts";

const rpcIo = vi.hoisted(() => ({
	outputLines: [] as string[],
	lineHandler: undefined as ((line: string) => void) | undefined,
}));

vi.mock("../src/core/output-guard.js", () => ({
	flushRawStdout: vi.fn(async () => {}),
	takeOverStdout: vi.fn(),
	waitForRawStdoutBackpressure: vi.fn(async () => {}),
	writeRawStdout: (line: string) => {
		rpcIo.outputLines.push(line);
	},
}));
vi.mock("../src/modes/interactive/theme/theme.js", () => ({ theme: {} }));
vi.mock("../src/modes/rpc/jsonl.js", () => ({
	attachJsonlLineReader: vi.fn((_stream: NodeJS.ReadableStream, onLine: (line: string) => void) => {
		rpcIo.lineHandler = onLine;
		return () => {};
	}),
	serializeJsonLine: (value: unknown) => `${JSON.stringify(value)}\n`,
}));

type Line = Record<string, unknown>;
const lines = (): Line[] =>
	rpcIo.outputLines
		.flatMap((line) => line.split("\n"))
		.filter((line) => line.trim().length > 0)
		.map((line) => JSON.parse(line) as Line);
const responses = (id: string): Line[] => lines().filter((line) => line.type === "response" && line.id === id);
const agentEnds = (): number => lines().filter((line) => line.type === "agent_end").length;

async function start(options: Parameters<typeof createRpcHarness>[0]): Promise<{
	send: (command: object) => void;
	harness: RpcHarness;
}> {
	rpcIo.outputLines = [];
	rpcIo.lineHandler = undefined;
	const harness = await createRpcHarness(options);
	void runRpcMode(harness.runtimeHost);
	await vi.waitFor(() => expect(rpcIo.lineHandler).toBeDefined());
	const handler = rpcIo.lineHandler!;
	return { send: (command) => handler(JSON.stringify(command)), harness };
}

afterEach(() => {
	rpcIo.outputLines = [];
	rpcIo.lineHandler = undefined;
});

describe("RPC promptId idempotency", () => {
	it("replays an accepted prompt without a second provider call", async () => {
		const { send, harness } = await start({ withAuth: true, responseDelayMs: 0 });
		try {
			send({ id: "a", type: "prompt", message: "hello", promptId: "p1" });
			await vi.waitFor(() => expect(agentEnds()).toBe(1));
			send({ id: "b", type: "prompt", message: "hello", promptId: "p1" });
			await vi.waitFor(() => expect(responses("b")).toHaveLength(1));

			expect(responses("a")[0]).toMatchObject({ success: true, data: { disposition: "started" } });
			expect(responses("a")[0].replayed).toBeUndefined();
			expect(responses("b")[0]).toMatchObject({
				id: "b",
				command: "prompt",
				success: true,
				data: { disposition: "started" },
				replayed: true,
			});
			expect(harness.providerCalls()).toBe(1);
		} finally {
			await harness.cleanup();
		}
	});

	it("answers a duplicate that arrives while the first is being accepted with the same response", async () => {
		const { send, harness } = await start({ withAuth: true, responseDelayMs: 0 });
		try {
			send({ id: "a", type: "prompt", message: "hello", promptId: "p2" });
			send({ id: "b", type: "prompt", message: "hello", promptId: "p2" });
			await vi.waitFor(() => {
				expect(responses("a")).toHaveLength(1);
				expect(responses("b")).toHaveLength(1);
			});
			await vi.waitFor(() => expect(agentEnds()).toBe(1));
			expect(responses("b")[0]).toMatchObject({ success: true, data: { disposition: "started" }, replayed: true });
			expect(harness.providerCalls()).toBe(1);
		} finally {
			await harness.cleanup();
		}
	});

	it("does not store a prompt that failed its preflight: resending it runs", async () => {
		const { send, harness } = await start({ withAuth: false, responseDelayMs: 0 });
		try {
			send({ id: "a", type: "prompt", message: "hello", promptId: "p3" });
			await vi.waitFor(() => expect(responses("a")).toHaveLength(1));
			expect(responses("a")[0]).toMatchObject({ success: false });
			expect(harness.providerCalls()).toBe(0);

			await harness.grantAuth();
			send({ id: "b", type: "prompt", message: "hello", promptId: "p3" });
			await vi.waitFor(() => expect(responses("b")).toHaveLength(1));
			expect(responses("b")[0]).toMatchObject({ success: true, data: { disposition: "started" } });
			expect(responses("b")[0].replayed).toBeUndefined();
			await vi.waitFor(() => expect(harness.providerCalls()).toBe(1));
		} finally {
			await harness.cleanup();
		}
	});

	it("never dedupes on id: the same id without a promptId runs twice", async () => {
		const { send, harness } = await start({ withAuth: true, responseDelayMs: 0 });
		try {
			send({ id: "same", type: "prompt", message: "one" });
			await vi.waitFor(() => expect(agentEnds()).toBe(1));
			send({ id: "same", type: "prompt", message: "two" });
			await vi.waitFor(() => expect(agentEnds()).toBe(2));
			expect(harness.providerCalls()).toBe(2);
			expect(responses("same").some((response) => response.replayed !== undefined)).toBe(false);
		} finally {
			await harness.cleanup();
		}
	});

	it("replays follow_up and steer, and rejects a promptId that is not a non-empty string", async () => {
		const { send, harness } = await start({ withAuth: true, responseDelayMs: 150 });
		try {
			send({ id: "start", type: "prompt", message: "go" });
			await vi.waitFor(() => expect(responses("start")).toHaveLength(1));
			for (const type of ["follow_up", "steer"] as const) {
				send({ id: `${type}-1`, type, message: "more", promptId: "q" });
				await vi.waitFor(() => expect(responses(`${type}-1`)).toHaveLength(1));
				send({ id: `${type}-2`, type, message: "more", promptId: "q" });
				await vi.waitFor(() => expect(responses(`${type}-2`)).toHaveLength(1));
				expect(responses(`${type}-1`)[0].replayed).toBeUndefined();
				expect(responses(`${type}-2`)[0]).toMatchObject({ success: true, replayed: true });
			}
			send({ id: "bad", type: "follow_up", message: "x", promptId: 7 });
			await vi.waitFor(() => expect(responses("bad")).toHaveLength(1));
			expect(responses("bad")[0]).toMatchObject({ success: false });
			// The first turn, one steer and one follow-up: the two replays added no provider call.
			await vi.waitFor(() => expect(harness.runtimeHost.session.isIdle).toBe(true), { timeout: 4000 });
			expect(harness.providerCalls()).toBeLessThanOrEqual(3);
		} finally {
			await harness.cleanup();
		}
	});
});

describe("PromptIdStore", () => {
	const ok = (id: string): RpcResponse => ({
		id,
		type: "response",
		command: "prompt",
		success: true,
		data: { disposition: "started" },
	});

	it("forgets the least recently used entry beyond 256", async () => {
		const store = new PromptIdStore();
		for (let i = 0; i <= PROMPT_ID_CAPACITY; i++) {
			expect(store.claim("prompt", `k${i}`, undefined)).toBeUndefined();
			store.accept("prompt", `k${i}`, ok(`r${i}`));
		}
		// k0 was evicted: claiming it again is a first sight. k1 is still stored.
		expect(store.claim("prompt", "k0", undefined)).toBeUndefined();
		expect(await store.claim("prompt", "k1", "z")).toMatchObject({ id: "z", replayed: true });
	});

	it("keys by command, so a steer never replays a prompt", () => {
		const store = new PromptIdStore();
		expect(store.claim("prompt", "k", undefined)).toBeUndefined();
		store.accept("prompt", "k", ok("r"));
		expect(store.claim("steer", "k", undefined)).toBeUndefined();
	});
});
