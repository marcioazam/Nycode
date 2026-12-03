import type { WriteStream } from "node:fs";
import { open, unlink } from "node:fs/promises";
import { createOutputFileStream } from "../../../fs/output-files.ts";
import { DEFAULT_MAX_BYTES, DEFAULT_MAX_LINES, type TruncationResult, truncateTail } from "../truncate.ts";

/** Default disk spill ceiling per command (64 MiB) so runaway loops cannot exhaust disk space. */
export const DEFAULT_MAX_SPILL_BYTES = 64 * 1024 * 1024;

export interface OutputAccumulatorOptions {
	maxLines?: number;
	maxBytes?: number;
	maxSpillBytes?: number;
	tempFilePrefix?: string;
	tempFileDir?: string;
}

export interface OutputSnapshot {
	content: string;
	truncation: TruncationResult;
	fullOutputPath?: string;
}

export interface FullOutput {
	content: string;
	/** Whether `content` omits part of the output. */
	truncated: boolean;
}

function byteLength(text: string): number {
	return Buffer.byteLength(text, "utf-8");
}

/** Allocate an independent V8 string so `slice()` never pins a multi-megabyte parent buffer. */
function detachString(text: string): string {
	return text.length === 0 ? "" : Buffer.from(text, "utf-8").toString("utf-8");
}

/**
 * Incrementally tracks streaming output with bounded memory and bounded disk spill.
 *
 * Appends decode chunks with a streaming UTF-8 decoder, keeps only a decoded
 * tail for display snapshots, and opens a temp file when the full output needs
 * to be preserved. WriteStream errors (`ENOSPC`, `EIO`, `ENOENT`) are contained
 * cleanly without crashing the host process.
 */
export class OutputAccumulator {
	private readonly maxLines: number;
	private readonly maxBytes: number;
	private readonly maxRollingBytes: number;
	private readonly maxSpillBytes: number;
	private readonly tempFilePrefix: string;
	private readonly tempFileDir: string | undefined;
	private readonly decoder = new TextDecoder();

	private rawChunks: Buffer[] = [];
	private tailText = "";
	private tailBytes = 0;
	private tailStartsAtLineBoundary = true;
	private totalRawBytes = 0;
	private totalDecodedBytes = 0;
	private completedLines = 0;
	private totalLines = 0;
	private currentLineBytes = 0;
	private hasOpenLine = false;
	private finished = false;

	private tempFilePath: string | undefined;
	private tempFileStream: WriteStream | undefined;
	private spilledBytes = 0;
	private spillCapped = false;
	private spillDisabled = false;

	constructor(options: OutputAccumulatorOptions = {}) {
		this.maxLines = options.maxLines ?? DEFAULT_MAX_LINES;
		this.maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
		this.maxRollingBytes = Math.max(this.maxBytes * 2, 1);
		this.maxSpillBytes = Math.max(1024, options.maxSpillBytes ?? DEFAULT_MAX_SPILL_BYTES);
		this.tempFilePrefix = options.tempFilePrefix ?? "nycode-output";
		this.tempFileDir = options.tempFileDir;
	}

	append(data: Buffer): void {
		if (this.finished) {
			throw new Error("Cannot append to a finished output accumulator");
		}

		this.totalRawBytes += data.length;
		this.appendDecodedText(this.decoder.decode(data, { stream: true }));

		if (this.spillDisabled) {
			return;
		}
		if (this.tempFileStream || this.shouldUseTempFile()) {
			this.ensureTempFile();
			this.writeToSpill(data);
		} else if (data.length > 0) {
			this.rawChunks.push(Buffer.from(data));
		}
	}

	finish(): void {
		if (this.finished) {
			return;
		}
		this.finished = true;
		this.appendDecodedText(this.decoder.decode());
		if (!this.spillDisabled && this.shouldUseTempFile()) {
			this.ensureTempFile();
		}
	}

