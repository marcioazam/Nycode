// Core only, side-effect free: no generated catalogs, no provider factories,
// no api-registry, no OAuth implementations, no compat. Provider factories
// live under "@nycode/ai/providers/*", API implementations under
// "@nycode/ai/api/*", the old global API under
// "@nycode/ai/compat".

export type {
	AttributeValue,
	HistogramOptions,
	InstrumentOptions,
	SpanAttributes,
	StoredMetric,
	TelemetryCounter,
	TelemetryHistogram,
	TelemetryMetricAttributeDefinition,
	TelemetryMetricDefinition,
	TelemetryMetrics,
	TelemetrySchemaDefinition,
	TelemetryUpDownCounter,
	TypedTelemetryMetrics,
} from "@nycode/telemetry";
export {
	createTypedMetrics,
	defineTelemetrySchema,
	NOOP_TELEMETRY_CONTEXT,
	NOOP_TELEMETRY_METRICS,
} from "@nycode/telemetry";
export type {
	OtlpLogRecord,
	OtlpMetricInput,
	OtlpScopeInfo,
	OtlpSpanEventInput,
	OtlpSpanInput,
} from "@nycode/telemetry/render";
export {
	parseOtelHeaders,
	parseOtelResourceAttributes,
	toOtlpLogs,
	toOtlpMetrics,
	toOtlpTraces,
} from "@nycode/telemetry/render";
export type { AnthropicEffort, AnthropicOptions, AnthropicThinkingDisplay } from "./api/anthropic-messages.ts";
export type { AzureOpenAIResponsesOptions } from "./api/azure-openai-responses.ts";
export type { BedrockOptions, BedrockThinkingDisplay } from "./api/bedrock-converse-stream.ts";
export type { GoogleOptions } from "./api/google-generative-ai.ts";
export type { GoogleApiThinkingLevel, ResolvedGoogleThinkingLevel } from "./api/google-shared.ts";
export type { GoogleVertexOptions } from "./api/google-vertex.ts";
export * from "./api/lazy.ts";
export type { MistralOptions } from "./api/mistral-conversations.ts";
export type { NycodeDecisionOptions, NycodeDecisionRequest, NycodeDecisionResponse } from "./api/nycode-decision.ts";
export type { NycodeImageOptions, NycodeImageRequest, NycodeImageResponse } from "./api/nycode-image.ts";
export type { NycodeMessagesEvent, NycodeMessagesOptions, NycodeMessagesRewriteImpact } from "./api/nycode-messages.ts";
export type {
	CodexRateLimitHeaders,
	OpenAICodexResponsesOptions,
	OpenAICodexWebSocketDebugStats,
	PrewarmOpenAICodexSessionOptions,
} from "./api/openai-codex-responses.ts";
export { extractCodexRateLimitHeaders, prewarmOpenAICodexSession } from "./api/openai-codex-responses.ts";
export type { OpenAICompletionsOptions } from "./api/openai-completions.ts";
export type { OpenAIResponsesOptions } from "./api/openai-responses.ts";
export {
	clampMaxTokensToContext,
	fitOutputTokensToContextWindow,
	MIN_THINKING_BUDGET_TOKENS,
	type OutputFit,
} from "./api/simple-options.ts";
export { enforceProviderImageBudget } from "./api/transform-messages.ts";
export * from "./auth/context.ts";
export * from "./auth/credential-store.ts";
export * from "./auth/helpers.ts";
export type { UnauthorizedRecoveryOptions } from "./auth/resolve.ts";
export { isTerminalOAuthRefreshError, recoverProviderAuthOnUnauthorized } from "./auth/resolve.ts";
export * from "./auth/types.ts";
export * from "./cache-warming.ts";
export type {
	OAuthAuthInfo,
	OAuthDeviceCodeInfo,
	OAuthLoginCallbacks,
	OAuthPrompt,
	OAuthSelectOption,
	OAuthSelectPrompt,
} from "./compat/extension-oauth-types.ts";
export * from "./leak-heal-stream.ts";
export * from "./models.ts";
export * from "./models-store.ts";
export * from "./providers/faux.ts";
export * from "./session-resources.ts";
export * from "./types.ts";
export * from "./utils/diagnostics.ts";
export type { CloudflareErrorInput, ReadBoundedResponseOptions } from "./utils/error-body.ts";
export {
	detectCloudflareHtmlError,
	MAX_CATALOG_RESPONSE_BYTES,
	MAX_ERROR_RESPONSE_BYTES,
	ResponseBodyTooLargeError,
	readBoundedErrorResponse,
	readBoundedResponseJson,
	readBoundedResponseText,
} from "./utils/error-body.ts";
export * from "./utils/event-stream.ts";
export { sha256Hex } from "./utils/hash.ts";
export * from "./utils/identity.ts";
export * from "./utils/json-parse.ts";
export type { DecodeJwtOptions } from "./utils/jwt.ts";
export { decodeBase64UrlUtf8, decodeJwtPayload } from "./utils/jwt.ts";
export * from "./utils/leaked-thinking.ts";
export * from "./utils/overflow.ts";
export type {
	ClassifyProviderErrorOptions,
	ProviderRetryOptions,
	ProviderRetryTelemetryInfo,
} from "./utils/provider-retry.ts";
export { classifyProviderError, retryProviderRequest } from "./utils/provider-retry.ts";
export * from "./utils/retry.ts";
export * from "./utils/stream-idle.ts";
export * from "./utils/stream-replay-retry.ts";
export * from "./utils/streaming-json.ts";
export * from "./utils/string-enum.ts";
export {
	contentText,
	getSystemMessageText,
	renderSystemMessageUpdate,
	SYSTEM_PROMPT_DYNAMIC_BOUNDARY,
	sanitizeErrorText,
} from "./utils/text.ts";
export * from "./utils/transcript.ts";
export { uuidv7 } from "./utils/uuid.ts";
export * from "./utils/validation.ts";
export { NYCODE_AI_VERSION } from "./utils/version.ts";
