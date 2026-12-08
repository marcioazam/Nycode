// A session's `DiscordIngress` with the fake provider: a batch with an attachment downloaded into the session's
// uploads, its turn's answer, a thread's subagent forked from the main conversation, the owner's link view,
// steering, stop and status, and the end-to-end relay into a real session.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import type { UserMessage } from "@nycode/ai";
import type { ConversationView } from "@nycode/durable";
import { BACKGROUND_CONTEXT } from "@p2/app/v1";
import { CHAT_PARTICIPANT, Chat, ChatCosts } from "../../../plugins/chat/contract.ts";
import { DISCORD_BATCH, Discord, DiscordIngress } from "../../../plugins/discord/contract.ts";
import { Relay, type RelayState, type SessionPort, type TurnState } from "../../../plugins/discord/relay/relay.ts";
import { SESSIONS_OWNER, Sessions } from "../../../plugins/sessions/contract.ts";
import { Subagents } from "../../../plugins/subagents/contract.ts";
import type { Ref } from "../../../src/runtime/chord.ts";
import { type Fixture, holdWith, poll, startFixture, until } from "../helpers.ts";
import { BOT, binding, FakeDiscord, message, NO_LOCK } from "./fakes.ts";

const texts = (view: ConversationView | null | undefined): string[] =>
	(view?.entries ?? []).flatMap((entry) =>
		(entry.model ?? []).flatMap((model) =>
			model.role === "assistant" ? model.content.flatMap((part) => (part.type === "text" ? [part.text] : [])) : [],
		),
	);

/** The system sections in effect: the latest value of each, replayed from `nycode.system` entries. */
function sections(view: ConversationView | null | undefined): Record<string, string> {
	const result: Record<string, string> = {};
	for (const entry of view?.entries ?? [])
		for (const message of entry.model ?? []) {
			if (message.role !== "system") continue;
			for (const [key, value] of Object.entries(
				(message as { sections?: Record<string, string | null> }).sections ?? {},
			))
				if (value === null) delete result[key];
				else result[key] = value;
		}
	return result;
}

/** The turn of `submissionId` once it is no longer pending. */
async function ended(ingress: Ref<typeof DiscordIngress>, submissionId: number): Promise<TurnState> {
	let turn: TurnState = { state: "pending" };
	await poll(async () => {
		turn = await ingress.turn({ submissionId }, BACKGROUND_CONTEXT);
		return turn.state !== "pending";
	});
	return turn;
}

