// The World: the things store's tables in memory (Chord's cached tables, `caches.ts`) with the rules computed over them
// and the views that follow them, in the store's object. It replaces the hand-made access index: nothing is loaded or
// forgotten, nothing is read again after a commit; a write tells nothing by hand, the caches' change feed says which
// rows changed. This part answers what a workspace gives a caller (`Gives`, every admission's source) and what a caller
// may do with a group (`GroupAccess`), through the access rules (`access-rules.ts`) over its memos; and it keeps the
// views (`world-views.ts`: the Selections and children lists), the computed lists and `Locate`'s answers
// (`world-rows.ts`, `list-rows.ts`) current, each asker's paths to presence (`presence-paths.ts`: what `Workspace`'s
// inert admission and a children list read) and the workspaces' lines `Workspace.info` follows (`line-infos.ts`). The
// whole pickers are computed lists too (`picker.ts`), asked again by every presence change; the agents never (pages
// read now).
//
// What a workspace ends up with (`WorkspaceAccess`, the rules' rules 1 to 3) is computed from its parent's and its own
// entries (`entries.ts`, five keyed cache reads) and memoized only where it is asked again and again: at a workspace
// with workspaces below it (whose children ask for it) and at one a view watches. Every other one (a session nobody
// holds) is computed when asked and not kept, so memory follows the containers and the views, never the leaves. A
// commit's changed rows drop the memos at and below the workspace they are in, through the memo tree (only the rows
// that decide access: an activity report or a summary drops nothing), and ask the views at and below it, found by key
// (each watched workspace is filed under its ancestors); a renamed thing patches its answer in the views where it is
// available; a person's owner flag or groups ask their views. Nothing walks what a change can't reach. A view told only
// a changed answer, as a new object, and an unchanged thing's answer keeps its object (Chord compares by identity
// first).
//
// The World follows every commit of the store once, with all of the caches it changed (`apply`, the store's
// `self.subscribeCommit`), inside the commit's publication: memos dropped, views asked and told, all in that commit,
// before the write that made it answers. A write's own checks are no question of the World's: they run in the write's
// commit step over the caches through the step (`access-rules.ts`), so nothing here is a queue. The Agents party
// (`AGENTS`) is an asker too: what every session's agents get in a workspace.

import {
	type CachedChange,
	ChordError,
	type CommitChanges,
	type Context,
	type FollowAttachment,
	type FollowObserver,
	type JsonValue,
	type OrderedValueObserver,
	type TableItem,
} from "@earendil-works/p4/v1";
import type { Asker } from "../access/callers.ts";
import { whoMayHead } from "../access/who-may-lines.ts";
import { type Caller, namesParty, partyKey } from "../contract.ts";
import { type MakeCatalog, type MakeRows, sameCatalog } from "../kinds/make/makes.ts";
import type { ArchivedSource } from "../lists/archived-lists.ts";
import type { Mark } from "../lists/facts/marks.ts";
import type { SummaryReads } from "../lists/facts/summaries.ts";
import { type ArchivedRow, ArchivedRowOrder } from "../lists/lists.ts";
import type { Selection, ViewShape, ViewSpec } from "../lists/selections/selection-spec.ts";
import {
	type AgentsSource,
	agentsPage,
	type PickCursor,
	type Picked,
	type PickerSource,
} from "../people/picker/picker.ts";
import { type LineInfo, LineInfos } from "../workspaces/line-infos.ts";
import { accessOf, ownerSeesLink, seesLine } from "./access/access-index.ts";
import { answersOf, askGive, detachGive, NO_ANSWERS, renamedThings, type View } from "./access/gives-views.ts";
import {
	askGroup,
	askGroups,
	detachGroup,
	type GroupView,
	groupAccessOf,
	indexGroupView,
} from "./access/group-views.ts";
import type { Caches, MemberLine, SwitchLine, WorkspaceLine } from "./caches.ts";
import { type ArchivedList, askArchived, readStarted } from "./commits/archived-folds.ts";
import { type Pending, scanCommit } from "./commits/commit-scan.ts";
import { askList, askLists, detachList, fileList, showList } from "./commits/computed-lists.ts";
import { personOf } from "./entries.ts";
import { addTo } from "./keyed-sets.ts";
import type { Kinds } from "./lookup.ts";
import { FiledBelow } from "./paths/filed-below.ts";
import { ListWatches, placed } from "./paths/list-watches.ts";
import { locatedOf } from "./paths/located.ts";
import { type PathAsker, PresencePaths } from "./paths/presence-paths.ts";
import { AccessRules, type GroupAccess, partyKeysOf } from "./rules/access-rules.ts";
import type { Answer, WorkspaceAccess } from "./rules/rules.ts";
import { type ComputedSource, type KeyedSource, type ListReads, rowsSpecOf } from "./views/list-rows.ts";
import type { ViewHold } from "./views/open/view-hold.ts";
import { type AskedSource, RowsSource, type Shows, sorted, ValueSource } from "./views/world-rows.ts";
import type { Ref } from "./views/world-view.ts";
import { Views } from "./views/world-views.ts";

