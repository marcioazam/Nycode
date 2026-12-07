// The things bench's sides (`things.ts`): what a side is driven through (`BenchSide`), p4's side built on a host of
// its own with the baseline's bare kind and the bench's workspace kinds, the S2 seed, and the helpers the measures
// share (a client host over an in-memory link, the picker counted whole, the settled heap).

import {
	allow,
	type Contract,
	constant,
	BACKGROUND_CONTEXT as context,
	createHost,
	defineFacet,
	defineThing,
	type Host,
	local,
	memoryLinkPair,
	method,
	obj,
	oneOf,
	openStore,
	type P4Principal,
	PickerList,
	Server,
	sqliteBackend,
	str,
	until,
} from "@earendil-works/p4/v1";
import { openNodeSqliteDatabase } from "@nycode/chord/sqlite/node";
import type { TelemetryContext } from "@nycode/telemetry";
import { Gives, ThingsStore, type TickInput } from "../../plugins/things/contract.server.ts";
import type { Caller, CleanupSource, ManagedBy, Party, Source } from "../../plugins/things/contract.ts";
import { thingServer, workspaceServer } from "../../plugins/things/kinds/serving/thing-server.ts";
import { Group } from "../../plugins/things/people/group.ts";
import thingsServer from "../../plugins/things/server.ts";
import { Address, DEVICES, NO_REMOTE, REMOTE, RemoteStore } from "../../plugins/things/test/kinds/interface/devices.ts";
import { BOARD, BOARD_PLUGIN, Board } from "../../plugins/things/test/kinds/kinds.ts";
import { RUNTIME, signOutsStub } from "../../plugins/things/test/world/world.ts";
import { defineWorkspace } from "../../plugins/things/workspaces/workspace.ts";

/** A tick's label in the bench. */
export const LABEL = { namespace: "bench", key: "tick", params: [] };

/** What the bench drives on a side: its host, its board, and its store's writes. */
export type BenchSide = {
	readonly name: string;
	readonly host: Host<P4Principal>;
	readonly contract: Contract;
	readonly boardPlugin: string;
	readonly nycode: string;
	space(name: string, parent: string, by: Source): Promise<string>;
	board(workspace: string, by: Source): Promise<string>;
	person(name: string, madeBy: Source): Promise<string>;
	group(name: string, managedBy: ManagedBy, outside: boolean): Promise<string>;
	addToGroup(group: string, person: string, source: Source): Promise<unknown>;
	putParty(workspace: string, party: Party, source: Source): Promise<unknown>;
	setTicks(source: Source, grants: TickInput[]): Promise<unknown>;
	removeWorkspace(workspace: string): Promise<unknown>;
	deleteEverythingFrom(source: CleanupSource): Promise<unknown>;
	parentOf(workspace: string): Promise<string>;
	/** The boards `workspace` gives `caller` (a caller key) now. */
	boards(workspace: string, caller: string): Promise<string[]>;
	/** The machine owner's person. */
	owner(): Promise<string>;
	/**
	 * How many parties the picker offers person `person` (holding Manage people there) in `workspace`: on p4 its list
	 * held (the offer computed whole) and read to its end.
	 */
	picker(workspace: string, person: string): Promise<number>;
	/** The side's `Group` contract (params `{ group }`). */
	readonly groupContract: Contract;
	reloadThings(): Promise<void>;
	/** p4 only: a rename, and a link. */
	rename: ((thing: string, name: string) => Promise<unknown>) | undefined;
	/** A link by server code, or by `caller` (then linking's check runs). */
	link: ((workspace: string, thing: string, caller?: Caller) => Promise<unknown>) | undefined;
	/**
	 * p4 only: the device interface's plugins and the remote device's plain twin loaded, after the seed's measures: the
	 * remote device's plugin `installed`, `uninstalled`, or `renewed` (reloaded, installed as before).
	 */
	devices: ((remote: "installed" | "uninstalled" | "renewed") => Promise<void>) | undefined;
	/** p4 only: the plugin of a further workspace kind (`BenchArea`) loaded or not (ERNDL-1246). */
	area: ((installed: boolean) => Promise<void>) | undefined;
	close(): Promise<void>;
};

/** What one side's run measured, by key: one value, or the samples of a measure repeated within the run. */
export type Samples = Record<string, number | readonly number[]>;

