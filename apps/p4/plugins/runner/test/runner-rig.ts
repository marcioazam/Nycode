// The local runner's tests' rig (`runner.test.ts`, `runner-end.test.ts`): the stand-in worker's entry and the
// fixture plugins' root, the scripts sets, the runner in a temporary directory with its stand-in steered over a socket,
// and the small reads of its state the cases share.

import assert from "node:assert/strict";

import { createHash } from "node:crypto";

import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type Link, Session } from "@earendil-works/p4/v1";
import type { PluginScript, WorkerIncarnation } from "@earendil-works/p4/v1/server";

import { eventually } from "../../../test/until.ts";
import { LocalRunner } from "../local-runner.ts";
import type { RunnerRuntime } from "../worker-process.ts";

/** The stand-in worker's entry. */
const STAND_IN = fileURLToPath(new URL("./stand-in.ts", import.meta.url));

/** The root of the real worker's fixture plugins. */
export const WORKERS = fileURLToPath(new URL("./workers/", import.meta.url));

/** A stand-in worker as the test sees it: what it reported, and a word to it. */
export type StandIn = {
	next(): Promise<{ readonly event: string; readonly scripts: string }>;
	say(word: string): void;
};

/** A worker script set of one plugin whose digest is `digest`. */
export function scriptsOf(digest: string): readonly PluginScript[] {
	return scriptsWith({ p: digest });
}

/** A worker script set of plugins by name and digest. */
export function scriptsWith(digests: Readonly<Record<string, string>>): readonly PluginScript[] {
	// A stand-in's scripts: it reads only the plugins' names and digests, so these short sets keep the rollout cases
	// legible (`p@1`, `q@2`); the real worker's cases build real scripts (`workerScripts`).
	return Object.entries(digests).map(([name, digest]) => ({
		plugin: { name },
		built: { kind: "script", digest },
	})) as unknown as PluginScript[];
}

/** The fixture plugin `name`'s script alone, of the fixtures' worker scripts `all`. */
export function only(all: readonly PluginScript[], name: string): readonly PluginScript[] {
	const scripts = all.filter(({ plugin }) => plugin.name === name);
	return scripts.length === 1 ? scripts : assert.fail(`no fixture plugin ${name}`);
}

/** A session's address, as the route's stand-in reads it. */
type Addressed = { readonly params: { readonly id: string } };

/** The idle time of the worker whose end the fork case holds (shorter than the join it holds). */
export const IDLE_MS = 1_000;

/** A runner on a data directory of its own, its stand-ins' gate, what its route was asked. */
export type Rig = {
	readonly runner: LocalRunner;
	/** What the runner reads at each use: a second runner on the same data directory takes it too. */
	readonly runtime: RunnerRuntime;
	/** The worker scripts a start or a rollout reads; replace it to change them. */
	scripts: () => Promise<readonly PluginScript[]>;
	/** When the commits queued in the server's store settled (none are queued): replace it to hold an exit. */
	settled: () => Promise<void>;
	/** The route's `suspend`, `retry` and `recover` calls, in order. */
	readonly route: string[];
	/** What the runner reported of its workers' plugins (`workerReported`), in order: `<kind> <session>[: <failed>]`. */
	readonly reported: string[];
	/** The worker number each of those reports named, in the same order. */
	readonly incarnations: WorkerIncarnation[];
	/** The next stand-in that connects to the gate. */
	standIn(): Promise<StandIn>;
	close(): Promise<void>;
};

