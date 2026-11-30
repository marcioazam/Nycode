import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	computeDeadlineCheckpointMs,
	scheduleDeadline,
	sendDeadlineCheckpointSteer,
} from "../../src/extensions/subagent/core/hardening/deadline.ts";
import { readInbox } from "../../src/extensions/subagent/fleet/store.ts";
import { allowedAgents } from "../../src/extensions/subagent/routing/capabilities.ts";
import {
	CAPABILITY_CEILING_ENV,
	ceilingChildEnv,
	clampThinkingLevel,
	intersectCapabilityCeilings,
	parseCapabilityCeiling,
	type SubagentCapabilityCeiling,
} from "../../src/extensions/subagent/routing/ceiling/ceiling.ts";

describe("subagent deadline checkpoint and capability ceiling (Achado 15)", () => {
	const tempDirs: string[] = [];

	afterEach(() => {
		vi.useRealTimers();
		for (const dir of tempDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	describe("deadline checkpoint steer", () => {
		it("computes checkpoint at timeoutMs - min(30_000, floor(timeoutMs * 0.2))", () => {
			expect(computeDeadlineCheckpointMs(10_000)).toBe(8_000);
			expect(computeDeadlineCheckpointMs(60_000)).toBe(48_000);
			expect(computeDeadlineCheckpointMs(300_000)).toBe(270_000);
			expect(computeDeadlineCheckpointMs(0)).toBe(0);
		});

		it("fires checkpoint steer via fleet inbox before hard timeout kill", () => {
			vi.useFakeTimers();
			const fleetDir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-deadline-test-"));
			tempDirs.push(fleetDir);
			const runId = "fg-aabbccdd";
			const events: string[] = [];

			const handle = scheduleDeadline({
				timeoutMs: 10_000,
				onCheckpoint: (remainingMs) => {
					events.push(`checkpoint:${remainingMs}`);
					sendDeadlineCheckpointSteer(fleetDir, runId, remainingMs);
				},
				onTimeout: () => {
					events.push("timeout");
				},
			});

			vi.advanceTimersByTime(7_999);
			expect(events).toEqual([]);
			expect(handle.checkpointFired()).toBe(false);

			vi.advanceTimersByTime(1);
			expect(events).toEqual(["checkpoint:2000"]);
			expect(handle.checkpointFired()).toBe(true);
			expect(handle.timedOut()).toBe(false);

			const inbox = readInbox(fleetDir, runId, 0);
			expect(inbox.items).toHaveLength(1);
			expect(inbox.items[0].text).toContain("deadline checkpoint");

			vi.advanceTimersByTime(2_000);
			expect(events).toEqual(["checkpoint:2000", "timeout"]);
			expect(handle.timedOut()).toBe(true);
			handle.cancel();
		});

		it("cancels pending checkpoint and timeout cleanly when child exits early", () => {
			vi.useFakeTimers();
			const onCheckpoint = vi.fn();
			const onTimeout = vi.fn();
			const handle = scheduleDeadline({ timeoutMs: 5_000, onCheckpoint, onTimeout });
			handle.cancel();
			vi.advanceTimersByTime(10_000);
			expect(onCheckpoint).not.toHaveBeenCalled();
			expect(onTimeout).not.toHaveBeenCalled();
		});
	});

	describe("monotonic compositional capability ceiling", () => {
		it("intersects allowedTools, allowedAgents, ORs denyExtensions, and takes ordinal min thinking across 3 levels", () => {
			const root: SubagentCapabilityCeiling = {
				allowedTools: ["read", "grep", "find", "edit", "bash"],
				allowedAgents: ["Explore", "Plan", "Worker"],
				denyExtensions: false,
				maxThinkingLevel: "high",
				sources: ["root"],
			};
			const level1: SubagentCapabilityCeiling = {
				allowedTools: ["read", "grep", "edit", "write"], // write is NOT in root -> must NOT escalate
				allowedAgents: ["Explore", "Worker", "Admin"], // Admin is NOT in root -> must NOT escalate
				denyExtensions: true,
				maxThinkingLevel: "medium",
				sources: ["level1"],
			};
			const level2: SubagentCapabilityCeiling = {
				allowedTools: ["read", "edit", "bash"], // bash is NOT in level1 -> excluded
				allowedAgents: ["Explore", "Plan"], // Plan is NOT in level1 -> excluded
				denyExtensions: false, // cannot clear true from level1
				maxThinkingLevel: "max", // cannot raise above medium
				sources: ["level2"],
			};

			const composed = intersectCapabilityCeilings(root, level1, level2);
			expect(composed.allowedTools).toEqual(["read", "edit"]);
			expect(composed.allowedAgents).toEqual(["Explore"]);
			expect(composed.denyExtensions).toBe(true);
			expect(composed.maxThinkingLevel).toBe("medium");
			expect(composed.sources).toEqual(["root", "level1", "level2"]);
		});

		it("clamps thinking levels monotonically and serializes/deserializes through child env", () => {
			expect(clampThinkingLevel("max", "low")).toBe("low");
			expect(clampThinkingLevel("minimal", "high")).toBe("minimal");
			expect(clampThinkingLevel(undefined, "medium")).toBe("medium");

			const ceiling = intersectCapabilityCeilings({
				allowedTools: ["read", "grep"],
				allowedAgents: ["Explore"],
				denyExtensions: true,
				maxThinkingLevel: "low",
				sources: ["policy"],
			});
			const env = ceilingChildEnv(ceiling);
			expect(env[CAPABILITY_CEILING_ENV]).toBeDefined();

			const parsed = parseCapabilityCeiling(env[CAPABILITY_CEILING_ENV]);
			expect(parsed).toEqual(ceiling);
			expect(allowedAgents(env)).toEqual(["Explore"]);
		});

		it("supports prefix* tool patterns without widening", () => {
			const a: SubagentCapabilityCeiling = {
				allowedTools: ["mcp__docs__*", "read"],
				denyExtensions: false,
				sources: ["a"],
			};
			const b: SubagentCapabilityCeiling = {
				allowedTools: ["mcp__docs__search", "mcp__other__write", "read"],
				denyExtensions: false,
				sources: ["b"],
			};
			const composed = intersectCapabilityCeilings(a, b);
			expect(composed.allowedTools).toEqual(["mcp__docs__search", "read"]);
		});
	});
});
