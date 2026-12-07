// Which answers are read aloud: only answers that start after voice mode did (the baseline is what was there when
// it started), never finished ones or those talked over (`#skip`), and only by the owner's browser (the room says
// them). Each answer's text feeds a SpeechChunker as it streams; the chunker's sentences go to the room's speech
// queue under the answer's key.

import type { ConversationView } from "@nycode/durable";
import { SpeechChunker } from "../../speech/speech-text.ts";
import { type Baseline, baselineOf, remember, responses } from "./answers.ts";
import type { SpeechQueue } from "./queue.ts";

export class AnswerReader {
	readonly #queue: SpeechQueue;
	readonly #producer: () => boolean;
	readonly #speaking: () => boolean;
	readonly #log: (message: string) => void;
	/** Answers never to read: those present when voice mode started, finished ones, and those talked over. */
	readonly #skip = new Set<string>();
	readonly #chunkers = new Map<string, SpeechChunker>();
	/** Taken from the view when voice mode starts, or from its first view when it had none then. */
	#baseline: Baseline | undefined;

	constructor(deps: {
		queue: SpeechQueue;
		producer: () => boolean;
		/** An answer is being read or speech is otherwise in progress (for the mute log line). */
		speaking: () => boolean;
		log: (message: string) => void;
	}) {
		this.#queue = deps.queue;
		this.#producer = deps.producer;
		this.#speaking = deps.speaking;
		this.#log = deps.log;
	}

	/** An answer is still streaming (its chunker is open): more speech may follow. */
	get readingAnswer(): boolean {
		return this.#chunkers.size > 0;
	}

	get primed(): boolean {
		return this.#baseline !== undefined;
	}

	/** Voice mode starts or ends: nothing read so far carries over. */
	reset(): void {
		this.#skip.clear();
		this.#chunkers.clear();
		this.#baseline = undefined;
	}

	prime(view: ConversationView, when: string): void {
		const baseline = baselineOf(view);
		this.#baseline = baseline;
		const old = responses(view).length;
		this.#log(
			`primed ${when}: ${old} answers present, up to entry ${baseline.entry}${baseline.live ? `, streaming ${baseline.live}` : ""}`,
		);
	}

	/** The answers of a view (the owner's browser only): new sentences are queued, done answers never read again. */
	read(view: ConversationView): void {
		const baseline = this.#baseline;
		for (const answer of responses(view)) {
			if (this.#skip.has(answer.key)) continue;
			if (
				baseline &&
				(answer.key === baseline.live || (answer.entry !== undefined && answer.entry <= baseline.entry))
			) {
				remember(this.#skip, answer.key);
				continue;
			}
			let chunker = this.#chunkers.get(answer.key);
			if (!chunker) {
				chunker = new SpeechChunker();
				this.#chunkers.set(answer.key, chunker);
				this.#log(`answer ${answer.key}: new${answer.entry === undefined ? "" : ` (entry ${answer.entry})`}`);
			}
			const sentences = chunker.push(answer.text, answer.done || answer.closed);
			if (this.#producer()) for (const sentence of sentences) this.#queue.enqueue(answer.key, sentence);
			if (sentences.length > 0 || answer.done)
				this.#log(`answer ${answer.key}: ${sentences.length} sentences queued${answer.done ? ", done" : ""}`);
			if (answer.done) {
				this.#chunkers.delete(answer.key);
				this.#queue.forgetSentences(answer.key);
				remember(this.#skip, answer.key);
			}
		}
	}

	/** Stops reading, and never reads the rest of the answers known so far. */
	mute(reason: string, bargeIn: boolean, view: ConversationView | null): void {
		if (this.#speaking() || this.#chunkers.size > 0)
			this.#log(`muted (${reason}): ${[...this.#chunkers.keys()].join(", ") || "the queue"}`);
		for (const key of this.#chunkers.keys()) {
			remember(this.#skip, key);
			this.#queue.silenceAnswer(key);
		}
		this.#chunkers.clear();
		for (const answer of view ? responses(view) : []) {
			remember(this.#skip, answer.key);
			this.#queue.silenceAnswer(answer.key);
		}
		// What plays now, too (a guest may not know its answer yet).
		this.#queue.silenceOutstanding();
		this.#queue.cancelSpeech(reason, bargeIn);
	}
}
