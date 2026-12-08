// The things layer's numbers (ERNDL-1244, performance.md "A kind's numbers" and the access index) at main's scenario
// S2: Nycode > Org > 5 teams > 20 projects > 2,000 sessions; 30 things in Nycode, 3 per team, 2 per project, 3 per session; 50
// persons, 10 groups, two put into each team; each session's agent put into it. 100 sessions' agents hold every board
// their session gives them, 30 persons 15 each, every hold over an in-memory link from a client host of its own, as a
// worker's and a page's do. Sides, each in a process of its own, alternated over 20 rounds (10 in a quick run):
// - `p4`: p4's things layer (`admitThing` over `Gives` and the index);
// - `p4-baseline`: the same holds of a bare kind (the board's members and ticks under another name) admitted by a
//   derive over one shared local per thing, granted Read as every p4 holder of the seed is (each side asserts every
//   hold's grant): Chord's own cost of an admitted hold with the same granted members, no access model; what "over
//   Chord's own" is measured against;
// - `p3` (`--app p3`, recording the same names where it has the measure): main's things plugin
//   (`support/things-p3-side.ts`), driven, not edited.
// Heap and times run with no-op telemetry (the in-memory recorder keeps a record per add, a false leak); counted work
// (reads, the write's wait, commit and adopt) runs once more per side with the recorder, apart. After the seed the
// things plugin is reloaded, so the holds start cold. Measured: the heap per held thing; the holds' start and the
// index's reads for them; one worker's holds starting (its first question cold); a change at the root reaching the last
// of its agent holders, and one at a leaf; a plain workspace made by server code; a removal's first commit; a source's
// cleanup with 50 persons it made; on p4 also a rename reaching 1,000 holders (reads and time), a link elsewhere (the
// linked workspace read again, its join bringing the new `linkCount`: no keyed read, only that workspace's views
// asked); the picker of a person in Nycode holding Manage people there and the owner's (on p4 its list held and read to its
// end: the offer computed whole), a leaf commit while that person holds 15 groups (their views asked by it), and a leaf
// commit asking 30 group views that all look at it; and on p4 a kind implementing an interface (ERNDL-1346): the heap
// per holder of a remote device (1,000 session agents holding one) beside the same holds of a plain kind with the
// device's merged members and ticks (`bench.device-twin`), and the remote device's plugin uninstalled and reinstalled
// with 100 holders of a remote device and 100 of the local one (another kind of the interface): the time to the last
// holder, the re-admissions (100 and none each way), and the heap over 100 such rounds (after 100 to warm up) beside
// 100 pairs of plain reloads of the plugin (installed throughout); and on p4 the workspace kinds' rows (ERNDL-1246,
// ERNDL-1346, ERNDL-1249): a new session with its fixed board and one without fixed things, each to its commit, a team
// with 400 sessions below archived and restored with 100 `Workspace` holders below, `Things.archivedOf` over the 2,000
// sessions, the own answer per call at each depth, a workspace kind installed and removed with those 100 holders
// offered it.
// Every number is recorded in the result format (`support/result.ts`, performance.md "A bench and the result format"):
// a run's samples (a measure repeated within a run) and each run's single readings make a metric's samples; counted
// work comes from the one recorded run. Run from apps/p4 with Node 26, through heavy.sh bench (or `bench:compare`):
//   node --conditions=source --disable-warning=ExperimentalWarning bench/things/things.ts [--app p3]
// This file is the entry and the driver (the metrics table, the runs' spawn, one side's measure); the sides and the
// seed live in `side.ts`, the measures' rows in `rows/`.

import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import {
	BACKGROUND_CONTEXT as context,
	type Host,
	type P4Principal,
	type Reference,
	until,
} from "@earendil-works/p4/v1";
import { InMemoryTelemetryContext, NOOP_TELEMETRY_CONTEXT } from "@nycode/telemetry";
import type { Board } from "../../plugins/things/test/kinds/kinds.ts";
import { p3Side } from "../support/p3/things-p3-side.ts";
import { benchResults, type Threshold } from "../support/result.ts";
import { changes } from "./rows/changes.ts";
import { implementingHolds, kindReinstall } from "./rows/devices.ts";
import { people } from "./rows/people.ts";
import { Bare, clientOf, GRANTED, heap, p4Side, type Samples, seed } from "./side.ts";

const SIDES = ["p4", "p4-baseline", "p3"] as const;
type SideName = (typeof SIDES)[number];

/** How a run's key is recorded: its metric's name, what it counts, and from which run it comes. */
type MetricOf = {
	readonly key: string;
	readonly name: string;
	/** `ms`: times; `KiB`, `bytes`: heap per operation (recorded in bytes); `count`: counted work. */
	readonly unit: "ms" | "KiB" | "bytes" | "count";
	/** Measured with the in-memory recorder (counted work, the write's phases): the one recorded run's. */
	readonly recorded?: true;
	readonly threshold?: Threshold;
};

