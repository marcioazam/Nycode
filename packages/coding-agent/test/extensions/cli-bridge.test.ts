import { describe, expect, it } from "vitest";
import { sanitizeCliChildEnv } from "../../src/extensions/_shared/cli-bridge/env.ts";
import {
	CacheBustTracker,
	CliBridgeLimitController,
	type CliBridgeLimits,
} from "../../src/extensions/_shared/cli-bridge/limits.ts";
import { flattenRootCombinators } from "../../src/extensions/_shared/cli-bridge/schema-flatten.ts";

describe("CLI bridge shared utilities (Achado 20)", () => {
	describe("sanitizeCliChildEnv", () => {
		it("strips parent session/storage overrides and loader injection vars while enforcing no-project-config", () => {
			const parentEnv = {
				PATH: "/usr/bin:/bin",
				HOME: "/home/user",
				NYCODE_SESSION_DIR: "/secret/sessions",
				NYCODE_CODING_AGENT_DIR: "/secret/agent",
				NYCODE_FLEET_DIR: "/tmp/fleet",
				CLAUDE_SETTINGS_PATH: "/home/user/.claude/settings.json",
				CLAUDE_PROJECT_DIR: "/repo/untrusted",
				NODE_OPTIONS: "--require /evil.js",
				LD_PRELOAD: "/evil.so",
				NYCODE_INTERNAL_TOKEN: "internal",
				CUSTOM_KEEP: "ok",
			};

			const sanitized = sanitizeCliChildEnv(parentEnv, {
				allowProjectConfig: false,
				extra: {
					CUSTOM_EXTRA: "yes",
					// Blocked keys cannot be smuggled through extra either
					NYCODE_SESSION_DIR: "/attempted-override",
				},
			});

			expect(sanitized.PATH).toBe("/usr/bin:/bin");
			expect(sanitized.HOME).toBe("/home/user");
			expect(sanitized.CUSTOM_KEEP).toBe("ok");
			expect(sanitized.CUSTOM_EXTRA).toBe("yes");
			expect(sanitized.NYCODE_CLI_BRIDGE_NO_PROJECT_CONFIG).toBe("1");

			expect(sanitized.NYCODE_SESSION_DIR).toBeUndefined();
			expect(sanitized.NYCODE_CODING_AGENT_DIR).toBeUndefined();
			expect(sanitized.NYCODE_FLEET_DIR).toBeUndefined();
			expect(sanitized.CLAUDE_SETTINGS_PATH).toBeUndefined();
			expect(sanitized.CLAUDE_PROJECT_DIR).toBeUndefined();
			expect(sanitized.NODE_OPTIONS).toBeUndefined();
			expect(sanitized.LD_PRELOAD).toBeUndefined();
			expect(sanitized.NYCODE_INTERNAL_TOKEN).toBeUndefined();
		});

		it("supports explicit allowlist filtering", () => {
			const sanitized = sanitizeCliChildEnv(
				{ PATH: "/usr/bin", SECRET_KEY: "nope", LANG: "C.UTF-8" },
				{ allowlist: ["PATH", "LANG"] },
			);
			expect(sanitized).toEqual({
				PATH: "/usr/bin",
				LANG: "C.UTF-8",
				NYCODE_CLI_BRIDGE_NO_PROJECT_CONFIG: "1",
			});
		});
	});

	describe("flattenRootCombinators", () => {
		it("flattens root anyOf/oneOf into type: object while preserving shared required fields and variant description", () => {
			const original = {
				description: "Run action.",
				oneOf: [
					{
						type: "object",
						properties: { action: { const: "read" }, path: { type: "string" } },
						required: ["action", "path"],
					},
					{
						type: "object",
						properties: { action: { const: "search" }, query: { type: "string" } },
						required: ["action", "query"],
					},
				],
			};

			const flattened = flattenRootCombinators(original);
			expect(flattened.oneOf).toBeUndefined();
			expect(flattened.type).toBe("object");
			expect(Object.keys(flattened.properties as Record<string, unknown>)).toEqual(["action", "path", "query"]);
			expect(flattened.required).toEqual(["action"]);
			expect(String(flattened.description)).toContain("Run action.");
			expect(String(flattened.description)).toContain("oneOf");
			expect(String(flattened.description)).toContain("path");
			expect(String(flattened.description)).toContain("query");
			// Original schema was not mutated
			expect(original.oneOf).toHaveLength(2);
		});

		it("flattens root allOf uniting required keys", () => {
			const schema = {
				allOf: [
					{ type: "object", properties: { a: { type: "string" } }, required: ["a"] },
					{ type: "object", properties: { b: { type: "number" } }, required: ["b"] },
				],
			};
			const flattened = flattenRootCombinators(schema);
			expect(flattened.allOf).toBeUndefined();
			expect(flattened.type).toBe("object");
			expect(flattened.required).toEqual(["a", "b"]);
			expect(String(flattened.description)).toContain("All of the following shapes apply");
		});
	});

	describe("CliBridgeLimitController and CacheBustTracker", () => {
		it("enforces deterministic cost_limit, wall_timeout, and idle_timeout cutoffs", () => {
			const limits: CliBridgeLimits = {
				maxSessionCostUsd: 2.0,
				maxWallMinutes: 10,
				idleTimeoutMs: 30_000,
				allowProjectConfig: false,
			};

			const costCtrl = new CliBridgeLimitController(limits, 1_000);
			expect(costCtrl.evaluate(5_000)).toEqual({ kind: "continue" });
			costCtrl.recordCost(1.5);
			expect(costCtrl.evaluate(10_000)).toEqual({ kind: "continue" });
			costCtrl.recordCost(0.6);
			expect(costCtrl.evaluate(10_000)).toEqual({ kind: "stop", reason: "cost_limit" });

			const wallCtrl = new CliBridgeLimitController(limits, 1_000);
			wallCtrl.recordActivity(590_000);
			expect(wallCtrl.evaluate(601_000)).toEqual({ kind: "stop", reason: "wall_timeout" });

			const idleCtrl = new CliBridgeLimitController(limits, 1_000);
			idleCtrl.recordActivity(10_000);
			expect(idleCtrl.evaluate(35_000)).toEqual({ kind: "continue" });
			expect(idleCtrl.evaluate(40_000)).toEqual({ kind: "stop", reason: "idle_timeout" });
		});

		it("detects ephemeral dropped messages and prefix mutations between turns in CacheBustTracker", () => {
			const tracker = new CacheBustTracker();
			tracker.recordTurnEnd(6, "sha-prefix-1");
			expect(tracker.observeNextTurnStart(2, 6, "sha-prefix-1", ["ext-a"])).toBeUndefined();

			// Ephemeral message dropped between turns -> cache bust detected
			const dropNotice = tracker.observeNextTurnStart(3, 5, "sha-prefix-1", ["ext-ephemeral"]);
			expect(dropNotice).toEqual({
				kind: "cache_bust_detected",
				turnIndex: 3,
				droppedMessages: 1,
				reason: "ephemeral_messages_dropped",
				suspectExtensions: ["ext-ephemeral"],
			});

			// Prefix mutated between turns -> cache bust detected
			const prefixNotice = tracker.observeNextTurnStart(4, 6, "sha-prefix-2", ["ext-mutator"]);
			expect(prefixNotice).toEqual({
				kind: "cache_bust_detected",
				turnIndex: 4,
				droppedMessages: 0,
				reason: "prefix_mutated",
				suspectExtensions: ["ext-mutator"],
			});
			expect(tracker.notices()).toHaveLength(2);
		});
	});
});
