import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI } from "../../src/core/extensions/types.ts";
import chatMarginExtension from "../../src/extensions/chat-margin/index.ts";
import footerExtension from "../../src/extensions/footer/index.ts";
import { enabled as prefixCache1hEnabled } from "../../src/extensions/prefix-cache-1h/index.ts";
import statusLineExtension from "../../src/extensions/status-line/index.ts";
import { childCacheRetentionEnv } from "../../src/extensions/subagent/core/child.ts";
import {
	checkProcessOwnerLiveness,
	createSessionScratchDir,
	type ProcessIdentityProbe,
	parseProcStatStartToken,
	releaseSessionScratchDir,
	sweepOrphanScratchDirs,
} from "../../src/extensions/subagent/core/hardening/scratch.ts";
import type { BackgroundRun } from "../../src/extensions/subagent/fleet/background.ts";
import {
	BACKGROUND_HANDOFF_SYMBOL,
	clearBackgroundHandoff,
	peekBackgroundHandoff,
	preserveBackgroundHandoff,
	reattachBackgroundHandoff,
} from "../../src/extensions/subagent/fleet/outbox/reload-handoff.ts";
import { planAbortRecovery } from "../../src/extensions/subagent/respawn/abort-recovery.ts";

describe("subagent hardening (Achado 06)", () => {
	const tempDirs: string[] = [];
	const savedSubagentEnv = process.env.NYCODE_SUBAGENT;

	afterEach(() => {
		clearBackgroundHandoff();
		if (savedSubagentEnv === undefined) delete process.env.NYCODE_SUBAGENT;
		else process.env.NYCODE_SUBAGENT = savedSubagentEnv;
		for (const dir of tempDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	describe("cacheRetention: short propagation and prefix-cache-1h", () => {
		it("defaults ephemeral subagents to NYCODE_CACHE_RETENTION=short and respects override", () => {
			expect(childCacheRetentionEnv({})).toEqual({ NYCODE_CACHE_RETENTION: "short" });
			expect(childCacheRetentionEnv({ NYCODE_SUBAGENT_CACHE_RETENTION: "long" })).toEqual({
				NYCODE_CACHE_RETENTION: "long",
			});
			expect(childCacheRetentionEnv({ NYCODE_SUBAGENT_CACHE_RETENTION: "none" })).toEqual({
				NYCODE_CACHE_RETENTION: "none",
			});
			expect(childCacheRetentionEnv({ NYCODE_SUBAGENT_CACHE_RETENTION: "invalid" })).toEqual({
				NYCODE_CACHE_RETENTION: "short",
			});
		});

		it("skips 1h prefix cache when NYCODE_CACHE_RETENTION is short or none", () => {
			expect(prefixCache1hEnabled(true, "auto", { NYCODE_CACHE_RETENTION: "short" })).toBe(false);
			expect(prefixCache1hEnabled(true, true, { NYCODE_CACHE_RETENTION: "short" })).toBe(false);
			expect(prefixCache1hEnabled(true, true, { NYCODE_CACHE_RETENTION: "none" })).toBe(false);
			expect(prefixCache1hEnabled(true, "auto", { NYCODE_CACHE_RETENTION: "long" })).toBe(true);
			expect(prefixCache1hEnabled(false, true, { NYCODE_SUBAGENT: "1", NYCODE_CACHE_RETENTION: "long" })).toBe(true);
			expect(prefixCache1hEnabled(true, true, { NYCODE_SUBAGENT: "1" })).toBe(false);
		});
	});

	describe("visual chrome early-return in NYCODE_SUBAGENT=1", () => {
		it("registers zero handlers for footer, chat-margin, and status-line inside subagents", () => {
			process.env.NYCODE_SUBAGENT = "1";
			const on = vi.fn();
			const eventsOn = vi.fn();
			const stubApi = {
				on,
				events: { on: eventsOn, emit: vi.fn() },
				getSettings: () => ({}),
			} as unknown as ExtensionAPI;

			footerExtension(stubApi);
			chatMarginExtension(stubApi);
			statusLineExtension(stubApi);

			expect(on).not.toHaveBeenCalled();
			expect(eventsOn).not.toHaveBeenCalled();
		});
	});

	describe("per-session scratch TMPDIR and safe orphan sweep", () => {
		it("parses Linux /proc/<pid>/stat field 22 even when comm contains spaces and parens", () => {
			const stat = "1234 (my (weird) proc) S 1 1234 1234 0 -1 4194304 10 0 0 0 1 2 0 0 20 0 1 0 987654 100 10";
			expect(parseProcStatStartToken(stat)).toBe("proc:987654");
			expect(parseProcStatStartToken("malformed")).toBeUndefined();
		});

		it("creates 0o700 scratch dir with manifest and sweeps only provably dead owners", () => {
			const base = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-scratch-test-"));
			tempDirs.push(base);

			const deadProbe: ProcessIdentityProbe = {
				signalZero: () => "alive",
				readStartToken: (pid) => `tok-${pid}-old`,
			};
			const esrchLease = createSessionScratchDir(base, 40001, deadProbe);
			const recycledLease = createSessionScratchDir(base, 40002, deadProbe);
			const aliveLease = createSessionScratchDir(base, 40003, deadProbe);
			const unverifiableLease = createSessionScratchDir(base, 40004, deadProbe);
			const noManifestDir = path.join(base, "nycode-scratch-99999-deadbeef");
			fs.mkdirSync(noManifestDir, { mode: 0o700 });

			const mode = fs.statSync(esrchLease.dir).mode & 0o777;
			expect(mode).toBe(0o700);

			const sweepProbe: ProcessIdentityProbe = {
				signalZero(pid) {
					if (pid === 40001) return "esrch";
					return "alive";
				},
				readStartToken(pid) {
					if (pid === 40002) return "tok-40002-NEW"; // PID recycled
					if (pid === 40003) return "tok-40003-old"; // same live process
					return undefined; // unverifiable -> fail-closed
				},
			};

			expect(checkProcessOwnerLiveness(40001, esrchLease.processStartToken, sweepProbe)).toEqual({
				kind: "dead",
				reason: "esrch",
			});
			expect(checkProcessOwnerLiveness(40002, recycledLease.processStartToken, sweepProbe)).toEqual({
				kind: "dead",
				reason: "pid_recycled",
			});
			expect(checkProcessOwnerLiveness(40003, aliveLease.processStartToken, sweepProbe)).toEqual({ kind: "alive" });
			expect(checkProcessOwnerLiveness(40004, unverifiableLease.processStartToken, sweepProbe).kind).toBe(
				"unverifiable",
			);

			const result = sweepOrphanScratchDirs(base, { probe: sweepProbe });
			expect(result.removed).toContain(esrchLease.dir);
			expect(result.removed).toContain(recycledLease.dir);
			expect(result.kept).toContain(aliveLease.dir);
			expect(result.kept).toContain(unverifiableLease.dir);
			expect(result.kept).toContain(noManifestDir);
			expect(fs.existsSync(esrchLease.dir)).toBe(false);
			expect(fs.existsSync(recycledLease.dir)).toBe(false);
			expect(fs.existsSync(aliveLease.dir)).toBe(true);
			expect(fs.existsSync(unverifiableLease.dir)).toBe(true);
			expect(fs.existsSync(noManifestDir)).toBe(true);

			releaseSessionScratchDir(aliveLease);
			expect(fs.existsSync(aliveLease.dir)).toBe(false);
		});
	});

	describe("planAbortRecovery", () => {
		it("grants at most 1 recovery attempt for empty provider-or-compaction aborts with no open tool calls", () => {
			expect(
				planAbortRecovery({
					abortSource: "provider-or-compaction",
					hasOpenToolCalls: false,
					hasAssistantText: false,
					recoveryAttempts: 0,
					budgetExhausted: false,
				}),
			).toEqual({ kind: "recover", reason: "empty provider-or-compaction abort with no open tool calls" });

			// 2nd attempt denied
			expect(
				planAbortRecovery({
					abortSource: "provider-or-compaction",
					hasOpenToolCalls: false,
					hasAssistantText: false,
					recoveryAttempts: 1,
					budgetExhausted: false,
				}).kind,
			).toBe("skip");
		});

		it("never recovers user aborts, timeouts, open tool calls, non-empty assistant text, or exhausted budget", () => {
			expect(
				planAbortRecovery({
					abortSource: "user",
					hasOpenToolCalls: false,
					hasAssistantText: false,
					recoveryAttempts: 0,
					budgetExhausted: false,
				}).kind,
			).toBe("skip");
			expect(
				planAbortRecovery({
					abortSource: "timeout",
					hasOpenToolCalls: false,
					hasAssistantText: false,
					recoveryAttempts: 0,
					budgetExhausted: false,
				}).kind,
			).toBe("skip");
			expect(
				planAbortRecovery({
					abortSource: "provider-or-compaction",
					hasOpenToolCalls: true,
					hasAssistantText: false,
					recoveryAttempts: 0,
					budgetExhausted: false,
				}).kind,
			).toBe("skip");
			expect(
				planAbortRecovery({
					abortSource: "provider-or-compaction",
					hasOpenToolCalls: false,
					hasAssistantText: true,
					recoveryAttempts: 0,
					budgetExhausted: false,
				}).kind,
			).toBe("skip");
			expect(
				planAbortRecovery({
					abortSource: "provider-or-compaction",
					hasOpenToolCalls: false,
					hasAssistantText: false,
					recoveryAttempts: 0,
					budgetExhausted: true,
				}).kind,
			).toBe("skip");
		});
	});

	describe("background reload handoff", () => {
		it("preserves live background handles via global Symbol across reload and reattaches on session_start", () => {
			const liveRun: BackgroundRun = {
				id: "bg-11112222",
				agent: "Explore",
				task: "scan repo",
				state: "running",
				live: true,
				turns: 1,
				sessionId: "sess-1",
				spawn: { command: "node", args: [], cwd: process.cwd() },
			};
			const doneRun: BackgroundRun = {
				id: "bg-33334444",
				agent: "Explore",
				task: "done task",
				state: "done",
				live: false,
				turns: 2,
				sessionId: "sess-2",
				spawn: { command: "node", args: [], cwd: process.cwd() },
			};

			const saved = preserveBackgroundHandoff([liveRun, doneRun]);
			expect(saved.generation).toBe(1);
			expect(saved.entries).toHaveLength(1);
			expect(saved.entries[0].id).toBe("bg-11112222");
			expect((globalThis as Record<symbol, unknown>)[BACKGROUND_HANDOFF_SYMBOL]).toBe(saved);
			expect(peekBackgroundHandoff()?.entries[0].id).toBe("bg-11112222");

			const attached = reattachBackgroundHandoff([liveRun, doneRun]);
			expect(attached?.generation).toBe(1);
			expect(attached?.reattached).toHaveLength(1);
			expect(attached?.reattached[0].id).toBe("bg-11112222");
			expect(peekBackgroundHandoff()).toBeUndefined();
		});
	});
});
