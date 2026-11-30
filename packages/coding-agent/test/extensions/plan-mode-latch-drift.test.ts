import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ThinkingLevel } from "@nycode/agent-core";
import type { Api, Model } from "@nycode/ai";
import { afterAll, beforeAll, describe, test } from "vitest";
import { createApprovedPlanSnapshot, PlanDriftTracker } from "../../src/extensions/plan-mode/latch/drift.ts";
import { PlanFramingLatch } from "../../src/extensions/plan-mode/latch/latch.ts";
import { PhaseProfileManager, resolvePlanPhaseProfiles } from "../../src/extensions/plan-mode/latch/phase-profile.ts";
import { PLAN_MODE_OFF_NOTICE } from "../../src/extensions/plan-mode/messages.ts";
import { assistant, fakeCtx, fakeNycode, PLAN } from "../harness/plan-mode/support.ts";

const tmp = mkdtempSync(join(tmpdir(), "plan-latch-drift-"));
const plans = join(tmp, "plans");
const savedPlansDir = process.env.NYCODE_PLANS_DIR;

beforeAll(() => {
	mkdirSync(plans, { recursive: true });
	process.env.NYCODE_PLANS_DIR = plans;
});

afterAll(() => {
	if (savedPlansDir === undefined) delete process.env.NYCODE_PLANS_DIR;
	else process.env.NYCODE_PLANS_DIR = savedPlansDir;
	rmSync(tmp, { recursive: true, force: true });
});

function makeModel(provider: string, id: string): Model<Api> {
	return {
		id,
		name: id,
		api: "anthropic-messages",
		provider,
		baseUrl: "https://example.invalid",
		reasoning: true,
		input: ["text"],
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
		contextWindow: 200_000,
		maxTokens: 8192,
	};
}