	snapshot(options: { persistIfTruncated?: boolean } = {}): OutputSnapshot {
		// Clipping drops the partial first line of the retained tail. When the tail is only the end of
		// one over-long line (plus blank lines), nothing is left, so show the end of that line instead.
		const clippedText = this.getSnapshotText();
		const snapshotText = clippedText.trim().length === 0 ? this.tailText : clippedText;
		const tailTruncation = truncateTail(snapshotText, {
			maxLines: this.maxLines,
			maxBytes: this.maxBytes,
		});
		const truncated = this.totalLines > this.maxLines || this.totalDecodedBytes > this.maxBytes;
		const truncatedBy = truncated
			? (tailTruncation.truncatedBy ?? (this.totalDecodedBytes > this.maxBytes ? "bytes" : "lines"))
			: null;
		const truncation: TruncationResult = {
			...tailTruncation,
			content: detachString(tailTruncation.content),
			truncated,
			truncatedBy,
			totalLines: this.totalLines,
			totalBytes: this.totalDecodedBytes,
			maxLines: this.maxLines,
			maxBytes: this.maxBytes,
		};

		if (options.persistIfTruncated && truncation.truncated && !this.spillDisabled) {
			this.ensureTempFile();
		}

		const fullOutputPath = this.spillDisabled ? undefined : this.tempFilePath;
		return {
			content: truncation.content,
			truncation,
			...(fullOutputPath === undefined ? {} : { fullOutputPath }),
		};
	}

	async closeTempFile(): Promise<void> {
		if (!this.tempFileStream) {
			return;
		}

		const stream = this.tempFileStream;
		this.tempFileStream = undefined;

		await new Promise<void>((resolve) => {
			const cleanup = () => {
				stream.off("error", onError);
				stream.off("finish", onFinish);
				stream.off("close", onFinish);
			};
			const onError = () => {
				cleanup();
				this.disableSpill();
				resolve();
			};
			const onFinish = () => {
				cleanup();
				resolve();
			};
			stream.once("error", onError);
			stream.once("finish", onFinish);
			stream.once("close", onFinish);
			try {
				stream.end();
			} catch {
				onError();
			}
		});
	}

	/**
	 * The complete output, for callers that can take more than the display snapshot. Call after
	 * `finish()` and `closeTempFile()`. Output longer than `maxBytes` raw bytes keeps its first and
	 * last `maxBytes / 2` bytes around an omission marker.
	 */
	async readFullOutput(maxBytes: number): Promise<FullOutput> {
		if (!this.tempFilePath || this.spillDisabled) {
			if (this.rawChunks.length > 0) {
				return {
					content: detachString(new TextDecoder().decode(Buffer.concat(this.rawChunks))),
					truncated: this.totalDecodedBytes > byteLength(this.tailText),
				};
			}
			const truncated = this.totalDecodedBytes > byteLength(this.tailText);
			return { content: detachString(this.tailText), truncated };
		}
		let file: Awaited<ReturnType<typeof open>>;
		try {
			file = await open(this.tempFilePath, "r");
		} catch {
			this.disableSpill();
			return { content: detachString(this.tailText), truncated: true };
		}
		try {
			const size = (await file.stat()).size;
			if (size <= maxBytes && !this.spillCapped) {
				return { content: detachString(new TextDecoder().decode(await file.readFile())), truncated: false };
			}
			if (size <= maxBytes) {
				return { content: detachString(new TextDecoder().decode(await file.readFile())), truncated: true };
			}
			const headBytes = Math.floor(maxBytes / 2);
			const tailBytes = maxBytes - headBytes;
			const head = Buffer.alloc(headBytes);
			const tail = Buffer.alloc(tailBytes);
			await file.read(head, 0, headBytes, 0);
			await file.read(tail, 0, tailBytes, size - tailBytes);
			// Cut at character boundaries: streaming decode holds back an incomplete trailing sequence,
			// and the tail skips leading continuation bytes.
			const headText = new TextDecoder().decode(head, { stream: true });
			let tailStart = 0;
			while (tailStart < tail.length && ((tail[tailStart] ?? 0) & 0xc0) === 0x80) tailStart++;
			const tailText = new TextDecoder().decode(tail.subarray(tailStart));
			const omitted = Math.max(this.totalRawBytes, size) - headBytes - tailBytes;
			return {
				content: detachString(`${headText}\n\n[... ${omitted} bytes omitted ...]\n\n${tailText}`),
				truncated: true,
			};
		} finally {
			await file.close();
		}
	}

