/**
 * Extension system for lifecycle events and custom tools.
 */

export type { SlashCommandInfo } from "../resources/slash-commands.ts";
export {
	createExtensionRuntime,
	loadExtensionFromFactory,
} from "./loader.ts";
export type { ShutdownHandler } from "./runner/state.ts";
export type { ExtensionErrorListener } from "./runner.ts";
export { ExtensionRunner } from "./runner.ts";
export type {
	AgentActivityOutcome,
	// Re-exports
	AgentToolResult,
	AutocompleteProviderFactory,
	BeforeAgentStartEvent,
	BoundaryContextPreview,
	BuildSystemPromptOptions,
	ContextUsage,
	EditorFactory,
	ExecResult,
	ExecuteToolOptions,
	Extension,
	// API
	ExtensionAPI,
	ExtensionCommandContext,
	ExtensionCommandContextActions,
	ExtensionContext,
	// Errors
	ExtensionError,
	ExtensionEvent,
	ExtensionFactory,
	ExtensionMode,
	ExtensionToolContext,
	ExtensionUIContext,
	ExtensionUIDialogOptions,
	ExtensionWidgetOptions,
	InlineExtension,
	// Events - Input
	InputEvent,
	InputEventResult,
	InputSource,
	KeybindingsManager,
	LoadExtensionsResult,
	MarkdownTransformer,
	// Events - Message
	MessageEndEvent,
	MessageStartEvent,
	MessageUpdateEvent,
	ModelFallbackEvent,
	ProjectTrustContext,
	ProjectTrustEventResult,
	// Provider Registration
	ProviderConfig,
	ReplacedSessionContext,
	SessionBeforeCompactEvent,
	SessionBeforeCompactResult,
	SessionBeforeForkEvent,
	SessionBeforeSwitchEvent,
	SessionBeforeTreeEvent,
	SessionBeforeTreeResult,
	SessionBoundaryDraft,
	SessionCompactEvent,
	SessionCompactFailedEvent,
	SessionEvent,
	SessionShutdownEvent,
	// Events - Session
	SessionStartEvent,
	// Tools
	ToolDefinition,
	// Events - Tool Execution
	ToolExecutionEndEvent,
	// Tool execution mode
	ToolExecutionMode,
	ToolExecutionStartEvent,
	ToolExecutionUpdateEvent,
	ToolExposure,
	ToolInfo,
	ToolLoadout,
	TreePreparation,
	TurnEndEvent,
	TurnStartEvent,
	// Events - User Bash
	UserBashEventResult,
	WorkingIndicatorOptions,
} from "./types.ts";
// Type guards
export {
	defineTool,
	isBashToolResult,
	isToolCallEventType,
} from "./types.ts";
export { wrapRegisteredTools } from "./wrapper.ts";