export const BY: Source = { kind: "plugin", plugin: "bench" };

/** The baseline's bare kind: the board's members and ticks under another name (the same reference to hold). */
export const Bare = defineThing("bench.bare", {
	version: 1,
	state: { title: str(), notes: obj({ text: str() }) },
	methods: {
		doRead: method(undefined, str()),
		doWrite: method(),
		doDraw: method(),
		doModerate: method(),
		doBash: method(),
		doLook: method(),
	},
	ticks: {
		read: { label: LABEL, gives: ["doRead"] },
		write: { label: LABEL, gives: ["doWrite"] },
		draw: { label: LABEL, gives: ["doDraw"] },
		moderate: { label: LABEL, gives: ["doModerate", "notes"] },
		bash: { label: LABEL, gives: ["doBash"] },
		look: { label: LABEL, gives: ["doLook"] },
	},
});

/** The baseline's shared object per thing. */
const Shared = local("bench.shared", { version: 1, params: { thing: str() }, members: { title: str() } });

/**
 * The baseline's admission: Read, what every p4 holder of the seed gets (the board's default ticks; each side asserts
 * it before measuring), so both sides hold the same granted members.
 */
const READ = allow({ granted: ["read"], caller: { kind: "server" }, name: "" });

/** What every hold of the seed is granted, on each side: Read and the member it gives (compared like with like). */
export const GRANTED = ["doRead", "read"];

const bareFacet = defineFacet((host) => {
	host.serve(Shared, ({ thing }) => ({ title: constant(thing) }));
	host.serve(
		Bare.contract,
		({ thing }) => ({
			title: constant(thing),
			notes: () => constant({ text: "" }),
			name: constant(""),
			doRead: async () => "",
			doWrite: async () => null,
			doDraw: async () => null,
			doModerate: async () => null,
			doBash: async () => null,
			doLook: async () => null,
		}),
		{ admit: ({ thing }, _principal, self) => self.derive([self.get(Shared, { thing }).title], () => READ) },
	);
});

/**
 * The remote device's merged members and ticks as a plain kind: the implementing kind's holder's like-for-like control
 * (the same granted members, built the same way, its address in the same store; no interface).
 */
export const DeviceTwin = defineThing("bench.device-twin", {
	version: 1,
	makers: "people",
	state: { status: oneOf("ready", "unavailable"), address: str() },
	methods: { setAddress: method(Address), doUse: method(undefined, str()) },
	ticks: {
		use: { label: LABEL, for: "people", gives: ["doUse"] },
		work: { label: LABEL, for: "agents" },
		edit: { label: LABEL, for: "people", gives: ["address", "setAddress"] },
	},
	defaultTicks: { everyone: ["use"], agents: ["work"] },
});

/** The twin's plugin: `implement` as the remote device's (`test/devices.ts`), its address in the remote store. */
const TWIN = {
	name: "bench-twin",
	facet: defineFacet((host) =>
		thingServer(host, DeviceTwin, {
			implement: ({ thing, self }) => {
				const store = self.get(RemoteStore, {});
				const row = self.liveQuery(store.addresses.one, { thing }, { first: 1 });
				const address = self.derive([row], ([{ rows }]) => rows[0]?.host ?? "");
				return {
					status: constant("ready" as const),
					doUse: async () => `twin ${address.value} ${thing}`,
					address: () => address,
					setAddress: async ({ host: at }, ctx) => store.put({ thing, host: at }, ctx),
				};
			},
		}),
	),
};

/**
 * A session's shape (target §8, §9): a leaf with its named agent party, made with one fixed board (as a session with
 * its agent thing), in its own commit.
 */
export const BenchSession = defineWorkspace("bench.session", {
	leaf: true,
	agent: true,
	makers: "anyone",
	input: obj({}),
});

/**
 * The same shape, its `making` naming no thing: both sides pay the workspace's `making` and its job, so what the
 * fixed board adds to the commit is the difference.
 */
export const BenchBareSession = defineWorkspace("bench.bare-session", {
	leaf: true,
	agent: true,
	makers: "anyone",
	input: obj({}),
});

/** A further workspace kind, installed while the bench measures a workspace kind registering. */
export const BenchArea = defineWorkspace("bench.area", {
	leaf: false,
	makers: "anyone",
	input: obj({}),
});

