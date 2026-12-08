// The queue of what the room says: the owner's answers are cut into sentences (engine.ts), which wait here until
// the room holds fewer than MAX_IN_ROOM of them (the room refuses more than 32 pending, and an answer committed at
// once can bring more: each refused sentence was a gap in the speech). Each utterance is asked for under its stable
// ID, `<answer>-<index>`, so the owner's other tabs do not say it twice, tracked from its `tts_start` (which brings
// its sample rate) to its end, and given up after SPEAK_TIMEOUT_MS. Silenced answers — talked over, tapped,
// superseded — no longer play in this browser.

import type { SpeechPlayback } from "../playback.ts";
import type { RoomCommand } from "../protocol.ts";
import { remember } from "./answers.ts";

/** A sentence whose speech has not ended this long after it was asked for is given up (the room queues them). */
const SPEAK_TIMEOUT_MS = 120_000;
/**
 * How many of the owner's sentences wait in the room at a time; the rest wait here. The room refuses more than 32
 * pending, and an answer committed at once can bring more: each refused sentence was a gap in the speech.
 */
const MAX_IN_ROOM = 8;

export class SpeechQueue {
	readonly #playback: SpeechPlayback;
	readonly #send: (command: RoomCommand) => void;
	readonly #socketOpen: () => boolean;
	readonly #producer: () => boolean;
	readonly #log: (message: string) => void;
	readonly #update: () => void;
	/** Nothing more to say for now: the stream ends as it plays out (engine's `#endStreamWhenDone`). */
	readonly #settle: () => void;
	/** Utterances asked for (the owner's) or started in the room, and not ended, with their give-up timers. */
	readonly #outstanding = new Map<string, ReturnType<typeof setTimeout>>();
	/** The owner's sentences not yet sent to the room (MAX_IN_ROOM are there), in order. */
	readonly #unsent: { id: string; text: string }[] = [];
	/** Each utterance's sample rate, from its `tts_start`. */
	readonly #rates = new Map<string, number>();
	/** Answers (by key) whose speech this browser no longer plays: talked over, tapped, superseded. */
	readonly #silenced = new Set<string>();
	/** The next sentence number per answer (the owner's utterance IDs). */
	readonly #sentenceIndex = new Map<string, number>();

	constructor(deps: {
		playback: SpeechPlayback;
		send: (command: RoomCommand) => void;
		socketOpen: () => boolean;
		producer: () => boolean;
		log: (message: string) => void;
		update: () => void;
		settle: () => void;
	}) {
		this.#playback = deps.playback;
		this.#send = deps.send;
		this.#socketOpen = deps.socketOpen;
		this.#producer = deps.producer;
		this.#log = deps.log;
		this.#update = deps.update;
		this.#settle = deps.settle;
	}

	/** Utterances asked for or playing, and sentences still waiting: voice mode is reading answers. */
	pending(): boolean {
		return this.#outstanding.size > 0 || this.#unsent.length > 0;
	}

	/** Utterances asked for and not ended: their speech is being prepared. */
	expecting(): boolean {
		return this.#outstanding.size > 0;
	}

	/** Has the room say the `answer`'s next sentence (the owner's), under its stable ID. */
	enqueue(answer: string, text: string): void {
		const index = this.#sentenceIndex.get(answer) ?? 0;
		this.#sentenceIndex.set(answer, index + 1);
		const id = `${answer}-${index}`;
		// The room drops commands while it reconnects: a sentence asked for then is lost, not waited for (120 s).
		if (!this.#socketOpen()) {
			this.#log(`sentence ${id}: room not connected, skipped`);
			return;
		}
		this.#unsent.push({ id, text });
		this.#sendSentences();
		this.#update();
	}

	/** An utterance's audio frame from the room, played unless it was given up or silenced. */
	audio(id: string, pcm: Uint8Array): void {
		if (this.#outstanding.has(id) && !this.isSilenced(id)) this.#playback.pushPcmAudio(pcm, this.#rates.get(id));
	}

	/** The answer an utterance ID belongs to (`<answer>-<index>`), if it is one of ours. */
	isSilenced(id: string): boolean {
		const dash = id.lastIndexOf("-");
		return dash > 0 && this.#silenced.has(id.slice(0, dash));
	}

	/** Never plays the answer `key` in this browser again. */
	silenceAnswer(key: string): void {
		remember(this.#silenced, key);
	}

	/** Silences the answers of the utterances playing or asked for now (a guest may not know its answer yet). */
	silenceOutstanding(): void {
		for (const id of this.#outstanding.keys()) {
			const dash = id.lastIndexOf("-");
			if (dash > 0) remember(this.#silenced, id.slice(0, dash));
		}
	}

	speechStart(id: string, sampleRate: number): void {
		if (this.isSilenced(id)) return;
		this.#expect(id);
		this.#rates.set(id, sampleRate);
		this.#log(`sentence ${id}: start ${sampleRate} Hz`);
		if (!this.#playback.speaking) this.#playback.startPcmStream(sampleRate);
		this.#update();
	}

	speechEnd(id: string, result: "done" | "cancelled" | "failed"): void {
		clearTimeout(this.#outstanding.get(id));
		if (!this.#outstanding.delete(id)) return;
		this.#rates.delete(id);
		this.#log(`sentence ${id}: ${result}`);
		if (this.#socketOpen()) this.#sendSentences();
		this.#settle();
		this.#update();
	}

	/**
	 * pibot's cancelSpeech (and cancelSpeechForBargeIn): drops what is pending and what plays. The owner's also cancels
	 * the room's (everyone stops hearing it), unless only this browser's playback ends (`room` false).
	 */
	cancelSpeech(reason: string, bargeIn = false, room = true): void {
		if (room && this.#producer() && this.#outstanding.size > 0) this.#send({ type: "cancel" });
		for (const timer of this.#outstanding.values()) clearTimeout(timer);
		this.#outstanding.clear();
		this.#unsent.length = 0;
		this.#rates.clear();
		if (bargeIn) this.#playback.cancelSpeechForBargeIn();
		else this.#playback.cancelSpeech(reason);
	}

	/** Voice mode off: the silenced answers and sentence numbers of this conversation are forgotten. */
	clear(): void {
		this.#silenced.clear();
		this.#sentenceIndex.clear();
	}

	/** The answer ended: its sentence numbering is forgotten. */
	forgetSentences(answer: string): void {
		this.#sentenceIndex.delete(answer);
	}

	/** Sends waiting sentences while the room holds fewer than MAX_IN_ROOM of them. */
	#sendSentences(): void {
		while (this.#outstanding.size < MAX_IN_ROOM) {
			const next = this.#unsent.shift();
			if (!next) return;
			const { id, text } = next;
			this.#expect(id);
			this.#send({ type: "speak", id, text });
			this.#log(`sentence ${id}: ${text.length} chars, asked`);
		}
	}

	/** An utterance to wait for (asked, or started in the room), given up if it never ends. */
	#expect(id: string): void {
		if (this.#outstanding.has(id)) return;
		this.#outstanding.set(
			id,
			setTimeout(() => {
				if (!this.#outstanding.has(id)) return;
				this.#log(`sentence ${id}: never ended; given up`);
				this.speechEnd(id, "failed");
			}, SPEAK_TIMEOUT_MS),
		);
	}
}