describe("plan-mode latch, drift snapshot, and phase profiles", () => {
	test("5 consecutive turns in planning emit plan-mode-context once; session_compact re-opens latch once; exit emits PLAN_MODE_OFF_NOTICE once", async () => {
		const fake = fakeNycode({ active: ["read", "bash", "edit", "write", "plan_mode_complete"] });
		// Never registers a `context` handler
		assert.equal(fake.handlers.context, undefined);

		const ctx = fakeCtx({
			sessionManager: { getEntries: () => [], getBranch: () => [], getSessionId: () => "latch001" },
		});

		await fake.cmds.plan.handler("", ctx);

		// 5 consecutive turns in planning -> exactly 1 emission
		const planningEmissions: unknown[] = [];
		for (let i = 0; i < 5; i++) {
			const res = await fake.on.before_agent_start({}, ctx);
			if (res) planningEmissions.push(res);
		}
		assert.equal(planningEmissions.length, 1);
		assert.equal(
			(planningEmissions[0] as { message: { customType: string } }).message.customType,
			"plan-mode-context",
		);

		// session_compact re-opens latch for exactly 1 re-emission
		await fake.on.session_compact({}, ctx);
		const afterCompact1 = await fake.on.before_agent_start({}, ctx);
		const afterCompact2 = await fake.on.before_agent_start({}, ctx);
		assert.ok(afterCompact1);
		assert.equal(afterCompact1.message.customType, "plan-mode-context");
		assert.equal(afterCompact2, undefined);

		// Unit verification of PlanFramingLatch exit_to_idle emitting PLAN_MODE_OFF_NOTICE once
		const latch = new PlanFramingLatch();
		assert.equal(
			latch.nextEmission({ phase: "planning", planFile: "/p.md", remainingCount: 0, driftDetected: false }).kind,
			"enter_planning",
		);
		assert.equal(
			latch.nextEmission({ phase: "planning", planFile: "/p.md", remainingCount: 0, driftDetected: false }).kind,
			"none",
		);
		assert.deepEqual(latch.nextEmission({ phase: "idle", planFile: "", remainingCount: 0, driftDetected: false }), {
			kind: "exit_to_idle",
		});
		assert.deepEqual(latch.nextEmission({ phase: "idle", planFile: "", remainingCount: 0, driftDetected: false }), {
			kind: "none",
		});

		// End-to-end exit from execution emits PLAN_MODE_OFF_NOTICE once on next before_agent_start
		await fake.tools.plan_mode_complete.execute("id", { plan: PLAN }, undefined, undefined, ctx);
		await fake.on.agent_end({ messages: [] }, ctx);
		const exec1 = await fake.on.before_agent_start({}, ctx);
		assert.equal(exec1?.message.customType, "plan-execution-context");
		const exec2 = await fake.on.before_agent_start({}, ctx);
		assert.equal(exec2, undefined);

		const doneMsg = assistant("done [DONE:1] [DONE:2]");
		await fake.on.turn_end({ message: doneMsg }, ctx);
		await fake.on.agent_end({ messages: [doneMsg] }, ctx);

		const off1 = await fake.on.before_agent_start({}, ctx);
		const off2 = await fake.on.before_agent_start({}, ctx);
		assert.equal(off1?.message.customType, "plan-mode-off");
		assert.equal(off1?.message.content, PLAN_MODE_OFF_NOTICE);
		assert.equal(off2, undefined);
	});

	test("shortcut toggle off does not duplicate plan-mode-ended with a second PLAN_MODE_OFF_NOTICE", async () => {
		const fake = fakeNycode({ active: ["read", "bash", "edit", "write"] });
		const ctx = fakeCtx({
			sessionManager: { getEntries: () => [], getBranch: () => [], getSessionId: () => "toggle01" },
		});
		await fake.shortcuts[0]!.handler(ctx);
		await fake.on.before_agent_start({}, ctx);
		await fake.shortcuts[0]!.handler(ctx);
		assert.deepEqual(
			fake.sent.map((m) => m.customType),
			["plan-mode-ended"],
		);
		assert.equal(await fake.on.before_agent_start({}, ctx), undefined);
	});

	test("modifying planFile on disk after approval triggers drift notice once per divergent hash while keeping snapshot immutable", async () => {
		const planPath = join(plans, "drift-plan.md");
		const original = "Tier: T0 (drift)\n1. step one\n- do a\n2. step two\n- do b";
		writeFileSync(planPath, original, "utf-8");

		const snapshot = createApprovedPlanSnapshot(planPath);
		assert.ok(snapshot);
		assert.equal(snapshot.content, original);
		assert.ok(Object.isFrozen(snapshot));

		const tracker = new PlanDriftTracker();
		tracker.setSnapshot(snapshot);
		assert.deepEqual(tracker.checkDiskDrift(), { kind: "none" });

		// Mutate file on disk after approval
		writeFileSync(planPath, `${original}\n3. unreviewed rogue step\n- sneak edit`, "utf-8");
		const firstDrift = tracker.checkDiskDrift();
		assert.equal(firstDrift.kind, "drifted");
		if (firstDrift.kind === "drifted") {
			assert.equal(firstDrift.alreadyReported, false);
			assert.match(firstDrift.notice, /PLAN DRIFT DETECTED/);
		}

		// Same divergent hash is marked alreadyReported
		const repeatDrift = tracker.checkDiskDrift();
		assert.equal(repeatDrift.kind, "drifted");
		if (repeatDrift.kind === "drifted") {
			assert.equal(repeatDrift.alreadyReported, true);
		}

		// Approved snapshot content stayed immutable
		assert.equal(tracker.getSnapshot()?.content, original);

		// End-to-end integration via extension turn_start
		const fake = fakeNycode({ active: ["read", "bash", "edit", "write", "plan_mode_complete"] });
		const ctx = fakeCtx({
			sessionManager: { getEntries: () => [], getBranch: () => [], getSessionId: () => "drift001" },
		});
		await fake.cmds.plan.handler("", ctx);
		await fake.tools.plan_mode_complete.execute("id", { plan: PLAN }, undefined, undefined, ctx);
		await fake.on.agent_end({ messages: [] }, ctx);

		const date = new Date().toISOString().slice(0, 10);
		const diskFile = join(plans, `${date}-drift001.md`);
		writeFileSync(diskFile, `${PLAN}\n3. tampered step\n- tamper`, "utf-8");

		await fake.on.turn_start({}, ctx);
		await fake.on.turn_start({}, ctx);
		const driftMessages = fake.sent.filter((m) => m.customType === "plan-drift-notice");
		assert.equal(driftMessages.length, 1);
		assert.match(driftMessages[0]!.content, /PLAN DRIFT DETECTED/);
	});

	test("phase profiles apply configured planning model/thinking, restore on idle, respect manual model_select, and ignore untrusted project config", async () => {
		const sonnet = makeModel("anthropic", "claude-sonnet-4-5");
		const opus = makeModel("anthropic", "claude-opus-4-6");
		const haiku = makeModel("anthropic", "claude-haiku-4-5");

		let currentModel: Model<Api> = sonnet;
		let currentThinking: ThinkingLevel = "low";

		const api = {
			getSettings: () => ({
				planMode: {
					profiles: {
						planning: { model: "anthropic/claude-opus-4-6", thinking: "high" },
						executing: { model: "anthropic/claude-sonnet-4-5", thinking: "medium" },
					},
				},
			}),
			setModel: async (model: Model<Api>) => {
				currentModel = model;
				return true;
			},
			getThinkingLevel: () => currentThinking,
			setThinkingLevel: (level: ThinkingLevel) => {
				currentThinking = level;
			},
		};
		const ctx = {
			get model() {
				return currentModel;
			},
			modelRegistry: { getAvailable: () => [sonnet, opus, haiku] },
			isProjectTrusted: () => true,
		};

		const mgr = new PhaseProfileManager();
		await mgr.onPhaseTransition("planning", api as never, ctx as never);
		assert.equal(currentModel.id, "claude-opus-4-6");
		assert.equal(currentThinking, "high");

		// Return to idle restores saved (sonnet, low)
		await mgr.onPhaseTransition("idle", api as never, ctx as never);
		assert.equal(currentModel.id, "claude-sonnet-4-5");
		assert.equal(currentThinking, "low");

		// Manual model_select override is preserved across subsequent transitions & exit
		await mgr.onPhaseTransition("planning", api as never, ctx as never);
		assert.equal(currentModel.id, "claude-opus-4-6");
		currentModel = haiku;
		mgr.onModelSelect({ source: "set" });
		await mgr.onPhaseTransition("executing", api as never, ctx as never);
		assert.equal(currentModel.id, "claude-haiku-4-5", "manual model selection must not be overwritten");
		await mgr.onPhaseTransition("idle", api as never, ctx as never);
		assert.equal(currentModel.id, "claude-haiku-4-5", "manual model selection must not be reverted on idle");

		// Project-local profiles are ignored when project is untrusted
		const untrustedProfiles = resolvePlanPhaseProfiles({
			userSettings: {},
			projectSettings: { planMode: { profiles: { planning: { model: "claude-opus-4-6", thinking: "xhigh" } } } },
			isProjectTrusted: false,
		});
		assert.equal(untrustedProfiles.planning, undefined);

		const trustedProfiles = resolvePlanPhaseProfiles({
			userSettings: {},
			projectSettings: { planMode: { profiles: { planning: { model: "claude-opus-4-6", thinking: "xhigh" } } } },
			isProjectTrusted: true,
		});
		assert.deepEqual(trustedProfiles.planning, { model: "claude-opus-4-6", thinking: "xhigh" });
	});
});
