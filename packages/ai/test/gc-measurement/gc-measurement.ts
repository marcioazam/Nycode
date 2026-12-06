// GC-based measurements for cost guards and leak tests: bytes a function allocates, and collecting garbage on demand.
import { GCProfiler, getHeapStatistics, setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

setFlagsFromString("--expose-gc");
const gc = runInNewContext("gc") as () => void;

/** Run a full garbage collection a few times, yielding in between so finalizers and weak references settle. */
export async function collectGarbage(): Promise<void> {
	for (let round = 0; round < 4; round++) {
		await new Promise((resolve) => setImmediate(resolve));
		gc();
	}
}

/**
 * References still alive after collecting garbage, retrying a bounded number of times with a timer yield between tries:
 * on a loaded machine pending I/O callbacks can hold a released object for a few turns. A real leak never clears.
 */
export async function aliveAfterCollection<T extends object>(references: WeakRef<T>[]): Promise<WeakRef<T>[]> {
	let alive = references;
	for (let attempt = 0; attempt < 10; attempt++) {
		await collectGarbage();
		alive = alive.filter((reference) => reference.deref() !== undefined);
		if (alive.length === 0) break;
		await new Promise((resolve) => setTimeout(resolve, 10));
	}
	return alive;
}

/**
 * Bytes `run` allocates on the JavaScript heap, including garbage collected while it ran: the heap growth plus what
 * every collection during the run freed.
 */
export async function allocatedBytes(run: () => unknown): Promise<number> {
	gc();
	const profiler = new GCProfiler();
	profiler.start();
	const before = getHeapStatistics().used_heap_size;
	await run();
	const after = getHeapStatistics().used_heap_size;
	const { statistics } = profiler.stop();
	let freed = 0;
	for (const collection of statistics) {
		freed += collection.beforeGC.heapStatistics.usedHeapSize - collection.afterGC.heapStatistics.usedHeapSize;
	}
	return after - before + freed;
}
