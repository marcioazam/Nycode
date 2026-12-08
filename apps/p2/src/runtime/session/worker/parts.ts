// The parts a worker host provides to plugins: the process's natives (`WorkerProcess`), the session's Harness
// (`HarnessNative`) and how factories read them (`workerOf`, `harnessOf`).
import type { Api, AssistantMessage, Message, Model } from "@nycode/ai";
import type { ModelsSimpleStreamOptions } from "@nycode/ai/models";
import { defineRegistry, local, type Store } from "@nycode/chord";
import type { Context } from "@nycode/chord/context";
import type { JsonValue } from "@nycode/chord/json";
import type { Harness as DurableHarness, HarnessInspection } from "@nycode/durable";
import type { ImageProcessor } from "@nycode/durable/tools";
import type { Ctx, Self } from "../../chord.ts";
import type { Location } from "../../environments/location.ts";
import type { SessionInit } from "../session-worker.ts";
import type { ExecutionEnvironments } from "./environments.ts";
import type { Liveness } from "./liveness.ts";
import type { SessionLocation } from "./location.ts";

/** A worker's start data (JSON, from the server's `start`): `session` from the sessions plugin, more keys from others. */
export type WorkerInit = {
	/** The p2 app directory (`apps/p2`): its sources, docs and vendored files, for facets that start or describe them. */
	readonly app: string;
	readonly dataDir: string;
	readonly fake: boolean;
	/** Whether the worker records telemetry and sends it to the server (settings.json's `telemetry`, read at its start). */
	readonly telemetry: boolean;
	readonly generation: number;
	readonly values: { readonly session: SessionInit } & Readonly<Record<string, JsonValue>>;
};

/** The worker process: its start data, liveness counters, and where the session works now (read `location`). */
export type WorkerParts = {
	readonly init: WorkerInit;
	readonly liveness: Liveness;
	readonly location: SessionLocation;
	/**
	 * Runs `fn` in a root of the worker's own (`HOST`) under `context`: for code outside Chord calls (a Durable tool or
	 * section passes its Durable context), or a method acting as the worker (`withoutAbortSignal(ctx)`).
	 */
	readonly root: <T>(fn: (ctx: Ctx) => Promise<T>, context: Context) => Promise<T>;
	/**
	 * Copies this session's files (the kit's `Files`: its index and blobs) into the directory of the new session
	 * `session`, which must not exist yet: a fork, whose worker waits while it copies. The session goes on meanwhile.
	 */
	readonly copyFilesTo: (session: string, context: Context) => Promise<void>;
	/**
	 * Fits images to a model's limits (Photon in a worker thread that exits when idle): one per process, for `read`, the
	 * `fit-images` extension and attachments.
	 */
	readonly images: ImageProcessor;
	/**
	 * The session's Chord store (one writer: this worker), for its backup (`plugins/backup`). Never close it. Absent in
	 * test hosts without a store.
	 */
	readonly store?: Store;
};

/** The worker's plugin load as diagnostics describe it: still loading, or loaded with the plugins that failed. */
export class PluginLoad {
	#state:
		| { readonly kind: "loading"; readonly since: number }
		| { readonly kind: "loaded"; readonly at: number; readonly failed: readonly string[] } = {
		kind: "loading",
		since: Date.now(),
	};

	/** The load finished; `failed` names the plugins left out. */
	loaded(failed: readonly string[]): void {
		this.#state = { kind: "loaded", at: Date.now(), failed };
	}

	/** One phrase for a log line: `plugins loading for 3 s`, or `plugins loaded 2 s ago (failed: mail)`. */
	describe(): string {
		const state = this.#state;
		if (state.kind === "loading") return `plugins loading for ${seconds(Date.now() - state.since)}`;
		const failed = state.failed.length === 0 ? "none failed" : `failed: ${state.failed.join(", ")}`;
		return `plugins loaded ${seconds(Date.now() - state.at)} ago (${failed})`;
	}
}

