// An admission that reads a named query, and a commit in flight at the cut.

import { describe, expect, it } from "vitest";
import { BACKGROUND_CONTEXT as context } from "../../../../src/context/index.ts";
import { local, method, obj, queries, remote, str } from "../../../../src/contracts/index.ts";
import { allow, createHost, defineFacet, type HostError, type Self } from "../../../../src/host/index.ts";
import { constant } from "../../../../src/state/index.ts";
import { query } from "../../../../src/store/index.ts";
import { defineTable } from "../../../../src/store/tables/table.ts";
import { Server, type TestPrincipal } from "../../../support/hosts.ts";
import { changesOf, delivered, rejection, valuesOf } from "../../../support/observation.ts";
import { holdNextCommit, memoryStore } from "../../../support/stores.ts";
import { Access, accessFacet, Doc, docFacet, Journal, journalFacet, told } from "./admission-test-support.ts";

describe("an admission that reads a named query", () => {
	const Item = obj({ id: str() });
	const Items = defineTable("items", { version: 1, columns: { id: str() }, key: ["id"] });
	const Shelf = local("test.shelf", {
		version: 1,
		params: {},
		members: { items: queries(Item, { all: obj({}) }), put: method(str()) },
	});
	const Reader = remote("test.reader", {
		version: 1,
		params: {},
		hostAddress: () => Server(),
		admission: str(),
		variants: { one: { state: { label: str() } } },
	});

	/** A facet serving `Reader`, whose admission reads the shelf's items live. */
	const readerFacet = () =>
		defineFacet<TestPrincipal>((facet) =>
			facet.serve(Reader, () => ({ variant: "one", members: { label: constant("x") } }), {
				admit: (_params, _principal, self) => {
					const items = self.liveQuery(self.get(Shelf, {}).items.all, {}, { first: 3 });
					return self.derive([items], () => allow("yes"));
				},
			}),
		);

	it("parked on a read that failed is its attempt's first check: a reload of its type reports it and does not wait for the read", async () => {
		const failing = { on: false };
		const store = await memoryStore();
		const h = createHost<TestPrincipal>({
			address: Server(),
			principal: { kind: "server" },
			store,
			onError: () => {},
		});
		const shelf = defineFacet<TestPrincipal>((facet) =>
			facet.serve(Shelf, (_, self) => {
				const rows = self.table(Items);
				const map = (row: { id: string }) => {
					if (failing.on) throw new Error("the mapping is unavailable");
					return row;
				};
				return {
					items: self.queries(
						rows,
						{ map },
						{ all: (_args: Record<string, never>) => query(Items).orderBy((item) => item.id) },
					),
					put: async (id, ctx) => {
						await self.tx(async (tx) => tx.put(rows, { id }), ctx);
						return null;
					},
				};
			}),
		);
		const plugins = (reader = readerFacet()) => [
			{ name: "@test/shelf", facet: shelf },
			{ name: "@test/reader", facet: reader },
		];
		await h.load(plugins(), context);
		const api = await h.get(Shelf, {}, context);
		await api.put("a", context);
		const held = await h.get(Reader, {}, context);
		// The read's next run fails: the decision cannot be read, so the object is sealed and parks on the read.
		failing.on = true;
		await api.put("b", context);
		await delivered();
		expect(held.state.value).toMatchObject({ kind: "failed", cause: { kind: "waiting" } });
		const reloading = h.reload(plugins(), context);
		const pending = new Promise<"pending">((resolve) => setTimeout(() => resolve("pending"), 200));
		const report = await Promise.race([reloading, pending]);
		expect(report).not.toBe("pending");
		expect(report).toMatchObject({
			objects: [{ object: "test.reader", kind: "parked", cause: { kind: "waiting" } }],
		});
		// The read recovers: the parked attempt goes on.
		failing.on = false;
		await api.put("c", context);
		await delivered();
		expect(held.state.value.kind).toBe("live");
		await h.close(context);
		await store.close(context);
	});
});

describe("a commit in flight at the cut", () => {
	it("stays durable; the sealed attempt publishes nothing after it", async () => {
		const store = await memoryStore();
		const errors: HostError[] = [];
		const h = createHost<TestPrincipal>({
			address: Server(),
			principal: { kind: "server" },
			store,
			onError: (error) => errors.push(error),
		});
		const write = async (text: string, self: Self<TestPrincipal>) => {
			await h.root(async (ctx) => (await ctx.get(Journal, {})).append(text, ctx), context);
			void self;
		};
		await h.load(
			[
				{ name: "@test/access", facet: accessFacet() },
				{ name: "@test/doc", facet: docFacet({ built: [], write }) },
				{ name: "@test/journal", facet: journalFacet },
			],
			context,
		);
		const access = await h.get(Access, {}, context);
		await access.set({ who: "server", mode: "write" }, context);
		const doc = await h.get(Doc, { id: "a" }, context);
		const frames = changesOf(await doc.text.watch(context));
		const held = holdNextCommit(store);
		const writing = rejection(doc.variant === "writer" ? doc.write("kept", context) : Promise.resolve());
		await held.entered;
		// The cut, with the journal's commit admitted and its step running.
		await access.set({ who: "server", mode: "none" }, context);
		expect(told(await writing)).toMatchObject({ code: "forbidden", reason: "revoked" });
		held.release();
		await delivered();
		const journal = await h.get(Journal, {}, context);
		expect(await journal.has("kept", context)).toBe(1);
		// The handler ran on past the commit; its own change was refused, and the denied holder got the denial alone.
		expect(valuesOf(frames)).toEqual([{ failed: "no access" }]);
		await h.close(context);
		await store.close(context);
	});
});