/** What a workspace gives a caller: each thing with an answer, by thing id. */
export type Answers = Readonly<Record<string, Answer>>;

/** An attached group view: the caller's access to the group now, and how to stop. */
export type GroupAttachment = { readonly value: GroupAccess; detach(): void };

/** An attached watcher: the answers now, and how to stop. */
export type Attachment = { readonly value: Answers; detach(): void };

/** A workspace's memo: what it ends up with, and its parent (the memos form a tree, closed upwards). */
type Memo = {
	readonly access: WorkspaceAccess;
	readonly parent: string;
};

export const NO_STRINGS: ReadonlySet<string> = new Set();

/**
 * What a World reads besides its caches, now: the kinds, the Make catalog, the declared marks, each kind's summary in
 * use (the store's, `summaries.ts`), and the registered Selections (`Selections`).
 */
export type WorldSources = {
	readonly kinds: () => Kinds;
	readonly catalog: () => MakeCatalog;
	readonly marks: () => ReadonlyMap<string, TableItem<Mark>>;
	readonly summaries: SummaryReads;
	readonly selections: () => ReadonlyMap<string, TableItem<Selection>>;
	/** Reads an archived fold in a transaction of the store's, calling `started` as its turn on the line comes. */
	readonly archived: (source: ArchivedSource, started: () => void) => Promise<ArchivedRow[]>;
};

/**
 * Which children list a `Workspace` hold asks for: whose children, as whom (a person, a session's agent, or the
 * server).
 */
export type ChildrenSource = { readonly workspace: string; readonly viewer: ChildrenViewer };

/** Whose eyes a children list sees with (see `ChildrenSource`). */
type ChildrenViewer = PathAsker | { readonly kind: "server" };

/**
 * Which descendants list one screen asks for (`DescendantsList`): below which workspace, as which person, of which
 * workspace kinds.
 */
export type DescendantsSource = {
	readonly workspace: string;
	readonly person: string;
	readonly kinds: readonly string[];
};

/**
 * What a children list is (`Workspace.children`): every workspace line right in the workspace, of a registered kind
 * or not (a level never loses a workspace whose plugin went: what is below it stays reachable), by key alone (a whole
 * list: the page sorts by name).
 */
const CHILDREN: ViewShape = { of: { kind: "lines" }, depth: "here", sort: [] };

/** Which registered Selection one screen asks for, as whom, where, with its `since`. */
export type ViewSource = {
	readonly selection: string;
	readonly person: string;
	readonly scope: string;
	readonly since: number;
};

