// What a factory declares with and what it is: `Self` and `StoreSelf` (the declarations an attempt takes while its factory
// runs), the factory types of the contract kinds, and the shapes `self.list` and `self.queries` hand out.

import type { Context } from "../../../context/index.ts";
import type {
	AdmittedOf,
	Contract,
	EventSource,
	Implementation,
	NamedQuery,
	ParamsOf,
	Schema,
} from "../../../contracts/index.ts";
import type { ShapeOf } from "../../../contracts/internal.ts";
import type { Principal } from "../../../data/index.ts";
import type { HandleOf, JsonObject, KeyedBy, StateDefinition, Tx } from "../../../documents/index.ts";
import type { JobDefinition, JobHandle, JobImplementation } from "../../../jobs/index.ts";
import type { JsonValue } from "../../../json.ts";
import type { Contribution, Registry, RegistryValue } from "../../../registries/index.ts";
import type { Writable } from "../../../state/index.ts";
import type { DeriveSource } from "../../../state/internal.ts";
import type { Columns, RowOf } from "../../../store/columns/columns.ts";
import type { Order } from "../../../store/expression/sql.ts";
import type { Query } from "../../../store/queries/query.ts";
import type { TableDefinition } from "../../../store/tables/table.ts";
import type { Table } from "../../../store/tables/table-handle.ts";
import type { NativeWatchable, Watchable } from "../../../watch.ts";
import type { Ctx } from "../../call-context/ctx.ts";
import type { ListOptions } from "../../queries/list.ts";
import type { QueriesOptions } from "../../queries/named-query.ts";
import type { Reference } from "../../reference/reference/shapes.ts";
import type { RoutineDeclarations } from "../../routines/routines.ts";
import type { FollowAttach } from "../follow.ts";
import type { Native, NativeCloseReason, NativeOptions } from "../native.ts";

/**
 * What a factory declares with. Declarations (`state`, `derive`, `get`, `registry`, `writable`, `events`, `retryOn`,
 * `open`, `on`, `onLive`, `job`; `table`, `query` and `contribute` in `StoreSelf`) are valid only while it runs. `P` is
 * the app's principal type, which the ctx of routine calls and job runs carry.
 */
