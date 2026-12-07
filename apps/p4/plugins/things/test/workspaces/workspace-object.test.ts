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
	until,
} from "@earendil-works/p4/v1";
import { collected, eventually, within } from "../../../../test/until.ts";
import { Gives, ThingsStore } from "../../contract.server.ts";
import { type Party, partyKey, type Source } from "../../contract.ts";
import { defineThing } from "../../kinds/kind.ts";
import { thingServer, workspaceServer } from "../../kinds/serving/thing-server.ts";
import { TickWrites } from "../../store/writes/ticks.ts";
import { defineWorkspace, Workspace, type WorkspaceInfo } from "../../workspaces/workspace.ts";
import { World as TheWorld } from "../../world/world.ts";
import { refused } from "../kinds/kind-server.ts";
import { Board, Defaults, HOOKS } from "../kinds/kinds.ts";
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
const _EXTRA_PLUGIN = "p4-test-extra";

/** `Extra`'s plugin's server facet. */
const _extraFacetOf = (installed: boolean, withMaking = false) =>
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

describe("who is let in", () => {
	it("lets in everyone present with zero workspace ticks (`present` only), showing `info`; its parent an id", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", team);
		const leo = await person("Leo", nycode);
		await holding(ada.principal, team, async (ref) => {
			// `present` and the member it gives, `makes`: no workspace tick.
			assert.deepEqual([...ref.granted].sort(), ["makes", "present"]);
			// Ada is present in Team only: Nycode, above her (inert for her), named by its id.
			const { touchedAt, ...info } = shown(ref.info.value);
			assert.ok(touchedAt > 0);
			assert.deepEqual(info, {
				present: true,
				id: team,
				name: "Team",
				kind: "things.plain",
				parent: nycode,
				view: null,
				showsThings: true,
				showsPeople: true,
				attention: "none",
				summary: null,
			});
			assert.equal(ref.linkThing, undefined);
		});
		await holding(leo.principal, team, async (ref) => {
			assert.deepEqual(ref.info.value.parent, nycode);
		});
		await holding(leo.principal, nycode, async (ref) => assert.equal(ref.info.value.parent, null));
		const dana = {
			kind: "person",
			id: await store.createPerson({ name: "Dana", madeBy: BY }, context),
			name: "Dana",
		} as const;
		await refused(
			holding(dana, team, async () => null),
			"forbidden",
			"notGiven",
		);
	});

	it("grants each workspace tick's methods, live on the same hold", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", team);
		await holding(ada.principal, team, async (ref, ctx) => {
			await give(team, ada.party, ["link", "hide", "rename"]);
			await until(ref.state, () => ref.setView !== undefined, within("the ticks", ctx));
			assert.deepEqual(
				[ref.linkThing, ref.unlinkThing, ref.hideThing, ref.setShowsThings, ref.renameThing].every(
					(m) => m !== undefined,
				),
				true,
			);
			await give(team, ada.party, ["hide"], false);
			await until(ref.state, () => ref.hideThing === undefined, within("Hide withheld", ctx));
			assert.ok(ref.linkThing !== undefined && ref.setShowsThings === undefined);
		});
	});

	it("gives workspace ticks and Make ticks where they are written only: they never come down (item 88)", async () => {
		const team = await plain(nycode, "Team");
		const sub = await plain(team, "Sub");
		const ada = await person("Ada", team);
		await give(team, ada.party, ["link", "@make:*"]);
		await holding(ada.principal, team, async (ref, ctx) => {
			await until(ref.state, () => ref.makeThing !== undefined && ref.linkThing !== undefined, within("Team", ctx));
		});
		await holding(ada.principal, sub, async (ref) => {
			assert.equal(ref.info.value.name, "Sub");
			assert.deepEqual(ref.makes!.value, []);
			assert.ok(ref.makeThing === undefined && ref.linkThing === undefined);
		});
	});
});

