// Remote bodies, bounded memory, host pieces, and the FlushScheduler.

import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ChordStore } from "../../../src/store/store.ts";
import {
	decodeBatch,
	encodeBatch,
	FileSyncStateStore,
	FlushScheduler,
	HistoryUnavailableError,
	LOG_START,
	pullSession,
	remoteHead,
	type SyncFileSystem,
	uploadSession,
} from "../../../src/sync/index.ts";
import { nodeFiles } from "../node-files.ts";
import {
	commitAll,
	context,
	countingFiles,
	device,
	directories,
	entry,
	MemoryState,
	type Rows,
	reads,
	remote,
	SESSION,
	seedBatches,
	sessionStore,
	tracked,
} from "./sync-test-support.ts";

describe("remote bodies", () => {
	it("closes a body's file at its end, and on return() also before the first read", async () => {
		const { files, readers } = countingFiles();
		const store = await remote(files);
		const source = tracked(await sessionStore());
		await commitAll(source, seedBatches().slice(0, 2));
		await uploadSession({ sessionId: SESSION, device: "laptop", source, store, state: new MemoryState(), context });

		const read = (await store.getBatch(SESSION, LOG_START, context))!;
		let commits = 0;
		for await (const _ of decodeBatch(read)) commits++;
		expect(commits).toBeGreaterThan(0);
		expect(readers).toEqual({ opened: 1, closed: 1 });

		const unread = (await store.getBatch(SESSION, LOG_START, context))!;
		expect(readers).toEqual({ opened: 2, closed: 1 });
		await unread[Symbol.asyncIterator]().return!();
		await unread[Symbol.asyncIterator]().return!();
		expect(readers).toEqual({ opened: 2, closed: 2 });
		expect(await unread[Symbol.asyncIterator]().next()).toEqual({ done: true, value: undefined });
	});

	it("closes a body a pull read and then refused", async () => {
		const { files, readers } = countingFiles();
		const store = await remote(files);
		const laptop = device("laptop", store);
		await laptop.commit(seedBatches().slice(0, 2));
		await laptop.upload();
		const replica = device("replica", store);
		await replica.pull();
		// An archive slot after the replica's head: a full state, which does not apply on top of its store.
		const head = remoteHead(await store.list(SESSION, context));
		await store.putBatch(SESSION, head, head + 1, "laptop", encodeBatch([]), context, { archive: true });

		await expect(replica.pull()).rejects.toThrow(HistoryUnavailableError);
		expect(readers.opened).toBeGreaterThan(1);
		expect(readers.closed).toBe(readers.opened);
	});
});

// Each test moves megabytes through gzip and SQLite: about 2 s on a CI runner, over 5 s when the suite loads it.
describe("bounded memory", { timeout: 30_000 }, () => {
	/** Rows of `size` characters each, one per commit: about `count * size` bytes of history. */
	function bigBatches(count: number, size: number): Rows[] {
		return Array.from({ length: count }, (_, index) => [{ id: `big${index}`, n: index, pad: "x".repeat(size) }]);
	}

	it("ends a batch at BATCH_BYTES, so a large history uploads in several slots", async () => {
		const store = await remote();
		const laptop = device("laptop", store);
		// 24 commits of ~1 MB: about three batches of BATCH_BYTES (8 MB).
		await laptop.commit(bigBatches(24, 1024 * 1024));
		expect(await laptop.upload()).toEqual({ type: "uploaded", head: (await laptop.store()).lastSeq });
		const slots = (await store.list(SESSION, context)).batches;
		expect(slots.length).toBeGreaterThanOrEqual(3);
		for (const [index, slot] of slots.entries()) if (index > 0) expect(slot.after).toBe(slots[index - 1]!.to);
		const replica = device("replica", store);
		await replica.pull();
		expect(await reads(await replica.store())).toEqual(await reads(await laptop.store()));
	});

	it("applies a large batch in chunks of APPLY_BYTES, and a pull stopped between them resumes", async () => {
		const store = await remote();
		const laptop = device("laptop", store);
		// 6 commits of ~1 MB in one batch: about two apply chunks of APPLY_BYTES (4 MB).
		await laptop.commit(bigBatches(6, 1024 * 1024));
		await laptop.upload();
		expect((await store.list(SESSION, context)).batches).toHaveLength(1);
		const viewer = device("viewer", store);
		const local = tracked(await sessionStore());
		const chord = local as ChordStore;
		let applied = 0;
		const apply = chord.replay.bind(chord);
		chord.replay = ((...args: Parameters<ChordStore["replay"]>) => {
			if (++applied === 2) return Promise.reject(new Error("power cut"));
			return apply(...args);
		}) as ChordStore["replay"];
		const pull = () =>
			pullSession({
				sessionId: SESSION,
				store,
				local: { kind: "store", store: local },
				state: viewer.state,
				context,
			});
		await expect(pull()).rejects.toThrow("power cut");
		const midway = local.lastSeq;
		expect(midway).toBeGreaterThan(0);
		expect(midway).toBeLessThan((await laptop.store()).lastSeq);
		await pull();
		// The first chunk was applied, the second refused, then the resumed pull applied the rest in more chunks.
		expect(applied).toBeGreaterThanOrEqual(3);
		expect(await reads(local)).toEqual(await reads(await laptop.store()));
	});
});

