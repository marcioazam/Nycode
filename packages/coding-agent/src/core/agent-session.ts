/**
 * AgentSession - Core abstraction for agent lifecycle and session management.
 *
 * This class is shared between all run modes (interactive, print, rpc).
 * It encapsulates:
 * - Agent state access
 * - Event subscription with automatic session persistence
 * - Model and thinking level management
 * - Compaction (manual and auto)
 * - Bash execution
 * - Session switching and branching
 *
 * Modes use this class and add their own I/O layer on top.
 */

import { basename, dirname } from "node:path";
import {
	type AfterToolCallContext,
	type AfterToolCallResult,
	type Agent,
	type AgentContext,
	type AgentEvent,
	type AgentMessage,
	type AgentState,
	type AgentTool,
	type AgentToolCallOutcome,
	type BeforeToolCallContext,
	type BeforeToolCallResult,
	DEFAULT_OUTPUT_CONTINUATIONS,
	type PrepareNextTurnContext,
	runToolCall,
	type StreamFn,
	type ThinkingLevel,
} from "@nycode/agent-core";
import {
	type Context,
	contentText,
	getCurrentSystemMessage,
	getCurrentTools,
	getPromptCacheTtlMs,
	type ModelsSimpleStreamOptions,
	retryDelayMs,
	type Tool,
	validateToolArguments,
} from "@nycode/ai";
import { isContextManagementDisabledForSession } from "@nycode/ai/api/anthropic-messages";
import type {
	AssistantMessage,
	AuthResult,
	ImageContent,
	Model,
	ProviderHeaders,
	SystemMessage,
	TextContent,
	ToolResultMessage,
	Usage,
	UserMessage,
} from "@nycode/ai/compat";
import {
	clampThinkingLevel,
	cleanupSessionResources,
	getSupportedThinkingLevels,
	isContextOverflow,
	isMediaPayloadRejected,
	isRecoverableLength,
	isRetryableAssistantError,
	modelsAreEqual,
	type RetryCallbacks,
	resetApiProviders,
	streamSimple,
} from "@nycode/ai/compat";
import { activeGoalCondition } from "../extensions/_shared/goal/active-goal.ts";
import {
	type CompactUpToHandler,
	getCompactUpToHandler,
	setCompactUpToHandler,
} from "../extensions/_shared/seams/rewind-files.ts";
import { getThemeByName, theme } from "../modes/interactive/theme/theme.ts";
import type { RpcContextUsageBreakdown } from "../modes/rpc/rpc-types.ts";
import { processImage } from "../utils/image-process.ts";
import { writeOutputFile } from "../utils/output-files.ts";
import { stripInvisibleChars } from "../utils/sanitize-invisible.ts";
import { sleep } from "../utils/sleep.ts";
import { capToolResultContent } from "../utils/tool-result-cap.ts";
import { normalizeToolResultImages } from "../utils/tool-result-images.ts";
import { formatNoApiKeyFoundMessage, formatNoModelSelectedMessage } from "./auth-guidance.ts";
import { type BashResult, executeBashWithOperations } from "./bash-executor.ts";
import { generateBugReportSummary } from "./bug-report.ts";
import type { RequestFingerprintPair, RequestFingerprintTracker } from "./cache-stats.ts";
import type { CacheWarmer, CacheWarmingStatus } from "./cache-warmer.ts";
import { getClientIdentity } from "./client-identity.ts";
import { AutoCompactBreaker, isAutoCompactBreakerEnabled } from "./compaction/auto-compact-breaker.ts";
import {
	applyMicrocompaction,
	buildAnthropicContextManagementConfig,
	buildPostCompactionAttachment,
	type CompactionDetails,
	type CompactionPreparation,
	type CompactionResult,
	type CompactionSettings,
	calculateContextTokens,
	collectEntriesForBranchSummary,
	compact,
	estimateContextTokens,
	estimateProjectedContextTokens,
	estimateTokens,
	extractCompactInstructions,
	generateBranchSummary,
	generateSummary,
	IdleCompactionController,
	POST_COMPACT_CUSTOM_TYPE,
	type PostCompactSkillInput,
	type PostCompactTodoItem,
	planMicrocompaction,
	planToolResultClearing,
	prepareCompaction,
	prepareCompactionUpTo,
	resolveMicrocompactConfig,
	shouldCompact,
	shouldTripAutoCompactCircuitBreaker,
} from "./compaction/index.ts";
import {
	isMicrocompactEnabled,
	MICROCOMPACT_CLEARED_TEXT,
	microcompactTrigger,
	planMicrocompact,
} from "./compaction/microcompact.ts";
import { effectiveContextWindow, OBSERVED_CEILING_ENTRY, planObservedCeiling } from "./compaction/observed-ceiling.ts";
import { CompactionPrecompute } from "./compaction/precompute.ts";
import { getSessionCompactAt } from "./compaction/session-limit.ts";
import {
	CacheReuseSummaryError,
	compactWithCacheReuse,
	compactWithTrimRetry,
	isCompactCacheReuseEnabled,
	isCompactPtlRetryEnabled,
} from "./compaction/summary-recovery.ts";
import { compactWhenOverLimit, resolveModelCompactionLimit, warnInvalidCompactAt } from "./compaction/threshold.ts";
import { planToolResultPrune } from "./compaction/tool-result-pruner.ts";
import {
	findShakeTargets,
	findSupersededReads,
	readSupersedeEnabled,
	SUPERSEDED_NOTICE,
	shakeEnabled,
	shakeNotice,
	shouldPruneReads,
	toolResultText,
} from "./compaction/tool-result-pruning.ts";
import { archiveNote, archivePath, recordArchive } from "./context-history/archive.ts";
import { foldBlockText, planFold } from "./context-history/fold.ts";
import { withPreservationRules } from "./context-history/preservation.ts";
import { DEFAULT_THINKING_LEVEL, THINKING_LEVEL_OPTIONS } from "./defaults.ts";
import { exportSessionToHtml, type ToolHtmlRenderer } from "./export-html/index.ts";
import { createToolHtmlRenderer } from "./export-html/tool-renderer.ts";
import {
	type AgentActivityOutcome,
	type BoundaryContextPreview,
	type ContextUsage,
	type ExecuteToolOptions,
	type ExtensionCommandContextActions,
	type ExtensionErrorListener,
	type ExtensionMode,
	ExtensionRunner,
	type ExtensionUIContext,
	type InputSource,
	type MessageEndEvent,
	type MessageStartEvent,
	type MessageUpdateEvent,
	type ModelFallbackEvent,
	type ReplacedSessionContext,
	type SessionBeforeCompactResult,
	type SessionBeforeTreeResult,
	type SessionBoundaryDraft,
	type SessionCompactFailedEvent,
	type SessionStartEvent,
	type ShutdownHandler,
	type ToolDefinition,
	type ToolExecutionEndEvent,
	type ToolExecutionStartEvent,
	type ToolExecutionUpdateEvent,
	type ToolExposure,
	type ToolInfo,
	type ToolLoadout,
	type TreePreparation,
	type TurnStartEvent,
	wrapRegisteredTools,
} from "./extensions/index.ts";
import { type BeforeAgentStartTrigger, emitSessionShutdownEvent } from "./extensions/runner.ts";
import { createMaxTurnsSummary, type MaxTurnsSummary } from "./max-turns-summary.ts";
import { createToolNameMatcher, isMcpToolName, orderMcpSlots } from "./mcp-servers.ts";
import { type BashExecutionMessage, type CustomMessage, convertToLlm } from "./messages.ts";
import {
	decideModelFallback,
	type FallbackDecision,
	type FallbackReason,
	isRecoverableRefusal,
	resolveFallbackPattern,
} from "./model-fallback.ts";
import { ModelRegistry } from "./model-registry.ts";
import type { ModelRuntime } from "./model-runtime.ts";
import { NestedToolCallRunner } from "./nested-tool-calls.ts";
import { gateToolCall, gateUserBash } from "./permissions/gate.ts";
import { SessionApprovals } from "./permissions/saved.ts";
import { expandPromptTemplate, type PromptTemplate } from "./prompt-templates.ts";
import type { ResourceExtensionPaths, ResourceLoader } from "./resource-loader.ts";
import { getActiveSandboxRuntime, SandboxRuntime, setActiveSandboxRuntime } from "./sandbox/runtime.ts";
import { exportSessionToJsonl } from "./session-export.ts";
import {
	type BranchSummaryEntry,
	type CompactionEntry,
	type ContextEditEntry,
	getLatestCompactionEntry,
	type SessionEntry,
	SessionManager,
	type SessionProjection,
} from "./session-manager.ts";
import type { SessionWritesLostEvent } from "./session-store/types.ts";
import { withoutDeniedTools } from "./session-wiring/hide-denied-tools.ts";
import { chainMaxTurnsSummary } from "./session-wiring/max-turns-request.ts";
import { createPrecomputeHost } from "./session-wiring/precompute-host.ts";
import { buildToolNameAliases } from "./session-wiring/tool-aliases.ts";
import {
	applyToolModifiers,
	type CacheWarmingMode,
	DEFAULT_TOOL_NAMES,
	type SettingsManager,
} from "./settings-manager.ts";
import { type ExperimentalFeature, experimentalEnabled } from "./settings-nycode.ts";
import { expandSkillTokens } from "./skill-expansion.ts";
import type { SlashCommandInfo } from "./slash-commands.ts";
import { BUILTIN_PATH_PREFIX, createSyntheticSourceInfo, isSyntheticPath, type SourceInfo } from "./source-info.ts";
import {
	buildDynamicPromptSections,
	buildSectionUpdates,
	buildSystemPrompt,
	buildSystemPromptSections,
	diffSystemPromptSections,
	type NormalizedBuildSystemPromptOptions,
	normalizeBuildSystemPromptOptions,
} from "./system-prompt.ts";
import { timeRequest } from "./timings.ts";
import { type BashOperations, createLocalBashOperations } from "./tools/bash.ts";
import { withTimeoutHint } from "./tools/bash-timeout.ts";
import { createAllToolDefinitions, FileReadState, type ReadBeforeEditMode } from "./tools/index.ts";
import { createToolDefinitionFromAgentTool } from "./tools/tool-definition-wrapper.ts";
import {
	EMPTY_RESPONSE_MAX_RETRIES,
	isEmptyAssistantResponse,
	planImageOffload,
	ToolLoopGuard,
} from "./turn-guards.ts";
import { combineUsage, getTotalSessionUsage } from "./usage-totals.ts";
import {
	findLatestResponse,
	getBranchSelection,
	getVirtualModelState,
	isVirtualModel,
	VIRTUAL_MODEL_STATE_ENTRY,
	type VirtualModelStateData,
} from "./virtual-models.ts";

/**
 * Stream functions that resolve auth through a given ModelRuntime themselves, such as the one
 * createAgentSession installs. Summaries sent through them must not pass pre-resolved credentials:
 * the runtime would take them as an explicit API key instead of the stored OAuth login (#11520).
 */
const runtimeStreamFunctions = new WeakMap<StreamFn, ModelRuntime>();

/** Mark `streamFn` as resolving auth through `modelRuntime` on its own. */
export function markRuntimeStreamFunction(streamFn: StreamFn, modelRuntime: ModelRuntime): void {
	runtimeStreamFunctions.set(streamFn, modelRuntime);
}

// ============================================================================
// Skill Block Parsing
// ============================================================================

/** Parsed skill block from a user message */
export interface ParsedSkillBlock {
	name: string;
	location: string;
	content: string;
	userMessage: string | undefined;
}

/**
 * Parse a skill block from message text.
 * Returns null if the text doesn't contain a skill block.
 */
export function parseSkillBlock(text: string): ParsedSkillBlock | null {
	// The old regex backtracked on a long run of `</skill>` lines. Scan once.
	const nameOpen = '<skill name="';
	if (!text.startsWith(nameOpen)) return null;
	const nameEnd = text.indexOf('"', nameOpen.length);
	if (nameEnd < 0) return null;
	const locationOpen = '" location="';
	if (!text.startsWith(locationOpen, nameEnd)) return null;
	const locationStart = nameEnd + locationOpen.length;
	const locationEnd = text.indexOf('"', locationStart);
	if (locationEnd < 0 || !text.startsWith('">\n', locationEnd)) return null;
	const contentStart = locationEnd + 3;
	const closeAt = text.indexOf("\n</skill>", contentStart);
	if (closeAt < 0) return null;
	const rest = text.slice(closeAt + "\n</skill>".length);
	let userMessage: string | undefined;
	if (rest !== "") {
		if (!rest.startsWith("\n\n") || rest.length === 2) return null;
		userMessage = rest.slice(2).trim() || undefined;
	}
	return {
		name: text.slice(nameOpen.length, nameEnd),
		location: text.slice(locationStart, locationEnd),
		content: text.slice(contentStart, closeAt),
		userMessage,
	};
}

/** Tool execution events of calls a tool made through `ctx.executeTool()` carry `parentToolCallId`. */
type WithParentToolCallId<E> = E extends {
	type: "tool_execution_start" | "tool_execution_update" | "tool_execution_end";
}
	? E & { parentToolCallId?: string }
	: E;

/** Session-specific events that extend the core AgentEvent */
export type AgentSessionEvent =
	| WithParentToolCallId<Exclude<AgentEvent, { type: "agent_end" }>>
	| {
			type: "agent_end";
			messages: AgentMessage[];
			willRetry: boolean;
	  }
	| { type: "agent_settled"; aborted: boolean }
	| {
			type: "queue_update";
			steering: readonly string[];
			followUp: readonly string[];
	  }
	| { type: "compaction_start"; reason: "manual" | "threshold" | "overflow" }
	| { type: "entry_appended"; entry: SessionEntry }
	| { type: "session_info_changed"; name: string | undefined }
	| { type: "thinking_level_changed"; level: ThinkingLevel }
	| {
			type: "compaction_end";
			reason: "manual" | "threshold" | "overflow";
			result: CompactionResult | undefined;
			aborted: boolean;
			willRetry: boolean;
			errorMessage?: string;
	  }
	| { type: "auto_retry_start"; attempt: number; maxAttempts: number; delayMs: number; errorMessage: string }
	| { type: "auto_retry_end"; success: boolean; attempt: number; finalError?: string }
	| {
			type: "summarization_retry_scheduled";
			attempt: number;
			maxAttempts: number;
			delayMs: number;
			errorMessage: string;
	  }
	| { type: "summarization_retry_attempt_start"; source: "branchSummary" }
	| {
			type: "summarization_retry_attempt_start";
			source: "compaction";
			reason: "manual" | "threshold" | "overflow";
	  }
	| { type: "summarization_retry_finished" }
	| {
			type: "model_fallback";
			fromProvider: string;
			fromModel: string;
			toProvider: string;
			toModel: string;
			reason: FallbackReason;
			scope: "turn" | "session";
			refusalCategory?: string | null;
	  }
	| { type: "bash_execution_update"; id?: string; delta: string }
	| SessionWritesLostEvent;

/** Listener function for agent session events */
export type AgentSessionEventListener = (event: AgentSessionEvent) => void;

// ============================================================================
// Types
// ============================================================================

function withoutDeletedHeaders(headers: ProviderHeaders | undefined): Record<string, string> | undefined {
	return headers
		? Object.fromEntries(Object.entries(headers).filter((entry): entry is [string, string] => entry[1] !== null))
		: undefined;
}

export interface AgentSessionConfig {
	agent: Agent;
	sessionManager: SessionManager;
	settingsManager: SettingsManager;
	cwd: string;
	/** Models to cycle through with Ctrl+P (from --models flag) */
	scopedModels?: Array<{ model: Model<any>; thinkingLevel?: ThinkingLevel }>;
	/** Resource loader for extensions, skills, prompts, themes, context files, and system prompt */
	resourceLoader: ResourceLoader;
	/** SDK custom tools registered outside extensions */
	customTools?: ToolDefinition[];
	/** Canonical model/auth runtime used by coding-agent internals. */
	modelRuntime: ModelRuntime;
	/** Keeps the prompt cache entry of the last session request warm. */
	cacheWarmer?: Pick<CacheWarmer, "cancel" | "status" | "onAgentSettled" | "onModeChanged" | "onWarmed"> &
		Partial<Pick<CacheWarmer, "onIdleStopped" | "isIdleCompactionEligible">>;
	/** Fingerprints of the session's last requests, used to name the component behind a cache miss. */
	requestFingerprints?: RequestFingerprintTracker;
	/** Initial active built-in tool names. Default: [read, bash, edit, write] */
	initialActiveToolNames?: string[];
	/**
	 * Whether the initial tools come from the `defaultTools` setting. When true, a resumed session
	 * replaces them with the loadout its transcript records, with `defaultToolModifiers` applied, and
	 * reload activates tools newly added to the setting. Tools removed from it stay active.
	 */
	usesDefaultTools?: boolean;
	/**
	 * `+name`/`-name` entries applied on top of the `defaultTools` setting, from `--tools`. Reload
	 * applies them to the reloaded setting too, so a removed tool stays removed.
	 */
	defaultToolModifiers?: string[];
	/**
	 * Optional allowlist of tool names or patterns (`*` matches any characters). When provided, only
	 * matching tools are exposed. A non-empty list without `mcp__` entries also keeps MCP tools
	 * registered for codemode and tool_search; only tool_search can declare them. An empty list
	 * exposes no tools.
	 */
	allowedToolNames?: string[];
	/** Optional denylist of tool names or patterns. When provided, matching tools are not exposed. */
	excludedToolNames?: string[];
	/**
	 * Override base tools (useful for custom runtimes).
	 *
	 * These are synthesized into minimal ToolDefinitions internally so AgentSession can keep
	 * a definition-first registry even when callers provide plain AgentTool instances.
	 */
	baseToolsOverride?: Record<string, AgentTool>;
	/** Mutable ref used by Agent to access the current ExtensionRunner */
	extensionRunnerRef?: { current?: ExtensionRunner };
	/** Session start event metadata emitted when extensions bind to this runtime. */
	sessionStartEvent?: SessionStartEvent;
	/** Maximum cumulative session spend in USD before aborting further turns. */
	maxBudgetUsd?: number;
	/** Maximum number of assistant turns per prompt run. */
	maxTurns?: number;
	/** Fallback model pattern (`provider/id` or `id`) for overload and refusal recovery. */
	fallbackModel?: string;
	/** Exclude dynamic sections from the system prompt and prepend them on the first user turn. */
	excludeDynamicSystemPromptSections?: boolean;
}

export interface ExtensionBindings {
	uiContext?: ExtensionUIContext;
	mode?: ExtensionMode;
	commandContextActions?: ExtensionCommandContextActions;
	abortHandler?: () => void;
	shutdownHandler?: ShutdownHandler;
	onError?: ExtensionErrorListener;
}

export type QueuedInputDisposition = "handled" | "queued";
export type PromptDisposition = QueuedInputDisposition | "started";

/** Options for AgentSession.prompt() */
export interface PromptOptions {
	/** Whether to dispatch extension commands and expand skill commands and prompt templates (default: true) */
	expandPromptTemplates?: boolean;
	/** When true, skip command dispatch, input transforms, skill expansion, and template expansion, sending text verbatim. */
	verbatim?: boolean;
	/** Image attachments */
	images?: ImageContent[];
	/** When streaming, how to queue the message: "steer" (interrupt) or "followUp" (wait). Required if streaming. */
	streamingBehavior?: "steer" | "followUp";
	/** Source of input for extension input event handlers. Defaults to "interactive". */
	source?: InputSource;
	/** Internal hook used by RPC mode to observe how an accepted prompt was dispatched. Not called if the prompt is rejected. */
	preflightResult?: (disposition: PromptDisposition) => void;
}

/** Options for model/thinking mutations. */
export interface ModelMutationOptions {
	/** Persist the new value to global defaults. Defaults to session-only. */
	persist?: boolean;
}

/** Result from cycleModel() */
export interface ModelCycleResult {
	model: Model<any>;
	thinkingLevel: ThinkingLevel;
	/** Whether cycling through scoped models (--models flag) or all available */
	isScoped: boolean;
}

/** Session statistics for /session command */
export interface SessionStats {
	sessionFile: string | undefined;
	sessionId: string;
	userMessages: number;
	assistantMessages: number;
	toolCalls: number;
	toolResults: number;
	totalMessages: number;
	tokens: {
		input: number;
		output: number;
		cacheRead: number;
		cacheWrite: number;
		total: number;
	};
	cost: number;
	contextUsage?: ContextUsage;
}

interface ToolDefinitionEntry {
	definition: ToolDefinition;
	sourceInfo: SourceInfo;
}

/** True when a provider error text says the replayed signed reasoning (thinking signature/block) was rejected. */
export function isInvalidSignedReasoningText(text: string): boolean {
	// Word checks per line instead of `a[^\n]*b` regexes: those rescan the line from every `a` (quadratic, CodeQL ReDoS).
	const lower = text.toLowerCase();
	if (/invalid_encrypted_content|redacted_thinking|thinking prefix mismatch/.test(lower)) return true;
	return lower
		.split("\n")
		.some(
			(line) =>
				wordsInOrder(line, "thinking", "signature") ||
				wordsInOrder(line, "signature", "thinking") ||
				wordsInOrder(line, "cannot", "modify", "thinking") ||
				wordsInOrder(line, "invalid", "thinking", "block"),
		);
}

/** Each word occurs after the end of the previous one; earliest occurrences decide, so one forward pass. */
function wordsInOrder(line: string, ...words: string[]): boolean {
	let from = 0;
	for (const word of words) {
		const at = line.indexOf(word, from);
		if (at === -1) return false;
		from = at + word.length;
	}
	return true;
}

function estimateMessagesTokens(messages: AgentMessage[]): number {
	let tokens = 0;
	for (const message of messages) {
		tokens += estimateTokens(message);
	}
	return tokens;
}

/** Where the leaf moves when the tree is navigated to an entry. */
export interface TreeNavigationTarget {
	/** New leaf, or null for the root */
	newLeafId: string | null;
	/** Text of a selected user or custom message, put back in the editor */
	editorText?: string;
}

/**
 * Resolve where the leaf moves when navigating the tree to an entry. A user or custom message
 * moves the leaf to its parent and returns its text for the editor; any other entry becomes the leaf.
 */
export function resolveTreeNavigationTarget(entry: SessionEntry): TreeNavigationTarget {
	if (entry.type === "message" && entry.message.role === "user") {
		return { newLeafId: entry.parentId, editorText: contentText(entry.message.content, "") };
	}
	if (entry.type === "custom_message") {
		return { newLeafId: entry.parentId, editorText: contentText(entry.content, "") };
	}
	return { newLeafId: entry.id };
}

// ============================================================================
// AgentSession Class
// ============================================================================

/**
 * Index of the model to cycle to, or undefined when there is nothing to switch to.
 * When the current model is not in the list (currentIndex -1), forward picks the first
 * entry and backward the last, so a one-entry list still selects its only model.
 */
function getNextCycleIndex(
	currentIndex: number,
	length: number,
	direction: "forward" | "backward",
): number | undefined {
	if (length === 0) return undefined;
	if (currentIndex === -1) return direction === "forward" ? 0 : length - 1;
	if (length === 1) return undefined;
	return direction === "forward" ? (currentIndex + 1) % length : (currentIndex - 1 + length) % length;
}

export class AgentSession {
	readonly agent: Agent;
	readonly sessionManager: SessionManager;
	readonly settingsManager: SettingsManager;

	/** "Allow for this session" rules of the permission prompt: in memory, this session only, cleared on dispose. */
	private readonly _sessionApprovals = new SessionApprovals();

	private _scopedModels: Array<{ model: Model<any>; thinkingLevel?: ThinkingLevel }>;

	// Event subscription state
	private _unsubscribeAgent?: () => void;
	private _unsubscribeWritesLost?: () => void;
	private _eventListeners: AgentSessionEventListener[] = [];
	private _activeRunToken: number | undefined;
	private _nextRunToken = 0;
	private _promptPreflightCount = 0;
	private readonly _promptPreflightAbortControllers = new Set<AbortController>();
	private _agentRunAbortRequested = false;
	private _idleWaitPromise: Promise<void> | undefined;
	private _resolveIdleWait: (() => void) | undefined;

	/** Tracks pending steering messages for UI display. Removed when delivered. */
	private _steeringMessages: string[] = [];
	/** Tracks pending follow-up messages for UI display. Removed when delivered. */
	private _followUpMessages: string[] = [];
	/** Queued user messages whose images are normalized when they are delivered. */
	private _queuedMessagesWithImages = new WeakSet<AgentMessage>();
	/** Messages queued to be included with the next user prompt as context ("asides"). */
	private _pendingNextTurnMessages: CustomMessage[] = [];
	/** Context-only custom messages queued during a run, flushed once the current turn's tool results are in. */
	private _pendingCustomMessages: CustomMessage[] = [];

	// Compaction state
	private _compactionAbortController: AbortController | undefined = undefined;
	private _autoCompactionAbortController: AbortController | undefined = undefined;
	private _overflowRecoveryAttempted = false;
	private _consecutiveAutoCompactFailures = 0;
	/**
	 * A compaction left the context still above the compaction limit (a small limit, or one large kept result):
	 * the limit then stops applying between turns, so it cannot compact on every turn. The window threshold and the
	 * check on settle remain. Cleared by the next context measured at or below the limit.
	 */
	private _limitOutOfReach = false;
	/** An automatic compaction ran and no context has been measured since. */
	private _limitReachPending = false;
	private _autoCompactCircuitBreakerWarned = false;
	private readonly _idleCompaction: IdleCompactionController;
	/** Background summary held for the next threshold compaction (experimental.compactPrecompute). */
	private readonly _precompute = new CompactionPrecompute();
	private readonly _precomputeHost = createPrecomputeHost({
		isEnabled: () => this._experimental("compactPrecompute"),
		isCompacting: () => this.isCompacting,
		model: () => this.model,
		contextWindow: () => {
			const model = this._limitsModel();
			return (
				model &&
				this._compactionWindow(model.contextWindow, this.settingsManager.getCompactionSettings(model).reserveTokens)
			);
		},
		contextTokens: () => this.getContextUsage()?.tokens,
		compactionSettings: (model) => this.settingsManager.getCompactionSettings(model),
		hasBeforeCompactHandler: () => this._extensionRunner.hasHandlers("session_before_compact"),
		messages: () => this.agent.state.messages,
		leafId: () => this.sessionManager.getLeafId(),
		onBranch: (entryId) => this.sessionManager.getBranch().some((entry) => entry.id === entryId),
		summarize: (signal) => this._precomputeSummary(signal),
		// A failed background summary costs nothing: the threshold compaction falls back to its normal request.
		onError: () => {},
	});
	/** Subagent max-turns summary step; only a child the parent asked for it has one. */
	private readonly _maxTurnsSummary: MaxTurnsSummary | undefined = createMaxTurnsSummary();
	private _idleReapTimer: ReturnType<typeof setTimeout> | undefined;
	private _compactUpToHandler: CompactUpToHandler | undefined;
	// Eval-gated turn guards (turn-guards.ts); each acts only when its experimental setting is on.
	private _emptyResponseRetries = 0;
	private _imageOffloadAttempted = false;
	private readonly _toolLoopGuard = new ToolLoopGuard();
	private readonly _autoCompactBreaker = new AutoCompactBreaker();
	private _consecutiveThrashCompactions = 0;
	/** Assistant turns completed in this child session for graceful `NYCODE_SUBAGENT_MAX_TURNS` wrap-up. */
	private _subagentAssistantTurns = 0;
	private _subagentWrapUpPending = false;
	private _subagentWrapUpArmed = false;

	// Branch summarization state
	private _branchSummaryAbortController: AbortController | undefined = undefined;

	// Retry state
	private _retryAbortController: AbortController | undefined = undefined;
	private _retryAttempt = 0;
	private _emptyCompletionRetried = false;
	private _signedReasoningResetAttempted = false;
	/**
	 * Failed response that the next request repeats, set by auto-retry and overflow recovery. The
	 * retry is routed with it as `failed`, since the context no longer contains it.
	 */
	private _failedResponse: AssistantMessage | undefined;

	// Bash execution state
	private readonly _bashAbortControllers = new Set<AbortController>();
	private _pendingBashMessages: BashExecutionMessage[] = [];

	// Extension system
	private _extensionRunner!: ExtensionRunner;
	private _turnIndex = 0;
	private readonly _entryIdsByMessage = new WeakMap<object, string>();
	private readonly _boundaryDispatchedMessages = new WeakSet<object>();
	private _lastAssistantMessage: AssistantMessage | undefined;
	private _lastActivityOutcome: AgentActivityOutcome = "completed";
	private _isBeforeSettle = false;
	private _abortDuringBeforeSettle = false;
	private _isEmittingAgentSettled = false;
	private readonly _deferredSettledActions: Array<() => Promise<void>> = [];

