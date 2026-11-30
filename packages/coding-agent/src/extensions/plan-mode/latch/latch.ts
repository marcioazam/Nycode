/**
 * Append-only framing latch for plan mode (clean-room).
 *
 * Delivers phase framing (`[PLAN MODE ACTIVE]` / `[EXECUTING PLAN]`) once per phase
 * transition without rewriting history or registering a `context` handler. Re-opens on
 * `session_compact`, `session_tree`, or phase change, and emits `PLAN_MODE_OFF_NOTICE`
 * once on exit to `idle` (without duplicating `plan-mode-ended` sent by shortcut toggle).
 */

import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getAgentDir } from "../../../config.ts";
import type { ExtensionAPI, ExtensionContext, MarkdownTransformContext } from "../../../core/extensions/types.ts";
import type { UiTheme } from "../../subagent/fleet-ui/panel.ts";
import { hudTheme } from "../../subagent/fleet-ui/style/palette.ts";
import { openPlanFile, planMarkdown } from "../manage.ts";
import { CANCEL_RULE, DONE_RULE, PLAN_MODE_OFF_NOTICE } from "../messages.ts";
import { PlanModal, planTitle } from "../modal.ts";
import { donePaint, fmtSent } from "../render/done-paint.ts";
import { renderDoneTags } from "../render/done-view.ts";
import type { PlanSection } from "../section.ts";
import type { TodoItem } from "../utils.ts";

export type PlanPhase = "idle" | "planning" | "executing";

export type PlanFramingEmission =
	| { kind: "none" }
	| { kind: "enter_planning"; planFile: string }
	| { kind: "enter_executing"; remainingCount: number; driftDetected: boolean }
	| { kind: "exit_to_idle" };

export interface FramingMessage {
	customType: string;
	content: string;
	display: false;
}

export function resolvePlanPhase(planModeEnabled: boolean, executionMode: boolean, hasTodos: boolean): PlanPhase {
	if (planModeEnabled) return "planning";
	if (executionMode && hasTodos) return "executing";
	return "idle";
}

export class PlanFramingLatch {
	private deliveredPhase: PlanPhase | undefined;
	private exitNoticePending = false;

	get currentDeliveredPhase(): PlanPhase | undefined {
		return this.deliveredPhase;
	}

	/** Re-open the latch after compaction so the active phase framing is delivered once more. */
	onCompact(): void {
		this.deliveredPhase = undefined;
	}

	/** Reset latch state after session start or `/tree` branch navigation. */
	onBranchReset(): void {
		this.deliveredPhase = undefined;
		this.exitNoticePending = false;
	}

	/**
	 * Record an explicit transition out of planning/executing back to idle.
	 * Pass `alreadyNotified: true` when `plan-mode-ended` was already emitted (e.g. shortcut toggle)
	 * so `PLAN_MODE_OFF_NOTICE` is not duplicated.
	 */
	onExitToIdle(alreadyNotified: boolean): void {
		if (alreadyNotified) {
			this.deliveredPhase = "idle";
			this.exitNoticePending = false;
			return;
		}
		if (this.deliveredPhase === "planning" || this.deliveredPhase === "executing") {
			this.exitNoticePending = true;
			this.deliveredPhase = undefined;
		}
	}

	/** Decide what framing (if any) to inject on `before_agent_start`. */
	nextEmission(input: {
		phase: PlanPhase;
		planFile: string;
		remainingCount: number;
		driftDetected: boolean;
	}): PlanFramingEmission {
		switch (input.phase) {
			case "planning":
				this.exitNoticePending = false;
				if (this.deliveredPhase === "planning") return { kind: "none" };
				this.deliveredPhase = "planning";
				return { kind: "enter_planning", planFile: input.planFile };
			case "executing":
				this.exitNoticePending = false;
				if (this.deliveredPhase === "executing") return { kind: "none" };
				this.deliveredPhase = "executing";
				return {
					kind: "enter_executing",
					remainingCount: input.remainingCount,
					driftDetected: input.driftDetected,
				};
			case "idle":
				if (this.exitNoticePending || this.deliveredPhase === "planning" || this.deliveredPhase === "executing") {
					this.exitNoticePending = false;
					this.deliveredPhase = "idle";
					return { kind: "exit_to_idle" };
				}
				this.deliveredPhase = "idle";
				return { kind: "none" };
		}
	}
}