/** The World of one store object: `attach` for `Gives`, `attachGroup` for `GroupAccess`, `views` for lists. */
export class World {
	readonly c: Caches;
	readonly kinds: () => Kinds;
	/** Builds the make catalog from the kinds and workspace kinds now (`catalogChanged`, `kindsChanged`). */
	readonly makeCatalog: () => MakeCatalog;
	catalog: MakeCatalog | undefined;
	readonly selections: () => ReadonlyMap<string, TableItem<Selection>>;
	/** The store attempt's context: what the World's own work after commits runs under. */
	readonly context: Context;
	/** The grants a kind cannot read, reported once each for this World's life. */
	readonly reported = new Set<string>();
	readonly memos = new Map<string, Memo>();
	/** The memoized workspaces by parent: what a change drops below a workspace, by key. */
	readonly memoKids = new Map<string, Set<string>>();
	/** Each memoized or viewed workspace's own Make rows, kept while they stay equal: what a view's `makes` reuse. */
	readonly make = new Map<string, MakeRows>();
	readonly gives = new Set<View>();
	readonly givesAt = new Map<string, Set<View>>();
	readonly givesOf = new Map<string, Set<View>>();
	readonly groupViews = new Set<GroupView>();
	readonly groupViewsAt = new Map<string, Set<GroupView>>();
	readonly groupViewsOf = new Map<string, Set<GroupView>>();
	/**
	 * The computed sources (`world-rows.ts`: the lists' rows, `Locate`'s answers), by workspace and by person: asked
	 * as the `Gives` views are.
	 */
	readonly lists = new Set<AskedSource>();
	/** What asks the paths to presence and the archived folds again (`list-watches.ts`). */
	readonly watches = new ListWatches();
	/** The askers' paths to presence held (`presence-paths.ts`): inert holds and children lists read them. */
	readonly paths: PresencePaths;
	/** The workspaces' lines as `Workspace.info` follows them (`line-infos.ts`). */
	readonly infos: LineInfos;
	/** The attached archived folds (read from the store). */
	readonly archived = new Set<ArchivedList>();
	/** Reads an archived fold's rows at the store's turn (`archived-lists.ts`). */
	readonly readArchived: (source: ArchivedSource, started: () => void) => Promise<ArchivedRow[]>;
	readonly listsAt = new Map<string, Set<AskedSource>>();
	/** The whole pickers' sources among them (`PickerList`) by purpose: asked again by every presence change. */
	readonly pickers = new Map<AskedSource, PickerSource["purpose"]>();
	readonly listsOf = new Map<string, Set<AskedSource>>();
	/** The computed lists showing each party (by its key), and the keys each shows: a label routed by key. */
	readonly showing = new Map<string, Set<AskedSource>>();
	readonly shown = new Map<AskedSource, Set<string>>();
	/**
	 * The agent keys each computed list shows (a subset of `shown`): a session's agent is named only for a reader
	 * present in that session, so a commit that changes presence anywhere re-rows each list's shown agents (keyed).
	 */
	readonly agentsShown = new Map<AskedSource, Set<string>>();
	/**
	 * The watched workspaces (a view at them, a group view looking at them, a computed source at them) filed under their
	 * ancestors: what a change at a workspace reaches below it, by key.
	 */
	readonly watchedBelow = new FiledBelow();
	/** The open views (`world-views.ts`), kept current by every commit. */
	readonly views: Views;
	/** The access rules over the caches as adopted, with the memos (`access-rules.ts`). */
	readonly rules: AccessRules;
	/** Nycode's id, once read (`nycode`). */
	nycodeId: string | undefined;
	closed = false;

	/** The World over caches `c`, reading what `sources` give, its own work under `context` (the store attempt's). */
	constructor(c: Caches, { kinds, catalog, marks, summaries, selections, archived }: WorldSources, context: Context) {
		this.c = c;
		this.readArchived = archived;
		this.kinds = kinds;
		this.makeCatalog = catalog;
		this.selections = selections;
		this.context = context;
		this.rules = new AccessRules({
			reads: c,
			kinds,
			catalog: () => this.catalogNow(),
			accessOf: (workspace) => accessOf(this, workspace),
			reported: this.reported,
			context,
		});
		this.paths = new PresencePaths(this.rules, c, this.watches, context);
		this.infos = new LineInfos(c, summaries, context);
		this.views = new Views(
			c,
			{
				c,
				seesLine: (state, line) => seesLine(this, state, line),
				ownerSeesLink: (state, row, workspace) => ownerSeesLink(this, state, row, workspace),
				summaries,
				// Only a registered leaf kind is a leaf: a workspace of a kind no plugin registers shows what is in it.
				isLeaf: (kind) => this.catalogNow().workspaceKind(kind)?.leaf === true,
				kindsOf: (of) => this.kindsOf(of),
				selects: (of, kind) => selectsKind(of, kind, this.kinds(), this.catalogNow()),
				marks,
				isOwner: (person) => this.c.persons.get({ person })?.owner === 1,
				holdPaths: (viewer) => this.paths.hold(viewer),
				partiesOf: (person) => [
					partyKey({ kind: "person", person }),
					...personOf(this.c, person).groups.map(({ party }) => party),
				],
			},
			context,
		);
	}

