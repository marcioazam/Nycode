import { afterEach, describe, expect, it, vi } from "vitest";
import { RemoteCodemodeSandbox } from "../src/index.ts";

// cloudflare.ts only runs in workerd: Wrangler supplies `cloudflare:workers` and turns the `.wasm`
// import into a compiled module. These stubs stand in for both; the module is the real QuickJS one.
const stubs = vi.hoisted(() => ({ serve: vi.fn() }));

vi.mock("cloudflare:workers", () => ({
	DurableObject: class {
		ctx: unknown;
		env: unknown;
		constructor(ctx: unknown, env: unknown) {
			this.ctx = ctx;
			this.env = env;
		}
	},
}));
vi.mock("quickjs-wasi/quickjs.wasm", async () => {
	const { loadQuickJSWasm: load } = await import("../src/wasm.ts");
	return { default: await load() };
});
vi.mock("../src/runtime/remote.ts", async (importOriginal) => {
	const original = await importOriginal<typeof import("../src/runtime/remote.ts")>();
	stubs.serve.mockImplementation(original.serveCodemodeRemote);
	return { ...original, serveCodemodeRemote: stubs.serve };
});

const { CodemodeSandboxDurableObject, createInlineCodemodeSandbox } = await import("../src/cloudflare.ts");
const { DEFAULT_INTERRUPT_BUDGET } = await import("../src/runtime/inline.ts");

afterEach(() => stubs.serve.mockClear());

describe("cloudflare entry", () => {
	it("re-exports the portable API", async () => {
		const cloudflare = await import("../src/cloudflare.ts");
		expect(cloudflare.RemoteCodemodeSandbox).toBe(RemoteCodemodeSandbox);
		// The Node-only wasm loader stays out of the Workers entry.
		expect("loadQuickJSWasm" in cloudflare).toBe(false);
	});

	describe("createInlineCodemodeSandbox", () => {
		it("runs scripts with the bundled QuickJS module and the given tools", async () => {
			const sandbox = createInlineCodemodeSandbox({
				tools: [{ name: "double", execute: (args) => (args as { n: number }).n * 2 }],
			});
			try {
				expect(await sandbox.execute("return await tools.double({ n: 21 })")).toMatchObject({
					ok: true,
					value: 42,
				});
			} finally {
				await sandbox.close();
			}
		});

		it("stops a runaway script at the interrupt budget the caller gives", async () => {
			const sandbox = createInlineCodemodeSandbox({ interruptBudget: 2000 });
			try {
				expect(await sandbox.execute("for (;;) {}")).toMatchObject({ ok: false, error: { kind: "timeout" } });
			} finally {
				await sandbox.close();
			}
		});
	});

	describe("CodemodeSandboxDurableObject", () => {
		const remote = (object: InstanceType<typeof CodemodeSandboxDurableObject>) =>
			new RemoteCodemodeSandbox({ remote: () => object });

		it("runs a script for RemoteCodemodeSandbox with the compiled module and its default limits", async () => {
			const sandbox = remote(new CodemodeSandboxDurableObject({}, {}));
			try {
				expect(await sandbox.execute("return 1 + 1")).toMatchObject({ ok: true, value: 2 });
			} finally {
				await sandbox.close();
			}
			expect(stubs.serve).toHaveBeenCalledTimes(1);
			expect(stubs.serve.mock.calls[0]?.[2]).toEqual({
				wasm: expect.any(Object),
				maxInterruptBudget: DEFAULT_INTERRUPT_BUDGET,
				maxMemoryLimitBytes: 32 * 1024 * 1024,
			});
		});

		it("uses the limits a subclass overrides", async () => {
			class Limited extends CodemodeSandboxDurableObject {
				protected override maxInterruptBudget = 1234;
				protected override maxMemoryLimitBytes = 5 * 1024 * 1024;
			}
			const sandbox = remote(new Limited({}, {}));
			try {
				// 1234 polls end a runaway loop long before the 10 s deadline.
				expect(await sandbox.execute("for (;;) {}")).toMatchObject({ ok: false, error: { kind: "timeout" } });
			} finally {
				await sandbox.close();
			}
			expect(stubs.serve.mock.calls[0]?.[2]).toMatchObject({
				maxInterruptBudget: 1234,
				maxMemoryLimitBytes: 5 * 1024 * 1024,
			});
		});
	});
});
