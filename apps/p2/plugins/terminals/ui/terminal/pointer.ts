// Pointer input for the terminal screen: mouse buttons and motion for programs that track the mouse, a finger's
// tap, long press for the native menu and scrolling with a fling, and wheel scrolling as Ghostty does it (wheel
// events for programs that track the mouse, arrow keys for full-screen programs in alternate scroll mode, else the
// scrollback).

import type { VtTerminal } from "../../protocol/ghostty/terminal.ts";
import type { KeyInput, MouseInput } from "../../protocol/ghostty/types.ts";
import { outputSelection, textAt } from "./render.ts";

/** A touch held this long without moving is a long press (before Chrome's own, about 400 to 500 ms). */
const LONG_PRESS_MS = 350;
const NO_MODIFIERS = { shift: false, ctrl: false, alt: false };

/** The pointer gestures of one terminal screen, with the touch in flight and the fling it left. */
export class PointerInput {
	readonly #screen: HTMLElement;
	readonly #rows: HTMLElement;
	readonly #input: HTMLTextAreaElement;
	readonly #vt: () => VtTerminal | undefined;
	readonly #cell: () => { width: number; height: number };
	readonly #send: (bytes: Uint8Array) => void;
	readonly #key: (input: KeyInput) => void;
	readonly #release: () => void;
	readonly #schedule: () => void;
	/** The mouse button held down in the program (reported presses). */
	#pressed: MouseInput["button"] | undefined;
	/**
	 * The finger on the screen: where it went down, whether it moved (a scroll, not a tap), its last position and speed
	 * (pixels per millisecond, positive while moving up) for the fling.
	 */
	#touch:
		| {
				id: number;
				start: { x: number; y: number };
				moved: boolean;
				longPressed: boolean;
				x: number;
				y: number;
				time: number;
				velocity: number;
		  }
		| undefined;
	#fling = 0;
	#longPress: ReturnType<typeof setTimeout> | undefined;
	#scrolled = 0;

