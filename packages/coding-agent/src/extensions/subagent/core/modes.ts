/**
 * The four ways the subagent tool runs a request: single, chain, parallel and
 * background, plus the project-agent gate every one of them passes first.
 *
 * Each returns a finished tool result; the extension entry point only picks which.
 */

import { randomUUID } from "node:crypto";
import * as path from "node:path";
import type { ExtensionAPI, ExtensionContext } from "../../../core/extensions/types.ts";
import { resolveNycodeSettings } from "../../../core/settings/settings-nycode.ts";
import type { SessionMailbox } from "../../_shared/events/session-mailbox.ts";
import { SUBAGENT_CHANNEL } from "../../_shared/events/subagent-events.ts";
import { runSubagentStartHooks } from "../../_shared/events/subagent-hooks.ts";
import { isProjectApproved } from "../../_shared/project/project-approval.ts";
import { cliSettings } from "../../_shared/settings/cli-settings.ts";
import { sanitizeSubagentOutput, sanitizeSubagentText } from "../../_shared/util/sanitize-output.ts";
import { errorMessage } from "../../_shared/util/values.ts";
import { capForContext } from "../../_shared/web/output-guard.ts";
import { enabled as prefixCache1hEnabled } from "../../prefix-cache-1h/index.ts";
import { announceExternalFinish, announceExternalStart } from "../../todo/external.ts";
import type { Delegation } from "../delegation.ts";
import { childRunEnv, turnKillLimit } from "../env/child-env.ts";
import { activeBackgroundRuns, MAX_BACKGROUND_RUNS, startBackgroundRun } from "../fleet/background.ts";
import { activeAutoBatchSlots } from "../fleet/detach.ts";
import { laneCorrelation, laneOutcome } from "../fleet/tracker.ts";
import type { NotificationCoalescer } from "../fork/coalescer.ts";
import { formatForkDirective, removeForkSnapshot, writeForkSnapshot } from "../fork/fork-snapshot.ts";
import { framedReport } from "../handback/index.ts";
import { parallelConcurrency } from "../nesting/index.ts";
import { type TreeLimits, watchRun } from "../nesting/limits.ts";
import { type AgentConfig, resolveModelAlias } from "../registry/agents.ts";
import { backgroundCompletionText } from "../registry/registry-text.ts";
import { getFinalOutput } from "../render/render.ts";
import { resolveSpawn, type SpawnRequest } from "../routing/apply.ts";
import { checkTypedText, withOutputContract } from "../typed-output/index.ts";
import {
	agentHooksEnv,
	agentInvocationArgs,
	agentMemoryPromptSection,
	applyCallOverrides,
	childPromptBody,
	forkAgent,
	prepareTaskArg,
	unresolvedToolsError,
	withMemoryTools,
	worktreeIsolationEnv,
} from "./child.ts";
import {
	classifyProviderStopReason,
	isRateLimitSignal,
	MAX_PARALLEL_TASKS,
	mapWithConcurrencyAndPrefixStagger,
	ProviderStopError,
	resolvePrefixStaggerMs,
} from "./concurrency.ts";
import type {
	ChainStepParam,
	MakeDetails,
	SubagentMode,
	SubagentParamsStatic,
	TaskItemParam,
	ToolResult,
	TypedCall,
} from "./params.ts";
import {
	getNycodeInvocation,
	type OnUpdateCallback,
	type RunAgentOptions,
	removeTmpPrompt,
	runSingleAgent,
	type SubagentPhaseSink,
	writePromptToTempFile,
} from "./run.ts";
import type { SingleResult } from "./types.ts";
import { type AgentWorktree, cleanupAgentWorktree, createAgentWorktree } from "./worktree.ts";

/**
 * Decide how to gate project-scoped agents, whose system prompt and tools are
 * repo-controlled. Untrusted projects require interactive confirmation, and are
 * refused when headless; trusted projects run unless confirmProjectAgents asks
 * for a prompt anyway.
 */
