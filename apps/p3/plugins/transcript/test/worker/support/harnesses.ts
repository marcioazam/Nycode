// Stand-in harnesses of the transcript worker tests: one Durable-backed harness, and one a case replaces as a
// reload of the harness plugin does.

import { BACKGROUND_CONTEXT as context, contribute, defineFacet, type P3Principal, type Writable } from "@nycode/p3/v1";
import { type TestedPlugin, testPlugin } from "@nycode/p3/v1/testing";
import {
	type ConversationView,
	createModels,
	createRegistry,
	fauxAssistantMessage,
	fauxProvider,
	Harness,
	type OpenHarness,
	SessionHarness,
	StoreStorage,
	WorkerRuntime,
} from "@nycode/p3/v1/worker";
import { sessionRow, standIns } from "../../../../harness/test/stubs.ts";
import { PLUGIN, SESSION } from "./shared.ts";

/**
 * A stand-in harness: Durable on the worker's store answering "ok", counting the followers of conversations and
 * keeping each observation's first view weakly (`firstViews`). With `opens`, its first open fails and it opens on its
 * retry (a second later), so it is not open yet after the load.
 */
export function standInHarness(counts: Counts) {
	return defineFacet((host) => {
		host.serve(SessionHarness, { compose: (table) => table[0]?.value });
		contribute(host, "test.harness", (self) => {
			const runtime = self.registry(WorkerRuntime);
			const faux = fauxProvider({ provider: "faux", models: [{ id: "faux-model" }] });
			const opened = self.open(
				async (open) => {
					if (counts.opens !== undefined && counts.opens++ === 0) throw new Error("the first open fails");
					const models = createModels();
					models.setProvider(faux.provider);
					const storage = await StoreStorage.open(runtime.value.store, "harness", open);
					const durable = await Harness.open(storage, { models, registry: createRegistry() }, open);
					await durable.root(open, { agent: { model: { provider: "faux", modelId: "faux-model" } } });
					durable.resume();
					return durable;
				},
				(durable, _reason, close) => durable.close(close),
			);
			const harness: OpenHarness = {
				get durable() {
					// Counts the follows; every other member is Durable's own, on Durable.
					return new Proxy(opened.value, {
						get: (target, key) => {
							if (key === "observeConversation") {
								counts.observers++;
								return observedWeakly(target, counts.firstViews);
							}
							const value = Reflect.get(target, key, target);
							return typeof value === "function" ? value.bind(target) : value;
						},
					});
				},
				submit: async (_conversation, { text, requestId }, ctx) => {
					faux.appendResponses([fauxAssistantMessage(`ok: ${text}`)]);
					const root = await opened.value.root(ctx);
					await root.submit({ type: "input", content: text, requestId }, ctx);
				},
			};
			self.contribute(SessionHarness, harness);
		});
	});
}

/** What `standInHarness` counts and keeps. */
export type Counts = { observers: number; opens?: number; readonly firstViews: WeakRef<ConversationView>[] };

/** `durable.observeConversation`, keeping each observation's first view in `firstViews` weakly. */
function observedWeakly(durable: Harness, firstViews: WeakRef<ConversationView>[]): Harness["observeConversation"] {
	return async (...args) => {
		const observation = await durable.observeConversation(...args);
		firstViews.push(new WeakRef(observation.value));
		return observation;
	};
}

/**
 * How a case drives `swappableHarness`: `swap` replaces the harness; `attached`, set by the case, runs after each
 * observation of a conversation attached and before its follower gets it, with the count of harnesses opened so far
 * and the one observed.
 */
export type Swap = { swap?: () => Promise<void>; attached?: (opens: number, harness: OpenHarness) => Promise<void> };

/**
 * A stand-in harness that `swap` replaces as a reload of the harness plugin does: its contribution withdrawn first,
 * then its Durable closed (which ends the observers it had), then a new one opened on the store and contributed.
 */
function swappableHarness(control: Swap) {
	return defineFacet((host) => {
		host.serve(SessionHarness, { compose: (table) => table[0]?.value });
		contribute(host, "test.harness", (self) => {
			const runtime = self.registry(WorkerRuntime);
			const faux = fauxProvider({ provider: "faux", models: [{ id: "faux-model" }] });
			const given = self.writable<OpenHarness | undefined>(undefined);
			// The registry composes its first entry's value: `undefined` stands for the contribution withdrawn.
			self.contribute(SessionHarness, given as Writable<OpenHarness>);
			let durable: Harness | undefined;
			let opens = 0;
			const open = async (ctx: typeof context): Promise<OpenHarness> => {
				const models = createModels();
				models.setProvider(faux.provider);
				const storage = await StoreStorage.open(runtime.value.store, "harness", ctx);
				const opened = await Harness.open(storage, { models, registry: createRegistry() }, ctx);
				await opened.root(ctx, { agent: { model: { provider: "faux", modelId: "faux-model" } } });
				opened.resume();
				durable = opened;
				const count = ++opens;
				const harness: OpenHarness = {
					durable: new Proxy(opened, {
						get: (target, key) => {
							const value = Reflect.get(target, key, target);
							if (typeof value !== "function") return value;
							if (key !== "observeConversation") return value.bind(target);
							return async (...args: unknown[]) => {
								const observation = await Reflect.apply(value, target, args);
								await control.attached?.(count, harness);
								return observation;
							};
						},
					}),
					submit: async (_conversation, { text, requestId }, call) => {
						faux.appendResponses([fauxAssistantMessage(`ok: ${text}`)]);
						await (await opened.root(call)).submit({ type: "input", content: text, requestId }, call);
					},
				};
				return harness;
			};
			self.open(
				async (ctx) => {
					given.set(await open(ctx));
					return null;
				},
				async (_none, _reason, ctx) => durable?.close(ctx),
			);
			control.swap = async () => {
				given.set(undefined);
				await durable?.close(context);
				given.set(await open(context));
			};
		});
	});
}

/** The transcript plugin on a worker of its own beside `swappableHarness(control)`. */
export function swappable(control: Swap): Promise<TestedPlugin<P3Principal>> {
	return testPlugin(
		PLUGIN,
		{
			kind: "worker",
			session: SESSION,
			stubs: [{ name: "test.harness", facet: swappableHarness(control) }],
			server: standIns(sessionRow(SESSION, "/tmp"), []).server,
		},
		context,
	);
}
