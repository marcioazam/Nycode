/**
 * Agent loop that works with AgentMessage throughout.
 * Transforms to Message[] only at the LLM call boundary.
 */

import {
	type AssistantMessage,
	type ClientIdentity,
	EventStream,
	getCurrentTools,
	getToolStateChanges,
	mergeClientIdentity,
	NYCODE_ATTRIBUTION,
	normalizeContext,
	type SystemMessage,
	type ToolResultMessage,
	type ToolStateChanges,
	toToolDeclaration,
	validateToolArguments,
} from "@nycode/ai";
import { filterProviderReplayMessages } from "./replay-policy.ts";
import { getDefaultStreamFn } from "./stream-fn.ts";
import { formatToolNotFoundMessage, resolveToolAlias } from "./tool-not-found.ts";
import type {
	AgentContext,
	AgentEvent,
	AgentLoopConfig,
	AgentMessage,
	AgentTool,
	AgentToolCall,
	AgentToolCallOutcome,
	AgentToolResult,
	PrepareNextTurnContext,
	StreamFn,
	ToolConcurrency,
} from "./types.ts";

export type AgentEventSink = (event: AgentEvent) => Promise<void> | void;

/**
 * Request identity of agent loops: nycode-ai's defaults with provider attribution to nycode. `AgentLoopConfig.identity`
 * overrides it field by field.
 */
export const DEFAULT_AGENT_IDENTITY: ClientIdentity = { attribution: NYCODE_ATTRIBUTION };
export const MAX_TOOL_CALL_ID_LENGTH = 40;

let mintedToolCallCounter = 0;

function mintToolCallId(): string {
	mintedToolCallCounter += 1;
	return `call_${Date.now().toString(36)}_${mintedToolCallCounter.toString(36)}`.slice(0, MAX_TOOL_CALL_ID_LENGTH);
}

function appendDuplicateSuffix(baseId: string, suffix: string, maxLength = MAX_TOOL_CALL_ID_LENGTH): string {
	const safeBase = baseId.replace(/[^a-zA-Z0-9_-]/g, "_") || "call";
	const maxBaseLen = Math.max(1, maxLength - suffix.length);
	return `${safeBase.slice(0, maxBaseLen)}${suffix}`;
}

function collectExistingToolCallIds(messages: readonly AgentMessage[]): Set<string> {
	const ids = new Set<string>();
	for (const msg of messages) {
		if (msg.role !== "assistant" || !Array.isArray(msg.content)) continue;
		for (const block of msg.content) {
			if (block.type === "toolCall" && block.id.trim().length > 0) {
				ids.add(block.id);
			}
		}
	}
	return ids;
}

/**
 * Ensure every `toolCall` in `message` has a non-empty ID that does not collide within
 * the batch or with any `dispatchedIds` from earlier turns, keeping IDs `<= 40` chars
 * when minting or appending `_dupN`. Leaves well-formed unique IDs completely untouched.
 */
export function ensureUniqueToolCallIds(message: AssistantMessage, dispatchedIds: Set<string>): AssistantMessage {
	const reservedInBatch = new Set<string>();
	for (const block of message.content) {
		if (block.type === "toolCall" && block.id.trim().length > 0) {
			reservedInBatch.add(block.id);
		}
	}
	const seen = new Set<string>();
	let changed = false;
	const nextContent = message.content.map((block) => {
		if (block.type !== "toolCall") return block;
		const trimmed = block.id.trim();
		if (trimmed.length > 0 && !seen.has(trimmed) && !dispatchedIds.has(trimmed)) {
			seen.add(trimmed);
			dispatchedIds.add(trimmed);
			if (trimmed === block.id) return block;
			changed = true;
			return { ...block, id: trimmed };
		}
		changed = true;
		let candidate: string;
		if (trimmed.length > 0) {
			let suffixNum = 1;
			candidate = appendDuplicateSuffix(trimmed, `_dup${suffixNum}`);
			while (seen.has(candidate) || reservedInBatch.has(candidate) || dispatchedIds.has(candidate)) {
				suffixNum += 1;
				candidate = appendDuplicateSuffix(trimmed, `_dup${suffixNum}`);
			}
		} else {
			do {
				candidate = mintToolCallId();
			} while (seen.has(candidate) || reservedInBatch.has(candidate) || dispatchedIds.has(candidate));
		}
		seen.add(candidate);
		dispatchedIds.add(candidate);
		return { ...block, id: candidate };
	});
	return changed ? { ...message, content: nextContent } : message;
}

/** Default sliding-window concurrency cap for parallel tool spans. */
export const DEFAULT_MAX_PARALLEL_TOOL_CALLS = 10;
/** Automatic continuations after a `length` stop when `NYCODE_OUTPUT_TOKEN_CONTINUE=1` and the config sets no cap. */
export const DEFAULT_OUTPUT_CONTINUATIONS = 2;
export const OUTPUT_TOKEN_CONTINUE_PROMPT =
	"Output token limit hit. Resume directly — no apology, no recap of what you were doing. Pick up mid-thought if that is where the cut happened. Break remaining work into smaller pieces.";

const POLLING_EXEMPT_TOOLS = new Set(["wait", "sleep", "poll"]);

function canonicalJsonString(value: unknown): string {
	if (value === null || typeof value !== "object") {
		return JSON.stringify(value) ?? "null";
	}
	if (Array.isArray(value)) {
		return `[${value.map((item) => canonicalJsonString(item)).join(",")}]`;
	}
	const record = value as Record<string, unknown>;
	const keys = Object.keys(record).sort();
	return `{${keys
		.filter((k) => record[k] !== undefined)
		.map((k) => `${JSON.stringify(k)}:${canonicalJsonString(record[k])}`)
		.join(",")}}`;
}

function isExemptFromLoopStreak(toolName: string, args: unknown): boolean {
	if (POLLING_EXEMPT_TOOLS.has(toolName.toLowerCase())) return true;
	if (
		toolName === "subagent" &&
		typeof args === "object" &&
		args !== null &&
		(args as Record<string, unknown>).status === true
	) {
		return true;
	}
	return false;
}

/**
 * Start an agent loop with a new prompt message.
 * The prompt is added to the context and events are emitted for it.
 */