	constructor(
		screen: HTMLElement,
		rows: HTMLElement,
		input: HTMLTextAreaElement,
		callbacks: {
			vt: () => VtTerminal | undefined;
			cell: () => { width: number; height: number };
			send: (bytes: Uint8Array) => void;
			key: (input: KeyInput) => void;
			release: () => void;
			schedule: () => void;
		},
	) {
		this.#screen = screen;
		this.#rows = rows;
		this.#input = input;
		this.#vt = callbacks.vt;
		this.#cell = callbacks.cell;
		this.#send = callbacks.send;
		this.#key = callbacks.key;
		this.#release = callbacks.release;
		this.#schedule = callbacks.schedule;
		const area = screen.parentElement ?? screen;
		area.addEventListener("pointerdown", (event) => this.#pointerDown(event));
		area.addEventListener("pointermove", (event) => this.#pointerMove(event));
		area.addEventListener("pointerup", (event) => this.#pointerUp(event));
		area.addEventListener("pointercancel", () => {
			clearTimeout(this.#longPress);
			if (!this.#touch?.longPressed) delete input.dataset.nativeMenu;
			this.#pressed = undefined;
			this.#touch = undefined;
		});
	}

	/** A fling in flight stops (typing, another attach, the session ending). */
	cancelFling(): void {
		cancelAnimationFrame(this.#fling);
	}

	cancelLongPress(): void {
		clearTimeout(this.#longPress);
	}

	/** A mouse event at a point in the window for the program, if it tracks the mouse and wants this event. */
	#mouse(
		input: Pick<MouseInput, "action" | "button">,
		event: { clientX: number; clientY: number } & Partial<Pick<MouseEvent, "shiftKey" | "ctrlKey" | "altKey">>,
	): boolean {
		const vt = this.#vt();
		if (!vt?.mouseTracking()) return false;
		const box = this.#screen.getBoundingClientRect();
		const bytes = vt.encodeMouse({
			...input,
			x: event.clientX - box.left,
			y: event.clientY - box.top,
			width: box.width,
			height: box.height,
			cellWidth: this.#cell().width,
			cellHeight: this.#cell().height,
			shift: event.shiftKey ?? false,
			ctrl: event.ctrlKey ?? false,
			alt: event.altKey ?? false,
		});
		if (bytes) this.#send(bytes);
		return true;
	}

	// Mouse buttons go to programs that track the mouse, as in a terminal; Shift keeps the browser's text selection.
	// A finger taps, long-presses for the native menu, or scrolls (`scroll`). Capture only once it moves: rows can be
	// replaced while scrolling, but capture during a stationary long press interferes with Chrome's text menu. Never
	// cancel a touch's pointerdown, touchstart or contextmenu: that takes away the long press's selection and menus.
	#pointerDown(event: PointerEvent): void {
		if (event.pointerType === "touch") {
			cancelAnimationFrame(this.#fling);
			// A second finger ends the scroll.
			if (!event.isPrimary) {
				clearTimeout(this.#longPress);
				delete this.#input.dataset.nativeMenu;
				this.#touch = undefined;
				return;
			}
			clearTimeout(this.#longPress);
			delete this.#input.dataset.nativeMenu;
			// Leave an existing output selection alone: Chrome owns its Copy menu and handles.
			if (outputSelection(this.#rows)) return;
			this.#scrolled = 0;
			const { clientX: x, clientY: y } = event;
			const touch = {
				id: event.pointerId,
				start: { x, y },
				moved: false,
				longPressed: false,
				x,
				y,
				time: event.timeStamp,
				velocity: 0,
			};
			this.#touch = touch;
			// On output text the long press is Chrome's: it selects the word under the finger. The textarea must not be
			// there, or Chrome selects in the (empty) field and offers only Paste.
			const text = textAt(this.#rows, this.#cell(), x, y);
			if (!text) {
				// A blank spot: put a real, transparent editing target under the finger BEFORE Chrome's long-press deadline.
				const box = (this.#input.parentElement ?? this.#screen).getBoundingClientRect();
				this.#input.dataset.nativeMenu = "";
				this.#input.style.transform = `translate(${x - box.left - this.#input.offsetLeft - 22}px, ${y - box.top - this.#input.offsetTop - 22}px)`;
			}
			// A long press neither scrolls when the finger then moves (it extends Chrome's selection) nor taps on lifting.
			this.#longPress = setTimeout(() => {
				if (this.#touch !== touch || touch.moved || outputSelection(this.#rows)) return;
				touch.longPressed = true;
				if (!text) this.#input.focus({ preventScroll: true });
			}, LONG_PRESS_MS);
			return;
		}
		if (event.shiftKey || !this.#vt()?.mouseTracking()) return;
		const button = (["left", "middle", "right"] as const)[event.button];
		if (!button) return;
		// No text selection while the program has the mouse.
		event.preventDefault();
		this.#screen.setPointerCapture(event.pointerId);
		this.#pressed = button;
		this.#mouse({ action: "press", button }, event);
	}

	#pointerMove(event: PointerEvent): void {
		if (event.pointerType !== "touch") {
			this.#mouse({ action: "motion", ...(this.#pressed ? { button: this.#pressed } : {}) }, event);
			return;
		}
		const touch = this.#touch;
		if (!touch || event.pointerId !== touch.id) return;
		if (!touch.moved && Math.hypot(event.clientX - touch.start.x, event.clientY - touch.start.y) <= 8) return;
		if (touch.longPressed) return; // Native selection/menu gestures are not terminal scrolling.
		clearTimeout(this.#longPress);
		delete this.#input.dataset.nativeMenu;
		if (!touch.moved) (this.#screen.parentElement ?? this.#screen).setPointerCapture(event.pointerId);
		touch.moved = true;
		const pixels = touch.y - event.clientY;
		// Mostly the latest movement, so a finger that slows down before lifting doesn't fling.
		touch.velocity = 0.8 * (pixels / Math.max(1, event.timeStamp - touch.time)) + 0.2 * touch.velocity;
		touch.x = event.clientX;
		touch.y = event.clientY;
		touch.time = event.timeStamp;
		this.scroll(pixels, touch, NO_MODIFIERS);
	}

	#pointerUp(event: PointerEvent): void {
		if (event.pointerType === "touch") {
			const touch = this.#touch;
			if (!touch || event.pointerId !== touch.id) return;
			this.#touch = undefined;
			clearTimeout(this.#longPress);
			if (touch.longPressed) return;
			delete this.#input.dataset.nativeMenu;
			if (touch.moved) this.#coast(touch, event.timeStamp);
			else if (this.#mouse({ action: "press", button: "left" }, event))
				this.#mouse({ action: "release", button: "left" }, event);
			return;
		}
		const button = this.#pressed;
		if (!button) return;
		this.#pressed = undefined;
		this.#mouse({ action: "release", button }, event);
	}

	/** A finger lifted while moving keeps scrolling, slowing down, until the next touch or input. */
	#coast(touch: { x: number; y: number; time: number; velocity: number }, now: number): void {
		if (now - touch.time > 80 || Math.abs(touch.velocity) < 0.3) return;
		let velocity = touch.velocity;
		let last = performance.now();
		const step = (time: number) => {
			const elapsed = Math.max(0, time - last);
			last = time;
			velocity *= 0.996 ** elapsed;
			if (Math.abs(velocity) < 0.05 || !this.#vt()) {
				this.#fling = 0;
				return;
			}
			this.scroll(velocity * elapsed, touch, NO_MODIFIERS);
			this.#fling = requestAnimationFrame(step);
		};
		this.#fling = requestAnimationFrame(step);
	}

	/**
	 * Scroll by pixels at a point in the window, as Ghostty does: wheel events for programs that track the mouse, arrow
	 * keys for full-screen programs that don't (alternate scroll mode, on by default), else the scrollback.
	 */
	scroll(
		pixels: number,
		point: { x: number; y: number },
		mods: { shift: boolean; ctrl: boolean; alt: boolean },
	): void {
		const vt = this.#vt();
		if (!vt) return;
		this.#release();
		this.#scrolled += pixels;
		const rows = Math.trunc(this.#scrolled / this.#cell().height);
		if (!rows) return;
		this.#scrolled -= rows * this.#cell().height;
		const steps = Math.min(Math.abs(rows), 10);
		if (vt.mouseTracking()) {
			const button = rows < 0 ? "wheelUp" : "wheelDown";
			for (let index = 0; index < steps; index++)
				this.#mouse(
					{ action: "press", button },
					{ clientX: point.x, clientY: point.y, shiftKey: mods.shift, ctrlKey: mods.ctrl, altKey: mods.alt },
				);
			return;
		}
		if (vt.alternateScreen() && vt.mode(1007)) {
			const code = rows < 0 ? "ArrowUp" : "ArrowDown";
			for (let index = 0; index < steps; index++) this.#key({ code, key: code });
			return;
		}
		vt.scroll(rows);
		this.#schedule();
	}
}
