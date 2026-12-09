// Core session management

// Clipboard utilities
// Config paths
export {
	CONFIG_DIR_NAME,
	getAgentDir,
	getDocsPath,
	getExamplesPath,
	getReadmePath,
	VERSION,
} from "./config.ts";
export { AgentSession } from "./core/agent-session/agent-session.ts";
export type { AgentSessionEvent } from "./core/agent-session/agent-session-types.ts";
// SDK for programmatic usage
export {
	AgentSessionRuntime,
	type AgentSessionServices,
	type CreateAgentSessionOptions,
	type CreateAgentSessionRuntimeFactory,
	// Factory
	createAgentSession,
	createAgentSessionFromServices,
	createAgentSessionRuntime,
	createAgentSessionServices,
	createBashTool,
	// Tool factories (for custom cwd)
	createCodingTools,
	createEditTool,
	createFindTool,
	createGrepTool,
	createLsTool,
	createPowerShellTool,
	createReadTool,
	createWriteTool,
	type PromptTemplate,
} from "./core/agent-session/sdk.ts";
export { readStoredCredential } from "./core/auth/auth-storage.ts";
// Compaction
export {
	collectEntriesForBranchSummary,
	compact,
	generateBranchSummary,
	generateSummary,
	generateSummaryWithUsage,
	prepareBranchEntries,
	serializeConversation,
} from "./core/compaction/index.ts";
// Extension system
export type {
	AgentToolResult,
	BuildSystemPromptOptions,
	Extension,
	ExtensionAPI,
	ExtensionCommandContext,
	ExtensionContext,
	ExtensionError,
	ExtensionEvent,
	ExtensionFactory,
	ExtensionToolContext,
	ExtensionUIContext,
	InlineExtension,
	InputEvent,
	KeybindingsManager,
	ProjectTrustEventResult,
	ProviderConfig,
	SessionBeforeCompactEvent,
	SessionBeforeForkEvent,
	SessionBeforeSwitchEvent,
	SessionBeforeTreeEvent,
	SessionShutdownEvent,
	SessionStartEvent,
	SlashCommandInfo,
	ToolDefinition,
	ToolExecutionMode,
	ToolInfo,
	TurnEndEvent,
	WorkingIndicatorOptions,
} from "./core/extensions/index.ts";
export {
	createExtensionRuntime,
	defineTool,
	ExtensionRunner,
	isBashToolResult,
	isToolCallEventType,
} from "./core/extensions/index.ts";
// Footer data provider (git branch + extension statuses - data not otherwise available to extensions)
export { ModelRegistry } from "./core/models/model-registry.ts";
export { ModelRuntime } from "./core/models/model-runtime.ts";
export type {
	ModelRoute,
	ModelRouteRequest,
} from "./core/models/virtual-models.ts";
// Skills
export type { Skill } from "./core/prompts/skills.ts";
export type { ResourceLoader } from "./core/resources/resource-loader/types.ts";
export { DefaultResourceLoader } from "./core/resources/resource-loader.ts";
export { createSyntheticSourceInfo } from "./core/resources/source-info.ts";
export { convertToLlm } from "./core/session/messages.ts";
export {
	type BranchSummaryEntry,
	buildContextEntries,
	buildSessionContext,
	buildSessionProjection,
	type CompactionEntry,
	type ContextEditEntry,
	type CustomEntry,
	type CustomMessageEntry,
	type ModelChangeEntry,
	type SessionEntry,
	type SessionEntryBase,
	type SessionHeader,
	type SessionInfoEntry,
	SessionManager,
	type SessionMessageEntry,
	type ThinkingLevelChangeEntry,
} from "./core/session/session-manager.ts";
export { runSessionStoreConformance } from "./core/session/store/conformance.ts";
export { LocalFileSessionStore } from "./core/session/store/file-store.ts";
export { InMemorySessionStore } from "./core/session/store/memory-store.ts";
export { TranscriptMirrorBatcher } from "./core/session/store/mirror-batcher.ts";
export { foldSessionSummary } from "./core/session/store/summary.ts";
export { SettingsManager } from "./core/settings/settings-manager.ts";
// Tools
export {
	type BashOperations,
	type BashToolDetails,
	createBashToolDefinition,
	createEditToolDefinition,
	createFindToolDefinition,
	createGrepToolDefinition,
	createLocalBashOperations,
	createLocalPowerShellOperations,
	createLsToolDefinition,
	createReadToolDefinition,
	createWriteToolDefinition,
	DEFAULT_MAX_BYTES,
	DEFAULT_MAX_LINES,
	type EditOperations,
	type EditToolDetails,
	type FindOperations,
	type FindToolDetails,
	formatSize,
	type GrepOperations,
	type GrepToolDetails,
	type GrepToolInput,
	type LsOperations,
	type LsToolDetails,
	type PowerShellOperations,
	type PowerShellToolDetails,
	type ReadOperations,
	type ReadToolDetails,
	type TruncationResult,
	truncateHead,
	truncateLine,
	truncateTail,
	type WriteOperations,
	withFileMutationQueue,
} from "./core/tools/index.ts";
export { formatReadLineRange } from "./core/tools/renderers/format.ts";
export {
	type Accounts,
	readAccounts,
} from "./extensions/accounts/config.ts";
// apply_patch tool (OpenCode audit finding 17), for the edit-format eval
export { createApplyPatchTool } from "./extensions/apply-patch/tool.ts";
// Built-in extensions. The CLI loads them; SDK sessions add them to their extension factories.
export { createCodemodeExtension } from "./extensions/codemode/index.ts";
// Hashline edit format (audit finding 13), for the edit-format eval
export { applyLineEdit, formatTagged, lineTag } from "./extensions/hashline-edit/hashline.ts";
export { builtInExtensions } from "./extensions/index.ts";
export { createMcpExtension } from "./extensions/mcp/index.ts";
export { createToolSearchExtension } from "./extensions/tool-search/index.ts";
// Main entry point
export { main } from "./main.ts";
// Run modes for programmatic SDK usage
export {
	InteractiveMode,
	type JsonAgentSessionEvent,
	type ModelInfo,
	RpcClient,
	RpcControlPlane,
	SpareRpcPool,
	startupRpcClient,
	WarmRpcClient,
} from "./modes/index.ts";
// UI components for extensions
export {
	BorderedLoader,
	CustomEditor,
	DynamicBorder,
	keyHint,
	keyText,
	rawKeyHint,
} from "./modes/interactive/components/index.ts";
export { highlightCode } from "./modes/interactive/theme/highlight/code-highlight.ts";
export { getLanguageFromPath } from "./modes/interactive/theme/highlight/language-from-path.ts";
// Theme utilities for custom tools and extensions
export {
	getMarkdownTheme,
	getSettingsListTheme,
	Theme,
} from "./modes/interactive/theme/theme.ts";
// Shell utilities
export { parseFrontmatter } from "./text/frontmatter.ts";