export function projectAgentGate(
	projectAgentCount: number,
	trusted: boolean,
	hasUI: boolean,
	confirmProjectAgents: boolean,
): "allow" | "confirm" | "refuse" {
	if (projectAgentCount === 0) return "allow";
	if (trusted && !confirmProjectAgents) return "allow";
	if (hasUI) return "confirm";
	return trusted ? "allow" : "refuse";
}

/** Everything a mode handler needs from the surrounding execute() call. */
export interface ModeContext {
	agents: AgentConfig[];
	defaultCwd: string;
	signal: AbortSignal | undefined;
	onUpdate: OnUpdateCallback | undefined;
	makeDetails: MakeDetails;
	onPhase?: SubagentPhaseSink;
	skillRoots: string[];
	availableModels: ReadonlyArray<{ id: string }>;
	projectApproved: boolean;
	onUsage?: RunAgentOptions["onUsage"];
	/** Eval-gated forkContext/outputSchema of a single-mode call (delegation.ts). */
	delegation?: Delegation;
	/** experimental.subagentV2: deadline and verified changes per run (nesting/limits.ts). */
	treeLimits?: TreeLimits;
}

export async function checkProjectAgentGate(
	params: SubagentParamsStatic,
	agents: AgentConfig[],
	ctx: ExtensionContext,
	projectAgentsDir: string | null,
	gateMode: SubagentMode,
	makeDetails: MakeDetails,
): Promise<ToolResult | null> {
	const requestedAgentNames = new Set<string>();
	if (params.agent) requestedAgentNames.add(params.agent);
	for (const step of params.chain ?? []) requestedAgentNames.add(step.agent);
	for (const t of params.tasks ?? []) requestedAgentNames.add(t.agent);
	const requestedProjectAgents = [...requestedAgentNames]
		.map((name) => agents.find((a) => a.name === name))
		.filter((a): a is AgentConfig => a?.source === "project");

	// No project agents means nothing repo-controlled to gate; skip the approval check so a
	// user-scope run never prompts or persists a trust decision it does not need.
	if (requestedProjectAgents.length === 0) return null;

	// isProjectTrusted alone is true for a repo Nycode never asked about; see project-approval.
	const approved = await isProjectApproved(ctx);
	const gate = projectAgentGate(
		requestedProjectAgents.length,
		approved,
		ctx.hasUI,
		params.confirmProjectAgents ?? false,
	);
	// Agent names come from repo-controlled frontmatter; a newline in one would otherwise
	// let it write its own "Source:" line into the prompt body.
	const names = requestedProjectAgents.map((a) => a.name.replace(/\s+/g, " ").trim()).join(", ");
	if (gate === "refuse") {
		return {
			content: [
				{
					type: "text",
					text: `Project-local agents (${names}) require a trusted project; refusing in non-interactive mode.`,
				},
			],
			details: makeDetails(gateMode)([]),
		};
	}
	if (gate === "confirm") {
		// Each agent knows where it was loaded from; projectAgentsDir only ever held the project's nycode agents dir.
		const dirs = [...new Set(requestedProjectAgents.map((a) => path.dirname(a.filePath)))];
		const dir = dirs.join(", ") || projectAgentsDir || "(unknown)";
		const ok = await ctx.ui.confirm(
			"Run project-local agents?",
			`Agents: ${names}\nSource: ${dir}\n\nProject agents are repo-controlled. Only continue for trusted repositories.`,
		);
		if (!ok)
			return {
				content: [{ type: "text", text: "Canceled: project-local agents not approved." }],
				details: makeDetails(gateMode)([]),
			};
	}
	return null;
}

/** Whether a run belongs in the background: the caller asked, or Claude's
 * `background: true` frontmatter keeps the agent there even on a foreground ask
 * (single mode). `defaultBackground` (root interactive TUI) also backgrounds a call (single, parallel or chain)
 * that left `background` unset; an explicit `background: false` keeps it in the foreground. */
