// Surgical untrusted-text sanitization for model-facing external content (MCP results/resources/descriptions/instructions, hooks, web raw fallback).
// Strips invisible bidi/zero-width control characters and escapes `<system-reminder>` spoofing tags with zero delta on clean text.

/** Unicode bidirectional overrides/isolates and invisible zero-width characters (matches core/skills.ts). */
export const BIDI_OR_ZW_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u00AD\u061C\u180E]/g;
const SYSTEM_REMINDER_TAG_RE = /<(\/?system-reminder\b)/gi;

/**
 * Sanitize untrusted external text destined for model context:
 * - removes invisible bidi/zero-width Unicode characters
 * - escapes `<system-reminder>` and `</system-reminder>` tags
 * Does NOT escape ordinary HTML/XML/JSON or add verbose wrappers.
 */
export function sanitizeUntrustedText(text: string): string {
	return text.replace(BIDI_OR_ZW_RE, "").replace(SYSTEM_REMINDER_TAG_RE, "\\<$1");
}
