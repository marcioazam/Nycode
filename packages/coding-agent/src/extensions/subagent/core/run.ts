/**
 * Running one child agent: spawn a `nycode` process, parse its JSON event stream back
 * into messages and usage, and tear the child down on abort or a maxTurns cap.
 *
 * The only place in the subagent extension that owns a process, a temp file or a
 * worktree; everything about how the child was configured lives in child.ts.
 */

import { type ChildProcessByStdio, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { Readable } from "node:stream";
import { StringDecoder } from "node:string_decoder";
import type { AgentToolResult } from "@nycode/agent-core";
import type { Message, Usage } from "@nycode/ai";
import { APP_NAME } from "../../../config.ts";
import { withFileMutationQueue } from "../../../core/tools/file-mutation-queue.ts";
import { combineUsage } from "../../../core/usage-totals.ts";
import { emitSubagentTextDelta } from "../../../modes/json-event.ts";
import { runSubagentStartHooks } from "../../_shared/events/subagent-hooks.ts";
import { cliSettings } from "../../_shared/settings/cli-settings.ts";
import { killProcessTree } from "../../_shared/shell/process-tree.ts";
import {
	type Delegation,
	OUTPUT_FILE_ENV,
	OUTPUT_SCHEMA_ENV,
	readStructuredOutput,
	STRUCTURED_OUTPUT_TOOL,
	withForkModel,
	withStructuredOutputTool,
	writeForkSession,
} from "../delegation.ts";
import { currentFleetDir, fleetChildEnv, stopOrigin } from "../fleet/store.ts";
import { configuredRuntime, finishExitCode, startTracking, stopNote, toolCallScope } from "../fleet/tracker.ts";
import { FORK_PREFIX_1H_ENV, FORK_SNAPSHOT_ENV, type ForkSnapshotManifest } from "../fork/fork-snapshot.ts";
import { childNestingEnv, claimSpawns, recordSpawnCost, subagentDepth } from "../nesting/index.ts";
import { type AgentConfig, resolveModelAlias } from "../registry/agents.ts";
import { buildCappedRunSummary, getFinalOutput, tailCappedActions } from "../render/render.ts";
import {
	makeSessionDir,
	respawnDelayMs,
	respawnTask,
	shouldRespawn,
	sleepAbortable,
	useSessionArgs,
} from "../respawn/index.ts";
import { resolveSpawn, type SpawnRequest } from "../routing/apply.ts";
import { withTeamTool } from "../team/types.ts";
import { checkTypedOutput, withIsolation, withOutputContract } from "../typed-output/index.ts";
import {
	agentHooksEnv,
	agentInvocationArgs,
	agentMemoryPromptSection,
	applyCallOverrides,
	childPromptBody,
	forkInvocationArgs,
	prepareTaskArg,
	unresolvedToolsError,
	withMemoryTools,
} from "./child.ts";
import type { SingleResult, SubagentDetails } from "./types.ts";
import { type AgentWorktree, cleanupAgentWorktree, createAgentWorktree } from "./worktree.ts";
export async function writePromptToTempFile(
	agentName: string,
	prompt: string,
): Promise<{ dir: string; filePath: string }> {
	const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "nycode-subagent-"));
	const safeName = agentName.replace(/[^\w.-]+/g, "_");
	const filePath = path.join(tmpDir, `prompt-${safeName}.md`);
	await withFileMutationQueue(filePath, async () => {
		await fs.promises.writeFile(filePath, prompt, { encoding: "utf-8", mode: 0o600 });
	});
	return { dir: tmpDir, filePath };
}

/** Exported as a test seam: the fallbacks only fire in packaged distributions
 * (bun single-file, compiled binary), which no CI run reaches naturally. */
export function getNycodeInvocation(args: string[]): { command: string; args: string[] } {
	const currentScript = process.argv[1];
	const isBunVirtualScript = currentScript?.startsWith("/$bunfs/root/");
	if (currentScript && !isBunVirtualScript && fs.existsSync(currentScript)) {
		return { command: process.execPath, args: [currentScript, ...args] };
	}

	const execName = path.basename(process.execPath).toLowerCase();
	const isGenericRuntime = /^(node|bun)(\.exe)?$/.test(execName);
	if (!isGenericRuntime) {
		return { command: process.execPath, args };
	}

	return { command: APP_NAME, args };
}

