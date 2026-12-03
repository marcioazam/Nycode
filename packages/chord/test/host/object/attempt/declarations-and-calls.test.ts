// An Attempt's declarations, calls, the call path's cost and remote variants.

import { createHook } from "node:async_hooks";
import { describe, expect, expectTypeOf, it } from "vitest";
import { type Context, BACKGROUND_CONTEXT as context } from "../../../../src/context/index.ts";
import { arr, int, local, method, obj, remote, str } from "../../../../src/contracts/index.ts";
import { createHost, defineFacet, type HostError, type Self, type StoreSelf } from "../../../../src/host/index.ts";
import { defineRegistry } from "../../../../src/registries/index.ts";
import { constant } from "../../../../src/state/index.ts";
import { loaded, Server } from "../../../support/hosts.ts";
import { failures, metered, rejection } from "../../../support/observation.ts";
import { List, Page } from "./attempt-test-support.ts";

describe("declarations", () => {
	it("are valid only while the factory runs", async () => {
		let later: Self | undefined;
		const { host } = await loaded((h) =>
			h.serve(Page, (_, self) => {
				later = self;
				return { label: constant(""), slow: async () => null };
			}),
		);
		await host.get(Page, { id: 1 }, context);
		expect(() => later!.state(List)).toThrow("app.page(1): self.state is valid only in the factory");
		expect(() => later!.derive([], () => 1)).toThrow("self.derive is valid only in the factory");
		expect(() => later!.get(Page, { id: 2 })).toThrow("self.get is valid only in the factory");
		expect(() =>
			later!.open(
				async () => null,
				() => {},
			),
		).toThrow("self.open is valid only in the factory");
		const Names = defineRegistry<string, number>("app.names", { version: 1 });
		expect(() => later!.registry(Names)).toThrow("self.registry is valid only in the factory");
		expect(() => later!.writable(1)).toThrow("self.writable is valid only in the factory");
		expect(() => later!.retryOn()).toThrow("self.retryOn is valid only in the factory");
	});

	it("contribute only in host-lifetime objects (R21): `Self` has no `contribute`, a declaration error at runtime", async () => {
		expectTypeOf<Self>().not.toHaveProperty("contribute");
		expectTypeOf<StoreSelf>().toHaveProperty("contribute");
		const Names = defineRegistry<string, number>("app.names", { version: 1 });
		const Store = local("app.store", { version: 1, params: {}, members: {} });
		const { host } = await loaded((h) => {
			h.serve(Names, { compose: (table) => table.length });
			h.serve(Page, (_, self) => {
				(self as unknown as StoreSelf).contribute(Names, "page");
				return { label: constant(""), slow: async () => null };
			});
			h.serve(Store, (_, self) => {
				self.contribute(Names, "a");
				self.contribute(Names, "b");
				return {};
			});
		});
		await expect(host.get(Page, { id: 1 }, context)).rejects.toThrow(
			"app.page(1): self.contribute is valid only in a local type with empty params",
		);
		await expect(host.get(Store, {}, context)).rejects.toThrow(
			"app.store: registry app.names is contributed to twice",
		);
		await host.close(context);
	});

	it("refuse a document definition declared twice", async () => {
		const Twice = local("app.twice", { version: 1, params: { n: int() }, members: {} });
		const { host } = await loaded((h) =>
			h.serve(Twice, (_, self) => {
				[self.state(List), self.state(List)];
				return {};
			}),
		);
		await expect(host.get(Twice, { n: 2 }, context)).rejects.toThrow('app.twice(2): state "list" is declared twice');
	});
});

