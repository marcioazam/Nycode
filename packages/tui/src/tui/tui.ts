/**
 * The TUI contract shared by the regular (TuiMainScreen) and fullscreen (TuiAltScreen) renderers.
 */

import { visibleWidth } from "../ansi-text/ansi-text.ts";
import type { TerminalColorScheme, TerminalColors } from "../color/terminal-colors.ts";
import type { Terminal } from "../terminal/terminal.ts";
import type { Component, TuiInputListener } from "./component.ts";
import type { OverlayHandle, OverlayOptions } from "./overlay/overlay-types.ts";

// epic-integration: importers move to src/tui/component.ts, then this re-export goes
export {
	type Component,
	CURSOR_MARKER,
	FAKE_CURSOR_END,
	FAKE_CURSOR_START,
	type Focusable,
	isFocusable,
	renderFakeCursor,
	type TuiInputListener,
	type TuiInputListenerResult,
} from "./component.ts";
// epic-integration: importers move to src/tui/container.ts, then this re-export goes
export { type ChildLines, Container, dispatchMouseToChildLines, renderChildLines } from "./container.ts";
// epic-integration: importers move to src/tui/mouse-events.ts, then this re-export goes
export {
	dispatchMouseEvent,
	retargetMouseEvent,
	type TuiMouseButton,
	type TuiMouseDispatchResult,
	type TuiMouseDispatchTarget,
	type TuiMouseEvent,
	type TuiMouseEventResult,
	type TuiMouseEventType,
} from "./mouse-events.ts";
// epic-integration: importers move to src/tui/overlay/overlay-compositing.ts, then this re-export goes
export { compositeTuiLine } from "./overlay/overlay-compositing.ts";
// epic-integration: importers move to src/tui/overlay/overlay-types.ts, then this re-export goes
export type {
	OverlayAnchor,
	OverlayBounds,
	OverlayHandle,
	OverlayMargin,
	OverlayOptions,
	OverlayUnfocusOptions,
	SizeValue,
} from "./overlay/overlay-types.ts";
// epic-integration: importers move to src/tui/tui-base.ts, then this re-export goes
export { TuiBase } from "./tui-base.ts";
export { visibleWidth };

export type TuiMode = "regular" | "fullscreen";

export interface TuiStopOptions {
	/** Leave renderer output in place for another TUI taking over the same terminal. */
	preserveScreen?: boolean;
}

export interface TUI extends Component {
	readonly mode: TuiMode;
	children: Component[];
	terminal: Terminal;
	onDebug?: () => void;
	/** Called once per TUI, after a microtask, when a line wider than the terminal was first cut to fit; the frame is dumped at logPath. */
	onRenderOverflow?: (logPath: string) => void;
	readonly fullRedraws: number;
	addChild(component: Component): void;
	removeChild(component: Component): void;
	clear(): void;
	getShowHardwareCursor(): boolean;
	setShowHardwareCursor(enabled: boolean): void;
	getClearOnShrink(): boolean;
	setClearOnShrink(enabled: boolean): void;
	setFocus(component: Component | null): void;
	showOverlay(component: Component, options?: OverlayOptions): OverlayHandle;
	hideOverlay(): void;
	hasOverlay(): boolean;
	start(): void;
	stop(options?: TuiStopOptions): void;
	renderNow(force?: boolean): void;
	requestRender(force?: boolean): void;
	addInputListener(listener: TuiInputListener): () => void;
	removeInputListener(listener: TuiInputListener): void;
	onTerminalColorSchemeChange(listener: (scheme: TerminalColorScheme) => void): () => void;
	setTerminalColorSchemeNotifications(enabled: boolean): void;
	/**
	 * Sets the handler called on SIGTSTP while this TUI owns the terminal (from start() until stop()),
	 * or clears it with undefined.
	 * The listener is removed on stop(), so a child that owns the terminal afterwards is suspended normally.
	 */
	setSuspendSignalHandler(handler: (() => void) | undefined): void;
	queryTerminalColors(options: {
		timeoutMs: number;
		onLateReply?: (colors: TerminalColors) => void;
	}): Promise<TerminalColors>;
}

export const VIEWPORT_TUI = Symbol.for("@nycode/tui/viewport");

export interface ViewportTUI extends TUI {
	readonly [VIEWPORT_TUI]: true;
	setLayoutRoot(component: Component | undefined): void;
}

export function isViewportTUI(tui: TUI): tui is ViewportTUI {
	return (tui as Partial<ViewportTUI>)[VIEWPORT_TUI] === true;
}