export type OnUpdateCallback = (partial: AgentToolResult<SubagentDetails>) => void;

type AssistantMessage = Extract<Message, { role: "assistant" }>;

function accumulateAssistantMessage(result: SingleResult, msg: AssistantMessage): void {
	result.usage.turns++;
	const usage = msg.usage;
	if (usage) {
		result.usage.input += usage.input || 0;
		result.usage.output += usage.output || 0;
		result.usage.cacheRead += usage.cacheRead || 0;
		result.usage.cacheWrite += usage.cacheWrite || 0;
		result.usage.cost += usage.cost?.total || 0;
		result.usage.contextTokens = usage.totalTokens || 0;
	}
	if (!result.model && msg.model) result.model = msg.model;
	if (msg.stopReason) result.stopReason = msg.stopReason;
	if (msg.errorMessage) result.errorMessage = msg.errorMessage;
}

export interface RunAgentOptions {
	defaultCwd: string;
	agents: AgentConfig[];
	agentName: string;
	task: string;
	cwd?: string;
	step?: number;
	signal?: AbortSignal;
	onUpdate?: OnUpdateCallback;
	makeDetails: (results: SingleResult[]) => SubagentDetails;
	onPhase?: SubagentPhaseSink;
	/** The child's run id, set by the wrapper so the spawn env can carry it. */
	agentId?: string;
	/** SubagentStart hook context, injected ahead of the child's first prompt. */
	startContexts?: string[];
	/** Skill directories to preload from, resolved where project trust is known. */
	skillRoots?: string[];
	/** Models this user can actually run, for resolving a tier alias. */
	availableModels?: ReadonlyArray<{ id: string }>;
	/** Whether repo-controlled config (a project/local agent memory store) may be read. */
	projectApproved?: boolean;
	/** The orchestrator's per-spawn model/effort/tools/skills request (routing policy only). */
	request?: SpawnRequest;
	/** Optional usage sink to record child spend into the parent session's unified usage totals. */
	onUsage?: (provider: string, model: string, usage: Usage, note?: string) => void;
	/** Invoked once when the child emits its first assistant response (or exits early), to release prefix-staggered peers. */
	onFirstResponse?: () => void;
	/** Per-call isolation override ("none" | "worktree"). */
	isolation?: "none" | "worktree";
	/** Per-call maxTurns override (1..200). */
	maxTurns?: number;
	/** Cache-preserving fork snapshot when `fork: true`. */
	forkSnapshot?: { manifestPath: string; manifest: ForkSnapshotManifest };
	/** Eval-gated forkContext/outputSchema (delegation.ts). */
	delegation?: Delegation;
	/** Run this call in a git worktree even when the agent does not declare it (NYCODE_SUBAGENT_TYPED). */
	isolated?: boolean;
	/** JSON Schema the final answer must match; a mismatch fails the run (NYCODE_SUBAGENT_TYPED). */
	outputSchema?: Record<string, unknown>;
}

/** Publishes a child run's start/stop for the hooks extension's SubagentStart/Stop.
 * The stop carries the run's final assistant text, which Claude's SubagentStop
 * delivers as last_assistant_message. */
export type SubagentPhaseSink = (
	phase: "start" | "stop",
	agentType: string,
	agentId: string,
	lastAssistantMessage?: string,
) => void;

/** Append a note to the last assistant message that has text, the one getFinalOutput
 * returns, so the note rides the run's output instead of replacing it: a capped run
 * usually ends on a turn that only calls a tool. With no text anywhere, the last
 * assistant message carries it; with no assistant message, stderr. */
function appendResultNote(result: SingleResult, note: string): void {
	const assistants = result.messages.filter((msg): msg is AssistantMessage => msg.role === "assistant").reverse();
	const target = assistants.find((msg) => msg.content.some((part) => part.type === "text")) ?? assistants[0];
	if (target) {
		target.content.push({ type: "text", text: note });
		return;
	}
	result.stderr = result.stderr ? `${result.stderr}\n${note}` : note;
}

/** Tell the parent where a kept worktree lives. */
function appendWorktreeNote(result: SingleResult, worktree: AgentWorktree): void {
	appendResultNote(
		result,
		`[isolation: worktree kept at ${worktree.dir} (branch ${worktree.branch}); the agent's changes live there]`,
	);
}