/** A rig whose workers are stand-ins (or `worker`'s processes), idle for `idleMs` before they stop themselves. */
export async function rig(worker?: RunnerRuntime["worker"], idleMs = 60_000): Promise<Rig> {
	const dataDir = await mkdtemp(join(tmpdir(), "p4-runner-"));
	const arrivals: Socket[] = [];
	const waiting: ((socket: Socket) => void)[] = [];
	const gate: Server = createServer((socket) => {
		const waiter = waiting.shift();
		if (waiter !== undefined) waiter(socket);
		else arrivals.push(socket);
	});
	await new Promise<void>((resolve) => gate.listen(join(dataDir, "gate.sock"), resolve));
	const route: string[] = [];
	const reported: string[] = [];
	const incarnations: WorkerIncarnation[] = [];
	/** What the route was asked for session `id`, and what its worker was doing then. */
	const asked = (call: string, { params }: Addressed): void =>
		void route.push(`${call} ${params.id}: ${t.runner.state()[params.id]?.status ?? "none"}`);
	// What the runner reads of the server's runtime: of its store only the queued commits, of the route its controls.
	const runtime: RunnerRuntime = {
		dataDir,
		store: { settled: () => t.settled() },
		// The stand-in imports the base's control messages from source, as the real worker of a checkout does.
		worker: worker ?? { entry: STAND_IN, execArgv: ["--conditions=source", "--disable-warning=ExperimentalWarning"] },
		workerIdleMs: idleMs,
		workerScripts: () => t.scripts(),
		workerReported: (session, report) => {
			const failed =
				report.kind === "exited" || report.kind === "runs" ? [] : report.report.failed.map(({ plugin }) => plugin);
			reported.push(`${report.kind} ${session}${failed.length === 0 ? "" : `: ${failed.join(", ")}`}`);
			incarnations.push(report.incarnation);
		},
		sessions: {
			suspend: (address) => {
				asked("suspend", address);
				return true;
			},
			retry: (address) => asked("retry", address),
			recover: (address) => asked("recover", address),
		},
	};
	const t: Rig = {
		runner: new LocalRunner(() => runtime),
		runtime,
		scripts: async () => scriptsOf("1"),
		settled: async () => {},
		route,
		reported,
		incarnations,
		standIn: async () =>
			standInOf(arrivals.shift() ?? (await new Promise<Socket>((resolve) => waiting.push(resolve)))),
		close: async () => {
			await t.runner.close();
			await new Promise((resolve) => gate.close(resolve));
			await rm(dataDir, { recursive: true, force: true });
		},
	};
	return t;
}

/** The stand-in on `socket`: its lines in order. */
function standInOf(socket: Socket): StandIn {
	const lines: string[] = [];
	const waiting: ((line: string) => void)[] = [];
	let rest = "";
	socket.setEncoding("utf8");
	socket.on("data", (chunk: string) => {
		const parts = (rest + chunk).split("\n");
		rest = parts.pop() ?? "";
		for (const line of parts) {
			const waiter = waiting.shift();
			if (waiter !== undefined) waiter(line);
			else lines.push(line);
		}
	});
	socket.on("error", () => {});
	return {
		next: async () => JSON.parse(lines.shift() ?? (await new Promise<string>((resolve) => waiting.push(resolve)))),
		say: (word) => socket.write(`${word}\n`),
	};
}

/** The rollout step's reload, as an apply runs it: each host's result kind. */
export async function rollout(t: Rig): Promise<{ readonly kind: string; readonly host: string }[]> {
	return (await t.runner.reload(context)).hosts.map(({ kind, host }) => ({ kind, host }));
}

/** Session `id`'s worker as `runner` sees it, once `done` holds for it. */
export function stateOf(runner: LocalRunner, id: string, done: (status: string | undefined) => boolean) {
	return eventually(
		() => runner.state()[id],
		(state) => done(state?.status),
	);
}

/** A stand-in started and ready for session `id`: what it reported first, and the link to it. */
export async function ready(t: Rig, id = "a"): Promise<{ readonly worker: StandIn; readonly link: Link }> {
	const { link } = await t.runner.start(Session({ id }), context);
	const worker = await t.standIn();
	await worker.next();
	worker.say("ready");
	await stateOf(t.runner, id, (status) => status === "running");
	return { worker, link };
}

/** The pid of session `id`'s worker, which runs. */
export function pidOf(runner: LocalRunner, id: string): number {
	const state = runner.state()[id];
	return state?.status === "running" ? state.pid : assert.fail(JSON.stringify(state));
}

/** The name of the socket Chord's `processLock(name)` listens on (`packages/chord/src/node/workers/lock.ts`). */
export function lockName(name: string): string {
	return `chord-lock-${createHash("sha256").update(name).digest("hex").slice(0, 32)}`;
}

/** Whether `promise` settled within a few turns. */
export async function settledSoon(promise: Promise<unknown>): Promise<boolean> {
	let settled = false;
	const done = (): void => {
		settled = true;
	};
	promise.then(done, done);
	for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
	return settled;
}
