/**
 * `/rewind` seams between core and the git-checkpoint extension: RPC mode invokes file rewind, and the session
 * registers the partial compaction behind "Summarize up to here", without either importing the other's internals.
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

export type CompactUpToHandler = (firstKeptEntryId: string, customInstructions?: string) => Promise<unknown>;

const compactUpToSlot = sharedSlot<CompactUpToHandler>("compact-up-to");

/** Register (or clear with undefined) a session-level handler for partial `/rewind` "Summarize up to here". */
export function setCompactUpToHandler(fn: CompactUpToHandler | undefined): void {
	compactUpToSlot.set(fn);
}

/** Return the active partial compaction handler, if registered. */
export function getCompactUpToHandler(): CompactUpToHandler | undefined {
	return compactUpToSlot.get();
}
