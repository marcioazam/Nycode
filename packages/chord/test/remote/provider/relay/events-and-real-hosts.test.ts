// Events through a relay and across real hosts, and relayed calls in a real worker's finite window.

import { describe, expect, it } from "vitest";
import { BACKGROUND_CONTEXT as context, withCancel } from "../../../../src/context/index.ts";
import { type EventSource, int, method, remote, str } from "../../../../src/contracts/index.ts";
import { untilAborted } from "../../../../src/host/index.ts";
import { jsonPart, type Message } from "../../../../src/link/internal.ts";
import { SERVER_ADDRESS, Server, Session } from "../../../support/hosts.ts";
import { forEachCodec, partValue, type RawPeer, rawWorkers, relayed, transported } from "../../../support/links.ts";
import { Match, type MatchProbe, Sample, serveMatch } from "../../../support/test-contracts.ts";
import { bindPlaced, type Held, holdPlaced, originOf, rawTab, workerAt } from "./relay-test-support.ts";

function workerEvents(held: Held, values: readonly number[], hold = held.hold): Extract<Message, { kind: "event" }> {
	return {
		kind: "event",
		...originOf(held),
		events: values.map((y) => ({ hold, member: 0, at: 1, value: jsonPart({ y }) })),
	};
}

/** The entries of the `event` messages a raw tab received, by hold and value, one list per message. */
function tabEvents(peer: RawPeer): (readonly [number, unknown])[][] {
	return peer.received.flatMap((message) =>
		message.kind === "event"
			? [message.events.map(({ hold, value }) => [hold, (partValue(value) as { y: unknown }).y] as const)]
			: [],
	);
}

/** The event acks a raw worker received, with their origins. */
function eventAcksOf(peer: RawPeer): { origin?: number; events: number }[] {
	return peer.received.flatMap((message) =>
		message.kind === "ack" && message.events !== undefined
			? [{ ...(message.origin === undefined ? {} : { origin: message.origin }), events: message.events }]
			: [],
	);
}

