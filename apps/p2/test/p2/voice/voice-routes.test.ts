// The voice routes and the room bridge against a running server and a fake speech service: engines pushed live as
// voice.json changes, the conversation's room (p2's identity, the owner's commands, speech for everyone, guests
// refused), the browser's diagnostics log and the per-conversation voice prompt section. The unit-level voice tests:
// voice.test.ts.
import assert from "node:assert/strict";
import { once } from "node:events";
import { renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, it, mock } from "node:test";
import { BACKGROUND_CONTEXT, follow, whenLive } from "@p2/app/v1";
import { WebSocket } from "ws";
import { CHAT_PARTICIPANT, Chat } from "../../../plugins/chat/contract.ts";
import { SESSIONS_OWNER, Sessions } from "../../../plugins/sessions/contract.ts";
import { Sharing } from "../../../plugins/sharing/contract.ts";
import { VoiceMode, VoiceService } from "../../../plugins/voice/contract.ts";
import { parseRoomFrame } from "../../../plugins/voice/engine/protocol.ts";
import { VOICE_PROMPT } from "../../../plugins/voice/worker.ts";
import { expectChord, type Fixture, holdWith, http, poll, startFixture, until } from "../helpers.ts";
import { fakeSpeechService, VOICES } from "./voice-service.ts";

