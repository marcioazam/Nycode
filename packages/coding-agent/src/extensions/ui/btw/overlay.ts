/**
 * Non-capturing `top-center` floating overlay for `/btw` with streaming output,
 * continuous multi-turn follow-up composer, full-width borderless toggle (`app.btw.toggleFullWidth`),
 * and 2-stage Esc (1st aborts active stream, 2nd closes overlay).
 */

import {
	type Component,
	type Focusable,
	Input,
	type OverlayOptions,
	renderBoundedFrame,
	type TuiMouseEvent,
	type TuiMouseEventResult,
	truncateToWidth,
	visibleWidth,
	wrapTextWithAnsi,
} from "@nycode/tui";
import { KeybindingsManager } from "../../../core/keybindings.ts";
import type { Theme } from "../../../modes/interactive/theme/theme.ts";
import type { BtwMode, BtwSessionStore, BtwWidthMode } from "./session.ts";

export interface BtwOverlayCallbacks {
	readonly onFollowUp: (question: string) => void;
	readonly onClose: () => void;
	readonly onRequestRender: () => void;
}

export interface BtwOverlayOptions {
	readonly session: BtwSessionStore;
	readonly theme: Theme;
	readonly keybindings?: KeybindingsManager;
	readonly modelLabel: string;
	readonly callbacks: BtwOverlayCallbacks;
	readonly initialWidthMode?: BtwWidthMode;
}

const DEFAULT_MAX_BODY_ROWS = 18;

export function buildBtwOverlayOptions(widthMode: BtwWidthMode): OverlayOptions {
	if (widthMode === "full-borderless") {
		return {
			anchor: "top-center",
			nonCapturing: true,
			width: "100%",
			maxHeight: "80%",
			margin: 0,
		};
	}
	return {
		anchor: "top-center",
		nonCapturing: true,
		width: "84%",
		minWidth: 44,
		maxHeight: "75%",
		margin: { top: 1, left: 2, right: 2 },
	};
}

export class BtwOverlayComponent implements Component, Focusable {
	private readonly session: BtwSessionStore;
	private readonly theme: Theme;
	private readonly kb: KeybindingsManager;
	private readonly modelLabel: string;
	private readonly callbacks: BtwOverlayCallbacks;
	private readonly composer: Input;

	private widthMode: BtwWidthMode;
	private scrollOffset = 0;
	private autoScroll = true;
	private errorText: string | undefined;

	public focused = true;

	constructor(options: BtwOverlayOptions) {
		this.session = options.session;
		this.theme = options.theme;
		this.kb = options.keybindings ?? new KeybindingsManager();
		this.modelLabel = options.modelLabel;
		this.callbacks = options.callbacks;
		this.widthMode = options.initialWidthMode ?? "framed";

		this.composer = new Input({
			prompt: "btw> ",
			placeholder: "Ask a follow-up (or /btw:inject, /btw:summarize)…",
			placeholderStyle: (t) => this.theme.fg("dim", t),
		});
		this.composer.focused = true;
		this.composer.onSubmit = (value) => {
			const trimmed = value.trim();
			if (!trimmed) return;
			this.composer.setValue("");
			this.errorText = undefined;
			this.autoScroll = true;
			this.callbacks.onFollowUp(trimmed);
			this.callbacks.onRequestRender();
		};
		this.composer.onEscape = () => {
			this.handleEscapeStage();
		};
	}

	getWidthMode(): BtwWidthMode {
		return this.widthMode;
	}

	getOverlayOptions(): OverlayOptions {
		return buildBtwOverlayOptions(this.widthMode);
	}

	setError(message: string | undefined): void {
		this.errorText = message;
		this.callbacks.onRequestRender();
	}

	toggleWidthMode(): void {
		this.widthMode = this.widthMode === "framed" ? "full-borderless" : "framed";
		this.callbacks.onRequestRender();
	}

	/** 2-stage Esc: 1st aborts an active stream keeping partial text; 2nd closes the overlay. */
	handleEscapeStage(): void {
		if (this.session.getTurnState().kind === "streaming") {
			this.session.abortActiveTurn();
			this.callbacks.onRequestRender();
			return;
		}
		this.callbacks.onClose();
	}

	handleInput(data: string): void {
		if (this.kb.matches(data, "app.btw.toggleFullWidth")) {
			this.toggleWidthMode();
			return;
		}

		if (this.kb.matches(data, "tui.select.cancel") || this.kb.matches(data, "app.interrupt")) {
			this.handleEscapeStage();
			return;
		}

		if (this.kb.matches(data, "tui.select.pageUp")) {
			this.autoScroll = false;
			this.scrollOffset = Math.max(0, this.scrollOffset - 5);
			this.callbacks.onRequestRender();
			return;
		}

		if (this.kb.matches(data, "tui.select.pageDown")) {
			this.scrollOffset += 5;
			this.callbacks.onRequestRender();
			return;
		}

		this.composer.focused = this.focused;
		this.composer.handleInput(data);
		this.callbacks.onRequestRender();
	}

