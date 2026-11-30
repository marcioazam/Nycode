/**
 * Goal Extension
 *
 * Claude Code's /goal: a completion condition the session keeps working toward. After
 * each turn a separate model judges the condition against the conversation and returns
 * met, not yet met (its reason becomes the next turn's guidance), or impossible. Claude
 * implements it as a session-scoped prompt-based Stop hook; nycode runs the same loop
 * on agent_end next to the hooks extension's Stop path:
 * - `/goal <condition>` sets (or replaces) the goal and starts a turn with Claude's
 *   kickoff directive; `/goal` shows status; `/goal clear` (stop/off/reset/none/cancel)
 *   removes it. The condition is capped at 4,000 characters.
 * - The evaluator is Claude's small fast model: NYCODE_GOAL_MODEL or ANTHROPIC_DEFAULT_HAIKU_MODEL
 *   resolved against the models this user can run, else the newest Haiku of the session's
 *   provider, else the session model. It runs with thinking off (or the model's lowest
 *   level when it cannot be off), reads the branch transcript trimmed to half its context
 *   window plus the harness-measured turn and elapsed time, and cannot run tools, so the
 *   condition must be provable from output. An unreadable or failed verdict is retried
 *   (larger budget when cut off, session model when the evaluator is unreachable, brief
 *   backoff otherwise) before the goal pauses.
 * - A failed turn whose error leaves the goal set is retried automatically up to three
 *   times (15/30/60 s) in an interactive session, then pauses; a rate or usage limit or a
 *   hook pauses at once (Claude 2.1.269 behavior).
 * - The Stop hooks' consecutive-block cap (CLAUDE_CODE_STOP_HOOK_BLOCK_CAP, default 8)
 *   bounds a stalled loop: that many not-met verdicts in a row on turns that used no tool
 *   pause the loop with a warning, goal still set, until the next user prompt.
 * - Evaluation is skipped while a subagent is still running (tracked from the subagent
 *   extension's bus events; nycode has no other background work). A check-in turn is
 *   injected once the wait reaches CLAUDE_CODE_GOAL_CHECKIN_MINUTES (30, doubling up to
 *   four times the first interval, at most three idle check-ins between user prompts;
 *   0 turns check-ins off).
 * - A turn ended by the user (Esc) or by an error is not evaluated, and an Esc during
 *   the evaluation cancels it with the goal left set. An unrecoverable
 *   error (authentication, credits, context overflow, model unavailable) clears the goal
 *   with a warning once the run settles; a transient one leaves it set.
 * - The active goal persists as a session entry and is restored on resume or reload with
 *   the turn count, timer, and token baseline reset; an achieved, failed, or cleared goal
 *   is not restored.
 * - Gated as Claude documents: unavailable when hooks are restricted (disableAllHooks or
 *   allowManagedHooksOnly), with the reason shown. Unlike Claude there is no trust gate (C-F6-13).
 * - Headless (`nycode -p "/goal ..."`), the command holds the process open until the goal
 *   resolves or pauses, and warnings also go to stderr since there is no notify surface.
 *
 * Docs: https://code.claude.com/docs/en/goal.md
 */

