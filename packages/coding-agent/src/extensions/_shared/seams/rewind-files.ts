/**
 * A one-function seam letting RPC mode invoke file rewind on the git-checkpoint
 * extension without core modes importing extension internals directly.
 */

import { sharedSlot } from "./shared-slot.ts";

export interface RewindFilesOptions {
	/** When true, report the files and line counts that would change without modifying disk. */
	dryRun?: boolean;
}

export interface RewindFilesResult {
	canRewind: boolean;
	restored: boolean;
	restoredFiles: number;
	filesChanged?: string[];
	insertions?: number;
	deletions?: number;
	error?: string;
}

export type RewindFilesFn = (entryId: string, options?: RewindFilesOptions) => Promise<RewindFilesResult>;

const slot = sharedSlot<RewindFilesFn>("rewind-files");

/** Register (or clear with undefined) the active session's rewind_files handler. */
export function setRewindFilesHandler(fn: RewindFilesFn | undefined): void {
	slot.set(fn);
}

/** Return the active session's rewind_files handler, if registered. */
export function getRewindFilesHandler(): RewindFilesFn | undefined {
	return slot.get();
}
