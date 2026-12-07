// A part's effects and `again` (`agent-parts.ts`, `installs.ts`; target §6): every call into a part guarded per
// kind; effects run once per kind and part, after the install that holds the new tasks back; a failed effect reported
// and run again at the part's next call; `again` calls only its part again and its stop runs once the part is
// replaced or closed.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, untilAborted } from "@earendil-works/p4/v1";
import type { Extension, HarnessPart } from "@earendil-works/p4/v1/worker";
import {
	agentParts,
	CHOSEN,
	errors,
	held,
	holdingOf,
	NO_INTERFACES,
	names,
	partsOf,
	registry,
	settled,
	task,
	tool,
} from "./shared.ts";

describe("effects", () => {
	it("runs a part's effect once before its new tasks are installed; ready waits for it", async () => {
		const parts = agentParts();
		const old = task("test.old");
		const renamed = task("test.renamed");
		const ran = Promise.withResolvers<void>();
		let effects = 0;
		const effect: NonNullable<HarnessPart["effect"]> = async (h, ctx) => {
			effects++;
			assert.equal(typeof h.commit, "function");
			assert.equal((h as unknown as { submit?: unknown }).submit, undefined);
			await h.inspect(ctx);
			await ran.promise;
		};
		parts.apply(holdingOf({}), partsOf({ a: () => ({ tasks: [old] }) }), NO_INTERFACES);
		const table = partsOf({ a: () => ({ tasks: [old, renamed], effect }) });
		parts.apply(holdingOf({ a: [held("x")] }), table, NO_INTERFACES);
		assert.deepEqual(registry.snapshot().extension("a")?.tasks, [old]);
		let ready = false;
		const waiting = parts
			.ready(context, () => CHOSEN)
			.then(() => {
				ready = true;
			});
		await Promise.resolve();
		assert.equal(ready, false);
		ran.resolve();
		await waiting;
		assert.deepEqual(registry.snapshot().extension("a")?.tasks, [old, renamed]);
		parts.apply(holdingOf({ a: [held("y")] }), table, NO_INTERFACES);
		assert.equal(effects, 1);
	});

	it("reports a failed effect, keeps the new tasks out, and runs it again at the part's next call", async () => {
		const parts = agentParts();
		let fail = true;
		const effect: NonNullable<HarnessPart["effect"]> = async () => {
			if (fail) throw new Error("effect failed");
		};
		const table = partsOf({ a: () => ({ tasks: [task("test.new")], effect }) });
		parts.apply(holdingOf({ a: [held("x")] }), table, NO_INTERFACES);
		await parts.ready(context, () => CHOSEN);
		assert.deepEqual(registry.snapshot().extension("a")?.tasks, []);
		assert.ok(errors.some((line) => String(line).includes("effect failed")));
		fail = false;
		parts.apply(holdingOf({ a: [held("y")] }), table, NO_INTERFACES);
		await parts.ready(context, () => CHOSEN);
		assert.deepEqual(
			registry
				.snapshot()
				.extension("a")
				?.tasks?.map(({ definition }) => definition.name),
			["test.new"],
		);
	});
});
describe("again", () => {
	it("calls only that part again when it asks, and stops following once replaced or closed", () => {
		const parts = agentParts();
		const calls: string[] = [];
		let refresh: (() => void) | undefined;
		let stops = 0;
		const table = partsOf({
			a: () => {
				calls.push("a");
				return {
					again: (r) => {
						refresh = r;
						return () => void stops++;
					},
				};
			},
			b: () => {
				calls.push("b");
				return {};
			},
		});
		parts.apply(holdingOf({}), table, NO_INTERFACES);
		calls.length = 0;
		refresh?.();
		assert.deepEqual(calls, ["a"]);
		assert.equal(stops, 1);
		parts.close();
		assert.equal(stops, 2);
		refresh?.();
		assert.deepEqual(calls, ["a"]);
	});
});
describe("calls into a part, guarded per kind", () => {
	it("gives a kind whose `again` throws nothing; the others keep theirs", () => {
		const parts = agentParts();
		parts.apply(
			holdingOf({}),
			partsOf({
				a: () => ({
					tools: [tool("a_tool")],
					again: () => {
						throw new Error("again broke");
					},
				}),
				b: () => ({}),
			}),
			NO_INTERFACES,
		);
		assert.deepEqual(names(), ["b"]);
		assert.ok(errors.some((line) => String(line).includes("again broke")));
	});

	it("takes a refresh `again` asks for while it attaches, after the apply", () => {
		const parts = agentParts();
		let value = "old";
		let calls = 0;
		parts.apply(
			holdingOf({}),
			partsOf({
				a: () => {
					calls++;
					return {
						namespace: { name: "ns", description: value },
						again: (refresh) => {
							if (value === "old") {
								value = "new";
								refresh();
							}
							return () => {};
						},
					};
				},
			}),
			NO_INTERFACES,
		);
		assert.equal(calls, 2);
		assert.equal(registry.snapshot().extension("a")?.namespace?.description, "new");
	});

	it("reports a throwing stop and goes on", () => {
		const parts = agentParts();
		const table = (description: string) =>
			partsOf({
				a: () => ({
					namespace: { name: "a", description },
					again: () => () => {
						throw new Error("stop broke");
					},
				}),
				b: () => ({}),
			});
		parts.apply(holdingOf({}), table("one"), NO_INTERFACES);
		parts.apply(holdingOf({ a: [held("x")] }), table("two"), NO_INTERFACES);
		assert.equal(registry.snapshot().extension("a")?.namespace?.description, "two");
		parts.close();
		assert.ok(errors.some((line) => String(line).includes("stop broke")));
	});

	it("calls nothing for a refresh of a result already replaced", () => {
		const parts = agentParts();
		const refreshes: (() => void)[] = [];
		let calls = 0;
		const table = partsOf({
			a: () => {
				calls++;
				return {
					again: (refresh) => {
						refreshes.push(refresh);
						return () => {};
					},
				};
			},
		});
		parts.apply(holdingOf({}), table, NO_INTERFACES);
		parts.apply(holdingOf({ a: [held("x")] }), table, NO_INTERFACES);
		calls = 0;
		refreshes[0]!();
		assert.equal(calls, 0);
		refreshes[1]!();
		assert.equal(calls, 1);
	});
});
describe("effects, once per kind and part", () => {
	it("runs an effect written inline in the part once, after its install, then installs every task", async () => {
		const parts = agentParts();
		const work = task("test.work");
		let runs = 0;
		let installedAtRun: Extension | undefined;
		const table = partsOf({
			a: () => ({
				tasks: [work],
				effect: async () => {
					runs++;
					installedAtRun = registry.snapshot().extension("a");
				},
			}),
		});
		parts.apply(holdingOf({}), table, NO_INTERFACES);
		await parts.ready(context, () => CHOSEN);
		await settled();
		assert.equal(runs, 1);
		assert.deepEqual(installedAtRun?.tasks, []);
		assert.deepEqual(registry.snapshot().extension("a")?.tasks, [work]);
		parts.apply(holdingOf({ a: [held("x")] }), table, NO_INTERFACES);
		await parts.ready(context, () => CHOSEN);
		assert.equal(runs, 1);
		assert.deepEqual(registry.snapshot().extension("a")?.tasks, [work]);
	});

	it("runs no effect for a refused install, and catches an effect's synchronous throw", async () => {
		const parts = agentParts();
		let refused = 0;
		parts.apply(
			holdingOf({}),
			partsOf({
				a: () => ({
					tasks: [task("test.a")],
					effect: () => {
						throw new Error("effect threw");
					},
				}),
				b: () => ({
					prompt: [{ key: "Bad Key" }] as never,
					effect: async () => {
						refused++;
					},
				}),
			}),
			NO_INTERFACES,
		);
		await parts.ready(context, () => CHOSEN);
		assert.equal(refused, 0);
		assert.ok(errors.some((line) => String(line).includes("effect threw")));
		assert.deepEqual(registry.snapshot().extension("a")?.tasks, []);
	});

	it("installs nothing for an effect that returns after the harness closed", async () => {
		const parts = agentParts();
		let cancelled = false;
		parts.apply(
			holdingOf({}),
			partsOf({
				k: () => ({
					tasks: [task("test.work")],
					// Returns normally once aborted, as an effect that ignores its signal's reason would.
					effect: async (_h, ctx) => {
						await untilAborted(ctx);
						cancelled = true;
					},
				}),
			}),
			NO_INTERFACES,
		);
		assert.deepEqual(registry.snapshot().extension("k")?.tasks, []);
		parts.close();
		await settled();
		assert.deepEqual({ cancelled, tasks: registry.snapshot().extension("k")?.tasks }, { cancelled: true, tasks: [] });
	});

	it("runs the effect again for a new part function (a reload), ending the old one's", async () => {
		const parts = agentParts();
		const aborted: boolean[] = [];
		const latch = Promise.withResolvers<void>();
		const part = () => (): HarnessPart => ({
			effect: async (_h, ctx) => {
				await Promise.race([latch.promise, untilAborted(ctx)]);
				aborted.push(ctx.abortSignal?.aborted === true);
			},
		});
		parts.apply(holdingOf({}), partsOf({ a: part() }), NO_INTERFACES);
		parts.apply(holdingOf({}), partsOf({ a: part() }), NO_INTERFACES);
		await settled();
		latch.resolve();
		await parts.ready(context, () => CHOSEN);
		assert.deepEqual(aborted, [true, false]);
	});
});
