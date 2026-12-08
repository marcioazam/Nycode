// What a session's agent gets from what it holds, the installs (`agent-parts.ts`, `installs.ts`; target §6): the
// harness's own extensions and the always-installed ones first, then each kind's extension under the kind's name,
// called also with nothing held; a kind given again replaced in place, keeping its position; nothing installed again
// for unchanged inputs; one owner per name; departures before arrivals; a refused install and a throwing part leave
// the kind out, reported, and a blocked one gets in once its blocker leaves.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { defineExtension, defineTool, type HarnessPart, type HeldThing } from "@earendil-works/p4/v1/worker";
import { obj } from "@nycode/schema";
import { collected } from "../../../../../test/until.ts";
import {
	agentParts,
	errors,
	held,
	holdingOf,
	NO_INTERFACES,
	names,
	partsOf,
	pluginsOf,
	publications,
	registry,
	setPublications,
	task,
	tool,
} from "./shared.ts";

describe("the kinds' extensions", () => {
	it("installs a part's extension under its kind's name, also with nothing held, with its namespace and tasks", () => {
		const parts = agentParts();
		const run = task("test.board.sweep");
		const seen: (readonly HeldThing[])[] = [];
		parts.apply(
			holdingOf({}),
			partsOf({
				"test.board": (things) => {
					seen.push(things);
					return { namespace: { name: "board", description: "Boards." }, tasks: [run] };
				},
			}),
			NO_INTERFACES,
		);
		assert.deepEqual(seen, [[]]);
		const installed = registry.snapshot().extension("test.board");
		assert.equal(installed?.namespace?.name, "board");
		assert.deepEqual(installed?.tasks, [run]);
		assert.deepEqual(installed?.tools, undefined);
	});

	it("replaces only the kind whose held things changed, in place, keeping its position; the others not called", () => {
		const parts = agentParts();
		const calls: string[] = [];
		const part = (kind: string) => (things: readonly HeldThing[]) => {
			calls.push(kind);
			return { tools: things.map(({ thing }) => tool(`${kind}_${thing}`)) };
		};
		const table = partsOf({ a: part("a"), b: part("b"), c: part("c") });
		// The holding keeps an unchanged kind's array: the same arrays for a and c.
		const [a, c] = [[], []];
		parts.apply(holdingOf({ a, b: [held("one")], c }), table, NO_INTERFACES);
		const [beforeA, beforeC] = [registry.snapshot().extension("a"), registry.snapshot().extension("c")];
		calls.length = 0;
		setPublications(0);
		parts.apply(holdingOf({ a, b: [held("one"), held("two")], c }), table, NO_INTERFACES);
		assert.deepEqual(calls, ["b"]);
		assert.equal(publications, 1);
		assert.deepEqual(names(), ["a", "b", "c"]);
		assert.equal(registry.snapshot().extension("a"), beforeA);
		assert.equal(registry.snapshot().extension("c"), beforeC);
		assert.deepEqual(
			registry
				.snapshot()
				.extension("b")
				?.tools?.map(({ name }) => name),
			["b_one", "b_two"],
		);
	});

	it("changes nothing for the same holding and parts, and installs no new object for an equal result", () => {
		const parts = agentParts();
		const same = tool("same");
		const table = partsOf({ a: () => ({ tools: [same] }) });
		parts.apply(holdingOf({ a: [held("x")] }), table, NO_INTERFACES);
		const installed = registry.snapshot().extension("a");
		setPublications(0);
		parts.apply(holdingOf({ a: [held("x")] }), table, NO_INTERFACES);
		assert.equal(publications, 0);
		assert.equal(registry.snapshot().extension("a"), installed);
	});

	it("keeps the extension for an equivalent prompt: a section and a list of it, no prompt and an empty list", () => {
		const parts = agentParts();
		const section = { key: "hello", render: () => "" };
		const prompts: HarnessPart["prompt"][] = [section, [section], section, undefined, [], undefined];
		let i = 0;
		const table = partsOf({ a: () => ({ prompt: prompts[i] }) });
		parts.apply(holdingOf({ a: [held("0")] }), table, NO_INTERFACES);
		const first = registry.snapshot().extension("a");
		for (i = 1; i < 3; i++) parts.apply(holdingOf({ a: [held(String(i))] }), table, NO_INTERFACES);
		assert.equal(registry.snapshot().extension("a"), first);
		parts.apply(holdingOf({ a: [held("3")] }), table, NO_INTERFACES);
		const none = registry.snapshot().extension("a");
		assert.notEqual(none, first);
		for (i = 4; i < 6; i++) parts.apply(holdingOf({ a: [held(String(i))] }), table, NO_INTERFACES);
		assert.equal(registry.snapshot().extension("a"), none);
	});

	it("appends a kind registered later and uninstalls one whose part is gone", () => {
		const parts = agentParts();
		parts.apply(holdingOf({}), partsOf({ a: () => ({}), b: () => ({}) }), NO_INTERFACES);
		parts.apply(holdingOf({}), partsOf({ b: () => ({}), c: () => ({}), a: () => ({}) }), NO_INTERFACES);
		assert.deepEqual(names(), ["a", "b", "c"]);
		parts.apply(holdingOf({}), partsOf({ c: () => ({}) }), NO_INTERFACES);
		assert.deepEqual(names(), ["c"]);
	});

	it("leaves a kind out when Durable refuses its extension, and reports it once", () => {
		const parts = agentParts();
		const shared = task("test.shared");
		const ok = { a: () => ({ tasks: [shared] }), b: () => ({}) };
		parts.apply(holdingOf({}), partsOf(ok), NO_INTERFACES);
		// b's new extension takes a's task name: refused; b was installed before and is left out now.
		const refusing = { ...ok, b: () => ({ tasks: [task("test.shared")] }) };
		parts.apply(holdingOf({ b: [held("x")] }), partsOf(refusing), NO_INTERFACES);
		parts.apply(holdingOf({ b: [held("y")] }), partsOf(refusing), NO_INTERFACES);
		assert.deepEqual(names(), ["a"]);
		assert.equal(errors.filter((line) => String(line).includes("b:")).length, 1);
	});

	it("gives a kind whose part throws nothing, reported, and keeps the others", () => {
		const parts = agentParts();
		const table = (fail: boolean) =>
			partsOf({
				a: () => ({}),
				b: () => {
					if (fail) throw new Error("broken part");
					return {};
				},
			});
		parts.apply(holdingOf({}), table(false), NO_INTERFACES);
		parts.apply(holdingOf({ b: [held("x")] }), table(true), NO_INTERFACES);
		assert.deepEqual(names(), ["a"]);
		assert.ok(errors.some((line) => String(line).includes("broken part")));
	});

	it("installs code mode's slot, the always-installed ones, image fitting, then the kinds", () => {
		const parts = agentParts(
			{ before: [defineExtension({ name: "codemode" })], after: [defineExtension({ name: "fit-images" })] },
			pluginsOf(defineExtension({ name: "dispatcher" })),
		);
		parts.apply(holdingOf({}), partsOf({ a: () => ({}) }), NO_INTERFACES);
		assert.deepEqual(names(), ["codemode", "dispatcher", "fit-images", "a"]);
	});
});
describe("the always-installed extensions", () => {
	it("replaces a new object of a name in place, appends a new name, uninstalls one gone, leaves a refused one out", () => {
		const parts = agentParts();
		const one = defineExtension({ name: "one", tasks: [task("test.one")] });
		parts.plugins(pluginsOf(one, defineExtension({ name: "two" })));
		const again = defineExtension({ name: "one" });
		parts.plugins(pluginsOf(again, defineExtension({ name: "two" }), defineExtension({ name: "three" })));
		assert.deepEqual(names(), ["one", "two", "three"]);
		assert.equal(registry.snapshot().extension("one"), again);
		parts.plugins(pluginsOf(again, defineExtension({ name: "bad", tasks: [task("nycode.generation")] })));
		assert.deepEqual(names(), ["one"]);
		assert.ok(errors.some((line) => String(line).includes("plugin bad")));
	});
});
describe("one owner per name, departures before arrivals", () => {
	it("keeps a task that moves to a renamed kind in one change (the old kind leaves first)", () => {
		const parts = agentParts();
		const sweep = task("test.sweep");
		parts.apply(holdingOf({}), partsOf({ "test.old": () => ({ tasks: [sweep] }) }), NO_INTERFACES);
		parts.apply(holdingOf({}), partsOf({ "test.new": () => ({ tasks: [sweep] }) }), NO_INTERFACES);
		assert.deepEqual(names(), ["test.new"]);
		assert.deepEqual(errors, []);
	});

	it("installs a task moving between two kinds in one change, whichever comes first", () => {
		const parts = agentParts();
		const moving = task("test.moving");
		const table = (owner: "a" | "b") =>
			partsOf({
				b: () => ({ tasks: owner === "b" ? [moving] : [] }),
				a: () => ({ tasks: owner === "a" ? [moving] : [] }),
			});
		parts.apply(holdingOf({}), table("a"), NO_INTERFACES);
		parts.apply(holdingOf({ a: [held("x")], b: [held("x")] }), table("b"), NO_INTERFACES);
		assert.deepEqual(registry.snapshot().extension("b")?.tasks, [moving]);
		assert.deepEqual(registry.snapshot().extension("a")?.tasks, []);
		assert.deepEqual(errors, []);
	});

	it("installs a refused kind once what blocked it leaves, without calling it again", () => {
		const parts = agentParts();
		const shared = task("test.shared");
		const calls: string[] = [];
		const b = (): HarnessPart => {
			calls.push("b");
			return { tasks: [shared] };
		};
		const table = (aHas: boolean) => partsOf({ a: () => ({ tasks: aHas ? [shared] : [] }), b });
		const things = [held("b")];
		parts.apply(holdingOf({ b: things }), table(true), NO_INTERFACES);
		assert.equal(registry.snapshot().extension("b"), undefined);
		parts.apply(holdingOf({ a: [held("x")], b: things }), table(false), NO_INTERFACES);
		assert.deepEqual(calls, ["b"]);
		assert.deepEqual(registry.snapshot().extension("b")?.tasks, [shared]);
	});

	it("refuses an always-installed extension named like a kind, and its removal leaves the kind", () => {
		const parts = agentParts();
		parts.apply(holdingOf({}), partsOf({ "test.a": () => ({ tasks: [task("test.a.sweep")] }) }), NO_INTERFACES);
		const kinds = registry.snapshot().extension("test.a");
		parts.plugins(pluginsOf(defineExtension({ name: "test.a" })));
		assert.equal(registry.snapshot().extension("test.a"), kinds);
		assert.ok(errors.some((line) => String(line).includes("plugin test.a")));
		parts.plugins(pluginsOf());
		assert.equal(registry.snapshot().extension("test.a"), kinds);
		// The kind still owns its name: the plugin's extension, given again, waits again.
		parts.plugins(pluginsOf(defineExtension({ name: "test.a" })));
		assert.equal(registry.snapshot().extension("test.a"), kinds);
	});

	it("never lets another source replace or uninstall the harness's own extension", () => {
		const fit = defineExtension({ name: "fit-images" });
		const parts = agentParts({ after: [fit] }, pluginsOf(defineExtension({ name: "fit-images", tasks: [] })));
		assert.equal(registry.snapshot().extension("fit-images"), fit);
		parts.plugins(pluginsOf());
		parts.apply(holdingOf({}), partsOf({ "fit-images": () => ({}) }), NO_INTERFACES);
		parts.apply(holdingOf({}), partsOf({}), NO_INTERFACES);
		assert.equal(registry.snapshot().extension("fit-images"), fit);
	});

	it("gives a name back to the waiting source once its owner leaves", () => {
		const parts = agentParts();
		parts.apply(holdingOf({}), partsOf({ shared: () => ({}) }), NO_INTERFACES);
		const plugin = defineExtension({ name: "shared" });
		parts.plugins(pluginsOf(plugin));
		assert.notEqual(registry.snapshot().extension("shared"), plugin);
		parts.apply(holdingOf({}), partsOf({}), NO_INTERFACES);
		assert.equal(registry.snapshot().extension("shared"), plugin);
	});

	it("installs an always-installed extension given again as the same object only once", () => {
		const one = defineExtension({ name: "one" });
		const parts = agentParts({}, pluginsOf(one));
		setPublications(0);
		parts.plugins(pluginsOf(one));
		assert.equal(publications, 0);
	});

	it("installs an always-installed extension's tools as a part's, one installed object per contribution", () => {
		const direct = defineTool({
			name: "p_direct",
			description: "Direct.",
			parameters: obj({}),
			direct: true,
			execute: async () => ({ output: [] }),
		});
		const plugin = defineExtension({ name: "p", tools: [tool("p_hidden"), direct] });
		const parts = agentParts({}, pluginsOf(plugin));
		const installed = registry.snapshot().extension("p")!;
		const [hidden, offered] = installed.tools!;
		assert.deepEqual([hidden!.deferred, hidden!.callers], [true, ["tools"]]);
		assert.deepEqual(offered, direct);
		// The same contribution again: the same installed object, nothing published (Installs compares by identity).
		setPublications(0);
		parts.plugins(pluginsOf(plugin));
		assert.equal(publications, 0);
		assert.equal(registry.snapshot().extension("p"), installed);
	});

	it("lets go of an always-installed extension's installed object once it is no longer contributed", async () => {
		const parts = agentParts();
		const installed = (() => {
			parts.plugins(pluginsOf(defineExtension({ name: "p", tools: [tool("p_hidden")] })));
			return new WeakRef(registry.snapshot().extension("p")!);
		})();
		parts.plugins(pluginsOf());
		assert.ok(await collected([installed]));
	});
});
