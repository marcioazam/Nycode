// Voice mode in the browser, one voice room per conversation (p2's /voice/room, bridged to the speech service's
// /room). The microphone goes to the room: each finished utterance becomes this person's message in the conversation,
// and the others hear it. The owner's browser has the agent's new answers read aloud sentence by sentence (each with
// a stable ID, `<answer>-<index>`, so the owner's other tabs do not say it twice); the room synthesizes them once and
// everyone hears them. A tap on the orb while it speaks stops the speech (for the room when the owner taps, else for
// this browser); a message while the agent works stops that run first, and "stop" stops it without a message.
// Transcripts wait in order until the conversation accepted them (transcripts.ts), so a link that drops for a while
// loses none.
//
// The audio pipeline is pibot's (badlogic/pibot src/client at 2ef6b69), ported as a unit: its microphone constraints
// (applied again after getUserMedia), a microphone AudioContext of its own, the playback stream with its voice chain
// and reference tap (playback.ts), its input blocking (0 while speech starts, 500 ms after it ends or is cancelled), and
// its barge-in detector and state transitions (barge-in.ts). Only the backend is p2's: the conversation instead of
// pibot's server, and the room's speech instead of pibot's TTS frames.
//
// Barge-in is pibot's detector, while the agent's speech plays (policy.ts): the microphone is buffered, not streamed;
// sound the playback does not explain streams the speaker from a second before, while the agent goes on speaking.
// Only words interrupt (interruption.ts): once the room's interim (or final) transcript holds a real word, the speech
// is cut and the run stopped (outside chat mode), whether the agent spoke or only worked; a trigger the room never
// hears as words is dropped. A transcript without words is never sent.
//
// What happens is also logged to the server (POST /voice/log, batched): a phone's console is out of reach.

import type { ConversationView } from "@nycode/durable";
import { follow, type Watchable } from "@p2/app/v1";
import { pointerKind, pressVerb } from "@p2/app/v1/web";
import { isStopCommand } from "../speech/speech-text.ts";
import { PendingTranscripts, voiceMessage } from "../speech/transcripts.ts";
import { BargeInDetector, type BargeInPhase, Pcm16kResampler } from "./barge-in.ts";
import { VoiceMicrophone } from "./capture/microphone.ts";
import { Interruption } from "./interruption.ts";
import { describeContext, LevelLogger, logDevices } from "./logging/diagnostics.ts";
import { VoiceLogger } from "./logging/logger.ts";
import { SpeechPlayback } from "./playback.ts";
import { bargeInPhase } from "./policy.ts";
import {
	AGENT_AUDIO,
	HUMAN_AUDIO,
	HUMAN_RATE,
	parseRoomFrame,
	type RoomCommand,
	type RoomEvent,
	type RoomMember,
} from "./protocol.ts";
import { RoomSocket } from "./room/socket.ts";
import { recentAnswerTexts } from "./speech/answers.ts";
import { SpeechQueue } from "./speech/queue.ts";
import { AnswerReader } from "./speech/reader.ts";
import { VoiceSampler } from "./speech/sample.ts";
import type { VoiceChat, VoicePhase, VoiceRoom, VoiceSettings } from "./types.ts";

const targetSttSampleRate = 16000;
/** The room's largest microphone frame: 16000 bytes of PCM16. */
const MAX_MIC_SAMPLES = 8000;
/** How long `AudioContext.resume()` may take before the audio counts as blocked (it stays pending without a gesture). */
const RESUME_WAIT_MS = 1500;
/** How long the last transcript and a passing error stay visible. */
const HEARD_MS = 5000;
const ERROR_MS = 8000;

