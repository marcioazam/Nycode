// Debug Adapter Protocol client over a child process's stdio (audit finding 23): Content-Length
// framing, request/response correlation and an event waiter. Node only (no Bun.listen).

import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";

/** A DAP event or the body of a response. */
export type DapMessage = { type: string; seq: number; [key: string]: unknown };
type DapResponse = DapMessage & { request_seq: number; success: boolean; message?: string; body?: unknown };
type DapEvent = DapMessage & { event: string; body?: Record<string, unknown> };

/** Largest frame accepted from an adapter; a bigger Content-Length is a broken or hostile adapter. */
const MAX_FRAME_BYTES = 16 * 1024 * 1024;

/** One debug adapter process and its session. */
export class DapClient {
	private readonly child: ChildProcessWithoutNullStreams;
	private buffer = Buffer.alloc(0);
	private seq = 1;
	private readonly pending = new Map<number, { resolve: (r: DapResponse) => void; reject: (e: Error) => void }>();
	private readonly events: DapEvent[] = [];
	private eventWaiters: Array<() => void> = [];
	private exited: Error | undefined;
	/** Adapter stderr, kept for error messages (last 4 KB). */
	stderr = "";

	constructor(command: string, args: string[], cwd: string) {
		this.child = spawn(command, args, { cwd, stdio: ["pipe", "pipe", "pipe"] });
		this.child.stdout.on("data", (chunk: Buffer) => this.onData(chunk));
		this.child.stderr.on("data", (chunk: Buffer) => {
			this.stderr = (this.stderr + chunk.toString()).slice(-4096);
		});
		const fail = (error: Error) => {
			this.exited = error;
			for (const { reject } of this.pending.values()) reject(error);
			this.pending.clear();
			this.wakeEventWaiters();
		};
		this.child.on("error", fail);
		this.child.on("exit", (code) =>
			fail(new Error(`debug adapter exited (code ${code ?? "?"}) ${this.stderr.trim()}`.trim())),
		);
	}

	/** Send a request; resolves with the response body, rejects on failure or timeout. */
	async request(command: string, args: Record<string, unknown> = {}, timeoutMs = 30_000): Promise<unknown> {
		if (this.exited) throw this.exited;
		const seq = this.seq++;
		const body = Buffer.from(JSON.stringify({ seq, type: "request", command, arguments: args }));
		const response = new Promise<DapResponse>((resolve, reject) => {
			this.pending.set(seq, { resolve, reject });
			setTimeout(() => {
				if (this.pending.delete(seq)) reject(new Error(`${command}: no response in ${timeoutMs} ms`));
			}, timeoutMs).unref();
		});
		this.child.stdin.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]));
		const result = await response;
		if (!result.success) throw new Error(`${command} failed: ${result.message ?? "unknown error"}`);
		return result.body;
	}

	/** The first queued event whose name is in `names` (removed from the queue), waiting up to `timeoutMs`. */
	async waitForEvent(names: readonly string[], timeoutMs: number): Promise<DapEvent | undefined> {
		const deadline = Date.now() + timeoutMs;
		for (;;) {
			const index = this.events.findIndex((event) => names.includes(event.event));
			if (index >= 0) return this.events.splice(index, 1)[0];
			if (this.exited) return undefined;
			const remaining = deadline - Date.now();
			if (remaining <= 0) return undefined;
			await new Promise<void>((resolve) => {
				const timer = setTimeout(resolve, remaining);
				this.eventWaiters.push(() => {
					clearTimeout(timer);
					resolve();
				});
			});
		}
	}

	/** Output events received so far (program stdout/stderr), drained. */
	takeOutput(): string {
		const out: string[] = [];
		for (let i = this.events.length - 1; i >= 0; i--) {
			if (this.events[i].event !== "output") continue;
			out.unshift(String(this.events[i].body?.output ?? ""));
			this.events.splice(i, 1);
		}
		return out.join("");
	}

	/** Stop the adapter process. */
	kill(): void {
		this.child.kill();
	}

	private onData(chunk: Buffer): void {
		this.buffer = Buffer.concat([this.buffer, chunk]);
		for (;;) {
			const headerEnd = this.buffer.indexOf("\r\n\r\n");
			if (headerEnd < 0) return;
			const length = Number(/Content-Length:\s*(\d+)/i.exec(this.buffer.subarray(0, headerEnd).toString())?.[1]);
			if (!Number.isFinite(length) || length > MAX_FRAME_BYTES) {
				this.child.kill();
				return;
			}
			const start = headerEnd + 4;
			if (this.buffer.length < start + length) return;
			const raw = this.buffer.subarray(start, start + length).toString();
			this.buffer = this.buffer.subarray(start + length);
			let message: DapMessage;
			try {
				message = JSON.parse(raw) as DapMessage;
			} catch {
				continue; // wire input: a malformed frame is dropped
			}
			if (message.type === "response") {
				const response = message as DapResponse;
				this.pending.get(response.request_seq)?.resolve(response);
				this.pending.delete(response.request_seq);
			} else if (message.type === "event") {
				this.events.push(message as DapEvent);
				this.wakeEventWaiters();
			} else if (message.type === "request") {
				// Reverse requests (runInTerminal, startDebugging) are not supported: answer so the adapter goes on.
				const body = Buffer.from(
					JSON.stringify({
						seq: this.seq++,
						type: "response",
						request_seq: message.seq,
						success: false,
						command: message.command,
						message: "not supported",
					}),
				);
				this.child.stdin.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]));
			}
		}
	}

	private wakeEventWaiters(): void {
		const waiters = this.eventWaiters;
		this.eventWaiters = [];
		for (const wake of waiters) wake();
	}
}
