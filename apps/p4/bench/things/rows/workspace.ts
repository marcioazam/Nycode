// The workspace kinds' rows of the things bench (`../things.ts`, p4, ERNDL-1246, ERNDL-1249): new sessions to their
// commits, a team archived and restored with `Workspace` holders below, `archivedOf` cold and warm, the own answer per
// depth, and a workspace kind installed and removed with holders offered it.

import { BACKGROUND_CONTEXT as context, type Reference, until } from "@earendil-works/p4/v1";
import { Things, ThingsStore } from "../../../plugins/things/contract.server.ts";
import type { Source } from "../../../plugins/things/contract.ts";
import { MAKE_ANY, mayMake } from "../../../plugins/things/kinds/make/makes.ts";
import { Workspace } from "../../../plugins/things/workspaces/workspace.ts";
import { BenchArea, BenchBareSession, BenchSession, type BenchSide, BY, type Samples } from "../side.ts";

/**
 * The workspace kinds' rows (p4, ERNDL-1246, ERNDL-1249), medians: a new session (a leaf kind with its agent party)
 * with its fixed board and one without fixed things, each to its commit; a team with 400 sessions below archived and
 * restored, to the commit and to the last of 100 session workers' `Workspace` holds denied (archived: no workspace of
 * anyone's) or let in again (restored), with the objects built meanwhile (the holders' again at each restore);
 * `Things.archivedOf` over the 2,000 sessions, cold and warm; the own answer per call at each depth; a workspace kind
 * installed and removed with those 100 holders offered it: to the last holder's `makes`, the views asked and the objects
 * built.
 */
export async function workspaceRows(
	side: BenchSide,
	area: (installed: boolean) => Promise<void>,
	sessions: readonly { id: string }[],
	persons: readonly string[],
	counted: (name: string) => number,
): Promise<Samples> {
	const store = await side.host.get(ThingsStore, {}, context);
	const project = await side.parentOf(sessions[0]!.id);
	const team = await side.parentOf(project);
	const org = await side.parentOf(team);
	const by: Source = { kind: "person", person: persons[0]! };
	const commits: number[] = [];
	const bares: number[] = [];
	for (let round = 0; round < 20; round++) {
		for (const [kind, times] of [
			[BenchSession, commits],
			[BenchBareSession, bares],
		] as const) {
			const t0 = performance.now();
			const id = await store.makeWorkspace(
				{ kind: kind.name, workspace: project, name: "s", input: {}, by },
				context,
			);
			times.push(performance.now() - t0);
			await side.removeWorkspace(id);
		}
	}
	// 100 of the team's 400 sessions held by their workers, as `Workspace`, until released.
	const release = Promise.withResolvers<void>();
	const spaces: Reference<typeof Workspace>[] = [];
	const roots: Promise<unknown>[] = [];
	for (const { id } of sessions.slice(0, 400).filter((_, i) => i % 4 === 0)) {
		const ready = Promise.withResolvers<void>();
		roots.push(
			side.host.root(
				async (ctx) => {
					spaces.push(await ctx.get(Workspace, { workspace: id }));
					ready.resolve();
					await release.promise;
				},
				context,
				{ principal: { kind: "worker", session: id } },
			),
		);
		await ready.promise;
	}
	const archiveCommits: number[] = [];
	const archiveLasts: number[] = [];
	const attempts = counted("chord.objects.attempts");
	for (let round = 0; round < 10; round++) {
		const archived = round % 2 === 0;
		const t0 = performance.now();
		await store.setArchived({ parent: org, thing: team, archived }, context);
		archiveCommits.push(performance.now() - t0);
		// Archived, the subtree is no workspace of anyone's: its holders are denied; restored, let in again.
		const state = archived ? "failed" : "live";
		for (const space of spaces) await until(space.state, (now) => now.kind === state, context);
		archiveLasts.push(performance.now() - t0);
	}
	const archiveAttempts = counted("chord.objects.attempts") - attempts;
	const things = await side.host.get(Things, {}, context);
	const ids = sessions.map(({ id }) => id);
	const c0 = performance.now();
	await things.archivedOf({ workspaces: ids }, context);
	const archivedOfColdMs = performance.now() - c0;
	const warm: number[] = [];
	for (let round = 0; round < 10; round++) {
		const w0 = performance.now();
		await things.archivedOf({ workspaces: ids }, context);
		warm.push(performance.now() - w0);
	}
	things.release();
	// The own answer at each depth (Org 1 to a session 4), warm: the access walk up the loaded path.
	const perDepth: Samples = {};
	for (const [depth, workspace] of [org, team, project, sessions[0]!.id].entries()) {
		await store.answerOf({ workspace, thing: workspace, caller: "server" }, context);
		const calls: number[] = [];
		for (let round = 0; round < 200; round++) {
			const a0 = performance.now();
			await store.answerOf({ workspace, thing: workspace, caller: "server" }, context);
			calls.push(performance.now() - a0);
		}
		perDepth[`ownAnswerDepth${depth + 1}Ms`] = calls;
	}
	// The held sessions' agents may make anything there: the workspace kind's install and removal change their `makes`.
	await side.setTicks(
		BY,
		sessions
			.slice(0, 400)
			.filter((_, i) => i % 4 === 0)
			.map(({ id }) => ({ workspace: id, thing: id, party: { kind: "agents" }, tick: MAKE_ANY, gives: true })),
	);
	const flips: number[] = [];
	const asked = counted("things.world.asks");
	const flipAttempts = counted("chord.objects.attempts");
	for (let round = 0; round < 10; round++) {
		const installed = round % 2 === 0;
		const t0 = performance.now();
		await area(installed);
		for (const space of spaces) {
			// Held by a person present there: `present` gives `makes`.
			await until(space.makes!, (makes) => mayMake(makes, BenchArea) === installed, context);
		}
		flips.push(performance.now() - t0);
	}
	release.resolve();
	await Promise.all(roots);
	store.release();
	return {
		newSessionCommitMs: commits,
		newBareSessionCommitMs: bares,
		archiveHolders: spaces.length,
		archiveCommitMs: archiveCommits,
		archiveLastMs: archiveLasts,
		archiveAttempts,
		archivedOf2000ColdMs: archivedOfColdMs,
		archivedOf2000WarmMs: warm,
		...perDepth,
		workspaceKindFlipLastMs: flips,
		workspaceKindFlipAsked: (counted("things.world.asks") - asked) / 10,
		workspaceKindFlipAttempts: (counted("chord.objects.attempts") - flipAttempts) / 10,
	};
}
