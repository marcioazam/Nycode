// The `Workspace` object (`workspace-object.ts`, target §8, §14): everyone present is let in with zero workspace ticks
// (`present` only) and sees `info` (its name, workspace kind, parent's id and its row's facts), `makes` and `children`
// (the level whole and live, followed only while watched; Nycode's for `""`); one on a path to where they are present is
// held inert (`info` without facts, children toward their presence, no `makes`, no method), denied in the commit that
// takes that path away; anyone else is denied as for a missing workspace; each workspace tick gives its methods (Link:
// `linkThing`/`unlinkThing`; Hide: `hideThing`/`setShowsThings`; Rename: `renameThing`/`setView`,
// `renameWorkspace`/`setWorkspaceView`), live; `linkThing` checks both ends (Link here, and Link where the thing comes
// from above with the caller let in on it there) and refuses a thing hidden between; `unlinkThing` takes a link (its
// last deletes the thing), `removeWorkspace` a workspace right below; `hideThing` hides only what comes from above;
// `renameThing` and `setView` only what is linked here, `renameWorkspace` and `setWorkspaceView` a live workspace right
// below, and a rename reaches the holder's `info`. Workspace and Make ticks never come down. `moveThing` is one commit
// checked at both ends (Link, let in at `from`, not hidden on the way down, not linked here, one nearest-stacking
// thing), its defaults but `without`, atomic; `unlinkThing`'s `expect` is compared in the commit; `archiveWorkspace`
// (the parent's Link) archives a workspace right below or restores one through the nearest live workspace above, races
// and repeats included, waits for a make's `made`, and makes it and what is below unreadable until restored (holders
// denied, let in again); `Things.archivedOf` by key; `info` shows the switches; `makes` is computed again only when its rows, the caller's parties or the catalog changed, and a member's
// registration asks the views only when it changes what they read.

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	defineFacet,
	obj,
	type P4Principal,
	type Reference,
	ticksOf,
	until,
} from "@earendil-works/p4/v1";
import { eventually, within } from "../../../../test/until.ts";
import { KindHooks, Things, ThingsStore } from "../../contract.server.ts";
import type { Party, Source } from "../../contract.ts";
import { MAKE_ANY, makeTick, mayMake } from "../../kinds/make/makes.ts";
import { workspaceServer } from "../../kinds/serving/thing-server.ts";
import { TreeWrites } from "../../store/tree.ts";
import { defineWorkspace, Workspace, type WorkspaceInfo } from "../../workspaces/workspace.ts";
import { refused } from "../kinds/kind-server.ts";
import { Board, MADE, Seeded, SPACES_PLUGIN, spacesFacet, spacesFacetOf, TestSession } from "../kinds/kinds.ts";
import { type World, world, worldWithEngine } from "../world/world.ts";

const BY: Source = { kind: "plugin", plugin: "test" };

let w: World;
let store: Reference<typeof ThingsStore>;
let nycode: string;

beforeEach(async () => {
	({ w } = await worldWithEngine(context));
	store = await w.host.get(ThingsStore, {}, context);
	nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
});

afterEach(() => w.close(context));

/** A workspace kind a plugin of its own registers: nothing else (no thing kind). */
const Extra = defineWorkspace("test.extra", { leaf: false, makers: "anyone", input: obj({}) });

/**
 * The plugin that installs `Extra` (or, `installed: false`, nothing: as after its removal); `withMaking` gives `Extra` a
 * `making` hook (a new registration whose data, what the make catalog reads, stays the same).
 */
const EXTRA_PLUGIN = "p4-test-extra";

/** `Extra`'s plugin's server facet. */
const extraFacetOf = (installed: boolean, withMaking = false) =>
	defineFacet((host) => {
		if (!installed) return;
		workspaceServer(host, Extra, withMaking ? { making: async () => {} } : {});
	});

