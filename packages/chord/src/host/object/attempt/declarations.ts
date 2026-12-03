// What a factory declares with `self` (§6, §9, §13, §15): documents, tables, live queries, named queries, readers and
// lists, derives, references, registry values, writables, events, wake signals, contributions, natives, followed
// sources and jobs. Each function checks that the factory is running (`assertDeclaring`) and records the declaration in
// the attempt's state (`AttemptState`); `Attempt` exposes them as the methods of `self`.

import type { Context } from "../../../context/index.ts";
import type { Contract, EventSource, NamedQuery, ParamsOf } from "../../../contracts/index.ts";
import type { ChordError } from "../../../data/index.ts";
import { checkParams } from "../../../data/internal.ts";
import type { HandleOf, JsonObject, KeyedBy, StateDefinition } from "../../../documents/index.ts";
import type { KeyedSlot, KeySource } from "../../../documents/internal.ts";
import type { JobDefinition, JobHandle, JobImplementation } from "../../../jobs/index.ts";
import { type AnyJobImplementation, Job } from "../../../jobs/internal.ts";
import type { JsonValue } from "../../../json.ts";
import type { Contribution, Registry, RegistryValue } from "../../../registries/index.ts";
import type { Writable } from "../../../state/index.ts";
import { Derive, WritableSource } from "../../../state/internal.ts";
import { checkExposedOnce } from "../../../store/columns/column-set.ts";
import type { Columns, RowOf } from "../../../store/columns/columns.ts";
import { tableSqlName } from "../../../store/expression/sql.ts";
import { checkLiveQuery, LiveQuery, type LiveTarget } from "../../../store/queries/live-query.ts";
import type { Query } from "../../../store/queries/query.ts";
import type { TableDefinition } from "../../../store/tables/table.ts";
import { type Table, TableHandle } from "../../../store/tables/table-handle.ts";
import type { NativeWatchable, Watchable, WatchEnd } from "../../../watch.ts";
import { refuseAdmittedJob } from "../../admission/admission.ts";
import type { HostError } from "../../host-types.ts";
import { OwnEventSource } from "../../members/events.ts";
import type { ListOptions } from "../../queries/list.ts";
import { NamedQueryHandle, OwnQuery, type QueriesOptions } from "../../queries/named-query.ts";
import {
	firstOf,
	listName,
	listReader,
	liveReader,
	namedBuilders,
	oneSource,
	type ReaderSite,
	readerSite,
	rowsReader,
	tableExpected,
	undeclaredTable,
} from "../../queries/read-declarations.ts";
import type { Reference } from "../../reference/reference/shapes.ts";
import { type FollowAttach, FollowSource } from "../follow.ts";
import { type Native, type NativeCloseReason, NativeHandle, type NativeOptions } from "../native.ts";
import { retrySource } from "../retry-on.ts";
import { followEnded } from "./lifecycle.ts";
import type { ListHandle, QueryBuilders } from "./self.ts";
import type { AttemptState } from "./state.ts";

/** `self.state`: documents of `definition`, persisted when it says so. */
export function declareState<D extends StateDefinition<JsonObject, KeyedBy, boolean>>(
	s: AttemptState,
	definition: D,
): HandleOf<D> {
	s.assertDeclaring("state");
	const what = `state "${definition.name}"`;
	if (s.declared.has(definition.name)) throw new Error(`${s.object.label}: ${what} is declared twice`);
	if (definition.persist) {
		s.assertPersistable(what);
		s.object.claimDocuments("chord");
	}
	s.declared.set(definition.name, definition);
	return s.object.documents.declare(definition, s.token, s.attempt);
}

/** `handle.at(key)`: pins `key` of `slot` while this attempt's factory's pins are held, and returns its source. */
export function declareAt(s: AttemptState, slot: KeyedSlot, key: string): KeySource {
	s.assertDeclaring("state(...).at");
	s.pins.push(slot.pin(key, s.opening));
	return slot.source(key);
}