/**
 * The heap per held thing moves by about 20 bytes between runs of the same code (15.71, 15.73 and 15.73 KiB over three
 * bench runs, ERNDL-1245 round 2 and ERNDL-1246): a change counts from 64 bytes a holder.
 */
const PER_HOLD = { kind: "absolute", amount: 64 } as const;

/**
 * The heap per uninstall and reinstall round or per two plain reloads read 3.4, 10.9 and 11.2 KiB (and 1.0, 9.9 and 10.0) on the same
 * code: V8's optimized code landing in the measured rounds or not. A change counts from 16 KiB a round.
 */
const PER_ROUND = { kind: "absolute", amount: 16_384 } as const;

/** Every metric the bench records, in its table's order (a side records those it measured: p3 has fewer). */
const METRICS: readonly MetricOf[] = [
	{ key: "holdsMs", name: "the seed's holds starting, the index cold", unit: "ms" },
	{ key: "perHoldKiB", name: "heap per held thing", unit: "KiB", threshold: PER_HOLD },
	{ key: "coldReads", name: "the seed's holds: index reads", unit: "count", recorded: true },
	{ key: "rootWriteMs", name: "a root change: its write", unit: "ms" },
	{ key: "rootLastMs", name: "a root change: to its last agent holder", unit: "ms" },
	{ key: "rootWaitMs", name: "a root change: the write's wait (recorded)", unit: "ms", recorded: true },
	{ key: "rootCommitMs", name: "a root change: the commit (recorded)", unit: "ms", recorded: true },
	{ key: "rootAdoptMs", name: "a root change: the index's adopt (recorded)", unit: "ms", recorded: true },
	{ key: "leafWriteMs", name: "a leaf change: its write", unit: "ms" },
	{ key: "leafLastMs", name: "a leaf change: to its holder", unit: "ms" },
	{ key: "leafWaitMs", name: "a leaf change: the write's wait (recorded)", unit: "ms", recorded: true },
	{ key: "leafCommitMs", name: "a leaf change: the commit (recorded)", unit: "ms", recorded: true },
	{ key: "leafAdoptMs", name: "a leaf change: the index's adopt (recorded)", unit: "ms", recorded: true },
	{ key: "workerQuestionMs", name: "a worker's first question, cold", unit: "ms" },
	{ key: "workerHoldsMs", name: "a worker's holds starting", unit: "ms" },
	{ key: "madeWorkspaceMs", name: "a plain workspace made by server code", unit: "ms" },
	{ key: "removalCutMs", name: "a removal's first commit", unit: "ms" },
	{ key: "cleanup50Ms", name: "a source's cleanup with the persons it made", unit: "ms" },
	{ key: "renameWriteMs", name: "a rename: its write", unit: "ms" },
	{ key: "renameLastMs", name: "a rename: to its last holder", unit: "ms" },
	{ key: "renameReads", name: "a rename: index reads", unit: "count", recorded: true },
	{ key: "linkElsewhereMs", name: "a link elsewhere", unit: "ms" },
	{ key: "linkElsewhereReads", name: "a link elsewhere: index reads", unit: "count", recorded: true },
	{ key: "linkCheckedMs", name: "a checked link from above", unit: "ms" },
	{ key: "linkCheckedRows", name: "a checked link from above: rows read", unit: "count", recorded: true },
	{ key: "pickerPersonMs", name: "the picker of a person in Nycode", unit: "ms" },
	{ key: "pickerPersonOffered", name: "the picker of a person in Nycode: rows offered", unit: "count" },
	{ key: "pickerOwnerMs", name: "the owner's picker", unit: "ms" },
	{ key: "pickerOwnerOffered", name: "the owner's picker: rows offered", unit: "count" },
	{ key: "leafGroupViewsLastMs", name: "a leaf commit with a person's group views", unit: "ms" },
	{
		key: "leafGroupViewsReads",
		name: "a leaf commit with a person's group views: reads",
		unit: "count",
		recorded: true,
	},
	{
		key: "leafGroupViewsRows",
		name: "a leaf commit with a person's group views: rows",
		unit: "count",
		recorded: true,
	},
	{ key: "groupsAttachMs", name: "a person's group views attaching", unit: "ms" },
	{ key: "groupsAttachReads", name: "a person's group views attaching: reads", unit: "count", recorded: true },
	{ key: "groupsAttachRows", name: "a person's group views attaching: rows", unit: "count", recorded: true },
	{ key: "groupJoinMs", name: "a group joined", unit: "ms" },
	{ key: "groupJoinReads", name: "a group joined: reads", unit: "count", recorded: true },
	{ key: "groupJoinRows", name: "a group joined: rows", unit: "count", recorded: true },
	{ key: "memberAddedMs", name: "a member added to a big group", unit: "ms" },
	{ key: "memberAddedLoaded", name: "a member added to a big group: loaded", unit: "count" },
	{ key: "leafOverlappingViewsLastMs", name: "a leaf commit asking overlapping group views", unit: "ms" },
	{
		key: "leafOverlappingViewsReads",
		name: "a leaf commit asking overlapping group views: reads",
		unit: "count",
		recorded: true,
	},
	{
		key: "leafOverlappingViewsRows",
		name: "a leaf commit asking overlapping group views: rows",
		unit: "count",
		recorded: true,
	},
	{
		key: "implementingHoldKiB",
		name: "heap per holder of a kind implementing an interface",
		unit: "KiB",
		threshold: PER_HOLD,
	},
	{ key: "twinHoldKiB", name: "heap per holder of its plain twin", unit: "KiB", threshold: PER_HOLD },
	{ key: "kindUninstallLastMs", name: "an implementing kind uninstalled: to its last holder", unit: "ms" },
	{ key: "kindUninstallBuilds", name: "an implementing kind uninstalled: its holders built again", unit: "count" },
	{
		key: "kindUninstallOtherBuilds",
		name: "an implementing kind uninstalled: another kind's holders built again",
		unit: "count",
	},
	{ key: "kindReinstallLastMs", name: "an implementing kind reinstalled: to its last holder", unit: "ms" },
	{ key: "kindReinstallBuilds", name: "an implementing kind reinstalled: its holders built again", unit: "count" },
	{
		key: "kindReinstallOtherBuilds",
		name: "an implementing kind reinstalled: another kind's holders built again",
		unit: "count",
	},
	{ key: "kindRoundHeapKiB", name: "heap per uninstall and reinstall round", unit: "KiB", threshold: PER_ROUND },
	{ key: "kindTwoReloadsHeapKiB", name: "heap per two plain reloads", unit: "KiB", threshold: PER_ROUND },
	{ key: "newSessionCommitMs", name: "a new session with its fixed board: to its commit", unit: "ms" },
	{ key: "newBareSessionCommitMs", name: "a new session without fixed things: to its commit", unit: "ms" },
	{ key: "archiveCommitMs", name: "a team archived or restored: the commit", unit: "ms" },
	{ key: "archiveLastMs", name: "a team archived or restored: to its last Workspace holder", unit: "ms" },
	{ key: "archiveAttempts", name: "a team archived or restored: objects built", unit: "count", recorded: true },
	{ key: "archivedOf2000ColdMs", name: "archivedOf of every session, cold", unit: "ms" },
	{ key: "archivedOf2000WarmMs", name: "archivedOf of every session, warm", unit: "ms" },
	{ key: "ownAnswerDepth1Ms", name: "the own answer at depth 1", unit: "ms" },
	{ key: "ownAnswerDepth2Ms", name: "the own answer at depth 2", unit: "ms" },
	{ key: "ownAnswerDepth3Ms", name: "the own answer at depth 3", unit: "ms" },
	{ key: "ownAnswerDepth4Ms", name: "the own answer at depth 4", unit: "ms" },
	{
		key: "workspaceKindFlipLastMs",
		name: "a workspace kind installed or removed: to its last holder",
		unit: "ms",
	},
	{
		key: "workspaceKindFlipAsked",
		name: "a workspace kind installed or removed: views asked",
		unit: "count",
		recorded: true,
	},
	{
		key: "workspaceKindFlipAttempts",
		name: "a workspace kind installed or removed: objects built",
		unit: "count",
		recorded: true,
	},
];

