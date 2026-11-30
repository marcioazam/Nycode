import { getKeybindings } from "../keybindings.ts";
import { decodeKittyPrintable } from "../keys.ts";
import { type Component, CURSOR_MARKER, type Focusable, renderFakeCursor } from "../tui.ts";
import { truncateToWidth, visibleWidth } from "../utils.ts";

export interface MaskedInputOptions {
	prompt?: string;
	placeholder?: string;
	placeholderStyle?: (text: string) => string;
	maskChar?: string;
}

export type SecretInputResult =
	| { readonly kind: "submitted"; readonly value: string }
	| { readonly kind: "cancelled" }
	| { readonly kind: "unsupported"; readonly reason: "no-ui" | "plaintext-rpc-refused" };

export interface SecretPromptHost {
	readonly mode: "tui" | "rpc" | "json" | "print";
	readonly hasUI: boolean;
	readonly runMaskedInput?: (options: MaskedInputOptions) => Promise<string | undefined>;
}

interface MaskedUndoSnapshot {
	buffer: Uint32Array;
	length: number;
	cursor: number;
}

const INITIAL_CAPACITY = 64;
const MAX_UNDO_ENTRIES = 64;

/**
 * Prompts for a secret using masked terminal input and refuses plaintext RPC fallback.
 */
export async function runSecretPrompt(
	host: SecretPromptHost,
	options: MaskedInputOptions = {},
): Promise<SecretInputResult> {
	if (host.mode === "rpc") {
		return { kind: "unsupported", reason: "plaintext-rpc-refused" };
	}
	if (!host.hasUI || host.mode !== "tui" || !host.runMaskedInput) {
		return { kind: "unsupported", reason: "no-ui" };
	}
	const value = await host.runMaskedInput(options);
	if (value === undefined) {
		return { kind: "cancelled" };
	}
	return { kind: "submitted", value };
}

/**
 * Single-line masked input component for secrets.
 * Stores code points in a mutable Uint32Array and zeroes both active and undo buffers on clear/dispose.
 */
export class MaskedInput implements Component, Focusable {
	private buffer: Uint32Array = new Uint32Array(INITIAL_CAPACITY);
	private length = 0;
	private cursor = 0;
	private readonly prompt: string;
	private readonly placeholder: string;
	private readonly placeholderStyle: (text: string) => string;
	private readonly maskChar: string;
	private isInPaste = false;
	private pasteBuffer: number[] = [];
	private readonly undoStack: MaskedUndoSnapshot[] = [];

	public focused = false;
	public onSubmit?: (value: string) => void;
	public onEscape?: () => void;

	constructor(options: MaskedInputOptions = {}) {
		this.prompt = options.prompt ?? "> ";
		this.placeholder = options.placeholder ?? "";
		this.placeholderStyle = options.placeholderStyle ?? ((text) => text);
		this.maskChar = options.maskChar ?? "•";
	}

	getLength(): number {
		return this.length;
	}

	getCursor(): number {
		return this.cursor;
	}

	getValue(): string {
		if (this.length === 0) return "";
		const chars: string[] = [];
		for (let i = 0; i < this.length; i++) {
			chars.push(String.fromCodePoint(this.buffer[i]));
		}
		return chars.join("");
	}

	setValue(value: string): void {
		this.clear();
		const points = toPrintableCodePoints(value, true);
		this.ensureCapacity(points.length);
		for (let i = 0; i < points.length; i++) {
			this.buffer[i] = points[i];
		}
		this.length = points.length;
		this.cursor = points.length;
	}

	/** Zeroes the active secret buffer, undo history buffers, and paste buffer. */
	clear(): void {
		this.buffer.fill(0);
		this.length = 0;
		this.cursor = 0;
		for (const snapshot of this.undoStack) {
			snapshot.buffer.fill(0);
		}
		this.undoStack.length = 0;
		this.pasteBuffer.fill(0);
		this.pasteBuffer.length = 0;
		this.isInPaste = false;
	}

	dispose(): void {
		this.clear();
	}

	/** Reports whether every backing secret buffer slot is zeroed and undo history is empty. */
	isZeroed(): boolean {
		if (this.length !== 0 || this.undoStack.length !== 0 || this.pasteBuffer.length !== 0) {
			return false;
		}
		for (let i = 0; i < this.buffer.length; i++) {
			if (this.buffer[i] !== 0) return false;
		}
		return true;
	}

