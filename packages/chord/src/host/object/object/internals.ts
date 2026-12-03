// The state of one object (see `ChordObject`): every field it keeps across its attempts, in one object that
// `ChordObject` holds in a `#` field and the modules of this directory work on, and the few operations every one of
// them needs (telling its holders, settling its first outcome, withdrawing contributions). Nothing here is a property of
// the object that the host, references or plugin code can reach.

import type { TelemetryContext } from "@nycode/telemetry";
import type { Context } from "../../../context/index.ts";
import { ChordError, type FailureCause } from "../../../data/index.ts";
import { sameCause } from "../../../data/internal.ts";
import type { Documents } from "../../../documents/internal.ts";
import type { JobRecords } from "../../../jobs/internal.ts";
import type { RegistryContribution } from "../../../registries/internal.ts";
import type { Caller } from "../../call-context/ctx.ts";
import type { AnyHost } from "../../host.ts";
import type { ListMemory } from "../../queries/list.ts";
import type { Ended, Failed, RefState } from "../../reference/ref-state.ts";
import type { Readiness } from "../../reload/readiness.ts";
import { Attempt } from "../attempt.ts";
import type { Dependency } from "../dependencies.ts";
import type { CloseFailed, NativeCloseReason } from "../native.ts";
import type { ChordObject } from "../object.ts";
import type { RetryWakes } from "../retry-on.ts";
import type { Holder } from "./holder.ts";
import type { Served } from "./served.ts";

/**
 * Where an object stands. `waiting`: for its identity's backoff window before its first attempt. `activating` has what
 * its references show: `loading`, or `failed { waiting }` while its attempt is parked on a failed dependency. `failed`
 * has the state its references show.
 */
export type ObjectState =
	| { readonly kind: "waiting" }
	| {
			readonly kind: "activating";
			readonly attempt: Attempt;
			readonly shown: RefState;
	  }
	| { readonly kind: "live"; readonly attempt: Attempt }
	| { readonly kind: "failed"; readonly failure: Failed }
	| { readonly kind: "ended"; readonly ended: Ended };

/**
 * What an ended object still has to do once its previous teardowns finished (`previous`): drain and close its attempt;
 * then drop its documents and job runs (`end` alone).
 */
export type Teardown =
	| { readonly kind: "none" }
	| { readonly kind: "end"; readonly previous: Promise<void> | undefined }
	| { readonly kind: "close"; readonly attempt: Attempt; readonly previous: Promise<void> | undefined };

/** How an object ends: by an end (its last reference, revocation, the host closing) or by its type's removal. */
export type Ending =
	| { readonly kind: "end"; readonly error: ChordError }
	| { readonly kind: "removed"; readonly error: ChordError; readonly cause: FailureCause };

export const END: NativeCloseReason = { kind: "end" };

export const CLOSE: NativeCloseReason = { kind: "close" };

export const RELOAD: NativeCloseReason = { kind: "reload" };

/** No dependencies waited for: the shared empty list. */
export const NO_DEPENDENCIES: readonly Dependency[] = [];

/** No contributions leaving: the shared empty list. */
export const NO_CONTRIBUTIONS: readonly RegistryContribution[] = [];

/** Whether two states of a reference say the same: the same object, or failures with the same cause (by value). */
export function sameState(a: RefState, b: RefState): boolean {
	if (a === b) return true;
	return a.kind === "failed" && b.kind === "failed" && a.retryAt === b.retryAt && sameCause(a.cause, b.cause);
}

/**
 * The state of one object: plain fields the modules of this directory read and write, and the operations that only
 * touch those fields. Held by `ChordObject` in a `#` field; it never leaves the directory.
 */