	private _resourceLoader: ResourceLoader;
	private _customTools: ToolDefinition[];
	private _baseToolDefinitions: Map<string, ToolDefinition> = new Map();
	private _cwd: string;
	private _extensionRunnerRef?: { current?: ExtensionRunner };
	private _initialActiveToolNames?: string[];
	/**
	 * Tools of the restored or reloaded loadout that are not registered yet, such as tools of MCP
	 * servers that are still connecting. They are activated when they are registered, and dropped when
	 * `setActiveToolsByName()` deactivates a tool of that loadout or the next agent run starts.
	 */
	private _pendingToolNames = new Set<string>();
	/** The restored or reloaded loadout that `_pendingToolNames` belongs to. */
	private _restoredToolNames = new Set<string>();
	private _usesDefaultTools: boolean;
	private _defaultToolModifiers: string[];
	/** Matches the `--tools` entries: tool names or patterns. */
	private _allowedTools?: (name: string) => boolean;
	/**
	 * Whether the allowlist filters MCP tools: it is empty (`--no-tools`) or names an MCP tool
	 * (`mcp__*`). Otherwise it keeps MCP tools registered for codemode and tool_search.
	 */
	private _allowlistFiltersMcp = false;
	private _excludedTools?: (name: string) => boolean;
	private _baseToolsOverride?: Record<string, AgentTool>;
	private _sessionStartEvent: SessionStartEvent;
	private _extensionUIContext?: ExtensionUIContext;
	private _extensionMode: ExtensionMode = "print";
	private _extensionCommandContextActions?: ExtensionCommandContextActions;
	private _extensionAbortHandler?: () => void;
	private _extensionShutdownHandler?: ShutdownHandler;
	private _extensionErrorListener?: ExtensionErrorListener;
	private _extensionErrorUnsubscriber?: () => void;
	// Set by bindExtensions(): reload() restarts extensions only if the host started them.
	private _extensionsBound = false;

	private _modelRuntime: ModelRuntime;
	private _requestFingerprints?: RequestFingerprintTracker;
	private _cacheWarmer?: Pick<CacheWarmer, "cancel" | "status" | "onAgentSettled" | "onModeChanged" | "onWarmed"> &
		Partial<Pick<CacheWarmer, "onIdleStopped" | "isIdleCompactionEligible">>;

	// Tool registry for extension getTools/setTools
	private _toolRegistry: Map<string, AgentTool> = new Map();
	/** Created on the first `ctx.executeTool()` call. */
	private _nestedToolCalls: NestedToolCallRunner | undefined;
	/** Declared tools whose declarations requests leave out, from `prepareLoadout` hooks. */
	private _hiddenDeclarations: ReadonlySet<string> = new Set();
	private _toolDefinitions: Map<string, ToolDefinitionEntry> = new Map();
	private _toolPromptSnippets: Map<string, string> = new Map();
	private _toolPromptGuidelines: Map<string, string[]> = new Map();

	private _baseSystemPromptOptions!: NormalizedBuildSystemPromptOptions;
	/** Prompt options after before_agent_start mutations for the active run. */
	private _runSystemPromptOptions?: NormalizedBuildSystemPromptOptions;
	private _maxBudgetUsd?: number;
	private _maxTurns?: number;
	private _runTurnsExecuted = 0;
	private _runLimitExceeded?: string;
	private _previousMaxBudgetEnv?: string;
	private _managedMaxBudgetEnv = false;
	private readonly _fileReadState = new FileReadState();
	private _fallbackModelPattern?: string;
	private _excludeDynamicSystemPromptSections: boolean;
	private _fallbackUsedThisRun = false;
	private _turnScopedFallbackRestore?: { model: Model<any>; thinkingLevel: ThinkingLevel };
	private _sandboxRuntime?: SandboxRuntime;

	constructor(config: AgentSessionConfig) {
		this.agent = config.agent;
		this.sessionManager = config.sessionManager;
		this.settingsManager = config.settingsManager;
		this._scopedModels = config.scopedModels ?? [];
		this._resourceLoader = config.resourceLoader;
		this._customTools = config.customTools ?? [];
		this._cwd = config.cwd;
		this._modelRuntime = config.modelRuntime;
		this._cacheWarmer = config.cacheWarmer;
		this._requestFingerprints = config.requestFingerprints;
		const sessionSelf = this;
		this._idleCompaction = new IdleCompactionController({
			get hasUI() {
				return typeof sessionSelf._extensionRunner?.hasUI === "function"
					? sessionSelf._extensionRunner.hasUI()
					: Boolean(sessionSelf._extensionUIContext);
			},
			isStreaming: () => this.isStreaming,
			isCompacting: () => this.isCompacting,
			hasPendingMessages: () => this.pendingMessageCount > 0,
			getContextTokens: () => this.getContextUsage()?.tokens,
			// Sessions compact at the absolute limit, so a large window never gets half full (audit F-03).
			getEffectiveWindow: () => {
				const contextWindow = this._limitsModel()?.contextWindow;
				return contextWindow === undefined ? undefined : Math.min(contextWindow, this._compactionLimit());
			},
			getLeafId: () => this.sessionManager.getLeafId(),
			isCacheWarmerEligible: () => this._cacheWarmer?.isIdleCompactionEligible?.() ?? true,
			cancelCacheWarmer: () => this._cacheWarmer?.cancel(),
			compact: () => this.compact(),
			applyPrecomputed: async () => {
				if (this._precompute.state.kind !== "ready") return false;
				await this._runManualCompaction(undefined, undefined, true);
				return true;
			},
			onCompacted: (notice) => {
				this._extensionUIContext?.notify(notice, "info");
			},
			getConfig: () => {
				const compaction = this.settingsManager.getSettings().compaction;
				return {
					enabled: this.autoCompactionEnabled,
					idleMinutes: compaction?.idleMinutes,
					idleThresholdRatio: compaction?.idleThresholdRatio,
				};
			},
		});
		if (this._cacheWarmer) {
			this._cacheWarmer.onWarmed = (entry) => this._emit({ type: "entry_appended", entry });
			this._cacheWarmer.onIdleStopped = () => this._idleCompaction.onCacheWarmerIdleStopped();
		}
		this._extensionRunnerRef = config.extensionRunnerRef;
		this._initialActiveToolNames = config.initialActiveToolNames;
		this._usesDefaultTools = config.usesDefaultTools ?? false;
		this._defaultToolModifiers = config.defaultToolModifiers ?? [];
		if (config.allowedToolNames) {
			this._allowedTools = createToolNameMatcher(config.allowedToolNames);
			this._allowlistFiltersMcp =
				config.allowedToolNames.length === 0 || config.allowedToolNames.some((entry) => entry.startsWith("mcp__"));
		}
		this._excludedTools = config.excludedToolNames ? createToolNameMatcher(config.excludedToolNames) : undefined;
		this._baseToolsOverride = config.baseToolsOverride;
		this._sessionStartEvent = config.sessionStartEvent ?? { type: "session_start", reason: "startup" };
		this._maxBudgetUsd = config.maxBudgetUsd;
		this._maxTurns = config.maxTurns;
		this._fallbackModelPattern = config.fallbackModel;
		this._excludeDynamicSystemPromptSections = config.excludeDynamicSystemPromptSections ?? false;
		if (this._maxBudgetUsd !== undefined) {
			this._previousMaxBudgetEnv = process.env.NYCODE_MAX_BUDGET_USD;
			this._managedMaxBudgetEnv = true;
			this._syncRemainingBudgetEnv();
		}

		// Always subscribe to agent events for internal handling
		// (session persistence, extensions, auto-compaction, retry logic)
		this._unsubscribeAgent = this.agent.subscribe(this._handleAgentEvent);
		this._unsubscribeWritesLost = this.sessionManager.onWritesLost((event) => this._emit(event));
		this._installAgentToolHooks();
		// Read once per session like the other loop options; unset keeps the loop's NYCODE_OUTPUT_TOKEN_CONTINUE default.
		if (this._experimental("outputTokenContinue"))
			this.agent.maxOutputTokenContinuations = DEFAULT_OUTPUT_CONTINUATIONS;
		this._installAgentNextTurnRefresh();
		this._installAgentRequestProjection();
		if (this._maxTurnsSummary && this.agent.prepareRequest) {
			this.agent.prepareRequest = chainMaxTurnsSummary(this.agent.prepareRequest, this._maxTurnsSummary);
		}
		this._installAgentBoundaryHooks();
		this._installHiddenDeclarationsProjection();
		this._installAgentForcedPromptProjection();

		this._buildRuntime({
			activeToolNames: this._initialActiveToolNames,
			includeAllExtensionTools: true,
		});
		if (this._usesDefaultTools) this._restoreToolsFromTranscript(this._defaultToolModifiers);
	}

	get modelRuntime(): ModelRuntime {
		return this._modelRuntime;
	}

	private async _getRequiredRequestAuth(
		model: Model<any>,
		signal?: AbortSignal,
	): Promise<{
		model: Model<any>;
		apiKey?: string;
		headers?: Record<string, string>;
		env?: Record<string, string>;
	}> {
		let result: AuthResult | undefined;
		try {
			result = await this._modelRuntime.getAuth(model, { signal });
		} catch (error) {
			const cause = error instanceof Error ? error.cause : undefined;
			if (cause instanceof Error && cause.message === "authHeader requires a resolved API key") {
				throw new Error(formatNoApiKeyFoundMessage(model.provider));
			}
			throw error;
		}
		if (result && (result.auth.apiKey || result.auth.headers)) {
			const requestModel = result.auth.baseUrl ? { ...model, baseUrl: result.auth.baseUrl } : model;
			return {
				model: requestModel,
				apiKey: result.auth.apiKey,
				headers: withoutDeletedHeaders(result.auth.headers),
				env: result.env,
			};
		}

		const isOAuth = this._modelRuntime.isUsingOAuth(model.provider);
		if (isOAuth) {
			throw new Error(
				`Authentication failed for "${model.provider}". ` +
					`Credentials may have expired or network is unavailable. ` +
					`Run '/login ${model.provider}' to re-authenticate.`,
			);
		}
		throw new Error(formatNoApiKeyFoundMessage(model.provider));
	}

	private async _getSummarizationRequestAuth(
		selectedModel: Model<any>,
		signal?: AbortSignal,
	): Promise<{
		model: Model<any>;
		apiKey?: string;
		headers?: Record<string, string>;
		env?: Record<string, string>;
		thinkingLevel: ThinkingLevel;
	}> {
		// Route a virtual model first: summaries size their input and output from the model they get.
		const { model, thinkingLevel } = isVirtualModel(selectedModel)
			? await this._modelRuntime.resolveModel(selectedModel, convertToLlm(this.messages), {
					reason: "direct",
					thinkingLevel: this.thinkingLevel,
					signal,
				})
			: { model: selectedModel, thinkingLevel: this.thinkingLevel };
		if (this.agent.streamFunction === streamSimple) {
			return { ...(await this._getRequiredRequestAuth(model, signal)), thinkingLevel };
		}
		if (runtimeStreamFunctions.get(this.agent.streamFunction) === this._modelRuntime) {
			return { model, thinkingLevel };
		}

		try {
			const result = await this._modelRuntime.getAuth(model, { signal });
			if (!result) return { model, thinkingLevel };
			const requestModel = result.auth.baseUrl ? { ...model, baseUrl: result.auth.baseUrl } : model;
			return {
				model: requestModel,
				apiKey: result.auth.apiKey,
				headers: withoutDeletedHeaders(result.auth.headers),
				env: result.env,
				thinkingLevel,
			};
		} catch (error) {
			if (signal?.aborted) throw error;
			return { model, thinkingLevel };
		}
	}

	/**
	 * The model whose limits apply to `message`, or undefined when the message came from another
	 * model. Under a virtual selection, that is the physical model that produced it.
	 */
	private _modelForMessage(message: AssistantMessage): Model<any> | undefined {
		const model = this.model;
		if (model && isVirtualModel(model)) return this._modelRuntime.getPhysicalModel(message.provider, message.model);
		return model?.provider === message.provider && model.id === message.model ? model : undefined;
	}

	/** Record the live model and thinking level on the current branch, so a resume restores them. */
	private _recordSelection(): void {
		const branch = this.sessionManager.getBranch();
		this._recordModelSelection(branch);
		this._recordThinkingLevel(branch);
	}

	/**
	 * Record the model on the current branch when the branch implies another one. Tree navigation
	 * can leave the latest `model_change` on another branch; responses cannot record a virtual
	 * selection because they name physical models. Responses do record a physical selection unless
	 * the branch holds a virtual one; checking a physical selection against responses would record
	 * it on every prompt while `prepareRequest` redirects to another model.
	 */
	private _recordModelSelection(branch: SessionEntry[]): void {
		const model = this.model;
		if (!model) return;
		const getModel = (provider: string, modelId: string) => this._modelRuntime.getModel(provider, modelId);
		const recorded = getBranchSelection(branch, getModel);
		if (!recorded || (recorded.provider === model.provider && recorded.modelId === model.id)) return;
		const recordedModel = getModel(recorded.provider, recorded.modelId);
		if (!isVirtualModel(model) && !(recordedModel && isVirtualModel(recordedModel))) return;
		this.sessionManager.appendModelChange(model.provider, model.id);
	}

	/**
	 * Record the thinking level on the current branch when the branch implies another one (#11451).
	 * Tree navigation can leave the latest `thinking_level_change` on another branch. The recorded
	 * level is compared after clamping to the current model, so a level clamped on resume (e.g.
	 * `xhigh` running as `high`) is not recorded over the requested one.
	 */
	private _recordThinkingLevel(branch: SessionEntry[]): void {
		const recorded = branch.findLast((entry) => entry.type === "thinking_level_change");
		if (!recorded) return;
		const recordedLevel = recorded.thinkingLevel as ThinkingLevel;
		const availableLevels = this.getAvailableThinkingLevels();
		const effective = availableLevels.includes(recordedLevel)
			? recordedLevel
			: this._clampThinkingLevel(recordedLevel, availableLevels);
		if (effective === this.thinkingLevel) return;
		this.sessionManager.appendThinkingLevelChange(this.thinkingLevel);
	}

	/** The model whose limits apply to the conversation. */
	private _limitsModel(): Model<any> | undefined {
		return this.routedModel?.model ?? this.model;
	}

	/**
	 * Install tool hooks once on the Agent instance.
	 *
	 * The callbacks read `this._extensionRunner` at execution time, so extension reload swaps in the
	 * new runner without reinstalling hooks. Extension-specific tool wrappers are still used to adapt
	 * registered tool execution to the extension context. Tool call and tool result interception now
	 * happens here instead of in wrappers.
	 */
	private _installAgentToolHooks(): void {
		this.agent.beforeToolCall = (context) => this._beforeToolCall(context);
		this.agent.afterToolCall = (context) => this._afterToolCall(context);
	}

	/** `tool_call` handlers. `parentToolCallId` is set for calls another tool made. */
	private async _beforeToolCall(
		{ toolCall, args }: BeforeToolCallContext,
		parentToolCallId?: string,
	): Promise<BeforeToolCallResult | undefined> {
		const afterMaxTurns = this._maxTurnsSummary?.guard();
		if (afterMaxTurns) return afterMaxTurns;
		const budgetError = this._checkBudgetLimit();
		if (budgetError) {
			this._runLimitExceeded = budgetError;
			return { block: true, reason: budgetError };
		}
		if (!parentToolCallId) {
			this.sessionManager.flush();
		}
		const runner = this._extensionRunner;
		// nycode: K11 native permission engine (permissions.engine) decides the call before the extension handlers
		const annotations = this._toolDefinitions.get(toolCall.name)?.definition.annotations;
		const gated = await gateToolCall(toolCall.name, args, {
			runner,
			annotations,
			sessionApprovals: this._sessionApprovals,
		});
		if (gated) return gated;
		if (!runner.hasHandlers("tool_call")) {
			return undefined;
		}

		try {
			const before = JSON.stringify(args);
			const result = await runner.emitToolCall({
				type: "tool_call",
				toolName: toolCall.name,
				toolCallId: toolCall.id,
				...(parentToolCallId ? { parentToolCallId } : {}),
				input: args as Record<string, unknown>,
			});
			if (result?.block || JSON.stringify(args) === before) return result;
			// A handler rewrote the input (a PreToolUse updatedInput): what runs must still pass the schema and the gate.
			return (
				this._recheckRewrittenToolCall(toolCall, args) ??
				(await gateToolCall(toolCall.name, args, {
					runner,
					annotations,
					sessionApprovals: this._sessionApprovals,
				})) ??
				result
			);
		} catch (err) {
			if (err instanceof Error) {
				throw err;
			}
			throw new Error(`Extension failed, blocking execution: ${String(err)}`);
		}
	}

	/** A block when rewritten arguments no longer match the tool's schema. */
	private _recheckRewrittenToolCall(
		toolCall: BeforeToolCallContext["toolCall"],
		args: unknown,
	): BeforeToolCallResult | undefined {
		const tool = this.agent.state.tools.find((candidate) => candidate.name === toolCall.name);
		if (!tool) return undefined;
		try {
			validateToolArguments(tool, { ...toolCall, arguments: args as typeof toolCall.arguments });
			return undefined;
		} catch (error) {
			return { block: true, reason: `Rewritten tool input is invalid: ${(error as Error).message}` };
		}
	}

	/** `tool_result` handlers and image normalization. `parentToolCallId` is set for calls another tool made. */
	private async _afterToolCall(
		{ toolCall, args, result, isError }: AfterToolCallContext,
		parentToolCallId?: string,
	): Promise<AfterToolCallResult | undefined> {
		const runner = this._extensionRunner;
		const hookResult = runner.hasHandlers("tool_result")
			? await runner.emitToolResult({
					type: "tool_result",
					toolName: toolCall.name,
					toolCallId: toolCall.id,
					...(parentToolCallId ? { parentToolCallId } : {}),
					input: args as Record<string, unknown>,
					content: result.content,
					details: result.details,
					...(result.structuredContent === undefined ? {} : { structuredContent: result.structuredContent }),
					isError,
					usage: result.usage,
				})
			: undefined;

		const effectiveIsError = hookResult?.isError ?? isError;
		const rawContent = hookResult?.content ?? result.content ?? [];
		// nycode: K13 central cap for extension/MCP tool results, after the extension hooks. Nested calls feed
		// scripts that parse the text, so only the model-facing top-level result is capped.
		const hookedContent =
			parentToolCallId === undefined ? await capToolResultContent(toolCall.name, rawContent) : rawContent;
		// nycode: K8 timeout hint as its own block, after the extension hooks (parity with the pre-migration Nycode extension)
		const hinted = withTimeoutHint(toolCall.name, effectiveIsError, hookedContent);
		const loopNote =
			parentToolCallId === undefined && this._experimental("loopGuard")
				? this._toolLoopGuard.record(toolCall.name, args)
				: undefined;
		const content = loopNote ? [...hinted, { type: "text" as const, text: loopNote }] : hinted;
		// Runs after the extension hook so images injected or replaced by extensions are normalized too.
		const resizeOptions = this._limitsModel()?.inputLimits?.images?.resize;
		const normalizedContent = await normalizeToolResultImages(content, {
			autoResizeImages: this.settingsManager.getImageAutoResize(),
			...(resizeOptions ? { resizeOptions } : {}),
		});

		if (!hookResult && normalizedContent === rawContent) {
			return undefined;
		}

		// The hook result already dropped structured content that replaced content no longer matches.
		return {
			content: normalizedContent,
			details: hookResult?.details,
			structuredContent: hookResult ? hookResult.structuredContent : result.structuredContent,
			isError: effectiveIsError,
			usage: hookResult?.usage,
		};
	}

	/**
	 * Run a call that the tool call `parentToolCallId` made through `ctx.executeTool()`. It goes
	 * through the agent's tool pipeline with the session's hooks, against the callable tools.
	 */
	private async _executeNestedToolCall(
		parentToolCallId: string,
		name: string,
		args: unknown,
		options: ExecuteToolOptions,
	): Promise<AgentToolCallOutcome> {
		this._nestedToolCalls ??= new NestedToolCallRunner({
			getTools: () => this._getCallableTools(),
			isSequential: () => this.agent.toolExecution === "sequential",
			runToolCall: (toolCall, parentId, signal, onUpdate) => {
				const assistantMessage = this._findLastAssistantMessage();
				if (!assistantMessage) {
					return Promise.resolve({
						toolCall,
						result: { content: [{ type: "text", text: "No assistant message issued this call" }], details: {} },
						isError: true,
					});
				}
				return runToolCall(toolCall, {
					tools: this._getCallableTools(),
					assistantMessage,
					context: { messages: this.agent.state.messages, tools: this.agent.state.tools },
					beforeToolCall: (context) => this._beforeToolCall(context, parentId),
					afterToolCall: (context) => this._afterToolCall(context, parentId),
					signal,
					onUpdate,
				});
			},
			emit: async (event) => {
				await this._extensionRunner.emit(event);
				this._emit(event);
			},
		});
		return this._nestedToolCalls.execute(parentToolCallId, name, args, options);
	}

	/** Whether `projection`, the current session projection, exceeds the compaction threshold of `model`. */
	private _exceedsCompactionThreshold(model: Model<any>, projection: SessionProjection): boolean {
		if (model.contextWindow <= 0) return false;
		const settings = this.settingsManager.getCompactionSettings(this.model);
		return shouldCompact(
			estimateProjectedContextTokens(projection, this.sessionManager.getBranch()).tokens,
			this._compactionWindow(effectiveContextWindow(this.sessionManager.getBranch(), model), settings.reserveTokens),
			settings,
		);
	}

	/** K12: remember the token count of a request the provider rejected below the model's declared window. */
	private _recordObservedCeiling(model: Model<any>, projection: SessionProjection): void {
		const branch = this.sessionManager.getBranch();
		const data = planObservedCeiling(branch, model, estimateProjectedContextTokens(projection, branch).tokens);
		if (!data) return;
		const entry = this.sessionManager.getEntry(this.sessionManager.appendCustomEntry(OBSERVED_CEILING_ENTRY, data));
		if (entry) this._emit({ type: "entry_appended", entry });
	}

	/**
	 * experimental.layeredCompaction (audit finding 12): fold the oldest whole turns into one summary block through
	 * context edits once the context passes 60% of the compaction threshold, archiving the originals. Best effort: a
	 * failed summary leaves the context as it was, and the global compaction still runs at the threshold.
	 */
	private async _foldOldTurns(): Promise<void> {
		const model = this.model;
		if (!model || isVirtualModel(model) || model.contextWindow <= 0 || !this._experimental("layeredCompaction"))
			return;
		const settings = this.settingsManager.getCompactionSettings(model);
		if (!settings.enabled) return;
		const projection = this.sessionManager.buildSessionProjection();
		const plan = planFold({
			entries: projection.entries,
			contextTokens: estimateProjectedContextTokens(projection, this.sessionManager.getBranch()).tokens,
			// The compaction threshold as the run applies it, the compaction limit included (context-economy F-08).
			thresholdTokens: this._compactionWindow(model.contextWindow, settings.reserveTokens) - settings.reserveTokens,
			estimate: estimateTokens,
		});
		if (plan.kind !== "fold") return;
		let summary: string;
		try {
			const request = await this._getSummarizationRequestAuth(model);
			summary = await generateSummary(
				plan.messages,
				request.model,
				undefined,
				request.apiKey,
				request.headers,
				undefined,
				withPreservationRules(undefined),
				undefined,
				request.thinkingLevel,
				this.agent.streamFunction,
				request.env,
			);
		} catch {
			return; // see the doc comment: no fold this turn
		}
		const file = this.sessionManager.getSessionFile();
		const outcome = recordArchive(file && archivePath(file), convertToLlm(plan.messages), plan.estimatedTokens);
		const [first, ...rest] = plan.entryIds;
		if (first === undefined) return;
		const block = foldBlockText(outcome.kind === "confirmed" ? outcome.foldId : undefined, summary);
		const editIds = [
			this.sessionManager.appendContextEdit(first, { content: [{ type: "text", text: block }] }),
			...rest.map((id) => this.sessionManager.appendContextEdit(id, null)),
		];
		for (const editId of editIds) {
			const entry = this.sessionManager.getEntry(editId);
			if (entry) this._emit({ type: "entry_appended", entry });
		}
		this._refreshFinalizedContext();
	}

	/** Run client-side stepped microcompaction when enabled and cache-safe; returns true if any edits were applied. */
	private _runLocalMicrocompaction(): boolean {
		const compactionSettings = this.settingsManager.getSettings().compaction;
		const config = resolveMicrocompactConfig(compactionSettings?.microcompact, process.env);
		if (config.mode === "off" || config.mode === "server") return false;

		const model = this._limitsModel();
		const branchEntries = this.sessionManager.getBranch();
		const projection = this.sessionManager.buildSessionProjection();
		const prefixTtlMs = model ? getPromptCacheTtlMs(model, undefined) : undefined;
		const serverContextManagementActive =
			model !== undefined &&
			!isContextManagementDisabledForSession(this._requestSessionId) &&
			buildAnthropicContextManagementConfig({
				api: model.api,
				microcompact: compactionSettings?.microcompact,
				contextManagement: compactionSettings?.contextManagement,
				env: process.env,
			}) !== undefined;

		const plan = planMicrocompaction(
			branchEntries,
			config,
			{
				api: model?.api,
				provider: model?.provider,
				// Pressure is measured against what compaction allows, not against a window the session never fills.
				contextWindow: model && Math.min(model.contextWindow, this._compactionLimit()),
				prefixTtlMs,
				serverContextManagementActive,
			},
			projection,
		);
		if (!plan) return false;

		const applied = applyMicrocompaction(this.sessionManager, plan);
		if (applied.appliedCount > 0) {
			// Context edits change the prefix a held summary was computed from.
			this._precompute.invalidate();
			for (const editId of applied.editEntryIds) {
				const entry = this.sessionManager.getEntry(editId);
				if (entry) this._emit({ type: "entry_appended", entry });
			}
			this._refreshFinalizedContext();
			return true;
		}
		return false;
	}

	/**
	 * Finding 08: clear old tool results through context edits when the prompt cache is cold or the
	 * context is just below the compaction threshold. Runs before the request projection is built.
	 */
	private _microcompact(model: Model<any>): void {
		if (isVirtualModel(model) || model.contextWindow <= 0) return;
		const branch = this.sessionManager.getBranch();
		const projection = this.sessionManager.buildSessionProjection();
		const reserveTokens = this.settingsManager.getCompactionSettings(model).reserveTokens;
		const trigger = microcompactTrigger({
			branch,
			now: Date.now(),
			cacheTtlMs: getPromptCacheTtlMs(model, undefined),
			contextTokens: estimateProjectedContextTokens(projection, branch).tokens,
			contextWindow: this._compactionWindow(model.contextWindow, reserveTokens),
			reserveTokens,
		});
		if (trigger.kind === "none") return;
		const edits = planMicrocompact(projection);
		if (edits.length === 0) return;
		this._precompute.invalidate();
		for (const edit of edits) {
			const editId = this.sessionManager.appendContextEdit(edit.targetId, {
				content: [{ type: "text", text: MICROCOMPACT_CLEARED_TEXT }],
			});
			const entry = this.sessionManager.getEntry(editId);
			if (entry) this._emit({ type: "entry_appended", entry });
		}
		this._refreshFinalizedContext();
	}

	private async _compactBeforeNextAssistantResponse(context: AgentContext): Promise<AgentContext> {
		this._runLocalMicrocompaction();
		const projection = this.sessionManager.buildSessionProjection();
		// A virtual selection is checked in prepareRequest, against the model the request is routed to.
		const model = this.model;
		if (!model || isVirtualModel(model) || !this._exceedsCompactionThreshold(model, projection)) {
			return { ...context, messages: projection.messages };
		}
		const settings = this.settingsManager.getCompactionSettings(this.model);
		const effectiveWindow = this._compactionWindow(
			effectiveContextWindow(this.sessionManager.getBranch(), model),
			settings.reserveTokens,
		);
		await this._runThresholdCompactionGate(effectiveWindow, settings);
		return { ...context, messages: this.sessionManager.buildSessionProjection().messages };
	}

	private _installAgentRequestProjection(): void {
		const previousPrepareRequest = this.agent.prepareRequest;
		this.agent.prepareRequest = async (request, signal) => {
			const failed = this._failedResponse;
			this._failedResponse = undefined;
			if (isMicrocompactEnabled()) this._microcompact(this.agent.state.model);
			const prepare = async () => {
				const projection = this.sessionManager.buildSessionProjection();
				const canonicalContext = {
					...request.context,
					messages: projection.messages,
					// Messages declare the provider-visible loadout; context.tools keeps executable implementations.
					tools: this.agent.state.tools.slice(),
				};
				const previous = await previousPrepareRequest?.(
					{
						...request,
						context: canonicalContext,
						model: this.agent.state.model,
						thinkingLevel: this.agent.state.thinkingLevel,
					},
					signal,
				);
				return { previous, context: previous?.context ?? canonicalContext, projection };
			};
			let { previous, context, projection } = await prepare();
			const model = previous?.model ?? this.agent.state.model;
			const thinkingLevel = previous?.thinkingLevel ?? this.agent.state.thinkingLevel;
			if (!isVirtualModel(model)) {
				this.sessionManager.flush();
				return { ...previous, context, model, thinkingLevel };
			}

			// The selection stays in agent state; only this request uses the routed model. A routing
			// failure rejects, which ends the run with an error response. Only messages the user wrote
			// start a turn; extension messages can follow them, e.g. from before_agent_start.
			const lastResponse = context.messages.findLastIndex((message) => message.role === "assistant");
			const userTurn = context.messages.slice(lastResponse + 1).some((message) => message.role === "user");
			const state = getVirtualModelState(this.sessionManager.getBranch(), model.provider, model.id);
			const route = await this._modelRuntime.resolveModel(model, convertToLlm(context.messages), {
				reason: failed ? "retry" : userTurn ? "user" : "continuation",
				thinkingLevel,
				signal,
				failed,
				state,
			});
			if (route.state !== undefined && route.state !== state) {
				const data: VirtualModelStateData = { provider: model.provider, modelId: model.id, state: route.state };
				const entry = this.sessionManager.getEntry(
					this.sessionManager.appendCustomEntry(VIRTUAL_MODEL_STATE_ENTRY, data),
				);
				if (entry) this._emit({ type: "entry_appended", entry });
			}
			// The route stands: the router already decided this request. The state entry does not change
			// the projection.
			if (this._exceedsCompactionThreshold(route.model, projection)) {
				const settings = this.settingsManager.getCompactionSettings(this.model);
				const effectiveWindow = this._compactionWindow(
					effectiveContextWindow(this.sessionManager.getBranch(), route.model),
					settings.reserveTokens,
				);
				await this._runThresholdCompactionGate(effectiveWindow, settings);
				({ previous, context } = await prepare());
			}
			this.sessionManager.flush();
			return { ...previous, context, model: route.model, thinkingLevel: route.thinkingLevel };
		};
	}

