// The activation of an attempt (§6, §13, slice 2's step table, slice 14 §2.2): its admission when its type has one, the
// factory, documents hydrated, tables prepared, live queries run, references bound, the dependency check, then its own
// steps (members checked, derives attached, readers, natives, followed sources, derives computed), each failing with its
// own kind, bounded by the host's `readyTimeout`. Functions over the attempt's state (`AttemptState`).

import { awaitWithContext } from "../../../context/index.ts";
import { ChordError, type FailureCause } from "../../../data/index.ts";
import { asChordError, openFailure } from "../../../data/internal.ts";
import type { RegistryContribution } from "../../../registries/internal.ts";
import type { ChordStore } from "../../../store/store.ts";
import type { TableHandle } from "../../../store/tables/table-handle.ts";
import { prepareTables } from "../../../store/tables/table-migration.ts";
import { Decision, type Verdict } from "../../admission/admission.ts";
import { attachDerives, checkImplementation, contributionOf, type Members } from "../../members/members.ts";
import { ReexposedEvents } from "../../reference/reference-events.ts";
import { Deadline } from "../deadline.ts";
import { checkDependencies, type Dependency, type ParkedLong, type Parking } from "../dependencies.ts";
import type { ServedAdmission } from "../object/served.ts";
import { awaitReaders, checkParkedDependencies, park, pinsKeys, READY, startActivation } from "./parking.ts";
import { type Activation, type AttemptState, NONE, type NotLive, type RegistryDeclarations } from "./state.ts";

/** The error of an object, or a getter, that waited `ms` without the object going live. */
export function notLive(label: string, ms: number): ChordError {
	return new ChordError({ code: "unavailable", message: `${label}: did not become live within ${ms} ms` });
}

/**
 * Activates once `ending` (the previous instance's) has finished; `readyTimeout` bounds both (an attempt abandoned
 * while it waits has opened nothing). An admitted type's admission runs before that wait (slice 14 §2.2): only its
 * factory waits for the previous instance's teardown.
 */
export async function activate(s: AttemptState, ending: Promise<void> | undefined): Promise<Activation> {
	startActivation(s, s.trace.trigger);
	const { ready } = s.object.host.timeouts;
	const deadline = new Deadline(ready, () => {
		s.abandon({ kind: "failed", cause: { kind: "transient", error: notLive(s.object.label, ready) } });
	});
	try {
		const { served } = s;
		if (served.kind === "remote" && served.admission !== undefined) {
			const refused = await runAdmission(s, served.admission, deadline);
			if (refused !== undefined) return refused;
			s.activation?.span.addEvent("chord.admit", { outcome: "allow" });
		}
		if (ending !== undefined) {
			try {
				await awaitWithContext(ending, s.opening);
			} catch {
				// An ending never rejects: only an abandonment (the deadline) ends this wait early.
				return s.abandoned!;
			}
		}
		return await activateSteps(s, deadline);
	} finally {
		deadline.clear();
		// Ended before its first dependency check (its factory threw, it was abandoned): nothing parked.
		s.settleCheck(undefined);
	}
}

/**
 * The admission phase (slice 14 §2.2): one microtask after its start (a seal's flush has ended by then), `admit`
 * declares against this attempt's decision, whose requests are bound at once (its object then lets its
 * predecessors' go). The attempt parks on them, and on a denial showing `failed { denied }`, with no timer, and goes
 * on with the first allow. Resolves `undefined` once allowed, else with how the attempt ends.
 */
async function runAdmission(
	s: AttemptState,
	admission: ServedAdmission,
	deadline: Deadline,
): Promise<NotLive | undefined> {
	await undefined;
	if (s.abandoned !== undefined) return s.abandoned;
	const { object } = s;
	const decision = new Decision({
		host: object.host,
		label: object.label,
		caller: s.caller(),
		dependent: object,
		moved: () => admissionMoved(s),
	});
	try {
		// A remote object's identity has its principal.
		decision.declare((self) => admission.admit(object.params, object.principal!, self), s.opening);
	} catch (error) {
		decision.release();
		return s.broken(error);
	}
	s.decision = decision;
	object.admitting(s.attempt);
	return park(s, decision.dependencies, (long) => decide(s, decision, long), deadline);
}

/** One check of its admission while it parks on it: allowed, it goes on; denied, it shows `failed { denied }`. */
async function decide(s: AttemptState, decision: Decision, long: ParkedLong): Promise<Parking> {
	s.admitted = undefined;
	const verdict: Verdict = await decision.settle(long, s.opening);
	if (verdict.kind === "allow") {
		s.admitted = verdict;
		s.followed = verdict;
		return READY;
	}
	if (verdict.kind !== "deny") return verdict;
	const cause: FailureCause = { kind: "denied", error: verdict.error };
	const { activation } = s;
	if (activation !== undefined && !activation.ended) activation.span.addEvent("chord.admit", { outcome: "deny" });
	return { kind: "parked", shown: { kind: "failed", cause, retryAt: undefined }, firstPass: true, cause };
}

