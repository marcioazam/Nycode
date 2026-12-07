// The worker's core facet: its registries, its natives, the Harness and the server's lifecycle calls. The locals and
// registries it uses live in `worker/` (liveness.ts, location.ts, parts.ts, registries.ts, environments.ts).
import type { AssistantMessage } from "@nycode/ai";
import type { Models } from "@nycode/ai/models";
import type { Native, RegistryValue, Store } from "@nycode/chord";
import { copyFiles } from "@nycode/chord/app/files";
import type { Context } from "@nycode/chord/context";
import { BACKGROUND_CONTEXT } from "@nycode/chord/context";
import {
	type ConversationId,
	configure,
	type DocumentReader,
	Harness as DurableHarness,
	type HarnessOptions,
	type HarnessSettings,
} from "@nycode/durable";
import type { ImageProcessor } from "@nycode/durable/tools";
import { defineFacet, type Facet, forbidden, type Self } from "../chord.ts";
import { topLevelConversations } from "../conversation/main-conversation.ts";
import { type Location, sameLocation } from "../environments/location.ts";
import { durableContext, durableRegistry, ExtensionSwitches, Extensions } from "../harness/durable.ts";
import { harnessModels } from "../harness/harness-models.ts";
import { hostFiles, sessionDirectory } from "../server/host-dirs.ts";
import { durableStorage } from "./session-store.ts";
import { WorkerBoundary } from "./session-worker.ts";
import { Execution, localMachine } from "./worker/environments.ts";
import type { Liveness } from "./worker/liveness.ts";
import type { SessionLocation } from "./worker/location.ts";
import {
	HarnessHost,
	HarnessNative,
	type HarnessParts,
	harnessOf,
	type ModelRequest,
	type PluginLoad,
	pendingWork,
	type WorkerInit,
	type WorkerParts,
	WorkerProcess,
} from "./worker/parts.ts";
import {
	ConversationLocations,
	HarnessConfig,
	HarnessEnvironments,
	RelocationChecks,
	serveWorkerRegistries,
} from "./worker/registries.ts";

export { type Location, LocationSchema, locationText, sameLocation } from "../environments/location.ts";
export { ExtensionSwitches, Extensions } from "../harness/durable.ts";
export { type SessionInit, WorkerBoundary } from "./session-worker.ts";

/** The worker's core facet: its registries, its natives, the Harness and the server's lifecycle calls. */
export function workerCore(
	init: WorkerInit,
	liveness: Liveness,
	location: SessionLocation,
	store: Store,
	root: WorkerParts["root"],
	images: ImageProcessor,
	/** The worker's plugin load, which the worker entry marks loaded (diagnostics name its state). */
	load: PluginLoad,
	/** The worker host's telemetry adapter, the Harness's too (its `nycode.durable.*` and nycode-ai's spans); none in tests. */
	telemetry: HarnessOptions["telemetry"],
): Facet {
	return defineFacet((host, self) => {
		serveWorkerRegistries(host);
		host.serve(WorkerProcess, { compose: (table) => table[0]?.value });
		const own = sessionDirectory(init.dataDir, init.values.session.id);
		const copyFilesTo = (session: string, context: Context) =>
			copyFiles({ store, files: hostFiles(own) }, sessionDirectory(init.dataDir, session), context);
		self.contribute(WorkerProcess, { init, liveness, location, root, copyFilesTo, images, store });
		host.serve(HarnessNative, { compose: (table) => table[0]?.value });
		host.serve(HarnessHost, (_params, self) => {
			self.contribute(HarnessNative, openHarness(self, init, location, store, load, telemetry));
			return {};
		});
		host.serve(WorkerBoundary, (_params, principal, self) => {
			if (principal.kind !== "server") throw forbidden("server lifecycle only");
			const harness = harnessOf(self);
			const checks = self.registry(RelocationChecks);
			return {
				prepare: async (input, ctx) => {
					const frozen = liveness.freeze();
					try {
						const inspection = await harness().durable.inspect(ctx);
						const busy = [
							...new Set(
								inspection.tasks
									.filter((task) => !task.record.background)
									.map((task) => task.record.conversationId),
							),
						].sort((a, b) => a - b);
						const tasks = pendingWork(inspection);
						let refusal: string | undefined;
						// Under the fence: nothing can change what the checks read (no task runs, nothing is admitted).
						if (frozen && tasks === 0 && input !== null)
							for (const check of checks.value.values()) {
								refusal = await check(harness().durable, location.value, input.to, ctx);
								if (refusal !== undefined) break;
							}
						const accepted = frozen && tasks === 0 && refusal === undefined;
						if (!accepted && frozen) liveness.unfreeze();
						return { accepted, tasks, busy, ...(refusal === undefined ? {} : { refusal }) };
					} catch (error) {
						if (frozen) liveness.unfreeze();
						throw error;
					}
				},
				cancel: async () => {
					liveness.unfreeze();
					return null;
				},
				relocate: async (next, ctx) => {
					if (!liveness.relocating) throw new Error("Relocation was not prepared");
					await harness().relocate(next, ctx);
					liveness.unfreeze();
					return null;
				},
			};
		});
	});
}

