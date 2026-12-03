/**
 * Request/reply over Nycode's shared extension bus: is a /goal active? Plan mode refuses to start while a goal drives
 * the session, because a read-only planner and a keep-working loop give the model contradictory orders (ZCode audit
 * finding 15; the reverse check reads plan mode's own PLAN_MODE_CHANNEL state). Nycode loads extensions without a
 * shared module cache, so the question rides the bus; the goal extension answers synchronously through `reply`.
 */

export const GOAL_STATE_CHANNEL = "nycode:goal-state";

export interface GoalStateRequest {
	/** Called by the goal extension only while a goal is active. */
	reply(): void;
}

/** Whether a goal is active; false when none is set or the goal extension is not loaded. */
export function isGoalActive(events: { emit(channel: string, data: unknown): void }): boolean {
	let active = false;
	const request: GoalStateRequest = {
		reply: () => {
			active = true;
		},
	};
	events.emit(GOAL_STATE_CHANNEL, request);
	return active;
}
