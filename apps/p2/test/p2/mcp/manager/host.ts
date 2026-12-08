// The harness of the MCP manager's tests on a bare server host: `mcpHost` starts a server host with the MCP plugin and
// an mcp.json, with stubs of the workers' states, the catalog, sessions' locks and subagents; `stdio` is the fixture
// server (test/fixtures/components/mcp-server.mjs) as a stdio entry, `whoami` its own report. Used by mcp.test.ts and
// manager/placement.test.ts.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { constant, type Location, type P2Principal, type SessionLock } from "@p2/app/v1";
import { Hosts, Server, type WorkerState } from "@p2/app/v1/server";
import { EnvService } from "../../../../plugins/envs/contract.ts";
import type { EnvConfig } from "../../../../plugins/envs/manager/config.ts";
import { type Instance, MCP_OWNER, MCP_WORKER, Mcp, McpManager } from "../../../../plugins/mcp/contract.ts";
import type { ConnectEnv } from "../../../../plugins/mcp/instances/environments.ts";
import { mcpServerFacet } from "../../../../plugins/mcp/server.ts";
import { Catalog, type Session, SessionLocks } from "../../../../plugins/sessions/contract.ts";
import { type Child, ChildStore } from "../../../../plugins/subagents/contract.ts";
import type { Ref } from "../../../../src/runtime/chord.ts";
import { APP, type Cell, holdWith, poll, TEST, testHost, until } from "../../helpers.ts";

export const FIXTURE = fileURLToPath(new URL("../../../fixtures/components/mcp-server.mjs", import.meta.url));
/** The nycode-env daemon environments start servers through: `NYCODE_ENV_DAEMON`, else the debug build of packages/env. */
export const DAEMON =
	process.env.NYCODE_ENV_DAEMON ??
	fileURLToPath(
		new URL(
			`../../../../../packages/env/daemon/target/debug/nycode-env${process.platform === "win32" ? ".exe" : ""}`,
			import.meta.url,
		),
	);
const OWNER: P2Principal = { kind: "owner", access: "local" };
export const GUEST: P2Principal = {
	kind: "guest",
	id: "g1",
	name: "Guest",
	home: "s1",
	sessions: { s1: "full" },
	revision: 1,
};

type Paths = { readonly root: string; readonly log: string };

/** Views linger this long after their last reference here (30 s in p2). */
export const LINGER_MS = 150;
/** Environments of envs.json: none unless a test configures them. */
const NO_ENVIRONMENTS: ConnectEnv = () => {
	throw new Error("no environments in this test");
};
export const mcpServer = mcpServerFacet(LINGER_MS, () => NO_ENVIRONMENTS);

const UNUSED = (): never => {
	throw new Error("unused in these tests");
};

/** A catalog entry of session `id` working on `env` (null: this machine). */
const session = (id: string, env: string | null): Session => ({
	id,
	env,
	cwd: "/",
	title: id,
	createdAt: 0,
	updatedAt: 0,
	archivedAt: null,
	pinned: false,
	model: { provider: "faux", modelId: "faux-1" },
	thinkingLevel: "off",
	main: 1,
	branches: [],
});

/** The fixture server as a stdio entry; every start appends its pid to `log`. */
export const stdio = ({ log }: Paths, extra: Record<string, unknown> = {}) => ({
	command: process.execPath,
	args: [FIXTURE],
	env: { MCP_FIXTURE_LOG: log },
	...extra,
});

/** The members of the MCP manager the tests read (named: an exported helper's type may not expand Chord's internals). */
interface ManagerView {
	readonly instances: Ref<typeof McpManager>["instances"];
	readonly leases: Ref<typeof McpManager>["leases"];
	readonly setLocations: Ref<typeof McpManager>["setLocations"];
}

/**
 * A server host with the MCP plugin and `mcp.json` holding `servers(paths)`, in a fresh data directory. Workers taken
 * with `worker` are published running in the stub of the workers' states first, their sessions in the stub of the
 * catalog. `options.envs` are envs.json's environments, reached through `options.facet`'s connector.
 */