export function buildPlanModeContextMessage(planFile: string): FramingMessage {
	return {
		customType: "plan-mode-context",
		content: `[PLAN MODE ACTIVE]
Read-only planning mode. Allowed: read, bash (allowlisted), lsp_*, tool_search with read-only MCP tools, web_fetch, subagent with read-only agents only, question, todo. Use write/edit (bash cannot write) ONLY on the plan file ${planFile}, and only for draft notes in a long session.
Triage first. T0 = a mechanical edit with no behavior change (typo, rename, comment) and nothing ambiguous: skip the skill, verify with one lookup, submit 1-3 tasks. Anything else: read ${join(getAgentDir(), "skills", "plan-workflow", "SKILL.md")} and follow it (tier, questions, decomposition, checklists).
Submit the full plan once with plan_mode_complete, which lints it and saves it to the plan file. Lint: first line "Tier: Tn (signals)"; task titles ≤50 chars; every task has ≥1 '-' bullet under it (shown as its description); every A# line has a %; T1+ has "AC1: WHEN … THE SYSTEM SHALL …" lines, each AC cited by a task, and a "check:" per task; T2+ a risks line; T3 a rollback line.
Only tracked tasks are numbered (1., 2., … globally); phases are headings, steps and checklists are '-' bullets, never numbered.
Never settle these yourself, ask with the question tool: a contradiction in the request; a choice of data format, public contract, security or deletion.
Make no other changes.
${CANCEL_RULE}`,
		display: false,
	};
}

export function buildPlanExecutionContextMessage(remaining: readonly TodoItem[], driftNotice?: string): FramingMessage {
	const todoList = remaining.map((t) => `${t.step}. ${t.text}`).join("\n");
	const driftBlock = driftNotice ? `\n\n${driftNotice}` : "";
	return {
		customType: "plan-execution-context",
		content: `[EXECUTING PLAN - Full tool access enabled]

Remaining steps:
${todoList}

Execute each step in order.
${DONE_RULE}
${CANCEL_RULE}${driftBlock}`,
		display: false,
	};
}

export function buildPlanOffNoticeMessage(): FramingMessage {
	return {
		customType: "plan-mode-off",
		content: PLAN_MODE_OFF_NOTICE,
		display: false,
	};
}

/** Shared Markdown transformer callback for assistant `[DONE:n]` tags with cached send timestamps. */
export function createPlanMarkdownTransformer(deps: {
	getCtx: () => ExtensionContext | undefined;
	getActiveSteps: () => readonly TodoItem[];
}): (markdown: string, context: MarkdownTransformContext) => string {
	const sentTimes = new Map<string, number>();
	return (markdown, context) => {
		const paint = donePaint(deps.getCtx(), context.isStreaming);
		let ts =
			typeof context.timestamp === "number"
				? context.timestamp
				: context.timestamp
					? Date.parse(String(context.timestamp))
					: Number.NaN;
		if (!Number.isFinite(ts)) {
			const key = String(context.messageId ?? markdown.slice(0, 120));
			ts = sentTimes.get(key) ?? Number.NaN;
			if (!Number.isFinite(ts) && (/PLAN/i.test(markdown) || /PLANO/i.test(markdown))) {
				if (sentTimes.size >= 200) sentTimes.clear();
				ts = Date.now();
				sentTimes.set(key, ts);
			}
		}
		const sentAt = Number.isFinite(ts) && ts > 0 ? fmtSent(ts) : "";
		return renderDoneTags(
			markdown,
			[...deps.getActiveSteps()],
			paint,
			context.isStreaming,
			context.availableWidth,
			true,
			sentAt,
		);
	};
}