export function agentLoop(
	prompts: AgentMessage[],
	context: AgentContext,
	config: AgentLoopConfig,
	signal: AbortSignal | undefined,
	streamFn: StreamFn,
): EventStream<AgentEvent, AgentMessage[]> {
	const stream = createAgentStream();

	void runAgentLoop(
		prompts,
		context,
		config,
		async (event) => {
			stream.push(event);
		},
		signal,
		streamFn,
	).then((messages) => {
		stream.end(messages);
	});

	return stream;
}

/**
 * Continue an agent loop from the current context without adding a new message.
 * Used for retries - context already has user message or tool results.
 *
 * **Important:** The last message in context must convert to a `user` or `toolResult` message
 * via `convertToLlm`. If it doesn't, the LLM provider will reject the request.
 * This cannot be validated here since `convertToLlm` is only called once per turn.
 */
export function agentLoopContinue(
	context: AgentContext,
	config: AgentLoopConfig,
	signal: AbortSignal | undefined,
	streamFn: StreamFn,
): EventStream<AgentEvent, AgentMessage[]> {
	if (context.messages.length === 0) {
		throw new Error("Cannot continue: no messages in context");
	}

	if (context.messages[context.messages.length - 1].role === "assistant") {
		throw new Error("Cannot continue from message role: assistant");
	}

	const stream = createAgentStream();

	void runAgentLoopContinue(
		context,
		config,
		async (event) => {
			stream.push(event);
		},
		signal,
		streamFn,
	).then((messages) => {
		stream.end(messages);
	});

	return stream;
}

export async function runAgentLoop(
	prompts: AgentMessage[],
	context: AgentContext,
	config: AgentLoopConfig,
	emit: AgentEventSink,
	signal: AbortSignal | undefined,
	streamFn: StreamFn,
): Promise<AgentMessage[]> {
	const initialMessages = declareToolChanges(context, prompts);
	const newMessages: AgentMessage[] = [...initialMessages];
	const currentContext: AgentContext = {
		...context,
		messages: [...context.messages, ...initialMessages],
	};

	await emit({ type: "agent_start" });
	await emit({ type: "turn_start" });
	for (const message of initialMessages) {
		await emit({ type: "message_start", message });
		await emit({ type: "message_end", message });
	}

	await runLoop(currentContext, newMessages, config, signal, emit, streamFn ?? getDefaultStreamFn());
	return newMessages;
}

export async function runAgentLoopContinue(
	context: AgentContext,
	config: AgentLoopConfig,
	emit: AgentEventSink,
	signal: AbortSignal | undefined,
	streamFn: StreamFn,
): Promise<AgentMessage[]> {
	if (context.messages.length === 0) {
		throw new Error("Cannot continue: no messages in context");
	}

	if (context.messages[context.messages.length - 1].role === "assistant") {
		throw new Error("Cannot continue from message role: assistant");
	}

	const newMessages: AgentMessage[] = [];
	const currentContext: AgentContext = { ...context };

	await emit({ type: "agent_start" });
	await emit({ type: "turn_start" });

	await runLoop(currentContext, newMessages, config, signal, emit, streamFn ?? getDefaultStreamFn());
	return newMessages;
}

function createAgentStream(): EventStream<AgentEvent, AgentMessage[]> {
	return new EventStream<AgentEvent, AgentMessage[]>(
		(event: AgentEvent) => event.type === "agent_end",
		(event: AgentEvent) => (event.type === "agent_end" ? event.messages : []),
	);
}

/**
 * Main loop logic shared by agentLoop and agentLoopContinue.
 */