const seconds = (ms: number): string => `${Math.round(ms / 100) / 10} s`;

/**
 * The worker process's natives, contributed by the core facet from the start: `self.registry(WorkerProcess).value`
 * (`.init.dataDir`, `.liveness.call(…)`, `.location.value`). Read `location`, not `init.values.session`, for the cwd.
 */
export const WorkerProcess = defineRegistry<WorkerParts, WorkerParts | undefined>("p2.worker-process", { version: 1 });

/**
 * How much work keeps the session where it is (the relocation fence and the main agent's deferred move): its tasks, and
 * the submissions they will place. A queued input of a conversation with no task places nothing by itself: a Stop or a
 * failed run kept it for that conversation's next input (another agent's message to a stopped or archived subagent),
 * so it waits there and moves with the session.
 */
export function pendingWork(inspection: HarnessInspection): number {
	const working = new Set(inspection.tasks.map((task) => task.record.conversationId));
	const placing = inspection.submissions.filter(
		(submission) => submission.status !== "queued" || working.has(submission.conversationId),
	);
	return inspection.tasks.length + placing.length;
}

/** The session's Harness and its environments, opened by the core (`HarnessHost`), read at each use. */
export type HarnessParts = {
	readonly durable: DurableHarness;
	/**
	 * Every conversation's location and environment (also supplied to Durable): the session's for the main
	 * conversation and its followers, a subagent's own (its environment and cwd, e.g. a git worktree) otherwise.
	 * Resolve at each use: a relocation changes the session's.
	 */
	readonly environments: ExecutionEnvironments;
	/**
	 * Moves the session to `location` in place (the server's `WorkerBoundary.relocate`, while admissions are fenced and
	 * nothing runs): opens the destination's environment, switches the session's location, commits the root and its
	 * followers to the new cwd, commits the `SessionLocation` (its listeners reopen what they keep), then retires the
	 * environments nothing uses any more.
	 */
	relocate(location: Location, context: Context): Promise<void>;
	/** The request that produced `response`, for `GenerationTask`'s `afterResponse` hooks; each response is taken once. */
	requestOf(response: AssistantMessage): ModelRequest | undefined;
};

/**
 * One provider request the Harness sent: the model, the messages after Durable's `beforeRequest` chain, and the
 * attempt's options without its `signal`, `telemetry` and `onPayload`. Read-only: the messages are Durable's (frozen)
 * entry messages; never mutate, copy or freeze any of it. Sending it again skips Durable's `beforeProviderRequest`
 * hooks (no p2 extension has one).
 */
export type ModelRequest = {
	readonly model: Model<Api>;
	readonly messages: readonly Message[];
	readonly options: ModelsSimpleStreamOptions;
};

/** The session's Harness (the core's contribution once it is open). */
export const HarnessNative = defineRegistry<HarnessParts, HarnessParts | undefined>("p2.harness", { version: 1 });

/**
 * The core's host-lifetime object that opens the Harness (an exclusive store: one per worker). A factory that needs the
 * Harness at activation declares it: `harnessOf(self)` parks the attempt until the Harness is open.
 */
export const HarnessHost = local("p2.harness-host", { version: 1, params: {}, members: {} });

/** The session's Harness for a factory: declares `HarnessHost` (so the attempt waits for it) and reads it at each use. */
export function harnessOf(self: Self): () => HarnessParts {
	self.get(HarnessHost, {});
	const harness = self.registry(HarnessNative);
	return () => {
		const parts = harness.value;
		if (parts === undefined) throw new Error("The session's Harness is not open");
		return parts;
	};
}

/** The worker process's natives for a factory (the core contributes them before anything activates). */
export function workerOf(self: Self): () => WorkerParts {
	const worker = self.registry(WorkerProcess);
	return () => {
		const parts = worker.value;
		if (parts === undefined) throw new Error("No worker process (the core facet contributes it)");
		return parts;
	};
}