describe("a workspace's own answer", () => {
	it("counts only the rows written on the workspace itself, never a thing's linked there (one read brings both)", async () => {
		// A kind with a tick named as a workspace tick: its rows on a thing in Team are the thing's, not Team's.
		const Renamer = defineThing("test.renamer", {
			version: 1,
			makers: "anyone",
			ticks: { rename: { label: { namespace: "test", key: "rename", params: [] } } },
		});
		await w.close(context);
		w = await world(context, [
			{ name: "test-renamer", facet: defineFacet((host) => thingServer(host, Renamer, { implement: () => ({}) })) },
		]);
		store = await w.host.get(ThingsStore, {}, context);
		nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", team);
		const caller = `person:${ada.party.kind === "person" ? ada.party.person : ""}`;
		const own = async () => (await store.answerOf({ workspace: team, thing: team, caller }, context))!.ticks;
		const before = await own();
		const named = await store.make({ kind: Renamer.name, name: "n", workspace: team, input: {}, by: BY }, context);
		await store.setTicks(
			{ source: BY, ticks: [{ workspace: team, thing: named, party: ada.party, tick: "rename", gives: true }] },
			context,
		);
		assert.deepEqual((await store.answerOf({ workspace: team, thing: named, caller }, context))?.ticks, ["rename"]);
		assert.deepEqual(await own(), before);
		assert.ok(!before.includes("rename"));
	});
});

describe("linking", () => {
	it("checks both ends: Link here, and Link where the thing comes from above with the caller let in there", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", nycode);
		const thing = await store.make({ kind: Board.name, name: "Plan", workspace: nycode, input: {}, by: BY }, context);
		await give(team, ada.party, ["link"]);
		await holding(ada.principal, team, async (ref, ctx) => {
			// No Link in Nycode, where the plan comes from.
			await refused(ref.linkThing!({ thing }, ctx), "invalid", "mayNotLink");
			await give(nycode, ada.party, ["link"]);
			await ref.linkThing!({ thing }, ctx);
		});
		assert.ok(w.rows("links").some((row) => row.workspace === team && row.thing === thing));
	});

	it("refuses a thing available from above when the caller's Link is only where it is linked in a sibling", async () => {
		const team = await plain(nycode, "Team");
		const club = await plain(nycode, "Club");
		const ada = await person("Ada", nycode);
		await give(team, ada.party, ["link"]);
		await give(club, ada.party, ["link"]);
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: nycode, input: {}, by: BY }, context);
		await store.link({ workspace: club, thing: plan }, context);
		await holding(ada.principal, team, async (ref, ctx) => {
			// It comes to Team from Nycode, where Ada has no Link; her Link in Club, a sibling, counts for nothing
			// (decision 178).
			await refused(ref.linkThing!({ thing: plan }, ctx), "invalid", "mayNotLink");
		});
	});

	it("refuses a thing whose Link the caller has only where it passes through above, not where it is linked", async () => {
		const team = await plain(nycode, "Team");
		const inner = await plain(team, "Inner");
		const ada = await person("Ada", nycode);
		await give(team, ada.party, ["link"]);
		await give(inner, ada.party, ["link"]);
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: nycode, input: {}, by: BY }, context);
		await holding(ada.principal, inner, async (ref, ctx) => {
			// The plan is linked in Nycode, where Ada has no Link; it only comes down through Team.
			await refused(ref.linkThing!({ thing: plan }, ctx), "invalid", "mayNotLink");
		});
	});

	it("refuses a thing hidden between where it comes from and here, and one from a sibling (not from above)", async () => {
		const team = await plain(nycode, "Team");
		const inner = await plain(team, "Inner");
		const club = await plain(nycode, "Club");
		const ada = await person("Ada", nycode);
		for (const at of [nycode, inner, club]) await give(at, ada.party, ["link"]);
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: nycode, input: {}, by: BY }, context);
		const sketch = await store.make(
			{ kind: Board.name, name: "Sketch", workspace: club, input: {}, by: BY },
			context,
		);
		await store.setSwitch({ workspace: team, item: { kind: "thing", thing: plan }, shown: false }, context);
		await holding(ada.principal, inner, async (ref, ctx) => {
			await refused(ref.linkThing!({ thing: plan }, ctx), "invalid", "mayNotLink");
			await refused(ref.linkThing!({ thing: sketch }, ctx), "invalid", "mayNotLink");
		});
	});
});