	/**
	 * Whether it still follows the store: once its store attempt is ending (its context aborted, a reload) or ended,
	 * nothing attaches to it any more; a watcher waits for the next attempt's World instead.
	 */
	get open(): boolean {
		return !this.closed && this.context.abortSignal?.aborted !== true;
	}

	/**
	 * Attaches `observer` to what workspace `at` (`""`: Nycode) gives `asker` (a caller, or the Agents party: what every
	 * session's agents get there): answers the answers now, and tells the observer each changed value from then on,
	 * until `detach`. `undefined` once it closed.
	 */
	async attach(at: string, asker: Asker, observer: FollowObserver<unknown>): Promise<Attachment | undefined> {
		if (!this.open) return undefined;
		const workspace = this.resolved(at);
		const view: View = { workspace, asker, observer, last: NO_ANSWERS, makes: undefined };
		this.gives.add(view);
		if (!this.watched(workspace)) this.fileWatched(workspace);
		addTo(this.givesAt, workspace, view);
		if (asker.kind === "person") addTo(this.givesOf, asker.person, view);
		view.last = answersOf(this, view);
		this.context.telemetry.metrics?.counter("things.world.attaches").add(1);
		return { value: view.last, detach: () => detachGive(this, view) };
	}

	/**
	 * The kinds changed (a plugin loaded, reloaded or removed), the store's snapshot of them installed: every memo is
	 * dropped (its grants' ticks read anew through `tickMapping`), every view and list asked, every Selection's view
	 * resolved again.
	 */
	kindsChanged(): void {
		this.catalog = undefined;
		this.memos.clear();
		this.memoKids.clear();
		for (const view of this.gives) askGive(this, view);
		for (const view of this.groupViews) askGroup(this, view, true);
		for (const list of this.lists) askList(this, list);
		this.views.redeclared();
	}

	/**
	 * The registered workspace kinds changed (and with them the summaries of `summaries`, the kinds whose summary in use
	 * changed): the make catalog is built again; only when what `makes` and a view's selection read of it
	 * differs (field by field) does it replace the one in use, every view asked and every Selection's view resolved
	 * again with it; else only the views selecting one of `summaries` are.
	 */
	catalogChanged(summaries: readonly string[]): void {
		const next = this.makeCatalog();
		this.infos.resummarized(summaries);
		if (this.catalog !== undefined && sameCatalog(this.catalog, next)) {
			this.views.redeclaredFor(summaries);
			return;
		}
		this.catalog = next;
		for (const view of this.gives) askGive(this, view);
		// A Who may table's Make columns and cells read the catalog.
		for (const list of this.lists) askList(this, list);
		this.views.redeclared();
	}

	/**
	 * Attaches one screen's `observer` to the Selection `source` names, as its person sees it under its scope (the
	 * view of the same key shared, else opened: `Views.attach`); `undefined` once closed.
	 */
	async attachView(source: ViewSource, observer: OrderedValueObserver<Ref>): Promise<ViewHold | undefined> {
		if (!this.open) return undefined;
		const { selection, person, scope, since } = source;
		const registered = this.selections().get(selection)?.value.spec;
		const frame = { viewer: { kind: "person", person } as const, under: scope, since };
		return this.views.attach(selection, registered, frame, observer, this.context);
	}

	/**
	 * Attaches a `Workspace` hold's `observer` to the children of `source`'s workspace (`""`: Nycode; `Workspace.children`):
	 * those its viewer is present in, and those leading toward where they are present (inert), every workspace kind, by
	 * key; a view the World builds itself, shared by equal sources.
	 */
	async attachChildren(source: ChildrenSource, observer: OrderedValueObserver<Ref>): Promise<ViewHold | undefined> {
		if (!this.open) return undefined;
		const frame = { viewer: source.viewer, under: this.resolved(source.workspace), since: 0 };
		return this.views.attachBuilt("things.children", CHILDREN, frame, observer, this.context);
	}

