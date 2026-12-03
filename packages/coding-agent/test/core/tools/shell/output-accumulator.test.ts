import type { WriteStream } from "node:fs";
import { Writable } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as outputFiles from "../../../../src/fs/output-files.ts";

vi.mock("../../../../src/fs/output-files.ts", async () => {
	const actual = await vi.importActual<typeof import("../../../../src/fs/output-files.ts")>(
		"../../../../src/fs/output-files.ts",
	);
	return {
		...actual,
		createOutputFileStream: vi.fn(actual.createOutputFileStream),
	};
});

import { OutputAccumulator } from "../../../../src/core/tools/shell/output-accumulator.ts";

function makeFailingWriteStream(mode: "on-write" | "on-final"): WriteStream {
	const stream = new Writable({
		write(_chunk, _encoding, callback) {
			if (mode === "on-write") {
				const err = Object.assign(new Error("ENOSPC: no space left on device"), { code: "ENOSPC" });
				queueMicrotask(() => callback(err));
				return;
			}
			callback();
		},
		final(callback) {
			if (mode === "on-final") {
				const err = Object.assign(new Error("EFBIG: file too large"), { code: "EFBIG" });
				queueMicrotask(() => callback(err));
				return;
			}
			callback();
		},
	});
	return stream as unknown as WriteStream;
}

describe("OutputAccumulator WriteStream error handling (S01R0-014)", () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	it("handles asynchronous WriteStream errors during append without uncaught exceptions", async () => {
		const createSpy = vi.mocked(outputFiles.createOutputFileStream);
		createSpy.mockImplementationOnce(() => ({
			path: "/tmp/mock-failed-output.log",
			stream: makeFailingWriteStream("on-write"),
		}));

		const acc = new OutputAccumulator({ maxBytes: 10, maxLines: 100 });
		acc.append(Buffer.from("first-chunk-exceeding-limit\n"));
		// Allow async write error event to fire before closeTempFile is called
		await new Promise((resolve) => setTimeout(resolve, 20));
		acc.append(Buffer.from("tail-line\n"));
		acc.finish();

		await expect(acc.closeTempFile()).resolves.toBeUndefined();

		const snapshot = acc.snapshot({ persistIfTruncated: true });
		expect(snapshot.fullOutputPath).toBeUndefined();
		expect(snapshot.content).toContain("tail-line");
		expect(createSpy).toHaveBeenCalledTimes(1);

		const full = await acc.readFullOutput(1024);
		expect(full.content).toContain("tail-line");
	});

	it("settles closeTempFile cleanly when WriteStream errors during close/flush", async () => {
		const createSpy = vi.mocked(outputFiles.createOutputFileStream);
		createSpy.mockImplementationOnce(() => ({
			path: "/tmp/mock-final-error-output.log",
			stream: makeFailingWriteStream("on-final"),
		}));

		const acc = new OutputAccumulator({ maxBytes: 10, maxLines: 100 });
		acc.append(Buffer.from("overflow-content-1234567890\n"));
		acc.finish();

		await expect(acc.closeTempFile()).resolves.toBeUndefined();
		expect(acc.snapshot().fullOutputPath).toBeUndefined();
	});

	it("degrades gracefully if creating the temp file throws synchronously", async () => {
		const createSpy = vi.mocked(outputFiles.createOutputFileStream);
		createSpy.mockImplementationOnce(() => {
			throw Object.assign(new Error("EROFS: read-only file system"), { code: "EROFS" });
		});

		const acc = new OutputAccumulator({ maxBytes: 10, maxLines: 100 });
		expect(() => acc.append(Buffer.from("0123456789abcdef\n"))).not.toThrow();
		acc.finish();
		await expect(acc.closeTempFile()).resolves.toBeUndefined();

		const snapshot = acc.snapshot({ persistIfTruncated: true });
		expect(snapshot.fullOutputPath).toBeUndefined();
		expect(snapshot.truncation.truncated).toBe(true);
		expect(snapshot.content).toContain("6789abcdef");
		expect(createSpy).toHaveBeenCalledTimes(1);

		const full = await acc.readFullOutput(1024);
		expect(full.content).toContain("0123456789abcdef");
	});
});