export function wantsBackground(
	params: { background?: boolean; agent?: string },
	agents: AgentConfig[],
	defaultBackground = false,
): boolean {
	if (params.background) return true;
	if (params.agent !== undefined && agents.find((a) => a.name === params.agent)?.background === true) return true;
	return defaultBackground && params.background === undefined;
}

/** Background runs plus automatically detached batches share one cap. */
function backgroundCapReached(): boolean {
	return activeBackgroundRuns() + activeAutoBatchSlots() >= MAX_BACKGROUND_RUNS;
}

function backgroundCapResult(makeDetails: MakeDetails): ToolResult {
	return {
		content: [
			{
				type: "text",
				text: `Too many background runs (max ${MAX_BACKGROUND_RUNS} running). Wait for one to finish; check progress with {status: true}.`,
			},
		],
		details: makeDetails("single")([]),
	};
}

/** The agent and task a background request names, or the refusal when it names no
 * runnable single-mode target. */
function backgroundTarget(
	params: SubagentParamsStatic,
	agents: AgentConfig[],
	makeDetails: MakeDetails,
): { task: string; agent: AgentConfig } | ToolResult {
	const task = params.task;
	const agentName = params.agent;
	if (!task || !agentName) {
		return {
			content: [{ type: "text", text: "background: true requires single mode (agent + task)." }],
			details: makeDetails("single")([]),
		};
	}
	const agent = agents.find((a) => a.name === agentName);
	if (!agent) {
		const available = agents.map((a) => `"${a.name}"`).join(", ") || "none";
		return {
			content: [{ type: "text", text: `Unknown agent: "${agentName}". Available agents: ${available}.` }],
			details: makeDetails("single")([]),
		};
	}
	const toolsError = unresolvedToolsError(agent);
	if (toolsError) {
		return {
			content: [{ type: "text", text: toolsError }],
			details: makeDetails("single")([]),
		};
	}
	return { task, agent };
}

/** Everything runBackgroundMode needs from the surrounding execute() call, grouped so
 * the parameter list stays in bounds. */
export interface BackgroundContext {
	agents: AgentConfig[];
	defaultCwd: string;
	nycode: ExtensionAPI;
	/** Hands the completion to the session current when the run ends, which after a
	 * /new, /resume, /fork or /reload is not the one whose Nycode started it. */
	deliver: SessionMailbox["deliver"];
	makeDetails: MakeDetails;
	skillRoots: string[];
	availableModels: ReadonlyArray<{ id: string }>;
	projectApproved: boolean;
	/** experimental.subagentV2: deadline and verified changes (nesting/limits.ts). */
	treeLimits?: TreeLimits;
	onUsage?: RunAgentOptions["onUsage"];
	/** Optional debounced coalescer so concurrent background completions wake the parent once. */
	coalescer?: NotificationCoalescer;
	/** Returns true when sibling background runs are still live or parent is busy. */
	shouldCoalesce?: () => boolean;
}