async function runLoop(
	initialContext: AgentContext,
	newMessages: AgentMessage[],
	initialConfig: AgentLoopConfig,
	signal: AbortSignal | undefined,
	emit: AgentEventSink,
	streamFunction: StreamFn,
): Promise<void> {
	let currentContext = initialContext;
	let config = initialConfig;
	let lastCompletedTurn: PrepareNextTurnContext | undefined;
	let explicitContinuation = false;
	let lastToolCallSig: string | undefined;
	let identicalToolCallStreak = 0;
	let loopWarningsEmitted = 0;
	let outputContinuationsUsed = 0;
	const dispatchedToolCallIds = collectExistingToolCallIds(initialContext.messages);
	// Check for steering messages at start (user may have typed while waiting)
	let pendingMessages: AgentMessage[] = (await config.getSteeringMessages?.()) || [];

	// Outer loop: continues when queued follow-up messages arrive after agent would stop
	while (true) {
		let hasMoreToolCalls = true;

		// Inner loop: process tool calls and steering messages
		while (hasMoreToolCalls || pendingMessages.length > 0) {
			let preparedMessages: AgentMessage[] = [];
			if (lastCompletedTurn) {
				const nextTurnSnapshot = await config.prepareNextTurn?.(lastCompletedTurn);
				if (nextTurnSnapshot) {
					currentContext = nextTurnSnapshot.context ?? currentContext;
					preparedMessages = nextTurnSnapshot.messages ?? [];
					config = {
						...config,
						model: nextTurnSnapshot.model ?? config.model,
						reasoning:
							nextTurnSnapshot.thinkingLevel === undefined
								? config.reasoning
								: nextTurnSnapshot.thinkingLevel === "off"
									? undefined
									: nextTurnSnapshot.thinkingLevel,
					};
				}
				// Preparation can be long-running (for example, compaction). Pick up steering
				// queued while it ran. Only poll again if the earlier poll returned nothing;
				// otherwise one-at-a-time mode would deliver two messages in this turn.
				if (pendingMessages.length === 0) {
					pendingMessages = (await config.getSteeringMessages?.()) || [];
				}
				await emit({ type: "turn_start" });
			}

			// Process prepared and queued messages before the next assistant response.
			for (const message of declareToolChanges(currentContext, [...preparedMessages, ...pendingMessages])) {
				await emit({ type: "message_start", message });
				await emit({ type: "message_end", message });
				currentContext.messages.push(message);
				newMessages.push(message);
			}
			pendingMessages = [];

			const requestUpdate = await config.prepareRequest?.(
				{
					context: currentContext,
					model: config.model,
					thinkingLevel: config.reasoning ?? "off",
				},
				signal,
			);
			if (requestUpdate) {
				currentContext = requestUpdate.context ?? currentContext;
				config = {
					...config,
					model: requestUpdate.model ?? config.model,
					reasoning:
						requestUpdate.thinkingLevel === undefined
							? config.reasoning
							: requestUpdate.thinkingLevel === "off"
								? undefined
								: requestUpdate.thinkingLevel,
				};
			}

			// Stream assistant response
			// `toolChoice` applies to this request only, unlike the model and thinking level.
			const requestConfig =
				requestUpdate?.toolChoice === undefined ? config : { ...config, toolChoice: requestUpdate.toolChoice };
			const streamedMessage = await streamAssistantResponse(
				currentContext,
				requestConfig,
				signal,
				emit,
				streamFunction,
			);
			const message =
				streamedMessage.stopReason === "error" || streamedMessage.stopReason === "aborted"
					? streamedMessage
					: ensureUniqueToolCallIds(streamedMessage, dispatchedToolCallIds);
			if (
				message !== streamedMessage &&
				currentContext.messages[currentContext.messages.length - 1] === streamedMessage
			) {
				currentContext.messages[currentContext.messages.length - 1] = message;
			}
			newMessages.push(message);

			if (message.stopReason === "error" || message.stopReason === "aborted") {
				lastCompletedTurn = {
					message,
					toolResults: [],
					context: currentContext,
					newMessages,
				};
				await config.finishTurn?.(lastCompletedTurn, signal);
				await emit({ type: "turn_end", message, toolResults: [] });
				await emit({ type: "agent_end", messages: newMessages });
				return;
			}

			// Check for tool calls
			const toolCalls = message.content.filter((c) => c.type === "toolCall");

			const toolResults: ToolResultMessage[] = [];
			hasMoreToolCalls = false;
			// Only consecutive `length` stops count toward the continuation cap.
			if (message.stopReason !== "length") outputContinuationsUsed = 0;
			if (toolCalls.length > 0) {
				const loopWarningEnabled = config.enableLoopWarning ?? envFlag("NYCODE_DISABLE_LOOP_WARNING") !== "1";
				const loopThreshold = Math.max(2, config.loopWarningThreshold ?? 3);
				const maxLoopWarnings = Math.max(0, config.maxLoopWarnings ?? 3);
				const streakWarningsById = new Map<string, string>();
				if (loopWarningEnabled && message.stopReason !== "length") {
					for (const tc of toolCalls) {
						if (isExemptFromLoopStreak(tc.name, tc.arguments)) {
							lastToolCallSig = undefined;
							identicalToolCallStreak = 0;
							continue;
						}
						const sig = `${tc.name}:${canonicalJsonString(tc.arguments ?? {})}`;
						if (sig === lastToolCallSig) {
							identicalToolCallStreak++;
						} else {
							lastToolCallSig = sig;
							identicalToolCallStreak = 1;
						}
						if (identicalToolCallStreak >= loopThreshold && loopWarningsEmitted < maxLoopWarnings) {
							loopWarningsEmitted++;
							streakWarningsById.set(
								tc.id,
								`<system-reminder>Repeated identical tool call "${tc.name}" (${identicalToolCallStreak}x in a row with identical arguments). Verify whether state changed or adjust your strategy instead of repeating the same call.</system-reminder>`,
							);
						}
					}
				}

				// A "length" stop means the output was cut off by the token limit, so
				// every tool call in the message may carry truncated arguments. Fail
				// them all instead of executing potentially borked calls.
				const executedToolBatch =
					message.stopReason === "length"
						? await failToolCallsFromTruncatedMessage(toolCalls, emit)
						: await executeToolCalls(currentContext, message, config, signal, emit, streakWarningsById);
				toolResults.push(...executedToolBatch.messages);
				hasMoreToolCalls = !executedToolBatch.terminate;

				for (const result of toolResults) {
					currentContext.messages.push(result);
					newMessages.push(result);
				}
			}

			lastCompletedTurn = {
				message,
				toolResults,
				context: currentContext,
				newMessages,
			};
			const decision = await config.finishTurn?.(lastCompletedTurn, signal);
			await emit({ type: "turn_end", message, toolResults });

			if (decision?.action === "end") {
				await emit({ type: "agent_end", messages: newMessages });
				return;
			}

			explicitContinuation = decision?.action === "continue";
			pendingMessages = (await config.getSteeringMessages?.()) || [];
			const maxContinuations =
				config.maxOutputTokenContinuations ??
				(envFlag("NYCODE_OUTPUT_TOKEN_CONTINUE") === "1" ? DEFAULT_OUTPUT_CONTINUATIONS : 0);
			const truncatedText =
				message.stopReason === "length" && toolCalls.length === 0 && pendingMessages.length === 0;
			if (truncatedText && maxContinuations > 0 && outputContinuationsUsed >= maxContinuations) {
				// At the cap the turn ends with a cut-off answer; say so on the message, in place so that `turn_end` and
				// `agent_end` carry it (the message was already streamed and persisted without it).
				message.errorMessage = `Response still truncated after ${maxContinuations} output token limit continuations`;
			}
			if (truncatedText && outputContinuationsUsed < maxContinuations) {
				outputContinuationsUsed++;
				pendingMessages = [
					{
						role: "user",
						content: [{ type: "text", text: OUTPUT_TOKEN_CONTINUE_PROMPT }],
						timestamp: Date.now(),
					},
				];
			}
			if (hasMoreToolCalls || pendingMessages.length > 0) {
				explicitContinuation = false;
			}
		}

		// Agent would stop here. Check for follow-up messages.
		const followUpMessages = (await config.getFollowUpMessages?.()) || [];
		if (followUpMessages.length > 0) {
			// Set as pending so inner loop processes them
			explicitContinuation = false;
			pendingMessages = followUpMessages;
			continue;
		}

		// No natural request was selected, so fulfill the continuation decision with one context-only turn.
		if (explicitContinuation) {
			explicitContinuation = false;
			continue;
		}

		// No more messages, exit
		break;
	}

	await emit({ type: "agent_end", messages: newMessages });
}

/**
 * Declare tool loadout changes to the model.
 *
 * `context.tools` is what the runtime can execute; the transcript's system messages declare
 * what the model may call. Before each request the difference becomes `toolsAdded` and
 * `toolsRemoved` on a system message. When a pending system message exists, its tool fields
 * are treated as intent and replaced with the delta between the committed transcript and
 * the executable set, so replay always yields exactly `context.tools`. Otherwise a new
 * system message is inserted before the first non-system pending message.
 */
