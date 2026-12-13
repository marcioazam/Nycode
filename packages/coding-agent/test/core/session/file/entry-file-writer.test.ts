import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FileEntry } from "../../../../src/core/session/entries/entry-types.ts";
import { createEntriesFile } from "../../../../src/core/session/file/entry-file-writer.ts";

let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-entry-writer-"));
});

afterEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});

const header = { type: "session", id: "s1", version: 3, timestamp: "t", cwd: "/x" } as unknown as FileEntry;
const message = (id: string) =>
	({ type: "label", id, parentId: null, timestamp: "t", label: "a" }) as unknown as FileEntry;
// JSON.stringify throws on a BigInt: a deterministic stand-in for a write that fails after the file was created.
const unwritable = { ...message("bad"), label: 1n } as unknown as FileEntry;

describe("createEntriesFile", () => {
	it("creates the file owner-only with one JSON line per entry", () => {
		const file = path.join(dir, "s.jsonl");

		const written = createEntriesFile(file, [header, message("m1")]);

		expect(fs.readFileSync(file, "utf8").trim().split("\n")).toHaveLength(2);
		expect(written.size).toBe(fs.statSync(file).size);
		if (process.platform !== "win32") expect(fs.statSync(file).mode & 0o777).toBe(0o600);
	});

	it("removes the partial file when a write fails, so the next attempt is not refused with EEXIST", () => {
		const file = path.join(dir, "s.jsonl");

		expect(() => createEntriesFile(file, [header, unwritable])).toThrow(TypeError);

		// Red without the cleanup: the header line stays behind and the retry throws EEXIST.
		expect(fs.existsSync(file)).toBe(false);
		expect(() => createEntriesFile(file, [header, message("m1")])).not.toThrow();
	});

	it("does not delete a file that already existed", () => {
		const file = path.join(dir, "s.jsonl");
		fs.writeFileSync(file, "keep\n");

		expect(() => createEntriesFile(file, [header])).toThrow(/EEXIST/);

		expect(fs.readFileSync(file, "utf8")).toBe("keep\n");
	});
});
