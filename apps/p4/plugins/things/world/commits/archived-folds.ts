// The attached archived folds (`ArchivedList`, `world.ts`): read from the store at its turn now, and again after
// the batch of every commit that reaches them — reads queue on the store's line, so they finish in commit order and
// the last told is the newest. Once while a read asked waits for its turn: that read sees every commit before it, so
// a write's commit asking and the write's own ask after it read once; asked after the read got its turn, it reads
// again: never a change missed.

import type { FollowObserver } from "@earendil-works/p4/v1";
import type { ArchivedSource } from "../../lists/archived-lists.ts";
import { ArchivedRowOrder } from "../../lists/lists.ts";
import { sorted } from "../views/world-rows.ts";
import type { World } from "../world.ts";

/** An attached archived list: what it reads, whom it tells, whether it is still held. */
export type ArchivedList = {
	readonly source: ArchivedSource;
	readonly observer: FollowObserver<unknown>;
	attached: boolean;
	/** Whether a read is asked whose turn on the store's line hasn't come yet. */
	queued: boolean;
};

/**
 * Asks archived list `list` to be read again after the running batch, once while a read asked waits for its turn on
 * the store's line: that read sees every commit before it, so an archive-family write's commit asking it and the
 * write's own ask after its commit (`archivedChanged`) read it once. Asked after the read got its turn, it reads
 * again: never a change missed.
 */
export function askArchived(world: World, list: ArchivedList): void {
	if (list.queued) return;
	list.queued = true;
	queueMicrotask(() => void rereadArchived(world, list));
}

/** A read of archived list `list` got its turn on the store's line: what is asked from now on needs another. */
export function readStarted(_world: World, list: ArchivedList): void {
	list.queued = false;
}

/** Reads archived list `list` again and tells its rows whole, unless it was let go of meanwhile. */
async function rereadArchived(world: World, list: ArchivedList): Promise<void> {
	if (!list.attached) return;
	world.context.telemetry.metrics?.counter("things.world.archived").add(1);
	try {
		const rows = sorted(await world.readArchived(list.source, () => readStarted(world, list)), ArchivedRowOrder);
		// A call of an attachment Chord let go of meanwhile counts nothing (Chord §11).
		list.observer.advance({ kind: "value", value: rows, ops: [["r", rows]], retired: false }, world.context);
	} catch (error) {
		list.queued = false;
		list.observer.end({ kind: "failed", error });
	}
}
