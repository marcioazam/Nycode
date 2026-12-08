// Diagnostics for the voice log: the microphone's levels (whether the echo canceller swallows the speaker, or the
// microphone is too quiet) and the audio devices by label. Rates are limited: about once a second while the agent's
// speech plays or someone is louder than the floor, every ten seconds otherwise.

import type { BargeInDetector } from "../barge-in.ts";

/** How often the microphone's levels go to the voice log: while the agent's speech plays, and while someone speaks. */
const LEVELS_MS = 1000;
/** How often while nothing louder than the floor is heard and nothing plays. */
const QUIET_LEVELS_MS = 10_000;

export function describeContext(context: AudioContext): string {
	const latency = (seconds: number | undefined) => (seconds === undefined ? "?" : Math.round(seconds * 1000));
	return `${context.state} ${context.sampleRate} Hz, latency ${latency(context.baseLatency)}+${latency(context.outputLatency)} ms`;
}

/** The microphone's levels for the voice log, rate-limited. */
export class LevelLogger {
	/** When the microphone's levels were last taken, and last logged while quiet. */
	#levelsTaken = 0;
	#quietLogged = 0;

	/**
	 * The microphone's levels for the voice log, about once a second while the agent's speech plays or someone is louder
	 * than the floor (every ten seconds otherwise): raw RMS before any threshold, the floor and the level required, the
	 * residual ratio. Telling the speaker's level with and without the agent's speech apart shows whether the echo
	 * canceller swallows them, or the microphone is too quiet.
	 */
	logLevels(detector: BargeInDetector, echoCancellation: boolean, log: (message: string) => void): void {
		const now = Date.now();
		if (now - this.#levelsTaken < LEVELS_MS) return;
		this.#levelsTaken = now;
		const digits = (value: number) => value.toFixed(4);
		for (const levels of detector.takeLevels()) {
			const loud = levels.peakRms >= 2 * levels.floor;
			if (!levels.playing && !loud && now - this.#quietLogged < QUIET_LEVELS_MS) continue;
			if (!levels.playing) this.#quietLogged = now;
			const residual =
				levels.maxResidual === undefined
					? ""
					: `, residual at peak ${levels.residualAtPeak?.toFixed(2) ?? "?"} max ${levels.maxResidual.toFixed(2)}`;
			log(
				`mic levels ${levels.playing ? "while the agent speaks" : "while listening"} (echo cancellation ${echoCancellation ? "on" : "off"}): ${levels.frames} frames, rms peak ${digits(levels.peakRms)} mean ${digits(levels.meanRms)}, floor ${digits(levels.floor)}, level ${digits(levels.level)}, peak/floor ${(levels.peakRms / Math.max(levels.floor, 1e-6)).toFixed(1)}${residual}, ${levels.candidates} over both`,
			);
		}
	}
}

/** The audio devices by label (never their IDs), and the output the playback context uses where the browser says. */
export async function logDevices(
	playbackContext: AudioContext | undefined,
	log: (message: string) => void,
): Promise<void> {
	const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
	try {
		const devices = await navigator.mediaDevices.enumerateDevices();
		const labels = (kind: MediaDeviceKind) =>
			devices
				.filter((device) => device.kind === kind)
				.map((device) => device.label || "(no label)")
				.join(" | ") || "none listed";
		const context = playbackContext as (AudioContext & { sinkId?: unknown }) | undefined;
		const sink = !context
			? "no playback context yet"
			: !("sinkId" in context)
				? "sinkId not exposed"
				: context.sinkId === ""
					? "sinkId default"
					: typeof context.sinkId === "string"
						? "sinkId chosen device"
						: "sinkId none";
		log(`devices: outputs ${labels("audiooutput")}; inputs ${labels("audioinput")}; ${sink}`);
	} catch (error) {
		log(`devices unknown: ${messageOf(error)}`);
	}
}