/**
 * Runs the side's runs, each in a process of its own: `--app p3` p3's, else p4's alternated with the baseline's (heap
 * and times, no-op telemetry), then one recorded run (counted work); records every metric and writes the results.
 */
async function drive(app: "p4" | "p3"): Promise<void> {
	const results = benchResults("things");
	const sides: readonly SideName[] = app === "p3" ? ["p3"] : ["p4", "p4-baseline"];
	const runs = new Map<SideName, Samples[]>(sides.map((side) => [side, []]));
	for (let round = 0, rounds = results.runs(20, 10); round < rounds; round++) {
		for (const side of sides) runs.get(side)!.push(runOf(side, "none"));
	}
	const recorded = runOf(app, "recorded");
	const valuesOf = (from: readonly Samples[], key: string) =>
		from.flatMap((run) => (run[key] === undefined ? [] : [run[key]].flat()));
	for (const { key, name, unit, recorded: counted, threshold } of METRICS) {
		const values = valuesOf(counted ? [recorded] : runs.get(app)!, key);
		if (values.length === 0) continue;
		const options = threshold === undefined ? {} : { threshold };
		if (unit === "ms") results.time(name, values, options);
		else if (unit === "count") results.count(name, values, options);
		else results.perOperation(name, unit === "KiB" ? values.map((kib) => kib * 1024) : values, options);
	}
	if (app === "p4") {
		// Each round's p4 run beside its baseline run: the heap per hold over Chord's own, paired by round.
		const [p4, baseline] = [
			valuesOf(runs.get("p4")!, "perHoldKiB"),
			valuesOf(runs.get("p4-baseline")!, "perHoldKiB"),
		];
		const over = p4.map((kib, i) => (kib - baseline[i]!) * 1024);
		results.perOperation("heap per held thing over Chord's own", over, { threshold: PER_HOLD });
	}
	await results.write();
}

