// Regression test for S05B1-007: /files directory browser must ignore stale list responses
// that resolve after the user has navigated to a newer directory.
import assert from "node:assert/strict";
import { test } from "node:test";
import { stripTerminalSequences } from "@nycode/tui";
import { Workspace } from "../../plugins/workspace/contract.ts";
import type { WorkspaceQuery, WorkspaceResult } from "../../plugins/workspace/protocol.ts";
import workspaceTui, { WORKSPACE_COMMANDS } from "../../plugins/workspace/tui.ts";
import { poll } from "./helpers.ts";
import { type Stub, topology } from "./tui-fixture.ts";

const ENTER = "\r";
const UP = "\x1b[A";
const DOWN = "\x1b[B";

test("/files ignores stale parent list responses that arrive after navigating into a subdirectory", async (t) => {
	const pending = new Map<string, ReturnType<typeof Promise.withResolvers<WorkspaceResult>>>();
	let calls = 0;
	const worker: Stub[] = [
		[
			Workspace,
			(_input, _principal, self) => ({
				variant: "reader",
				changes: self.state(0),
				query: async (request: WorkspaceQuery): Promise<WorkspaceResult> => {
					if (request.kind !== "list") return { kind: "status", repo: false };
					calls++;
					if (calls === 1 && request.path === "") {
						return {
							kind: "list",
							path: "",
							entries: [
								{ name: "alpha", kind: "directory", size: 0, mtimeMs: 0 },
								{ name: "beta", kind: "directory", size: 0, mtimeMs: 0 },
								{ name: "root-only.txt", kind: "file", size: 10, mtimeMs: 0 },
							],
							truncated: false,
						};
					}
					const key = `${calls}:${request.path}`;
					const deferred = Promise.withResolvers<WorkspaceResult>();
					pending.set(key, deferred);
					return deferred.promise;
				},
			}),
		],
	];

	const ui = await topology(t, { server: [], worker, facets: [workspaceTui] });
	WORKSPACE_COMMANDS["p2.files"]!.run(ui.runtime.ctx);
	await poll(
		async () => stripTerminalSequences(await ui.screen()).includes("alpha/"),
		3_000,
		"initial root listing renders",
	);

	ui.send(ENTER); // opens "alpha" -> issues call 2 for path "alpha"
	await poll(() => pending.has("2:alpha"), 2_000, "first subdir list is in flight");
	pending.get("2:alpha")!.resolve({
		kind: "list",
		path: "alpha",
		entries: [{ name: "child", kind: "directory", size: 0, mtimeMs: 0 }],
		truncated: false,
	});
	await poll(async () => stripTerminalSequences(await ui.screen()).includes("child/"), 2_000, "alpha listing renders");

	ui.send(DOWN); // move from "../" to "child/"
	ui.send(ENTER); // dir = "alpha/child", issues call 3 (slow)
	await poll(() => pending.has("3:alpha/child"), 2_000, "call 3 for alpha/child is in flight");
	// Navigate back up ("../") while call 3 is still pending:
	ui.send(UP);
	ui.send(ENTER); // row 0 is "../" -> dir = "alpha", issues call 4 (fast)
	await poll(() => pending.has("4:alpha"), 2_000, "call 4 for alpha is in flight");

	// Newer call 4 ("alpha") resolves FIRST:
	pending.get("4:alpha")!.resolve({
		kind: "list",
		path: "alpha",
		entries: [{ name: "fresh-alpha.txt", kind: "file", size: 1, mtimeMs: 0 }],
		truncated: false,
	});
	await poll(
		async () => stripTerminalSequences(await ui.screen()).includes("fresh-alpha.txt"),
		2_000,
		"newer alpha listing renders",
	);

	// Stale call 3 ("alpha/child") resolves SECOND: must be ignored!
	pending.get("3:alpha/child")!.resolve({
		kind: "list",
		path: "alpha/child",
		entries: [{ name: "stale-child.txt", kind: "file", size: 1, mtimeMs: 0 }],
		truncated: false,
	});
	await new Promise((resolve) => setTimeout(resolve, 30));

	const rendered = stripTerminalSequences(await ui.screen());
	assert.match(rendered, /Files: alpha/);
	assert.match(rendered, /fresh-alpha\.txt/, "newer directory entries must remain displayed");
	assert.doesNotMatch(rendered, /stale-child\.txt/, "stale directory response must not overwrite newer rows");
});
