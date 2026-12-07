// The harness the two halves of the workspaces tests share: the world setup and the scenario helpers,
// exactly as the unsplit workspaces.test.ts held them (exported so both files keep their tests verbatim).

import {
	arr,
	type Ctx,
	BACKGROUND_CONTEXT as context,
	defineFacet,
	type JsonValue,
	local,
	type P3Principal,
	type PluginFacet,
	type Reference,
	str,
	type Watchable,
} from "@nycode/p3/v1";
import { Gives, ThingsStore } from "../../contract.server.ts";
import type { Party, Source } from "../../contract.ts";
import { thingsOfKind } from "../../kind/kind-server.ts";
import { Workspace } from "../../workspace/workspace.ts";
import { WorkspaceKind } from "../../workspace/workspaces.ts";
import { Board, SESSION, SPACES, TestSession } from "../kinds.ts";
import { type World, world } from "../world.ts";

export let w: World;
export let store: Reference<typeof ThingsStore>;
export let nycode: string;

/** The world of one test: a host with the things plugin, the test board and the workspace tests' kinds. */
export async function begin(): Promise<void> {
	w = await world(context, [SPACES, FOLLOWER]);
	store = await w.host.get(ThingsStore, {}, context);
	nycode = (await store.workspaces.children.page({ parent: "" }, 10, context)).items[0]!.workspace;
	SESSION.answer = undefined;
	SESSION.made.length = 0;
	SESSION.told.length = 0;
	SESSION.gone.length = 0;
	SESSION.goneFails = 0;
}

export function end(): Promise<void> {
	return w.close(context);
}

export const BY: Source = { kind: "plugin", plugin: "test" };

/** Server code following the boards available in a workspace (`thingsOfKind`). */
export const Follower = local("test.follower", {
	version: 1,
	params: { workspace: str() },
	members: { things: arr(str()) },
});
const FOLLOWER: PluginFacet<P3Principal> = {
	name: "test-follower",
	facet: defineFacet((host) =>
		host.serve(Follower, ({ workspace }, self) => ({ things: thingsOfKind(Board, workspace, self) })),
	),
};

export type Person = Extract<P3Principal, { kind: "person" }>;

/** A person principal. */
export async function person(name: string): Promise<Person> {
	return { kind: "person", id: await store.createPerson({ name, madeBy: BY }, context), name };
}

export const party = (who: Person): Party => ({ kind: "person", person: who.id });
export const source = (who: Person): Source => ({ kind: "person", person: who.id });

/** Puts `who` into `workspace`. */
export const put = (workspace: string, who: Person) =>
	store.putParty({ workspace, party: party(who), source: BY }, context);

/** Gives `who` `ticks` on workspace `workspace`'s own thing (written at itself, item 88). */
export const own = (workspace: string, who: Party, ticks: string[], gives = true) =>
	store.setGrants(
		{ source: BY, grants: ticks.map((tick) => ({ workspace, thing: workspace, party: who, tick, gives })) },
		context,
	);

/** A plain workspace under `parent`, made by `by`. */
export const space = (parent: string, name: string, by: Source = BY) =>
	store.createWorkspace({ kind: WorkspaceKind.name, name, parent, by }, context);

/** Runs `fn` as `principal`. */
export function as<T>(principal: P3Principal, fn: (ctx: Ctx<P3Principal>) => Promise<T>): Promise<T> {
	return w.host.root(fn, context, { principal });
}

/** `principal`'s `Workspace` of `workspace`, held for `fn`. */
export function holding<T>(
	principal: P3Principal,
	workspace: string,
	fn: (ref: Reference<typeof Workspace>, ctx: Ctx<P3Principal>) => Promise<T>,
): Promise<T> {
	return as(principal, async (ctx) => fn(await ctx.get(Workspace, { workspace }), ctx));
}

/** What `workspace` gives `caller` (a caller key) now. */
export async function answers(workspace: string, caller: string) {
	const gives = await w.host.get(Gives, { workspace, caller }, context);
	return gives.answers.value;
}

/** The workspace members `ref` has, of its grantable ones. */
export const granted = (ref: Reference<typeof Workspace>) =>
	(["make", "link", "unlink", "hide", "setShowsThings", "configure", "putParty", "setTick"] as const).filter(
		(name) => ref[name] !== undefined,
	);

/** The Family tree of the scenarios: Nycode, Family (Anna, Leo), Leo's robot (a session Leo made). */
export async function family() {
	const anna = await person("Anna");
	const leo = await person("Leo");
	const fam = await space(nycode, "Family");
	await put(fam, anna);
	await put(fam, leo);
	const robot = await store.createWorkspace(
		{ kind: TestSession.name, name: "Leo's robot", parent: fam, by: source(leo) },
		context,
	);
	return { anna, leo, fam, robot };
}

/** `ref` with its list followed while it is held, as a screen showing it does (ERNDL-1242: a `listOf` member). */
export async function shown<R extends { readonly list: Watchable<JsonValue> }>(
	ref: R,
	ctx: Ctx<P3Principal>,
): Promise<R> {
	(await ref.list.watch(ctx)).start(async () => {});
	return ref;
}

/** A party's key, as the tests compare them. */
export function partyKeyOf(party: Party): string {
	return party.kind === "everyone" || party.kind === "agents"
		? party.kind
		: party.kind === "person"
			? `person/${party.person}`
			: party.kind === "group"
				? `group/${party.group}`
				: `agent/${party.session}`;
}