/** A function, so that TypeScript does not keep a state narrowed across an `await`. */
const isRunning = (context: AudioContext): boolean => context.state === "running";

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class VoiceEngine {
	phase: VoicePhase = "off";
	/** Loudness 0..1 of what is heard or said now, for the orb. */
	level = 0;
	error: string | undefined;
	/** The last transcript, for a few seconds after it arrived. */
	heard: string | undefined;
	/** The last error and when it happened (kept after `error` clears, for the settings sheet). */
	lastError: { message: string; at: number } | undefined;
	/** The browser holds the audio back (a suspended AudioContext): a tap on the orb calls `unblock()`. */
	audioBlocked = false;

	readonly #chat: () => VoiceChat | undefined;
	readonly #settings: () => VoiceSettings;
	readonly #onChange: () => void;
	readonly #room: VoiceRoom;
	readonly #producer: () => boolean;
	#running = false;
	readonly #roomSocket: RoomSocket;
	#wakeLock: WakeLockSentinel | undefined;
	/** The view subscribed to, and how to end the subscription. */
	#view: Watchable<ConversationView | null> | undefined;
	#unsubscribe: (() => void) | undefined;
	#heardTimer: ReturnType<typeof setTimeout> | undefined;
	#errorTimer: ReturnType<typeof setTimeout> | undefined;
	readonly #bargeInDetector = new BargeInDetector(targetSttSampleRate);
	readonly #resampler = new Pcm16kResampler();
	readonly #interruption = new Interruption({
		state: () => {
			const chat = this.#chat();
			return {
				busy: this.#busy,
				speaking: this.#speaking(),
				chatMode: chat?.chatMode ?? false,
				agentName: chat?.agentName,
				said: () => this.#recentAnswers(),
			};
		},
		cutSpeech: () => this.#muteCurrent("barge-in", true),
		stopRun: () => {
			const chat = this.#chat();
			if (chat) this.#transcripts.stopping(chat.stop());
		},
		dropStream: () => {
			this.#bargeInDetector.resetStreaming();
			this.#send({ type: "reset" });
			this.#update();
		},
		log: (message) => this.#log(message),
	});
	/** pibot's `ignoreMicUntil`. */
	#ignoreMicUntil = 0;
	#busy = false;
	#userSpeaking = false;
	/** The room's people, and who of them is talking now. */
	readonly #members = new Map<string, RoomMember>();
	readonly #talking = new Set<string>();
	#me: string | undefined;
	/** The microphone is muted (each start begins unmuted). */
	#muted = false;
	/** This person's pause before an utterance ends (seconds), sent to the room. */
	#pause: number | undefined;
	readonly #playback = new SpeechPlayback({
		log: (message) => this.#log(message),
		setMicInputBlockedUntil: (time) => {
			this.#ignoreMicUntil = time;
		},
		onSpeakingChange: () => this.#update(),
		onPlaybackAudio: (samples, sampleRate) => this.#bargeInDetector.handlePlaybackAudio(samples, sampleRate),
		onLevel: (level) => {
			this.level = level;
		},
		onStalled: (context) => {
			this.#log(`speech stalled: ${this.#describe(context)}`);
			if (this.#running) this.#blockAudio();
		},
		onContextState: (context) => {
			this.#log(`playback context ${this.#describe(context)}`);
			if (this.#running && context.state === "running" && this.audioBlocked) {
				this.audioBlocked = false;
				this.#clearError();
				this.#update();
			}
		},
	});
	readonly #transcripts = new PendingTranscripts({
		target: () => this.#chat(),
		busy: () => this.#busy,
		log: (message) => this.#log(message),
		onError: (message) => this.#report(message),
		onChange: () => this.#update(),
	});
	readonly #onDevices = (): void => {
		void this.#logDevices();
		this.#mic.followOutput();
	};
	readonly #logger = new VoiceLogger();
	readonly #mic = new VoiceMicrophone({
		log: (message) => this.#log(message),
		onSamples: (input, sampleRate) => this.#microphone(input, sampleRate),
		onStateChange: (context) => {
			this.#log(`mic context ${this.#describe(context)}`);
			this.#checkContext(context);
		},
		describe: (context) => this.#describe(context),
	});
	readonly #queue = new SpeechQueue({
		playback: this.#playback,
		send: (command) => this.#send(command),
		socketOpen: () => this.#roomSocket.open,
		producer: () => this.#producer(),
		log: (message) => this.#log(message),
		update: () => this.#update(),
		settle: () => this.#endStreamWhenDone(),
	});
	readonly #reader = new AnswerReader({
		queue: this.#queue,
		producer: () => this.#producer(),
		speaking: () => this.#speaking(),
		log: (message) => this.#log(message),
	});
	readonly #levelLogger = new LevelLogger();
	readonly #sampler = new VoiceSampler({
		playback: this.#playback,
		settings: () => this.#settings(),
		report: (message) => this.#report(message),
		running: () => this.#running,
		cancel: () => this.#queue.cancelSpeech("sample", false, false),
	});

	/**
	 * `chat` is asked for the conversation's current reference each time (it is replaced after a server restart).
	 * `producer`: this browser has the answers read aloud and sets the room's voice (the owner's); everyone else only
	 * hears them.
	 */
	constructor(
		room: VoiceRoom,
		chat: () => VoiceChat | undefined,
		settings: () => VoiceSettings,
		onChange: () => void,
		producer: () => boolean,
	) {
		this.#room = room;
		this.#chat = chat;
		this.#settings = settings;
		this.#onChange = onChange;
		this.#producer = producer;
		this.#roomSocket = new RoomSocket({
			room,
			running: () => this.#running,
			onOpen: () => {
				this.#log("room socket open");
				this.#update();
			},
			onAudio: (frame) => this.#onAudio(frame),
			onEvent: (event) => this.#onEvent(event),
			onClose: (code, reason) => {
				this.#log(`socket closed: ${code} ${reason}`);
				this.#userSpeaking = false;
				this.#forgetUtterances();
				this.#bargeInDetector.resetStreaming();
				this.#talking.clear();
				// What the room was saying ends with it (a new socket gets the current utterance in its welcome).
				this.#queue.cancelSpeech("room disconnected", false, false);
				const suffix = code && code !== 1000 && code !== 1005 ? ` (${code})` : "";
				this.#report(`Speech service disconnected${suffix}; reconnecting`, true);
			},
			onError: () => this.#log("socket error"),
		});
	}

	/** The people of the room talking now (not this one), by name. */
	get talking(): string[] {
		return [...this.#talking].map((id) => this.#members.get(id)?.name ?? id);
	}

	/** This person's "Pause before sending" (seconds of silence that end an utterance): the room is told. */
	setPause(seconds: number): void {
		this.#pause = seconds;
		this.#sendPause();
	}

	#sendPause(): void {
		if (this.#pause !== undefined) this.#send({ type: "vad", silence: this.#pause });
	}

	/** The room's voice changed (the owner's choice): the room is told. */
	voiceChanged(): void {
		if (this.#producer()) this.#sendConfig();
	}

	get running(): boolean {
		return this.#running;
	}

	/** The microphone is muted: this person stays in the room and hears it, but sends nothing. */
	get muted(): boolean {
		return this.#muted;
	}

	/**
	 * Mutes or unmutes the microphone (voice mode stays on). Muting tells the room to drop what it heard of an
	 * unfinished utterance.
	 */
	setMuted(muted: boolean): void {
		if (muted === this.#muted) return;
		this.#muted = muted;
		this.#log(muted ? "microphone muted" : "microphone unmuted");
		if (muted) {
			this.#send({ type: "reset" });
			this.#bargeInDetector.resetStreaming();
			this.#forgetUtterances();
			this.#userSpeaking = false;
		}
		this.#update();
	}

	/** Transcripts held back until the conversation is reachable again. */
	get waiting(): number {
		return this.#transcripts.waiting;
	}

	/** Starts listening; call from a user gesture (microphone permission, audio playback). Returns whether startup succeeded. */
	async start(): Promise<boolean> {
		if (this.#running) return true;
		this.#running = true;
		this.error = undefined;
		this.audioBlocked = false;
		this.#muted = false;
		this.#set("connecting");
		this.#reader.reset();
		const view = this.#currentView();
		if (view) this.#reader.prime(view, "at start");
		this.#log(`start: view ${view ? "present" : "absent"}`);
		this.#logger.install();
		try {
			if (!(await this.#mic.open(() => !this.#running))) {
				this.#release();
				return false;
			}
			// Where the sound goes (labels are readable once the microphone is allowed), now and on every change.
			void this.#logDevices();
			this.#mic.followOutput();
			navigator.mediaDevices.addEventListener("devicechange", this.#onDevices);
			this.#wakeLock = await navigator.wakeLock?.request("screen").catch(() => undefined);
		} catch (error) {
			this.#fail(messageOf(error));
			return false;
		}
		if (!this.#running) return false;
		this.rebind();
		this.#roomSocket.connect();
		this.#checkContext(this.#mic.context);
		return true;
	}

	stop(): void {
		if (!this.#running) {
			if (this.phase === "error" || this.error) {
				this.error = undefined;
				this.#set("off");
			}
			return;
		}
		this.#log("stop");
		this.#running = false;
		this.#transcripts.clear();
		this.#release();
		this.error = undefined;
		this.audioBlocked = false;
		this.#set("off");
		this.#flush();
	}

	/** Follows the conversation's current reference: call when it changes. */
	rebind(): void {
		if (!this.#running) return;
		// What waits goes through the new reference.
		if (this.#transcripts.size > 0) void this.#transcripts.flush();
		const view = this.#chat()?.view;
		if (view === this.#view) return;
		this.#unsubscribe?.();
		this.#unsubscribe = undefined;
		this.#view = view;
		this.#busy = false;
		this.#log(view ? "conversation attached" : "conversation detached");
		try {
			if (view) this.#unsubscribe = follow(view, (value) => this.#onView(value));
		} catch (error) {
			this.#view = undefined;
			this.#report(`Conversation unavailable: ${messageOf(error)}`);
		}
		this.#update();
	}

	/** Whether an answer is being read (asked for or playing): a tap on the orb then calls `interrupt()`. */
	get reading(): boolean {
		return this.#running && this.#speaking();
	}

	/** Stops reading the answers known so far; voice mode stays on, and the agent keeps working. */
	interrupt(): void {
		if (!this.#speaking()) return;
		this.#log("tapped: speech stopped");
		this.#muteCurrent("tap");
		this.#update();
	}

	/** Resumes blocked audio; call from a user gesture (a tap on the orb). */
	unblock(): void {
		this.#log("unblock tapped");
		for (const context of [this.#playback.existingContext, this.#mic.context])
			void context
				?.resume()
				.catch(() => {})
				.then(() => this.#checkContext(context));
	}

	/**
	 * Plays the settings sheet's sample of the current voice in this browser only (POST /voice/sample, not the room,
	 * which everyone hears), cutting what this browser plays now.
	 */
	sample(): void {
		// In the tap: the playback context may start here.
		this.#sampler.sample();
	}

	/** Ends samples played without voice mode: closes the playback context. */
	endSamples(): void {
		this.#sampler.endSamples();
	}

	#release(): void {
		this.#roomSocket.close();
		clearTimeout(this.#heardTimer);
		clearTimeout(this.#errorTimer);
		this.#unsubscribe?.();
		this.#unsubscribe = undefined;
		this.#view = undefined;
		this.#queue.cancelSpeech("voice mode off");
		this.#playback.close();
		this.#mic.close();
		void this.#wakeLock?.release().catch(() => {});
		this.#wakeLock = undefined;
		this.#reader.reset();
		this.#queue.clear();
		this.#members.clear();
		this.#talking.clear();
		this.#userSpeaking = false;
		this.#busy = false;
		this.#bargeInDetector.resetStreaming();
		this.#interruption.reset();
		this.#resampler.reset();
		this.heard = undefined;
		this.level = 0;
		this.#logger.uninstall();
		navigator.mediaDevices?.removeEventListener("devicechange", this.#onDevices);
	}

	#fail(message: string): void {
		console.error(`[voice] ${message}`);
		this.#log(`failed: ${message}`);
		this.#flush();
		this.#running = false;
		this.#release();
		this.error = message;
		this.lastError = { message, at: Date.now() };
		this.#set("error");
	}

	/** Shows `message` (for a few seconds unless `sticky`) and logs it. */
	#report(message: string, sticky = false): void {
		console.error(`[voice] ${message}`);
		this.#log(`error: ${message}`);
		this.#flush();
		this.error = message;
		this.lastError = { message, at: Date.now() };
		clearTimeout(this.#errorTimer);
		if (!sticky)
			this.#errorTimer = setTimeout(() => {
				if (this.error !== message) return;
				this.error = undefined;
				this.#update();
			}, ERROR_MS);
		this.#update();
	}

	#clearError(): void {
		if (this.audioBlocked) return;
		clearTimeout(this.#errorTimer);
		this.error = undefined;
	}

	/** A context that does not run is resumed if it can be; else the audio counts as blocked. */
	#checkContext(context: AudioContext | undefined): void {
		if (!context || !this.#running) return;
		if (isRunning(context)) {
			if (!this.audioBlocked) return;
			const playback = this.#playback.existingContext;
			const microphone = this.#mic.context;
			if (microphone && !isRunning(microphone)) return;
			if (playback && !isRunning(playback)) return;
			this.audioBlocked = false;
			this.#clearError();
			this.#update();
			return;
		}
		void this.#resume(context).then((running) => {
			if (!running && this.#running) this.#blockAudio();
		});
	}

	/** Whether `context` runs, resuming it if it can (without a gesture `resume()` may stay pending). */
	async #resume(context: AudioContext): Promise<boolean> {
		if (isRunning(context)) return true;
		const started = performance.now();
		let timer: ReturnType<typeof setTimeout> | undefined;
		await Promise.race([
			context.resume().catch(() => {}),
			new Promise<void>((resolve) => {
				timer = setTimeout(resolve, RESUME_WAIT_MS);
			}),
		]);
		clearTimeout(timer);
		this.#log(`resume: ${context.state} after ${Math.round(performance.now() - started)} ms`);
		return isRunning(context);
	}

	/** Audio cannot play (or the microphone not run): what is queued is dropped rather than waited for. */
	#blockAudio(): void {
		this.#log("audio blocked");
		this.#queue.cancelSpeech("audio blocked");
		this.audioBlocked = true;
		this.#report(`Audio is blocked: ${pressVerb(pointerKind())} the orb`, true);
	}

	/** Sends `command` to the room (dropped while it is not connected). */
	#send(command: RoomCommand): void {
		this.#roomSocket.send(command);
	}

	/** The owner's voice for the room. */
	#sendConfig(): void {
		const { engine, voice, speed, language } = this.#settings();
		this.#send({
			type: "config",
			...(engine ? { engine } : {}),
			...(voice ? { voice } : {}),
			speed,
			...(language ? { language } : {}),
		});
	}

	/** A binary room frame: the agent's speech, or someone's microphone. */
	#onAudio(frame: Uint8Array): void {
		const audio = parseRoomFrame(frame);
		if (!audio) return;
		if (audio.kind === HUMAN_AUDIO) this.#playback.pushHumanAudio(audio.id, audio.pcm, HUMAN_RATE);
		else if (audio.kind === AGENT_AUDIO) this.#queue.audio(audio.id, audio.pcm);
	}

	#onEvent(event: RoomEvent): void {
		if (event.type === "welcome") {
			this.#log(`welcome: room ${event.room} as ${event.you.id}, ${event.members.length} members`);
			this.#clearError();
			this.#me = event.you.id;
			this.#members.clear();
			for (const member of event.members) this.#members.set(member.id, member);
			this.#sendPause();
			if (this.#producer()) this.#sendConfig();
			// Joined mid-utterance: its remaining audio follows.
			if (event.current) this.#queue.speechStart(event.current.id, event.current.sampleRate);
		} else if (event.type === "member_joined" || event.type === "member_updated")
			this.#members.set(event.member.id, event.member);
		else if (event.type === "member_left") {
			this.#members.delete(event.member.id);
			this.#talking.delete(event.member.id);
		} else if (event.type === "config") this.#log(`room voice ${event.engine}/${event.voice} ${event.speed}`);
		else if (event.type === "vad") this.#log(`pause before sending: ${event.silence} s`);
		else if (event.type === "speak_ack") {
			if (event.duplicate) this.#log(`sentence ${event.id}: already said (another tab)`);
		} else if (event.type === "tts_start") this.#queue.speechStart(event.id, event.sampleRate);
		else if (event.type === "tts_done") this.#queue.speechEnd(event.id, event.cancelled ? "cancelled" : "done");
		else if (event.type === "tts_error") {
			this.#report(`Speech failed: ${event.message}`);
			this.#queue.speechEnd(event.id, "failed");
		} else if (event.type === "talking") {
			if (event.participant === this.#me) return;
			if (event.on) this.#talking.add(event.participant);
			else this.#talking.delete(event.participant);
		} else if (event.type === "speech_start") {
			this.#log(`speech_start${this.#speaking() ? " (while speaking)" : ""}`);
			this.#userSpeaking = true;
			this.#interruption.speechStart();
		} else if (event.type === "speech_end") {
			// The next utterance may start before this one's final arrives: speaking follows the VAD, not the finals.
			this.#log("speech_end");
			this.#userSpeaking = false;
		} else if (event.type === "interim") {
			this.#log(`interim: ${event.text.length} chars, decoded in ${event.ms} ms`);
			this.#interruption.interim(event.text);
		} else if (event.type === "error") {
			if (event.id !== undefined) this.#queue.speechEnd(event.id, "failed");
			// Frames over the room's rate are dropped there; worth a log line, not an alarm.
			if (event.code === "mic_rate") this.#log(`room: ${event.message}`);
			else this.#report(event.message);
		} else if (event.type === "final") {
			const text = event.text.trim();
			this.#log(`final: ${text.length} chars, decoded in ${event.ms} ms`);
			// Words, or nothing: noise and the agent's own speech heard back are never sent; a final the next utterance
			// already follows waits for it (interruption.ts).
			const message = this.#interruption.final(text);
			if (message.text) this.#deliver(message.text, message.stopped);
		}
		this.#update();
	}

	/** Forgets the utterances in progress; what was held of them is still this person's message. */
	#forgetUtterances(): void {
		const held = this.#interruption.reset();
		if (held.text) this.#deliver(held.text, held.stopped);
	}

	/** A final transcript with words: a stop command, or this person's message. */
	#deliver(text: string, stopped: boolean): void {
		this.#hear(text);
		// "Stop" whose interim already stopped the agent is still a stop, not a message.
		if (isStopCommand(text) && (stopped || this.#busy || this.#speaking())) {
			this.#log("stop command: stopping");
			this.#muteCurrent("stop command");
			void this.#chat()
				?.stop()
				.then(({ restored }) =>
					this.#log(restored.length > 0 ? `stopped; ${restored.length} queued message(s) withdrawn` : "stopped"),
				)
				.catch((error: unknown) => this.#report(`Stop failed: ${messageOf(error)}`));
			return;
		}
		const chat = this.#chat();
		const message = voiceMessage(text, chat?.chatMode ?? false, chat?.agentName);
		// What Nycode was saying is superseded by a message for Nycode (in chat mode, people talking with each other leave Nycode
		// be).
		if (message.interrupts) this.#muteCurrent("new message");
		// Talking to Nycode interrupts, as in a conversation: a busy run is stopped before the first such message (unless
		// its words stopped it already), so it is answered now. Work handed to a doer subagent keeps going.
		this.#transcripts.push(message.text, message.interrupts && !stopped);
	}

	#hear(text: string): void {
		this.heard = text;
		clearTimeout(this.#heardTimer);
		this.#heardTimer = setTimeout(() => {
			this.heard = undefined;
			this.#update();
		}, HEARD_MS);
	}

	/** The phase as pibot's detector knows it (its robot phases). */
	#bargeInPhase(): BargeInPhase {
		return bargeInPhase({
			hearing: this.#userSpeaking || this.#bargeInDetector.isStreaming(),
			playing: this.#playback.speaking,
		});
	}

	/** pibot's sendMicAudio. */
	#microphone(input: Float32Array, sampleRate: number): void {
		// Muted: nothing is sent, and the barge-in detector neither buffers nor listens.
		if (this.#muted) {
			if (!this.#playback.speaking) this.level = 0;
			return;
		}
		if (!this.#playback.speaking) {
			let sum = 0;
			for (const sample of input) sum += sample * sample;
			this.level = Math.min(1, Math.sqrt(sum / input.length) * 8);
		}
		if (!this.#running || !this.#roomSocket.open) return;
		const pcm = this.#resampler.push(input, sampleRate);
		this.#interruption.tick();
		const phase = this.#bargeInPhase();
		const barge = this.#bargeInDetector.observeMic(input, sampleRate, pcm, phase, this.#playback.speaking);
		this.#logLevels();
		if (barge.triggered) {
			const metrics = barge.metrics
				? ` rms=${barge.metrics.micRms.toFixed(4)} floor=${this.#bargeInDetector.floor.toFixed(4)} residual=${barge.metrics.residualRatio.toFixed(3)}`
				: "";
			this.#log(`barge-in during ${phase}: metrics${metrics}`);
			this.#startBargeInStream(barge.preroll ?? new Int16Array());
			return;
		}
		if (
			this.#bargeInDetector.isStreaming() ||
			(Date.now() >= this.#ignoreMicUntil && this.#bargeInDetector.shouldStreamMicNormally(phase))
		)
			this.#roomSocket.sendBinary(pcm);
	}

	/**
	 * pibot's startBargeInStream, except that nothing stops yet: the speaker streams from a second before while the
	 * agent goes on speaking, and only words the room hears interrupt (interruption.ts).
	 */
	#startBargeInStream(preroll: Int16Array): void {
		this.#interruption.trigger();
		this.#ignoreMicUntil = 0;
		// The room takes microphone frames of at most 16000 bytes: the second of preroll goes in parts.
		for (let at = 0; at < preroll.length; at += MAX_MIC_SAMPLES)
			this.#roomSocket.sendBinary(preroll.slice(at, Math.min(preroll.length, at + MAX_MIC_SAMPLES)));
		this.#log("barge-in candidate: forwarded mic preroll");
		this.#update();
	}

	/** The text of the latest answers, which the agent may be saying now (to tell its echo from the speaker). */
	#recentAnswers(): string[] {
		const view = this.#currentView();
		return view ? recentAnswerTexts(view) : [];
	}

	#onView(view: ConversationView | null): void {
		if (!view) return;
		const live = view.docs["nycode.live"] as { run?: unknown } | undefined;
		this.#busy = Boolean(live?.run);
		// Only answers that start after voice mode did are read, and only by the owner's browser (the room says them).
		if (!this.#reader.primed) this.#reader.prime(view, "on the first view");
		if (!this.#producer()) {
			this.#update();
			return;
		}
		this.#reader.read(view);
		this.#endStreamWhenDone();
		this.#update();
	}

	#currentView(): ConversationView | null {
		try {
			return this.#chat()?.view.value ?? null;
		} catch {
			// The reference is not live.
			return null;
		}
	}

	/** Stops reading, and never reads the rest of the answers known so far. */
	#muteCurrent(reason: string, bargeIn = false): void {
		let view: ConversationView | null = null;
		try {
			view = this.#view?.value ?? null;
		} catch {
			// The reference ended; its answers are skipped once it is back (they are known by then).
		}
		this.#reader.mute(reason, bargeIn, view);
	}

	#speaking(): boolean {
		return this.#playback.speaking || this.#queue.pending();
	}

	/** Nothing more to say for now (no utterance pending, no answer still streaming): the stream ends as it plays out. */
	#endStreamWhenDone(): void {
		if (this.#queue.pending() || this.#reader.readingAnswer || !this.#playback.speaking) return;
		void this.#playback.finishPcmStream();
	}

	#logLevels(): void {
		this.#levelLogger.logLevels(this.#bargeInDetector, this.#mic.echoCancellation, (message) => this.#log(message));
	}

	/** The audio devices by label (never their IDs), and the output the playback context uses where the browser says. */
	async #logDevices(): Promise<void> {
		await logDevices(this.#playback.existingContext, (message) => this.#log(message));
	}

	#describe(context: AudioContext): string {
		return describeContext(context);
	}

	/** A diagnostic event for the server's log (the logger batches them to the server). */
	#log(message: string): void {
		this.#logger.log(message);
	}

	#flush(): void {
		this.#logger.flush();
	}

	#update(): void {
		if (!this.#running) return;
		const phase: VoicePhase = !this.#roomSocket.open
			? "connecting"
			: this.#playback.speaking
				? "speaking"
				: this.#userSpeaking
					? "hearing"
					: this.#queue.expecting()
						? "preparing"
						: this.#talking.size > 0
							? "talking"
							: this.#busy
								? "thinking"
								: "listening";
		// pibot: the detector's barge-in stream ends when the phase leaves "hearing".
		// A barge-in candidate streams while the agent speaks, until words confirm it or it is dropped.
		if (phase !== "hearing" && !this.#userSpeaking && !this.#interruption.pending)
			this.#bargeInDetector.resetStreaming();
		this.#set(phase);
	}

	#set(phase: VoicePhase): void {
		this.phase = phase;
		this.#onChange();
	}
}