describe("discord ingress (fake provider)", () => {
	let fixture: Fixture;
	let session: string;
	let cdn: ReturnType<typeof createServer>;
	let cdnUrl: string;
	before(async () => {
		cdn = createServer((request, response) => {
			if (request.url === "/exact-limit.bin" || request.url === "/over-limit.bin") {
				response.writeHead(200, { "content-type": "application/octet-stream" });
				const chunk = Buffer.alloc(1024 * 1024, 0x61);
				for (let i = 0; i < 25; i++) response.write(chunk);
				if (request.url === "/over-limit.bin") response.write(Buffer.from([0x62]));
				response.end();
				return;
			}
			response.writeHead(200, { "content-type": "text/plain" });
			response.end(`file at ${request.url}`);
		});
		await new Promise<void>((resolve) => cdn.listen(0, "127.0.0.1", resolve));
		cdnUrl = `http://127.0.0.1:${(cdn.address() as AddressInfo).port}`;
		fixture = await startFixture();
		const sessions = await holdWith(fixture.browser(), Sessions, {}, ...SESSIONS_OWNER);
		session = (await sessions.create({ cwd: fixture.workspace, title: "Discord" }, BACKGROUND_CONTEXT)).id;
	});
	after(async () => {
		await fixture?.close();
		cdn?.close();
	});

	it("places a batch as the Discord author's input with its attachment, and reads the turn's answer", async () => {
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const input = {
			requestId: "discord:500",
			author: { id: "u1", name: "Ada" },
			text: "[Discord #general (Guild): 1 message since the last delivery]\nAda: @Nycode read this",
			context: { channel: "general", guild: "Guild", messages: 1 },
			files: [{ url: `${cdnUrl}/notes.txt`, name: "notes.txt", size: 20, key: "discord:500:0", ref: "500" }],
			lock: NO_LOCK,
		};
		const delivered = await ingress.deliver(input, BACKGROUND_CONTEXT);
		assert.equal(delivered.conversation, 1);
		// A retry is placed once.
		assert.equal((await ingress.deliver(input, BACKGROUND_CONTEXT)).submissionId, delivered.submissionId);
		const turn = await ended(ingress, delivered.submissionId);
		assert(turn.state === "answered" && turn.text.startsWith("Echo:"), JSON.stringify(turn));
		const chat = await holdWith(fixture.browser(), Chat, { session, conversation: 1 }, ...CHAT_PARTICIPANT);
		const view = await until(chat.view, (value) =>
			(value?.entries ?? []).some((entry) => entry.kind === DISCORD_BATCH),
		);
		const entry = view?.entries.find((candidate) => candidate.kind === DISCORD_BATCH);
		const data = entry?.data as { author: { kind: string; name: string }; attachments: { id: string }[] };
		assert.deepEqual(data.author, { kind: "guest", id: "discord:u1", name: "Ada · Discord" });
		assert.deepEqual(data.attachments, [{ id: "discord:500:0", name: "notes.txt" }]);
		const content = (entry?.model?.[0] as UserMessage).content;
		assert(Array.isArray(content));
		// The file follows the text, marked with its copy's path.
		assert(
			content.some(
				(part) => part.type === "text" && /<file name=\[File #1\] path="[^"]+notes\.txt" \/>/.test(part.text),
			),
		);
	});

	it("rejects an attachment whose body exceeds 25 MiB in the final partial chunk, and accepts exact 25 MiB", async () => {
		const limit = 25 * 1024 * 1024;
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const chat = await holdWith(fixture.browser(), Chat, { session, conversation: 1 }, ...CHAT_PARTICIPANT);

		const over = await ingress.deliver(
			{
				requestId: "discord:501",
				author: { id: "u1", name: "Ada" },
				text: "over-limit attachment",
				context: { channel: "general", guild: "Guild", messages: 1 },
				files: [
					{
						url: `${cdnUrl}/over-limit.bin`,
						name: "over-limit.bin",
						size: limit,
						key: "discord:501:0",
						ref: "501",
					},
				],
				lock: NO_LOCK,
			},
			BACKGROUND_CONTEXT,
		);
		assert.equal((await ended(ingress, over.submissionId)).state, "answered");
		const overView = await until(chat.view, (value) =>
			(value?.entries ?? []).some(
				(entry) =>
					entry.kind === DISCORD_BATCH && (entry.data as { text?: string })?.text === "over-limit attachment",
			),
		);
		const overEntry = overView?.entries.find(
			(entry) => entry.kind === DISCORD_BATCH && (entry.data as { text?: string })?.text === "over-limit attachment",
		);
		assert.deepEqual(
			(overEntry?.data as { attachments: { id: string }[] }).attachments,
			[],
			"25 MiB + 1 byte body must be cancelled and not attached",
		);

		const exact = await ingress.deliver(
			{
				requestId: "discord:502",
				author: { id: "u1", name: "Ada" },
				text: "exact-limit attachment",
				context: { channel: "general", guild: "Guild", messages: 1 },
				files: [
					{
						url: `${cdnUrl}/exact-limit.bin`,
						name: "exact-limit.bin",
						size: limit,
						key: "discord:502:0",
						ref: "502",
					},
				],
				lock: NO_LOCK,
			},
			BACKGROUND_CONTEXT,
		);
		assert.equal((await ended(ingress, exact.submissionId)).state, "answered");
		const exactView = await until(chat.view, (value) =>
			(value?.entries ?? []).some(
				(entry) =>
					entry.kind === DISCORD_BATCH && (entry.data as { text?: string })?.text === "exact-limit attachment",
			),
		);
		const exactEntry = exactView?.entries.find(
			(entry) =>
				entry.kind === DISCORD_BATCH && (entry.data as { text?: string })?.text === "exact-limit attachment",
		);
		assert.deepEqual((exactEntry?.data as { attachments: { id: string; name: string }[] }).attachments, [
			{ id: "discord:502:0", name: "exact-limit.bin" },
		]);
	});

	it("a turn's answer lists the files its conversation offered during it, readable through the ingress", async () => {
		await writeFile(join(fixture.workspace, "created.txt"), "made for Discord\n");
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const input = (requestId: string, text: string, conversation?: number) => ({
			...(conversation === undefined ? {} : { conversation }),
			requestId,
			author: { id: "u1", name: "Ada" },
			text,
			context: { channel: "general", guild: "Guild", messages: 1 },
			files: [],
			lock: null,
		});
		const sent = await ingress.deliver(input("discord:800", "send-file"), BACKGROUND_CONTEXT);
		const turn = await ended(ingress, sent.submissionId);
		assert(turn.state === "answered", JSON.stringify(turn));
		assert.deepEqual(
			turn.files.map((file) => ({ name: file.name, size: file.size })),
			[{ name: "created.txt", size: 17 }],
		);
		const [offered] = turn.files;
		assert(offered);
		const bytes = await ingress.read({ id: offered.id, offset: 0, length: 1024 }, BACKGROUND_CONTEXT);
		assert.equal(new TextDecoder().decode(bytes), "made for Discord\n");
		// The next turn offers nothing: an earlier turn's files are not its.
		const plain = await ingress.deliver(input("discord:801", "nothing to send"), BACKGROUND_CONTEXT);
		const next = await ended(ingress, plain.submissionId);
		assert(next.state === "answered" && next.files.length === 0, JSON.stringify(next));
		// A thread's subagent: its own turn's files only.
		const { conversation } = await ingress.thread({ name: "files", before: Date.now() }, BACKGROUND_CONTEXT);
		const inThread = await ingress.deliver(input("discord:802", "send-file", conversation), BACKGROUND_CONTEXT);
		const threadTurn = await ended(ingress, inThread.submissionId);
		assert(threadTurn.state === "answered", JSON.stringify(threadTurn));
		assert.deepEqual(
			threadTurn.files.map((file) => file.name),
			["created.txt"],
		);
		assert.notEqual(threadTurn.files[0]?.id, offered.id);
	});

	it("end to end: a mention, a turn that calls send_file, and the reply in Discord carries the file", async () => {
		// The fake model's scripted `send-file` turn sends created.txt.
		await writeFile(join(fixture.workspace, "created.txt"), "# Rules\nBe brief.\n");
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const discord = new FakeDiscord();
		discord.add({ id: "c1", name: "general", guildId: "g1", guildName: "Guild", lastMessageId: null });
		// The session's worker for real; only the batch's text is the fake model's send_file prompt (it acts on exact
		// prompts, not on a batch).
		const port: SessionPort = {
			usable: async () => undefined,
			lock: () => null,
			deliver: (_session, input) => ingress.deliver({ ...input, text: "send-file" }, BACKGROUND_CONTEXT),
			turn: (_session, submissionId) => ingress.turn({ submissionId }, BACKGROUND_CONTEXT),
			read: (_session, id, offset, length) => ingress.read({ id, offset, length }, BACKGROUND_CONTEXT),
			thread: (_session, name, before) => ingress.thread({ name, before }, BACKGROUND_CONTEXT),
			command: (_session, input) => ingress.command(input, BACKGROUND_CONTEXT),
		};
		let state: RelayState = { bindings: { c1: { ...binding({ cursor: "1" }), session } }, pending: {} };
		const relay = new Relay(() => discord, port, {
			value: () => state,
			change: async (update) => {
				const draft = structuredClone(state);
				update(draft);
				state = draft;
			},
		});
		const trigger = discord.say("c1", message(`<@${BOT}> send me the rules file`));
		await relay.onMessage("bot-a", trigger);
		await poll(async () => {
			await relay.checkPending();
			return discord.posted.length > 0;
		});
		const [reply] = discord.posted;
		assert.equal(reply?.replyTo, trigger.id);
		assert.deepEqual(reply?.files, ["created.txt"]);
		assert.equal(new TextDecoder().decode(discord.uploaded.get("created.txt")), "# Rules\nBe brief.\n");
		assert.deepEqual(state.pending, {});
	});

	it("the owner's Discord view: updateLink needs a linked session", async () => {
		const owner = fixture.browser();
		const discord = await holdWith(owner, Discord, {});
		const lock = { mcp: [], projectMcp: false, instructions: false, capabilities: [] };
		await assert.rejects(
			discord.updateLink({ session, wake: { anyone: true, users: [], roles: [] }, lock }, BACKGROUND_CONTEXT),
			/not linked/,
		);
	});

	it("tells a linked session's agents where their answer goes; unlinking takes it back", async () => {
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const input = (requestId: string, conversation?: number, thread?: string) => ({
			...(conversation === undefined ? {} : { conversation }),
			requestId,
			author: { id: "u1", name: "Ada" },
			text: "hello",
			context: { channel: "general", guild: "Guild", messages: 1, ...(thread ? { thread } : {}) },
			files: [],
			lock: null,
		});
		await ended(ingress, (await ingress.deliver(input("discord:1000"), BACKGROUND_CONTEXT)).submissionId);
		const owner = fixture.browser();
		const main = await holdWith(owner, Chat, { session, conversation: 1 }, ...CHAT_PARTICIPANT);
		const said = sections(await until(main.view, (view) => Boolean(sections(view).discord))).discord ?? "";
		assert.match(said, /^<discord>\nYour input comes from the Discord channel #general \(Guild\)/);
		assert.match(said, /your final answer of each turn is posted there as the reply/);
		assert.match(said, /files you offer with send_file during the turn attached/);
		assert.match(said, /Nothing else is posted \(not intermediate text, thinking or tool output\)/);
		assert.match(said, /`Ann \(<@1234>\): text`; write `<@1234>` to mention them/);
		// A thread's subagent: the same, for its thread.
		const { conversation } = await ingress.thread({ name: "Release", before: Date.now() }, BACKGROUND_CONTEXT);
		await ended(
			ingress,
			(await ingress.deliver(input("discord:1001", conversation, "Release"), BACKGROUND_CONTEXT)).submissionId,
		);
		const sub = await holdWith(owner, Chat, { session, conversation }, ...CHAT_PARTICIPANT);
		const inThread = await until(sub.view, (view) => /the thread "Release"/.test(sections(view).discord ?? ""));
		assert.match(
			sections(inThread).discord ?? "",
			/Your input comes from the thread "Release" of the Discord channel #general/,
		);
		// Unlinked: the owner's next turn has no Discord section.
		await ingress.unlinked(BACKGROUND_CONTEXT);
		await main.send({ text: "just me now", requestId: "after-unlink" }, BACKGROUND_CONTEXT);
		await until(main.view, (view) => texts(view).includes("Echo: just me now") && !sections(view).discord);
	});

	it("a batch while a turn runs steers it: both inputs end with the one answer", async () => {
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const input = (requestId: string, text: string) => ({
			requestId,
			author: { id: "u1", name: "Ada" },
			text,
			context: { channel: "general", guild: "Guild", messages: 1 },
			files: [],
			lock: null,
		});
		const running = await ingress.deliver(input("discord:1100", "slow-tool"), BACKGROUND_CONTEXT);
		await poll(async () =>
			(await ingress.command({ command: "status" }, BACKGROUND_CONTEXT)).text.includes("Working: yes"),
		);
		const steered = await ingress.deliver(input("discord:1101", "and this too"), BACKGROUND_CONTEXT);
		const one = await ended(ingress, running.submissionId);
		const two = await ended(ingress, steered.submissionId);
		assert(one.state === "answered" && two.state === "answered", JSON.stringify([one, two]));
		assert.equal(one.answer, two.answer, "one turn, one answer");
	});

	it("stop aborts the running turn and withdraws the queued inputs, as the web's Stop", async () => {
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const input = (requestId: string, text: string) => ({
			requestId,
			author: { id: "u1", name: "Ada" },
			text,
			context: { channel: "general", guild: "Guild", messages: 1 },
			files: [],
			lock: null,
		});
		// A turn that runs a few seconds (its bash tool sleeps), and one queued behind it.
		const running = await ingress.deliver(input("discord:700", "slow-tool"), BACKGROUND_CONTEXT);
		const queued = await ingress.deliver(input("discord:701", "queued behind"), BACKGROUND_CONTEXT);
		await poll(async () =>
			(await ingress.command({ command: "status" }, BACKGROUND_CONTEXT)).text.includes("Working: yes"),
		);
		const status = (await ingress.command({ command: "status" }, BACKGROUND_CONTEXT)).text;
		assert.match(status, /^Model: .+\nWorking: yes\nQueued: 1\nContext: /);
		const stopped = await ingress.command({ command: "stop" }, BACKGROUND_CONTEXT);
		assert.equal(stopped.text, "Stopped; 1 queued message withdrawn.");
		assert.deepEqual(await ended(ingress, running.submissionId), { state: "stopped" });
		assert.deepEqual(await ended(ingress, queued.submissionId), { state: "stopped" });
		assert.equal((await ingress.command({ command: "stop" }, BACKGROUND_CONTEXT)).text, "Nothing is running.");
		assert.match((await ingress.command({ command: "status" }, BACKGROUND_CONTEXT)).text, /Working: no\nQueued: 0/);
		assert.equal((await ingress.command({ command: "compact" }, BACKGROUND_CONTEXT)).text, "Compacting the context.");
	});

	it("stop also aborts a running compaction (a task of its own), and says so", async () => {
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const status = async () => (await ingress.command({ command: "status" }, BACKGROUND_CONTEXT)).text;
		// Something to compact: more than compaction keeps verbatim (20k tokens), in turns the fake echoes quickly enough.
		await poll(async () => !(await status()).includes("Compacting: yes"));
		for (const index of [0, 1, 2]) {
			const turn = await ingress.deliver(
				{
					requestId: `discord:90${index}`,
					author: { id: "u1", name: "Ada" },
					text: `part ${index}: ${"lorem ipsum dolor ".repeat(700)}`,
					context: { channel: "general", guild: "Guild", messages: 1 },
					files: [],
					lock: null,
				},
				BACKGROUND_CONTEXT,
			);
			await ended(ingress, turn.submissionId);
		}
		assert.equal((await ingress.command({ command: "compact" }, BACKGROUND_CONTEXT)).text, "Compacting the context.");
		// The fake summary streams for a moment: the stop right after reaches it running (as the web's Escape test).
		assert.equal((await ingress.command({ command: "stop" }, BACKGROUND_CONTEXT)).text, "Stopped compaction.");
		assert.doesNotMatch(await status(), /Compacting/);
		assert.equal((await ingress.command({ command: "stop" }, BACKGROUND_CONTEXT)).text, "Nothing is running.");
	});

	it("status reports the cost so far from the cost sheet's data, and the last turn's", async () => {
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const turn = await ingress.deliver(
			{
				requestId: "discord:950",
				author: { id: "u1", name: "Ada" },
				text: "what does it cost",
				context: { channel: "general", guild: "Guild", messages: 1 },
				files: [],
				lock: null,
			},
			BACKGROUND_CONTEXT,
		);
		await ended(ingress, turn.submissionId);
		const sheet = await holdWith(fixture.browser(), ChatCosts, { session, conversation: 1 });
		const costs = await sheet.costs(BACKGROUND_CONTEXT);
		assert(costs.length > 0);
		const total = costs.reduce((sum, entry) => sum + entry.cost, 0);
		const dollars = (value: number) => `$${value.toFixed(value >= 0.01 || value === 0 ? 4 : 6)}`;
		const text = (await ingress.command({ command: "status" }, BACKGROUND_CONTEXT)).text;
		assert(text.includes(`\nCost: ${dollars(total)} so far, last turn $`), text);
	});

	it("forks a thread's subagent from the main conversation's last answer before the thread", async () => {
		const ingress = fixture.server.host.hold(DiscordIngress, { session }, BACKGROUND_CONTEXT);
		const { conversation } = await ingress.thread({ name: "Release Plan!", before: Date.now() }, BACKGROUND_CONTEXT);
		assert.notEqual(conversation, 1);
		const children = await holdWith(fixture.browser(), Subagents, {}, "children");
		await until(children.children, (value) =>
			(value?.[session] ?? []).some((child) => child.name === "discord-release-plan"),
		);
		const sub = await holdWith(fixture.browser(), Chat, { session, conversation }, ...CHAT_PARTICIPANT);
		const forked = await until(sub.view, (value) => texts(value).some((text) => text.startsWith("Echo:")));
		assert(texts(forked).length >= 1, "the fork carries the main conversation's answer");
		const delivered = await ingress.deliver(
			{
				conversation,
				requestId: "discord:600",
				author: { id: "u1", name: "Ada" },
				text: "Ada (<@u1>): @Nycode in the thread",
				context: { channel: "general", guild: "Guild", messages: 1, thread: "Release Plan!" },
				files: [],
				lock: null,
			},
			BACKGROUND_CONTEXT,
		);
		assert.equal(delivered.conversation, conversation);
		const turn = await ended(ingress, delivered.submissionId);
		assert(turn.state === "answered" && turn.text.includes("in the thread"), JSON.stringify(turn));
		// A second thread of the same name gets its own subagent.
		const again = await ingress.thread({ name: "Release Plan!", before: Date.now() }, BACKGROUND_CONTEXT);
		await until(children.children, (value) =>
			(value?.[session] ?? []).some((child) => child.name === "discord-release-plan-2"),
		);
		assert.notEqual(again.conversation, conversation);
	});
});