function declareToolChanges(context: AgentContext, pendingMessages: AgentMessage[]): AgentMessage[] {
	let systemIndex = -1;
	for (let i = pendingMessages.length - 1; i >= 0; i--) {
		if (pendingMessages[i].role === "system") {
			systemIndex = i;
			break;
		}
	}
	const pending = pendingMessages[systemIndex] as SystemMessage | undefined;
	const baseline = pending
		? pendingMessages.map((message, index) =>
				index === systemIndex ? withToolChanges(pending, NO_CHANGES) : message,
			)
		: pendingMessages;
	const changes = getToolStateChanges(
		getCurrentTools([...context.messages, ...baseline]),
		(context.tools ?? []).map(toToolDeclaration),
	);
	const unchanged = changes.toolsAdded.length === 0 && changes.toolsRemoved.length === 0;

	if (pending) {
		// Keep the caller's message object when it already declares no tool changes.
		if (unchanged && !pending.toolsAdded?.length && !pending.toolsRemoved?.length) return pendingMessages;
		return baseline.map((message, index) => (index === systemIndex ? withToolChanges(pending, changes) : message));
	}
	if (unchanged) return pendingMessages;
	const update = withToolChanges({ role: "system", content: "", timestamp: Date.now() }, changes);
	const insertIndex = pendingMessages.findIndex((message) => message.role !== "system");
	const index = insertIndex === -1 ? pendingMessages.length : insertIndex;
	return [...pendingMessages.slice(0, index), update, ...pendingMessages.slice(index)];
}

const NO_CHANGES: ToolStateChanges = { toolsAdded: [], toolsRemoved: [] };

/** Copy a system message with its tool fields replaced by `changes`; empty lists omit the field. */
function withToolChanges(message: SystemMessage, { toolsAdded, toolsRemoved }: ToolStateChanges): SystemMessage {
	const { toolsAdded: _added, toolsRemoved: _removed, ...rest } = message;
	return {
		...rest,
		...(toolsAdded.length > 0 ? { toolsAdded } : {}),
		...(toolsRemoved.length > 0 ? { toolsRemoved } : {}),
	};
}

/**
 * Stream an assistant response from the LLM.
 * This is where AgentMessage[] gets transformed to Message[] for the LLM.
 */
async function streamAssistantResponse(
	context: AgentContext,
	config: AgentLoopConfig,
	signal: AbortSignal | undefined,
	emit: AgentEventSink,
	streamFunction: StreamFn,
): Promise<AssistantMessage> {
	// Apply context transform if configured (AgentMessage[] → AgentMessage[])
	let messages = context.messages;
	if (config.transformContext) {
		messages = await config.transformContext(messages, signal);
	}

	// Convert to LLM-compatible messages (AgentMessage[] → Message[])
	const llmMessages = filterProviderReplayMessages(await config.convertToLlm(messages));

	const llmContext = normalizeContext({ messages: llmMessages });

	// Resolve API key (important for expiring tokens)
	const resolvedApiKey =
		(config.getApiKey ? await config.getApiKey(config.model.provider) : undefined) || config.apiKey;

	const response = await streamFunction(config.model, llmContext, {
		...config,
		apiKey: resolvedApiKey,
		identity: mergeClientIdentity(DEFAULT_AGENT_IDENTITY, config.identity),
		signal,
	});
	// Record the requested level, whichever stream function answered.
	const result = async () => Object.assign(await response.result(), { thinkingLevel: config.reasoning ?? "off" });

	let partialMessage: AssistantMessage | null = null;
	let addedPartial = false;

	for await (const event of response) {
		switch (event.type) {
			case "start":
				partialMessage = event.partial;
				context.messages.push(partialMessage);
				addedPartial = true;
				await emit({ type: "message_start", message: { ...partialMessage } });
				break;

			case "text_start":
			case "text_delta":
			case "text_end":
			case "thinking_start":
			case "thinking_delta":
			case "thinking_end":
			case "toolcall_start":
			case "toolcall_delta":
			case "toolcall_end":
				if (partialMessage) {
					partialMessage = event.partial;
					context.messages[context.messages.length - 1] = partialMessage;
					await emit({
						type: "message_update",
						assistantMessageEvent: event,
						message: { ...partialMessage },
					});
				}
				break;

			case "done":
			case "error": {
				const finalMessage = await result();
				if (addedPartial) {
					context.messages[context.messages.length - 1] = finalMessage;
				} else {
					context.messages.push(finalMessage);
				}
				if (!addedPartial) {
					await emit({ type: "message_start", message: { ...finalMessage } });
				}
				await emit({ type: "message_end", message: finalMessage });
				return finalMessage;
			}
		}
	}

	const finalMessage = await result();
	if (addedPartial) {
		context.messages[context.messages.length - 1] = finalMessage;
	} else {
		context.messages.push(finalMessage);
		await emit({ type: "message_start", message: { ...finalMessage } });
	}
	await emit({ type: "message_end", message: finalMessage });
	return finalMessage;
}

/**
 * Fail all tool calls from an assistant message that was truncated by the
 * output token limit. Streamed tool-call arguments are finalized with a
 * best-effort JSON salvage parser, so a truncated message can yield tool calls
 * whose arguments parse and validate but are silently incomplete. None of them
 * are safe to execute; report each as an error so the model can re-issue them.
 */
async function failToolCallsFromTruncatedMessage(
	toolCalls: AgentToolCall[],
	emit: AgentEventSink,
): Promise<ExecutedToolCallBatch> {
	const messages: ToolResultMessage[] = [];
	for (const toolCall of toolCalls) {
		await emit({
			type: "tool_execution_start",
			toolCallId: toolCall.id,
			toolName: toolCall.name,
			args: toolCall.arguments,
		});
		const finalized: FinalizedToolCallOutcome = {
			toolCall,
			result: createErrorToolResult(
				`Tool call "${toolCall.name}" was not executed: the response hit the output token limit, so its arguments may be truncated. Re-issue the tool call with complete arguments. Break large payloads into smaller tool calls.`,
			),
			isError: true,
		};
		await emitToolExecutionEnd(finalized, emit);
		const toolResultMessage = createToolResultMessage(finalized);
		await emitToolResultMessage(toolResultMessage, emit);
		messages.push(toolResultMessage);
	}
	return { messages, terminate: false };
}

