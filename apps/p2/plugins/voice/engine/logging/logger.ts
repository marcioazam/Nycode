// The voice log: diagnostic events batched to the server (POST /voice/log, within 2 s, at once after an error),
// because a phone's console is out of reach. Events over LOG_BUFFER while the server cannot be reached are dropped
// (and counted); a batch sent as the page goes away still arrives (`keepalive`).

import { type LogBatch, MAX_LOG_EVENTS, MAX_LOG_MESSAGE } from "../protocol.ts";

const LOG_FLUSH_MS = 2000;
/** Events kept while the server cannot be reached; older ones are dropped (and counted). */
const LOG_BUFFER = 500;

export class VoiceLogger {
	readonly #client = Math.random().toString(36).slice(2, 8);
	#logs: LogBatch["events"] = [];
	#dropped = 0;
	#logTimer: ReturnType<typeof setTimeout> | undefined;
	#flushing = false;
	readonly #onHide = (): void => {
		if (document.visibilityState === "hidden") this.flush();
	};

	/** The pagehide/visibility listeners that flush as the page goes away. */
	install(): void {
		addEventListener("pagehide", this.#onHide);
		document.addEventListener("visibilitychange", this.#onHide);
	}

	uninstall(): void {
		removeEventListener("pagehide", this.#onHide);
		document.removeEventListener("visibilitychange", this.#onHide);
	}

	/** A diagnostic event for the server's log (sent within 2 s, at once after an error). */
	log(message: string): void {
		console.debug(`[voice] ${message}`);
		this.#logs.push({ t: Date.now(), message: message.slice(0, MAX_LOG_MESSAGE) });
		if (this.#logs.length > LOG_BUFFER) this.#dropped += this.#logs.splice(0, this.#logs.length - LOG_BUFFER).length;
		this.#logTimer ??= setTimeout(() => this.flush(), LOG_FLUSH_MS);
	}

	flush(): void {
		clearTimeout(this.#logTimer);
		this.#logTimer = undefined;
		if (this.#flushing || this.#logs.length === 0) return;
		if (this.#dropped > 0) {
			this.#logs.unshift({ t: Date.now(), message: `${this.#dropped} earlier events dropped` });
			this.#dropped = 0;
		}
		const events = this.#logs.splice(0, MAX_LOG_EVENTS);
		const body: LogBatch = { client: this.#client, events };
		this.#flushing = true;
		// `keepalive`: a batch sent as the page goes away still arrives.
		void fetch("/voice/log", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(body),
			keepalive: true,
		})
			.then((response) => {
				// A refusal is final; a server error is tried again.
				if (response.status >= 500) throw new Error(`HTTP ${response.status}`);
				if (!response.ok) console.debug(`[voice] log refused (HTTP ${response.status})`);
			})
			.catch((error: unknown) => {
				console.debug("[voice] log not sent", error);
				// Kept for the next try (the server may be restarting).
				this.#logs.unshift(...events);
			})
			.finally(() => {
				this.#flushing = false;
				if (this.#logs.length > 0) this.#logTimer ??= setTimeout(() => this.flush(), LOG_FLUSH_MS);
			});
	}
}