/**
 * Moves the top-level conversations (the root and its `/tree` branches) and the conversations following the session to
 * `session.cwd` in one commit (those already there stay untouched), after the placement provider committed what an older
 * version left unplaced. Children copied the session's
 * cwd when created, so a move leaves them behind; this runs at every start (sessions moved before subagents tracked
 * their own cwd still hold the old path) and at every in-place relocation. Nothing resolves against this process's cwd.
 * Returns the own locations of the other conversations.
 */
async function followSession(
	place:
		| ((
				harness: DurableHarness,
				session: Location,
				context: Context,
		  ) => Promise<{ readonly followers: readonly ConversationId[]; readonly own: readonly Location[] }>)
		| undefined,
	harness: DurableHarness,
	session: Location,
	context: Context,
): Promise<readonly Location[]> {
	const placed = place ? await place(harness, session, context) : { followers: [], own: [] };
	const stale: ConversationId[] = [];
	for (const id of [...(await topLevelConversations(harness, context)), ...placed.followers]) {
		const current = (await (await harness.conversation(id, context))?.agent(context))?.cwd;
		if (current !== undefined && current !== session.cwd && !stale.includes(id)) stale.push(id);
	}
	if (stale.length)
		await harness.commit(async (tx) => {
			for (const id of stale) await configure(tx, id, { cwd: session.cwd });
		}, context);
	return placed.own;
}

/**
 * Opens the session's Harness in the `HarnessHost` object: the execution environments first (the session's machine
 * opens now: a start fails visibly where it cannot), then Durable once the models plugin contributed its configuration,
 * with the root conversation created from the session's model and cwd. Scheduling starts with `resume()` once the
 * worker's plugins are loaded (the worker entry). Returns the contribution: the natives, read at each use.
 */