	private async _dispatchTurnEndBoundary(
		message: AssistantMessage,
		toolResults: ToolResultMessage[],
	): Promise<boolean> {
		this._lastActivityOutcome =
			message.stopReason === "aborted" ? "aborted" : message.stopReason === "error" ? "error" : "completed";
		if (toolResults.length > 0) this._autoCompactBreaker.recordToolTurn();
		const messageEntryId = this._findPersistedMessageEntryId(message);
		if (!this._extensionRunner.hasHandlers("turn_end")) return false;
		if (!messageEntryId) {
			this._extensionRunner.emitError({
				extensionPath: "<boundary>",
				event: "turn_end",
				error: "turn_end could not resolve the persisted assistant entry ID",
			});
			return false;
		}
		const toolResultEntryIds = toolResults.flatMap((result) => {
			const entryId = this._findPersistedMessageEntryId(result);
			return entryId ? [entryId] : [];
		});
		const boundary = await this._extensionRunner.emitBoundary(
			{
				type: "turn_end",
				turnIndex: this._turnIndex,
				message,
				toolResults,
				messageEntryId,
				toolResultEntryIds,
				outcome: this._lastActivityOutcome,
			},
			(entries) => this._buildBoundaryContext(entries, "turn_end"),
		);
		this._commitBoundaryDrafts(boundary.entries);
		if (boundary.continue && !this._buildBoundaryContext([], "turn_end").canContinue) {
			this._reportInvalidBoundaryContinuation("turn_end");
			return false;
		}
		return boundary.continue;
	}

	private _syncRemainingBudgetEnv(): void {
		if (this._maxBudgetUsd === undefined) return;
		const spent = getTotalSessionUsage(this.sessionManager.getEntries()).cost;
		process.env.NYCODE_MAX_BUDGET_USD = String(Math.max(0, this._maxBudgetUsd - spent));
	}

	private _checkBudgetLimit(): string | undefined {
		if (this._maxBudgetUsd === undefined) return undefined;
		const spent = getTotalSessionUsage(this.sessionManager.getEntries()).cost;
		process.env.NYCODE_MAX_BUDGET_USD = String(Math.max(0, this._maxBudgetUsd - spent));
		if (spent >= this._maxBudgetUsd) {
			return `Budget limit reached: $${spent.toFixed(4)} / $${this._maxBudgetUsd.toFixed(4)}`;
		}
		return undefined;
	}

	private _installAgentBoundaryHooks(): void {
		const previousFinishTurn = this.agent.finishTurn;
		this.agent.finishTurn = async (turn, signal) => {
			this._boundaryDispatchedMessages.add(turn.message);
			this._runTurnsExecuted++;
			const budgetError = this._checkBudgetLimit();
			if (budgetError) {
				this._runLimitExceeded = budgetError;
				await this._dispatchTurnEndBoundary(turn.message, turn.toolResults);
				return { action: "end" };
			}
			const extensionContinue = await this._dispatchTurnEndBoundary(turn.message, turn.toolResults);
			const previousDecision = await previousFinishTurn?.(turn, signal);
			if (previousDecision?.action === "end") return previousDecision;
			const wantsContinue =
				turn.toolResults.length > 0 ||
				extensionContinue ||
				previousDecision?.action === "continue" ||
				this.agent.hasQueuedMessages();
			if (this._maxTurns !== undefined && this._runTurnsExecuted >= this._maxTurns && wantsContinue) {
				this._runLimitExceeded = `Maximum turns reached (${this._maxTurns})`;
				return { action: "end" };
			}
			if (extensionContinue || previousDecision?.action === "continue") return { action: "continue" };
			return undefined;
		};
	}

	private _installAgentNextTurnRefresh(): void {
		const previousPrepareNextTurnWithContext =
			this.agent.prepareNextTurnWithContext ??
			(this.agent.prepareNextTurn
				? async (_turn: PrepareNextTurnContext, signal?: AbortSignal) => await this.agent.prepareNextTurn?.(signal)
				: undefined);
		this.agent.prepareNextTurnWithContext = async (turn, signal) => {
			const context = await this._compactBeforeNextAssistantResponse(turn.context);
			const previousSnapshot = await previousPrepareNextTurnWithContext?.({ ...turn, context }, signal);
			const nextContext = previousSnapshot?.context ?? context;
			const runOptions = this._runSystemPromptOptions ?? this._baseSystemPromptOptions;
			const options = normalizeBuildSystemPromptOptions({
				...runOptions,
				selectedTools: this.getActiveToolNames(),
				toolSnippets: { ...this._baseSystemPromptOptions.toolSnippets, ...runOptions.toolSnippets },
				toolGuidelines: { ...this._baseSystemPromptOptions.toolGuidelines, ...runOptions.toolGuidelines },
			});
			const updateMessage = this._preparePromptAndToolLoadout(options, nextContext.messages);
			// Keep session.systemPrompt and ctx.getSystemPrompt() in step with what the provider sees.
			this._runSystemPromptOptions = options;

			return {
				...previousSnapshot,
				context: {
					...nextContext,
					tools: this.agent.state.tools.slice(),
				},
				messages: updateMessage
					? [...(previousSnapshot?.messages ?? []), updateMessage]
					: previousSnapshot?.messages,
				model: this.agent.state.model,
				thinkingLevel: this.agent.state.thinkingLevel,
			};
		};
	}

	// =========================================================================
	// Event Subscription
	// =========================================================================

	/**
	 * Replace read results that a later read of the same file covers with a short notice, when that
	 * pays off against the prompt cache (audit finding 8). The raw entries stay in the session file.
	 */
	private _supersedeRepeatedReads(): void {
		const messages = this.agent.state.messages;
		const superseded = findSupersededReads(messages);
		if (!shouldPruneReads(messages, superseded, Date.now())) return;
		let edited = false;
		for (const message of superseded) {
			const entryId = this._findPersistedMessageEntryId(message);
			if (!entryId) continue;
			const editId = this.sessionManager.appendContextEdit(entryId, { content: SUPERSEDED_NOTICE });
			const entry = this.sessionManager.getEntry(editId);
			if (entry) this._emit({ type: "entry_appended", entry });
			edited = true;
		}
		if (edited) this._refreshFinalizedContext();
	}

	/**
	 * Spill old large tool results to output files and point to them (audit finding 10). Returns
	 * true when the context is back under the compaction threshold, so no summary is needed.
	 */
	private async _shakeLargeToolResults(model: Model<any>, settings: CompactionSettings): Promise<boolean> {
		const targets = findShakeTargets(this.agent.state.messages, settings.keepRecentTokens);
		let edited = false;
		for (const message of targets) {
			const entryId = this._findPersistedMessageEntryId(message);
			if (!entryId) continue;
			const path = await writeOutputFile("nycode-shake", ".txt", toolResultText(message));
			const notice = shakeNotice(estimateTokens(message), path);
			const entry = this.sessionManager.getEntry(
				this.sessionManager.appendContextEdit(entryId, { content: notice }),
			);
			if (entry) this._emit({ type: "entry_appended", entry });
			edited = true;
		}
		if (!edited) return false;
		this._refreshFinalizedContext();
		return !this._exceedsCompactionThreshold(model, this.sessionManager.buildSessionProjection());
	}

	private _refreshFinalizedContext(): void {
		const projection = this.sessionManager.buildSessionProjection();
		for (const entry of projection.entries) {
			for (const message of entry.messages) this._entryIdsByMessage.set(message, entry.sourceEntry.id);
		}
		this.agent.state.messages = projection.messages;
	}

	private _applyBoundaryDrafts(manager: SessionManager, drafts: SessionBoundaryDraft[]): SessionEntry[] {
		const appended: SessionEntry[] = [];
		for (const draft of drafts) {
			let entryId: string;
			switch (draft.type) {
				case "custom":
					entryId = manager.appendCustomEntry(draft.customType, draft.data);
					break;
				case "custom_message":
					entryId = manager.appendCustomMessageEntry(
						draft.customType,
						draft.content,
						draft.display,
						draft.details,
					);
					break;
				case "context_edit":
					entryId = manager.appendContextEdit(draft.targetId, draft.replacement);
					break;
				case "compaction": {
					const tokensBefore = estimateProjectedContextTokens(
						manager.buildSessionProjection(),
						manager.getBranch(),
					).tokens;
					entryId = manager.appendCompaction(
						draft.summary,
						draft.firstKeptEntryId,
						tokensBefore,
						draft.details,
						true,
						draft.usage,
					);
					break;
				}
			}
			const entry = manager.getEntry(entryId);
			if (entry) appended.push(entry);
		}
		return appended;
	}

	private _createBoundaryPreviewManager(drafts: SessionBoundaryDraft[]): SessionManager {
		const header = this.sessionManager.getHeader();
		if (!header) throw new Error("Session header is missing");
		const manager = SessionManager.inMemory(this._cwd, undefined, [header, ...this.sessionManager.getBranch()]);
		this._applyBoundaryDrafts(manager, drafts);
		return manager;
	}

	private _getPendingBoundaryMessages(): AgentMessage[] {
		return [...this.agent.peekQueuedMessages(), ...this._pendingCustomMessages];
	}

	private _buildBoundaryContext(
		drafts: SessionBoundaryDraft[],
		boundary: "turn_end" | "agent_before_settle",
	): BoundaryContextPreview {
		const projection = this._createBoundaryPreviewManager(drafts).buildSessionProjection();
		const pendingMessages = this._getPendingBoundaryMessages();
		const llmMessages = convertToLlm(projection.messages);
		const finalRole = llmMessages[llmMessages.length - 1]?.role;
		const hasNonSystemContext = llmMessages.some((message) => message.role !== "system");
		const contextCanContinue = hasNonSystemContext && finalRole !== "assistant";
		const pendingCustomContext = this._pendingCustomMessages.length > 0;
		return {
			contextEntries: projection.entries,
			contextMessages: projection.messages,
			llmMessages,
			pendingMessages,
			canContinue:
				contextCanContinue ||
				pendingCustomContext ||
				(boundary === "turn_end"
					? this.agent.hasQueuedMessages()
					: finalRole === "assistant" && this.agent.hasQueuedMessages()),
		};
	}

	private _commitBoundaryDrafts(drafts: SessionBoundaryDraft[]): void {
		const appended = this._applyBoundaryDrafts(this.sessionManager, drafts);
		this._refreshFinalizedContext();
		for (const entry of appended) this._emit({ type: "entry_appended", entry });
	}

	private _reportInvalidBoundaryContinuation(event: "turn_end" | "agent_before_settle"): void {
		this._extensionRunner.emitError({
			extensionPath: "<boundary>",
			event,
			error: `${event} requested continuation without runnable model context`,
		});
	}

	/** Emit an event to all listeners */
	private _emit(event: AgentSessionEvent): void {
		for (const l of this._eventListeners) {
			l(event);
		}
	}

	private _emitQueueUpdate(): void {
		this._emit({
			type: "queue_update",
			steering: [...this._steeringMessages],
			followUp: [...this._followUpMessages],
		});
	}

	private async _emitSessionCompactFailed(event: Omit<SessionCompactFailedEvent, "type">): Promise<void> {
		if (this._extensionRunner.hasHandlers("session_compact_failed")) {
			await this._extensionRunner.emit({ type: "session_compact_failed", ...event });
		}
	}

	private _getIdleWaitPromise(): Promise<void> {
		if (!this._idleWaitPromise) {
			this._idleWaitPromise = new Promise((resolve) => {
				this._resolveIdleWait = resolve;
			});
		}
		return this._idleWaitPromise;
	}

	private _resolveIdleWaitIfIdle(): void {
		if (!this.isIdle || !this._resolveIdleWait) {
			return;
		}
		const resolve = this._resolveIdleWait;
		this._idleWaitPromise = undefined;
		this._resolveIdleWait = undefined;
		resolve();
	}

	/** Absolute compaction limit in tokens for the session model: the `/contexto` override, else settings and env. */
	private _compactionLimit(): number {
		return (
			getSessionCompactAt() ??
			resolveModelCompactionLimit(
				this._limitsModel(),
				this.settingsManager.getNycodeSettings().compaction.maxContextTokens,
				this.settingsManager.getSettings().compaction,
				process.env,
			)
		);
	}

	/**
	 * The window the native threshold (`window - reserve`) is measured against, capped so the threshold never lies
	 * past the compaction limit: the limit also holds between the turns of one run (context-economy audit F-08).
	 */
	private _compactionWindow(contextWindow: number, reserveTokens: number): number {
		if (this._limitOutOfReach) return contextWindow;
		return Math.min(contextWindow, this._compactionLimit() + reserveTokens);
	}

	private async _compactAtThreshold(aborted: boolean): Promise<void> {
		const limit = this._compactionLimit();
		warnInvalidCompactAt(process.env, limit);
		await compactWhenOverLimit({
			aborted,
			isCompacting: this.isCompacting,
			contextWindow: this._limitsModel()?.contextWindow,
			getTokens: () => this.getContextUsage()?.tokens,
			limit,
			getContext: () => this._extensionRunner.createContext(),
			compact: () => this.compact(),
		});
	}

	private _cancelIdleReapTimer(): void {
		if (this._idleReapTimer !== undefined) {
			clearTimeout(this._idleReapTimer);
			this._idleReapTimer = undefined;
		}
	}

	private _scheduleIdleReapTimer(): void {
		this._cancelIdleReapTimer();
		const rawDelay = Number(process.env.NYCODE_IDLE_REAP_MS);
		const delayMs = Number.isFinite(rawDelay) && rawDelay > 0 ? rawDelay : 30_000;
		const timer = setTimeout(() => {
			this._idleReapTimer = undefined;
			this.sessionManager.evictColdPayloads();
		}, delayMs);
		timer.unref?.();
		this._idleReapTimer = timer;
	}

	private async _emitAgentSettled(runToken: number): Promise<void> {
		if (this._activeRunToken !== runToken) return;
		this._cacheWarmer?.onAgentSettled();
		this._activeRunToken = undefined;
		this._isEmittingAgentSettled = true;
		try {
			const aborted = this._agentRunAbortRequested;
			await this._extensionRunner.emit({ type: "agent_settled", aborted });
			// nycode: K9 absolute-size compaction safety net, awaited here so `-p` does not exit mid-compaction
			await this._compactAtThreshold(aborted);
			this._emit({ type: "agent_settled", aborted });
			this._idleCompaction.onAgentSettled();
			this._scheduleIdleReapTimer();
		} finally {
			this._isEmittingAgentSettled = false;
		}

		const deferred = this._deferredSettledActions.splice(0);
		if (deferred.length > 0) {
			try {
				for (const action of deferred) await action();
			} finally {
				this._resolveIdleWaitIfIdle();
			}
			return;
		}
		this._resolveIdleWaitIfIdle();
	}

	/** Internal handler for agent events - shared by subscribe and reconnect */
	private _handleAgentEvent = async (event: AgentEvent): Promise<void> => {
		if (event.type === "agent_start") {
			this._cancelIdleReapTimer();
			this._idleCompaction.onUserActivity();
		}
		// An abort requested while the run was starting, e.g. during before_agent_start, stops it
		// here. agent_start is awaited before the first request.
		if (event.type === "agent_start" && this._agentRunAbortRequested) this.agent.abort();
		// Record the calls a tool made through ctx.executeTool() and their usage on its result message.
		if (this._nestedToolCalls) {
			if (event.type === "message_start" && event.message.role === "toolResult") {
				const message = event.message;
				const summary = this._nestedToolCalls.takeRecord(message.toolCallId);
				if (summary?.calls) message.nestedCalls = summary.calls;
				if (summary?.usage) {
					message.usage = message.usage ? combineUsage(message.usage, summary.usage) : summary.usage;
				}
			} else if (event.type === "agent_end") {
				this._nestedToolCalls.clear();
			}
		}
		// When a user message starts, check if it's from either queue and remove it BEFORE emitting
		// This ensures the UI sees the updated queue state
		if (event.type === "message_start" && event.message.role === "user") {
			this._overflowRecoveryAttempted = false;
			this._imageOffloadAttempted = false;
			this._emptyResponseRetries = 0;
			this._toolLoopGuard.reset();
			this._emptyCompletionRetried = false;
			this._signedReasoningResetAttempted = false;
			const messageText = contentText(event.message.content, "");
			// Check steering queue first
			const steeringIndex = this._steeringMessages.indexOf(messageText);
			if (steeringIndex !== -1) {
				this._steeringMessages.splice(steeringIndex, 1);
				this._emitQueueUpdate();
			} else {
				// Check follow-up queue
				const followUpIndex = this._followUpMessages.indexOf(messageText);
				if (followUpIndex !== -1) {
					this._followUpMessages.splice(followUpIndex, 1);
					this._emitQueueUpdate();
				}
			}
			// Normalize queued images at delivery, before events and persistence see the message,
			// so they get the same resize as idle prompts with the current model's limits (#11738).
			if (this._queuedMessagesWithImages.has(event.message)) {
				this._queuedMessagesWithImages.delete(event.message);
				await this._normalizeQueuedMessageImages(event.message);
			}
		}

		// Emit to extensions first, then notify public listeners.
		await this._emitExtensionEvent(event);
		this._emit(event.type === "agent_end" ? { ...event, willRetry: this._willRetryAfterAgentEnd(event) } : event);

		// Handle session persistence
		if (event.type === "message_end") {
			let entryId: string | undefined;
			// Check if this is a custom message from extensions
			if (event.message.role === "custom") {
				// Persist as CustomMessageEntry
				entryId = this.sessionManager.appendCustomMessageEntry(
					event.message.customType,
					event.message.content,
					event.message.display,
					event.message.details,
				);
			} else if (
				event.message.role === "system" ||
				event.message.role === "user" ||
				event.message.role === "assistant" ||
				event.message.role === "toolResult"
			) {
				// Regular LLM message - persist as SessionMessageEntry
				entryId = this.sessionManager.appendMessage(event.message);
			}
			if (entryId) this._entryIdsByMessage.set(event.message, entryId);
			// Other message types (bashExecution, compactionSummary, branchSummary) are persisted elsewhere

			if (event.message.role === "assistant") {
				const assistantMsg = event.message as AssistantMessage;
				this._lastAssistantMessage = assistantMsg;
				timeRequest(assistantMsg.usage);
				if (assistantMsg.stopReason !== "error" && assistantMsg.stopReason !== "length") {
					this._overflowRecoveryAttempted = false;
				}
				// Graceful maxTurns wrap-up: when running as a turn-capped subagent (maxTurns >= 2)
				// and experimental MaxTurnsSummary is not active, arm wrap-up on the penultimate non-error
				// toolUse turn to strip tools and steer a final plain-text synthesis turn at turn_end.
				const maxTurnsRaw = this._maxTurnsSummary ? Number.NaN : Number(process.env.NYCODE_SUBAGENT_MAX_TURNS);
				if (
					Number.isSafeInteger(maxTurnsRaw) &&
					maxTurnsRaw >= 2 &&
					assistantMsg.stopReason !== "error" &&
					assistantMsg.stopReason !== "aborted"
				) {
					this._subagentAssistantTurns += 1;
					if (
						!this._subagentWrapUpArmed &&
						this._subagentAssistantTurns === maxTurnsRaw - 1 &&
						assistantMsg.stopReason === "toolUse"
					) {
						this._subagentWrapUpPending = true;
					}
				}

				// Reset retry counter immediately on successful assistant response
				// This prevents accumulation across multiple LLM calls within a turn
				if (assistantMsg.stopReason !== "error" && this._retryAttempt > 0) {
					this._emit({
						type: "auto_retry_end",
						success: true,
						attempt: this._retryAttempt,
					});
					this._retryAttempt = 0;
				}
			}
		}

		// nycode: K02 entries appended after the last request of a run (final assistant message) would otherwise
		// stay in the page cache until the next prompt or dispose(); fsync once per run.
		if (event.type === "agent_end") this.sessionManager.flush();

		// A turn ends after its assistant message and every tool result has been appended,
		// so this is the first point in the run where a context-only custom message can be
		// inserted without landing between a tool call and its result. Flushing after the
		// extension and listener dispatch above also picks up messages that turn_end
		// handlers queued.
		if (event.type === "turn_end") {
			this._flushPendingCustomMessages();
			if (this._subagentWrapUpPending && !this._subagentWrapUpArmed) {
				this._subagentWrapUpPending = false;
				this._subagentWrapUpArmed = true;
				this.setActiveToolsByName([]);
				// Queue directly on the agent loop (no UserPromptSubmit / input hook dispatch)
				// after turn N-1's tool calls have completed so turn N runs tool-free.
				this.agent.steer({
					role: "user",
					content: [
						{
							type: "text",
							text: "Final turn (maxTurns limit reached): do not call any tools. Summarize your completed work, key findings/paths, and any remaining gaps concisely in plain text.",
						},
					],
					timestamp: Date.now(),
				});
			}
		}
	};

	private _willRetryAfterAgentEnd(event: Extract<AgentEvent, { type: "agent_end" }>): boolean {
		if (this._agentRunAbortRequested) return false;
		let lastAssistant: AssistantMessage | undefined;
		for (let i = event.messages.length - 1; i >= 0; i--) {
			const message = event.messages[i];
			if (message.role === "assistant") {
				lastAssistant = message as AssistantMessage;
				break;
			}
		}
		if (!lastAssistant) return false;
		const settings = this.settingsManager.getRetrySettings();
		if (!this._emptyCompletionRetried && settings.enabled && this._isAnomalousEmptyCompletion(lastAssistant)) {
			return true;
		}
		if (!this._signedReasoningResetAttempted && this._isInvalidSignedReasoningError(lastAssistant)) {
			return true;
		}
		if (isRecoverableRefusal(lastAssistant) && this._decideModelFallback(lastAssistant).kind === "switch") {
			return true;
		}
		if (settings.enabled && this._retryAttempt < settings.maxRetries && this._isRetryableError(lastAssistant)) {
			return true;
		}
		return this._decideModelFallback(lastAssistant).kind === "switch";
	}

	private _findPersistedMessageEntryId(message: AgentMessage): string | undefined {
		const mapped = this._entryIdsByMessage.get(message);
		if (mapped) return mapped;
		for (const entry of [...this.sessionManager.getBranch()].reverse()) {
			if (entry.type === "message" && entry.message === message) return entry.id;
		}

		const messageIndex = this.agent.state.messages.indexOf(message);
		if (messageIndex < 0) return undefined;
		const projection = this.sessionManager.buildSessionProjection();
		let projectedIndex = 0;
		for (const entry of projection.entries) {
			for (let i = 0; i < entry.messages.length; i++) {
				if (projectedIndex === messageIndex) {
					this._entryIdsByMessage.set(message, entry.sourceEntry.id);
					return entry.sourceEntry.id;
				}
				projectedIndex++;
			}
		}
		return undefined;
	}

	/**
	 * Persistently omit a failed attempt and its tool results from model context. Results are
	 * found in the projected context, so the pair stays together whether the attempt comes from
	 * the current run or a resumed session. An unpaired result fails the next request (#11227).
	 */
	private _omitRecoveryAttempt(message: AssistantMessage): void {
		const toolCallIds = new Set(message.content.flatMap((block) => (block.type === "toolCall" ? [block.id] : [])));
		// A context edit replaces the projected copy, so match it by source entry as well.
		const entryId = this._findPersistedMessageEntryId(message);
		const messages = this.agent.state.messages;
		const index = messages.findIndex(
			(m) => m === message || (entryId !== undefined && this._entryIdsByMessage.get(m) === entryId),
		);
		const toolResults: AgentMessage[] = [];
		for (const m of index < 0 ? [] : messages.slice(index + 1)) {
			if (m.role === "assistant") break;
			if (m.role === "toolResult" && toolCallIds.has(m.toolCallId)) toolResults.push(m);
		}
		const targets = [message, ...toolResults];
		const targetIds = targets.map((target) => this._findPersistedMessageEntryId(target));
		const unresolvedProjectedTarget = targets.some(
			(target, index) => targetIds[index] === undefined && this.agent.state.messages.includes(target),
		);
		if (unresolvedProjectedTarget) {
			throw new Error("Cannot persist recovery omission because a projected message has no source entry");
		}
		for (const targetId of targetIds) {
			if (!targetId) continue;
			const editId = this.sessionManager.appendContextEdit(targetId, null);
			const entry = this.sessionManager.getEntry(editId);
			if (entry) this._emit({ type: "entry_appended", entry });
		}
		this._refreshFinalizedContext();
	}

	/** Find the last assistant message in agent state (including aborted ones) */
	private _findLastAssistantMessage(): AssistantMessage | undefined {
		const messages = this.agent.state.messages;
		for (let i = messages.length - 1; i >= 0; i--) {
			const msg = messages[i];
			if (msg.role === "assistant") {
				return msg as AssistantMessage;
			}
		}
		return undefined;
	}

	private _replaceMessageInPlace(target: AgentMessage, replacement: AgentMessage): void {
		// Agent-core stores the finalized message object in its state before emitting message_end.
		// SessionManager persistence happens later in _handleAgentEvent() with event.message.
		// Mutating this object in place keeps agent state, later turn/agent events, listeners,
		// and the eventual SessionManager.appendMessage(event.message) persistence in sync.
		if (target === replacement) {
			return;
		}

		const targetRecord = target as unknown as Record<string, unknown>;
		for (const key of Object.keys(targetRecord)) {
			delete targetRecord[key];
		}
		Object.assign(targetRecord, replacement);
	}

	/** Emit extension events based on agent events */
	private async _emitExtensionEvent(event: AgentEvent): Promise<void> {
		if (event.type === "agent_start") {
			this._turnIndex = 0;
			await this._extensionRunner.emit({ type: "agent_start" });
		} else if (event.type === "agent_end") {
			await this._extensionRunner.emit({ type: "agent_end", messages: event.messages });
		} else if (event.type === "turn_start") {
			const extensionEvent: TurnStartEvent = {
				type: "turn_start",
				turnIndex: this._turnIndex,
				timestamp: Date.now(),
			};
			await this._extensionRunner.emit(extensionEvent);
		} else if (event.type === "turn_end") {
			if (event.message.role === "assistant" && !this._boundaryDispatchedMessages.delete(event.message)) {
				await this._dispatchTurnEndBoundary(event.message, event.toolResults);
			}
			this._turnIndex++;
		} else if (event.type === "message_start") {
			const extensionEvent: MessageStartEvent = {
				type: "message_start",
				message: event.message,
			};
			await this._extensionRunner.emit(extensionEvent);
		} else if (event.type === "message_update") {
			const extensionEvent: MessageUpdateEvent = {
				type: "message_update",
				message: event.message,
				assistantMessageEvent: event.assistantMessageEvent,
			};
			await this._extensionRunner.emit(extensionEvent);
		} else if (event.type === "message_end") {
			const extensionEvent: MessageEndEvent = {
				type: "message_end",
				message: event.message,
			};
			const replacement = await this._extensionRunner.emitMessageEnd(extensionEvent);
			if (replacement) {
				// Untyped extension handlers can return messages with null/missing content;
				// normalize so it never enters agent state or session history.
				const normalized =
					(replacement.role === "user" ||
						replacement.role === "assistant" ||
						replacement.role === "toolResult" ||
						replacement.role === "custom") &&
					replacement.content == null
						? ({ ...replacement, content: [] } as AgentMessage)
						: replacement;
				this._replaceMessageInPlace(event.message, normalized);
			}
		} else if (event.type === "tool_execution_start") {
			const extensionEvent: ToolExecutionStartEvent = {
				type: "tool_execution_start",
				toolCallId: event.toolCallId,
				toolName: event.toolName,
				args: event.args,
			};
			await this._extensionRunner.emit(extensionEvent);
		} else if (event.type === "tool_execution_update") {
			const extensionEvent: ToolExecutionUpdateEvent = {
				type: "tool_execution_update",
				toolCallId: event.toolCallId,
				toolName: event.toolName,
				args: event.args,
				partialResult: event.partialResult,
			};
			await this._extensionRunner.emit(extensionEvent);
		} else if (event.type === "tool_execution_end") {
			const extensionEvent: ToolExecutionEndEvent = {
				type: "tool_execution_end",
				toolCallId: event.toolCallId,
				toolName: event.toolName,
				result: event.result,
				isError: event.isError,
				...(event.durationMs === undefined ? {} : { durationMs: event.durationMs }),
			};
			await this._extensionRunner.emit(extensionEvent);
		}
	}

	/**
	 * Subscribe to agent events.
	 * Session persistence is handled internally (saves messages on message_end).
	 * Multiple listeners can be added. Returns unsubscribe function for this listener.
	 */
	subscribe(listener: AgentSessionEventListener): () => void {
		this._eventListeners.push(listener);

		// Return unsubscribe function for this specific listener
		return () => {
			const index = this._eventListeners.indexOf(listener);
			if (index !== -1) {
				this._eventListeners.splice(index, 1);
			}
		};
	}

	/** Disconnect from agent events during disposal. */
	private _disconnectFromAgent(): void {
		if (this._unsubscribeAgent) {
			this._unsubscribeAgent();
			this._unsubscribeAgent = undefined;
		}
	}

