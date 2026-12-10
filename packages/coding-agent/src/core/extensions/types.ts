// The extension API's types, defined in ./types/**. This module stays their one import path (ADR-0025): about 900
// importers, most of them upstream-derived files, and the public path through ./index.ts and src/index.ts.

export type { AgentToolResult, ToolExecutionMode } from "@nycode/agent-core";
export type { ExecOptions, ExecResult } from "../exec/exec.ts";
export type { KeybindingsManager } from "../keybindings/keybindings.ts";
export type { CacheWarmingDecisionEvent, CacheWarmingDecisionEventResult } from "../prompt-cache/cache-warmer.ts";
export type { BuildSystemPromptOptions, NormalizedBuildSystemPromptOptions } from "../prompts/system-prompt.ts";
export type { ExtensionAPI } from "./types/api.ts";
export type {
	CompactOptions,
	ContextUsage,
	ExecuteToolOptions,
	ExtensionCommandContext,
	ExtensionContext,
	ExtensionMode,
	ExtensionToolContext,
	ReplacedSessionContext,
} from "./types/context.ts";
export type {
	AgentActivityOutcome,
	AgentBeforeSettleEvent,
	BeforeAgentStartCustomEvent,
	BeforeAgentStartEvent,
	BeforeAgentStartUserEvent,
	BeforeProviderHeadersEvent,
	BeforeProviderRequestEvent,
	BoundaryContextPreview,
	BoundaryResult,
	ContextEvent,
	ContextWithSystemEvent,
	InputEvent,
	InputEventResult,
	InputSource,
	MessageEndEvent,
	MessageStartEvent,
	MessageUpdateEvent,
	ModelFallbackEvent,
	SessionBoundaryDraft,
	ToolExecutionEndEvent,
	ToolExecutionStartEvent,
	ToolExecutionUpdateEvent,
	TurnEndEvent,
	TurnStartEvent,
	UIPromptKind,
	UserBashEvent,
} from "./types/events/agent.ts";
export type {
	BeforeAgentStartEventResult,
	ContextEventResult,
	MessageEndEventResult,
	SessionBeforeCompactResult,
	SessionBeforeForkResult,
	SessionBeforeSwitchResult,
	SessionBeforeTreeResult,
	ToolCallEventResult,
	ToolResultEventResult,
	UserBashEventResult,
} from "./types/events/results.ts";
export type {
	ProjectTrustContext,
	ProjectTrustEvent,
	ProjectTrustEventResult,
	ResourcesDiscoverEvent,
	ResourcesDiscoverResult,
	SessionBeforeCompactEvent,
	SessionBeforeForkEvent,
	SessionBeforeSwitchEvent,
	SessionBeforeTreeEvent,
	SessionCompactEvent,
	SessionCompactFailedEvent,
	SessionEvent,
	SessionShutdownEvent,
	SessionStartEvent,
	TreePreparation,
} from "./types/events/session.ts";
export {
	isBashToolResult,
	isToolCallEventType,
	type ToolCallEvent,
	type ToolResultEvent,
} from "./types/events/tool-call-and-result.ts";
export type { ExtensionEvent } from "./types/events/union.ts";
export type {
	ExtensionMiddlewareControl,
	ExtensionOrigin,
	ExtensionOriginSource,
	ExtensionTier,
	ManagedExtensionPolicy,
	MarketplaceMatcher,
} from "./types/origin-and-policy.ts";
export type {
	ExtensionVirtualModel,
	ProviderChatModelConfig,
	ProviderConfig,
} from "./types/provider-config.ts";
export type {
	EntryRenderer,
	MarkdownMessageType,
	MarkdownTransformContext,
	MarkdownTransformer,
	MarkdownTransformerOptions,
	MessageRenderer,
	MessageRenderOptions,
} from "./types/rendering.ts";
export type {
	ExtensionActions,
	ExtensionCommandContextActions,
	ExtensionContextActions,
	UsageRecord,
} from "./types/runtime/actions.ts";
export type { ExtensionFactory, InlineExtension } from "./types/runtime/factory.ts";
export type {
	Extension,
	ExtensionFlag,
	ExtensionShortcut,
	LoadExtensionsResult,
	RegisteredCommand,
	RegisteredTool,
	ResolvedCommand,
} from "./types/runtime/registrations.ts";
export type { ExtensionError, ExtensionRuntime } from "./types/runtime/state.ts";
export {
	defineTool,
	type ToolAnnotations,
	type ToolDefinition,
	type ToolExposure,
	type ToolInfo,
	type ToolLoadout,
	type ToolLoadoutChanges,
	type ToolNamespace,
	type ToolRenderContext,
	type ToolRendererResolver,
	type ToolRenderers,
	type ToolRenderResultOptions,
} from "./types/tool-definition.ts";
export type {
	AutocompleteProviderFactory,
	EditorFactory,
	ExtensionUIContext,
	ExtensionUIDialogOptions,
	ExtensionWidgetOptions,
	KeybindingHints,
	WorkingIndicatorOptions,
} from "./types/ui-context.ts";
