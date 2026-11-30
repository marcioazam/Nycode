import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, test } from "vitest";
import {
	archivePathForSession,
	COMPACTION_FOLD_ENTRY,
	DEFAULT_LAYERED_FOLD_SETTINGS,
	executeLayeredFold,
	extractOpenObjectives,
	planLayeredFold,
	readArchiveBlock,
	resolveLayeredFoldSettings,
	verifyArchiveBlock,
} from "../../../src/core/compaction/index.ts";
import type { SessionEntry } from "../../../src/core/session-manager.ts";

const tempDirs: string[] = [];

function makeTempDir(): string {
	const dir = mkdtempSync(join(tmpdir(), "layered-fold-"));
	tempDirs.push(dir);
	return dir;
}

afterEach(() => {
	while (tempDirs.length > 0) {
		rmSync(tempDirs.pop()!, { recursive: true, force: true });
	}
});

function userEntry(id: string, parentId: string | null, text: string): SessionEntry {
	return {
		type: "message",
		id,
		parentId,
		timestamp: "2026-11-29T00:00:00.000Z",
		message: { role: "user", content: text, timestamp: 1 },
	};
}

function assistantTextEntry(id: string, parentId: string | null, text: string): SessionEntry {
	return {
		type: "message",
		id,
		parentId,
		timestamp: "2026-11-29T00:00:00.000Z",
		message: {
			role: "assistant",
			content: [{ type: "text", text }],
			api: "anthropic-messages",
			provider: "anthropic",
			model: "claude-sonnet-4-5",
			usage: {
				input: 100,
				output: 50,
				cacheRead: 0,
				cacheWrite: 0,
				totalTokens: 150,
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
			},
			stopReason: "stop",
			timestamp: 2,
		},
	};
}

function assistantToolCallEntry(id: string, parentId: string | null, callId: string, toolName: string): SessionEntry {
	return {
		type: "message",
		id,
		parentId,
		timestamp: "2026-11-29T00:00:00.000Z",
		message: {
			role: "assistant",
			content: [{ type: "toolCall", id: callId, name: toolName, arguments: { path: "src/a.ts" } }],
			api: "anthropic-messages",
			provider: "anthropic",
			model: "claude-sonnet-4-5",
			usage: {
				input: 100,
				output: 50,
				cacheRead: 0,
				cacheWrite: 0,
				totalTokens: 150,
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
			},
			stopReason: "toolUse",
			timestamp: 2,
		},
	};
}

function toolResultEntry(id: string, parentId: string | null, callId: string, text: string): SessionEntry {
	return {
		type: "message",
		id,
		parentId,
		timestamp: "2026-11-29T00:00:00.000Z",
		message: {
			role: "toolResult",
			toolCallId: callId,
			toolName: "read",
			content: [{ type: "text", text }],
			isError: false,
			timestamp: 3,
		},
	};
}