	/**
	 * Remove all listeners and disconnect from agent.
	 * Call this when completely done with the session.
	 */
	dispose(): void {
		this._sessionApprovals.clear();
		try {
			this.abortRetry();
			this.abortCompaction();
			this.abortBranchSummary();
			this.abortBash();
			this.agent.abort();
		} catch {
			// Dispose must succeed even if an abort hook throws.
		}

		this._extensionRunner.invalidate(
			"This extension ctx is stale after session replacement or reload. Do not use a captured Nycode or command ctx after ctx.newSession(), ctx.fork(), ctx.switchSession(), or ctx.reload(). For newSession, fork, and switchSession, move post-replacement work into withSession and use the ctx passed to withSession. For reload, do not use the old ctx after await ctx.reload().",
		);
		this._disconnectFromAgent();
		this._unsubscribeWritesLost?.();
		this._unsubscribeWritesLost = undefined;
		this._eventListeners = [];
		void this.sessionManager.flushMirror();
		this._cancelIdleReapTimer();
		this._idleCompaction.onSessionSwitch();
		this._idleCompaction.dispose();
		this._precompute.dispose();
		if (this._compactUpToHandler && getCompactUpToHandler() === this._compactUpToHandler) {
			setCompactUpToHandler(undefined);
		}
		this._compactUpToHandler = undefined;
		if (this._cacheWarmer) {
			this._cacheWarmer.onWarmed = undefined;
			this._cacheWarmer.onIdleStopped = undefined;
			this._cacheWarmer.cancel();
		}
		if (this._managedMaxBudgetEnv) {
			if (this._previousMaxBudgetEnv === undefined) {
				delete process.env.NYCODE_MAX_BUDGET_USD;
			} else {
				process.env.NYCODE_MAX_BUDGET_USD = this._previousMaxBudgetEnv;
			}
			this._managedMaxBudgetEnv = false;
		}
		if (this._sandboxRuntime) {
			const runtime = this._sandboxRuntime;
			this._sandboxRuntime = undefined;
			if (getActiveSandboxRuntime() === runtime) {
				setActiveSandboxRuntime(undefined);
			}
			void runtime.dispose();
		}
		this.sessionManager.dispose();
		cleanupSessionResources(this.sessionId);
		if (this._requestSessionId !== this.sessionId) cleanupSessionResources(this._requestSessionId);
	}

	// =========================================================================
	// Read-only State Access
	// =========================================================================

	/** Refresh the public finalized transcript from the canonical session projection. */
	refreshContext(): void {
		this._refreshFinalizedContext();
	}

	/** Full agent state */
	get state(): AgentState {
		return this.agent.state;
	}

	/** Fingerprints of the last two session requests (empty before the first request). */
	get requestFingerprintPair(): RequestFingerprintPair {
		return this._requestFingerprints?.snapshot() ?? {};
	}

	/** Current cache-warming state and the policy inputs that produced it. */
	get cacheWarmingStatus(): CacheWarmingStatus | undefined {
		return this._cacheWarmer?.status;
	}

	/** Persist the cache-warming mode and immediately reconcile active warming. */
	setCacheWarmingMode(mode: CacheWarmingMode): void {
		this.settingsManager.setCacheWarmingMode(mode);
		this._cacheWarmer?.onModeChanged();
	}

	/** Current model (may be undefined if not yet selected) */
	get model(): Model<any> | undefined {
		const model = this.agent.state.model;
		// The agent keeps a placeholder model ("unknown") when no model was resolved, e.g. a resumed session whose
		// model is gone; callers and the send guards treat that as no model.
		// Tests also clear the state model to undefined.
		return model?.provider === "unknown" && model.api === "unknown" ? undefined : model;
	}

	/** Current thinking level */
	get thinkingLevel(): ThinkingLevel {
		return this.agent.state.thinkingLevel;
	}

	/** Under a virtual selection, the physical model and thinking level of the latest successful response. */
	get routedModel(): { model: Model<any>; thinkingLevel?: ThinkingLevel } | undefined {
		if (!this.model || !isVirtualModel(this.model)) return undefined;
		const latest = findLatestResponse(this.agent.state.messages);
		const model = latest && this._modelRuntime.getPhysicalModel(latest.provider, latest.model);
		return model && { model, thinkingLevel: latest?.thinkingLevel };
	}

	/** Whether the session is currently processing an agent run or post-run continuation. */
	get isStreaming(): boolean {
		return this._activeRunToken !== undefined;
	}

	/** Whether the session has no active agent run, compaction, branch summary, retry, or queued continuation. */
	get isIdle(): boolean {
		return this._activeRunToken === undefined && !this.isCompacting;
	}

	/** Current effective system prompt, including changes not yet sent to the model. */
	get systemPrompt(): string {
		return buildSystemPrompt(this._runSystemPromptOptions ?? this._baseSystemPromptOptions);
	}

	/** Current retry attempt (0 if not retrying) */
	get retryAttempt(): number {
		return this._retryAttempt;
	}

	/**
	 * Get the names of currently active tools, which are the tools declared to the model.
	 * Tools with `codemode` or `deferred` exposure are callable from other tools without being active.
	 */
	getActiveToolNames(): string[] {
		return this.agent.state.tools.map((t) => t.name);
	}

	/** Get the names of the tools that tools can call through `ctx.executeTool()`. */
	getCallableToolNames(): string[] {
		return this._getCallableTools().map((t) => t.name);
	}

	/**
	 * Get all configured tools with name, description, parameter schema, prompt guidelines, and source metadata.
	 */
	getAllTools(): ToolInfo[] {
		return Array.from(this._toolDefinitions.values()).map(({ definition, sourceInfo }) => ({
			name: definition.name,
			description: definition.description,
			parameters: definition.parameters,
			promptGuidelines: definition.promptGuidelines,
			exposure: this._getToolExposure(definition.name),
			...(definition.namespace ? { namespace: definition.namespace } : {}),
			...(definition.annotations ? { annotations: { ...definition.annotations } } : {}),
			...(definition.reachesTools ? { reachesTools: definition.reachesTools } : {}),
			sourceInfo,
		}));
	}

	getToolDefinition(name: string): ToolDefinition | undefined {
		return this._toolDefinitions.get(name)?.definition;
	}

	/**
	 * Set active tools by name.
	 * Only tools in the registry can be enabled. Unknown and hidden tool names are ignored.
	 * Also rebuilds the system prompt to reflect the new tool set.
	 * Changes take effect on the next agent turn.
	 */
	setActiveToolsByName(toolNames: string[]): void {
		const previous = this.getActiveToolNames();
		this._setActiveTools(toolNames);
		// A loadout that deactivates a tool of the restored one replaces it, and its pending tools are
		// dropped. One that only adds tools, like activating tool_search, keeps them, and so does one
		// that only deactivates tools outside the restored loadout, such as an extension's own tool that
		// the restore or reload activated as newly registered.
		const active = new Set(this.getActiveToolNames());
		if (previous.some((name) => !active.has(name) && this._restoredToolNames.has(name))) {
			this._pendingToolNames.clear();
		}
	}

	private _setActiveTools(toolNames: string[]): void {
		// experimental.hideDeniedTools: every path that activates tools ends here, so a fully denied tool stays hidden.
		const visible = this._experimental("hideDeniedTools")
			? withoutDeniedTools(toolNames, this._cwd, () => this.settingsManager.isProjectTrusted())
			: toolNames;
		const tools = this._applyToolLoadout(visible);
		for (const tool of tools) this._pendingToolNames.delete(tool.name);
		this._rebuildSystemPrompt(tools.map((tool) => tool.name));
	}

	/**
	 * Whether `--tools` and `--exclude-tools` keep the tool registered. MCP tools stay registered
	 * unless the allowlist filters them (see `_allowlistFiltersMcp`).
	 */
	private _isAllowedTool(name: string): boolean {
		if (this._excludedTools?.(name)) return false;
		if (!this._allowedTools || this._allowedTools(name)) return true;
		return !this._allowlistFiltersMcp && isMcpToolName(name);
	}

	/**
	 * Whether the tool may be active, which declares it to the model. MCP tools the allowlist keeps
	 * without matching them are only for codemode and tool_search: they may be declared only when
	 * tool_search can load them (non-`direct` exposure and tool_search registered). This also applies
	 * to tools restored from the transcript or set by extensions.
	 */
	private _isActivatable(name: string): boolean {
		if (!this._allowedTools || this._allowedTools(name) || !isMcpToolName(name)) return true;
		return this._getToolExposure(name) !== "direct" && this._toolRegistry.has("tool_search");
	}

	private _getToolExposure(name: string): ToolExposure {
		return this._toolDefinitions.get(name)?.definition.exposure ?? "direct";
	}

	/**
	 * Tools callable through `ctx.executeTool()`: the active `direct` tools and every registered
	 * `codemode` or `deferred` tool.
	 */
	private _getCallableTools(active: ReadonlySet<string> = new Set(this.getActiveToolNames())): AgentTool[] {
		return [...this._toolRegistry.values()].filter((tool) => {
			const exposure = this._getToolExposure(tool.name);
			return exposure === "codemode" || exposure === "deferred" || (exposure === "direct" && active.has(tool.name));
		});
	}

	/**
	 * Set the agent's tools for the given active tool names and return them. The active tools are
	 * the registered, non-hidden ones; they are declared to the model. Active tools with a
	 * `prepareLoadout` hook can change the declared descriptions and hide declarations from
	 * requests (see {@link _installHiddenDeclarationsProjection}).
	 *
	 * The active tools are a set: tools that stay active keep their current order and newly active
	 * ones are appended, so reordering the same names does not change the prompt (#11495).
	 */
	private _applyToolLoadout(toolNames: string[]): AgentTool[] {
		const requested = new Set(toolNames);
		const kept = this.getActiveToolNames().filter((name) => requested.has(name));
		const tools = orderMcpSlots([...new Set([...kept, ...requested])]).flatMap((name) => {
			const tool = this._toolRegistry.get(name);
			return tool && this._getToolExposure(name) !== "hidden" && this._isActivatable(name) ? [tool] : [];
		});
		const hooks = tools.flatMap((tool) => {
			const entry = this._toolDefinitions.get(tool.name);
			return entry?.definition.prepareLoadout ? [entry] : [];
		});
		const hidden = new Set<string>();
		let declared = tools;
		if (hooks.length > 0) {
			const loadout: ToolLoadout = {
				declared: tools,
				callable: this._getCallableTools(new Set(tools.map((tool) => tool.name))),
				registered: [...this._toolRegistry.values()],
				getExposure: (name) => this._getToolExposure(name),
				getNamespace: (name) => this._toolDefinitions.get(name)?.definition.namespace,
				getPromptGuidelines: (name) => this._toolPromptGuidelines.get(name) ?? [],
			};
			const descriptions = new Map<string, string>();
			for (const { definition, sourceInfo } of hooks) {
				try {
					const changes = definition.prepareLoadout?.(loadout);
					for (const [name, description] of Object.entries(changes?.descriptions ?? {})) {
						descriptions.set(name, description);
					}
					for (const name of changes?.hiddenDeclarations ?? []) hidden.add(name);
				} catch (error) {
					this._extensionRunner.emitError({
						extensionPath: sourceInfo.path,
						event: "prepare_loadout",
						error: error instanceof Error ? error.message : String(error),
						stack: error instanceof Error ? error.stack : undefined,
					});
				}
			}
			declared = tools.map((tool) => {
				const description = descriptions.get(tool.name);
				return description === undefined ? tool : { ...tool, description };
			});
		}
		this._hiddenDeclarations = hidden;
		this.agent.state.tools = declared;
		return declared;
	}

	/** Whether compaction or branch summarization is currently running */
	get isCompacting(): boolean {
		return (
			this._autoCompactionAbortController !== undefined ||
			this._compactionAbortController !== undefined ||
			this._branchSummaryAbortController !== undefined
		);
	}

	/** All messages including custom types like BashExecutionMessage */
	get messages(): AgentMessage[] {
		return this.agent.state.messages;
	}

	/** Current steering mode */
	get steeringMode(): "all" | "one-at-a-time" {
		return this.agent.steeringMode;
	}

	/** Current follow-up mode */
	get followUpMode(): "all" | "one-at-a-time" {
		return this.agent.followUpMode;
	}

	/** Current session file path, or undefined if sessions are disabled */
	get sessionFile(): string | undefined {
		return this.sessionManager.getSessionFile();
	}

	/** Current session ID */
	get sessionId(): string {
		return this.sessionManager.getSessionId();
	}

	/** The id provider requests carry as the cache routing key: the Agent's, which a subagent takes from its parent. */
	private get _requestSessionId(): string {
		return this.agent.sessionId ?? this.sessionId;
	}

	/** Current session display name, if set */
	get sessionName(): string | undefined {
		return this.sessionManager.getSessionName();
	}

	/** Scoped models for cycling (from --models flag) */
	get scopedModels(): ReadonlyArray<{ model: Model<any>; thinkingLevel?: ThinkingLevel }> {
		return this._scopedModels;
	}

	/** Update scoped models for cycling */
	setScopedModels(scopedModels: Array<{ model: Model<any>; thinkingLevel?: ThinkingLevel }>): void {
		this._scopedModels = scopedModels;
	}

	/** File-based prompt templates */
	get promptTemplates(): ReadonlyArray<PromptTemplate> {
		return this._resourceLoader.getPrompts().prompts;
	}

	private _normalizePromptSnippet(text: string | undefined): string | undefined {
		if (!text) return undefined;
		const oneLine = text
			.replace(/[\r\n]+/g, " ")
			.replace(/\s+/g, " ")
			.trim();
		return oneLine.length > 0 ? oneLine : undefined;
	}

	private _normalizePromptGuidelines(guidelines: string[] | undefined): string[] {
		if (!guidelines || guidelines.length === 0) {
			return [];
		}

		const unique = new Set<string>();
		for (const guideline of guidelines) {
			const normalized = guideline.trim();
			if (normalized.length > 0) {
				unique.add(normalized);
			}
		}
		return Array.from(unique);
	}

	private _rebuildSystemPrompt(toolNames: string[]): void {
		const validToolNames = toolNames.filter((name) => this._toolRegistry.has(name));
		const toolSnippets: Record<string, string> = {};
		for (const name of this._toolRegistry.keys()) {
			const snippet = this._toolPromptSnippets.get(name);
			// Tools without a snippet are not listed.
			if (snippet) toolSnippets[name] = snippet;
		}

		const loaderSystemPrompt = this._resourceLoader.getSystemPrompt();
		const loaderAppendSystemPrompt = this._resourceLoader.getAppendSystemPrompt();
		const appendSystemPrompt = loaderAppendSystemPrompt.length > 0 ? loaderAppendSystemPrompt.join("\n\n") : "";
		const loadedSkills = this._resourceLoader.getSkills().skills;
		const loadedContextFiles = this._resourceLoader.getAgentsFiles().agentsFiles;

		this._baseSystemPromptOptions = normalizeBuildSystemPromptOptions({
			cwd: this._cwd,
			skills: loadedSkills,
			contextFiles: loadedContextFiles,
			customPrompt: loaderSystemPrompt,
			appendSystemPrompt,
			selectedTools: validToolNames,
			hiddenTools: [...this._hiddenDeclarations],
			toolSnippets,
			toolGuidelines: Object.fromEntries(this._toolPromptGuidelines),
			includeDynamicBoundary: true,
			excludeDynamicSections: this._excludeDynamicSystemPromptSections,
		});
	}

	/**
	 * Apply a prompt and tool loadout for the next request. Sets the executable tools and
	 * returns a system message patching the prompt sections the model currently has (replayed
	 * from `messages`), or undefined when the prompt is unchanged. Tool changes are declared by
	 * the agent loop before the request.
	 *
	 * A forced prompt does not affect the transcript: the structured sections are still diffed
	 * and persisted, and the forced text is projected onto the request by
	 * {@link _installAgentForcedPromptProjection}.
	 */
	private _preparePromptAndToolLoadout(
		options: NormalizedBuildSystemPromptOptions,
		messages: AgentMessage[] = this.agent.state.messages,
	): SystemMessage | undefined {
		options.selectedTools = this._applyToolLoadout(options.selectedTools).map((tool) => tool.name);
		// The tool list and rules must match the declarations the request carries.
		options.hiddenTools = [...this._hiddenDeclarations];
		const previous = getCurrentSystemMessage(messages)?.sections ?? {};
		const sections = diffSystemPromptSections(previous, buildSystemPromptSections(options));
		if (!sections) return undefined;
		// The full section stays in `sections` for replay; the note only changes what the model reads (experimental.instructionDiff).
		const sectionUpdates = this._experimental("instructionDiff")
			? buildSectionUpdates(previous, sections)
			: undefined;
		return {
			role: "system",
			content: "",
			sections,
			...(sectionUpdates ? { sectionUpdates } : {}),
			timestamp: Date.now(),
		};
	}

	/**
	 * Send a forced prompt as the provider's leading system prompt without recording it.
	 *
	 * A `before_agent_start` handler that returns `systemPrompt` needs that exact text at the
	 * head of the request; a mid-conversation system message would leave the original prompt
	 * in place. The forced text is a rendering of the current prompt, so the transcript keeps
	 * its structured sections and the request is projected instead: the system messages
	 * collapse into one head holding the forced text and the current tools. Runs after the
	 * `context` extension handlers.
	 */
	/**
	 * Remove the declarations that `prepareLoadout` hooks hide from every request. The whole
	 * transcript is filtered with the current set, so the projected declarations stay consistent
	 * across requests and only change when the loadout does.
	 */
	private _installHiddenDeclarationsProjection(): void {
		const previousTransformContext = this.agent.transformContext;
		this.agent.transformContext = async (messages, signal) => {
			const transformed = previousTransformContext ? await previousTransformContext(messages, signal) : messages;
			const hidden = this._hiddenDeclarations;
			if (hidden.size === 0) return transformed;
			return transformed.map((message) => {
				if (message.role !== "system" || (!message.toolsAdded && !message.toolsRemoved)) return message;
				const { toolsAdded, toolsRemoved, ...rest } = message;
				const added = toolsAdded?.filter((tool) => !hidden.has(tool.name)) ?? [];
				const removed = toolsRemoved?.filter((tool) => !hidden.has(tool.name)) ?? [];
				return {
					...rest,
					...(added.length > 0 ? { toolsAdded: added } : {}),
					...(removed.length > 0 ? { toolsRemoved: removed } : {}),
				};
			});
		};
	}

	private _installAgentForcedPromptProjection(): void {
		const previousTransformContext = this.agent.transformContext;
		this.agent.transformContext = async (messages, signal) => {
			const transformed = previousTransformContext ? await previousTransformContext(messages, signal) : messages;
			const forced = this._runSystemPromptOptions?.forceSystemPrompt;
			if (forced === undefined) return transformed;
			const current = getCurrentSystemMessage(transformed);
			const head: SystemMessage = {
				role: "system",
				content: forced,
				...(current?.toolsAdded ? { toolsAdded: current.toolsAdded } : {}),
				timestamp: current?.timestamp ?? Date.now(),
			};
			return [head, ...transformed.filter((message) => message.role !== "system")];
		};
	}

	/**
	 * Restore the active tool loadout declared by the session transcript, if it declares one.
	 * Tools reachable only from other tools are never declared, but they do not depend on the active
	 * set, so the transcript's declarations are the whole loadout.
	 * @param modifiers `+name`/`-name` entries applied to the restored loadout.
	 */
	private _restoreToolsFromTranscript(modifiers: readonly string[] = []): void {
		this._pendingToolNames.clear();
		this._restoredToolNames.clear();
		// All system messages on the branch, including those before a compaction. Compaction snapshots
		// are derived from these, so replaying them gives the current loadout.
		const systemMessages = this.sessionManager
			.getBranch()
			.flatMap((entry) => (entry.type === "message" && entry.message.role === "system" ? [entry.message] : []));
		// No recorded loadout: keep the current tools.
		if (systemMessages.length === 0) return;
		// Tools the branch ever added or removed. Removed tools stay inactive.
		const mentioned = new Set(
			systemMessages
				.flatMap((message) => [...(message.toolsAdded ?? []), ...(message.toolsRemoved ?? [])])
				.map((tool) => tool.name),
		);
		// Extension tools the branch never mentioned were registered after it recorded its loadout, so
		// they are activated like newly registered tools. Built-in tools follow `defaultTools` instead.
		const newTools = [...this._toolRegistry.keys()].filter(
			(name) =>
				!mentioned.has(name) && !this._baseToolDefinitions.has(name) && this._isActivatedOnRegistration(name),
		);
		// The recorded loadout plus the new tools, with `--tools +name`/`-name` applied.
		const names = applyToolModifiers(
			[...getCurrentTools(systemMessages).map((tool) => tool.name), ...newTools],
			modifiers,
		);
		// Recorded tools that are not registered yet, such as MCP tools of servers still connecting, are
		// activated when they register. Excluded tools never register, so they are not kept pending.
		this._pendingToolNames = new Set(names.filter((name) => this._isAllowedTool(name)));
		this._restoredToolNames = new Set(
			applyToolModifiers(
				getCurrentTools(systemMessages).map((tool) => tool.name),
				modifiers,
			),
		);
		// Ignores names that are not registered.
		this._setActiveTools(names);
	}

	// =========================================================================
	// Prompting
	// =========================================================================

	/**
	 * Start a run from a user or custom message. The session counts as busy from here on, so
	 * messages sent while before_agent_start handlers run are queued into this run instead of
	 * starting another, and an abort requested meanwhile aborts the run as soon as it exists.
	 * @param onStarted Called once the run's messages are prepared, before the first request.
	 */
	private async _startRun(trigger: BeforeAgentStartTrigger, onStarted?: () => void): Promise<void> {
		if (this._activeRunToken !== undefined) {
			throw new Error(
				"Agent is already processing. Specify streamingBehavior ('steer' or 'followUp') to queue the message.",
			);
		}
		this._cancelIdleReapTimer();
		this._idleCompaction.onUserActivity();
		const initialBudgetError = this._checkBudgetLimit();
		if (initialBudgetError) {
			throw new Error(initialBudgetError);
		}
		const runToken = ++this._nextRunToken;
		this._activeRunToken = runToken;
		this._agentRunAbortRequested = false;
		this._runTurnsExecuted = 0;
		this._runLimitExceeded = undefined;
		this._fallbackUsedThisRun = false;
		this._turnScopedFallbackRestore = undefined;
		let messages: AgentMessage[];
		try {
			messages = await this._prepareRun(trigger);
		} catch (error) {
			if (this._activeRunToken === runToken) {
				this._activeRunToken = undefined;
				this._flushPendingBashMessages();
				this._flushPendingCustomMessages();
				this._resolveIdleWaitIfIdle();
			}
			throw error;
		}
		// Messages held while the run was starting go before its starting messages, as they would
		// have while idle. No run exists yet, so they cannot split a tool call from its result.
		this._flushPendingBashMessages();
		this._flushPendingCustomMessages();
		onStarted?.();

		// Compaction before the prompt may have scheduled a retry; the new prompt replaces it.
		this._failedResponse = undefined;
		this._emptyCompletionRetried = false;
		this._signedReasoningResetAttempted = false;
		this._recordSelection();
		// The run records the loadout in the transcript; restored tools that did not register by now
		// are dropped, so a tool that never registers does not stay pending.
		this._pendingToolNames.clear();
		if (readSupersedeEnabled()) this._supersedeRepeatedReads();
		try {
			await this.agent.prompt(messages);
			while (!this._agentRunAbortRequested && !this._runLimitExceeded) {
				if (await this._handlePostAgentRun()) {
					if (this._agentRunAbortRequested || this._runLimitExceeded) break;
					await this.agent.continue();
					continue;
				}
				if (this._agentRunAbortRequested || this._runLimitExceeded || !(await this._runBeforeSettleBoundary()))
					break;
				if (this._agentRunAbortRequested || this._runLimitExceeded) break;
				await this.agent.continue();
			}
		} finally {
			if (this._activeRunToken === runToken) {
				if (this._turnScopedFallbackRestore) {
					const { model: primaryModel, thinkingLevel: primaryThinkingLevel } = this._turnScopedFallbackRestore;
					this._turnScopedFallbackRestore = undefined;
					this.agent.state.model = primaryModel;
					this.agent.state.thinkingLevel = primaryThinkingLevel;
				}
				this._fallbackUsedThisRun = false;
				if (this._agentRunAbortRequested) this._finishCancelledRetry();
				this._failedResponse = undefined;
				this._runSystemPromptOptions = undefined;
				this._flushPendingBashMessages();
				this._flushPendingCustomMessages();
				await this._emitAgentSettled(runToken);
			}
		}
		if (this._runLimitExceeded) {
			const limitError = this._runLimitExceeded;
			this._runLimitExceeded = undefined;
			throw new Error(limitError);
		}
	}

	/**
	 * Prepare a run and return its starting messages: compact first when needed, emit
	 * before_agent_start, apply the run's prompt options and tool loadout, and build the starting
	 * message followed by pending nextTurn messages (consumed here) and handler messages, with a
	 * system patch first when the prompt changed.
	 */
	private async _prepareRun(trigger: BeforeAgentStartTrigger): Promise<AgentMessage[]> {
		// Apply stepped local microcompaction before checking full compaction.
		this._runLocalMicrocompaction();
		await this._foldOldTurns();

		// Check if we need to compact before sending (catches aborted responses).
		// The starting message is sent below, so do not call agent.continue() here.
		const lastAssistant = this._findLastAssistantMessage();
		if (lastAssistant) {
			await this._checkCompaction(lastAssistant, false);
		}

		const selectedToolsBefore = this._baseSystemPromptOptions.selectedTools;
		const result = await this._extensionRunner.emitBeforeAgentStart(trigger, this._baseSystemPromptOptions);
		// Handlers may edit event.systemPromptOptions.selectedTools or call setActiveTools(),
		// which updates the live loadout instead. An explicit edit wins; otherwise the live
		// loadout is authoritative, so a setActiveTools() call is not undone here.
		const handlerEditedTools =
			result.systemPromptOptions.selectedTools.length !== selectedToolsBefore.length ||
			result.systemPromptOptions.selectedTools.some((name, index) => name !== selectedToolsBefore[index]);
		if (!handlerEditedTools) result.systemPromptOptions.selectedTools = this.getActiveToolNames();

		const messages: AgentMessage[] = [];
		if (trigger.messageType === "custom") {
			messages.push(trigger.message);
		} else {
			// Normalize images after before_agent_start so extension-driven model selection
			// determines the resize profile used for the request and history.
			const normalized = await this._normalizePromptImages(trigger.images);
			let text =
				normalized.hints.length > 0 ? `${trigger.prompt}\n\n${normalized.hints.join("\n")}` : trigger.prompt;
			if (
				result.systemPromptOptions.excludeDynamicSections &&
				!this.agent.state.messages.some((message) => message.role === "user")
			) {
				const dynamicPrefix = buildDynamicPromptSections(result.systemPromptOptions);
				if (dynamicPrefix) {
					text = `${dynamicPrefix}\n\n${text}`;
				}
			}
			messages.push({
				role: "user",
				content: [{ type: "text", text }, ...normalized.images],
				timestamp: Date.now(),
			});
		}
		// Inject any pending "nextTurn" messages as context alongside the starting message
		messages.push(...this._pendingNextTurnMessages);
		this._pendingNextTurnMessages = [];
		for (const msg of result.messages) {
			messages.push({
				role: "custom",
				customType: msg.customType,
				// Untyped extensions can pass null/missing content; normalize at ingestion.
				content: msg.content ?? [],
				display: msg.display,
				details: msg.details,
				timestamp: Date.now(),
			});
		}
		const updateMessage = this._preparePromptAndToolLoadout(result.systemPromptOptions);
		this._runSystemPromptOptions = result.systemPromptOptions;
		if (updateMessage) messages.unshift(updateMessage);
		return messages;
	}

	private _decideModelFallback(message: AssistantMessage): FallbackDecision {
		if (message.stopReason !== "error" || this._fallbackUsedThisRun) return { kind: "none" };
		const currentModel = this.model;
		if (!currentModel) return { kind: "none" };
		const fallbackSettings = this.settingsManager.getNycodeSettings().fallback;
		const isRefusal = isRecoverableRefusal(message);
		if (!isRefusal && !fallbackSettings.onOverload) {
			return { kind: "none" };
		}
		const availableModels = this._modelRuntime.getAvailableSnapshot();
		const configuredPattern = this._fallbackModelPattern ?? fallbackSettings.model;
		const configuredFallback = configuredPattern
			? resolveFallbackPattern(configuredPattern, availableModels, currentModel.provider)
			: undefined;
		return decideModelFallback({
			currentModel,
			message,
			configuredFallback,
			refusalPolicy: fallbackSettings.onRefusal,
			refusalTargetPattern: fallbackSettings.refusalTarget,
			availableModels,
			alreadyFellBackThisTurn: this._fallbackUsedThisRun,
			contextTokens: this.getContextUsage()?.tokens ?? undefined,
		});
	}

