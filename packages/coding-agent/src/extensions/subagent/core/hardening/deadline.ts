/**
 * Deadline management for subagent runs: schedules a checkpoint steer via the fleet inbox
 * before hard timeout so the child can finish its current step and write a concise handoff
 * prior to SIGTERM/SIGKILL.
 */

import { randomUUID } from "node:crypto";
import { appendInbox } from "../../fleet/store.ts";

const MAX_CHECKPOINT_LEAD_MS = 30_000;
const CHECKPOINT_LEAD_RATIO = 0.2;

/**
 * Compute when the deadline checkpoint steer fires:
 * `timeoutMs - Math.min(30_000, Math.floor(timeoutMs * 0.2))`.
 */
export function computeDeadlineCheckpointMs(timeoutMs: number): number {
	if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return 0;
	const leadMs = Math.min(MAX_CHECKPOINT_LEAD_MS, Math.floor(timeoutMs * CHECKPOINT_LEAD_RATIO));
	return Math.max(0, timeoutMs - leadMs);
}

/** Build the steer text delivered to the subagent at the deadline checkpoint. */
export function deadlineCheckpointMessage(remainingMs: number): string {
	const seconds = Math.max(1, Math.ceil(remainingMs / 1000));
	return `[deadline checkpoint: ~${seconds}s remaining] Stop starting new work. Wrap up your current step immediately and write a concise handoff summarizing what you completed, any files modified, and what remains.`;
}

/** Write a deadline checkpoint steer to the child's fleet inbox (picked up by fleet/inbox.ts). */
export function sendDeadlineCheckpointSteer(fleetDir: string | undefined, runId: string, remainingMs: number): boolean {
	if (!fleetDir || !runId) return false;
	appendInbox(fleetDir, runId, {
		id: `deadline-${randomUUID().slice(0, 8)}`,
		t: Date.now(),
		text: deadlineCheckpointMessage(remainingMs),
	});
	return true;
}

export interface DeadlineScheduleOptions {
	readonly timeoutMs: number;
	readonly onCheckpoint: (remainingMs: number) => void;
	readonly onTimeout: () => void;
}

export interface DeadlineHandle {
	cancel(): void;
	checkpointFired(): boolean;
	timedOut(): boolean;
}

/**
 * Arm both the checkpoint steer timer and the hard timeout timer for a run.
 * Both timers are unref'd so they never block process exit if leaked, and `cancel()` clears both.
 */
export function scheduleDeadline(options: DeadlineScheduleOptions): DeadlineHandle {
	const { timeoutMs, onCheckpoint, onTimeout } = options;
	let didCheckpoint = false;
	let didTimeout = false;
	let cancelled = false;

	if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
		return {
			cancel() {
				cancelled = true;
			},
			checkpointFired: () => didCheckpoint,
			timedOut: () => didTimeout,
		};
	}

	const checkpointMs = computeDeadlineCheckpointMs(timeoutMs);
	const remainingAtCheckpoint = Math.max(0, timeoutMs - checkpointMs);

	let checkpointTimer: ReturnType<typeof setTimeout> | undefined;
	if (checkpointMs > 0 && checkpointMs < timeoutMs) {
		checkpointTimer = setTimeout(() => {
			if (cancelled || didTimeout) return;
			didCheckpoint = true;
			onCheckpoint(remainingAtCheckpoint);
		}, checkpointMs);
		checkpointTimer.unref?.();
	}

	const timeoutTimer = setTimeout(() => {
		if (cancelled) return;
		didTimeout = true;
		onTimeout();
	}, timeoutMs);
	timeoutTimer.unref?.();

	return {
		cancel() {
			if (cancelled) return;
			cancelled = true;
			if (checkpointTimer) clearTimeout(checkpointTimer);
			clearTimeout(timeoutTimer);
		},
		checkpointFired: () => didCheckpoint,
		timedOut: () => didTimeout,
	};
}