/**
 * Execute tool calls from an assistant message.
 *
 * In `"parallel"` mode (the default), contiguous parallel-eligible calls form spans bounded by
 * `maxParallelToolCalls` (default 10), while tools whose `executionMode` is `"sequential"` act as
 * barriers that execute alone between spans. `executionMode` is resolved dynamically as each span
 * begins, so mutations to `currentContext.tools` by an earlier span take effect immediately.
 *
 * If an unexpected error escapes mid-batch, synthetic `isError: true` tool results are emitted for
 * every unsettled tool call so the transcript never retains orphaned `toolCall` blocks.
 */
async function executeToolCalls(
	currentContext: AgentContext,
	assistantMessage: AssistantMessage,
	config: AgentLoopConfig,
	signal: AbortSignal | undefined,
	emit: AgentEventSink,
	streakWarningsById?: ReadonlyMap<string, string>,
): Promise<ExecutedToolCallBatch> {
	const toolCalls = assistantMessage.content.filter((c) => c.type === "toolCall");
	const startedIds = new Set<string>();
	const endedIds = new Set<string>();
	const finalizedById = new Map<string, FinalizedToolCallOutcome>();
	const messagesById = new Map<string, ToolResultMessage>();

	const trackedEmit: AgentEventSink = async (event) => {
		if (event.type === "tool_execution_start") startedIds.add(event.toolCallId);
		else if (event.type === "tool_execution_end") endedIds.add(event.toolCallId);
		await emit(event);
	};

	const recordSpanOutcome = (spanOutcomes: FinalizedToolCallOutcome[], spanMessages: ToolResultMessage[]) => {
		for (let i = 0; i < spanOutcomes.length; i++) {
			const outcome = spanOutcomes[i]!;
			const message = spanMessages[i]!;
			finalizedById.set(outcome.toolCall.id, outcome);
			messagesById.set(outcome.toolCall.id, message);
		}
	};

	const isSequentialTool = (tc: AgentToolCall): boolean =>
		currentContext.tools?.find((t) => t.name === tc.name)?.executionMode === "sequential";
	const maxConcurrency = Math.max(1, Math.trunc(config.maxParallelToolCalls ?? DEFAULT_MAX_PARALLEL_TOOL_CALLS));

	try {
		// mixedBatchGrouping: false keeps the old rule: one sequential tool makes the whole batch sequential.
		const wholeBatchParallel = config.mixedBatchGrouping === false && !toolCalls.some(isSequentialTool);
		if (wholeBatchParallel && toolCalls.length > 1) {
			return await executeToolCallsParallelSpan(
				currentContext,
				assistantMessage,
				toolCalls,
				maxConcurrency,
				config,
				signal,
				trackedEmit,
				streakWarningsById,
				recordSpanOutcome,
			);
		}
		if (config.toolExecution === "sequential" || config.mixedBatchGrouping === false) {
			const batch = await executeToolCallsSequentialSpan(
				currentContext,
				assistantMessage,
				toolCalls,
				config,
				signal,
				trackedEmit,
				streakWarningsById,
				recordSpanOutcome,
			);
			return batch;
		}

		const allFinalized: FinalizedToolCallOutcome[] = [];
		const allMessages: ToolResultMessage[] = [];

		let index = 0;
		while (index < toolCalls.length) {
			const current = toolCalls[index]!;
			if (isSequentialTool(current)) {
				const single = await executeToolCallsSequentialSpan(
					currentContext,
					assistantMessage,
					[current],
					config,
					signal,
					trackedEmit,
					streakWarningsById,
					recordSpanOutcome,
				);
				allFinalized.push(...single.outcomes);
				allMessages.push(...single.messages);
				index += 1;
				continue;
			}

			const parallelSpan: AgentToolCall[] = [current];
			index += 1;
			while (index < toolCalls.length && !isSequentialTool(toolCalls[index]!)) {
				parallelSpan.push(toolCalls[index]!);
				index += 1;
			}

			const spanResult =
				parallelSpan.length === 1
					? await executeToolCallsSequentialSpan(
							currentContext,
							assistantMessage,
							parallelSpan,
							config,
							signal,
							trackedEmit,
							streakWarningsById,
							recordSpanOutcome,
						)
					: await executeToolCallsParallelSpan(
							currentContext,
							assistantMessage,
							parallelSpan,
							maxConcurrency,
							config,
							signal,
							trackedEmit,
							streakWarningsById,
							recordSpanOutcome,
						);
			allFinalized.push(...spanResult.outcomes);
			allMessages.push(...spanResult.messages);
		}

		return {
			messages: allMessages,
			terminate: shouldTerminateToolBatch(allFinalized),
		};
	} catch (unexpectedError) {
		const errText = unexpectedError instanceof Error ? unexpectedError.message : String(unexpectedError);
		const recoveredOutcomes: FinalizedToolCallOutcome[] = [];
		const recoveredMessages: ToolResultMessage[] = [];

		for (const toolCall of toolCalls) {
			const existingOutcome = finalizedById.get(toolCall.id);
			const existingMessage = messagesById.get(toolCall.id);
			if (existingOutcome && existingMessage) {
				recoveredOutcomes.push(existingOutcome);
				recoveredMessages.push(existingMessage);
				continue;
			}
			const synthetic: FinalizedToolCallOutcome = existingOutcome ?? {
				toolCall,
				result: createErrorToolResult(
					`Tool call "${toolCall.name}" aborted due to unexpected internal error: ${errText}`,
				),
				isError: true,
			};
			if (!startedIds.has(toolCall.id)) {
				try {
					await trackedEmit({
						type: "tool_execution_start",
						toolCallId: toolCall.id,
						toolName: toolCall.name,
						args: toolCall.arguments,
					});
				} catch {
					// Preserve synthetic transcript recovery even when an event listener fails.
				}
			}
			if (!endedIds.has(toolCall.id)) {
				try {
					await emitToolExecutionEnd(synthetic, trackedEmit);
				} catch {
					// Preserve synthetic transcript recovery even when an event listener fails.
				}
			}
			const message = existingMessage ?? createToolResultMessage(synthetic, streakWarningsById?.get(toolCall.id));
			if (!existingMessage) {
				try {
					await emitToolResultMessage(message, trackedEmit);
				} catch {
					// Preserve synthetic transcript recovery even when an event listener fails.
				}
			}
			recoveredOutcomes.push(synthetic);
			recoveredMessages.push(message);
		}

		return {
			messages: recoveredMessages,
			terminate: shouldTerminateToolBatch(recoveredOutcomes),
		};
	}
}

