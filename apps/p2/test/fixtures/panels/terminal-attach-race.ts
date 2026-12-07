// Browser-only component fixture for TerminalView/TerminalSession async WASM attach races
// (s07-p2-visual-term-attach-race): intercepts WebSocket, fetch, and Ghostty.load to pause
// loadGhostty() while delivering ordered terminal control events and counting VtTerminal leaks.
import type { Ref } from "@p2/app/v1";
import { createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Terminals } from "../../../plugins/terminals/contract.ts";
import { Ghostty } from "../../../plugins/terminals/protocol/ghostty/loader.ts";
import type { VtTerminal } from "../../../plugins/terminals/protocol/ghostty/terminal.ts";
import type { TerminalEvent } from "../../../plugins/terminals/protocol/protocol.ts";
import { TerminalView } from "../../../plugins/terminals/ui/Terminal.tsx";

type FakeSocket = {
	readyState: number;
	binaryType: string;
	onopen: (() => void) | null;
	onmessage: ((event: { data: string | ArrayBuffer }) => void) | null;
	onclose: ((event: { code: number; reason: string; wasClean: boolean }) => void) | null;
	send: (data: unknown) => void;
	close: () => void;
	emitOpen: () => void;
	emitEvent: (event: TerminalEvent) => void;
};

type Harness = {
	sockets: FakeSocket[];
	onTerminalCalls: string[];
	onEmptyCalls: number;
	allocated: number;
	freed: number;
	wasmRequests: number;
	emitEvent: (event: TerminalEvent) => void;
	resolveWasm: () => void;
	unmount: () => void;
};

const sockets: FakeSocket[] = [];
const onTerminalCalls: string[] = [];
const wasmResolvers: (() => void)[] = [];

const harness: Harness = {
	sockets,
	onTerminalCalls,
	onEmptyCalls: 0,
	allocated: 0,
	freed: 0,
	wasmRequests: 0,
	emitEvent: (event) => {
		const socket = sockets.at(-1);
		if (!socket) throw new Error("no socket opened");
		socket.emitEvent(event);
	},
	resolveWasm: () => {
		const next = wasmResolvers.shift();
		if (!next) throw new Error("no pending wasm fetch");
		next();
	},
	unmount: () => {},
};

class ControlledWebSocket {
	static readonly CONNECTING = 0;
	static readonly OPEN = 1;
	static readonly CLOSING = 2;
	static readonly CLOSED = 3;
	readyState = ControlledWebSocket.CONNECTING;
	binaryType = "blob";
	onopen: (() => void) | null = null;
	onmessage: ((event: { data: string | ArrayBuffer }) => void) | null = null;
	onclose: ((event: { code: number; reason: string; wasClean: boolean }) => void) | null = null;

	constructor(_url: string) {
		sockets.push(this);
		queueMicrotask(() => this.emitOpen());
	}

	send(_data: unknown): void {}

	close(): void {
		if (this.readyState === ControlledWebSocket.CLOSED) return;
		this.readyState = ControlledWebSocket.CLOSED;
		this.onclose?.({ code: 1000, reason: "closed", wasClean: true });
	}

	emitOpen(): void {
		if (this.readyState !== ControlledWebSocket.CONNECTING) return;
		this.readyState = ControlledWebSocket.OPEN;
		this.onopen?.();
	}

	emitEvent(event: TerminalEvent): void {
		this.onmessage?.({ data: JSON.stringify(event) });
	}
}

(window as unknown as { WebSocket: typeof ControlledWebSocket }).WebSocket = ControlledWebSocket;

window.fetch = async () => {
	harness.wasmRequests += 1;
	await new Promise<void>((resolve) => {
		wasmResolvers.push(resolve);
	});
	return new Response(new ArrayBuffer(0), { status: 200 });
};

Ghostty.load = async () =>
	({
		terminal: ({ cols, rows }: { cols: number; rows: number }) => {
			harness.allocated += 1;
			let isFreed = false;
			const vt = {
				cols,
				rows,
				write: () => {},
				resize: (nextCols: number, nextRows: number) => {
					vt.cols = nextCols;
					vt.rows = nextRows;
				},
				scroll: () => {},
				mouseTracking: () => false,
				encodeKey: () => undefined,
				encodePaste: () => undefined,
				encodeMouse: () => undefined,
				frame: () => ({ rows: vt.rows, changed: [], cursor: undefined }),
				scrollbar: () => ({ total: vt.rows, offset: 0, length: vt.rows }),
				free: () => {
					if (isFreed) return;
					isFreed = true;
					harness.freed += 1;
				},
			};
			return vt as unknown as VtTerminal;
		},
	}) as unknown as Ghostty;

const controlStub = {
	state: {
		value: { kind: "live" as const },
		watch: async () => ({ value: { kind: "live" as const }, start: () => {}, stop: () => {} }),
	},
	release: () => {},
	channel: async () => ({ token: "test-token" }),
	theme: async () => {},
	list: async () => {},
	open: async () => {},
	attach: async () => {},
	close: async () => {},
	rename: async () => {},
	resize: async () => {},
	ack: async () => {},
	restartHost: async () => {},
} as unknown as Ref<typeof Terminals>;

(window as unknown as { termRace: Harness }).termRace = harness;

function App() {
	const [mounted, setMounted] = useState(true);
	harness.unmount = () => setMounted(false);
	if (!mounted) return createElement("div", { id: "unmounted" }, "unmounted");
	return createElement(TerminalView, {
		control: controlStub,
		conversation: 1,
		placement: "side",
		onTerminal: (id) => onTerminalCalls.push(id),
		onMove: () => {},
		onHide: () => {
			harness.onEmptyCalls += 1;
		},
	});
}

const root = document.createElement("div");
root.style.width = "800px";
root.style.height = "400px";
document.body.replaceChildren(root);
createRoot(root).render(createElement(App));
