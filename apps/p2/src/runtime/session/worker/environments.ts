// The session's execution environments: one machine per environment name, one environment per directory, opened
// lazily and shared by the conversations working there, switched and retired by a relocation.
import { existsSync } from "node:fs";
import type { RegistryValue } from "@nycode/chord";
import type { Context } from "@nycode/chord/context";
import { type ConversationId, type DocumentReader, ROOT_CONVERSATION_ID } from "@nycode/durable";
import type { ExecutionEnv } from "@nycode/durable/env";
import { NodeExecutionEnv } from "@nycode/durable/env/node";
import { Connection, LocalExecutionEnv, localDaemon } from "@nycode/env";
import { isRooted, type Location, type LocationInput } from "../../environments/location.ts";
import { durableContext } from "../../harness/durable.ts";
import type { HarnessParts } from "./parts.ts";
import type { Machine } from "./registries.ts";

/**
 * This machine: `LocalExecutionEnv` where nycode-env ships a daemon for it, so the file index lists through it
 * (`listFiles`), else `NodeExecutionEnv`. The daemon starts at the first listing; `close` stops it.
 */
export function localMachine(): Machine {
	let daemon: string | undefined;
	try {
		daemon = localDaemon();
	} catch {
		// No daemon for this system.
	}
	if (daemon === undefined || !existsSync(daemon))
		return {
			at: (cwd) =>
				new NodeExecutionEnv({ cwd, ...(process.env.SHELL === undefined ? {} : { shellPath: process.env.SHELL }) }),
			close: () => {},
		};
	const connection = new Connection({ command: [daemon] });
	return {
		at: (cwd) =>
			new LocalExecutionEnv({
				cwd,
				...(process.env.SHELL === undefined ? {} : { shellPath: process.env.SHELL }),
				connection,
			}),
		close: () => connection.close(),
	};
}

/** The execution environments of a session's conversations, each at its conversation's location. */
export type ExecutionEnvironments = {
	/** Where the session works now: its main conversation and the conversations following it. */
	readonly session: Location;
	/**
	 * Where conversation `id` works: its own location (a subagent spawned with a cwd), else the session's. `read` reads
	 * its documents (a tool's or a prompt section's reader; default: the Harness).
	 */
	locate(id: ConversationId, context: Context, read?: DocumentReader): Promise<Location>;
	/** The environment at `location`: one per directory, on one connection per machine, opened at its first use. */
	at(location: Location): Promise<ExecutionEnv>;
	/** `env` itself when it is a sandbox (see `HarnessEnvironmentEntry.sandbox`), else undefined; this device never is. */
	sandbox(env: string | null): Promise<string | undefined>;
};

/**
 * The sandbox conversation `id` is confined to: the environment it works in, when that is a sandbox. Decided from its
 * current location at each call, so it holds per conversation (a subagent placed in a sandbox is confined, its main
 * agent elsewhere is not) and follows moves.
 */
export async function conversationConfinement(
	environments: ExecutionEnvironments,
	id: ConversationId,
	context: Context,
	read?: DocumentReader,
): Promise<{ sandbox: string } | undefined> {
	const sandbox = await environments.sandbox((await environments.locate(id, context, read)).env);
	return sandbox === undefined ? undefined : { sandbox };
}

/** Where conversation `id` works and its environment there. */
export async function conversationEnvironment(
	environments: ExecutionEnvironments,
	id: ConversationId,
	context: Context,
	read?: DocumentReader,
): Promise<{ location: Location; env: ExecutionEnv }> {
	const location = await environments.locate(id, context, read);
	return { location, env: await environments.at(location) };
}

/**
 * The session's execution environments: one machine (connection) per environment name, opened lazily and shared by
 * every conversation working there, with one environment per directory. A relocation `switch`es the session's location
 * (the conversations following it locate there from then on), then `retire`s what nothing uses any more: the old cwd's
 * environment, the old machine unless a conversation with its own location works on it. Conversations with their own
 * location keep their environments.
 */