export class ObjectInternals {
	/** The `ChordObject` itself: the identity the host, its references and its attempts know it by. */
	readonly object: ChordObject;
	/** The context of every attempt: its creator's, without the creator's cancellation. */
	readonly context: Context;
	/**
	 * What its next attempt's activation span links to: its first trigger (the span that created it, a hold's carrier),
	 * then the last attempt's span (a retry's trigger).
	 */
	trigger: TelemetryContext;
	/** Its attempts so far (the activation span's `attempt`). */
	attempts = 0;
	/** Its job runs by job name, across its attempts. */
	readonly jobs = new Map<string, JobRecords>();
	/** This instance's id (uuidv7), minted at its first attempt: a restarted object is a new instance (D4). */
	instance: string | undefined;
	state: ObjectState = { kind: "waiting" };
	/** References and holds of this object. */
	readonly holders = new Set<Holder>();
	/** The dependencies its parked attempt waits for; their objects are followed to find cycles (Q5). */
	waitingFor: readonly Dependency[] = NO_DEPENDENCIES;
	/**
	 * Its first outcome (decision (a)): live, failed, parked with no blocker here still without one, or ended; once.
	 * The promise is made by the first who waits for it (the start barrier, for host-lifetime objects).
	 */
	firstOutcome: PromiseWithResolvers<void> | undefined;
	hasFirstOutcome = false;
	/** The error of the last failed attempt, or the last cause a parked attempt showed, until one goes live. */
	lastFailure: ChordError | undefined;
	/** Ends the object when its type's `linger` passed after its last reference; cleared by a new one. */
	lingering: ReturnType<typeof setTimeout> | undefined;
	/** Its running and finishing job runs: they keep it alive like references (D4), without being references. */
	runs = 0;
	/**
	 * The instance its references follow (`followed`): the live one, or the last one that went live while it still
	 * changes after a failure or during a restart (references take their last values from it when it stops);
	 * `undefined` before the first went live and once it stopped changing.
	 */
	exposed: Attempt | undefined;
	/**
	 * Whether references still follow `exposed`, which may still change: while it is live, while a restart keeps it
	 * open for old work, or failed live until the commits admitted before it published (every member, its own and
	 * re-exposed ones: audit A10); not once it stopped changing.
	 */
	following = false;
	/** The one timer storing its jobs' held state changes by their earliest deadline (D8), while one is held. */
	flush: { readonly deadline: number; readonly timer: ReturnType<typeof setTimeout> } | undefined;
	/** Its wake signals (`retryOn`), the last attempt's declaration; made by the first. */
	wakes: RetryWakes | undefined;
	/**
	 * A restart's old attempt while it is open (until it stopped changing): old work runs on it, and consumers whose
	 * version it binds see it live (decision "Reload restarts every affected object", rules 2 and 5).
	 */
	old: Attempt | undefined;
	/**
	 * A restart's old attempt without natives whose contributions stay in the tables until its successor is live (F-c),
	 * replaced there in one batch; they leave if the successor fails, parks on a failure or the object ends.
	 */
	kept: Attempt | undefined;
	/** A restart's readiness, until its successor's first dependency check. */
	readiness: Readiness | undefined;
	/** A restart's successor that shows its readiness's failures, until the old attempt ended. */
	showsReadiness: Attempt | undefined;
	/** Starts a restart's readiness and successor, once every fate of its reload started (`startSuccessor`). */
	startSuccessor: (() => void) | undefined;
	/** The objects whose gate its activation's opener waits at now: its wait edges for reload cycles. */
	gateWaits: Set<ChordObject> | undefined;
	/** Resolves at its next change of state, for calls waiting at the gate; made by the first one. */
	changed: PromiseWithResolvers<void> | undefined;
	/** What its lists keep across its attempts (slice 14 §4), by list name; made by the first list. */
	lists: Map<string, ListMemory> | undefined;
	/**
	 * The attempts whose admission holds its requests, in the order they bound them (slice 14 §2.2, rule 4): a sealed
	 * one's are released once a later one bound its own, so a source held only by admissions never ends across a
	 * rebuild. Made by the first (admitted types only).
	 */
	admissions: Attempt[] | undefined;
	/**
	 * Whether presence lists show an admitted object's holders (§19): from its first allow until a denial. Always true
	 * for a type without an admission.
	 */
	allowed: boolean;

	constructor(object: ChordObject, context: Context, trigger: TelemetryContext, allowed: boolean) {
		this.object = object;
		this.context = context;
		this.trigger = trigger;
		this.allowed = allowed;
	}

	get host(): AnyHost {
		return this.object.host;
	}

	get label(): string {
		return this.object.label;
	}

	get identity(): string {
		return this.object.identity;
	}

	get documents(): Documents {
		return this.object.documents;
	}

	/** Its served type: replaced by a reload that restarts or retries it. */
	get served(): Served {
		return this.object.served;
	}

	/**
	 * A restart's old attempt while it is open (draining, not sealed yet): old work runs on it, and consumers whose
	 * version it binds see it as the live instance; `undefined` otherwise.
	 */
	get openOldAttempt(): Attempt | undefined {
		const { old } = this;
		return old?.draining ? old : undefined;
	}