describe("what linking costs", () => {
	it("reads, for its check, the link of each workspace above only, not the thing's links elsewhere (cost audit)", async (t) => {
		// A plan made in Nycode and linked in 60 other workspaces; Ada, with Link in Nycode and Team, links it into Team.
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", nycode);
		await give(nycode, ada.party, ["link"]);
		await give(team, ada.party, ["link"]);
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: nycode, input: {}, by: BY }, context);
		for (let i = 0; i < 60; i++)
			await store.link({ workspace: await plain(nycode, `elsewhere ${i}`), thing: plan }, context);
		// The check runs in the link's commit step over the store's links cache (its step view reads the cache's own
		// indexes): every read of where the plan is linked, counted there, from the hold's attach on.
		let everyLink = 0;
		let counting = false;
		const attach = TheWorld.prototype.attach;
		t.mock.method(TheWorld.prototype, "attach", function (this: TheWorld, ...args: Parameters<typeof attach>) {
			if (!counting) {
				counting = true;
				const index = this.c.links.index.bind(this.c.links);
				t.mock.method(this.c.links, "index", (name: "here" | "byThing") => {
					if (name === "byThing") everyLink++;
					return index(name);
				});
			}
			return attach.apply(this, args);
		});
		await holding(ada.principal, team, async (ref, ctx) => {
			await until(ref.state, () => ref.linkThing !== undefined, within("Link in Team", ctx));
			await ref.linkThing!({ thing: plan }, ctx);
			// Nycode's link of the plan by key: none of the 61 links read as a set.
			assert.equal(everyLink, 0);
		});
	});
});

describe("unlinking, hiding, renaming", () => {
	it("unlinks a link (the last deletes the thing); removes a workspace right below by `removeWorkspace`", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", nycode);
		await give(nycode, ada.party, ["link", "hide", "rename"]);
		const thing = await store.make({ kind: Board.name, name: "Plan", workspace: nycode, input: {}, by: BY }, context);
		await holding(ada.principal, nycode, async (ref, ctx) => {
			await ref.unlinkThing!({ thing }, ctx);
			assert.deepEqual((await store.things.one.page({ thing }, 1, context)).items, []);
			await refused(ref.removeWorkspace!({ workspace: thing }, ctx), "invalid", "notWorkspaceBelow");
			await ref.removeWorkspace!({ workspace: team }, ctx);
			await refused(ref.unlinkThing!({ thing: "nowhere" }, ctx), "invalid", "notLinkedHere");
		});
		await eventually(
			async () => (await store.workspaces.one.page({ workspace: team }, 1, context)).items.length,
			(count) => count === 0,
		);
	});

	it("hides only what comes from above; renames and sets the view of a thing linked here, and of a live workspace right below by its own methods", async () => {
		const team = await plain(nycode, "Team");
		const inner = await plain(team, "Inner");
		const ada = await person("Ada", nycode);
		await give(team, ada.party, ["hide", "rename"]);
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: nycode, input: {}, by: BY }, context);
		const own = await store.make({ kind: Board.name, name: "Own", workspace: team, input: {}, by: BY }, context);
		await holding(ada.principal, team, async (ref, ctx) => {
			await ref.hideThing!({ thing: plan, shown: false }, ctx);
			await refused(ref.hideThing!({ thing: own, shown: false }, ctx), "invalid", "fromAboveOnly");
			await ref.setShowsThings!({ shown: false }, ctx);
			await ref.renameThing!({ thing: own, name: "Mine" }, ctx);
			await ref.renameWorkspace!({ workspace: inner, name: "Inside" }, ctx);
			await ref.setView!({ thing: own, view: "test.board.full" }, ctx);
			await refused(ref.renameThing!({ thing: plan, name: "x" }, ctx), "invalid", "notLinkedHere");
			await refused(ref.setView!({ thing: plan, view: "" }, ctx), "invalid", "notLinkedHere");
			// A workspace's own methods take a live workspace right below only: not a thing, not one deeper.
			await refused(ref.renameWorkspace!({ workspace: own, name: "x" }, ctx), "invalid", "notWorkspaceBelow");
			await refused(ref.renameWorkspace!({ workspace: team, name: "x" }, ctx), "invalid", "notWorkspaceBelow");
			await refused(ref.setWorkspaceView!({ workspace: own, view: "" }, ctx), "invalid", "notWorkspaceBelow");
		});
		const names = Object.fromEntries(w.rows("things").map((row) => [String(row.thing), [row.name, row.view]]));
		// A workspace's name is its line's (a workspace is no thing).
		const lines = Object.fromEntries(w.rows("workspaces").map((row) => [String(row.workspace), row.name]));
		assert.deepEqual([names[own], lines[inner]], [["Mine", "test.board.full"], "Inside"]);
		const [line] = (await store.workspaces.one.page({ workspace: team }, 1, context)).items;
		assert.equal(line?.showsThings, false);
	});

	it("Opens with: a workspace's view, set on its parent, reaches its holders' `info.view`; `\"\"` clears it to null", async () => {
		const team = await plain(nycode, "Team");
		const inner = await plain(team, "Inner");
		const ada = await person("Ada", team);
		await give(team, ada.party, ["rename"]);
		await holding(ada.principal, inner, async (held, ctx) => {
			assert.equal(shown(held.info.value).view, null, "none at first");
			await holding(ada.principal, team, async (parent, inside) => {
				await parent.setWorkspaceView!({ workspace: inner, view: "test.area.full" }, inside);
			});
			await until(held.info, (info) => shown(info).view === "test.area.full", within("the view", ctx));
			await holding(ada.principal, team, async (parent, inside) => {
				await parent.setWorkspaceView!({ workspace: inner, view: "" }, inside);
			});
			await until(held.info, (info) => shown(info).view === null, within("cleared", ctx));
		});
	});

	it("refuses renaming or setting the view of an archived workspace right below, as for none (archived is unreadable)", async () => {
		const team = await plain(nycode, "Team");
		const kids = await plain(team, "Kids");
		const ada = await person("Ada", nycode);
		await give(team, ada.party, ["rename", "link"]);
		await store.setArchived({ parent: team, thing: kids, archived: true }, context);
		await holding(ada.principal, team, async (ref, ctx) => {
			await refused(ref.renameWorkspace!({ workspace: kids, name: "x" }, ctx), "invalid", "notWorkspaceBelow");
			await refused(ref.setWorkspaceView!({ workspace: kids, view: "" }, ctx), "invalid", "notWorkspaceBelow");
		});
		assert.deepEqual(
			w
				.rows("workspaces")
				.filter((row) => row.workspace === kids)
				.map((row) => row.name),
			["Kids"],
		);
	});

	// Astra, round 9: the same refusal for an id of no workspace, so the two can't be told apart.
	it("refuses renaming or setting the view of no workspace with the same refusal as an archived one", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", nycode);
		await give(team, ada.party, ["rename"]);
		await holding(ada.principal, team, async (ref, ctx) => {
			await refused(ref.renameWorkspace!({ workspace: "absent", name: "x" }, ctx), "invalid", "notWorkspaceBelow");
			await refused(ref.setWorkspaceView!({ workspace: "absent", view: "" }, ctx), "invalid", "notWorkspaceBelow");
		});
	});

	it("a rename of the workspace reaches its holders' `info`", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", team);
		await holding(ada.principal, team, async (ref, ctx) => {
			await store.rename({ thing: team, name: "Team B" }, context);
			await until(ref.info, (info) => info.name === "Team B", within("the new name", ctx));
		});
	});
});

