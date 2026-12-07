// What voice mode is, as the UI and the engine see it: the phase of the orb, the conversation whose room this is,
// what the engine needs of the conversation, and the speech service settings.

import type { ConversationView } from "@nycode/durable";
import type { Watchable } from "@p2/app/v1";

/**
 * `preparing`: an answer's speech is asked for and nothing plays yet; `speaking`: the speech stream is open;
 * `talking`: someone else in the room is talking.
 */
export type VoicePhase =
	| "off"
	| "connecting"
	| "listening"
	| "hearing"
	| "thinking"
	| "talking"
	| "preparing"
	| "speaking"
	| "error";

/** The conversation whose voice room this is. */
export type VoiceRoom = { session: string; conversation: number };

/**
 * What voice mode needs of the conversation: its view, and sending (with a request ID kept across retries, so the
 * server admits a message once) and stopping as the owner.
 */
export type VoiceChat = {
	readonly view: Watchable<ConversationView | null>;
	/** Chat mode is on: people talk with each other, Nycode answers when addressed (`voiceMessage`). */
	readonly chatMode: boolean;
	/** What people call the agent ("Nycode" unless the owner renamed it): "Claude, …" addresses it by voice. */
	readonly agentName: string;
	send(text: string, requestId: string): Promise<unknown>;
	/** Aborts the run (as the Stop button); the caller's queued inputs come back as text. */
	stop(): Promise<{ readonly restored: readonly string[] }>;
};

/** The engine and voice of the speech service (IDs from its `/voices`), the speed, and the language (if it has several). */
export type VoiceSettings = { engine: string; voice: string; speed: number; language?: string };
