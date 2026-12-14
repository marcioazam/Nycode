// Public hooks for built-in extensions that need what the TUI keeps private (seam K10).

import type { TUI } from "../tui/tui.ts";
import { TuiAltScreen } from "./tui-alt-screen.ts";

const LINK_SCHEME = /^[a-z][a-z0-9+.-]*:$/i;
// The schemes the default opener serves (`http:`, `https:`, `mailto:`) and `file:`, which an OS opener would run.
const RESERVED_LINK_SCHEMES = new Set(["http:", "https:", "mailto:", "file:"]);

interface PrimaryScrollRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** What the primary scroll area showed in the last frame; valid until the next render. */
export interface PrimaryScrollSnapshot {
	scrollTop: number;
	/** True while the view follows the end of the content (not scrolled away from it). */
	isFollowingEnd: boolean;
	/** Every line of the scrolled content, not only the visible ones. */
	contentLines: readonly string[];
	/** Screen rectangle of the scroll area. */
	rect: PrimaryScrollRect;
	scrollTo(row: number, options?: { disableFollow?: boolean }): void;
}

/** The primary scroll area of the last frame, or undefined outside fullscreen mode or before the first frame. */
export function getPrimaryScrollSnapshot(tui: TUI): PrimaryScrollSnapshot | undefined {
	return tui instanceof TuiAltScreen ? tui.getPrimaryScrollSnapshot() : undefined;
}

/**
 * Replaces the jump-to-end label of the fullscreen TUI: `make` receives the current label renderer (undefined when none)
 * and returns the new one. Returns the function that restores the previous renderer; a no-op outside fullscreen mode.
 */
export function replaceScrollToEndIndicator(
	tui: TUI,
	make: (current: (() => string) | undefined) => () => string,
): () => void {
	if (!(tui instanceof TuiAltScreen)) return () => {};
	const original = tui.getScrollToEndIndicator();
	tui.setScrollToEndIndicator(make(original));
	// `tui` may be a reference whose renderer left fullscreen mode since (shutdown, mode switch): nothing to restore then.
	return () => {
		if (tui instanceof TuiAltScreen) tui.setScrollToEndIndicator(original);
	};
}

/** True while a mouse press may still become a text selection (fullscreen mode only). */
export function isSelectionPressActive(tui: TUI): boolean {
	return tui instanceof TuiAltScreen && tui.isSelectionPressActive();
}

/**
 * Sends primary-button clicks on OSC 8 links whose target starts with `scheme` (colon included, matched exactly, e.g.
 * `app-copy:`) to `handler` in-process instead of the host URL opener. The safe-scheme check of transcript links does
 * not apply, so the handler must treat the URL as untrusted text. Registering a scheme again replaces its handler.
 * Returns false outside fullscreen mode, where the terminal opens link clicks itself. Throws for a `scheme` that is
 * not `name:` (letter first, then letters, digits, `+`, `.` or `-`) or that is `http:`, `https:`, `mailto:` or `file:`
 * (any case): those belong to the host opener and a handler would capture ordinary links.
 */
export function handleLinkScheme(tui: TUI, scheme: string, handler: (url: string) => void): boolean {
	if (!LINK_SCHEME.test(scheme) || RESERVED_LINK_SCHEMES.has(scheme.toLowerCase())) {
		throw new Error(`Invalid link scheme ${JSON.stringify(scheme)}: expected a custom "name:" scheme`);
	}
	if (!(tui instanceof TuiAltScreen)) return false;
	tui.setLinkHandler(scheme, handler);
	return true;
}

/**
 * Observes raw terminal input chunks without consuming them. Unlike `TUI.addInputListener`, it also sees the
 * sequences the TUI handles itself first (focus reports in fullscreen mode). Returns the unsubscribe function.
 */
export function observeTerminalInput(listener: (chunk: string) => void): () => void {
	const onData = (data: Buffer | string): void => listener(String(data));
	process.stdin.on("data", onData);
	return () => {
		process.stdin.off("data", onData);
	};
}
