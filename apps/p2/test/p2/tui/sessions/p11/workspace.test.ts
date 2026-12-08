// The workspace panels of p2-tui-port.md in the TUI: /files, /changes and /grep read the workspace (participants
// only), the footer's branch, nycodeDiff's numbered lines; view-only guests get no workspace commands, and see under
// which name they joined instead of the editor.
import assert from "node:assert/strict";
import { test } from "node:test";
import chatTui from "../../../../../plugins/chat/tui.ts";
import statusTui from "../../../../../plugins/status/tui.ts";
import { Workspace } from "../../../../../plugins/workspace/contract.ts";
import type { WorkspaceQuery, WorkspaceResult } from "../../../../../plugins/workspace/env/protocol.ts";
import workspaceTui, { nycodeDiff } from "../../../../../plugins/workspace/tui.ts";
import { tuiCoreFacet } from "../../../../../src/tui/core-commands.ts";
import { type Cell, poll } from "../../../helpers.ts";
import type { Stub } from "../../tui-fixture.ts";
import { type Calls, DOWN, ENTER, ESC, setup } from "./fixture.ts";

test("/files, /changes and /grep read the workspace (participants); guests and readers cannot", async (t) => {
	const calls: Calls = {};
	const record = (name: string, args: unknown) => {
		calls[name] = [...(calls[name] ?? []), args];
	};
	let branch: string | undefined = "main";
	const changes: Cell<number>[] = [];
	const workspace: Stub = [
		Workspace,
		(_input, _principal, self) => {
			const counter = self.state(0);
			changes.push(counter);
			return {
				changes: counter,
				query: (query: WorkspaceQuery): WorkspaceResult => {
					record("query", query);
					switch (query.kind) {
						case "list":
							return query.path === ""
								? {
										kind: "list",
										path: "",
										truncated: false,
										entries: [
											{ name: "README.md", kind: "file", size: 12, mtimeMs: 1 },
											{ name: "src", kind: "directory", size: 0, mtimeMs: 1 },
										],
									}
								: {
										kind: "list",
										path: query.path,
										truncated: false,
										entries: [{ name: "main.ts", kind: "file", size: 30, mtimeMs: 1 }],
									};
						case "file":
							return {
								kind: "file",
								path: query.path,
								size: 30,
								binary: false,
								truncated: false,
								text: `// ${query.path}\nconst answer = 42;\n\x1b]52;c;evil\x07export {};`,
							};
						case "status":
							return {
								kind: "status",
								repo: true,
								...(branch ? { branch } : {}),
								head: "0123456789abcdef",
								truncated: false,
								changes: [{ path: "src/main.ts", status: ".M" }],
							};
						case "diff":
							return {
								kind: "diff",
								path: query.path,
								full: false,
								truncated: false,
								patch: "diff --git a/src/main.ts b/src/main.ts\n--- a/src/main.ts\n+++ b/src/main.ts\n@@ -1,2 +1,2 @@\n // src/main.ts\n-const answer = 41;\n+const answer = 42;\n",
							};
						case "search":
							return {
								kind: "search",
								text: query.text,
								path: "",
								truncated: false,
								matches: [{ path: "src/main.ts", line: 2, text: "const answer = 42;" }],
							};
						default:
							throw new Error("unexpected");
					}
				},
			};
		},
	];
	const { screen, send, runtime, worker } = await setup(t, {
		calls,
		worker: [workspace],
		facets: [tuiCoreFacet, chatTui, statusTui, workspaceTui],
	});
	// Nycode's footer: `cwd (branch)`, asked again when files change; a detached HEAD says so.
	await poll(async () => (await screen()).includes("/work (main) • Fixture"));
	branch = "feature";
	const bump = async () =>
		worker.root((root) => {
			for (const cell of changes)
				try {
					cell.replace(root, (cell.value ?? 0) + 1);
				} catch {}
		});
	await bump();
	await poll(async () => (await screen()).includes("/work (feature) • Fixture"));
	branch = undefined;
	await bump();
	await poll(async () => (await screen()).includes("/work (detached) • Fixture"));
	branch = "main";
	calls.query = [];
	runtime.ctx.commands.run("p2.files");
	await poll(async () => (await screen()).includes("Files: ."));
	assert.match(await screen(), /src\/[\s\S]*README\.md/);
	send(ENTER); // src/ (directories first)
	await poll(async () => (await screen()).includes("Files: src"));
	send(DOWN); // past ../
	send(ENTER);
	await poll(async () => (await screen()).includes("const answer = 42;"));
	const file = await screen();
	assert(!file.includes("52;c;evil\x07"), "control sequences in file text are stripped");
	send(ESC);
	send(ESC);
	runtime.ctx.commands.run("p2.changes");
	await poll(async () => (await screen()).includes("Changes on main (1)"));
	send(ENTER);
	await poll(async () => (await screen()).includes("Changes: src/main.ts"));
	const diff = await screen();
	assert.match(diff, /-2 const answer = 41;/);
	assert.match(diff, /\+2 const answer = 42;/);
	send(ESC);
	send(ESC);
	runtime.ctx.commands.run("p2.grep", "answer");
	await poll(async () => (await screen()).includes('Search "answer" (1)'));
	assert.match(await screen(), /src\/main\.ts:2/);
	send(ENTER);
	await poll(async () => (await screen()).includes("src/main.ts") && (await screen()).includes("1-3 of 3"));
	send(ESC);
	send(ESC);
	// The panels' own queries (the footer asks only when files change).
	assert.deepEqual(
		calls.query?.map((query) => (query as WorkspaceQuery).kind),
		["list", "list", "file", "status", "diff", "search", "file"],
	);
});

test("view-only guests get no workspace commands and never acquire Workspace", async (t) => {
	const calls: Calls = {};
	const { runtime, screen } = await setup(t, {
		calls,
		viewer: true,
		role: "guest",
		worker: [
			[
				Workspace,
				() => {
					calls.workspace = [true];
					throw new Error("forbidden");
				},
			],
		],
		facets: [tuiCoreFacet, chatTui, statusTui, workspaceTui],
	});
	await poll(async () => (await screen()).includes("view only") || runtime.ctx.surface("chat") !== undefined);
	for (const id of ["p2.files", "p2.changes", "p2.grep"])
		assert(!runtime.ctx.commands.run(id, "x"), `${id} needs send access`);
	await new Promise((resolve) => setTimeout(resolve, 50));
	assert.equal(calls.workspace, undefined);
});

test("nycodeDiff turns a unified patch into Nycode's numbered diff lines", () => {
	assert.equal(
		nycodeDiff(
			"--- a/x\n+++ b/x\n@@ -3,3 +3,3 @@\n keep\n-old\n+new\n@@ -20 +20 @@\n-a\n+b\n\\ No newline at end of file\n",
		),
		// Numbers are padded to the widest one, as Nycode's edit diffs are.
		["  3 keep", "- 4 old", "+ 4 new", "    ...", "-20 a", "+20 b"].join("\n"),
	);
});

test("a view-only guest sees under which name it joined instead of the editor", async (t) => {
	const { screen, runtime } = await setup(t, {
		viewer: true,
		role: "guest",
		facets: [tuiCoreFacet, chatTui, statusTui],
	});
	runtime.grant = { name: "Alice\x1b[31m", sessions: {} };
	runtime.changed();
	await poll(
		async () =>
			(await screen()).includes("Joined as Alice[31m (unverified) · read-only") ||
			(await screen()).includes("Joined as Alice (unverified) · read-only"),
	);
	assert(!(await screen()).includes("\x1b[31m"));
});
