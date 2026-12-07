// The transcript plugin's worker facet beside a stand-in harness: access ticks decide which members a caller has,
// readers share one follower, and the follower survives the harness being replaced while held.

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	isChordError,
	type P3Principal,
	Transcript,
	until,
	withGranted,
} from "@nycode/p3/v1";
import { type TestedPlugin, testPlugin } from "@nycode/p3/v1/testing";
import { assertGranted } from "../../../../test/granted.ts";
import { collected, eventually, within } from "../../../../test/until.ts";
import { SENDER, sessionRow, standIns } from "../../../harness/test/stubs.ts";
import { type Counts, type Swap, standInHarness, swappable } from "./support/harnesses.ts";
import { ALICE, ALL, OWNER, PLUGIN, SESSION, texts } from "./support/shared.ts";

describe("the transcript plugin on a worker", () => {
	let t: TestedPlugin<P3Principal>;
	let counts: Counts;
	let server: ReturnType<typeof standIns>["control"];

	beforeEach(async (c) => {
		// The case about a harness not open yet: its first open fails.
		counts = c.name.includes("not open yet")
			? { observers: 0, opens: 0, firstViews: [] }
			: { observers: 0, firstViews: [] };
		const stand = standIns(sessionRow(SESSION, "/tmp"), []);
		server = stand.control;
		server.ticks("person:alice", ["read"]);
		t = await testPlugin(
			PLUGIN,
			{
				kind: "worker",
				session: SESSION,
				stubs: [{ name: "test.harness", facet: standInHarness(counts) }],
				server: stand.server,
			},
			context,
		);
	});

	afterEach(() => t.close(context));

	it("Send sends and Read sees the answer; Read alone pages entries but has no send", async () => {
		await t.root(
			async (ctx) => {
				const writer = withGranted(await ctx.get(Transcript, { session: SESSION }), ...ALL)!;
				assertGranted(writer, ...ALL);
				await writer.send({ text: "hello", requestId: "r1" }, ctx);
				await until(writer.view, (view) => texts(view).includes("ok: hello"), within("the answer", ctx));
			},
			context,
			{ principal: OWNER },
		);
		await t.root(
			async (ctx) => {
				const held = await ctx.get(Transcript, { session: SESSION });
				// Not granted `send`: the reference has none (a call over the wire anyway is refused `forbidden` by Chord).
				assert.equal(held.send, undefined);
				const reader = withGranted(held, "view", "entries")!;
				assert.deepEqual(texts(reader.view.value), ["hello", "ok: hello"]);
				const page = await reader.entries({ limit: 1 }, ctx);
				assert.equal(page.items.length, 1);
				assert.equal(page.more, true);
			},
			context,
			{ principal: ALICE },
		);
		assert.deepEqual(t.errors, []);
	});

	// ERNDL-704 test 4: Send without Read (a row of its own): the composer only.
	it("gives Send without Read the send and no view", async () => {
		server.ticks("person:alice", ["send"]);
		await t.root(
			async (ctx) => {
				const held = await ctx.get(Transcript, { session: SESSION });
				assert.deepEqual([...held.granted].sort(), ["send", "sender"]);
				assert.equal(held.view, undefined);
				assert.equal(held.entries, undefined);
				assert.equal(await withGranted(held, "send")!.send({ text: "hi", requestId: "r2" }, ctx), null);
			},
			context,
			{ principal: ALICE },
		);
	});

	it("lets Stop stop, except in an archived session", async () => {
		await t.root(
			async (ctx) => {
				const writer = withGranted(await ctx.get(Transcript, { session: SESSION }), ...ALL)!;
				assert.equal(await writer.stop(ctx), null);
				server.row({ archivedAt: 5 });
				await until(writer.state, (state) => state.kind === "live", within("the writer", ctx));
				await assert.rejects(writer.stop(ctx), (error) => isChordError(error) && error.code === "forbidden");
			},
			context,
			{ principal: OWNER },
		);
	});

	// Bench, 2026-11-22: a reader who came before the harness was open failed the follower's first attempt
	// (`activation_failed`, "the followed address is absent"), retried once the harness was contributed.
	it("waits for a harness that is not open yet, without a failed attempt", async () => {
		await t.root(
			async (ctx) => {
				const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), "view")!;
				await until(transcript.view, (view) => view !== null, within("the view", ctx));
			},
			context,
			{ principal: OWNER },
		);
		assert.equal(counts.opens, 2);
		const followers = t.errors.filter((error) => JSON.stringify(error).includes("transcript.followed"));
		assert.deepEqual(followers, []);
	});

	// Astra, round 2 (must 2).
	it("lets Send alone wait for a harness that is not open yet, without a reader", async () => {
		server.ticks("person:alice", ["send"]);
		await t.root(
			async (ctx) => {
				const writer = withGranted(await ctx.get(Transcript, { session: SESSION }), "send")!;
				assert.equal(await writer.send({ text: "hi", requestId: "cold-send" }, within("the harness", ctx)), null);
			},
			context,
			{ principal: ALICE },
		);
		assert.equal(counts.observers, 0);
	});

	it("follows a conversation once for two readers", async () => {
		await t.root(
			async (ctx) => {
				const one = withGranted(await ctx.get(Transcript, { session: SESSION }), "view")!;
				await t.root(
					async (other) => {
						const two = withGranted(await other.get(Transcript, { session: SESSION }), "view")!;
						assert.deepEqual(one.view.value, two.view.value);
					},
					context,
					{ principal: ALICE },
				);
			},
			context,
			{ principal: OWNER },
		);
		assert.equal(counts.observers, 1);
	});

	// ERNDL-1289 (D92, D95): Chord keeps only the follow's detach and Durable's mount only the latest view; the follower
	// kept the first view in its own observation and in the scope its Durable observer closes over.
	it("keeps no first view of the conversation once a later one replaced it, while read", async () => {
		await t.root(
			async (ctx) => {
				const writer = withGranted(await ctx.get(Transcript, { session: SESSION }), "view", "send")!;
				assert.equal(counts.firstViews.length, 1);
				await writer.send({ text: "hello", requestId: "r1" }, ctx);
				await until(writer.view, (view) => texts(view).includes("ok: hello"), within("the answer", ctx));
				assert.equal(await collected(counts.firstViews), true);
			},
			context,
			{ principal: OWNER },
		);
	});

	it("denies a caller given nothing any more while holding the transcript", async () => {
		await t.root(
			async (ctx) => {
				const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), "view")!;
				assert.equal(transcript.granted.has("send"), false);
				server.ticks("person:alice", null);
				const state = await until(transcript.state, (value) => value.kind === "failed", within("the denial", ctx));
				assert.ok(state.kind === "failed" && state.cause.kind === "denied");
				// Nothing granted any more: no view to read.
				assert.equal(transcript.view, undefined);
			},
			context,
			{ principal: ALICE },
		);
	});

	// Astra, round 1 (should 7).
	it("opens no reader of the conversation for a holder with Send only", async () => {
		server.ticks("person:alice", ["send"]);
		await t.root(
			async (ctx) => {
				const held = withGranted(await ctx.get(Transcript, { session: SESSION }), "send")!;
				assert.equal(await held.send({ text: "hi", requestId: "send-only" }, ctx), null);
				assert.equal(counts.observers, 0);
			},
			context,
			{ principal: ALICE },
		);
	});

	// Opus, round 1: a tick gained or lost changes the grant on the same hold.
	it("grants Send on the same hold once it is given, and takes the view once Read is withheld", async () => {
		await t.root(
			async (ctx) => {
				const held = await ctx.get(Transcript, { session: SESSION });
				assert.equal(held.send, undefined);
				server.ticks("person:alice", ["read", "send"]);
				await until(held.state, () => held.granted.has("send"), within("Send given", ctx));
				server.ticks("person:alice", ["send"]);
				await until(held.state, () => !held.granted.has("view"), within("Read withheld", ctx));
				assert.equal(held.granted.has("send"), true);
			},
			context,
			{ principal: ALICE },
		);
	});

	// Opus, round 2: an answer on a workspace that is no session (a plain workspace) admits nothing on its worker.
	it("denies a caller whose answer is on a workspace of another kind", async () => {
		server.ticks("person:alice", ["read"], "things.workspace");
		await t.root(
			async (ctx) => {
				const held = await ctx
					.get(Transcript, { session: SESSION }, { readyTimeout: 1000 })
					.catch((error) => error);
				assert.ok(isChordError(held) && held.code === "forbidden", String(held));
			},
			context,
			{ principal: ALICE },
		);
	});

	// Astra, slice 5 round 1 (should 8): the old Durable's "session closed" failed the follower (`object_failed`).
	it("follows the conversation across a harness replaced while held, failing nothing", async () => {
		const control: Swap = {};
		const swapped = await swappable(control);
		try {
			await swapped.root(
				async (ctx) => {
					const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), ...ALL)!;
					await transcript.send({ text: "one", requestId: "one" }, ctx);
					await until(transcript.view, (view) => texts(view).includes("ok: one"), within("the first answer", ctx));
					await control.swap?.();
					await transcript.send({ text: "two", requestId: "two" }, ctx);
					await until(
						transcript.view,
						(view) => texts(view).includes("ok: two"),
						within("the next harness's answer", ctx),
					);
					assert.equal(transcript.state.value.kind, "live");
				},
				context,
				{ principal: OWNER },
			);
			assert.deepEqual(swapped.errors, []);
		} finally {
			await swapped.close(context);
		}
	});
	// Fable, round 1: a harness replaced while the follower's first observation attached was never followed.
	it("follows the next harness when the harness is replaced while the first observation attaches", async () => {
		const control: Swap = {};
		control.attached = async (opens) => {
			if (opens === 1) await control.swap!();
		};
		const swapped = await swappable(control);
		try {
			await swapped.root(
				async (ctx) => {
					const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), ...ALL)!;
					await transcript.send({ text: "two", requestId: "two" }, ctx);
					await until(
						transcript.view,
						(view) => texts(view).includes("ok: two"),
						within("the next harness's answer", ctx),
					);
				},
				context,
				{ principal: OWNER },
			);
			assert.deepEqual(swapped.errors, []);
		} finally {
			await swapped.close(context);
		}
	});

	// Fable, round 1: Durable may call an observer before `observeConversation` resolves; on the next harness those
	// calls were applied to the old view and then lost under the replacement.
	it("keeps what the next harness commits while its observation attaches", async () => {
		const control: Swap = {};
		const handed = Promise.withResolvers<void>();
		control.attached = async (opens, harness) => {
			if (opens !== 2) return;
			await harness.submit(undefined, { text: "early", requestId: "early", author: SENDER }, context);
			const root = await harness.durable.root(context);
			await eventually(
				async () => texts({ entries: (await root.entries({ order: "ascending" }, 50, undefined, context)).items }),
				(seen) => seen.includes("ok: early"),
			);
			// Resolved once the follower got this observation and gave its view.
			setTimeout(handed.resolve, 50);
		};
		const swapped = await swappable(control);
		try {
			await swapped.root(
				async (ctx) => {
					const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), ...ALL)!;
					await transcript.send({ text: "one", requestId: "one" }, ctx);
					await until(transcript.view, (view) => texts(view).includes("ok: one"), within("the first answer", ctx));
					await control.swap?.();
					await until(
						transcript.view,
						(view) => texts(view).includes("ok: early"),
						within("the early answer", ctx),
					);
					await handed.promise;
					assert.deepEqual(texts(transcript.view.value), ["one", "ok: one", "early", "ok: early"]);
				},
				context,
				{ principal: OWNER },
			);
			assert.deepEqual(swapped.errors, []);
		} finally {
			await swapped.close(context);
		}
	});
	// Fable, round 1: a next harness whose observation rejected left the follower on the old view for good.
	it("fails the follow when the next harness cannot be observed, and follows it on the retry", async () => {
		const control: Swap = {};
		let refused = false;
		control.attached = async (opens) => {
			if (opens !== 2 || refused) return;
			refused = true;
			throw new Error("no observation");
		};
		const swapped = await swappable(control);
		try {
			await swapped.root(
				async (ctx) => {
					const transcript = withGranted(await ctx.get(Transcript, { session: SESSION }), ...ALL)!;
					await control.swap?.();
					await transcript.send({ text: "two", requestId: "two" }, ctx);
					await until(
						transcript.view,
						(view) => texts(view).includes("ok: two"),
						within("the next harness's answer", ctx),
					);
				},
				context,
				{ principal: OWNER },
			);
			assert.deepEqual(
				swapped.errors.map((error) => error.kind),
				["object_failed"],
			);
		} finally {
			await swapped.close(context);
		}
	});
});
