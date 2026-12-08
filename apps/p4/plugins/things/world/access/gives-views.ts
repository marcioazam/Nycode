// What a workspace gives a caller (`Gives`, every admission's source; `world.ts`): one attached watcher's answers,
// computed by the access rules over the World's memos — an owner (and the server) every tick for people of each
// available thing, anyone else the answer of their counted parties, the workspace's own thing among them — each
// unchanged thing's answer object kept (Chord compares by identity first); asked again when a commit reaches it,
// told only a changed answer, renamed things patched by key.

import type { FollowObserver } from "@earendil-works/p4/v1";
import { reportError } from "@earendil-works/p4/v1";
import type { Asker } from "../../access/callers.ts";
import { removeFrom } from "../keyed-sets.ts";
import type { MakesBasis } from "../rules/access-rules.ts";
import type { Answer } from "../rules/rules.ts";
import { NOBODY, sameAnswer } from "../rules/rules.ts";
import type { Answers, World } from "../world.ts";
import { accessOf, forgetMemo, keepsMemo } from "./access-index.ts";

/** One attached watcher of what a workspace gives an asker (a `Gives`): its observer and the answers last told. */
export type View = {
	readonly workspace: string;
	readonly asker: Asker;
	readonly observer: FollowObserver<unknown>;
	last: Answers;
	makes: MakesBasis | undefined;
};

/** One op of a followed value's change (Chord's delta op; its module is not part of the API). */
type Op = Extract<Parameters<FollowObserver<unknown>["advance"]>[0], { readonly kind: "value" }>["ops"][number];

/** No answers yet: what a view is attached with before its first computation. */
export const NO_ANSWERS: Answers = {};

/** The ops that turn `before` into `after`: a thing's answer set, or deleted. */
function opsBetween(before: Answers, after: Answers): Op[] {
	const ops: Op[] = [];
	for (const thing of Object.keys(before)) if (after[thing] === undefined) ops.push(["d", [thing]]);
	for (const [thing, answer] of Object.entries(after)) if (before[thing] !== answer) ops.push(["s", [thing], answer]);
	return ops;
}

/**
 * Renamed things (no access changed by it): each routed by key to the views not asked already at and below the
 * workspaces linking it that answer for it, its new name read once; each such view patched once, for its own.
 */
export function renamedThings(world: World, things: ReadonlySet<string>, asked: ReadonlySet<View>): void {
	const renamedIn = new Map<View, string[]>();
	const names = new Map<string, string | undefined>();
	for (const thing of things) {
		const linking = new Set<string>();
		for (const { workspace } of world.c.links.index("byThing").get(thing).values()) linking.add(workspace);
		for (const at of world.watchedUnder(linking)) {
			for (const view of world.givesAt.get(at) ?? []) {
				if (asked.has(view) || view.last[thing] === undefined) continue;
				if (!names.has(thing)) names.set(thing, world.c.things.get({ thing })?.name);
				const renamed = renamedIn.get(view);
				if (renamed === undefined) renamedIn.set(view, [thing]);
				else if (renamed.at(-1) !== thing) renamed.push(thing);
			}
		}
	}
	for (const [view, renamed] of renamedIn) renameIn(world, view, renamed, names);
}

/** `view`'s answers with each of `things` (each answered for) under its name in `names`; told when one changed. */
function renameIn(
	world: World,
	view: View,
	things: readonly string[],
	names: ReadonlyMap<string, string | undefined>,
): void {
	const before = view.last;
	let after: Record<string, Answer> | undefined;
	for (const thing of things) {
		const answer = before[thing]!;
		const name = names.get(thing);
		if (name === undefined || answer.name === name) continue;
		after ??= { ...before };
		after[thing] = { ...answer, name };
	}
	if (after === undefined) return;
	world.context.telemetry.metrics?.counter("things.world.renames").add(1);
	tellGive(world, view, after);
}

/** Asks `view` again: tells its observer the answers when they changed. */
export function askGive(world: World, view: View): void {
	if (!world.gives.has(view)) return;
	world.context.telemetry.metrics?.counter("things.world.asks").add(1);
	const after = answersOf(world, view);
	if (after !== view.last) tellGive(world, view, after);
}

/** Tells `view`'s observer its new answers `after`. */
function tellGive(world: World, view: View, after: Answers): void {
	const before = view.last;
	view.last = after;
	try {
		view.observer.advance(
			{ kind: "value", value: after, ops: opsBetween(before, after), retired: false },
			world.context,
		);
	} catch (error) {
		reportError("things: a watcher of the World failed", error, world.context);
	}
}

/** Stops `view`; its workspace's memo goes with its last view unless workspaces below keep it. */
export function detachGive(world: World, view: View): void {
	if (!world.gives.delete(view)) return;
	removeFrom(world.givesAt, view.workspace, view);
	if (view.asker.kind === "person") removeFrom(world.givesOf, view.asker.person, view);
	if (!world.watched(view.workspace)) world.unfileWatched(view.workspace);
	if (!keepsMemo(world, view.workspace)) forgetMemo(world, view.workspace);
}

/**
 * The view's answers now (rule 5): an owner (and the server) every tick for people of each available thing (items
 * 78, 99), anyone else the answer of their counted parties; the workspace's own thing among them (item 88). The
 * last answers when nothing differs, and each unchanged thing's answer object kept.
 */
export function answersOf(world: World, view: View): Answers {
	const rules = world.rules;
	const access = accessOf(world, view.workspace);
	const who = rules.who(view.asker);
	const counted = who.everything ? NOBODY : rules.counted(access, who);
	const kinds = world.kinds();
	const last = view.last;
	const answers: Record<string, Answer> = {};
	const depths = rules.depths(view.workspace);
	let same = true;
	let size = 0;
	const put = (thing: string, answer: Answer | undefined) => {
		if (answer === undefined) return;
		const before = last[thing];
		if (sameAnswer(before, answer)) answers[thing] = before!;
		else {
			answers[thing] = answer;
			same = false;
		}
		size++;
	};
	for (const [thing, given] of access.things) put(thing, rules.thingAnswer(thing, given, depths, who, counted, kinds));
	if (access.own !== undefined) put(access.own.id, rules.ownAnswer(view.workspace, access, who, counted, view));
	return same && size === Object.keys(last).length ? last : answers;
}
