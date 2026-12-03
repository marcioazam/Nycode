// How an attempt waits and what its activation span records (dependency model §3, slice 14 §3.2): parking on its
// dependencies, its admission or its readers with no timer (the deadline paused), the check at every change of what it
// waits on, its first dependency check for a reload, and its activation span (parked, resumed, outcome). Functions over
// the attempt's state (`AttemptState`).

import type { TelemetryContext } from "@nycode/telemetry";
import { awaitWithContext, withTelemetry } from "../../../context/index.ts";
import type { FailureCause } from "../../../data/index.ts";
import { capped, MAX_MESSAGE, OpenSpan, spanFailed, untraced } from "../../../telemetry.ts";
import { openReaders } from "../../queries/read-declarations.ts";
import type { RefState } from "../../reference/ref-state.ts";
import type { RetryWalk } from "../../reference/reference/target.ts";
import type { Binding } from "../../reference/reference.ts";
import type { Deadline } from "../deadline.ts";
import { checkDependencies, type Dependency, ParkedLong, type Parking, parkedCause, pinKeys } from "../dependencies.ts";
import { type Activated, type AttemptState, NONE, type NotLive } from "./state.ts";

/** A parked attempt whose check found nothing to wait for: the shared answer. */
export const READY: Parking = { kind: "ready" };

/**
 * Starts an activation span on the host's adapter linked to `link` (none when it records nothing); the activation's
 * steps (its natives' opens, its references' holds) run under it.
 */
export function startActivation(s: AttemptState, link: TelemetryContext): void {
	const { host, served, label } = s.object;
	if (untraced(host.telemetry)) return;
	const attributes = {
		"chord.host": host.spanHost,
		type: served.contract.name,
		object: capped(label),
		attempt: s.trace.attempt,
	};
	const activation = new OpenSpan(host.telemetry, "chord.activate", attributes);
	if (!untraced(link)) activation.span.addLink({ context: link });
	s.activation = activation;
	s.opening = withTelemetry(activation.span, s.opening);
}

/**
 * Its activation's outcome, as its object took it: its span ends with it (a failure's error and a transient one's
 * backoff an event). An attempt still parked (its span ended `parked`) that fails or ends there records it in a short
 * span linked to the parked one, as its resumed steps would run in one (review L4).
 */
export function endActivation(s: AttemptState, outcome: Activated): void {
	const current = s.activation;
	if (current === undefined) return;
	if (current.ended) {
		if (outcome.kind === "live") return;
		startActivation(s, current.span);
	}
	// Set above, or by an earlier activation of this recording host (`current` exists only when it records).
	const activation = s.activation!;
	const { span } = activation;
	if (outcome.kind === "failed") {
		spanFailed(span, "activation_failed", outcome.cause.error);
		if (outcome.retryAt !== undefined)
			span.addEvent("chord.retry", { backoff: Math.max(0, outcome.retryAt - Date.now()) });
	}
	span.setAttributes({ outcome: outcome.kind });
	activation.end();
}

/** It parked showing `shown`: its activation span ends `parked` with the cause as an event. */
function parkedOn(s: AttemptState, shown: RefState): void {
	s.parkedAt ??= performance.now();
	const activation = s.activation;
	if (activation === undefined || activation.ended) return;
	const cause = shown.kind === "failed" ? shown.cause.error.message.slice(0, MAX_MESSAGE) : "loading";
	activation.span.addEvent("chord.park", { cause });
	activation.span.setAttributes({ outcome: "parked" });
	activation.end();
}

/** It leaves its parking (its dependencies live, or abandoned): its park's duration is recorded. */
function parkEnded(s: AttemptState): void {
	if (s.parkedAt === undefined) return;
	s.object.host.metrics.histogram("chord.park.duration").record(performance.now() - s.parkedAt);
	s.parkedAt = undefined;
}

/** Its dependencies are live after it parked: its own steps run in a new activation span, linked to the parked one. */
function unparked(s: AttemptState): void {
	parkEnded(s);
	const parked = s.activation;
	if (parked?.ended) startActivation(s, parked.span);
}

/**
 * Parks until `step` finds nothing to wait for (dependency model §3), with no timer: the deadline paused,
 * `parked_long`'s report the only clock. `step` runs at every change of what the attempt waits on (after its batch):
 * its `dependencies`, a pinned key, its admission; what it finds is shown on its object. Resolves `undefined` once
 * the attempt may go on, else with how it ends: abandoned, or broken (a cycle, an ended dependency).
 */