forEachCodec(() => {
	describe('events through a relay (decision "Events: fire-and-forget members")', () => {
		/** A server serving `Match` itself and routing sessions to raw workers, a raw tab, and the tab's holds bound. */
		async function eventRelay() {
			const workers: RawPeer[] = [];
			const probe: MatchProbe = { paddles: [], scores: [], selves: [] };
			const relay = await relayed({
				resolve: rawWorkers(workers),
				server: (h) => serveMatch(h, probe),
			});
			const raw = rawTab(relay.server);
			return { ...relay, workers, raw, probe };
		}

		/** Holds `PlacedNotes` of `session` with id `hold` from the raw tab, bound by its raw worker; the worker's view. */
		async function relayedHold(
			raw: RawPeer,
			workers: RawPeer[],
			hold: number,
			session: string,
			index: number,
		): Promise<{ readonly worker: RawPeer; readonly held: Held }> {
			holdPlaced(raw, hold, session);
			const worker = await workerAt(workers, index);
			const held = await worker.next("hold");
			bindPlaced(worker, held);
			await raw.next("bound");
			return { worker, held };
		}

		it("forward an upstream event message at once with the tab's origin, never acknowledging it themselves", async () => {
			const { raw, workers } = await eventRelay();
			const { worker, held } = await relayedHold(raw, workers, 0, "S1", 0);
			worker.send(workerEvents(held, [1, 2]));
			await transported();
			expect(tabEvents(raw)).toEqual([
				[
					[0, 1],
					[0, 2],
				],
			]);
			const forwarded = raw.received.find(({ kind }) => kind === "event") as Extract<Message, { kind: "event" }>;
			expect(forwarded.origin).toBeUndefined();
			expect(eventAcksOf(worker)).toEqual([]);
			raw.send({ kind: "ack", events: 1 });
			await transported();
			expect(eventAcksOf(worker)).toEqual([{ ...originOf(held), events: 1 }]);
		});

		it("return each ticket to its sender: the relay's own events and two workers' on one tab origin, acks spanning them", async () => {
			const { raw, workers, server, probe } = await eventRelay();
			const one = await relayedHold(raw, workers, 0, "S1", 0);
			const two = await relayedHold(raw, workers, 1, "S2", 1);
			raw.send({
				kind: "hold",
				hold: 2,
				type: Match.name,
				version: Match.version,
				fingerprint: Match.fingerprint,
				params: jsonPart({ id: 1 }),
				address: SERVER_ADDRESS,
			});
			await raw.next("bound");
			// Tickets in order: worker one, the relay's own, worker two, worker one.
			one.worker.send(workerEvents(one.held, [1]));
			await transported();
			probe.paddles[0]!.emit({ y: 2 });
			await transported();
			two.worker.send(workerEvents(two.held, [3]));
			await transported();
			one.worker.send(workerEvents(one.held, [4]));
			await transported();
			expect(tabEvents(raw).map((entries) => entries.map(([, y]) => y))).toEqual([[1], [2], [3], [4]]);
			raw.send({ kind: "ack", events: 3 });
			await transported();
			expect(eventAcksOf(one.worker)).toEqual([{ ...originOf(one.held), events: 1 }]);
			expect(eventAcksOf(two.worker)).toEqual([{ ...originOf(two.held), events: 1 }]);
			raw.send({ kind: "ack", events: 1 });
			await transported();
			expect(eventAcksOf(one.worker)).toEqual([
				{ ...originOf(one.held), events: 1 },
				{ ...originOf(one.held), events: 1 },
			]);
			expect(server).toBeDefined();
		});

		it("filter entries of holds not relayed over the link after a release: some, then all, forwarded and never acked by the relay", async () => {
			const { raw, workers } = await eventRelay();
			const { worker, held } = await relayedHold(raw, workers, 0, "S1", 0);
			holdPlaced(raw, 1, "S1");
			const other = await worker.next("hold");
			bindPlaced(worker, other);
			await raw.next("bound");
			raw.send({ kind: "release", hold: 1 });
			await worker.next("release");
			worker.send({
				...workerEvents(held, [1]),
				events: [...workerEvents(held, [1]).events, ...workerEvents(held, [2], 1).events],
			});
			worker.send(workerEvents(held, [3], 1));
			await transported();
			expect(tabEvents(raw)).toEqual([[[0, 1]], []]);
			expect(eventAcksOf(worker)).toEqual([]);
			raw.send({ kind: "ack", events: 2 });
			await transported();
			expect(eventAcksOf(worker)).toEqual([{ ...originOf(held), events: 2 }]);
		});

		it("credit two senders behind an upstream relay in order: a filtered second message behind an unconsumed first", async () => {
			// The raw worker plays a relay with two senders behind it: its acks must arrive in its messages' order.
			const { raw, workers } = await eventRelay();
			const { worker, held } = await relayedHold(raw, workers, 0, "S1", 0);
			holdPlaced(raw, 1, "S1");
			const other = await worker.next("hold");
			bindPlaced(worker, other);
			await raw.next("bound");
			raw.send({ kind: "release", hold: 1 });
			await worker.next("release");
			// The first sender's message, then the second's, all of whose entries the relay filters.
			worker.send(workerEvents(held, [1]));
			worker.send(workerEvents(held, [2], 1));
			await transported();
			// An early ack of the filtered one would credit the first sender's message, still unconsumed at the tab.
			expect(eventAcksOf(worker)).toEqual([]);
			raw.send({ kind: "ack", events: 1 });
			await transported();
			expect(eventAcksOf(worker)).toEqual([{ ...originOf(held), events: 1 }]);
			raw.send({ kind: "ack", events: 1 });
			await transported();
			expect(eventAcksOf(worker).map(({ events }) => events)).toEqual([1, 1]);
		});

		it("consume the tickets of an upstream link that dropped, never crediting its replacement", async () => {
			const { raw, workers } = await eventRelay();
			const first = await relayedHold(raw, workers, 0, "S1", 0);
			first.worker.send(workerEvents(first.held, [1]));
			await transported();
			first.worker.close();
			await transported();
			const next = await workerAt(workers, 1);
			const held = await next.next("hold");
			bindPlaced(next, held);
			await raw.next("bound");
			next.send(workerEvents(held, [2]));
			await transported();
			raw.send({ kind: "ack", events: 1 });
			await transported();
			expect(eventAcksOf(next)).toEqual([]);
			raw.send({ kind: "ack", events: 1 });
			await transported();
			expect(eventAcksOf(next)).toEqual([{ ...originOf(held), events: 1 }]);
		});

		it("retire the tab's origin only once its tickets drained: closed upstream after the last ack", async () => {
			const { raw, workers } = await eventRelay();
			const { worker, held } = await relayedHold(raw, workers, 0, "S1", 0);
			worker.send(workerEvents(held, [1]));
			await transported();
			raw.send({ kind: "release", hold: 0 });
			await worker.next("release");
			await transported();
			expect(worker.received.filter(({ kind }) => kind === "closed")).toEqual([]);
			raw.send({ kind: "ack", events: 1 });
			await transported();
			expect(worker.received.filter(({ kind }) => kind === "closed")).toEqual([
				{ kind: "closed", origin: held.origin },
			]);
		});

		it("drop the tab's tickets when it closes: one closed upstream, later events of the origin ignored", async () => {
			const { raw, workers, server } = await eventRelay();
			const { worker, held } = await relayedHold(raw, workers, 0, "S1", 0);
			worker.send(workerEvents(held, [1]));
			await transported();
			raw.close();
			await transported();
			expect(worker.received.filter(({ kind }) => kind === "closed")).toEqual([
				{ kind: "closed", origin: held.origin },
			]);
			worker.send(workerEvents(held, [2]));
			await transported();
			expect(worker.closed).toBe(false);
			expect(server).toBeDefined();
		});
	});
});