/** `self.table`: a table of the host's store, once per name. */
export function declareTable<C extends Columns, K extends readonly string[]>(
	s: AttemptState,
	definition: TableDefinition<C, K>,
): Table<C, K> {
	s.assertDeclaring("table");
	const { object } = s;
	const { served, label } = object;
	const store = s.assertPersistable(`table "${definition.name}"`);
	if (s.tables.has(definition.name)) throw new Error(`${label}: table "${definition.name}" is declared twice`);
	checkExposedOnce(
		definition,
		[...s.tables.values()].map((declared) => declared.definition),
		label,
	);
	const sqlName = tableSqlName(served.contract.name, definition.name);
	object.claimTable(sqlName);
	const owner = {
		label,
		scope: object.documents,
		assertLive: () => object.documents.assertLive(),
		fail: (error: ChordError) => object.failLive(s.attempt, { kind: "broken", error }),
	};
	// The handle's rows are the definition's, typed by `C` and `K`.
	const handle = new TableHandle(definition as unknown as TableDefinition, sqlName, store, owner);
	s.tables.set(definition.name, handle);
	return handle as unknown as Table<C, K>;
}

/** `self.query`: a live query over a table this attempt declared, run at activation and in every commit that writes it. */
export function declareQuery<C extends Columns, K extends readonly string[]>(
	s: AttemptState,
	table: Table<C, K>,
	q: Query<C, K>,
	limit: number,
): Watchable<RowOf<C>[]> {
	s.assertDeclaring("query");
	const { host, label } = s.object;
	// Plugin code may pass any table: only a handle this attempt declared is taken (its object's own table).
	const handle: unknown = table;
	if (handle instanceof NamedQueryHandle) throw tableExpected(label);
	if (!(handle instanceof TableHandle) || s.tables.get(handle.definition.name) !== handle) {
		throw undeclaredTable(label, "query");
	}
	checkLiveQuery(handle.definition, q as unknown as Query, limit, label);
	const owner = {
		label,
		report: (error: unknown) =>
			host.report({ kind: "query_failed", object: label, query: handle.definition.name, error }),
	};
	const { rows } = handle.definition;
	// The owner's window: its value the rows themselves.
	const live = new LiveQuery({ store: handle.store, batch: host.batch }, owner, {
		kind: "rows",
		// Checked above: a positive integer.
		range: { limit: limit as number },
		present: (items) => items,
	});
	const target: LiveTarget = {
		// The query is of `handle`'s table (checked above); every column of the row is read.
		spec: { query: q as unknown as Query, table: handle.sql.table, projection: {}, owner: handle },
		// A table's rows hold its columns' values: scalars and JSON.
		decode: (stored, context) => rows.decode(stored, context) as JsonValue,
	};
	s.queries.push({ live, target });
	// Its rows are the table's, typed by `C`.
	return live as unknown as Watchable<RowOf<C>[]>;
}

/** `self.queries`: the named queries over a table this attempt declared, one per builder. */
export function declareQueries<
	C extends Columns,
	K extends readonly string[],
	T,
	A extends { readonly [query: string]: unknown },
>(
	s: AttemptState,
	table: Table<C, K>,
	options: QueriesOptions<RowOf<C>, T>,
	builders: QueryBuilders<C, K, A>,
): { readonly [N in keyof A]: NamedQuery<T, A[N]> } {
	s.assertDeclaring("queries");
	const { label } = s.object;
	// Plugin code may pass any table: only a handle this attempt declared is taken (its object's own table).
	const handle: unknown = table;
	if (!(handle instanceof TableHandle) || s.tables.get(handle.definition.name) !== handle) {
		throw undeclaredTable(label, "queries");
	}
	// The mapping is the plugin's, typed by the table's rows; Chord hands it decoded rows.
	const mapped = options as QueriesOptions<unknown, unknown>;
	const named = namedBuilders(label, builders).map(
		({ name, builder, args }) => [name, new OwnQuery(label, name, handle, builder, mapped, args)] as const,
	);
	// One named query per builder, typed by the mapping's items and the builders' arguments.
	return Object.fromEntries(named) as unknown as { readonly [N in keyof A]: NamedQuery<T, A[N]> };
}

/** `self.liveQuery`: a named query read live, opened once the dependencies are live. */
export function declareLiveQuery<T, A>(
	s: AttemptState,
	query: NamedQuery<T, A>,
	args: A | Watchable<A>,
	range: { readonly first: number },
): Watchable<{ rows: T[]; more: boolean }> {
	s.assertDeclaring("liveQuery");
	const { reader, source } = rowsReader(siteOf(s), query, args, range);
	s.readers.push(reader);
	// Its value is what `present` builds from the query's items.
	return source as unknown as Watchable<{ rows: T[]; more: boolean }>;
}

