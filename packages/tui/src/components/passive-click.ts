import type { TuiMouseEvent, TuiMouseEventResult } from "../tui.ts";
import { getOsc8LinkAtColumn } from "../utils.ts";

interface PressPoint {
	readonly x: number;
	readonly y: number;
	readonly screenX: number;
	readonly screenY: number;
}

export interface PassiveClickOptions {
	/** Returns the currently rendered lines of the component for OSC 8 link detection. */
	readonly getRenderedLines: () => readonly string[];
	/** Invoked when a stationary left-button click completes outside any OSC 8 hyperlink. */
	readonly onToggle: (event: TuiMouseEvent) => void;
}

/**
 * Observes left-button presses without claiming capture so native terminal drag selection
 * continues uninterrupted, skips clicks over OSC 8 hyperlinks, and toggles only on stationary clicks.
 */
export class PassiveClickTracker {
	private readonly getRenderedLines: () => readonly string[];
	private readonly onToggle: (event: TuiMouseEvent) => void;
	private pendingPress: PressPoint | undefined;

	constructor(options: PassiveClickOptions) {
		this.getRenderedLines = options.getRenderedLines;
		this.onToggle = options.onToggle;
	}

	reset(): void {
		this.pendingPress = undefined;
	}

	handleMouse(event: TuiMouseEvent): TuiMouseEventResult | undefined {
		if (event.type === "press") {
			if (event.button !== "left") {
				this.pendingPress = undefined;
				return undefined;
			}
			if (this.hasOsc8LinkAt(event.y, event.x)) {
				this.pendingPress = undefined;
				return undefined;
			}
			this.pendingPress = {
				x: event.x,
				y: event.y,
				screenX: event.screenX,
				screenY: event.screenY,
			};
			// Deliberately return undefined so drag selection is never captured.
			return undefined;
		}

		if (event.type === "drag" || event.type === "move") {
			if (this.pendingPress && !this.matchesPending(event)) {
				this.pendingPress = undefined;
			}
			return undefined;
		}

		if (event.type === "release") {
			if (this.pendingPress && !this.matchesPending(event)) {
				this.pendingPress = undefined;
			}
			return undefined;
		}

		if (event.type === "click") {
			const press = this.pendingPress;
			this.pendingPress = undefined;
			if (event.button !== "left" || !press) return undefined;
			if (this.hasOsc8LinkAt(event.y, event.x)) return undefined;
			if (!matchesPoint(press, event)) return undefined;
			this.onToggle(event);
			return { handled: true, render: true };
		}

		return undefined;
	}

	private hasOsc8LinkAt(y: number, x: number): boolean {
		if (y < 0 || x < 0) return false;
		const lines = this.getRenderedLines();
		const line = lines[y];
		if (line === undefined) return false;
		return getOsc8LinkAtColumn(line, x) !== undefined;
	}

	private matchesPending(event: TuiMouseEvent): boolean {
		return this.pendingPress !== undefined && matchesPoint(this.pendingPress, event);
	}
}

function matchesPoint(press: PressPoint, event: TuiMouseEvent): boolean {
	return (
		press.x === event.x && press.y === event.y && press.screenX === event.screenX && press.screenY === event.screenY
	);
}