/** A worker type with an event member (placed by its session), and a server view re-exposing it. */
const PlacedMatch = remote("app.placed-match", {
	version: 1,
	params: { session: str() },
	hostAddress: ({ session }) => Session({ id: session }),
	variants: { player: { events: { paddle: Sample } } },
});

const Lobby = remote("app.lobby", {
	version: 1,
	params: { session: str() },
	hostAddress: () => Server(),
	variants: { player: { events: { paddle: Sample } } },
});

describe("events across real hosts", () => {
	/** A tab, a server and workers serving `PlacedMatch` (their sources in `paddles`), the server serving `Lobby`. */
	async function hosts() {
		const paddles: EventSource<Sample>[] = [];
		const relay = await relayed({
			worker: (h) =>
				h.serve(PlacedMatch, (_, _principal, self) => {
					const paddle = self.events<Sample>();
					paddles.push(paddle);
					return { variant: "player", members: { paddle } };
				}),
			server: (h) =>
				h.serve(Lobby, ({ session }, _principal, self) => ({
					variant: "player",
					members: { paddle: self.get(PlacedMatch, { session }).paddle },
				})),
		});
		return { ...relay, paddles };
	}

	it("reach a tab from a worker through the relay, and through the server's re-exposure, value and stamp unchanged", async () => {
		const { tab, paddles } = await hosts();
		const direct = await tab.get(PlacedMatch, { session: "S1" }, context);
		const lobby = await tab.get(Lobby, { session: "S1" }, context);
		const seen: string[] = [];
		const stamps = new Set<number>();
		await direct.paddle.on(({ value, at }) => {
			seen.push(`direct${value.y}`);
			stamps.add(at);
		}, context);
		await lobby.paddle.on(({ value, at }) => {
			seen.push(`lobby${value.y}`);
			stamps.add(at);
		}, context);
		// The tab's direct hold and the server's hold for the lobby are two holds on the worker's one object.
		await transported();
		paddles.at(-1)!.emit({ y: 1 });
		for (let turn = 0; turn < 4; turn++) await transported();
		expect(seen.sort()).toEqual(["direct1", "lobby1"]);
		expect(stamps.size).toBe(1);
	});
});

describe("relayed calls in a real worker's finite window", () => {
	/** A worker type whose `wait` runs until its call is aborted, each run recorded. */
	const Waiter = remote("app.waiter", {
		version: 1,
		params: { session: str(), id: int() },
		hostAddress: ({ session }) => Session({ id: session }),
		variants: { v: { methods: { wait: method(undefined, int()) } } },
	});

	it("never exceed it when a hold with a forwarded call is released: the release goes before the next call", async () => {
		const runs: number[] = [];
		const { tab, errors } = await relayed({
			workerCallWindow: 1,
			worker: (h) =>
				h.serve(Waiter, ({ id }, _principal) => ({
					variant: "v",
					members: {
						wait: async (ctx) => {
							runs.push(id);
							await untilAborted(ctx);
							return id;
						},
					},
				})),
		});
		const a = await tab.get(Waiter, { session: "S1", id: 1 }, context);
		const b = await tab.get(Waiter, { session: "S1", id: 2 }, context);
		void a.wait(context).catch(() => {});
		const second = withCancel(context);
		void b.wait(second.context).catch(() => {});
		await transported();
		// The worker's window of 1: b's call waits at the relay.
		expect(runs).toEqual([1]);
		a.release();
		await transported();
		expect(runs).toEqual([1, 2]);
		expect(errors.worker).toEqual([]);
		expect(errors.server).toEqual([]);
		expect(b.state.value).toEqual({ kind: "live" });
		second.cancel();
	});
});