	handleInput(data: string): void {
		if (data.includes("\x1b[200~")) {
			this.isInPaste = true;
			this.pasteBuffer.fill(0);
			this.pasteBuffer.length = 0;
			data = data.replace("\x1b[200~", "");
		}

		if (this.isInPaste) {
			const endIndex = data.indexOf("\x1b[201~");
			if (endIndex === -1) {
				this.appendPasteChunk(data);
				return;
			}
			this.appendPasteChunk(data.slice(0, endIndex));
			this.flushPasteBuffer();
			this.isInPaste = false;
			const remaining = data.slice(endIndex + 6);
			if (remaining) {
				this.handleInput(remaining);
			}
			return;
		}

		const kb = getKeybindings();

		if (kb.matches(data, "tui.select.cancel")) {
			this.onEscape?.();
			return;
		}

		if (kb.matches(data, "tui.editor.undo")) {
			this.undo();
			return;
		}

		if (kb.matches(data, "tui.input.submit") || data === "\n") {
			this.onSubmit?.(this.getValue());
			return;
		}

		if (kb.matches(data, "tui.editor.deleteCharBackward")) {
			this.deleteBackward();
			return;
		}

		if (kb.matches(data, "tui.editor.deleteCharForward")) {
			this.deleteForward();
			return;
		}

		if (kb.matches(data, "tui.editor.deleteToLineStart")) {
			this.deleteToLineStart();
			return;
		}

		if (kb.matches(data, "tui.editor.deleteToLineEnd")) {
			this.deleteToLineEnd();
			return;
		}

		if (kb.matches(data, "tui.editor.cursorLeft")) {
			if (this.cursor > 0) this.cursor--;
			return;
		}

		if (kb.matches(data, "tui.editor.cursorRight")) {
			if (this.cursor < this.length) this.cursor++;
			return;
		}

		if (kb.matches(data, "tui.editor.cursorLineStart")) {
			this.cursor = 0;
			return;
		}

		if (kb.matches(data, "tui.editor.cursorLineEnd")) {
			this.cursor = this.length;
			return;
		}

		const kittyPrintable = decodeKittyPrintable(data);
		if (kittyPrintable !== undefined) {
			const points = toPrintableCodePoints(kittyPrintable, false);
			if (points.length > 0) this.insertCodePoints(points);
			return;
		}

		if (containsControlChar(data)) return;
		const points = toPrintableCodePoints(data, false);
		if (points.length > 0) {
			this.insertCodePoints(points);
		}
	}

	invalidate(): void {
		// Stateless render derived from current length and cursor.
	}

	render(width: number): string[] {
		const promptWidth = visibleWidth(this.prompt);
		const availableWidth = width - promptWidth;
		if (availableWidth <= 0) {
			return [truncateToWidth(this.prompt, width, "")];
		}

		const marker = this.focused ? CURSOR_MARKER : "";

		if (this.length === 0 && this.placeholder) {
			const placeholder = truncateToWidth(this.placeholder, availableWidth, "");
			const firstChar = Array.from(placeholder)[0] ?? " ";
			const rest = placeholder.slice(firstChar.length);
			const textWithCursor =
				marker + renderFakeCursor(this.placeholderStyle(firstChar)) + this.placeholderStyle(rest);
			const padding = " ".repeat(Math.max(0, availableWidth - visibleWidth(textWithCursor)));
			return [this.prompt + textWithCursor + padding];
		}

		const maskWidth = Math.max(1, visibleWidth(this.maskChar));
		const maxVisibleChars = Math.max(0, Math.floor((availableWidth - 1) / maskWidth));
		const totalCols = this.length * maskWidth;
		let visibleCount = this.length;
		let cursorInView = this.cursor;

		if (totalCols >= availableWidth) {
			const windowChars =
				this.cursor === this.length
					? Math.max(0, maxVisibleChars)
					: Math.max(1, Math.floor(availableWidth / maskWidth));
			let startChar = 0;
			if (windowChars > 0) {
				const half = Math.floor(windowChars / 2);
				if (this.cursor < half) {
					startChar = 0;
				} else if (this.cursor > this.length - half) {
					startChar = Math.max(0, this.length - windowChars);
				} else {
					startChar = Math.max(0, this.cursor - half);
				}
				visibleCount = Math.min(windowChars, this.length - startChar);
				cursorInView = Math.max(0, Math.min(visibleCount, this.cursor - startChar));
			} else {
				visibleCount = 0;
				cursorInView = 0;
			}
		}

		const beforeCount = cursorInView;
		const hasCharAtCursor = cursorInView < visibleCount;
		const afterCount = hasCharAtCursor ? visibleCount - cursorInView - 1 : 0;
		const before = this.maskChar.repeat(beforeCount);
		const atCursor = hasCharAtCursor ? this.maskChar : " ";
		const after = this.maskChar.repeat(afterCount);

		const textWithCursor = before + marker + renderFakeCursor(atCursor) + after;
		const padding = " ".repeat(Math.max(0, availableWidth - visibleWidth(textWithCursor)));
		return [this.prompt + textWithCursor + padding];
	}

