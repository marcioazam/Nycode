import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
	type CodemodeRemote,
	type CodemodeRemoteExchange,
	type CodemodeRemoteMessage,
	type CodemodeRemoteRequest,
	type CodemodeServeOptions,
	InlineCodemodeSandbox,
	loadQuickJSWasm,
	RemoteCodemodeSandbox,
	serveCodemodeRemote,
} from "../src/index.ts";
import { isHostToWorkerMessage, isWorkerToHostMessage } from "../src/runtime/quickjs/protocol.ts";

const wasm = loadQuickJSWasm();

/**
 * Interrupt budgets that are not a positive safe integer. 0, a negative number, NaN and 0.5 interrupted the script at
 * its first poll; Infinity and 2 ** 53 (where `++polls` stops counting) never ran out.
 */
const INVALID_BUDGETS = [0, -1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53];

/** An in-process remote that records what crosses the boundary, cloned as Workers RPC would. */
function recordingRemote(options: Partial<CodemodeServeOptions> = {}) {
	const exchanges: number[] = [];
	const served: Promise<void>[] = [];
	const remote: CodemodeRemote = {
		execute(request: CodemodeRemoteRequest, exchange: CodemodeRemoteExchange) {
			const done = serveCodemodeRemote(
				structuredClone(request),
				async (messages) => {
					exchanges.push(messages.length);
					return structuredClone(await exchange(structuredClone(messages)));
				},
				{ wasm, ...options },
			);
			served.push(done);
			return done;
		},
	};
	return { remote, exchanges, served };
}

/** A remote that sends `messages` in one exchange instead of running a VM, as a broken or hostile one could. */
function forgedRemote(messages: unknown[]): CodemodeRemote {
	return {
		async execute(_request, exchange) {
			await exchange(messages as CodemodeRemoteMessage[]);
		},
	};
}

describe("InlineCodemodeSandbox", () => {
	it("fails a script that computes past its interrupt budget as a timeout", async () => {
		const sandbox = new InlineCodemodeSandbox({ wasm, interruptBudget: 1_000 });
		for (const code of ["while (true) {}", "while (true) await null"]) {
			const result = await sandbox.execute(code, { timeoutMs: Number.POSITIVE_INFINITY });
			expect(result).toMatchObject({
				ok: false,
				error: { kind: "timeout", message: "Execution exceeded its interrupt budget of 1000" },
			});
		}
	});

	it("counts the budget across waits on tools", async () => {
		const sandbox = new InlineCodemodeSandbox({
			wasm,
			interruptBudget: 1_000,
			tools: [{ name: "tick", execute: () => 1 }],
		});
		const result = await sandbox.execute("for (;;) { for (let i = 0; i < 1e5; i++); await tools.tick(); }");
		expect(result).toMatchObject({ ok: false, error: { kind: "timeout" } });
		expect(result.calls.length).toBeGreaterThan(1);
	});

	it("rejects an interrupt budget that is not a positive safe integer", () => {
		for (const interruptBudget of INVALID_BUDGETS) {
			expect(() => new InlineCodemodeSandbox({ wasm, interruptBudget }), String(interruptBudget)).toThrow(
				`interruptBudget must be a positive safe integer, got ${interruptBudget}`,
			);
		}
		for (const interruptBudget of [1, 1e9]) {
			expect(() => new InlineCodemodeSandbox({ wasm, interruptBudget }), String(interruptBudget)).not.toThrow();
		}
	});
});