export async function park(
	s: AttemptState,
	dependencies: readonly Dependency[],
	step: (long: ParkedLong) => Promise<Parking>,
	deadline: Deadline,
): Promise<NotLive | undefined> {
	const { object } = s;
	deadline.pause();
	s.parked = dependencies;
	object.waitsFor(dependencies);
	// Waiters on a registry are woken when its value turns usable or its failure changes.
	const waits: (() => void)[] = [];
	for (const each of dependencies) if (each.kind === "registry") waits.push(each.value.wait(s.attempt));
	const long = new ParkedLong(object);
	try {
		for (;;) {
			s.moved = false;
			const parking = await step(long);
			if (s.abandoned !== undefined) return s.abandoned;
			if (parking.kind === "broken") return { kind: "failed", cause: { kind: "broken", error: parking.error } };
			// Changed while it checked (its keys loaded, its admission settled): checked again.
			if (parking.kind === "ready" && !s.moved) {
				// Its own steps follow: `loading` until its outcome (a failure shows as the failure, not this).
				object.unparked(s.attempt);
				unparked(s);
				return undefined;
			}
			if (parking.kind === "parked") {
				object.parked(s.attempt, parking.shown, parking.firstPass);
				if (parking.cause !== undefined) s.settleCheck(parking.cause);
				parkedOn(s, parking.shown);
			}
			// `nextChange` resolves `false` only once the attempt was abandoned.
			if (!(await nextChange(s))) return s.abandoned!;
		}
	} finally {
		parkEnded(s);
		long.stop();
		for (const release of waits) release();
		s.parked = undefined;
		object.waitsFor(NONE);
		deadline.resume();
	}
}

/**
 * Waits for the next change of a dependency (at once when one came during the check); `false` when the attempt was
 * abandoned meanwhile (its end, the only thing that stops the wait).
 */
async function nextChange(s: AttemptState): Promise<boolean> {
	if (s.moved) return true;
	s.changed = Promise.withResolvers();
	try {
		await awaitWithContext(s.changed.promise, s.opening);
		return true;
	} catch {
		return false;
	} finally {
		s.changed = undefined;
	}
}

/**
 * One check of its factory's dependencies while it parks on them: once all are live, the keys the factory pinned on
 * them are loaded (a failed load parks it `waiting` until the next change or a retry).
 */
export async function checkParkedDependencies(
	s: AttemptState,
	dependencies: readonly Dependency[],
	long: ParkedLong,
): Promise<Parking> {
	const check = checkDependencies(dependencies);
	if (check.kind !== "parked") s.settleCheck(undefined);
	if (check.kind === "broken") return check;
	if (check.kind === "parked") {
		long.blockedBy(check.blocker);
		return { kind: "parked", shown: check.shown, firstPass: check.firstPass, cause: parkedCause(check) };
	}
	const pinned = await pinKeys(bindings(s), long, s.opening);
	return pinned === undefined ? READY : { kind: "parked", shown: pinned, firstPass: true, cause: undefined };
}

/** The references its factory declared. */
function bindings(s: AttemptState): Binding[] {
	return s.references.map(({ binding }) => binding);
}

/** Whether its factory pinned keys on its dependencies' keyed members (`at(key)`), which load while it is parked. */
export function pinsKeys(s: AttemptState): boolean {
	for (const { binding } of s.references) if (binding.pinsKeys) return true;
	return false;
}

/**
 * Opens its readers of named queries and waits until each has a value (slice 14 §3.2), after its derives are
 * attached (the ones computing arguments are computed here) and before the others are computed (they may read a
 * live query). A reader that cannot read yet, or whose first run failed, parks the attempt on it (`loading`, or
 * `failed { waiting }`): its next adoption (`readerWake`) or a move of what it reads checks again. Arguments its
 * provider refuses and a builder that throws fail the attempt `broken`. Resolves `undefined` once all have
 * values, else with how the attempt ends.
 */
export async function awaitReaders(s: AttemptState, deadline: Deadline): Promise<NotLive | undefined> {
	const label = `${s.object.label}: a live query`;
	const open = (long: ParkedLong) => openReaders(s.readers, s.readerWake, long, label, s.opening);
	try {
		return await park(s, NONE, open, deadline);
	} finally {
		for (const reader of s.readers) reader.source.dependents.delete(s.readerWake);
	}
}

/**
 * `ref.retry()` on its parked object (`failed { waiting }`): passed on to every failed dependency (a broken or
 * transient one retries, a parked one passes it on, a request waiting in an index is left alone), as a step of
 * `walk`; then it checks again (a key that failed to load is loaded again).
 */
export function retryParkedDependencies(s: AttemptState, walk: RetryWalk): void {
	for (const dependency of s.parked ?? NONE) {
		if (dependency.kind === "reference" && dependency.binding.refState.kind === "failed") {
			dependency.binding.retry(walk);
		}
	}
	s.dependencyMoved();
}

/**
 * Its first dependency check: why it parked (`parkedCause`), `undefined` when it went on (its dependencies live) or
 * its activation ended before (its predecessor's references are released once it is done).
 */
export function firstCheck(s: AttemptState): Promise<FailureCause | undefined> {
	const check = s.check;
	if (check?.done === true) return Promise.resolve(check.cause);
	if (check !== undefined) return check.waiting.promise;
	const waiting = Promise.withResolvers<FailureCause | undefined>();
	s.check = { done: false, waiting };
	return waiting.promise;
}
