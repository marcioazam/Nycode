// Session persistence and continuation from the CLI: what a run writes, `--no-session`, `--continue`, `--session`,
// `--session-id`, `--fork`, `--name` and the failures of each (docs/sessions.md, docs/cli.md#sessions).
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply } from "../support/fake-llm.ts";
import { lastHistory, readSession, sessionDirArgs, sessionFiles, sessionTest as test } from "./session-helpers.ts";

describe.concurrent("persistence", () => {
	test("a -p run writes one session file to --session-dir with the header and both sides of the conversation", async ({
		llm,
		box,
	}) => {
		const dir = sessionDirArgs(box);
		llm.script(reply("PERSIST-REPLY"));
		const run = await runCli(box, ["-p", "remember PERSIST-QUESTION", ...dir]);
		expect(run.code, run.stderr).toBe(0);
		const files = sessionFiles(box.sessions);
		expect(files).toHaveLength(1);
		const records = readSession(files[0] ?? "");
		expect(records[0]).toMatchObject({ type: "session", version: 3, cwd: box.work });
		const text = readFileSync(files[0] ?? "", "utf8");
		expect(text).toContain("PERSIST-QUESTION");
		expect(text).toContain("PERSIST-REPLY");
		expect(sessionFiles(join(box.agentDir, "sessions"))).toEqual([]);
	});

	test("without --session-dir the session goes under HOME/.nycode/agent/sessions, grouped by working directory", async ({
		llm,
		box,
	}) => {
		llm.script(reply("DEFAULT-DIR-REPLY"));
		const run = await runCli(box, ["-p", "default location"]);
		expect(run.code, run.stderr).toBe(0);
		const files = sessionFiles(join(box.agentDir, "sessions"));
		expect(files).toHaveLength(1);
		expect(readSession(files[0] ?? "")[0]).toMatchObject({ type: "session", cwd: box.work });
		expect(sessionFiles(box.sessions)).toEqual([]);
	});

	test("--no-session writes nothing, and a later --continue finds no history to load", async ({ llm, box }) => {
		const dir = sessionDirArgs(box);
		llm.script(reply("EPHEMERAL-REPLY"), reply("FRESH-REPLY"));
		const first = await runCli(box, ["-p", "ephemeral EPHEMERAL-Q", "--no-session", ...dir]);
		expect(first.code, first.stderr).toBe(0);
		expect(first.stdout).toContain("EPHEMERAL-REPLY");
		expect(sessionFiles(box.sessions)).toEqual([]);
		expect(sessionFiles(join(box.agentDir, "sessions"))).toEqual([]);

		const next = await runCli(box, ["-p", "after the ephemeral run", "--continue", ...dir]);
		expect(next.code, next.stderr).toBe(0);
		expect(lastHistory(llm)).toEqual(["after the ephemeral run"]);
	});
});