describe("admission's decisions", () => {
	it("an answer's decision goes with the answer", async () => {
		const team = await plain(nycode, "Team");
		const ada = await person("Ada", team);
		const caller = `person:${ada.party.kind === "person" ? ada.party.person : ""}`;
		const gone = await holding(ada.principal, team, async (ref, ctx) => {
			const gives = await w.host.get(Gives, { workspace: team, caller }, context);
			const answer = new WeakRef(gives.answers.value[team]!);
			gives.release();
			// A new answer on Team's own thing replaces it: the old one, and its decision, are no one's any more.
			await give(team, ada.party, ["hide"]);
			await until(ref.state, () => ref.hideThing !== undefined, within("Hide", ctx));
			return answer;
		});
		assert.ok(await collected([gone]));
	});
});

describe("the people calls (Manage people)", () => {
	it("records what a person does for others by hand as `manual`, which removing them can't reach (Mario)", async () => {
		const family = await plain(nycode, "Family");
		const school = await plain(nycode, "School");
		const wife = await person("Wife", family);
		// The kid shares School with her: the picker offers them to her.
		const kid = await person("Kid", school);
		await store.putParty({ workspace: school, party: wife.party, source: BY }, context);
		await give(family, wife.party, ["managePeople"]);
		await holding(wife.principal, family, async (ref, ctx) => {
			await until(ref.state, () => ref.putIn !== undefined, within("Manage people", ctx));
			await ref.putIn!({ party: kid.party }, ctx);
			const group = await ref.makeGroup!({ name: "Kids" }, ctx);
			const rows = (await store.workspaceMembers.here.page({ workspace: family }, 10, context)).items;
			const kidKey = partyKey(kid.party);
			assert.deepEqual(rows.find(({ party }) => partyKey(party) === kidKey)?.source, { kind: "manual" });
			assert.deepEqual(rows.find(({ party }) => party.kind === "group" && party.group === group)?.source, {
				kind: "manual",
			});
		});
	});

	it("put in, take out, hide and the default for people; a group made here is managed here and put in here", async () => {
		const family = await plain(nycode, "Family");
		const club = await plain(nycode, "Club");
		const ann = await person("Ann", family);
		const leo = await person("Leo", club);
		await person("Kim", club);
		await give(club, ann.party, ["managePeople"]);
		await store.putParty({ workspace: club, party: ann.party, source: BY }, context);
		await holding(ann.principal, family, async (ref, ctx) => {
			assert.equal(ref.putIn, undefined);
			await give(family, ann.party, ["managePeople"]);
			await until(ref.state, () => ref.putIn !== undefined, within("Manage people", ctx));
			// Leo is offered to Ann: present in Club, where she is present too (whom the picker offers: picker.test.ts).
			await ref.putIn!({ party: leo.party }, ctx);
			await ref.takeOut!({ party: leo.party }, ctx);
			await ref.setShowsPeople!({ shown: false }, ctx);
			const group = await ref.makeGroup!({ name: "Kids" }, ctx);
			const [row] = (await store.groups.one.page({ group }, 1, context)).items;
			assert.deepEqual(row?.managedBy, { kind: "workspace", workspace: family });
			assert.ok(
				(await store.workspaceMembers.here.page({ workspace: family }, 10, context)).items.some(
					({ party }) => party.kind === "group" && party.group === group,
				),
			);
		});
		const inner = await plain(family, "Inner");
		await give(inner, ann.party, ["managePeople"]);
		await holding(ann.principal, inner, async (ref, ctx) => {
			await ref.hideParty!({ party: ann.party, shown: true }, ctx);
		});
		const [line] = (await store.workspaces.one.page({ workspace: family }, 1, context)).items;
		assert.equal(line?.showsPeople, false);
	});
});