export interface Self<P extends Principal = Principal> extends RoutineDeclarations<P> {
	/** This object's documents of `definition`, in memory for its life (across its attempts). */
	state<D extends StateDefinition<JsonObject, KeyedBy, false>>(definition: D): HandleOf<D>;
	/**
	 * A value computed from `sources` (JSON watchables and native ones: a `writable`, a registry value, `ref.state`) by
	 * the pure, synchronous `compute`; always JSON.
	 */
	derive<const S extends readonly (Watchable<unknown> | NativeWatchable<unknown>)[], T extends JsonValue>(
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
	): Watchable<T>;
	/** A reference to another object, live once this object is, released when it ends. */
	get<C extends Contract>(Type: C, params: ParamsOf<C>): Reference<C>;
	/**
	 * Registry `R`'s composed value as this plugin's version of `R` sees it: a declared dependency, as `get` is
	 * (the attempt parks until it has a usable value: `failed { waiting }` while it has none, woken when it has). Read
	 * `.value` at use; once live, a later failure of the registry keeps its last good value while every contribution it
	 * was built from is still in the table.
	 */
	registry<C, V>(R: Registry<C, V>): RegistryValue<V>;
	/**
	 * An in-process value this attempt sets (`set`, identity compared): a contribution, a derive source and an `on`
	 * source, never a state member; its watches end with the attempt, and `set` after its end throws `released`.
	 */
	writable<T>(initial: T): Writable<T>;
	/**
	 * An event source of this attempt (decision "Events: fire-and-forget members"), implementing an event member: `emit`
	 * delivers a JSON value once to each reference bound to the object before it, at the event flush (a microtask), after
	 * the state published before it; never kept, never folded, dropped for a holder that cannot keep up. Emits are no
	 * transaction work (`await self.tx(...)`, then `emit`); after the attempt's seal `emit` throws `released`.
	 */
	events<T>(): EventSource<T>;
	/**
	 * Wake signals: a new value of any of `sources` (registry values; constants never change) retries this object
	 * while it is failed, as `ref.retry()` does, and once more at once if its current activation fails. Followed from
	 * the factory's return until the next attempt's declaration or the object's end; failures wake nothing.
	 */
	retryOn(...sources: readonly (Watchable<unknown> | NativeWatchable<unknown>)[]): void;
	/**
	 * A native, opened during activation after the references are live and the earlier natives are open, and closed
	 * in reverse when the attempt ends. `open` gets a context aborted when the attempt is abandoned; `close` one aborted
	 * at the close timeout. Throw `broken(error)` from `open` when retrying is pointless.
	 */
	open<T>(
		open: (context: Context) => Promise<T>,
		close: (value: T, reason: NativeCloseReason, context: Context) => void | Promise<void>,
		options?: NativeOptions,
	): Native<T>;
	/** Runs `fn` as one transaction of this object (§9). */
	tx<R>(fn: (tx: Tx) => R | Promise<R>, context: Context): Promise<R>;
	/**
	 * A source following another runtime's synchronous observer (Durable's views, slice 6b §3): `attach` runs during
	 * activation once the natives opened (a rejection or `undefined` fails the activation `transient`), and the observer
	 * is detached when the attempt ends. Its runtime failing fails this object `transient`; its `ended` is final, the
	 * source keeping its last value. A state member, a derive source, an `on` source.
	 */
	follow<T>(attach: FollowAttach<T>): Watchable<T>;
	/**
	 * This object's job `definition` (§15), once per job name: `run` runs each started run outside transactions,
	 * `finish` records its outcome in one. Starts are taken once the object is live.
	 */
	job<A, R, S>(definition: JobDefinition<A, R, S>, implementation: JobImplementation<A, R, S, P>): JobHandle<A, R, S>;
	/**
	 * A named query read live (slice 14 §3): the first `range.first` rows of `query` for `args`, and whether a further
	 * row exists, as a JSON watchable. `args` may be a watchable of the arguments: the member shows the previous rows
	 * until the read for the new arguments has run. Opened once this object's dependencies are live; a commit that
	 * can change its rows runs it again in its step. Another object's query is read through its reference
	 * (`self.get(Store, {}).member.name`), the owner's own through what `self.queries` returned.
	 */
	liveQuery<T, A>(
		query: NamedQuery<T, A>,
		args: A | Watchable<A>,
		range: { readonly first: number },
	): Watchable<{ rows: T[]; more: boolean }>;
	/**
	 * The exact number of rows of a named query for `args`, live (slice 14 §3.1). Expensive, know what you are doing:
	 * every run reads every matching row, nothing caps it, and it runs again on every write to its tables except an
	 * `update` that assigns none of its condition's columns. Count what a key or an index bounds.
	 */
	count<T, A>(query: NamedQuery<T, A>, args: A | Watchable<A>): Watchable<number>;
	/**
	 * A list a screen loads more of (slice 14 §4): the rows of a named query in pages of `options.first` between
	 * fixed bookmarks, so loaded rows stay live, `more` sends only the new rows, and a row that moves leaves no gap
	 * and no duplicate. `name` is the list's within this object: its bookmarks survive a reload by it. One source,
	 * `[[namedQuery, args]]`; `args` may be a watchable of the arguments.
	 */
	list<T, A>(
		name: string,
		sources: readonly (readonly [NamedQuery<T, A>, A | Watchable<A>])[],
		options: ListOptions,
	): ListHandle<T>;
}

/** What `self.list` returns: the list's value for a state member, and `more` for a method. */
export type ListHandle<T> = {
	/** The loaded rows in order, and whether rows may follow them. */
	readonly value: Watchable<{ rows: T[]; moreAfter: boolean }>;
	/** Loads one more page behind the last one; resolves once its rows are in `value`. */
	more(context: Context): Promise<null>;
};

/** What a named query's builder returns: a query of the table (`C`, `K`), joined or not. */
export type BuiltQuery<C extends Columns, K extends readonly string[]> = {
	readonly table: TableDefinition<C, K>;
	readonly order: Order;
};