/** `self.count`: the exact number of rows of a named query, live. */
export function declareCount<T, A>(
	s: AttemptState,
	query: NamedQuery<T, A>,
	args: A | Watchable<A>,
): Watchable<number> {
	s.assertDeclaring("count");
	const { reader, source } = liveReader(siteOf(s), "count", query, args, { kind: "count" });
	s.readers.push(reader);
	// A count's value is its number.
	return source as unknown as Watchable<number>;
}

/** `self.list`: a list of a named query's rows in pages, its bookmarks kept by its object across attempts. */
export function declareList<T, A>(
	s: AttemptState,
	name: string,
	sources: readonly (readonly [NamedQuery<T, A>, A | Watchable<A>])[],
	options: ListOptions,
): ListHandle<T> {
	s.assertDeclaring("list");
	const at = siteOf(s);
	const first = firstOf(at.label, "list", options);
	const source = oneSource(at.label, sources);
	// Checked last: a list refused for another reason does not take its name.
	const listed = listName(at.label, name, s.listed);
	const { reader, list } = listReader(at, listed, source, first, s.object.listMemory(listed));
	s.readers.push(reader);
	// Its value is `{ rows, moreAfter }` of the query's items.
	return { value: list as unknown as Watchable<{ rows: T[]; moreAfter: boolean }>, more: (ctx) => list.more(ctx) };
}

/** Where this attempt's readers live. */
function siteOf(s: AttemptState): ReaderSite {
	const { host, label } = s.object;
	return readerSite(host, label, () => s.dependencyMoved());
}

/** `self.derive`: a value computed from `sources`. */
export function declareDerive<
	const S extends readonly (Watchable<unknown> | NativeWatchable<unknown>)[],
	T extends JsonValue,
>(
	s: AttemptState,
	sources: S,
	compute: (
		values: {
			readonly [I in keyof S]: S[I] extends Watchable<infer V>
				? V
				: S[I] extends NativeWatchable<infer V>
					? V
					: never;
		},
	) => T,
): Watchable<T> {
	s.assertDeclaring("derive");
	// The values are the sources' values, in order; the result is `T`.
	const derive = new Derive(sources, compute as (values: readonly unknown[]) => T, s.object.host.batch);
	s.derives.push(derive);
	return derive as unknown as Watchable<T>;
}

/** `self.get`: a reference to another object, bound during activation. */
export function declareGet<C extends Contract>(s: AttemptState, Type: C, params: ParamsOf<C>): Reference<C> {
	s.assertDeclaring("get");
	const { host } = s.object;
	const checked = checkParams(Type, params, s.opening);
	const binding = host.reference(Type, s.object, s.caller(), {});
	s.references.push({ binding, contract: Type, params: checked });
	s.dependencies ??= [];
	s.dependencies.push({ kind: "reference", binding });
	// The binding was built from `Type`'s members.
	return binding.reference as Reference<C>;
}

/** `self.registry`: a registry's composed value, a dependency of the attempt. */
export function declareRegistry<C, V>(s: AttemptState, R: Registry<C, V>): RegistryValue<V> {
	s.assertDeclaring("registry");
	const value = s.object.host.registryRecord(R.name).value(R.version);
	s.dependencies ??= [];
	s.dependencies.push({ kind: "registry", value });
	// Its values are the composition as `R`'s version has it, `V`.
	return value as RegistryValue<V>;
}

/** `self.writable`: an in-process value the attempt sets; its watches end with it. */
export function declareWritable<T>(s: AttemptState, initial: T): Writable<T> {
	s.assertDeclaring("writable");
	const owner = {
		context: s.context,
		assertUsable: () => {
			if (s.token.sealed) throw s.object.ended();
		},
	};
	const writable = new WritableSource(initial, owner, s.object.host.batch);
	s.declarations().writables.push(writable);
	return writable;
}

/** `self.events`: an event source of the attempt, detached at its end. */
export function declareEvents<T>(s: AttemptState): EventSource<T> {
	s.assertDeclaring("events");
	const { object } = s;
	s.sourceOwner ??= {
		events: object.host.events,
		sealed: () => (s.token.sealed ? object.ended() : undefined),
	};
	const source = new OwnEventSource(s.sourceOwner);
	s.sources ??= [];
	s.sources.push(source);
	// Its values are `T`: JSON the object emits, never validated (as state).
	return source as unknown as EventSource<T>;
}

