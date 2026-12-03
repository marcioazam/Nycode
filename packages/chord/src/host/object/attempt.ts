// Attempts (§6, §13, §14, §15): one activation of an object, a fresh instance each time. It is the `self` its factory
// declares with (handles to the object's documents and jobs, under its seal token); it runs the activation steps,
// each failing with its own kind; it takes the live object's calls and starts its routines and jobs; and it ends with
// its seal (slice 6a §1.3), the drain and the closes of its natives. A reload's restart drains it (decision "Reload
// restarts every affected object; old work finishes on old code"): its routines stop, it serves old work under its
// own contract, and it is sealed once that work settled. An attempt of an admitted type first runs its admission
// (`admission.ts`): it parks on the decision as on a dependency, hands its factory the admitted value, and follows
// the decision until its seal.
//
// `Attempt` is the one class that leaves this directory, and the `self` plugin code receives: it holds everything it
// keeps in one `#state` (`attempt/state.ts`) and each method hands it to the function that does the work
// (`attempt/{declarations,activation,parking,members,lifecycle}.ts`), so no internal member is a property of the
// `self`.

import type { TelemetryContext, TelemetrySpan } from "@nycode/telemetry";
import type { Context } from "../../context/index.ts";
import type { Contract, EventSource, NamedQuery, ParamsOf } from "../../contracts/index.ts";
import type { ChordError, FailureCause } from "../../data/index.ts";
import type { HandleOf, JsonObject, KeyedBy, StateDefinition, Tx } from "../../documents/index.ts";
import type { KeyDeclarer, KeyedSlot, KeySource } from "../../documents/internal.ts";
import type { JobDefinition, JobHandle, JobImplementation } from "../../jobs/index.ts";
import type { CutReason } from "../../jobs/internal.ts";
import type { JsonValue } from "../../json.ts";
import type { Contribution, Registry, RegistryValue } from "../../registries/index.ts";
import type { RegistryContribution, RegistryWaiter } from "../../registries/internal.ts";
import type { Writable } from "../../state/index.ts";
import type { DeriveSource } from "../../state/internal.ts";
import type { Columns, RowOf } from "../../store/columns/columns.ts";
import type { Query } from "../../store/queries/query.ts";
import type { TableDefinition } from "../../store/tables/table.ts";
import type { Table } from "../../store/tables/table-handle.ts";
import type { NativeWatchable, Watchable } from "../../watch.ts";
import type { Allowed } from "../admission/admission.ts";
import type { Caller } from "../call-context/ctx.ts";
import type { EventNode } from "../members/events.ts";
import type { KeyedBinding } from "../members/members.ts";
import type { ListOptions } from "../queries/list.ts";
import type { OwnQuery, QueriesOptions } from "../queries/named-query.ts";
import type { Reference } from "../reference/reference/shapes.ts";
import type { RetryWalk } from "../reference/reference/target.ts";
import type { OnHandler, OnLiveHandler, OnNativeHandler } from "../routines/routines.ts";
import { activate } from "./attempt/activation.ts";
import {
	declareAt,
	declareContribute,
	declareCount,
	declareDerive,
	declareEvents,
	declareFollow,
	declareGet,
	declareJob,
	declareList,
	declareLiveQuery,
	declareOpen,
	declareQueries,
	declareQuery,
	declareRegistry,
	declareRetryOn,
	declareState,
	declareTable,
	declareWritable,
} from "./attempt/declarations.ts";
import {
	beginAttemptDrain,
	closeAttempt,
	detachAttempt,
	drainAttemptCalls,
	goLive,
	releaseAttemptReferences,
	sealAttempt,
	stopAttemptRoutines,
} from "./attempt/lifecycle.ts";
import {
	callMethod,
	dropAdaptedVersion,
	eventNodeAt,
	keyedSlotOf,
	keyMappingAt,
	memberAtVersion,
	pinMemberKey,
	queryOf,
	stateMemberOf,
} from "./attempt/members.ts";
import { endActivation, firstCheck, retryParkedDependencies } from "./attempt/parking.ts";
import type { ListHandle, PinnedKey, QueryBuilders, StoreSelf } from "./attempt/self.ts";
import {
	type Activated,
	type Activation,
	AttemptState,
	type AttemptTrace,
	NONE,
	type NotLive,
} from "./attempt/state.ts";
import type { FollowAttach } from "./follow.ts";
import type { CloseFailed, Native, NativeCloseReason, NativeOptions } from "./native.ts";
import type { Served } from "./object/served.ts";
import type { ChordObject } from "./object.ts";

