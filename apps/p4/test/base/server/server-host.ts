// What the server bootstrap's tests share (`server.test.ts`, `server-workers.test.ts`): a host with the
// base's facet and stand-in plugins, and the small facets contributing one hook each.

import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import type { TestContext } from "node:test";

import { defineFacet, type P4Principal, until } from "@earendil-works/p4/v1";
import { LinkOpened, type LinkOpenedHook, type ServerRuntime, type WorkerRunner } from "@earendil-works/p4/v1/server";

import { createHost, type HostError } from "@nycode/chord";
import { BACKGROUND_CONTEXT as context } from "@nycode/chord/context";
import { PLUGINS, WORKER } from "../../../src/data/install.ts";
import {
	type RunningServer,
	SERVER_MODULE,
	type ServerEnd,
	type ServerError,
	serverCoreFacet,
	startServer,
} from "../../../src/server.ts";
import { constantContract, constantPlugin } from "../../support.ts";
import { eventually, within } from "../../until.ts";

/** A host with the base's facet and one plugin per entry of `plugins`, each contributing what its facet does. */
export async function hostWith(t: TestContext, plugins: Readonly<Record<string, ReturnType<typeof defineFacet>>>) {
	const errors: HostError[] = [];
	const host = createHost<P4Principal>({ onError: (error) => errors.push(error) });
	t.after(() => host.close(context));
	// The base's facet reads nothing of the runtime here.
	const core = serverCoreFacet({} as ServerRuntime);
	const facets = Object.entries(plugins).map(([name, facet]) => ({ name, facet }));
	await host.load([{ name: "p4.server", facet: core }, ...facets], context);
	return { host, errors };
}

/** A plugin's facet contributing `hook` to `LinkOpened`. */
export function hooking(hook: LinkOpenedHook) {
	return defineFacet((_host, self) => self.contribute(LinkOpened, hook));
}

/** Facets of the server's own, loaded with its plugins. */
export type Facets = readonly { name: string; facet: ReturnType<typeof defineFacet> }[];

/**
 * A server starting on a new data directory with the built-in plugins (`builtIn`: p4's own, or a copy a case edits),
 * `facets`, and the data directory's user root (`plugins`, not required) holding `plugins`' files; what its `onStop`
 * and `onError` heard.
 */
async function starting(
	t: TestContext,
	facets: Facets = [],
	plugins: Readonly<Record<string, string>> = {},
	builtIn = PLUGINS,
) {
	const dataDir = await mkdtemp(join(tmpdir(), "p4-server-"));
	const root = join(dataDir, "plugins");
	await mkdir(root, { recursive: true });
	for (const [file, source] of Object.entries(plugins)) await writeFile(join(root, file), source);
	const ends: ServerEnd[] = [];
	const errors: ServerError[] = [];
	const started = startServer(
		{
			dataDir,
			roots: [
				{ path: builtIn, required: true },
				{ path: root, required: false },
			],
			bases: { kind: "recorded", bootstrap: SERVER_MODULE },
			port: 0,
			version: "test",
			worker: WORKER,
			facets,
			onStop: (end) => void ends.push(end),
			onError: (error) => void errors.push(error),
		},
		context,
	);
	t.after(async () => {
		await (await started.catch(() => undefined))?.close(context);
		await rm(dataDir, { recursive: true, force: true });
	});
	return { started, dataDir, ends, errors };
}

/** `starting`, once the server runs. */
export async function server(
	t: TestContext,
	facets: Facets = [],
	plugins: Readonly<Record<string, string>> = {},
	builtIn = PLUGINS,
) {
	const { started, ...rest } = await starting(t, facets, plugins, builtIn);
	return { running: await started, ...rest };
}

/**
 * A copy of the built-in plugins, without their tests and without the sessions plugin, that a case edits and applies;
 * removed after it. These cases hold made-up session ids as the server: the sessions plugin's sweep, run when a case
 * replaces the runner, deletes what a runner keeps of a session with no agent thing's row, and its worker part stops
 * the worker of a session that is no workspace (target §9).
 */
export async function builtInCopy(t: TestContext): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), "p4-builtin-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const sessions = join(PLUGINS, "sessions");
	await cp(PLUGINS, dir, { recursive: true, filter: (path) => basename(path) !== "test" && path !== sessions });
	return dir;
}

/** Edits the runner plugin in `builtIn` and applies it once marked; the new runner, once contributed. */
export async function replaceRunner(running: RunningServer, builtIn: string, old: WorkerRunner): Promise<WorkerRunner> {
	const file = join(builtIn, "runner", "local-runner.ts");
	await writeFile(file, (await readFile(file, "utf8")).replace("runner: closed", "runner: closed now"));
	await until(
		running.plugins,
		(marks) => marks.dirty.includes("@earendil-works/p4-runner"),
		within("the runner's edit marked", context),
	);
	assert.equal((await running.runtime.apply(context)).stopped, undefined);
	return eventually(
		() => running.runner.now(context),
		(runner) => runner !== undefined && runner !== old,
	).then((runner) => runner ?? assert.fail("no runner"));
}

/** The worker object the tests hold to start a session's worker: a single-file plugin of the user's root. */
export const Held = constantContract("held");

/** The user root's files that serve `Held` on every session's worker. */
export const HELD = { "held.worker.ts": constantPlugin("held", "here") };

/** Holds the worker of a new session of `running` (the server's own hold) until the hold's call returns: it starts. */
export async function startOne(running: RunningServer): Promise<string> {
	const id = `s${++sessions}`;
	await running.runtime.host.root(async (ctx) => void (await ctx.get(Held, { session: id })), context);
	return id;
}

/** How many sessions `startOne` started: each its own id. */
let sessions = 0;

/** A wrap over `inner` that runs everything on it, telling `seen` of each start and reload. */
export function passing(inner: WorkerRunner, seen: string[]): WorkerRunner {
	return {
		start: (address, ctx) => {
			seen.push(`start ${address.params.id}`);
			return inner.start(address, ctx);
		},
		stop: (id) => inner.stop(id),
		retry: (id) => inner.retry(id),
		remove: (id, context) => inner.remove(id, context),
		stored: (context) => inner.stored(context),
		state: () => inner.state(),
		pids: () => inner.pids(),
		reload: (ctx) => {
			seen.push("reload");
			return inner.reload(ctx);
		},
	};
}