	handleMouse(event: TuiMouseEvent): TuiMouseEventResult | undefined {
		if (event.type === "wheel" && event.wheelDelta !== undefined) {
			this.autoScroll = false;
			this.scrollOffset = Math.max(0, this.scrollOffset + event.wheelDelta);
			this.callbacks.onRequestRender();
			return { handled: true, render: true };
		}
		return undefined;
	}

	invalidate(): void {
		this.composer.invalidate();
	}

	dispose(): void {
		this.session.abortActiveTurn();
	}

	render(width: number): string[] {
		const safeWidth = Math.max(20, width);
		const borderless = this.widthMode === "full-borderless";
		const innerWidth = borderless ? safeWidth : Math.max(10, safeWidth - 4);
		const turnState = this.session.getTurnState();
		const modeLabel = formatModeBadge(this.session.getMode());
		const statusLabel =
			turnState.kind === "streaming"
				? this.theme.fg("accent", "streaming…")
				: turnState.kind === "aborted"
					? this.theme.fg("warning", "aborted (Esc closes)")
					: this.theme.fg("dim", "idle");

		const headerText = `${this.theme.fg("accent", this.theme.bold("/btw"))} ${this.theme.fg("dim", `[${modeLabel}]`)} ${this.theme.fg("muted", this.modelLabel)} · ${statusLabel}`;

		const bodyLines = this.buildTranscriptLines(innerWidth);
		const maxBody = DEFAULT_MAX_BODY_ROWS;
		const maxOffset = Math.max(0, bodyLines.length - maxBody);
		if (this.autoScroll) {
			this.scrollOffset = maxOffset;
		} else {
			this.scrollOffset = Math.max(0, Math.min(this.scrollOffset, maxOffset));
		}

		const toggleKey = this.kb.getKeys("app.btw.toggleFullWidth")[0] ?? "alt+w";
		const footerHint = this.theme.fg(
			"dim",
			turnState.kind === "streaming"
				? `Esc abort stream · ${toggleKey} ${borderless ? "framed" : "borderless"}`
				: `Enter send · Esc close · ${toggleKey} ${borderless ? "framed" : "borderless"}`,
		);

		this.composer.focused = this.focused;
		const composerLine = this.composer.render(innerWidth)[0] ?? "";

		const framed = renderBoundedFrame(
			bodyLines,
			[truncateToWidth(headerText, innerWidth)],
			[composerLine, truncateToWidth(footerHint, innerWidth)],
			maxBody + 3,
			{ scrollOffset: this.scrollOffset },
		);

		if (borderless) {
			const rule = this.theme.fg("dim", "─".repeat(safeWidth));
			return [rule, ...framed.lines.map((l) => padToWidth(truncateToWidth(l, safeWidth), safeWidth)), rule];
		}

		const top = this.theme.fg("accent", `╭${"─".repeat(safeWidth - 2)}╮`);
		const bottom = this.theme.fg("accent", `╰${"─".repeat(safeWidth - 2)}╯`);
		const bar = this.theme.fg("accent", "│");
		const wrapped = framed.lines.map((line) => {
			const clipped = truncateToWidth(line, innerWidth);
			const pad = " ".repeat(Math.max(0, innerWidth - visibleWidth(clipped)));
			return `${bar} ${clipped}${pad} ${bar}`;
		});
		return [top, ...wrapped, bottom];
	}

	private buildTranscriptLines(innerWidth: number): string[] {
		const lines: string[] = [];
		const entries = this.session.getEntries();

		for (const entry of entries) {
			lines.push(
				...wrapWithPrefix(`Q: ${entry.question}`, innerWidth, (t) => this.theme.fg("accent", this.theme.bold(t))),
			);
			lines.push(...wrapTextWithAnsi(entry.answer, innerWidth));
			lines.push("");
		}

		const turnState = this.session.getTurnState();
		const pending = this.session.getPendingQuestion();
		if (pending && (turnState.kind === "streaming" || turnState.kind === "aborted")) {
			lines.push(...wrapWithPrefix(`Q: ${pending}`, innerWidth, (t) => this.theme.fg("accent", this.theme.bold(t))));
			const text = turnState.partialText || (turnState.kind === "streaming" ? "…" : "(aborted before output)");
			lines.push(...wrapTextWithAnsi(text, innerWidth));
			if (turnState.kind === "aborted") {
				lines.push(this.theme.fg("warning", "[stream aborted — press Esc again to close or ask a follow-up]"));
			}
			lines.push("");
		}

		if (this.errorText) {
			lines.push(...wrapTextWithAnsi(this.theme.fg("error", this.errorText), innerWidth));
		}

		if (lines.length === 0) {
			lines.push(this.theme.fg("dim", "Ask a side question without modifying the main session."));
		}

		return lines;
	}
}

function formatModeBadge(mode: BtwMode): string {
	return mode === "tangent-readonly" ? "tangent · read-only" : "context · read-only";
}

function wrapWithPrefix(text: string, width: number, style: (s: string) => string): string[] {
	return wrapTextWithAnsi(text, width).map((line) => style(line));
}

function padToWidth(line: string, width: number): string {
	const missing = Math.max(0, width - visibleWidth(line));
	return missing > 0 ? line + " ".repeat(missing) : line;
}