/** A plain workspace under `parent`. */
const plain = (parent: string, name: string) =>
	store.makeWorkspace({ kind: "things.plain", workspace: parent, name, input: {}, by: BY }, context);

/** A person put into `workspace`; their principal and party. */
async function person(name: string, workspace: string): Promise<{ principal: P4Principal; party: Party }> {
	const id = await store.createPerson({ name, madeBy: BY }, context);
	const party: Party = { kind: "person", person: id };
	await store.putParty({ workspace, party, source: BY }, context);
	return { principal: { kind: "person", id, name }, party };
}

/** Gives `party` the workspace ticks `ticks` at `workspace` itself (item 88). */
const give = (workspace: string, party: Party, ticks: string[], gives = true) =>
	store.setTicks(
		{ source: BY, ticks: ticks.map((tick) => ({ workspace, thing: workspace, party, tick, gives })) },
		context,
	);

/** Runs `fn` as `principal` holding `workspace`'s `Workspace`. */
function holding<T>(
	principal: P4Principal,
	workspace: string,
	fn: (ref: Reference<typeof Workspace>, ctx: Ctx<P4Principal>) => Promise<T>,
): Promise<T> {
	return w.host.root(async (ctx) => fn(await ctx.get(Workspace, { workspace }, { readyTimeout: 500 }), ctx), context, {
		principal,
	});
}

/** A present holder's info (its facts, defaults and app): an inert one fails the test. */
function shown(info: WorkspaceInfo): Extract<WorkspaceInfo, { readonly present: true }> {
	assert.ok(info.present, "a present holder's info");
	return info;
}