	private async _applyModelFallback(
		message: AssistantMessage,
		decision: Extract<FallbackDecision, { kind: "switch" }>,
	): Promise<boolean> {
		const previousModel = this.model;
		if (!previousModel || this._agentRunAbortRequested) return false;
		if (!(await this._modelRuntime.checkAuth(decision.target.provider))) {
			return false;
		}
		if (this._agentRunAbortRequested) return false;

		this._fallbackUsedThisRun = true;
		this._omitRecoveryAttempt(message);
		this._failedResponse = message;

		const previousThinkingLevel = this.thinkingLevel;
		const nextThinkingLevel = this._getThinkingLevelForModelSwitch(decision.target);
		this.agent.state.model = decision.target;

		if (decision.scope === "turn") {
			this._turnScopedFallbackRestore = {
				model: previousModel,
				thinkingLevel: previousThinkingLevel,
			};
			this.agent.state.thinkingLevel = nextThinkingLevel;
		} else {
			this.sessionManager.appendModelChange(decision.target.provider, decision.target.id);
			this.setThinkingLevel(nextThinkingLevel);
			await this._emitModelSelect(decision.target, previousModel, "set");
		}

		const fallbackEvent: ModelFallbackEvent = {
			type: "model_fallback",
			fromProvider: previousModel.provider,
			fromModel: previousModel.id,
			toProvider: decision.target.provider,
			toModel: decision.target.id,
			reason: decision.reason,
			scope: decision.scope,
			...(decision.refusalCategory !== undefined ? { refusalCategory: decision.refusalCategory } : {}),
		};
		await this._extensionRunner.emit(fallbackEvent);
		this._emit(fallbackEvent);
		return !this._agentRunAbortRequested;
	}

	private async _handlePostAgentRun(): Promise<boolean> {
		const message = this._lastAssistantMessage;
		this._lastAssistantMessage = undefined;
		if (this._agentRunAbortRequested) {
			this._finishCancelledRetry();
			return false;
		}
		if (!message) return this.agent.hasQueuedMessages();

		// Achado 13: retry at most once per user turn when a stream ends with stopReason="stop",
		// zero text/thinking/toolCall blocks, and zero output token usage.
		if (
			!this._emptyCompletionRetried &&
			this.settingsManager.getRetrySettings().enabled &&
			this._isAnomalousEmptyCompletion(message)
		) {
			this._emptyCompletionRetried = true;
			this._omitRecoveryAttempt(message);
			this._failedResponse = message;
			return !this._agentRunAbortRequested;
		}

		// Achado 13: persist signedReasoningReset via ContextEditEntry when a provider rejects
		// encrypted/signed thinking blocks from a prior model/gateway, avoiding repeated 400s.
		if (!this._signedReasoningResetAttempted && this._isInvalidSignedReasoningError(message)) {
			this._signedReasoningResetAttempted = true;
			if (this._repairInvalidSignedReasoning(message)) {
				return !this._agentRunAbortRequested;
			}
		}

		if (
			this._experimental("emptyResponseRetry") &&
			isEmptyAssistantResponse(message) &&
			this._emptyResponseRetries < EMPTY_RESPONSE_MAX_RETRIES
		) {
			// Drop the empty turn from the model's view and ask again; the counter resets on the next user message.
			this._emptyResponseRetries++;
			this._omitRecoveryAttempt(message);
			this._failedResponse = message;
			return !this._agentRunAbortRequested;
		}

		if (isRecoverableRefusal(message)) {
			const refusalDecision = this._decideModelFallback(message);
			if (refusalDecision.kind === "switch") {
				return await this._applyModelFallback(message, refusalDecision);
			}
		}

		if (this._isRetryableError(message) && (await this._prepareRetry(message))) {
			if (this._agentRunAbortRequested) this._finishCancelledRetry();
			this._failedResponse = message;
			return !this._agentRunAbortRequested;
		}
		if (this._agentRunAbortRequested) {
			this._finishCancelledRetry();
			return false;
		}

		if (message.stopReason === "error" && this._retryAttempt > 0) {
			this._emit({
				type: "auto_retry_end",
				success: false,
				attempt: this._retryAttempt,
				finalError: message.errorMessage,
			});
			this._retryAttempt = 0;
		}

		const fallbackDecision = this._decideModelFallback(message);
		if (fallbackDecision.kind === "switch") {
			return await this._applyModelFallback(message, fallbackDecision);
		}

		if (await this._checkCompaction(message)) {
			return !this._agentRunAbortRequested;
		}

		// The low-level loop drains both queues before agent_end. Messages queued by
		// agent_end handlers require a fresh run before pre-settlement handlers fire.
		return !this._agentRunAbortRequested && this.agent.hasQueuedMessages();
	}

	private async _runBeforeSettleBoundary(): Promise<boolean> {
		if (!this._extensionRunner.hasHandlers("agent_before_settle")) return this.agent.hasQueuedMessages();
		this._isBeforeSettle = true;
		this._abortDuringBeforeSettle = false;
		try {
			const result = await this._extensionRunner.emitBoundary(
				{ type: "agent_before_settle", outcome: this._lastActivityOutcome },
				(entries) => this._buildBoundaryContext(entries, "agent_before_settle"),
			);
			this._commitBoundaryDrafts(result.entries);
			this._flushPendingCustomMessages();
			const finalContext = this._buildBoundaryContext([], "agent_before_settle");
			if (this._abortDuringBeforeSettle) return false;
			const shouldContinue = result.continue || this.agent.hasQueuedMessages();
			if (shouldContinue && !finalContext.canContinue) {
				if (result.continue) this._reportInvalidBoundaryContinuation("agent_before_settle");
				return false;
			}
			return shouldContinue;
		} finally {
			this._isBeforeSettle = false;
		}
	}

	private async _runInputHandlers(
		text: string,
		images: ImageContent[] | undefined,
		source: InputSource,
		streamingBehavior?: "steer" | "followUp",
	): Promise<{ text: string; images: ImageContent[] | undefined } | undefined> {
		if (!this._extensionRunner.hasHandlers("input")) {
			return { text, images };
		}

		const inputResult = await this._extensionRunner.emitInput(text, images, source, streamingBehavior);
		if (inputResult.action === "handled") {
			return undefined;
		}
		if (inputResult.action === "transform") {
			return { text: inputResult.text, images: inputResult.images ?? images };
		}
		return { text, images };
	}

	private async _normalizePromptImages(
		images: ImageContent[] | undefined,
	): Promise<{ images: ImageContent[]; hints: string[] }> {
		if (!images) return { images: [], hints: [] };

		const normalizedImages: ImageContent[] = [];
		const hints: string[] = [];
		for (const image of images) {
			const processed = await processImage(Buffer.from(image.data, "base64"), image.mimeType, {
				autoResizeImages: this.settingsManager.getImageAutoResize(),
				resizeOptions: this._limitsModel()?.inputLimits?.images?.resize,
			});
			if (!processed.ok) {
				hints.push(processed.message);
				continue;
			}
			normalizedImages.push({ type: "image", data: processed.data, mimeType: processed.mimeType });
			hints.push(...processed.hints);
		}
		return { images: normalizedImages, hints };
	}

	/**
	 * Complete a cache-safe side question (e.g. `/btw`) against the current session prefix
	 * without mutating session history or server-side continuation threads.
	 */
	async completeSideQuestion(question: string, options?: { signal?: AbortSignal }): Promise<AssistantMessage> {
		const model = this.model;
		if (!model) {
			throw new Error(formatNoModelSelectedMessage(this._modelRuntime.getAvailableSnapshot().length > 0));
		}

		const projection = this.sessionManager.buildSessionProjection();
		const transformed = this.agent.transformContext
			? await this.agent.transformContext(projection.messages, options?.signal)
			: projection.messages;
		const llmMessages = [...(await this.agent.convertToLlm(transformed))];
		// If invoked while a tool call is in flight, drop any trailing unfulfilled toolCall turn
		// from this ephemeral copy so providers never reject a user message after an unpaired tool_use.
		while (llmMessages.length > 0) {
			const last = llmMessages[llmMessages.length - 1];
			if (last.role === "assistant" && last.content.some((block) => block.type === "toolCall")) {
				llmMessages.pop();
			} else {
				break;
			}
		}

		const sideQuestionMessage: UserMessage = {
			role: "user",
			content: [
				{
					type: "text",
					text: `<system-reminder>\nThis is a side question from the user (/btw). Answer briefly and directly based on the conversation above. Do NOT call any tools, do NOT modify files, and do NOT run commands.\n</system-reminder>\n\n${question}`,
				},
			],
			timestamp: Date.now(),
		};

		const hasLeadingSystem = llmMessages[0]?.role === "system";
		const activeTools: Tool[] = this.agent.state.tools
			.filter((tool) => !this._hiddenDeclarations.has(tool.name))
			.map((tool) => ({
				name: tool.name,
				description: tool.description,
				parameters: tool.parameters,
			}));
		const context: Context = hasLeadingSystem
			? { messages: [...llmMessages, sideQuestionMessage] }
			: {
					systemPrompt: this.systemPrompt,
					tools: activeTools,
					messages: [...llmMessages, sideQuestionMessage],
				};

		const reasoning = this.thinkingLevel === "off" ? undefined : this.thinkingLevel;
		// Never pass toolChoice: "none" when thinking is enabled (Anthropic rejects thinking + tool_choice=none).
		const requestOptions: ModelsSimpleStreamOptions = {
			signal: options?.signal,
			reasoning,
			thinkingBudgets: this.settingsManager.getThinkingBudgets(),
			sessionId: this._requestSessionId,
			disableContinuation: true,
			transport: this.settingsManager.getTransport(),
			identity: getClientIdentity(),
		};

		const reply = await this._modelRuntime.streamSimple(model, context, requestOptions).result();
		if (reply.usage) {
			const entry = this.sessionManager.appendUsage(
				"btw",
				reply.provider || model.provider,
				reply.model || model.id,
				reply.usage,
			);
			this._emit({ type: "entry_appended", entry });
			this._syncRemainingBudgetEnv();
		}
		return reply;
	}

	/**
	 * Send a prompt to the agent.
	 * - Handles extension commands (registered via nycode.registerCommand) immediately, even during streaming
	 * - Expands file-based prompt templates by default
	 * - During streaming, queues via steer() or followUp() based on streamingBehavior option,
	 *   also when another prompt starts a run while this one is being prepared
	 * - Validates model and API key before sending (when not streaming)
	 * @throws Error if streaming and no streamingBehavior specified
	 * @throws Error if no model selected or no API key available (when not streaming)
	 */
	async prompt(text: string, options?: PromptOptions): Promise<void> {
		if (this._isEmittingAgentSettled) {
			this._deferredSettledActions.push(async () => await this.prompt(text, options));
			return;
		}
		this._idleCompaction.onUserActivity();
		const verbatim = options?.verbatim === true;
		const expandPromptTemplates = !verbatim && (options?.expandPromptTemplates ?? true);
		const preflightResult = options?.preflightResult;
		// Handle extension commands first (execute immediately, even during streaming)
		// Extension commands manage their own LLM interaction via nycode.sendMessage()
		if (expandPromptTemplates && text.startsWith("/")) {
			const handled = await this._tryExecuteExtensionCommand(text);
			if (handled) {
				// Extension command executed, no prompt to send
				preflightResult?.("handled");
				return;
			}
		}

		if (this._compactionAbortController !== undefined || this._branchSummaryAbortController !== undefined) {
			throw new Error(
				"Cannot submit a prompt while compaction is in progress. Wait for compaction to finish and retry.",
			);
		}

		// Reserve the context through async input hooks and auth checks so tree navigation cannot
		// start meanwhile (#9154).
		const preflightAbort = new AbortController();
		this._promptPreflightAbortControllers.add(preflightAbort);
		this._promptPreflightCount++;
		let prepared: { text: string; images: ImageContent[] | undefined } | undefined;
		try {
			prepared = await this._preparePrompt(text, options, preflightAbort.signal);
			if (!prepared || preflightAbort.signal.aborted) return;
			// A prompt sent while a run streams is queued into it, without requiring a model and auth.
			if (this.isStreaming) {
				await this._queuePrompt(prepared.text, prepared.images, options);
				return;
			}
			await this._validateModelAndAuth(preflightAbort.signal);
		} finally {
			this._promptPreflightAbortControllers.delete(preflightAbort);
			this._promptPreflightCount--;
		}
		if (preflightAbort.signal.aborted) return;
		if (options?.source !== "extension") {
			this._consecutiveThrashCompactions = 0;
		}
		// Check again: validating auth and returning from the awaits above yield, so a prompt sent in
		// the same tick may have started a run meanwhile (#12186). Starting a second run would fail in
		// agent.prompt() after before_agent_start ran and nextTurn messages were consumed. No await
		// separates this check from _startRun marking the run active, so only one prompt can start.
		if (this.isStreaming) {
			await this._queuePrompt(prepared.text, prepared.images, options);
			return;
		}
		await this._startRun({ messageType: "user", prompt: prepared.text, images: prepared.images }, () =>
			preflightResult?.("started"),
		);
	}

	/**
	 * Run input hooks and expand skills and templates.
	 * Returns the expanded prompt, or undefined when an input handler handled it.
	 */
	private async _preparePrompt(
		text: string,
		options?: PromptOptions,
		signal?: AbortSignal,
	): Promise<{ text: string; images: ImageContent[] | undefined } | undefined> {
		if (signal?.aborted) return undefined;
		const verbatim = options?.verbatim === true;
		const sanitizedText = verbatim ? text : stripInvisibleChars(text);
		const expandPromptTemplates = !verbatim && (options?.expandPromptTemplates ?? true);
		const preflightResult = options?.preflightResult;

		let currentText = sanitizedText;
		let currentImages = options?.images;
		if (!verbatim) {
			// Emit input event for extension interception (before skill/template expansion)
			const processedInput = await this._runInputHandlers(
				sanitizedText,
				options?.images,
				options?.source ?? "interactive",
				this.isStreaming ? options?.streamingBehavior : undefined,
			);
			if (signal?.aborted) return undefined;
			if (!processedInput) {
				preflightResult?.("handled");
				return undefined;
			}
			currentText = processedInput.text;
			currentImages = processedInput.images;
		}

		// Expand skill commands (/skill:name args) and prompt templates (/template args)
		let expandedText = currentText;
		if (expandPromptTemplates) {
			expandedText = this._expandSkillCommand(expandedText);
			expandedText = expandPromptTemplate(expandedText, [...this.promptTemplates]);
		}

		return { text: expandedText, images: currentImages };
	}

	/** Throw when no model is selected or its provider has no usable auth. */
	private async _validateModelAndAuth(signal?: AbortSignal): Promise<void> {
		if (!this.model) {
			throw new Error(formatNoModelSelectedMessage(this._modelRuntime.getAvailableSnapshot().length > 0));
		}

		const hasConfiguredAuth =
			this._modelRuntime.hasConfiguredAuth(this.model.provider) ||
			(await this._modelRuntime.checkAuth(this.model.provider, { signal })) !== undefined;
		if (signal?.aborted) return;
		if (!hasConfiguredAuth) {
			const isOAuth = this._modelRuntime.isUsingOAuth(this.model.provider);
			if (isOAuth) {
				throw new Error(
					`Authentication failed for "${this.model.provider}". ` +
						`Credentials may have expired or network is unavailable. ` +
						`Run '/login ${this.model.provider}' to re-authenticate.`,
				);
			}
			throw new Error(formatNoApiKeyFoundMessage(this.model.provider));
		}
	}

	/** Queue an expanded prompt into the active run by its streamingBehavior; throws without one. */
	private async _queuePrompt(
		text: string,
		images: ImageContent[] | undefined,
		options: PromptOptions | undefined,
	): Promise<void> {
		if (!options?.streamingBehavior) {
			throw new Error(
				"Agent is already processing. Specify streamingBehavior ('steer' or 'followUp') to queue the message.",
			);
		}
		if (options.streamingBehavior === "followUp") {
			await this._queueFollowUp(text, images);
		} else {
			await this._queueSteer(text, images);
		}
		options.preflightResult?.("queued");
	}

	/**
	 * Try to execute an extension command. Returns true if command was found and executed.
	 */
	private async _tryExecuteExtensionCommand(text: string): Promise<boolean> {
		// Parse command name and args
		const spaceIndex = text.indexOf(" ");
		const commandName = spaceIndex === -1 ? text.slice(1) : text.slice(1, spaceIndex);
		const args = spaceIndex === -1 ? "" : text.slice(spaceIndex + 1);

		const command = this._extensionRunner.getCommand(commandName);
		if (!command) return false;

		// Get command context from extension runner (includes session control methods)
		const ctx = this._extensionRunner.createCommandContext();

		try {
			await command.handler(args, ctx);
			return true;
		} catch (err) {
			// Emit error via extension runner
			this._extensionRunner.emitError({
				extensionPath: `command:${commandName}`,
				event: "command",
				error: err instanceof Error ? err.message : String(err),
			});
			return true;
		}
	}

	/**
	 * Expand every valid `/skill:name` token (any position, each skill once) to its full content.
	 * Unknown skills stay as typed. File read errors are emitted via the extension runner.
	 */
	private _expandSkillCommand(text: string): string {
		return expandSkillTokens(text, this.resourceLoader.getSkills().skills, (extensionPath, error) =>
			this._extensionRunner.emitError({ extensionPath, event: "skill_expansion", error }),
		);
	}

	private async _queueUserInput(
		text: string,
		images: ImageContent[] | undefined,
		behavior: "steer" | "followUp",
		source: InputSource,
	): Promise<QueuedInputDisposition> {
		this._idleCompaction.onUserActivity();
		if (text.startsWith("/")) {
			this._throwIfExtensionCommand(text);
		}

		const processedInput = await this._runInputHandlers(
			text,
			images,
			source,
			this.isStreaming ? behavior : undefined,
		);
		if (!processedInput) return "handled";

		let expandedText = this._expandSkillCommand(processedInput.text);
		expandedText = expandPromptTemplate(expandedText, [...this.promptTemplates]);

		if (behavior === "steer") {
			await this._queueSteer(expandedText, processedInput.images);
		} else {
			await this._queueFollowUp(expandedText, processedInput.images);
		}
		return "queued";
	}

	/**
	 * Queue a steering message while the agent is running.
	 * Delivered after the current assistant turn finishes executing its tool calls,
	 * before the next LLM call.
	 * Expands skill commands and prompt templates. Errors on extension commands.
	 * @param images Optional image attachments to include with the message
	 * @param options Input source; defaults to interactive
	 * @throws Error if text is an extension command
	 */
	async steer(
		text: string,
		images?: ImageContent[],
		options?: { source?: InputSource },
	): Promise<QueuedInputDisposition> {
		return this._queueUserInput(text, images, "steer", options?.source ?? "interactive");
	}

	/**
	 * Queue a follow-up message to be processed after the agent finishes.
	 * Delivered only when agent has no more tool calls or steering messages.
	 * Expands skill commands and prompt templates. Errors on extension commands.
	 * @param images Optional image attachments to include with the message
	 * @param options Input source; defaults to interactive
	 * @throws Error if text is an extension command
	 */
	async followUp(
		text: string,
		images?: ImageContent[],
		options?: { source?: InputSource },
	): Promise<QueuedInputDisposition> {
		return this._queueUserInput(text, images, "followUp", options?.source ?? "interactive");
	}

	/**
	 * Internal: Queue a steering message (already expanded, no extension command check).
	 */
	private async _queueSteer(text: string, images?: ImageContent[]): Promise<void> {
		this._steeringMessages.push(text);
		this._emitQueueUpdate();
		const content: (TextContent | ImageContent)[] = [{ type: "text", text }];
		if (images) {
			content.push(...images);
		}
		const message: AgentMessage = { role: "user", content, timestamp: Date.now() };
		if (images?.length) this._queuedMessagesWithImages.add(message);
		this.agent.steer(message);
	}

	/**
	 * Internal: Queue a follow-up message (already expanded, no extension command check).
	 */
	private async _queueFollowUp(text: string, images?: ImageContent[]): Promise<void> {
		this._followUpMessages.push(text);
		this._emitQueueUpdate();
		const content: (TextContent | ImageContent)[] = [{ type: "text", text }];
		if (images) {
			content.push(...images);
		}
		const message: AgentMessage = { role: "user", content, timestamp: Date.now() };
		if (images?.length) this._queuedMessagesWithImages.add(message);
		this.agent.followUp(message);
	}

	/** Replace a queued user message's images in place with normalized ones, appending hints to its text. */
	private async _normalizeQueuedMessageImages(message: UserMessage): Promise<void> {
		if (typeof message.content === "string") return;
		const [first, ...rest] = message.content;
		if (first?.type !== "text") return;
		const images = rest.filter((block): block is ImageContent => block.type === "image");
		const normalized = await this._normalizePromptImages(images);
		const text = normalized.hints.length > 0 ? `${first.text}\n\n${normalized.hints.join("\n")}` : first.text;
		message.content = [
			{ type: "text", text },
			...rest.filter((block) => block.type !== "image"),
			...normalized.images,
		];
	}

	/**
	 * Throw an error if the text is an extension command.
	 */
	private _throwIfExtensionCommand(text: string): void {
		const spaceIndex = text.indexOf(" ");
		const commandName = spaceIndex === -1 ? text.slice(1) : text.slice(1, spaceIndex);
		const command = this._extensionRunner.getCommand(commandName);

		if (command) {
			throw new Error(
				`Extension command "/${commandName}" cannot be queued. Use prompt() or execute the command when not streaming.`,
			);
		}
	}

	/**
	 * Send a custom message to the session. Creates a CustomMessageEntry.
	 *
	 * Handles four cases:
	 * - Streaming: queues message, processed when loop pulls from queue
	 * - Streaming + triggerTurn false: appended to state/session once the current turn ends
	 * - Not streaming + triggerTurn: appends to state/session, starts new turn
	 * - Not streaming + no trigger: appends to state/session, no turn
	 *
	 * @param message Custom message with customType, content, display, details
	 * @param options.triggerTurn If true and not streaming, triggers a new LLM turn
	 * @param options.deliverAs Delivery mode: "steer", "followUp", or "nextTurn"
	 */
	async sendCustomMessage<T = unknown>(
		message: Pick<CustomMessage<T>, "customType" | "content" | "display" | "details">,
		options?: { triggerTurn?: boolean; deliverAs?: "steer" | "followUp" | "nextTurn" },
	): Promise<void> {
		const appMessage = {
			role: "custom" as const,
			customType: message.customType,
			// Untyped extensions can pass null/missing content; normalize at ingestion.
			content: message.content ?? [],
			display: message.display,
			details: message.details,
			timestamp: Date.now(),
		} satisfies CustomMessage<T>;
		if (options?.deliverAs === "nextTurn") {
			this._pendingNextTurnMessages.push(appMessage);
		} else if (this.isStreaming && options?.triggerTurn !== false) {
			if (options?.deliverAs === "followUp") {
				this.agent.followUp(appMessage);
			} else {
				this.agent.steer(appMessage);
			}
		} else if (options?.triggerTurn) {
			if (this._isEmittingAgentSettled) {
				this._deferredSettledActions.push(async () => await this.sendCustomMessage(message, options));
				return;
			}
			await this._startRun({ messageType: "custom", message: appMessage });
		} else if (this.isStreaming) {
			// Appending now would put the message between an assistant tool call and its
			// result, which providers that validate message order reject on replay. Defer
			// to the end of the turn. Nothing is emitted yet: message events must not
			// describe messages the session tree does not contain.
			this._pendingCustomMessages.push(appMessage);
		} else {
			this._appendCustomMessage(appMessage);
		}
	}

	private _appendCustomMessage(appMessage: CustomMessage): void {
		this.sessionManager.appendCustomMessageEntry(
			appMessage.customType,
			appMessage.content,
			appMessage.display,
			appMessage.details,
		);
		this._refreshFinalizedContext();
		this._emit({ type: "message_start", message: appMessage });
		this._emit({ type: "message_end", message: appMessage });
	}

	/**
	 * Append custom messages queued while the agent was running.
	 * Called once the current turn's tool results are in agent state and session history.
	 */
	private _flushPendingCustomMessages(): void {
		if (this._pendingCustomMessages.length === 0) return;

		const pending = this._pendingCustomMessages;
		this._pendingCustomMessages = [];
		for (const appMessage of pending) {
			this._appendCustomMessage(appMessage);
		}
	}

	/**
	 * Send a user message to the agent. Always triggers a turn.
	 * When the agent is streaming, use deliverAs to specify how to queue the message.
	 *
	 * @param content User message content (string or content array)
	 * @param options.deliverAs Delivery mode when streaming: "steer" or "followUp"
	 * @param options.expandPromptTemplates Whether to dispatch extension commands and expand skill commands and prompt templates. Default: false.
	 */
	async sendUserMessage(
		content: string | (TextContent | ImageContent)[],
		options?: { deliverAs?: "steer" | "followUp"; expandPromptTemplates?: boolean },
	): Promise<void> {
		// Normalize content to text string + optional images
		let text: string;
		let images: ImageContent[] | undefined;

		if (typeof content === "string") {
			text = content;
		} else {
			const textParts: string[] = [];
			images = [];
			for (const part of content) {
				if (part.type === "text") {
					textParts.push(part.text);
				} else {
					images.push(part);
				}
			}
			text = textParts.join("\n");
			if (images.length === 0) images = undefined;
		}

		await this.prompt(text, {
			expandPromptTemplates: options?.expandPromptTemplates ?? false,
			streamingBehavior: options?.deliverAs,
			images,
			source: "extension",
		});
	}

	/**
	 * Clear all queued messages and return them.
	 * Useful for restoring to editor when user aborts.
	 * @returns Object with steering and followUp arrays
	 */
	clearQueue(): { steering: string[]; followUp: string[] } {
		const steering = [...this._steeringMessages];
		const followUp = [...this._followUpMessages];
		this._steeringMessages = [];
		this._followUpMessages = [];
		this.agent.clearAllQueues();
		this._emitQueueUpdate();
		return { steering, followUp };
	}

	/** Number of pending messages (includes both steering and follow-up) */
	get pendingMessageCount(): number {
		return this._steeringMessages.length + this._followUpMessages.length;
	}

	/** Get pending steering messages (read-only) */
	getSteeringMessages(): readonly string[] {
		return this._steeringMessages;
	}

	/** Get pending follow-up messages (read-only) */
	getFollowUpMessages(): readonly string[] {
		return this._followUpMessages;
	}

	get resourceLoader(): ResourceLoader {
		return this._resourceLoader;
	}

	/**
	 * Abort current operation and wait for agent to become idle.
	 */
	async abort(): Promise<void> {
		if (this._activeRunToken !== undefined) {
			this._agentRunAbortRequested = true;
		}
		for (const controller of [...this._promptPreflightAbortControllers]) {
			controller.abort();
		}
		this.abortRetry();
		this.abortCompaction();
		this.abortBranchSummary();
		if (this._isBeforeSettle) this._abortDuringBeforeSettle = true;
		this.agent.abort();
		await this.waitForIdle();
	}

	async waitForIdle(): Promise<void> {
		if (this.isIdle) {
			return;
		}
		await this._getIdleWaitPromise();
	}

	// =========================================================================
	// Model Management
	// =========================================================================

	private async _emitModelSelect(
		nextModel: Model<any>,
		previousModel: Model<any> | undefined,
		source: "set" | "cycle" | "restore",
	): Promise<void> {
		if (modelsAreEqual(previousModel, nextModel)) return;
		this._consecutiveThrashCompactions = 0;
		await this._extensionRunner.emit({
			type: "model_select",
			model: nextModel,
			previousModel,
			source,
		});
	}

	/**
	 * Set model directly.
	 * Validates that auth is configured and saves to the session transcript.
	 * Persists to global defaults only when options.persist is true.
	 * @throws Error if no auth is configured for the model
	 */
	async setModel(model: Model<any>, options: ModelMutationOptions = {}): Promise<void> {
		if (!(await this._modelRuntime.checkAuth(model.provider))) {
			throw new Error(`No API key for ${model.provider}/${model.id}`);
		}

		const previousModel = this.model;
		if (
			previousModel &&
			this.autoCompactionEnabled &&
			model.contextWindow > 0 &&
			previousModel.contextWindow > 0 &&
			model.contextWindow < previousModel.contextWindow
		) {
			const targetSettings = this.settingsManager.getCompactionSettings(model);
			const projection = this.sessionManager.buildSessionProjection();
			const currentTokens = estimateProjectedContextTokens(projection, this.sessionManager.getBranch()).tokens;
			if (currentTokens > model.contextWindow - targetSettings.reserveTokens) {
				try {
					await this.compact();
				} catch {
					// If compaction cannot run (e.g. session too small or already compacted), continue switching models.
				}
			}
		}

		const thinkingLevel = this._getThinkingLevelForModelSwitch(model);
		this.agent.state.model = model;
		// A model switch rebuilds the prompt cache the held summary was read from.
		this._precompute.invalidate();
		this.sessionManager.appendModelChange(model.provider, model.id);
		if (options.persist) {
			this.settingsManager.setDefaultModelAndProvider(model.provider, model.id);
			this._addPersistedDefaultToNonEmptyScope(model);
		}

		// Apply thinking level for the new model.
		// Per-model thinking level overrides take priority over the global default.
		// Model persistence does not implicitly rewrite the global thinking default.
		this.setThinkingLevel(thinkingLevel);

		await this._emitModelSelect(model, previousModel, "set");
	}

	private _addPersistedDefaultToNonEmptyScope(model: Model<any>): void {
		if (this._scopedModels.length === 0) return;
		if (this._scopedModels.some((scoped) => modelsAreEqual(scoped.model, model))) return;

		this._scopedModels = [...this._scopedModels, { model }];

		const enabledModels = this.settingsManager.getEnabledModels();
		if (!enabledModels?.length) return;

		const modelReference = `${model.provider}/${model.id}`;
		if (enabledModels.some((pattern) => pattern.toLowerCase() === modelReference.toLowerCase())) return;
		this.settingsManager.setEnabledModels([...enabledModels, modelReference]);
	}

	/**
	 * Cycle to next/previous model.
	 * Uses scoped models (from --models flag) if available, otherwise all available models.
	 * @param direction - "forward" (default) or "backward"
	 * @returns The new model info, or undefined if only one model available
	 */
	async cycleModel(
		direction: "forward" | "backward" = "forward",
		options: ModelMutationOptions = {},
	): Promise<ModelCycleResult | undefined> {
		if (this._scopedModels.length > 0) {
			return this._cycleScopedModel(direction, options);
		}
		return this._cycleAvailableModel(direction, options);
	}