function openHarness(
	self: Self,
	init: WorkerInit,
	location: SessionLocation,
	store: Store,
	load: PluginLoad,
	telemetry: HarnessOptions["telemetry"],
): HarnessParts {
	const { values } = init;
	const session = values.session;
	const config = self.registry(HarnessConfig);
	const environments = self.registry(HarnessEnvironments);
	const placements = self.registry(ConversationLocations);
	const extensions = self.registry(Extensions);
	const switches = self.registry(ExtensionSwitches);
	// Model access is looked up at each use: the models plugin may reload or replace its configuration, and while it
	// restarts its configuration is withdrawn: model calls wait for it (`harnessModels`). Every generation request
	// passes through `streamSimple` here, after Durable and the Harness's identity wrapper completed it.
	const access = harnessModels({
		current: () => config.value.get("default")?.models(),
		present: async (signal) => (await whenPresent(config, "default", signal)).models(),
		diagnose: () =>
			`HarnessConfig has ${config.value.size === 0 ? "no entries" : `only ${[...config.value.keys()].join(", ")}`}; ${load.describe()}`,
	});
	const requests = new WeakMap<AssistantMessage, ModelRequest>();
	const models = new Proxy({} as Models, {
		get: (_target, key) => (key === "streamSimple" ? remembering(access, requests) : Reflect.get(access, key)),
	});
	const settings = new Proxy({} as HarnessSettings, {
		get: (_target, key) => {
			const entry = config.value.get("default");
			return entry === undefined ? undefined : Reflect.get(entry.settings(), key);
		},
	});
	/** A machine: this one, or a remote environment's from the plugin providing them. */
	const open = async (env: string | null, signal: AbortSignal) => {
		if (env === null) return localMachine();
		const remote = await whenPresent(environments, "remote", signal);
		return remote.open(env);
	};
	/** Whether a remote environment is a sandbox, once the plugin providing them is there. */
	const sandbox = async (env: string, signal: AbortSignal): Promise<boolean> =>
		(await whenPresent(environments, "remote", signal)).sandbox(env);
	const place = async (harness: DurableHarness, at: Location, context: Context) =>
		(await placements.value.get("subagents")?.place(harness, at, values, context)) ?? { followers: [], own: [] };
	let reader: DocumentReader | undefined;
	const execution: Native<Execution> = self.open(
		async () => {
			const created = new Execution(location.value, open, sandbox, async (read, id, context) => {
				const documents = read ?? reader;
				if (!documents) throw new Error("The session's Harness is not open");
				return placements.value.get("subagents")?.own(documents, id, context);
			});
			try {
				await created.at(location.value);
			} catch (error) {
				await created.close();
				throw error;
			}
			return created;
		},
		(created) => created.close(),
	);
	const observing = new AbortController();
	const durable: Native<DurableHarness> = self.open(
		async (ctx) => {
			// Generation needs model access: open once the models plugin has contributed it.
			await whenPresent(config, "default", ctx.abortSignal ?? new AbortController().signal);
			// Durable's records in the session's store, beside the kit's `Files`.
			const storage = await durableStorage(store, ctx);
			const harness = await DurableHarness.open(
				storage,
				{
					models,
					...(telemetry === undefined ? {} : { telemetry }),
					registry: durableRegistry(extensions, switches, durableContext(observing.signal)),
					settings,
					// The conversation's location, not its agent cwd alone: a subagent's own may be on another machine.
					env: async (target, context) =>
						execution.value.at(await execution.value.locate(target.conversationId, context, target.read)),
					// nosemgrep: javascript.lang.security.audit.unsafe-formatstring.unsafe-formatstring -- report.kind is a fixed union of literal kinds
					onReport: (report) => console.error(`durable: ${report.kind}:`, report.error),
				},
				ctx,
			);
			reader = harness;
			const { cwd } = location.value;
			const root = await harness.root(ctx, {
				agent: { model: session.model, cwd, thinkingLevel: session.thinkingLevel },
			});
			const agent = await root.agent(ctx);
			// Before the Harness is live: nothing can run or resume in a stale cwd first.
			try {
				await followSession(place, harness, location.value, ctx);
			} catch (error) {
				await harness.close(ctx).catch(() => {});
				throw error;
			}
			// As Nycode Mobile: a root model no longer in the configuration fails the start visibly (the session's worker
			// error, with Retry), not on the first turn.
			if (!agent.model || !models.getModel(agent.model.provider, agent.model.modelId)) {
				await harness.close(ctx).catch(() => {});
				throw new Error("Unknown model");
			}
			return harness;
		},
		async (harness) => {
			observing.abort();
			await harness.close(BACKGROUND_CONTEXT).catch(() => {});
		},
	);
	return {
		get durable() {
			return durable.value;
		},
		get environments() {
			return execution.value;
		},
		relocate: async (next, context) => {
			if (sameLocation(next, location.value)) return;
			const harness = durable.value;
			const environments = execution.value;
			// The destination first: a machine that cannot be opened refuses before anything moves. Then the session's
			// location, the agent cwds and the `SessionLocation` (its listeners reopen on the new environments); what
			// nothing uses any more goes last. A failure leaves the worker fenced: the server restarts it from the
			// catalog.
			await environments.at(next);
			environments.switch(next);
			const own = await followSession(place, harness, next, context);
			location.set(next);
			await environments
				.retire([next, ...own])
				.catch((error: unknown) => console.error("p2 worker: closing old environments:", error));
		},
		requestOf: (response) => {
			const request = requests.get(response);
			requests.delete(response);
			return request;
		},
	};
}

/** `models.streamSimple` that remembers each request by its terminal message, for `HarnessParts.requestOf`. */
function remembering(models: Models, requests: WeakMap<AssistantMessage, ModelRequest>): Models["streamSimple"] {
	return (model, context, options) => {
		const stream = models.streamSimple(model, context, options);
		// Registered before the caller awaits result(): the entry exists when Durable's afterResponse hooks run.
		// result() never rejects; nycode-ai encodes failures as `stopReason: "error"`.
		void stream.result().then((message) => {
			const { signal: _signal, telemetry: _telemetry, onPayload: _onPayload, ...kept } = options ?? {};
			requests.set(message, { model, messages: context.messages, options: kept });
		});
		return stream;
	};
}

/** Resolves with the entry `key` of a keyed registry once it is there; rejects when `signal` aborts first. */
async function whenPresent<V>(
	registry: RegistryValue<ReadonlyMap<string, V>>,
	key: string,
	signal: AbortSignal,
): Promise<V> {
	const present = registry.value.get(key);
	if (present !== undefined) return present;
	const watch = await registry.watch(durableContext(signal));
	try {
		return await new Promise<V>((resolve, reject) => {
			const now = watch.value.get(key);
			if (now !== undefined) return resolve(now);
			signal.addEventListener("abort", () => reject(signal.reason), { once: true });
			watch.start(async (call) => {
				const entry = call.kind === "value" ? call.value.get(key) : undefined;
				if (entry !== undefined) resolve(entry);
			});
		});
	} finally {
		await watch.stop();
	}
}