	/**
	 * Attaches a descendants list's `observer` to the workspaces at any depth below `source`'s workspace (outside
	 * sessions' leaves) its person is present in, of its kinds, by key (`DescendantsList`): a view the World builds
	 * itself, keyed by its kinds, shared by equal sources.
	 */
	async attachDescendants(
		source: DescendantsSource,
		observer: OrderedValueObserver<Ref>,
	): Promise<ViewHold | undefined> {
		if (!this.open) return undefined;
		const { workspace, person, kinds } = source;
		const frame = { viewer: { kind: "person", person } as const, under: workspace, since: 0 };
		const shape: ViewShape = { of: { kind: "kinds", kinds: [...kinds] }, depth: "below", sort: [] };
		// Its name keys the view with its kinds (no kind's name holds a "/").
		return this.views.attachBuilt(`things.descendants/${kinds.join("/")}`, shape, frame, observer, this.context);
	}

	/**
	 * Attaches `observer` to whether `workspace` (`""`: Nycode) is on a path to where `asker` is present (`Workspace`'s inert
	 * admission, `presence-paths.ts`): answers it now, and tells each change in the commit that made it; `undefined`
	 * once closed.
	 */
	async attachOnPath(
		workspace: string,
		asker: PathAsker,
		observer: FollowObserver<unknown>,
	): Promise<FollowAttachment<boolean> | undefined> {
		if (!this.open) return undefined;
		return this.paths.attach(this.resolved(workspace), asker, observer);
	}

	/**
	 * Attaches `observer` to workspace `workspace`'s (`""`: Nycode) line as `Workspace.info` shows it (`line-infos.ts`):
	 * answers it now (`null`: no such live workspace), and tells each change in the commit that made it; `undefined`
	 * once closed.
	 */
	async attachLine(
		workspace: string,
		observer: FollowObserver<unknown>,
	): Promise<FollowAttachment<LineInfo | null> | undefined> {
		if (!this.open) return undefined;
		return this.infos.attach(this.resolved(workspace), observer);
	}

	/**
	 * Attaches `observer` to archived fold `source` (`archived-lists.ts`): read at the store's turn now, and again
	 * after the batch of every commit that reaches it (a `self.tx` can't run inside a commit's publication, Chord §10),
	 * told whole; reads queue on the store's line, so they finish in commit order and the last told is the newest.
	 * `undefined` once closed.
	 */
	async attachArchived(
		source: ArchivedSource,
		observer: FollowObserver<unknown>,
	): Promise<FollowAttachment<readonly ArchivedRow[]> | undefined> {
		if (!this.open) return undefined;
		const list: ArchivedList = { source, observer, attached: true, queued: false };
		const unwatch = this.watches.children({
			workspace: source.workspace,
			person: source.person,
			ask: () => askArchived(this, list),
		});
		this.archived.add(list);
		const detach = () => {
			list.attached = false;
			unwatch();
			this.archived.delete(list);
		};
		try {
			return {
				value: sorted(await this.readArchived(source, () => readStarted(this, list)), ArchivedRowOrder),
				detach,
			};
		} catch (error) {
			detach();
			throw error;
		}
	}

	/** The registered Selections changed: the views of each name whose spec is another built again with it. */
	selectionsChanged(): void {
		const registered = this.selections();
		this.views.reregistered((name) => registered.get(name)?.value.spec);
	}

	/**
	 * What the computed lists read (`list-rows.ts`): the access rules with the memos, the caches, the kinds now, and
	 * the count of a picker's reads (`things.picker.reads`).
	 */
	listReads(): ListReads {
		return { rules: this.rules, c: this.c, kinds: this.kinds, pickerRead: this.pickerRead };
	}

	/** Counts one person, group or session line a picker read (`things.picker.reads`). */
	readonly pickerRead = (): void => {
		this.context.telemetry.metrics?.counter("things.picker.reads").add(1);
	};