import { Text, truncateToWidth, wrapTextWithAnsi } from "@nycode/tui";
import type { ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import type { Theme } from "../../modes/interactive/theme/theme.ts";
import { isSubagentPhaseEvent, SUBAGENT_CHANNEL } from "../_shared/events/subagent-events.ts";
import {
	checkinIntervalMs,
	checkinText,
	classifyTurnError,
	classifyUnrecoverable,
	formatAchievedGoal,
	formatActiveGoal,
	formatDuration,
	formatTokens,
	GOAL_CONDITION_MAX_CHARS,
	type GoalSummary,
	type GoalVerdict,
	isClearAlias,
	kickoffPrompt,
	MAX_IDLE_CHECKINS,
	MAX_TURN_RETRIES,
	NO_GOAL_TEXT,
	type RunningWork,
	renderTranscript,
	runReadOnlyAuditor,
	summaryText,
	turnRetryDelayMs,
} from "../_shared/goal/goal-evaluator.ts";
import {
	type GoalMessageDetails,
	type GoalStyle,
	goalMessageLines,
	goalPanelLines,
	indicatorText,
} from "../_shared/goal/goal-ui.ts";
import { errorMessage } from "../_shared/util/values.ts";
import { stopHookBlockCap } from "../hooks/index.ts";
import {
	classifyGoalStop,
	DEFAULT_GOAL_CAPS,
	EVALUATOR_ATTEMPTS,
	formatBudgetExhausted,
	type GoalRuntimeCaps,
	isProgressTool,
	judgeGoalVerdict,
	parseGoalArgs,
	resolveGoalCaps,
} from "./caps.ts";
import { evaluatorModel, modelLabel, transcriptBudget } from "./evaluator-model.ts";
import { relocateGoalCacheBreakpoints } from "./prompt-cache.ts";
import {
	type ActiveGoal,
	branchMessages,
	GOAL_ENTRY,
	type GoalEntry,
	type GoalState,
	goalUnavailable,
	lastAssistant,
	lastGoalEntry,
	type SessionReader,
	sessionTokens,
} from "./session.ts";
import { ensureVerifyCommandTrusted, runVerifyCommand } from "./verify-command.ts";

/** Custom message type the goal's transcript lines (kickoff, verdicts, check-ins) carry. */
const GOAL_MESSAGE = "goal";
/** The `◎ goal <elapsed>` indicator re-renders on this cadence while a goal is active. */
const INDICATOR_REFRESH_MS = 60_000;

export default function goalExtension(nycode: ExtensionAPI) {
	let goal: ActiveGoal | undefined;
	/** The last goal achieved this session, for the status view after it clears. */
	let achieved: GoalSummary | undefined;
	/** The live context, for timer callbacks that fire outside any nycode event. */
	let sessionCtx: ExtensionContext | undefined;
	/** Bumped whenever the goal is set, cleared, or the session changes, so an evaluation
	 * that resolves after any of those is dropped instead of steering the wrong goal. */
	let generation = 0;
	/** Whether the run now ending executed a tool: Claude's "progress" for the block cap. */
	let turnUsedTools = false;
	/** Whether the run now ending executed a mutating/verifying tool (not pure lookup). */
	let turnMadeProgress = false;
	/** Not-met verdicts in a row on turns that used no tool. */
	let noProgressStreak = 0;
	/** Consecutive turns without mutating/verifying tool progress (bounded by `maxIdleTurns`). */
	let idleTurns = 0;
	/** The error the last run ended on, judged once the run settles (past nycode's retries). */
	let lastTurnError: string | undefined;
	/** Subagents still running, by id, from the subagent extension's bus events. */
	const running = new Map<string, string>();
	let deferredSince: number | undefined;
	let checkinsDelivered = 0;
	let idleCheckins = 0;
	/** A check-in came due while a turn was running: deliver it at the next turn end. */
	let checkinDue = false;
	let checkinTimer: ReturnType<typeof setTimeout> | undefined;
	/** Automatic retries of failed turns since the last good turn or user prompt. */
	let turnRetries = 0;
	let retryTimer: ReturnType<typeof setTimeout> | undefined;
	let indicatorTimer: ReturnType<typeof setInterval> | undefined;

	/** A goal line in the transcript, which the model also reads. A timer can outlive the
	 * session that armed it, and sendMessage throws on a disposed one. */
	function send(
		content: string,
		details: GoalMessageDetails,
		options: { triggerTurn: boolean; deliverAs?: "followUp" },
	): void {
		try {
			nycode.sendMessage({ customType: GOAL_MESSAGE, content, display: true, details }, options);
		} catch {
			// Disposed session: nothing left to tell.
		}
	}

	/** A line for the user. Headless runs have no notify surface, and a refusal or a
	 * loop that stops there without a word would look like a hang, so it also goes to
	 * stderr (where Claude's -p mode prints its goal messages). */
	function tell(ctx: ExtensionContext, text: string, level: "info" | "warning" | "error"): void {
		ctx.ui.notify(text, level);
		if (!ctx.hasUI) process.stderr.write(`${text}\n`);
	}

	function currentSummary(ctx: SessionReader): GoalSummary | undefined {
		if (!goal) return undefined;
		const evaluator = goal.evaluator ?? (sessionCtx ? modelLabel(evaluatorModel(sessionCtx)) : undefined);
		return {
			condition: goal.condition,
			durationMs: Date.now() - goal.setAt,
			iterations: goal.iterations,
			tokens: sessionTokens(ctx) - goal.tokensAtStart + goal.evaluatorTokens,
			lastReason: goal.lastReason,
			evaluator,
		};
	}

	function showIndicator(ctx: ExtensionContext): void {
		if (!goal) return;
		ctx.ui.setStatus("goal", ctx.ui.theme.fg("accent", indicatorText(Date.now() - goal.setAt, goal.iterations)));
		if (!indicatorTimer) {
			indicatorTimer = setInterval(() => {
				if (sessionCtx) showIndicator(sessionCtx);
			}, INDICATOR_REFRESH_MS);
			indicatorTimer.unref?.();
		}
	}

	function stopIndicator(ctx: ExtensionContext): void {
		clearInterval(indicatorTimer);
		indicatorTimer = undefined;
		ctx.ui.setStatus("goal", undefined);
	}

	function stopCheckin(): void {
		clearTimeout(checkinTimer);
		checkinTimer = undefined;
	}

	function endDeferral(): void {
		deferredSince = undefined;
		checkinDue = false;
		stopCheckin();
	}

	function stopRetry(): void {
		clearTimeout(retryTimer);
		retryTimer = undefined;
		turnRetries = 0;
	}

	/** Make `condition` the active goal with fresh counters; the entry is the caller's. */
	function activate(
		ctx: ExtensionContext,
		condition: string,
		options?: { verifyCommand?: string; caps?: GoalRuntimeCaps },
	): void {
		const caps = options?.caps ?? resolveGoalCaps(nycode.getSettings?.(), process.env);
		goal = {
			condition,
			setAt: Date.now(),
			iterations: 0,
			tokensAtStart: sessionTokens(ctx),
			evaluatorTokens: 0,
			verifyCommand: options?.verifyCommand,
			caps,
		};
		generation += 1;
		noProgressStreak = 0;
		idleTurns = 0;
		checkinsDelivered = 0;
		idleCheckins = 0;
		endDeferral();
		stopRetry();
		showIndicator(ctx);
	}

	/** Drop the active goal, recording how it ended; returns its condition. */
	function endGoal(ctx: ExtensionContext, state: Exclude<GoalState, "active">): string | undefined {
		const ended = goal;
		if (!ended) return undefined;
		goal = undefined;
		generation += 1;
		endDeferral();
		stopRetry();
		stopIndicator(ctx);
		nycode.appendEntry(GOAL_ENTRY, { state, condition: ended.condition } satisfies GoalEntry);
		return ended.condition;
	}

	function finish(ctx: ExtensionContext, state: "achieved" | "failed", reason: string): void {
		const summary = currentSummary(ctx);
		if (!summary) return;
		if (state === "achieved") achieved = summary;
		endGoal(ctx, state);
		const head =
			state === "achieved"
				? `Goal achieved (${summaryText(summary)}): ${summary.condition}`
				: `Goal could not be achieved (${summaryText(summary)}): ${summary.condition}`;
		const judge = summary.evaluator ? `Evaluator (${summary.evaluator})` : "Evaluator";
		send(
			reason ? `${head}\n${judge}: ${reason}` : head,
			{ kind: state, condition: summary.condition, reason, summary },
			{ triggerTurn: false },
		);
	}

	/** Claude feeds a not-met reason back as the next turn, under the Stop hooks' cap. */
	function continueGoal(ctx: ExtensionContext, active: ActiveGoal, reason: string): void {
		noProgressStreak = turnUsedTools ? 0 : noProgressStreak + 1;
		const cap = stopHookBlockCap();
		showIndicator(ctx);
		if (noProgressStreak >= cap) {
			noProgressStreak = 0;
			tell(
				ctx,
				`Objetivo pausado após ${cap} turnos seguidos sem uso de ferramenta; continua definido e a checagem volta após o seu próximo prompt.`,
				"warning",
			);
			return;
		}
		const summary = currentSummary(ctx);
		const spent = summary ? ` · ${formatDuration(summary.durationMs)} · ${formatTokens(summary.tokens)} tokens` : "";
		send(
			`Goal not yet met (turn ${active.iterations}${spent}): ${reason}\nGoal: ${active.condition}`,
			{ kind: "not_met", condition: active.condition, reason, turn: active.iterations },
			{ triggerTurn: true },
		);
	}

	async function evaluate(ctx: ExtensionContext): Promise<void> {
		const active = goal;
		if (!active) return;
		const startedGeneration = generation;

		let verifyOutput: string | undefined;
		if (active.verifyCommand) {
			const verifyOutcome = await runVerifyCommand({
				cwd: ctx.cwd,
				command: active.verifyCommand,
				signal: ctx.signal,
			});
			if (ctx.signal?.aborted || generation !== startedGeneration) return;
			switch (verifyOutcome.kind) {
				case "skipped":
					break;
				case "untrusted":
					tell(
						ctx,
						`Objetivo pausado (untrusted_verify_command): comando "${verifyOutcome.command}" não consta no trust store.`,
						"warning",
					);
					return;
				case "failed": {
					const reason = verifyOutcome.timedOut
						? `Verify command timed out: ${verifyOutcome.outputExcerpt}`
						: `Verify command failed (exit ${verifyOutcome.exitCode ?? "null"}): ${verifyOutcome.outputExcerpt}`;
					turnRetries = 0;
					active.iterations += 1;
					active.lastReason = reason;
					continueGoal(ctx, active, reason);
					return;
				}
				case "passed":
					verifyOutput = verifyOutcome.outputExcerpt;
					break;
			}
		}

		const model = evaluatorModel(ctx);
		if (!model) {
			tell(ctx, "O avaliador não tem modelo para rodar; o objetivo continua definido.", "warning");
			return;
		}
		if (active.caps.auditorMode === "readonly_tools") {
			const transcript = renderTranscript(branchMessages(ctx), transcriptBudget(model));
			const audit = await runReadOnlyAuditor({
				condition: active.condition,
				transcript,
				verifyOutput,
				cwd: ctx.cwd,
				model,
				registry: ctx.modelRegistry,
				signal: ctx.signal,
				auditorTimeoutMinutes: active.caps.auditorTimeoutMinutes,
				auditorMaxToolCalls: active.caps.auditorMaxToolCalls,
			});
			active.evaluatorTokens += audit.tokens;
			active.evaluator = modelLabel(model);
			if (ctx.signal?.aborted || generation !== startedGeneration) return;
			switch (audit.kind) {
				case "approved":
					applyVerdict(ctx, active, { ok: true, reason: audit.reason, impossible: false });
					return;
				case "disapproved":
					applyVerdict(ctx, active, { ok: false, reason: audit.reason, impossible: false });
					return;
				case "invalid":
					tell(ctx, `Objetivo pausado: auditor read-only sem veredito válido (${audit.reason}).`, "warning");
					return;
			}
		}

		let verdict: GoalVerdict;
		try {
			verdict = await judgeGoalVerdict({
				ctx,
				active,
				first: model,
				isCurrentGeneration: () => generation === startedGeneration,
				onFallbackWarning: (msg) => tell(ctx, msg, "warning"),
				verifyOutput,
			});
		} catch (error) {
			if (ctx.signal?.aborted) return;
			if (generation === startedGeneration)
				tell(
					ctx,
					`Objetivo pausado: o avaliador falhou ${EVALUATOR_ATTEMPTS} vezes (${errorMessage(error)}). O objetivo continua definido; envie uma mensagem para seguir e o próximo turno é avaliado de novo.`,
					"warning",
				);
			return;
		}
		if (ctx.signal?.aborted || generation !== startedGeneration) return;
		applyVerdict(ctx, active, verdict);
	}

	function applyVerdict(ctx: ExtensionContext, active: ActiveGoal, verdict: GoalVerdict): void {
		// A turn that reached a verdict is a good turn: the retry allowance starts over.
		turnRetries = 0;
		active.iterations += 1;
		active.lastReason = verdict.reason;
		if (verdict.ok) finish(ctx, "achieved", verdict.reason);
		else if (verdict.impossible) finish(ctx, "failed", verdict.reason);
		else continueGoal(ctx, active, verdict.reason);
	}

	function deliverCheckin(paused: boolean): void {
		if (!goal) return;
		checkinDue = false;
		checkinsDelivered += 1;
		const work: RunningWork[] = [...running].map(([id, agentType]) => ({ id, agentType }));
		send(
			checkinText(goal.condition, Date.now() - (deferredSince ?? Date.now()), work, paused),
			{ kind: "checkin", condition: goal.condition },
			{ triggerTurn: true },
		);
	}

	function onCheckinDue(): void {
		checkinTimer = undefined;
		if (!goal || !sessionCtx) return;
		// Claude delivers a due check-in at the next turn end when a turn is running, and
		// only starts idle turns for it up to the per-prompt cap.
		if (!sessionCtx.isIdle() || idleCheckins >= MAX_IDLE_CHECKINS) {
			checkinDue = true;
			return;
		}
		idleCheckins += 1;
		deliverCheckin(idleCheckins >= MAX_IDLE_CHECKINS);
	}

	function armCheckin(): void {
		if (checkinTimer) return;
		const ms = checkinIntervalMs(process.env, checkinsDelivered);
		if (ms <= 0) return;
		checkinTimer = setTimeout(onCheckinDue, ms);
		checkinTimer.unref?.();
	}

	/** Background work keeps the goal waiting: no verdict this turn, a check-in later. */
	function deferEvaluation(): void {
		deferredSince ??= Date.now();
		if (checkinDue) {
			deliverCheckin(false);
			return;
		}
		armCheckin();
	}

	/** Claude's handling of a failed turn whose error leaves the goal set: an interactive
	 * session retries a transient failure up to MAX_TURN_RETRIES times with a growing
	 * wait, then pauses; a failure a retry would only repeat (rate or usage limit, a hook)
	 * pauses at once. CLAUDE_CODE_GOAL_CHECKIN_MINUTES=0 turns retries off, and headless
	 * runs only pause, as Claude's do. */
	function handleTurnError(ctx: ExtensionContext, message: string): void {
		const { action, cause } = classifyTurnError(message);
		const brief = message.length > 200 ? `${message.slice(0, 200)}...` : message;
		const retriesOff = checkinIntervalMs(process.env, 0) <= 0;
		if (action === "pause" || retriesOff || !ctx.hasUI || turnRetries >= MAX_TURN_RETRIES) {
			const why =
				action === "retry" && turnRetries >= MAX_TURN_RETRIES
					? `${cause}, após ${MAX_TURN_RETRIES} tentativas automáticas`
					: cause;
			clearTimeout(retryTimer);
			retryTimer = undefined;
			tell(
				ctx,
				`Objetivo pausado (${why}): "${brief}". O objetivo continua definido; envie uma mensagem para seguir.`,
				"warning",
			);
			return;
		}
		turnRetries += 1;
		const attempt = turnRetries;
		const delay = turnRetryDelayMs(attempt);
		const startedGeneration = generation;
		tell(
			ctx,
			`Objetivo ainda ativo após um turno com falha (${cause}); nova tentativa em ${Math.round(delay / 1000)}s (${attempt}/${MAX_TURN_RETRIES}).`,
			"info",
		);
		clearTimeout(retryTimer);
		retryTimer = setTimeout(() => {
			retryTimer = undefined;
			if (!goal || generation !== startedGeneration || !sessionCtx?.isIdle()) return;
			send(
				`Goal retry ${attempt}/${MAX_TURN_RETRIES} after a failed turn (${cause}: ${brief}). Continue toward the goal.\nGoal: ${goal.condition}`,
				{ kind: "retry", condition: goal.condition },
				{ triggerTurn: true },
			);
		}, delay);
		retryTimer.unref?.();
	}

	function statusText(ctx: SessionReader): string {
		const summary = currentSummary(ctx);
		if (summary) return formatActiveGoal(summary);
		if (achieved) return formatAchievedGoal(achieved);
		return NO_GOAL_TEXT;
	}

	function styleOf(theme: Theme): GoalStyle {
		return {
			accent: (s) => theme.fg("accent", s),
			success: (s) => theme.fg("success", s),
			error: (s) => theme.fg("error", s),
			warning: (s) => theme.fg("warning", s),
			dim: (s) => theme.fg("dim", s),
			bold: (s) => theme.bold(s),
		};
	}

	async function showPanel(ctx: ExtensionContext): Promise<void> {
		const state = { active: currentSummary(ctx), achieved };
		await ctx.ui.custom<void>((_tui, theme, keybindings, done) => ({
			render(width: number): string[] {
				const rule = theme.fg("borderMuted", "─".repeat(width));
				const body = goalPanelLines(state, styleOf(theme))
					.flatMap((line) => (line === "" ? [""] : wrapTextWithAnsi(line, Math.max(1, width - 2))))
					.map((line) => truncateToWidth(` ${line}`, width));
				return [rule, ...body, rule];
			},
			handleInput(data: string): void {
				if (keybindings.matches(data, "tui.select.cancel") || keybindings.matches(data, "tui.select.confirm"))
					done();
			},
			invalidate(): void {},
		}));
	}

	nycode.registerMessageRenderer<GoalMessageDetails>(GOAL_MESSAGE, (message, options, theme) => {
		const content =
			typeof message.content === "string"
				? message.content
				: message.content.map((c) => (c.type === "text" ? c.text : "")).join("");
		const lines = goalMessageLines(
			content,
			message.details,
			options.expanded,
			styleOf(theme),
			options.keyHint("app.tools.expand", "expandir"),
		);
		return new Text(lines.join("\n"), options.outputPad, 0);
	});

	nycode.registerCommand("goal", {
		description:
			'Set a goal the session keeps working toward; supports --verify "<cmd>", --audit, --max-minutes <N>, --max-idle-turns <N>; /goal shows status, /goal clear stops',
		handler: async (args, ctx) => {
			sessionCtx = ctx;
			const raw = args.trim();
			if (raw === "") {
				if (ctx.mode !== "tui") {
					tell(ctx, statusText(ctx), "info");
					return;
				}
				await showPanel(ctx);
				return;
			}
			if (isClearAlias(raw)) {
				const cleared = endGoal(ctx, "cleared");
				if (cleared === undefined) tell(ctx, "Nenhum objetivo definido", "info");
				else send(`Goal cleared: ${cleared}`, { kind: "cleared", condition: cleared }, { triggerTurn: false });
				return;
			}
			const parsed = parseGoalArgs(raw, resolveGoalCaps(nycode.getSettings?.(), process.env));
			if (parsed.kind === "error") {
				tell(ctx, parsed.message, "error");
				return;
			}
			const { condition, verifyCommand, caps } = parsed;
			if (condition === "") {
				tell(ctx, "Informe a condição do objetivo após as flags.", "error");
				return;
			}
			if (condition.length > GOAL_CONDITION_MAX_CHARS) {
				tell(
					ctx,
					`A condição do objetivo é limitada a ${GOAL_CONDITION_MAX_CHARS} caracteres (recebi ${condition.length})`,
					"error",
				);
				return;
			}
			const blocked = goalUnavailable(ctx);
			if (blocked) {
				tell(ctx, blocked, "error");
				return;
			}
			if (verifyCommand) {
				const trust = await ensureVerifyCommandTrusted(ctx, verifyCommand);
				if (trust.kind === "denied") {
					tell(ctx, trust.reason, trust.level);
					return;
				}
			}
			activate(ctx, condition, { verifyCommand, caps });
			nycode.appendEntry(GOAL_ENTRY, {
				state: "active",
				condition,
				...(verifyCommand ? { verifyCommand } : {}),
				caps,
			} satisfies GoalEntry);
			if (!ctx.hasUI) tell(ctx, `Objetivo definido: ${condition}`, "info");
			send(
				kickoffPrompt(condition),
				{ kind: "set", condition },
				ctx.isIdle() ? { triggerTurn: true } : { triggerTurn: true, deliverAs: "followUp" },
			);
			if (!ctx.hasUI) await ctx.waitForIdle();
		},
	});

	nycode.events.on(SUBAGENT_CHANNEL, (data) => {
		if (!isSubagentPhaseEvent(data)) return;
		if (data.phase === "start") running.set(data.agentId, data.agentType);
		else running.delete(data.agentId);
	});

	nycode.on("session_start", (_event, ctx) => {
		sessionCtx = ctx;
		goal = undefined;
		achieved = undefined;
		generation += 1;
		turnUsedTools = false;
		turnMadeProgress = false;
		noProgressStreak = 0;
		idleTurns = 0;
		lastTurnError = undefined;
		checkinsDelivered = 0;
		idleCheckins = 0;
		endDeferral();
		stopIndicator(ctx);
		const entry = lastGoalEntry(ctx);
		if (entry?.state !== "active") return;
		activate(ctx, entry.condition, {
			verifyCommand: entry.verifyCommand,
			caps: entry.caps ?? DEFAULT_GOAL_CAPS,
		});
		tell(ctx, `Objetivo restaurado: ${entry.condition}`, "info");
	});

	nycode.on("session_shutdown", () => {
		stopCheckin();
		stopRetry();
		clearInterval(indicatorTimer);
		indicatorTimer = undefined;
	});

	nycode.on("agent_start", () => {
		turnUsedTools = false;
		turnMadeProgress = false;
	});

	nycode.on("tool_execution_start", (event) => {
		turnUsedTools = true;
		if (isProgressTool(event?.toolName)) {
			turnMadeProgress = true;
		}
	});

	nycode.on("input", (event) => {
		if (event.source === "extension") return;
		noProgressStreak = 0;
		idleTurns = 0;
		idleCheckins = 0;
		stopRetry();
	});

	nycode.on("before_provider_request", (event) => {
		if (!goal) return undefined;
		return relocateGoalCacheBreakpoints(event.payload);
	});

	nycode.on("agent_end", async (event, ctx) => {
		sessionCtx = ctx;
		const last = lastAssistant(event.messages);
		lastTurnError = undefined;
		if (!goal) return;

		if (last?.stopReason !== "aborted" && last?.stopReason !== "error") {
			idleTurns = turnMadeProgress ? 0 : idleTurns + 1;
		}
		const classification = classifyGoalStop({
			stopReason: last?.stopReason,
			errorMessage: last?.errorMessage,
			iterations: goal.iterations,
			elapsedMs: Date.now() - goal.setAt,
			idleTurns,
			caps: goal.caps,
		});
		switch (classification.kind) {
			case "user_abort":
				return;
			case "transient_provider_error":
				lastTurnError = classification.message;
				return;
			case "budget_exhausted":
				tell(ctx, formatBudgetExhausted(classification.limit, goal.caps), "warning");
				return;
			case "evaluate":
				break;
		}
		if (running.size > 0) {
			deferEvaluation();
			return;
		}
		endDeferral();
		await evaluate(ctx);
	});

	nycode.on("agent_settled", (_event, ctx) => {
		const message = lastTurnError;
		lastTurnError = undefined;
		if (!goal || message === undefined) return;
		const kind = classifyUnrecoverable(message);
		if (!kind) {
			handleTurnError(ctx, message);
			return;
		}
		endGoal(ctx, "cleared");
		const text = `Goal cleared after an unrecoverable error (${kind}): "${message}". Run /goal again to continue.`;
		send(text, { kind: "error", condition: undefined }, { triggerTurn: false });
		tell(
			ctx,
			`Objetivo encerrado após um erro sem recuperação (${kind}): "${message}". Rode /goal de novo para continuar.`,
			"warning",
		);
	});
}
