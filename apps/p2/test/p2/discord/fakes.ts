// The fakes of the Discord relay's and ingress's tests: a fake Discord (channels, history, what the bot posted),
// a fake session (what it was handed, the turns' states), a binding and a wired-up Relay.
import assert from "node:assert/strict";
import type { SessionLock } from "@p2/app/v1";
import type { Binding } from "../../../plugins/discord/contract.ts";
import {
	type DiscordChannel,
	type DiscordMessage,
	type DiscordPort,
	Relay,
	type RelayState,
	type SessionPort,
	type TurnState,
} from "../../../plugins/discord/relay/relay.ts";

export const BOT = "999";
export const NO_LOCK: SessionLock = { mcp: [], projectMcp: false, instructions: false, capabilities: [] };

let serial = 100;
export function message(text: string, options: Partial<DiscordMessage> = {}): DiscordMessage {
	serial++;
	return {
		id: String(serial),
		channelId: "c1",
		author: { id: "u1", name: "Ada", bot: false },
		roles: [],
		text,
		mentionsBot: text.includes(`<@${BOT}>`),
		attachments: [],
		...options,
	};
}

/** A fake Discord: channels with their messages, and what the bot posted. */
export class FakeDiscord implements DiscordPort {
	readonly botId = BOT;
	readonly channels = new Map<string, DiscordChannel>();
	readonly history = new Map<string, DiscordMessage[]>();
	readonly posted: { channel: string; replyTo: string | undefined; text: string; files?: string[] }[] = [];
	/** Bytes attached to posts, by file name. */
	readonly uploaded = new Map<string, Uint8Array>();
	/** The server's per-message upload limit. */
	limit = 10 * 1024 * 1024;
	readonly typed: string[] = [];
	add(channel: DiscordChannel): void {
		this.channels.set(channel.id, channel);
		this.history.set(channel.id, []);
	}
	say(channel: string, entry: DiscordMessage): DiscordMessage {
		this.history.get(channel)?.push({ ...entry, channelId: channel });
		return { ...entry, channelId: channel };
	}
	async channel(id: string): Promise<DiscordChannel> {
		const found = this.channels.get(id);
		if (!found) throw new Error(`No channel ${id}`);
		return found;
	}
	/** History requests, as Discord gets them. */
	readonly requests: { channel: string; after: string }[] = [];
	/** Typing and history reads in order, as `typing:<channel>` and `messages:<channel>`. */
	readonly events: string[] = [];
	async messages(channelId: string, query: { after: string; limit: number }): Promise<DiscordMessage[]> {
		this.requests.push({ channel: channelId, after: query.after });
		this.events.push(`messages:${channelId}`);
		const all = this.history.get(channelId) ?? [];
		return all.filter((entry) => BigInt(entry.id) > BigInt(query.after)).slice(0, Math.min(query.limit, 100));
	}
	async reply(
		channel: string,
		replyTo: string | undefined,
		text: string,
		files: readonly { name: string; data: Uint8Array }[] = [],
	): Promise<void> {
		assert(text.length <= 2000);
		assert(text || files.length, "never an empty message");
		assert(files.length <= 10 && files.reduce((sum, file) => sum + file.data.length, 0) <= this.limit);
		for (const file of files) this.uploaded.set(file.name, file.data);
		this.posted.push({ channel, replyTo, text, ...(files.length ? { files: files.map((file) => file.name) } : {}) });
	}
	async uploadLimit(): Promise<number> {
		return this.limit;
	}
	async typing(channel: string): Promise<void> {
		this.typed.push(channel);
		this.events.push(`typing:${channel}`);
	}
}

/** A fake session: what it was handed, and the turns' states the test sets. */
class FakeSessions implements SessionPort {
	refusal: string | undefined;
	readonly delivered: Parameters<SessionPort["deliver"]>[1][] = [];
	readonly turns = new Map<number, TurnState>();
	readonly threads: { name: string; before: number }[] = [];
	/** The offered files' bytes by ID; reads count. */
	readonly bytes = new Map<string, Uint8Array>();
	reads = 0;
	async read(_session: string, id: string, offset: number, length: number): Promise<Uint8Array> {
		this.reads++;
		return (this.bytes.get(id) ?? new Uint8Array()).subarray(offset, offset + length);
	}
	/** How long placing an input and forking a thread take (ms): a slow worker. */
	slow = 0;
	async usable(): Promise<string | undefined> {
		return this.refusal;
	}
	lock(): SessionLock {
		return NO_LOCK;
	}
	async deliver(_session: string, input: Parameters<SessionPort["deliver"]>[1]) {
		await new Promise((resolve) => setTimeout(resolve, this.slow));
		this.delivered.push(input);
		this.running.add(input.conversation ?? 1);
		const submissionId = this.delivered.length;
		this.turns.set(submissionId, { state: "pending" });
		return { conversation: input.conversation ?? 1, submissionId };
	}
	async turn(_session: string, submissionId: number): Promise<TurnState> {
		return this.turns.get(submissionId) ?? { state: "unanswered", reason: "gone", files: [] };
	}
	/** Conversations with a turn under way, and the commands run. */
	readonly running = new Set<number>();
	readonly commands: { conversation?: number; command: string }[] = [];
	/** The fake's `stop`: the conversation's pending turns end stopped. */
	async command(_session: string, input: { conversation?: number; command: string }) {
		this.commands.push(input);
		const conversation = input.conversation ?? 1;
		if (input.command !== "stop") return { text: `${input.command} of ${conversation}` };
		if (!this.running.delete(conversation)) return { text: "Nothing is running." };
		this.delivered.forEach((delivered, index) => {
			if ((delivered.conversation ?? 1) === conversation && this.turns.get(index + 1)?.state === "pending")
				this.turns.set(index + 1, { state: "stopped" });
		});
		return { text: "Stopped." };
	}
	async thread(_session: string, name: string, before: number) {
		await new Promise((resolve) => setTimeout(resolve, this.slow));
		this.threads.push({ name, before });
		return { conversation: 40 + this.threads.length };
	}
}

export function binding(patch: Partial<Binding> = {}): Binding {
	return {
		botId: "bot-a",
		channelId: "c1",
		channelName: "general",
		guildId: "g1",
		guildName: "Guild",
		session: "s1",
		wake: { anyone: false, users: ["u1"], roles: ["r1"] },
		cursor: null,
		threads: {},
		createdAt: 1,
		...patch,
	};
}

export function setup(initial: Binding = binding()) {
	const discord = new FakeDiscord();
	discord.add({ id: "c1", name: "general", guildId: "g1", guildName: "Guild", lastMessageId: null });
	discord.add({
		id: "t1",
		name: "Release plan",
		guildId: "g1",
		guildName: "Guild",
		thread: { parentId: "c1", createdAt: 5_000, createdId: "0" },
		lastMessageId: null,
	});
	const sessions = new FakeSessions();
	let state: RelayState = { bindings: { [initial.channelId]: initial }, pending: {} };
	// Bot "bot-a" is the link's; "bot-b" another bot in the same server; `offline` bots are not connected.
	const offline = new Set<string>();
	const relay = new Relay((bot) => (offline.has(bot) ? undefined : discord), sessions, {
		value: () => state,
		change: async (update) => {
			const draft = structuredClone(state);
			update(draft);
			state = draft;
		},
	});
	return { discord, sessions, relay, offline, state: () => state };
}
