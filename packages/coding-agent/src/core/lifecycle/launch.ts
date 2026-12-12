// Entry of the CLI: supervise first (no other module of the CLI is loaded in the supervisor), then run the CLI.

import { type CliLoader, launchWith } from "./supervisor.ts";

export { markLifecycleRoot } from "./supervisor.ts";

/** Launches the CLI through `loadCli`, `cli/run.ts` by default (the Node entry `src/cli.ts`). */
export function launch(args: string[], loadCli: CliLoader = () => import("../../cli/run.ts")): void {
	launchWith(args, loadCli);
}
