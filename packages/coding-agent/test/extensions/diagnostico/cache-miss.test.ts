import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { classifyCacheMiss } from "../../../src/extensions/diagnostico/observabilidade/trilha.ts";

describe("diagnostico classifyCacheMiss", () => {
	test("classifies all 5 CacheMissAttribution branches deterministically", () => {
		// 1. hit
		assert.deepEqual(
			classifyCacheMiss({
				cacheRead: 42_000,
				cacheWrite: 1_200,
				input: 300,
				idleSeconds: 20,
				providerTtlSeconds: 300,
				previousModel: "claude-sonnet-4-5",
				currentModel: "claude-sonnet-4-5",
			}),
			{ kind: "hit" },
		);

		// 2. model_switched
		assert.deepEqual(
			classifyCacheMiss({
				cacheRead: 0,
				cacheWrite: 45_000,
				input: 400,
				idleSeconds: 15,
				providerTtlSeconds: 3600,
				previousModel: "claude-sonnet-4-5",
				currentModel: "claude-opus-4-6",
			}),
			{ kind: "model_switched", fromModel: "claude-sonnet-4-5", toModel: "claude-opus-4-6" },
		);

		// 3. compaction_or_fold (with and without foldId)
		assert.deepEqual(
			classifyCacheMiss({
				cacheRead: 0,
				cacheWrite: 18_000,
				input: 200,
				idleSeconds: 10,
				providerTtlSeconds: 3600,
				previousModel: "claude-sonnet-4-5",
				currentModel: "claude-sonnet-4-5",
				compactedOrFolded: true,
				foldId: "b2",
			}),
			{ kind: "compaction_or_fold", foldId: "b2" },
		);
		assert.deepEqual(
			classifyCacheMiss({
				cacheRead: 0,
				cacheWrite: 18_000,
				input: 200,
				idleSeconds: 10,
				providerTtlSeconds: 3600,
				compactedOrFolded: true,
			}),
			{ kind: "compaction_or_fold" },
		);

		// 4. ttl_expired
		assert.deepEqual(
			classifyCacheMiss({
				cacheRead: 0,
				cacheWrite: 48_000,
				input: 250,
				idleSeconds: 410,
				providerTtlSeconds: 300,
				previousModel: "claude-sonnet-4-5",
				currentModel: "claude-sonnet-4-5",
			}),
			{ kind: "ttl_expired", idleSeconds: 410 },
		);

		// 5. prefix_mutation
		assert.deepEqual(
			classifyCacheMiss({
				cacheRead: 500,
				cacheWrite: 48_000,
				input: 200,
				idleSeconds: 25,
				providerTtlSeconds: 3600,
				previousModel: "claude-sonnet-4-5",
				currentModel: "claude-sonnet-4-5",
				compactedOrFolded: false,
			}),
			{ kind: "prefix_mutation" },
		);
	});
});
