import { describe, expect, it } from "vitest";
import { describeEachBackend } from "./backends.ts";

describeEachBackend(({ createSandbox, newSandbox }) => {
	describe("store and load", () => {
		it("reads the snapshot and reports writes", async () => {
			const sandbox = createSandbox();
			const result = await sandbox.execute(
				`
				const seen = load("counter");
				store("counter", seen + 1);
				store("list", [1, { a: null }]);
				store("old", undefined);
				return [seen, load("counter"), load("missing"), load("old")];
			`,
				{ store: { counter: 41, old: "x" } },
			);
			expect(result).toMatchObject({
				ok: true,
				// undefined array elements become null in the JSON round trip of the return value.
				value: [41, 42, null, null],
				storeWrites: { set: { counter: 42, list: [1, { a: null }] }, delete: ["old"] },
			});
		});

		it("returns copies, so mutating a loaded value does not change the store", async () => {
			const sandbox = createSandbox();
			const result = await sandbox.execute(
				`const value = load("obj"); value.a = 2; const kept = { b: 1 }; store("kept", kept); kept.b = 2;
				return [load("obj").a, load("kept").b];`,
				{ store: { obj: { a: 1 } } },
			);
			expect(result).toMatchObject({ ok: true, value: [1, 1], storeWrites: { set: { kept: { b: 1 } } } });
		});

		it("rejects invalid keys, values, and oversized writes inside the script", async () => {
			const sandbox = createSandbox();
			const result = await sandbox.execute(`
				const attempt = (fn) => { try { fn(); return "ok"; } catch (error) { return error.name; } };
				return [
					attempt(() => store(1, "x")),
					attempt(() => load({})),
					attempt(() => store("fn", () => 1)),
					attempt(() => store("big", "x".repeat(300 * 1024))),
					attempt(() => { for (let i = 0; i < 8; i++) store("k" + i, "x".repeat(200 * 1024)); }),
				];
			`);
			expect(result).toMatchObject({
				ok: true,
				value: ["TypeError", "TypeError", "TypeError", "RangeError", "RangeError"],
			});
		});

		it("bounds the keys of removals by the total store limit", async () => {
			const sandbox = createSandbox();
			const result = await sandbox.execute(`
				store("a", 1);
				for (let i = 0; i < 5; i++) store("removed-key-" + i, undefined);
				store("a", undefined);
				store("a", undefined);
				let error;
				try { for (let i = 0; i < 100000; i++) store("removed-key-" + i, undefined); } catch (e) { error = e; }
				return [error?.name, String(error?.message).includes("store is full")];
			`);
			expect(result).toMatchObject({ ok: true, value: ["RangeError", true] });
		});

		it("lets a key be removed and stored again without growing the total", async () => {
			const sandbox = createSandbox();
			const result = await sandbox.execute(
				`for (let i = 0; i < 50000; i++) { store("same-key-for-all-cycles", i); store("same-key-for-all-cycles", undefined); } return load("same-key-for-all-cycles");`,
			);
			expect(result).toMatchObject({ ok: true, storeWrites: { delete: ["same-key-for-all-cycles"] } });
		});

		it("explains oversized writes", async () => {
			const sandbox = createSandbox();
			const result = await sandbox.execute(`store("img", "x".repeat(300 * 1024));`);
			expect(result.ok).toBe(false);
			if (result.ok) return;
			expect(result.error.message).toContain('store("img") value has 307202 characters of JSON');
			expect(result.error.message).toContain("Show images with image()");
		});

		// `execute()` returns a promise, so a store the host cannot serialize rejects it instead of throwing at the call.
		it("rejects, without throwing at the call, a store that is not JSON", async () => {
			const sandbox = createSandbox();
			const cyclic: Record<string, unknown> = {};
			cyclic.self = cyclic;
			for (const store of [{ big: 1n }, { cyclic }]) {
				let pending: Promise<unknown> | undefined;
				expect(() => {
					pending = sandbox.execute("return 1", { store });
				}).not.toThrow();
				await expect(pending).rejects.toThrow(TypeError);
			}
			expect(await sandbox.execute("return load('a')", { store: { a: 1 } })).toMatchObject({ ok: true, value: 1 });
		});

		it("reserves the store and load names", () => {
			const execute = () => undefined;
			expect(() => newSandbox({ globals: [{ name: "store", execute }] })).toThrow(/Invalid global/);
			expect(() => newSandbox({ globals: [{ name: "load", execute }] })).toThrow(/Invalid global/);
		});

		// Assigning to `__proto__` on a plain object sets its prototype: the snapshot lost the key, and a write replaced
		// the prototype of `storeWrites.set` (CWE-1321).
		it("keeps __proto__ as a key of its own", async () => {
			const sandbox = createSandbox();
			const result = await sandbox.execute(
				'const seen = load("__proto__"); store("__proto__", { polluted: true }); return seen',
				{ store: Object.fromEntries([["__proto__", 1]]) },
			);
			expect(result).toMatchObject({ ok: true, value: 1 });
			if (!result.ok) return;
			const { set } = result.storeWrites;
			expect(Object.hasOwn(set, "__proto__")).toBe(true);
			expect(Object.getOwnPropertyDescriptor(set, "__proto__")?.value).toEqual({ polluted: true });
			expect(Object.getPrototypeOf(set)).toBe(Object.prototype);
		});
	});
});