/** The collected messages of a capped run as JSONL (one per line, mode 0o600) for
 * later diagnosis; the parent only gets a bounded summary. Never throws: a run's
 * output matters more than its transcript, so a write failure just drops the path. */
export function writeCappedTranscript(messages: Message[], runId: string): string | undefined {
	try {
		const filePath = path.join(os.tmpdir(), `nycode-subagent-capped-${runId}.jsonl`);
		fs.writeFileSync(filePath, `${messages.map((msg) => JSON.stringify(msg)).join("\n")}\n`, {
			encoding: "utf-8",
			mode: 0o600,
		});
		return filePath;
	} catch {
		return undefined;
	}
}

/** Characters of one partial stdout line buffered before the rest of the line is
 * dropped: the stream is line-delimited JSON of the child's own capped output, so a
 * line past 1 MiB is a wedged child, and without the cap it would grow the parent's
 * memory for as long as the child withholds the newline. */
const MAX_LINE_BUFFER_CHARS = 1024 * 1024;

/** Characters of child stderr kept per run. The cause opens the stream (shouldRespawn
 * matches against it whole), so the start is what is worth keeping; the cap only
 * bounds a child flooding stderr. */
const STDERR_CAP_CHARS = 256 * 1024;

/** Claude marks a maxTurns-capped run's output as partial; the note rides the
 * final assistant message like the worktree note, so the parent model sees it
 * with the output. A no-op for uncapped runs. The note carries the run's last
 * tool calls: a capped run usually ends on tool-call-only turns, and without them
 * the parent reads a stale text (or nothing) and loses all trace of the work. */
function appendPartialNote(result: SingleResult, runId: string): void {
	if (!result.partial) return;
	const { actions, lastTextBeforeActions } = tailCappedActions(result.messages);
	const transcriptPath = writeCappedTranscript(result.messages, runId);
	const summary = buildCappedRunSummary(actions, { lastTextBeforeActions, transcriptPath });
	appendResultNote(
		result,
		`[Output is partial: the subagent stopped at its maxTurns limit.${summary ? `\n${summary}` : ""}]`,
	);
}

/** A decoder for one child stream. A pipe delivers whatever bytes are ready, so a read can
 * end inside a multi-byte character: decoded on its own, each half became U+FFFD. This one
 * holds the incomplete bytes until the rest arrive. One per stream, never shared. */
export function utf8Chunks(): (chunk: Buffer | string) => string {
	const decoder = new StringDecoder("utf8");
	return (chunk) => (typeof chunk === "string" ? chunk : decoder.write(chunk));
}

/** The nycode child, or the error spawning it threw synchronously. Node normally
 * reports a spawn failure through the child's async 'error' event, but some
 * failures (confirmed on Linux: posix_spawn detects E2BIG immediately) throw at
 * the spawn() call site instead; catching it here, in one place with an explicit
 * return type, keeps the caller's non-null stdout/stderr narrowing that a bare
 * try/catch around an inline spawn() call loses. */
export function spawnChild(
	command: string,
	args: string[],
	options: { cwd: string; env: NodeJS.ProcessEnv },
	platform: NodeJS.Platform = process.platform,
): { proc: ChildProcessByStdio<null, Readable, Readable> } | { error: Error } {
	try {
		const proc = spawn(command, args, {
			...options,
			shell: false,
			stdio: ["ignore", "pipe", "pipe"],
			// Its own group, so an abort reaches grandchildren too: killing only the
			// direct child orphans a build or dev server the agent started. On Windows
			// `detached` means DETACHED_PROCESS: the child has no console, so every console
			// program it runs (each checkpoint git call) opens a visible window. There
			// taskkill /T ends the tree instead, and the child keeps the parent's console.
			detached: platform !== "win32",
			windowsHide: true,
		});
		// A third failure shape: at the descriptor limit (EMFILE, ENFILE) node returns a child
		// with no stdio and emits 'error' on the next tick. The callers wire stdout first, so
		// the deferred event would find no listener, and an unhandled 'error' exits nycode.
		if (!proc.stdout) {
			proc.on("error", () => {});
			return { error: new Error("spawn returned no stdio: the file descriptor limit is likely exhausted (EMFILE)") };
		}
		return { proc };
	} catch (error) {
		return { error: error as Error };
	}
}