type ExecutedToolCallBatch = {
	messages: ToolResultMessage[];
	terminate: boolean;
};

type ExecutedToolCallSpan = ExecutedToolCallBatch & {
	outcomes: FinalizedToolCallOutcome[];
};

async function executeToolCallsSequentialSpan(
	currentContext: AgentContext,
	assistantMessage: AssistantMessage,
	toolCalls: AgentToolCall[],
	config: AgentLoopConfig,
	signal: AbortSignal | undefined,
	emit: AgentEventSink,
	streakWarningsById: ReadonlyMap<string, string> | undefined,
	onRecorded?: (outcomes: FinalizedToolCallOutcome[], messages: ToolResultMessage[]) => void,
): Promise<ExecutedToolCallSpan> {
	const finalizedCalls: FinalizedToolCallOutcome[] = [];
	const messages: ToolResultMessage[] = [];

	for (const toolCall of toolCalls) {
		await emit({
			type: "tool_execution_start",
			toolCallId: toolCall.id,
			toolName: toolCall.name,
			args: toolCall.arguments,
		});

		const preparation = await prepareToolCall(currentContext, assistantMessage, toolCall, config, signal);
		let finalized: FinalizedToolCallOutcome;
		if (preparation.kind === "immediate") {
			finalized = {
				toolCall,
				result: preparation.result,
				isError: preparation.isError,
			};
		} else {
			const executed = await executePreparedToolCall(preparation, signal, emitToolExecutionUpdate(toolCall, emit));
			finalized = await finalizeExecutedToolCall(
				currentContext,
				assistantMessage,
				preparation,
				executed,
				config,
				signal,
			);
		}

		await emitToolExecutionEnd(finalized, emit);
		const toolResultMessage = createToolResultMessage(finalized, streakWarningsById?.get(toolCall.id));
		await emitToolResultMessage(toolResultMessage, emit);
		finalizedCalls.push(finalized);
		messages.push(toolResultMessage);
		onRecorded?.([finalized], [toolResultMessage]);
	}

	return {
		outcomes: finalizedCalls,
		messages,
		terminate: shouldTerminateToolBatch(finalizedCalls),
	};
}

function createChildAbortScope(parentSignal: AbortSignal | undefined): {
	signal: AbortSignal;
	dispose: () => void;
} {
	const controller = new AbortController();
	if (!parentSignal) {
		return { signal: controller.signal, dispose: () => {} };
	}
	if (parentSignal.aborted) {
		controller.abort(parentSignal.reason);
		return { signal: controller.signal, dispose: () => {} };
	}
	const onParentAbort = () => {
		controller.abort(parentSignal.reason);
	};
	parentSignal.addEventListener("abort", onParentAbort, { once: true });
	return {
		signal: controller.signal,
		dispose: () => {
			parentSignal.removeEventListener("abort", onParentAbort);
		},
	};
}

async function executeToolCallsParallelSpan(
	currentContext: AgentContext,
	assistantMessage: AssistantMessage,
	toolCalls: AgentToolCall[],
	maxConcurrency: number,
	config: AgentLoopConfig,
	signal: AbortSignal | undefined,
	emit: AgentEventSink,
	streakWarningsById: ReadonlyMap<string, string> | undefined,
	onRecorded?: (outcomes: FinalizedToolCallOutcome[], messages: ToolResultMessage[]) => void,
): Promise<ExecutedToolCallSpan> {
	const finalizedCalls: FinalizedToolCallEntry[] = [];

	for (const toolCall of toolCalls) {
		await emit({
			type: "tool_execution_start",
			toolCallId: toolCall.id,
			toolName: toolCall.name,
			args: toolCall.arguments,
		});

		const preparation = await prepareToolCall(currentContext, assistantMessage, toolCall, config, signal);
		if (preparation.kind === "prepared") {
			finalizedCalls.push({
				kind: "deferred",
				run: createParallelToolRun(currentContext, assistantMessage, preparation, config, signal, emit),
				concurrency: preparation.tool.concurrency ?? "shared",
			});
			continue;
		}
		const finalized = {
			toolCall,
			result: preparation.result,
			isError: preparation.isError,
		} satisfies FinalizedToolCallOutcome;
		await emitToolExecutionEnd(finalized, emit);
		finalizedCalls.push({ kind: "done", outcome: finalized });
	}

	const orderedFinalizedCalls = await scheduleParallelToolRuns(finalizedCalls, maxConcurrency);
	const messages: ToolResultMessage[] = [];
	for (const finalized of orderedFinalizedCalls) {
		const toolResultMessage = createToolResultMessage(finalized, streakWarningsById?.get(finalized.toolCall.id));
		await emitToolResultMessage(toolResultMessage, emit);
		messages.push(toolResultMessage);
		onRecorded?.([finalized], [toolResultMessage]);
	}

	return {
		outcomes: orderedFinalizedCalls,
		messages,
		terminate: shouldTerminateToolBatch(orderedFinalizedCalls),
	};
}

/**
 * Run the deferred calls of a parallel batch, at most `limit` at a time, in batch order. Shared runs overlap;
 * an exclusive run waits for every earlier run and holds back every later one. After the first failure no new
 * run starts, and the error is rethrown only once the in-flight runs settle: the caller recovers the batch and
 * moves on, so no tool may still be running behind it.
 */
async function scheduleParallelToolRuns(
	entries: FinalizedToolCallEntry[],
	limit: number,
): Promise<FinalizedToolCallOutcome[]> {
	const results = new Array<FinalizedToolCallOutcome>(entries.length);
	const inFlight = new Set<Promise<void>>();
	let failure: { error: unknown } | undefined;
	const start = (index: number, run: () => Promise<FinalizedToolCallOutcome>): void => {
		const task: Promise<void> = run()
			.then(
				(outcome) => {
					results[index] = outcome;
				},
				(error: unknown) => {
					failure ??= { error };
				},
			)
			.finally(() => inFlight.delete(task));
		inFlight.add(task);
	};

	for (let index = 0; index < entries.length && !failure; index++) {
		const entry = entries[index]!;
		if (entry.kind === "done") {
			results[index] = entry.outcome;
			continue;
		}
		if (entry.concurrency === "exclusive") {
			await Promise.all(inFlight);
			if (failure) break;
			start(index, entry.run);
			await Promise.all(inFlight);
			continue;
		}
		while (inFlight.size >= Math.max(1, limit)) await Promise.race(inFlight);
		if (failure) break;
		start(index, entry.run);
	}
	await Promise.all(inFlight);
	if (failure) throw failure.error;
	return results;
}

