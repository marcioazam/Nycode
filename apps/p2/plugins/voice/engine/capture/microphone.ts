// The microphone capture: pibot's constraints applied again after getUserMedia, a microphone AudioContext of its
// own feeding the samples callback, and the echo canceller — a property of the capture, which Chrome does not
// change on a running track — following the output device: when the output changes between headphones and
// speakers the microphone is reopened, one reopen after another, the new stream feeding the same processor while
// the old one stops once replaced.

import { echoCancellationFor } from "../policy.ts";

type ExtendedMicAudioConstraints = MediaTrackConstraints & { latency?: ConstrainDouble };
/** pibot's microphone constraints; the echo canceller off for headphones (`echoCancellationFor`). */
const micAudioConstraints = (echoCancellation: boolean): ExtendedMicAudioConstraints => ({
	echoCancellation: { ideal: echoCancellation },
	noiseSuppression: { ideal: false },
	autoGainControl: { ideal: false },
	channelCount: { ideal: 1 },
	sampleRate: { ideal: 48000 },
	latency: { ideal: 0.02 },
});

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class VoiceMicrophone {
	readonly #log: (message: string) => void;
	readonly #onSamples: (input: Float32Array, sampleRate: number) => void;
	readonly #onStateChange: (context: AudioContext) => void;
	readonly #describe: (context: AudioContext) => string;
	#stream: MediaStream | undefined;
	#context: AudioContext | undefined;
	#source: MediaStreamAudioSourceNode | undefined;
	#processor: ScriptProcessorNode | undefined;
	/** Whether the microphone runs with the browser's echo canceller (off while the output is headphones). */
	#echoCancellation = true;
	/** The microphone being reopened for another output, so device changes reopen it one after another. */
	#reopening: Promise<void> = Promise.resolve();

	constructor(deps: {
		log: (message: string) => void;
		onSamples: (input: Float32Array, sampleRate: number) => void;
		/** The microphone context changed state; a suspended context stops the microphone (its processor no longer runs). */
		onStateChange: (context: AudioContext) => void;
		describe: (context: AudioContext) => string;
	}) {
		this.#log = deps.log;
		this.#onSamples = deps.onSamples;
		this.#onStateChange = deps.onStateChange;
		this.#describe = deps.describe;
	}

	get context(): AudioContext | undefined {
		return this.#context;
	}

	get echoCancellation(): boolean {
		return this.#echoCancellation;
	}

	/**
	 * Opens the microphone with pibot's constraints and the echo canceller on, and wires it to the samples callback.
	 * `cancelled` (voice mode stopped while the permission was asked) ends it before the context is made: false.
	 */
	async open(cancelled: () => boolean): Promise<boolean> {
		// pibot's startRecognition, with the echo canceller; headphones turn it off right after (`followOutput`).
		this.#echoCancellation = true;
		const stream = await this.#openStream(true);
		if (cancelled()) {
			for (const track of stream.getTracks()) track.stop();
			return false;
		}
		const context = new AudioContext();
		this.#stream = stream;
		this.#context = context;
		this.#source = context.createMediaStreamSource(stream);
		const processor = context.createScriptProcessor(1024, 1, 1);
		processor.onaudioprocess = (event) => {
			const input = event.inputBuffer.getChannelData(0);
			this.#onSamples(input, event.inputBuffer.sampleRate);
		};
		this.#source.connect(processor);
		processor.connect(context.destination);
		this.#processor = processor;
		this.#log(`local STT started: browserRate=${context.sampleRate} ${this.#describe(context)}`);
		context.onstatechange = () => this.#onStateChange(context);
		return true;
	}

	/** Stops the tracks and closes the context; a reopen in flight drops its stream when it lands. */
	close(): void {
		this.#processor?.disconnect();
		this.#processor = undefined;
		this.#source?.disconnect();
		this.#source = undefined;
		for (const track of this.#stream?.getTracks() ?? []) track.stop();
		this.#stream = undefined;
		if (this.#context) this.#context.onstatechange = null;
		void this.#context?.close().catch(() => {});
		this.#context = undefined;
	}

	/**
	 * Reopens the microphone when the output changed between headphones and speakers: the echo canceller is a property
	 * of the capture, which Chrome does not change on a running track. The new stream feeds the same processor; the
	 * old one stops once it is replaced.
	 */
	followOutput(): void {
		this.#reopening = this.#reopening.then(async () => {
			const wanted = await this.#echoCancellationWanted();
			const context = this.#context;
			const processor = this.#processor;
			if (!context || !processor || wanted === this.#echoCancellation) return;
			this.#log(
				`output ${wanted ? "is a speaker" : "is headphones"}: microphone echo cancellation ${wanted ? "on" : "off"}`,
			);
			let stream: MediaStream;
			try {
				stream = await this.#openStream(wanted);
			} catch (error) {
				this.#log(`microphone reopen failed: ${messageOf(error)}`);
				return;
			}
			if (this.#context !== context || this.#processor !== processor) {
				for (const track of stream.getTracks()) track.stop();
				return;
			}
			const source = context.createMediaStreamSource(stream);
			source.connect(processor);
			this.#source?.disconnect();
			for (const track of this.#stream?.getTracks() ?? []) track.stop();
			this.#source = source;
			this.#stream = stream;
			this.#echoCancellation = wanted;
		});
	}

	/** The microphone with pibot's constraints and the echo canceller as given; its settings go to the log. */
	async #openStream(echoCancellation: boolean): Promise<MediaStream> {
		const constraints = micAudioConstraints(echoCancellation);
		const stream = await navigator.mediaDevices.getUserMedia({ audio: constraints, video: false });
		const [audioTrack] = stream.getAudioTracks();
		await audioTrack?.applyConstraints(constraints).catch((error: unknown) => {
			this.#log(`mic constraint apply failed: ${messageOf(error)}`);
		});
		const settings = audioTrack?.getSettings();
		if (settings) this.#log(`mic settings: ${JSON.stringify(settings)}`);
		return stream;
	}

	/** Whether the default output wants the echo canceller (see `echoCancellationFor`); on when it cannot tell. */
	async #echoCancellationWanted(): Promise<boolean> {
		try {
			return echoCancellationFor(await navigator.mediaDevices.enumerateDevices());
		} catch {
			return true;
		}
	}
}