export async function runBackgroundMode(params: SubagentParamsStatic, context: BackgroundContext): Promise<ToolResult> {
	const { agents, defaultCwd, nycode, deliver, makeDetails, skillRoots, availableModels, projectApproved } = context;
	const target = backgroundTarget(params, agents, makeDetails);
	if ("content" in target) return target;
	// Per-call isolation and turn cap (Claude Code audit) and output contract (OhMyPi audit finding 15), as the
	// foreground path applies them.
	const { outputSchema } = params;
	const overridden = applyCallOverrides(target.agent, { isolation: params.isolation, maxTurns: params.maxTurns });
	const agent: AgentConfig = params.isolated ? { ...overridden, isolation: "worktree" } : overridden;
	const task = outputSchema ? withOutputContract(target.task, outputSchema) : target.task;
	if (backgroundCapReached()) {
		return backgroundCapResult(makeDetails);
	}
	const runCwd = params.cwd ?? defaultCwd;
	// Anchor project/local memory at the session project (defaultCwd), which is the one
	// projectApproved gated; see the foreground path for why runCwd must not be used.
	const memorySection = agentMemoryPromptSection(agent, defaultCwd, projectApproved);
	const routed = resolveSpawn(agent, params, task);
	const args = agentInvocationArgs(
		memorySection ? { ...routed.agent, tools: withMemoryTools(routed.agent.tools) } : routed.agent,
		resolveModelAlias(routed.agent.modelAlias, availableModels),
	);
	args.push(...routed.args);
	// The parent's --settings and --setting-sources, as for a foreground child (run.ts).
	args.push(...cliSettings().forwardArgs);
	let tmpPrompt: { dir: string; filePath: string } | undefined;
	const promptBody = childPromptBody(routed.agent, skillRoots, memorySection);
	if (promptBody.trim()) {
		tmpPrompt = await writePromptToTempFile(agent.name, promptBody);
		// Claude: the agent body replaces the default system prompt (see the
		// foreground path).
		args.push("--system-prompt", tmpPrompt.filePath);
	}
	// The same isolation boundary as the foreground path: no worktree, no run. Created
	// after the temp prompt, so a prompt write that throws has nothing to leak; the cap
	// refusal below removes it again.
	let worktree: AgentWorktree | undefined;
	if (agent.isolation === "worktree") {
		const created = await createAgentWorktree(runCwd, agent.name);
		if ("error" in created) {
			removeTmpPrompt(tmpPrompt);
			return {
				content: [
					{ type: "text", text: `isolation: worktree could not be created for ${agent.name}: ${created.error}` },
				],
				details: makeDetails("single")([]),
			};
		}
		worktree = created;
	}
	// Preset id lets SubagentStart hooks run pre-spawn with the run's actual id.
	const presetId = `bg-${randomUUID().slice(0, 8)}`;
	const startContexts = await runSubagentStartHooks(agent.name, presetId);
	const preparedTask = prepareTaskArg(task, startContexts);
	args.push(...preparedTask.args);
	const launcher = getNycodeInvocation([]);
	const baseEnv: Record<string, string> = {
		...agentHooksEnv(agent, presetId),
		...childRunEnv(agent),
		...worktreeIsolationEnv(worktree?.dir, runCwd),
		...(agent.maxTurns ? { NYCODE_SUBAGENT_MAX_TURNS: String(agent.maxTurns) } : {}),
	};
	const watch = watchRun(presetId, worktree?.dir ?? runCwd, task, context.treeLimits);
	// Checked again after the awaits above: automatic batches may have taken the room meanwhile.
	const id = backgroundCapReached()
		? null
		: startBackgroundRun(
				agent.name,
				task,
				{
					command: launcher.command,
					args: [...launcher.args, ...args],
					cwd: worktree?.dir ?? runCwd,
					env: { ...baseEnv, ...routed.env },
					baseEnv,
					launcher: { command: launcher.command, prefixArgs: launcher.args },
					agentConfig: agent,
					...(memorySection !== undefined ? { memorySection } : {}),
					skillRoots,
					availableModels,
					...(tmpPrompt ? { promptBody } : {}),
					...(turnKillLimit(agent) !== undefined ? { maxTurns: turnKillLimit(agent) } : {}),
				},
				(run) => {
					removeTmpPrompt(tmpPrompt);
					removeTmpPrompt(preparedTask.tmpFile);
					for (const note of watch?.finish() ?? []) run.output = `${run.output ?? ""}\n${note}`.trim();
					if (outputSchema && run.state === "done") {
						const checked = checkTypedText(run.output ?? "", outputSchema);
						run.output =
							checked.kind === "valid"
								? checked.text
								: `${run.output ?? ""}\n[outputSchema: ${checked.reason}]`.trim();
					}
					const finish = (): void => {
						// A delivery that throws must not escape: driveRun's catch covers the synchronous
						// path, but the worktree branch reaches here from an async continuation outside it.
						try {
							const sanitizedRun = {
								...run,
								output: run.output
									? sanitizeSubagentOutput(run.output, { agent: run.agent, runId: run.id }).text
									: run.output,
								stderr: run.stderr ? sanitizeSubagentText(run.stderr).text : run.stderr,
							};
							deliver((current) => {
								current.events.emit(SUBAGENT_CHANNEL, {
									phase: "stop",
									agentType: run.agent,
									agentId: run.id,
									...laneOutcome(run.id),
									...(sanitizedRun.output?.trim() ? { lastAssistantMessage: sanitizedRun.output.trim() } : {}),
								});
								// todo.sync: one reminder line naming the "aguardando" item (undefined when off).
								const reminder = announceExternalFinish(
									current,
									`subagent:${run.id}`,
									run.state === "done",
									`${run.agent}, ${run.state}`,
								);
								const text = backgroundCompletionText(sanitizedRun);
								const content = reminder ? `${text}\n${reminder}` : text;
								if (context.coalescer) {
									context.coalescer.enqueue(
										{ id: run.id, agent: run.agent, state: run.state, content, triggerTurn: true },
										{ immediate: !(context.shouldCoalesce?.() ?? true) },
									);
								} else {
									current.sendMessage(
										{
											customType: "subagent-background",
											content,
											display: true,
										},
										{ triggerTurn: true },
									);
								}
							});
						} catch {
							// The current session refused it; nothing else can take it.
						}
					};
					if (!worktree) {
						finish();
						return;
					}
					// Cleanup only removes a pristine worktree; a kept one is reported in the
					// completion text so the parent knows where the changes live.
					const keptWorktree = worktree;
					void cleanupAgentWorktree(runCwd, keptWorktree)
						.then((outcome) => {
							if (outcome === "kept")
								run.output =
									`${run.output ?? ""}\n[isolation: worktree kept at ${keptWorktree.dir} (branch ${keptWorktree.branch}); the agent's changes live there]`.trim();
						})
						.catch(() => {})
						.finally(finish);
				},
				presetId,
			);
	if (id === null) {
		watch?.finish();
		// Lost the cap race to a parallel batch: the atomic check inside startBackgroundRun
		// refused. A pristine worktree is removed by the same cleanup a finished run uses.
		removeTmpPrompt(tmpPrompt);
		removeTmpPrompt(preparedTask.tmpFile);
		if (worktree) await cleanupAgentWorktree(runCwd, worktree).catch(() => {});
		return backgroundCapResult(makeDetails);
	}
	nycode.events.emit(SUBAGENT_CHANNEL, { phase: "start", agentType: agent.name, agentId: id, ...laneCorrelation() });
	announceExternalStart(nycode, `subagent:${id}`, `subagent ${agent.name} ${id}`);
	return {
		content: [
			{
				type: "text",
				text: `Started background run ${id} (${agent.name}). A notification will arrive on completion; check progress with {status: true}.${routed.note ? `\n${routed.note}` : ""}`,
			},
		],
		details: makeDetails("single")([]),
	};
}

