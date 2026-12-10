import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FileEntry } from "../../../../../src/core/session/session-manager.ts";
import { SessionManager } from "../../../../../src/core/session/session-manager.ts";

const USER_LINE = {
	type: "message",
	id: "a1b2c3d4",
	parentId: null,
	timestamp: "2025-01-01T00:00:01Z",
	message: { role: "user", content: "hi", timestamp: 1 },
};

function headerLine(version: number | undefined): string {
	return JSON.stringify({ type: "session", version, id: "sess", timestamp: "2025-01-01T00:00:00Z", cwd: "/tmp" });
}

describe("session format version on load", () => {
	let dir: string;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "session-version-"));
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	function writeSession(version: number | undefined): { file: string; content: string } {
		const file = join(dir, "s.jsonl");
		const content = `${headerLine(version)}\n${JSON.stringify(USER_LINE)}\n`;
		writeFileSync(file, content);
		return { file, content };
	}

	it.each([
		["a header without version (v1)", undefined, 1],
		["version 2", 2, 2],
	])("refuses %s and leaves the file as it was", (_name, version, shown) => {
		const { file, content } = writeSession(version);

		expect(() => SessionManager.open(file, dir)).toThrow(
			new RegExp(`^Unsupported old session format v${shown} \\(min supported: v3\\) in .*s\\.jsonl$`),
		);

		expect(readFileSync(file, "utf8")).toBe(content);
		expect(readdirSync(dir)).toEqual(["s.jsonl"]);
		expect(existsSync(`${file}.lock`)).toBe(false);
	});

	it("refuses entries held in memory under an old header and names the header id", () => {
		const entries = [JSON.parse(headerLine(2)), USER_LINE] as FileEntry[];

		expect(() => SessionManager.inMemory("/tmp", undefined, entries)).toThrow(
			"Unsupported old session format v2 (min supported: v3) in sess",
		);
	});

	it("loads version 3 as it is", () => {
		const { file, content } = writeSession(3);

		const session = SessionManager.open(file, dir);

		expect(session.getHeader()?.version).toBe(3);
		expect(session.getEntries().map((entry) => entry.id)).toEqual(["a1b2c3d4"]);
		session.dispose();
		expect(readFileSync(file, "utf8")).toBe(content);
		expect(readdirSync(dir)).toEqual(["s.jsonl"]);
	});
});
