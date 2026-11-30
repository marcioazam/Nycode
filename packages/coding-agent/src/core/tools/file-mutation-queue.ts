import { realpath } from "node:fs/promises";
import { resolve } from "node:path";

const fileMutationQueues = new Map<string, Promise<void>>();
let registrationQueue = Promise.resolve();

function isMissingPathError(error: unknown): boolean {
	return (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		(error.code === "ENOENT" || error.code === "ENOTDIR")
	);
}

async function getMutationQueueKey(filePath: string): Promise<string> {
	const resolvedPath = resolve(filePath);
	try {
		return await realpath(resolvedPath);
	} catch (error) {
		if (isMissingPathError(error)) {
			return resolvedPath;
		}
		throw error;
	}
}

/**
 * Serialize file mutation operations targeting the same file.
 * Operations for different files still run in parallel.
 */
export async function withFileMutationQueue<T>(filePath: string, fn: () => Promise<T>): Promise<T> {
	return withOrderedFileMutationQueues([filePath], fn);
}

/**
 * Serialize a multi-file mutation by canonicalizing, deduplicating, and sorting
 * target paths by UTF-16 code unit before acquiring their mutation queues.
 * Prevents AB/BA deadlocks across concurrent callers and self-deadlocks on aliases/symlinks.
 */
export async function withOrderedFileMutationQueues<T>(filePaths: readonly string[], fn: () => Promise<T>): Promise<T> {
	if (filePaths.length === 0) {
		return fn();
	}

	const registration = registrationQueue.then(async () => {
		const rawKeys = await Promise.all(filePaths.map((filePath) => getMutationQueueKey(filePath)));
		const uniqueKeys = [...new Set(rawKeys)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

		const acquired = uniqueKeys.map((key) => {
			const currentQueue = fileMutationQueues.get(key) ?? Promise.resolve();
			let releaseNext!: () => void;
			const nextQueue = new Promise<void>((resolveQueue) => {
				releaseNext = resolveQueue;
			});
			const chainedQueue = currentQueue.then(() => nextQueue);
			fileMutationQueues.set(key, chainedQueue);
			return { key, currentQueue, chainedQueue, releaseNext };
		});

		return acquired;
	});
	registrationQueue = registration.then(
		() => undefined,
		() => undefined,
	);

	const acquired = await registration;
	for (const lock of acquired) {
		await lock.currentQueue;
	}
	try {
		return await fn();
	} finally {
		for (const lock of acquired) {
			lock.releaseNext();
			if (fileMutationQueues.get(lock.key) === lock.chainedQueue) {
				fileMutationQueues.delete(lock.key);
			}
		}
	}
}
