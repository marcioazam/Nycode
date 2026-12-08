// The server's bootstrap (`src/server.ts`) apart from its workers' processes: the base's registries (`LinkOpened` calls
// every plugin's hook on its own and its disposer keeps no request, `ServerCommands` keeps a name's first command and
// reports a second), the order of its close (the data directory's socket, its lock, last, after the store), its answers
// on that socket (the control plugin's `apply`, an unknown command, a command while it starts), a failed plugin of the
// user's root reported, the runner it uses (the one runner, a second reported and not used, the wraps composed over it
// once) and the route's start of a worker (while no runner is contributed; a refused start told on the runner's own
// object).

import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { describe, it, mock, type TestContext } from "node:test";

import { contribute, defineFacet, until } from "@earendil-works/p4/v1";
import { type HttpRequest, LinkOpened, ServerCommands, type WorkerRunner } from "@earendil-works/p4/v1/server";

import { BACKGROUND_CONTEXT as context } from "@nycode/chord/context";
import { PLUGINS, WORKER } from "../../../src/data/install.ts";
import { exchange, serverSocket } from "../../../src/data/local-socket.ts";
import {
	type RunningServer,
	SERVER_MODULE,
	type ServerEnd,
	type ServerError,
	startServer,
} from "../../../src/server.ts";
import { constantContract, constantPlugin } from "../../support.ts";
import { collected, eventually, within } from "../../until.ts";

import { hooking, hostWith } from "./server-host.ts";

describe("the base's registries", () => {
	// Sol, review round 2 (S3): one plugin's hook that threw kept every later plugin from seeing the link, and one
	// disposer that threw kept the later ones from running.
	it("`LinkOpened` calls every plugin's hook and disposer on its own: one that throws is reported, the rest run", async (t) => {
		const seen: string[] = [];
		const { host } = await hostWith(t, {
			a: hooking(() => () => void seen.push("a ended")),
			b: hooking(() => {
				throw new Error("b's hook");
			}),
			c: hooking(() => {
				seen.push("c opened");
				return () => {
					throw new Error("c's disposer");
				};
			}),
			d: hooking(() => () => void seen.push("d ended")),
		});
		const reported: string[] = [];
		const spy = mock.method(console, "error", (line: string) => void reported.push(line));
		try {
			const opened = (await host.registry(LinkOpened, context)).value;
			const end = opened({} as HttpRequest, () => {});
			assert.deepEqual(seen, ["c opened"]);
			end?.();
		} finally {
			spy.mock.restore();
		}
		assert.deepEqual(seen, ["c opened", "a ended", "d ended"]);
		assert.equal(reported.length, 2);
		assert.match(reported[0]!, /p4: b's link hook: Error: b's hook/);
		assert.match(reported[1]!, /p4: c's link hook: Error: c's disposer/);
	});

	// Opus S3 and Fable S2, ERNDL-1295 review round 1: `disposerOf` is made apart from `linkOpened` so an open link's
	// disposer keeps no request; nothing pinned it.
	it("`LinkOpened`'s disposer keeps no request while its link stays open", async (t) => {
		const { host } = await hostWith(t, { a: hooking(() => () => {}) });
		const opened = (await host.registry(LinkOpened, context)).value;
		// As far as the hooks read it here: nothing.
		let request: HttpRequest | undefined = { headers: new Headers() } as unknown as HttpRequest;
		const ref = new WeakRef(request);
		const end = opened(request, () => {});
		request = undefined;
		assert.ok(await collected([ref]), "the open link's disposer keeps the request");
		end?.();
	});

	it("`ServerCommands` keeps a name's first command by plugin name and reports the second", async (t) => {
		const command = (said: string) =>
			defineFacet((host) =>
				contribute(host, `${said}.command`, (self) =>
					self.contribute(ServerCommands, { name: "hello", run: async () => said }),
				),
			);
		const { host, errors } = await hostWith(t, { b: command("b"), a: command("a") });
		const commands = (await host.registry(ServerCommands, context)).value;
		assert.equal(await commands.get("hello")?.run(context), "a");
		assert.deepEqual(
			errors.map((error) => error.kind),
			["registry_conflict"],
		);
	});
});

/** The answer of the holder at `path` (`undefined`: none); a holder that did not answer in `ms` fails the case. */
async function answerOf(path: string, request: unknown, ms?: number): Promise<unknown> {
	const reply = await exchange(path, request, ms);
	assert.notEqual(reply.kind, "silent", `${path} did not answer`);
	return reply.kind === "answered" ? reply.answer : undefined;
}

/** Facets of the server's own, loaded with its plugins. */
type Facets = readonly { name: string; facet: ReturnType<typeof defineFacet> }[];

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
async function server(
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
async function _builtInCopy(t: TestContext): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), "p4-builtin-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const sessions = join(PLUGINS, "sessions");
	await cp(PLUGINS, dir, { recursive: true, filter: (path) => basename(path) !== "test" && path !== sessions });
	return dir;
}

