// Starting a run and handing it between generations.

import type { Draft } from "@nycode/chord/delta";
import type { TaskCreationOptions } from "../../../session/transaction.ts";
import type { Tx } from "../../../session-types.ts";
import type { ConversationId, EntryId, SubmissionId, TaskId } from "../../../types.ts";
import type { LiveState } from "../../documents/live.ts";
import { GenerationTask } from "../generation.ts";
import type { GenerationResult } from "./types.ts";

/**
 * Start a run for `inputs`, placed input submissions, whose first entry is `first` (`LiveRun.first`): a new generation
 * takes `nycode.live.run`. Removes `runFailure`, unless `keepFailure`: a run started in the commit that ended the failed one
 * keeps its failure.
 */
export async function startRun(
	tx: Tx,
	conversationId: ConversationId,
	live: Draft<LiveState>,
	run: { readonly inputs: SubmissionId[]; readonly first: EntryId | undefined },
	options?: { readonly keepFailure?: boolean },
): Promise<void> {
	const { inputs, first } = run;
	const taskId = await createGeneration(tx, conversationId, { submissionIds: inputs });
	live.run = { taskId, inputs, turns: 0, ...(first === undefined ? {} : { first }) };
	if (options?.keepFailure !== true) delete live.runFailure;
}

/** A generation owned by its conversation. */
export function createGeneration(
	tx: Tx,
	conversationId: ConversationId,
	telemetry: Pick<TaskCreationOptions, "submissionIds"> = {},
): Promise<TaskId<GenerationResult>> {
	return tx.createTask(GenerationTask, {}, { ownership: { kind: "conversation" }, conversationId, ...telemetry });
}

/** Hand run control from `from` to `to`; the run's inputs move with it. */
export function handOver(live: Draft<LiveState>, from: TaskId, to: TaskId): void {
	if (live.run?.taskId === from) live.run.taskId = to;
}