describe("layered tier-1 fold", () => {
	test("opt-in disabled by default and enabled via env or settings", () => {
		assert.equal(resolveLayeredFoldSettings(undefined, {}).enabled, false);
		assert.equal(resolveLayeredFoldSettings(undefined, { NYCODE_LAYERED_FOLD: "1" }).enabled, true);
		assert.equal(resolveLayeredFoldSettings({ compaction: { layeredFold: true } } as never, {}).enabled, true);
	});

	test("protects first and last user messages, preserves toolCall/toolResult pairs, and archives with SHA-256", async () => {
		const big = "x".repeat(4000); // ~1000 tokens
		const entries: SessionEntry[] = [
			userEntry("u1", null, "First user prompt that must remain protected"),
			assistantToolCallEntry("a1", "u1", "tc1", "read"),
			toolResultEntry("tr1", "a1", "tc1", `result 1 ${big}`),
			assistantTextEntry("a2", "tr1", `analysis 1 ${big}`),
			userEntry("u2", "a2", `second turn ${big}`),
			assistantToolCallEntry("a3", "u2", "tc2", "read"),
			toolResultEntry("tr2", "a3", "tc2", `result 2 ${big}`),
			userEntry("u3", "tr2", "Final recent user prompt that must stay protected"),
			assistantTextEntry("a4", "u3", "Recent assistant reply"),
		];

		const decision = planLayeredFold({
			entries,
			contextWindow: 200_000,
			settings: {
				...DEFAULT_LAYERED_FOLD_SETTINGS,
				enabled: true,
				growthThresholdTokens: 1500,
				minFoldTokens: 1000,
				keepRecentTokens: 200,
			},
		});

		assert.equal(decision.kind, "fold");
		if (decision.kind === "fold") {
			assert.notEqual(decision.startEntryId, "u1", "first user message must stay protected");
			assert.notEqual(decision.endEntryId, "u3", "last user message must stay protected");
			assert.notEqual(decision.endEntryId, "a3", "must not cut between toolCall a3 and toolResult tr2");
			// Because u3+a4 < keepRecentTokens (200), tr2 is pulled into the recent window along with its paired toolCall a3,
			// so the fold stops cleanly at u2 without ever splitting (a3, tr2) or (a1, tr1).
			assert.equal(decision.startEntryId, "a1");
			assert.equal(decision.endEntryId, "u2");

			const dir = makeTempDir();
			const archivePath = archivePathForSession(dir, "sess-fold-1");
			const record = await executeLayeredFold({
				entries,
				decision,
				archivePath,
				summarize: async (_msgs, prompt) => {
					assert.match(prompt, /TASK AS OF THIS BLOCK:/);
					assert.match(prompt, /Open objectives:/);
					return [
						"TASK AS OF THIS BLOCK:",
						"Read src/a.ts:10 and analyzed initial state.",
						"",
						"Open objectives:",
						"- Finish migrating handler in src/a.ts:42",
						"- Run regression tests",
					].join("\n");
				},
			});

			assert.equal(record.foldId, "b1");
			assert.equal(record.tier, 1);
			assert.deepEqual(record.openObjectives, ["Finish migrating handler in src/a.ts:42", "Run regression tests"]);

			const stored = readArchiveBlock(archivePath, "b1");
			assert.ok(stored);
			assert.equal(stored.sha256, record.sha256);
			assert.equal(verifyArchiveBlock(stored), true);
		}

		// When the recent tail already exceeds keepRecentTokens, (a3, tr2) stays paired inside the folded span
		const decisionWithBigRecent = planLayeredFold({
			entries: [
				...entries.slice(0, 7),
				userEntry("u3", "tr2", `Final recent user prompt ${"r".repeat(1200)}`),
				assistantTextEntry("a4", "u3", "Recent assistant reply"),
			],
			contextWindow: 200_000,
			settings: {
				...DEFAULT_LAYERED_FOLD_SETTINGS,
				enabled: true,
				growthThresholdTokens: 1500,
				minFoldTokens: 1000,
				keepRecentTokens: 200,
			},
		});
		assert.equal(decisionWithBigRecent.kind, "fold");
		if (decisionWithBigRecent.kind === "fold") {
			assert.equal(decisionWithBigRecent.startEntryId, "a1");
			assert.equal(decisionWithBigRecent.endEntryId, "tr2");
		}
	});

	test("ignores folds from other branches (fork / session_tree isolation) and escalates under context pressure", () => {
		const big = "z".repeat(4000);
		const branchA: SessionEntry[] = [
			userEntry("u1", null, "root"),
			assistantTextEntry("a1", "u1", big),
			userEntry("u2", "a1", big),
			assistantTextEntry("a2", "u2", big),
			userEntry("u3", "a2", "latest"),
		];
		// A fold custom entry referencing entry IDs from another branch is ignored
		const branchWithForeignFold: SessionEntry[] = [
			...branchA,
			{
				type: "custom",
				id: "cf-foreign",
				parentId: "u3",
				timestamp: "2026-11-29T00:00:00.000Z",
				customType: COMPACTION_FOLD_ENTRY,
				data: {
					foldId: "b9",
					tier: 1,
					startEntryId: "other-branch-1",
					endEntryId: "other-branch-2",
					originalTokens: 1000,
					summaryTokens: 100,
					summary: "other branch",
					openObjectives: [],
					archiveOffset: 0,
					archiveBytes: 50,
					sha256: "a".repeat(64),
				},
			},
		];

		const d1 = planLayeredFold({
			entries: branchWithForeignFold,
			contextWindow: 200_000,
			settings: {
				...DEFAULT_LAYERED_FOLD_SETTINGS,
				enabled: true,
				growthThresholdTokens: 1500,
				minFoldTokens: 1000,
				keepRecentTokens: 100,
			},
		});
		assert.equal(d1.kind, "fold");

		// Under high context pressure, escalates to global compaction
		const escalated = planLayeredFold({
			entries: branchA,
			contextWindow: 18_000,
			reserveTokens: 16_000,
			settings: {
				...DEFAULT_LAYERED_FOLD_SETTINGS,
				enabled: true,
				growthThresholdTokens: 1500,
				minFoldTokens: 1000,
				keepRecentTokens: 100,
			},
		});
		assert.deepEqual(escalated, { kind: "escalate_global_compaction", reason: "context_pressure" });
	});

	test("extractOpenObjectives parses bullets and ignores (none)", () => {
		assert.deepEqual(extractOpenObjectives("Open objectives:\n- (none)\n"), []);
		assert.deepEqual(extractOpenObjectives("## Open Objectives\n1. Ship fix\n- Verify cache\n"), [
			"Ship fix",
			"Verify cache",
		]);
	});
});
