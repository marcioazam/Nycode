// One open view of the World (target §14, "Views"; as the World page proved it): its rows are the cached records
// themselves, held by reference in one sorted array (8 bytes a slot): a workspace's line, or a link (a thing at one of
// its links). Its order is computed from the record (a link's: from its thing's), its summary (read in its kind's
// summary in use) and its viewer's marks, never stored; what a page shows is made only for the rows a window holds
// (`project`).
//
// Built on open: its candidates (a plan over the cache's indexes when `where` gives one, else every candidate under its
// scope), admitted for its viewer by the World's rules (a line: the owner, or counted there, or, in a children list, on
// its viewer's paths to presence, inert; a link: an owner viewer whose route there keeps a tick), kept by `where`,
// sorted once. After a commit the World touches the candidates a change can concern, or marks the view stale (built
// again at the end of that commit's `apply`).
//
// Its observers are told each change as it is made (`ViewOp`, Chord's ops of an ordered source over the owner's values:
// a source with `project` reads each call against the array as it is then): a row taken out, put in, or replaced in its
// slot as one splice right after that splice, a build or a pass as the rows whole.
//
// A settle applies the touched rows one of two ways, by the cost of each. One by one: each found where it was by a
// binary search with the order it had before the commit (the commit's rows and marks before, `Befores`), then the same
// order takes the new record in its slot, any other goes out and in again by a binary search: about log2(n) comparisons
// for each of the k touched rows of a view of n. One pass: every held row tested once against the touched keys (a Map
// read, about a comparison's cost), the touched ones dropped and evaluated again, and the kept ones merged back (one
// comparison a held row): about n. So a settle takes the pass when k * log2(n) > n (a mass removal: an archive, a group
// taken out), else one by one.
//
// A comparison allocates nothing: the row being placed or found has its order computed once (`Decorated`); the row it
// is compared with is read field by field as far as the comparison needs, its records through reused keys, its viewer's
// marks from the viewer's own map (`ViewerState.marks`), the place names compared in parts. A text sort by name or
// place compares the folded names the records keep (`sort`), so "apple" comes before "Zebra".

import type { OrderedValueOp } from "@earendil-works/p4/v1";
import type { Attention, RowSummary } from "../../contract.ts";
import type { Mark, MarkValue } from "../../lists/facts/marks.ts";
import type { Summary } from "../../lists/facts/summaries.ts";
import type { SummaryDeclaration } from "../../lists/facts/summary.ts";
import type { ChildRow } from "../../lists/lists.ts";
import type { Condition, SelectionRow, ViewSpec, Where } from "../../lists/selections/selection-spec.ts";
import type { Caches, LinkLine, ThingLine, WorkspaceLine } from "../caches.ts";
import type { PathsHold } from "../paths/presence-paths.ts";
import type { Decorated, NumberKey, TextSort } from "./row-order.ts";
import {
	compareDecorated,
	compareWith,
	decorate,
	findIn,
	isLink,
	isText,
	linkKey,
	MISSING,
	markBefore,
	markOn,
	numberField,
	orderOf,
	placeIn,
	rowOf,
	SUMMARY,
} from "./row-order.ts";

/** A row a view holds: a workspace's line, or a link (its thing at that workspace). */
export type Ref = WorkspaceLine | LinkLine;

/** A candidate row: a workspace's line, or a thing at one of its links. */
export type Candidate =
	| { readonly table: "line"; readonly id: string }
	| { readonly table: "link"; readonly thing: string; readonly at: string };

/**
 * A viewer as the views keep it while one of its views is open: its key (its party key: `person/<id>`, `group/<id>`,
 * `agent/<session>`; or `server`), its spec form, whether it is the owner, the party keys presence is read for, its
 * marks the open views read (by mark, by row: what a comparison reads instead of the cache), and the place names of the
 * containers its views ordered rows by, as it may read them (`WorldReads.pathNames`).
 */
export type ViewerState = {
	readonly key: string;
	readonly viewer: ViewSpec["viewer"];
	owner: boolean;
	parties: readonly string[];
	readonly marks: Map<string, Map<string, MarkValue>>;
	readonly paths: Map<string, string>;
};

