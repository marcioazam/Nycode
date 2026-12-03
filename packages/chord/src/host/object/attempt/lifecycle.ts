// How an attempt lives and ends (§13, §14): going live (its jobs and routines start), the stops a reload asks of it
// (routines, calls drained), a followed source ending, and its end: the seal, the drain and the closes, the detaching
// of what it declared and the release of its references. Functions over the attempt's state (`AttemptState`).

import { withAbortSignal } from "../../../context/index.ts";
import { ChordError } from "../../../data/index.ts";
import { asChordError } from "../../../data/internal.ts";
import type { CutReason } from "../../../jobs/internal.ts";
import type { WatchEnd } from "../../../watch.ts";
import { ReexposedEvents } from "../../reference/reference-events.ts";
import { type CloseFailed, drained, type NativeCloseReason } from "../native.ts";
import { type AttemptState, NO_WORK, type RoutineRun, type Work } from "./state.ts";

/** The object went live: its jobs take starts and its routines start, in this turn; both stop when it is sealed. */
export function goLive(s: AttemptState): void {
	s.isLive = true;
	const early = s.endedEarly;
	if (early !== undefined) {
		s.object.failLive(s.attempt, { kind: "transient", error: early });
		return;
	}
	for (const job of s.jobs.values()) job.live();
	if (!s.routines.empty) startRoutines(s);
}

/** Starts its routines, unless it was sealed meanwhile. */
function startRoutines(s: AttemptState): void {
	if (s.abandoned !== undefined || s.reloaded?.routinesStopped === true) return;
	const { host, label, served } = s.object;
	const run: RoutineRun = { abort: new AbortController(), calls: new Map() };
	s.routineRun = run;
	s.routines.start({
		label,
		type: served.contract.name,
		host,
		caller: s.caller(),
		context: withAbortSignal(run.abort.signal, s.context),
		admit: (running, cleanup) => s.admit(run.calls, running, cleanup),
	});
}

/** Its routines stop (their ctx aborted); their running calls are waited for by the drain. */
export function stopAttemptRoutines(s: AttemptState): void {
	s.reload().routinesStopped = true;
	s.cancelRoutines(new ChordError({ code: "released", reason: "ended", message: `${s.object.label}: reloaded` }));
}

/**
 * A restart drains it: from now on it serves old work (calls caused by calls on old attempts, routed by its object)
 * until its seal, counted as the host's old work.
 */
export function beginAttemptDrain(s: AttemptState): void {
	s.reload().callsDrained = true;
	s.object.host.oldWork.open();
}

/**
 * Waits until no call or routine call runs on it, routed old work included (it joins while the drain runs), or until
 * `due` (`Date.now()` time; `drain_timeout` reported). Its end's drain then waits for them no more.
 */
export async function drainAttemptCalls(s: AttemptState, due: number): Promise<void> {
	const { host, label } = s.object;
	for (;;) {
		const calls = [...s.running.keys(), ...(s.routineRun?.calls ?? NO_WORK).keys()];
		if (calls.length === 0) return;
		const left = due - Date.now();
		if (left <= 0 || (await drained(calls, calls.length, left)) === "timeout") {
			host.report({ kind: "drain_timeout", object: label });
			return;
		}
	}
}

/**
 * A followed runtime ended its observer (R4): `failed` fails this attempt `transient`, live or activating; `ended`
 * does only while it activates (it would go live over a source that ended). An activation that already returned
 * fails as it goes live.
 */
export function followEnded(s: AttemptState, end: WatchEnd): void {
	if (end.kind === "ended" && s.isLive) return;
	const { label } = s.object;
	const error =
		end.kind === "failed"
			? asChordError(end.error, label)
			: new ChordError({ code: "unavailable", message: `${label}: a followed source ended while it activated` });
	if (s.isLive) {
		s.object.failLive(s.attempt, { kind: "transient", error });
		return;
	}
	s.endedEarly ??= error;
	s.abandon({ kind: "failed", cause: { kind: "transient", error } });
}

