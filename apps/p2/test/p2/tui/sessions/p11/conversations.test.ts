// P11h/b of p2-tui-port.md in the TUI: /agents opens subagent conversations with their own drafts, the footer crumb
// and archive; chat mode's chip, quoted replies and notes, /chat-mode (owner), /reply, @nycode first.
import assert from "node:assert/strict";
import { test } from "node:test";
import { poll } from "../../../helpers.ts";
import { CTRL_D, child, DOWN, ENTER, entry, setup, typed, viewOf } from "./fixture.ts";

test("/agents opens subagent conversations with their own drafts; the footer crumb; archive", async (t) => {
	const { screen, send, runtime, calls } = await setup(t, {
		views: (conversation) =>
			viewOf([
				entry(1, {
					kind: "nycode.assistant",
					model: [
						{
							role: "assistant",
							content: [{ type: "text", text: `answer in conversation ${conversation}` }],
							api: "openai-completions",
							provider: "faux",
							model: "faux-1",
							stopReason: "stop",
							timestamp: 1,
							usage: {
								input: 0,
								output: 0,
								cacheRead: 0,
								cacheWrite: 0,
								totalTokens: 0,
								cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
							},
						},
					],
				}),
			]),
		children: [
			child({}),
			child({ name: "old", conversationId: 3, archived: true }),
			child({ name: "classifier", conversationId: 4, kind: "agent" }),
		],
	});
	typed(send, "main draft");
	await poll(() => runtime.drafts.get("s#1") === "main draft");
	runtime.ctx.commands.run("p2.agents");
	await poll(async () => (await screen()).includes("Conversations · active"));
	let shown = await screen();
	assert.match(shown, /main[\s\S]*helper[\s\S]*agent classifier/);
	assert(!shown.includes("old (archived)"));
	send(DOWN);
	send(ENTER);
	await poll(() => runtime.identity === "s#2");
	await poll(async () => (await screen()).includes("answer in conversation 2"));
	assert.match(await screen(), /\/work • Fixture › helper/);
	typed(send, "child draft");
	await poll(() => runtime.drafts.get("s#2") === "child draft");
	runtime.ctx.commands.run("p2.agents.main");
	await poll(() => runtime.identity === "s#1");
	await poll(async () => (await screen()).includes("main draft"));
	assert.equal(runtime.drafts.get("s#2"), "child draft");
	// Archive the subagent from the list.
	runtime.ctx.commands.run("p2.agents");
	await poll(async () => (await screen()).includes("Conversations · active"));
	send(DOWN);
	send(CTRL_D);
	await poll(() => (calls.archive?.length ?? 0) === 1);
	assert.deepEqual(calls.archive?.[0], { conversation: 2, archived: true });
	send("\x01"); // Ctrl+A: archived ones too
	await poll(async () => (await screen()).includes("old (archived)"));
	shown = await screen();
	assert.match(shown, /Conversations · with archived/);
});

test("chat mode: chip, quoted replies and notes, /chat-mode (owner), /reply, @nycode first", async (t) => {
	const alice = { kind: "guest" as const, id: "alice", name: "Alice" };
	const { screen, send, runtime, calls } = await setup(t, {
		chatMode: true,
		views: () =>
			viewOf([
				entry(1, { kind: "chat.message", data: { author: alice, text: "is the parser done?", attachments: [] } }),
				entry(2, {
					kind: "chat.message",
					data: {
						author: { kind: "owner", id: "owner", name: "Owner" },
						text: "almost",
						attachments: [],
						replyTo: { entryId: 1, author: alice, excerpt: "is the parser done?" },
					},
				}),
				entry(3, {
					kind: "chat.mention",
					data: { author: alice, text: "@nycode summarize", attachments: [], included: [1, 2] },
				}),
			]),
	});
	// Views arrive asynchronously: the whole transcript, not just its first entry.
	await poll(async () => (await screen()).includes("with 2 chat messages"));
	const shown = await screen();
	assert.match(shown, /Alice \(guest, unverified name\)/);
	assert.match(shown, /↪ Alice: is the parser done\?/);
	assert.match(shown, /with 2 chat messages/);
	assert.match(shown, / Chat {2}messages go to the people here/);
	// Replies: pick the newest message, the next send carries its entry.
	typed(send, "/reply");
	send(ENTER);
	await poll(async () => (await screen()).includes("Reply to"));
	send(ENTER);
	await poll(async () => (await screen()).includes("↪ Replying to Alice"));
	typed(send, "yes, done");
	send(ENTER);
	await poll(() => (calls.send?.length ?? 0) === 1);
	assert.equal((calls.send?.[0] as { replyTo?: number }).replyTo, 3);
	await poll(async () => !(await screen()).includes("↪ Replying to"));
	// @nycode is offered first while chat mode is on.
	typed(send, "ask @p");
	await poll(async () => (await screen()).includes("mention Nycode"));
	send("\t");
	await poll(() => runtime.drafts.get("s#1") === "ask @nycode ");
	send("\x15");
	// The owner switches chat mode off; replies end with it.
	runtime.role = "owner";
	runtime.changed();
	typed(send, "/chat-mode");
	send(ENTER);
	await poll(() => (calls.setChatMode?.length ?? 0) === 1);
	assert.equal(calls.setChatMode?.[0], false);
	await poll(() => runtime.notices.some((notice) => notice.text === "Chat mode off"));
	await poll(async () => (await screen()).includes("[Chat off · /chat-mode]"));
	assert(!runtime.ctx.commands.run("p2.chatMode.reply"), "no replies outside chat mode");
});