	private ensureCapacity(required: number): void {
		if (required <= this.buffer.length) return;
		let nextCapacity = this.buffer.length * 2;
		while (nextCapacity < required) {
			nextCapacity *= 2;
		}
		const next = new Uint32Array(nextCapacity);
		next.set(this.buffer.subarray(0, this.length));
		this.buffer.fill(0);
		this.buffer = next;
	}

	private pushUndo(): void {
		const copy = new Uint32Array(this.length);
		copy.set(this.buffer.subarray(0, this.length));
		this.undoStack.push({ buffer: copy, length: this.length, cursor: this.cursor });
		if (this.undoStack.length > MAX_UNDO_ENTRIES) {
			const dropped = this.undoStack.shift();
			dropped?.buffer.fill(0);
		}
	}

	private undo(): void {
		const snapshot = this.undoStack.pop();
		if (!snapshot) return;
		this.buffer.fill(0);
		this.ensureCapacity(snapshot.length);
		this.buffer.set(snapshot.buffer.subarray(0, snapshot.length));
		this.length = snapshot.length;
		this.cursor = snapshot.cursor;
		snapshot.buffer.fill(0);
	}

	private insertCodePoints(points: readonly number[]): void {
		if (points.length === 0) return;
		this.pushUndo();
		const nextLength = this.length + points.length;
		this.ensureCapacity(nextLength);
		for (let i = this.length - 1; i >= this.cursor; i--) {
			this.buffer[i + points.length] = this.buffer[i];
		}
		for (let i = 0; i < points.length; i++) {
			this.buffer[this.cursor + i] = points[i];
		}
		this.length = nextLength;
		this.cursor += points.length;
	}

	private deleteBackward(): void {
		if (this.cursor === 0) return;
		this.pushUndo();
		for (let i = this.cursor; i < this.length; i++) {
			this.buffer[i - 1] = this.buffer[i];
		}
		this.length--;
		this.buffer[this.length] = 0;
		this.cursor--;
	}

	private deleteForward(): void {
		if (this.cursor >= this.length) return;
		this.pushUndo();
		for (let i = this.cursor + 1; i < this.length; i++) {
			this.buffer[i - 1] = this.buffer[i];
		}
		this.length--;
		this.buffer[this.length] = 0;
	}

	private deleteToLineStart(): void {
		if (this.cursor === 0) return;
		this.pushUndo();
		const remaining = this.length - this.cursor;
		for (let i = 0; i < remaining; i++) {
			this.buffer[i] = this.buffer[this.cursor + i];
		}
		this.buffer.fill(0, remaining, this.length);
		this.length = remaining;
		this.cursor = 0;
	}

	private deleteToLineEnd(): void {
		if (this.cursor >= this.length) return;
		this.pushUndo();
		this.buffer.fill(0, this.cursor, this.length);
		this.length = this.cursor;
	}

	private appendPasteChunk(chunk: string): void {
		const points = toPrintableCodePoints(chunk, true);
		for (const cp of points) {
			this.pasteBuffer.push(cp);
		}
	}

	private flushPasteBuffer(): void {
		if (this.pasteBuffer.length > 0) {
			this.insertCodePoints(this.pasteBuffer);
		}
		this.pasteBuffer.fill(0);
		this.pasteBuffer.length = 0;
	}
}

function containsControlChar(text: string): boolean {
	for (const ch of text) {
		const cp = ch.codePointAt(0);
		if (cp === undefined) continue;
		if (cp < 0x20 || cp === 0x7f || (cp >= 0x80 && cp <= 0x9f)) {
			return true;
		}
	}
	return false;
}

function toPrintableCodePoints(text: string, stripNewlines: boolean): number[] {
	const out: number[] = [];
	for (const ch of text) {
		const cp = ch.codePointAt(0);
		if (cp === undefined) continue;
		if (stripNewlines && (cp === 0x0a || cp === 0x0d)) continue;
		if (cp < 0x20 || cp === 0x7f || (cp >= 0x80 && cp <= 0x9f)) continue;
		out.push(cp);
	}
	return out;
}