/** The session kinds' server side: a session's `making` names its fixed board; the bare one's names none. */
const sessionFacet = defineFacet((host) => {
	workspaceServer(host, BenchSession, {
		making: async () => ({ things: [{ kind: Board, name: "seed", input: {}, fixed: true }] }),
	});
	workspaceServer(host, BenchBareSession, { making: async () => ({ things: [] }) });
});

/** The further workspace kind's plugin (`installed: false`: as after its removal). */
const areaFacetOf = (installed: boolean) =>
	defineFacet((host) => {
		if (installed) workspaceServer(host, BenchArea, {});
	});

/** p4's things layer with its test board (and the baseline's bare kind) on a host of its own. */
export async function p4Side(telemetry: TelemetryContext): Promise<BenchSide> {
	const store = await openStore(sqliteBackend(await openNodeSqliteDatabase(":memory:")), context);
	const host = createHost<P4Principal>({
		address: Server(),
		principal: { kind: "server" },
		store,
		telemetry,
		readyTimeout: 60_000,
		onError: (error) => console.error(error),
	});
	const things = { name: "@earendil-works/p4-things", facet: thingsServer };
	const plugins = [
		things,
		RUNTIME,
		BOARD,
		signOutsStub().plugin,
		{ name: "bench", facet: bareFacet },
		{ name: "bench-sessions", facet: sessionFacet },
	];
	await host.load(plugins, context);
	let s = await host.get(ThingsStore, {}, context);
	const nycode = (await s.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
	return {
		name: "p4",
		host,
		contract: Board.contract,
		boardPlugin: BOARD_PLUGIN,
		nycode,
		space: (name, parent, by) =>
			s.makeWorkspace({ kind: "things.plain", workspace: parent, name, input: {}, by }, context),
		board: (workspace, by) => s.make({ kind: Board.name, name: "t", workspace, input: {}, by }, context),
		person: (name, madeBy) => s.createPerson({ name, madeBy }, context),
		group: (name, managedBy, outside) => s.makeGroup({ name, managedBy, outside }, context),
		addToGroup: (group, person, source) => s.addToGroup({ group, person, source }, context),
		putParty: (workspace, party, source) => s.putParty({ workspace, party, source }, context),
		setTicks: (source, grants) => s.setTicks({ source, ticks: grants }, context),
		removeWorkspace: (workspace) => s.removeWorkspace({ workspace }, context),
		deleteEverythingFrom: (source) => s.deleteEverythingFrom({ source }, context),
		parentOf: async (workspace) => (await s.workspaces.one.page({ workspace }, 1, context)).items[0]!.parent,
		boards: async (workspace, caller) => {
			const gives = await host.get(Gives, { workspace, caller }, context);
			const boards = Object.entries(gives.answers.value)
				.filter(([, answer]) => answer.kind === Board.name)
				.map(([thing]) => thing);
			gives.release();
			return boards;
		},
		owner: async () => (await s.machineOwner({}, context)).person,
		picker: (workspace, person) => pickerOffered(host, workspace, person),
		groupContract: Group,
		reloadThings: async () => {
			const report = await host.reload(
				plugins.map((plugin) => (plugin === things ? { ...plugin, facet: { ...plugin.facet } } : plugin)),
				context,
			);
			if (report.failed.length > 0) throw new Error("the reload failed", { cause: report.failed[0]!.error });
			s = await host.get(ThingsStore, {}, context);
		},
		rename: (thing, name) => s.rename({ thing, name }, context),
		link: (workspace, thing, caller) =>
			s.link({ workspace, thing, ...(caller === undefined ? {} : { caller }) }, context),
		devices: async (remote) => {
			const facet = { installed: REMOTE.facet, uninstalled: NO_REMOTE, renewed: { ...REMOTE.facet } }[remote];
			const devices = [...plugins, DEVICES, { ...REMOTE, facet }, TWIN];
			const report = await host.reload(devices, context);
			// The things plugin stays: its store's reference `s` too (a new one per reload would be kept by the bench).
			if (report.failed.length > 0) throw new Error("the reload failed", { cause: report.failed[0]!.error });
		},
		area: async (installed) => {
			const report = await host.reload([...plugins, { name: "bench-area", facet: areaFacetOf(installed) }], context);
			// The things plugin stays, and so does `s` (as for the devices).
			if (report.failed.length > 0) throw new Error("the reload failed", { cause: report.failed[0]!.error });
		},
		close: async () => {
			await host.close(context);
			await store.close(context);
		},
	};
}

/** A holder of S2: its principal, where it holds, what. */
type Holder = { readonly principal: P4Principal; readonly workspace: string; readonly things: string[] };

/** S2 written through the side's store; who holds what. */
export async function seed(side: BenchSide) {
	const { nycode } = side;
	const nycodeThings: string[] = [];
	for (let i = 0; i < 30; i++) nycodeThings.push(await side.board(nycode, BY));
	const persons: string[] = [];
	for (let i = 0; i < 50; i++) persons.push(await side.person(`p${i}`, BY));
	const groups: string[] = [];
	for (let i = 0; i < 10; i++) {
		const group = await side.group(`g${i}`, { kind: "people" }, false);
		groups.push(group);
		for (let j = 0; j < 10; j++) await side.addToGroup(group, persons[(i * 5 + j) % 50]!, BY);
	}
	const org = await side.space("Org", nycode, BY);
	const sessions: { id: string; team: number; things: string[] }[] = [];
	for (let team = 0; team < 5; team++) {
		const t = await side.space(`team${team}`, org, BY);
		for (let i = 0; i < 3; i++) await side.board(t, BY);
		for (const group of [groups[2 * team]!, groups[2 * team + 1]!])
			await side.putParty(t, { kind: "group", group }, BY);
		for (let project = 0; project < 4; project++) {
			const p = await side.space(`project${project}`, t, BY);
			for (let i = 0; i < 2; i++) await side.board(p, BY);
			for (let n = 0; n < 100; n++) {
				const id = await side.space(`s${n}`, p, BY);
				await side.putParty(id, { kind: "agent", session: id }, BY);
				sessions.push({
					id,
					team,
					things: [await side.board(id, BY), await side.board(id, BY), await side.board(id, BY)],
				});
			}
		}
	}
	const holders: Holder[] = [];
	for (const session of sessions.filter((_, i) => i % 20 === 0)) {
		holders.push({
			principal: { kind: "worker", session: session.id },
			workspace: session.id,
			things: await side.boards(session.id, `worker:${session.id}`),
		});
	}
	for (let i = 0; i < 30; i++) {
		const session = sessions[(i * 67) % sessions.length]!;
		const person = persons[(session.team * 10 + (i % 10)) % 50]!;
		holders.push({
			principal: { kind: "person", id: person, name: "p" },
			workspace: session.id,
			things: [...nycodeThings.slice(0, 12), ...session.things],
		});
	}
	return { holders, nycodeThings, sessions, persons, groups };
}

/** A client host linked to `server` as `principal`. */
export async function clientOf(server: Host<P4Principal>, principal: P4Principal): Promise<Host<P4Principal>> {
	const [toServer, fromClient] = memoryLinkPair();
	const client = createHost<P4Principal>({ readyTimeout: 60_000, onError: (error) => console.error(error) });
	server.accept(fromClient, { principal }, context);
	client.connect(toServer, { principal: { kind: "server" } }, context);
	await client.load([], context);
	return client;
}

/** How many parties p4's picker (`PickerList`) offers `person` in `workspace`: held from a client, whole. */
async function pickerOffered(server: Host<P4Principal>, workspace: string, person: string): Promise<number> {
	const client = await clientOf(server, { kind: "person", id: person, name: person });
	const ref = client.hold(PickerList, { workspace, purpose: "people" }, context);
	const watch = await ref.list.watch(context);
	watch.start(async () => {});
	await until(ref.list, (list) => list !== undefined, context);
	const offered = ref.list.value.rows.length;
	await watch.stop();
	ref.release();
	await client.close(context);
	return offered;
}

/** The settled heap in KiB. */
export async function heap(): Promise<number> {
	const gc = (globalThis as { gc?: () => void }).gc;
	if (gc === undefined) throw new Error("run with --expose-gc");
	for (let i = 0; i < 6; i++) {
		gc();
		await new Promise((resolve) => setImmediate(resolve));
	}
	return process.memoryUsage().heapUsed / 1024;
}