/** One line of the child's JSON event stream, or undefined for a blank line, a line
 * that is not JSON, or an event that carries no message. */
function parseEventLine(
	line: string,
): { type?: string; message?: unknown; assistantMessageEvent?: { type?: string; delta?: string } } | undefined {
	if (!line.trim()) return undefined;
	let event: { type?: string; message?: unknown; assistantMessageEvent?: { type?: string; delta?: string } };
	try {
		event = JSON.parse(line);
	} catch {
		return undefined;
	}

	if (!event.message && !event.assistantMessageEvent) return undefined;
	return event;
}

export function removeTmpPrompt(tmpPrompt: { dir: string; filePath: string } | undefined): void {
	if (!tmpPrompt) return;
	try {
		fs.unlinkSync(tmpPrompt.filePath);
	} catch {
		/* ignore */
	}
	try {
		fs.rmdirSync(tmpPrompt.dir);
	} catch {
		/* ignore */
	}
}

export async function runSingleAgent(requested: RunAgentOptions): Promise<SingleResult> {
	const { isolated, outputSchema } = requested;
	const options: RunAgentOptions = {
		...requested,
		agents: isolated ? withIsolation(requested.agents, requested.agentName) : requested.agents,
		task: outputSchema ? withOutputContract(requested.task, outputSchema) : requested.task,
	};
	let firstResponseNotified = false;
	const notifyFirstResponse = (): void => {
		if (firstResponseNotified) return;
		firstResponseNotified = true;
		try {
			options.onFirstResponse?.();
		} catch {
			// Observer errors must never fail or block the subagent run.
		}
	};

	const agent = options.agents.find((a) => a.name === options.agentName);
	if (!agent) {
		try {
			return await runSingleAgentInner({ ...options, onFirstResponse: notifyFirstResponse });
		} finally {
			notifyFirstResponse();
		}
	}
	// A refused launch (Claude's zero-tools error) never starts, so no
	// SubagentStart/Stop pair fires for it.
	const toolsError = unresolvedToolsError(agent);
	if (toolsError) {
		notifyFirstResponse();
		return {
			agent: agent.name,
			agentSource: agent.source,
			task: options.task,
			exitCode: 1,
			messages: [],
			stderr: toolsError,
			usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, contextTokens: 0, turns: 0 },
			step: options.step,
		};
	}
	const agentId = `fg-${randomUUID().slice(0, 8)}`;
	// SubagentStart hooks run pre-spawn through the seam so their additionalContext
	// reaches the child before its first prompt.
	const startContexts = await runSubagentStartHooks(agent.name, agentId);
	phase(options, "start", agent.name, agentId);
	let result: SingleResult | undefined;
	try {
		result = await runSingleAgentInner({ ...options, agentId, startContexts, onFirstResponse: notifyFirstResponse });
		if (outputSchema && result.exitCode === 0) result = checkTypedOutput(result, outputSchema);
		return result;
	} finally {
		notifyFirstResponse();
		phase(options, "stop", agent.name, agentId, result ? getFinalOutput(result.messages) || undefined : undefined);
	}
}

/** D15: a sink that throws (a captured `nycode` gone stale after /reload) must neither replace this lane's result nor reject its siblings. */
function phase(
	options: Pick<RunAgentOptions, "onPhase">,
	...args: Parameters<NonNullable<RunAgentOptions["onPhase"]>>
): void {
	try {
		options.onPhase?.(...args);
	} catch {
		// Observers only: the lane's outcome is already decided.
	}
}

function unknownAgentResult(
	agents: AgentConfig[],
	agentName: string,
	task: string,
	step: number | undefined,
): SingleResult {
	const available = agents.map((a) => `"${a.name}"`).join(", ") || "none";
	return {
		agent: agentName,
		agentSource: "unknown",
		task,
		exitCode: 1,
		messages: [],
		stderr: `Unknown agent: "${agentName}". Available agents: ${available}.`,
		usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, contextTokens: 0, turns: 0 },
		step,
	};
}