/** What a view reads of the World besides its caches. */
export type WorldReads = {
	readonly c: Caches;
	/** Whether `state` sees line `line` (the owner, or counted there). */
	seesLine(state: ViewerState, line: WorkspaceLine): boolean;
	/** Whether owner `state` sees thing `row` at its link in `workspace` (a route there keeps a tick). */
	ownerSeesLink(state: ViewerState, row: ThingLine, workspace: string): boolean;
	/**
	 * The place key of `workspace` for viewer `state`: from below the root down to it, each workspace's folded name
	 * (`sort`) where the viewer is present, else its id (no hidden name leaves the server in a row's order), joined by
	 * `PATH_SEPARATOR`; memoized per viewer for containers.
	 */
	pathNames(state: ViewerState, workspace: string): string;
	/** `state`'s memoized place key of `workspace` (a container's), else `undefined`. */
	knownNames(state: ViewerState, workspace: string): string | undefined;
	/** Kind `kind`'s summary in use (a thing kind's or a workspace kind's). */
	summaryIn(kind: string): SummaryDeclaration | undefined;
	/** `row`'s summary in the shape of its kind's summary in use (`summaries.ts`), or none. */
	summaryOf(row: WorkspaceLine | ThingLine): Summary | null;
	/** Whether workspace kind `kind` is a leaf (it holds no workspaces: a session). */
	isLeaf(kind: string): boolean;
	/** Reports an observer that threw (the others are still told). */
	report(error: unknown): void;
};

/** A change of a view's rows as its observers are told it, right after it is made (see the file's head). */
export type ViewOp = OrderedValueOp<Ref>;

/** An observer of a view: told each change (`ViewOp`) with the view's rows as they are after it. */
export type ViewObserver = (op: ViewOp, rows: readonly Ref[]) => void;

/**
 * What a view selects, resolved at open: the workspace kinds (`"every"`: every line, of a registered kind or not: a
 * children list's level) and thing kinds, and the marks it reads by name.
 */
export type Resolved = {
	readonly lineKinds: ReadonlySet<string> | "every";
	readonly thingKinds: ReadonlySet<string>;
	readonly marks: ReadonlyMap<string, Mark>;
	/** The summary fields it sorts by whose values are texts (every selected kind's schema says so). */
	readonly texts: ReadonlySet<string>;
};

/**
 * The rows and marks one commit changed, as they were before it (`undefined`: absent): what a settle finds the rows it
 * holds by, since their order was computed from these.
 */
export type Befores = {
	readonly lines: ReadonlyMap<string, WorkspaceLine | undefined>;
	/** By thing, then workspace. */
	readonly links: ReadonlyMap<string, ReadonlyMap<string, LinkLine | undefined>>;
	readonly things: ReadonlyMap<string, ThingLine | undefined>;
	/** By person, then mark, then row. */
	readonly marks: ReadonlyMap<string, ReadonlyMap<string, ReadonlyMap<string, MarkValue | undefined>>>;
};

/** What a spec that no longer resolves selects: nothing. */
const NOTHING: Resolved = { lineKinds: new Set(), thingKinds: new Set(), marks: new Map(), texts: new Set() };

/** No changes: the befores outside a commit's `apply`. */
const NO_BEFORES: Befores = { lines: new Map(), links: new Map(), things: new Map(), marks: new Map() };

/** What a view did: the counted tests read it (plain numbers, no telemetry: one is added per comparison). */
export type ViewCounts = {
	/** Orders computed once (`Decorated`). */
	decorated: number;
	/** Comparisons of a held row with a decorated one (searches, merges). */
	compared: number;
	/** Comparisons of two decorated rows (the sorts of a build and of a pass's rows anew). */
	sorted: number;
	/** Candidates evaluated (a build's, a settle's). */
	evaluated: number;
	passes: number;
};

/** A touched candidate: evaluated again, or (`swap`) only its new record taken in its slot. */
type Touch = { readonly candidate: Candidate; readonly swap: boolean };