	/**
	 * A page of the agents a picker offers (`agentsPage`, read now, not live) from `after`; `undefined` once closed.
	 * Each session line read counted (`things.picker.reads`).
	 */
	agents(source: AgentsSource, after: PickCursor | undefined, count: number): Picked | undefined {
		if (!this.open) return undefined;
		return agentsPage(this.listReads(), source, after, count, this.pickerRead);
	}

	/** The answer `caller` gets for `thing` in `workspace` now (`undefined`: nothing): not live (`Things.answerOf`). */
	answerNow(workspace: string, thing: string, caller: Caller): Answer | undefined {
		return this.rules.answer(workspace, thing, caller);
	}

	/**
	 * Attaches `observer` to what `caller` may do with group `group` (`GroupAccess`): answers it now, and tells each
	 * change from then on until `detach`; `undefined` once closed.
	 */
	async attachGroup(
		group: string,
		caller: Caller,
		observer: FollowObserver<unknown>,
	): Promise<GroupAttachment | undefined> {
		if (!this.open) return undefined;
		const view: GroupView = {
			group,
			caller,
			observer,
			looked: NO_STRINGS,
			keys: NO_STRINGS,
			meetings: NO_STRINGS,
			last: "none",
		};
		groupAccessOf(this, view, this.rules.who(caller));
		this.groupViews.add(view);
		indexGroupView(this, view);
		this.context.telemetry.metrics?.counter("things.world.attaches").add(1);
		return { value: view.last, detach: () => detachGroup(this, view) };
	}

	/**
	 * What is held: the memoized workspaces, the views of both kinds and the computed lists attached, the watched
	 * workspaces, the askers whose paths to presence are kept.
	 */
	held(): { readonly memos: number; readonly views: number; readonly watched: number; readonly paths: number } {
		return {
			memos: this.memos.size,
			views: this.gives.size + this.groupViews.size + this.lists.size,
			watched: this.watchedBelow.size,
			paths: this.paths.size,
		};
	}

	/**
	 * The store object ended: no later commit reaches this World, so every observer is ended `failed` (its `Gives`
	 * attaches again to the World of the store's next attempt) and nothing more is attached.
	 */
	close(): void {
		this.closed = true;
		const error = new ChordError({ code: "unavailable", message: "things: the World closed" });
		const observers = [...this.gives, ...this.groupViews].map(({ observer }) => observer);
		const lists = [...this.lists];
		this.lists.clear();
		this.pickers.clear();
		this.listsAt.clear();
		this.listsOf.clear();
		this.showing.clear();
		this.shown.clear();
		this.agentsShown.clear();
		this.gives.clear();
		this.givesAt.clear();
		this.givesOf.clear();
		this.groupViews.clear();
		this.groupViewsAt.clear();
		this.groupViewsOf.clear();
		this.watchedBelow.clear();
		this.memos.clear();
		this.memoKids.clear();
		for (const observer of observers) observer.end({ kind: "failed", error });
		for (const list of lists) list.end(error);
		this.paths.close(error);
		this.infos.close(error);
		for (const list of [...this.archived]) list.observer.end({ kind: "failed", error });
		this.archived.clear();
		this.views.closeAll(error);
	}

	/**
	 * Follows adopted commit `commit` (the store's `self.subscribeCommit`: once per commit, with every cache it
	 * changed, inside the commit's publication, before its transaction resolves): drops the memos its rows invalidate,
	 * asks the `Gives` and group views they reach (each told only a changed value) and settles the views, so
	 * every frame it causes is the commit's. Timed as the World's own work (`things.world.apply`).
	 */
	apply(commit: CommitChanges): void {
		if (this.closed) return;
		const started = performance.now();
		const { c } = this;
		const { pending, lines, things, links, members, switches, ticks, groups } = scanCommit(this, commit);
		this.askGives(pending);
		if (!this.watches.empty) this.askWatched(lines, members, switches, pending);
		const marks = commit.changes(c.marks);
		this.views.apply({ lines, things, links, members, switches, ticks, marks, groups, persons: pending.persons });
		// The ticks recorded for a kind no plugin registers now (its record's commit landing after its plugin went):
		// what its things are answered by changed, as a kinds change does.
		const kinds = this.kinds();
		if (
			commit.changes(c.forms).some(({ after }) => after?.ticks !== undefined && kinds.info(after.kind) === undefined)
		)
			this.kindsChanged();
		this.context.telemetry.metrics?.histogram("things.world.apply").record(performance.now() - started);
	}