describe("host pieces", () => {
	it("lists sessions and keeps the last metadata written", async () => {
		const store = await remote();
		expect(await store.sessions(undefined, context)).toEqual({ sessions: [], cursor: "", more: false });
		const laptop = device("laptop", store);
		await laptop.commit([entry(1)], "s2");
		await laptop.upload("s2");
		await store.putMeta("s1", { title: "first" }, context);
		await store.putMeta("s1", { title: "renamed", origin: "laptop" }, context);
		expect((await store.sessions(undefined, context)).sessions).toEqual([
			{ id: "s1", head: LOG_START, meta: { title: "renamed", origin: "laptop" } },
			{ id: "s2", head: (await laptop.store("s2")).lastSeq, meta: undefined },
		]);
		expect(await store.getMeta("s1", context)).toEqual({ title: "renamed", origin: "laptop" });
		expect(await store.getMeta("s2", context)).toBeUndefined();
	});

	it("refuses session IDs that leave the root", async () => {
		const store = await remote();
		for (const id of ["..", "../x", "a/b", "", ".hidden"]) {
			await expect(store.list(id, context)).rejects.toThrow("Invalid session ID");
		}
	});

	it("keeps sync state in files", async () => {
		const directory = await mkdtemp(join(tmpdir(), "chord-sync-state-"));
		directories.push(directory);
		const state = new FileSyncStateStore(nodeFiles, join(directory, "sync"));
		expect(await state.get(SESSION, context)).toBeUndefined();
		await state.set(SESSION, { syncedHead: 3, pulling: 7 }, context);
		expect(await state.get(SESSION, context)).toEqual({ syncedHead: 3, pulling: 7 });
		await state.set(SESSION, { syncedHead: undefined }, context);
		expect(await state.get(SESSION, context)).toEqual({ syncedHead: undefined });
		await state.delete(SESSION, context);
		expect(await state.get(SESSION, context)).toBeUndefined();
	});

	it("isolates concurrent writes with distinct temporary paths (S04R2-3)", async () => {
		let entered = 0;
		let release: (() => void) | undefined;
		const bothStarted = new Promise<void>((resolve) => {
			release = resolve;
		});
		const tempPaths: string[] = [];
		const yieldingFiles: SyncFileSystem = {
			...nodeFiles,
			writeFile: async (path, content, ctx) => {
				tempPaths.push(path);
				const result = await nodeFiles.writeFile(path, content, ctx);
				if (++entered === 2) release?.();
				await bothStarted;
				return result;
			},
			appendFile: async (path, content, ctx) => {
				await new Promise((resolve) => setTimeout(resolve, 0));
				return nodeFiles.appendFile(path, content, ctx);
			},
		};
		const store = await remote(yieldingFiles);
		const first = { title: "alpha", count: 1 };
		const second = { title: "beta", count: 2 };
		await Promise.all([store.putMeta(SESSION, first, context), store.putMeta(SESSION, second, context)]);
		expect(new Set(tempPaths).size).toBe(2);
		const saved = await store.getMeta(SESSION, context);
		expect([first, second]).toContainEqual(saved);

		// Two concurrent multi-chunk putBatch writes for the same `after` do not interleave bytes or lose a temp file.
		entered = 0;
		const batchGate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const batchFiles: SyncFileSystem = {
			...nodeFiles,
			writeFile: async (path, content, ctx) => {
				const result = await nodeFiles.writeFile(path, content, ctx);
				if (path.includes("batches") && ++entered === 2) release?.();
				if (path.includes("batches")) await batchGate;
				return result;
			},
			appendFile: async (path, content, ctx) => {
				await new Promise((resolve) => setTimeout(resolve, 0));
				return nodeFiles.appendFile(path, content, ctx);
			},
		};
		const batchStore = await remote(batchFiles);
		const chunks = async function* (parts: readonly string[]) {
			for (const part of parts) yield new TextEncoder().encode(part);
		};
		await Promise.all([
			batchStore.putBatch(SESSION, LOG_START, 1, "dev-a", chunks(["AAA-", "111"]), context),
			batchStore.putBatch(SESSION, LOG_START, 1, "dev-b", chunks(["BBB-", "222"]), context),
		]);
		const body = await batchStore.getBatch(SESSION, LOG_START, context);
		expect(body).toBeDefined();
		const received: Uint8Array[] = [];
		for await (const chunk of body!) received.push(chunk);
		expect(["AAA-111", "BBB-222"]).toContain(Buffer.concat(received).toString("utf8"));
	});
});