/** The deferred execution of one prepared call of a parallel batch. */
function createParallelToolRun(
	currentContext: AgentContext,
	assistantMessage: AssistantMessage,
	preparation: PreparedToolCall,
	config: AgentLoopConfig,
	signal: AbortSignal | undefined,
	emit: AgentEventSink,
): () => Promise<FinalizedToolCallOutcome> {
	const { toolCall } = preparation;
	return async () => {
		if (signal?.aborted) {
			const finalized = {
				toolCall,
				result: createErrorToolResult("Operation aborted"),
				isError: true,
			} satisfies FinalizedToolCallOutcome;
			await emitToolExecutionEnd(finalized, emit);
			return finalized;
		}
		// Each parallel call gets its own child AbortController linked one-way from the turn signal,
		// so one tool's error or local timeout never aborts its siblings.
		const childAbort = createChildAbortScope(signal);
		try {
			const executed = await executePreparedToolCall(
				preparation,
				childAbort.signal,
				emitToolExecutionUpdate(toolCall, emit),
			);
			const finalized = await finalizeExecutedToolCall(
				currentContext,
				assistantMessage,
				preparation,
				executed,
				config,
				childAbort.signal,
			);
			await emitToolExecutionEnd(finalized, emit);
			return finalized;
		} finally {
			childAbort.dispose();
		}
	};
}

type PreparedToolCall = {
	kind: "prepared";
	/** The call as the model made it: the transcript, the events and the tool result keep its name and id. */
	toolCall: AgentToolCall;
	/** What the hooks see: the same call under the resolved tool's name (equal to `toolCall` without an alias). */
	hookToolCall: AgentToolCall;
	tool: AgentTool<any>;
	args: unknown;
	/** Tells the model which name it used when the call resolved through an alias. */
	aliasNote?: string;
};

type ImmediateToolCallOutcome = {
	kind: "immediate";
	result: AgentToolResult<any>;
	isError: boolean;
};

type ExecutedToolCallOutcome = {
	result: AgentToolResult<any>;
	isError: boolean;
	durationMs: number;
};

type FinalizedToolCallOutcome = AgentToolCallOutcome;

/** The `beforeToolCall` and `afterToolCall` hooks and the `toolNameAliases` of {@link AgentLoopConfig}. */
export type ToolCallHooks = Pick<AgentLoopConfig, "beforeToolCall" | "afterToolCall" | "toolNameAliases">;

type ToolUpdateSink = (partialResult: AgentToolResult<any>) => Promise<void> | void;

type FinalizedToolCallEntry =
	| { kind: "done"; outcome: FinalizedToolCallOutcome }
	| { kind: "deferred"; run: () => Promise<FinalizedToolCallOutcome>; concurrency: ToolConcurrency };

function shouldTerminateToolBatch(finalizedCalls: FinalizedToolCallOutcome[]): boolean {
	return finalizedCalls.length > 0 && finalizedCalls.every((finalized) => finalized.result.terminate === true);
}

function prepareToolCallArguments(tool: AgentTool<any>, toolCall: AgentToolCall): AgentToolCall {
	if (!tool.prepareArguments) {
		return toolCall;
	}
	const preparedArguments = tool.prepareArguments(toolCall.arguments);
	if (preparedArguments === toolCall.arguments) {
		return toolCall;
	}
	return {
		...toolCall,
		arguments: preparedArguments as Record<string, any>,
	};
}

async function prepareToolCall(
	currentContext: AgentContext,
	assistantMessage: AssistantMessage,
	toolCall: AgentToolCall,
	config: ToolCallHooks,
	signal: AbortSignal | undefined,
	tools: readonly AgentTool<any>[] = currentContext.tools ?? [],
): Promise<PreparedToolCall | ImmediateToolCallOutcome> {
	// Once aborted, skip preparation and the hooks; callers still record this result, so no call
	// is left without one (#9986).
	if (signal?.aborted) {
		return {
			kind: "immediate",
			result: createErrorToolResult("Operation aborted"),
			isError: true,
		};
	}
	const exact = tools.find((t) => t.name === toolCall.name);
	const aliased = exact
		? undefined
		: resolveToolAlias(
				toolCall.name,
				tools.map((t) => t.name),
				config.toolNameAliases,
			);
	const tool = exact ?? tools.find((t) => t.name === aliased);
	if (!tool) {
		return {
			kind: "immediate",
			result: createErrorToolResult(
				formatToolNotFoundMessage(
					toolCall.name,
					tools.map((t) => t.name),
				),
			),
			isError: true,
		};
	}

	try {
		const preparedToolCall = prepareToolCallArguments(tool, toolCall);
		const validatedArgs = validateToolArguments(tool, preparedToolCall);
		const hookToolCall = aliased === undefined ? toolCall : { ...toolCall, name: tool.name };
		if (config.beforeToolCall) {
			const beforeResult = await config.beforeToolCall(
				{
					assistantMessage,
					toolCall: hookToolCall,
					args: validatedArgs,
					context: currentContext,
				},
				signal,
			);
			if (signal?.aborted) {
				return {
					kind: "immediate",
					result: createErrorToolResult("Operation aborted"),
					isError: true,
				};
			}
			if (beforeResult?.block) {
				const result = createErrorToolResult(beforeResult.reason || "Tool execution was blocked");
				if (beforeResult.terminate === true) {
					result.terminate = true;
				}
				return {
					kind: "immediate",
					result,
					isError: true,
				};
			}
		}
		return {
			kind: "prepared",
			toolCall,
			hookToolCall,
			tool,
			args: validatedArgs,
			...(aliased === undefined
				? {}
				: {
						aliasNote: `[Tool "${toolCall.name}" was run as "${tool.name}". Call it as "${tool.name}" from now on.]`,
					}),
		};
	} catch (error) {
		return {
			kind: "immediate",
			result: createErrorToolResult(error instanceof Error ? error.message : String(error)),
			isError: true,
		};
	}
}