export async function runChainMode(chain: ChainStepParam[], mode: ModeContext): Promise<ToolResult> {
	const { agents, defaultCwd, signal, onUpdate, makeDetails } = mode;
	const results: SingleResult[] = [];
	let previousOutput = "";

	for (let i = 0; i < chain.length; i++) {
		const step = chain[i];
		// Function replacement: a string here would interpret $-patterns in the output.
		const taskWithContext = step.task.replaceAll("{previous}", () => previousOutput);

		// Create update callback that includes all previous results
		const chainUpdate: OnUpdateCallback | undefined = onUpdate
			? (partial) => {
					// Combine completed results with current streaming result
					const currentResult = partial.details?.results[0];
					if (currentResult) {
						const allResults = [...results, currentResult];
						onUpdate({
							content: partial.content,
							details: makeDetails("chain")(allResults),
						});
					}
				}
			: undefined;

		const result = await runSingleAgent({
			defaultCwd,
			agents,
			agentName: step.agent,
			task: taskWithContext,
			cwd: step.cwd,
			step: i + 1,
			signal,
			onUpdate: chainUpdate,
			makeDetails: makeDetails("chain"),
			onPhase: mode.onPhase,
			skillRoots: mode.skillRoots,
			availableModels: mode.availableModels,
			projectApproved: mode.projectApproved,
			treeLimits: mode.treeLimits,
			request: step,
			onUsage: mode.onUsage,
			isolation: step.isolation,
			maxTurns: step.maxTurns,
		});
		results.push(result);

		const isError = result.exitCode !== 0 || result.stopReason === "error" || result.stopReason === "aborted";
		if (isError) {
			const errorMsg = sanitizeSubagentText(
				result.errorMessage || result.stderr || getFinalOutput(result.messages) || "(no output)",
			).text;
			return {
				content: [
					{ type: "text", text: capForContext(`Chain stopped at step ${i + 1} (${step.agent}): ${errorMsg}`) },
				],
				details: makeDetails("chain")(results),
			};
		}
		previousOutput = capForContext(sanitizeSubagentText(getFinalOutput(result.messages)).text);
	}
	const lastResult = results.at(-1);
	const rawFinal = getFinalOutput(lastResult?.messages ?? []);
	const finalText = rawFinal
		? sanitizeSubagentOutput(rawFinal, { agent: lastResult?.agent ?? "chain", wrapXml: false }).text
		: "(no output)";
	return {
		content: [{ type: "text", text: capForContext(framedReport(chain[chain.length - 1].agent, finalText)) }],
		details: makeDetails("chain")(results),
	};
}

