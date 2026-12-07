// The people rows of the things bench (`../things.ts`): the picker of a person in Nycode and the owner's, a leaf
// commit reaching its holder while that person holds 15 groups, a member added to a big group with its owner's page
// loaded, and a leaf commit asking 30 overlapping group views.

import {
	type Contract,
	BACKGROUND_CONTEXT as context,
	type Host,
	type P4Principal,
	type Reference,
	until,
} from "@earendil-works/p4/v1";
import type { Source } from "../../../plugins/things/contract.ts";
import type { Group } from "../../../plugins/things/people/group.ts";
import type { Board } from "../../../plugins/things/test/kinds/kinds.ts";
import { type BenchSide, BY, clientOf, type Samples } from "../side.ts";

/**
 * The people rows: the picker of a person put into Nycode and the owner's (medians of 10, with how many they offer), and a
 * leaf commit reaching its holder while that person holds 15 groups (the 10 put into the teams, 5 put nowhere), each a
 * group view the commit may ask.
 */
export async function people(
	side: BenchSide,
	groups: readonly string[],
	sessions: readonly { id: string; things: string[] }[],
	held: readonly { principal: P4Principal; thing: string; ref: Reference<typeof Board.contract> }[],
	counted: (name: string) => number,
): Promise<Samples> {
	const { nycode } = side;
	const pia = await side.person("Pia", BY);
	await side.putParty(nycode, { kind: "person", person: pia }, BY);
	// The picker is a Manage people holder's (p4's list admits no one else).
	await side.setTicks(BY, [
		{ workspace: nycode, thing: nycode, party: { kind: "person", person: pia }, tick: "managePeople", gives: true },
	]);
	const owner = await side.owner();
	const pickers = async (person: string) => {
		const times: number[] = [];
		let offered = 0;
		for (let round = 0; round < 10; round++) {
			const t0 = performance.now();
			offered = await side.picker(nycode, person);
			times.push(performance.now() - t0);
		}
		return { ms: times, offered };
	};
	const person = await pickers(pia);
	const owners = await pickers(owner);
	// Pia holds 15 groups: the 10 put into the teams (she sees them, present in Nycode) and 5 put nowhere (denied).
	const nowhere: string[] = [];
	for (let i = 0; i < 5; i++) nowhere.push(await side.group(`nowhere${i}`, { kind: "people" }, false));
	const client = await clientOf(side.host, { kind: "person", id: pia, name: "Pia" });
	const attachReads = counted("things.access.reads");
	const attachRows = counted("things.access.rows");
	const a0 = performance.now();
	const refs = [...groups, ...nowhere].map((group) => client.hold(side.groupContract, { group } as never, context));
	for (const ref of refs) await until(ref.state, (state) => state.kind !== "loading", context);
	const groupsAttach = {
		ms: performance.now() - a0,
		reads: counted("things.access.reads") - attachReads,
		rows: counted("things.access.rows") - attachRows,
	};
	// Pia joins a group: each of her 15 views is looked at anew.
	const joined = await side.group("joined", { kind: "people" }, false);
	const joinReads = counted("things.access.reads");
	const joinRows = counted("things.access.rows");
	const j0 = performance.now();
	await side.addToGroup(joined, pia, BY);
	const groupJoin = {
		ms: performance.now() - j0,
		reads: counted("things.access.reads") - joinReads,
		rows: counted("things.access.rows") - joinRows,
	};
	const leafGroupViews = await leafCommits(side, sessions[0]!, held, counted);
	// 30 persons put into a second session hold one group put into its project: 30 group views that look at that
	// session (each sees the group there), all asked by a commit at it.
	const shared = sessions[1]!;
	const project = await side.parentOf(shared.id);
	const g = await side.group("project", { kind: "people" }, false);
	await side.putParty(project, { kind: "group", group: g }, BY);
	const watchers: Host<P4Principal>[] = [];
	const watching: Reference<Contract>[] = [];
	for (let i = 0; i < 30; i++) {
		const id = await side.person(`watcher ${i}`, BY);
		await side.putParty(shared.id, { kind: "person", person: id }, BY);
		const watcher = await clientOf(side.host, { kind: "person", id, name: `watcher ${i}` });
		watchers.push(watcher);
		watching.push(watcher.hold(side.groupContract, { group: g } as never, context));
	}
	for (const ref of watching) await until(ref.state, (state) => state.kind !== "loading", context);
	const overlapping = await leafCommits(side, shared, held, counted);
	const result = {
		pickerPersonMs: person.ms,
		pickerPersonOffered: person.offered,
		pickerOwnerMs: owners.ms,
		pickerOwnerOffered: owners.offered,
		leafGroupViewsLastMs: leafGroupViews.ms,
		leafGroupViewsReads: leafGroupViews.reads,
		leafGroupViewsRows: leafGroupViews.rows,
		groupsAttachMs: groupsAttach.ms,
		groupsAttachReads: groupsAttach.reads,
		groupsAttachRows: groupsAttach.rows,
		groupJoinMs: groupJoin.ms,
		groupJoinReads: groupJoin.reads,
		groupJoinRows: groupJoin.rows,
		...(await bigGroup(side)),
		leafOverlappingViewsLastMs: overlapping.ms,
		leafOverlappingViewsReads: overlapping.reads,
		leafOverlappingViewsRows: overlapping.rows,
	};
	for (const ref of [...refs, ...watching]) ref.release();
	for (const each of [client, ...watchers]) await each.close(context);
	return result;
}