describe("setting a cell (`setTick`, Manage ticks)", () => {
	it("is given by Manage ticks only, and writes the cell's manual row on a thing here, from above or the workspace", async () => {
		const family = await plain(nycode, "Family");
		const shop = await plain(family, "Weekly shop");
		const anna = await person("Anna", family);
		const leo = await person("Leo", family);
		const groceries = await store.make(
			{ kind: Board.name, name: "Groceries", workspace: family, input: {}, by: BY },
			context,
		);
		await holding(anna.principal, family, async (ref) => {
			assert.equal(ref.setTick, undefined, "no Manage ticks: no setTick");
		});
		await give(family, anna.party, ["manageTicks"]);
		await give(shop, anna.party, ["manageTicks"]);
		await holding(anna.principal, family, async (ref, ctx) => {
			await until(ref.state, () => ref.setTick !== undefined, within("Manage ticks", ctx));
			await ref.setTick!({ thing: groceries, party: leo.party, tick: "draw", value: "withheld" }, ctx);
			await ref.setTick!({ thing: family, party: leo.party, tick: "link", value: "given" }, ctx);
		});
		await holding(anna.principal, shop, async (ref, ctx) => {
			await until(ref.state, () => ref.setTick !== undefined, within("Manage ticks below", ctx));
			await assert.rejects(
				ref.setTick!({ thing: groceries, party: leo.party, tick: "draw", value: "given" }, ctx),
				/not linked in/,
				"below the link only withholding",
			);
			await ref.setTick!({ thing: groceries, party: { kind: "agents" }, tick: "draw", value: "withheld" }, ctx);
		});
		const manual = w.rows("ticks").filter((row) => row.sourceKey === "manual");
		assert.deepEqual(
			manual.map((row) => `${row.workspace === family ? "family" : "shop"}:${row.tick}:${row.gives}`).sort(),
			["family:draw:0", "family:link:1", "shop:draw:0"],
		);
		await holding(anna.principal, family, async (ref, ctx) => {
			await until(ref.state, () => ref.setTick !== undefined, within("Manage ticks", ctx));
			await ref.setTick!({ thing: groceries, party: leo.party, tick: "draw", value: "none" }, ctx);
		});
		assert.equal(w.rows("ticks").filter((row) => row.sourceKey === "manual").length, 2);
	});

	it("refuses a thing that is not here (hidden here, or linked elsewhere only), checked in the write's operation", async () => {
		const family = await plain(nycode, "Family");
		const shop = await plain(family, "Weekly shop");
		const club = await plain(nycode, "Club");
		const anna = await person("Anna", shop);
		const groceries = await store.make(
			{ kind: Board.name, name: "Groceries", workspace: family, input: {}, by: BY },
			context,
		);
		const elsewhere = await store.make(
			{ kind: Board.name, name: "Club board", workspace: club, input: {}, by: BY },
			context,
		);
		await store.setSwitch({ workspace: shop, item: { kind: "thing", thing: groceries }, shown: false }, context);
		await give(shop, anna.party, ["manageTicks"]);
		await holding(anna.principal, shop, async (ref, ctx) => {
			await until(ref.state, () => ref.setTick !== undefined, within("Manage ticks", ctx));
			for (const thing of [groceries, elsewhere]) {
				await assert.rejects(
					ref.setTick!({ thing, party: anna.party, tick: "draw", value: "withheld" }, ctx),
					/not available in/,
				);
			}
		});
		assert.equal(w.rows("ticks").filter((row) => row.sourceKey === "manual").length, 0);
	});
});