	getLastLineBytes(): number {
		return this.currentLineBytes;
	}

	private appendDecodedText(text: string): void {
		if (text.length === 0) {
			return;
		}

		const bytes = byteLength(text);
		this.totalDecodedBytes += bytes;
		this.tailText += text;
		this.tailBytes += bytes;
		if (this.tailBytes > this.maxRollingBytes * 2) {
			this.trimTail();
		}

		let newlines = 0;
		let lastNewline = -1;
		for (let i = text.indexOf("\n"); i !== -1; i = text.indexOf("\n", i + 1)) {
			newlines++;
			lastNewline = i;
		}
		if (newlines === 0) {
			this.currentLineBytes += bytes;
			this.hasOpenLine = true;
		} else {
			this.completedLines += newlines;
			const tail = detachString(text.slice(lastNewline + 1));
			this.currentLineBytes = byteLength(tail);
			this.hasOpenLine = tail.length > 0;
		}
		this.totalLines = this.completedLines + (this.hasOpenLine ? 1 : 0);
	}

	private trimTail(): void {
		const buffer = Buffer.from(this.tailText, "utf-8");
		if (buffer.length <= this.maxRollingBytes) {
			this.tailBytes = buffer.length;
			return;
		}

		let start = buffer.length - this.maxRollingBytes;
		while (start < buffer.length && ((buffer[start] ?? 0) & 0xc0) === 0x80) {
			start++;
		}

		this.tailStartsAtLineBoundary = start === 0 ? this.tailStartsAtLineBoundary : buffer[start - 1] === 0x0a;
		this.tailText = Buffer.from(buffer.subarray(start)).toString("utf-8");
		this.tailBytes = byteLength(this.tailText);
	}

	private getSnapshotText(): string {
		if (this.tailStartsAtLineBoundary) {
			return this.tailText;
		}

		const firstNewline = this.tailText.indexOf("\n");
		return firstNewline === -1 ? this.tailText : detachString(this.tailText.slice(firstNewline + 1));
	}

	private shouldUseTempFile(): boolean {
		return (
			this.totalRawBytes > this.maxBytes || this.totalDecodedBytes > this.maxBytes || this.totalLines > this.maxLines
		);
	}

	private disableSpill(): void {
		this.spillDisabled = true;
		const stream = this.tempFileStream;
		const path = this.tempFilePath;
		this.tempFileStream = undefined;
		this.tempFilePath = undefined;
		this.rawChunks = [];
		if (stream) {
			try {
				stream.destroy();
			} catch {
				// Ignore secondary destroy errors on failed streams.
			}
		}
		if (path) {
			void unlink(path).catch(() => {});
		}
	}

	private writeToSpill(chunk: Buffer): void {
		if (!this.tempFileStream || this.spillDisabled || this.spillCapped || chunk.length === 0) {
			return;
		}
		const remaining = this.maxSpillBytes - this.spilledBytes;
		if (remaining <= 0) {
			this.spillCapped = true;
			return;
		}
		if (chunk.length <= remaining) {
			this.spilledBytes += chunk.length;
			this.tempFileStream.write(chunk);
			return;
		}
		const slice = chunk.subarray(0, remaining);
		this.spilledBytes += slice.length;
		this.spillCapped = true;
		this.tempFileStream.write(slice);
		this.tempFileStream.write(`\n[nycode: disk spill truncated at ${this.maxSpillBytes} bytes]\n`);
	}

	private ensureTempFile(): void {
		if (this.tempFilePath || this.spillDisabled) {
			return;
		}
		try {
			const { path, stream } = createOutputFileStream(this.tempFilePrefix, ".log", this.tempFileDir);
			stream.on("error", () => {
				this.disableSpill();
			});
			this.tempFilePath = path;
			this.tempFileStream = stream;
			for (const chunk of this.rawChunks) {
				this.writeToSpill(chunk);
			}
			this.rawChunks = [];
		} catch {
			this.disableSpill();
		}
	}
}