/**
 * A member added to a group of 1,000 while its owner's page has every member loaded: the time until the page has the
 * new row (medians of 10).
 */
async function bigGroup(side: BenchSide): Promise<Samples> {
	const group = await side.group("big", { kind: "people" }, false);
	for (let i = 0; i < 1000; i++) await side.addToGroup(group, await side.person(`member ${i}`, BY), BY);
	const owner = await side.owner();
	const client = await clientOf(side.host, { kind: "person", id: owner, name: "Owner" });
	const ref = client.hold(side.groupContract, { group } as never, context) as never as Reference<typeof Group>;
	const watch = await ref.members.watch(context);
	watch.start(async () => {});
	await until(ref.members, (members) => members !== undefined && members.rows.length > 0, context);
	// p4's members come whole; p3's come a page at a time (`more`).
	const paged = ref as never as { readonly more?: (ctx: typeof context) => Promise<null> };
	while (ref.members.value.moreAfter && paged.more !== undefined) await paged.more(context);
	const times: number[] = [];
	for (let i = 0; i < 10; i++) {
		const person = await side.person(`late ${i}`, BY);
		const count = ref.members.value.rows.length;
		const t0 = performance.now();
		await side.addToGroup(group, person, BY);
		await until(ref.members, (members) => members.rows.length > count, context);
		times.push(performance.now() - t0);
	}
	const loaded = ref.members.value.rows.length;
	await watch.stop();
	ref.release();
	await client.close(context);
	return { memberAddedMs: times, memberAddedLoaded: loaded };
}

/**
 * Ten commits at session `leaf` (a tick of its first thing given to agents and taken back), each timed until that
 * thing's agent holder has the change: the median time, and the index's reads and rows per commit.
 */
async function leafCommits(
	side: BenchSide,
	leaf: { id: string; things: string[] },
	held: readonly { principal: P4Principal; thing: string; ref: Reference<typeof Board.contract> }[],
	counted: (name: string) => number,
): Promise<{ ms: number[]; reads: number; rows: number }> {
	const holder = held.find(({ principal, thing }) => principal.kind === "worker" && thing === leaf.things[0])?.ref;
	const plugin: Source = { kind: "plugin", plugin: side.boardPlugin };
	const lasts: number[] = [];
	const reads = counted("things.access.reads");
	const rows = counted("things.access.rows");
	for (let round = 0; round < 10; round++) {
		const wanted = round % 2 === 0;
		const t0 = performance.now();
		await side.setTicks(plugin, [
			{
				workspace: leaf.id,
				thing: leaf.things[0]!,
				party: { kind: "agents" },
				tick: "draw",
				...(wanted ? { gives: true } : {}),
			},
		]);
		if (holder !== undefined)
			await until(
				holder.state,
				(state) => state.kind === "live" && (holder.doDraw !== undefined) === wanted,
				context,
			);
		lasts.push(performance.now() - t0);
	}
	return {
		ms: lasts,
		reads: (counted("things.access.reads") - reads) / 10,
		rows: (counted("things.access.rows") - rows) / 10,
	};
}
