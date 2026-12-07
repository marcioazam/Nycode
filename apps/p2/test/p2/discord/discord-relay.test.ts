// Nycode on Discord: the relay between channels and sessions with a fake Discord and a fake session (who may wake Nycode,
// batches since the cursor, threads, pending replies split at 2000 characters, refusals).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { batchOf, chunkText, PENDING_TIMEOUT_MS } from "../../../plugins/discord/relay/relay.ts";
import { BOT, binding, message, setup } from "./fakes.ts";

describe("discord relay", () => {
	it("delivers the messages since the cursor when someone allowed mentions Nycode; others are ignored", async () => {
		const { discord, sessions, relay, state } = setup();
		discord.say("c1", message("before the bot"));
		const stranger = discord.say("c1", message(`<@${BOT}> hi`, { author: { id: "u2", name: "Eve", bot: false } }));
		await relay.onMessage("bot-a", stranger);
		assert.equal(sessions.delivered.length, 0, "u2 may not wake Nycode");
		// Another bot is a person to the link: not allowed to wake Nycode here, its message is in the batch.
		const bot = discord.say(
			"c1",
			message(`<@${BOT}> I am a bot`, { author: { id: "b7", name: "Helper", bot: true } }),
		);
		await relay.onMessage("bot-a", bot);
		assert.equal(sessions.delivered.length, 0, "b7 may not wake Nycode");
		// The link's own bot (an earlier reply) is never in a batch.
		discord.say("c1", message("my earlier answer", { author: { id: BOT, name: "Nycode", bot: true } }));
		const byRole = discord.say(
			"c1",
			message(`<@${BOT}> what do you think?`, { author: { id: "u3", name: "Bo", bot: false }, roles: ["r1"] }),
		);
		await relay.onMessage("bot-a", byRole);
		assert.equal(sessions.delivered.length, 1);
		const input = sessions.delivered[0];
		assert(input);
		assert.equal(input.requestId, `discord:${byRole.id}`);
		assert.deepEqual(input.author, { id: "u3", name: "Bo" });
		// No cursor yet: from the channel's start; each author with their mention, bots marked, the bot's own left out.
		assert.deepEqual(input.text.split("\n"), [
			"[Discord #general (Guild): 4 messages since the last delivery]",
			"Ada (<@u1>): before the bot",
			"Eve (<@u2>): @Nycode hi",
			"Helper (bot, <@b7>): @Nycode I am a bot",
			"Bo (<@u3>): @Nycode what do you think?",
		]);
		assert.equal(state().bindings.c1?.cursor, byRole.id);
		assert.equal(state().pending[byRole.id]?.submissionId, 1);
		assert.deepEqual(discord.typed, ["c1"]);
		// The next batch starts after the cursor.
		const next = discord.say("c1", message(`<@${BOT}> and now?`));
		await relay.onMessage("bot-a", next);
		assert.deepEqual(sessions.delivered[1]?.text.split("\n").slice(1), ["Ada (<@u1>): @Nycode and now?"]);
	});

	it("another bot is a person: it wakes Nycode by the link's rules; the link's own bot never does", async () => {
		const { discord, sessions, relay } = setup(
			binding({ cursor: "1", wake: { anyone: false, users: ["b7"], roles: [] } }),
		);
		const own = discord.say(
			"c1",
			message(`<@${BOT}> talking to myself`, { author: { id: BOT, name: "Nycode", bot: true } }),
		);
		await relay.onMessage("bot-a", own);
		assert.equal(sessions.delivered.length, 0, "never its own message");
		const helper = discord.say(
			"c1",
			message(`<@${BOT}> build done`, { author: { id: "b7", name: "Helper", bot: true } }),
		);
		await relay.onMessage("bot-a", helper);
		assert.deepEqual(sessions.delivered[0]?.author, { id: "b7", name: "Helper" });
		assert.deepEqual(sessions.delivered[0]?.text.split("\n").slice(1), ["Helper (bot, <@b7>): @Nycode build done"]);
	});

	it("loop guard: at most 3 bot-started turns in a row per channel; one notice; a person's message resets it", async () => {
		const { discord, sessions, relay } = setup(
			binding({ cursor: "1", wake: { anyone: true, users: [], roles: [] } }),
		);
		const fromBot = (text: string) =>
			discord.say("c1", message(`<@${BOT}> ${text}`, { author: { id: "b7", name: "Helper", bot: true } }));
		for (const text of ["one", "two", "three", "four", "five"]) await relay.onMessage("bot-a", fromBot(text));
		assert.equal(sessions.delivered.length, 3);
		assert.deepEqual(
			discord.posted.map((post) => post.text),
			["Not answering more bots here until a person writes (3 bot turns in a row)."],
			"one notice, at the first refused",
		);
		// A thread is counted on its own.
		discord.add({
			id: "t9",
			name: "Side",
			guildId: "g1",
			guildName: "Guild",
			thread: { parentId: "c1", createdAt: 7_000, createdId: "0" },
			lastMessageId: null,
		});
		await relay.onMessage(
			"bot-a",
			discord.say("t9", message(`<@${BOT}> in a thread`, { author: { id: "b7", name: "Helper", bot: true } })),
		);
		assert.equal(sessions.delivered.length, 4);
		// A person writes (no mention needed): bots may start turns again.
		await relay.onMessage("bot-a", discord.say("c1", message("ok, carry on")));
		await relay.onMessage("bot-a", fromBot("six"));
		assert.equal(sessions.delivered.length, 5);
		assert.deepEqual(sessions.delivered[4]?.text.split("\n").slice(-2), [
			"Ada (<@u1>): ok, carry on",
			"Helper (bot, <@b7>): @Nycode six",
		]);
	});

	it("inputs steered into one turn: its answer is posted once, to the newest mention, with the whole turn's files", async () => {
		const { discord, sessions, relay, state } = setup(binding({ cursor: "1" }));
		const first = discord.say("c1", message(`<@${BOT}> start`));
		await relay.onMessage("bot-a", first);
		const second = discord.say("c1", message(`<@${BOT}> also this`));
		await relay.onMessage("bot-a", second);
		sessions.bytes.set("plan", new TextEncoder().encode("plan"));
		// The turn's answer settles both inputs; the steered one's span starts later and misses the earlier file.
		const files = [{ id: "plan", name: "plan.md", size: 4 }];
		sessions.turns.set(1, { state: "answered", text: "Both done.", files, answer: 77 });
		sessions.turns.set(2, { state: "answered", text: "Both done.", files: [], answer: 77 });
		await relay.checkPending();
		assert.deepEqual(discord.posted, [{ channel: "c1", replyTo: second.id, text: "Both done.", files: ["plan.md"] }]);
		assert.deepEqual(state().pending, {});
		// Settled apart (the older input checked after the newer one was posted): still one post.
		const third = discord.say("c1", message(`<@${BOT}> next`));
		await relay.onMessage("bot-a", third);
		const fourth = discord.say("c1", message(`<@${BOT}> and that`));
		await relay.onMessage("bot-a", fourth);
		sessions.turns.set(4, { state: "answered", text: "Later.", files: [], answer: 88 });
		await relay.checkPending();
		sessions.turns.set(3, { state: "answered", text: "Later.", files: [], answer: 88 });
		await relay.checkPending();
		assert.deepEqual(
			discord.posted.slice(1).map((post) => [post.replyTo, post.text]),
			[[fourth.id, "Later."]],
		);
		assert.deepEqual(state().pending, {});
	});

	it("posts the answer once its turn ended, as a reply split at 2000 characters", async () => {
		const { discord, sessions, relay, state } = setup();
		const trigger = discord.say("c1", message(`<@${BOT}> long answer please`));
		await relay.onMessage("bot-a", trigger);
		await relay.checkPending();
		assert.equal(discord.posted.length, 0, "still pending");
		const answer = `${"word ".repeat(500)}\n${"more ".repeat(300)}`;
		sessions.turns.set(1, { state: "answered", text: answer, files: [], answer: 1000 + 1 });
		await Promise.all([relay.checkPending(), relay.checkPending(new Set(["s1"]))]);
		assert(discord.posted.length >= 2, "split");
		assert.equal(discord.posted[0]?.replyTo, trigger.id, "the first part replies to the message that woke Nycode");
		assert(discord.posted.slice(1).every((post) => post.replyTo === undefined));
		assert.equal(
			discord.posted
				.map((post) => post.text)
				.join(" ")
				.replace(/\s+/g, " "),
			answer.trim().replace(/\s+/g, " "),
		);
		assert.deepEqual(state().pending, {});
		// Posted once although two checks ran at once.
		const count = discord.posted.length;
		await relay.checkPending();
		assert.equal(discord.posted.length, count);
	});

	it("says why when a turn ends without an answer, or never ends", async () => {
		const { discord, sessions, relay, state } = setup();
		await relay.onMessage("bot-a", discord.say("c1", message(`<@${BOT}> one`)));
		sessions.turns.set(1, { state: "unanswered", reason: "The model failed.", files: [] });
		await relay.checkPending();
		assert.equal(discord.posted.at(-1)?.text, "(No answer: The model failed.)");
		const trigger = discord.say("c1", message(`<@${BOT}> two`));
		await relay.onMessage("bot-a", trigger);
		const pending = state().pending[trigger.id];
		assert(pending);
		pending.since -= PENDING_TIMEOUT_MS + 1;
		await relay.checkPending();
		assert.match(discord.posted.at(-1)?.text ?? "", /did not answer in time/);
	});

	it("refuses with a notice when the session cannot take input; the cursor stays", async () => {
		const { discord, sessions, relay, state } = setup();
		sessions.refusal = "its p2 session does not work in a sandbox.";
		const trigger = discord.say("c1", message(`<@${BOT}> hello`));
		await relay.onMessage("bot-a", trigger);
		assert.equal(sessions.delivered.length, 0);
		assert.match(
			discord.posted[0]?.text ?? "",
			/not listening here right now: its p2 session does not work in a sandbox/,
		);
		assert.equal(state().bindings.c1?.cursor, null);
	});

	it("gives a thread its own subagent at the first mention, with its own cursor; replies go to the thread", async () => {
		const { discord, sessions, relay, state } = setup(binding({ cursor: "1" }));
		discord.say("t1", message("thread opener"));
		const first = discord.say("t1", message(`<@${BOT}> plan it`));
		await relay.onMessage("bot-a", first);
		assert.deepEqual(sessions.threads, [{ name: "Release plan", before: 5_000 }]);
		assert.equal(sessions.delivered[0]?.conversation, 41);
		assert.equal(sessions.delivered[0]?.context.thread, "Release plan");
		assert.deepEqual(sessions.delivered[0]?.text.split("\n"), [
			'[Discord thread "Release plan" in #general (Guild), its first delivery: 2 messages of the thread]',
			"Ada (<@u1>): thread opener",
			"Ada (<@u1>): @Nycode plan it",
		]);
		assert.deepEqual(state().bindings.c1?.threads.t1, { conversation: 41, name: "Release plan", cursor: first.id });
		assert.equal(state().bindings.c1?.cursor, "1", "the channel's cursor is the channel's own");
		const second = discord.say("t1", message(`<@${BOT}> next step`));
		await relay.onMessage("bot-a", second);
		assert.equal(sessions.threads.length, 1, "one subagent per thread");
		assert.equal(sessions.delivered[1]?.conversation, 41);
		sessions.turns.set(1, { state: "answered", text: "Plan.", files: [], answer: 1000 + 1 });
		await relay.checkPending();
		assert.deepEqual(discord.posted[0], { channel: "t1", replyTo: first.id, text: "Plan." });
	});

	it("listens only through the link's own bot; a reply waits while its bot is not connected", async () => {
		const { discord, sessions, relay, offline, state } = setup();
		const other = discord.say("c1", message(`<@${BOT}> hello`));
		await relay.onMessage("bot-b", other);
		assert.equal(sessions.delivered.length, 0, "another bot's mention");
		const trigger = discord.say("c1", message(`<@${BOT}> hello again`));
		await relay.onMessage("bot-a", trigger);
		assert.equal(state().pending[trigger.id]?.botId, "bot-a");
		sessions.turns.set(1, { state: "answered", text: "Hi.", files: [], answer: 1000 + 1 });
		offline.add("bot-a");
		await relay.checkPending();
		assert.equal(discord.posted.length, 0);
		assert(state().pending[trigger.id], "kept for later");
		offline.delete("bot-a");
		await relay.checkPending();
		assert.deepEqual(discord.posted, [{ channel: "c1", replyTo: trigger.id, text: "Hi." }]);
	});

	it("delivers one batch at a time per channel and thread: near-simultaneous mentions never overlap", async () => {
		const { discord, sessions, relay, state } = setup(binding({ cursor: "1" }));
		sessions.slow = 20;
		discord.say("c1", message("one"));
		const first = discord.say("c1", message(`<@${BOT}> first`));
		discord.say("c1", message("two"));
		const second = discord.say("c1", message(`<@${BOT}> second`));
		// A new thread: its two mentions must not fork two subagents either.
		const a = discord.say("t1", message(`<@${BOT}> a`));
		const b = discord.say("t1", message(`<@${BOT}> b`));
		sessions.running.clear();
		await Promise.all([
			relay.onMessage("bot-a", first),
			relay.onMessage("bot-a", second),
			relay.onMessage("bot-a", a),
			relay.onMessage("bot-a", b),
		]);
		const batches = (thread: boolean) =>
			sessions.delivered
				.filter((input) => (input.context.thread !== undefined) === thread)
				.map((input) => input.text.split("\n").slice(1));
		// The second starts at the cursor the first left: no message is in both.
		assert.deepEqual(batches(false), [
			["Ada (<@u1>): one", "Ada (<@u1>): @Nycode first"],
			["Ada (<@u1>): two", "Ada (<@u1>): @Nycode second"],
		]);
		assert.deepEqual(batches(true), [["Ada (<@u1>): @Nycode a"], ["Ada (<@u1>): @Nycode b"]]);
		assert.equal(sessions.threads.length, 1, "one subagent for the thread");
		assert.equal(state().bindings.c1?.cursor, second.id);
		assert.equal(state().bindings.c1?.threads.t1?.cursor, b.id);
		assert.deepEqual(Object.keys(state().pending).sort(), [first.id, second.id, a.id, b.id].sort());
	});

	it("a thread's first batch: the channel's undelivered messages up to the thread, then the thread's; then its own cursor", async () => {
		const { discord, sessions, relay, state } = setup(binding({ cursor: "1" }));
		discord.say("c1", message("before the thread"));
		const starter = discord.say(
			"c1",
			message("shall we plan the release?", { author: { id: "u3", name: "Bo", bot: false } }),
		);
		// The thread is made from that message (its ID); the channel goes on meanwhile.
		const thread = discord.channels.get("t1");
		assert(thread?.thread);
		thread.thread.createdId = starter.id;
		discord.say("c1", message("unrelated, after the thread"));
		discord.say("t1", message("in the thread"));
		const first = discord.say("t1", message(`<@${BOT}> plan it`));
		await relay.onMessage("bot-a", first);
		assert.deepEqual(sessions.delivered[0]?.text.split("\n"), [
			'[Discord thread "Release plan" in #general (Guild), its first delivery: 2 messages of #general before the thread, then 2 messages of the thread]',
			"[#general, before the thread]",
			"Ada (<@u1>): before the thread",
			"Bo (<@u3>): shall we plan the release?",
			"[The thread]",
			"Ada (<@u1>): in the thread",
			"Ada (<@u1>): @Nycode plan it",
		]);
		assert.equal(sessions.delivered[0]?.context.messages, 4);
		assert.equal(state().bindings.c1?.cursor, "1", "the channel's cursor stays: the main agent still gets these");
		assert.equal(state().bindings.c1?.threads.t1?.cursor, first.id);
		// Then only the thread, since its own cursor.
		discord.say("t1", message("more detail"));
		const second = discord.say("t1", message(`<@${BOT}> and now?`));
		await relay.onMessage("bot-a", second);
		assert.deepEqual(sessions.delivered[1]?.text.split("\n"), [
			'[Discord thread "Release plan" in #general (Guild): 2 messages since the last delivery]',
			"Ada (<@u1>): more detail",
			"Ada (<@u1>): @Nycode and now?",
		]);
		// The main agent's next batch has every channel message since its cursor, the thread's start included.
		const main = discord.say("c1", message(`<@${BOT}> back here`));
		await relay.onMessage("bot-a", main);
		assert.deepEqual(sessions.delivered[2]?.text.split("\n").slice(1), [
			"Ada (<@u1>): before the thread",
			"Bo (<@u3>): shall we plan the release?",
			"Ada (<@u1>): unrelated, after the thread",
			"Ada (<@u1>): @Nycode back here",
		]);
	});

	it("stop while a turn runs: answered at once, even behind a delivery; the stopped turn posts nothing", async () => {
		const { discord, sessions, relay, state } = setup(binding({ cursor: "1" }));
		const first = discord.say("c1", message(`<@${BOT}> long task`));
		await relay.onMessage("bot-a", first);
		// A second mention is being delivered (a slow worker) when the stop comes: the stop does not wait for it.
		sessions.slow = 50;
		const second = discord.say("c1", message(`<@${BOT}> and another`));
		const stop = discord.say(
			"c1",
			message(`<@${BOT}> /STOP`, { author: { id: "u3", name: "Bo", bot: false }, roles: ["r1"] }),
		);
		const delivering = relay.onMessage("bot-a", second);
		await relay.onMessage("bot-a", stop);
		assert.deepEqual(discord.posted, [{ channel: "c1", replyTo: stop.id, text: "Stopped." }], "before the delivery");
		assert.equal(sessions.delivered.length, 1);
		await delivering;
		assert.deepEqual(sessions.commands, [{ command: "stop" }]);
		assert.equal(sessions.turns.get(1)?.state, "stopped");
		await relay.checkPending(new Set(["s1"]));
		assert.deepEqual(Object.keys(state().pending), [second.id], "the stopped turn's reply is gone, unposted");
		assert.equal(discord.posted.length, 1);
		// The command is never delivered: the next batch has the messages around it, not it.
		const after = discord.say("c1", message(`<@${BOT}> next`));
		await relay.onMessage("bot-a", after);
		assert.deepEqual(sessions.delivered.at(-1)?.text.split("\n").slice(1), ["Ada (<@u1>): @Nycode next"]);
		assert.deepEqual(sessions.delivered[1]?.text.split("\n").slice(1), ["Ada (<@u1>): @Nycode and another"]);
	});

	it("stop with nothing running says so; status and compact go to the main conversation; strangers' commands are ignored", async () => {
		const { discord, sessions, relay } = setup();
		await relay.onMessage("bot-a", discord.say("c1", message(`<@${BOT}> stop`)));
		await relay.onMessage("bot-a", discord.say("c1", message(`<@${BOT}>   Status `)));
		await relay.onMessage("bot-a", discord.say("c1", message(`<@${BOT}> compact`)));
		await relay.onMessage(
			"bot-a",
			discord.say("c1", message(`<@${BOT}> stop`, { author: { id: "u9", name: "Eve", bot: false } })),
		);
		assert.deepEqual(
			discord.posted.map((post) => post.text),
			["Nothing is running.", "status of 1", "compact of 1"],
		);
		assert.equal(sessions.delivered.length, 0, "commands are not inputs");
		// Not a command: more than the word.
		await relay.onMessage("bot-a", discord.say("c1", message(`<@${BOT}> stop the build please`)));
		assert.equal(sessions.delivered.length, 1);
	});

	it("a command in a thread reaches the thread's subagent; a thread without one has nothing to stop", async () => {
		const known = { conversation: 41, name: "Release plan", cursor: "1" };
		const { discord, sessions, relay } = setup(binding({ cursor: "1", threads: { t1: known } }));
		discord.add({
			id: "t2",
			name: "New",
			guildId: "g1",
			guildName: "Guild",
			thread: { parentId: "c1", createdAt: 6_000, createdId: "0" },
			lastMessageId: null,
		});
		await relay.onMessage("bot-a", discord.say("t1", message(`<@${BOT}> do it`)));
		const stop = discord.say("t1", message(`<@${BOT}> stop`));
		await relay.onMessage("bot-a", stop);
		assert.deepEqual(sessions.commands, [{ conversation: 41, command: "stop" }]);
		assert.deepEqual(discord.posted, [{ channel: "t1", replyTo: stop.id, text: "Stopped." }]);
		assert.equal(sessions.turns.get(1)?.state, "stopped");
		const elsewhere = discord.say("t2", message(`<@${BOT}> stop`));
		await relay.onMessage("bot-a", elsewhere);
		assert.deepEqual(discord.posted.at(-1), { channel: "t2", replyTo: elsewhere.id, text: "Nothing is running." });
		assert.equal(sessions.threads.length, 0, "a command forks no subagent");
	});

	it("a command missed while down is neither run nor a catch-up trigger", async () => {
		const { discord, sessions, relay } = setup(binding({ cursor: "1" }));
		discord.say("c1", message(`<@${BOT}> stop`));
		await relay.catchUp("bot-a");
		assert.equal(sessions.delivered.length, 0);
		assert.equal(sessions.commands.length, 0);
	});

	it("attaches the files a turn offered to its reply: within the server's limit, 10 a message, larger ones named", async () => {
		const { discord, sessions, relay } = setup();
		discord.limit = 1024;
		const file = (id: string, size: number) => {
			sessions.bytes.set(id, new Uint8Array(size).fill(id.length));
			return { id, name: `${id}.bin`, size };
		};
		const trigger = discord.say("c1", message(`<@${BOT}> build it`));
		await relay.onMessage("bot-a", trigger);
		const small = Array.from({ length: 11 }, (_, index) => file(`f${index}`, 10));
		const pair = [file("half-a", 600), file("half-b", 600)];
		sessions.turns.set(1, {
			state: "answered",
			text: "Built.",
			files: [...small, file("huge", 2048), ...pair],
			answer: 1001,
		});
		await relay.checkPending();
		assert.deepEqual(
			discord.posted.map((post) => ({ replyTo: post.replyTo, text: post.text, files: post.files })),
			[
				// The answer, its text naming what Discord cannot take, with the first 10 files.
				{
					replyTo: trigger.id,
					text: "Built.\n\nToo large for Discord: huge.bin (0.0 MiB)",
					files: small.slice(0, 10).map((each) => each.name),
				},
				// Then at most 10 a message, their sizes within the limit together.
				{ replyTo: undefined, text: "", files: ["f10.bin", "half-a.bin"] },
				{ replyTo: undefined, text: "", files: ["half-b.bin"] },
			],
		);
		assert.deepEqual(
			Buffer.from(discord.uploaded.get("half-a.bin") ?? []),
			Buffer.from(sessions.bytes.get("half-a") ?? []),
		);
		assert.equal(discord.uploaded.has("huge.bin"), false);
	});

	it("a turn with files and no text, in a thread, posts them as the reply there", async () => {
		const known = { conversation: 41, name: "Release plan", cursor: "1" };
		const { discord, sessions, relay } = setup(binding({ cursor: "1", threads: { t1: known } }));
		const trigger = discord.say("t1", message(`<@${BOT}> send the log`));
		await relay.onMessage("bot-a", trigger);
		sessions.bytes.set("log", new TextEncoder().encode("log line\n"));
		sessions.turns.set(1, {
			state: "answered",
			text: "",
			files: [{ id: "log", name: "build.log", size: 9 }],
			answer: 1000 + 1,
		});
		await relay.checkPending();
		assert.deepEqual(discord.posted, [{ channel: "t1", replyTo: trigger.id, text: "", files: ["build.log"] }]);
		assert.equal(new TextDecoder().decode(discord.uploaded.get("build.log")), "log line\n");
	});

	it("typing: at once, before the history is read; refreshed through a slow delivery and while the reply is pending; never after", async () => {
		const { discord, sessions, relay, state } = setup(binding({ cursor: "1" }));
		sessions.slow = 60;
		const trigger = discord.say("c1", message(`<@${BOT}> think hard`));
		const delivering = relay.onMessage("bot-a", trigger);
		// Sent before any page of history (and before the session is asked anything).
		assert.deepEqual(discord.events, ["typing:c1"]);
		// The 8 s tick during the delivery (the worker is slow) refreshes it.
		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.equal(sessions.delivered.length, 0, "still delivering");
		await relay.typing();
		assert.deepEqual(discord.events, ["typing:c1", "messages:c1", "typing:c1"]);
		await delivering;
		// Pending, queued or not (no tasks needed): still typing.
		await relay.typing();
		assert.equal(discord.typed.length, 3);
		// The reply is posted: no more typing.
		sessions.turns.set(1, { state: "answered", text: "Done.", files: [], answer: 1000 + 1 });
		await relay.checkPending();
		assert.deepEqual(Object.keys(state().pending), []);
		await relay.typing();
		assert.equal(discord.typed.length, 3);
		assert.equal(discord.posted.length, 1);
	});

	it("typing ends with a stopped turn and with a failed delivery; a command never types", async () => {
		const { discord, sessions, relay } = setup(binding({ cursor: "1" }));
		await relay.onMessage("bot-a", discord.say("c1", message(`<@${BOT}> long task`)));
		await relay.onMessage("bot-a", discord.say("c1", message(`<@${BOT}> stop`)));
		await relay.checkPending();
		const typed = discord.typed.length;
		await relay.typing();
		assert.equal(discord.typed.length, typed, "the stopped turn's typing is over");
		// A delivery the session refuses to take: typing while trying, none after.
		sessions.deliver = async () => {
			throw new Error("worker down");
		};
		await relay.onMessage("bot-a", discord.say("c1", message(`<@${BOT}> again`)));
		assert.match(discord.posted.at(-1)?.text ?? "", /Could not reach Nycode: worker down/);
		const after = discord.typed.length;
		await relay.typing();
		assert.equal(discord.typed.length, after);
		// The command's own message typed nothing: typing came from the two deliveries only.
		assert.equal(discord.typed.filter((channel) => channel === "c1").length, after);
		assert.equal(after, 2);
	});

	it("pages through everything since the cursor up to the mention", async () => {
		const { discord, sessions, relay, state } = setup(binding({ cursor: "1" }));
		const said = Array.from({ length: 199 }, (_, index) => discord.say("c1", message(`line ${index}`)));
		const trigger = discord.say("c1", message(`<@${BOT}> summarize`));
		discord.say("c1", message("after the mention"));
		await relay.onMessage("bot-a", trigger);
		const lines = sessions.delivered[0]?.text.split("\n") ?? [];
		assert.equal(lines[0], "[Discord #general (Guild): 200 messages since the last delivery]");
		assert.equal(lines[1], "Ada (<@u1>): line 0", "message 1 of 200");
		assert.equal(lines[101], `Ada (<@u1>): ${said[100]?.text}`, "past the first page");
		assert.equal(lines.at(-1), "Ada (<@u1>): @Nycode summarize");
		assert.equal(sessions.delivered[0]?.context.messages, 200);
		assert.deepEqual(
			discord.requests.map((request) => request.after),
			["1", said[99]?.id, trigger.id],
			"after the cursor, then after each full page, until past the mention",
		);
		assert.equal(state().bindings.c1?.cursor, trigger.id);
	});

	it("puts only the newest 200 into a huge batch and says how many earlier ones were left out", async () => {
		const { discord, sessions, relay } = setup(binding({ cursor: "1" }));
		for (let index = 0; index < 450; index++) discord.say("c1", message(`line ${index}`));
		await relay.onMessage("bot-a", discord.say("c1", message(`<@${BOT}> what happened?`)));
		const lines = sessions.delivered[0]?.text.split("\n") ?? [];
		assert.equal(
			lines[0],
			"[Discord #general (Guild): 451 messages since the last delivery; the 251 earliest are left out, the newest 200 follow]",
		);
		assert.equal(lines.length, 201);
		assert.equal(lines[1], "Ada (<@u1>): line 251");
		assert.equal(lines.at(-1), "Ada (<@u1>): @Nycode what happened?");
	});

	it("catches up after downtime: one batch per link and thread, every message from the cursor to the newest allowed mention", async () => {
		const { discord, sessions, relay, state } = setup(binding({ cursor: "1" }));
		// Delivered before p2 went down: the cursor is this message.
		const delivered = discord.say("c1", message(`<@${BOT}> already answered`));
		const link = state().bindings.c1;
		assert(link);
		link.cursor = delivered.id;
		link.threads.t1 = { conversation: 41, name: "Release plan", cursor: "1" };
		// While p2 was down: chatter, a stranger's mention, two allowed mentions with chatter between, chatter after.
		discord.say("c1", message("good morning"));
		discord.say("c1", message(`<@${BOT}> me too`, { author: { id: "u9", name: "Eve", bot: false } }));
		discord.say("c1", message(`<@${BOT}> first question`));
		discord.say("c1", message("some context for it", { author: { id: "u3", name: "Bo", bot: false } }));
		const newest = discord.say("c1", message(`<@${BOT}> second question`));
		discord.say("c1", message("chatter after"));
		const inThread = discord.say("t1", message(`<@${BOT}> plan the release`));
		await relay.catchUp("bot-b");
		assert.equal(sessions.delivered.length, 0, "another bot's links are not its to catch up");
		await relay.catchUp("bot-a");
		assert.equal(sessions.delivered.length, 2, "one delivery per channel and thread");
		const channel = sessions.delivered[0];
		// The trigger is the newest missed mention; the batch is everything after the cursor up to it, the earlier
		// mentions and the messages without one included, the cursor's message and what came after the trigger not.
		assert.equal(channel?.requestId, `discord:${newest.id}`);
		assert.deepEqual(channel?.text.split("\n"), [
			"[Discord #general (Guild): 5 messages since the last delivery]",
			"Ada (<@u1>): good morning",
			"Eve (<@u9>): @Nycode me too",
			"Ada (<@u1>): @Nycode first question",
			"Bo (<@u3>): some context for it",
			"Ada (<@u1>): @Nycode second question",
		]);
		assert.equal(state().bindings.c1?.cursor, newest.id);
		assert.equal(sessions.delivered[1]?.conversation, 41);
		assert.equal(sessions.delivered[1]?.requestId, `discord:${inThread.id}`);
		assert.equal(state().bindings.c1?.threads.t1?.cursor, inThread.id);
		assert.equal(sessions.threads.length, 0, "the thread's subagent exists already");
		// Again, and the same mention replayed by a resumed gateway: nothing new.
		await relay.catchUp("bot-a");
		await relay.onMessage("bot-a", newest);
		assert.equal(sessions.delivered.length, 2);
		// Answers go back to where each mention was.
		sessions.turns.set(1, { state: "answered", text: "Second answer.", files: [], answer: 1000 + 1 });
		sessions.turns.set(2, { state: "answered", text: "Plan.", files: [], answer: 1000 + 2 });
		await relay.checkPending();
		assert.deepEqual(discord.posted, [
			{ channel: "c1", replyTo: newest.id, text: "Second answer." },
			{ channel: "t1", replyTo: inThread.id, text: "Plan." },
		]);
	});

	it("downloads attachments up to 25 MiB (20 at most) and lists larger ones as links", () => {
		const big = 26 * 1024 * 1024;
		const batch = batchOf(
			[
				{
					messages: [
						message("see files", {
							id: "7",
							attachments: [
								{ name: "a.png", url: "https://cdn/a.png", size: 10 },
								{ name: "huge.zip", url: "https://cdn/huge.zip", size: big },
							],
						}),
					],
				},
			],
			BOT,
			"[h]",
		);
		assert.deepEqual(batch.files, [
			{ url: "https://cdn/a.png", name: "a.png", size: 10, key: "discord:7:0", ref: "7" },
		]);
		assert.equal(
			batch.text,
			`[h]\nAda (<@u1>): see files\n[attachment huge.zip (${big} bytes): https://cdn/huge.zip]`,
		);
	});

	it("splits text at line breaks, then spaces, then anywhere", () => {
		assert.deepEqual(chunkText("short"), ["short"]);
		assert.deepEqual(chunkText(`${"a".repeat(8)}\n${"b".repeat(8)}`, 10), ["a".repeat(8), "b".repeat(8)]);
		assert.deepEqual(chunkText("x".repeat(25), 10), ["x".repeat(10), "x".repeat(10), "x".repeat(5)]);
	});

	it("keeps pending replies when posting fails and resumes multi-chunk replies without duplicating posted chunks", async () => {
		const { discord, sessions, relay, state } = setup(binding({ cursor: "1" }));
		const first = discord.say("c1", message(`<@${BOT}> first`));
		await relay.onMessage("bot-a", first);
		sessions.turns.set(1, { state: "answered", text: "Answer one.", files: [], answer: 2001 });
		const realReply = discord.reply.bind(discord);
		let failCalls = 1;
		discord.reply = async (channel, replyTo, text, files) => {
			if (failCalls > 0) {
				failCalls--;
				throw new Error("Discord 503");
			}
			await realReply(channel, replyTo, text, files);
		};
		await relay.checkPending();
		assert.equal(discord.posted.length, 0);
		assert.ok(state().pending[first.id], "pending reply survives a transient post failure");
		await relay.checkPending();
		assert.deepEqual(discord.posted, [{ channel: "c1", replyTo: first.id, text: "Answer one." }]);
		assert.deepEqual(state().pending, {});

		// Partial multi-chunk failure: chunk 0 succeeds, chunk 1 fails once, then retry posts only chunk 1.
		discord.posted.length = 0;
		const second = discord.say("c1", message(`<@${BOT}> long`));
		await relay.onMessage("bot-a", second);
		const longAnswer = `${"word ".repeat(500)}\n${"more ".repeat(300)}`;
		sessions.turns.set(2, { state: "answered", text: longAnswer, files: [], answer: 2002 });
		let seen = 0;
		let failedSecond = false;
		discord.reply = async (channel, replyTo, text, files) => {
			seen++;
			if (seen === 2 && !failedSecond) {
				failedSecond = true;
				throw new Error("Discord 502");
			}
			await realReply(channel, replyTo, text, files);
		};
		await relay.checkPending();
		assert.equal(discord.posted.length, 1, "first chunk posted before failure");
		assert.ok(state().pending[second.id], "pending reply survives partial multi-chunk failure");
		await relay.checkPending();
		assert.deepEqual(state().pending, {});
		assert.equal(discord.posted.length, 2, "chunk 0 is not duplicated on retry");
		assert.equal(discord.posted[0]?.replyTo, second.id);
		assert.equal(discord.posted[1]?.replyTo, undefined);
		assert.equal(
			discord.posted
				.map((post) => post.text)
				.join(" ")
				.replace(/\s+/g, " "),
			longAnswer.trim().replace(/\s+/g, " "),
		);

		// A permanently unreachable channel still drops its pending reply once it times out.
		discord.posted.length = 0;
		const third = discord.say("c1", message(`<@${BOT}> gone`));
		await relay.onMessage("bot-a", third);
		sessions.turns.set(3, { state: "answered", text: "Gone.", files: [], answer: 2003 });
		discord.reply = async () => {
			throw new Error("Unknown Channel");
		};
		const pending = state().pending[third.id];
		assert(pending);
		pending.since -= PENDING_TIMEOUT_MS + 1;
		await relay.checkPending();
		assert.deepEqual(state().pending, {}, "expired pending reply is dropped after timeout");
	});
});
