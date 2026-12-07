// p4's API v1 for worker facets (`@earendil-works/p4/v1/worker`): the worker's process values (`WorkerRuntime`) and
// what keeps it alive (`WorkerBusy`), both served by the base, and the parts of Durable and nycode-ai worker plugins build
// on (one instance per worker, the versions p4 ships: a plugin inlines neither). The built-in plugins' worker contracts
// (target-api.md §2): the things layer's (`thingHarness`, `HeldThing`, `HarnessSession`, `HarnessPart`, ...) and the
// harness's (`HarnessPlugins`, `HarnessSettings`, `againWhen`, `chord`, ...) and the environments plugin's machine
// kinds' environments (`MachineEnvs`); later items add theirs. Durable's
// harness, its store storage and registry, nycode-ai's `createModels` and the image fitting are here for the harness
// plugin, which must share the worker's one Durable; its task tokens (`ToolTask`, ...) for an always-installed
// extension's hooks; its agent document (`AgentDoc`) for reading a conversation's agent in a commit; code mode
// (Durable's extension and nycode-codemode's worker sandbox) for the harness, which installs it (its scripts' threads start
// from `WorkerRuntime.codemode`). `defineTool` is the things layer's: Durable's, typed with `direct?` and `scope?`.

import { type ChordStore, defineRegistry, type Host } from "@nycode/chord";
import type { Context } from "@nycode/chord/context";
import type { ImageProcessor } from "@nycode/durable/tools";
import type { P4Principal } from "../../app.ts";

export {
	// For the subagents' part: a subagent's thinking level, clamped to its model.
	clampThinkingLevel,
	// For the harness: the session's models, composed from the providers its model-provider things give.
	createModels,
	// nycode-ai's faux provider, for plugins' tests: a model provider that answers what the test scripts.
	fauxAssistantMessage,
	fauxProvider,
	fauxText,
	fauxToolCall,
	// For the providers plugin's worker facet: a model provider's requests, their request code loaded on the first one.
	lazyStream,
	type Message,
	type Models,
	type ModelThinkingLevel,
	type Provider,
} from "@nycode/ai";
// Chord's sync layer, for the backup plugin's worker facet: uploads from a store's outbox.
export {
	FileSyncStateStore,
	FlushScheduler,
	type PutBatchResult,
	type SessionSyncUploader,
	type SyncBody,
	type SyncFileSystem,
	type UploadResult,
	uploadSession,
} from "@nycode/chord/sync";
export { CodemodeSandbox, type CodemodeSandboxBase } from "@nycode/codemode";
export {
	type Agent,
	type AgentChange,
	AgentDoc,
	AssistantEntry,
	CompactionTask,
	type Conversation,
	type ConversationHandle,
	type ConversationId,
	type ConversationRecord,
	type ConversationView,
	configure,
	createRegistry,
	defineDoc,
	defineExtension,
	defineSignal,
	defineTask,
	type EntryId,
	type Extension,
	GenerationTask,
	Harness,
	hook,
	LiveDoc,
	type LiveState,
	type PromptSection,
	type Registry,
	ROOT_CONVERSATION_ID,
	type SettledSubmissionRecord,
	type Submission,
	type SubmissionId,
	section,
	type TaskGraph,
	type TaskId,
	type TaskRuntime,
	type ToolExecutionApi,
	ToolTask,
	type Tx,
	type Wake,
} from "@nycode/durable";
export { CODEMODE_TOOL_NAME, createCodemodeExtension } from "@nycode/durable/codemode";
export type { ExecutionEnv } from "@nycode/durable/env";
export { NodeExecutionEnv } from "@nycode/durable/env/node";
export { createFitImagesExtension } from "@nycode/durable/images/fit";
export { StoreStorage } from "@nycode/durable/storage/store";
export { createCodingTools, type ImageProcessor } from "@nycode/durable/tools";
export { type MachineEnvironment, MachineEnvs } from "../../../plugins/environments/contract/contract.worker.ts";
export {
	type Deadline,
	HarnessPlugins,
	HarnessSettings,
	HeldThings,
	type Holding,
	type OpenHarness,
	type RunSettings,
	SessionHarness,
	SessionSettings,
} from "../../../plugins/harness/contract.worker.ts";
export { againWhen } from "../../../plugins/harness/parts/again-when.ts";
// The providers plugin's request code by kind: a model provider kind's requests on the worker (target §7, §19).
export { ModelProviderCode, type ModelProviderRequests } from "../../../plugins/providers/contract/contract.worker.ts";
export {
	type AgentMade,
	type AgentMake,
	defineTool,
	type HarnessEffects,
	type HarnessLocation,
	type HarnessPart,
	type HarnessSession,
	type HarnessTool,
	type HeldThing,
	type InterfaceHarness,
	InterfaceHarnessParts,
	type InterfaceHeld,
	interfaceSlot,
	type KindPart,
	makeAsAgent,
	type ThingHarness,
	ThingHarnessParts,
	thingHarness,
} from "../../../plugins/things/contract.worker.ts";
export { admitByAgent } from "./workers/admit-by-agent.ts";
export { chord, withChordHost } from "./workers/chord-scope.ts";
export { loadProvider } from "./workers/providers.ts";