/** One view, for one spec. */
export class View {
	/** Its key among the open views (its spec's, made once by its opener; a view moved in place takes a new one). */
	id: string;
	spec: ViewSpec;
	readonly state: ViewerState;
	/**
	 * Its viewer's paths to presence, for a children list (`presence-paths.ts`): a line it doesn't see but that leads
	 * toward where its viewer is present is a row too, inert. `undefined`: only the lines it sees.
	 */
	readonly paths: PathsHold | undefined;
	resolved: Resolved;
	/** The row fields its where, sort and group read (a change of another field leaves its order alike). */
	reads: ReadonlySet<string> = new Set();
	readonly counts: ViewCounts = { decorated: 0, compared: 0, sorted: 0, evaluated: 0, passes: 0 };
	/** Whether its spec no longer resolves (a mark or a summary field no longer declared): it holds nothing. */
	#unresolved = false;
	/** The sorts' comparator, counted (one function for its life: a sort allocates no comparator). */
	readonly #sortOrder = (a: Decorated, b: Decorated): number => {
		this.counts.sorted++;
		return compareDecorated(a, b);
	};
	readonly world: WorldReads;
	numbers: readonly NumberKey[] = [];
	textSort: TextSort | undefined;
	since: number;
	/** Its rows, in its order: the cached records themselves. */
	rows: Ref[] = [];
	/** Told each change as it is made (see the file's head). */
	readonly observers = new Set<ViewObserver>();
	/** The touched lines by id, the touched links by thing and workspace. */
	readonly #lines = new Map<string, Touch>();
	readonly #links = new Map<string, Map<string, Touch>>();
	#touched = 0;
	/** While a settle looks rows up where they were: the commit's rows, and its viewer's marks before. */
	old: Befores | undefined;
	oldMarks: ReadonlyMap<string, ReadonlyMap<string, MarkValue | undefined>> | undefined;
	/** The keys its comparisons read records by, reused (a cached table's `get` reads its key and keeps nothing). */
	readonly thingKey = { thing: "" };
	readonly lineKey = { workspace: "" };

	constructor(
		id: string,
		spec: ViewSpec,
		resolved: Resolved,
		state: ViewerState,
		world: WorldReads,
		paths?: PathsHold,
	) {
		this.id = id;
		this.spec = spec;
		this.resolved = resolved;
		this.state = state;
		this.paths = paths;
		this.world = world;
		this.since = spec.since ?? 0;
		this.#derive();
	}

	/** Its sort keys and the fields it reads, from its spec. */
	#derive(): void {
		const spec = this.spec;
		this.numbers = spec.sort.flatMap((sort): NumberKey[] => {
			const desc = sort.dir === "desc";
			if (sort.by === "mark") return [{ kind: "mark", name: sort.mark, desc }];
			if (sort.by === "summary") {
				return [{ kind: "summary", field: sort.field, text: this.resolved.texts.has(sort.field), desc }];
			}
			if (sort.by === "touchedAt" || sort.by === "madeAt") return [{ kind: "fact", field: sort.by, desc }];
			return [];
		});
		this.textSort = spec.sort.find(isText);
		const reads = new Set<string>(["name", "kind"]);
		for (const condition of conditionsOf(spec.where)) {
			if (condition.op === "since" || condition.op === "before") reads.add(condition.field);
			if (condition.op === "attention") reads.add("attention");
		}
		for (const sort of spec.sort) {
			if (sort.by === "summary") reads.add(`${SUMMARY}${sort.field}`);
			else if (sort.by !== "mark") reads.add(sort.by);
		}
		if (spec.group === "where") reads.add("where");
		this.reads = reads;
	}

	/**
	 * Takes spec `spec` (its registration changed: the same viewer, scope and `since`) resolved as `resolved`
	 * (`undefined`: it no longer resolves, and holds nothing); built again by the World.
	 */
	respec(spec: ViewSpec, resolved: Resolved | undefined): void {
		this.spec = spec;
		this.redeclare(resolved);
	}

	/** Whether it selects rows of workspace kind (`line`) or thing kind (`link`) `kind`. */
	selects(table: Candidate["table"], kind: string): boolean {
		if (table === "link") return this.resolved.thingKinds.has(kind);
		const { lineKinds } = this.resolved;
		return lineKinds === "every" || lineKinds.has(kind);
	}

	/** Whether it reads the viewer's mark `name`. */
	readsMark(name: string): boolean {
		return this.resolved.marks.has(name);
	}

	/** Its spec resolved again (`undefined`: it no longer resolves, and holds nothing); built again by the World. */
	redeclare(resolved: Resolved | undefined): void {
		this.#unresolved = resolved === undefined;
		this.resolved = resolved ?? NOTHING;
		// Its keys follow what the spec resolves to (a summary field a text or a number).
		this.#derive();
	}

	/**
	 * Builds its rows from scratch (on open, and when stale): its candidates evaluated, sorted once; its observers told
	 * the rows whole (also the same records: what they show may have changed; a window reads them whole, O(its rows)).
	 */
	build(): void {
		this.#clearTouches();
		const decorated: Decorated[] = [];
		if (!this.#unresolved) {
			for (const candidate of this.candidates()) {
				const ref = this.#evaluate(candidate);
				if (ref !== undefined) decorated.push(decorate(this, ref));
			}
		}
		decorated.sort(this.#sortOrder);
		this.rows = decorated.map(({ ref }) => ref);
		this.#tell(["r", this.rows]);
	}

	/** Tells each observer `op` (just made); one that throws is reported. */
	#tell(op: ViewOp): void {
		for (const observer of [...this.observers]) {
			try {
				observer(op, this.rows);
			} catch (error) {
				this.world.report(error);
			}
		}
	}

	/** Its candidates: a plan over the cache's indexes when `where` gives one, else every candidate under its scope. */
	*candidates(): Generator<Candidate> {
		const { c } = this.world;
		const scope = c.workspaces.get({ workspace: this.spec.under });
		if (scope === undefined) return;
		const planned = this.#plan(scope);
		if (planned !== undefined) {
			for (const id of planned) yield { table: "line", id };
			return;
		}
		yield* this.#candidatesUnder(scope, scope);
	}

	/**
	 * The plan of a `here` view of lines whose `where` is an `or` of plannable conditions: `since` on `touchedAt` walks
	 * the scope's lines newest first down to `since` (ordered index `recent`), `attention` reads index `attentive`, the
	 * viewer's marks its own map; the ids, each once. `undefined`: no plan.
	 */
	#plan(scope: WorkspaceLine): Set<string> | undefined {
		const where = this.spec.where;
		if (this.spec.depth !== "here" || this.resolved.thingKinds.size > 0 || where === undefined) return undefined;
		// An `and` plans through any one of its conditions (the row is evaluated against all of them anyway).
		if (where.op === "and") {
			for (const condition of where.of) {
				const ids = new Set<string>();
				if (this.#planOf(condition, scope, ids)) return ids;
			}
			return undefined;
		}
		const ids = new Set<string>();
		for (const condition of where.op === "or" ? where.of : [where]) {
			if (!this.#planOf(condition, scope, ids)) return undefined;
		}
		return ids;
	}

	#planOf(condition: Condition, scope: WorkspaceLine, ids: Set<string>): boolean {
		const { c } = this.world;
		const under = scope.workspace;
		const markedHere = (mark: string) => {
			for (const row of this.state.marks.get(mark)?.keys() ?? []) {
				if (c.workspaces.get({ workspace: row })?.parent === under) ids.add(row);
			}
		};
		switch (condition.op) {
			case "since": {
				if (condition.field !== "touchedAt") return false;
				for (const row of c.workspaces.ordered("recent").rows(under)) {
					if (row.touchedAt <= this.since) break;
					ids.add(row.workspace);
				}
				return true;
			}
			case "attention":
				for (const value of condition.values) {
					for (const row of c.workspaces.index("attentive").get(under, value).values()) ids.add(row.workspace);
				}
				return true;
			case "mine": {
				// Only a value other than the fallback has rows to read.
				const mark = this.resolved.marks.get(condition.mark)!;
				if (condition.value === mark.fallback) return false;
				markedHere(condition.mark);
				return true;
			}
			case "before":
				markedHere(condition.mark);
				return true;
		}
	}

	/** The candidates at or under line `line` (inside its scope `scope`) that its scope holds. */
	*#candidatesUnder(line: WorkspaceLine, scope: WorkspaceLine): Generator<Candidate> {
		const { c } = this.world;
		const here = this.spec.depth === "here";
		const { lineKinds } = this.resolved;
		const groups =
			lineKinds === "every"
				? [
						here
							? c.workspaces.index("children").get(scope.workspace)
							: c.workspaces.index("under").get(line.pathText),
					]
				: [...lineKinds].map((kind) =>
						here
							? c.workspaces.index("childrenOf").get(scope.workspace, kind)
							: c.workspaces.index("underOf").get(line.pathText, kind),
					);
		for (const rows of groups) {
			for (const row of rows.values())
				if (row.workspace !== scope.workspace) yield { table: "line", id: row.workspace };
		}
		if (this.resolved.thingKinds.size === 0) return;
		const places = here ? [scope] : c.workspaces.index("under").get(line.pathText).values();
		for (const place of places) {
			if (this.spec.depth === "below" && this.world.isLeaf(place.kind)) continue;
			for (const link of c.links.index("here").get(place.workspace).values()) {
				if (this.resolved.thingKinds.has(link.of)) yield { table: "link", thing: link.thing, at: place.workspace };
			}
		}
	}

	/**
	 * The candidates a change at line `line` (inside its scope, not its scope itself) can reach: the line and, for a
	 * deep view, every candidate under it.
	 */
	*candidatesAt(line: WorkspaceLine): Generator<Candidate> {
		yield { table: "line", id: line.workspace };
		if (this.spec.depth === "here") return;
		const scope = this.world.c.workspaces.get({ workspace: this.spec.under });
		if (scope !== undefined) yield* this.#candidatesUnder(line, scope);
	}

	/**
	 * Touches `candidate`: evaluated again at the next settle, or (`swap`: no field it reads changed) its new record
	 * only takes the old one's slot; a touch to evaluate wins over a swap.
	 */
	touch(candidate: Candidate, swap: boolean): void {
		const touch: Touch = { candidate, swap };
		if (candidate.table === "line") {
			const known = this.#lines.get(candidate.id);
			if (known === undefined) this.#touched++;
			else if (swap || !known.swap) return;
			this.#lines.set(candidate.id, touch);
			return;
		}
		let at = this.#links.get(candidate.thing);
		if (at === undefined) {
			at = new Map();
			this.#links.set(candidate.thing, at);
		}
		const known = at.get(candidate.at);
		if (known === undefined) this.#touched++;
		else if (swap || !known.swap) return;
		at.set(candidate.at, touch);
	}

	/** Moves `since` on: a later one only drops rows (each checked again), an earlier one builds again. */
	setSince(since: number): void {
		const earlier = since < this.since;
		this.since = since;
		if (earlier) {
			this.build();
			return;
		}
		for (const ref of this.rows) this.touch(candidateOf(ref), false);
		this.settle(NO_BEFORES);
	}

	/**
	 * Applies what was touched, one by one or in one pass (the file's head), its observers told each change.
	 * `befores`: the commit's rows and marks before it.
	 */
	settle(befores: Befores): void {
		const k = this.#touched;
		if (k === 0) return;
		// The view's size after the settle at most: an empty view filled by many rows is one sorted batch too.
		const n = this.rows.length + k;
		if (k * Math.log2(n + 1) > n) this.#pass();
		else this.#oneByOne(befores);
	}

	/**
	 * Each touched row found where it was (by its order before), evaluated now, and moved only if its order changed;
	 * each splice told right after it.
	 */
	#oneByOne(befores: Befores): void {
		const touches = this.#takeTouches();
		const rows = this.rows;
		const out: number[] = [];
		const inserts: Ref[] = [];
		this.old = befores;
		this.oldMarks = this.state.viewer.kind === "person" ? befores.marks.get(this.state.viewer.person) : undefined;
		const found = touches.map(({ candidate }) => {
			const old = this.#oldRef(candidate, befores);
			return old === undefined ? -1 : findIn(this, rows, old);
		});
		const olds = found.map((at) => (at >= 0 ? decorate(this, rows[at]!) : undefined));
		this.old = undefined;
		this.oldMarks = undefined;
		touches.forEach(({ candidate, swap }, i) => {
			const at = found[i]!;
			if (swap) {
				const now = this.#refOf(candidate);
				if (at >= 0 && now !== undefined) rows[at] = now;
				return;
			}
			const next = this.#evaluate(candidate);
			if (at < 0 && next === undefined) return;
			if (at >= 0 && next !== undefined && compareWith(this, next, olds[i]!) === 0) {
				// The same place: the record taken in its slot (a page sees a change only if a shown field did).
				rows[at] = next;
				this.#tell(["p", [], at, 1, [next]]);
				return;
			}
			if (at >= 0) out.push(at);
			if (next !== undefined) inserts.push(next);
		});
		out.sort((a, b) => b - a);
		for (const at of out) {
			rows.splice(at, 1);
			this.#tell(["p", [], at, 1, []]);
		}
		for (const ref of inserts) {
			const at = placeIn(this, rows, decorate(this, ref));
			rows.splice(at, 0, ref);
			this.#tell(["p", [], at, 0, [ref]]);
		}
	}

	/**
	 * One pass: every held row tested against the touched keys (a swap takes its new record, any other touched row is
	 * dropped), the dropped and the new ones evaluated, sorted, and merged back; told as the rows whole when anything
	 * changed.
	 */
	#pass(): void {
		this.counts.passes++;
		const lines = this.#lines;
		const links = this.#links;
		const kept: Ref[] = [];
		// A touched row held: what it shows may have changed though its record is the same (a link whose thing changed,
		// a mark behind it).
		let touchedHeld = false;
		for (const ref of this.rows) {
			const touch = isLink(ref) ? links.get(ref.thing)?.get(ref.workspace) : lines.get(ref.workspace);
			if (touch === undefined) kept.push(ref);
			else {
				if (!touch.swap) touchedHeld = true;
				if (touch.swap) kept.push(this.#refOf(touch.candidate) ?? ref);
			}
		}
		const added: Decorated[] = [];
		for (const { candidate, swap } of this.#takeTouches()) {
			if (swap) continue;
			const ref = this.#evaluate(candidate);
			if (ref !== undefined) added.push(decorate(this, ref));
		}
		added.sort(this.#sortOrder);
		const merged: Ref[] = [];
		let j = 0;
		for (const ref of kept) {
			while (j < added.length && compareWith(this, ref, added[j]!) > 0) merged.push(added[j++]!.ref);
			merged.push(ref);
		}
		while (j < added.length) merged.push(added[j++]!.ref);
		const before = this.rows;
		this.rows = merged;
		if (touchedHeld || !sameRefs(before, merged)) this.#tell(["r", merged]);
	}

	/** The touches, taken (each once), cleared. */
	#takeTouches(): Touch[] {
		const touches = [...this.#lines.values()];
		for (const at of this.#links.values()) touches.push(...at.values());
		this.#clearTouches();
		return touches;
	}

	#clearTouches(): void {
		this.#lines.clear();
		this.#links.clear();
		this.#touched = 0;
	}

	/** The record a candidate was before the commit: its line or link before (`befores`), else now. */
	#oldRef(candidate: Candidate, befores: Befores): Ref | undefined {
		if (candidate.table === "line") {
			return befores.lines.has(candidate.id) ? befores.lines.get(candidate.id) : this.#refOf(candidate);
		}
		const before = befores.links.get(candidate.thing);
		return before?.has(candidate.at) === true ? before.get(candidate.at) : this.#refOf(candidate);
	}

	/** The record of `candidate` now. */
	#refOf(candidate: Candidate): Ref | undefined {
		const { c } = this.world;
		return candidate.table === "line"
			? c.workspaces.get({ workspace: candidate.id })
			: c.links.get({ workspace: candidate.at, thing: candidate.thing });
	}

	/** Its row for `candidate` now: the record, or `undefined` (gone, out of scope, not seen, filtered out). */
	#evaluate(candidate: Candidate): Ref | undefined {
		this.counts.evaluated++;
		const { c } = this.world;
		if (candidate.table === "line") {
			const line = c.workspaces.get({ workspace: candidate.id });
			if (line === undefined || !this.selects("line", line.kind) || !this.#inScopeLine(line)) return undefined;
			if (!this.world.seesLine(this.state, line) && this.paths?.has(line.workspace) !== true) return undefined;
			return this.#kept(candidate.id, line) ? line : undefined;
		}
		const row = c.things.get({ thing: candidate.thing });
		if (row === undefined || !this.resolved.thingKinds.has(row.kind)) return undefined;
		const link = c.links.get({ workspace: candidate.at, thing: candidate.thing });
		const place = c.workspaces.get({ workspace: candidate.at });
		if (link === undefined || place === undefined || !this.#inScopeLink(place)) return undefined;
		if (!this.world.ownerSeesLink(this.state, row, candidate.at)) return undefined;
		return this.#kept(candidate.thing, row) ? link : undefined;
	}

	#inScopeLine(line: WorkspaceLine): boolean {
		if (this.spec.depth === "here") return line.parent === this.spec.under;
		if (line.workspace === this.spec.under) return false;
		const scope = this.world.c.workspaces.get({ workspace: this.spec.under });
		return scope !== undefined && line.pathText.startsWith(scope.pathText);
	}

	#inScopeLink(place: WorkspaceLine): boolean {
		if (this.spec.depth === "here") return place.workspace === this.spec.under;
		if (this.spec.depth === "below" && this.world.isLeaf(place.kind)) return false;
		const scope = this.world.c.workspaces.get({ workspace: this.spec.under });
		return scope !== undefined && place.pathText.startsWith(scope.pathText);
	}

	/** Whether `where` keeps the row `id` (a line's id, a link's thing), record `row`. */
	#kept(id: string, row: WorkspaceLine | ThingLine): boolean {
		const where = this.spec.where;
		if (where === undefined) return true;
		switch (where.op) {
			case "or":
				return where.of.some((each) => this.#test(each, id, row));
			case "and":
				return where.of.every((each) => this.#test(each, id, row));
			default:
				return this.#test(where, id, row);
		}
	}

	#test(condition: Condition, id: string, row: WorkspaceLine | ThingLine): boolean {
		switch (condition.op) {
			case "since": {
				const value = numberField(this, condition.field, row);
				return value !== undefined && value > this.since;
			}
			case "attention":
				return condition.values.includes(row.attention as Attention);
			case "mine":
				return markOn(this, condition.mark, id) === condition.value;
			case "before":
				return markBefore(this, condition.mark, condition.field, id, row);
		}
	}

	/** `row`'s summary as lists show it: in its kind's summary in use, read in that shape (`summaries.ts`), or none. */
	summaryOf(row: WorkspaceLine | ThingLine): Summary | null {
		return this.world.summaryOf(row);
	}

	/**
	 * The row a page shows for `ref` (a window's rows only): id, its order's fields (`SelectionRow`, as the comparisons
	 * read them), place, kind, name, facts, summary, marks it reads.
	 */
	project(ref: Ref): SelectionRow {
		const link = isLink(ref);
		const row = rowOf(this, ref)!;
		const id = link ? ref.thing : ref.workspace;
		const marks = this.#marksOn(id);
		const { g, n1, s1, n2, s2, t } = orderOf(this, ref);
		return {
			id: link ? linkKey(ref.thing, ref.workspace) : ref.workspace,
			g,
			m1: n1 === MISSING,
			n1: n1 === MISSING ? 0 : n1,
			s1,
			m2: n2 === MISSING,
			n2: n2 === MISSING ? 0 : n2,
			s2,
			t,
			parent: link ? ref.workspace : ref.parent,
			kind: row.kind,
			name: row.name,
			touchedAt: row.touchedAt,
			attention: row.attention as Attention,
			// A summary in its shape is the stored JSON (or its kind's migration of it), checked at its write.
			summary: this.summaryOf(row) as SelectionRow["summary"],
			marks,
		};
	}

	/**
	 * The row a children list shows for `line` (a children view holds lines only): present, with its facts and every
	 * mark its viewer has on it, where its viewer sees it; else inert (it leads toward their presence), with no fact.
	 */
	projectChild(line: WorkspaceLine): ChildRow {
		const { workspace: id, kind, name } = line;
		if (!this.world.seesLine(this.state, line)) return { id, kind, name, presence: INERT };
		return {
			id,
			kind,
			name,
			presence: {
				kind: "present",
				touchedAt: line.touchedAt,
				attention: line.attention as Attention,
				// A summary in its shape is the stored JSON (or its kind's migration of it), checked at its write.
				summary: this.summaryOf(line) as RowSummary,
				marks: this.#marksOn(id),
			},
		};
	}

	/**
	 * Every mark its viewer has stored on row `id`, by name: only the stored ones (a mark at its fallback is no mark the
	 * viewer has, and travels nowhere; conditions and sorts read the fallback through `#mark`).
	 */
	#marksOn(id: string): Record<string, MarkValue> {
		const marks: Record<string, MarkValue> = {};
		for (const name of this.resolved.marks.keys()) {
			const stored = this.state.marks.get(name)?.get(id);
			if (stored !== undefined) marks[name] = stored;
		}
		return marks;
	}
}

/** An inert child's presence: one value. */
const INERT: ChildRow["presence"] = { kind: "inert" };

/** Whether `before` and `after` hold the same records, in order. */
function sameRefs(before: readonly Ref[], after: readonly Ref[]): boolean {
	return before.length === after.length && before.every((ref, at) => ref === after[at]);
}

/** The candidate of a row a view holds. */
function candidateOf(ref: Ref): Candidate {
	return isLink(ref) ? { table: "link", thing: ref.thing, at: ref.workspace } : { table: "line", id: ref.workspace };
}

/** The conditions of `where`. */
export function conditionsOf(where: Where | undefined): readonly Condition[] {
	if (where === undefined) return [];
	return where.op === "or" || where.op === "and" ? where.of : [where];
}
