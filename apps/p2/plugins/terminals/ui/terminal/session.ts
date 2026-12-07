// One connection to /terminal and the terminal it shows: output parsing within a frame budget, flow-control
// acknowledgements, attaching, resizing, scrolling and drawing rows into the DOM. Typing lives in ./typing.ts,
// drawing helpers in ./render.ts.
//
// Touch: a long press on output text is the browser's own (word selection, handles, Copy); a long press on a blank
// spot puts the textarea under the finger, so the browser offers Paste into it. Example: on "$ ls -la", a long press
// on "ls" selects "ls"; one right of the prompt's end gets the Paste menu. While output is selected, rows are not
// redrawn (`#held`): replacing a row's spans would drop the selection the moment the program printed.

import type { Ref } from "@p2/app/v1";
import { BACKGROUND_CONTEXT, whenLive } from "@p2/app/v1";
import { browserEnvironment, keepConnected, type ReconnectLink, type SocketEvents } from "@p2/app/v1/web";
import type { Terminals } from "../../contract.ts";
import { Ghostty } from "../../protocol/ghostty/loader.ts";
import type { VtTerminal } from "../../protocol/ghostty/terminal.ts";
import type { KeyInput } from "../../protocol/ghostty/types.ts";
import type { TerminalEvent, TerminalInfo, TerminalTheme } from "../../protocol/protocol.ts";
import ghosttyWasm from "../../vendor/ghostty/ghostty-vt.wasm?url";
import { PointerInput } from "./pointer.ts";
import { copyOutput, cssColor, drawRow, hex, outputSelection } from "./render.ts";
import { TypingInput } from "./typing.ts";

/** Main-thread time per animation frame for parsing output, and the largest piece parsed at once. */
const OUTPUT_BUDGET_MS = 8;
const OUTPUT_SLICE_BYTES = 64 * 1024;
/** Acknowledge output in batches: at least this much, or after this delay. */
const ACK_BATCH_BYTES = 64 * 1024;
const ACK_DELAY_MS = 50;
/** The server pings every 15 s (TERMINAL_PING_MS in service.ts): a socket silent for three of them is replaced. */
const SILENCE_TIMEOUT_MS = 45_000;
/** Selected output stays drawn as it is for this long after the selection last changed, despite new output. */
const SELECTION_HOLD_MS = 15_000;

let ghostty: Promise<Ghostty> | undefined;
function loadGhostty(): Promise<Ghostty> {
	ghostty ??= fetch(ghosttyWasm)
		.then((response) => response.arrayBuffer())
		.then((bytes) => Ghostty.load(bytes))
		.catch((error: unknown) => {
			ghostty = undefined;
			throw error;
		});
	return ghostty;
}

export type ViewState = {
	terminals: TerminalInfo[];
	current?: TerminalInfo | undefined;
	connected: boolean;
	error?: string | undefined;
	/** The host runs older code than the server; restarting it ends `running` terminals. */
	outdated?: { running?: number | undefined } | undefined;
	/** Closing the shown terminal waits for confirmation: its shell runs `program`. */
	busy?: { terminalId: string; program?: string | undefined } | undefined;
};

