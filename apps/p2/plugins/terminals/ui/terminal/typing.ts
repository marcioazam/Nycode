// Typing into the terminal through the hidden textarea. Keys that type nothing (Enter, arrows, Ctrl+C) are encoded
// from keydown. Text is taken from what changes in the textarea, not from keydown: on Android every key of an
// on-screen keyboard arrives as keyCode 229 ("Unidentified"), and the keyboard composes words in the field, corrects
// them and deletes from them. Example: Gboard types "teh" (sent as typed), then corrects it to "the ": the field goes
// from "teh" to "the ", which sends two Backspaces and "he ". The field keeps what was typed since the last key that
// moved the terminal's cursor some other way (Enter, arrows, a paste), so the keyboard's idea of the text matches the
// field. A field kept empty by cancelling every insertion does not: the keyboard deletes and corrects text the field
// never had, which changes nothing and sends nothing.

import type { VtTerminal } from "../../protocol/ghostty/terminal.ts";
import type { KeyInput } from "../../protocol/ghostty/types.ts";
import { typedChange } from "../../protocol/terminal-input.ts";

const encoder = new TextEncoder();
const mac = /Mac|iPhone|iPad/.test(navigator.platform);

function concat(parts: Uint8Array[]): Uint8Array {
	const bytes = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
	let offset = 0;
	for (const part of parts) {
		bytes.set(part, offset);
		offset += part.length;
	}
	return bytes;
}

/** The textarea's typing for one terminal session: what the field holds, compositions, corrections and pastes. */
export class TypingInput {
	readonly #input: HTMLTextAreaElement;
	readonly #vt: () => VtTerminal | undefined;
	readonly #modifiers: () => { ctrl: boolean; alt: boolean };
	readonly #send: (bytes: Uint8Array) => void;
	readonly #release: () => void;
	/** The textarea's text the terminal got, with its cursor after it (see the top of this file). */
	#typed = "";
	#composing = false;

