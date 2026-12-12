// RPC session commands (docs/rpc-commands.md "Session" and "new_session"): fork, clone, new_session, switch_session,
// set_session_name, get_session_stats, get_entries, get_tree and get_last_assistant_text, each with a failure case.
import { readFileSync } from "node:fs";
import { describe, expect } from "vitest";
import { reply } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import {
	dataOf,
	lastHistory,
	readSession,
	rpcKeepingFiles,
	sessionFileOf,
	sessionFiles,
	rpcTest as test,
} from "./session-helpers.ts";

describe.concurrent("fork and clone", () => {
	test("get_fork_messages lists the user prompts; fork at the second one returns its text and branches before it", async ({
		llm,
		box,
		rpc,
	}) => {
		llm.script(reply("ALPHA-REPLY"), reply("BETA-REPLY"), reply("GAMMA-REPLY"));
		await rpc.prompt("alpha prompt");
		await rpc.prompt("beta prompt");
		const original = await sessionFileOf(rpc);

		const list = await rpc.request({ type: "get_fork_messages" });
		expect(list).toMatchObject({ success: true });
		const messages = dataOf(list).messages as { entryId: string; text: string }[];
		expect(messages.map((m) => m.text)).toEqual(["alpha prompt", "beta prompt"]);

		const fork = await rpcKeepingFiles(rpc, { type: "fork", entryId: messages[1]?.entryId });
		expect(fork).toMatchObject({ command: "fork", success: true, data: { text: "beta prompt", cancelled: false } });
		const forked = await sessionFileOf(rpc);
		expect(forked).not.toBe(original);

		await rpc.prompt("gamma prompt");
		expect(lastHistory(llm)).toEqual(["alpha prompt", "gamma prompt"]);
		const text = readFileSync(forked, "utf8");
		expect(text).toContain("alpha prompt");
		expect(text).not.toContain("beta prompt");
		expect(readFileSync(original, "utf8")).toContain("beta prompt");
		expect(sessionFiles(box.sessions)).toHaveLength(2);
	});

	test("get_fork_messages is empty on a new session; fork with an unknown or missing entry id fails and keeps the session", async ({
		rpc,
	}) => {
		expect(await rpc.request({ type: "get_fork_messages" })).toMatchObject({ success: true, data: { messages: [] } });
		const before = await sessionFileOf(rpc);
		const unknown = await rpcKeepingFiles(rpc, { type: "fork", entryId: "no-such-entry" });
		expect(unknown).toMatchObject({ command: "fork", success: false, error: "Invalid entry ID for forking" });
		const missing = await rpcKeepingFiles(rpc, { type: "fork" });
		expect(missing).toMatchObject({ command: "fork", success: false });
		expect(await sessionFileOf(rpc)).toBe(before);
	});

	test("clone copies the active branch into a new session file and the next prompt carries that history", async ({
		llm,
		rpc,
	}) => {
		llm.script(reply("ALPHA-REPLY"), reply("CLONE-REPLY"));
		await rpc.prompt("alpha prompt");
		const original = await sessionFileOf(rpc);
		expect(await rpc.request({ type: "clone" })).toMatchObject({
			command: "clone",
			success: true,
			data: { cancelled: false },
		});
		const cloned = await sessionFileOf(rpc);
		expect(cloned).not.toBe(original);
		expect(readFileSync(cloned, "utf8")).toContain("alpha prompt");

		await rpc.prompt("clone prompt");
		expect(lastHistory(llm)).toEqual(["alpha prompt", "clone prompt"]);
		expect(readFileSync(original, "utf8")).not.toContain("clone prompt");
	});

	test("clone before anything was saved fails with a message and keeps the session", async ({ rpc }) => {
		const before = await sessionFileOf(rpc);
		const clone = await rpc.request({ type: "clone" });
		expect(clone).toMatchObject({ command: "clone", success: false });
		expect(String(clone.error)).toContain("has not been saved yet");
		expect(await sessionFileOf(rpc)).toBe(before);
	});
});

describe.concurrent("new_session and switch_session", () => {
	test("new_session starts an empty session that records its parent; switch_session returns to the first one", async ({
		llm,
		rpc,
	}) => {
		llm.script(reply("FIRST-REPLY"), reply("SECOND-REPLY"), reply("BACK-REPLY"));
		await rpc.prompt("first session prompt");
		const first = await sessionFileOf(rpc);

		const created = await rpc.request({ type: "new_session", parentSession: first });
		expect(created).toMatchObject({ command: "new_session", success: true, data: { cancelled: false } });
		const second = await sessionFileOf(rpc);
		expect(second).not.toBe(first);
		expect(await rpc.request({ type: "get_messages" })).toMatchObject({ data: { messages: [] } });
		await rpc.prompt("second session prompt");
		expect(lastHistory(llm)).toEqual(["second session prompt"]);
		expect(readSession(second)[0]).toMatchObject({ type: "session", parentSession: first });

		const switched = await rpc.request({ type: "switch_session", sessionPath: first });
		expect(switched).toMatchObject({ command: "switch_session", success: true, data: { cancelled: false } });
		expect(await sessionFileOf(rpc)).toBe(first);
		await rpc.prompt("back in the first session");
		expect(lastHistory(llm)).toEqual(["first session prompt", "back in the first session"]);
	});

	test("switch_session to a corrupt file or a missing argument fails and keeps the current session", async ({
		box,
		rpc,
	}) => {
		const before = await sessionFileOf(rpc);
		const bad = box.write("bad.jsonl", "not a session\n");
		const corrupt = await rpc.request({ type: "switch_session", sessionPath: bad });
		expect(corrupt).toMatchObject({ command: "switch_session", success: false });
		expect(String(corrupt.error)).toContain("not a valid nycode session");
		const directory = await rpc.request({ type: "switch_session", sessionPath: box.work });
		expect(directory).toMatchObject({ command: "switch_session", success: false });
		expect(await sessionFileOf(rpc)).toBe(before);
		expect(readFileSync(bad, "utf8")).toBe("not a session\n");
	});
});