	/** `apply`'s part for the paths to presence and the archived folds (`list-watches.ts`). */
	askWatched(
		lines: readonly CachedChange<WorkspaceLine>[],
		members: readonly CachedChange<MemberLine>[],
		switches: readonly CachedChange<SwitchLine>[],
		pending: Pending,
	): void {
		const parties = new Set<string>();
		const presence = new Set<string>();
		for (const { before, after } of members) {
			const row = (after ?? before)!;
			parties.add(row.partyKey);
			presence.add(row.workspace);
		}
		for (const { before, after } of switches) {
			const row = (after ?? before)!;
			// A thing's switch decides nobody's presence or roots.
			if (!namesParty(row.itemKey)) continue;
			parties.add(row.itemKey);
			presence.add(row.workspace);
		}
		for (const { before, after } of lines)
			if (before !== undefined && after !== undefined && placed(before, after)) presence.add(after.workspace);
		this.watches.apply(
			{ parties, persons: pending.persons, lines, presence },
			(person) => this.partiesOf(person),
			(workspace) => this.pathOf(workspace),
		);
	}

	/** Workspace `workspace` and those above it, live (the line cache's parents). */
	*pathOf(workspace: string): Generator<string> {
		for (let at = workspace; at !== ""; at = this.c.workspaces.get({ workspace: at })?.parent ?? "") yield at;
	}

	/**
	 * An archive, a restore or the removal of an archived workspace committed (the store's write, after its commit):
	 * the archived folds of `under` read again (`list-watches.ts`), once with the commit's own ask of them.
	 */
	archivedChanged(under: ReadonlySet<string>): void {
		if (!this.closed) this.watches.archived(under);
	}

	/** The party keys person `person`'s lists are filed by: their own and their groups'. */
	partiesOf(person: string): readonly string[] {
		return partyKeysOf(this.rules.who({ kind: "person", person }));
	}

	/** `apply`'s part for `Gives` and group views: asks those what the commit changed (`pending`) reaches. */
	askGives(pending: Pending): void {
		for (const workspace of pending.refiled) if (this.watched(workspace)) this.fileWatched(workspace);
		const watched = this.watchedUnder(pending.workspaces);
		const asked = new Set<View>();
		for (const at of watched) for (const view of this.givesAt.get(at) ?? []) asked.add(view);
		for (const person of pending.persons) for (const view of this.givesOf.get(person) ?? []) asked.add(view);
		for (const view of asked) askGive(this, view);
		if (pending.renamed.size > 0) renamedThings(this, pending.renamed, asked);
		if (this.groupViews.size > 0) askGroups(this, pending, watched);
		if (this.lists.size > 0) askLists(this, pending, watched);
	}

	/**
	 * Attaches a computed list's source (`source`: which list, where, for whom) told through `observer`: answers its
	 * rows now, and tells each change from then on until `detach`; `undefined` once it closed. A whole picker's is asked
	 * again by every presence change too (`pickers`).
	 */
	async attachList(
		source: ComputedSource,
		observer: FollowObserver<unknown>,
	): Promise<FollowAttachment<readonly unknown[]> | undefined> {
		if (!this.open) return undefined;
		const list = fileList(this, new RowsSource(rowsSpecOf(this.listReads(), source), observer));
		if (source.list === "picker") this.pickers.set(list, source.purpose);
		const rows = list.start();
		showList(this, list);
		return { value: rows, detach: () => detachList(this, list) };
	}

	/**
	 * Attaches a keyed value for a caller (`source`: where one target sits, `Locate`; or a Who may table's head) told
	 * through `observer`: answers it now, and tells it again whenever it changes until `detach`; `undefined` once it
	 * closed.
	 */
	async attachValue(
		source: KeyedSource,
		observer: FollowObserver<unknown>,
	): Promise<FollowAttachment<unknown> | undefined> {
		if (!this.open) return undefined;
		const reads = this.listReads();
		const { workspace, asker } = source;
		const spec =
			source.of === "locate"
				? { compute: (): JsonValue => locatedOf(reads, source), ...targetOf(source) }
				: { compute: (): JsonValue => whoMayHead(reads, source), shows: undefined, keys: [] };
		const value = fileList(this, new ValueSource({ workspace, asker, ...spec }, observer));
		const answer = value.start();
		showList(this, value);
		return { value: answer, detach: () => detachList(this, value) };
	}

