/** C0, DEL and C1 controls: a key chunk holding one is dropped, since render emits editor text raw. */
export const CONTROL_CHARACTER_REGEX = /[\u0000-\u001f\u007f-\u009f]/;

/** Controls a paste may not keep: C0 except `\n`, DEL and C1. */
const PASTE_CONTROL_CHARACTERS = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g;

/**
 * Normalize text for editor storage:
 * - Normalize line endings (\r\n and \r -> \n)
 * - Expand tabs to 4 spaces
 */
export function normalizeText(text: string): string {
	return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\t/g, "    ");
}

/**
 * Paste text as the editor stores it. Some terminals (e.g. tmux popups with extended-keys-format=csi-u)
 * re-encode control bytes inside bracketed paste as CSI-u Ctrl+<letter> sequences (ESC [ <codepoint> ; 5 u).
 * Those are decoded back to their literal byte only when the terminal may emit CSI-u (Kitty protocol active
 * or tmux), so the control filter keeps newlines instead of stripping ESC and leaking "[106;5u". Then line
 * endings and tabs are normalized and the remaining controls removed.
 */
export function sanitizePaste(pastedText: string, mayReencodeAsCsiU: boolean): string {
	const decodedText = mayReencodeAsCsiU
		? pastedText.replace(/\x1b\[(\d+);5u/g, (match, code: string) => {
				const cp = Number(code);
				if (cp >= 97 && cp <= 122) return String.fromCharCode(cp - 96);
				if (cp >= 65 && cp <= 90) return String.fromCharCode(cp - 64);
				return match;
			})
		: pastedText;
	return normalizeText(decodedText).replace(PASTE_CONTROL_CHARACTERS, "");
}