/**
 * One attempt of an object. Activation: factory, documents hydrated (the object's slots), tables prepared and live
 * queries run, references bound, then parked until every dependency is live (no timer: the deadline paused), then its
 * own steps: natives opened one after another, followed sources attached, members checked, derives computed; bounded
 * by the host's `readyTimeout`. Ending: sealed at once (calls aborted, its transactions refused and the one holding the
 * line discarded, its job invocations cut off), then the drain, the closes in reverse, derives and live queries
 * detached; its object releases its references. Documents and job runs stay on the object.
 */
export class Attempt implements StoreSelf, KeyDeclarer, RegistryWaiter {
	readonly #state: AttemptState;

	constructor(object: ChordObject, context: Context, trace: AttemptTrace) {
		this.#state = new AttemptState(this, object, context, trace);
	}

	state<D extends StateDefinition<JsonObject, KeyedBy, boolean>>(definition: D): HandleOf<D> {
		return declareState(this.#state, definition);
	}

	/** `handle.at(key)`: pins `key` of `slot` while this attempt's factory's pins are held, and returns its source. */
	at(slot: KeyedSlot, key: string): KeySource {
		return declareAt(this.#state, slot, key);
	}

	table<C extends Columns, K extends readonly string[]>(definition: TableDefinition<C, K>): Table<C, K> {
		return declareTable(this.#state, definition);
	}

	query<C extends Columns, K extends readonly string[]>(
		table: Table<C, K>,
		q: Query<C, K>,
		limit: number,
	): Watchable<RowOf<C>[]> {
		return declareQuery(this.#state, table, q, limit);
	}

	queries<C extends Columns, K extends readonly string[], T, A extends { readonly [query: string]: unknown }>(
		table: Table<C, K>,
		options: QueriesOptions<RowOf<C>, T>,
		builders: QueryBuilders<C, K, A>,
	): { readonly [N in keyof A]: NamedQuery<T, A[N]> } {
		return declareQueries(this.#state, table, options, builders);
	}

	liveQuery<T, A>(
		query: NamedQuery<T, A>,
		args: A | Watchable<A>,
		range: { readonly first: number },
	): Watchable<{ rows: T[]; more: boolean }> {
		return declareLiveQuery(this.#state, query, args, range);
	}

	count<T, A>(query: NamedQuery<T, A>, args: A | Watchable<A>): Watchable<number> {
		return declareCount(this.#state, query, args);
	}

	list<T, A>(
		name: string,
		sources: readonly (readonly [NamedQuery<T, A>, A | Watchable<A>])[],
		options: ListOptions,
	): ListHandle<T> {
		return declareList(this.#state, name, sources, options);
	}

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
	): Watchable<T> {
		return declareDerive(this.#state, sources, compute);
	}

	get<C extends Contract>(Type: C, params: ParamsOf<C>): Reference<C> {
		return declareGet(this.#state, Type, params);
	}

	registry<C, V>(R: Registry<C, V>): RegistryValue<V> {
		return declareRegistry(this.#state, R);
	}

	writable<T>(initial: T): Writable<T> {
		return declareWritable(this.#state, initial);
	}

	events<T>(): EventSource<T> {
		return declareEvents(this.#state);
	}

	retryOn(...sources: readonly (Watchable<unknown> | NativeWatchable<unknown>)[]): void {
		declareRetryOn(this.#state, sources);
	}

	contribute<C>(R: Registry<C, unknown>, value: Contribution<C>): void {
		declareContribute(this.#state, R, value);
	}

	open<T>(
		open: (context: Context) => Promise<T>,
		close: (value: T, reason: NativeCloseReason, context: Context) => void | Promise<void>,
		options: NativeOptions = {},
	): Native<T> {
		return declareOpen(this.#state, open, close, options);
	}

	tx<R>(fn: (tx: Tx) => R | Promise<R>, context: Context): Promise<R> {
		const { object, token } = this.#state;
		return object.documents.tx(fn, token, context);
	}

	follow<T>(attach: FollowAttach<T>): Watchable<T> {
		return declareFollow(this.#state, attach);
	}

	on<T>(source: Watchable<T>, fn: OnHandler<T>): void;
	on<T>(source: NativeWatchable<T>, fn: OnNativeHandler<T>): void;
	on(source: Watchable<unknown> | NativeWatchable<unknown>, fn: (...args: never[]) => void | Promise<void>): void {
		this.#state.assertDeclaring("on");
		this.#state.routines.on(source, fn);
	}

	onLive(fn: OnLiveHandler): void {
		this.#state.assertDeclaring("onLive");
		this.#state.routines.onLive(fn);
	}

	job<A, R, S>(definition: JobDefinition<A, R, S>, implementation: JobImplementation<A, R, S>): JobHandle<A, R, S> {
		return declareJob(this.#state, definition, implementation);
	}

	/**
	 * Activates once `ending` (the previous instance's) has finished; `readyTimeout` bounds both (an attempt abandoned
	 * while it waits has opened nothing). An admitted type's admission runs before that wait (slice 14 §2.2): only its
	 * factory waits for the previous instance's teardown.
	 */
	activate(ending: Promise<void> | undefined): Promise<Activation> {
		return activate(this.#state, ending);
	}

	/** What its admission allowed (its factory's value); `undefined` before its first allow and without an admission. */
	get admitted(): Allowed | undefined {
		return this.#state.admitted;
	}

	/** Whether it was sealed: its object lets a sealed attempt's admission go once a later one bound its requests. */
	get sealed(): boolean {
		return this.#state.token.sealed;
	}

	/** Releases what its admission declared (its references, registry reads, derives and live queries); once. */
	releaseAdmission(): void {
		this.#state.decision?.release();
	}

	/** Its current (or last) activation span; `undefined` when the host records nothing. */
	get activationSpan(): TelemetrySpan | undefined {
		return this.#state.activation?.span;
	}

	/**
	 * Its activation's outcome, as its object took it: its span ends with it (a failure's error and a transient one's
	 * backoff an event). An attempt still parked (its span ended `parked`) that fails or ends there records it in a short
	 * span linked to the parked one, as its resumed steps would run in one (review L4).
	 */
	activated(outcome: Activated): void {
		endActivation(this.#state, outcome);
	}

	/** Abandons the activation with `outcome` (once): its waits stop and the openers' contexts are aborted. */
	abandon(outcome: NotLive): void {
		this.#state.abandon(outcome);
	}

	/** The object went live: its jobs take starts and its routines start, in this turn; both stop when it is sealed. */
	live(): void {
		goLive(this.#state);
	}

	/** Its routines stop (their ctx aborted); their running calls are waited for by the drain. */
	stopRoutines(): void {
		stopAttemptRoutines(this.#state);
	}

	/**
	 * A restart drains it: from now on it serves old work (calls caused by calls on old attempts, routed by its object)
	 * until its seal, counted as the host's old work.
	 */
	beginDrain(): void {
		beginAttemptDrain(this.#state);
	}

	/** Whether a restart drains it and it is not sealed yet: old work runs on it. */
	get draining(): boolean {
		return this.#state.draining;
	}

	/**
	 * Waits until no call or routine call runs on it, routed old work included (it joins while the drain runs), or until
	 * `due` (`Date.now()` time; `drain_timeout` reported). Its end's drain then waits for them no more.
	 */
	drainCalls(due: number): Promise<void> {
		return drainAttemptCalls(this.#state, due);
	}

	/** The type it was made with: its contract and provider (old work and its consumers use it by that contract). */
	get served(): Served {
		return this.#state.served;
	}

	/** A reload started it: once live, its object retries its blocked job runs (slice 7b §8). */
	startedByReload(): void {
		this.#state.reload().started = true;
	}

	/** Whether a reload started it. */
	get reloadStarted(): boolean {
		return this.#state.reloaded?.started === true;
	}

	/** Whether its factory declared job `name`. */
	declaresJob(name: string): boolean {
		return this.#state.jobs.has(name);
	}

	/** Whether its factory opens natives (`self.open`): a restart's contributions then leave at its seal (F-b). */
	get opensNatives(): boolean {
		return this.#state.natives.length > 0;
	}

	/**
	 * Its first dependency check: why it parked (`parkedCause`), `undefined` when it went on (its dependencies live) or
	 * its activation ended before (its predecessor's references are released once it is done).
	 */
	get checked(): Promise<FailureCause | undefined> {
		return firstCheck(this.#state);
	}

	/** Whether it is parked on its dependencies (the dependency check runs). */
	get isParked(): boolean {
		return this.#state.parked !== undefined;
	}

	/** Its contributions, resolved by its activation: in the registries' tables while its object is live. */
	get contributions(): readonly RegistryContribution[] {
		return this.#state.registryDeclarations?.contributions ?? NONE;
	}

	/** The variant a remote object's factory chose; `undefined` for a local object. */
	get variant(): string | undefined {
		return this.#state.variant;
	}

	/** The state members, as Chord follows them. */
	get stateMembers(): ReadonlyMap<string, DeriveSource> {
		return this.#state.members!.state;
	}

	/**
	 * Calls a method for `caller`, bound at `version`: a method outside the variant fails `invalid/member` first (for an
	 * older version after its table's checks), then the arguments are checked against that version (L1) and mapped
	 * (Q10); the handler runs under a ctx aborted by the caller and by this attempt's end, admitted to the drain before
	 * it runs (`callMethod` in `attempt/members.ts` has the whole contract).
	 */
	call(
		method: string,
		args: unknown,
		context: Context,
		caller: Caller,
		version: number,
		parent: TelemetryContext,
	): Promise<unknown> {
		return callMethod(this.#state, method, args, context, caller, version, parent);
	}

	/**
	 * The keyed member `member`'s ultimate slot (slice 6a §12, rule 22: through re-exposures); an unknown one fails
	 * `invalid/member`.
	 */
	keyedMember(member: string): KeyedSlot {
		return keyedSlotOf(this.#state, member);
	}

	/** The named query `name` of its `queries` member `member`; an unknown one fails `invalid/member`. */
	queryMember(member: string, name: string): OwnQuery {
		return queryOf(this.#state, member, name);
	}

	/** The keyed members as checked: what each is (`KeyedBinding`), for the keys its object holds across attempts. */
	get keyedMembers(): ReadonlyMap<string, KeyedBinding> {
		return this.#state.members!.keyed;
	}

	/**
	 * State member `member` as a consumer of `version` follows it: its own member at its version, else its shared mapping
	 * for that version (`AdaptedMembers`); `invalid/member` outside the variant, `contract_mismatch` for a version or
	 * member its provider refuses.
	 */
	memberAt(member: string, version: number): DeriveSource {
		return memberAtVersion(this.#state, member, version);
	}

	/** How a consumer of `version` reads keyed member `member`'s documents: mapped when older (`undefined`: as they are). */
	keyMapping(member: string, version: number): ((current: JsonValue) => JsonValue) | undefined {
		return keyMappingAt(this.#state, member, version);
	}

	/**
	 * Pins `key` of keyed member `member` on this instance, loaded (its own slot's document, or the re-exposed reference's
	 * key), as a consumer of `version` reads it (mapped when older); `release` lets it go.
	 */
	pinKey(member: string, key: string, version: number, context: Context): Promise<PinnedKey> {
		return pinMemberKey(this.#state, member, key, version, context);
	}

	/** No consumer of `version` is left: its shared mapping goes. */
	dropVersion(version: number): void {
		dropAdaptedVersion(this.#state, version);
	}

	/**
	 * Event member `member`'s node as a binding of `version` taps it: its own at its version, else its shared mapping for
	 * that version; `undefined` outside the variant (or removed since that version), before the members check, and for a
	 * version its provider does not serve.
	 */
	eventNode(member: string, version: number): EventNode | undefined {
		return eventNodeAt(this.#state, member, version);
	}

	/** The state member `member`, as Chord follows it; one outside the variant fails `invalid/member`. */
	member(member: string): DeriveSource {
		return stateMemberOf(this.#state, member);
	}

	/**
	 * Ends the attempt at once (the seal fence): calls, openers and routines aborted with `error` (their callers
	 * rejected with it), its transactions refused and the one holding the line discarded, its job invocations cut off
	 * (an in-memory run ends `aborted` with `runs` as its reason: `reload` for a native restart, slice 7b §8); documents
	 * stay readable.
	 */
	seal(error: ChordError, runs: CutReason = "restart"): void {
		sealAttempt(this.#state, error, runs);
	}

	/**
	 * Tears a sealed attempt down: waits for its running handlers, routine calls and runs up to the host's
	 * `closeTimeout` (the drain), then closes its natives in reverse with `reason`. Resolves with the closes that threw.
	 */
	close(reason: NativeCloseReason): Promise<CloseFailed[]> {
		return closeAttempt(this.#state, reason);
	}

	/**
	 * Detaches its derives and live queries (once their object no longer needs them: reads throw `released`, their
	 * watches end; no commit re-runs the queries), its followed sources (their observers detached, their watches ended)
	 * and its writables (their watches ended).
	 */
	detach(): void {
		detachAttempt(this.#state);
	}

	/** Releases its references and registry reads. */
	releaseReferences(): void {
		releaseAttemptReferences(this.#state);
	}

	/** Its declaration of table `table` (SQL name), if it declared one. */
	declaredTable(table: string): TableDefinition | undefined {
		for (const handle of this.#state.tables.values()) if (handle.sql.table === table) return handle.definition;
		return undefined;
	}

	/**
	 * A dependency of this parked attempt changed (its state, its cause, its first outcome): it checks again after the
	 * batch that changed it, once however many changed.
	 */
	dependencyMoved(): void {
		this.#state.dependencyMoved();
	}

	/** A registry it is parked on closed with its host: the parked attempt ends with `error`. */
	closed(error: ChordError): void {
		this.#state.abandon({ kind: "ended", error });
	}

	/**
	 * `ref.retry()` on its parked object (`failed { waiting }`): passed on to every failed dependency (a broken or
	 * transient one retries, a parked one passes it on, a request waiting in an index is left alone), as a step of
	 * `walk`; then it checks again (a key that failed to load is loaded again).
	 */
	retryDependencies(walk: RetryWalk): void {
		retryParkedDependencies(this.#state, walk);
	}
}
