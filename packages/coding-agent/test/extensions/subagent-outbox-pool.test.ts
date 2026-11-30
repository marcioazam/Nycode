import { afterEach, describe, expect, it, vi } from "vitest";
import {
	CompletionOutbox,
	type FlushedBatch,
	TurnGroupJoin,
} from "../../src/extensions/subagent/fleet/outbox/outbox.ts";
import { SubagentConcurrencyPool } from "../../src/extensions/subagent/nesting/pool.ts";

describe("subagent CompletionOutbox, TurnGroupJoin, and anti-deadlock pool (Achado 15)", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	describe("CompletionOutbox & TurnGroupJoin", () => {
		it("coalesces multiple completions in the same turn group into a single delivery", () => {
			vi.useFakeTimers();
			const flushed: FlushedBatch[] = [];
			const outbox = new TurnGroupJoin((batch) => flushed.push(batch), {
				debounceMs: 200,
				groupTimeoutMs: 30_000,
				stragglerWindowMs: 15_000,
			});

			outbox.registerGroup("turn-1", ["bg-1", "bg-2", "bg-3"]);
			outbox.enqueue({ runId: "bg-1", agent: "Explore", state: "done", text: "result 1", completedAt: 100 });
			outbox.enqueue({ runId: "bg-2", agent: "Plan", state: "done", text: "result 2", completedAt: 200 });
			expect(flushed).toHaveLength(0);
			expect(outbox.pendingCount()).toBe(2);

			outbox.enqueue({ runId: "bg-3", agent: "Worker", state: "done", text: "result 3", completedAt: 300 });
			expect(flushed).toHaveLength(1);
			expect(flushed[0].reason).toBe("group_complete");
			expect(flushed[0].entries).toHaveLength(3);
			expect(flushed[0].text).toContain("3 background subagent runs completed");
			expect(outbox.hasPending()).toBe(false);
			outbox.dispose();
		});

		it("flushes partial group on groupTimeoutMs and coalesces late stragglers", () => {
			vi.useFakeTimers();
			const flushed: FlushedBatch[] = [];
			const outbox = new CompletionOutbox((batch) => flushed.push(batch), {
				debounceMs: 200,
				groupTimeoutMs: 5_000,
				stragglerWindowMs: 1_000,
			});

			outbox.registerGroup("turn-2", ["bg-a", "bg-b", "bg-c"]);
			outbox.enqueue({ runId: "bg-a", agent: "A", state: "done", text: "ok A", completedAt: 100 });
			vi.advanceTimersByTime(5_000);
			expect(flushed).toHaveLength(1);
			expect(flushed[0].reason).toBe("group_timeout");
			expect(flushed[0].entries.map((e) => e.runId)).toEqual(["bg-a"]);

			// Late stragglers arrive close together
			outbox.enqueue({ runId: "bg-b", agent: "B", state: "done", text: "ok B", completedAt: 5100 });
			outbox.enqueue({ runId: "bg-c", agent: "C", state: "done", text: "ok C", completedAt: 5150 });
			expect(flushed).toHaveLength(2);
			expect(flushed[1].reason).toBe("straggler");
			expect(flushed[1].entries.map((e) => e.runId)).toEqual(["bg-b", "bg-c"]);
			outbox.dispose();
		});

		it("debounces ungrouped runs (200 ms) and drains deterministically on agent_before_settle", () => {
			vi.useFakeTimers();
			const flushed: FlushedBatch[] = [];
			const outbox = new CompletionOutbox((batch) => flushed.push(batch), { debounceMs: 200 });

			outbox.enqueue({ runId: "bg-x", agent: "X", state: "done", text: "done X", completedAt: 10 });
			outbox.enqueue({ runId: "bg-y", agent: "Y", state: "done", text: "done Y", completedAt: 20 });
			expect(flushed).toHaveLength(0);
			expect(outbox.hasPending()).toBe(true);

			// Headless drain at agent_before_settle consumes pending completions directly
			const drained = outbox.drainForBeforeSettle();
			expect(drained?.reason).toBe("drain");
			expect(drained?.entries.map((e) => e.runId)).toEqual(["bg-x", "bg-y"]);
			expect(outbox.hasPending()).toBe(false);

			vi.advanceTimersByTime(500);
			expect(flushed).toHaveLength(0);
			outbox.dispose();
		});
	});

	describe("SubagentConcurrencyPool anti-deadlock", () => {
		it("queues foreground/background at depth 0, but immediately rejects saturated nested spawns (depth >= 1)", async () => {
			const pool = new SubagentConcurrencyPool({ maxForeground: 1, maxBackground: 1, maxNested: 2 });

			// Foreground queueable
			const fg1 = pool.tryAcquire({ depth: 0, background: false });
			expect(fg1.kind).toBe("admitted");
			const fg2 = pool.tryAcquire({ depth: 0, background: false });
			expect(fg2).toEqual({ kind: "queued", position: 1, pool: "foreground" });

			let fgWaiterAdmitted = false;
			const waiterPromise = pool.acquireOrWait({ depth: 0, background: false }).then((res) => {
				fgWaiterAdmitted = res.kind === "admitted";
				return res;
			});
			expect(fgWaiterAdmitted).toBe(false);
			if (fg1.kind === "admitted") pool.release(fg1.slotId);
			const awaited = await waiterPromise;
			expect(awaited.kind).toBe("admitted");
			if (awaited.kind === "admitted") pool.release(awaited.slotId);

			// Nested pool: queue-less anti-deadlock
			const n1 = pool.tryAcquire({ depth: 1, background: false });
			const n2 = pool.tryAcquire({ depth: 2, background: true });
			expect(n1.kind).toBe("admitted");
			expect(n2.kind).toBe("admitted");

			const n3 = pool.tryAcquire({ depth: 1, background: false });
			expect(n3).toEqual({
				kind: "rejected_anti_deadlock",
				depth: 1,
				activeNested: 2,
				maxNested: 2,
			});

			// acquireOrWait also rejects immediately without blocking for depth >= 1
			const n4 = await pool.acquireOrWait({ depth: 2, background: false });
			expect(n4).toEqual({
				kind: "rejected_anti_deadlock",
				depth: 2,
				activeNested: 2,
				maxNested: 2,
			});

			if (n1.kind === "admitted") pool.release(n1.slotId);
			const n5 = pool.tryAcquire({ depth: 1, background: false });
			expect(n5.kind).toBe("admitted");
		});
	});
});
