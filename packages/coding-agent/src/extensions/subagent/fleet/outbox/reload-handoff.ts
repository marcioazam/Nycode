/**
 * In-process background run handoff across `/reload` via a global Symbol slot so live
 * background handles survive extension reloads and reattach cleanly on `session_start`.
 */

import type { BackgroundRun } from "../background.ts";

export const BACKGROUND_HANDOFF_SYMBOL = Symbol.for("nycode.subagent.backgroundHandoff");

export interface BackgroundHandoffEntry {
	readonly id: string;
	readonly agent: string;
	readonly task: string;
	readonly state: BackgroundRun["state"];
	readonly sessionId: string;
	readonly live: boolean;
	readonly preservedAt: number;
}

export interface BackgroundHandoffSnapshot {
	readonly generation: number;
	readonly savedAt: number;
	readonly entries: readonly BackgroundHandoffEntry[];
}

interface HandoffGlobalHolder {
	[BACKGROUND_HANDOFF_SYMBOL]?: BackgroundHandoffSnapshot;
}

const globalHolder = globalThis as unknown as HandoffGlobalHolder;

/**
 * Snapshot live/known background run handles on `session_shutdown` (`reason === "reload"`)
 * into `globalThis[Symbol.for("nycode.subagent.backgroundHandoff")]`.
 */
export function preserveBackgroundHandoff(runs: readonly BackgroundRun[]): BackgroundHandoffSnapshot {
	const previous = globalHolder[BACKGROUND_HANDOFF_SYMBOL];
	const now = Date.now();
	const entries: BackgroundHandoffEntry[] = runs
		.filter((run) => run.live === true || run.state === "running")
		.map((run) => ({
			id: run.id,
			agent: run.agent,
			task: run.task,
			state: run.state,
			sessionId: run.sessionId,
			live: Boolean(run.live),
			preservedAt: now,
		}));
	const snapshot: BackgroundHandoffSnapshot = {
		generation: (previous?.generation ?? 0) + 1,
		savedAt: now,
		entries,
	};
	globalHolder[BACKGROUND_HANDOFF_SYMBOL] = snapshot;
	return snapshot;
}

/**
 * Consume and reattach preserved background handles on `session_start` after `/reload`.
 * Matches preserved entries against currently registered runs (keeping only entries still present).
 */
export function reattachBackgroundHandoff(
	currentRuns: readonly BackgroundRun[],
): { readonly generation: number; readonly reattached: readonly BackgroundHandoffEntry[] } | undefined {
	const snapshot = globalHolder[BACKGROUND_HANDOFF_SYMBOL];
	if (!snapshot) return undefined;
	globalHolder[BACKGROUND_HANDOFF_SYMBOL] = undefined;
	const liveById = new Map(currentRuns.map((run) => [run.id, run] as const));
	const reattached = snapshot.entries.filter((entry) => liveById.has(entry.id));
	return {
		generation: snapshot.generation,
		reattached,
	};
}

/** Inspect pending handoff snapshot without consuming it. */
export function peekBackgroundHandoff(): BackgroundHandoffSnapshot | undefined {
	return globalHolder[BACKGROUND_HANDOFF_SYMBOL];
}

/** Clear the global handoff slot (for quit or test cleanup). */
export function clearBackgroundHandoff(): void {
	globalHolder[BACKGROUND_HANDOFF_SYMBOL] = undefined;
}
