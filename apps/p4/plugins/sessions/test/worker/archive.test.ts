// An archive freezes the session's work: Durable closes and the worker stops, nothing of it runs past the end whatever
// reloads or opens meanwhile, and the next worker resumes the stored work once the session is restored.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	type Context,
	BACKGROUND_CONTEXT as context,
	contribute,
	conversationKey,
	defineFacet,
	MAIN_CONVERSATION,
	until,
	untilAborted,
} from "@earendil-works/p4/v1";
import { OneThing } from "@earendil-works/p4/v1/server";
import {
	Harness,
	HeldThings,
	interfaceSlot,
	ROOT_CONVERSATION_ID,
	SessionHarness,
	SessionSettings,
	WorkerBusy,
	WorkerRuntime,
} from "@earendil-works/p4/v1/worker";
import { eventually, within } from "../../../../test/until.ts";
import { harnessWorld } from "../../../harness/test/world.ts";
import runnerWorker from "../../../runner/worker.ts";
import { Device, Local } from "../../../things/test/kinds/interface/devices.ts";
import { OwnAgent } from "../../contract.ts";
import sessionsWorker from "../../worker.ts";
import { SESSIONS } from "../sessions.ts";
import {
	Counted,
	counted,
	Holder,
	holding,
	holdingAnew,
	holdMembersFollow,
	named,
	nextWorker,
	parts,
	resetCounted,
	s,
	setDeviceEffect,
	setW,
	stopped,
	w,
	workerOf,
} from "./shared.ts";