	private async _cycleScopedModel(
		direction: "forward" | "backward",
		options: ModelMutationOptions,
	): Promise<ModelCycleResult | undefined> {
		const availableIds = new Set(
			this._modelRuntime.getAvailableSnapshot().map((model) => `${model.provider}\0${model.id}`),
		);
		const scopedModels = this._scopedModels.filter((scoped) =>
			availableIds.has(`${scoped.model.provider}\0${scoped.model.id}`),
		);
		const currentModel = this.model;
		const currentIndex = scopedModels.findIndex((sm) => modelsAreEqual(sm.model, currentModel));
		const nextIndex = getNextCycleIndex(currentIndex, scopedModels.length, direction);
		if (nextIndex === undefined) return undefined;
		const next = scopedModels[nextIndex];
		const thinkingLevel = this._getThinkingLevelForModelSwitch(next.model, next.thinkingLevel);

		// Apply model
		this.agent.state.model = next.model;
		this.sessionManager.appendModelChange(next.model.provider, next.model.id);
		if (options.persist) {
			this.settingsManager.setDefaultModelAndProvider(next.model.provider, next.model.id);
			this._addPersistedDefaultToNonEmptyScope(next.model);
		}

		// Apply thinking level for the new model.
		// - Explicit scoped model thinking level overrides defaults
		// - Per-model thinking level overrides take priority over the global default
		// setThinkingLevel clamps to model capabilities.
		// Model persistence does not implicitly rewrite the global thinking default.
		this.setThinkingLevel(thinkingLevel);

		await this._emitModelSelect(next.model, currentModel, "cycle");

		return { model: next.model, thinkingLevel: this.thinkingLevel, isScoped: true };
	}

	private async _cycleAvailableModel(
		direction: "forward" | "backward",
		options: ModelMutationOptions,
	): Promise<ModelCycleResult | undefined> {
		const availableModels = this._modelRuntime.getAvailableSnapshot();
		const currentModel = this.model;
		const currentIndex = availableModels.findIndex((m) => modelsAreEqual(m, currentModel));
		const nextIndex = getNextCycleIndex(currentIndex, availableModels.length, direction);
		if (nextIndex === undefined) return undefined;
		const nextModel = availableModels[nextIndex];

		const thinkingLevel = this._getThinkingLevelForModelSwitch(nextModel);
		this.agent.state.model = nextModel;
		this.sessionManager.appendModelChange(nextModel.provider, nextModel.id);
		if (options.persist) {
			this.settingsManager.setDefaultModelAndProvider(nextModel.provider, nextModel.id);
			this._addPersistedDefaultToNonEmptyScope(nextModel);
		}

		// Apply thinking level for the new model.
		// Model persistence does not implicitly rewrite the global thinking default.
		this.setThinkingLevel(thinkingLevel);

		await this._emitModelSelect(nextModel, currentModel, "cycle");

		return { model: nextModel, thinkingLevel: this.thinkingLevel, isScoped: false };
	}

	// =========================================================================
	// Thinking Level Management
	// =========================================================================

	/**
	 * Set thinking level.
	 * Clamps to model capabilities based on available thinking levels.
	 * Saves the clamped level to the session transcript only if the level actually changes.
	 * Persists the requested level to global defaults only when options.persist is true.
	 */
	setThinkingLevel(level: ThinkingLevel, options: ModelMutationOptions = {}): void {
		const availableLevels = this.getAvailableThinkingLevels();
		const effectiveLevel = availableLevels.includes(level) ? level : this._clampThinkingLevel(level, availableLevels);

		// Only persist if actually changing
		const previousLevel = this.agent.state.thinkingLevel;
		const isChanging = effectiveLevel !== previousLevel;

		this.agent.state.thinkingLevel = effectiveLevel;

		if (options.persist) {
			this.settingsManager.setDefaultThinkingLevel(level);
		}

		if (isChanging) {
			this.sessionManager.appendThinkingLevelChange(effectiveLevel);
			this._emit({ type: "thinking_level_changed", level: effectiveLevel });
			void this._extensionRunner.emit({
				type: "thinking_level_select",
				level: effectiveLevel,
				previousLevel,
			});
		}
	}

	/**
	 * Cycle to next thinking level.
	 * @returns New level, or undefined if model doesn't support thinking
	 */
	cycleThinkingLevel(options: ModelMutationOptions = {}): ThinkingLevel | undefined {
		if (!this.supportsThinking()) return undefined;

		const levels = this.getAvailableThinkingLevels();
		const currentIndex = levels.indexOf(this.thinkingLevel);
		const nextIndex = (currentIndex + 1) % levels.length;
		const nextLevel = levels[nextIndex];

		this.setThinkingLevel(nextLevel, options);
		return nextLevel;
	}

	/**
	 * Get available thinking levels for current model.
	 * The provider will clamp to what the specific model supports internally.
	 */
	getAvailableThinkingLevels(): ThinkingLevel[] {
		if (!this.model) return [...THINKING_LEVEL_OPTIONS];
		return getSupportedThinkingLevels(this.model) as ThinkingLevel[];
	}

	/**
	 * Check if current model supports thinking/reasoning.
	 */
	supportsThinking(): boolean {
		return !!this.model?.reasoning;
	}

	private _getThinkingLevelForModelSwitch(targetModel?: Model<any>, explicitLevel?: ThinkingLevel): ThinkingLevel {
		if (explicitLevel !== undefined) {
			return explicitLevel;
		}
		// Per-model default takes priority when switching to a model that has one
		if (targetModel) {
			const perModel = this.settingsManager.getModelThinkingLevel(targetModel.provider, targetModel.id);
			if (perModel !== undefined) {
				return perModel;
			}
		}
		return this.settingsManager.getDefaultThinkingLevel() ?? this.thinkingLevel ?? DEFAULT_THINKING_LEVEL;
	}

	private _clampThinkingLevel(level: ThinkingLevel, _availableLevels: ThinkingLevel[]): ThinkingLevel {
		return this.model ? (clampThinkingLevel(this.model, level) as ThinkingLevel) : "off";
	}

	// =========================================================================
	// Queue Mode Management
	// =========================================================================

	private syncQueueModesFromSettings(): void {
		this.agent.steeringMode = this.settingsManager.getSteeringMode();
		this.agent.followUpMode = this.settingsManager.getFollowUpMode();
	}

	/**
	 * Set steering message mode.
	 * Saves to settings.
	 */
	setSteeringMode(mode: "all" | "one-at-a-time"): void {
		this.agent.steeringMode = mode;
		this.settingsManager.setSteeringMode(mode);
	}

	/**
	 * Set follow-up message mode.
	 * Saves to settings.
	 */
	setFollowUpMode(mode: "all" | "one-at-a-time"): void {
		this.agent.followUpMode = mode;
		this.settingsManager.setFollowUpMode(mode);
	}

	// =========================================================================
	// Compaction
	// =========================================================================

	/** Generate Nycode's built-in compaction summary for manual and automatic compaction. */
	private async _runDefaultCompaction(
		preparation: CompactionPreparation,
		model: Model<any>,
		customInstructions: string | undefined,
		signal: AbortSignal,
		reason: "manual" | "threshold" | "overflow",
	): Promise<CompactionResult> {
		// experimental.layeredCompaction (audit findings 12 and 19): archive what is summarized, add the preservation
		// rules, and end the summary with the archive's outcome so a later recovery knows what it can rely on.
		if (!this._experimental("layeredCompaction"))
			return this._summarizeForCompaction(preparation, model, customInstructions, signal, reason);
		const sessionFile = this.sessionManager.getSessionFile();
		const archived = convertToLlm([...preparation.messagesToSummarize, ...preparation.turnPrefixMessages]);
		const outcome = recordArchive(sessionFile && archivePath(sessionFile), archived, preparation.tokensBefore);
		const rules = withPreservationRules(customInstructions);
		const result = await this._summarizeForCompaction(preparation, model, rules, signal, reason);
		return { ...result, summary: `${result.summary}\n\n${archiveNote(outcome)}` };
	}

	/** The summary of a compaction, from the cached prefix when that is on and possible, else as text. */
	private async _summarizeForCompaction(
		preparation: CompactionPreparation,
		model: Model<any>,
		customInstructions: string | undefined,
		signal: AbortSignal,
		reason: "manual" | "threshold" | "overflow",
	): Promise<CompactionResult> {
		// Resolve the request only when Nycode summarizes itself: routing may call models or fail.
		const request = await this._getSummarizationRequestAuth(model, signal);
		const retry = this.settingsManager.getRetrySettings();
		const callbacks = this._summarizationRetryCallbacks({ source: "compaction", reason });
		// Finding 22: reuse the session's cached prefix when the context still fits and the request
		// model is the session model (a virtual selection may route elsewhere). Falls back to text.
		let fallback: { reason: string; usage: Usage } | undefined;
		if (isCompactCacheReuseEnabled() && reason !== "overflow" && !isVirtualModel(model)) {
			try {
				let messages = this.sessionManager.buildSessionProjection().messages;
				if (this.agent.transformContext) messages = await this.agent.transformContext(messages, signal);
				const sessionRequest = { ...request, sessionId: this.agent.sessionId };
				return await compactWithCacheReuse(
					preparation,
					convertToLlm(messages),
					sessionRequest,
					customInstructions,
					signal,
					this.agent.streamFunction,
					retry,
					callbacks,
				);
			} catch (error) {
				// Fall back only where the textual request can do better (see CacheReuseSummaryError).
				if (signal.aborted || !(error instanceof CacheReuseSummaryError)) throw error;
				// The fallback stays, but not silently: the reason and the tokens of the lost attempt are kept (F-09).
				fallback = {
					reason: error.message,
					usage: error.usage,
				};
			}
		}
		const summarize = (current: CompactionPreparation) =>
			compact(
				current,
				request.model,
				request.apiKey,
				request.headers,
				customInstructions,
				signal,
				request.thinkingLevel,
				this.agent.streamFunction,
				request.env,
				retry,
				callbacks,
				undefined, // sessionId
			);
		const result = await (isCompactPtlRetryEnabled()
			? compactWithTrimRetry(preparation, summarize)
			: summarize(preparation));
		if (!fallback) return result;
		return {
			...result,
			usage: result.usage ? combineUsage(fallback.usage, result.usage) : result.usage,
			details: { ...(result.details as CompactionDetails), cacheReuseFallback: fallback.reason },
		};
	}

	private _clearManualCompactionState(): void {
		this._compactionAbortController = undefined;
		this._resolveIdleWaitIfIdle();
	}

	private _resetAutoCompactCircuitBreaker(): void {
		this._consecutiveAutoCompactFailures = 0;
		this._autoCompactCircuitBreakerWarned = false;
	}

	private _isAutoCompactCircuitBreakerTripped(reason: "overflow" | "threshold"): boolean {
		if (!shouldTripAutoCompactCircuitBreaker(this._consecutiveAutoCompactFailures)) {
			return false;
		}
		if (!this._autoCompactCircuitBreakerWarned) {
			this._autoCompactCircuitBreakerWarned = true;
			const warningMessage =
				"Auto-compaction paused after 3 consecutive failures. Run /compact manually or start a /new session to reset.";
			this._extensionUIContext?.notify(warningMessage, "warning");
			this._emit({
				type: "compaction_end",
				reason,
				result: undefined,
				aborted: false,
				willRetry: false,
				errorMessage: warningMessage,
			});
		}
		return true;
	}

	/** Append a hidden post-compaction context attachment with recent files, active skills, and active todos. */
	private _appendPostCompactionAttachment(entriesBeforeCompact: readonly SessionEntry[]): void {
		const activeSkills: PostCompactSkillInput[] = [];
		for (let i = 0; i < entriesBeforeCompact.length; i++) {
			const entry = entriesBeforeCompact[i];
			if (entry.type !== "message" || entry.message.role !== "user") continue;
			const parsed = parseSkillBlock(contentText(entry.message.content, ""));
			if (parsed) {
				activeSkills.push({
					name: parsed.name,
					content: parsed.content,
					invokedAt: entry.message.timestamp ?? i,
				});
			}
		}

		const activeTodos: PostCompactTodoItem[] = [];
		const latestTodoEntry = entriesBeforeCompact.findLast(
			(entry) => entry.type === "custom" && entry.customType === "nycode:todo",
		);
		if (
			latestTodoEntry &&
			latestTodoEntry.type === "custom" &&
			latestTodoEntry.data &&
			typeof latestTodoEntry.data === "object"
		) {
			const rawTodos = (latestTodoEntry.data as { todos?: unknown }).todos;
			if (Array.isArray(rawTodos)) {
				for (const item of rawTodos) {
					if (!item || typeof item !== "object") continue;
					const record = item as { id?: unknown; text?: unknown; content?: unknown; status?: unknown };
					const content =
						typeof record.text === "string"
							? record.text
							: typeof record.content === "string"
								? record.content
								: undefined;
					const status = typeof record.status === "string" ? record.status : undefined;
					if (content && status && status !== "completed" && status !== "cancelled") {
						activeTodos.push({
							...(record.id !== undefined ? { id: String(record.id) } : {}),
							content,
							status,
						});
					}
				}
			}
		}

		const activeGoal = activeGoalCondition(entriesBeforeCompact);
		const attachment = buildPostCompactionAttachment({
			entriesBeforeCompact,
			cwd: this._cwd,
			...(activeGoal ? { activeGoal } : {}),
			...(activeSkills.length > 0 ? { activeSkills } : {}),
			...(activeTodos.length > 0 ? { activeTodos } : {}),
		});
		if (!attachment.content) return;

		const entryId = this.sessionManager.appendCustomMessageEntry(POST_COMPACT_CUSTOM_TYPE, attachment.content, false);
		const entry = this.sessionManager.getEntry(entryId);
		if (entry) this._emit({ type: "entry_appended", entry });
	}

	/**
	 * Manually compact the session context.
	 *
	 * This is the manual entry point used by `/compact`, RPC, and extensions. It is
	 * separate from automatic threshold/overflow compaction, which enters through
	 * `_checkCompaction()` and `_runAutoCompaction()`. After preparation and the
	 * `session_before_compact` hook, both paths call the lower-level `compact()`
	 * function imported from `./compaction/index.ts`, unless the hook cancels or
	 * supplies a custom result.
	 *
	 * Aborts the current agent operation first. Manual compaction never retries or
	 * continues the interrupted agent turn.
	 *
	 * @param customInstructions Optional instructions for the compaction summary
	 */
	/** Merge caller custom instructions, PreCompact hook output, and `## Compact Instructions` sections. */
	private _mergeCompactionInstructions(
		callerInstructions: string | undefined,
		extensionInstructions: string | undefined,
	): string | undefined {
		const parts: string[] = [];
		const add = (value: string | undefined): void => {
			const trimmed = value?.trim();
			if (trimmed && !parts.includes(trimmed)) parts.push(trimmed);
		};
		add(extractCompactInstructions(this._resourceLoader.getAgentsFiles().agentsFiles));
		add(extensionInstructions);
		add(callerInstructions);
		return parts.length > 0 ? parts.join("\n\n") : undefined;
	}

	async compact(customInstructions?: string): Promise<CompactionResult> {
		return this._runManualCompaction(customInstructions);
	}

	/**
	 * Partially compact entries strictly before `firstKeptEntryId`, preserving recent
	 * messages from `firstKeptEntryId` through the current leaf without moving `leafId` backwards.
	 */
	async compactUpTo(firstKeptEntryId: string, customInstructions?: string): Promise<CompactionResult> {
		return this._runManualCompaction(customInstructions, firstKeptEntryId);
	}

	private async _runManualCompaction(
		customInstructions?: string,
		targetFirstKeptEntryId?: string,
		usePrecomputed = false,
	): Promise<CompactionResult> {
		this._consecutiveThrashCompactions = 0;
		await this.abort();
		this._compactionAbortController = new AbortController();
		this._emit({ type: "compaction_start", reason: "manual" });
		let fromExtension = false;
		let cancelledByExtension = false;

		try {
			const model = this.model;
			if (!model) {
				throw new Error(formatNoModelSelectedMessage(this._modelRuntime.getAvailableSnapshot().length > 0));
			}

			const settings = this.settingsManager.getCompactionSettings(model);
			const pathEntries = this.sessionManager.getBranch();

			const preparation =
				targetFirstKeptEntryId !== undefined
					? prepareCompactionUpTo(pathEntries, targetFirstKeptEntryId, settings)
					: prepareCompaction(pathEntries, settings);
			if (!preparation) {
				if (targetFirstKeptEntryId !== undefined) {
					throw new Error("Nothing to compact before the selected entry");
				}
				// Check why we can't compact
				const lastEntry = pathEntries[pathEntries.length - 1];
				if (lastEntry?.type === "compaction") {
					throw new Error("Already compacted");
				}
				throw new Error("Nothing to compact (session too small)");
			}

			let extensionCompaction: CompactionResult | undefined;
			let extensionInstructions: string | undefined;

			if (this._extensionRunner.hasHandlers("session_before_compact")) {
				const result = (await this._extensionRunner.emit({
					type: "session_before_compact",
					preparation,
					branchEntries: pathEntries,
					customInstructions,
					reason: "manual",
					willRetry: false,
					signal: this._compactionAbortController.signal,
				})) as SessionBeforeCompactResult | undefined;

				if (result?.cancel) {
					cancelledByExtension = true;
					throw new Error("Compaction cancelled");
				}

				if (result?.compaction) {
					extensionCompaction = result.compaction;
					fromExtension = true;
				}
				if (result?.customInstructions) {
					extensionInstructions = result.customInstructions;
				}
			}

			let summary: string;
			let firstKeptEntryId: string;
			let tokensBefore: number;
			let usage: Usage | undefined;
			let details: unknown;

			if (extensionCompaction) {
				// Extension provided compaction content
				summary = extensionCompaction.summary;
				firstKeptEntryId = extensionCompaction.firstKeptEntryId;
				tokensBefore = extensionCompaction.tokensBefore;
				usage = extensionCompaction.usage;
				details = extensionCompaction.details;
			} else {
				// Shared default summary generator, also used by automatic compaction. Only the idle path (no custom
				// instructions, no partial target) may apply the background summary.
				const mergedInstructions = this._mergeCompactionInstructions(customInstructions, extensionInstructions);
				const result =
					(usePrecomputed && !mergedInstructions ? this._precompute.take(this._precomputeHost) : undefined) ??
					(await this._runDefaultCompaction(
						preparation,
						model,
						mergedInstructions,
						this._compactionAbortController.signal,
						"manual",
					));
				summary = result.summary;
				firstKeptEntryId = result.firstKeptEntryId;
				tokensBefore = result.tokensBefore;
				usage = result.usage;
				details = result.details;
			}

			if (this._compactionAbortController.signal.aborted) {
				throw new Error("Compaction cancelled");
			}

			const compactionEntryId = this.sessionManager.appendCompaction(
				summary,
				firstKeptEntryId,
				tokensBefore,
				details,
				fromExtension,
				usage,
			);
			this._precompute.invalidate();
			this._resetAutoCompactCircuitBreaker();
			this._appendPostCompactionAttachment(pathEntries);
			this._refreshFinalizedContext();
			const estimatedTokensAfter = estimateMessagesTokens(this.sessionManager.buildSessionProjection().messages);
			this._consecutiveThrashCompactions = 0;

			// Get the saved compaction entry for the extension event
			const savedCompactionEntry = this.sessionManager.getEntry(compactionEntryId) as CompactionEntry | undefined;

			if (this._extensionRunner && savedCompactionEntry) {
				await this._extensionRunner.emit({
					type: "session_compact",
					compactionEntry: savedCompactionEntry,
					fromExtension,
					reason: "manual",
					willRetry: false,
				});
			}

			const compactionResult: CompactionResult = {
				summary,
				firstKeptEntryId,
				tokensBefore,
				estimatedTokensAfter,
				usage,
				details,
			};
			this._autoCompactBreaker.reset();
			// compaction_end listeners may submit queued prompts, so expose idle state before notifying them.
			this._clearManualCompactionState();
			this._emit({
				type: "compaction_end",
				reason: "manual",
				result: compactionResult,
				aborted: false,
				willRetry: false,
			});
			return compactionResult;
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			const aborted = this._compactionAbortController.signal.aborted || cancelledByExtension;
			const errorMessage = aborted ? undefined : `Compaction failed: ${message}`;
			this._clearManualCompactionState();
			this._emit({
				type: "compaction_end",
				reason: "manual",
				result: undefined,
				aborted,
				willRetry: false,
				errorMessage,
			});
			await this._emitSessionCompactFailed({
				reason: "manual",
				errorMessage,
				aborted,
				willRetry: false,
				fromExtension,
			});
			throw error;
		} finally {
			this._clearManualCompactionState();
		}
	}

	/**
	 * Cancel in-progress compaction (manual or auto).
	 */
	abortCompaction(): void {
		this._compactionAbortController?.abort();
		this._autoCompactionAbortController?.abort();
	}

	/**
	 * Cancel in-progress branch summarization.
	 */
	abortBranchSummary(): void {
		this._branchSummaryAbortController?.abort();
	}

	/**
	 * Dispatch automatic compaction after `agent_end` or before prompt submission.
	 * Manual compaction does not call this method; it enters through `compact()`.
	 *
	 * Automatic cases:
	 * 1. Overflow with retry: a context-overflow error or recoverable length stop;
	 *    remove the failed assistant message, compact, and retry the turn once.
	 * 2. Overflow without retry: a successful response exceeded the configured
	 *    context window; compact but preserve the completed response.
	 * 3. Threshold without retry: valid or estimated context usage crossed the
	 *    configured threshold; compact without retrying the completed response.
	 *
	 * Each case calls `_runAutoCompaction()`. After preparation and the
	 * `session_before_compact` hook, that method calls the lower-level `compact()`
	 * function imported from `./compaction/index.ts`, unless the hook cancels or
	 * supplies a custom result.
	 *
	 * @param assistantMessage The assistant message to check
	 * @param skipAbortedCheck If false, include aborted messages (for pre-prompt check). Default: true
	 * @returns Whether the post-run loop should call `agent.continue()` for overflow recovery or queued messages
	 */
	private async _checkCompaction(assistantMessage: AssistantMessage, skipAbortedCheck = true): Promise<boolean> {
		const settings = this.settingsManager.getCompactionSettings(this.model);
		if (!settings.enabled) return false;

		// Skip if message was aborted (user cancelled) - unless skipAbortedCheck is false
		if (skipAbortedCheck && assistantMessage.stopReason === "aborted") return false;

		// Skip overflow check if the message came from a different model.
		// This handles the case where user switched from a smaller-context model (e.g. opus)
		// to a larger-context model (e.g. codex) - the overflow error from the old model
		// shouldn't trigger compaction for the new model. Under a virtual selection, the
		// physical model that produced the message supplies the limits.
		const messageModel = this._modelForMessage(assistantMessage);
		const sameModel = messageModel !== undefined;
		const contextWindow = (messageModel ?? this.model)?.contextWindow ?? 0;

		// Skip compaction checks if this assistant message is older than the latest
		// compaction boundary. This prevents a stale pre-compaction usage/error
		// from retriggering compaction on the first prompt after compaction.
		const compactionEntry = getLatestCompactionEntry(this.sessionManager.getBranch());
		const assistantIsFromBeforeCompaction =
			compactionEntry !== null && assistantMessage.timestamp <= new Date(compactionEntry.timestamp).getTime();
		if (assistantIsFromBeforeCompaction) {
			return false;
		}

		// Automatic cases 1 and 2: context overflow.
		// A length stop is recoverable when output ended below the model's original desired limit,
		// independent of the configured context size or any context-clamped provider request limit.
		const currentProjection = this.sessionManager.buildSessionProjection();
		const assistantEntryId = this._findPersistedMessageEntryId(assistantMessage);
		const assistantIsProjected =
			assistantEntryId === undefined ||
			currentProjection.entries.some(
				(entry) =>
					entry.sourceEntry.id === assistantEntryId &&
					entry.messages.some((message) => message.role === "assistant"),
			);
		const branch = this.sessionManager.getBranch();
		const assistantIndex = assistantEntryId ? branch.findIndex((entry) => entry.id === assistantEntryId) : -1;
		const entriesAfterAssistant = assistantIndex >= 0 ? branch.slice(assistantIndex + 1) : [];
		const hasPostAssistantContextEdit = entriesAfterAssistant.some((entry) => entry.type === "context_edit");
		const latestAssistantEdit = entriesAfterAssistant
			.filter(
				(entry): entry is ContextEditEntry => entry.type === "context_edit" && entry.targetId === assistantEntryId,
			)
			.at(-1);
		const assistantRetainedForExplicitRecovery =
			assistantEntryId === undefined ||
			(!entriesAfterAssistant.some((entry) => entry.type === "compaction") &&
				latestAssistantEdit?.replacement !== null);
		const assistantUsageMatchesProjection = assistantIsProjected && !hasPostAssistantContextEdit;
		const explicitOverflow = assistantMessage.stopReason === "error" && isContextOverflow(assistantMessage);
		const contextOverflow =
			sameModel &&
			((explicitOverflow && assistantRetainedForExplicitRecovery) ||
				(assistantUsageMatchesProjection && isContextOverflow(assistantMessage, contextWindow)));
		if (explicitOverflow && assistantRetainedForExplicitRecovery && messageModel) {
			this._recordObservedCeiling(messageModel, currentProjection);
		}
		const recoverableLength =
			sameModel && assistantIsProjected && isRecoverableLength(assistantMessage, messageModel.maxTokens);
		if (contextOverflow || recoverableLength) {
			if (this._isAutoCompactCircuitBreakerTripped("overflow")) {
				return false;
			}
			const willRetry = assistantMessage.stopReason !== "stop";

			// Case 2: the response completed successfully. Compact, but do not retry because
			// agent.continue() cannot continue from a completed assistant response.
			if (!willRetry) {
				return await this._runAutoCompaction("overflow", false);
			}

			// experimental.imageOffloadOnOverflow: before compacting, drop the images of older turns once.
			if (contextOverflow && !this._imageOffloadAttempted && this._experimental("imageOffloadOnOverflow")) {
				const edits = planImageOffload(currentProjection);
				if (edits.length > 0) {
					this._imageOffloadAttempted = true;
					this._omitRecoveryAttempt(assistantMessage);
					for (const edit of edits) {
						const entry = this.sessionManager.getEntry(
							this.sessionManager.appendContextEdit(edit.targetId, { content: edit.content }),
						);
						if (entry) this._emit({ type: "entry_appended", entry });
					}
					this._refreshFinalizedContext();
					this._failedResponse = assistantMessage;
					return true;
				}
			}

			if (this._overflowRecoveryAttempted) {
				const errorMessage = contextOverflow
					? "Context overflow recovery failed after one compact-and-retry attempt. Try reducing context or switching to a larger-context model."
					: "Truncated response recovery failed after one compact-and-retry attempt.";
				this._emit({
					type: "compaction_end",
					reason: "overflow",
					result: undefined,
					aborted: false,
					willRetry: false,
					errorMessage,
				});
				await this._emitSessionCompactFailed({
					reason: "overflow",
					errorMessage,
					aborted: false,
					willRetry: false,
					fromExtension: false,
				});
				return false;
			}

			// Persistently omit the selected final attempt before post-run recovery compaction.
			this._overflowRecoveryAttempted = true;
			this._omitRecoveryAttempt(assistantMessage);
			const retry = await this._runAutoCompaction("overflow", willRetry);
			if (retry) this._failedResponse = assistantMessage;
			return retry;
		}

		// Case 3: threshold compaction without retry.
		// For error messages or all-zero usage messages, estimate from the last valid response.
		// This ensures sessions that hit persistent API errors (e.g. 529) or malformed zero-usage
		// responses can still compact and do not reset context accounting.
		let contextTokens: number;
		const projection = currentProjection;
		const hasContextEdits = projection.entries.some((entry) => entry.sourceEntry.type === "context_edit");
		const directContextTokens = assistantMessage.usage ? calculateContextTokens(assistantMessage.usage) : 0;
		if (hasContextEdits) {
			contextTokens = estimateProjectedContextTokens(projection, branch).tokens;
		} else if (assistantMessage.stopReason === "error" || directContextTokens === 0) {
			const messages = this.agent.state.messages;
			const estimate = estimateContextTokens(messages);
			// Without provider usage, estimate.tokens is the pure message-size estimate.
			// Only usage-backed estimates need the stale pre-compaction check.
			if (estimate.lastUsageIndex !== null) {
				// Verify the usage source is post-compaction. Kept pre-compaction messages
				// have stale usage reflecting the old (larger) context and would falsely
				// trigger compaction right after one just finished.
				const usageMsg = messages[estimate.lastUsageIndex];
				if (
					compactionEntry &&
					usageMsg.role === "assistant" &&
					(usageMsg as AssistantMessage).timestamp <= new Date(compactionEntry.timestamp).getTime()
				) {
					return false;
				}
			}
			contextTokens = estimate.tokens;
		} else {
			contextTokens = directContextTokens;
		}
		// The first context measured after a compaction decides whether the limit is within reach.
		if (contextTokens <= this._compactionLimit()) this._limitOutOfReach = false;
		else if (this._limitReachPending) this._limitOutOfReach = true;
		this._limitReachPending = false;
		const observedWindow = messageModel ? effectiveContextWindow(branch, messageModel) : contextWindow;
		const effectiveWindow = this._compactionWindow(observedWindow, settings.reserveTokens);
		if (shouldCompact(contextTokens, effectiveWindow, settings)) {
			if (this._isAutoCompactCircuitBreakerTripped("threshold")) {
				return false;
			}
			return await this._runThresholdCompactionGate(effectiveWindow, settings);
		}
		this._precompute.maybeStart(this._precomputeHost);
		this._consecutiveThrashCompactions = 0;
		return false;
	}

