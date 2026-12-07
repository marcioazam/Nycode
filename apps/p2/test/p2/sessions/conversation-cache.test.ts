import assert from "node:assert/strict";
import { test } from "node:test";
import type { TranscriptView } from "@nycode/durable";
import { clearKept, flush, keep, keepSessions, loadKept } from "../../../src/web/chat/conversation-cache.ts";

/** Minimal in-memory IDB implementation sufficient for conversation-cache.ts. */
function fakeIndexedDB() {
	const rows = new Map<string, unknown>();
	const req = <T>(value: T): IDBRequest<T> => {
		const request = { result: value, error: null, onsuccess: null, onerror: null } as unknown as IDBRequest<T>;
		queueMicrotask(() => request.onsuccess?.(new Event("success")));
		return request;
	};
	const db = {
		objectStoreNames: { contains: () => true },
		createObjectStore: () => ({}),
		deleteObjectStore: () => {},
		transaction: () => {
			const tx = {
				oncomplete: null as ((event: Event) => void) | null,
				onerror: null as ((event: Event) => void) | null,
				error: null,
				objectStore: () => ({
					get: (key: string) => req(rows.get(key)),
					put: (value: { key: string }) => {
						rows.set(value.key, value);
						return req(value.key);
					},
					delete: (key: string) => {
						rows.delete(key);
						return req(undefined);
					},
					getAll: () => req([...rows.values()]),
					getAllKeys: () => req([...rows.keys()]),
					clear: () => {
						rows.clear();
						return req(undefined);
					},
				}),
			};
			setTimeout(() => tx.oncomplete?.(new Event("complete")), 0);
			return tx as unknown as IDBTransaction;
		},
	};
	const idb = {
		open: () => {
			const request = {
				result: db,
				error: null,
				onupgradeneeded: null,
				onsuccess: null,
				onerror: null,
				onblocked: null,
			} as unknown as IDBOpenDBRequest;
			queueMicrotask(() => request.onsuccess?.(new Event("success")));
			return request;
		},
	} as unknown as IDBFactory;
	return { idb, rows };
}

const sampleView = (): TranscriptView =>
	({
		conversation: 1,
		items: [],
		docs: {},
	}) as unknown as TranscriptView;

test("keepSessions drops pending debounced writes for deleted sessions so flush never writes them back", async () => {
	const { idb, rows } = fakeIndexedDB();
	const prev = globalThis.indexedDB;
	Object.defineProperty(globalThis, "indexedDB", { value: idb, configurable: true, writable: true });
	try {
		await clearKept();
		// Queue a debounced write for a deleted session ("gone#1") and a live session ("alive#1").
		keep("gone#1", () => ({ view: sampleView(), sizes: [] }));
		keep("alive#1", () => ({ view: sampleView(), sizes: [] }));
		// Before the debounce timer fires, the server's session list drops "gone".
		await keepSessions(new Set(["alive"]));
		// Flushing after keepSessions must NOT resurrect "gone#1" in IndexedDB.
		await flush();
		assert.equal(await loadKept("gone#1"), undefined);
		assert.equal(rows.has("gone#1"), false);
		assert.ok(await loadKept("alive#1"));
	} finally {
		await clearKept();
		Object.defineProperty(globalThis, "indexedDB", { value: prev, configurable: true, writable: true });
	}
});
