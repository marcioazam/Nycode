// A checkpoint is task data stored as JSON: a phase the definition does not have faults the task, by name (U08-P1A-006).
import { defineTask, MemoryStorage } from "@nycode/durable";
import { describe, expect, it } from "vitest";
import { context } from "../../support/session-support.ts";
import { openTasks } from "../../support/task-support.ts";

/** Commits a checkpoint naming `target`, which the definition has no handler for. */
function goesTo(name: string, target: string) {
	return defineTask<null, { phase: string }, null>({
		name,
		version: 1,
		initial: () => ({ phase: "start" }),
		phases: {
			start: async (_task, runtime, ctx) => {
				await runtime.commit(() => ({ status: "running", checkpoint: { phase: target } }), ctx);
			},
		},
		abort: async (_task, runtime, ctx) =>
			runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), ctx),
	});
}

describe("a checkpoint naming a phase the task does not have", () => {
	it.each([
		["missing", "test.unknown-phase.missing"],
		// Inherited from Object.prototype: a plain index would find a function and call it.
		["toString", "test.unknown-phase.inherited"],
	])("faults the task naming the phase %s", async (target, name) => {
		// Expected red without the fix: the fault message lacks `has no phase "<target>"` (a TypeError for "missing",
		// "returned without durable progress" for "toString").
		const Task = goesTo(name, target);
		const { harness } = await openTasks(new MemoryStorage(), [Task]);
		try {
			const root = await harness.root(context);
			const id = await root.commit(
				(tx) => tx.createTask(Task, null, { ownership: { kind: "conversation" } }),
				context,
			);
			harness.resume();
			const done = await harness.waitForTask(id, context);
			expect(done.state.outcome.status).toBe("faulted");
			expect(JSON.stringify(done.state.outcome)).toContain(`Task ${name} has no phase \\"${target}\\"`);
		} finally {
			await harness.close(context);
		}
	});
});