describe("moving a thing (`moveThing`, one commit)", () => {
	/** Team and Club under Nycode, the plan linked in Team, Ada present in Nycode with Link in both. */
	async function moving() {
		const team = await plain(nycode, "Team");
		const club = await plain(nycode, "Club");
		const ada = await person("Ada", nycode);
		await give(team, ada.party, ["link"]);
		await give(club, ada.party, ["link"]);
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: team, input: {}, by: BY }, context);
		await store.setTicks(
			{ source: BY, ticks: [{ workspace: team, thing: plan, party: ada.party, tick: "draw", gives: true }] },
			context,
		);
		return { team, club, ada, plan };
	}

	it("moves the link and its tick rows' place: the link at `from` goes with its rows, the defaults come here, no `deleted`", async () => {
		const { team, club, ada, plan } = await moving();
		HOOKS.length = 0;
		await holding(ada.principal, club, (ref, ctx) => ref.moveThing!({ thing: plan, from: team }, ctx));
		const links = w.rows("links").filter((row) => row.thing === plan);
		assert.deepEqual(
			links.map((row) => row.workspace),
			[club],
		);
		const ticks = w.rows("ticks").filter((row) => row.thing === plan);
		assert.ok(ticks.every((row) => row.workspace === club) && ticks.length > 0);
		assert.equal((await store.things.one.page({ thing: plan }, 1, context)).items[0]?.linkCount, 1);
		assert.deepEqual(HOOKS, []);
	});

	it("writes the kind's default ticks here but those `without` names, and nothing else", async () => {
		const { team, club, ada, plan } = await moving();
		await holding(ada.principal, club, (ref, ctx) =>
			ref.moveThing!({ thing: plan, from: team, without: { agents: "all" } }, ctx),
		);
		assert.deepEqual(
			w
				.rows("ticks")
				.filter((row) => row.thing === plan)
				.map((row) => `${row.workspace === club ? "club" : "elsewhere"} ${row.party} ${row.tick}`),
			[`club ${JSON.stringify({ kind: "everyone" })} read`],
		);
	});

	it("checks each end in the commit: Link here, Link at `from`, let in at `from`, not linked here, no workspace", async () => {
		const { team, club, ada, plan } = await moving();
		await holding(ada.principal, club, async (ref, ctx) => {
			await give(team, ada.party, ["link"], false);
			await refused(ref.moveThing!({ thing: plan, from: team }, ctx), "invalid", "mayNotMove");
			await give(team, ada.party, ["link"]);
			// Not let in on the plan at Team: every tick on it withheld from Ada there.
			await store.setTicks(
				{
					source: BY,
					ticks: ["read", "draw"].map((tick) => ({
						workspace: team,
						thing: plan,
						party: ada.party,
						tick,
						gives: false,
					})),
				},
				context,
			);
			await refused(ref.moveThing!({ thing: plan, from: team }, ctx), "invalid", "mayNotMove");
			await store.setTicks(
				{
					source: BY,
					ticks: ["read", "draw"].map((tick) => ({ workspace: team, thing: plan, party: ada.party, tick })),
				},
				context,
			);
			await store.link({ workspace: club, thing: plan }, context);
			await refused(ref.moveThing!({ thing: plan, from: team }, ctx), "invalid");
		});
		// Link lost here: the method goes with it.
		await holding(ada.principal, club, async (ref, ctx) => {
			await give(club, ada.party, ["link"], false);
			await until(ref.state, () => ref.moveThing === undefined, within("Link withheld", ctx));
		});
	});

	it("refuses a thing hidden on its way down from `from`, and a second nearest-stacking thing here", async () => {
		const team = await plain(nycode, "Team");
		const inner = await plain(team, "Inner");
		const ada = await person("Ada", nycode);
		for (const at of [nycode, inner]) await give(at, ada.party, ["link"]);
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: nycode, input: {}, by: BY }, context);
		await store.setSwitch({ workspace: team, item: { kind: "thing", thing: plan }, shown: false }, context);
		// One in a sibling (a sideways move: no way down to hide it on), one here already.
		const club = await plain(nycode, "Club");
		await give(club, ada.party, ["link"]);
		const defaults = [
			await store.make({ kind: Defaults.name, name: "d", workspace: club, input: {}, by: BY }, context),
			await store.make({ kind: Defaults.name, name: "d", workspace: inner, input: {}, by: BY }, context),
		];
		await holding(ada.principal, inner, async (ref, ctx) => {
			await refused(ref.moveThing!({ thing: plan, from: nycode }, ctx), "invalid", "mayNotMove");
			await refused(ref.moveThing!({ thing: defaults[0]!, from: club }, ctx), "invalid", "oneHere");
		});
		assert.deepEqual(
			w
				.rows("links")
				.filter((row) => row.thing === plan)
				.map((row) => row.workspace),
			[nycode],
		);
	});

	it("is atomic: a failure between its two writes leaves the thing where it was", async (t) => {
		const { team, club, ada, plan } = await moving();
		const failing = t.mock.method(TickWrites.prototype, "defaults", () => {
			throw new Error("the defaults could not be written");
		});
		await holding(ada.principal, club, async (ref, ctx) => {
			await assert.rejects(ref.moveThing!({ thing: plan, from: team }, ctx));
		});
		failing.mock.restore();
		assert.deepEqual(
			w
				.rows("links")
				.filter((row) => row.thing === plan)
				.map((row) => row.workspace),
			[team],
		);
		assert.ok(w.rows("ticks").some((row) => row.thing === plan && row.workspace === team));
	});
});

