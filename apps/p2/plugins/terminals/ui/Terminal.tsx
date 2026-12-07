// Terminals of a session, in the workspace panel (owner only). The programs run in the terminal host on the session's
// machine (detached.ts); this view renders one with libghostty-vt into DOM rows, so text selection and
// copying are the browser's own, and sends keys, text and pastes back. A reconnect attaches again and starts from the
// host's snapshot.

import type { Ref } from "@p2/app/v1";
import {
	APPLE,
	CloseIcon,
	HideIcon,
	KeyboardIcon,
	PanelBottomIcon,
	PanelSideIcon,
	PlusIcon,
	type PointerKind,
	pointerKind,
	useDragSize,
} from "@p2/app/v1/web";
import { useEffect, useRef, useState } from "react";
import type { Terminals } from "../contract.ts";
import type { KeyInput } from "../protocol/ghostty/types.ts";
import type { TerminalInfo } from "../protocol/protocol.ts";
import "./terminal-clipboard.css";
import type { TerminalPlacement } from "./terminal/placement.ts";
import { TerminalSession, type ViewState } from "./terminal/session.ts";

/**
 * How to paste without clipboard access: a long press opens the field's Paste menu; the browser's own paste key goes
 * past the terminal's key encoding (Cmd+V on Apple's, Ctrl+Shift+V elsewhere, as #keyDown leaves them).
 */
function pasteHint(kind: PointerKind): string {
	const key = APPLE ? "⌘V" : "Ctrl+Shift+V";
	return kind === "touch"
		? "Long-press the terminal to paste."
		: kind === "mouse"
			? `Press ${key} in the terminal to paste.`
			: `Long-press the terminal or press ${key} to paste.`;
}

/** Whether the row of extra keys shows. Kept per browser; by default only on touch screens. */
const KEY_ROW = "p2-terminal-keys";

function keyRowShown(): boolean {
	try {
		const stored = localStorage.getItem(KEY_ROW);
		if (stored !== null) return stored === "on";
	} catch {}
	return matchMedia("(pointer: coarse)").matches;
}