describe("archiving a workspace right below (`archiveWorkspace`, Link in the parent)", () => {
	it("is given by the parent's Link only (no tick of its own), for people and agents alike, and the owner", async () => {
		assert.ok(
			ticksOf(Workspace)
				.find(({ name }) => name === "link")
				?.gives.includes("archiveWorkspace"),
		);
		assert.ok(!ticksOf(Workspace).some(({ name }) => name === "archive"));
		const team = await plain(nycode, "Team");
		const kids = await plain(team, "Kids");
		const ada = await person("Ada", team);
		await holding(ada.principal, team, async (ref, ctx) => {
			assert.equal(ref.archiveWorkspace, undefined);
			await give(team, ada.party, ["link"]);
			await until(ref.state, () => ref.archiveWorkspace !== undefined, within("Link", ctx));
			assert.deepEqual(await ref.archiveWorkspace!({ workspace: kids, archived: true }, ctx), { archived: true });
			// Archived again, nothing to do: its value stays.
			const at = (await store.workspaces.one.page({ workspace: kids }, 1, context)).items[0]!.archivedAt;
			assert.deepEqual(await ref.archiveWorkspace!({ workspace: kids, archived: true }, ctx), { archived: true });
			assert.equal((await store.workspaces.one.page({ workspace: kids }, 1, context)).items[0]!.archivedAt, at);
			await give(team, ada.party, ["link"], false);
			await until(ref.state, () => ref.archiveWorkspace === undefined, within("Link withheld", ctx));
		});
		// Checked again in the commit (Link withheld while a call was on its way): refused, nothing written.
		const caller = { kind: "person", person: ada.party.kind === "person" ? ada.party.person : "" } as const;
		await refused(store.setArchived({ parent: team, thing: kids, archived: false, caller }, context));
		assert.equal((await store.workspaces.one.page({ workspace: kids }, 1, context)).items[0]!.archivedAt > 0, true);
		const agent = { kind: "worker", session: "s1" } as const;
		await store.putParty({ workspace: team, party: { kind: "agent", session: "s1" }, source: BY }, context);
		await holding(agent, team, async (ref) => assert.equal(ref.archiveWorkspace, undefined));
		await give(team, { kind: "agent", session: "s1" }, ["link"]);
		await holding(agent, team, async (ref, ctx) => {
			assert.deepEqual(await ref.archiveWorkspace!({ workspace: kids, archived: false }, ctx), { archived: false });
			// Restored again, nothing to do.
			assert.deepEqual(await ref.archiveWorkspace!({ workspace: kids, archived: false }, ctx), { archived: false });
		});
		const owner = { kind: "person", id: (await store.machineOwner({}, context)).person, name: "Ann" } as const;
		await holding(owner, team, async (ref, ctx) => {
			assert.deepEqual(await ref.archiveWorkspace!({ workspace: kids, archived: true }, ctx), { archived: true });
		});
	});

	it("refuses what is no workspace right below: a thing linked here, a grandchild, an unknown id; and checks in the commit", async () => {
		const team = await plain(nycode, "Team");
		const kids = await plain(team, "Kids");
		const inner = await plain(kids, "Inner");
		const owner = { kind: "person", id: (await store.machineOwner({}, context)).person, name: "Ann" } as const;
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: team, input: {}, by: BY }, context);
		await holding(owner, team, async (ref, ctx) => {
			for (const thing of [plan, inner, "nowhere"]) {
				await refused(
					ref.archiveWorkspace!({ workspace: thing, archived: true }, ctx),
					"invalid",
					"notWorkspaceBelow",
				);
			}
			// Gone between the call and the commit (its removal and the archive race): refused, nothing written.
			const archiving = ref.archiveWorkspace!({ workspace: kids, archived: true }, ctx);
			const removing = store.removeWorkspace({ workspace: kids }, context);
			const settled = await Promise.allSettled([archiving, removing]);
			assert.equal(settled[1].status, "fulfilled");
		});
		// No method can name Nycode: it has no parent.
		await holding(owner, nycode, async (ref, ctx) => {
			await refused(
				ref.archiveWorkspace!({ workspace: nycode, archived: true }, ctx),
				"invalid",
				"notWorkspaceBelow",
			);
		});
	});

	it("restores only through the nearest live workspace above: a live one or an unknown id below is refused there", async () => {
		const team = await plain(nycode, "Team");
		const kids = await plain(team, "Kids");
		const inner = await plain(kids, "Inner");
		const club = await plain(nycode, "Club");
		const owner = { kind: "person", id: (await store.machineOwner({}, context)).person, name: "Ann" } as const;
		await store.setArchived({ parent: team, thing: kids, archived: true }, context);
		await holding(owner, nycode, async (ref, ctx) => {
			// Team is live between Nycode and Kids: Kids is restored through Team.
			await refused(
				ref.archiveWorkspace!({ workspace: kids, archived: false }, ctx),
				"invalid",
				"restoreFromNearest",
			);
			// A workspace that isn't below Nycode's archive (Club, live), or none: nothing of it to restore here.
			assert.deepEqual(await ref.archiveWorkspace!({ workspace: club, archived: false }, ctx), { archived: false });
			await refused(
				ref.archiveWorkspace!({ workspace: "nowhere", archived: false }, ctx),
				"invalid",
				"notWorkspaceBelow",
			);
		});
		await holding(owner, club, async (ref, ctx) => {
			// Inner is archived, but not below Club.
			await refused(
				ref.archiveWorkspace!({ workspace: inner, archived: false }, ctx),
				"invalid",
				"notWorkspaceBelow",
			);
		});
		await holding(owner, team, async (ref, ctx) => {
			// Inner, through Team, the nearest live one above it: Kids between comes back with it.
			assert.deepEqual(await ref.archiveWorkspace!({ workspace: inner, archived: false }, ctx), { archived: false });
		});
		const after = await (await w.host.get(Things, {}, context)).archivedOf({ workspaces: [kids, inner] }, context);
		assert.deepEqual(
			after.map(({ archived }) => archived),
			[false, false],
		);
	});

	it("races: a removal or an unlink before it refuses it, after it goes as usual; a make in the child is refused", async () => {
		const team = await plain(nycode, "Team");
		const owner = { kind: "person", id: (await store.machineOwner({}, context)).person, name: "Ann" } as const;
		await holding(owner, team, async (ref, ctx) => {
			for (const gone of ["removal", "removeWorkspace"]) {
				const kids = await plain(team, "Kids");
				if (gone === "removal") await store.removeWorkspace({ workspace: kids }, context);
				else await ref.removeWorkspace!({ workspace: kids }, ctx);
				await refused(
					ref.archiveWorkspace!({ workspace: kids, archived: true }, ctx),
					"invalid",
					"notWorkspaceBelow",
				);
				const later = await plain(team, "Later");
				await ref.archiveWorkspace!({ workspace: later, archived: true }, ctx);
				// An archived workspace right below is removed as a live one is.
				if (gone === "removal") await store.removeWorkspace({ workspace: later }, context);
				else await ref.removeWorkspace!({ workspace: later }, ctx);
				assert.ok(!w.rows("workspaces").some((row) => row.workspace === kids || row.workspace === later));
			}
			// A make in the child while it is archived: the make's commit finds no workspace there, nothing is made.
			const kids = await plain(team, "Kids");
			const gate = Promise.withResolvers<void>();
			MADE.gate = gate.promise;
			MADE.making.length = 0;
			const making = store.make({ kind: Seeded.name, name: "Seed", workspace: kids, input: {}, by: BY }, context);
			await eventually(
				() => MADE.making.length,
				(n) => n === 1,
			);
			await ref.archiveWorkspace!({ workspace: kids, archived: true }, ctx);
			gate.resolve();
			MADE.gate = undefined;
			await assert.rejects(making, /no workspace/);
			assert.ok(!w.rows("links").some((row) => row.workspace === kids));
		});
	});

	it("waits for a make in the subtree to run its `made`: refused until it has, then archived", async () => {
		const team = await plain(nycode, "Team");
		const kids = await plain(team, "Kids");
		const inner = await plain(kids, "Inner");
		const gate = Promise.withResolvers<void>();
		MADE.madeGate = gate.promise;
		const calls = MADE.calls;
		await store.make({ kind: Seeded.name, name: "Seed", workspace: inner, input: {}, by: BY }, context);
		await eventually(
			() => MADE.calls,
			(n) => n === calls + 1,
		);
		await refused(
			store.setArchived({ parent: team, thing: kids, archived: true }, context),
			"invalid",
			"stillMaking",
		);
		gate.resolve();
		MADE.madeGate = undefined;
		await until(store.madePending, (pending) => pending.length === 0, within("made", context));
		assert.deepEqual(await store.setArchived({ parent: team, thing: kids, archived: true }, context), {
			archived: true,
		});
	});

	it("waits for a `made` running in the subtree also when the thing it made is linked live elsewhere (Astra, round 8)", async () => {
		const team = await plain(nycode, "Team");
		const a = await plain(team, "A");
		const b = await plain(team, "B");
		const gate = Promise.withResolvers<void>();
		MADE.madeGate = gate.promise;
		const calls = MADE.calls;
		try {
			const shared = await store.make(
				{ kind: Seeded.name, name: "Shared", workspace: a, input: {}, by: BY },
				context,
			);
			await eventually(
				() => MADE.calls,
				(n) => n === calls + 1,
			);
			// Its link at B keeps the thing live; its hook still runs in A.
			await store.link({ workspace: b, thing: shared }, context);
			await refused(
				store.setArchived({ parent: team, thing: a, archived: true }, context),
				"invalid",
				"stillMaking",
			);
		} finally {
			gate.resolve();
			MADE.madeGate = undefined;
		}
		await until(store.madePending, (pending) => pending.length === 0, within("made", context));
		assert.deepEqual(await store.setArchived({ parent: team, thing: a, archived: true }, context), {
			archived: true,
		});
	});

	it("makes it unreadable until restored: holders at and below it, of the workspaces and their things, denied as if it were none; restored, the same holds let in again", async () => {
		const team = await plain(nycode, "Team");
		const kids = await plain(team, "Kids");
		const inner = await plain(kids, "Inner");
		const ada = await person("Ada", team);
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: inner, input: {}, by: BY }, context);
		await give(team, ada.party, ["link"]);
		await w.host.root(
			async (ctx) => {
				const below = await ctx.get(Workspace, { workspace: inner }, { readyTimeout: 500 });
				const board = await ctx.get(Board.contract, { workspace: inner, thing: plan }, { readyTimeout: 500 });
				const parent = await ctx.get(Workspace, { workspace: team }, { readyTimeout: 500 });
				await parent.archiveWorkspace!({ workspace: kids, archived: true }, ctx);
				// Told in the archive's commit: no workspace of anyone's any more.
				assert.deepEqual([below.state.value.kind, board.state.value.kind], ["failed", "failed"]);
				assert.equal(parent.state.value.kind, "live");
				await refused(
					holding(ada.principal, kids, async () => null),
					"forbidden",
					"notGiven",
				);
				await parent.archiveWorkspace!({ workspace: kids, archived: false }, ctx);
				await until(below.state, (state) => state.kind === "live", within("Inner let in again", ctx));
				await until(board.state, (state) => state.kind === "live", within("the board let in again", ctx));
				assert.equal(below.info.value.name, "Inner");
			},
			context,
			{ principal: ada.principal },
		);
	});

	it("`Things.archivedOf` reads by key: archived (its own line or taken with one above), live, and unknown ids left out", async () => {
		const team = await plain(nycode, "Team");
		const kids = await plain(team, "Kids");
		const inner = await plain(kids, "Inner");
		const club = await plain(nycode, "Club");
		await store.setArchived({ parent: team, thing: kids, archived: true }, context);
		const things = await w.host.get(Things, {}, context);
		const loads = w.count("things.world.computes");
		const answer = await things.archivedOf({ workspaces: [kids, inner, club, "nowhere"] }, context);
		assert.deepEqual(
			answer.sort((a, b) => (a.workspace < b.workspace ? -1 : 1)),
			[
				{ workspace: kids, archived: true },
				{ workspace: inner, archived: true },
				{ workspace: club, archived: false },
			].sort((a, b) => (a.workspace < b.workspace ? -1 : 1)),
		);
		// Never through the World.
		assert.equal(w.count("things.world.computes"), loads);
	});

	it("`Things.archivedOf` leaves out a workspace below a removed one (cut, not swept yet)", async (t) => {
		const team = await plain(nycode, "Team");
		const kids = await plain(team, "Kids");
		const inner = await plain(kids, "Inner");
		await store.setArchived({ parent: nycode, thing: team, archived: true }, context);
		const things = await w.host.get(Things, {}, context);
		const before = await things.archivedOf({ workspaces: [kids, inner] }, context);
		assert.deepEqual(
			before.map(({ workspace, archived }) => `${workspace === kids ? "kids" : "inner"} ${archived}`).sort(),
			["inner true", "kids true"],
		);
		// The removal's background sweep held (each clear refused, its job trying again later): the lines below Team's
		// cut line stay on disk.
		t.mock.method(console, "error", () => {});
		t.mock.method(TreeWrites.prototype, "clear", async () => {
			throw new Error("held");
		});
		await store.removeWorkspace({ workspace: team }, context);
		assert.ok(w.rows("workspaces").some((row) => row.workspace === inner));
		assert.deepEqual(await things.archivedOf({ workspaces: [kids, inner] }, context), []);
	});
});