export class Execution implements ExecutionEnvironments {
	#session: Location;
	readonly #open: (env: string | null, signal: AbortSignal) => Promise<Machine>;
	readonly #sandbox: (env: string, signal: AbortSignal) => Promise<boolean>;
	readonly #own: (
		read: DocumentReader | undefined,
		id: ConversationId,
		context: Context,
	) => Promise<Location | undefined>;
	/** Machines by environment name ("" for this machine: names are never empty), with their environments by cwd. */
	readonly #machines = new Map<
		string,
		{ readonly machine: Promise<Machine>; readonly envs: Map<string, ExecutionEnv> }
	>();
	readonly #closing = new AbortController();
	constructor(
		session: Location,
		open: (env: string | null, signal: AbortSignal) => Promise<Machine>,
		sandbox: (env: string, signal: AbortSignal) => Promise<boolean>,
		own: (read: DocumentReader | undefined, id: ConversationId, context: Context) => Promise<Location | undefined>,
	) {
		this.#session = session;
		this.#open = open;
		this.#sandbox = sandbox;
		this.#own = own;
	}
	async sandbox(env: string | null): Promise<string | undefined> {
		if (env === null) return undefined;
		return (await this.#sandbox(env, this.#closing.signal)) ? env : undefined;
	}
	get session(): Location {
		return this.#session;
	}
	async locate(id: ConversationId, context: Context, read?: DocumentReader): Promise<Location> {
		if (id === ROOT_CONVERSATION_ID) return this.#session;
		return (await this.#own(read, id, context)) ?? this.#session;
	}
	async at(location: Location): Promise<ExecutionEnv> {
		if (this.#closing.signal.aborted) throw new Error("The session's environments are closed");
		const key = location.env ?? "";
		let entry = this.#machines.get(key);
		if (!entry) {
			const created = {
				machine: this.#open(location.env, this.#closing.signal),
				envs: new Map<string, ExecutionEnv>(),
			};
			entry = created;
			this.#machines.set(key, created);
			// A failed open is not kept: the next use tries again.
			created.machine.catch(() => {
				if (this.#machines.get(key) === created) this.#machines.delete(key);
			});
		}
		const machine = await entry.machine;
		// Retired while opening: open it again (or refuse, once closed).
		if (this.#machines.get(key) !== entry) return this.at(location);
		let env = entry.envs.get(location.cwd);
		if (!env) {
			env = machine.at(location.cwd);
			entry.envs.set(location.cwd, env);
		}
		return env;
	}
	/** The session moves to `next`; the old environments stay until `retire`. */
	switch(next: Location): void {
		this.#session = next;
	}
	/**
	 * Ends the environments outside `used` (their running commands killed) and closes the machines left without any.
	 * Nothing runs meanwhile: the worker is fenced.
	 */
	async retire(used: readonly Location[]): Promise<void> {
		const ending: ExecutionEnv[] = [];
		const closing: Promise<Machine>[] = [];
		for (const [key, entry] of this.#machines) {
			const kept = used.filter((location) => (location.env ?? "") === key);
			for (const [cwd, env] of entry.envs)
				if (!kept.some((location) => location.cwd === cwd)) {
					entry.envs.delete(cwd);
					ending.push(env);
				}
			if (!kept.length) {
				this.#machines.delete(key);
				closing.push(entry.machine);
			}
		}
		const context = durableContext(new AbortController().signal);
		await Promise.all(ending.map((env) => env.cleanup(context).catch(() => {})));
		for (const machine of await Promise.allSettled(closing))
			if (machine.status === "fulfilled") machine.value.close();
	}
	close(): Promise<void> {
		this.#closing.abort(new Error("The session's environments are closed"));
		return this.retire([]);
	}
}

/**
 * Where conversation `id` works (`ExecutionEnvironments.locate`), for code running inside the Harness (a prompt section,
 * a tool) that reads the Harness registry it declared.
 */
export function locateConversation(
	harness: RegistryValue<HarnessParts | undefined>,
	id: ConversationId,
	context: Context,
	read?: DocumentReader,
): Promise<Location> {
	const parts = harness.value;
	if (parts === undefined) throw new Error("The session's Harness is not open");
	return parts.environments.locate(id, context, read);
}

/**
 * `target` as a location of an existing directory, or why it is not one: on the caller's environment its path is
 * relative to `from.cwd`, on another one relative to that environment's home (`~` expands on both). Resolved through
 * the worker's environments, so another machine is opened (and kept until nothing uses it).
 */
export async function resolveDirectory(
	environments: ExecutionEnvironments,
	target: LocationInput,
	from: Location,
	context: Context,
): Promise<
	{ readonly kind: "directory"; readonly location: Location } | { readonly kind: "invalid"; readonly error: string }
> {
	const same = target.env === from.env;
	const typed = target.path.trim();
	const path = !typed ? (same ? from.cwd : "~") : same || isRooted(typed) ? typed : `~/${typed}`;
	try {
		const env = await environments.at({ env: target.env, cwd: same ? from.cwd : "/" });
		const absolute = await env.absolutePath(path, context);
		const canonical = absolute.ok ? await env.canonicalPath(absolute.value, context) : undefined;
		const info = canonical?.ok ? await env.fileInfo(canonical.value, context) : undefined;
		if (!absolute.ok || !info?.ok || info.value.kind !== "directory")
			return { kind: "invalid", error: "not an existing directory" };
		return { kind: "directory", location: { env: target.env, cwd: absolute.value } };
	} catch (error) {
		return { kind: "invalid", error: error instanceof Error ? error.message : String(error) };
	}
}
