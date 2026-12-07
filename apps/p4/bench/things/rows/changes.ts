// The changes' rows of the things bench (`../things.ts`): root and leaf ticks given and taken back, timed to the write
// and to the last holder; one worker's start; a workspace made and removed; a source's cleanup; and p4's rename and
// link rows (a rename reaching 1,000 holders, a link elsewhere, a checked link by the owner).

import {
	type Contract,
	BACKGROUND_CONTEXT as context,
	type P4Principal,
	type ParamsOf,
	type Reference,
	until,
} from "@earendil-works/p4/v1";
import type { TickInput } from "../../../plugins/things/contract.server.ts";
import type { Caller, CleanupSource, Source } from "../../../plugins/things/contract.ts";
import type { Board } from "../../../plugins/things/test/kinds/kinds.ts";
import { type BenchSide, BY, clientOf, type Samples } from "../side.ts";
import { workspaceRows } from "./workspace.ts";

/**
 * The changes, timed (medians of 10 or 20): root, leaf, a made workspace, a cut, a cleanup; on p4 a rename and a link.
 */
export async function changes(
	side: BenchSide,
	contract: Contract,
	held: readonly { principal: P4Principal; thing: string; ref: Reference<typeof Board.contract> }[],
	nycodeThings: readonly string[],
	sessions: readonly { id: string; things: string[] }[],
	persons: readonly string[],
	counted: (name: string) => number,
): Promise<Samples> {
	const plugin: Source = { kind: "plugin", plugin: side.boardPlugin };
	const { nycode } = side;
	const timed = async (
		source: Source,
		grant: TickInput,
		holders: readonly Reference<typeof Board.contract>[],
		done: (ref: Reference<typeof Board.contract>) => boolean,
	) => {
		const marks = ["things.store.wait", "things.store.commit", "things.world.flush"].map(counted);
		const start = performance.now();
		await side.setTicks(source, [grant]);
		const write = performance.now() - start;
		for (const ref of holders) await until(ref.state, (state) => state.kind === "live" && done(ref), context);
		const last = performance.now() - start;
		const [wait, commit, adopt] = ["things.store.wait", "things.store.commit", "things.world.flush"].map(
			(name, i) => counted(name) - marks[i]!,
		);
		return { write, last, wait: wait!, commit: commit!, adopt: adopt! };
	};
	const medians = (prefix: string, runs: readonly Record<string, number>[]) =>
		Object.fromEntries(
			Object.keys(runs[0]!).map((key) => [
				`${prefix}${key[0]!.toUpperCase()}${key.slice(1)}Ms`,
				runs.map((run) => run[key]!),
			]),
		);
	const target = nycodeThings[0]!;
	const affected = held
		.filter(({ principal, thing }) => principal.kind === "worker" && thing === target)
		.map(({ ref }) => ref);
	const roots: Record<string, number>[] = [];
	for (let round = 0; round < 10; round++) {
		const wanted = round % 2 === 0;
		const grant = {
			workspace: nycode,
			thing: target,
			party: { kind: "agents" } as const,
			tick: "draw",
			...(wanted ? { gives: true } : {}),
		};
		roots.push(await timed(plugin, grant, affected, (ref) => (ref.doDraw !== undefined) === wanted));
	}
	const leaf = sessions[0]!;
	const leafHolder = held.find(({ principal, thing }) => principal.kind === "worker" && thing === leaf.things[0])?.ref;
	const leaves: Record<string, number>[] = [];
	for (let round = 0; round < 10; round++) {
		const wanted = round % 2 === 0;
		const grant = {
			workspace: leaf.id,
			thing: leaf.things[0]!,
			party: { kind: "agents" } as const,
			tick: "draw",
			...(wanted ? { gives: true } : {}),
		};
		leaves.push(
			await timed(
				plugin,
				grant,
				leafHolder === undefined ? [] : [leafHolder],
				(ref) => (ref.doDraw !== undefined) === wanted,
			),
		);
	}
	// One worker's start: its first question cold for its workspace, then its holds together over its own link.
	const questions: number[] = [];
	const starts: number[] = [];
	for (const session of sessions.filter((_, i) => i % 20 === 10).slice(0, 10)) {
		const q0 = performance.now();
		const mine = await side.boards(session.id, `worker:${session.id}`);
		questions.push(performance.now() - q0);
		const client = await clientOf(side.host, { kind: "worker", session: session.id });
		const s0 = performance.now();
		const refs = mine.map(
			(thing) =>
				// The sides' boards and the bare kind are read only for their state here.
				client.hold(contract, { workspace: session.id, thing } as never, context) as unknown as Reference<
					typeof Board.contract
				>,
		);
		for (const ref of refs) await until(ref.state, (state) => state.kind === "live", context);
		starts.push(performance.now() - s0);
		for (const ref of refs) ref.release();
		await client.close(context);
	}
	const project = await side.parentOf(leaf.id);
	const made: number[] = [];
	const cuts: number[] = [];
	for (let round = 0; round < 20; round++) {
		const m0 = performance.now();
		const id = await side.space("made", project, { kind: "person", person: persons[0]! });
		made.push(performance.now() - m0);
		const c0 = performance.now();
		await side.removeWorkspace(id);
		cuts.push(performance.now() - c0);
	}
	const cleanups: number[] = [];
	for (let round = 0; round < 10; round++) {
		const share: CleanupSource = { kind: "thing", thing: `share-${round}` };
		const group = await side.group("guests", { kind: "thing", thing: `share-${round}` }, true);
		await side.putParty(project, { kind: "group", group }, share);
		for (let i = 0; i < 50; i++) await side.addToGroup(group, await side.person(`guest ${i}`, share), share);
		const d0 = performance.now();
		await side.deleteEverythingFrom(share);
		cleanups.push(performance.now() - d0);
	}
	const result: Samples = {
		rootHolders: affected.length,
		...medians("root", roots),
		...medians("leaf", leaves),
		workerQuestionMs: questions,
		workerHoldsMs: starts,
		madeWorkspaceMs: made,
		removalCutMs: cuts,
		cleanup50Ms: cleanups,
	};
	if (side.rename !== undefined && side.link !== undefined)
		Object.assign(result, await renameAndLink(side, contract, sessions, counted));
	if (side.area !== undefined) Object.assign(result, await workspaceRows(side, side.area, sessions, persons, counted));
	return result;
}