export async function mcpHost(
	t: { after(fn: () => unknown): void },
	servers: (paths: Paths) => Record<string, unknown>,
	options: { envs?: Record<string, EnvConfig>; facet?: typeof mcpServer } = {},
) {
	const root = realpathSync(mkdtempSync(join(tmpdir(), "p2-mcp-")));
	const dataDir = join(root, "data");
	const paths = { root, log: join(root, "starts.log") };
	mkdirSync(dataDir);
	const configure = (entries: Record<string, unknown>) =>
		writeFileSync(join(dataDir, "mcp.json"), JSON.stringify({ mcpServers: entries }));
	configure(servers(paths));
	let workerStates: Cell<Record<string, WorkerState>> | undefined;
	let sessions: Cell<Session[]> | undefined;
	let children: Cell<Record<string, Child[]>> | undefined;
	let locks: Cell<Record<string, SessionLock>> | undefined;
	const fixture = await testHost({
		facets: [options.facet ?? mcpServer],
		stubs: [
			// What the manager reads of these: envs.json, sessions' and subagents' locations; their methods are unused.
			[
				EnvService,
				{
					configs: constant(options.envs ?? {}),
					tests: constant({}),
					failure: constant(null),
					test: UNUSED,
					reload: UNUSED,
					machines: constant({ kind: "signedOut" }),
				},
			],
			[
				Catalog,
				(_params, _principal, self) => {
					sessions = self.state<Session[]>([]);
					return { sessions, get: UNUSED, create: UNUSED, activity: UNUSED, update: UNUSED };
				},
			],
			[
				ChildStore,
				(_params, _principal, self) => {
					children = self.state<Record<string, Child[]>>({});
					return { children, report: UNUSED };
				},
			],
			// Sessions' locks (a Discord link's picks), changed by `lock` below.
			[
				SessionLocks,
				(_params, _principal, self) => {
					locks = self.state<Record<string, SessionLock>>({});
					return { locks, set: UNUSED };
				},
			],
			[
				Server,
				{
					info: constant({ app: APP, dataDir, fake: true, allowedHosts: [], port: 0 }),
					revokeOwners: () => {},
					revokeGuests: () => {},
				},
			],
			[
				Hosts,
				(_params, _principal, self) => {
					workerStates = self.state<Record<string, WorkerState>>({});
					return { workers: workerStates, stop: () => {} };
				},
			],
		],
	});
	const manager: ManagerView = await fixture.host.get(McpManager, {}, TEST);
	const workers: { release(): void }[] = [];
	let closed = false;
	const shutdown = async () => {
		closed = true;
		await fixture.close();
	};
	t.after(async () => {
		if (!closed) {
			// Workers go first, as when their processes exit: their views release the leases while the manager lives.
			for (const ref of workers) ref.release();
			await until(manager.leases, (leases) => leases.length === 0);
			await shutdown();
		}
		rmSync(root, { recursive: true, force: true });
	});
	const running = (session: string, generation: number) =>
		workerStates!.change(TEST, (draft) => {
			draft[session] = { running: true, generation };
		});
	/** Records `id` in the catalog as working on `env`, unless it is there already. */
	const listed = (id: string, env: string | null) =>
		sessions!.value.some((entry) => entry.id === id)
			? Promise.resolve()
			: sessions!.change(TEST, (draft) => {
					draft.push(session(id, env));
				});
	return {
		fixture,
		manager,
		shutdown,
		/** Publishes `session`'s worker `generation` as running, the session in the catalog (on this machine) if new. */
		running: async (session: string, generation: number) => {
			await listed(session, null);
			await running(session, generation);
		},
		/** Moves session `id` to `env` in the catalog. */
		move: (id: string, env: string | null) =>
			sessions!.change(TEST, (draft) => {
				for (const entry of draft) if (entry.id === id) entry.env = env;
			}),
		/** Locks session `id` to `lock` (null: unlocks it), as linking it to Discord or editing its link does. */
		lock: (id: string, lock: SessionLock | null) =>
			locks!.change(TEST, (draft) => {
				if (lock === null) delete draft[id];
				else draft[id] = lock;
			}),
		/** Records `id`'s subagents (their own locations). */
		subagents: (id: string, list: Child[]) =>
			children!.change(TEST, (draft) => {
				draft[id] = list;
			}),
		configure: (next: (paths: Paths) => Record<string, unknown>) => configure(next(paths)),
		/** Writes `text` as mcp.json as it is (a save caught half-way). */
		write: (text: string) => writeFileSync(join(dataDir, "mcp.json"), text),
		/** A directory on this machine as a location. */
		at: (name: string): Location => {
			const cwd = join(root, name);
			mkdirSync(cwd, { recursive: true });
			return { env: null, cwd };
		},
		/** Fixture process starts so far. */
		starts: () => (existsSync(paths.log) ? readFileSync(paths.log, "utf8").trim().split("\n").filter(Boolean) : []),
		owner: () => holdWith(fixture.client(OWNER), Mcp, {}, ...MCP_OWNER),
		/**
		 * The view of `session`'s worker `generation` (published as the session's running worker unless `stale`), the
		 * session working on `env` (default this machine) unless the catalog lists it already.
		 */
		worker: async (session: string, generation = 1, options: { stale?: boolean; env?: string | null } = {}) => {
			await listed(session, options.env ?? null);
			if (!options.stale) await running(session, generation);
			const ref = await holdWith(fixture.client({ kind: "worker", session, generation }), Mcp, {}, ...MCP_WORKER);
			workers.push(ref);
			return ref;
		},
	};
}

type WorkerView = Awaited<ReturnType<Awaited<ReturnType<typeof mcpHost>>["worker"]>>;

export const textOf = (result: { content: readonly { type: string; text?: string }[] }) =>
	result.content[0]?.text ?? "";
export const status = (instances: readonly Instance[], server: string) =>
	instances.filter((instance) => instance.server === server).map((instance) => instance.status);
export const isUp =
	(server: string, count = 1) =>
	(instances: readonly Instance[]) =>
		status(instances, server).filter((value) => value === "connected").length === count;
/** The fixture's own report: its pid, its parent's, cwd, the client's roots and its `MCP_FIXTURE_*` variables. */
export const whoami = async (view: WorkerView, location: Location, server: string) =>
	JSON.parse(textOf(await view.call({ location, server, tool: "whoami", args: {} }, TEST))) as {
		pid: number;
		ppid: number;
		cwd: string;
		roots: { uri: string }[] | null;
		vars: Record<string, string>;
	};
export const alive = (pid: number) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};
export const exited = (pid: number) => poll(() => !alive(pid), `process ${pid} to exit`);