/** One run of `side` in a process of its own (with `--expose-gc`, for the heap readings), its samples. */
function runOf(side: SideName, telemetry: "none" | "recorded"): Samples {
	const child = spawnSync(
		process.execPath,
		[...process.execArgv, "--expose-gc", import.meta.filename, "--side", side, "--telemetry", telemetry],
		{ encoding: "utf8", timeout: 900_000 },
	);
	if (child.status !== 0) throw new Error(`${side}: ${child.stderr}`);
	return JSON.parse(child.stdout.trim().split("\n").at(-1)!) as Samples;
}

/** One side's run (`which`), recording as `telemetry` says; prints one JSON line. */
async function measure(which: SideName, recording: "none" | "recorded"): Promise<void> {
	const recorder = recording === "recorded" ? new InMemoryTelemetryContext() : undefined;
	const telemetry = recorder ?? NOOP_TELEMETRY_CONTEXT;
	const counted = (name: string) =>
		recorder === undefined
			? Number.NaN
			: recorder
					.getMetrics()
					.filter((metric) => metric.name === name)
					.reduce((sum, metric) => sum + metric.value, 0);
	const side = which === "p3" ? await p3Side(telemetry) : await p4Side(telemetry);
	const { holders, nycodeThings, sessions, persons, groups } = await seed(side);
	await side.reloadThings();
	const server = side.host;
	const clients: Host<P4Principal>[] = [];
	for (const { principal } of holders) clients.push(await clientOf(server, principal));
	const contract = which === "p4-baseline" ? Bare.contract : side.contract;
	const result: Samples = {};
	const before = await heap();
	const reads = counted("things.access.reads");
	const t0 = performance.now();
	const held: { principal: P4Principal; thing: string; ref: Reference<typeof Board.contract> }[] = [];
	for (const [i, { principal, workspace, things }] of holders.entries()) {
		for (const thing of things) {
			held.push({
				principal,
				thing,
				ref: clients[i]!.hold(contract, { workspace, thing } as never, context) as never,
			});
		}
	}
	for (const { ref } of held) await until(ref.state, (state) => state.kind === "live", context);
	result.holdsMs = performance.now() - t0;
	result.holds = held.length;
	result.perHoldKiB = ((await heap()) - before) / held.length;
	// Every compared hold has the same grant on every side, or the heap per hold compares different members.
	for (const { ref } of held) {
		const granted = [...ref.granted].sort();
		if (granted.join() !== GRANTED.join()) throw new Error(`a hold granted ${granted.join()}, not ${GRANTED.join()}`);
	}
	if (recorder !== undefined) result.coldReads = counted("things.access.reads") - reads;
	if (which !== "p4-baseline")
		Object.assign(result, await changes(side, contract, held, nycodeThings, sessions, persons, counted));
	if (which !== "p4-baseline") Object.assign(result, await people(side, groups, sessions, held, counted));
	// The implementing kind's rows are heap and times only: never with the recorder, which keeps a record per add (the
	// 400 uninstalls and reinstalls rebuild 100 holders each, a false leak of gigabytes there).
	if (side.devices !== undefined && recorder === undefined) {
		Object.assign(result, await implementingHolds(side, side.devices, sessions));
		Object.assign(result, await kindReinstall(side, side.devices, sessions));
	}
	for (const { ref } of held) ref.release();
	for (const client of clients) await client.close(context);
	await side.close();
	// Counted work exists only in a recorded run: a no-op run prints none of it.
	console.log(
		JSON.stringify(
			Object.fromEntries(
				Object.entries(result).filter(([, value]) => ![value].flat().some((each) => Number.isNaN(each))),
			),
		),
	);
}

// The entry, last: the declarations above are made before it runs.
const { side, telemetry, app } = parseArgs({
	options: { side: { type: "string" }, telemetry: { type: "string" }, app: { type: "string" } },
}).values;
if (side === undefined) await drive(app === "p3" ? "p3" : "p4");
else await measure(side as SideName, telemetry === "recorded" ? "recorded" : "none");