/**
 * Ends the attempt at once (the seal fence): calls, openers and routines aborted with `error` (their callers
 * rejected with it), its transactions refused and the one holding the line discarded, its job invocations cut off
 * (an in-memory run ends `aborted` with `runs` as its reason: `reload` for a native restart, slice 7b §8); documents
 * stay readable.
 */
export function sealAttempt(s: AttemptState, error: ChordError, runs: CutReason): void {
	// A drained old attempt stops counting as old work at its seal (once: an abandoned attempt is not draining).
	if (s.draining) s.object.host.oldWork.close();
	s.abandon({ kind: "ended", error });
	s.object.documents.fence(s.token);
	for (const job of s.jobs.values()) job.seal(error, runs);
}

/**
 * Tears a sealed attempt down: waits for its running handlers, routine calls and runs up to the host's
 * `closeTimeout` (the drain), then closes its natives in reverse with `reason`. Resolves with the closes that threw.
 */
export async function closeAttempt(s: AttemptState, reason: NativeCloseReason): Promise<CloseFailed[]> {
	const { host, label } = s.object;
	if ((await drainedAtEnd(s)) === "timeout") host.report({ kind: "drain_timeout", object: label });
	// The close writer: the persisted runs the seal stopped, and the held state changes (slice 6b §4.2).
	for (const job of s.jobs.values()) await job.writeAtClose(s.context);
	// Work stuck past the drain keeps running, but no longer counts as a call or holds its `ctx.get` references.
	cleanUp(s.running);
	cleanUp(s.routineRun?.calls);
	cleanUp(s.runs);
	const failures: CloseFailed[] = [];
	for (const native of [...s.natives].reverse()) {
		const failure = await native.close(reason);
		if (failure !== undefined) failures.push(failure);
	}
	return failures;
}

/**
 * The drain at its end, bounded by `closeTimeout`: its running calls (unless a restart's `drainAttemptCalls` waited
 * for them already), routine calls and job invocations.
 */
function drainedAtEnd(s: AttemptState): Promise<"settled" | "timeout"> {
	const { close } = s.object.host.timeouts;
	const running = s.reloaded?.callsDrained === true ? NO_WORK : s.running;
	const runs = s.runs;
	const routineCalls = s.routineRun?.calls;
	// Most attempts have only calls: no list is made for them.
	if (routineCalls === undefined && runs === undefined) return drained(running.keys(), running.size, close);
	const all = [...running.keys(), ...(routineCalls ?? NO_WORK).keys(), ...(runs ?? NO_WORK).keys()];
	return drained(all, all.length, close);
}

/** Runs the bookkeeping of the work still in `work` (stuck past the drain) and forgets it. */
function cleanUp(work: Work | undefined): void {
	if (work === undefined) return;
	for (const [running, cleanup] of work) {
		work.delete(running);
		cleanup?.();
	}
}

/**
 * Detaches its derives and live queries (once their object no longer needs them: reads throw `released`, their
 * watches end; no commit re-runs the queries), its followed sources (their observers detached, their watches ended)
 * and its writables (their watches ended).
 */
export function detachAttempt(s: AttemptState): void {
	const ended = s.object.ended();
	for (const adapted of s.adapted?.values() ?? []) adapted.detach(ended);
	s.adapted = undefined;
	for (const derive of s.derives) derive.detach(ended);
	for (const { live } of s.queries) live.detach(ended);
	for (const reader of s.readers) reader.close(ended);
	// The named queries it offered are offered no more (slice 14 §3.2): their readers' reads leave the store's
	// index before a successor prepares the tables, and read the successor's queries when it is live.
	for (const handle of s.tables.values()) handle.store.reads.retire(handle);
	for (const follow of s.follows) follow.detach();
	for (const source of s.sources ?? []) source.detach();
	for (const node of s.members?.events.values() ?? []) if (node instanceof ReexposedEvents) node.detach();
	const declarations = s.registryDeclarations;
	if (declarations !== undefined) for (const writable of declarations.writables) writable.detach(ended);
}

/** Releases its references and registry reads. */
export function releaseAttemptReferences(s: AttemptState): void {
	for (const { binding } of s.references) binding.release();
	const declarations = s.registryDeclarations;
	if (declarations !== undefined) for (const release of declarations.reads.splice(0)) release();
}