	/** The `released` error of this object. */
	ended(): ChordError {
		return new ChordError({ code: "released", reason: "ended", message: `${this.label}: ended` });
	}

	/** Whom its own requests act as: the host for a local object, its principal for a remote one. */
	caller(): Caller {
		const { host, served, principal } = this.object;
		return { principal: served.kind === "remote" ? principal : host.principal, incarnation: host.incarnation };
	}

	/** Its next attempt, its activation span linked to the trigger of the last (or its first trigger). */
	newAttempt(): Attempt {
		return new Attempt(this.object, this.context, { trigger: this.trigger, attempt: ++this.attempts });
	}

	/**
	 * The live attempt, or a restart's open old attempt (its consumers saw it live); `not_ready` before the object went
	 * live and while it activates again, the cause while failed, `released` once it ended.
	 */
	liveAttempt(): Attempt {
		const { state } = this;
		if (state.kind === "live") return state.attempt;
		const old = this.openOldAttempt;
		if (old !== undefined && state.kind === "activating") return old;
		if (state.kind === "ended") throw this.ended();
		if (state.kind === "failed") throw state.failure.cause.error;
		throw new ChordError({ code: "not_ready", message: `${this.label}: not live yet` });
	}

	/** Tells every holder that the state changed: references first follow what it shows now (`followed`). */
	notify(): void {
		this.wakeGate();
		const holders = [...this.holders];
		// In one batch when some reference's members move (one frame each, a diamond over several sees one change); no
		// commit at all for references that used none (activation churn).
		const retarget = (): void => {
			for (const holder of holders) holder.retarget();
		};
		if (holders.some((holder) => holder.following)) this.host.batch.within(retarget, this.context);
		else retarget();
		for (const holder of holders) holder.moved();
	}

	/** Calls waiting at the gate check the state again. */
	wakeGate(): void {
		this.changed?.resolve();
		this.changed = undefined;
	}

	/** The settlement of its first outcome (once): dependents parked on it check their first pass again. */
	settleFirstOutcome(): void {
		if (this.hasFirstOutcome) return;
		this.hasFirstOutcome = true;
		this.firstOutcome?.resolve();
		this.firstOutcome = undefined;
		for (const holder of this.holders) holder.dependent?.dependencyMoved();
	}

	/** Its linger timer stops (a new holder, its expiry, its end): no longer counted as lingering. */
	stopLingering(): void {
		if (this.lingering === undefined) return;
		clearTimeout(this.lingering);
		this.lingering = undefined;
		this.host.count("lingering", -1);
	}

	/** The contributions a restart kept for its successor leave the tables (F-c): it will not take them over now. */
	dropKept(): void {
		const { kept } = this;
		if (kept === undefined) return;
		this.kept = undefined;
		this.withdraw(kept);
	}

	/**
	 * The live attempt `attempt` leaves the registries' tables (it fails or ends), inside a batch; a composition this
	 * leaving makes wakes no wake signal of this object.
	 */
	withdraw(attempt: Attempt): void {
		const { contributions } = attempt;
		if (contributions.length === 0) return;
		const { batch } = this.host;
		const { wakes } = this;
		batch.within(() => {
			if (wakes !== undefined) {
				wakes.leaving = true;
				batch.flushing(() => {
					wakes.leaving = false;
				});
			}
			for (const contribution of contributions) contribution.record.remove(contribution);
		}, this.context);
	}

	/**
	 * `attempt`, the instance shown, stopped changing (a live failure's admitted commits published, a restart's old
	 * attempt sealed): its references take their last values from it, holds leave it, and the object lets it go (a
	 * reference made later never attached to it: it takes nothing from it).
	 */
	stopFollowing(attempt: Attempt): void {
		if (this.old === attempt) this.old = undefined;
		if (this.exposed !== attempt || !this.following) return;
		this.following = false;
		this.notify();
		// Its references took their values (`notify` retargets them at once): a failed object keeps no ended instance.
		this.exposed = undefined;
	}

	/** An admitted object is denied: presence lists its holders no more, until its next allow (§19). */
	disallow(): void {
		if (!this.allowed) return;
		this.host.unreferenced(this.object, this.holders, this.context);
		this.allowed = false;
	}

	/** Reports the close failures of a teardown nobody waits for. */
	async reported(closing: Promise<CloseFailed[]>): Promise<void> {
		for (const failure of await closing) this.host.report(failure);
	}
}
