// The terminal screen the Terminals view shows (screen.ts): libghostty-vt (ghostty.ts, its WebAssembly loaded when a
// screen mounts, then cached by the browser) parses the terminal's output, and the screen draws its rows into the page
// as text (ghostty-rows.ts), so selecting and copying are the browser's own. Ported from p2's Terminal.tsx without its
// tabs, panel and host channel (the view and terminal-link.ts have those). Its JavaScript is in every page's plugin
// bundle (plugins have no `import()`, +13.4 KB gzip); only the WebAssembly (846 KB) waits for a screen.
//
// Output is parsed in slices within a time budget per animation frame and drawn in the same frame, so a flood (`find
// /`) still draws; what was drawn is told to the link, whose server sends only a window ahead of it. The kept output
// replayed at a (re)connection is drawn on a fresh terminal and its queries (device attributes, cursor position) are
// not answered: only live output's are, by the one screen the socket names (`answer`).
//
// Typing goes through a hidden textarea. Keys that type nothing (Enter, arrows, Ctrl+C) are encoded from keydown in
// the program's modes. Text is taken from what changes in the textarea, not from keydown: on Android every key of an
// on-screen keyboard arrives as keyCode 229 ("Unidentified"), and the keyboard composes words in the field, corrects
// them and deletes from them. Example: Gboard types "teh" (sent as typed), then corrects it to "the ": the field goes
// from "teh" to "the ", which sends two Backspaces and "he " (terminal-input.ts). The field keeps what was typed since
// the last key that moved the terminal's cursor some other way (Enter, arrows, a paste).
//
// Touch: a long press on output text is the browser's own (word selection, handles, Copy); a long press on a blank
// spot puts the textarea under the finger, so the browser offers Paste into it. A finger scrolls the scrollback (or,
// as Ghostty does, sends wheel events to a program that tracks the mouse and arrow keys to a full-screen one). While
// output is selected, rows are not redrawn: replacing a row's spans would drop the selection the moment the program
// printed. On a touch screen a row of keys phones lack (Esc, Tab, arrows, sticky Ctrl and Alt) sits below.

import { BACKGROUND_CONTEXT, reportError } from "@nycode/p3/v1";
import { useMessages } from "@nycode/p3/v1/web";
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import type { KeyInput } from "../../emulator/types.ts";
import { messages } from "../../messages.ts";
import type { TerminalScreenProps } from "../screen.ts";
import { DrawnTerminal } from "./drawn-terminal.ts";
import type { InputState } from "./drawn-types.ts";
import styles from "./ghostty-screen.module.css";

