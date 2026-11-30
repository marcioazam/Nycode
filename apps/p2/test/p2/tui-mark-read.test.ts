// Regression test for S05B0-003: a failed SessionReads.markRead call must not wedge
// SessionsSurface.marked so the currently viewed answer is never retried.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SessionReads } from "../../plugins/search/contract.ts";
import { Sessions } from "../../plugins/sessions/contract.ts";
import sessionsTui from "../../plugins/sessions/tui.ts";
import { SessionStatus } from "../../plugins/status/contract.ts";
import { type Cell, poll } from "./helpers.ts";
import { SESSION, type Stub, topology } from "./tui-fixture.ts";

test("SessionsSurface retries markRead for the currently viewed answer after a failure", async (t) => {
	let attempts = 0;
	let failNext = true;
	let readsCell: Cell<Record<string, number>> | undefined;
	const server: Stub[] = [
		[
			Sessions,
			(_input, _principal, self) => ({
				variant: "owner",
				sessions: self.state([SESSION]),
				defaultCwd: self.state("/work"),
				defaultEnv: self.state(null),
				operations: self.state([]),
				dismissOperation: () => {},
				create: () => SESSION,
				relocate: () => {},
				rename: () => {},
				pin: () => {},
				archive: () => {},
				clone: () => SESSION,
				fork: () => SESSION,
				restore: () => {},
			}),
		],
		[
			SessionStatus,
			(_input, _principal, self) => ({
				variant: "reader",
				statuses: self.state({}),
			}),
		],
		[
			SessionReads,
			(_input, _principal, self) => {
				const answers = self.state<Record<string, number>>({ [SESSION.id]: 42 });
				readsCell = self.state<Record<string, number>>({});
				return {
					variant: "owner",
					answers,
					reads: readsCell,
					markRead: (
						args: { session: string; through: number },
						ctx: Parameters<NonNullable<typeof readsCell>["replace"]>[0],
					) => {
						attempts++;
						if (failNext) {
							failNext = false;
							throw new Error("transient markRead failure");
						}
						readsCell?.replace(ctx, { ...(readsCell.value ?? {}), [args.session]: args.through });
					},
				};
			},
		],
	];

	const ui = await topology(t, { server, worker: [], facets: [sessionsTui] });
	// First attempt fires automatically on viewing the main conversation and fails.
	await poll(() => attempts === 1, 3_000, "first markRead attempt runs");
	// Wait a beat for the rejection handler to settle.
	await new Promise((resolve) => setTimeout(resolve, 25));

	// Subsequent navigation/update while viewing the same answer must retry markRead instead of staying wedged.
	ui.runtime.navigate("sessions");
	ui.runtime.navigate("chat", SESSION.id, SESSION.main);
	await poll(() => attempts >= 2, 2_000, "markRead is retried after previous rejection");
	assert.equal(readsCell?.value?.[SESSION.id], 42);
});
