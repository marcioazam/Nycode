// The conversation's voice against the speech service's offer: which engine, voice and language a choice means when
// the service no longer offers part of it (its defaults fill in), and how the Voice sheet lists them.

import type { TtsEngine, Voices as VoiceConfig } from "../engine/protocol.ts";
import type { VoiceSettings } from "../engine/types.ts";

/**
 * The engine, voice and language in use: the given ones while the service offers them, else its default (an engine
 * kept, but a voice or language it does not have, falls back to that engine's default or first; switching to an engine
 * with one language, Pocket's English, resets the language).
 */
export function resolveVoice(
	config: VoiceConfig | undefined,
	settings: VoiceSettings,
): { engine: TtsEngine | undefined; voice: string; language: string | undefined } {
	if (!config) return { engine: undefined, voice: settings.voice, language: settings.language };
	const engine =
		config.engines.find((candidate) => candidate.id === settings.engine) ??
		config.engines.find((candidate) => candidate.id === config.default.engine) ??
		config.engines[0];
	const has = (id: string) => engine?.voices.some((voice) => voice.id === id) ?? false;
	const voice = has(settings.voice)
		? settings.voice
		: engine?.id === config.default.engine && has(config.default.voice)
			? config.default.voice
			: (engine?.voices[0]?.id ?? "");
	// The language likewise: the chosen one while the engine speaks it, else the service's default (for its default
	// engine) or the engine's.
	const speaks = (id: string | undefined) =>
		id ? (engine?.languages?.some((option) => option.id === id) ?? false) : false;
	const language = speaks(settings.language)
		? settings.language
		: engine?.id === config.default.engine && speaks(config.default.language)
			? config.default.language
			: engine?.defaultLanguage;
	return { engine, voice, language };
}

/** An engine's languages for the picker: English and Deutsch first, then the service's order. */
export function languagesOf(engine: TtsEngine | undefined): { id: string; name: string }[] {
	const all = engine?.languages ?? [];
	const first = ["en", "de"].flatMap((id) => all.filter((option) => option.id === id));
	return [...first, ...all.filter((option) => !first.includes(option))];
}

/** What a voice choice means against the service: valid engine, voice and language IDs. */
export const resolved = (config: VoiceConfig | undefined, settings: VoiceSettings): VoiceSettings => {
	const { engine, voice, language } = resolveVoice(config, settings);
	return { engine: engine?.id ?? settings.engine, voice, speed: settings.speed, ...(language ? { language } : {}) };
};

/**
 * What a sheet change writes: the merged choice, canonicalized against the service only where that loses nothing.
 * An engine the service does not offer right now keeps the whole choice as chosen — it may return, and resolution
 * is for display and playback; a voice the engine no longer lists is kept likewise. A choice never made (no engine
 * or voice yet) is filled in from the service, since a stored choice needs both. While the engine is offered the
 * language still canonicalizes against it: switching to one that does not speak it resets it.
 */
export const written = (
	config: VoiceConfig | undefined,
	settings: VoiceSettings,
	change: Partial<VoiceSettings>,
): VoiceSettings => {
	const merged = { ...settings, ...change };
	if (!merged.engine || !merged.voice) return resolved(config, merged);
	if (!config?.engines.some((candidate) => candidate.id === merged.engine)) return merged;
	const next = resolved(config, merged);
	return next.voice === merged.voice ? next : { ...next, voice: merged.voice };
};

/** An engine's short name: its ID capitalized ("Pocket"); the service's full name ("Pocket TTS (Kyutai)") is its title. */
export const engineLabel = (engine: TtsEngine): string => engine.id.charAt(0).toUpperCase() + engine.id.slice(1);
