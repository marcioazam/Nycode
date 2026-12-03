// Garbage collection of ChordObjects: released references, failed objects, parked chains.

import { describe, expect, it, vi } from "vitest";
import { BACKGROUND_CONTEXT as context } from "../../../../src/context/index.ts";
import { int, local } from "../../../../src/contracts/index.ts";
import { constant, type Watchable } from "../../../../src/state/index.ts";
import { loaded } from "../../../support/hosts.ts";
import { delivered, expectCollected, fakeTimers, flushed, rejection } from "../../../support/observation.ts";
import { List, Page, Store, serveStore } from "./object-test-support.ts";

describe("GC", () => {
	it("collects an ended object with its documents, derives and watches", async () => {
		const refs: WeakRef<object>[] = [];
		const { host } = await loaded((h) => {
			h.serve(Store, (_, self) => serveStore(self));
			h.serve(Page, (_, self) => {
				const list = self.state(List);
				const label = self.derive([list, self.get(Store, {}).count], ([l, c]) => `${l.items.length}/${c}`);
				refs.push(new WeakRef(self), new WeakRef(list), new WeakRef(label));
				return { label, slow: async () => null };
			});
		});
		const store = await host.get(Store, {}, context);
		await (async () => {
			const page = await host.get(Page, { id: 1 }, context);
			const watch = await page.label.watch(context);
			refs.push(new WeakRef(watch), new WeakRef(page));
			page.release();
		})();
		await store.add({ text: "x" }, context);
		await delivered();
		await expectCollected(...refs);
	});

	it("keeps nothing in a released reference or a stopped watch", async () => {
		const { host } = await loaded((h) => h.serve(Store, (_, self) => serveStore(self)));
		const store = await host.get(Store, {}, context);
		const held = await host.get(Store, {}, context);
		const refs = await (async () => {
			const watch = await store.count.watch(context);
			await watch.stop();
			const reference = await host.get(Store, {}, context);
			const watched: Watchable<number> = reference.count;
			await watched.watch(context);
			reference.release();
			return [new WeakRef(watch), new WeakRef(reference)];
		})();
		await held.add({ text: "x" }, context);
		await expectCollected(...refs);
	});
});

describe("GC of released references", () => {
	it("keeps neither the declaring object nor the host in a released self.get reference", async () => {
		const { reference, refs } = await (async () => {
			const refs: WeakRef<object>[] = [];
			let declared: unknown;
			const { host } = await loaded((h) => {
				h.serve(Store, (_, self) => serveStore(self));
				h.serve(Page, (_, self) => {
					declared = self.get(Store, {});
					refs.push(new WeakRef(self));
					return { label: constant(""), slow: async () => null };
				});
			});
			(await host.get(Page, { id: 1 }, context)).release();
			await flushed();
			refs.push(new WeakRef(host));
			return { reference: declared, refs };
		})();
		await expectCollected(...refs);
		expect(reference).toBeDefined();
	});
});

describe("GC of failed objects", () => {
	fakeTimers();

	it("collects one after its last reference while its backoff entry exists; the entry expires on its own", async () => {
		const refs: WeakRef<object>[] = [];
		const { host, errors } = await loaded((h) => {
			h.serve(Store, (_, self) => serveStore(self));
			h.serve(Page, (_, self) => {
				const list = self.state(List);
				const label = self.derive([list, self.get(Store, {}).count], ([l, c]) => `${l.items.length}/${c}`);
				const native = self.open(
					async () => ({ buffer: new Uint8Array(16) }),
					() => {},
				);
				self.open(
					async () => {
						throw new Error("offline");
					},
					() => {},
				);
				const slow = async () => null;
				refs.push(new WeakRef(self), new WeakRef(list), new WeakRef(label), new WeakRef(native), new WeakRef(slow));
				return { label, slow };
			});
		});
		const got = rejection(host.get(Page, { id: 1 }, context, { readyTimeout: 100 }));
		await vi.advanceTimersByTimeAsync(100);
		await got;
		expect(vi.getTimerCount()).toBe(1);
		// The reports' errors keep their stack frames' receivers until formatted (V8): an app logs and drops them.
		errors.length = 0;
		await expectCollected(...refs);
		await vi.advanceTimersByTimeAsync(900);
		expect(vi.getTimerCount()).toBe(0);
	});
});

describe("GC of a parked chain", () => {
	it("collects a chain parked on a type not served, released from its top: objects, attempts and index entries", async () => {
		const Top = local("app.top", { version: 1, params: { id: int() }, members: { n: int() } });
		const Mid = local("app.mid", { version: 1, params: { id: int() }, members: { n: int() } });
		const Missing = local("app.missing", { version: 1, params: {}, members: { n: int() } });
		const refs: WeakRef<object>[] = [];
		const { host } = await loaded((h) => {
			h.serve(Mid, (_, self) => {
				refs.push(new WeakRef(self));
				return { n: self.get(Missing, {}).n };
			});
			h.serve(Top, ({ id }, self) => {
				refs.push(new WeakRef(self));
				return { n: self.get(Mid, { id }).n };
			});
		});
		const top = host.hold(Top, { id: 1 }, context);
		await flushed();
		expect(top.state.value).toMatchObject({
			kind: "failed",
			cause: {
				kind: "waiting",
				error: { message: "waiting for app.mid(1): app.missing is not served here" },
			},
		});
		top.release();
		await flushed();
		expect(refs).toHaveLength(2);
		await expectCollected(...refs);
		expect(host).toBeDefined();
	});
});