export async function runParallelMode(tasks: TaskItemParam[], mode: ModeContext): Promise<ToolResult> {
	const { agents, defaultCwd, signal, onUpdate, makeDetails } = mode;
	if (tasks.length > MAX_PARALLEL_TASKS)
		return {
			content: [
				{
					type: "text",
					text: `Too many parallel tasks (${tasks.length}). Max is ${MAX_PARALLEL_TASKS}.`,
				},
			],
			details: makeDetails("parallel")([]),
		};

	// Track all results for streaming updates
	const allResults: SingleResult[] = new Array(tasks.length);

	// Initialize placeholder results
	for (let i = 0; i < tasks.length; i++) {
		allResults[i] = {
			agent: tasks[i].agent,
			agentSource: "unknown",
			task: tasks[i].task,
			exitCode: -1, // -1 = still running
			messages: [],
			stderr: "",
			usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, contextTokens: 0, turns: 0 },
		};
	}

	const emitParallelUpdate = () => {
		if (onUpdate) {
			const running = allResults.filter((r) => r.exitCode === -1).length;
			const done = allResults.filter((r) => r.exitCode !== -1).length;
			onUpdate({
				content: [{ type: "text", text: `Parallel: ${done}/${allResults.length} done, ${running} running...` }],
				details: makeDetails("parallel")([...allResults]),
			});
		}
	};

	const getGroupKey = (t: TaskItemParam): string => {
		const agentDef = agents.find((a) => a.name === t.agent);
		const model = t.model ?? agentDef?.model ?? resolveModelAlias(agentDef?.modelAlias, mode.availableModels) ?? "";
		const effort = t.effort ?? agentDef?.effort ?? "";
		const taskCwd = t.cwd ?? defaultCwd;
		return `${t.agent}:${model}:${effort}:${taskCwd}`;
	};

	const results = await mapWithConcurrencyAndPrefixStagger(
		tasks,
		parallelConcurrency(),
		getGroupKey,
		resolvePrefixStaggerMs(),
		async (t, index, { onFirstResponse }) => {
			let result: SingleResult;
			try {
				result = await runSingleAgent({
					defaultCwd,
					agents,
					agentName: t.agent,
					task: t.task,
					cwd: t.cwd,
					signal,
					isolated: t.isolated,
					outputSchema: t.outputSchema,
					onFirstResponse,
					onPhase: mode.onPhase,
					// Same context single and chain mode pass: without these, an agent's skills
					// preload and its model tier alias silently do nothing in parallel mode only.
					skillRoots: mode.skillRoots,
					availableModels: mode.availableModels,
					projectApproved: mode.projectApproved,
					treeLimits: mode.treeLimits,
					request: t,
					onUsage: mode.onUsage,
					isolation: t.isolation,
					maxTurns: t.maxTurns,
					// Per-task update callback
					onUpdate: (partial) => {
						const live = partial.details?.results[0];
						if (live) {
							// The streamed result already carries the running sentinel (exitCode -1, run.ts emitUpdate).
							allResults[index] = live;
							emitParallelUpdate();
						}
					},
					makeDetails: makeDetails("parallel"),
				});
			} catch (error) {
				if (signal?.aborted) throw error;
				const message = errorMessage(error);
				result = {
					agent: t.agent,
					agentSource: agents.find((a) => a.name === t.agent)?.source ?? "unknown",
					task: t.task,
					exitCode: 1,
					messages: [],
					stderr: message,
					errorMessage: message,
					usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, contextTokens: 0, turns: 0 },
				};
			}
			allResults[index] = result;
			emitParallelUpdate();
			return result;
		},
		signal,
		{
			classifyOutcome: (result) => {
				const errText = `${result.errorMessage ?? ""}\n${result.stderr ?? ""}`;
				const stopReason = result.exitCode !== 0 ? classifyProviderStopReason(errText) : undefined;
				if (stopReason) {
					return {
						providerStop: new ProviderStopError(
							stopReason,
							`Stopped sibling tasks after deterministic provider error (${stopReason}): ${result.errorMessage || result.stderr}`,
						),
					};
				}
				return { rateLimited: isRateLimitSignal(errText) };
			},
			onProviderStopSkipped: (stopError, index) => {
				const skipped: SingleResult = {
					...allResults[index],
					exitCode: 1,
					stopReason: "error",
					errorMessage: stopError.message,
				};
				allResults[index] = skipped;
				emitParallelUpdate();
				return skipped;
			},
		},
	);

	const successCount = results.filter((r) => r.exitCode === 0).length;
	const summaries = results.map((r) => {
		const raw = getFinalOutput(r.messages);
		const output = raw ? sanitizeSubagentOutput(raw, { agent: r.agent, wrapXml: false }).text : "";
		const status = r.exitCode === 0 ? "completed" : "failed";
		const errFallback = r.exitCode !== 0 ? r.errorMessage || r.stderr : "";
		const detail =
			framedReport(r.agent, output) || (errFallback ? sanitizeSubagentText(errFallback).text : "") || "(no output)";
		return `[${r.agent}] ${status}: ${detail}`;
	});
	return {
		content: [
			{
				type: "text",
				// Full reports, so a fan-out can be synthesized from; capped at Nycode's tool-output budget.
				text: capForContext(`Parallel: ${successCount}/${results.length} succeeded\n\n${summaries.join("\n\n")}`),
			},
		],
		details: makeDetails("parallel")(results),
	};
}

