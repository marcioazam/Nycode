// The worker's keyed registries: input gates, conversation configuration and placement, model access, remote
// environments and relocation checks, contributed by plugins and served by the core facet.
import type { Models } from "@nycode/ai/models";
import type { Context } from "@nycode/chord/context";
import type {
	ConversationId,
	DocumentReader,
	Conversation as DurableConversation,
	Harness as DurableHarness,
	HarnessSettings,
} from "@nycode/durable";
import type { ExecutionEnv } from "@nycode/durable/env";
import { type Ctx, type FacetHost, keyedRegistry, serveKeyed } from "../../chord.ts";
import type { Location } from "../../environments/location.ts";
import { ExtensionSwitches, Extensions } from "../../harness/durable.ts";
import type { WorkerInit } from "./parts.ts";

/**
 * Waits before input is submitted to a conversation (all entries, in order). A plugin whose part of the prompt loads
 * asynchronously registers one, so the first message of a fresh worker never runs without it. Example: the prompt
 * plugin waits for its first load of AGENTS.md and skills.
 */
export type InputGate = (ctx: Ctx) => Promise<void>;
export const InputGates = keyedRegistry<InputGate>("p2.input-gates");

/** Plugins synchronize metadata after a browser changes a conversation's agent configuration. */
export const ConversationConfigured =
	keyedRegistry<(conversation: DurableConversation, ctx: Ctx) => Promise<void>>("p2.conversation-configured");

/**
 * Plugins mark conversations read-only for people: a reason refuses `Chat`'s send, dequeue and configure (Stop stays
 * allowed). Example: the subagents plugin's one-shot agents, which belong to the script waiting for their answer.
 */
export const ReadOnlyConversations =
	keyedRegistry<(conversation: number, ctx: Ctx) => Promise<string | undefined>>("p2.read-only-conversations");

/** Model access and run settings for the Harness (the models plugin contributes key "default"). */
export type HarnessConfigEntry = { readonly models: () => Models; readonly settings: () => HarnessSettings };
export const HarnessConfig = keyedRegistry<HarnessConfigEntry>("p2.harness-config");

/**
 * Where the conversations besides the main one work (the subagents plugin, key "subagents"). A conversation either
 * follows the session (subagents spawned without a cwd, one-shot agents) or has its own location, environment and
 * cwd, fixed at spawn (a subagent spawned with a cwd: on the caller's environment). A contributor must not need the
 * Harness (it would wait for itself): it gets the opening Durable Harness, or a reader of its documents, as an
 * argument. Contributed by a facet (no runtime state), so it is there when the Harness opens.
 */
export type ConversationPlacement = {
	/**
	 * Commits what an older version left unplaced (a subagent's own cwd without its environment: the environment it was
	 * spawned on), then lists the conversations that follow the session and the own locations in use. The opening
	 * Harness calls it, and every relocation, and moves the followers whose agent cwd differs to the session's cwd with
	 * the root, in one commit, before it is live: nothing can run or resume in a stale cwd first.
	 */
	place(
		harness: DurableHarness,
		session: Location,
		values: WorkerInit["values"],
		context: Context,
	): Promise<{ readonly followers: readonly ConversationId[]; readonly own: readonly Location[] }>;
	/** A conversation's own location, or undefined: it follows the session. */
	own(read: DocumentReader, id: ConversationId, context: Context): Promise<Location | undefined>;
};
export const ConversationLocations = keyedRegistry<ConversationPlacement>("p2.conversation-locations");

/** One machine's connection: environments at its directories (`at`), and `close` ends the connection. */
export type Machine = { at: (cwd: string) => ExecutionEnv; close: () => void };

/** Execution environments are plugin-provided (key "remote"); a remote location cannot use the local default. */
export type HarnessEnvironmentEntry = {
	/** The machine of the remote environment `env`. Connecting may wait for its first operation. */
	open: (env: string) => Promise<Machine>;
	/** Where environment `env`'s tools run, for the prompt's `cwd` section, e.g. `the SSH host gpu-box`. */
	readonly describe?: (env: string) => Promise<string | undefined>;
	/**
	 * Whether environment `env` is a sandbox, decided by its configuration's type (never its name): conversations
	 * working there cannot leave it. Cheap: read on every confinement check.
	 */
	readonly sandbox: (env: string) => boolean;
};
export const HarnessEnvironments = keyedRegistry<HarnessEnvironmentEntry>("p2.harness-environments");

/**
 * Refusals of a move to `to` (from the session's current location), checked under the fence before anything moves. A
 * message refuses. Conversations with their own location never refuse: they stay where they are.
 */
export type RelocationCheck = (
	harness: DurableHarness,
	from: Location,
	to: Location,
	context: Context,
) => Promise<string | undefined>;
export const RelocationChecks = keyedRegistry<RelocationCheck>("p2.relocation-checks");

/** Serves the base keyed registries of a worker (the core facet; test hosts without one). */
export function serveWorkerRegistries(host: FacetHost): void {
	for (const registry of [
		Extensions,
		ExtensionSwitches,
		InputGates,
		ConversationConfigured,
		ReadOnlyConversations,
		HarnessConfig,
		HarnessEnvironments,
		RelocationChecks,
		ConversationLocations,
	])
		serveKeyed(host, registry as typeof InputGates);
}