	/** The cache-reuse summary of the current branch for `_precompute`; never touches the UI or the transcript. */
	private async _precomputeSummary(signal: AbortSignal): Promise<CompactionResult> {
		const model = this.model;
		if (!model) throw new Error(formatNoModelSelectedMessage(this._modelRuntime.getAvailableSnapshot().length > 0));
		const preparation = prepareCompaction(
			this.sessionManager.getBranch(),
			this.settingsManager.getCompactionSettings(model),
		);
		if (!preparation) throw new Error("Nothing to compact");
		const request = await this._getSummarizationRequestAuth(model, signal);
		let messages = this.sessionManager.buildSessionProjection().messages;
		if (this.agent.transformContext) messages = await this.agent.transformContext(messages, signal);
		return compactWithCacheReuse(
			preparation,
			convertToLlm(messages),
			{ ...request, sessionId: this.agent.sessionId },
			undefined,
			signal,
			this.agent.streamFunction,
			this.settingsManager.getRetrySettings(),
		);
	}

	/**
	 * Shared threshold-compaction gate used across post-run, mid-run, and virtual-model paths:
	 * enforces the 3-attempt thrashing breaker and runs deterministic Stage-1 tool-result clearing
	 * before falling back to LLM summarization.
	 */
	private async _runThresholdCompactionGate(contextWindow: number, settings: CompactionSettings): Promise<boolean> {
		if (this._isAutoCompactCircuitBreakerTripped("threshold")) {
			return false;
		}
		const thresholdTokens = Math.max(1, contextWindow - settings.reserveTokens);
		if (this._consecutiveThrashCompactions >= 3) {
			const errorMessage =
				"Auto-compaction paused after 3 consecutive ineffective compactions. Run /compact <focus>, trim large tool output, or switch to a larger-context model.";
			this._emit({
				type: "compaction_end",
				reason: "threshold",
				result: undefined,
				aborted: false,
				willRetry: false,
				errorMessage,
			});
			await this._emitSessionCompactFailed({
				reason: "threshold",
				errorMessage,
				aborted: false,
				willRetry: false,
				fromExtension: false,
			});
			return false;
		}
		// Stage-1 deterministic pre-compaction tool-result clearing (fires only after threshold is crossed,
		// preserving 100% prompt-cache prefix on normal turns and avoiding LLM summarization when sufficient).
		// Defer to main's explicit opt-in shake/pruneToolResults strategies when enabled.
		if (
			process.env.NYCODE_COMPACT_CLEAR_TOOLS !== "0" &&
			!shakeEnabled() &&
			!this._experimental("pruneToolResults")
		) {
			const branch = this.sessionManager.getBranch();
			const clearPlan = planToolResultClearing(branch, settings, thresholdTokens);
			if (clearPlan.shouldApply) {
				this._precompute.invalidate();
				for (const edit of clearPlan.edits) {
					const editId = this.sessionManager.appendContextEdit(edit.targetId, edit.replacement);
					const entry = this.sessionManager.getEntry(editId);
					if (entry) this._emit({ type: "entry_appended", entry });
				}
				this._refreshFinalizedContext();
				this._consecutiveThrashCompactions = 0;
				return this.agent.hasQueuedMessages();
			}
		}
		return contextWindow !== this.model?.contextWindow
			? await this._runAutoCompaction("threshold", false, contextWindow)
			: await this._runAutoCompaction("threshold", false);
	}

	/**
	 * Execute threshold or overflow compaction. Manual compaction uses
	 * `AgentSession.compact()` instead. Both paths call the lower-level `compact()`
	 * function imported from `./compaction/index.ts` after preparation and extension
	 * interception.
	 *
	 * @param reason Automatic trigger selected by `_checkCompaction()`
	 * @param willRetry Whether to continue the interrupted turn after overflow compaction
	 * @param contextWindowOverride Optional routed/effective context window for threshold accounting
	 * @returns Whether the post-run loop should call `agent.continue()`
	 */
	private async _runAutoCompaction(
		reason: "overflow" | "threshold",
		willRetry: boolean,
		contextWindowOverride?: number,
	): Promise<boolean> {
		if (this._isAutoCompactCircuitBreakerTripped(reason)) {
			return false;
		}
		const model = this.model;
		const settings = this.settingsManager.getCompactionSettings(model);
		let abortController: AbortController | undefined;
		let started = false;
		let fromExtension = false;
		let cancelledByExtension = false;
		// Finding 07: threshold compaction passes the breaker; overflow recovery has its own one-attempt guard.
		const breakerDecision =
			reason === "threshold" && isAutoCompactBreakerEnabled() ? this._autoCompactBreaker.evaluate() : undefined;

		try {
			if (!model) {
				return false;
			}
			if (breakerDecision?.kind === "block") {
				if (this._autoCompactBreaker.shouldReportBlock())
					await this._reportAutoCompactBlocked(breakerDecision.message);
				return false;
			}
			// Shake first: when spilling old large tool results is enough, no summary call is paid.
			if (reason === "threshold" && shakeEnabled() && (await this._shakeLargeToolResults(model, settings))) {
				return false;
			}

			// experimental.pruneToolResults: cut old large tool results first; skip the summary when that suffices.
			if (reason === "threshold" && this._experimental("pruneToolResults") && this._pruneOldToolResults(model)) {
				return false;
			}

			const pathEntries = this.sessionManager.getBranch();
			const preparation = prepareCompaction(pathEntries, settings);
			if (!preparation) {
				return false;
			}

			abortController = new AbortController();
			this._autoCompactionAbortController = abortController;
			started = true;
			this._emit({ type: "compaction_start", reason });
			abortController.signal.throwIfAborted();

			let extensionCompaction: CompactionResult | undefined;
			let extensionInstructions: string | undefined;

			if (this._extensionRunner.hasHandlers("session_before_compact")) {
				const extensionResult = (await this._extensionRunner.emit({
					type: "session_before_compact",
					preparation,
					branchEntries: pathEntries,
					customInstructions: undefined,
					reason,
					willRetry,
					signal: abortController.signal,
				})) as SessionBeforeCompactResult | undefined;

				if (extensionResult?.cancel) {
					cancelledByExtension = true;
					throw new Error("Compaction cancelled");
				}

				if (extensionResult?.compaction) {
					extensionCompaction = extensionResult.compaction;
					fromExtension = true;
				}
				if (extensionResult?.customInstructions) {
					extensionInstructions = extensionResult.customInstructions;
				}
			}
			abortController.signal.throwIfAborted();

			let summary: string;
			let firstKeptEntryId: string;
			let tokensBefore: number;
			let usage: Usage | undefined;
			let details: unknown;

			if (extensionCompaction) {
				// Extension provided compaction content
				summary = extensionCompaction.summary;
				firstKeptEntryId = extensionCompaction.firstKeptEntryId;
				tokensBefore = extensionCompaction.tokensBefore;
				usage = extensionCompaction.usage;
				details = extensionCompaction.details;
			} else {
				// Shared default summary generator, also used by manual compaction. A still-valid background summary
				// replaces the request when no custom/extension/AGENTS compact instructions apply.
				const mergedInstructions = this._mergeCompactionInstructions(undefined, extensionInstructions);
				const compactResult =
					(reason === "threshold" && !mergedInstructions
						? this._precompute.take(this._precomputeHost)
						: undefined) ??
					(await this._runDefaultCompaction(
						preparation,
						model,
						mergedInstructions,
						abortController.signal,
						reason,
					));
				summary = compactResult.summary;
				firstKeptEntryId = compactResult.firstKeptEntryId;
				tokensBefore = compactResult.tokensBefore;
				usage = compactResult.usage;
				details = compactResult.details;
			}
			abortController.signal.throwIfAborted();

			const compactionEntryId = this.sessionManager.appendCompaction(
				summary,
				firstKeptEntryId,
				tokensBefore,
				details,
				fromExtension,
				usage,
			);
			this._precompute.invalidate();
			this._resetAutoCompactCircuitBreaker();
			this._appendPostCompactionAttachment(pathEntries);
			this._refreshFinalizedContext();
			const estimatedTokensAfter = estimateMessagesTokens(this.sessionManager.buildSessionProjection().messages);
			if (reason === "threshold") {
				const effectiveWindow =
					contextWindowOverride ?? this._compactionWindow(model.contextWindow, settings.reserveTokens);
				const thresholdTokens = Math.max(1, effectiveWindow - settings.reserveTokens);
				const reducedFraction = tokensBefore > 0 ? (tokensBefore - estimatedTokensAfter) / tokensBefore : 1;
				if (estimatedTokensAfter >= thresholdTokens || reducedFraction < 0.05) {
					this._consecutiveThrashCompactions += 1;
				} else {
					this._consecutiveThrashCompactions = 0;
				}
			}

			// Get the saved compaction entry for the extension event
			const savedCompactionEntry = this.sessionManager.getEntry(compactionEntryId) as CompactionEntry | undefined;

			if (this._extensionRunner && savedCompactionEntry) {
				await this._extensionRunner.emit({
					type: "session_compact",
					compactionEntry: savedCompactionEntry,
					fromExtension,
					reason,
					willRetry,
				});
			}

			const result: CompactionResult = {
				summary,
				firstKeptEntryId,
				tokensBefore,
				estimatedTokensAfter,
				usage,
				details,
			};
			this._emit({ type: "compaction_end", reason, result, aborted: false, willRetry });
			if (breakerDecision?.kind === "allow") this._autoCompactBreaker.recordSuccess(breakerDecision);
			// What compaction kept is already over the limit: stop before the next request compacts again.
			this._limitOutOfReach = estimatedTokensAfter > this._compactionLimit();
			this._limitReachPending = true;

			if (willRetry) return true;

			// Auto-compaction can complete while follow-up/steering/custom messages are waiting.
			// Continue once so queued messages are delivered.
			return this.agent.hasQueuedMessages();
		} catch (error) {
			const message = error instanceof Error ? error.message : "compaction failed";
			const aborted = abortController?.signal.aborted === true || cancelledByExtension;
			if (started && !aborted) this._autoCompactBreaker.recordFailure();
			if (started) {
				if (!aborted) {
					this._consecutiveAutoCompactFailures++;
				}
				const errorMessage = aborted
					? undefined
					: reason === "overflow"
						? `Context overflow recovery failed: ${message}`
						: `Auto-compaction failed: ${message}`;
				this._emit({
					type: "compaction_end",
					reason,
					result: undefined,
					aborted,
					willRetry: false,
					errorMessage,
				});
				await this._emitSessionCompactFailed({
					reason,
					errorMessage,
					aborted,
					willRetry: false,
					fromExtension,
				});
			}
			return false;
		} finally {
			if (this._autoCompactionAbortController === abortController) {
				this._autoCompactionAbortController = undefined;
			}
			this._resolveIdleWaitIfIdle();
		}
	}

	/** Surface a blocked auto-compaction once, through the same events as a failed one. */
	private async _reportAutoCompactBlocked(errorMessage: string): Promise<void> {
		this._emit({
			type: "compaction_end",
			reason: "threshold",
			result: undefined,
			aborted: false,
			willRetry: false,
			errorMessage,
		});
		await this._emitSessionCompactFailed({
			reason: "threshold",
			errorMessage,
			aborted: false,
			willRetry: false,
			fromExtension: false,
		});
	}

	/**
	 * Toggle auto-compaction setting.
	 */
	setAutoCompactionEnabled(enabled: boolean): void {
		this.settingsManager.setCompactionEnabled(enabled);
	}

	/** Whether auto-compaction is enabled */
	get autoCompactionEnabled(): boolean {
		return this.settingsManager.getCompactionEnabled();
	}

	async bindExtensions(bindings: ExtensionBindings): Promise<void> {
		if (bindings.uiContext !== undefined) {
			this._extensionUIContext = bindings.uiContext;
		}
		if (bindings.mode !== undefined) {
			this._extensionMode = bindings.mode;
		}
		if (bindings.commandContextActions !== undefined) {
			this._extensionCommandContextActions = bindings.commandContextActions;
		}
		if (bindings.abortHandler !== undefined) {
			this._extensionAbortHandler = bindings.abortHandler;
		}
		if (bindings.shutdownHandler !== undefined) {
			this._extensionShutdownHandler = bindings.shutdownHandler;
		}
		if (bindings.onError !== undefined) {
			this._extensionErrorListener = bindings.onError;
		}

		this._extensionsBound = true;
		this._applyExtensionBindings(this._extensionRunner);
		await this._extensionRunner.emit(this._sessionStartEvent);
		this._extensionRunner.reportUnhandledMcpServers();
		await this.extendResourcesFromExtensions(this._sessionStartEvent.reason === "reload" ? "reload" : "startup");
	}

	private async extendResourcesFromExtensions(reason: "startup" | "reload"): Promise<void> {
		if (!this._extensionRunner.hasHandlers("resources_discover")) {
			return;
		}

		const { skillPaths, promptPaths, themePaths } = await this._extensionRunner.emitResourcesDiscover(
			this._cwd,
			reason,
		);

		if (skillPaths.length === 0 && promptPaths.length === 0 && themePaths.length === 0) {
			return;
		}

		const extensionPaths: ResourceExtensionPaths = {
			skillPaths: this.buildExtensionResourcePaths(skillPaths),
			promptPaths: this.buildExtensionResourcePaths(promptPaths),
			themePaths: this.buildExtensionResourcePaths(themePaths),
		};

		this._resourceLoader.extendResources(extensionPaths);
		this._rebuildSystemPrompt(this.getActiveToolNames());
	}

	private buildExtensionResourcePaths(entries: Array<{ path: string; extensionPath: string }>): Array<{
		path: string;
		metadata: { source: string; scope: "temporary"; origin: "top-level"; baseDir?: string };
	}> {
		return entries.map((entry) => {
			const source = this.getExtensionSourceLabel(entry.extensionPath);
			const baseDir = isSyntheticPath(entry.extensionPath) ? undefined : dirname(entry.extensionPath);
			return {
				path: entry.path,
				metadata: {
					source,
					scope: "temporary",
					origin: "top-level",
					baseDir,
				},
			};
		});
	}

	private getExtensionSourceLabel(extensionPath: string): string {
		if (isSyntheticPath(extensionPath)) {
			return `extension:${extensionPath.replace(/[<>]/g, "")}`;
		}
		const base = basename(extensionPath);
		const name = base.replace(/\.(ts|js)$/, "");
		return `extension:${name}`;
	}

	private _applyExtensionBindings(runner: ExtensionRunner): void {
		runner.setUIContext(this._extensionUIContext, this._extensionMode);
		runner.bindCommandContext(this._extensionCommandContextActions);

		this._extensionErrorUnsubscriber?.();
		this._extensionErrorUnsubscriber = this._extensionErrorListener
			? runner.onError(this._extensionErrorListener)
			: undefined;
	}

	private _refreshCurrentModelFromRegistry(): void {
		const currentModel = this.model;
		if (!currentModel) {
			return;
		}

		const refreshedModel = this._modelRuntime.getModel(currentModel.provider, currentModel.id);
		if (!refreshedModel || refreshedModel === currentModel) {
			return;
		}

		this.agent.state.model = refreshedModel;
	}

	private _bindExtensionCore(runner: ExtensionRunner): void {
		const getCommands = (): SlashCommandInfo[] => {
			const extensionCommands: SlashCommandInfo[] = runner.getRegisteredCommands().map((command) => ({
				name: command.invocationName,
				description: command.description,
				source: "extension",
				sourceInfo: command.sourceInfo,
			}));

			const templates: SlashCommandInfo[] = this.promptTemplates.map((template) => ({
				name: template.name,
				description: template.description,
				source: "prompt",
				sourceInfo: template.sourceInfo,
			}));

			const skills: SlashCommandInfo[] = this._resourceLoader
				.getSkills()
				.skills.filter((skill) => skill.userInvocable !== false)
				.map((skill) => ({
					name: `skill:${skill.name}`,
					description: skill.description,
					source: "skill",
					sourceInfo: skill.sourceInfo,
				}));

			return [...extensionCommands, ...templates, ...skills];
		};

		runner.bindCore(
			{
				sendMessage: (message, options) => {
					this.sendCustomMessage(message, options).catch((err) => {
						runner.emitError({
							extensionPath: "<runtime>",
							event: "send_message",
							error: err instanceof Error ? err.message : String(err),
						});
					});
				},
				sendUserMessage: (content, options) => {
					this.sendUserMessage(content, options).catch((err) => {
						runner.emitError({
							extensionPath: "<runtime>",
							event: "send_user_message",
							error: err instanceof Error ? err.message : String(err),
						});
					});
				},
				appendEntry: (customType, data) => {
					const entryId = this.sessionManager.appendCustomEntry(customType, data);
					const entry = this.sessionManager.getEntry(entryId);
					if (entry) {
						this._emit({ type: "entry_appended", entry });
					}
				},
				appendUsage: ({ kind, provider, model, usage, note }) => {
					const entry = this.sessionManager.appendUsage(kind, provider, model, usage, note);
					this._emit({ type: "entry_appended", entry });
					this._syncRemainingBudgetEnv();
				},
				setSessionName: (name, options) => {
					this.setSessionName(name, options);
				},
				getSessionName: () => {
					return this.sessionManager.getSessionName();
				},
				setLabel: (entryId, label) => {
					this.sessionManager.appendLabelChange(entryId, label);
				},
				getActiveTools: () => this.getActiveToolNames(),
				getAllTools: () => this.getAllTools(),
				getSettings: () => this.settingsManager.getSettings(),
				setActiveTools: (toolNames) => this.setActiveToolsByName(toolNames),
				refreshTools: () => this._refreshToolRegistry(),
				getCommands,
				setModel: async (model) => {
					if (!this._modelRuntime.hasConfiguredAuth(model.provider)) return false;
					await this.setModel(model);
					return true;
				},
				getThinkingLevel: () => this.thinkingLevel,
				setThinkingLevel: (level) => this.setThinkingLevel(level),
			},
			{
				getModel: () => this.model,
				getScopedModels: () => this._scopedModels,
				isIdle: () => this.isIdle,
				isProjectTrusted: () => this.settingsManager.isProjectTrusted(),
				getSignal: () => this.agent.signal,
				abort: () => {
					if (this._extensionAbortHandler) {
						this._extensionAbortHandler();
						return;
					}
					void this.abort();
				},
				hasPendingMessages: () => this.pendingMessageCount > 0,
				shutdown: () => {
					this._extensionShutdownHandler?.();
				},
				getContextUsage: () => this.getContextUsage(),
				compact: (options) => {
					void (async () => {
						try {
							const firstKeptEntryId = (options as { firstKeptEntryId?: string } | undefined)?.firstKeptEntryId;
							const result = firstKeptEntryId
								? await this.compactUpTo(firstKeptEntryId, options?.customInstructions)
								: await this.compact(options?.customInstructions);
							options?.onComplete?.(result);
						} catch (error) {
							const err = error instanceof Error ? error : new Error(String(error));
							options?.onError?.(err);
						}
					})();
				},
				getSystemPrompt: () => this.systemPrompt,
				getSystemPromptOptions: () => this._baseSystemPromptOptions,
				executeTool: (callerId, name, args, options) => this._executeNestedToolCall(callerId, name, args, options),
				getCallableTools: () => this._getCallableTools(),
				completeSideQuestion: (question, options) => this.completeSideQuestion(question, options),
			},
			{
				registerProvider: (name, config) => {
					this._modelRuntime.registerProvider(name, config);
					this._refreshCurrentModelFromRegistry();
				},
				registerNativeProvider: (provider) => {
					this._modelRuntime.registerNativeProvider(provider);
					this._refreshCurrentModelFromRegistry();
				},
				unregisterProvider: (name) => {
					this._modelRuntime.unregisterProvider(name);
					this._refreshCurrentModelFromRegistry();
				},
				registerVirtualModel: (definition) => {
					this._modelRuntime.registerVirtualModel(definition);
					this._refreshCurrentModelFromRegistry();
				},
				unregisterVirtualModel: (provider, id) => {
					this._modelRuntime.unregisterVirtualModel(provider, id);
					this._refreshCurrentModelFromRegistry();
				},
			},
		);
	}

	private _refreshToolRegistry(options?: { activeToolNames?: string[]; includeAllExtensionTools?: boolean }): void {
		// Tools that were already activated on registration. A tool whose exposure changes to
		// `direct` or `model-only` (for example from `hidden`) is activated like a new tool.
		const previousActivatedOnRegistration = new Set(
			[...this._toolRegistry.keys()].filter((name) => this._isActivatedOnRegistration(name)),
		);
		const previousActiveToolNames = this.getActiveToolNames();
		const allowedTools = this._allowedTools;

		const registeredTools = this._extensionRunner.getAllRegisteredTools();
		const allCustomTools = [
			...registeredTools,
			...this._customTools.map((definition) => ({
				definition,
				sourceInfo: createSyntheticSourceInfo(`<sdk:${definition.name}>`, { source: "sdk" }),
			})),
		].filter((tool) => this._isAllowedTool(tool.definition.name));
		const definitionRegistry = new Map<string, ToolDefinitionEntry>(
			Array.from(this._baseToolDefinitions.entries())
				.filter(([name]) => this._isAllowedTool(name))
				.map(([name, definition]) => [
					name,
					{
						definition,
						sourceInfo: createSyntheticSourceInfo(`${BUILTIN_PATH_PREFIX}${name}`, { source: "builtin" }),
					},
				]),
		);
		for (const tool of allCustomTools) {
			definitionRegistry.set(tool.definition.name, {
				definition: tool.definition,
				sourceInfo: tool.sourceInfo,
			});
		}
		this._toolDefinitions = definitionRegistry;
		this._toolPromptSnippets = new Map(
			Array.from(definitionRegistry.values())
				.map(({ definition }) => {
					const snippet = this._normalizePromptSnippet(definition.promptSnippet);
					return snippet ? ([definition.name, snippet] as const) : undefined;
				})
				.filter((entry): entry is readonly [string, string] => entry !== undefined),
		);
		this._toolPromptGuidelines = new Map(
			Array.from(definitionRegistry.values())
				.map(({ definition }) => {
					const guidelines = this._normalizePromptGuidelines(definition.promptGuidelines);
					return guidelines.length > 0 ? ([definition.name, guidelines] as const) : undefined;
				})
				.filter((entry): entry is readonly [string, string[]] => entry !== undefined),
		);
		const runner = this._extensionRunner;
		const wrappedExtensionTools = wrapRegisteredTools(allCustomTools, runner);
		const wrappedBuiltInTools = wrapRegisteredTools(
			Array.from(this._baseToolDefinitions.values())
				.filter((definition) => this._isAllowedTool(definition.name))
				.map((definition) => ({
					definition,
					sourceInfo: createSyntheticSourceInfo(`${BUILTIN_PATH_PREFIX}${definition.name}`, {
						source: "builtin",
					}),
				})),
			runner,
		);

		const toolRegistry = new Map(wrappedBuiltInTools.map((tool) => [tool.name, tool]));
		for (const tool of wrappedExtensionTools as AgentTool[]) {
			toolRegistry.set(tool.name, tool);
		}
		this._toolRegistry = toolRegistry;
		// Claude spellings (`Bash`, `MultiEdit`) resolve to the registered tools, only when no tool has that exact name.
		this.agent.toolNameAliases = buildToolNameAliases(toolRegistry.keys());

		const nextActiveToolNames = (
			options?.activeToolNames ? [...options.activeToolNames] : [...previousActiveToolNames]
		).filter((name) => this._isAllowedTool(name));

		if (allowedTools) {
			for (const toolName of this._toolRegistry.keys()) {
				// Naming or matching a tool activates it even when it is not active by default. MCP tools
				// kept registered without being named stay inactive.
				if (allowedTools(toolName) && this._isDeclarable(toolName)) {
					nextActiveToolNames.push(toolName);
				}
			}
		} else if (options?.includeAllExtensionTools) {
			for (const tool of wrappedExtensionTools) {
				if (this._isActivatedOnRegistration(tool.name)) nextActiveToolNames.push(tool.name);
			}
		} else if (!options?.activeToolNames) {
			for (const toolName of this._toolRegistry.keys()) {
				if (!previousActivatedOnRegistration.has(toolName) && this._isActivatedOnRegistration(toolName)) {
					nextActiveToolNames.push(toolName);
				}
			}
		}
		// Pending tools that are registered now become active.
		nextActiveToolNames.push(...this._pendingToolNames);

		this._setActiveTools([...new Set(nextActiveToolNames)]);
	}

	/** Whether activating the tool declares it to the model. */
	private _isDeclarable(name: string): boolean {
		const exposure = this._getToolExposure(name);
		return exposure === "direct" || exposure === "model-only";
	}

	/** Whether registering the tool activates it, which declares it to the model. */
	private _isActivatedOnRegistration(name: string): boolean {
		return this._isDeclarable(name) && this._toolDefinitions.get(name)?.definition.defaultActive !== false;
	}

	private _buildRuntime(options: {
		activeToolNames?: string[];
		flagValues?: Map<string, boolean | string>;
		includeAllExtensionTools?: boolean;
	}): void {
		const autoResizeImages = this.settingsManager.getImageAutoResize();
		const shellCommandPrefix = this.settingsManager.getShellCommandPrefix();
		const shellPath = this.settingsManager.getShellPath();
		const previousSandbox = this._sandboxRuntime;
		if (previousSandbox) {
			if (getActiveSandboxRuntime() === previousSandbox) {
				setActiveSandboxRuntime(undefined);
			}
			void previousSandbox.dispose();
		}
		this._sandboxRuntime = new SandboxRuntime({
			cwd: this._cwd,
			shellPath,
		});
		setActiveSandboxRuntime(this._sandboxRuntime);
		// The runtime sandbox (sandbox.enabled) spawns its own wrapped shell; otherwise the local operations apply the
		// opt-in bash wrap (sandbox.mode), so the two never nest.
		const sandboxedBashOperations = this._sandboxRuntime.wrapBashOperations(
			createLocalBashOperations({ shellPath, sandbox: () => this.settingsManager.getNycodeSettings().sandbox }),
		);
		const getReadBeforeEditMode = (): ReadBeforeEditMode =>
			this.settingsManager.getNycodeSettings().tools.edit.requireReadBeforeEdit;
		const baseToolDefinitions = this._baseToolsOverride
			? Object.fromEntries(
					Object.entries(this._baseToolsOverride).map(([name, tool]) => [
						name,
						createToolDefinitionFromAgentTool(tool),
					]),
				)
			: createAllToolDefinitions(this._cwd, {
					read: { autoResizeImages, fileReadState: this._fileReadState },
					// nycode: K8 background-on-timeout comes from the resolved Nycode settings
					grep: { searchV2: this._experimental("searchV2") },
					find: { searchV2: this._experimental("searchV2") },
					bash: {
						commandPrefix: shellCommandPrefix,
						shellPath,
						operations: sandboxedBashOperations,
						backgroundOnTimeout: this.settingsManager.getNycodeSettings().tools.bash.backgroundOnTimeout,
						sandbox: () => this.settingsManager.getNycodeSettings().sandbox,
						defaultTimeoutMs: this.settingsManager.getNycodeSettings().tools.timeouts.bash,
					},
					edit: {
						fileReadState: this._fileReadState,
						readBeforeEditMode: getReadBeforeEditMode,
						missHint: this._experimental("editMissHint"),
					},
					write: {
						fileReadState: this._fileReadState,
						readBeforeEditMode: getReadBeforeEditMode,
					},
				});

		this._baseToolDefinitions = new Map(
			Object.entries(baseToolDefinitions).map(([name, tool]) => [name, tool as ToolDefinition]),
		);

		const extensionsResult = this._resourceLoader.getExtensions();
		if (options.flagValues) {
			for (const [name, value] of options.flagValues) {
				extensionsResult.runtime.flagValues.set(name, value);
			}
		}

		this._extensionRunner = new ExtensionRunner(
			extensionsResult.extensions,
			extensionsResult.runtime,
			this._cwd,
			this.sessionManager,
			new ModelRegistry(this._modelRuntime),
		);
		this._extensionRunner.setToolCallTimeoutMs(
			this.settingsManager.getNycodeSettings().tools.timeouts.extension_tool_call,
		);
		if (this._extensionRunnerRef) {
			this._extensionRunnerRef.current = this._extensionRunner;
		}
		this._bindExtensionCore(this._extensionRunner);
		this._applyExtensionBindings(this._extensionRunner);
		const compactUpToHandler: CompactUpToHandler = (firstKeptEntryId, customInstructions) =>
			this.compactUpTo(firstKeptEntryId, customInstructions);
		this._compactUpToHandler = compactUpToHandler;
		setCompactUpToHandler(compactUpToHandler);

		const defaultActiveToolNames = this._baseToolsOverride
			? Object.keys(this._baseToolsOverride)
			: ["read", "bash", "edit", "write"];
		const baseActiveToolNames = options.activeToolNames ?? defaultActiveToolNames;
		this._refreshToolRegistry({
			activeToolNames: baseActiveToolNames,
			includeAllExtensionTools: options.includeAllExtensionTools,
		});
	}