async function runSingleAgentInner(options: RunAgentOptions): Promise<SingleResult> {
	const { defaultCwd, agents, agentName, task, cwd, step, signal, onUpdate, makeDetails } = options;
	const foundAgent = agents.find((a) => a.name === agentName);

	if (!foundAgent) return unknownAgentResult(agents, agentName, task, step);
	const agent = applyCallOverrides(foundAgent, { isolation: options.isolation, maxTurns: options.maxTurns });

	const runCwd = cwd ?? defaultCwd;
	// Claude's isolation: worktree gives the child an isolated copy of the repository.
	// A boundary that cannot be created fails the run: running against the real
	// checkout would silently drop the isolation the agent declared.
	let worktree: AgentWorktree | undefined;
	if (agent.isolation === "worktree") {
		const created = await createAgentWorktree(runCwd, agent.name);
		if ("error" in created) {
			return {
				agent: agentName,
				agentSource: agent.source,
				task,
				exitCode: 1,
				messages: [],
				stderr: `isolation: worktree could not be created: ${created.error}`,
				usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, contextTokens: 0, turns: 0 },
				step,
			};
		}
		worktree = created;
	}
	const isFork = options.forkSnapshot !== undefined;
	// Project/local memory is anchored at the SESSION project (defaultCwd), not the
	// model-supplied runCwd: projectApproved gates the session's repo, so anchoring the
	// store on a different (possibly unapproved) cwd would inject that repo's memory as
	// trusted. User-scope memory ignores cwd, so this is safe for it too.
	const memorySection = isFork
		? undefined
		: agentMemoryPromptSection(agent, defaultCwd, options.projectApproved ?? false);
	// The routing policy (docs/subagent-routing-2026-11-13.md) picks model/effort and narrows tools/skills; without one `routed.agent` is `agent`.
	const routed = isFork
		? { agent, args: [] as string[], env: {} as Record<string, string>, note: undefined }
		: resolveSpawn(agent, options.request, task);
	const outputSchema = options.delegation?.outputSchema;
	const teamAgent = withTeamTool(
		memorySection ? { ...routed.agent, tools: withMemoryTools(routed.agent.tools) } : routed.agent,
	);
	const invocationAgent = outputSchema ? withStructuredOutputTool(teamAgent) : teamAgent;
	let args = options.forkSnapshot
		? forkInvocationArgs(options.forkSnapshot.manifestPath, options.forkSnapshot.manifest)
		: agentInvocationArgs(invocationAgent, resolveModelAlias(routed.agent.modelAlias, options.availableModels ?? []));
	args.push(...routed.args);
	// forkContext: same model as the parent, or the provider prefix the child inherits is cold.
	const fork = options.delegation?.fork;
	if (fork?.model) args = withForkModel(args, fork.model);
	let structuredDir: string | undefined;
	// Claude's subagents run in-process and see the parent's --settings and
	// --setting-sources; a child nycode process has to be handed them.
	args.push(...cliSettings().forwardArgs);

	let tmpPrompt: { dir: string; filePath: string } | undefined;
	let tmpTaskFile: { dir: string; filePath: string } | undefined;
	// Sessão persistida (zz-subagent-respawn): permite reiniciar o filho com a conversa inteira; removida no finally.
	let sessionDir: string | undefined;
	let keepSession = false;
	// Lane visible from the start (status, panels), before the prompt files and the spawn.
	// Closed by the finish calls below and, on a throw before them, in the finally (finish is idempotent).
	const tracker: ReturnType<typeof startTracking> = startTracking({
		id: options.agentId ?? "",
		agent: agentName,
		task,
		...configuredRuntime(args),
		background: false,
		activity: "starting",
	});

	const currentResult: SingleResult = {
		agent: agentName,
		agentSource: agent.source,
		task,
		exitCode: 0,
		messages: [],
		stderr: "",
		usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, contextTokens: 0, turns: 0 },
		model: agent.model,
		step,
	};

	const emitUpdate = () => {
		if (onUpdate) {
			onUpdate({
				content: [{ type: "text", text: getFinalOutput(currentResult.messages) || "(running...)" }],
				// -1 = still running (the parallel placeholder's sentinel): mid-run currentResult.exitCode is 0,
				// which every mode's card and renderer read as "done".
				details: makeDetails([{ ...currentResult, exitCode: -1 }]),
			});
		}
	};

	try {
		const structuredEnv: Record<string, string> = {};
		if (!isFork) {
			sessionDir = makeSessionDir();
			const childSessionId = `nycode-fg-${randomUUID().slice(0, 8)}`;
			if (sessionDir) useSessionArgs(args, sessionDir, childSessionId);
			if (fork) {
				if (!sessionDir) throw new Error("forkContext needs a session directory for the child");
				writeForkSession(sessionDir, childSessionId, worktree?.dir ?? runCwd, fork.entries);
			}
			if (outputSchema) {
				structuredDir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-structured-"));
				structuredEnv[OUTPUT_SCHEMA_ENV] = JSON.stringify(outputSchema);
				structuredEnv[OUTPUT_FILE_ENV] = path.join(structuredDir, "output.json");
			}
			const promptBody = childPromptBody(routed.agent, options.skillRoots ?? [], memorySection);
			if (promptBody.trim()) {
				tmpPrompt = await writePromptToTempFile(agent.name, promptBody);
				// Claude: the agent body IS the subagent's system prompt, replacing the
				// default, not an addition to it (--system-prompt reads a file path too).
				args.push("--system-prompt", tmpPrompt.filePath);
			}
		}

		const preparedTask = prepareTaskArg(task, options.startContexts ?? [], { raw: isFork });
		tmpTaskFile = preparedTask.tmpFile;
		args.push(...preparedTask.args);
		const forkEnv: Record<string, string> = options.forkSnapshot
			? {
					[FORK_SNAPSHOT_ENV]: "1",
					...(options.forkSnapshot.manifest.prefixCache1h ? { [FORK_PREFIX_1H_ENV]: "1" } : {}),
				}
			: {};
		const parentToolUseId = toolCallScope.getStore();
		const childDepth = subagentDepth() + 1;
		let wasAborted = false;
		let respawnWhy: string | undefined;
		let attemptFrom = 0;
		const respawns: string[] = [];

		const runAttempt = (): Promise<number> =>
			new Promise<number>((resolve) => {
				const invocation = getNycodeInvocation(args);
				const spawned = spawnChild(invocation.command, invocation.args, {
					cwd: worktree?.dir ?? runCwd,
					// The marker and depth let the child's subagent tool enforce the nesting cap.
					env: {
						...process.env,
						...childNestingEnv(),
						...agentHooksEnv(agent, options.agentId ?? ""),
						...routed.env,
						...fleetChildEnv(options.agentId ?? ""),
						...forkEnv,
						...structuredEnv,
					},
				});
				if ("error" in spawned) {
					if (!currentResult.stderr) currentResult.stderr = spawned.error.message;
					resolve(1);
					return;
				}
				const proc = spawned.proc;
				// Um tracker por execução (criado acima), reaproveitado nos respawns: a linha do painel não fica em 'failed' durante a espera.
				tracker?.setPid(proc.pid);
				let buffer = "";
				let droppingLine = false;
				let assistantTurns = 0;

				const onAssistantTurn = (msg: AssistantMessage) => {
					accumulateAssistantMessage(currentResult, msg);
					assistantTurns++;
					// Claude's maxTurns cap: end the child at the turn boundary once it has
					// produced its Nth turn, so the collected output is kept and no turn is
					// cut; the returned output is marked partial, as Claude documents.
					if (agent.maxTurns && assistantTurns >= agent.maxTurns) {
						currentResult.partial = true;
						terminateGroup();
					}
				};

				const processLine = (line: string) => {
					const event = parseEventLine(line);
					if (!event) return;

					if (event.type === "message_update" && process.env.NYCODE_FORWARD_SUBAGENT_TEXT === "1") {
						const ame = event.assistantMessageEvent;
						if (
							(ame?.type === "text_delta" || ame?.type === "thinking_delta") &&
							typeof ame.delta === "string" &&
							ame.delta.length > 0
						) {
							emitSubagentTextDelta({
								runId: options.agentId ?? "",
								agent: agentName,
								textDelta: ame.delta,
								...(parentToolUseId ? { parentToolUseId } : {}),
								depth: childDepth,
							});
						}
						return;
					}
					if (!event.message) return;

					if (event.type === "message_start") {
						const msg = event.message as { role?: unknown };
						if (msg.role === "assistant") {
							options.onFirstResponse?.();
						}
					} else if (event.type === "message_end") {
						const msg = event.message as Message;
						currentResult.messages.push(msg);
						if (msg.role === "assistant") {
							options.onFirstResponse?.();
							onAssistantTurn(msg);
						}
						emitUpdate();
					} else if (event.type === "tool_result_end") {
						currentResult.messages.push(event.message as Message);
						emitUpdate();
					}
				};

				let killTimer: ReturnType<typeof setTimeout> | undefined;
				let onAbort: (() => void) | undefined;
				const cleanup = () => {
					if (killTimer) clearTimeout(killTimer);
					if (onAbort && signal) signal.removeEventListener("abort", onAbort);
				};

				const decodeStdout = utf8Chunks();
				const decodeStderr = utf8Chunks();
				proc.stdout.on("data", (data) => {
					let text = decodeStdout(data);
					if (droppingLine) {
						const end = text.indexOf("\n");
						if (end === -1) return;
						droppingLine = false;
						text = text.slice(end + 1);
					}
					buffer += text;
					const lines = buffer.split("\n");
					buffer = lines.pop() || "";
					for (const line of lines) {
						tracker?.onLine(line);
						processLine(line);
					}
					// A child emitting a giant line or no newline at all would grow `buffer`
					// without a ceiling; discard an over-cap partial line up to its newline.
					if (buffer.length > MAX_LINE_BUFFER_CHARS) {
						droppingLine = true;
						buffer = "";
					}
				});
				proc.stdout.on("error", () => {});

				proc.stderr.on("data", (data) => {
					if (currentResult.stderr.length >= STDERR_CAP_CHARS) return;
					currentResult.stderr += decodeStderr(data);
					if (currentResult.stderr.length > STDERR_CAP_CHARS) {
						currentResult.stderr = `${currentResult.stderr.slice(0, STDERR_CAP_CHARS)}\n[stderr truncated after 256 KiB]`;
					}
				});
				proc.stderr.on("error", () => {});

				proc.on("close", (code) => {
					cleanup();
					if (buffer.trim()) {
						tracker?.onLine(buffer);
						processLine(buffer);
					}
					// The fleet's stop marker (panel or {cancel}) tells a stop from a crash; callers report the note.
					const stopBy = stopOrigin(currentFleetDir(), options.agentId ?? "");
					if (stopBy) {
						currentResult.stopReason = "aborted";
						currentResult.errorMessage = stopNote(stopBy);
					}
					respawnWhy = sessionDir
						? shouldRespawn({
								wasAborted,
								stopBy,
								partial: currentResult.partial,
								attempts: respawns.length,
								exitCode: code,
								messages: currentResult.messages.slice(attemptFrom),
								stderr: currentResult.stderr,
								claimBudget: () => claimSpawns(1),
							})
						: undefined;
					if (!respawnWhy)
						tracker?.finish({
							exitCode: finishExitCode(Boolean(currentResult.partial), code),
							aborted: wasAborted,
							partial: Boolean(currentResult.partial),
							error: currentResult.errorMessage,
						});
					// A capped run was stopped by this module's own SIGTERM, which nycode's print mode
					// answers with exit 143: that is not the agent failing, as background.ts also holds.
					resolve(currentResult.partial ? 0 : (code ?? 1)); // morto por sinal sem ser o nosso SIGTERM = falha
				});

				proc.on("error", (error: Error) => {
					cleanup();
					// A child that never started leaves no stdout and no stderr, so this message is the
					// only diagnostic; without it the failure reads as "(no output)".
					if (!currentResult.stderr) currentResult.stderr = error.message;
					resolve(1);
				});

				const killGroup = (sig: NodeJS.Signals): void => killProcessTree(proc, sig);
				// proc.killed only reports that the signal was sent, not that the child died:
				// a child ignoring SIGTERM would run (and spend) forever. Escalate on a timer
				// that the 'close' handler clears once the child has actually exited.
				const terminateGroup = (): void => {
					killGroup("SIGTERM");
					if (!killTimer) killTimer = setTimeout(() => killGroup("SIGKILL"), 5000);
				};
				if (signal) {
					onAbort = () => {
						wasAborted = true;
						terminateGroup();
					};
					if (signal.aborted) onAbort();
					else signal.addEventListener("abort", onAbort, { once: true });
				}
			});

		let exitCode = await runAttempt();
		// Respawn limitado (2x): o filho morreu ou terminou em erro; recarrega a sessão e continua de onde parou.
		while (respawnWhy && !wasAborted) {
			const reason = respawnWhy;
			const waitMs = respawnDelayMs(respawns.length);
			if (onUpdate)
				onUpdate({
					content: [
						{
							type: "text",
							text: `(respawning after failure, attempt ${respawns.length + 1}/2 in ${Math.round(waitMs / 1000)}s: ${reason})`,
						},
					],
					details: makeDetails([{ ...currentResult, exitCode: -1 }]),
				});
			if (await sleepAbortable(waitMs, signal)) {
				wasAborted = true;
				tracker?.finish({ aborted: true });
				break;
			}
			respawns.push(reason);
			attemptFrom = currentResult.messages.length;
			currentResult.stopReason = undefined;
			currentResult.errorMessage = undefined;
			currentResult.stderr = "";
			if (args.length >= 2 && args[args.length - 2] === "--prompt-file") {
				args.splice(args.length - 2, 2, respawnTask(reason));
			} else {
				args[args.length - 1] = respawnTask(reason);
			}
			exitCode = await runAttempt();
		}
		// Se um respawn nem chegou a subir o processo, o tracker ainda está aberto (finish é idempotente).
		tracker?.finish({ exitCode, error: currentResult.errorMessage ?? currentResult.stderr });

		currentResult.exitCode = exitCode;
		if (wasAborted) throw new Error("Subagent was aborted");
		if (outputSchema && structuredEnv[OUTPUT_FILE_ENV]) {
			const value = readStructuredOutput(structuredEnv[OUTPUT_FILE_ENV]);
			if (value === undefined) {
				if (currentResult.exitCode === 0) currentResult.exitCode = 1;
				// errorMessage is what the parent model reads first; the child's stderr is rarely empty (startup notices).
				currentResult.errorMessage ||= `the child finished without calling ${STRUCTURED_OUTPUT_TOOL}`;
			} else {
				appendResultNote(currentResult, `Structured output (validated):\n${JSON.stringify(value, null, 2)}`);
			}
		}
		appendPartialNote(currentResult, options.agentId ?? `run-${randomUUID().slice(0, 8)}`);
		if (routed.note) appendResultNote(currentResult, routed.note);
		if (respawns.length)
			appendResultNote(currentResult, `[respawned ${respawns.length} time(s): ${respawns.join(" | ")}]`);
		if (sessionDir && (exitCode !== 0 || currentResult.stopReason === "error")) {
			keepSession = true;
			appendResultNote(currentResult, `[the child failed; its session is kept at ${sessionDir}]`);
		}
		return currentResult;
	} finally {
		tracker?.finish({ exitCode: 1, error: currentResult.errorMessage ?? "ended before the child finished" });
		recordSpawnCost(currentResult.usage.cost);
		reportSubagentUsage(options.onUsage, currentResult, agentName);
		// Cleanup runs on abort too: it only removes a pristine worktree, so an
		// interrupted agent's changes always survive.
		if (worktree && (await cleanupAgentWorktree(runCwd, worktree)) === "kept") {
			appendWorktreeNote(currentResult, worktree);
		}
		removeTmpPrompt(tmpPrompt);
		removeTmpPrompt(tmpTaskFile);
		if (structuredDir) fs.rmSync(structuredDir, { recursive: true, force: true });
		if (sessionDir && !keepSession) fs.rmSync(sessionDir, { recursive: true, force: true });
	}
}

function reportSubagentUsage(onUsage: RunAgentOptions["onUsage"], result: SingleResult, agentName: string): void {
	if (!onUsage) return;
	const u = result.usage;
	const totalTokens = u.input + u.output + u.cacheRead + u.cacheWrite;
	if (!(u.cost > 0 || totalTokens > 0)) return;
	const assistants = result.messages.filter((m): m is AssistantMessage => m.role === "assistant");
	const lastAssistant = assistants.at(-1);
	const provider = lastAssistant?.provider ?? "subagent";
	const model = result.model ?? lastAssistant?.model ?? agentName;
	const usages = assistants.map((m) => m.usage).filter((usage): usage is Usage => usage !== undefined);
	const combined: Usage =
		usages.length > 0
			? usages.reduce((acc, next) => combineUsage(acc, next))
			: {
					input: u.input,
					output: u.output,
					cacheRead: u.cacheRead,
					cacheWrite: u.cacheWrite,
					totalTokens,
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: u.cost },
				};
	try {
		onUsage(provider, model, combined, agentName);
	} catch {
		// Accounting must never fail the subagent run it measures.
	}
}
