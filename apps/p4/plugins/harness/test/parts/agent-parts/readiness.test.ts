// Providers, environments and readiness from the parts (`agent-parts.ts`, `installs.ts`; target §6): providers
// of the installed kinds composed into `Models`, a duplicate id reported; the environment of the first kind answering,
// a throwing one reported and skipped; readiness asked once per give and settings, shared by every caller, a cancelled
// caller let go; interface-wide parts applied per plugin at their slot; a withdrawn holding clears the kinds.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, untilAborted, withCancel } from "@earendil-works/p4/v1";
import {
	createRegistry,
	defineExtension,
	fauxProvider,
	type HeldThing,
	type InterfaceHarness,
	interfaceSlot,
	type KindPart,
} from "@earendil-works/p4/v1/worker";
import { collected } from "../../../../../test/until.ts";
import type { InterfaceParts } from "../../../parts/agent-parts.ts";
import {
	agentParts,
	CHOSEN,
	composed,
	errors,
	held,
	holdingOf,
	NO_INTERFACES,
	names,
	partsOf,
	pluginsOf,
	registry,
	setRegistry,
	settled,
	task,
	tool,
} from "./shared.ts";

describe("providers, environments, readiness", () => {
	it("composes the providers into a new Models when they change; a duplicate id is reported, the first kept", () => {
		const parts = agentParts();
		const one = fauxProvider({ provider: "one" });
		const two = fauxProvider({ provider: "one" });
		const first = parts.models;
		parts.apply(
			holdingOf({}),
			partsOf({ a: () => ({ providers: [one.provider] }), b: () => ({ providers: [two.provider] }) }),
			NO_INTERFACES,
		);
		assert.notEqual(parts.models, first);
		assert.equal(parts.models.getProvider("one"), one.provider);
		assert.ok(errors.some((line) => String(line).includes("provider one")));
		const before = parts.models;
		parts.apply(holdingOf({ c: [] }), partsOf({ a: () => ({ providers: [] }) }), NO_INTERFACES);
		assert.notEqual(parts.models, before);
		assert.equal(before.getProvider("one"), one.provider, "a running stream keeps the Models it took");
		assert.deepEqual(parts.models.getProviders(), []);
	});

	it("composes a new Models only when the installed kinds' providers change", () => {
		const parts = agentParts();
		const one = fauxProvider({ provider: "one" });
		const providers = [one.provider];
		const table = partsOf({
			a: () => ({ providers }),
			b: (things) => ({ tools: things.map(({ thing }) => tool(thing)) }),
		});
		parts.apply(holdingOf({}), table, NO_INTERFACES);
		const models = parts.models;
		parts.apply(holdingOf({ b: [held("x")] }), table, NO_INTERFACES);
		assert.equal(parts.models, models);
		// Each new Models is told (the settings follower writes a model once the models have it).
		assert.equal(composed, 1);
	});

	it("takes no provider from a kind left out: a refused install, a losing name", () => {
		const parts = agentParts({}, pluginsOf(defineExtension({ name: "taken" })));
		const provider = (id: string) => [fauxProvider({ provider: id }).provider];
		parts.apply(
			holdingOf({}),
			partsOf({
				refused: () => ({
					prompt: [{ key: "Bad Key", render: () => "" }] as never,
					providers: provider("l1"),
				}),
				taken: () => ({ providers: provider("l2") }),
			}),
			NO_INTERFACES,
		);
		assert.deepEqual(parts.models.getProviders(), []);
	});

	it("asks the next kind for an environment when one throws, reported", async () => {
		const parts = agentParts();
		parts.apply(
			holdingOf({}),
			partsOf({
				a: () => ({
					env: () => {
						throw new Error("env broke");
					},
				}),
				b: () => ({ env: async () => ({ cwd: "/b" }) as never }),
			}),
			NO_INTERFACES,
		);
		assert.deepEqual(await parts.env({ machine: "m", folder: "/w" }, context), { cwd: "/b" });
		assert.ok(errors.some((line) => String(line).includes("env broke")));
	});

	it("gives no environment from a kind left out, as it gives no providers: a losing name, a refused install", async () => {
		const env = (cwd: string) => async () => ({ cwd }) as never;
		// Opus's repro E: the kind's name is an always-installed extension's.
		const losing = agentParts({}, pluginsOf(defineExtension({ name: "test.machine" })));
		losing.apply(holdingOf({}), partsOf({ "test.machine": () => ({ env: env("/losing") }) }), NO_INTERFACES);
		assert.equal(await losing.env({ machine: "m", folder: "/w" }, context), undefined);
		// Opus's repro F: Durable refuses the kind's extension (its task is an always-installed one's).
		setRegistry(createRegistry());
		const refused = agentParts({}, pluginsOf(defineExtension({ name: "p", tasks: [task("test.t")] })));
		refused.apply(
			holdingOf({}),
			partsOf({ k: () => ({ tasks: [task("test.t")], env: env("/refused") }) }),
			NO_INTERFACES,
		);
		assert.equal(registry.snapshot().extension("k"), undefined);
		assert.equal(await refused.env({ machine: "m", folder: "/w" }, context), undefined);
		// Astra's: a losing kind ahead of an installed one leaves the environment to the installed one.
		setRegistry(createRegistry());
		const both = agentParts({}, pluginsOf(defineExtension({ name: "k" })));
		both.apply(
			holdingOf({}),
			partsOf({ k: () => ({ env: env("/losing") }), ok: () => ({ env: env("/present") }) }),
			NO_INTERFACES,
		);
		assert.deepEqual(await both.env({ machine: "m", folder: "/w" }, context), { cwd: "/present" });
	});

	it("reports a part whose ready fails and still waits for the others; a cancelled context rejects", async () => {
		const parts = agentParts();
		const slow = Promise.withResolvers<void>();
		parts.apply(
			holdingOf({}),
			partsOf({
				a: () => ({ ready: () => Promise.reject(new Error("ready broke")) }),
				b: () => ({
					ready: () => {
						throw new Error("ready threw");
					},
				}),
				c: () => ({ ready: () => slow.promise }),
			}),
			NO_INTERFACES,
		);
		let done = false;
		const waiting = parts
			.ready(context, () => CHOSEN)
			.then(() => {
				done = true;
			});
		await settled();
		assert.equal(done, false);
		slow.resolve();
		await waiting;
		assert.ok(errors.some((line) => String(line).includes("ready broke")));
		assert.ok(errors.some((line) => String(line).includes("ready threw")));
		const stuck = agentParts();
		stuck.apply(
			holdingOf({}),
			partsOf({ a: () => ({ ready: (ctx) => untilAborted(ctx).then(() => ctx.abortSignal?.throwIfAborted()) }) }),
			NO_INTERFACES,
		);
		const { context: cancelled, cancel } = withCancel(context);
		const rejected = assert.rejects(stuck.ready(cancelled, () => CHOSEN));
		cancel(new Error("caller gone"));
		await rejected;
	});

	it("lets the caller leave a part's ready that ignores its context", { timeout: 5000 }, async () => {
		const parts = agentParts();
		parts.apply(holdingOf({}), partsOf({ a: () => ({ ready: () => new Promise<void>(() => {}) }) }), NO_INTERFACES);
		const { context: own, cancel } = withCancel(context);
		const rejected = assert.rejects(
			parts.ready(own, () => CHOSEN),
			/the caller went/,
		);
		cancel(new Error("the caller went"));
		await rejected;
	});

	it("waits for what the parts were given last: a give during the wait is waited for too", async () => {
		const parts = agentParts();
		const first = Promise.withResolvers<void>();
		const second = Promise.withResolvers<void>();
		const table = partsOf({ a: (things) => ({ ready: () => (things.length === 0 ? first : second).promise }) });
		parts.apply(holdingOf({}), table, NO_INTERFACES);
		let done = false;
		const waiting = parts
			.ready(context, () => CHOSEN)
			.then(() => {
				done = true;
			});
		parts.apply(holdingOf({ a: [held("x")] }), table, NO_INTERFACES);
		first.resolve();
		await settled();
		assert.equal(done, false);
		second.resolve();
		await waiting;
	});

	it("waits for an effect started during the wait without a new give (a name an always-installed one released)", async () => {
		const parts = agentParts({}, pluginsOf(defineExtension({ name: "k" })));
		const effect = Promise.withResolvers<void>();
		const ready = Promise.withResolvers<void>();
		let ran = false;
		parts.apply(
			holdingOf({}),
			partsOf({
				k: () => ({
					ready: () => ready.promise,
					effect: () => {
						ran = true;
						return effect.promise;
					},
				}),
			}),
			NO_INTERFACES,
		);
		let done = false;
		const waiting = parts
			.ready(context, () => CHOSEN)
			.then(() => {
				done = true;
			});
		parts.plugins(new Map());
		assert.equal(ran, true);
		ready.resolve();
		await settled();
		assert.equal(done, false);
		effect.resolve();
		await waiting;
	});

	it("stops waiting for an effect that ended: its kind left while it hangs", async () => {
		const parts = agentParts();
		parts.apply(holdingOf({}), partsOf({ a: () => ({ effect: () => new Promise<void>(() => {}) }) }), NO_INTERFACES);
		const waiting = parts.ready(context, () => CHOSEN);
		parts.apply(holdingOf({}), partsOf({}), NO_INTERFACES);
		await waiting;
	});

	for (const hang of ["effect", "ready"] as const)
		it(`keeps nothing of the callers that left a wait on ${hang === "effect" ? "an effect" : "a part's shared ready"} that hangs`, async () => {
			// Astra's repros (review rounds 2 and 3): `ready: () => loading`, one promise every caller waited on.
			const loading = new Promise<void>(() => {});
			const parts = agentParts();
			parts.apply(
				holdingOf({}),
				partsOf({ a: () => (hang === "effect" ? { effect: () => loading } : { ready: () => loading }) }),
				NO_INTERFACES,
			);
			const left = async () => {
				const { context: own, cancel } = withCancel(context);
				const waiting = parts.ready(own, () => CHOSEN);
				cancel(new Error("left"));
				await assert.rejects(waiting, /left/);
				// A caller's context's signal: what a waiter still registered on the effect would keep.
				return new WeakRef(own.abortSignal!);
			};
			const refs: WeakRef<object>[] = [];
			for (let i = 0; i < 12; i++) refs.push(await left());
			assert.ok(
				await collected(refs),
				`${refs.filter((ref) => ref.deref() !== undefined).length} of 12 callers kept`,
			);
		});

	it("stops waiting for a part whose ready is parked once its give ends: the holding withdrawn", async () => {
		// Astra's repro (review round 3): a new caller was ready at once while the old one waited for the gone part.
		const parts = agentParts();
		const loading = Promise.withResolvers<void>();
		parts.apply(holdingOf({}), partsOf({ provider: () => ({ ready: () => loading.promise }) }), NO_INTERFACES);
		const old = parts.ready(context, () => CHOSEN);
		parts.withdraw();
		await parts.ready(context, () => CHOSEN);
		await old;
		loading.resolve();
	});

	it("asks no part replaced before its turn for an environment: the second kind replaced while the first answers", async () => {
		// Astra's repro (review round 3): the walk read the old gives and called the removed part after its replacement.
		const parts = agentParts();
		const gate = Promise.withResolvers<void>();
		let old = 0;
		const first = () => ({
			env: async () => {
				await gate.promise;
				return undefined;
			},
		});
		const third = () => ({ env: () => ({ cwd: "third" }) as never });
		parts.apply(
			holdingOf({}),
			partsOf({ first, second: () => ({ env: () => void old++ as never }), third }),
			NO_INTERFACES,
		);
		const resolving = parts.env({ machine: "m", folder: "/" }, context);
		parts.apply(
			holdingOf({}),
			partsOf({ first, second: () => ({ env: () => ({ cwd: "new" }) as never }), third }),
			NO_INTERFACES,
		);
		gate.resolve();
		// The gives of the call's start: the replaced one is skipped, the next kind answers.
		assert.deepEqual(await resolving, { cwd: "third" });
		assert.equal(old, 0);
	});

	for (const answer of ["resolves", "rejects"] as const)
		it(`takes no answer of a part replaced while it answered (it ${answer}): the next kind is asked`, async () => {
			// Astra's backlog probe (review round 4): a rejected old lookup moved on to nothing.
			const parts = agentParts();
			const gate = Promise.withResolvers<void>();
			const slow = () => ({
				env: async () => {
					await gate.promise;
					if (answer === "rejects") throw new Error("the old environment went");
					return { cwd: "old" } as never;
				},
			});
			const next = () => ({ env: () => ({ cwd: "next" }) as never });
			parts.apply(holdingOf({}), partsOf({ a: slow, b: next }), NO_INTERFACES);
			const resolving = parts.env({ machine: "m", folder: "/" }, context);
			parts.apply(
				holdingOf({}),
				partsOf({ a: () => ({ env: () => ({ cwd: "new" }) as never }), b: next }),
				NO_INTERFACES,
			);
			gate.resolve();
			assert.deepEqual(await resolving, { cwd: "next" });
			assert.ok(!errors.some((line) => String(line).includes("the old environment went")));
		});

	it("calls a give's ready once, shared by every caller", async () => {
		const parts = agentParts();
		let calls = 0;
		parts.apply(
			holdingOf({}),
			partsOf({
				a: () => ({
					ready: async () => {
						calls++;
					},
				}),
			}),
			NO_INTERFACES,
		);
		await Promise.all([parts.ready(context, () => CHOSEN), parts.ready(context, () => CHOSEN)]);
		await parts.ready(context, () => CHOSEN);
		assert.equal(calls, 1);
	});

	it("answers the first kind's environment at a location, and waits for every kind's readiness", async () => {
		const parts = agentParts();
		const ready = Promise.withResolvers<void>();
		parts.apply(
			holdingOf({}),
			partsOf({
				a: () => ({ env: async () => undefined, ready: () => ready.promise }),
				b: () => ({ env: async (location) => ({ cwd: location.folder }) as never }),
			}),
			NO_INTERFACES,
		);
		assert.deepEqual(await parts.env({ machine: "m", folder: "/w" }, context), { cwd: "/w" });
		let done = false;
		const waiting = parts
			.ready(context, () => CHOSEN)
			.then(() => {
				done = true;
			});
		await Promise.resolve();
		assert.equal(done, false);
		ready.resolve();
		await waiting;
	});
});
describe("a withdrawn holding", () => {
	it("uninstalls the kinds, ends their watches and effects, drops their models; the harness's own stay", async () => {
		const fit = defineExtension({ name: "fit-images" });
		const parts = agentParts({ after: [fit] });
		let stops = 0;
		let effectAborted = false;
		parts.apply(
			holdingOf({}),
			partsOf({
				a: () => ({
					providers: [fauxProvider({ provider: "provider-a" }).provider],
					again: () => () => void stops++,
					effect: async (_h, ctx) => {
						await untilAborted(ctx);
						effectAborted = true;
					},
				}),
			}),
			NO_INTERFACES,
		);
		parts.withdraw();
		await settled();
		assert.deepEqual(names(), ["fit-images"]);
		assert.deepEqual([stops, effectAborted], [1, true]);
		assert.deepEqual(parts.models.getProviders(), []);
	});
});
describe("readiness for the settings", () => {
	it("asks a give's ready again for other settings, once each, and waits for that one", async () => {
		const parts = agentParts();
		const asked: unknown[] = [];
		const gate = Promise.withResolvers<void>();
		parts.apply(
			holdingOf({}),
			partsOf({
				a: () => ({
					ready: async () => {
						asked.push(asked.length);
						if (asked.length === 2) await gate.promise;
					},
				}),
			}),
			NO_INTERFACES,
		);
		await parts.ready(context, () => "first");
		await parts.ready(context, () => "first");
		let done = false;
		const waiting = parts
			.ready(context, () => "second")
			.then(() => {
				done = true;
			});
		await settled();
		assert.equal(done, false, "waits for the readiness of the new settings");
		gate.resolve();
		await waiting;
		await parts.ready(context, () => "second");
		assert.equal(asked.length, 2);
	});
});
describe("interface-wide parts", () => {
	/** A held thing of `kind` implementing `face`, linked `depth` above. */
	const implementing = (thing: string, kind: string, face: string, depth = 0): HeldThing =>
		({ thing, kind, implements: face, depth }) as unknown as HeldThing;
	/** The interface parts table: per interface name, each plugin's part. */
	const interfacesOf = (parts: Record<string, Record<string, KindPart>>): InterfaceParts =>
		new Map(
			Object.entries(parts).map(([name, byPlugin]) => [
				name,
				Object.entries(byPlugin).map(([plugin, part]) => ({
					value: {
						interface: { name, version: 1, fingerprint: "f" },
						part: part as unknown as InterfaceHarness["part"],
					},
					plugin,
				})),
			]),
		);

	it("gives each plugin's part the things the holding lists at its slot, not a kind's list", () => {
		const parts = agentParts();
		const seen: string[][] = [];
		const watching = (things: readonly HeldThing[]) => {
			seen.push(things.map(({ thing }) => thing));
			return { namespace: { name: "models", description: "Models." } };
		};
		const slot = interfaceSlot("test.provider", "test-models");
		parts.apply(
			holdingOf({
				// The kinds' lists (their own parts' things) and the slot's: the things implementing the interface, of
				// every kind, at the binding the holding selected for this part, nearest last.
				"test.anthropic": [implementing("b", "test.anthropic", "test.provider", 1)],
				"test.box": [implementing("x", "test.box", "test.machine")],
				[slot]: [
					implementing("a", "test.openai", "test.provider", 1),
					implementing("b", "test.anthropic", "test.provider", 1),
					implementing("c", "test.anthropic", "test.provider"),
				],
			}),
			new Map(),
			interfacesOf({ "test.provider": { "test-models": watching } }),
		);
		assert.deepEqual(seen, [["a", "b", "c"]]);
		assert.deepEqual(names(), ["test.provider@test-models"]);
	});

	it("applies every plugin's part for one interface, each under its own name, also with nothing held", () => {
		const parts = agentParts();
		parts.apply(
			holdingOf({}),
			new Map(),
			interfacesOf({
				"test.provider": { one: () => ({ tools: [tool("one_list")] }), two: () => ({ tools: [tool("two_list")] }) },
			}),
		);
		assert.deepEqual(names(), ["test.provider@one", "test.provider@two"]);
	});

	it("calls the part again only when its slot's list changes, not when a kind's does", () => {
		const parts = agentParts();
		let calls = 0;
		const table = interfacesOf({
			"test.provider": {
				p: () => {
					calls++;
					return {};
				},
			},
		});
		const slot = interfaceSlot("test.provider", "p");
		// The holding keeps a slot's array while its things stay the same.
		const listed = [implementing("a", "test.anthropic", "test.provider")];
		parts.apply(holdingOf({ [slot]: listed }), new Map(), table);
		parts.apply(holdingOf({ [slot]: listed, "test.box": [implementing("x", "test.box", "")] }), new Map(), table);
		assert.equal(calls, 1);
		parts.apply(
			holdingOf({ [slot]: [...listed, implementing("b", "test.anthropic", "test.provider")] }),
			new Map(),
			table,
		);
		assert.equal(calls, 2);
	});

	it("composes the providers an interface part gives, and drops them with its plugin's part", () => {
		const parts = agentParts();
		const one = fauxProvider({ provider: "thing-1" });
		parts.apply(
			holdingOf({}),
			new Map(),
			interfacesOf({ "test.provider": { p: () => ({ providers: [one.provider] }) } }),
		);
		assert.equal(parts.models.getProvider("thing-1"), one.provider);
		parts.apply(holdingOf({}), new Map(), new Map());
		assert.deepEqual(parts.models.getProviders(), []);
		assert.deepEqual(names(), []);
	});
});