	async reload(options?: { beforeSessionStart?: () => void | Promise<void> }): Promise<void> {
		if (this.isStreaming) {
			throw new Error("Wait for the current response to finish before reloading.");
		}
		if (this.isCompacting) {
			throw new Error("Wait for compaction to finish before reloading.");
		}

		const oldRunner = this._extensionRunner;
		const previousFlagValues = oldRunner.getFlagValues();
		await emitSessionShutdownEvent(oldRunner, { type: "session_shutdown", reason: "reload" });
		oldRunner.invalidate();
		const getDefaultTools = () =>
			this._usesDefaultTools
				? applyToolModifiers(
						this.settingsManager.getDefaultTools() ?? DEFAULT_TOOL_NAMES,
						this._defaultToolModifiers,
					)
				: [];
		const previousDefaultTools = new Set(getDefaultTools());
		await this.settingsManager.reload();
		this.syncQueueModesFromSettings();
		resetApiProviders();
		await this._resourceLoader.reload();
		// Activate tools newly added to defaultTools. Removed ones stay active, and tools disabled
		// during the session stay disabled unless the setting newly adds them.
		const addedDefaultTools = getDefaultTools().filter((name) => !previousDefaultTools.has(name));
		// Tools the new extensions register later, such as MCP tools, are pending until then.
		for (const name of this.getActiveToolNames()) this._pendingToolNames.add(name);
		this._restoredToolNames = new Set(this.getActiveToolNames());
		this._buildRuntime({
			activeToolNames: [...this.getActiveToolNames(), ...addedDefaultTools],
			flagValues: previousFlagValues,
			includeAllExtensionTools: true,
		});

		if (this._extensionsBound) {
			await options?.beforeSessionStart?.();
			await this._extensionRunner.emit({ type: "session_start", reason: "reload" });
			this._extensionRunner.reportUnhandledMcpServers();
			await this.extendResourcesFromExtensions("reload");
		}
	}

	// =========================================================================
	// Auto-Retry
	// =========================================================================

	/**
	 * Replace old large tool results with their head and tail (context edits). Returns true when the
	 * context is under the compaction threshold afterwards, so no summary is needed.
	 */
	private _pruneOldToolResults(model: Model<any>): boolean {
		const settings = this.settingsManager.getCompactionSettings(model);
		const edits = planToolResultPrune(this.sessionManager.buildSessionProjection(), settings.keepRecentTokens);
		if (edits.length === 0) return false;
		for (const edit of edits) {
			const entry = this.sessionManager.getEntry(
				this.sessionManager.appendContextEdit(edit.targetId, { content: edit.content }),
			);
			if (entry) this._emit({ type: "entry_appended", entry });
		}
		this._refreshFinalizedContext();
		return !this._exceedsCompactionThreshold(model, this.sessionManager.buildSessionProjection());
	}

	/** Whether an eval-gated feature is on (settings.json `experimental.*` or its NYCODE_EXP_* variable). */
	private _experimental(feature: ExperimentalFeature): boolean {
		return experimentalEnabled(this.settingsManager.getSettings(), process.env, feature);
	}

	/**
	 * Check if an error is retryable (overloaded, rate limit, server errors).
	 * Context overflow errors are NOT retryable (handled by compaction instead).
	 */
	private _isRetryableError(message: AssistantMessage): boolean {
		// Context overflow is handled by compaction, not retry.
		if (isContextOverflow(message, (this._modelForMessage(message) ?? this.model)?.contextWindow ?? 0)) return false;
		// A media size/count rejection repeats on every retry of the same payload; compaction does not
		// help either (isContextOverflow excludes it), so the error goes straight to the user.
		if (isMediaPayloadRejected(message)) return false;
		return isRetryableAssistantError(message);
	}

	private _isAnomalousEmptyCompletion(message: AssistantMessage): boolean {
		if (message.stopReason !== "stop") return false;
		const usage = message.usage;
		if ((usage?.output ?? 0) > 0) return false;
		const retryNonZeroInputEmpty = process.env.NYCODE_EMPTY_COMPLETION_RETRY === "1";
		if (
			!retryNonZeroInputEmpty &&
			((usage?.input ?? 0) > 0 || (usage?.cacheRead ?? 0) > 0 || (usage?.totalTokens ?? 0) > 0)
		) {
			return false;
		}
		for (const block of message.content) {
			if (block.type === "toolCall") return false;
			if (block.type === "text" && block.text.trim().length > 0) return false;
			if (block.type === "thinking" && (block.redacted === true || block.thinking.trim().length > 0)) return false;
		}
		return true;
	}

	private _isInvalidSignedReasoningError(message: AssistantMessage): boolean {
		if (message.stopReason !== "error" || !message.errorMessage) return false;
		return isInvalidSignedReasoningText(message.errorMessage);
	}

	private _repairInvalidSignedReasoning(failedMessage: AssistantMessage): boolean {
		const failedEntryId = this._findPersistedMessageEntryId(failedMessage);
		const projection = this.sessionManager.buildSessionProjection();
		let repairedCount = 0;

		for (const item of projection.entries) {
			if (item.sourceEntry.id === failedEntryId) continue;
			if (item.messages.length !== 1) continue;
			const msg = item.messages[0];
			if (msg?.role !== "assistant") continue;
			const assistant = msg as AssistantMessage;
			const hasThinking = assistant.content.some((block) => block.type === "thinking");
			if (!hasThinking) continue;

			const filtered = assistant.content.filter((block) => block.type !== "thinking");
			const sanitized: AssistantMessage = {
				...assistant,
				content: filtered.length > 0 ? filtered : [{ type: "text", text: "(reasoning omitted)" }],
			};
			const editId = this.sessionManager.appendContextEdit(item.sourceEntry.id, sanitized);
			const appended = this.sessionManager.getEntry(editId);
			if (appended) this._emit({ type: "entry_appended", entry: appended });
			repairedCount++;
		}

		if (repairedCount === 0) return false;
		this._omitRecoveryAttempt(failedMessage);
		this._failedResponse = failedMessage;
		return true;
	}

	/**
	 * Retry policy + callbacks shared by compaction and branch-summary summarization calls.
	 * Uses the same `settings.retry` budget/backoff as agent-turn retries so a single transient
	 * stream drop no longer fails the whole operation. `source` carries the context
	 * the TUI needs to render the retry and recreate the underlying indicator.
	 */
	private _summarizationRetryCallbacks(
		source: { source: "branchSummary" } | { source: "compaction"; reason: "manual" | "threshold" | "overflow" },
	): RetryCallbacks {
		return {
			onRetryScheduled: (attempt, maxAttempts, delayMs, errorMessage) => {
				this._emit({
					type: "summarization_retry_scheduled",
					attempt,
					maxAttempts,
					delayMs,
					errorMessage,
				});
			},
			onRetryAttemptStart: () => {
				this._emit({
					type: "summarization_retry_attempt_start",
					...source,
				});
			},
			onRetryFinished: () => {
				this._emit({ type: "summarization_retry_finished" });
			},
		};
	}

	private _finishCancelledRetry(): void {
		if (this._retryAttempt === 0) return;
		const attempt = this._retryAttempt;
		this._retryAttempt = 0;
		this._emit({
			type: "auto_retry_end",
			success: false,
			attempt,
			finalError: "Retry cancelled",
		});
	}

	/**
	 * Prepare a retryable error for continuation with exponential backoff.
	 * @returns true if the caller should continue the agent, false otherwise
	 */
	private async _prepareRetry(message: AssistantMessage): Promise<boolean> {
		const settings = this.settingsManager.getRetrySettings();
		if (!settings.enabled) {
			return false;
		}

		this._retryAttempt++;

		if (this._retryAttempt > settings.maxRetries) {
			// Preserve the completed attempt count so post-run handling can emit the final failure.
			this._retryAttempt--;
			return false;
		}

		const delayMs = retryDelayMs(settings, this._retryAttempt);

		this._emit({
			type: "auto_retry_start",
			attempt: this._retryAttempt,
			maxAttempts: settings.maxRetries,
			delayMs,
			errorMessage: message.errorMessage || "Unknown error",
		});

		// Keep the failed attempt in raw history while durably omitting it from model projection.
		this._omitRecoveryAttempt(message);

		// Wait with exponential backoff (abortable)
		this._retryAbortController = new AbortController();
		try {
			await sleep(delayMs, this._retryAbortController.signal);
		} catch {
			// Aborted during sleep - emit end event so UI can clean up
			this._finishCancelledRetry();
			return false;
		} finally {
			this._retryAbortController = undefined;
		}

		return true;
	}

	/**
	 * Cancel in-progress retry.
	 */
	abortRetry(): void {
		this._retryAbortController?.abort();
	}

	/** Whether auto-retry is currently in progress */
	get isRetrying(): boolean {
		return this._retryAbortController !== undefined;
	}

	/** Whether auto-retry is enabled */
	get autoRetryEnabled(): boolean {
		return this.settingsManager.getRetryEnabled();
	}

	/**
	 * Toggle auto-retry setting.
	 */
	setAutoRetryEnabled(enabled: boolean): void {
		this.settingsManager.setRetryEnabled(enabled);
	}

	// =========================================================================
	// Bash Execution
	// =========================================================================

	/**
	 * Execute a bash command.
	 * Adds result to agent context and session.
	 * @param command The bash command to execute
	 * @param onChunk Optional streaming callback for output
	 * @param options.excludeFromContext If true, command output won't be sent to LLM (!! prefix)
	 * @param options.id Optional identifier included in bash execution update events
	 * @param options.operations Custom BashOperations for remote execution
	 */
	/**
	 * Evaluate user-initiated `!command` / RPC `bash` calls against declarative and native deny rules
	 * before extension hooks run (Achado 20 Breach 3).
	 */
	async gateUserBashCall(command: string): Promise<{ block: true; reason?: string } | undefined> {
		const result = await gateUserBash(command, { runner: this._extensionRunner }, this.sessionManager.getCwd());
		if (result?.block) {
			return { block: true, reason: result.reason };
		}
		return undefined;
	}

	async executeBash(
		command: string,
		onChunk?: (chunk: string) => void,
		options?: { excludeFromContext?: boolean; id?: string; operations?: BashOperations },
	): Promise<BashResult> {
		this._idleCompaction.onUserActivity();
		const abortController = new AbortController();
		this._bashAbortControllers.add(abortController);

		// Apply command prefix if configured (e.g., "shopt -s expand_aliases" for alias support)
		const prefix = this.settingsManager.getShellCommandPrefix();
		const shellPath = this.settingsManager.getShellPath();
		const resolvedCommand = prefix ? `${prefix}\n${command}` : command;
		const localOps = createLocalBashOperations({ shellPath });
		const effectiveOperations =
			options?.operations ?? (this._sandboxRuntime ? this._sandboxRuntime.wrapBashOperations(localOps) : localOps);

		try {
			const result = await executeBashWithOperations(
				resolvedCommand,
				this.sessionManager.getCwd(),
				effectiveOperations,
				{
					onChunk: (delta) => {
						onChunk?.(delta);
						this._emit({ type: "bash_execution_update", id: options?.id, delta });
					},
					signal: abortController.signal,
				},
			);

			this.recordBashResult(command, result, options);
			return result;
		} finally {
			this._bashAbortControllers.delete(abortController);
		}
	}

	/**
	 * Record a bash execution result in session history.
	 * Used by executeBash and by extensions that handle bash execution themselves.
	 */
	recordBashResult(command: string, result: BashResult, options?: { excludeFromContext?: boolean }): void {
		const bashMessage: BashExecutionMessage = {
			role: "bashExecution",
			command,
			output: result.output,
			exitCode: result.exitCode,
			cancelled: result.cancelled,
			truncated: result.truncated,
			fullOutputPath: result.fullOutputPath,
			...(result.fullOutputError === undefined ? {} : { fullOutputError: result.fullOutputError }),
			timestamp: Date.now(),
			excludeFromContext: options?.excludeFromContext,
		};

		// If agent is streaming, defer adding to avoid breaking tool_use/tool_result ordering
		if (this.isStreaming) {
			// Queue for later - will be flushed on agent_end
			this._pendingBashMessages.push(bashMessage);
		} else {
			this.sessionManager.appendMessage(bashMessage);
			this._refreshFinalizedContext();
		}
	}

	/**
	 * Cancel running bash command.
	 */
	abortBash(): void {
		for (const abortController of [...this._bashAbortControllers]) {
			abortController.abort();
		}
	}

	/** Whether a bash command is currently running */
	get isBashRunning(): boolean {
		return this._bashAbortControllers.size > 0;
	}

	/** Whether there are pending bash messages waiting to be flushed */
	get hasPendingBashMessages(): boolean {
		return this._pendingBashMessages.length > 0;
	}

	/**
	 * Flush pending bash messages to agent state and session.
	 * Called after agent turn completes to maintain proper message ordering.
	 */
	private _flushPendingBashMessages(): void {
		if (this._pendingBashMessages.length === 0) return;

		for (const bashMessage of this._pendingBashMessages) {
			this.sessionManager.appendMessage(bashMessage);
		}
		this._pendingBashMessages = [];
		this._refreshFinalizedContext();
	}

	// =========================================================================
	// Session Management
	// =========================================================================

	/**
	 * Set a display name for the current session.
	 */
	setSessionName(name: string, options?: { source?: "auto" | "user" }): void {
		this.sessionManager.appendSessionInfo(name, { source: options?.source ?? "user" });
		const event = { type: "session_info_changed", name: this.sessionManager.getSessionName() } as const;
		this._emit(event);
		void this._extensionRunner.emit(event);
	}

	// =========================================================================
	// Tree Navigation
	// =========================================================================

	/**
	 * Navigate to a different node in the session tree.
	 * Unlike fork() which creates a new session file, this stays in the same file.
	 *
	 * @param targetId The entry ID to navigate to
	 * @param options.summarize Whether user wants to summarize abandoned branch
	 * @param options.customInstructions Custom instructions for summarizer
	 * @param options.replaceInstructions If true, customInstructions replaces the default prompt
	 * @param options.label Label to attach to the branch summary entry
	 * @param options.reason "retract" when Esc drops an unanswered prompt (passed to session_before_tree handlers)
	 * @returns Result with editorText (if user message) and cancelled status
	 */
	async navigateTree(
		targetId: string,
		options: {
			summarize?: boolean;
			customInstructions?: string;
			replaceInstructions?: boolean;
			label?: string;
			reason?: "retract";
		} = {},
	): Promise<{ editorText?: string; cancelled: boolean; aborted?: boolean; summaryEntry?: BranchSummaryEntry }> {
		if (this.isStreaming || this._promptPreflightCount > 0) {
			throw new Error("Wait for the current response to finish before navigating the session tree.");
		}
		if (this.isCompacting) {
			throw new Error(
				"Wait for the current compaction or tree navigation to finish before navigating the session tree.",
			);
		}

		const oldLeafId = this.sessionManager.getLeafId();
		const targetEntry = this.sessionManager.getEntry(targetId);
		if (!targetEntry) {
			throw new Error(`Entry ${targetId} not found`);
		}
		const { newLeafId, editorText } = resolveTreeNavigationTarget(targetEntry);

		// No-op only when the selected entry is the leaf and stays the leaf. A user or custom message at the
		// leaf moves it to the parent; one whose parent is the leaf still returns its text for the editor.
		if (targetId === oldLeafId && newLeafId === targetId) {
			return { cancelled: false };
		}
		this._autoCompactBreaker.reset();
		this._consecutiveThrashCompactions = 0;

		// Model required for summarization
		if (options.summarize && !this.model) {
			throw new Error("No model available for summarization");
		}

		// Collect entries to summarize (from old leaf to the common ancestor with the new leaf). A selected
		// user or custom message leaves the context too, so it is summarized with the rest of the branch.
		const { entries: entriesToSummarize, commonAncestorId } = collectEntriesForBranchSummary(
			this.sessionManager,
			oldLeafId,
			newLeafId,
		);

		// Prepare event data - mutable so extensions can override
		let customInstructions = options.customInstructions;
		let replaceInstructions = options.replaceInstructions;
		let label = options.label;

		const preparation: TreePreparation = {
			targetId,
			oldLeafId,
			commonAncestorId,
			entriesToSummarize,
			userWantsSummary: options.summarize ?? false,
			customInstructions,
			replaceInstructions,
			label,
			reason: options.reason,
		};

		// Set up abort controller for summarization
		const abortController = new AbortController();
		this._branchSummaryAbortController = abortController;

		try {
			let extensionSummary: { summary: string; details?: unknown; usage?: Usage } | undefined;
			let fromExtension = false;

			// Emit session_before_tree event
			if (this._extensionRunner.hasHandlers("session_before_tree")) {
				const result = (await this._extensionRunner.emit({
					type: "session_before_tree",
					preparation,
					signal: abortController.signal,
				})) as SessionBeforeTreeResult | undefined;

				if (result?.cancel) {
					return { cancelled: true };
				}

				if (result?.summary && options.summarize) {
					extensionSummary = result.summary;
					fromExtension = true;
				}

				// Allow extensions to override instructions and label
				if (result?.customInstructions !== undefined) {
					customInstructions = result.customInstructions;
				}
				if (result?.replaceInstructions !== undefined) {
					replaceInstructions = result.replaceInstructions;
				}
				if (result?.label !== undefined) {
					label = result.label;
				}
			}

			// Run default summarizer if needed
			let summaryText: string | undefined;
			let summaryDetails: unknown;
			let summaryUsage: Usage | undefined;
			if (options.summarize && entriesToSummarize.length > 0 && !extensionSummary) {
				const signal = abortController.signal;
				const branchSummarySettings = this.settingsManager.getBranchSummarySettings();
				const result = await generateBranchSummary(entriesToSummarize, {
					...(await this._getSummarizationRequestAuth(this.model!, signal)),
					signal,
					customInstructions,
					replaceInstructions,
					reserveTokens: branchSummarySettings.reserveTokens,
					streamFn: this.agent.streamFunction,
					retry: this.settingsManager.getRetrySettings(),
					callbacks: this._summarizationRetryCallbacks({ source: "branchSummary" }),
				});
				if (result.aborted) {
					return { cancelled: true, aborted: true };
				}
				if (result.error) {
					throw new Error(result.error);
				}
				summaryText = result.summary;
				summaryUsage = result.usage;
				summaryDetails = {
					readFiles: result.readFiles || [],
					modifiedFiles: result.modifiedFiles || [],
				};
			} else if (extensionSummary) {
				summaryText = extensionSummary.summary;
				summaryDetails = extensionSummary.details;
				summaryUsage = extensionSummary.usage;
			}

			// Switch leaf (with or without summary)
			// Summary is attached at the navigation target position (newLeafId), not the old branch
			let summaryEntry: BranchSummaryEntry | undefined;
			if (summaryText) {
				// Create summary at target position (can be null for root)
				const summaryId = this.sessionManager.branchWithSummary(
					newLeafId,
					summaryText,
					summaryDetails,
					fromExtension,
					summaryUsage,
				);
				summaryEntry = this.sessionManager.getEntry(summaryId) as BranchSummaryEntry;

				// Attach label to the summary entry
				if (label) {
					this.sessionManager.appendLabelChange(summaryId, label);
				}
			} else if (newLeafId === null) {
				// No summary, navigating to root - reset leaf
				this.sessionManager.resetLeaf();
			} else {
				// No summary, navigating to non-root
				this.sessionManager.branch(newLeafId);
			}

			// Attach label to target entry when not summarizing (no summary entry to label)
			if (label && !summaryText) {
				this.sessionManager.appendLabelChange(targetId, label);
			}

			// Update finalized context from the canonical session projection.
			this._refreshFinalizedContext();
			this._restoreToolsFromTranscript();
			this._idleCompaction.onSessionSwitch();
			this._precompute.onSessionSwitch();

			// The selected context is installed; session_tree handlers may now prompt or navigate again.
			this._branchSummaryAbortController = undefined;
			await this._extensionRunner.emit({
				type: "session_tree",
				newLeafId: this.sessionManager.getLeafId(),
				oldLeafId,
				summaryEntry,
				fromExtension: summaryText ? fromExtension : undefined,
			});

			// Emit to custom tools

			return { editorText, cancelled: false, summaryEntry };
		} finally {
			// A navigation started from session_tree owns the controller now; do not clear it.
			if (this._branchSummaryAbortController === abortController) {
				this._branchSummaryAbortController = undefined;
			}
			this._resolveIdleWaitIfIdle();
		}
	}

	/**
	 * Get all user messages from session for fork selector.
	 */
	getUserMessagesForForking(): Array<{ entryId: string; text: string }> {
		const entries = this.sessionManager.getEntries();
		const result: Array<{ entryId: string; text: string }> = [];

		for (const entry of entries) {
			if (entry.type !== "message") continue;
			if (entry.message.role !== "user") continue;

			const text = contentText(entry.message.content, "");
			if (text) {
				result.push({ entryId: entry.id, text });
			}
		}

		return result;
	}

	/**
	 * Get session statistics. Aggregates over ALL session entries (including
	 * history that was compacted away), so token/cost totals reflect what was
	 * actually billed across the session.
	 */
	getSessionStats(): SessionStats {
		let userMessages = 0;
		let assistantMessages = 0;
		let toolResults = 0;
		let totalMessages = 0;
		let toolCalls = 0;
		const entries = this.sessionManager.getEntries();
		const usageTotals = getTotalSessionUsage(entries);

		for (const entry of entries) {
			if (entry.type !== "message") continue;
			totalMessages++;
			const message = entry.message;
			if (message.role === "user") {
				userMessages++;
			} else if (message.role === "toolResult") {
				toolResults++;
			} else if (message.role === "assistant") {
				assistantMessages++;
				const assistantMsg = message as AssistantMessage;
				if (Array.isArray(assistantMsg.content)) {
					toolCalls += assistantMsg.content.filter((c) => c.type === "toolCall").length;
				}
			}
		}

		return {
			sessionFile: this.sessionFile,
			sessionId: this.sessionId,
			userMessages,
			assistantMessages,
			toolCalls,
			toolResults,
			totalMessages,
			tokens: {
				input: usageTotals.input,
				output: usageTotals.output,
				cacheRead: usageTotals.cacheRead,
				cacheWrite: usageTotals.cacheWrite,
				total: usageTotals.input + usageTotals.output + usageTotals.cacheRead + usageTotals.cacheWrite,
			},
			cost: usageTotals.cost,
			contextUsage: this.getContextUsage(),
		};
	}

	getContextUsage(): ContextUsage | undefined {
		const model = this._limitsModel();
		if (!model) return undefined;

		const contextWindow = model.contextWindow ?? 0;
		if (contextWindow <= 0) return undefined;

		// After compaction, the last assistant usage reflects pre-compaction context size.
		// We can only trust usage from an assistant that responded after the latest compaction.
		// If no such assistant exists, context token count is unknown until the next LLM response.
		const projection = this.sessionManager.buildSessionProjection();
		const branch = this.sessionManager.getBranch();
		const latestCompaction = getLatestCompactionEntry(branch);
		// experimental.anchoredContextDelta: estimate from the last usage plus a signed delta instead of "unknown".
		const anchored = experimentalEnabled(this.settingsManager.getSettings(), process.env, "anchoredContextDelta");

		if (latestCompaction && !anchored) {
			const projectedAssistants = new Set(
				projection.entries.flatMap((entry) =>
					entry.messages.some(
						(message) =>
							message.role === "assistant" &&
							message.stopReason !== "aborted" &&
							message.stopReason !== "error" &&
							calculateContextTokens(message.usage) > 0,
					)
						? [entry.sourceEntry.id]
						: [],
				),
			);
			const compactionIndex = branch.findIndex((entry) => entry.id === latestCompaction.id);
			const hasPostCompactionUsage = branch
				.slice(compactionIndex + 1)
				.some((entry) => projectedAssistants.has(entry.id));
			if (!hasPostCompactionUsage) return { tokens: null, contextWindow, percent: null };
		}

		const estimate = estimateProjectedContextTokens(projection, branch, { anchored });
		const percent = (estimate.tokens / contextWindow) * 100;

		return {
			tokens: estimate.tokens,
			contextWindow,
			percent,
		};
	}

	getContextUsageBreakdown(): RpcContextUsageBreakdown | undefined {
		const usage = this.getContextUsage();
		const maxTokens = usage?.contextWindow ?? this._limitsModel()?.contextWindow ?? 0;
		if (maxTokens <= 0) return undefined;

		const estimateText = (text: string): number => (text.length > 0 ? Math.ceil(text.length / 4) : 0);
		const systemTokens = estimateText(this.systemPrompt);
		const activeToolNames = new Set(this.getActiveToolNames());
		const toolsTokens = this.getAllTools()
			.filter((tool) => activeToolNames.has(tool.name))
			.reduce((sum, tool) => {
				const schema = tool.parameters ? JSON.stringify(tool.parameters) : "";
				return sum + estimateText(tool.name) + estimateText(tool.description ?? "") + estimateText(schema);
			}, 0);
		const skillsTokens = this._resourceLoader
			.getSkills()
			.skills.reduce((sum, skill) => sum + estimateText(skill.name) + estimateText(skill.description ?? ""), 0);
		const projectContextTokens = this._resourceLoader
			.getAgentsFiles()
			.agentsFiles.reduce((sum, file) => sum + estimateText(file.content), 0);

		let messagesTokens = 0;
		let toolResultsTokens = 0;
		const projection = this.sessionManager.buildSessionProjection();
		for (const msg of projection.messages) {
			const est = estimateTokens(msg);
			if (msg.role === "toolResult") {
				toolResultsTokens += est;
			} else {
				messagesTokens += est;
			}
		}

		const autoCompactEnabled = this.autoCompactionEnabled;
		const compactionSettings = this.settingsManager.getCompactionSettings(this.model);
		const autoCompactThreshold = autoCompactEnabled
			? Math.max(
					0,
					this._compactionWindow(maxTokens, compactionSettings.reserveTokens) - compactionSettings.reserveTokens,
				)
			: null;

		return {
			totalTokens: usage?.tokens ?? null,
			maxTokens,
			percentage: usage?.percent ?? null,
			categories: {
				system: systemTokens,
				tools: toolsTokens,
				projectContext: projectContextTokens,
				skills: skillsTokens,
				messages: messagesTokens,
				toolResults: toolResultsTokens,
			},
			autoCompactThreshold,
			autoCompactEnabled,
		};
	}

	/**
	 * Export session to HTML.
	 * @param outputPath Optional output path (defaults to session directory)
	 * @param options Optional export presentation settings
	 * @returns Path to exported file
	 */
	async exportToHtml(outputPath?: string, options: { themeName?: string } = {}): Promise<string> {
		const themeName = [options.themeName, this.settingsManager.getTheme()].find(
			(candidate) => candidate !== undefined && getThemeByName(candidate) !== undefined,
		);

		// Create tool renderer if we have an extension runner (for custom tool HTML rendering)
		const toolRenderer: ToolHtmlRenderer = createToolHtmlRenderer({
			getToolRenderers: (name) =>
				this._extensionRunner.resolveToolRenderers(name, () => this.getToolDefinition(name)),
			theme,
			cwd: this.sessionManager.getCwd(),
		});

		return await exportSessionToHtml(this.sessionManager, this.state, {
			outputPath,
			themeName,
			toolRenderer,
		});
	}

	/**
	 * Export the current session branch to a JSONL file.
	 * Writes the session header followed by all entries on the current branch path.
	 * @param outputPath Target file path. If omitted, generates a timestamped file in cwd.
	 * @returns The resolved output file path.
	 */
	exportToJsonl(outputPath?: string): string {
		return exportSessionToJsonl(this.sessionManager, outputPath);
	}

	/**
	 * Ask the current model to describe what went wrong in this session for a bug report.
	 * Used when the user declines to share the transcript itself.
	 */
	async summarizeForBugReport(options: { hint?: string; signal: AbortSignal }): Promise<string> {
		const model = this.model;
		if (!model) {
			throw new Error("No model selected");
		}
		return generateBugReportSummary({
			...(await this._getSummarizationRequestAuth(model, options.signal)),
			messages: this.messages,
			hint: options.hint,
			signal: options.signal,
			streamFn: this.agent.streamFunction,
			retry: this.settingsManager.getRetrySettings(),
			sessionId: this.sessionId,
		});
	}

	// =========================================================================
	// Utilities
	// =========================================================================

	/**
	 * Get text content of the last assistant reply.
	 * Useful for /copy command.
	 * @returns Text content, or undefined if no assistant message exists or the last reply has no text
	 */
	getLastAssistantText(): string | undefined {
		const lastAssistant = this.messages
			.slice()
			.reverse()
			.find((m) => {
				if (m.role !== "assistant") return false;
				const msg = m as AssistantMessage;
				// Skip messages without text from a turn that did not end normally: aborted, failed or only
				// calling tools (#12119). A reply that ended normally stays the last reply even without text.
				if (msg.stopReason !== "stop" && !msg.content.some((c) => c.type === "text" && c.text.trim())) return false;
				return true;
			});

		if (!lastAssistant) return undefined;

		let text = "";
		for (const content of (lastAssistant as AssistantMessage).content) {
			if (content.type === "text") {
				text += content.text;
			}
		}

		return text.trim() || undefined;
	}

	// =========================================================================
	// Extension System
	// =========================================================================

	createReplacedSessionContext(): ReplacedSessionContext {
		const context = Object.defineProperties(
			{},
			Object.getOwnPropertyDescriptors(this._extensionRunner.createCommandContext()),
		) as ReplacedSessionContext;
		context.sendMessage = (message, options) => this.sendCustomMessage(message, options);
		context.sendUserMessage = (content, options) => this.sendUserMessage(content, options);
		return context;
	}

	/**
	 * Check if extensions have handlers for a specific event type.
	 */
	hasExtensionHandlers(eventType: string): boolean {
		return this._extensionRunner.hasHandlers(eventType);
	}

	/**
	 * Get the extension runner (for setting UI context and error handlers).
	 */
	get extensionRunner(): ExtensionRunner {
		return this._extensionRunner;
	}
}
