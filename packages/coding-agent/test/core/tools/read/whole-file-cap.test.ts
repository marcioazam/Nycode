import { mkdtempSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createEditTool, createReadTool } from "../../../../src/core/tools/index.ts";

// L2-04: a file read whole into a Buffer is stat-ed first and refused above 64 MiB, naming size and cap.

const MIB = 1024 * 1024;
const OVER_CAP = /is 68157440 bytes.*64 MiB/;

describe("whole-file reads are capped at 64 MiB", () => {
	let dir: string;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "nycode-whole-cap-"));
	});
	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	/** A sparse file: the head is real, the rest is a hole, so the test writes almost nothing. */
	function sparse(name: string, head: Buffer, size: number): string {
		const file = join(dir, name);
		writeFileSync(file, head);
		truncateSync(file, size);
		return file;
	}

	it("read refuses a UTF-16 text file that must be loaded whole", async () => {
		const file = sparse("wide.txt", Buffer.from("\uFEFFhello\n", "utf16le"), 65 * MIB);
		await expect(
			createReadTool(dir).execute("c1", { path: file, offset: 1, limit: 5, allow_large: true }),
		).rejects.toThrow(OVER_CAP);
	});

	it("read refuses an image that must be loaded whole", async () => {
		const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
		const file = sparse("big.png", png, 65 * MIB);
		await expect(createReadTool(dir).execute("c2", { path: file })).rejects.toThrow(OVER_CAP);
	});

	it("read still reads a UTF-16 file below the cap", async () => {
		const file = join(dir, "small.txt");
		writeFileSync(file, Buffer.from("\uFEFFhello\n", "utf16le"));
		const result = await createReadTool(dir).execute("c3", { path: file });
		expect(result.content[0]).toMatchObject({ type: "text" });
	});

	it("edit refuses a file above the cap before loading it", async () => {
		const file = sparse("big.txt", Buffer.from("hello\n"), 65 * MIB);
		await expect(
			createEditTool(dir).execute("c4", { path: file, edits: [{ oldText: "hello", newText: "bye" }] }),
		).rejects.toThrow(OVER_CAP);
	});
});