/** Host adapter bridging the Plan section overlay/keys to the extension runtime. */
export function createPlanSectionHost(deps: {
	nycode: ExtensionAPI;
	planSection: PlanSection;
	getCtx: () => ExtensionContext | undefined;
	getPlanFile: () => string;
	isExecuting: () => boolean;
	persist: () => void;
}): NonNullable<PlanSection["host"]> {
	return {
		notify: (text, trigger) => {
			if (trigger || deps.getCtx()?.isIdle() === false) deps.nycode.sendUserMessage(text, { deliverAs: "steer" });
			else
				deps.nycode.sendMessage(
					{ customType: "plan-note", content: text, display: false },
					{ deliverAs: "nextTurn" },
				);
		},
		abort: () => deps.getCtx()?.abort(),
		persist: () => deps.persist(),
		ask: async (title) => (await deps.getCtx()?.ui.input(title, "")) ?? undefined,
		open: async (markdown) => {
			const currentFile = deps.getPlanFile();
			let file = currentFile && existsSync(currentFile) ? currentFile : "";
			if (!file) {
				file = join(mkdtempSync(join(tmpdir(), "nycode-plan-")), "plan.md");
				writeFileSync(file, markdown, { mode: 0o600, flag: "wx" });
			}
			return (await openPlanFile(file)) ? undefined : `não consegui abrir: ${file}`;
		},
		show: (items) => {
			const ctx = deps.getCtx();
			try {
				if (!ctx?.hasUI || typeof ctx.ui.custom !== "function") return;
				let title = "Plan";
				const currentFile = deps.getPlanFile();
				const file = deps.isExecuting() && currentFile ? currentFile : undefined;
				try {
					if (file) title = planTitle(readFileSync(file, "utf8"));
				} catch {
					// no plan file yet: default title
				}
				const open = (): void =>
					void deps.planSection.host
						?.open(planMarkdown(items))
						.then((msg) => msg && ctx.ui.notify(msg, "warning"));
				void ctx.ui
					.custom<void>(
						(tui, theme, _kb, done) =>
							new PlanModal(items, { title, file }, hudTheme(theme as unknown as UiTheme), {
								done: () => done(),
								open,
								rows: () =>
									Math.max(
										6,
										Math.floor(((tui as { terminal?: { rows?: number } }).terminal?.rows ?? 24) * 0.8),
									),
							}),
						{
							overlay: true,
							overlayOptions: { anchor: "center", width: "80%", maxHeight: "80%" },
						},
					)
					.catch(() => {});
			} catch {
				// stale session context
			}
		},
	};
}

/** Register the global permission-control handle for Shift+Tab and `/permissions plan`. */
export function registerPlanPermissionController(
	nycode: ExtensionAPI,
	deps: { isActive: () => boolean; toggle: (ctx: ExtensionContext) => void },
): void {
	const PLAN_CONTROLLER_SLOT = Symbol.for("nycode.plan-controller");
	let permissionCtx: ExtensionContext | undefined;
	const planController = {
		active: (): boolean => deps.isActive(),
		set: (enabled: boolean): boolean => {
			if (typeof enabled !== "boolean") return false;
			if (deps.isActive() === enabled) return true;
			if (!permissionCtx) return false;
			try {
				deps.toggle(permissionCtx);
			} catch {
				return false;
			}
			return deps.isActive() === enabled;
		},
	};
	nycode.on("session_start", (_event, ctx) => {
		permissionCtx = ctx;
		(globalThis as Record<symbol, unknown>)[PLAN_CONTROLLER_SLOT] = planController;
	});
	nycode.on("session_shutdown", () => {
		permissionCtx = undefined;
		const g = globalThis as Record<symbol, unknown>;
		if (g[PLAN_CONTROLLER_SLOT] === planController) delete g[PLAN_CONTROLLER_SLOT];
	});
}