describe("RemoteCodemodeSandbox", () => {
	it("runs tools in the caller and the script on the remote", async () => {
		const { remote, served } = recordingRemote();
		const seen: unknown[] = [];
		const sandbox = new RemoteCodemodeSandbox({
			remote: () => remote,
			tools: [
				{
					name: "add",
					execute: (args) => {
						seen.push(args);
						return (args as { a: number }).a + 1;
					},
				},
			],
		});
		const result = await sandbox.execute("text('hi'); return await tools.add({ a: 1 })", { store: { k: 1 } });
		expect(result).toMatchObject({ ok: true, value: 2, output: [{ type: "text", text: "hi" }] });
		expect(seen).toEqual([{ a: 1 }]);
		expect(result.calls).toMatchObject([{ name: "add", status: "ok" }]);
		await Promise.all(served);
	});

	it("batches output instead of making one exchange per line", async () => {
		const { remote, exchanges } = recordingRemote();
		const sandbox = new RemoteCodemodeSandbox({ remote: () => remote });
		const result = await sandbox.execute("for (let i = 0; i < 5000; i++) console.log(i); return 'ok'");
		expect(result).toMatchObject({ ok: true, value: "ok" });
		expect(result.output).toHaveLength(5000);
		expect(result.output[4999]).toEqual({ type: "text", text: "4999", console: true });
		expect(exchanges.length).toBeLessThanOrEqual(6);
	});

	it("caps the interrupt budget and memory at the remote's limits", async () => {
		const { remote } = recordingRemote({ maxInterruptBudget: 1_000, maxMemoryLimitBytes: 8 * 1024 * 1024 });
		const sandbox = new RemoteCodemodeSandbox({ remote: () => remote, interruptBudget: 1e9 });
		expect(await sandbox.execute("while (true) {}")).toMatchObject({
			ok: false,
			error: { kind: "timeout", message: "Execution exceeded its interrupt budget of 1000" },
		});
		const memory = await sandbox.execute(
			"const parts = []; for (;;) parts.push('x'.repeat(1 << 20) + parts.length);",
		);
		expect(memory).toMatchObject({ ok: false });
		expect(JSON.stringify(memory)).toContain("out of memory");
	});

	it("applies the remote's memory limit when the request asks for none a VM can have", async () => {
		// QuickJS truncates to an integer and reads 0 as no limit: 0, NaN and 0.5 lift it, a negative number or one past
		// 32 bits wraps around. The sandbox refuses such a limit, so the request is forged on the way to the remote.
		for (const memoryLimitBytes of [0, 0.5, -1, Number.NaN, 2 ** 32 + 1000]) {
			const { remote } = recordingRemote({ maxMemoryLimitBytes: 8 * 1024 * 1024 });
			const forged: CodemodeRemote = {
				execute: (request, exchange) =>
					remote.execute({ ...request, data: { ...request.data, memoryLimitBytes } }, exchange),
			};
			const sandbox = new RemoteCodemodeSandbox({ remote: () => forged });
			const result = await sandbox.execute(
				"const parts = []; for (let i = 0; i < 32; i++) parts.push('x'.repeat(1 << 20) + i); return parts.length",
			);
			expect(result, String(memoryLimitBytes)).toMatchObject({ ok: false });
			expect(JSON.stringify(result), String(memoryLimitBytes)).toContain("out of memory");
		}
	});

	it("rejects an interrupt budget that is not a positive safe integer", () => {
		const { remote } = recordingRemote();
		for (const interruptBudget of INVALID_BUDGETS) {
			expect(
				() => new RemoteCodemodeSandbox({ remote: () => remote, interruptBudget }),
				String(interruptBudget),
			).toThrow(`interruptBudget must be a positive safe integer, got ${interruptBudget}`);
		}
		for (const interruptBudget of [1, 1e9]) {
			expect(
				() => new RemoteCodemodeSandbox({ remote: () => remote, interruptBudget }),
				String(interruptBudget),
			).not.toThrow();
		}
	});

	it("applies the remote's interrupt budget when the request names one that is not a positive safe integer", async () => {
		// The sandbox refuses such a budget, so the request is forged on the way to the remote, which has no limits of
		// its own: its budget is `DEFAULT_INTERRUPT_BUDGET`.
		for (const interruptBudget of [Number.NaN, 0]) {
			const { remote } = recordingRemote();
			const forged: CodemodeRemote = {
				execute: (request, exchange) => remote.execute({ ...request, interruptBudget }, exchange),
			};
			const sandbox = new RemoteCodemodeSandbox({ remote: () => forged });
			const result = await sandbox.execute('for (let i = 0; i < 1e6; i++); return "done"');
			expect(result, String(interruptBudget)).toMatchObject({ ok: true, value: "done" });
		}
	});

	// An operator's typo must not lift a limit: QuickJS reads a memory limit of 0 or NaN as none, and a budget of NaN or 0
	// times every script out at its first poll. The request fails instead, naming the field.
	it("fails every request when the operator's limits are not usable", async () => {
		const memoryLimits = [0, 0.5, -1, Number.NaN, 2 ** 32 + 1000];
		for (const maxMemoryLimitBytes of memoryLimits) {
			const { remote } = recordingRemote({ maxMemoryLimitBytes });
			const sandbox = new RemoteCodemodeSandbox({ remote: () => remote });
			expect(await sandbox.execute("return 1"), String(maxMemoryLimitBytes)).toMatchObject({
				ok: false,
				error: {
					kind: "sandbox",
					message: `maxMemoryLimitBytes must be a number of bytes from 1 to 4294967295, got ${maxMemoryLimitBytes}`,
				},
			});
		}
		for (const maxInterruptBudget of INVALID_BUDGETS) {
			const { remote } = recordingRemote({ maxInterruptBudget });
			const sandbox = new RemoteCodemodeSandbox({ remote: () => remote });
			expect(await sandbox.execute("return 1"), String(maxInterruptBudget)).toMatchObject({
				ok: false,
				error: {
					kind: "sandbox",
					message: `maxInterruptBudget must be a positive safe integer, got ${maxInterruptBudget}`,
				},
			});
		}
		const { remote } = recordingRemote({ maxInterruptBudget: 1_000_000, maxMemoryLimitBytes: 64 * 1024 * 1024 });
		expect(await new RemoteCodemodeSandbox({ remote: () => remote }).execute("return 1")).toMatchObject({
			ok: true,
			value: 1,
		});
	});

	it("tells the remote to stop when the caller aborts", async () => {
		const { remote, served } = recordingRemote();
		let started: () => void = () => {};
		const call = new Promise<void>((resolve) => {
			started = resolve;
		});
		const sandbox = new RemoteCodemodeSandbox({
			remote: () => remote,
			tools: [
				{
					name: "hang",
					execute: () => {
						started();
						return new Promise(() => {});
					},
				},
			],
		});
		const controller = new AbortController();
		const pending = sandbox.execute("await tools.hang(); return 'never'", { signal: controller.signal });
		await call;
		controller.abort();
		expect(await pending).toMatchObject({ ok: false, error: { kind: "aborted" } });
		// The remote's pending exchange is answered with "stop", so its VM is disposed and execute() returns.
		await Promise.all(served);
	});

	it("reports a failing or vanishing remote as a sandbox error", async () => {
		const failing = new RemoteCodemodeSandbox({
			remote: () => ({ execute: () => Promise.reject(new Error("object reset")) }),
		});
		expect(await failing.execute("return 1")).toMatchObject({
			ok: false,
			error: { kind: "sandbox", message: "Remote sandbox failed: object reset" },
		});

		const silent = new RemoteCodemodeSandbox({ remote: () => ({ execute: () => Promise.resolve() }) });
		expect(await silent.execute("return 1")).toMatchObject({
			ok: false,
			error: { kind: "sandbox", message: "Remote sandbox returned before the script settled" },
		});

		const unreachable = new RemoteCodemodeSandbox({
			remote: () => {
				throw new Error("no binding");
			},
		});
		expect(await unreachable.execute("return 1")).toMatchObject({
			ok: false,
			error: { kind: "sandbox", message: "Failed to reach the remote sandbox: no binding" },
		});
	});

	// A failure without an error used to end the execution as a success, and any other error was passed on as it came.
	it.each([
		["no error", { type: "failure" }],
		["a null error", { type: "failure", error: null }],
		["an error that is not an object", { type: "failure", error: "x" }],
		["an unknown kind", { type: "failure", error: { kind: "boom", message: "m" } }],
		["a message that is not a string", { type: "failure", error: { kind: "script", message: 5 } }],
		["a name that is not a string", { type: "failure", error: { kind: "script", message: "m", name: 5 } }],
		["a stack that is not a string", { type: "failure", error: { kind: "script", message: "m", stack: 5 } }],
	])("fails as a sandbox error when the remote sends a failure with %s", async (_name, failure) => {
		const sandbox = new RemoteCodemodeSandbox({ remote: () => forgedRemote([failure]) });
		expect(await sandbox.execute("return 1")).toMatchObject({
			ok: false,
			error: { kind: "sandbox", message: "Remote sandbox sent a malformed failure" },
		});
	});

	it("keeps only the known fields of a remote's failure", async () => {
		const error = { kind: "timeout", message: "budget", name: "Error", stack: "Error: budget", extra: 1 };
		const sandbox = new RemoteCodemodeSandbox({ remote: () => forgedRemote([{ type: "failure", error }]) });
		expect(await sandbox.execute("return 1")).toEqual({
			ok: false,
			error: { kind: "timeout", message: "budget", name: "Error", stack: "Error: budget" },
			output: [],
			calls: [],
		});
	});
});