export async function runSingleMode(
	agentName: string,
	task: string,
	cwd: string | undefined,
	mode: ModeContext,
	request?: SpawnRequest & TypedCall & { isolation?: "none" | "worktree"; maxTurns?: number },
): Promise<ToolResult> {
	const { agents, defaultCwd, signal, onUpdate, makeDetails } = mode;
	const result = await runSingleAgent({
		defaultCwd,
		agents,
		agentName,
		task,
		cwd,
		signal,
		isolated: request?.isolated,
		outputSchema: request?.outputSchema,
		onUpdate,
		makeDetails: makeDetails("single"),
		onPhase: mode.onPhase,
		skillRoots: mode.skillRoots,
		availableModels: mode.availableModels,
		projectApproved: mode.projectApproved,
		treeLimits: mode.treeLimits,
		request,
		onUsage: mode.onUsage,
		isolation: request?.isolation,
		maxTurns: request?.maxTurns,
		delegation: mode.delegation,
	});
	const isError = result.exitCode !== 0 || result.stopReason === "error" || result.stopReason === "aborted";
	if (isError) {
		const errorMsg = sanitizeSubagentText(
			result.errorMessage || result.stderr || getFinalOutput(result.messages) || "(no output)",
		).text;
		return {
			content: [{ type: "text", text: capForContext(`Agent ${result.stopReason || "failed"}: ${errorMsg}`) }],
			details: makeDetails("single")([result]),
		};
	}
	const raw = getFinalOutput(result.messages);
	const sanitized = raw ? sanitizeSubagentOutput(raw, { agent: result.agent, wrapXml: false }).text : "(no output)";
	return {
		content: [{ type: "text", text: capForContext(framedReport(agentName, sanitized)) }],
		details: makeDetails("single")([result]),
	};
}

