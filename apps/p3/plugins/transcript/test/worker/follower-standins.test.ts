// The transcript follower across minimal stand-in harnesses: replacement, superseded attachment and observer end.

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	contribute,
	defineFacet,
	type P3Principal,
	Transcript,
	until,
	type Writable,
	withGranted,
} from "@nycode/p3/v1";
import { type TestedPlugin, testPlugin } from "@nycode/p3/v1/testing";
import type { OpenHarness } from "@nycode/p3/v1/worker";
import { SessionHarness } from "@nycode/p3/v1/worker";
import { collected, within } from "../../../../test/until.ts";
import { sessionRow, standIns } from "../../../harness/test/stubs.ts";
import { at, fake, view } from "./support/fake-harness.ts";
import { OWNER, PLUGIN, SESSION, turn } from "./support/shared.ts";

describe("the follower across stand-in harnesses (Opus, round 1 of the follower)", () => {
	let control: { give?: (harness: OpenHarness | undefined) => void };
	let t: TestedPlugin<P3Principal>;

	beforeEach(async () => {
		control = {};
		const harness = defineFacet((host) => {
			host.serve(SessionHarness, { compose: (table) => table[0]?.value });
			contribute(host, "test.harness", (self) => {
				const given = self.writable<OpenHarness | undefined>(fake(at("A")));
				self.contribute(SessionHarness, given as Writable<OpenHarness>);
				control.give = (next) => given.set(next);
			});
		});
		const stand = standIns(sessionRow(SESSION, "/tmp"), []);
		t = await testPlugin(
			PLUGIN,
			{ kind: "worker", session: SESSION, stubs: [{ name: "test.harness", facet: harness }], server: stand.server },
			context,
		);
	});

	afterEach(() => t.close(context));

	const marker = (value: unknown) => (value as { marker?: string } | null)?.marker;

	// ERNDL-1289 round 1 (Astra M2): the first observation's view stayed in the follower while it waited for a next
	// harness.
	it("keeps no first view of a harness withdrawn while it attached, while it waits for the next", async () => {
		const entered = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		const detached = Promise.withResolvers<void>();
		let withdrawn: WeakRef<object> | undefined;
		control.give!(
			fake(async () => {
				entered.resolve();
				await gate.promise;
				const snapshot = view("withdrawn");
				withdrawn = new WeakRef(snapshot);
				return { value: snapshot, detach: () => detached.resolve() };
			}),
		);
		const reading = t.root(
			async (ctx) => withGranted(await ctx.get(Transcript, { session: SESSION }), "view")!.view.value,
			context,
			{ principal: OWNER },
		);
		await entered.promise;
		// Withdrawn while it attaches: its observation resolves after, and is let go of; no harness is given yet.
		control.give!(undefined);
		gate.resolve();
		await detached.promise;
		await turn();
		const goneWhileWaiting = await collected([withdrawn!]);
		control.give!(fake(at("usable")));
		assert.equal(marker(await reading), "usable");
		assert.equal(goneWhileWaiting, true);
	});

	describe("a harness given while its observation attaches", () => {
		it("shows the new harness's latest view when it changed while being attached", async () => {
			await t.root(
				async (ctx) => {
					const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), "view")!;
					await until(transcript.view, (v) => marker(v) === "A", within("A", ctx));
					// B's snapshot is B1; a commit lands while it attaches: "calls may come before the attaching promise
					// resolves; their ops apply from Observation.value" (Durable's Observer).
					control.give!(
						fake(async (_id, observer, c) => {
							observer.advance(
								{ kind: "value", value: view("B2"), ops: [["r", view("B2")]], retired: false },
								c,
							);
							return { value: view("B1"), detach: () => {} };
						}),
					);
					await new Promise((resolve) => setTimeout(resolve, 200));
					assert.equal(marker(transcript.view.value), "B2", "B's state is B2");
				},
				context,
				{ principal: OWNER },
			);
		});

		it("skips a superseded replacement's successful attachment (Astra, round 2 of the follower)", async () => {
			await t.root(
				async (ctx) => {
					const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), "view")!;
					const b = Promise.withResolvers<void>(),
						c = Promise.withResolvers<void>();
					const arrivedB = Promise.withResolvers<void>(),
						arrivedC = Promise.withResolvers<void>();
					control.give!(
						fake(async () => {
							arrivedB.resolve();
							await b.promise;
							return { value: view("obsolete B"), detach() {} };
						}),
					);
					await arrivedB.promise;
					control.give!(
						fake(async () => {
							arrivedC.resolve();
							await c.promise;
							return { value: view("C"), detach() {} };
						}),
					);
					b.resolve();
					await arrivedC.promise;
					await turn();
					const duringC = marker(transcript.view.value);
					c.resolve();
					await until(transcript.view, (v) => marker(v) === "C", within("C", ctx));
					assert.equal(duringC, "A", "a superseded attach never became the current view");
				},
				context,
				{ principal: OWNER },
			);
		});

		it("follows a later harness after one whose attach failed", async () => {
			await t.root(
				async (ctx) => {
					const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), "view")!;
					await until(transcript.view, (v) => marker(v) === "A", within("A", ctx));
					control.give!(
						fake(async () => {
							throw new Error("B: session closed");
						}),
					);
					await new Promise((resolve) => setTimeout(resolve, 100));
					control.give!(fake(at("C")));
					await new Promise((resolve) => setTimeout(resolve, 300));
					assert.equal(marker(transcript.view.value), "C");
				},
				context,
				{ principal: OWNER },
			);
		});
	});

	describe("the current harness's end", () => {
		it("fails the follow when the harness still given ends its observer", async () => {
			let end: ((e: unknown) => void) | undefined;
			control.give!(
				fake(async (_id, observer) => {
					end = (e) => observer.end(e);
					return { value: view("D"), detach: () => {} };
				}),
			);
			await t.root(
				async (ctx) => {
					const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), "view")!;
					await until(transcript.view, (v) => marker(v) === "D", within("D", ctx));
					end!({ kind: "failed", error: new Error("D failed") });
					await new Promise((resolve) => setTimeout(resolve, 200));
					// Opus S1: an end of the harness still given fails the follow (and its retry follows again).
					assert.ok(t.errors.some((error) => error.kind === "object_failed"));
				},
				context,
				{ principal: OWNER },
			);
		});
	});
});