/**
 * Something its admission reads changed. While it still decides, its parked check runs again. From its allow on it
 * follows the decision (slice 14 §2.2, "Watch"), live, opening its natives or draining for a reload alike: an equal
 * decision changes nothing; anything else (another value, a denial, a source that failed or ended) is its object's
 * to act on, which seals it at once and admits afresh. It goes on following after its own failure, so its failed
 * object still shows a denial; a later attempt's admission takes over once it bound.
 */
function admissionMoved(s: AttemptState): void {
	if (s.admitted === undefined) {
		s.dependencyMoved();
		return;
	}
	// An allow was followed, so `decision` is the one `runAdmission` set before it parked.
	const verdict = s.decision!.now(s.opening);
	if (verdict === s.followed) return;
	s.followed = verdict;
	s.object.readmit(s.attempt, verdict);
}

/** The activation steps; each catches its own failures with their kind (the table in slice 2's spec). */
async function activateSteps(s: AttemptState, deadline: Deadline): Promise<Activation> {
	let implementation: unknown;
	let dependencies: readonly Dependency[] = NONE;
	try {
		implementation = runFactory(s);
		// Right after the factory, before anything can fail: a failed attempt keeps its wake signals.
		s.object.retryOn(s.registryDeclarations?.retrySources ?? NONE);
		const { documents, host } = s.object;
		// The load phase: no host data operation of the host runs meanwhile (its gate), so what loads is current.
		const entering = host.hostData.enter();
		if (entering !== undefined) await entering;
		try {
			// The object holds the pins from now on.
			documents.hydrate(s.declared, s.pins.splice(0), s.opening);
			const loading = documents.load(s.opening);
			if (loading !== undefined) await loading;
			// Awaited only with tables: an object without any takes no extra turn here.
			if (s.tables.size > 0) await prepareDeclaredTables(s, deadline);
			else if (host.store !== undefined) bindSets(s, NONE, host.store);
			for (const { live, target } of s.queries) await live.load(target, s.opening);
		} finally {
			host.hostData.leave();
		}
		// A persisted job's runs, loaded once per object: rebuilt before anything runs.
		for (const job of s.jobs.values()) await job.load(s.opening);
		for (const { binding, contract, params } of s.references) {
			host.bind(binding, contract, params, s.opening);
		}
		// Once all are bound: a dependency made here may have bound back to this object meanwhile.
		for (const { binding } of s.references) {
			const { target } = binding;
			if (target !== undefined) s.object.assertNoCycle(target, s.opening);
		}
		// Needed only up to the dependency check: a live attempt keeps none.
		dependencies = s.dependencies ?? NONE;
		s.dependencies = undefined;
		for (const dependency of dependencies) {
			// Read from here until its references are released: an older version's mapping is kept meanwhile.
			if (dependency.kind === "registry") s.declarations().reads.push(dependency.value.read());
		}
	} catch (error) {
		return s.broken(error);
	}
	// Parked only when something is not live yet (most activations find their dependencies live).
	if ((dependencies.length > 0 && checkDependencies(dependencies).kind !== "live") || pinsKeys(s)) {
		const parked = await park(s, dependencies, (long) => checkParkedDependencies(s, dependencies, long), deadline);
		if (parked !== undefined) return parked;
	} else {
		s.settleCheck(undefined);
		// Its own steps start in a later turn: an object ended in the turn it was made opens nothing.
		await undefined;
	}
	return ownSteps(s, implementation, deadline);
}

/**
 * The steps after the dependency check (its own: the member check, derives attached, the readers of named queries,
 * natives, followed sources, derives computed, the keys references pin on its keyed members), under the deadline. A
 * dependency that leaves `live` meanwhile changes nothing (R18 after live).
 */