describe("`info`'s defaults", () => {
	it("shows whether things and people from above show here, live as they are set", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", team);
		const session = await store.makeWorkspace(
			{ kind: TestSession.name, name: "S", workspace: team, input: {}, by: BY },
			context,
		);
		await holding(ada.principal, team, async (ref, ctx) => {
			assert.deepEqual([shown(ref.info.value).showsThings, shown(ref.info.value).showsPeople], [true, true]);
			await store.setDefaults({ workspace: team, showsThings: false, showsPeople: false }, context);
			await until(
				ref.info,
				(info) => !shown(info).showsThings && !shown(info).showsPeople,
				within("the defaults", ctx),
			);
		});
		// A workspace kind's `making` (here the session's) sets where things from above start.
		await store.putParty({ workspace: session, party: ada.party, source: BY }, context);
		await holding(ada.principal, session, async (ref) => assert.equal(shown(ref.info.value).showsThings, false));
	});
});

describe("`makes` in the index", () => {
	it("is computed again only when what it reads changed: its rows, the caller's parties, the catalog", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", team);
		await give(team, ada.party, [makeTick(Board)]);
		await holding(ada.principal, team, async (ref, ctx) => {
			await until(ref.makes!, (makes) => makes.length === 1, within("Make", ctx));
			const computed = w.count("things.world.makes");
			// Commits that ask Team's views but change neither its own rows nor Ada's parties: no new computation.
			for (const name of ["a", "b", "c"]) {
				await store.make({ kind: Board.name, name, workspace: team, input: {}, by: BY }, context);
			}
			await store.setTicks(
				{
					source: BY,
					ticks: [{ workspace: nycode, thing: nycode, party: { kind: "everyone" }, tick: "hide", gives: true }],
				},
				context,
			);
			assert.equal(w.count("things.world.makes"), computed);
			await give(team, ada.party, [makeTick(Seeded)]);
			await until(ref.makes!, (makes) => makes.length === 2, within("Make for two", ctx));
			assert.ok(w.count("things.world.makes") > computed);
		});
	});

	it("follows a workspace kind registered and removed, asking the views once each way", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", team);
		await give(team, ada.party, [MAKE_ANY]);
		await holding(ada.principal, team, async (ref, ctx) => {
			await until(ref.makes!, (makes) => mayMake(makes, TestSession), within("the session", ctx));
			await w.reload(SPACES_PLUGIN, context, spacesFacetOf({ session: false }));
			await until(ref.makes!, (makes) => !mayMake(makes, TestSession), within("removed", ctx));
			await w.reload(SPACES_PLUGIN, context, spacesFacet);
			await until(ref.makes!, (makes) => mayMake(makes, TestSession), within("back", ctx));
		});
	});

	it("asks the views once when a workspace kind's registration changes what they read, never when it changes nothing", async () => {
		await w.close(context);
		w = await world(context, [{ name: EXTRA_PLUGIN, facet: extraFacetOf(true) }]);
		store = await w.host.get(ThingsStore, {}, context);
		nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", team);
		await give(team, ada.party, [MAKE_ANY]);
		await holding(ada.principal, team, async (ref, ctx) => {
			await until(ref.makes!, (makes) => mayMake(makes, Extra), within("Extra", ctx));
			const asked = w.count("things.world.asks");
			// Reloaded with a new registration of `Extra` (a hook added), then removed: the reload's catalog says the same
			// (no view asked), the removal's not.
			const hooks = await w.host.registry(KindHooks, context);
			const before = hooks.value.get(Extra.name)?.value;
			await w.reload(EXTRA_PLUGIN, context, extraFacetOf(true, true));
			await until(hooks, (now) => now.get(Extra.name)?.value !== before, context);
			await w.reload(EXTRA_PLUGIN, context, extraFacetOf(false));
			await until(ref.makes!, (makes) => !mayMake(makes, Extra), within("removed", ctx));
			const once = w.count("things.world.asks") - asked;
			await w.reload(EXTRA_PLUGIN, context, extraFacetOf(true));
			await until(ref.makes!, (makes) => mayMake(makes, Extra), within("back", ctx));
			assert.ok(once > 0);
			assert.equal(w.count("things.world.asks") - asked, 2 * once);
		});
	});
});
