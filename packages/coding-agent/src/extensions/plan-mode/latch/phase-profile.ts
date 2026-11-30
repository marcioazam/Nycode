/**
 * Optional per-phase model and thinking-level profiles for plan mode (clean-room).
 *
 * Reads `planMode.profiles` (`planning` / `executing`), saves prior `(model, thinking)` on
 * entry, respects manual `model_select` / thinking overrides made during the phase, ignores
 * project-local profile settings when `!ctx.isProjectTrusted()`, and restores prior state on exit.
 */

import type { ThinkingLevel } from "@nycode/agent-core";
import type { Api, Model } from "@nycode/ai";
import type { ExtensionAPI, ExtensionContext } from "../../../core/extensions/types.ts";
import type { Settings } from "../../../core/settings-manager.ts";
import { findModel } from "../../_shared/model/model-lookup.ts";
import type { PlanPhase } from "./latch.ts";

export interface PhaseProfileOverride {
	readonly model?: string;
	readonly thinking?: "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
}

export interface PlanPhaseProfiles {
	readonly planning?: PhaseProfileOverride;
	readonly executing?: PhaseProfileOverride;
}

const VALID_THINKING_LEVELS: ReadonlySet<string> = new Set(["off", "minimal", "low", "medium", "high", "xhigh", "max"]);

function parseOverride(raw: unknown): PhaseProfileOverride | undefined {
	if (!raw || typeof raw !== "object") return undefined;
	const obj = raw as Record<string, unknown>;
	const model = typeof obj.model === "string" && obj.model.trim().length > 0 ? obj.model.trim() : undefined;
	const thinking =
		typeof obj.thinking === "string" && VALID_THINKING_LEVELS.has(obj.thinking)
			? (obj.thinking as PhaseProfileOverride["thinking"])
			: undefined;
	if (!model && !thinking) return undefined;
	return Object.freeze({ ...(model ? { model } : {}), ...(thinking ? { thinking } : {}) });
}

function extractProfiles(rawSettings: unknown): PlanPhaseProfiles {
	if (!rawSettings || typeof rawSettings !== "object") return {};
	const root = rawSettings as {
		planMode?: { profiles?: { planning?: unknown; executing?: unknown } };
		plan?: { profiles?: { planning?: unknown; executing?: unknown } };
	};
	const raw = root.planMode?.profiles ?? root.plan?.profiles;
	if (!raw || typeof raw !== "object") return {};
	const planning = parseOverride(raw.planning);
	const executing = parseOverride(raw.executing);
	return {
		...(planning ? { planning } : {}),
		...(executing ? { executing } : {}),
	};
}

/**
 * Resolve effective per-phase profiles. Project-scoped profile settings are ignored
 * completely unless `isProjectTrusted` is `true`.
 */
export function resolvePlanPhaseProfiles(options: {
	userSettings?: Settings | Record<string, unknown>;
	projectSettings?: Settings | Record<string, unknown>;
	isProjectTrusted: boolean;
}): PlanPhaseProfiles {
	const userProfiles = extractProfiles(options.userSettings);
	if (!options.isProjectTrusted || !options.projectSettings) {
		return userProfiles;
	}
	const projectProfiles = extractProfiles(options.projectSettings);
	return {
		planning: projectProfiles.planning ?? userProfiles.planning,
		executing: projectProfiles.executing ?? userProfiles.executing,
	};
}

function resolveProfileModel(
	ctx: Partial<Pick<ExtensionContext, "model" | "modelRegistry">>,
	spec: string,
): Model<Api> | undefined {
	const available = (ctx.modelRegistry?.getAvailable?.() ?? []) as Model<Api>[];
	if (available.length === 0) return undefined;
	const slash = spec.indexOf("/");
	if (slash > 0) {
		const provider = spec.slice(0, slash).toLowerCase();
		const id = spec.slice(slash + 1).toLowerCase();
		const exact = available.find((m) => m.provider.toLowerCase() === provider && m.id.toLowerCase() === id);
		if (exact) return exact;
	}
	return findModel(spec, available);
}

export type ProfileApi = Partial<
	Pick<ExtensionAPI, "setModel" | "getThinkingLevel" | "setThinkingLevel" | "getSettings">
>;
export type ProfileContext = Partial<Pick<ExtensionContext, "model" | "modelRegistry" | "isProjectTrusted">>;

export class PhaseProfileManager {
	private savedModel: Model<Api> | undefined;
	private savedThinking: ThinkingLevel | undefined;
	private hasSavedState = false;
	private manualModelOverride = false;
	private manualThinkingOverride = false;
	private applying = false;

	/** Record a manual `model_select` event so phase transitions never overwrite user choice. */
	onModelSelect(event: { source?: string }): void {
		if (this.applying) return;
		if (event.source === "restore") return;
		this.manualModelOverride = true;
	}

	/** Record a manual thinking-level change so phase transitions never overwrite user choice. */
	onThinkingLevelSelect(): void {
		if (this.applying) return;
		this.manualThinkingOverride = true;
	}

	/** Reset saved state (e.g. on session reset). */
	reset(): void {
		this.savedModel = undefined;
		this.savedThinking = undefined;
		this.hasSavedState = false;
		this.manualModelOverride = false;
		this.manualThinkingOverride = false;
		this.applying = false;
	}

	/** Apply optional profile for `nextPhase` or restore saved state upon returning to `idle`. */
	async onPhaseTransition(
		nextPhase: PlanPhase,
		nycode: ProfileApi,
		ctx: ProfileContext,
		extra?: {
			userSettings?: Settings | Record<string, unknown>;
			projectSettings?: Settings | Record<string, unknown>;
		},
	): Promise<void> {
		const trusted = typeof ctx.isProjectTrusted === "function" ? ctx.isProjectTrusted() : false;
		const profiles = resolvePlanPhaseProfiles({
			userSettings: extra?.userSettings ?? nycode.getSettings?.(),
			projectSettings: extra?.projectSettings,
			isProjectTrusted: trusted,
		});

		if (nextPhase === "idle") {
			if (!this.hasSavedState) return;
			this.applying = true;
			try {
				if (this.savedModel && !this.manualModelOverride && nycode.setModel) {
					await nycode.setModel(this.savedModel);
				}
				if (this.savedThinking && !this.manualThinkingOverride && nycode.setThinkingLevel) {
					nycode.setThinkingLevel(this.savedThinking);
				}
			} finally {
				this.applying = false;
				this.reset();
			}
			return;
		}

		const profile = nextPhase === "planning" ? profiles.planning : profiles.executing;
		if (!profile) return;

		if (!this.hasSavedState) {
			this.savedModel = ctx.model;
			this.savedThinking = nycode.getThinkingLevel?.();
			this.hasSavedState = true;
		}

		this.applying = true;
		try {
			if (profile.model && !this.manualModelOverride && nycode.setModel) {
				const resolved = resolveProfileModel({ model: ctx.model, modelRegistry: ctx.modelRegistry }, profile.model);
				if (resolved) await nycode.setModel(resolved);
			}
			if (profile.thinking && !this.manualThinkingOverride && nycode.setThinkingLevel) {
				nycode.setThinkingLevel(profile.thinking);
			}
		} finally {
			this.applying = false;
		}
	}
}
