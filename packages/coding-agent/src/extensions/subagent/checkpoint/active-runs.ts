// The subagent runs of this process that are still working, from the background registry and the fleet lanes.
import { allBackgroundRuns, backgroundRun } from "../fleet/background.ts";
import { currentFleetDir, readRecords } from "../fleet/store.ts";

export interface ActiveRun {
	id: string;
	agent: string;
	task: string;
}

/** Background runs plus depth-1 lanes still running outside the registry (auto-detached or Ctrl+B calls). */
export function activeRuns(): ActiveRun[] {
	const runs: ActiveRun[] = allBackgroundRuns()
		// A cancelled run may stay `live` until its process closes; the model should not wait for it.
		.filter((run) => run.state === "running")
		.map((run) => ({ id: run.id, agent: run.agent, task: run.task }));
	const dir = currentFleetDir();
	if (!dir) return runs;
	for (const rec of readRecords(dir)) {
		if (rec.depth === 1 && rec.state === "running" && rec.ownerPid === process.pid && !backgroundRun(rec.id))
			runs.push({ id: rec.id, agent: rec.agent, task: rec.task });
	}
	return runs;
}