	/** Whether `workspace` is watched: a view at it, or a group view looking at it. */
	watched(workspace: string): boolean {
		return this.givesAt.has(workspace) || this.groupViewsAt.has(workspace) || this.listsAt.has(workspace);
	}

	/** Files watched `workspace` under its ancestors (again: its line made, moved or gone). */
	fileWatched(workspace: string): void {
		this.watchedBelow.file(workspace, this.c);
	}

	/** Takes `workspace` out of its ancestors' files (no longer watched). */
	unfileWatched(workspace: string): void {
		this.watchedBelow.unfile(workspace);
	}

	/** The watched workspaces at and below each of `changed`, by key. */
	watchedUnder(changed: ReadonlySet<string>): ReadonlySet<string> {
		if (changed.size === 0) return NO_STRINGS;
		const watched = new Set<string>();
		for (const workspace of changed) {
			if (this.watched(workspace)) watched.add(workspace);
			for (const below of this.watchedBelow.under(workspace)) watched.add(below);
		}
		return watched;
	}

	/**
	 * Nycode's id: the one line without a parent, read at its first use (Nycode is made before the World is first attached to
	 * and never goes, so it is fixed for the World's life; none then is the store's bug, thrown).
	 */
	get nycode(): string {
		this.nycodeId ??= this.c.workspaces.index("children").get("").values().next().value?.workspace;
		if (this.nycodeId === undefined) throw new Error("things: the World has no Nycode");
		return this.nycodeId;
	}

	/** The workspace `workspace` names for `Workspace`'s sources: itself, or Nycode for `""` (`useWorkspace()`). */
	resolved(workspace: string): string {
		return workspace === "" ? this.nycode : workspace;
	}

	/** The make catalog in use, built at its first use. */
	catalogNow(): MakeCatalog {
		this.catalog ??= this.makeCatalog();
		return this.catalog;
	}

	/** The workspace kinds and thing kinds `of` selects now: those named, an interface's, or every registered one. */
	kindsOf(of: ViewSpec["of"]): { readonly lines: ReadonlySet<string>; readonly things: ReadonlySet<string> } {
		const lines = new Set<string>();
		const things = new Set<string>();
		const kinds = this.kinds();
		const catalog = this.catalogNow();
		for (const kind of catalog.kinds) {
			if (selectsKind(of, kind.name, kinds, catalog)) (kind.of === "workspace" ? lines : things).add(kind.name);
		}
		return { lines, things };
	}
}

/** What a `Locate` source shows a patch by: its thing, or its person or group (a party's key), else nothing. */
function targetOf(source: KeyedSource & { readonly of: "locate" }): {
	readonly shows: Shows | undefined;
	readonly keys: readonly string[];
} {
	if (source.thing !== "") return { shows: "things", keys: [source.thing] };
	if (source.person !== "") return { shows: "parties", keys: [partyKey({ kind: "person", person: source.person })] };
	if (source.group !== "") return { shows: "parties", keys: [partyKey({ kind: "group", group: source.group })] };
	return { shows: undefined, keys: [] };
}

/**
 * Whether `of` selects kind `kind`: every kind, every workspace kind (`lines`: of those registered in `catalog`, what a
 * summary's change reaches; its view takes unregistered ones too), the kinds it names, or those implementing its
 * interface as registered now (a workspace kind implements none: `interfaceOf` answers `""`).
 */
function selectsKind(of: ViewSpec["of"], kind: string, kinds: Kinds, catalog: MakeCatalog): boolean {
	return (
		of.kind === "all" ||
		(of.kind === "lines" && catalog.workspaceKind(kind) !== undefined) ||
		(of.kind === "kinds" && of.kinds.includes(kind)) ||
		(of.kind === "interface" && kinds.interfaceOf(kind) === of.name)
	);
}
