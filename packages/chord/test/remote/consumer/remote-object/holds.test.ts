// A RemoteObject's hold over the parent link: retired members, snapshots, transient failures, GC, self.get.

import { describe, expect, it, vi } from "vitest";
import { BACKGROUND_CONTEXT as context } from "../../../../src/context/index.ts";
import { int, local, method, remote } from "../../../../src/contracts/index.ts";
import { PluginError } from "../../../../src/data/index.ts";
import { createHost, defineFacet, type HostError } from "../../../../src/host/index.ts";
import { resolveWatchable } from "../../../../src/host/reference/reference/member-handles.ts";
import { memoryLinkPair } from "../../../../src/link/index.ts";
import { jsonPart, wireError } from "../../../../src/link/internal.ts";
import { RemoteObject } from "../../../../src/remote/consumer/remote-object.ts";
import { constant } from "../../../../src/state/index.ts";
import { Server } from "../../../support/hosts.ts";
import {
	bindHold,
	bindNext,
	EDITOR,
	forEachCodec,
	linked,
	Notes,
	RawPeer,
	rawProvider,
	serveNotes,
	testCodec,
	transported,
} from "../../../support/links.ts";
import {
	changesOf,
	delivered,
	expectCollected,
	fakeTimers,
	framesOf,
	instancesOf,
	rejection,
} from "../../../support/observation.ts";
import { Counter } from "./remote-object-test-support.ts";

