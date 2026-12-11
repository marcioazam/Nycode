/** How much of a child's stderr is kept for its error message (the DOC's proposed value, L2-05). */
export const STDERR_TAIL_BYTES = 64 * 1024;

/** The last `maxBytes` bytes written to it: a noisy child cannot grow memory, and the end is what explains a failure. */
export class ByteTail {
	private tail: Buffer = Buffer.alloc(0);
	private readonly maxBytes: number;

	constructor(maxBytes: number) {
		this.maxBytes = maxBytes;
	}

	push(chunk: Buffer | string): void {
		const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
		const joined = this.tail.length === 0 ? bytes : Buffer.concat([this.tail, bytes]);
		this.tail = joined.length > this.maxBytes ? joined.subarray(joined.length - this.maxBytes) : joined;
	}

	toString(): string {
		return this.tail.toString();
	}
}