function emitToolExecutionUpdate(toolCall: AgentToolCall, emit: AgentEventSink): ToolUpdateSink {
	return (partialResult) =>
		emit({
			type: "tool_execution_update",
			toolCallId: toolCall.id,
			toolName: toolCall.name,
			args: toolCall.arguments,
			partialResult,
		});
}

/** Options for {@link runToolCall}. */
export interface RunToolCallOptions extends ToolCallHooks {
	/** Tools the call resolves against. */
	tools: readonly AgentTool<any>[];
	/** Passed to the hooks as the message that issued the call. */
	assistantMessage: AssistantMessage;
	/** Passed to the hooks as the current agent context. */
	context: AgentContext;
	signal?: AbortSignal;
	onUpdate?: ToolUpdateSink;
}

/**
 * Run one tool call through the same steps as a model-issued call: argument preparation, schema
 * validation, `beforeToolCall`, execution, and `afterToolCall`. Emits no events and adds no
 * messages. Tools that call other tools use this so the hooks (for example permission checks)
 * apply to those calls too.
 *
 * Never rejects for tool failures: an aborted `signal`, unknown tools, validation errors, blocked
 * calls, and thrown errors come back as `isError: true`. An aborted `signal` is checked first,
 * before the hooks run.
 */
export async function runToolCall(toolCall: AgentToolCall, options: RunToolCallOptions): Promise<AgentToolCallOutcome> {
	const { assistantMessage, context, signal } = options;
	const preparation = await prepareToolCall(context, assistantMessage, toolCall, options, signal, options.tools);
	if (preparation.kind === "immediate") {
		return { toolCall, result: preparation.result, isError: preparation.isError };
	}
	const executed = await executePreparedToolCall(preparation, signal, options.onUpdate ?? (() => {}));
	return finalizeExecutedToolCall(context, assistantMessage, preparation, executed, options, signal);
}

async function executePreparedToolCall(
	prepared: PreparedToolCall,
	signal: AbortSignal | undefined,
	onUpdate: ToolUpdateSink,
): Promise<ExecutedToolCallOutcome> {
	const updateEvents: Promise<void>[] = [];
	let acceptingUpdates = true;
	const startedAt = performance.now();
	const elapsed = () => Math.round(performance.now() - startedAt);

	try {
		const result = await prepared.tool.execute(
			prepared.toolCall.id,
			prepared.args as never,
			signal,
			(partialResult) => {
				if (!acceptingUpdates) return;
				updateEvents.push(Promise.resolve(onUpdate(partialResult)));
			},
		);
		const durationMs = elapsed();
		acceptingUpdates = false;
		await Promise.all(updateEvents);
		return { result, isError: result.isError === true, durationMs };
	} catch (error) {
		const durationMs = elapsed();
		acceptingUpdates = false;
		await Promise.all(updateEvents);
		return {
			result: createErrorToolResult(error instanceof Error ? error.message : String(error)),
			isError: true,
			durationMs,
		};
	} finally {
		acceptingUpdates = false;
	}
}

async function finalizeExecutedToolCall(
	currentContext: AgentContext,
	assistantMessage: AssistantMessage,
	prepared: PreparedToolCall,
	executed: ExecutedToolCallOutcome,
	config: ToolCallHooks,
	signal: AbortSignal | undefined,
): Promise<FinalizedToolCallOutcome> {
	let result = executed.result;
	let isError = executed.isError;

	if (config.afterToolCall) {
		try {
			const afterResult = await config.afterToolCall(
				{
					assistantMessage,
					toolCall: prepared.hookToolCall,
					args: prepared.args,
					result,
					isError,
					context: currentContext,
				},
				signal,
			);
			if (afterResult) {
				// Structured content not replaced along with the content may no longer match it.
				const structuredContent =
					afterResult.structuredContent ?? (afterResult.content ? undefined : result.structuredContent);
				result = {
					...result,
					content: afterResult.content ?? result.content,
					details: afterResult.details ?? result.details,
					usage: afterResult.usage ?? result.usage,
					terminate: afterResult.terminate ?? result.terminate,
				};
				if (structuredContent === undefined) delete result.structuredContent;
				else result.structuredContent = structuredContent;
				isError = afterResult.isError ?? isError;
			}
		} catch (error) {
			result = createErrorToolResult(error instanceof Error ? error.message : String(error));
			isError = true;
		}
	}

	if (prepared.aliasNote !== undefined) {
		result = { ...result, content: [...(result.content ?? []), { type: "text", text: prepared.aliasNote }] };
	}

	return {
		toolCall: prepared.toolCall,
		result,
		isError,
		durationMs: executed.durationMs,
	};
}

function createErrorToolResult(message: string): AgentToolResult<any> {
	return {
		content: [{ type: "text", text: message }],
		details: {},
	};
}

async function emitToolExecutionEnd(finalized: FinalizedToolCallOutcome, emit: AgentEventSink): Promise<void> {
	await emit({
		type: "tool_execution_end",
		toolCallId: finalized.toolCall.id,
		toolName: finalized.toolCall.name,
		result: finalized.result,
		isError: finalized.isError,
		...(finalized.durationMs === undefined ? {} : { durationMs: finalized.durationMs }),
	});
}

function createToolResultMessage(finalized: FinalizedToolCallOutcome, streakWarning?: string): ToolResultMessage {
	const baseContent = finalized.result.content ?? [];
	const content = streakWarning ? [...baseContent, { type: "text" as const, text: streakWarning }] : baseContent;
	return {
		role: "toolResult",
		toolCallId: finalized.toolCall.id,
		toolName: finalized.toolCall.name,
		// Untyped tools (JS extensions) can return results without content; normalize
		// so the null never enters session history or provider payloads.
		content,
		details: finalized.result.details,
		usage: finalized.result.usage,
		isError: finalized.isError,
		...(finalized.durationMs === undefined ? {} : { durationMs: finalized.durationMs }),
		timestamp: Date.now(),
	};
}

async function emitToolResultMessage(toolResultMessage: ToolResultMessage, emit: AgentEventSink): Promise<void> {
	await emit({ type: "message_start", message: toolResultMessage });
	await emit({ type: "message_end", message: toolResultMessage });
}

/** An environment flag, or undefined where there is no `process` (browsers, workers). */
function envFlag(name: string): string | undefined {
	return typeof process === "undefined" ? undefined : process.env[name];
}