describe.concurrent("name, stats and entries", () => {
	test("set_session_name shows in get_state and in the session file; an empty name is refused", async ({
		llm,
		rpc,
	}) => {
		llm.script(reply("NAMED-REPLY"));
		await rpc.prompt("name this session");
		expect(await rpc.request({ type: "set_session_name", name: "my-feature-work" })).toMatchObject({
			command: "set_session_name",
			success: true,
		});
		const state = await rpc.request({ type: "get_state" });
		expect(dataOf(state).sessionName).toBe("my-feature-work");
		const file = await sessionFileOf(rpc);
		expect(readSession(file)).toContainEqual(
			expect.objectContaining({ type: "session_info", name: "my-feature-work" }),
		);

		const empty = await rpc.request({ type: "set_session_name", name: "   " });
		expect(empty).toMatchObject({ success: false, error: "Session name cannot be empty" });
		expect(dataOf(await rpc.request({ type: "get_state" })).sessionName).toBe("my-feature-work");
	});

	test("--name names the RPC session at startup", async ({ box }) => {
		const rpc = startRpc(box, ["--name", "named-at-start"]);
		try {
			expect(dataOf(await rpc.request({ type: "get_state" })).sessionName).toBe("named-at-start");
		} finally {
			await rpc.close();
		}
	});

	test("get_session_stats counts the messages of the run and is all zeros on a new session", async ({ llm, rpc }) => {
		const empty = dataOf(await rpc.request({ type: "get_session_stats" }));
		expect(empty).toMatchObject({ userMessages: 0, assistantMessages: 0, toolCalls: 0, toolResults: 0 });
		expect(empty.tokens).toMatchObject({ input: 0, output: 0, total: 0 });

		llm.script(reply("STATS-REPLY-1"), reply("STATS-REPLY-2"));
		await rpc.prompt("stats prompt one");
		await rpc.prompt("stats prompt two");
		const stats = dataOf(await rpc.request({ type: "get_session_stats" }));
		expect(stats).toMatchObject({ userMessages: 2, assistantMessages: 2, toolCalls: 0, toolResults: 0 });
		expect(stats.sessionFile).toBe(await sessionFileOf(rpc));
		expect(stats.contextUsage).toMatchObject({ contextWindow: 64_000 });
		expect(Number((stats.tokens as { total: number }).total)).toBeGreaterThan(0);
	});

	test("get_entries returns the entries in order and a `since` cursor returns only later ones; an unknown cursor fails", async ({
		llm,
		rpc,
	}) => {
		llm.script(reply("ENTRIES-REPLY"));
		await rpc.prompt("entries prompt");
		const all = dataOf(await rpc.request({ type: "get_entries" }));
		const entries = all.entries as {
			id: string;
			parentId: string | null;
			type: string;
			message?: { role: string };
		}[];
		expect(entries.map((e) => e.message?.role).filter(Boolean)).toEqual(["system", "user", "assistant"]);
		const user = entries.find((e) => e.message?.role === "user");

		const later = dataOf(await rpc.request({ type: "get_entries", since: user?.id })).entries as typeof entries;
		expect(later.length).toBeGreaterThan(0);
		expect(later[0]?.parentId).toBe(user?.id);
		const seen = new Set(entries.slice(0, entries.indexOf(user ?? entries[0]!) + 1).map((e) => e.id));
		expect(later.some((e) => seen.has(e.id))).toBe(false);

		const unknown = await rpc.request({ type: "get_entries", since: "zzz-no-entry" });
		expect(unknown).toMatchObject({ command: "get_entries", success: false, error: "Entry not found: zzz-no-entry" });
	});

	test("get_tree nests the entries by parent and names the leaf; get_messages returns the conversation", async ({
		llm,
		rpc,
	}) => {
		llm.script(reply("TREE-REPLY"));
		await rpc.prompt("tree prompt");
		const tree = dataOf(await rpc.request({ type: "get_tree" }));
		let depth = 0;
		let node = (tree.tree as { entry: { id: string }; children: unknown[] }[])[0];
		let last = node;
		while (node) {
			depth++;
			last = node;
			node = node.children[0] as typeof node;
		}
		expect(depth).toBeGreaterThanOrEqual(3);
		const leaf = dataOf(await rpc.request({ type: "get_entries" })).leafId;
		expect(tree.leafId).toBe(leaf);
		expect(typeof last?.entry.id).toBe("string");

		const messages = dataOf(await rpc.request({ type: "get_messages" })).messages as { role: string }[];
		expect(messages.map((m) => m.role)).toEqual(["system", "user", "assistant"]);
	});

	test("get_last_assistant_text is null when no assistant text exists (docs/rpc-commands.md)", async ({
		llm,
		rpc,
	}) => {
		const none = await rpc.request({ type: "get_last_assistant_text" });
		expect(none).toMatchObject({ success: true });
		expect(dataOf(none)).toHaveProperty("text", null);
		llm.script(reply("LAST-TEXT"));
		await rpc.prompt("anything");
		expect(dataOf(await rpc.request({ type: "get_last_assistant_text" })).text).toBe("LAST-TEXT");
	});
});
