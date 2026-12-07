// Shared fixtures of the agent-parts tests (`agent-parts.ts`, `installs.ts`): the session, the parts and
// holding builders, the registry and Durable each case gets, and the `AgentParts` factory over them.

import { afterEach, beforeEach, mock } from "node:test";
import { BACKGROUND_CONTEXT as context, defineThing, type TableItem } from "@earendil-works/p4/v1";
import {
	createModels,
	createRegistry,
	defineTask,
	defineTool,
	type Extension,
	type HarnessSession,
	type HeldThing,
	type Holding,
	type KindPart,
	type Registry,
} from "@earendil-works/p4/v1/worker";
import { Harness, MemoryStorage } from "@nycode/durable";
import { obj } from "@nycode/schema";
import { AgentParts, type InterfaceParts, type Own, type Parts, type Plugins } from "../../../parts/agent-parts.ts";
import { effectsOf } from "../../../runtime/effects.ts";

const SESSION: HarnessSession = {
	session: "s1",
	workspace: "s1",
	things: () => [],
	hold: () => {
		throw new Error("no session-scoped object here");
	},
	location: async () => undefined,
};

/** A tool named `name` (behind code mode by default: it declares a schema). */
export const tool = (name: string) =>
	defineTool({
		name,
		description: name,
		parameters: obj({}),
		structuredOutputSchema: obj({}),
		execute: async () => ({ output: [], structuredOutput: {} }),
	});

/** A task named `name` that never runs here. */
export const task = (name: string) =>
	defineTask<null, { phase: "run" }, null>({
		name,
		version: 1,
		initial: () => ({ phase: "run" }),
		phases: { run: async () => {} },
		abort: async () => {},
	});

/** A held thing of `kind` (the parts here read only its id). */
export const held = (thing: string): HeldThing => ({ thing }) as unknown as HeldThing;

/** The session's settings the readiness is asked with (one value throughout, unless a case changes it). */
export const CHOSEN = Symbol("the settings");

/** No interface-wide parts. */
export const NO_INTERFACES: InterfaceParts = new Map();

/** The parts table with `parts` by kind name, each from plugin `test`. */
export const partsOf = (parts: Record<string, KindPart>): Parts =>
	new Map(
		Object.entries(parts).map(([kind, part]) => [
			kind,
			{ value: { kind, info: defineThing(kind, { version: 1, ticks: {} }).info, part }, plugin: "test" },
		]),
	);

/** The plugins table with `extensions` by name. */
export const pluginsOf = (...extensions: Extension[]): Plugins =>
	new Map(extensions.map((value): [string, TableItem<Extension>] => [value.name, { value, plugin: "test" }]));

/** A holding of `things` by kind. */
export const holdingOf = (things: Record<string, readonly HeldThing[]>): Holding => ({
	workspace: "s1",
	things: new Map(Object.entries(things)),
});

export let registry: Registry;
let durable: Harness;
export let publications: number;
export let errors: unknown[];

beforeEach(async () => {
	registry = createRegistry();
	durable = await Harness.open(new MemoryStorage(), { models: createModels(), registry }, context);
	publications = 0;
	composed = 0;
	registry.subscribe(() => publications++);
	errors = [];
	mock.method(console, "error", (...args: unknown[]) => errors.push(args.join(" ")));
});

afterEach(async () => {
	mock.restoreAll();
	await durable.close(context);
});

/** How many `Models` the parts composed. */
export let composed = 0;

/** Agent parts over the test's registry: the harness's own `before` and `after` the always-installed `plugins`. */
export const agentParts = (own: Partial<Own> = {}, plugins: Plugins = new Map()) =>
	new AgentParts(
		registry,
		SESSION,
		{ before: own.before ?? [], after: own.after ?? [] },
		plugins,
		effectsOf(durable),
		() => composed++,
		context,
	);

/** The names installed, in order. */
export const names = () =>
	registry
		.snapshot()
		.installed()
		.map(({ name }) => name);

/** Lets pending microtasks and one macrotask turn run. */
export const settled = () => new Promise((resolve) => setImmediate(resolve));

/** Replaces the registry (a case isolating a refused install). */
export function setRegistry(value: Registry) {
	registry = value;
}

/** Resets the counted publications. */
export function setPublications(value: number) {
	publications = value;
}