describe("calls", () => {
	it("check arguments with L1 and pass arguments and results by reference", async () => {
		const seen: unknown[] = [];
		const result = { items: [] };
		const Echo = local("app.echo", {
			version: 1,
			params: {},
			members: { echo: method(obj({ text: str() }), obj({ items: arr(str()) })), none: method() },
		});
		const { host } = await loaded((h) =>
			h.serve(Echo, () => ({
				echo: async (args) => {
					seen.push(args);
					return result;
				},
				// A method without arguments gets only the context.
				none: async (...args) => {
					seen.push(args.length);
					return null;
				},
			})),
		);
		const echo = await host.get(Echo, {}, context);
		const args = { text: "t" };
		expect(await echo.echo(args, context)).toBe(result);
		expect(await echo.none(context)).toBeNull();
		expect(seen).toEqual([args, 1]);
		expect(seen[0]).toBe(args);
		// @ts-expect-error: an unknown field
		expect(await rejection(echo.echo({ text: "t", extra: 1 }, context))).toMatchObject({
			code: "invalid",
			reason: "args",
		});
	});

	it("take a plain value or a synchronous throw from a handler that is no async function", async () => {
		const Plain = local("app.plain", {
			version: 1,
			params: {},
			members: { value: method(undefined, int()), fail: method() },
		});
		const { host } = await loaded((h) =>
			// Plugin code is bundled without type checks.
			h.serve(Plain, () => ({
				value: (() => 7) as never,
				fail: (() => {
					throw new Error("sync throw");
				}) as never,
			})),
		);
		const plain = await host.get(Plain, {}, context);
		expect(await plain.value(context)).toBe(7);
		await expect(plain.fail(context)).rejects.toThrow("sync throw");
	});

	it("cost one validation per call and one compilation per method", async () => {
		const telemetry = await metered();
		// A fresh declaration: compiled checks are cached per contract.
		const Fresh = local("app.store", { version: 1, params: {}, members: { add: method(obj({ text: str() })) } });
		const { host } = await loaded((h) => h.serve(Fresh, () => ({ add: async () => null })));
		const store = await host.get(Fresh, {}, context);
		await store.add({ text: "a" }, telemetry.context);
		await store.add({ text: "b" }, telemetry.context);
		expect(telemetry.counts()).toEqual({ "chord.data.compilations": 1, "chord.data.validations": 2 });
	});
});

describe("the call path's cost", () => {
	it("makes at most 19 promises per local call (a guard: the drain and the cleanups share one reaction)", async () => {
		const Touch = local("app.touch", { version: 1, params: {}, members: { touch: method() } });
		const { host } = await loaded((h) => h.serve(Touch, () => ({ touch: async () => null })));
		const ref = await host.get(Touch, {}, context);
		await ref.touch(context);
		let promises = 0;
		// Every `then` makes a promise: one more reaction per call shows here (HEAD before the cleanups made 20).
		const hook = createHook({
			init: (_id, type) => {
				if (type === "PROMISE") promises++;
			},
		});
		hook.enable();
		try {
			for (let call = 0; call < 100; call++) await ref.touch(context);
		} finally {
			hook.disable();
		}
		expect(promises / 100).toBeLessThanOrEqual(19);
		await host.close(context);
	});
});

describe("remote variants", () => {
	const Two = remote("app.two", {
		version: 1,
		params: {},
		hostAddress: () => Server(),
		variants: { full: { state: { n: int() }, methods: { bump: method() } }, view: { state: { n: int() } } },
	});
	const owner = { kind: "owner" } as const;

	/** A host acting as `owner` whose factory for `Two` returns `implementation`. */
	async function two(implementation: unknown) {
		const errors: HostError[] = [];
		const host = createHost<typeof owner>({
			address: Server(),
			principal: owner,
			onError: (error) => errors.push(error),
		});
		const facet = defineFacet<typeof owner>((h) => h.serve(Two, () => implementation as never));
		await host.load([{ name: "@test/app", facet }], context);
		return { host, errors };
	}

	it("the factory chooses one; the reference narrows on its variant", async () => {
		const { host } = await two({ variant: "view", members: { n: constant(1) } });
		const ref = await host.get(Two, {}, context);
		expect(ref.variant).toBe("view");
		if (ref.variant === "view") expect(ref.n.value).toBe(1);
	});

	it.each([
		["an unknown variant", { variant: "other", members: {} }, 'variant "other": not a variant of app.two'],
		["a missing member", { variant: "full", members: { n: constant(1) } }, "bump: a method is a function"],
		[
			"an extra member",
			{ variant: "view", members: { n: constant(1), bump: async () => null } },
			"bump: not a member",
		],
	])("%s fails the activation broken", async (_, implementation, message) => {
		const { host, errors } = await two(implementation);
		expect(await rejection(host.get(Two, {}, context))).toEqual({
			code: "unavailable",
			message: `app.two: ${message}`,
		});
		expect(failures(errors)).toEqual(["app.two: broken"]);
	});

	it("a member outside the bound variant fails invalid/member", async () => {
		const { host } = await two({ variant: "view", members: { n: constant(1) } });
		const ref = (await host.get(Two, {}, context)) as unknown as { bump(ctx: Context): Promise<null> };
		expect(await rejection(ref.bump(context))).toEqual({
			code: "invalid",
			reason: "member",
			message: 'app.two (variant view) has no method "bump"',
		});
	});
});
