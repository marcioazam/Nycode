import { describe, expect, it } from "vitest";
import { CodemodeSandbox, InlineCodemodeSandbox, loadQuickJSWasm } from "../../src/index.ts";

const MIB = 1024 * 1024;

/** Each case holds up to ~300 MiB of strings (1.16 s at worst under load): well past vitest's 5 s default on a slow runner. */
const ALLOCATION_TIMEOUT = { timeout: 30_000 };

/** Holds `mib` distinct 1 MiB strings at once, so the VM heap grows by about that much. */
const allocate = (mib: number) =>
	`const held = []; for (let i = 0; i < ${mib}; i++) held.push("x".repeat(${MIB}) + i); return held.length`;

/** An absent option, not `undefined`: the package type-checks with `exactOptionalPropertyTypes`. */
const limit = (memoryLimitBytes?: number) => (memoryLimitBytes === undefined ? {} : { memoryLimitBytes });

const BACKENDS = {
	worker: (memoryLimitBytes?: number) => new CodemodeSandbox({ timeoutMs: 60_000, ...limit(memoryLimitBytes) }),
	inline: (memoryLimitBytes?: number) =>
		new InlineCodemodeSandbox({
			wasm: loadQuickJSWasm(),
			timeoutMs: 60_000,
			interruptBudget: 50_000_000,
			...limit(memoryLimitBytes),
		}),
};

describe.each(Object.entries(BACKENDS))("%s backend default memory limit", (_name, create) => {
	it("stops a script that holds more than 256 MiB when the caller sets no limit", ALLOCATION_TIMEOUT, async () => {
		const sandbox = create();
		try {
			expect(await sandbox.execute(allocate(300))).toMatchObject({
				ok: false,
				error: { kind: "sandbox", message: expect.stringContaining("out of memory") },
			});
			expect(await sandbox.execute(allocate(100))).toMatchObject({ ok: true, value: 100 });
		} finally {
			await sandbox.close();
		}
	});

	it("keeps an explicit limit, lower than the default", ALLOCATION_TIMEOUT, async () => {
		const sandbox = create(32 * MIB);
		try {
			expect(await sandbox.execute(allocate(64))).toMatchObject({ ok: false, error: { kind: "sandbox" } });
		} finally {
			await sandbox.close();
		}
	});

	it("keeps an explicit limit, higher than the default", ALLOCATION_TIMEOUT, async () => {
		const sandbox = create(1024 * MIB);
		try {
			expect(await sandbox.execute(allocate(300))).toMatchObject({ ok: true, value: 300 });
		} finally {
			await sandbox.close();
		}
	});

	it("lets 4294967295 ask for the maximum", ALLOCATION_TIMEOUT, async () => {
		const sandbox = create(0xffff_ffff);
		try {
			expect(await sandbox.execute(allocate(300))).toMatchObject({ ok: true, value: 300 });
		} finally {
			await sandbox.close();
		}
	});
});