describe.concurrent("continue and open a session", () => {
	test("--continue loads the previous exchange into the next model request and appends to the same file", async ({
		llm,
		box,
	}) => {
		const dir = sessionDirArgs(box);
		llm.script(reply("FIRST-REPLY"), reply("SECOND-REPLY"));
		expect((await runCli(box, ["-p", "first question", ...dir])).code).toBe(0);
		const second = await runCli(box, ["-p", "second question", "-c", ...dir]);
		expect(second.code, second.stderr).toBe(0);
		expect(second.stdout).toContain("SECOND-REPLY");
		expect(lastHistory(llm)).toEqual(["first question", "second question"]);
		const files = sessionFiles(box.sessions);
		expect(files).toHaveLength(1);
		expect(readFileSync(files[0] ?? "", "utf8")).toContain("SECOND-REPLY");
	});

	test("--continue is scoped to the working directory: another directory starts a new session", async ({
		llm,
		box,
	}) => {
		const dir = sessionDirArgs(box);
		mkdirSync(join(box.work, "other"));
		llm.script(reply("A-REPLY"), reply("B-REPLY"));
		expect((await runCli(box, ["-p", "question in the project root", ...dir])).code).toBe(0);
		const other = await runCli(box, ["-p", "question in a subdirectory", "-c", ...dir], {
			cwd: join(box.work, "other"),
		});
		expect(other.code, other.stderr).toBe(0);
		expect(lastHistory(llm)).toEqual(["question in a subdirectory"]);
		expect(sessionFiles(box.sessions)).toHaveLength(2);
	});

	test("--session opens a session by file path and by id prefix; each run sees the whole history", async ({
		llm,
		box,
	}) => {
		const dir = sessionDirArgs(box);
		llm.script(reply("R1"), reply("R2"), reply("R3"));
		expect((await runCli(box, ["-p", "q-one", ...dir])).code).toBe(0);
		const file = sessionFiles(box.sessions)[0] ?? "";
		const id = String(readSession(file)[0]?.id);

		const byPath = await runCli(box, ["-p", "q-two", "--session", file, ...dir]);
		expect(byPath.code, byPath.stderr).toBe(0);
		expect(lastHistory(llm)).toEqual(["q-one", "q-two"]);

		const byId = await runCli(box, ["-p", "q-three", "--session", id.slice(0, 8), ...dir]);
		expect(byId.code, byId.stderr).toBe(0);
		expect(lastHistory(llm)).toEqual(["q-one", "q-two", "q-three"]);
		expect(sessionFiles(box.sessions)).toHaveLength(1);
	});

	test("--session with an unknown id exits 1 naming the id, and the model is never called", async ({ llm, box }) => {
		const dir = sessionDirArgs(box);
		const run = await runCli(box, ["-p", "x", "--session", "no-such-session", ...dir]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("No session found matching 'no-such-session'");
		expect(llm.requests).toHaveLength(0);
		expect(sessionFiles(box.sessions)).toEqual([]);
	});

	test("a corrupt session file is refused with exit 1 and left unchanged", async ({ llm, box }) => {
		const dir = sessionDirArgs(box);
		const bad = box.write("bad.jsonl", "this is not a session\n{broken\n");
		const run = await runCli(box, ["-p", "x", "--session", bad, ...dir]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("Session file is not a valid nycode session");
		expect(llm.requests).toHaveLength(0);
		expect(readFileSync(bad, "utf8")).toBe("this is not a session\n{broken\n");
	});

	test("--resume without a terminal exits 1 and points at --session and --continue", async ({ llm, box }) => {
		const dir = sessionDirArgs(box);
		const run = await runCli(box, ["-p", "x", "--resume", ...dir]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("--resume requires an interactive terminal");
		expect(run.stderr).toContain("--session <id>");
		expect(llm.requests).toHaveLength(0);
	});
});

describe.concurrent("session id, fork and name", () => {
	test("--session-id creates the session with that id, then reopens it on the next run", async ({ llm, box }) => {
		const dir = sessionDirArgs(box);
		llm.script(reply("R1"), reply("R2"));
		const first = await runCli(box, ["-p", "q-first", "--session-id", "my-id-1", ...dir]);
		expect(first.code, first.stderr).toBe(0);
		expect(first.stderr).toContain("creating a new session with that id");
		const file = sessionFiles(box.sessions)[0] ?? "";
		expect(readSession(file)[0]).toMatchObject({ type: "session", id: "my-id-1" });

		const again = await runCli(box, ["-p", "q-again", "--session-id", "my-id-1", ...dir]);
		expect(again.code, again.stderr).toBe(0);
		expect(again.stderr).toBe("");
		expect(lastHistory(llm)).toEqual(["q-first", "q-again"]);
		expect(sessionFiles(box.sessions)).toHaveLength(1);
	});

	test("--session-id rejects an invalid id and a combination with --continue, before any model call", async ({
		llm,
		box,
	}) => {
		const dir = sessionDirArgs(box);
		const invalid = await runCli(box, ["-p", "x", "--session-id", "bad id!", ...dir]);
		expect(invalid.code).toBe(1);
		expect(invalid.stderr).toContain("Session id must be non-empty");
		const combined = await runCli(box, ["-p", "x", "--session-id", "my-id-1", "--continue", ...dir]);
		expect(combined.code).toBe(1);
		expect(combined.stderr).toContain("--session-id cannot be combined with --continue");
		expect(llm.requests).toHaveLength(0);
	});

	test("--fork copies the history into a new session with a parent link and leaves the original unchanged", async ({
		llm,
		box,
	}) => {
		const dir = sessionDirArgs(box);
		llm.script(reply("R1"), reply("R2"));
		expect((await runCli(box, ["-p", "q-original", "--session-id", "origin-1", ...dir])).code).toBe(0);
		const original = sessionFiles(box.sessions)[0] ?? "";
		const before = readFileSync(original, "utf8");

		const fork = await runCli(box, ["-p", "q-forked", "--fork", "origin-1", ...dir]);
		expect(fork.code, fork.stderr).toBe(0);
		expect(lastHistory(llm)).toEqual(["q-original", "q-forked"]);
		const files = sessionFiles(box.sessions);
		expect(files).toHaveLength(2);
		expect(readFileSync(original, "utf8")).toBe(before);
		const forked = readSession(files.find((file) => file !== original) ?? "");
		expect(forked[0]).toMatchObject({ type: "session", parentSession: original });
		expect(forked[0]?.id).not.toBe("origin-1");
	});

	test("--fork of an unknown session, or with --continue, exits 1 without calling the model", async ({ llm, box }) => {
		const dir = sessionDirArgs(box);
		const unknown = await runCli(box, ["-p", "x", "--fork", "no-such-session", ...dir]);
		expect(unknown.code).toBe(1);
		expect(unknown.stderr).toContain("No session found matching 'no-such-session'");
		const combined = await runCli(box, ["-p", "x", "--fork", "origin-1", "--continue", ...dir]);
		expect(combined.code).toBe(1);
		expect(combined.stderr).toContain("--fork cannot be combined with --continue");
		expect(llm.requests).toHaveLength(0);
	});

	test("--name is stored in the session file as session_info", async ({ llm, box }) => {
		const dir = sessionDirArgs(box);
		llm.script(reply("NAMED-REPLY"));
		const run = await runCli(box, ["-p", "named run", "--name", "my-session-name", ...dir]);
		expect(run.code, run.stderr).toBe(0);
		const records = readSession(sessionFiles(box.sessions)[0] ?? "");
		expect(records).toContainEqual(expect.objectContaining({ type: "session_info", name: "my-session-name" }));
	});
});

// A session file written by hand opens like any other: the header is the contract (docs/session-format.md).
describe.concurrent("hand-written session", () => {
	test("a minimal v3 header is accepted and the prompt runs in it", async ({ llm, box }) => {
		const dir = sessionDirArgs(box);
		const header = {
			type: "session",
			version: 3,
			id: "hand-1",
			timestamp: "2026-01-01T00:00:00.000Z",
			cwd: box.work,
		};
		const file = box.write("hand.jsonl", `${JSON.stringify(header)}\n`);
		llm.script(reply("HAND-REPLY"));
		const run = await runCli(box, ["-p", "in a hand-made session", "--session", file, ...dir]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("HAND-REPLY");
		expect(readFileSync(file, "utf8")).toContain("in a hand-made session");
	});
});
