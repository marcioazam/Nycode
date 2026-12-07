// A replaceable harness raced at observation attachment, with counters and gates the follower race tests drive.

import { BACKGROUND_CONTEXT as context, contribute, defineFacet, type Writable } from "@nycode/p3/v1";
import {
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

export class Control {
	gate?:
		| { when: "before" | "after"; entered: PromiseWithResolvers<void>; ready: PromiseWithResolvers<void> }
		| undefined;
	holdEnd = false;
	lateEnd?: () => void;
	close!: () => Promise<void>;
	open!: () => Promise<void>;
	say!: (text: string) => Promise<void>;
	weak?: WeakRef<OpenHarness>;
	starts = 0;
	detaches = 0;
	frames = 0;
	closeGiven!: () => Promise<void>;
	async swap() {
		await this.close();
		await this.open();
	}
	delay(when: "before" | "after") {
		this.gate = { when, entered: Promise.withResolvers<void>(), ready: Promise.withResolvers<void>() };
		return this.gate;
	}
}

export function facet(c: Control) {
	return defineFacet((host) => {
		host.serve(SessionHarness, { compose: (table) => table[0]?.value });
		contribute(host, "test.swap", (self) => {
			const runtime = self.registry(WorkerRuntime);
			const given = self.writable<OpenHarness | undefined>(undefined);
			self.contribute(SessionHarness, given as Writable<OpenHarness>);
			let active: Harness | undefined;
			const faux = fauxProvider({ provider: "faux", models: [{ id: "faux-model" }] });
			c.closeGiven = async () => active?.close(context);
			c.close = async () => {
				given.set(undefined);
				const old = active;
				active = undefined;
				await old?.close(context);
			};
			c.open = async () => {
				const models = createModels();
				models.setProvider(faux.provider);
				const storage = await StoreStorage.open(runtime.value.store, "harness", context);
				const h = await Harness.open(storage, { models, registry: createRegistry() }, context);
				await h.root(context, { agent: { model: { provider: "faux", modelId: "faux-model" } } });
				h.resume();
				active = h;
				const observed = new Proxy(h, {
					get(target, key) {
						if (key === "observeConversation")
							return async (...[id, obs, ctx]: Parameters<Harness["observeConversation"]>) => {
								c.starts++;
								const g = c.gate;
								c.gate = undefined;
								if (g?.when === "before") {
									g.entered.resolve();
									await g.ready.promise;
								}
								const sub = await h.observeConversation(
									id,
									{
										advance: (v, x) => {
											c.frames++;
											obs.advance(v, x);
										},
										end: (end) => {
											if (c.holdEnd) c.lateEnd = () => obs.end(end);
											else obs.end(end);
										},
									},
									ctx,
								);
								if (g?.when === "after") {
									g.entered.resolve();
									await g.ready.promise;
								}
								return {
									value: sub.value,
									detach() {
										c.detaches++;
										sub.detach();
									},
								};
							};
						const val = Reflect.get(target, key, target);
						return typeof val === "function" ? val.bind(target) : val;
					},
				});
				const wrapped: OpenHarness = {
					durable: observed,
					submit: async (_conversation, input, ctx) => {
						faux.appendResponses([fauxAssistantMessage(`ok: ${input.text}`)]);
						await (await h.root(ctx)).submit(
							{ type: "input", content: input.text, requestId: input.requestId },
							ctx,
						);
					},
				};
				c.weak = new WeakRef(wrapped);
				given.set(wrapped);
			};
			c.say = async (text) => {
				faux.appendResponses([fauxAssistantMessage(`ok: ${text}`)]);
				await (await active!.root(context)).submit({ type: "input", content: text, requestId: text }, context);
				await active!.waitForIdle(context);
			};
			self.open(
				async () => {
					await c.open();
					return null;
				},
				async () => active?.close(context),
			);
		});
	});
}