/** A named query's builder: a pure function of the query's arguments. */
export type QueryBuilder<C extends Columns, K extends readonly string[], A> = (args: A) => BuiltQuery<C, K>;

/**
 * The builders `self.queries` takes, by query name: a builder for a query the contract lists (the contract has its
 * argument schema), or `[argsSchema, builder]` for a query private to its owner.
 */
export type QueryBuilders<C extends Columns, K extends readonly string[], A> = {
	readonly [N in keyof A]: QueryBuilder<C, K, A[N]> | readonly [Schema, QueryBuilder<C, K, A[N]>];
};

/**
 * What the factory of a `local` type with empty params declares with: one object per host and type, so its data may
 * persist (P3). `P` as for `Self`.
 */
export interface StoreSelf<P extends Principal = Principal> extends Self<P> {
	/** This object's documents of `definition`: in memory for its life, or persisted in the host's store. */
	state<D extends StateDefinition<JsonObject, KeyedBy, boolean>>(definition: D): HandleOf<D>;
	/** This object's table `definition` in the host's store, once per table name. */
	table<C extends Columns, K extends readonly string[]>(definition: TableDefinition<C, K>): Table<C, K>;
	/**
	 * A live query (decision "Live queries over an object's own tables"): the rows of `q` (at most `limit`, in its
	 * order) over `table`, a table this factory declared, as a JSON watchable (a state member, a derive source). Run
	 * before the object goes live, and again in the commit step of every commit of this object that writes `table`
	 * (one query per such commit, bounded by `limit`; not for tables written hundreds of times a second). A limit is
	 * required (`invalid/args`).
	 */
	query<C extends Columns, K extends readonly string[]>(
		table: Table<C, K>,
		q: Query<C, K>,
		limit: number,
	): Watchable<RowOf<C>[]>;
	/**
	 * Named queries over `table`, a table this factory declared (slice 14 §3.1): one per entry of `builders`, each a
	 * pure function of its arguments returning a query of the table. What it returns implements a `queries` member of
	 * the contract (the queries listed there; the others are private to this object and bring their argument schema).
	 * `options.map` turns a row (and a joined query's partner) into the item readers get, from the columns `reads`
	 * (and `partnerReads`) list: a change of another column is no change of the item.
	 */
	queries<C extends Columns, K extends readonly string[], T, A extends { readonly [query: string]: unknown }>(
		table: Table<C, K>,
		options: QueriesOptions<RowOf<C>, T>,
		builders: QueryBuilders<C, K, A>,
	): { readonly [N in keyof A]: NamedQuery<T, A[N]> };
	/**
	 * Contributes `value` to registry `R` from the moment this object is live until it ends, fails or restarts (R21: a
	 * host-lifetime object): a plain value, or a Chord watchable of one (followed: its change recomposes). At most one
	 * per registry.
	 */
	contribute<C>(R: Registry<C, unknown>, value: Contribution<C>): void;
}

/** A key of a keyed member pinned on one instance, loaded: its source (mapped when older), and the release (once). */
export type PinnedKey = { readonly source: DeriveSource; readonly release: () => void };

/**
 * A factory: synchronous and declarative, run once per attempt. A remote one also gets the principal in its object's
 * identity and returns one variant, `{ variant, members }`; one of a contract that declares an `admission` gets the
 * admitted value after the principal (slice 14 §2.1: it selects the variant and the members, and `self.job` is
 * refused there). Methods get a `Ctx` for the app's principal type `P`.
 */
export type Factory<C extends Contract, P extends Principal = Principal> = ShapeOf<C>["kind"] extends "local"
	? (params: ParamsOf<C>, self: keyof ParamsOf<C> extends never ? StoreSelf<P> : Self<P>) => Implementation<C, Ctx<P>>
	: ShapeOf<C> extends { readonly admission: Schema }
		? (params: ParamsOf<C>, principal: P, admitted: AdmittedOf<C>, self: Self<P>) => Implementation<C, Ctx<P>>
		: (params: ParamsOf<C>, principal: P, self: Self<P>) => Implementation<C, Ctx<P>>;
