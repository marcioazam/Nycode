// The settings sheet's voice sample: played in this browser only (POST /voice/sample, not the room, which everyone
// hears), cutting what this browser plays now. A newer sample (or closing) drops an older one still being fetched.

import type { SpeechPlayback } from "../playback.ts";
import type { VoiceSettings } from "../types.ts";

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class VoiceSampler {
	readonly #playback: SpeechPlayback;
	readonly #settings: () => VoiceSettings;
	readonly #report: (message: string) => void;
	readonly #running: () => boolean;
	/** Cuts what this browser plays now for a sample (the queue's `cancelSpeech`). */
	readonly #cancel: () => void;
	/** Numbers the samples: a newer one (or closing) drops an older one still being fetched. */
	#samples = 0;

	constructor(deps: {
		playback: SpeechPlayback;
		settings: () => VoiceSettings;
		report: (message: string) => void;
		running: () => boolean;
		cancel: () => void;
	}) {
		this.#playback = deps.playback;
		this.#settings = deps.settings;
		this.#report = deps.report;
		this.#running = deps.running;
		this.#cancel = deps.cancel;
	}

	/** Plays the sample of the current voice; call from a user gesture (the playback context may start here). */
	sample(): void {
		const context = this.#playback.context();
		void context.resume();
		this.#cancel();
		const generation = ++this.#samples;
		void fetch("/voice/sample", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(this.#settings()),
		})
			.then(async (response) => {
				if (!response.ok) throw new Error(`HTTP ${response.status}`);
				const buffer = await context.decodeAudioData(await response.arrayBuffer());
				if (generation !== this.#samples || this.#playback.context() !== context) return;
				this.#playback.startPcmStream(buffer.sampleRate);
				this.#playback.pushAudioBuffer(buffer);
				void this.#playback.finishPcmStream();
			})
			.catch((error: unknown) => this.#report(`Sample failed: ${messageOf(error)}`));
	}

	/** Ends samples played without voice mode: closes the playback context. */
	endSamples(): void {
		if (this.#running()) return;
		this.#samples++;
		this.#playback.close();
	}
}