/** A session worker's process values, for plugins: what only the base has. */
export type WorkerRuntime = {
	/** The session's id. */
	readonly session: string;
	readonly host: Host<P4Principal>;
	readonly store: ChordStore;
	/** The worker's private directory (its store lives in it). */
	readonly dir: string;
	/** How long the worker may idle before it stops itself (the runner's choice, from its start). */
	readonly idleMs: number;
	/**
	 * Fits images to a model's limits (Durable's nycode-images processor on the worker's own thread: one library instance
	 * per burst of images, dropped a second after the last and collected then, so the worker's memory settles back):
	 * one per worker, for `read`, the harness's image fitting and the transcript's attachments.
	 */
	readonly images: ImageProcessor;
	/**
	 * Where code mode's scripts run: `worker`, the entry each script's worker thread starts from (the release's
	 * `codemode-worker.js`, bundled beside the worker's own; `undefined` from source: nycode-codemode's own worker file).
	 */
	readonly codemode: { readonly worker: URL | undefined };
	/**
	 * Stops the worker: it tells the server it leaves, closes its host, then its store (which settles the queued
	 * commits), and exits (a clean exit once both closed).
	 */
	close(): void;
	/**
	 * Ends the worker for good (the session's work ended), whoever sees that first: from the call on it is `ending` (it
	 * takes no plugin reload or apply, and code that would start work reads the latch and starts none); the steps
	 * registered with `atEnd` run under the worker's own context, which no plugin reload or object's end cancels (what
	 * the end owes before the process goes: a store's join), and once each settled (a throw or a rejection reported) the
	 * worker stops as `close` does. A second call does nothing.
	 */
	end(): void;
	/**
	 * Registers `step` for the worker's end (see `end`); the returned function takes back exactly this registration (its
	 * owner closed what the step closes). A step registered once the worker is ending never runs: check `ending` first.
	 * Register before acquiring what the step closes and take it back only once that close settled, so an end in
	 * between always waits for it.
	 */
	atEnd(step: (context: Context) => Promise<void>): () => void;
	/** Whether the worker is ending (`end` was called): it starts nothing new, and its next session runs on a new one. */
	readonly ending: boolean;
};

/** The worker's process values (`WorkerRuntime`), served by the base. */
export const WorkerRuntime = defineRegistry<never, WorkerRuntime>("p4.worker-runtime", { version: 1 });

/**
 * Work that keeps the worker alive besides holds, calls and jobs: each plugin contributes a count, fixed or a
 * watchable (the harness: 1 while a run is active). The runner's worker facet stops the worker once every count and
 * its host's activity stayed 0 for its idle time. The composed value is the sum.
 */
export const WorkerBusy = defineRegistry<number, number>("p4.worker-busy", { version: 1 });
