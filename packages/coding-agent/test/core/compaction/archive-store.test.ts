import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentMessage } from "@nycode/agent-core";
import { afterEach, describe, test } from "vitest";
import {
	appendArchiveBlock,
	archivePathForSession,
	materializeToTempFile,
	readArchiveBlock,
	searchArchive,
	verifyArchiveBlock,
} from "../../../src/core/compaction/archive-store.ts";

const tempDirs: string[] = [];

function makeTempDir(prefix = "archive-store-"): string {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	tempDirs.push(dir);
	return dir;
}

afterEach(() => {
	while (tempDirs.length > 0) {
		rmSync(tempDirs.pop()!, { recursive: true, force: true });
	}
});

describe("compaction NDJSON archive store", () => {
	test("appends blocks with 0o600 permissions, verifies SHA-256, searches, and materializes read-only without mutating messages", () => {
		const dir = makeTempDir();
		const archivePath = archivePathForSession(dir, "session-42");

		const liveMessages: AgentMessage[] = [
			{ role: "user", content: "Investigate ERR_SQLITE_BUSY in src/db.ts:91", timestamp: 1 },
			{
				role: "assistant",
				content: [{ type: "text", text: "Found busy_timeout missing at src/db.ts:91" }],
				api: "anthropic-messages",
				provider: "anthropic",
				model: "claude-sonnet-4-5",
				usage: {
					input: 10,
					output: 10,
					cacheRead: 0,
					cacheWrite: 0,
					totalTokens: 20,
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
				},
				stopReason: "stop",
				timestamp: 2,
			},
		];
		const snapshotBefore = JSON.stringify(liveMessages);

		const first = appendArchiveBlock(archivePath, {
			foldId: "b1",
			startEntryId: "e1",
			endEntryId: "e2",
			tokenEstimate: 500,
			messages: liveMessages,
		});
		const second = appendArchiveBlock(archivePath, {
			foldId: "b2",
			startEntryId: "e3",
			endEntryId: "e4",
			tokenEstimate: 600,
			messages: [{ role: "user", content: "Check unrelated cache telemetry", timestamp: 3 }],
		});

		assert.equal(statSync(archivePath).mode & 0o777, 0o600);
		assert.equal(first.archiveOffset, 0);
		assert.equal(second.archiveOffset, first.archiveBytes);

		const loaded = readArchiveBlock(archivePath, "b1");
		assert.ok(loaded);
		assert.equal(verifyArchiveBlock(loaded), true);

		const hits = searchArchive(archivePath, "ERR_SQLITE_BUSY db.ts:91");
		assert.equal(hits.length, 1);
		assert.equal(hits[0]!.foldId, "b1");
		assert.match(hits[0]!.excerpt, /ERR_SQLITE_BUSY/);

		const viewDir = makeTempDir("archive-view-");
		const materialized = materializeToTempFile(archivePath, "b1", { tempDir: viewDir });
		assert.equal(materialized.sha256, first.payload.sha256);
		assert.equal(statSync(materialized.filePath).mode & 0o777, 0o400);
		const diskText = readFileSync(materialized.filePath, "utf-8");
		assert.match(diskText, /ERR_SQLITE_BUSY/);
		assert.match(diskText, /busy_timeout missing at src\/db\.ts:91/);

		// Live messages array was never mutated
		assert.equal(JSON.stringify(liveMessages), snapshotBefore);
	});

	test("refuses symlinks and detects tampered archive lines via SHA-256", () => {
		const dir = makeTempDir();
		const realFile = join(dir, "real.ndjson");
		const linkFile = join(dir, "link.archive.ndjson");
		writeFileSync(realFile, "");
		symlinkSync(realFile, linkFile);

		assert.throws(
			() =>
				appendArchiveBlock(linkFile, {
					foldId: "b1",
					startEntryId: "e1",
					endEntryId: "e2",
					tokenEstimate: 100,
					messages: [{ role: "user", content: "hi", timestamp: 1 }],
				}),
			/Refusing symlink/,
		);
		assert.throws(() => readArchiveBlock(linkFile, "b1"), /Refusing symlink/);

		const archivePath = archivePathForSession(dir, "tamper-test");
		appendArchiveBlock(archivePath, {
			foldId: "b1",
			startEntryId: "e1",
			endEntryId: "e2",
			tokenEstimate: 100,
			messages: [{ role: "user", content: "original", timestamp: 1 }],
		});
		const tampered = readFileSync(archivePath, "utf-8").replace("original", "tampered");
		writeFileSync(archivePath, tampered, { mode: 0o600 });
		assert.throws(() => readArchiveBlock(archivePath, "b1"), /integrity check failed/);
	});
});
