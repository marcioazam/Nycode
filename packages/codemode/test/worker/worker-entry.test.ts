import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkerData, WorkerToHostMessage } from "../../src/runtime/quickjs/protocol.ts";
import { loadQuickJSWasm } from "../../src/wasm.ts";

// worker.ts runs inside a worker thread, where the test process cannot measure it. These tests load it
// in this process with a fake `parentPort`, the way the thread would see it.
const fake = vi.hoisted(() => ({ parentPort: undefined as unknown, workerData: undefined as unknown }));
vi.mock("node:worker_threads", () => fake);

class FakePort extends EventEmitter {
	readonly posted: WorkerToHostMessage[] = [];
	postMessage(message: WorkerToHostMessage): void {
		this.posted.push(message);
		this.emit("posted");
	}
	/** Resolves when a message matching `type` has been posted. */
	async waitFor(type: WorkerToHostMessage["type"]): Promise<WorkerToHostMessage> {
		for (;;) {
			const found = this.posted.find((message) => message.type === type);
			if (found) return found;
			await new Promise((resolve) => this.once("posted", resolve));
		}
	}
}

async function workerData(code: string, tools: string[] = []): Promise<WorkerData> {
	return {
		code,
		tools: tools.map((name) => ({ name, jsName: name, description: "" })),
		globals: [],
		memoryLimitBytes: undefined,
		store: {},
		wasm: await loadQuickJSWasm(),
		interrupt: new SharedArrayBuffer(4),
	};
}

async function startWorker(data: WorkerData | undefined, port: FakePort | undefined): Promise<void> {
	fake.parentPort = port;
	fake.workerData = data;
	vi.resetModules();
	await import("../../src/runtime/worker.ts");
}

afterEach(() => {
	fake.parentPort = undefined;
	fake.workerData = undefined;
});

describe("worker entry", () => {
	it("runs the script and posts its result", async () => {
		const port = new FakePort();
		await startWorker(await workerData("return 6 * 7"), port);
		expect(await port.waitFor("done")).toMatchObject({ type: "done", ok: true, value: "42" });
	});

	it("relays a tool call and feeds the host's result back to the script", async () => {
		const port = new FakePort();
		await startWorker(await workerData("return await tools.echo({ a: 1 })", ["echo"]), port);
		const call = await port.waitFor("call");
		expect(call).toMatchObject({ type: "call", target: "tool", name: "echo", args: '{"a":1}' });
		port.emit("message", { type: "result", id: (call as { id: number }).id, ok: true, payload: '{"a":1}' });
		expect(await port.waitFor("done")).toMatchObject({ ok: true, value: '{"a":1}' });
	});

	it("ignores a message that is not a result", async () => {
		const port = new FakePort();
		await startWorker(await workerData("return await tools.echo({})", ["echo"]), port);
		await port.waitFor("call");
		port.emit("message", { type: "unknown" });
		port.emit("message", null);
		expect(port.posted.some((message) => message.type === "done")).toBe(false);
	});

	it("posts a crash when the VM cannot start", async () => {
		const port = new FakePort();
		const data = { ...(await workerData("return 1")), wasm: {} };
		await startWorker(data, port);
		expect(await port.waitFor("crash")).toMatchObject({ type: "crash", message: expect.any(String) });
	});

	it("does nothing outside a worker thread", async () => {
		await expect(startWorker(await workerData("return 1"), undefined)).resolves.toBeUndefined();
	});
});