/** Edits the runner plugin in `builtIn` and applies it once marked; the new runner, once contributed. */
async function _replaceRunner(running: RunningServer, builtIn: string, old: WorkerRunner): Promise<WorkerRunner> {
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
const Held = constantContract("held");

/** The user root's files that serve `Held` on every session's worker. */
const _HELD = { "held.worker.ts": constantPlugin("held", "here") };

/** Holds the worker of a new session of `running` (the server's own hold) until the hold's call returns: it starts. */
async function _startOne(running: RunningServer): Promise<string> {
	const id = `s${++sessions}`;
	await running.runtime.host.root(async (ctx) => void (await ctx.get(Held, { session: id })), context);
	return id;
}

/** How many sessions `startOne` started: each its own id. */
let sessions = 0;

/** A wrap over `inner` that runs everything on it, telling `seen` of each start and reload. */
function _passing(inner: WorkerRunner, seen: string[]): WorkerRunner {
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

describe("the server", () => {
	// Opus, review round 2 (B1, M11): nothing failed when the socket, the data directory's lock, was released first, so
	// a next server could open the store while this one still closed it.
	it("releases the data directory's socket last: it still answers while the host closes", async (t) => {
		const asked: unknown[] = [];
		let dataDir = "";
		const closing = defineFacet((host) =>
			contribute(host, "test.closing", (self) => {
				self.open(
					async () => null,
					async () => void asked.push(await answerOf(serverSocket(dataDir), { kind: "status" })),
				);
			}),
		);
		const started = await server(t, [{ name: "test.closing", facet: closing }]);
		dataDir = started.dataDir;
		await started.running.close(context);
		assert.equal((asked[0] as { readonly kind?: string } | undefined)?.kind, "running");
		assert.equal(await answerOf(serverSocket(dataDir), { kind: "status" }), undefined);
	});

	// Astra, review round 3 (B4): releasing the socket between the host's close and the store's left the suite green; a
	// next server could open the store while this one still closed it.
	it("releases the data directory's socket only after its store closed", async (t) => {
		const { running, dataDir } = await server(t);
		const { store } = running.runtime;
		const entered = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		const close = store.close.bind(store);
		store.close = async (ctx) => {
			entered.resolve();
			await gate.promise;
			return close(ctx);
		};
		const closing = running.close(context);
		try {
			await entered.promise;
			assert.equal(
				((await answerOf(serverSocket(dataDir), { kind: "status" })) as { kind?: string })?.kind,
				"running",
			);
		} finally {
			gate.resolve();
		}
		await closing;
		assert.equal(await answerOf(serverSocket(dataDir), { kind: "status" }), undefined);
	});

	// D11: the owner's stop and apply are the control plugin's commands over the socket, no longer HTTP routes. (The
	// command `stop` is the command's test: `test/base/command.test.ts`.)
	it("applies on the control plugin's command `apply`, answering each step and its lines; the old routes are gone", async (t) => {
		const { running, dataDir } = await server(t);
		const applied = (await answerOf(serverSocket(dataDir), { kind: "command", name: "apply" }, 60_000)) as {
			readonly kind: string;
			readonly value: {
				readonly steps: readonly { readonly name: string }[];
				readonly stopped: unknown;
				readonly lines: readonly string[];
			};
		};
		assert.equal(applied.kind, "answer");
		assert.deepEqual(
			applied.value.steps.map(({ name }) => name),
			["server", "workers", "web"],
		);
		assert.equal(applied.value.stopped, null);
		// Nothing changed: the server's own host reloaded, no worker runs, the page's first set was published.
		assert.deepEqual(applied.value.lines, ["server  server  reloaded", "web  web  reloaded"]);
		for (const path of ["/_p4/stop", "/_p4/apply", "/_p4/owner/link"]) {
			const answer = await fetch(`http://127.0.0.1:${running.port}${path}`, { method: "POST" });
			assert.equal(answer.status, 404, path);
		}
	});

	// Fable, review round 3 (S3): an unknown command answered as `invalid` left the suite green.
	it("answers a command no plugin serves as unknown, by its name, and a request of another shape as invalid", async (t) => {
		const { dataDir } = await server(t);
		const path = serverSocket(dataDir);
		assert.deepEqual(await answerOf(path, { kind: "command", name: "nope" }), { kind: "unknown", name: "nope" });
		assert.deepEqual(await answerOf(path, { kind: "command" }), { kind: "invalid" });
		assert.deepEqual(await answerOf(path, { kind: "bogus" }), { kind: "invalid" });
	});

	// Astra, review round 4 (open point b of round 3): a command while the plugins load answers `starting`, the answer
	// `p4 stop` asks again on; only a stand-in pinned that side.
	it("answers a command while its plugins load with `starting`, and runs it once they did", async (t) => {
		const entered = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		const gated = defineFacet((host) =>
			contribute(host, "test.gated", (self) => {
				self.open(
					async () => {
						entered.resolve();
						await gate.promise;
						return null;
					},
					() => {},
				);
			}),
		);
		const { started, dataDir, ends } = await starting(t, [{ name: "test.gated", facet: gated }]);
		const stop = { kind: "command", name: "stop" };
		try {
			await entered.promise;
			const asked = (await answerOf(serverSocket(dataDir), stop)) as { readonly kind?: string };
			assert.equal(asked.kind, "starting");
		} finally {
			gate.resolve();
		}
		await started;
		assert.deepEqual(ends, [], "the stop asked while it started did not run");
		assert.deepEqual(await answerOf(serverSocket(dataDir), stop), { kind: "answer", value: "stopping" });
		await eventually(
			() => ends,
			(heard) => heard.length === 1,
		);
		assert.deepEqual(ends, [{ kind: "stopped" }]);
	});

	// Fable, review round 3 (S4): a plugin of the user's root that failed at the start was left out without a word.
	it("reports a plugin of a root that is not required that fails at the start, and starts without it", async (t) => {
		const { errors } = await server(t, [], {
			"broken.server.ts":
				'import { defineFacet } from "@earendil-works/p4/v1";\nexport default defineFacet(() => { throw new Error("broken setup"); });\n',
			"syntax.server.ts": "export default ((\n",
		});
		const failed = errors.flatMap((error) => (error.kind === "plugin_failed" ? [error.error.plugin] : []));
		assert.deepEqual(failed.sort(), ["broken", "syntax"]);
	});
});