describe("bridge message guards", () => {
	it("accept only the tagged messages of their direction, from any wire value", () => {
		for (const type of ["call", "output", "done", "crash", "started", "idle"]) {
			expect(isWorkerToHostMessage({ type }), type).toBe(true);
			expect(isHostToWorkerMessage({ type }), type).toBe(false);
		}
		expect(isHostToWorkerMessage({ type: "result" })).toBe(true);
		expect(isWorkerToHostMessage({ type: "result" })).toBe(false);
		for (const value of [undefined, null, 0, "call", [], {}, { type: 1 }, { Type: "call" }, { type: "failure" }]) {
			expect(isWorkerToHostMessage(value), JSON.stringify(value)).toBe(false);
			expect(isHostToWorkerMessage(value), JSON.stringify(value)).toBe(false);
		}
	});

	// The tag guards check only `type`. A forged message stops the execution before its fields are used, so its output
	// item or call is not recorded and the valid `done` after it is ignored.
	it.each([
		["call", "id", { type: "call", id: "x", target: "tool", name: "echo", args: "{}" }],
		["output", "item", { type: "output", item: 5 }],
		["crash", "message", { type: "crash", message: 5 }],
		["done", "value", { type: "done", ok: true, value: 5, writes: "[]" }],
		["idle", "seq", { type: "idle", seq: -1, issued: 0 }],
	])("fail the execution on a %s message whose %s has the wrong type", async (type, field, message) => {
		const done = { type: "done", ok: true, value: '"ok"', writes: "[]" };
		const sandbox = new RemoteCodemodeSandbox({ remote: () => forgedRemote([message, done]) });
		expect(await sandbox.execute("return 1")).toMatchObject({
			ok: false,
			error: {
				kind: "sandbox",
				message: expect.stringMatching(`^Sandbox bridge broken: malformed ${type} message: ${field}\\.`),
			},
			output: [],
			calls: [],
		});
	});
});

describe("loadQuickJSWasm", () => {
	it("retries a failed load on the next call and keeps a successful one", async () => {
		const dir = await mkdtemp(join(tmpdir(), "codemode-wasm-"));
		try {
			const path = join(dir, "quickjs.wasm");
			await expect(loadQuickJSWasm(path)).rejects.toThrow(/ENOENT/);
			await copyFile(createRequire(import.meta.url).resolve("quickjs-wasi/quickjs.wasm"), path);
			const module = await loadQuickJSWasm(path);
			expect(await loadQuickJSWasm(path)).toBe(module);
		} finally {
			await rm(dir, { recursive: true });
		}
	});
});