/** `self.retryOn`: the wake signals its object follows after the factory returned. */
export function declareRetryOn(
	s: AttemptState,
	sources: readonly (Watchable<unknown> | NativeWatchable<unknown>)[],
): void {
	s.assertDeclaring("retryOn");
	const { retrySources } = s.declarations();
	for (const source of sources) retrySources.push(retrySource(source, s.object.label));
}

/** `self.contribute`: a value contributed to a registry while the object is live (host-lifetime local types only). */
export function declareContribute<C>(s: AttemptState, R: Registry<C, unknown>, value: Contribution<C>): void {
	s.assertDeclaring("contribute");
	const { served, label } = s.object;
	// R21: the types allow it only to host-lifetime objects; plugin code is bundled without type checks.
	if (served.kind !== "local" || !served.hostLifetime) {
		throw new Error(`${label}: self.contribute is valid only in a local type with empty params`);
	}
	const { declared } = s.declarations();
	if (declared.some(({ registry }) => registry.name === R.name)) {
		throw new Error(`${label}: registry ${R.name} is contributed to twice`);
	}
	declared.push({ registry: R as Registry<unknown, unknown>, value });
}

/** `self.open`: a native opened during activation and closed in reverse when the attempt ends. */
export function declareOpen<T>(
	s: AttemptState,
	open: (context: Context) => Promise<T>,
	close: (value: T, reason: NativeCloseReason, context: Context) => void | Promise<void>,
	options: NativeOptions,
): Native<T> {
	s.assertDeclaring("open");
	const { host, label, served } = s.object;
	const closeTimeout = options.closeTimeout ?? host.timeouts.close;
	const owner = {
		object: label,
		type: served.contract.name,
		position: s.natives.length + 1,
		context: s.context,
		telemetry: host.telemetry,
		host: host.spanHost,
		report: (error: HostError) => host.report(error),
	};
	const native = new NativeHandle(open, close, closeTimeout, owner);
	s.natives.push(native);
	return native;
}

/** `self.follow`: a source following another runtime's observer, attached during activation. */
export function declareFollow<T>(s: AttemptState, attach: FollowAttach<T>): Watchable<T> {
	s.assertDeclaring("follow");
	const { object } = s;
	const owner = { label: object.label, context: s.context, ended: (end: WatchEnd) => followEnded(s, end) };
	// The source holds what the runtime gives it, `T`, as Chord's JSON sources do.
	const source = new FollowSource(attach as unknown as FollowAttach<JsonValue>, owner, object.host.batch);
	s.follows.push(source);
	return source as unknown as Watchable<T>;
}

/** `self.job`: a job of the object, once per name; its runs are admitted to the attempt's drain. */
export function declareJob<A, R, S>(
	s: AttemptState,
	definition: JobDefinition<A, R, S>,
	implementation: JobImplementation<A, R, S>,
): JobHandle<A, R, S> {
	s.assertDeclaring("job");
	const { object } = s;
	refuseAdmittedJob(s.served, object.label);
	if (s.jobs.has(definition.name)) {
		throw new Error(`${object.label}: job "${definition.name}" is declared twice`);
	}
	if (definition.persist !== undefined) {
		s.assertPersistable(`job "${definition.name}"`);
		object.claimDocuments("chord.jobs");
		object.claimDocuments("chord.job-states");
	}
	const owner = {
		host: object.host,
		caller: s.caller(),
		context: s.context,
		signal: s.abort.signal,
		token: s.token,
		documents: object.documents,
		admit: (running: Promise<unknown>, cleanup?: () => void) => s.admit(s.running, running, cleanup),
		admitRun: (running: Promise<unknown>, cleanup: () => void) => {
			s.runs ??= new Map();
			s.admit(s.runs, running, cleanup);
		},
	};
	// The job keeps its runs as JSON and calls the implementation with them; the handle types them again.
	const records = object.jobRecords(definition as JobDefinition<unknown, unknown, unknown>);
	const job = new Job(records, implementation as unknown as AnyJobImplementation, owner);
	s.jobs.set(definition.name, job);
	return job as unknown as JobHandle<A, R, S>;
}
