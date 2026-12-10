import { stripBom } from "../../../text/bom.ts";
import type { Settings } from "../settings-schema.ts";
import { isMergeableObject } from "./settings-merge.ts";

/** Parse a settings file. Anything but a JSON object is an error (reported by the caller), never settings. */
export function parseSettingsText(text: string): Settings {
	const parsed: unknown = JSON.parse(stripBom(text));
	if (!isMergeableObject(parsed)) {
		const found = parsed === null ? "null" : Array.isArray(parsed) ? "an array" : `a ${typeof parsed}`;
		throw new Error(`Settings file must contain a JSON object, found ${found}`);
	}
	return migrateSettings(parsed);
}

/** Migrate `showCacheMissNotices` to `notices` and drop a `skills` that is not a list (in place). */
function migrateSettings(settings: Record<string, unknown>): Settings {
	// Migrate showCacheMissNotices -> notices.*; keys already set in notices win
	if (typeof settings.showCacheMissNotices === "boolean") {
		const shown = settings.showCacheMissNotices;
		const notices = isMergeableObject(settings.notices) ? settings.notices : {};
		settings.notices = {
			cacheMisses: shown,
			cacheWarming: shown,
			compactionCosts: shown,
			reasoningDrops: shown,
			...notices,
		};
	}
	delete settings.showCacheMissNotices;

	// The readers iterate `skills` as a list of paths; a value of any other shape is ignored.
	if (!Array.isArray(settings.skills)) delete settings.skills;

	// A settings file is not validated against the schema: readers check each value they use.
	return settings as Settings;
}