/** A terminal drawn with libghostty-vt; typed into and resized where its link lets the person. */
export function GhosttyScreen({ link, label }: TerminalScreenProps) {
	const { t } = useMessages(messages);
	const frame = useRef<HTMLDivElement>(null);
	const content = useRef<HTMLDivElement>(null);
	const input = useRef<HTMLTextAreaElement>(null);
	const drawn = useRef<DrawnTerminal | undefined>(undefined);
	const [ctrl, setCtrl] = useState(false);
	const [alt, setAlt] = useState(false);
	const [failed, setFailed] = useState(false);
	const [typing, setTyping] = useState<InputState>("connecting");
	const ready = typing === "ready";
	const modifiers = useRef({ ctrl, alt });
	modifiers.current = { ctrl, alt };
	const typable = link.type !== undefined;
	useEffect(() => {
		if (frame.current === null || content.current === null) return;
		const terminal = new DrawnTerminal({
			link,
			frame: frame.current,
			screen: content.current,
			input: input.current ?? undefined,
			modifiers: () => {
				const value = modifiers.current;
				// Sticky modifiers apply once.
				if (value.ctrl) setCtrl(false);
				if (value.alt) setAlt(false);
				return value;
			},
			failed: () => setFailed(true),
			typing: setTyping,
		});
		drawn.current = terminal;
		terminal.start();
		return () => {
			terminal.stop();
			drawn.current = undefined;
		};
	}, [link]);
	// A tap or a click focuses the input (a tap opens the on-screen keyboard), unless it selected output to copy (a
	// selection elsewhere on the page is no reason: Astra, round 3). A mouse focuses on the button's release: a redraw
	// between press and release replaces the pressed row's spans and the browser sends no click then (Astra, round 4).
	// A finger focuses on the click: a tap's mousedown follows its pointerup and took the focus away again.
	useEffect(() => {
		const area = frame.current;
		if (area === null || !typable) return;
		const focus = () => {
			const element = input.current;
			if (element === null || element.hasAttribute("data-native-menu")) return;
			const selection = window.getSelection();
			const selected = selection !== null && !selection.isCollapsed && selection.rangeCount > 0;
			if (selected && content.current !== null && selection.getRangeAt(0).intersectsNode(content.current)) return;
			// Focused already, maybe with the keyboard hidden (Android's Back): focusing again brings it back.
			if (document.activeElement === element) element.blur();
			element.focus({ preventScroll: true });
		};
		const released = (event: PointerEvent) => {
			if (event.pointerType !== "touch" && event.button === 0) focus();
		};
		const clicked = (event: MouseEvent) => {
			if (event instanceof PointerEvent && event.pointerType === "touch") focus();
		};
		area.addEventListener("pointerup", released);
		area.addEventListener("click", clicked);
		return () => {
			area.removeEventListener("pointerup", released);
			area.removeEventListener("click", clicked);
		};
	}, [typable]);
	// Buttons that keep the focus (and the on-screen keyboard) in the terminal.
	const keepFocus = (event: ReactPointerEvent) => event.preventDefault();
	const paste = () => {
		void navigator.clipboard.readText().then(
			(text) => drawn.current?.paste(text),
			(error: unknown) => reportError("terminals: reading the clipboard", error, BACKGROUND_CONTEXT),
		);
	};
	return (
		<div className={styles.terminal} data-terminal-screen="">
			<div
				className={styles.frame}
				onWheel={(event) => drawn.current?.scroll(event.deltaY, { x: event.clientX, y: event.clientY }, event)}
				ref={frame}
			>
				<div aria-label={label} className={styles.content} ref={content} role="log" />
				{typable ? (
					// Takes input once it can be delivered (connected, the terminal made), never before (Astra, round 2, S3).
					<textarea
						aria-label={t("screenInput")}
						autoCapitalize="off"
						autoComplete="off"
						autoCorrect="off"
						className={styles.input}
						data-terminal-input={typing}
						readOnly={!ready}
						ref={input}
						spellCheck={false}
					/>
				) : null}
			</div>
			{failed ? <p className={styles.failed}>{t("screenFailed")}</p> : null}
			{!failed && typable && typing === "connecting" ? (
				<p className={styles.waiting}>{t("screenConnecting")}</p>
			) : null}
			{typable ? (
				// Keycaps (Ctrl, Alt, Esc, Tab, arrows) are printed on keyboards in every language: not messages.
				<div aria-label={t("screenKeys")} className={styles.keys} role="toolbar">
					<button aria-pressed={ctrl} onClick={() => setCtrl(!ctrl)} onPointerDown={keepFocus} type="button">
						Ctrl
					</button>
					<button aria-pressed={alt} onClick={() => setAlt(!alt)} onPointerDown={keepFocus} type="button">
						Alt
					</button>
					{KEYS.map((entry) => (
						<button
							key={entry.label}
							onClick={() => {
								if (entry.text !== undefined) drawn.current?.text(entry.text);
								else drawn.current?.key({ ...entry.input, ctrl, alt });
								setCtrl(false);
								setAlt(false);
							}}
							onPointerDown={keepFocus}
							type="button"
						>
							{entry.label}
						</button>
					))}
					<button onClick={paste} onPointerDown={keepFocus} type="button">
						{t("screenPaste")}
					</button>
				</div>
			) : null}
		</div>
	);
}

/** Keys an on-screen keyboard lacks: a key press, or text. Ctrl and Alt stay down for the next key. */
const KEYS: readonly ({ label: string; input: KeyInput; text?: undefined } | { label: string; text: string })[] = [
	{ label: "Esc", input: { code: "Escape", key: "Escape" } },
	{ label: "Tab", input: { code: "Tab", key: "Tab" } },
	{ label: "↑", input: { code: "ArrowUp", key: "ArrowUp" } },
	{ label: "↓", input: { code: "ArrowDown", key: "ArrowDown" } },
	{ label: "←", input: { code: "ArrowLeft", key: "ArrowLeft" } },
	{ label: "→", input: { code: "ArrowRight", key: "ArrowRight" } },
	{ label: "|", text: "|" },
	{ label: "~", text: "~" },
	{ label: "/", text: "/" },
	{ label: "-", text: "-" },
];