describe("FlushScheduler", () => {
	function clock() {
		let now = 0;
		const timers: { at: number; callback: () => void; armed: boolean }[] = [];
		return {
			now: () => now,
			setTimer: (callback: () => void, delayMs: number) => {
				const timer = { at: now + delayMs, callback, armed: true };
				timers.push(timer);
				return () => {
					timer.armed = false;
				};
			},
			/** Fire due timers at their own times, letting each callback's promises settle before the next. */
			async advance(ms: number) {
				const end = now + ms;
				while (true) {
					const next = timers.filter((item) => item.armed && item.at <= end).sort((a, b) => a.at - b.at)[0];
					if (next === undefined) break;
					now = next.at;
					next.armed = false;
					next.callback();
					await new Promise((resolve) => setTimeout(resolve, 0));
				}
				now = end;
			},
		};
	}

	it("flushes some time after a commit, sooner after an urgent one, once per window", async () => {
		const time = clock();
		const flushes: number[] = [];
		const scheduler = new FlushScheduler({
			...time,
			flush: async () => void flushes.push(time.now()),
			onError: (error) => {
				throw error;
			},
		});
		scheduler.notify(false);
		scheduler.notify(false);
		await time.advance(4000);
		expect(flushes).toEqual([]);
		scheduler.notify(true);
		await time.advance(200);
		expect(flushes).toEqual([4200]);
		await time.advance(5000);
		expect(flushes).toEqual([4200]);
		await scheduler.close();
		expect(flushes).toEqual([4200, 9200]);
	});

	it("keeps the urgency of commits that arrived during a flush", async () => {
		const time = clock();
		let release: () => void = () => {};
		const flushes: number[] = [];
		const scheduler = new FlushScheduler({
			...time,
			flush: () => {
				flushes.push(time.now());
				return new Promise<void>((resolve) => {
					release = resolve;
				});
			},
			onError: (error) => {
				throw error;
			},
		});
		scheduler.notify(false);
		await time.advance(5000);
		scheduler.notify(false);
		scheduler.notify(true);
		release();
		await new Promise((resolve) => setTimeout(resolve, 0));
		await time.advance(200);
		expect(flushes).toEqual([5000, 5200]);
	});

	it("retries a failed flush with backoff until it succeeds, without another commit", async () => {
		const time = clock();
		const attempts: number[] = [];
		const errors: unknown[] = [];
		const scheduler = new FlushScheduler({
			...time,
			flush: async () => {
				attempts.push(time.now());
				if (attempts.length < 3) throw new Error("offline");
			},
			onError: (error) => errors.push(error),
		});
		scheduler.notify(true);
		await time.advance(5000);
		expect(attempts).toEqual([200, 1200, 3200]);
		expect(errors).toHaveLength(2);
		await time.advance(60_000);
		expect(attempts).toHaveLength(3);
	});
});
