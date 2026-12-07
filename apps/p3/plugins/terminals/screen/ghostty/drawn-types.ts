// Types, budgets and shared encoders of the terminal drawn on the page (drawn-terminal.ts).

import type { TerminalLink } from "../screen.ts";

/** How long one animation frame parses output at most, in milliseconds. */
export const OUTPUT_BUDGET_MS = 8;

/** The largest piece of output parsed at once. */
export const OUTPUT_SLICE_BYTES = 64 * 1024;

/** How much drawn output the screen tells the link at once, or after `DRAWN_DELAY_MS`. */
export const DRAWN_BATCH_BYTES = 64 * 1024;

/** How long drawn output waits to be told, unless `DRAWN_BATCH_BYTES` are reached first. */
export const DRAWN_DELAY_MS = 50;

/** Lines of scrollback each terminal keeps on the page. */
export const SCROLLBACK = 10_000;

/** How long a finger rests for a long press. */
export const LONG_PRESS_MS = 350;

/** How long a selection of output holds the rows still after its last change. */
export const SELECTION_HOLD_MS = 15_000;

/** Whether this is an Apple keyboard, whose Option types characters. */
export const MAC = /Mac|iPhone|iPad/.test(navigator.platform);

/** Text as UTF-8. */
export const encoder = new TextEncoder();

/** The terminal's answers as text (escape sequences: ASCII). */
export const replies = new TextDecoder();

/** What a `DrawnTerminal` is made with. */
export type DrawnOptions = {
	readonly link: TerminalLink;
	/** The element the pointer and the wheel act on: the content and the input inside it. */
	readonly frame: HTMLElement;
	/** Where the rows are drawn. */
	readonly screen: HTMLElement;
	/** The hidden field typed into: absent where the person may only watch. */
	readonly input: HTMLTextAreaElement | undefined;
	/** The key row's sticky Ctrl and Alt, applying once. */
	readonly modifiers: () => { ctrl: boolean; alt: boolean };
	/** The emulator could not load. */
	readonly failed: () => void;
	/** Whether what is typed can be delivered now (and again after each change). */
	readonly typing: (state: InputState) => void;
};

/**
 * Whether what is typed can be delivered: `ready` (connected, the terminal made), `connecting` (a connection is being
 * made, the first or again), `closed` (the terminal ended, or the person is no longer let in: none comes).
 */
export type InputState = "ready" | "connecting" | "closed";

/** A touch on the screen: where it went down, whether it moved, its last position and speed (for the fling). */
export type Touch = {
	readonly id: number;
	readonly start: { readonly x: number; readonly y: number };
	moved: boolean;
	longPressed: boolean;
	x: number;
	y: number;
	time: number;
	/** Pixels per millisecond, positive while moving up. */
	velocity: number;
};
