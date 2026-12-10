// Core only, side-effect free: no generated catalogs, no provider factories,
// no api-registry, no OAuth implementations, no compat. Provider factories
// live under "@nycode/ai/providers/*", API implementations under
// "@nycode/ai/api/*", the old global API under
// "@nycode/ai/compat".

export type {
	HistogramOptions,
	InstrumentOptions,
	SpanAttributes,
	TelemetryMetrics,
} from "@nycode/telemetry";
export {
	createTypedMetrics,
	defineTelemetrySchema,
} from "@nycode/telemetry";
export type {
	OtlpAnyValue,
	OtlpKeyValue,
	OtlpLogRecord,
	OtlpLogsData,
	OtlpMetricInput,
	OtlpMetricsData,
	OtlpMetricsOptions,
	OtlpScopeInfo,
	OtlpSpanEventInput,
	OtlpSpanInput,
	OtlpTracesData,
} from "@nycode/telemetry/render";
export {
	encodeOtlpLogs,
	encodeOtlpMetrics,
	encodeOtlpTraces,
	parseOtelHeaders,
	parseOtelResourceAttributes,
	toOtlpLogs,
	toOtlpMetrics,
	toOtlpTraces,
} from "@nycode/telemetry/render";
export type { AnthropicOptions } from "./api/anthropic/anthropic-messages.ts";
export type { AzureOpenAIResponsesOptions } from "./api/azure/azure-openai-responses.ts";
export type { BedrockOptions } from "./api/bedrock/bedrock-converse-stream.ts";
export type { GoogleOptions } from "./api/google/google-generative-ai.ts";
export type { GoogleVertexOptions } from "./api/google/google-vertex.ts";
export * from "./api/lazy.ts";
export type { MistralOptions } from "./api/mistral/mistral-conversations.ts";
export type {
	NycodeDecisionRequest,
	NycodeDecisionResponse,
} from "./api/nycode/nycode-decision.ts";
export type { NycodeImageRequest, NycodeImageResponse } from "./api/nycode/nycode-image.ts";
export type { OpenAICompletionsOptions } from "./api/openai/completions/options.ts";
export type { OpenAIResponsesOptions } from "./api/openai/openai-responses.ts";
export type { OpenAICodexResponsesOptions } from "./api/openai-codex/openai-codex-responses.ts";
export { prewarmOpenAICodexSession } from "./api/openai-codex/openai-codex-responses.ts";
export { clampMaxTokensToContext } from "./api/simple-options.ts";
export * from "./auth/context.ts";
export * from "./auth/credential-store.ts";
export * from "./auth/helpers.ts";
export * from "./auth/types.ts";
export type {
	OAuthDeviceCodeInfo,
	OAuthLoginCallbacks,
} from "./compat/extension-oauth-types.ts";
export * from "./models/cache-warming.ts";
export * from "./models/leak-heal-stream.ts";
export * from "./models/models.ts";
export * from "./models/models-store.ts";
export * from "./providers/faux.ts";
export type {
	AnthropicMessagesCompat,
	OpenAICompletionsCompat,
	OpenAIResponsesCompat,
	OpenRouterRouting,
	VercelGatewayRouting,
} from "./providers/models/compat-schema.ts";
export type {
	CacheRetention,
	ModelImageResizeOptions,
	ModelThinkingLevel,
	ThinkingLevel,
	ThinkingLevelMap,
} from "./providers/models/model-schema.ts";
export * from "./session-resources.ts";
export type {
	AnthropicContextManagementConfig,
	AnthropicContextManagementDiagnostic,
} from "./types/anthropic-context-management.ts";
export type {
	AssistantImages,
	ClassifierAnswer,
	ClassifierContext,
	ClassifierResult,
	ImagesContext,
} from "./types/images-and-classifiers.ts";
export type {
	JsonObject,
	JsonValue,
} from "./types/json.ts";
export type {
	AssistantMessage,
	AssistantMessageEvent,
	DeferredHandle,
	ImageContent,
	Message,
	NestedToolCallRecord,
	NestedToolCalls,
	StopReason,
	SystemMessage,
	TextContent,
	ThinkingContent,
	ToolCall,
	ToolResultMessage,
	Usage,
	UserMessage,
} from "./types/messages.ts";
export type {
	AnyModel,
	Api,
	ClassifierApi,
	ClassifierModel,
	ImageApi,
	ImageModel,
	KnownApi,
	KnownProvider,
	Model,
	ModelType,
	ModelTypeMap,
	ProviderId,
} from "./types/model-types.ts";
export type {
	ApiOptionsMap,
	ApiStreamOptions,
	ClassifierOptions,
	DeferredCancelOptions,
	DeferredFetchOptions,
	FetchFunction,
	ImagesOptions,
	ProviderClassifier,
	ProviderHeaders,
	ProviderImages,
	ProviderRequestOptions,
	ProviderResponse,
	ProviderStreamOptions,
	ProviderStreams,
	SimpleStreamOptions,
	StreamOptions,
	ThinkingBudgets,
	ToolChoice,
	Transport,
} from "./types/request-options.ts";
export type {
	ConstrainedSamplingConfig,
	Context,
	Tool,
	ToolReference,
	TranscriptContext,
} from "./types/tools-and-context.ts";
export * from "./utils/errors/diagnostics.ts";
export * from "./utils/errors/overflow.ts";
export * from "./utils/identity.ts";
export { uuidv7 } from "./utils/ids/uuid.ts";
export * from "./utils/json/json-parse.ts";
export * from "./utils/json/streaming-json.ts";
export * from "./utils/retry/retry.ts";
export * from "./utils/retry/stream-replay-retry.ts";
export type { AssistantMessageEventStream } from "./utils/stream/event-stream.ts";
export * from "./utils/stream/event-stream.ts";
export * from "./utils/stream/stream-idle.ts";
export * from "./utils/string-enum.ts";
export * from "./utils/text/leaked-thinking.ts";
export {
	contentText,
	getSystemMessageText,
	renderSystemMessageUpdate,
	SYSTEM_PROMPT_DYNAMIC_BOUNDARY,
	sanitizeErrorText,
} from "./utils/text/text.ts";
export * from "./utils/transcript.ts";
export * from "./utils/validation.ts";