/** One connection to /terminal and the terminal it shows. */
export class TerminalSession {
	readonly #control: Ref<typeof Terminals>;
	#commands: Promise<unknown> = Promise.resolve();
	readonly #screen: HTMLElement;
	readonly #input: HTMLTextAreaElement;
	readonly #onState: (state: ViewState) => void;
	readonly #onTerminal: (terminalId: string) => void;
	readonly #onEmpty: () => void;
	readonly #modifiers: () => { ctrl: boolean; alt: boolean };
	readonly #typing: TypingInput;
	readonly #pointer: PointerInput;
	readonly #rows: HTMLElement;
	readonly #cursor: HTMLElement;
	/** Where the shown rows are in the scrollback, while scrolled up. */
	readonly #scrollbar: HTMLElement;
	#preferred: string | undefined;
	#state: ViewState = { terminals: [], connected: false };
	#socket: WebSocket | undefined;
	#vt: VtTerminal | undefined;
	#snapshot = false;
	/**
	 * Output bytes processed but not yet acknowledged to the host, which stops streaming to viewers too far behind and
	 * resyncs them with a snapshot (TERMINAL_OUTPUT_WINDOW in protocol.ts). Never discarded: the host counts on
	 * every byte being acknowledged eventually.
	 */
	#unacked = 0;
	#ackTimer: ReturnType<typeof setTimeout> | undefined;
	/**
	 * Output waiting to be parsed. Parsing everything as it arrived starved rendering during floods (`find /`): the
	 * screen only updated when the main thread found a gap. Output is parsed in slices within a time budget per animation
	 * frame and drawn in the same frame; acknowledgements follow parsing, so the host slows down for a busy browser.
	 */
	#queue: Uint8Array[] = [];
	#pumpFrame = 0;
	/** The terminal for the current `attached` exists; output before it waits. */
	#ready = false;
	#frame = 0;
	#connection: { stop(): void } | undefined;
	#stopped = false;
	/** Serializes control events in arrival order even when `attached` awaits WASM loading. */
	#events: Promise<void> = Promise.resolve();
	/** Incremented on each channel attempt, channel close, and `stop()` so late events are dropped. */
	#attempt = 0;
	/** Incremented on each attach, matching close, channel end, and `stop()` so stale attaches do not commit. */
	#attachGeneration = 0;
	/** Terminal ID whose `attached` is awaiting WASM loading, so a matching `closed` cancels it. */
	#pendingAttachId: string | undefined;
	/**
	 * What the next listing does: attach the preferred or newest terminal, opening one if there is none (`start`, the
	 * first listing only), or open a new one (`openNew` before it). Later reconnects only reattach.
	 */
	#onList: "attach" | "start" | "new";
	/** A listing arrived since the channel opened: a terminal opened now is not replaced by the listing's attach. */
	#listed = false;
	#cell = { width: 8, height: 16 };
	#resize: ResizeObserver;
	/** The app's light/dark switch, which programs in the terminal hear about through the host. */
	#themeObserver: MutationObserver;
	/** Rows are not redrawn while output is selected (`#holdForSelection`), until `#holdTimer` or `#release`. */
	#held = false;
	#holdTimer: ReturnType<typeof setTimeout> | undefined;
	/** The next frame redraws every row (after a resize, a snapshot or a theme change). */
	#full = false;
	readonly #conversation: () => number;
	readonly #selectionChange = () => {
		this.#typing.caretMoved();
		this.#holdForSelection();
	};

	constructor(options: {
		control: Ref<typeof Terminals>;
		/** The viewed conversation: new terminals open where it works. */
		conversation: () => number;
		terminalId?: string | undefined;
		start: boolean;
		screen: HTMLElement;
		input: HTMLTextAreaElement;
		onState: (state: ViewState) => void;
		onTerminal: (terminalId: string) => void;
		/** The last terminal was closed. */
		onEmpty: () => void;
		modifiers: () => { ctrl: boolean; alt: boolean };
	}) {
		this.#control = options.control;
		this.#conversation = options.conversation;
		if (options.terminalId) this.#preferred = options.terminalId;
		this.#onList = options.start ? "start" : "attach";
		this.#screen = options.screen;
		this.#input = options.input;
		this.#onState = options.onState;
		this.#onTerminal = options.onTerminal;
		this.#onEmpty = options.onEmpty;
		this.#modifiers = options.modifiers;
		this.#rows = document.createElement("div");
		this.#rows.className = "terminal-rows";
		this.#cursor = document.createElement("div");
		this.#cursor.className = "terminal-cursor";
		this.#scrollbar = document.createElement("div");
		this.#scrollbar.className = "terminal-scrollbar";
		this.#scrollbar.hidden = true;
		this.#screen.replaceChildren(this.#rows, this.#cursor, this.#scrollbar);
		this.#typing = new TypingInput(options.input, {
			vt: () => this.#vt,
			modifiers: this.#modifiers,
			send: (bytes) => this.#send(bytes),
			release: () => this.#release(),
		});
		this.#pointer = new PointerInput(this.#screen, this.#rows, options.input, {
			vt: () => this.#vt,
			cell: () => this.#cell,
			send: (bytes) => this.#send(bytes),
			key: (input) => this.#typing.key(input),
			release: () => this.#release(),
			schedule: () => this.#schedule(),
		});
		this.#resize = new ResizeObserver(() => this.#fit());
		this.#themeObserver = new MutationObserver(() =>
			this.#request((control) => control.theme(this.#theme(), BACKGROUND_CONTEXT)),
		);
		// Native events: React's onBeforeInput is a polyfill without inputType.
		const input = this.#input;
		const screen = this.#screen.parentElement ?? this.#screen;
		// The right button goes to programs that track the mouse. A long press (pointerType "touch") is never a right
		// button: cancelling it would take the selection's Copy or the field's Paste menu away.
		screen.addEventListener("contextmenu", (event) => {
			if (
				event.pointerType !== "touch" &&
				!input.hasAttribute("data-native-menu") &&
				window.getSelection()?.isCollapsed !== false &&
				this.#vt?.mouseTracking() &&
				!event.shiftKey
			)
				event.preventDefault();
		});
		screen.addEventListener("copy", (event) => copyOutput(this.#rows, event));
	}

	restartHost(): void {
		this.#request((control) => control.restartHost({}, BACKGROUND_CONTEXT));
	}

	start(): void {
		this.#measure();
		this.#resize.observe(this.#screen);
		this.#themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
		document.addEventListener("selectionchange", this.#selectionChange);
		this.#connect();
	}

	stop(): void {
		this.#stopped = true;
		this.#attempt += 1;
		this.#attachGeneration += 1;
		this.#pendingAttachId = undefined;
		this.#connection?.stop();
		this.#pointer.cancelLongPress();
		clearTimeout(this.#holdTimer);
		clearTimeout(this.#ackTimer);
		cancelAnimationFrame(this.#pumpFrame);
		cancelAnimationFrame(this.#frame);
		this.#pointer.cancelFling();
		document.removeEventListener("selectionchange", this.#selectionChange);
		this.#resize.disconnect();
		this.#themeObserver.disconnect();
		this.#vt?.free();
		this.#vt = undefined;
	}

	/** Opens a new terminal now, or once the channel listed the terminals (before that, the listing would replace it). */
	openNew(): void {
		if (this.#listed && this.#socket?.readyState === WebSocket.OPEN) this.open();
		else this.#onList = "new";
	}

	open(): void {
		const { cols, rows } = this.#size();
		const conversation = this.#conversation();
		this.#request((control) => control.open({ cols, rows, conversation }, BACKGROUND_CONTEXT), true);
	}

	attach(terminalId: string): void {
		if (terminalId === this.#state.current?.id) return;
		this.#pointer.cancelFling();
		this.#typing.clearInput();
		this.#emit({ busy: undefined });
		this.#request((control) => control.attach({ terminalId }, BACKGROUND_CONTEXT), true);
	}

	/** Kill the shown terminal's program; unless `force`, the host first reports a job running in it (`busy`). */
	close(force = false): void {
		this.#emit({ busy: undefined });
		this.#request((control) => control.close(force ? { force: true } : {}, BACKGROUND_CONTEXT));
	}

	/** Keep the terminal after all. */
	keep(): void {
		this.#emit({ busy: undefined });
	}

	/** Keys from the on-screen key row. */
	key(input: KeyInput): void {
		this.#typing.key(input);
	}

	/** Text from the key row. */
	text(text: string): void {
		this.#typing.text(text);
	}

	async pasteClipboard(): Promise<void> {
		const terminal = this.#state.current?.id;
		const text = await navigator.clipboard.readText();
		// Permission prompts can outlive an attachment or a session switch.
		if (!this.#stopped && terminal && terminal === this.#state.current?.id) this.paste(text);
	}

	paste(text: string): void {
		this.#typing.paste(text);
	}
	/**
	 * Selected output keeps its rows: a redraw replaces a changed row's spans, and a selection in them is gone (Chrome
	 * then also drops its handles and Copy menu). Each change of the selection holds the rows for SELECTION_HOLD_MS more;
	 * a selection that ends (Copy, a tap elsewhere) draws what arrived meanwhile at once.
	 */
	#holdForSelection(): void {
		clearTimeout(this.#holdTimer);
		if (outputSelection(this.#rows)) {
			this.#held = true;
			this.#holdTimer = setTimeout(() => this.#release(), SELECTION_HOLD_MS);
		} else this.#release();
	}

	/** Draw again: the selection ended or expired, or the user typed, pasted or scrolled. */
	#release(): void {
		clearTimeout(this.#holdTimer);
		if (!this.#held) return;
		this.#held = false;
		this.#schedule();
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
		this.#pointer.scroll(pixels, point, mods);
	}

	#theme(): TerminalTheme {
		return {
			foreground: cssColor(this.#screen, "--term-fg", 0xe6e6e6),
			background: cssColor(this.#screen, "--term-bg", 0x141414),
			scheme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
		};
	}

	#emit(change: Partial<ViewState>): void {
		this.#state = { ...this.#state, ...change };
		this.#onState(this.#state);
	}

	/** Runs a call on the terminal control, in order; `attaching` first settles what this viewer owes for output. */
	#request(call: (control: Ref<typeof Terminals>) => Promise<unknown>, attaching = false): void {
		// Attaching resets the host's counters: settle what this viewer owes for the previous terminal first.
		if (attaching) this.#flushAck();
		if (this.#socket?.readyState !== WebSocket.OPEN) return;
		const request = () => call(this.#control);
		this.#commands = this.#commands
			.then(request, request)
			.catch((error: unknown) => this.#emit({ error: error instanceof Error ? error.message : String(error) }));
	}

	#acknowledge(bytes: number): void {
		this.#unacked += bytes;
		if (this.#unacked >= ACK_BATCH_BYTES) this.#flushAck();
		else this.#ackTimer ??= setTimeout(() => this.#flushAck(), ACK_DELAY_MS);
	}

	#flushAck(): void {
		clearTimeout(this.#ackTimer);
		this.#ackTimer = undefined;
		if (this.#unacked === 0 || this.#socket?.readyState !== WebSocket.OPEN) return;
		const bytes = this.#unacked;
		this.#unacked = 0;
		this.#request((control) => control.ack({ bytes }, BACKGROUND_CONTEXT));
	}

	#send(bytes: Uint8Array): void {
		if (this.#socket?.readyState !== WebSocket.OPEN || !this.#state.current || this.#state.current.exited) return;
		// Typing returns to the bottom, like a terminal, and stops a fling (whose own wheel events come from its frame,
		// before it asks for the next).
		this.#pointer.cancelFling();
		this.#vt?.scroll("bottom");
		this.#schedule();
		this.#socket.send(new Uint8Array(bytes));
	}

	/**
	 * Keeps the channel open: retries with backoff, at once when the page comes back, and replaces a socket that missed
	 * the server's pings (an idle terminal sends nothing else, so a dead connection would otherwise look open).
	 */
	#connect(): void {
		this.#connection = keepConnected({
			open: (events) => this.#openChannel(events),
			onConnected: (connected) => {
				if (!connected) this.#emit({ connected: false });
			},
			canRetry: async () => !this.#stopped,
			silenceTimeoutMs: SILENCE_TIMEOUT_MS,
			environment: browserEnvironment("terminal"),
		});
	}

	/**
	 * One attempt: a channel token from the control, then the socket. Closing the returned link ends the attempt at once,
	 * whether the socket exists yet or not; an abandoned socket's late events are ignored.
	 */
	#openChannel(events: SocketEvents): ReconnectLink {
		const handlers: ((reason: string) => void)[] = [];
		const attemptId = ++this.#attempt;
		let socket: WebSocket | undefined;
		let ended = false;
		const end = (reason: string): void => {
			if (ended) return;
			ended = true;
			if (this.#attempt === attemptId) {
				this.#attempt += 1;
				this.#attachGeneration += 1;
				this.#pendingAttachId = undefined;
			}
			if (socket && socket.readyState <= WebSocket.OPEN) socket.close();
			for (const handler of handlers) handler(reason);
		};
		void (async () => {
			await whenLive(this.#control);
			const { token } = await this.#control.channel({}, BACKGROUND_CONTEXT);
			if (ended) return;
			const channel = new WebSocket(
				`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/terminal?${new URLSearchParams({ token })}`,
			);
			socket = channel;
			channel.binaryType = "arraybuffer";
			this.#socket = channel;
			channel.onopen = () => {
				if (ended) return;
				events.opened();
				this.#listed = false;
				this.#emit({ connected: true, error: undefined, outdated: undefined });
				// First: terminals opened or attached afterwards answer color queries in these colors.
				this.#request((control) => control.theme(this.#theme(), BACKGROUND_CONTEXT));
				this.#request((control) => control.list({}, BACKGROUND_CONTEXT));
			};
			channel.onmessage = (message) => {
				if (ended) return;
				events.received();
				if (message.data instanceof ArrayBuffer) {
					this.#queue.push(new Uint8Array(message.data));
					this.#pump();
					return;
				}
				// The server's keepalive (TERMINAL_PING_MS in service.ts) only needed to arrive.
				const event = JSON.parse(String(message.data)) as TerminalEvent | { type: "ping" };
				if (event.type === "ping") return;
				let attachGeneration = this.#attachGeneration;
				// A (re)attach starts over with a snapshot: unparsed output is stale, but the host counted it as sent.
				if (event.type === "attached") {
					this.#discardQueue();
					attachGeneration = ++this.#attachGeneration;
					this.#pendingAttachId = event.terminal.id;
				} else if (event.type === "closed" && this.#pendingAttachId === event.terminalId) {
					this.#attachGeneration += 1;
					this.#pendingAttachId = undefined;
					this.#discardQueue();
				}
				const run = () => this.#event(event, attemptId, attachGeneration);
				this.#events = this.#events.then(run, run).catch((error: unknown) => {
					if (this.#stopped || attemptId !== this.#attempt) return;
					this.#emit({ error: error instanceof Error ? error.message : String(error) });
				});
			};
			channel.onclose = (event) => {
				events.closed(event.code, event.reason, event.wasClean);
				end("socket closed");
			};
		})().catch((error: unknown) => {
			if (ended) return;
			const message = error instanceof Error ? error.message : String(error);
			this.#emit({ connected: false, error: message });
			end(`no channel: ${message}`);
		});
		return {
			onClose: (handler) => {
				if (ended) handler("closed");
				else handlers.push(handler);
			},
			close: (reason = "closed") => end(reason),
		};
	}

	async #event(event: TerminalEvent, attemptId: number, attachGeneration: number): Promise<void> {
		if (this.#stopped || attemptId !== this.#attempt) return;
		switch (event.type) {
			case "list": {
				this.#emit({ terminals: event.terminals, error: undefined });
				const wanted = this.#preferred ?? this.#state.current?.id;
				const running = event.terminals.filter((terminal) => !terminal.exited);
				const target =
					event.terminals.find((terminal) => terminal.id === wanted) ??
					running.toSorted((a, b) => b.createdAt - a.createdAt)[0];
				this.#preferred = undefined;
				if (this.#onList === "new") this.open();
				else if (target) {
					this.#emit({ current: undefined });
					this.#request((control) => control.attach({ terminalId: target.id }, BACKGROUND_CONTEXT), true);
				} else if (this.#onList === "start") this.open();
				this.#onList = "attach";
				this.#listed = true;
				return;
			}
			case "terminals": {
				// Another viewer or the agent opened, closed or renamed one. The shown terminal stays; only a panel showing
				// none attaches the newest that runs (the agent just opened it).
				const known = new Set(this.#state.terminals.map((terminal) => terminal.id));
				this.#emit({ terminals: event.terminals });
				const added = event.terminals.filter((terminal) => !known.has(terminal.id) && !terminal.exited);
				if (!this.#state.current && added.length > 0) this.attach((added.at(-1) as TerminalInfo).id);
				return;
			}
			case "reply":
				return;
			case "attached": {
				if (attachGeneration !== this.#attachGeneration) return;
				const terminal = event.terminal;
				const loaded = await loadGhostty();
				if (this.#stopped || attemptId !== this.#attempt || attachGeneration !== this.#attachGeneration) return;
				if (this.#pendingAttachId === terminal.id) this.#pendingAttachId = undefined;
				this.#vt?.free();
				this.#vt = loaded.terminal({ cols: terminal.cols, rows: terminal.rows, scrollback: 10_000 });
				this.#snapshot = true;
				this.#ready = true;
				// A selection in the previous terminal's rows must not keep this one from being drawn.
				this.#release();
				this.#pump();
				this.#emit({
					current: terminal,
					terminals: [...this.#state.terminals.filter((entry) => entry.id !== terminal.id), terminal].toSorted(
						(a, b) => a.createdAt - b.createdAt,
					),
				});
				this.#onTerminal(terminal.id);
				return;
			}
			case "changed": {
				const terminal = event.terminal;
				this.#emit({
					terminals: this.#state.terminals.map((entry) => (entry.id === terminal.id ? terminal : entry)),
					...(this.#state.current?.id === terminal.id ? { current: terminal } : {}),
				});
				// Another viewer resized it: follow, so the screen stays consistent.
				if (this.#vt && (this.#vt.cols !== terminal.cols || this.#vt.rows !== terminal.rows)) {
					this.#vt.resize(terminal.cols, terminal.rows, this.#cell.width, this.#cell.height);
					this.#schedule(true);
				}
				return;
			}
			case "busy":
				if (this.#state.current?.id === event.terminalId)
					this.#emit({
						busy: { terminalId: event.terminalId, ...(event.program ? { program: event.program } : {}) },
					});
				return;
			case "closed": {
				const terminals = this.#state.terminals.filter((entry) => entry.id !== event.terminalId);
				this.#emit({
					terminals,
					...(this.#state.busy?.terminalId === event.terminalId ? { busy: undefined } : {}),
				});
				if (!terminals.length) this.#onEmpty();
				if (this.#state.current?.id !== event.terminalId) return;
				this.#vt?.free();
				this.#vt = undefined;
				this.#rows.replaceChildren();
				this.#cursor.hidden = true;
				this.#emit({ current: undefined });
				const next = terminals.filter((terminal) => !terminal.exited).at(-1);
				if (next) this.attach(next.id);
				return;
			}
			case "error":
				this.#emit({ error: event.message });
				return;
			case "outdated":
				this.#emit({ outdated: { ...(event.running === undefined ? {} : { running: event.running }) } });
				return;
			case "hello":
				return;
		}
	}

	#discardQueue(): void {
		this.#ready = false;
		const bytes = this.#queue.reduce((sum, chunk) => sum + chunk.length, 0);
		this.#queue = [];
		if (bytes) this.#acknowledge(bytes);
	}

	#pump(): void {
		if (this.#pumpFrame || !this.#queue.length) return;
		this.#pumpFrame = requestAnimationFrame(() => {
			this.#pumpFrame = 0;
			this.#parse();
		});
	}

	/** Parse queued output for up to OUTPUT_BUDGET_MS, draw, and continue next frame if more is queued. */
	#parse(): void {
		const vt = this.#vt;
		if (!vt || !this.#ready) return; // `attached` resumes.
		const deadline = performance.now() + OUTPUT_BUDGET_MS;
		let parsed = 0;
		let snapshot = false;
		while (this.#queue.length && performance.now() < deadline) {
			let bytes = this.#queue[0] as Uint8Array;
			if (bytes.length > OUTPUT_SLICE_BYTES) {
				this.#queue[0] = bytes.subarray(OUTPUT_SLICE_BYTES);
				bytes = bytes.subarray(0, OUTPUT_SLICE_BYTES);
			} else this.#queue.shift();
			vt.write(bytes);
			parsed += bytes.length;
			if (this.#snapshot) {
				this.#snapshot = false;
				snapshot = true;
			}
		}
		if (parsed) {
			this.#acknowledge(parsed);
			// Draw in this frame rather than the next.
			if (snapshot) this.#full = true;
			cancelAnimationFrame(this.#frame);
			this.#frame = 0;
			this.#draw();
			if (snapshot) this.#fit();
		}
		this.#pump();
	}

	#measure(): void {
		const probe = document.createElement("span");
		probe.textContent = "W".repeat(100);
		probe.style.visibility = "hidden";
		this.#rows.append(probe);
		const box = probe.getBoundingClientRect();
		probe.remove();
		const lineHeight = Number.parseFloat(getComputedStyle(this.#screen).lineHeight);
		this.#cell = {
			width: box.width / 100 || 8,
			height: Number.isFinite(lineHeight) ? lineHeight : box.height || 16,
		};
		this.#screen.style.setProperty("--cell-width", `${this.#cell.width}px`);
		this.#screen.style.setProperty("--cell-height", `${this.#cell.height}px`);
	}

	#size(): { cols: number; rows: number } {
		const style = getComputedStyle(this.#screen);
		const width =
			this.#screen.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
		const height =
			this.#screen.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
		return {
			cols: Math.max(10, Math.min(1000, Math.floor(width / this.#cell.width))),
			rows: Math.max(3, Math.min(1000, Math.floor(height / this.#cell.height))),
		};
	}

	/** Size the terminal to the screen; the host resizes the program's terminal too. */
	#fit(): void {
		const vt = this.#vt;
		if (!vt || !this.#state.current || this.#snapshot) return;
		const { cols, rows } = this.#size();
		if (cols === vt.cols && rows === vt.rows) return;
		vt.resize(cols, rows, this.#cell.width, this.#cell.height);
		this.#request((control) => control.resize({ cols, rows }, BACKGROUND_CONTEXT));
		this.#schedule(true);
	}

	#schedule(all = false): void {
		if (all) this.#full = true;
		if (this.#frame) return;
		this.#frame = requestAnimationFrame(() => {
			this.#frame = 0;
			this.#draw();
		});
	}

	#draw(): void {
		const vt = this.#vt;
		// Libghostty keeps the changes until the next frame, so the release draws everything that arrived meanwhile.
		if (!vt || (this.#held && outputSelection(this.#rows))) return;
		const all = this.#full;
		this.#full = false;
		const frame = vt.frame(all);
		while (this.#rows.children.length < frame.rows) {
			const row = document.createElement("div");
			row.className = "terminal-row";
			this.#rows.append(row);
		}
		while (this.#rows.children.length > frame.rows) this.#rows.lastElementChild?.remove();
		for (const { y, cells, wrapped } of frame.changed) {
			const row = this.#rows.children[y];
			if (!(row instanceof HTMLElement)) continue;
			drawRow(row, cells, this.#cell.width);
			// Copying joins it with the next row (`#copy`).
			row.toggleAttribute("data-wrapped", wrapped);
		}
		const cursor = frame.cursor;
		this.#cursor.hidden = !cursor;
		if (cursor) {
			const left = `${cursor.x * this.#cell.width}px`;
			const top = `${cursor.y * this.#cell.height}px`;
			this.#cursor.style.transform = `translate(${left}, ${top})`;
			this.#cursor.dataset.style = cursor.style;
			if (cursor.color !== undefined) this.#cursor.style.setProperty("--cursor", hex(cursor.color));
			// The input method's popup appears where the text goes.
			if (!this.#input.hasAttribute("data-native-menu")) this.#input.style.transform = `translate(${left}, ${top})`;
		}
		const { total, offset, length } = vt.scrollbar();
		const scrolledBack = length > 0 && offset + length < total;
		this.#scrollbar.hidden = !scrolledBack;
		if (scrolledBack) {
			this.#scrollbar.style.top = `${(offset / total) * 100}%`;
			this.#scrollbar.style.height = `${Math.max((length / total) * 100, 4)}%`;
		}
	}
}