async function ownSteps(s: AttemptState, implementation: unknown, deadline: Deadline): Promise<Activation> {
	let members: Members;
	try {
		const checked = checkImplementation(s.object.served.contract, implementation, s.sourceOwner);
		members = checked.members;
		s.members = members;
		s.variant = checked.variant;
		// Fed by their references from now on (the object's bindings tap them once it is live).
		for (const node of members.events.values()) if (node instanceof ReexposedEvents) node.attach();
		if (s.registryDeclarations !== undefined)
			s.registryDeclarations.contributions = resolveContributions(s, s.registryDeclarations);
		const { host, label } = s.object;
		attachDerives(s.derives, members.state, (member) => (error) => {
			// During activation a throwing derive fails the attempt, which `activation_failed` reports alone.
			if (!s.isLive) return;
			host.report({ kind: "derive_failed", object: label, ...(member === undefined ? {} : { member }), error });
		});
	} catch (error) {
		return s.broken(error);
	}
	// Before the natives: an attempt that waits on a reader holds none (design §6), as one parked on a dependency.
	// Awaited only with readers: an attempt without any takes no extra turn before its natives open.
	if (s.readers.length > 0) {
		const reading = await awaitReaders(s, deadline);
		if (reading !== undefined) return reading;
	}
	for (const native of s.natives) {
		// An attempt abandoned before this open (ended while it waited) closed its natives already: none opens late.
		if (s.abandoned !== undefined) return s.abandoned;
		try {
			await awaitWithContext(native.open(s.opening), s.opening);
		} catch (error) {
			return s.abandoned ?? { kind: "failed", cause: openFailure(error, s.object.label) };
		}
	}
	for (const follow of s.follows) {
		if (s.abandoned !== undefined) return s.abandoned;
		try {
			await awaitWithContext(follow.attach(s.opening), s.opening);
		} catch (error) {
			const cause: FailureCause = { kind: "transient", error: asChordError(error, s.object.label) };
			return s.abandoned ?? { kind: "failed", cause };
		}
	}
	try {
		for (const derive of s.derives) void derive.value;
	} catch (error) {
		return s.broken(error);
	}
	return s.abandoned ?? { kind: "live" };
}

/** Its declared contributions, as Chord follows them (its references are live now), by its plugin and type. */
function resolveContributions(s: AttemptState, { declared }: RegistryDeclarations): readonly RegistryContribution[] {
	const { served, host } = s.object;
	const contributor = { plugin: served.plugin, type: served.contract.name };
	return declared.map(({ registry, value }) =>
		contributionOf(host.registryRecord(registry.name), contributor, registry.version, value),
	);
}

/**
 * Brings the declared tables to their definitions before the references are bound (slice 6a §9): created fresh or
 * migrated eagerly, with the `readyTimeout` deadline paused meanwhile (resumed with the budget it had left).
 */
async function prepareDeclaredTables(s: AttemptState, deadline: Deadline): Promise<void> {
	const handles = [...s.tables.values()];
	const tables = handles.map(({ definition, sql }) => ({ definition, table: sql.table }));
	const fence = { admit: () => !s.token.sealed && s.abandoned === undefined, adopt: () => {} };
	// Called only when `tables` is not empty.
	const { store } = handles[0]!;
	// Every read over a table that is created or migrated now waits until it is ready (slice 14 §5): a migration's
	// chunks are not one commit, and a failed one leaves the table held.
	for (const { definition, sql } of handles) {
		const recorded = store.table(sql.table);
		if (recorded?.version !== definition.version || recorded.state !== "ready") store.reads.hold(sql.table);
	}
	deadline.pause();
	try {
		await prepareTables(tables, store, fence, s.object.label, s.opening);
	} finally {
		deadline.resume();
	}
	bindSets(s, handles, store);
}

/**
 * The bindings of column sets follow this attempt's declarations (the committed code, slice 14 §5): each set a
 * table exposes is bound to it, a set its object bound before and no table exposes now is dropped; then the tables
 * are ready, and the reads over them compile again and run once. An attempt that declares no table drops what
 * its object had bound.
 */
function bindSets(s: AttemptState, handles: readonly TableHandle[], store: ChordStore): void {
	const { object } = s;
	const { reads } = store;
	const exposed = new Set<string>();
	for (const { definition, sql } of handles) {
		const set = definition.exposes?.name;
		if (set === undefined) continue;
		exposed.add(set);
		reads.bind(set, { table: sql.table, definition }, object);
	}
	for (const set of reads.boundBy(object)) if (!exposed.has(set)) reads.unbind(set, object);
	for (const { sql } of handles) reads.ready(sql.table);
}

/**
 * Runs the factory with declarations open; the member check establishes what it returned. A throwing factory
 * releases its pins.
 */
function runFactory(s: AttemptState): unknown {
	s.declaring = true;
	try {
		const { served, params, principal } = s.object;
		if (served.kind === "local") return served.factory(params, s.attempt);
		// A remote object's identity has its principal; an admitted one's factory gets what its admission allowed.
		const { admitted } = s;
		if (admitted === undefined) return served.factory(params, principal!, s.attempt);
		return served.factory(params, principal!, admitted.value, s.attempt);
	} catch (error) {
		for (const release of s.pins) release();
		throw error;
	} finally {
		s.declaring = false;
	}
}