/** A rename reaching 1,000 holders of one of Nycode's things (as session agents), and a link elsewhere (p4). */
async function renameAndLink(
	side: BenchSide,
	contract: Contract,
	sessions: readonly { id: string }[],
	counted: (name: string) => number,
): Promise<Samples> {
	const thing = await side.board(side.nycode, BY);
	const release = Promise.withResolvers<void>();
	const refs: Reference<typeof Board.contract>[] = [];
	const roots: Promise<unknown>[] = [];
	for (const { id } of sessions.slice(0, 1000)) {
		const ready = Promise.withResolvers<void>();
		roots.push(
			side.host.root(
				async (ctx) => {
					refs.push((await ctx.get(contract, { workspace: id, thing } as ParamsOf<Contract>)) as never);
					ready.resolve();
					await release.promise;
				},
				context,
				{ principal: { kind: "worker", session: id } },
			),
		);
		await ready.promise;
	}
	const reads = counted("things.access.reads");
	const r0 = performance.now();
	await side.rename!(thing, "renamed");
	const renameWriteMs = performance.now() - r0;
	for (const ref of refs) await until(ref.name, (name) => name === "renamed", context);
	const renameLastMs = performance.now() - r0;
	const renameReads = counted("things.access.reads") - reads;
	release.resolve();
	await Promise.all(roots);
	const linkReads = counted("things.access.reads");
	const l0 = performance.now();
	await side.link!(sessions[1]!.id, thing);
	const linkElsewhereMs = performance.now() - l0;
	const linkElsewhereReads = counted("things.access.reads") - linkReads;
	// Linked in 1,000 sessions more, then linked by the owner (a person: linking's check runs) into one more.
	for (const { id } of sessions.slice(2, 1002)) await side.link!(id, thing);
	const owner: Caller = { kind: "person", person: await side.owner() };
	const checkedRows = counted("things.access.rows");
	const c0 = performance.now();
	await side.link!(sessions[1002]!.id, thing, owner);
	const linkCheckedMs = performance.now() - c0;
	return {
		renameHolders: refs.length,
		renameWriteMs,
		renameLastMs,
		renameReads,
		linkElsewhereMs,
		linkElsewhereReads,
		linkCheckedMs,
		linkCheckedRows: counted("things.access.rows") - checkedRows,
	};
}