/** Keys the on-screen keyboard lacks. Ctrl and Alt stay down for the next key. */
const KEYS: { label: string; input?: KeyInput; text?: string }[] = [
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

/** A tab's text: the name it was opened with, else its program's title, else its number (the agent's `-t`). */
function label(terminal: TerminalInfo): string {
	// A host running older code numbers none.
	const name = terminal.name || terminal.title || (terminal.index ? `Terminal ${terminal.index}` : "Terminal");
	return terminal.exited ? `${name} (exited)` : name;
}

export function TerminalView({
	control,
	conversation = 1,
	terminalId,
	start = false,
	newTerminal,
	onTerminal,
	placement,
	onMove,
	onHide,
}: {
	control?: Ref<typeof Terminals> | undefined;
	/** The viewed conversation: new terminals open where it works (a subagent's own location, else the session's). */
	conversation?: number;
	/** The terminal the route names; it may be gone. */
	terminalId?: string | undefined;
	/** Start a terminal if the session has none: the user just opened this view. */
	start?: boolean;
	/** A new terminal asked for from outside the view (the command menu): the view opens one, then calls `taken`. */
	newTerminal?: { readonly taken: () => void };
	/** The shown terminal, for the route. */
	onTerminal: (terminalId: string) => void;
	placement: TerminalPlacement;
	/** Show the terminal (the shown one, if any) in the other place. */
	onMove: (terminalId: string | undefined) => void;
	/** Hide the panel; the terminals keep running. The panel also hides once its last terminal is closed. */
	onHide?: () => void;
}) {
	const frame = useRef<HTMLDivElement>(null);
	const screen = useRef<HTMLDivElement>(null);
	const input = useRef<HTMLTextAreaElement>(null);
	const session = useRef<TerminalSession | undefined>(undefined);
	const [state, setState] = useState<ViewState>({ terminals: [], connected: false });
	const [ctrl, setCtrl] = useState(false);
	const [alt, setAlt] = useState(false);
	const [keys, setKeys] = useState(keyRowShown);
	const [pasteNotice, setPasteNotice] = useState("");
	const modifiers = useRef({ ctrl, alt });
	modifiers.current = { ctrl, alt };
	const onTerminalRef = useRef(onTerminal);
	onTerminalRef.current = onTerminal;
	const onHideRef = useRef(onHide);
	onHideRef.current = onHide;
	const initial = useRef(terminalId);
	const initialStart = useRef(start);
	const conversationRef = useRef(conversation);
	conversationRef.current = conversation;

	useEffect(() => {
		if (!screen.current || !input.current || !control) return;
		const current = new TerminalSession({
			control,
			conversation: () => conversationRef.current,
			...(initial.current ? { terminalId: initial.current } : {}),
			start: initialStart.current,
			screen: screen.current,
			input: input.current,
			onState: setState,
			onTerminal: (id) => onTerminalRef.current(id),
			// The terminal button opens a new one when the panel shows again.
			onEmpty: () => onHideRef.current?.(),
			modifiers: () => {
				const value = modifiers.current;
				// Sticky modifiers apply once.
				if (value.ctrl) setCtrl(false);
				if (value.alt) setAlt(false);
				return value;
			},
		});
		session.current = current;
		current.start();
		return () => {
			current.stop();
			session.current = undefined;
		};
	}, [control]);

	// After the session above: a view opening with the request opens the new terminal instead of attaching one.
	// biome-ignore lint/correctness/useExhaustiveDependencies: control makes the session above; a request waits for it.
	useEffect(() => {
		if (!newTerminal || !session.current) return;
		session.current.openNew();
		newTerminal.taken();
	}, [newTerminal, control]);

	// Back or Forward to another terminal of this session.
	useEffect(() => {
		if (terminalId) session.current?.attach(terminalId);
	}, [terminalId]);

	// A tap or click focuses the input and opens the on-screen keyboard, unless it selected text to copy. On click, not
	// pointerup: a tap's mousedown follows its pointerup and took the focus away again. A scroll is no click.
	useEffect(() => {
		const area = frame.current;
		if (!area) return;
		const focus = () => {
			const element = input.current;
			if (!element || element.hasAttribute("data-native-menu") || window.getSelection()?.isCollapsed === false)
				return;
			// Focused already, maybe with the keyboard hidden (Android Back): focusing again brings it back.
			if (document.activeElement === element) element.blur();
			element.focus({ preventScroll: true });
		};
		area.addEventListener("click", focus);
		return () => area.removeEventListener("click", focus);
	}, []);

	// Buttons that keep the focus (and the on-screen keyboard) in the terminal.
	const keepFocus = (event: React.PointerEvent) => event.preventDefault();
	const current = state.current;
	const pasteClipboard = () => {
		void session.current?.pasteClipboard().then(
			() => setPasteNotice(""),
			() => setPasteNotice(`Clipboard unavailable. ${pasteHint(pointerKind())}`),
		);
	};
	const toggleKeys = () => {
		setKeys(!keys);
		setCtrl(false);
		setAlt(false);
		try {
			localStorage.setItem(KEY_ROW, keys ? "off" : "on");
		} catch {}
	};

	return (
		<div className="terminal">
			<div className="terminal-tabs">
				{state.terminals.map((terminal) => (
					<button
						type="button"
						key={terminal.id}
						aria-pressed={terminal.id === current?.id}
						className={terminal.exited ? "exited" : ""}
						title={`${terminal.index}: ${terminal.env ? `${terminal.env}:${terminal.cwd}` : terminal.cwd}${terminal.agent ? " (opened by the agent)" : ""}`}
						onPointerDown={keepFocus}
						onClick={() => session.current?.attach(terminal.id)}
					>
						{terminal.agent && <span className="terminal-agent">Nycode</span>}
						{label(terminal)}
					</button>
				))}
				<button
					type="button"
					className="icon-button"
					aria-label="New terminal"
					onPointerDown={keepFocus}
					onClick={() => session.current?.open()}
				>
					<PlusIcon size={16} />
				</button>
				<button type="button" aria-label="Paste into terminal" onPointerDown={keepFocus} onClick={pasteClipboard}>
					Paste
				</button>
				<span className="spacer" />
				<button
					type="button"
					className="icon-button"
					aria-label="Extra keys"
					aria-pressed={keys}
					title={keys ? "Hide extra keys" : "Show extra keys"}
					onPointerDown={keepFocus}
					onClick={toggleKeys}
				>
					<KeyboardIcon />
				</button>
				<button
					type="button"
					className="icon-button"
					aria-label={placement === "side" ? "Move terminal to the bottom" : "Move terminal to the side"}
					title={placement === "side" ? "Move to the bottom" : "Move to the side"}
					onClick={() => onMove(current?.id)}
				>
					{placement === "side" ? <PanelBottomIcon /> : <PanelSideIcon />}
				</button>
				{current && (
					<button
						type="button"
						className="icon-button"
						aria-label={current.exited ? "Remove terminal" : "Close terminal"}
						title={current.exited ? "Remove" : "Close (kills the program)"}
						onClick={() => session.current?.close()}
					>
						<CloseIcon />
					</button>
				)}
				{onHide && (
					<button
						type="button"
						className="icon-button"
						aria-label="Hide terminal"
						title="Hide (keeps running)"
						onClick={onHide}
					>
						<HideIcon />
					</button>
				)}
			</div>
			{pasteNotice && (
				<output className="notice workspace-note" aria-live="polite">
					{pasteNotice}
				</output>
			)}
			{(state.error || !state.connected || current?.exited) && (
				<p className={`notice workspace-note ${state.error || current?.exited?.error ? "error" : ""}`}>
					{state.error ??
						(!state.connected
							? "Connecting…"
							: current?.exited?.error
								? current.exited.error
								: `Exited with code ${current?.exited?.code}`)}
				</p>
			)}
			{state.busy && state.busy.terminalId === current?.id && (
				<p className="notice workspace-note terminal-confirm">
					<span>
						{state.busy.program ? <code>{state.busy.program}</code> : "A program"} is running in this terminal.
						Close it anyway?
					</span>
					<button type="button" className="text-action danger" onClick={() => session.current?.close(true)}>
						Close
					</button>
					<button type="button" className="text-action" onClick={() => session.current?.keep()}>
						Cancel
					</button>
				</p>
			)}
			{state.outdated && (
				<p className="notice workspace-note terminal-outdated">
					<span>
						The terminal host runs older code.{" "}
						{state.outdated.running === undefined
							? "Restarting it ends its terminals."
							: `Restarting it ends ${state.outdated.running} running terminal${state.outdated.running === 1 ? "" : "s"}.`}
					</span>
					<button type="button" className="text-action" onClick={() => session.current?.restartHost()}>
						Restart
					</button>
				</p>
			)}
			{state.connected && !current && !state.terminals.some((terminal) => !terminal.exited) && (
				<button type="button" className="button terminal-start" onClick={() => session.current?.open()}>
					New terminal
				</button>
			)}
			<div
				className="terminal-screen"
				ref={frame}
				onWheel={(event) =>
					session.current?.scroll(
						event.deltaY,
						{ x: event.clientX, y: event.clientY },
						{ shift: event.shiftKey, ctrl: event.ctrlKey, alt: event.altKey },
					)
				}
			>
				<div className="terminal-content" ref={screen} />
				<textarea
					ref={input}
					className="terminal-input"
					aria-label="Terminal input"
					autoCapitalize="off"
					autoComplete="off"
					autoCorrect="off"
					spellCheck={false}
				/>
			</div>
			{keys && (
				<div className="terminal-keys">
					<button type="button" aria-pressed={ctrl} onPointerDown={keepFocus} onClick={() => setCtrl(!ctrl)}>
						Ctrl
					</button>
					<button type="button" aria-pressed={alt} onPointerDown={keepFocus} onClick={() => setAlt(!alt)}>
						Alt
					</button>
					{KEYS.map((entry) => (
						<button
							type="button"
							key={entry.label}
							onPointerDown={keepFocus}
							onClick={() => {
								const terminal = session.current;
								if (!terminal) return;
								if (entry.input) {
									terminal.key({ ...entry.input, ctrl, alt });
									setCtrl(false);
									setAlt(false);
								} else if (entry.text) terminal.text(entry.text);
							}}
						>
							{entry.label}
						</button>
					))}
				</div>
			)}
		</div>
	);
}

/** The terminal below the chat; its top edge drags to resize it. */
export function TerminalPanel(props: Omit<Parameters<typeof TerminalView>[0], "placement">) {
	const panel = useRef<HTMLElement>(null);
	const height = useDragSize("p2-terminal-height", "--terminal-height");
	const startResize = (event: React.PointerEvent<HTMLButtonElement>) => {
		const element = panel.current;
		const parent = element?.parentElement;
		if (!element || !parent) return;
		const bottom = element.getBoundingClientRect().bottom;
		const limit = parent.getBoundingClientRect().height * 0.85;
		height.drag(event, element, (moved) => Math.min(Math.max(bottom - moved.clientY, 120), limit));
	};
	return (
		<section className="terminal-panel" aria-label="Terminal" ref={panel} style={height.style}>
			<button
				type="button"
				className="terminal-resize"
				aria-label="Drag to resize terminal"
				tabIndex={-1}
				onPointerDown={startResize}
			/>
			<TerminalView {...props} placement="bottom" />
		</section>
	);
}
