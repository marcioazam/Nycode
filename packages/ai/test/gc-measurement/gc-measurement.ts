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
 * Collect garbage until `released()` holds, for at most 50 rounds of a 10 ms wait then a full collection. A
 * background compile job can keep the function it compiles, and so that function's closure context, alive until
 * the main thread finalizes the job: a dropped object can outlive a fixed number of collections. This never fails by
 * itself; the caller asserts afterwards, and a real leak, alive through every round, still fails that assertion.
 */
export async function collectGarbageUntil(released: () => boolean): Promise<void> {
	for (let round = 0; round < 50; round++) {
		// Waiting first lets a finished job be finalized and drops what WeakRef reads keep alive until the task ends.
		await new Promise((resolve) => setTimeout(resolve, 10));
		gc();
		if (released()) return;
	}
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