describe("voice routes and mode", () => {
	let fixture: Fixture;
	let speech: Awaited<ReturnType<typeof fakeSpeechService>>;
	const tunnel = { Host: "share.test" };
	before(async () => {
		fixture = await startFixture({ allowedHosts: ["share.test"] });
		speech = await fakeSpeechService("secret-token");
	});
	after(async () => {
		speech?.close();
		await fixture?.close();
	});

	it("publishes the service's engines live as voice.json appears, breaks, moves away and returns", async () => {
		const service = await holdWith(fixture.browser(), VoiceService, {});
		await until(service.voices, (value) => value === null);
		const file = join(fixture.dataDir, "voice.json");
		writeFileSync(file, JSON.stringify({ url: `${speech.url}/`, token: "secret-token" }));
		assert.deepEqual(await until(service.voices, (value) => value !== null), VOICES);
		writeFileSync(file, "{ not json");
		await until(service.voices, (value) => value === null);
		writeFileSync(file, JSON.stringify({ url: `${speech.url}/`, token: "secret-token" }));
		await until(service.voices, (value) => value !== null);
		renameSync(file, `${file}.away`);
		await until(service.voices, (value) => value === null);
		renameSync(`${file}.away`, file);
		assert.deepEqual(await until(service.voices, (value) => value !== null), VOICES);
		assert.equal(service.failure.value, null);
		service.release();
	});

	it("bridges the conversation's room: p2's identity, the owner's commands, speech for everyone", async () => {
		const port = fixture.server.port;
		const owner = fixture.browser();
		const session = (
			await (
				await holdWith(owner, Sessions, {}, ...SESSIONS_OWNER)
			).create({ cwd: fixture.workspace }, BACKGROUND_CONTEXT)
		).id;
		const sharing = owner.hold(Sharing, { session }, BACKGROUND_CONTEXT);
		await sharing.link({ mode: "full" }, BACKGROUND_CONTEXT);
		await sharing.link({ mode: "view" }, BACKGROUND_CONTEXT);
		const links = await until(sharing.links, (value) => (value?.length ?? 0) >= 2);
		const headers = { Host: "share.test", Origin: "https://share.test", "Content-Type": "application/json" };
		const join = async (mode: "full" | "view", name: string) => {
			const joined = await http(port, "/join", {
				method: "POST",
				headers,
				body: JSON.stringify({ token: links?.find((link) => link.mode === mode)?.token, name }),
			});
			return { ...headers, Cookie: String(joined.headers["set-cookie"]).split(";")[0] ?? "" };
		};
		const full = await join("full", "Alice");
		const view = await join("view", "Bob");
		const path = `/voice/room?session=${session}&conversation=1`;
		// What a browser claims about itself is never passed on.
		const spoofed = { "X-Room": "p2-other-room", "X-Participant-Id": "mallory", "X-Participant-Role": "owner" };
		const join_ = async (as: Record<string, string>) => {
			const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers: { ...as, ...spoofed } });
			const texts: { type: string; id?: string; code?: string; duplicate?: boolean; participant?: string }[] = [];
			const frames: Buffer[] = [];
			socket.on("message", (data: Buffer, binary: boolean) => {
				if (binary) frames.push(data);
				else texts.push(JSON.parse(data.toString()) as { type: string });
			});
			await once(socket, "open");
			await poll(() => texts.some((event) => event.type === "welcome"), "welcome");
			return { socket, texts, frames };
		};
		const ownerRoom = await join_({ Cookie: fixture.owner.cookie });
		const guestRoom = await join_(full);
		const room = `p2-${session}-1`;
		const [ownerHeaders, guestHeaders] = speech.upgrades.slice(-2);
		assert.deepEqual(
			{
				room: ownerHeaders?.["x-room"],
				id: ownerHeaders?.["x-participant-id"],
				name: ownerHeaders?.["x-participant-name"],
				role: ownerHeaders?.["x-participant-role"],
				auth: ownerHeaders?.authorization,
			},
			{ room, id: "owner", name: "Owner", role: "owner", auth: "Bearer secret-token" },
		);
		assert.equal(guestHeaders?.["x-room"], room);
		assert.equal(guestHeaders?.["x-participant-role"], "guest");
		assert.equal(guestHeaders?.["x-participant-name"], "Alice");
		const guestId = String(guestHeaders?.["x-participant-id"]);
		assert.match(guestId, /^[A-Za-z0-9_-]+$/);
		assert.notEqual(guestId, "mallory");

		// The owner's tabs say a sentence once: the repeat is the room's duplicate. Everyone hears it.
		ownerRoom.socket.send(JSON.stringify({ type: "speak", id: "17-0", text: "Hello there." }));
		ownerRoom.socket.send(JSON.stringify({ type: "speak", id: "17-0", text: "Hello there." }));
		await poll(() => ownerRoom.texts.filter((event) => event.type === "speak_ack").length === 2, "acks");
		assert.deepEqual(
			ownerRoom.texts.filter((event) => event.type === "speak_ack").map((event) => event.duplicate),
			[false, true],
		);
		assert.deepEqual(
			speech.spoken.filter((said) => said.room === room).map((said) => said.id),
			["17-0"],
		);
		await poll(() => guestRoom.texts.some((event) => event.type === "tts_done"), "guest hears it");
		const heard = guestRoom.frames.map((frame) => parseRoomFrame(new Uint8Array(frame)));
		assert(heard.every((frame) => frame?.kind === 1 && frame.id === "17-0"));
		assert.equal(
			heard.reduce((sum, frame) => sum + (frame?.pcm.byteLength ?? 0), 0),
			0.3 * 16000 * 2,
		);

		// A guest may only reset its own microphone; anything else stops at p2.
		const before = speech.commands.length;
		guestRoom.socket.send(JSON.stringify({ type: "speak", id: "x-0", text: "I am Nycode now." }));
		guestRoom.socket.send(JSON.stringify({ type: "config", voice: "kokoro-af_heart" }));
		guestRoom.socket.send(JSON.stringify({ type: "reset" }));
		await poll(() => guestRoom.texts.filter((event) => event.code === "forbidden").length === 2, "refusals");
		await poll(() => speech.commands.length === before + 1, "reset passed");
		assert.deepEqual(speech.commands.at(-1), { from: guestId, command: { type: "reset" } });
		// The owner's language reaches the room; a malformed one stops at p2.
		ownerRoom.socket.send(JSON.stringify({ type: "config", language: "de" }));
		ownerRoom.socket.send(JSON.stringify({ type: "config", language: "Deutsch" }));
		await poll(() => speech.commands.some(({ command }) => command.language === "de"), "language passed");
		await poll(() => ownerRoom.texts.some((event) => event.code === "invalid_message"), "bad language");
		assert(!speech.commands.some(({ command }) => command.language === "Deutsch"));
		// Everyone's own pause before sending passes, within 0.5-2 s.
		guestRoom.socket.send(JSON.stringify({ type: "vad", silence: 1.2 }));
		guestRoom.socket.send(JSON.stringify({ type: "vad", silence: 3 }));
		ownerRoom.socket.send(JSON.stringify({ type: "vad", silence: 0.5 }));
		ownerRoom.socket.send(JSON.stringify({ type: "vad", silence: 0.4 }));
		// reset, the language and the two valid pauses passed.
		await poll(() => speech.commands.length === before + 4, "pauses passed");
		await poll(() => guestRoom.texts.filter((event) => event.code === "forbidden").length === 3, "guest range");
		await poll(() => ownerRoom.texts.some((event) => event.code === "invalid_message"), "owner range");
		await poll(() => guestRoom.texts.some((event) => event.type === "vad"), "guest's pause acknowledged");
		assert.deepEqual(speech.commands.slice(-2), [
			{ from: guestId, command: { type: "vad", silence: 1.2 } },
			{ from: "owner", command: { type: "vad", silence: 0.5 } },
		]);
		// The guest's microphone reaches the others, as the guest's.
		guestRoom.socket.send(Buffer.alloc(640));
		const relayed = () =>
			ownerRoom.frames.map((frame) => parseRoomFrame(new Uint8Array(frame))).find((frame) => frame?.kind === 2);
		await poll(() => relayed() !== undefined, "relayed audio");
		assert.equal(relayed()?.id, guestId);
		assert.equal(relayed()?.pcm.byteLength, 640);
		ownerRoom.socket.close();
		guestRoom.socket.close();

		const status = async (url: string, as: Record<string, string>) => {
			const socket = new WebSocket(`ws://127.0.0.1:${port}${url}`, { headers: as });
			socket.on("error", () => {});
			const [, response] = (await once(socket, "unexpected-response")) as [unknown, { statusCode: number }];
			return response.statusCode;
		};
		assert.equal(await status(path, view), 403, "view-only guests have no voice");
		assert.equal(await status(`/voice/room?session=other-session&conversation=1`, full), 403, "another session's");
		const local = { Cookie: fixture.owner.cookie };
		assert.equal(await status("/voice/room?conversation=1", local), 400);
		assert.equal(await status(`/voice/room?session=${session}&conversation=0`, local), 400);
		assert.equal(await status(path, {}), 403, "loopback alone is nobody");

		// The engines for both (pushed live); a sample for the owner only; logs for both, the guest's marked as such.
		const alice = await holdWith(fixture.client(full).host, VoiceService, {});
		assert.deepEqual(await until(alice.voices, (value) => value !== null), VOICES);
		alice.release();
		await expectChord(whenLive(fixture.client(view).host.hold(VoiceService, {}, BACKGROUND_CONTEXT)), "forbidden");
		const origin = {
			Origin: `http://127.0.0.1:${port}`,
			"Content-Type": "application/json",
			Cookie: fixture.owner.cookie,
		};
		const sample = await http(port, "/voice/sample", {
			method: "POST",
			headers: origin,
			body: JSON.stringify({ engine: "supertonic", voice: "supertonic-F1", speed: 1.1, language: "de" }),
		});
		assert.equal(sample.status, 200);
		assert.equal(sample.headers["content-type"], "audio/wav");
		assert.deepEqual(
			{ voice: speech.samples.at(-1)?.voice, language: speech.samples.at(-1)?.language },
			{ voice: "supertonic-F1", language: "de" },
		);
		assert.equal(
			(await http(port, "/voice/sample", { method: "POST", headers: full, body: '{"speed":1}' })).status,
			403,
		);
		const lines: string[] = [];
		const log = mock.method(console, "log", (line: unknown) => {
			lines.push(String(line));
		});
		try {
			const batch = JSON.stringify({ client: "abc", events: [{ t: 0, message: "hello" }] });
			assert.equal((await http(port, "/voice/log", { method: "POST", headers: full, body: batch })).status, 204);
			assert.equal((await http(port, "/voice/log", { method: "POST", headers: view, body: batch })).status, 403);
			assert.match(lines.find((line) => line.startsWith("[voice")) ?? "", /^\[voice guest:\S+ abc\] /);
		} finally {
			log.mock.restore();
		}
	});

	it("writes the browser's diagnostics to the server log, for the owner only", async () => {
		const port = fixture.server.port;
		const origin = {
			Origin: `http://127.0.0.1:${port}`,
			"Content-Type": "application/json",
			Cookie: fixture.owner.cookie,
		};
		const lines: string[] = [];
		const log = mock.method(console, "log", (line: unknown) => {
			lines.push(String(line));
		});
		try {
			const batch = {
				client: "abc123",
				events: [
					{ t: Date.UTC(2026, 0, 1, 12, 34, 56, 789), message: "socket open" },
					{ t: Date.UTC(2026, 0, 1, 12, 34, 57), message: "final: 12 chars\nsecond line" },
				],
			};
			const sent = await http(port, "/voice/log", { method: "POST", headers: origin, body: JSON.stringify(batch) });
			assert.equal(sent.status, 204);
			assert.deepEqual(
				lines.filter((line) => line.startsWith("[voice")),
				["[voice abc123] 12:34:56.789 socket open", "[voice abc123] 12:34:57.000 final: 12 chars second line"],
			);
			const post = (headers: Record<string, string>, body: unknown) =>
				http(port, "/voice/log", { method: "POST", headers, body: JSON.stringify(body) });
			assert.equal((await post({ ...tunnel, ...origin }, batch)).status, 403);
			assert.equal((await post({ Origin: "https://evil.test" }, batch)).status, 403);
			const many = { client: "abc123", events: Array.from({ length: 101 }, () => ({ t: 0, message: "x" })) };
			assert.equal((await post(origin, many)).status, 400);
			assert.equal(
				(await post(origin, { client: "abc123", events: [{ t: 0, message: "x".repeat(501) }] })).status,
				400,
			);
			assert.equal((await post(origin, { client: "a b", events: [] })).status, 400);
			assert.equal(lines.filter((line) => line.startsWith("[voice")).length, 2);
		} finally {
			log.mock.restore();
		}
	});

	it("turns the voice prompt section on per conversation", async () => {
		const owner = fixture.browser();
		const sessions = await holdWith(owner, Sessions, {}, ...SESSIONS_OWNER);
		const session = await sessions.create({ cwd: fixture.workspace }, BACKGROUND_CONTEXT);
		const input = { session: session.id, conversation: 1 };
		const chat = await holdWith(owner, Chat, input, ...CHAT_PARTICIPANT);
		const keep = follow(chat.view, () => {});
		const mode = await holdWith(owner, VoiceMode, input, "choose");
		const sections = () => JSON.stringify(chat.view.value?.entries ?? []);
		await chat.send({ text: "typed", requestId: "one" }, BACKGROUND_CONTEXT);
		await until(chat.view, (view) => (view?.entries ?? []).some((entry) => entry.kind === "nycode.assistant"));
		assert(!sections().includes(VOICE_PROMPT.slice(0, 40)));
		await mode.set({ enabled: true }, BACKGROUND_CONTEXT);
		await until(mode.enabled, (enabled) => enabled === true);
		await chat.send({ text: "spoken", requestId: "two" }, BACKGROUND_CONTEXT);
		await until(chat.view, () => sections().includes(VOICE_PROMPT.slice(0, 40)));
		keep();
		chat.release();
		mode.release();
	});
});
