/**
 * Bash command execution with streaming support and cancellation.
 *
 * This module provides a unified bash execution implementation used by:
 * - AgentSession.executeBash() for interactive and RPC modes
 * - Direct calls from modes that need bash execution
 */

import type { WriteStream } from "node:fs";
import { unlink } from "node:fs/promises";
import { createOutputFileStream } from "../../fs/output-files.ts";
import { splitIncompleteAnsiSuffix, stripAnsi } from "../../text/ansi.ts";
import { sanitizeBinaryOutput } from "../../text/sanitize-invisible.ts";
import type { BashOperations } from "../tools/shell/bash.ts";
import { DEFAULT_MAX_SPILL_BYTES } from "../tools/shell/output-accumulator.ts";
import { DEFAULT_MAX_BYTES, truncateTail } from "../tools/truncate.ts";

// ============================================================================
// Types
// ============================================================================

export interface BashExecutorOptions {
	/** Callback for streaming output chunks (already sanitized) */
	onChunk?: (chunk: string) => void;
	/** AbortSignal for cancellation */
	signal?: AbortSignal;
}

export interface BashResult {
	/** Combined stdout + stderr output (sanitized, possibly truncated) */
	output: string;
	/** Process exit code (undefined if killed/cancelled) */
	exitCode: number | undefined;
	/** Whether the command was cancelled via signal */
	cancelled: boolean;
	/** Whether the output was truncated */
	truncated: boolean;
	/** Path to temp file containing full output (if output exceeded truncation threshold) */
	fullOutputPath?: string;
}

// ============================================================================
// Implementation
// ============================================================================

/**
 * Execute a bash command using custom BashOperations.
 * Used for remote execution (SSH, containers, etc.).
 */
export async function executeBashWithOperations(
	command: string,
	cwd: string,
	operations: BashOperations,
	options?: BashExecutorOptions,
): Promise<BashResult> {
	const outputChunks: string[] = [];
	let outputBytes = 0;
	let discardedOutput = false;
	const maxOutputBytes = DEFAULT_MAX_BYTES * 2;

	let tempFilePath: string | undefined;
	let tempFileStream: WriteStream | undefined;
	let spilledBytes = 0;
	let spillCapped = false;
	let spillDisabled = false;
	let totalBytes = 0;

	const disableSpill = () => {
		spillDisabled = true;
		const s = tempFileStream;
		const p = tempFilePath;
		tempFileStream = undefined;
		tempFilePath = undefined;
		if (s) {
			try {
				s.destroy();
			} catch {
				// Ignore secondary destroy errors.
			}
		}
		if (p) {
			void unlink(p).catch(() => {});
		}
	};

	const writeSpillText = (text: string) => {
		if (!tempFileStream || spillDisabled || spillCapped || !text) return;
		const bytes = Buffer.byteLength(text, "utf-8");
		const remaining = DEFAULT_MAX_SPILL_BYTES - spilledBytes;
		if (remaining <= 0) {
			spillCapped = true;
			return;
		}
		if (bytes <= remaining) {
			spilledBytes += bytes;
			tempFileStream.write(text);
			return;
		}
		const buf = Buffer.from(text, "utf-8").subarray(0, remaining);
		spilledBytes += buf.length;
		spillCapped = true;
		tempFileStream.write(buf);
		tempFileStream.write(`\n[nycode: disk spill truncated at ${DEFAULT_MAX_SPILL_BYTES} bytes]\n`);
	};

	const ensureTempFile = () => {
		if (tempFilePath || spillDisabled) {
			return;
		}
		try {
			const opened = createOutputFileStream("nycode-bash", ".log");
			opened.stream.on("error", disableSpill);
			tempFilePath = opened.path;
			tempFileStream = opened.stream;
			for (const chunk of outputChunks) {
				writeSpillText(chunk);
			}
		} catch {
			disableSpill();
		}
	};

	const decoder = new TextDecoder();
	// Unfinished escape sequence at the end of the previous chunk, completed by the next chunk.
	let pendingAnsi = "";

	const appendText = (rawText: string) => {
		// Sanitize: strip ANSI, replace binary garbage, normalize newlines
		const text = sanitizeBinaryOutput(stripAnsi(rawText)).replace(/\r/g, "");
		if (!text) {
			return;
		}

		// Start writing to temp file if exceeds threshold
		if (totalBytes > DEFAULT_MAX_BYTES) {
			ensureTempFile();
		}

		if (tempFileStream) {
			writeSpillText(text);
		}

		// Keep rolling buffer
		outputChunks.push(text);
		outputBytes += text.length;
		while (outputBytes > maxOutputBytes && outputChunks.length > 1) {
			const removed = outputChunks.shift()!;
			outputBytes -= removed.length;
			discardedOutput = true;
		}

		// Stream to callback
		if (options?.onChunk) {
			options.onChunk(text);
		}
	};

	const onData = (data: Buffer) => {
		totalBytes += data.length;
		const { complete, pending } = splitIncompleteAnsiSuffix(pendingAnsi + decoder.decode(data, { stream: true }));
		pendingAnsi = pending;
		appendText(complete);
	};

	const flushOutput = () => {
		const rest = pendingAnsi + decoder.decode();
		pendingAnsi = "";
		appendText(rest);
	};

	let exitCode: number | null = null;
	try {
		({ exitCode } = await operations.exec(command, cwd, { onData, signal: options?.signal }));
	} catch (err) {
		// An aborted command still returns the output it produced so far
		if (!options?.signal?.aborted) {
			tempFileStream?.end();
			throw err;
		}
	}

	flushOutput();
	const fullOutput = outputChunks.join("");
	const truncationResult = truncateTail(fullOutput);
	if (truncationResult.truncated) {
		ensureTempFile();
	}
	// wait for the flush: callers read fullOutputPath as soon as this resolves
	const stream = tempFileStream;
	if (stream) {
		await new Promise<void>((resolve) => {
			stream.once("error", () => {
				disableSpill();
				resolve();
			});
			stream.once("finish", resolve);
			stream.once("close", resolve);
			try {
				stream.end();
			} catch {
				disableSpill();
				resolve();
			}
		});
	}
	const cancelled = options?.signal?.aborted ?? false;

	return {
		output: truncationResult.truncated ? truncationResult.content : fullOutput,
		exitCode: cancelled ? undefined : (exitCode ?? undefined),
		cancelled,
		truncated: discardedOutput || truncationResult.truncated,
		fullOutputPath: spillDisabled ? undefined : tempFilePath,
	};
}