describe("an archive freezes the session's work", () => {
	it("closes Durable and stops the worker; the next worker resumes a background sleep due meanwhile", async () => {
		const session = await s.session("Robot");
		const worker = await workerOf(session);
		const settings = await worker.host.registry(SessionSettings, context);
		await until(settings, (value) => value?.ended === false, within("the settings", context));
		const harness = await worker.harness(context);
		resetCounted();
		const task = await harness.durable.commit(
			(tx) =>
				tx.createTask(Counted, null, {
					ownership: { kind: "conversation" },
					conversationId: ROOT_CONVERSATION_ID,
					background: true,
				}),
			context,
		);
		await until(harness.deadline, ({ at }) => at !== undefined, within("the sleep armed", context));
		await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
		await eventually(
			() => worker.closes(),
			(count) => count === 1,
		);
		await assert.rejects(harness.durable.inspect(context));
		await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: false }, context);
		const next = await nextWorker(session);
		const resumed = await next.harness(context);
		await eventually(
			() => resumed.durable.getTask(task, context),
			(record) => record?.state.status === "terminal",
		);
		assert.equal(counted, 1, "its first phase ran once, before the archive");
	});

	// Astra, ERNDL-1250 keeper delta recheck: the end's abort enabled scheduling on a harness not resumed yet, and a
	// pending background task ran while the session stayed archived.
	it("runs nothing after the end on a worker not resumed yet: a background task waits for the restore", async (t) => {
		const session = await s.session("Robot");
		const gate = holdMembersFollow(t);
		const starting = workerOf(session);
		await gate.reached;
		try {
			const worker = await starting;
			const harness = await worker.harness(context);
			resetCounted();
			const task = await harness.durable.commit(
				(tx) =>
					tx.createTask(Counted, null, {
						ownership: { kind: "conversation" },
						conversationId: ROOT_CONVERSATION_ID,
						background: true,
					}),
				context,
			);
			assert.equal((await harness.durable.inspect(context)).scheduling, "paused");
			await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
			await eventually(
				() => worker.closes(),
				(count) => count === 1,
			);
			gate.release();
			// Closed: nothing of this worker runs any more, and nothing ran.
			assert.equal(counted, 0);
			await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: false }, context);
			const next = await nextWorker(session);
			const resumed = await next.harness(context);
			await eventually(
				() => resumed.durable.getTask(task, context),
				(record) => record?.state.status === "terminal",
			);
			assert.equal(counted, 1);
		} finally {
			gate.release();
		}
	});

	// Astra, ERNDL-1250 keeper delta recheck: archived, restored before the first follow, archived again, the follower
	// reloaded while denied; restored, the latest choices.
	it("follows archive and restore flapping, a reload while denied included; restored, the latest choices", async (t) => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const gate = holdMembersFollow(t);
		const starting = workerOf(session);
		await gate.reached;
		try {
			const worker = await starting;
			const settings = await worker.host.registry(SessionSettings, context);
			const own = worker.host.hold(OwnAgent, { session }, context);
			const archive = (archived: boolean) =>
				s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived }, context);
			try {
				await archive(true);
				await until(settings, (value) => value?.ended === true, within("the first end", context));
				gate.release();
				await archive(false);
				await until(own.state, (state) => state.kind === "live", within("the first restore", context));
				await archive(true);
				await until(own.state, (state) => state.kind === "failed", within("the second denial", context));
				await worker.reload(SESSIONS, context);
				await until(settings, (value) => value?.ended === true, within("ended after the reload", context));
				const location = { machine: "box", folder: "/w" };
				await s.store.moveLocation({ agent, conversation: MAIN_CONVERSATION, location }, context);
				await archive(false);
				await until(
					settings,
					(value) =>
						value?.ended === false && value.conversations.get(MAIN_CONVERSATION)?.location?.folder === "/w",
					within("the latest choices", context),
				);
				assert.ok(worker.closes() >= 1, "the first end closed Durable and stopped the worker");
				assert.deepEqual(
					worker.errors.filter((error) => error.kind === "routine_failed"),
					[],
				);
			} finally {
				own.release();
			}
		} finally {
			gate.release();
		}
	});

	// Astra, ERNDL-1250 close delta: the reporter's location read of a reported subagent outlived the close and rejected
	// unhandled ("Session is closed"), which ends a real worker before Durable joined what it stopped.
	for (const end of ["archive", "removal", "restore during the close"] as const) {
		it(`reads nothing of a closing Durable once the work ended, and nothing goes unhandled (${end})`, async (t) => {
			holdingAnew();
			const unhandled: unknown[] = [];
			const listener = (error: unknown) => void unhandled.push(error);
			process.on("unhandledRejection", listener);
			const session = await s.session("Robot");
			const agent = await s.agentOf(session);
			const worker = await workerOf(session);
			const harness = await worker.harness(context);
			const settings = await worker.host.registry(SessionSettings, context);
			// The reporter's location reads made once this harness began closing.
			let late = 0;
			const location = harness.location.bind(harness);
			t.mock.method(harness, "location", (...args: Parameters<typeof location>) => {
				if (harness.closing) late++;
				return location(...args);
			});
			try {
				// A subagent the reporter follows, owned by a task that holds the close until released.
				const child = await harness.durable.commit(async (tx) => {
					const owner = await tx.createTask(Holder, null, {
						ownership: { kind: "conversation" },
						conversationId: ROOT_CONVERSATION_ID,
					});
					return (await tx.createConversation({ ownership: { kind: "task", taskId: owner } })).id;
				}, context);
				const key = conversationKey(child);
				named!.set(new Map([[key, { name: "helper" }]]));
				await holding.entered.promise;
				await eventually(
					async () => (await s.store.conversations.of.page({ agent }, 5, context)).items,
					(items) => items.some((row) => row.conversation === key),
				);
				if (end === "removal") await s.n.things.removeWorkspace({ workspace: session }, context);
				else await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
				await holding.cancelled.promise;
				await until(settings, (value) => value?.ended === true, within("the end", context));
				if (end === "restore during the close") {
					await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: false }, context);
					await s.store.moveLocation({ agent, location: { machine: "box", folder: "/restored" } }, context);
					await until(
						settings,
						(value) => value?.location?.folder === "/restored",
						within("the restored settings", context),
					);
				}
				holding.release.resolve();
				await eventually(
					() => worker.closes(),
					(count) => count === 1,
				);
				assert.deepEqual([unhandled, late], [[], 0]);
			} finally {
				holding.release.resolve();
				process.off("unhandledRejection", listener);
			}
		});
	}

	// Astra, ERNDL-1250 close recheck: a reload of the harness plugin while the close joined a task cancelled the routine
	// that stopped the worker, and the replacement harness reopened Durable on the same worker and ran the task again.
	it("ends the worker whatever reloads while its Durable closes: the replacement harness opens nothing", async (t) => {
		holdingAnew();
		const session = await s.session("Robot");
		const worker = await workerOf(session);
		const harness = await worker.harness(context);
		const settings = await worker.host.registry(SessionSettings, context);
		const harnesses = await worker.host.registry(SessionHarness, context);
		const archive = (archived: boolean) =>
			s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived }, context);
		// Durable opened on this worker once it is ending (a second Durable on the store the first still closes).
		let late = 0;
		const open = Harness.open.bind(Harness);
		t.mock.method(Harness, "open", (...args: Parameters<typeof open>) => {
			if (harness.closing) late++;
			return open(...args);
		});
		try {
			await harness.durable.commit(
				(tx) =>
					tx.createTask(Holder, null, {
						ownership: { kind: "conversation" },
						conversationId: ROOT_CONVERSATION_ID,
					}),
				context,
			);
			await holding.entered.promise;
			await archive(true);
			await holding.cancelled.promise;
			await archive(false);
			await until(settings, (value) => value?.ended === false, within("the restore", context));
			const reload = worker.reload("@earendil-works/p4-harness", context);
			await until(harnesses, (value) => value !== harness, within("the old harness withdrawn", context));
			holding.release.resolve();
			await reload;
			await eventually(
				() => worker.closes(),
				(count) => count === 1,
			);
			assert.equal(holding.runs, 1, "the task ran once: nothing reopened Durable on this worker");
			// The replacement harness, made on the ending worker, opened nothing: none is contributed.
			const replacement = await harnesses.watch(context);
			try {
				assert.equal(replacement.value, undefined);
			} finally {
				await replacement.stop();
			}
			assert.equal(late, 0, "no Durable opened on the ending worker");
		} finally {
			holding.release.resolve();
		}
	});

	// Astra, ERNDL-1250 close recheck: a restore during the close gave a part a device, and its effect started on the
	// closed Durable.
	it("starts no part effect on a worker whose Durable closes, a device given after a restore included", async () => {
		holdingAnew();
		const ran: boolean[] = [];
		setDeviceEffect(async () => void ran.push(true));
		try {
			const session = await s.session("Robot");
			const one = await s.n.host.get(OneThing, { kind: Local.name }, context);
			const device = await until(one.thing, (id) => id !== "", within("the device", context));
			const agents = { kind: "agent", session } as const;
			await s.n.tick(s.n.nycode, device, agents, "work", false);
			const worker = await workerOf(session);
			const harness = await worker.harness(context);
			const settings = await worker.host.registry(SessionSettings, context);
			const held = await worker.host.registry(HeldThings, context);
			const slot = interfaceSlot(Device.name, "test.parts");
			await until(held, (value) => value !== undefined, within("the holding", context));
			await harness.durable.commit(
				(tx) =>
					tx.createTask(Holder, null, {
						ownership: { kind: "conversation" },
						conversationId: ROOT_CONVERSATION_ID,
					}),
				context,
			);
			await holding.entered.promise;
			await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
			await holding.cancelled.promise;
			await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: false }, context);
			await until(settings, (value) => value?.ended === false, within("the restore", context));
			await s.n.tick(s.n.nycode, device, agents, "work", true);
			await until(
				held,
				(value) => value?.things.get(slot)?.[0]?.thing === device,
				within("the device held", context),
			);
			holding.release.resolve();
			await eventually(
				() => worker.closes(),
				(count) => count === 1,
			);
			assert.deepEqual(ran, []);
		} finally {
			holding.release.resolve();
			setDeviceEffect(undefined);
		}
	});

	// Astra, ERNDL-1250 worker-end recheck: an end seen while the harness still opened Durable was erased by a restore
	// before the open answered, and the worker resumed its stored work.
	for (const then of ["stays ended", "restored before the open answers"] as const) {
		it(`ends the worker for good at an end seen while Durable opens (${then}): nothing runs`, async (t) => {
			const session = await s.session("Robot");
			resetCounted();
			// The store a worker left with a pending background task (nothing resumed it).
			const seed = await harnessWorld(context, { facets: [{ name: "test.parts", facet: parts }] });
			const seeded = await seed.harness(context);
			await seeded.durable.commit(
				(tx) =>
					tx.createTask(Counted, null, {
						ownership: { kind: "conversation" },
						conversationId: ROOT_CONVERSATION_ID,
						background: true,
					}),
				context,
			);
			await seed.stop(context);
			stopped.push(seed);
			const opening = Promise.withResolvers<void>();
			const gate = Promise.withResolvers<void>();
			const open = Harness.open.bind(Harness);
			t.mock.method(Harness, "open", async (...args: Parameters<typeof open>) => {
				opening.resolve();
				await gate.promise;
				return open(...args);
			});
			const runtimes = Promise.withResolvers<WorkerRuntime>();
			const monitor = defineFacet((host) =>
				contribute(host, "test.monitor", (self) => {
					const runtime = self.registry(WorkerRuntime);
					self.onLive(async () => runtimes.resolve(runtime.value));
				}),
			);
			const loading = harnessWorld(context, {
				at: seed.path,
				session: false,
				sessionId: session,
				server: s.n.host,
				facets: [
					{ name: SESSIONS, facet: sessionsWorker },
					{ name: "test.monitor", facet: monitor },
					{ name: "test.parts", facet: parts },
				],
			});
			try {
				await opening.promise;
				const runtime = await runtimes.promise;
				const settings = await runtime.host.registry(SessionSettings, context);
				await until(settings, (value) => value?.ended === false, within("the settings", context));
				const archive = (archived: boolean) =>
					s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived }, context);
				await archive(true);
				await until(settings, (value) => value?.ended === true, within("the end", context));
				assert.equal(runtime.ending, true, "the end latched at once, before the harness opened");
				if (then === "restored before the open answers") {
					await archive(false);
					await until(settings, (value) => value?.ended === false, within("the restore", context));
				}
				gate.resolve();
				setW(await loading);
				await eventually(
					() => w!.closes(),
					(count) => count === 1,
				);
				assert.equal(counted, 0, "the stored task never ran on the ended worker");
			} finally {
				gate.resolve();
				setW(await loading);
			}
		});
	}

	// Astra, ERNDL-1250 worker-end recheck: a worker ending while its harness opened still started a part's effect.
	it("starts no part effect once the worker is ending, the end coming while its harness opens", async (t) => {
		holdingAnew();
		const session = await s.session("Robot");
		const opening = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		const open = Harness.open.bind(Harness);
		t.mock.method(Harness, "open", async (...args: Parameters<typeof open>) => {
			opening.resolve();
			await gate.promise;
			return open(...args);
		});
		const runtimes = Promise.withResolvers<WorkerRuntime>();
		const monitor = defineFacet((host) =>
			contribute(host, "test.monitor", (self) => {
				const runtime = self.registry(WorkerRuntime);
				self.onLive(async () => runtimes.resolve(runtime.value));
			}),
		);
		const ran: boolean[] = [];
		setDeviceEffect(async () => void ran.push(true));
		const loading = harnessWorld(context, {
			session: false,
			sessionId: session,
			server: s.n.host,
			facets: [
				{ name: SESSIONS, facet: sessionsWorker },
				{ name: "test.monitor", facet: monitor },
				{ name: "test.parts", facet: parts },
			],
		});
		try {
			await opening.promise;
			const runtime = await runtimes.promise;
			const held = await runtime.host.registry(HeldThings, context);
			const slot = interfaceSlot(Device.name, "test.parts");
			await until(held, (value) => (value?.things.get(slot)?.length ?? 0) > 0, within("the device", context));
			runtime.atEnd(() => holding.release.promise);
			runtime.end();
			gate.resolve();
			setW(await loading);
			holding.release.resolve();
			await eventually(
				() => w!.closes(),
				(count) => count === 1,
			);
			assert.deepEqual(ran, []);
			// What opened during the end was closed again: no harness is contributed.
			const harnesses = await runtime.host.registry(SessionHarness, context);
			assert.equal(harnesses.value, undefined);
		} finally {
			gate.resolve();
			holding.release.resolve();
			setDeviceEffect(undefined);
			setW(await loading);
		}
	});

	// Astra, ERNDL-1250 worker-end registration recheck: a reload's close of Durable took the end's step back before it
	// joined the task, so an archive then stopped the worker before the join.
	it("waits for Durable's join before it stops, an archive coming while a reload already closes Durable", async () => {
		holdingAnew();
		const session = await s.session("Robot");
		const worker = await workerOf(session);
		const harness = await worker.harness(context);
		const settings = await worker.host.registry(SessionSettings, context);
		const harnesses = await worker.host.registry(SessionHarness, context);
		await harness.durable.commit(
			(tx) =>
				tx.createTask(Holder, null, { ownership: { kind: "conversation" }, conversationId: ROOT_CONVERSATION_ID }),
			context,
		);
		await holding.entered.promise;
		const reload = worker.reload("@earendil-works/p4-harness", context);
		try {
			await holding.cancelled.promise;
			await until(harnesses, (value) => value !== harness, within("the old harness withdrawn", context));
			await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
			await until(settings, (value) => value?.ended === true, within("the end", context));
			assert.equal(worker.closes(), 0, "the worker waits for the join the reload's close owes");
		} finally {
			holding.release.resolve();
			await reload;
		}
		await eventually(
			() => worker.closes(),
			(count) => count === 1,
		);
		assert.equal(holding.runs, 1);
	});

	// Astra, ERNDL-1250 end-join recheck: the shared close ran under the reload's teardown context, which Chord's native
	// close deadline aborts; the end took that rejection as the settled close and stopped the worker before the join.
	it("waits for the join past the reload's native close deadline: the close is owed whole", async () => {
		holdingAnew();
		const session = await s.session("Robot");
		// Whether Durable had closed at each stop the worker asked for.
		const stops: boolean[] = [];
		let closed = false;
		const worker = await workerOf(session, undefined, {
			closeTimeout: 200,
			onClose: () => void stops.push(closed),
		});
		const harness = await worker.harness(context);
		const durable = harness.durable;
		void durable.closed.then(() => {
			closed = true;
		});
		const settings = await worker.host.registry(SessionSettings, context);
		await durable.commit(
			(tx) =>
				tx.createTask(Holder, null, { ownership: { kind: "conversation" }, conversationId: ROOT_CONVERSATION_ID }),
			context,
		);
		await holding.entered.promise;
		const reload = worker.reload("@earendil-works/p4-harness", context);
		try {
			await holding.cancelled.promise;
			// The reload's teardown stopped waiting (its native close timed out): the join is still under way.
			await eventually(
				() => worker.errors,
				(errors) => errors.some((error) => error.kind === "close_timeout"),
			);
			await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
			await until(settings, (value) => value?.ended === true, within("the end", context));
			await new Promise((resolve) => setImmediate(resolve));
			assert.deepEqual(stops, [], "no stop before the join");
		} finally {
			holding.release.resolve();
			await reload;
		}
		await eventually(
			() => stops.length,
			(count) => count === 1,
		);
		assert.deepEqual(stops, [true], "one stop, once Durable closed");
	});

	// Astra, ERNDL-1250 worker-end recheck: the runner's idle stop saw the ending worker idle (no holds, calls, jobs,
	// nothing busy) and stopped it while Durable's close still joined a task.
	it("is not stopped by the runner's idle stop while it ends: the end stops it once the join is done", async () => {
		holdingAnew();
		const session = await s.session("Robot");
		const idleMs = 50;
		const worker = await harnessWorld(context, {
			session: false,
			sessionId: session,
			server: s.n.host,
			idleMs,
			facets: [
				{ name: SESSIONS, facet: sessionsWorker },
				{ name: "test.parts", facet: parts },
				{ name: "@earendil-works/p4-runner", facet: runnerWorker },
			],
		});
		setW(worker);
		s.current.set(session, worker.host.incarnation);
		const harness = await worker.harness(context);
		const settings = await worker.host.registry(SessionSettings, context);
		const harnesses = await worker.host.registry(SessionHarness, context);
		const busy = await worker.host.registry(WorkerBusy, context);
		await harness.durable.commit(
			(tx) =>
				tx.createTask(Holder, null, { ownership: { kind: "conversation" }, conversationId: ROOT_CONVERSATION_ID }),
			context,
		);
		await holding.entered.promise;
		const reload = worker.reload("@earendil-works/p4-harness", context);
		try {
			await holding.cancelled.promise;
			await until(harnesses, (value) => value !== harness, within("the old harness withdrawn", context));
			await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
			await until(settings, (value) => value?.ended === true, within("the end", context));
			await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: false }, context);
			await until(settings, (value) => value?.ended === false, within("the restore", context));
			// Nothing on the worker is busy or held any more; several idle times pass while the join holds.
			await eventually(
				() => {
					const { references, calls, jobs, lingering } = worker.host.activity.value;
					return references + calls + jobs + lingering + busy.value;
				},
				(count) => count === 0,
			);
			await new Promise((resolve) => setTimeout(resolve, idleMs * 5));
			assert.equal(worker.closes(), 0, "no stop while the end owes the join");
		} finally {
			holding.release.resolve();
			await reload;
		}
		await eventually(
			() => worker.closes(),
			(count) => count === 1,
		);
		assert.equal(holding.runs, 1);
	});

	// Astra, ERNDL-1250 end-join recheck: a failed open's cleanup ran under the opening's context; cancelled by the
	// activation deadline, the cleanup's caller returned and the end stopped the worker with Durable still closing.
	for (const failure of ["fails", "is cancelled by the activation deadline"] as const) {
		it(`waits for a failed open's cleanup to close what it acquired: the open ${failure}`, async (t) => {
			const session = await s.session("Robot");
			const inRoot = Promise.withResolvers<void>();
			const fail = Promise.withResolvers<void>();
			const inCleanup = Promise.withResolvers<void>();
			const cleanup = Promise.withResolvers<void>();
			let closed = false;
			const open = Harness.open.bind(Harness);
			t.mock.method(Harness, "open", async (storage: Parameters<typeof open>[0], ...rest: unknown[]) => {
				const durable = await open(storage, ...(rest as [Parameters<typeof open>[1], Parameters<typeof open>[2]]));
				void durable.closed.then(() => {
					closed = true;
				});
				const close = storage.close.bind(storage);
				t.mock.method(storage, "close", async (...args: Parameters<typeof close>) => {
					inCleanup.resolve();
					await cleanup.promise;
					return close(...args);
				});
				t.mock.method(durable, "root", async (ctx: Context) => {
					inRoot.resolve();
					if (failure === "is cancelled by the activation deadline") {
						await untilAborted(ctx);
						throw new Error("the root's wait was cancelled");
					}
					await fail.promise;
					throw new Error("the root failed");
				});
				return durable;
			});
			const runtimes = Promise.withResolvers<WorkerRuntime>();
			const monitor = defineFacet((host) =>
				contribute(host, "test.monitor", (self) => {
					const runtime = self.registry(WorkerRuntime);
					self.onLive(async () => runtimes.resolve(runtime.value));
				}),
			);
			// Whether Durable had closed at each stop the worker asked for.
			const stops: boolean[] = [];
			const loading = harnessWorld(context, {
				session: false,
				sessionId: session,
				server: s.n.host,
				facets: [
					{ name: SESSIONS, facet: sessionsWorker },
					{ name: "test.monitor", facet: monitor },
					{ name: "test.parts", facet: parts },
				],
				onClose: () => void stops.push(closed),
			});
			try {
				await inRoot.promise;
				const runtime = await runtimes.promise;
				const settings = await runtime.host.registry(SessionSettings, context);
				await until(settings, (value) => value?.ended === false, within("the settings", context));
				if (failure === "fails") fail.resolve();
				// The cleanup holds; the end comes meanwhile (the cancelled open after the activation deadline, 5 s).
				await inCleanup.promise;
				await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
				await until(settings, (value) => value?.ended === true, within("the end", context));
				await new Promise((resolve) => setImmediate(resolve));
				assert.deepEqual(stops, [], "no stop while the cleanup still closes Durable");
			} finally {
				fail.resolve();
				cleanup.resolve();
				setW(await loading);
			}
			await eventually(
				() => stops.length,
				(count) => count === 1,
			);
			assert.deepEqual(stops, [true], "one stop, once Durable closed");
		});
	}

	// Astra, ERNDL-1250 worker-end registration recheck: an end while `Harness.open` answered (Durable acquired) stopped
	// the worker before that Durable closed.
	it("waits for the Durable an open under way acquired to close, the end coming during the open", async (t) => {
		const session = await s.session("Robot");
		const acquired = Promise.withResolvers<void>();
		const release = Promise.withResolvers<void>();
		let closed = false;
		const open = Harness.open.bind(Harness);
		t.mock.method(Harness, "open", async (...args: Parameters<typeof open>) => {
			const durable = await open(...args);
			void durable.closed.then(() => {
				closed = true;
			});
			acquired.resolve();
			await release.promise;
			return durable;
		});
		const runtimes = Promise.withResolvers<WorkerRuntime>();
		const monitor = defineFacet((host) =>
			contribute(host, "test.monitor", (self) => {
				const runtime = self.registry(WorkerRuntime);
				self.onLive(async () => runtimes.resolve(runtime.value));
			}),
		);
		// Whether the acquired Durable had closed at each stop the worker asked for.
		const stops: boolean[] = [];
		const loading = harnessWorld(context, {
			session: false,
			sessionId: session,
			server: s.n.host,
			facets: [
				{ name: SESSIONS, facet: sessionsWorker },
				{ name: "test.monitor", facet: monitor },
				{ name: "test.parts", facet: parts },
			],
			onClose: () => void stops.push(closed),
		});
		try {
			await acquired.promise;
			const runtime = await runtimes.promise;
			const settings = await runtime.host.registry(SessionSettings, context);
			await until(settings, (value) => value?.ended === false, within("the settings", context));
			await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
			await until(settings, (value) => value?.ended === true, within("the end", context));
			assert.equal(runtime.ending, true);
			await new Promise((resolve) => setImmediate(resolve));
			assert.deepEqual([closed, stops], [false, []], "the end waits for the open under way");
		} finally {
			release.resolve();
			setW(await loading);
		}
		await eventually(
			() => w!.closes(),
			(count) => count === 1,
		);
		assert.deepEqual(stops, [true], "one stop, once the acquired Durable closed");
	});

	it("closes Durable and stops the worker once the session is removed", async () => {
		const session = await s.session("Robot");
		const worker = await workerOf(session);
		const settings = await worker.host.registry(SessionSettings, context);
		await until(settings, (value) => value?.ended === false, within("the settings", context));
		await s.n.things.removeWorkspace({ workspace: session }, context);
		await eventually(
			() => worker.closes(),
			(count) => count === 1,
		);
	});
});
