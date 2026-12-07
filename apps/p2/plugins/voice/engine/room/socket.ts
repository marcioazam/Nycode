// The socket to the voice room (p2's /voice/room, bridged to the speech service's /room): connecting, sending
// commands, and reconnecting after a loss — the room drops commands while it reconnects. What the events mean is
// the engine's; this is the wire.

import type { RoomCommand, RoomEvent } from "../protocol.ts";
import type { VoiceRoom } from "../types.ts";

export class RoomSocket {
	readonly #room: VoiceRoom;
	readonly #running: () => boolean;
	readonly #onOpen: () => void;
	readonly #onAudio: (frame: Uint8Array) => void;
	readonly #onEvent: (event: RoomEvent) => void;
	/** The socket closed while voice mode runs: the room's state in the engine is reset before reconnecting. */
	readonly #onClose: (code: number, reason: string) => void;
	readonly #onError: () => void;
	#socket: WebSocket | undefined;
	#reconnect: ReturnType<typeof setTimeout> | undefined;

	constructor(deps: {
		room: VoiceRoom;
		running: () => boolean;
		onOpen: () => void;
		onAudio: (frame: Uint8Array) => void;
		onEvent: (event: RoomEvent) => void;
		onClose: (code: number, reason: string) => void;
		/** A socket error (the close follows it). */
		onError: () => void;
	}) {
		this.#room = deps.room;
		this.#running = deps.running;
		this.#onOpen = deps.onOpen;
		this.#onAudio = deps.onAudio;
		this.#onEvent = deps.onEvent;
		this.#onClose = deps.onClose;
		this.#onError = deps.onError;
	}

	/** Voice mode off: the socket and a pending reconnect end. */
	close(): void {
		clearTimeout(this.#reconnect);
		this.#socket?.close();
		this.#socket = undefined;
	}

	get open(): boolean {
		return this.#socket?.readyState === WebSocket.OPEN;
	}

	connect(): void {
		const { session, conversation } = this.#room;
		const query = new URLSearchParams({ session, conversation: String(conversation) });
		const socket = new WebSocket(`${location.origin.replace(/^http/, "ws")}/voice/room?${query}`);
		socket.binaryType = "arraybuffer";
		this.#socket = socket;
		socket.onopen = () => this.#onOpen();
		socket.onmessage = (event) => {
			if (this.#socket !== socket) return;
			if (event.data instanceof ArrayBuffer) {
				this.#onAudio(new Uint8Array(event.data));
				return;
			}
			try {
				this.#onEvent(JSON.parse(String(event.data)) as RoomEvent);
			} catch (error) {
				console.error("[voice] bad room event", error);
			}
		};
		socket.onerror = () => {
			if (this.#socket !== socket) return;
			console.error("[voice] speech service socket error");
			this.#onError();
		};
		socket.onclose = (event) => {
			if (this.#socket !== socket || !this.#running()) return;
			this.#socket = undefined;
			this.#onClose(event.code, event.reason);
			this.#reconnect = setTimeout(() => {
				if (this.#running()) this.connect();
			}, 2000);
		};
	}

	/** Sends `command` to the room (dropped while it is not connected). */
	send(command: RoomCommand): void {
		if (this.#socket?.readyState === WebSocket.OPEN) this.#socket.send(JSON.stringify(command));
	}

	/** A binary microphone frame, as it is (dropped while the room is not connected). */
	sendBinary(data: ArrayBufferView<ArrayBuffer>): void {
		if (this.#socket?.readyState === WebSocket.OPEN) this.#socket.send(data);
	}
}
