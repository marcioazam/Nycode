// The transcript follower across harnesses, raced at observation attachment and over a link.

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	createHost,
	type Host,
	memoryLinkPair,
	type P3Principal,
	Transcript,
	until,
	withGranted,
} from "@nycode/p3/v1";
import type { TestedPlugin } from "@nycode/p3/v1/testing";
import { testPlugin } from "@nycode/p3/v1/testing";
import { collected, eventually, within } from "../../../../test/until.ts";
import { sessionRow, standIns } from "../../../harness/test/stubs.ts";
import { Control, facet } from "./support/raced-harness.ts";
import { OWNER, PLUGIN, SESSION, textsOf, turn } from "./support/shared.ts";

describe("the follower across harnesses, raced at the observation's attachment (Astra, round 1 of the follower)", () => {
	let c: Control;
	let t: TestedPlugin<P3Principal>;
	let linked: Host<P3Principal>;
	beforeEach(async () => {
		c = new Control();
		const stand = standIns(sessionRow(SESSION, "/tmp"), []);
		stand.control.ticks("worker:s1", ["read"]);
		t = await testPlugin(
			PLUGIN,
			{ kind: "worker", session: SESSION, stubs: [{ name: "test.harness", facet: facet(c) }], server: stand.server },
			context,
		);
		linked = createHost<P3Principal>({
			principal: OWNER,
			readyTimeout: 1500,
			onError: (error) => console.error(error),
		});
		const [up, down] = memoryLinkPair();
		linked.connect(up, { principal: { kind: "worker", session: SESSION }, trusted: true }, context);
		t.host.accept(down, { principal: OWNER }, context);
		await linked.load([], context);
	});
	afterEach(async () => {
		await linked.close(context);
		await t.close(context);
	});
	const read = async () =>
		withGranted(await linked.get(Transcript, { session: SESSION }, within("reader", context)), "view")!;

	it("replacement completing during the first attach is not lost", async () => {
		const g = c.delay("after");
		const reader = read();
		await g.entered.promise;
		await c.say("old harness while the first attachment is pending");
		await c.swap();
		await c.say("fresh");
		g.ready.resolve();
		const ref = await reader;
		await until(
			ref.view,
			(v) => textsOf(v).includes("ok: fresh"),
			within(`harness B observed (starts ${c.starts})`, context),
		);
	});

	it("a new frame before the replacement attachment resolves survives its snapshot", async () => {
		const ref = await read();
		const local = withGranted(await t.host.get(Transcript, { session: SESSION }, context), "view")!;
		const g = c.delay("after");
		await c.swap();
		await g.entered.promise;
		await c.say("newlet");
		await turn();
		g.ready.resolve();
		await turn();
		await turn();
		assert.deepEqual(
			{ linked: textsOf(ref.view.value), local: textsOf(local.view.value) },
			{ linked: ["newlet", "ok: newlet"], local: ["newlet", "ok: newlet"] },
		);
	});

	it("fails no reader when a superseded first attachment rejects (Astra, round 2 of the follower)", async () => {
		const g = c.delay("before");
		const first = read();
		await g.entered.promise;
		await c.swap();
		await c.say("fresh");
		g.ready.resolve();
		const ref = await first;
		await until(ref.view, (v) => textsOf(v).includes("ok: fresh"), within("the current harness", context));
		assert.deepEqual(t.errors, []);
	});

	it("a superseded attach rejecting does not prevent the third harness", async () => {
		const ref = await read();
		const g = c.delay("before");
		await c.swap();
		await g.entered.promise;
		await c.swap();
		g.ready.resolve();
		await c.say("third");
		await turn();
		await turn();
		assert.deepEqual(
			{ starts: c.starts, texts: textsOf(ref.view.value), errors: t.errors.map((e) => e.kind) },
			{ starts: 3, texts: ["third", "ok: third"], errors: [] },
		);
	});

	it("holding the last view without a replacement does not pin the withdrawn harness", async () => {
		const ref = await read();
		await c.say("prior");
		await until(ref.view, (v) => textsOf(v).includes("ok: prior"), within("prior", context));
		const old = c.weak!;
		await c.close();
		const whileHeld = await collected([old]);
		assert.ok(textsOf(ref.view.value).includes("ok: prior"));
		await ref.release();
		await turn();
		const afterRelease = await collected([old]);
		assert.deepEqual({ whileHeld, afterRelease }, { whileHeld: true, afterRelease: true });
	});

	it("dropping the only reader during its first attach detaches the resulting observation", async () => {
		const g = c.delay("after");
		const ref = t.host.hold(Transcript, { session: SESSION }, context);
		await g.entered.promise;
		const released = ref.release();
		await turn();
		g.ready.resolve();
		await released;
		await turn();
		await turn();
		const before = c.frames;
		await c.say("nobody is reading");
		assert.deepEqual(
			{ detaches: c.detaches, unexpectedFrames: c.frames - before },
			{ detaches: 1, unexpectedFrames: 0 },
		);
	});

	it("a genuine end from the still-given harness fails the follower", async () => {
		await read();
		await c.closeGiven();
		await turn();
		await turn();
		assert.ok(t.errors.some((e) => e.kind === "object_failed" && e.object.startsWith("transcript.followed")));
	});

	it("an in-flight reader frame over a link folds a replacement and its later frames correctly", async () => {
		const ref = await read();
		const watch = await ref.view.watch(context);
		const gate = Promise.withResolvers<void>();
		const entered = Promise.withResolvers<void>();
		let first = true;
		// The values a slow watcher over the link gets: Chord applies each call's ops onto the one before.
		let last: unknown = watch.value;
		watch.start(async (call) => {
			if (call.kind !== "value") return;
			last = call.value;
			if (first) {
				first = false;
				entered.resolve();
				await gate.promise;
			}
		});
		await c.say("one");
		await entered.promise;
		await c.swap();
		await c.say("two");
		await c.swap();
		await c.say("three");
		gate.resolve();
		const all = ["one", "ok: one", "two", "ok: two", "three", "ok: three"];
		await until(ref.view, (v) => textsOf(v).length === all.length, within("the three answers", context));
		await eventually(
			() => textsOf(last),
			(seen) => seen.length === all.length,
		);
		assert.deepEqual([textsOf(last), textsOf(ref.view.value)], [all, all]);
		await watch.stop();
	});

	it("a late end from the old harness cannot end the new one; two orderly reloads recover", async () => {
		const ref = await read();
		c.holdEnd = true;
		await c.swap();
		await c.say("second");
		await until(ref.view, (v) => textsOf(v).includes("ok: second"), within("second", context));
		assert.ok(c.lateEnd);
		c.lateEnd();
		c.holdEnd = false;
		await c.swap();
		await c.say("third");
		await until(ref.view, (v) => textsOf(v).includes("ok: third"), within("third", context));
		assert.deepEqual(t.errors, []);
	});
});