/** Validate `fork: true` constraints: single mode with task only, incompatible with agent/tasks/chain/resume. */
export function validateForkParams(params: SubagentParamsStatic): string | undefined {
	if (process.env.NYCODE_SUBAGENT_FORK === "0") {
		return "Subagent fork mode is disabled (NYCODE_SUBAGENT_FORK=0).";
	}
	if (params.agent) return 'fork: true cannot be combined with "agent"; the forked child inherits the parent session.';
	if ((params.tasks?.length ?? 0) > 0) return 'fork: true cannot be combined with "tasks" (parallel mode).';
	if ((params.chain?.length ?? 0) > 0) return 'fork: true cannot be combined with "chain" (sequential mode).';
	if (params.resume || params.cancel || params.status || params.send) {
		return "fork: true cannot be combined with resume, cancel, status, or send.";
	}
	if (!params.task?.trim()) return 'fork: true requires "task" describing the forked assignment.';
	return undefined;
}

/** Run a cache-preserving forked subagent inheriting the parent's exact prefix and history. */
export async function runForkMode(
	params: SubagentParamsStatic,
	ctx: ExtensionContext,
	toolCallId: string,
	mode: ModeContext,
	nycode: ExtensionAPI,
): Promise<ToolResult> {
	const invalid = validateForkParams(params);
	if (invalid) {
		return { content: [{ type: "text", text: invalid }], details: mode.makeDetails("single")([]) };
	}
	const prefix1h = prefixCache1hEnabled(
		ctx.hasUI,
		resolveNycodeSettings(nycode.getSettings?.(), process.env).harness.prefixCache1h,
		process.env,
	);
	const snapshot = writeForkSnapshot(ctx, toolCallId, {
		activeTools: nycode.getActiveTools(),
		thinkingLevel: nycode.getThinkingLevel?.(),
		prefixCache1h: prefix1h,
	});
	const syntheticAgent = forkAgent({});
	try {
		const result = await runSingleAgent({
			defaultCwd: mode.defaultCwd,
			agents: [syntheticAgent],
			agentName: syntheticAgent.name,
			task: formatForkDirective(params.task ?? ""),
			cwd: params.cwd,
			signal: mode.signal,
			onUpdate: mode.onUpdate,
			makeDetails: mode.makeDetails("single"),
			onPhase: mode.onPhase,
			skillRoots: mode.skillRoots,
			availableModels: mode.availableModels,
			projectApproved: mode.projectApproved,
			onUsage: mode.onUsage,
			isolation: params.isolation,
			maxTurns: params.maxTurns,
			forkSnapshot: { manifestPath: snapshot.manifestPath, manifest: snapshot.manifest },
		});
		const isError = result.exitCode !== 0 || result.stopReason === "error" || result.stopReason === "aborted";
		if (isError) {
			const errorMsg = sanitizeSubagentText(
				result.errorMessage || result.stderr || getFinalOutput(result.messages) || "(no output)",
			).text;
			return {
				content: [
					{ type: "text", text: capForContext(`Forked agent ${result.stopReason || "failed"}: ${errorMsg}`) },
				],
				details: mode.makeDetails("single")([result]),
			};
		}
		const raw = getFinalOutput(result.messages);
		const sanitized = raw ? sanitizeSubagentOutput(raw, { agent: result.agent }).text : "(no output)";
		return {
			content: [{ type: "text", text: capForContext(sanitized) }],
			details: mode.makeDetails("single")([result]),
		};
	} finally {
		removeForkSnapshot(snapshot);
	}
}