forEachCodec(() => {
	describe("a hold over the parent link", () => {
		it("reject a broken failure at once", async () => {
			const Broken = remote("app.broken", {
				version: 1,
				params: {},
				hostAddress: () => Server(),
				variants: { v: { state: { n: int() } } },
			});
			const { client } = await linked((h) =>
				h.serve(Broken, () => {
					throw new Error("factory threw");
				}),
			);
			expect(await rejection(client.get(Broken, {}, context, { readyTimeout: 5_000 }))).toEqual({
				code: "unavailable",
				message: "app.broken: factory threw",
			});
		});

		it("gone: the reference ends, its pending calls reject with the error", async () => {
			const { client, peer } = await rawProvider();
			const got = client.get(Notes, { session: "S1" }, context);
			const hold = await bindNext(peer);
			const notes = await got;
			const watch = await notes.notes.watch(context);
			const call = notes.wait(context);
			await peer.next("call");
			peer.send({
				kind: "gone",
				hold,
				error: { kind: "chord", error: { code: "released", reason: "ended", message: "app.notes(S1): ended" } },
			});
			expect(await rejection(call)).toEqual({ code: "released", reason: "ended", message: "app.notes(S1): ended" });
			expect(await watch.closed).toEqual({ kind: "ended" });
			expect(() => notes.count.value).toThrow("app.notes(S1): ended");
		});

		it("two references from one host with one key share one hold; another key is another hold", async () => {
			const { client, peer } = await rawProvider();
			const first = client.get(Notes, { session: "S1" }, context);
			const second = client.get(Notes, { session: "S1" }, context);
			const other = client.get(Notes, { session: "S2" }, context);
			expect(await bindNext(peer)).toBe(0);
			expect(await bindNext(peer)).toBe(1);
			await Promise.all([first, second, other]);
			expect(peer.kinds().filter((kind) => kind === "hold")).toEqual([]);
		});

		it("a member failure fails only that replica: reads throw it, its watch gets a failure call and stays open; the others update", async () => {
			const { client, peer } = await rawProvider();
			const got = client.get(Notes, { session: "S1" }, context);
			const hold = await bindNext(peer);
			const notes = await got;
			const count = changesOf(await notes.count.watch(context));
			const list = framesOf(await notes.notes.watch(context));
			const failed = [{ member: EDITOR.state.count!, error: wireError(new PluginError("derive", "count threw")) }];
			const members = [{ member: EDITOR.state.notes!, ops: jsonPart([["p", [], 0, 0, [{ text: "a" }]]]) }];
			peer.send({ kind: "state", holds: [{ hold, members, failed, retired: [] }] });
			await delivered();
			expect(count).toEqual([{ kind: "failed", error: expect.objectContaining({ code: "derive" }) }]);
			expect(list).toEqual([[[{ text: "a" }], [["p", [], 0, 0, [{ text: "a" }]]]]]);
			expect(() => notes.count.value).toThrow("count threw");
			// The provider's derive healed: its next value is a root replacement, in the same hold.
			const healed = [{ member: EDITOR.state.count!, ops: jsonPart([["r", 1]]) }];
			peer.send({ kind: "state", holds: [{ hold, members: healed, failed: [], retired: [] }] });
			await delivered();
			expect(notes.count.value).toBe(1);
			expect(count.at(-1)).toEqual({ kind: "value", value: 1, ops: [["r", 1]], retired: false });
		});
	});

	describe("retired members", () => {
		it("reach the replicas' watches with the flag: with the member's ops, or alone", async () => {
			const { client, peer } = await rawProvider();
			const got = client.get(Notes, { session: "S1" }, context);
			const hold = await bindNext(peer, [{ text: "a" }]);
			const notes = await got;
			const list = changesOf(await notes.notes.watch(context));
			const count = changesOf(await notes.count.watch(context));
			const members = [{ member: EDITOR.state.notes!, ops: jsonPart([["r", []]]) }];
			const retired = [EDITOR.state.notes!, EDITOR.state.count!];
			peer.send({ kind: "state", holds: [{ hold, members, failed: [], retired }] });
			await delivered();
			expect(list).toEqual([{ kind: "value", value: [], ops: [["r", []]], retired: true }]);
			expect(count).toEqual([{ kind: "value", value: 1, ops: [], retired: true }]);
		});

		it("of a failed member wait for its next value: never read from the failed replica; the link stays open", async () => {
			const { client, peer, errors } = await rawProvider();
			const got = client.get(Notes, { session: "S1" }, context);
			const hold = await bindNext(peer, [{ text: "a" }]);
			const notes = await got;
			const count = changesOf(await notes.count.watch(context));
			const member = EDITOR.state.count!;
			const failed = [{ member, error: wireError(new PluginError("derive", "count threw")) }];
			peer.send({ kind: "state", holds: [{ hold, members: [], failed, retired: [] }] });
			// A retirement alone (no ops) of the failed member, then its healed value.
			peer.send({ kind: "state", holds: [{ hold, members: [], failed: [], retired: [member] }] });
			await delivered();
			const value = [{ member, ops: jsonPart([["r", 5]]) }];
			peer.send({ kind: "state", holds: [{ hold, members: value, failed: [], retired: [] }] });
			await transported();
			expect([peer.closed, notes.state.value, errors]).toEqual([false, { kind: "live" }, []]);
			expect(count).toEqual([
				{ kind: "failed", error: expect.objectContaining({ message: "count threw" }) },
				{ kind: "value", value: 5, ops: [["r", 5]], retired: true },
			]);
		});

		it.each([
			["names a member outside the variant", [7]],
			["names a member twice", [EDITOR.state.count!, EDITOR.state.count!]],
		])("that %s closes the link", async (_, retired) => {
			const { client, peer, errors } = await rawProvider();
			const got = client.get(Notes, { session: "S1" }, context);
			const hold = await bindNext(peer);
			await got;
			peer.send({ kind: "state", holds: [{ hold, members: [], failed: [], retired }] });
			await transported();
			expect(peer.closed).toBe(true);
			expect(errors.map(({ kind }) => kind)).toEqual(["protocol_error"]);
		});
	});

	describe("a snapshot", () => {
		it.each([
			["misses a member", [{ member: EDITOR.state.notes!, value: "[]" }], EDITOR.variant],
			[
				"names a member twice",
				[
					{ member: EDITOR.state.notes!, value: "[]" },
					{ member: EDITOR.state.notes!, value: "[]" },
					{ member: EDITOR.state.count!, value: "0" },
				],
				EDITOR.variant,
			],
			["names a member outside the variant", [{ member: 7, value: "0" }], EDITOR.variant],
			["names a variant outside the version", [], 5],
		])("that %s closes the link; the reference stays loading", async (_, members, variant) => {
			const { client, peer, errors } = await rawProvider();
			const notes = client.hold(Notes, { session: "S1" }, context);
			const { hold } = await peer.next("hold");
			peer.send({ kind: "bound", holds: [{ hold, variant, members, failed: [] }] });
			await transported();
			expect(peer.closed).toBe(true);
			expect(errors.map(({ kind }) => kind)).toEqual(["protocol_error"]);
			expect(notes.state.value).toEqual({ kind: "loading" });
			expect(notes.variant).toBeUndefined();
		});
	});

	describe("transient failures over a link", () => {
		fakeTimers();

		it("are waited through; the deadline rejects with the last cause and releases the hold", async () => {
			const Flaky = remote("app.flaky", {
				version: 1,
				params: { id: int() },
				hostAddress: () => Server(),
				variants: { v: { state: { n: int() } } },
			});
			const opens: string[] = [];
			const { client } = await linked((h) =>
				h.serve(Flaky, ({ id }, _principal, self) => {
					self.open(
						async (ctx) => {
							opens.push(`open ${opens.length + 1}`);
							if (opens.length === 1) throw new Error("offline");
							await new Promise((resolve) => ctx.abortSignal?.addEventListener("abort", resolve));
							opens.push("aborted");
						},
						() => {},
					);
					return { variant: "v", members: { n: constant(id) } };
				}),
			);
			const got = rejection(client.get(Flaky, { id: 1 }, context, { readyTimeout: 1_500 }));
			await transported();
			await vi.advanceTimersByTimeAsync(1_000);
			await transported();
			expect(opens).toEqual(["open 1", "open 2"]);
			await vi.advanceTimersByTimeAsync(500);
			expect(await got).toEqual({ code: "unavailable", message: "app.flaky(1): offline" });
			await transported();
			// The release ended the object: its pending attempt was abandoned.
			expect(opens).toEqual(["open 1", "open 2", "aborted"]);
		});
	});

	/** Every remote object bound while this file runs, weakly. */
	const remoteObjects = instancesOf(RemoteObject, "hold");

	describe("GC of a released remote reference", () => {
		it("a released reference retained by the test keeps no hold, replica or object", async () => {
			const { server, client } = await linked((h) => void serveNotes(h));
			const { notes, refs } = await (async () => {
				const made = remoteObjects.length;
				const notes = await client.get(Notes, { session: "S1" }, context);
				const refs: WeakRef<object>[] = [new WeakRef(resolveWatchable(notes.notes)!), ...remoteObjects.slice(made)];
				expect(refs).toHaveLength(2);
				notes.release();
				await transported();
				return { notes, refs };
			})();
			await expectCollected(...refs);
			expect([notes, server, client]).toBeDefined();
		});

		it("a failure call's error kept by the app keeps neither the replica nor the remote object", async () => {
			const Halves = remote("app.halves", {
				version: 1,
				params: {},
				hostAddress: () => Server(),
				variants: { v: { state: { half: int() }, methods: { set: method(int()) } } },
			});
			const { server, client } = await linked((h) =>
				h.serve(Halves, (_, _principal, self) => {
					const doc = self.state(Counter);
					return {
						variant: "v",
						members: {
							half: self.derive([doc], ([{ n }]) => {
								// A fresh error: its stack's frames would keep what threw it.
								if (n === 2) throw new Error("half threw");
								return n / 2;
							}),
							set: async (value, ctx) => {
								await doc.change((draft) => {
									draft.n = value;
								}, ctx);
								return null;
							},
						},
					};
				}),
			);
			const kept: unknown[] = [];
			const refs = await (async () => {
				const made = remoteObjects.length;
				const halves = await client.get(Halves, {}, context);
				if (halves.variant !== "v") throw new Error("expected variant v");
				const refs: WeakRef<object>[] = [new WeakRef(resolveWatchable(halves.half)!), ...remoteObjects.slice(made)];
				(await halves.half.watch(context)).start(async (call) => {
					if (call.kind === "failed") kept.push(call.error);
				});
				await halves.set(2, context);
				await transported();
				halves.release();
				await transported();
				return refs;
			})();
			expect(kept).toHaveLength(1);
			await expectCollected(...refs);
			expect([server, client]).toBeDefined();
		});
	});

	describe("self.get of a type over the link (dependency model §3)", () => {
		it("a failed hold parks the dependent failed { waiting }: no new attempt or hold; bound wakes it", async () => {
			const View = local("app.view", { version: 1, params: {}, members: { count: int() } });
			const errors: HostError[] = [];
			const client = createHost({ onError: (error) => errors.push(error) });
			const [a, b] = memoryLinkPair();
			client.connect(a, { principal: { kind: "server" }, codec: testCodec() }, context);
			const peer = new RawPeer(b);
			let factories = 0;
			const facet = defineFacet((h) =>
				h.serve(View, (_, self) => {
					factories++;
					return { count: self.get(Notes, { session: "S1" }).count };
				}),
			);
			const loading = client.load([{ name: "@test/view", facet }], context);
			const { hold } = await peer.next("hold");
			peer.send({
				kind: "failed",
				hold,
				cause: { kind: "transient", error: { kind: "chord", error: { code: "unavailable", message: "warming" } } },
			});
			// Parked on a remote blocker: its first outcome, so the start barrier is over.
			await loading;
			await transported();
			expect(errors).toEqual([]);
			const view = client.hold(View, {}, context);
			expect(view.state.value).toMatchObject({
				kind: "failed",
				cause: { kind: "waiting", error: { message: "waiting for app.notes(S1): warming" } },
			});
			bindHold(peer, hold, [{ text: "a" }]);
			await transported();
			expect(view.state.value).toEqual({ kind: "live" });
			expect(view.count.value).toBe(1);
			expect([factories, peer.kinds().filter((kind) => kind === "hold" || kind === "release")]).toEqual([1, []]);
		});
	});

	describe("self.get through a relay whose upstream dropped (R18)", () => {
		it("a loading notice while loading changes nothing: the dependent goes on waiting and goes live when bound", async () => {
			const View = local("app.view", { version: 1, params: {}, members: { count: int() } });
			const errors: HostError[] = [];
			const client = createHost({ onError: (error) => errors.push(error) });
			const [a, b] = memoryLinkPair();
			client.connect(a, { principal: { kind: "server" }, codec: testCodec() }, context);
			const peer = new RawPeer(b);
			const facet = defineFacet((h) =>
				h.serve(View, (_, self) => ({ count: self.get(Notes, { session: "S1" }).count })),
			);
			const loading = client.load([{ name: "@test/view", facet }], context);
			const { hold } = await peer.next("hold");
			// The relay's upstream link dropped before the hold was bound: a drop is not a dependency failure (audit).
			peer.send({ kind: "loading", hold });
			await transported();
			bindHold(peer, hold, [{ text: "a" }]);
			await loading;
			expect(errors).toEqual([]);
			const view = await client.get(View, {}, context);
			expect(view.count.value).toBe(1);
		});
	});

	describe("a dependent of an object failed transiently over the link", () => {
		// Timers stand still: neither the backoff window nor a readyTimeout ends while the test runs.
		fakeTimers();

		it("parks at once on the real cause when its load holds it (no wait for a timeout)", async () => {
			const Flaky = remote("app.flaky", {
				version: 1,
				params: {},
				hostAddress: () => Server(),
				variants: { v: { state: { n: int() } } },
			});
			const View = local("app.view", { version: 1, params: {}, members: { n: int() } });
			const { server, client: first } = await linked((h) =>
				h.serve(Flaky, (_, _principal, self) => {
					self.open(
						async () => {
							throw new Error("offline");
						},
						() => {},
					);
					return { variant: "v", members: { n: constant(1) } };
				}),
			);
			// The first client's get makes the object fail; it stays failed for its backoff window.
			const failing = first.get(Flaky, {}, context).catch(() => {});
			await transported();
			const errors: HostError[] = [];
			const second = createHost({ onError: (error) => errors.push(error) });
			const [a, b] = memoryLinkPair();
			server.accept(a, { principal: { kind: "owner" }, codec: testCodec() }, context);
			second.connect(b, { principal: { kind: "server" }, codec: testCodec() }, context);
			const facet = defineFacet((h) => h.serve(View, (_, self) => ({ n: self.get(Flaky, {}).n })));
			await second.load([{ name: "@test/view", facet }], context);
			await transported();
			expect(errors).toEqual([]);
			expect(second.hold(View, {}, context).state.value).toMatchObject({
				kind: "failed",
				cause: { kind: "waiting", error: { message: "waiting for app.flaky: app.flaky: offline" } },
			});
			await first.close(context);
			await failing;
		});
	});
});