describe("unlinking with what the person confirmed (`expect`)", () => {
	it("answers removed or deleted; Remove on what became the last link is refused, Delete with another link removes", async () => {
		const team = await plain(nycode, "Team");
		const club = await plain(nycode, "Club");
		const ada = await person("Ada", nycode);
		for (const at of [nycode, team, club]) await give(at, ada.party, ["link"]);
		const plan = await store.make({ kind: Board.name, name: "Plan", workspace: team, input: {}, by: BY }, context);
		await store.link({ workspace: club, thing: plan }, context);
		await holding(ada.principal, team, async (ref, ctx) => {
			// Remove was confirmed while Club still linked it; Club's link goes meanwhile.
			await store.unlink({ workspace: club, thing: plan }, context);
			await refused(ref.unlinkThing!({ thing: plan, expect: "remove" }, ctx), "invalid", "lastLink");
			await store.link({ workspace: club, thing: plan }, context);
			// Delete was confirmed; a link appeared meanwhile: only this one goes.
			assert.deepEqual(await ref.unlinkThing!({ thing: plan, expect: "delete" }, ctx), { kind: "removed" });
		});
		await holding(ada.principal, club, async (ref, ctx) => {
			assert.deepEqual(await ref.unlinkThing!({ thing: plan }, ctx), { kind: "deleted" });
		});
	});
});