	constructor(
		input: HTMLTextAreaElement,
		callbacks: {
			vt: () => VtTerminal | undefined;
			modifiers: () => { ctrl: boolean; alt: boolean };
			send: (bytes: Uint8Array) => void;
			release: () => void;
		},
	) {
		this.#input = input;
		this.#vt = callbacks.vt;
		this.#modifiers = callbacks.modifiers;
		this.#send = callbacks.send;
		this.#release = callbacks.release;
		// Native events: React's onBeforeInput is a polyfill without inputType.
		input.addEventListener("keydown", (event) => this.#keydown(event));
		input.addEventListener("beforeinput", (event) => this.#beforeInput(event));
		input.addEventListener("input", () => this.#typedChanged());
		input.addEventListener("compositionstart", () => {
			this.#composing = true;
		});
		input.addEventListener("compositionend", () => {
			this.#composing = false;
			this.#typedChanged();
		});
		// Wherever the terminal's cursor is now, the field starts empty.
		input.addEventListener("focus", () => this.clearInput());
		input.addEventListener("paste", (event) => {
			event.preventDefault();
			this.paste(event.clipboardData?.getData("text/plain") ?? "");
		});
	}

	/** Keys from the on-screen key row. */
	key(input: KeyInput): void {
		this.#release();
		const bytes = this.#vt()?.encodeKey(input);
		if (bytes) this.#send(bytes);
		this.clearInput();
	}

	/** Text from the key row. */
	text(text: string): void {
		this.#release();
		this.#send(this.#encodeText(text).bytes);
		this.clearInput();
	}

	paste(text: string): void {
		this.#release();
		const bytes = this.#vt()?.encodePaste(text);
		if (bytes) this.#send(bytes);
		this.clearInput();
		delete this.#input.dataset.nativeMenu;
	}

	/** Typed text; a sticky Ctrl or Alt from the key row applies to a single character (`modified`). */
	#encodeText(text: string): { bytes: Uint8Array; modified: boolean } {
		const { ctrl, alt } = this.#modifiers();
		if ((ctrl || alt) && [...text].length === 1) {
			const code = /^[a-z]$/i.test(text) ? `Key${text.toUpperCase()}` : /^\d$/.test(text) ? `Digit${text}` : "";
			const bytes = this.#vt()?.encodeKey({ code, key: text, ctrl, alt });
			if (bytes) return { bytes, modified: true };
		}
		return { bytes: encoder.encode(text), modified: false };
	}

	/** Empty the textarea: the terminal's cursor moved some other way than typing into it. */
	clearInput(): void {
		this.#typed = "";
		if (this.#input.value) this.#input.value = "";
	}

	/** Send what changed in the textarea; the terminal's cursor is after the text it got, as the textarea's is. */
	#typedChanged(): void {
		const value = this.#input.value;
		const { deleted, inserted } = typedChange(this.#typed, value);
		this.#typed = value;
		const parts: Uint8Array[] = [];
		const backspace = deleted ? this.#vt()?.encodeKey({ code: "Backspace", key: "Backspace" }) : undefined;
		if (backspace) for (let index = 0; index < deleted; index++) parts.push(backspace);
		let modified = false;
		if (inserted) {
			const text = this.#encodeText(inserted);
			parts.push(text.bytes);
			modified = text.modified;
		}
		if (parts.length) this.#send(concat(parts));
		// Ctrl+C typed with the key row's Ctrl leaves no "c" on the line, and Enter ends it; a long line starts over
		// while nothing is composed, so the field stays small.
		if (modified || inserted.includes("\r") || (!this.#composing && value.length > 500)) this.clearInput();
	}

	/**
	 * The textarea's cursor moved without typing, e.g. Gboard's space bar slide: move the terminal's cursor as far and
	 * start over with an empty field; further slides then arrive as arrow keys.
	 */
	caretMoved(): void {
		const input = this.#input;
		if (document.activeElement !== input || this.#composing || input.value !== this.#typed) return;
		const { selectionStart, selectionEnd, value } = input;
		if (selectionStart !== selectionEnd || selectionEnd === value.length) return;
		const left = [...value.slice(selectionEnd)].length;
		const arrow = this.#vt()?.encodeKey({ code: "ArrowLeft", key: "ArrowLeft" });
		if (arrow) this.#send(concat(new Array<Uint8Array>(left).fill(arrow)));
		this.clearInput();
	}

	#keydown(event: KeyboardEvent): void {
		if (event.isComposing || event.keyCode === 229 || event.key === "Dead" || event.key === "Unidentified") return;
		// The browser's own shortcuts: copy, paste, select all.
		if (event.metaKey || (event.ctrlKey && event.shiftKey && (event.code === "KeyC" || event.code === "KeyV")))
			return;
		const named = event.key.length > 1;
		const sticky = this.#modifiers();
		// macOS types characters with Option; it is Alt only for keys that type nothing.
		const alt = (event.altKey && !(mac && !named)) || sticky.alt;
		const ctrl = event.ctrlKey || sticky.ctrl;
		// Plain characters arrive as text input, which also covers on-screen keyboards and input methods.
		if (!named && !ctrl && !alt) return;
		const bytes = this.#vt()?.encodeKey({
			code: event.code,
			key: event.key,
			shift: event.shiftKey,
			ctrl,
			alt,
			repeat: event.repeat,
		});
		if (!bytes) return;
		event.preventDefault();
		this.#send(bytes);
		this.clearInput();
	}

	/** Text, compositions, corrections and deletions change the textarea (`#typedChanged`); Enter does not. */
	#beforeInput(event: InputEvent): void {
		switch (event.inputType) {
			// Enter from a keyboard whose keydown said nothing (keyCode 229).
			case "insertLineBreak":
			case "insertParagraph":
				event.preventDefault();
				this.key({ code: "Enter", key: "Enter" });
				return;
			case "historyUndo":
			case "historyRedo":
				event.preventDefault();
				return;
		}
	}
}
