import type * as NodeZlib from "node:zlib";
import type {
	Tool as OpenAITool,
	ResponseCreateParamsStreaming,
	ResponseInput,
	ResponseStreamEvent,
} from "openai/resources/responses/responses.js";
import { clampThinkingLevel } from "../../models.ts";
import { registerSessionResourceCleanup } from "../../session-resources.ts";
import type {
	Api,
	AssistantMessage,
	Model,
	ProviderEnv,
	ProviderHeaders,
	SimpleStreamOptions,
	StreamFunction,
	StreamOptions,
	TranscriptContext,
	Usage,
} from "../../types.ts";
import { combineAbortSignals } from "../../utils/abort/abort-signals.ts";
import {
	appendAssistantMessageDiagnostic,
	createAssistantMessageDiagnostic,
	formatThrownValue,
} from "../../utils/errors/diagnostics.ts";
import {
	formatProviderError,
	normalizeProviderError,
	readBoundedErrorResponse,
} from "../../utils/errors/error-body.ts";
import { headersToRecord } from "../../utils/http/headers.ts";
import { resolveHttpProxyUrlForTarget } from "../../utils/http/node-http-proxy.ts";
import { getIdentityHeaders } from "../../utils/identity.ts";
import { sha256Hex } from "../../utils/ids/hash.ts";
import { uuidv7 } from "../../utils/ids/uuid.ts";
import { extractOpenAICodexAccountId } from "../../utils/oauth/jwt.ts";
import { getProviderEnvValue } from "../../utils/provider-env.ts";
import { AssistantMessageEventStream } from "../../utils/stream/event-stream.ts";
import { withEnvStreamIdleTimeout } from "../../utils/stream/stream-idle.ts";
import { stripTrailingSlashes } from "../../utils/text/text.ts";
import {
	getDeclaredTools,
	normalizeContext,
	resolveTranscript,
	resolveTranscriptTools,
} from "../../utils/transcript.ts";
import { createGrammarToolInputProperties } from "../constrained-sampling.ts";
import { clampOpenAIPromptCacheKey } from "../openai/openai-prompt-cache.ts";
import { convertResponsesMessages } from "../openai/responses/convert-messages.ts";
import { processResponsesStream } from "../openai/responses/process-stream.ts";
import {
	buildResponsesOutputSchemaFormat,
	convertResponsesTools,
	getResponsesToolSupport,
	orderResponsesRequestPayload,
} from "../openai/responses/request-payload.ts";
import { buildBaseOptions } from "../simple-options.ts";

// ============================================================================
// Configuration
// ============================================================================

const DEFAULT_CODEX_BASE_URL = "https://chatgpt.com/backend-api";
const DEFAULT_MAX_RETRIES = 0;
const BASE_DELAY_MS = 1000;
const DEFAULT_MAX_RETRY_DELAY_MS = 60_000;
const DEFAULT_WEBSOCKET_CONNECT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_WEBSOCKET_PAYLOAD_BYTES = 8 * 1024 * 1024;
const WEBSOCKET_TRANSIENT_BASE_COOLDOWN_MS = 5_000;
const WEBSOCKET_TRANSIENT_MAX_COOLDOWN_MS = 30_000;
const CODEX_TURN_STATE_HEADER = "x-codex-turn-state";
// The Codex backend accepts zstd-compressed request bodies on the SSE responses
// endpoint (the same endpoint the official Codex client compresses against).
const REQUEST_COMPRESSION_ZSTD_LEVEL = 3;
const CODEX_TOOL_CALL_PROVIDERS = new Set(["openai", "openai-codex", "opencode"]);
const WEBSOCKET_MESSAGE_TOO_BIG_CLOSE_CODE = 1009;
const WEBSOCKET_CONNECTION_LIMIT_REACHED_CODE = "websocket_connection_limit_reached";
const PREVIOUS_RESPONSE_NOT_FOUND_CODE = "previous_response_not_found";
// The Responses API rejects max_output_tokens below 16: https://github.com/earendil-works/pi/issues/6265
const MIN_OUTPUT_TOKENS = 16;
// Fixed reasoning.effort while configuration_update items carry the thinking level.
const CONFIGURATION_UPDATE_REQUEST_EFFORT = "medium";

const CODEX_RESPONSE_STATUSES = new Set<CodexResponseStatus>([
	"completed",
	"incomplete",
	"failed",
	"cancelled",
	"queued",
	"in_progress",
]);

// ============================================================================
// Types
// ============================================================================

export interface CodexRateLimitHeaders {
	readonly primaryUsedPercent?: number;
	readonly primaryWindowMinutes?: number;
	readonly primaryResetAt?: number;
	readonly secondaryUsedPercent?: number;
	readonly secondaryWindowMinutes?: number;
	readonly secondaryResetAt?: number;
	readonly planType?: string;
	readonly raw: Readonly<Record<string, string>>;
}

export interface OpenAICodexResponsesOptions extends StreamOptions {
	reasoningEffort?: "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
	reasoningSummary?: "auto" | "concise" | "detailed" | "off" | "on" | null;
	serviceTier?: ResponseCreateParamsStreaming["service_tier"];
	textVerbosity?: "low" | "medium" | "high";
	toolChoice?: "auto" | "none" | "required";
	/** Optional undici/Node dispatcher forwarded to WebSocket upgrades when supported. */
	dispatcher?: unknown;
	/** Maximum UTF-8 byte size sent over WebSocket before per-request SSE fallback (`8 MiB` default). */
	maxWebSocketPayloadBytes?: number;
	/** Optional observer invoked whenever `x-codex-*` rate-limit headers or WS rate-limit events arrive. */
	onCodexRateLimits?: (
		rateLimits: CodexRateLimitHeaders,
		model: Model<"openai-codex-responses">,
	) => void | Promise<void>;
}

export interface PrewarmOpenAICodexSessionOptions {
	readonly model?: Pick<Model<"openai-codex-responses">, "id" | "provider" | "api" | "baseUrl" | "headers">;
	readonly baseUrl?: string;
	readonly apiKey: string;
	readonly sessionId: string;
	readonly headers?: ProviderHeaders;
	readonly identity?: StreamOptions["identity"];
	readonly env?: ProviderEnv;
	readonly dispatcher?: unknown;
	readonly signal?: AbortSignal;
	readonly timeoutMs?: number;
}

type CodexResponseStatus = "completed" | "incomplete" | "failed" | "cancelled" | "queued" | "in_progress";

interface RequestBody {
	model: string;
	store?: boolean;
	stream?: boolean;
	previous_response_id?: string;
	input?: ResponseInput;
	max_output_tokens?: number;
	tools?: OpenAITool[];
	tool_choice?: OpenAICodexResponsesOptions["toolChoice"];
	parallel_tool_calls?: boolean;
	temperature?: number;
	reasoning?: { effort?: string; summary?: string };
	service_tier?: ResponseCreateParamsStreaming["service_tier"];
	text?: { verbosity?: string; format?: ReturnType<typeof buildResponsesOutputSchemaFormat> };
	include?: string[];
	prompt_cache_key?: string;
	[key: string]: unknown;
}

type SuccessfulAssistantMessage = AssistantMessage & { stopReason: "stop" | "length" | "toolUse" };

function assertSuccessfulOutput(output: AssistantMessage): asserts output is SuccessfulAssistantMessage {
	if (output.stopReason === "pending") {
		throw new Error("Codex stream ended without a stop reason");
	}
	if (output.stopReason === "error" || output.stopReason === "aborted") {
		throw new Error(output.errorMessage || "An unknown error occurred");
	}
}

// ============================================================================
// Retry Helpers
// ============================================================================

function isTerminalRateLimitError(errorText: string): boolean {
	return /GoUsageLimitError|FreeUsageLimitError|Monthly usage limit reached|available balance|insufficient_quota|out of budget|quota exceeded|billing/i.test(
		errorText,
	);
}

function isRetryableError(status: number, errorText: string): boolean {
	if (status === 429 && isTerminalRateLimitError(errorText)) {
		return false;
	}
	if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
		return true;
	}
	return /rate.?limit|overloaded|service.?unavailable|upstream.?connect|connection.?refused/i.test(errorText);
}

function getRetryAfterDelayMs(headers: Headers): number | undefined {
	const retryAfterMs = headers.get("retry-after-ms");
	if (retryAfterMs !== null) {
		const millis = Number(retryAfterMs);
		if (Number.isFinite(millis)) {
			return Math.max(0, millis);
		}
	}

	const retryAfter = headers.get("retry-after");
	if (!retryAfter) {
		return undefined;
	}

	const seconds = Number(retryAfter);
	if (Number.isFinite(seconds)) {
		return Math.max(0, seconds * 1000);
	}

	const date = Date.parse(retryAfter);
	if (!Number.isNaN(date)) {
		return Math.max(0, date - Date.now());
	}

	return undefined;
}

class RetryDelayExceededError extends Error {}

function validateRetryDelayMs(delayMs: number, options?: StreamOptions): number {
	const maxRetryDelayMs = options?.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
	if (maxRetryDelayMs > 0 && delayMs > maxRetryDelayMs) {
		throw new RetryDelayExceededError(
			`Server requested ${Math.ceil(delayMs / 1000)}s retry delay (max: ${Math.ceil(maxRetryDelayMs / 1000)}s)`,
		);
	}
	return delayMs;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(new Error("Request was aborted"));
			return;
		}
		const onAbort = () => {
			clearTimeout(timeout);
			reject(new Error("Request was aborted"));
		};
		const timeout = setTimeout(() => {
			signal?.removeEventListener("abort", onAbort);
			resolve();
		}, ms);
		signal?.addEventListener("abort", onAbort, { once: true });
	});
}

function normalizeTimeoutMs(value: number | undefined): number | undefined {
	if (value === undefined) return undefined;
	if (!Number.isFinite(value) || value < 0) {
		throw new Error(`Invalid timeoutMs: ${String(value)}`);
	}
	return Math.floor(value);
}

// ============================================================================
// Request Compression
// ============================================================================

type ProcessWithBuiltinModule = typeof process & {
	getBuiltinModule?: (id: "node:zlib") => typeof NodeZlib;
};

function loadNodeZlib(): typeof NodeZlib | null {
	if (typeof process === "undefined" || !(process.versions?.node || process.versions?.bun)) {
		return null;
	}
	return (process as ProcessWithBuiltinModule).getBuiltinModule?.("node:zlib") ?? null;
}

// Returns the zstd-compressed body bytes, or null when compression is
// unavailable (browser/Vite builds). Callers fall back to sending the
// uncompressed JSON when this returns null.
function compressRequestBodyZstd(bodyJson: string): Uint8Array<ArrayBuffer> | null {
	const zlib = loadNodeZlib();
	if (!zlib || typeof zlib.zstdCompressSync !== "function") {
		return null;
	}
	try {
		const compressed = zlib.zstdCompressSync(bodyJson, {
			params: { [zlib.constants.ZSTD_c_compressionLevel]: REQUEST_COMPRESSION_ZSTD_LEVEL },
		});
		// A copy owns a plain ArrayBuffer, which fetch accepts as a body under every lib.
		return new Uint8Array(compressed);
	} catch {
		return null;
	}
}

// ============================================================================
// Main Stream Function
// ============================================================================

export const stream: StreamFunction<"openai-codex-responses", OpenAICodexResponsesOptions> = (
	model: Model<"openai-codex-responses">,
	context: TranscriptContext,
	options?: OpenAICodexResponsesOptions,
): AssistantMessageEventStream => {
	const stream = new AssistantMessageEventStream();
	const normalizedContext = resolveTranscript(context, model.compat?.supportsMidConvoSystemMessages);

	(async () => {
		const configurationUpdateEffort = getConfigurationUpdateEffort(model, options);
		const output: AssistantMessage = {
			role: "assistant",
			content: [],
			api: "openai-codex-responses" as Api,
			provider: model.provider,
			model: model.id,
			...(configurationUpdateEffort === undefined ? {} : { providerThinkingLevel: configurationUpdateEffort }),
			usage: {
				input: 0,
				output: 0,
				cacheRead: 0,
				cacheWrite: 0,
				totalTokens: 0,
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
			},
			stopReason: "pending",
			timestamp: Date.now(),
		};

		try {
			let activeModel = model;
			let activeAdditionalHeaders = options?.headers;
			let activeApiKey = options?.apiKey;
			if (!activeApiKey) {
				throw new Error(`No API key for provider: ${activeModel.provider}`);
			}

			let activeAccountId = extractAccountId(activeApiKey);
			let activeAuthRevision = computeAuthRevision(activeApiKey);
			// Turn-scoped sticky routing state (`x-codex-turn-state`): captured within this turn and
			// replayed only on same-turn retries/continuations/fallbacks; cleared on auth change.
			let turnState: string | undefined;
			let attemptedUnauthorizedRecovery = false;

			const grammarToolInputProperties = createGrammarToolInputProperties(
				getDeclaredTools(normalizedContext.messages),
				activeModel.compat?.supportsOpenAIGrammarTools ?? false,
			);
			const cacheSessionId = options?.cacheRetention === "none" ? undefined : options?.sessionId;
			const codexSessionId = clampOpenAIPromptCacheKey(cacheSessionId);
			let body = buildRequestBody(
				activeModel,
				normalizedContext,
				options,
				codexSessionId,
				grammarToolInputProperties,
				configurationUpdateEffort,
			);
			const nextBody = await options?.onPayload?.(body, activeModel);
			if (nextBody !== undefined) {
				body = orderResponsesRequestPayload(nextBody as RequestBody);
			}
			const websocketRequestId = codexSessionId || uuidv7();
			// Codex expects an originator on every request; it is not attribution.
			let identityHeaders = { originator: "nycode", ...getIdentityHeaders(activeModel, options?.identity) };
			let sseHeaders = buildSSEHeaders(
				identityHeaders,
				activeModel.headers,
				activeAdditionalHeaders,
				activeAccountId,
				activeApiKey,
				codexSessionId,
			);
			let websocketHeaders = buildWebSocketHeaders(
				identityHeaders,
				activeModel.headers,
				activeAdditionalHeaders,
				activeAccountId,
				activeApiKey,
				websocketRequestId,
			);

			const syncTurnStateHeaders = () => {
				if (turnState) {
					sseHeaders.set(CODEX_TURN_STATE_HEADER, turnState);
					websocketHeaders.set(CODEX_TURN_STATE_HEADER, turnState);
				} else {
					sseHeaders.delete(CODEX_TURN_STATE_HEADER);
					websocketHeaders.delete(CODEX_TURN_STATE_HEADER);
				}
			};

			const captureTurnState = (headersOrRecord: Headers | Readonly<Record<string, unknown>> | undefined) => {
				const extracted = readHeaderCaseInsensitive(headersOrRecord, CODEX_TURN_STATE_HEADER);
				if (extracted) {
					turnState = extracted;
					syncTurnStateHeaders();
				}
			};

			const rebuildAuthHeaders = () => {
				identityHeaders = { originator: "nycode", ...getIdentityHeaders(activeModel, options?.identity) };
				const hadZstdEncoding = sseHeaders.get("content-encoding") === "zstd";
				sseHeaders = buildSSEHeaders(
					identityHeaders,
					activeModel.headers,
					activeAdditionalHeaders,
					activeAccountId,
					activeApiKey!,
					codexSessionId,
				);
				if (hadZstdEncoding) {
					sseHeaders.set("content-encoding", "zstd");
				}
				websocketHeaders = buildWebSocketHeaders(
					identityHeaders,
					activeModel.headers,
					activeAdditionalHeaders,
					activeAccountId,
					activeApiKey!,
					websocketRequestId,
				);
				syncTurnStateHeaders();
			};

			const tryRecoverUnauthorized = async (): Promise<boolean> => {
				if (attemptedUnauthorizedRecovery || !options?.onUnauthorized || options.signal?.aborted) {
					return false;
				}
				attemptedUnauthorizedRecovery = true;
				const recovered = await options.onUnauthorized(options.signal);
				if (!recovered || options.signal?.aborted) {
					return false;
				}
				const nextApiKey = recovered.apiKey ?? activeApiKey;
				if (!nextApiKey) {
					return false;
				}
				if (recovered.baseUrl) {
					activeModel = { ...activeModel, baseUrl: recovered.baseUrl };
				}
				if (recovered.headers !== undefined) {
					activeAdditionalHeaders = recovered.headers;
				}
				activeApiKey = nextApiKey;
				activeAccountId = extractAccountId(activeApiKey);
				activeAuthRevision = computeAuthRevision(activeApiKey);
				// Never carry turn-state across an auth identity/token rotation.
				turnState = undefined;
				rebuildAuthHeaders();
				return true;
			};

			const bodyJson = JSON.stringify(body);
			const requestBytes = new TextEncoder().encode(bodyJson).byteLength;
			const maxWebSocketPayloadBytes = options?.maxWebSocketPayloadBytes ?? DEFAULT_MAX_WEBSOCKET_PAYLOAD_BYTES;
			const httpTimeoutMs = normalizeTimeoutMs(options?.timeoutMs);
			const websocketConnectTimeoutMs = normalizeTimeoutMs(options?.websocketConnectTimeoutMs);
			const transport = options?.transport || "auto";
			let startEmitted = false;
			const payloadOversizedForWebSocket =
				transport !== "sse" && maxWebSocketPayloadBytes > 0 && requestBytes > maxWebSocketPayloadBytes;
			const websocketDisabledForSession = transport !== "sse" && isWebSocketSseFallbackActive(cacheSessionId);
			if (websocketDisabledForSession || payloadOversizedForWebSocket) {
				recordWebSocketSseFallback(cacheSessionId);
			}

			if (transport !== "sse" && !websocketDisabledForSession && !payloadOversizedForWebSocket) {
				let websocketStarted = false;
				let retriedWebSocketConnectionLimit = false;
				let retriedMissingWebSocketContinuation = false;
				while (true) {
					websocketStarted = false;
					try {
						await processWebSocketStream(
							resolveCodexWebSocketUrl(activeModel.baseUrl),
							body,
							websocketHeaders,
							output,
							stream,
							activeModel,
							() => {
								websocketStarted = true;
								if (!startEmitted) {
									startEmitted = true;
									stream.push({ type: "start", partial: output });
								}
							},
							httpTimeoutMs,
							websocketConnectTimeoutMs,
							cacheSessionId,
							activeAccountId,
							activeAuthRevision,
							grammarToolInputProperties,
							options,
							captureTurnState,
						);

						if (options?.signal?.aborted) {
							throw new Error("Request was aborted");
						}
						recordWebSocketSuccess(cacheSessionId);
						assertSuccessfulOutput(output);
						stream.push({
							type: "done",
							reason: output.stopReason,
							message: output,
						});
						stream.end();
						return;
					} catch (error) {
						captureTurnState(extractErrorHeaders(error));
						const aborted = options?.signal?.aborted;
						if (!aborted && !websocketStarted && extractErrorStatus(error) === 401) {
							if (await tryRecoverUnauthorized()) {
								continue;
							}
							throw error;
						}
						const connectionLimitBeforeStart = !websocketStarted && isWebSocketConnectionLimitReachedError(error);
						const previousResponseNotFound = isPreviousResponseNotFoundError(error);
						if (!aborted && previousResponseNotFound && !retriedMissingWebSocketContinuation) {
							retriedMissingWebSocketContinuation = true;
							continue;
						}
						if (!aborted && connectionLimitBeforeStart && !retriedWebSocketConnectionLimit) {
							retriedWebSocketConnectionLimit = true;
							continue;
						}
						if (aborted || (isCodexNonTransportError(error) && !connectionLimitBeforeStart)) {
							throw error;
						}
						appendAssistantMessageDiagnostic(
							output,
							createAssistantMessageDiagnostic("provider_transport_failure", error, {
								configuredTransport: transport,
								...(websocketStarted ? {} : { fallbackTransport: "sse" }),
								eventsEmitted: websocketStarted,
								phase: websocketStarted ? "after_message_stream_start" : "before_message_stream_start",
								requestBytes,
							}),
						);
						recordWebSocketFailure(cacheSessionId, error);
						if (websocketStarted) {
							throw error;
						}
						recordWebSocketSseFallback(cacheSessionId);
						break;
					}
				}
			}

			// Compress the request body once for the SSE path. The Codex backend
			// decodes Content-Encoding: zstd; the WebSocket transport above sends the
			// uncompressed JSON frame, matching the official Codex client.
			const compressedBody = compressRequestBodyZstd(bodyJson);
			if (compressedBody) {
				sseHeaders.set("content-encoding", "zstd");
			}
			const sseBody: Uint8Array<ArrayBuffer> | string = compressedBody ?? bodyJson;

			// Fetch with retry logic for rate limits and transient errors
			let response: Response | undefined;
			let lastError: Error | undefined;
			const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;

			for (let attempt = 0; attempt <= maxRetries; attempt++) {
				if (options?.signal?.aborted) {
					throw new Error("Request was aborted");
				}

				try {
					syncTurnStateHeaders();
					const headerTimeoutSignal =
						httpTimeoutMs !== undefined && httpTimeoutMs > 0 ? AbortSignal.timeout(httpTimeoutMs) : undefined;
					const combinedSignal = combineAbortSignals([options?.signal, headerTimeoutSignal]);
					try {
						response = await (options?.fetch ?? globalThis.fetch)(resolveCodexUrl(activeModel.baseUrl), {
							method: "POST",
							headers: sseHeaders,
							body: sseBody,
							signal: combinedSignal.signal,
						});
					} catch (error) {
						if (headerTimeoutSignal?.aborted && !options?.signal?.aborted) {
							throw new Error(`Codex SSE response headers timed out after ${httpTimeoutMs}ms`);
						}
						throw error;
					} finally {
						combinedSignal.cleanup();
					}
					captureTurnState(response.headers);
					const responseHeaderRecord = headersToRecord(response.headers);
					await options?.onResponse?.({ status: response.status, headers: responseHeaderRecord }, activeModel);
					await notifyCodexRateLimitHeaders(responseHeaderRecord, activeModel, options?.onCodexRateLimits);

					if (response.ok) {
						break;
					}

					if (response.status === 401 && (await tryRecoverUnauthorized())) {
						await response.body?.cancel().catch(() => {});
						attempt -= 1;
						continue;
					}

					const errorText = await readBoundedErrorResponse(response, { signal: options?.signal });
					if (attempt < maxRetries && isRetryableError(response.status, errorText)) {
						const retryAfterDelayMs = getRetryAfterDelayMs(response.headers);
						const delayMs =
							retryAfterDelayMs === undefined
								? BASE_DELAY_MS * 2 ** attempt
								: validateRetryDelayMs(retryAfterDelayMs, options);

						await sleep(delayMs, options?.signal);
						continue;
					}

					const info = parseErrorResponseText(errorText, response.status, response.statusText);
					throw new CodexApiError(info.friendlyMessage || info.message, {
						status: response.status,
						headers: response.headers,
					});
				} catch (error) {
					if (error instanceof Error) {
						if (error.name === "AbortError" || error.message === "Request was aborted") {
							throw new Error("Request was aborted");
						}
					}
					lastError = error instanceof Error ? error : new Error(String(error));
					// Network errors are retryable (HTTP errors already decided above throw CodexApiError)
					if (
						attempt < maxRetries &&
						!(lastError instanceof RetryDelayExceededError) &&
						!(lastError instanceof CodexApiError) &&
						!lastError.message.includes("usage limit")
					) {
						const delayMs = BASE_DELAY_MS * 2 ** attempt;
						await sleep(delayMs, options?.signal);
						continue;
					}
					throw lastError;
				}
			}

			if (!response?.ok) {
				throw lastError ?? new Error("Failed after retries");
			}

			if (!response.body) {
				throw new Error("No response body");
			}

			if (!startEmitted) {
				startEmitted = true;
				stream.push({ type: "start", partial: output });
			}
			await processStream(response, output, stream, activeModel, grammarToolInputProperties, options);

			if (options?.signal?.aborted) {
				throw new Error("Request was aborted");
			}

			assertSuccessfulOutput(output);
			stream.push({ type: "done", reason: output.stopReason, message: output });
			stream.end();
		} catch (error) {
			output.stopReason = options?.signal?.aborted ? "aborted" : "error";
			output.errorMessage = formatProviderError(normalizeProviderError(error));
			stream.push({ type: "error", reason: output.stopReason, error: output });
			stream.end();
		}
	})();

	return stream;
};

export const streamSimple: StreamFunction<"openai-codex-responses", SimpleStreamOptions> = (
	model: Model<"openai-codex-responses">,
	context: TranscriptContext,
	options?: SimpleStreamOptions,
): AssistantMessageEventStream => {
	const apiKey = options?.apiKey;
	if (!apiKey) {
		throw new Error(`No API key for provider: ${model.provider}`);
	}

	const base = {
		...buildBaseOptions(model, context, options, apiKey),
		toolChoice: options?.toolChoice,
	} satisfies OpenAICodexResponsesOptions;
	const clampedReasoning = options?.reasoning ? clampThinkingLevel(model, options.reasoning) : "off";
	// Off is sent as effort none, so with configuration_update items switching to it keeps the cache.
	const reasoningEffort = clampedReasoning !== "off" ? clampedReasoning : model.reasoning ? "none" : undefined;

	return stream(model, context, {
		...base,
		reasoningEffort,
	} satisfies OpenAICodexResponsesOptions);
};

// ============================================================================
// Request Building
// ============================================================================

/** Effort to send in configuration_update items, or undefined to send it as reasoning.effort. */
function getConfigurationUpdateEffort(
	model: Model<"openai-codex-responses">,
	options: OpenAICodexResponsesOptions | undefined,
): string | undefined {
	if (!model.compat?.supportsMidConvoEffort || options?.reasoningEffort === undefined) return undefined;
	return resolveReasoningEffort(model, options.reasoningEffort) ?? undefined;
}

/** Provider-native effort for a requested level; null when the model takes no reasoning field for it. */
function resolveReasoningEffort(
	model: Model<"openai-codex-responses">,
	reasoningEffort: NonNullable<OpenAICodexResponsesOptions["reasoningEffort"]>,
): string | null {
	if (reasoningEffort === "none") {
		return model.thinkingLevelMap?.off === undefined ? "none" : model.thinkingLevelMap.off;
	}
	return model.thinkingLevelMap?.[reasoningEffort] ?? reasoningEffort;
}

function buildRequestBody(
	model: Model<"openai-codex-responses">,
	context: TranscriptContext,
	options: OpenAICodexResponsesOptions | undefined,
	cacheSessionId: string | undefined,
	grammarToolInputProperties: ReadonlyMap<string, string>,
	configurationUpdateEffort: string | undefined,
): RequestBody {
	const supportsStrictMode = model.compat?.supportsStrictMode ?? true;
	const supportsOpenAIGrammarTools = model.compat?.supportsOpenAIGrammarTools ?? false;
	const supportsAdditionalTools = model.compat?.supportsAdditionalTools ?? false;
	const supportsToolSearch = model.compat?.supportsToolSearch ?? false;
	const transcriptTools = resolveTranscriptTools(
		context.messages,
		getResponsesToolSupport({
			supportsMidConvoSystemMessages: model.compat?.supportsMidConvoSystemMessages ?? false,
			supportsAdditionalTools,
			supportsToolSearch,
		}),
	);
	// The system prompt goes into a leading developer item, not top-level `instructions`, as in Codex.
	// From GPT-6.2 on, the backend appends `instructions` after `input`, so every new turn changed the
	// prompt before the system prompt and it was never served from the prompt cache (#12273).
	const messages = convertResponsesMessages(model, context, CODEX_TOOL_CALL_PROVIDERS, {
		grammarToolInputProperties,
		supportsMidConvoSystemMessages: model.compat?.supportsMidConvoSystemMessages ?? false,
		supportsAdditionalTools,
		supportsToolSearch,
		toolOptions: { strict: null, supportsStrictMode, supportsOpenAIGrammarTools },
		configurationUpdateEffort,
	});

	const body: RequestBody = {
		model: model.id,
		store: false,
		stream: true,
		input: messages,
		text: {
			verbosity: options?.textVerbosity || "low",
			...(options?.outputSchema ? { format: buildResponsesOutputSchemaFormat(options.outputSchema) } : {}),
		},
		include: ["reasoning.encrypted_content"],
		prompt_cache_key: cacheSessionId,
		tool_choice: options?.toolChoice ?? "auto",
		parallel_tool_calls: true,
	};

	if (options?.maxTokens && (model.compat?.supportsMaxOutputTokens ?? true)) {
		body.max_output_tokens = Math.max(options.maxTokens, MIN_OUTPUT_TOKENS);
	}

	if (options?.temperature !== undefined) {
		body.temperature = options.temperature;
	}

	if (options?.serviceTier !== undefined) {
		body.service_tier = options.serviceTier;
	}

	if (transcriptTools.requestTools.length > 0) {
		body.tools = convertResponsesTools(transcriptTools.requestTools, {
			strict: null,
			supportsStrictMode,
			supportsOpenAIGrammarTools,
		});
	}

	if (options?.reasoningEffort !== undefined) {
		const effort =
			configurationUpdateEffort === undefined
				? resolveReasoningEffort(model, options.reasoningEffort)
				: CONFIGURATION_UPDATE_REQUEST_EFFORT;
		if (effort !== null) {
			body.reasoning = {
				effort,
				summary: options.reasoningSummary ?? "auto",
			};
		}
	} else if (model.reasoning && model.thinkingLevelMap?.off !== null) {
		body.reasoning = { effort: model.thinkingLevelMap?.off ?? "none" };
	}

	return orderResponsesRequestPayload(body);
}

function getServiceTierCostMultiplier(
	model: Pick<Model<"openai-codex-responses">, "id">,
	serviceTier: ResponseCreateParamsStreaming["service_tier"] | undefined,
): number {
	switch (serviceTier) {
		case "flex":
			return 0.5;
		case "priority":
			return model.id === "gpt-5.5" ? 2.5 : 2;
		default:
			return 1;
	}
}

function applyServiceTierPricing(
	usage: Usage,
	serviceTier: ResponseCreateParamsStreaming["service_tier"] | undefined,
	model: Pick<Model<"openai-codex-responses">, "id">,
) {
	const multiplier = getServiceTierCostMultiplier(model, serviceTier);
	if (multiplier === 1) return;

	usage.cost.input *= multiplier;
	usage.cost.output *= multiplier;
	usage.cost.cacheRead *= multiplier;
	usage.cost.cacheWrite *= multiplier;
	usage.cost.total = usage.cost.input + usage.cost.output + usage.cost.cacheRead + usage.cost.cacheWrite;
}

function resolveCodexServiceTier(
	responseServiceTier: ResponseCreateParamsStreaming["service_tier"] | undefined,
	requestServiceTier: ResponseCreateParamsStreaming["service_tier"] | undefined,
): ResponseCreateParamsStreaming["service_tier"] | undefined {
	if (responseServiceTier === "default" && (requestServiceTier === "flex" || requestServiceTier === "priority")) {
		return requestServiceTier;
	}
	return responseServiceTier ?? requestServiceTier;
}

function resolveCodexUrl(baseUrl?: string): string {
	const raw = baseUrl && baseUrl.trim().length > 0 ? baseUrl : DEFAULT_CODEX_BASE_URL;
	const normalized = stripTrailingSlashes(raw);
	if (normalized.endsWith("/codex/responses")) return normalized;
	if (normalized.endsWith("/codex")) return `${normalized}/responses`;
	return `${normalized}/codex/responses`;
}

function resolveCodexWebSocketUrl(baseUrl?: string): string {
	const url = new URL(resolveCodexUrl(baseUrl));
	if (url.protocol === "https:") url.protocol = "wss:";
	if (url.protocol === "http:") url.protocol = "ws:";
	return url.toString();
}

// ============================================================================
// Response Processing
// ============================================================================

async function processStream(
	response: Response,
	output: AssistantMessage,
	stream: AssistantMessageEventStream,
	model: Model<"openai-codex-responses">,
	grammarToolInputProperties: ReadonlyMap<string, string>,
	options?: OpenAICodexResponsesOptions,
): Promise<void> {
	await processResponsesStream(
		mapCodexEvents(
			withEnvStreamIdleTimeout(parseSSE(response, options?.signal), options?.env, options?.signal),
			output,
			model,
			options?.onProviderStreamEvent,
		),
		output,
		stream,
		model,
		{
			serviceTier: options?.serviceTier,
			grammarToolInputProperties,
			resolveServiceTier: resolveCodexServiceTier,
			applyServiceTierPricing: (usage, serviceTier) => applyServiceTierPricing(usage, serviceTier, model),
		},
	);
}

export class CodexApiError extends Error {
	readonly code?: string;
	readonly status?: number;
	readonly headers?: Headers;
	readonly payload?: Record<string, unknown>;

	constructor(
		message: string,
		options?: {
			code?: string;
			status?: number;
			headers?: Headers;
			payload?: Record<string, unknown>;
			cause?: unknown;
		},
	) {
		super(message);
		this.name = "CodexApiError";
		this.code = options?.code;
		this.status = options?.status;
		this.headers = options?.headers;
		this.payload = options?.payload;
		this.cause = options?.cause;
	}
}

class WebSocketTransportError extends Error {
	readonly status?: number;
	readonly headers?: Headers;

	constructor(message: string, options?: { status?: number; headers?: Headers; cause?: unknown }) {
		super(message);
		this.name = "WebSocketTransportError";
		this.status = options?.status;
		this.headers = options?.headers;
		this.cause = options?.cause;
	}
}

class CodexProtocolError extends Error {
	readonly payload?: unknown;

	constructor(message: string, options?: { payload?: unknown; cause?: unknown }) {
		super(message);
		this.name = "CodexProtocolError";
		this.payload = options?.payload;
		this.cause = options?.cause;
	}
}

class ProviderStreamEventCallbackError extends Error {
	constructor(cause: unknown) {
		super(formatThrownValue(cause));
		this.name = "ProviderStreamEventCallbackError";
		this.cause = cause;
	}
}

function isCodexNonTransportError(error: unknown): boolean {
	return (
		error instanceof CodexApiError ||
		error instanceof CodexProtocolError ||
		error instanceof ProviderStreamEventCallbackError
	);
}

function isWebSocketConnectionLimitReachedError(error: unknown): boolean {
	return error instanceof CodexApiError && error.code === WEBSOCKET_CONNECTION_LIMIT_REACHED_CODE;
}

function isPreviousResponseNotFoundError(error: unknown): boolean {
	return error instanceof CodexApiError && error.code === PREVIOUS_RESPONSE_NOT_FOUND_CODE;
}

function toHeadersInstance(value: unknown): Headers | undefined {
	if (value instanceof Headers) return value;
	if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
	const headers = new Headers();
	let count = 0;
	for (const [key, rawVal] of Object.entries(value as Record<string, unknown>)) {
		if (typeof rawVal === "string" && rawVal.trim().length > 0) {
			headers.set(key, rawVal.trim());
			count += 1;
		} else if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
			headers.set(key, String(rawVal));
			count += 1;
		} else if (Array.isArray(rawVal)) {
			const first = rawVal.find((item): item is string => typeof item === "string" && item.trim().length > 0);
			if (first) {
				headers.set(key, first.trim());
				count += 1;
			}
		}
	}
	return count > 0 ? headers : undefined;
}

function readHeaderCaseInsensitive(
	headers: Headers | Readonly<Record<string, unknown>> | undefined,
	headerName: string,
): string | undefined {
	if (!headers) return undefined;
	if (headers instanceof Headers) {
		const val = headers.get(headerName);
		return val?.trim() || undefined;
	}
	const target = headerName.toLowerCase();
	for (const [key, value] of Object.entries(headers)) {
		if (key.toLowerCase() === target && typeof value === "string" && value.trim()) {
			return value.trim();
		}
	}
	return undefined;
}

function extractErrorStatus(error: unknown): number | undefined {
	if (!(error instanceof Error)) return undefined;
	// Trust boundary: error objects from WebSocket/HTTP runtimes.
	const status = "status" in error ? error.status : "statusCode" in error ? error.statusCode : undefined;
	return typeof status === "number" && Number.isFinite(status) ? status : undefined;
}

function extractErrorHeaders(error: unknown): Headers | undefined {
	if (!(error instanceof Error)) return undefined;
	const headers = "headers" in error ? error.headers : undefined;
	return toHeadersInstance(headers);
}

export function extractCodexRateLimitHeaders(
	headers: Readonly<Record<string, string>>,
): CodexRateLimitHeaders | undefined {
	const raw: Record<string, string> = {};
	for (const [key, value] of Object.entries(headers)) {
		const lower = key.toLowerCase();
		if (lower.startsWith("x-codex-") && typeof value === "string" && value.trim().length > 0) {
			raw[lower] = value.trim();
		}
	}
	if (Object.keys(raw).length === 0) {
		return undefined;
	}
	const parseNum = (value: string | undefined): number | undefined => {
		if (value === undefined) return undefined;
		const parsed = Number.parseFloat(value);
		return Number.isFinite(parsed) ? parsed : undefined;
	};
	return {
		primaryUsedPercent: parseNum(raw["x-codex-primary-used-percent"]),
		primaryWindowMinutes: parseNum(raw["x-codex-primary-window-minutes"]),
		primaryResetAt: parseNum(raw["x-codex-primary-reset-at"] ?? raw["x-codex-primary-resets-at"]),
		secondaryUsedPercent: parseNum(raw["x-codex-secondary-used-percent"]),
		secondaryWindowMinutes: parseNum(raw["x-codex-secondary-window-minutes"]),
		secondaryResetAt: parseNum(raw["x-codex-secondary-reset-at"] ?? raw["x-codex-secondary-resets-at"]),
		planType: raw["x-codex-plan-type"],
		raw,
	};
}

async function notifyCodexRateLimitHeaders(
	headers: Readonly<Record<string, string>>,
	model: Model<"openai-codex-responses">,
	callback: OpenAICodexResponsesOptions["onCodexRateLimits"],
): Promise<void> {
	if (!callback) return;
	const parsed = extractCodexRateLimitHeaders(headers);
	if (parsed) {
		await callback(parsed, model);
	}
}

function convertWsRateLimitEventToHeaders(event: Record<string, unknown>): Record<string, string> | undefined {
	const rateLimits =
		event.rate_limits && typeof event.rate_limits === "object"
			? (event.rate_limits as Record<string, unknown>)
			: event;
	const headers: Record<string, string> = {};
	const primary =
		rateLimits.primary && typeof rateLimits.primary === "object"
			? (rateLimits.primary as Record<string, unknown>)
			: undefined;
	const secondary =
		rateLimits.secondary && typeof rateLimits.secondary === "object"
			? (rateLimits.secondary as Record<string, unknown>)
			: undefined;

	if (typeof primary?.used_percent === "number" && Number.isFinite(primary.used_percent)) {
		headers["x-codex-primary-used-percent"] = String(primary.used_percent);
	}
	if (typeof primary?.window_minutes === "number" && Number.isFinite(primary.window_minutes)) {
		headers["x-codex-primary-window-minutes"] = String(primary.window_minutes);
	}
	if (typeof primary?.resets_at === "number" && Number.isFinite(primary.resets_at)) {
		headers["x-codex-primary-reset-at"] = String(primary.resets_at);
	}
	if (typeof secondary?.used_percent === "number" && Number.isFinite(secondary.used_percent)) {
		headers["x-codex-secondary-used-percent"] = String(secondary.used_percent);
	}
	if (typeof secondary?.window_minutes === "number" && Number.isFinite(secondary.window_minutes)) {
		headers["x-codex-secondary-window-minutes"] = String(secondary.window_minutes);
	}
	if (typeof secondary?.resets_at === "number" && Number.isFinite(secondary.resets_at)) {
		headers["x-codex-secondary-reset-at"] = String(secondary.resets_at);
	}
	if (typeof rateLimits.plan_type === "string" && rateLimits.plan_type.trim()) {
		headers["x-codex-plan-type"] = rateLimits.plan_type.trim();
	}
	return Object.keys(headers).length > 0 ? headers : undefined;
}

function extractCodexEventError(event: Record<string, unknown>): {
	code?: string;
	message?: string;
	status?: number;
	headers?: Headers;
} {
	const nested = event.error && typeof event.error === "object" ? (event.error as Record<string, unknown>) : undefined;
	const rawStatus =
		typeof event.status === "number"
			? event.status
			: typeof event.http_status_code === "number"
				? event.http_status_code
				: typeof nested?.status === "number"
					? nested.status
					: typeof nested?.http_status_code === "number"
						? nested.http_status_code
						: undefined;
	const headers = toHeadersInstance(event.headers) ?? toHeadersInstance(nested?.headers) ?? new Headers();
	const retryAfter =
		typeof event.retry_after === "number" || typeof event.retry_after === "string"
			? String(event.retry_after)
			: typeof nested?.retry_after === "number" || typeof nested?.retry_after === "string"
				? String(nested.retry_after)
				: undefined;
	const retryAfterMs =
		typeof event.retry_after_ms === "number" || typeof event.retry_after_ms === "string"
			? String(event.retry_after_ms)
			: typeof nested?.retry_after_ms === "number" || typeof nested?.retry_after_ms === "string"
				? String(nested.retry_after_ms)
				: undefined;
	if (retryAfter && !headers.has("retry-after")) headers.set("retry-after", retryAfter);
	if (retryAfterMs && !headers.has("retry-after-ms")) headers.set("retry-after-ms", retryAfterMs);
	let hasAnyHeader = false;
	headers.forEach(() => {
		hasAnyHeader = true;
	});

	return {
		code: typeof event.code === "string" ? event.code : typeof nested?.code === "string" ? nested.code : undefined,
		message:
			typeof event.message === "string"
				? event.message
				: typeof nested?.message === "string"
					? nested.message
					: undefined,
		status: rawStatus,
		headers: hasAnyHeader ? headers : undefined,
	};
}

async function* mapCodexEvents(
	events: AsyncIterable<Record<string, unknown>>,
	output: AssistantMessage,
	model: Model<"openai-codex-responses">,
	onProviderStreamEvent: StreamOptions["onProviderStreamEvent"] | undefined,
	eventHooks?: {
		readonly onTurnStateHeaders?: (headers: Headers | Readonly<Record<string, unknown>> | undefined) => void;
		readonly onResponse?: OpenAICodexResponsesOptions["onResponse"];
		readonly onCodexRateLimits?: OpenAICodexResponsesOptions["onCodexRateLimits"];
	},
): AsyncGenerator<ResponseStreamEvent> {
	for await (const event of events) {
		try {
			await onProviderStreamEvent?.(event, model);
		} catch (error) {
			// Keep callback failures out of Codex's WebSocket retry and SSE fallback path.
			throw new ProviderStreamEventCallbackError(error);
		}
		if (typeof event.turn_state === "string" && event.turn_state.trim()) {
			eventHooks?.onTurnStateHeaders?.({ [CODEX_TURN_STATE_HEADER]: event.turn_state.trim() });
		} else if (event.headers && typeof event.headers === "object") {
			eventHooks?.onTurnStateHeaders?.(event.headers as Record<string, unknown>);
		}

		const type = typeof event.type === "string" ? event.type : undefined;
		if (!type) continue;

		if (type === "codex.rate_limits") {
			const synthesized = convertWsRateLimitEventToHeaders(event);
			if (synthesized) {
				await eventHooks?.onResponse?.({ status: 200, headers: synthesized }, model);
				await notifyCodexRateLimitHeaders(synthesized, model, eventHooks?.onCodexRateLimits);
			}
		}

		if (type === "error") {
			const { code, message, status, headers } = extractCodexEventError(event);
			throw new CodexApiError(`Codex error: ${message || code || JSON.stringify(event)}`, {
				code,
				status,
				headers,
				payload: event,
			});
		}

		if (type === "response.failed") {
			const response = (
				event as {
					response?: {
						error?: { code?: string; message?: string; status?: number; retry_after?: number | string };
					};
				}
			).response;
			const code = response?.error?.code;
			const message = response?.error?.message;
			const status = typeof response?.error?.status === "number" ? response.error.status : undefined;
			let headers: Headers | undefined;
			if (response?.error?.retry_after !== undefined) {
				headers = new Headers({ "retry-after": String(response.error.retry_after) });
			}
			throw new CodexApiError(message || "Codex response failed", { code, status, headers, payload: event });
		}

		if (type === "response.done" || type === "response.completed" || type === "response.incomplete") {
			const response = (event as { response?: { status?: unknown; end_turn?: unknown } }).response;
			if (typeof response?.end_turn === "boolean") {
				output.endTurn = response.end_turn;
			}
			const normalizedResponse = response
				? { ...response, status: normalizeCodexStatus(response.status) }
				: response;
			yield { ...event, type: "response.completed", response: normalizedResponse } as ResponseStreamEvent;
			return;
		}

		yield event as unknown as ResponseStreamEvent;
	}
}

function normalizeCodexStatus(status: unknown): CodexResponseStatus | undefined {
	if (typeof status !== "string") return undefined;
	return CODEX_RESPONSE_STATUSES.has(status as CodexResponseStatus) ? (status as CodexResponseStatus) : undefined;
}

// ============================================================================
// SSE Parsing
// ============================================================================

const SSE_EVENT_BOUNDARY = /\r\n\r\n|\r\n\r|\r\n\n|\r\r\n|\n\r\n|\r\r|\n\r|\n\n/u;
const SSE_LINE_BREAK = /\r\n|\r|\n/u;

function findSSEEventBoundary(buffer: string, done: boolean): { index: number; length: number } | undefined {
	const match = SSE_EVENT_BOUNDARY.exec(buffer);
	if (match?.index === undefined) return undefined;
	// A trailing CR may be the first byte of a CRLF sequence split across chunks.
	if (!done && match.index + match[0].length === buffer.length && buffer.endsWith("\r")) {
		return undefined;
	}
	return { index: match.index, length: match[0].length };
}

function parseSSEChunk(chunk: string): Record<string, unknown> | undefined {
	const dataLines = chunk
		.split(SSE_LINE_BREAK)
		.filter((l) => l.startsWith("data:"))
		.map((l) => l.slice(5).trim());
	if (dataLines.length === 0) return undefined;
	const data = dataLines.join("\n").trim();
	if (!data || data === "[DONE]") return undefined;
	try {
		return JSON.parse(data) as Record<string, unknown>;
	} catch (cause) {
		throw new CodexProtocolError(`Invalid Codex SSE JSON: ${formatThrownValue(cause)}`, {
			cause,
			payload: data,
		});
	}
}

async function* parseSSE(response: Response, signal?: AbortSignal): AsyncGenerator<Record<string, unknown>> {
	if (!response.body) return;

	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	const onAbort = () => {
		void reader.cancel().catch(() => {});
	};
	signal?.addEventListener("abort", onAbort, { once: true });

	try {
		while (true) {
			if (signal?.aborted) {
				throw new Error("Request was aborted");
			}
			const { done, value } = await reader.read();
			if (signal?.aborted) {
				throw new Error("Request was aborted");
			}
			buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });

			let boundary = findSSEEventBoundary(buffer, done);
			while (boundary) {
				const chunk = buffer.slice(0, boundary.index);
				buffer = buffer.slice(boundary.index + boundary.length);
				const parsed = parseSSEChunk(chunk);
				if (parsed) yield parsed;
				boundary = findSSEEventBoundary(buffer, done);
			}

			if (done) {
				if (buffer.trim()) {
					const parsed = parseSSEChunk(buffer);
					if (parsed) yield parsed;
				}
				break;
			}
		}
	} finally {
		signal?.removeEventListener("abort", onAbort);
		try {
			await reader.cancel();
		} catch {}
		try {
			reader.releaseLock();
		} catch {}
	}
}

// ============================================================================
// WebSocket Parsing
// ============================================================================

const OPENAI_BETA_RESPONSES_WEBSOCKETS = "responses_websockets=2026-02-06";
const SESSION_WEBSOCKET_CACHE_TTL_MS = 5 * 60 * 1000;
// The server closes a socket after 60 minutes, even mid-response, and the in-flight response is lost.
// New requests open a fresh socket after 45 minutes, leaving 15 minutes for long responses.
const SESSION_WEBSOCKET_MAX_AGE_MS = 45 * 60 * 1000;

type WebSocketEventType = "open" | "message" | "error" | "close";
type WebSocketListener = (event: unknown) => void;

interface WebSocketLike {
	close(code?: number, reason?: string): void;
	send(data: string): void;
	addEventListener(type: WebSocketEventType, listener: WebSocketListener): void;
	removeEventListener(type: WebSocketEventType, listener: WebSocketListener): void;
}

interface CachedWebSocketContinuationState {
	lastRequestBody: RequestBody;
	lastResponseId: string;
	lastResponseItems: ResponseInput;
}

interface CachedWebSocketConnection {
	socket: WebSocketLike;
	busy: boolean;
	createdAt: number;
	accountId: string;
	url: string;
	authRevision: string;
	idleTimer?: ReturnType<typeof setTimeout>;
	continuation?: CachedWebSocketContinuationState;
}

interface WebSocketTransientCooldownState {
	consecutiveFailures: number;
	cooldownUntil: number;
}

export interface OpenAICodexWebSocketDebugStats {
	requests: number;
	connectionsCreated: number;
	connectionsReused: number;
	cachedContextRequests: number;
	storeTrueRequests: number;
	fullContextRequests: number;
	deltaRequests: number;
	lastInputItems: number;
	lastDeltaInputItems?: number;
	lastPreviousResponseId?: string;
	websocketFailures: number;
	sseFallbacks: number;
	websocketFallbackActive?: boolean;
	lastWebSocketError?: string;
}

const websocketSessionCache = new Map<string, Map<string, CachedWebSocketConnection>>();
const websocketDebugStats = new Map<string, OpenAICodexWebSocketDebugStats>();
const websocketTransientCooldowns = new Map<string, WebSocketTransientCooldownState>();

function computeAuthRevision(token: string): string {
	return sha256Hex(token).slice(0, 16);
}

function buildWebSocketPoolKey(accountId: string, url: string, authRevision: string): string {
	return `${accountId}\0${url}\0${authRevision}`;
}

function getOrCreateWebSocketDebugStats(sessionId: string): OpenAICodexWebSocketDebugStats {
	let stats = websocketDebugStats.get(sessionId);
	if (!stats) {
		stats = {
			requests: 0,
			connectionsCreated: 0,
			connectionsReused: 0,
			cachedContextRequests: 0,
			storeTrueRequests: 0,
			fullContextRequests: 0,
			deltaRequests: 0,
			lastInputItems: 0,
			websocketFailures: 0,
			sseFallbacks: 0,
		};
		websocketDebugStats.set(sessionId, stats);
	}
	return stats;
}

export function getOpenAICodexWebSocketDebugStats(sessionId: string): OpenAICodexWebSocketDebugStats | undefined {
	const stats = websocketDebugStats.get(sessionId);
	if (!stats) return undefined;
	return {
		...stats,
		...(stats.websocketFallbackActive !== undefined
			? { websocketFallbackActive: isWebSocketSseFallbackActive(sessionId) }
			: {}),
	};
}

export function resetOpenAICodexWebSocketDebugStats(sessionId?: string): void {
	if (sessionId) {
		websocketDebugStats.delete(sessionId);
		websocketTransientCooldowns.delete(sessionId);
		return;
	}
	websocketDebugStats.clear();
	websocketTransientCooldowns.clear();
}

export function closeOpenAICodexWebSocketSessions(sessionId?: string): void {
	const closeEntry = (entry: CachedWebSocketConnection) => {
		if (entry.idleTimer) clearTimeout(entry.idleTimer);
		closeWebSocketSilently(entry.socket, 1000, "debug_close");
	};
	if (sessionId) {
		for (const entry of websocketSessionCache.get(sessionId)?.values() ?? []) closeEntry(entry);
		websocketSessionCache.delete(sessionId);
		return;
	}
	for (const poolEntries of websocketSessionCache.values()) {
		for (const entry of poolEntries.values()) closeEntry(entry);
	}
	websocketSessionCache.clear();
}

registerSessionResourceCleanup(closeOpenAICodexWebSocketSessions);

function isWebSocketMessageTooLargeFailure(error: unknown): boolean {
	if (error instanceof WebSocketCloseError && error.code === WEBSOCKET_MESSAGE_TOO_BIG_CLOSE_CODE) {
		return true;
	}
	if (error instanceof CodexApiError && error.code === "WebsocketMessageTooLarge") {
		return true;
	}
	if (error instanceof Error) {
		return /WebsocketMessageTooLarge|websocket_message_too_large|message too big|frame.*too large|\b1009\b/i.test(
			error.message,
		);
	}
	return false;
}

function isWebSocketSseFallbackActive(sessionId: string | undefined): boolean {
	if (!sessionId) return false;
	const state = websocketTransientCooldowns.get(sessionId);
	if (!state) return false;
	if (Date.now() >= state.cooldownUntil) {
		websocketTransientCooldowns.delete(sessionId);
		return false;
	}
	return true;
}

function recordWebSocketSuccess(sessionId: string | undefined): void {
	if (!sessionId) return;
	websocketTransientCooldowns.delete(sessionId);
	const stats = websocketDebugStats.get(sessionId);
	if (stats && stats.websocketFallbackActive !== undefined) {
		stats.websocketFallbackActive = false;
	}
}

function recordWebSocketSseFallback(sessionId: string | undefined): void {
	if (!sessionId) return;
	const stats = getOrCreateWebSocketDebugStats(sessionId);
	stats.sseFallbacks++;
	stats.websocketFallbackActive = isWebSocketSseFallbackActive(sessionId);
}

function recordWebSocketFailure(sessionId: string | undefined, error: unknown): void {
	if (!sessionId) return;
	const stats = getOrCreateWebSocketDebugStats(sessionId);
	stats.websocketFailures++;
	stats.lastWebSocketError = formatThrownValue(error);

	// Message-too-large (1009) falls back to zstd SSE for this single request only without poisoning the session.
	if (isWebSocketMessageTooLargeFailure(error)) {
		stats.websocketFallbackActive = isWebSocketSseFallbackActive(sessionId);
		return;
	}

	const previous = websocketTransientCooldowns.get(sessionId);
	const consecutiveFailures = (previous?.consecutiveFailures ?? 0) + 1;
	const cooldownMs = Math.min(
		WEBSOCKET_TRANSIENT_MAX_COOLDOWN_MS,
		WEBSOCKET_TRANSIENT_BASE_COOLDOWN_MS * 2 ** (consecutiveFailures - 1),
	);
	websocketTransientCooldowns.set(sessionId, {
		consecutiveFailures,
		cooldownUntil: Date.now() + cooldownMs,
	});
	stats.websocketFallbackActive = true;
}

type WebSocketConstructor = new (
	url: string,
	protocols?: string | string[] | { headers?: Record<string, string>; dispatcher?: unknown; proxy?: string },
) => WebSocketLike;

let _cachedWebsocket: WebSocketConstructor | null = null;
async function getWebSocketConstructor(env?: ProviderEnv): Promise<WebSocketConstructor | null> {
	if (!env && _cachedWebsocket) return _cachedWebsocket;

	// bun doesn't respect http proxy envs, ref: https://github.com/oven-sh/bun/issues/15489
	// TODO: remove this when bun supports proxy envs in websocket.
	if (typeof process !== "undefined" && process.versions?.bun) {
		const WebSocketWithProxy = class extends WebSocket {
			constructor(url: string | URL, options?: string | string[] | Record<string, unknown>) {
				let _opts: Record<string, unknown> = {};
				if (Array.isArray(options) || typeof options === "string") {
					_opts = { protocols: options };
				} else {
					_opts = { ...options };
				}

				const proxyUrl = resolveHttpProxyUrlForTarget(
					url.toString().replace(/^wss:/, "https:").replace(/^ws:/, "http:"),
					env,
				);
				// Bun's `proxy` option takes an HTTP(S) URL only, so a SOCKS proxy connects directly.
				super(url, {
					..._opts,
					...(proxyUrl && !proxyUrl.protocol.startsWith("socks") ? { proxy: proxyUrl.toString() } : {}),
				} as any);
			}
		};
		if (!env) {
			_cachedWebsocket = WebSocketWithProxy;
		}
		return WebSocketWithProxy;
	}

	const ctor = (globalThis as { WebSocket?: unknown }).WebSocket;
	if (typeof ctor !== "function") return null;
	return ctor as unknown as WebSocketConstructor;
}

export class WebSocketCloseError extends Error {
	readonly code?: number;
	readonly closeCode?: number;
	readonly reason?: string;
	readonly wasClean?: boolean;
	readonly status?: number;
	readonly headers?: Headers;

	constructor(
		message: string,
		options?: { code?: number; reason?: string; wasClean?: boolean; status?: number; headers?: Headers },
	) {
		super(message);
		this.name = "WebSocketCloseError";
		this.code = options?.code;
		this.closeCode = options?.code;
		this.reason = options?.reason;
		this.wasClean = options?.wasClean;
		this.status = options?.status;
		this.headers = options?.headers;
	}
}

function getWebSocketReadyState(socket: WebSocketLike): number | undefined {
	const readyState = (socket as { readyState?: unknown }).readyState;
	return typeof readyState === "number" ? readyState : undefined;
}

function isWebSocketReusable(socket: WebSocketLike): boolean {
	const readyState = getWebSocketReadyState(socket);
	// If readyState is unavailable, assume the runtime keeps it open/reusable.
	return readyState === undefined || readyState === 1;
}

function isWebSocketSessionExpired(entry: CachedWebSocketConnection): boolean {
	return Date.now() - entry.createdAt >= SESSION_WEBSOCKET_MAX_AGE_MS;
}

function closeWebSocketSilently(socket: WebSocketLike, code = 1000, reason = "done"): void {
	try {
		socket.close(code, reason);
	} catch {}
}

function scheduleSessionWebSocketExpiry(sessionId: string, poolKey: string, entry: CachedWebSocketConnection): void {
	if (entry.idleTimer) {
		clearTimeout(entry.idleTimer);
	}
	entry.idleTimer = setTimeout(() => {
		if (entry.busy) return;
		closeWebSocketSilently(entry.socket, 1000, "idle_timeout");
		const poolEntries = websocketSessionCache.get(sessionId);
		if (poolEntries?.get(poolKey) === entry) poolEntries.delete(poolKey);
		if (poolEntries?.size === 0) websocketSessionCache.delete(sessionId);
	}, SESSION_WEBSOCKET_CACHE_TTL_MS);
}

interface ConnectWebSocketResult {
	readonly socket: WebSocketLike;
	readonly handshakeHeaders?: Record<string, string>;
}

async function connectWebSocket(
	url: string,
	headers: Headers,
	signal?: AbortSignal,
	connectTimeoutMs = DEFAULT_WEBSOCKET_CONNECT_TIMEOUT_MS,
	env?: ProviderEnv,
	dispatcher?: unknown,
): Promise<ConnectWebSocketResult> {
	const WebSocketCtor = await getWebSocketConstructor(env);
	if (!WebSocketCtor) {
		throw new Error("WebSocket transport is not available in this runtime");
	}

	const wsHeaders = headersToRecord(headers);
	delete wsHeaders["OpenAI-Beta"];

	const proxyTargetUrl = url.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
	let proxyString: string | undefined;
	if (dispatcher === undefined) {
		try {
			const proxyUrl = resolveHttpProxyUrlForTarget(proxyTargetUrl, env);
			// The WebSocket `proxy` option takes an HTTP(S) proxy URL only; a SOCKS URL connects directly, as it
			// did when the resolver still rejected SOCKS.
			if (!proxyUrl?.protocol.startsWith("socks")) proxyString = proxyUrl?.toString();
		} catch {
			proxyString = undefined;
		}
	}

	const wsInit: { headers: Record<string, string>; dispatcher?: unknown; proxy?: string } = {
		headers: wsHeaders,
		...(dispatcher !== undefined ? { dispatcher } : {}),
		...(proxyString !== undefined ? { proxy: proxyString } : {}),
	};

	return new Promise<ConnectWebSocketResult>((resolve, reject) => {
		let settled = false;
		let timeout: ReturnType<typeof setTimeout> | undefined;
		let socket: WebSocketLike;

		try {
			socket = new WebSocketCtor(url, wsInit);
		} catch (error) {
			reject(error instanceof Error ? error : new Error(String(error)));
			return;
		}

		const cleanup = () => {
			if (timeout) {
				clearTimeout(timeout);
				timeout = undefined;
			}
			socket.removeEventListener("open", onOpen);
			socket.removeEventListener("error", onError);
			socket.removeEventListener("close", onClose);
			signal?.removeEventListener("abort", onAbort);
		};
		const fail = (error: Error, closeReason?: string) => {
			if (settled) return;
			settled = true;
			cleanup();
			if (closeReason) {
				closeWebSocketSilently(socket, 1000, closeReason);
			}
			reject(error);
		};
		const onOpen: WebSocketListener = (event) => {
			if (settled) return;
			settled = true;
			cleanup();
			const eventHeaders =
				event && typeof event === "object"
					? toHeadersInstance(
							"headers" in event
								? event.headers
								: "response" in event &&
										event.response &&
										typeof event.response === "object" &&
										"headers" in event.response
									? event.response.headers
									: undefined,
						)
					: undefined;
			resolve({
				socket,
				handshakeHeaders: eventHeaders ? headersToRecord(eventHeaders) : undefined,
			});
		};
		const onError: WebSocketListener = (event) => {
			fail(extractWebSocketError(event));
		};
		const onClose: WebSocketListener = (event) => {
			fail(extractWebSocketCloseError(event));
		};
		const onAbort = () => {
			fail(new Error("Request was aborted"), "aborted");
		};

		socket.addEventListener("open", onOpen);
		socket.addEventListener("error", onError);
		socket.addEventListener("close", onClose);
		signal?.addEventListener("abort", onAbort);

		if (connectTimeoutMs > 0) {
			timeout = setTimeout(() => {
				fail(new Error(`WebSocket connect timeout after ${connectTimeoutMs}ms`), "connect_timeout");
			}, connectTimeoutMs);
		}
		if (signal?.aborted) {
			onAbort();
		}
	});
}

function evictStaleAuthEntries(
	sessionId: string,
	poolEntries: Map<string, CachedWebSocketConnection>,
	accountId: string,
	url: string,
	authRevision: string,
): void {
	for (const [key, existing] of poolEntries.entries()) {
		if (
			existing.accountId === accountId &&
			existing.url === url &&
			existing.authRevision !== authRevision &&
			!existing.busy
		) {
			if (existing.idleTimer) clearTimeout(existing.idleTimer);
			closeWebSocketSilently(existing.socket, 1000, "auth_rotated");
			poolEntries.delete(key);
		}
	}
	if (poolEntries.size === 0) {
		websocketSessionCache.delete(sessionId);
	}
}

async function acquireWebSocket(
	url: string,
	headers: Headers,
	sessionId: string | undefined,
	accountId: string,
	authRevision: string,
	signal?: AbortSignal,
	connectTimeoutMs?: number,
	env?: ProviderEnv,
	dispatcher?: unknown,
): Promise<{
	socket: WebSocketLike;
	handshakeHeaders?: Record<string, string>;
	entry?: CachedWebSocketConnection;
	reused: boolean;
	release: (options?: { keep?: boolean }) => void;
}> {
	if (!sessionId) {
		const connected = await connectWebSocket(url, headers, signal, connectTimeoutMs, env, dispatcher);
		return {
			socket: connected.socket,
			handshakeHeaders: connected.handshakeHeaders,
			reused: false,
			release: () => closeWebSocketSilently(connected.socket),
		};
	}

	const poolKey = buildWebSocketPoolKey(accountId, url, authRevision);
	let poolEntries = websocketSessionCache.get(sessionId);
	if (poolEntries) {
		evictStaleAuthEntries(sessionId, poolEntries, accountId, url, authRevision);
		poolEntries = websocketSessionCache.get(sessionId);
	}

	const cached = poolEntries?.get(poolKey);
	if (cached) {
		if (cached.idleTimer) {
			clearTimeout(cached.idleTimer);
			cached.idleTimer = undefined;
		}
		if (!cached.busy && isWebSocketSessionExpired(cached)) {
			closeWebSocketSilently(cached.socket, 1000, "connection_age_limit");
			poolEntries?.delete(poolKey);
			if (poolEntries?.size === 0) websocketSessionCache.delete(sessionId);
		} else if (!cached.busy && isWebSocketReusable(cached.socket)) {
			cached.busy = true;
			return {
				socket: cached.socket,
				entry: cached,
				reused: true,
				release: ({ keep } = {}) => {
					if (!keep || !isWebSocketReusable(cached.socket)) {
						closeWebSocketSilently(cached.socket);
						const currentEntries = websocketSessionCache.get(sessionId);
						if (currentEntries?.get(poolKey) === cached) currentEntries.delete(poolKey);
						if (currentEntries?.size === 0) websocketSessionCache.delete(sessionId);
						return;
					}
					cached.busy = false;
					scheduleSessionWebSocketExpiry(sessionId, poolKey, cached);
				},
			};
		}
		if (cached.busy) {
			const connected = await connectWebSocket(url, headers, signal, connectTimeoutMs, env, dispatcher);
			return {
				socket: connected.socket,
				handshakeHeaders: connected.handshakeHeaders,
				reused: false,
				release: () => {
					closeWebSocketSilently(connected.socket);
				},
			};
		}
		if (!isWebSocketReusable(cached.socket)) {
			closeWebSocketSilently(cached.socket);
			poolEntries?.delete(poolKey);
			if (poolEntries?.size === 0) websocketSessionCache.delete(sessionId);
		}
	}

	const connected = await connectWebSocket(url, headers, signal, connectTimeoutMs, env, dispatcher);
	const entry: CachedWebSocketConnection = {
		socket: connected.socket,
		busy: true,
		createdAt: Date.now(),
		accountId,
		url,
		authRevision,
	};
	poolEntries = websocketSessionCache.get(sessionId);
	if (!poolEntries) {
		poolEntries = new Map();
		websocketSessionCache.set(sessionId, poolEntries);
	}
	poolEntries.set(poolKey, entry);
	return {
		socket: connected.socket,
		handshakeHeaders: connected.handshakeHeaders,
		entry,
		reused: false,
		release: ({ keep } = {}) => {
			if (!keep || !isWebSocketReusable(entry.socket)) {
				closeWebSocketSilently(entry.socket);
				if (entry.idleTimer) clearTimeout(entry.idleTimer);
				const currentEntries = websocketSessionCache.get(sessionId);
				if (currentEntries?.get(poolKey) === entry) currentEntries.delete(poolKey);
				if (currentEntries?.size === 0) websocketSessionCache.delete(sessionId);
				return;
			}
			entry.busy = false;
			scheduleSessionWebSocketExpiry(sessionId, poolKey, entry);
		},
	};
}

function isPrewarmOffline(env?: ProviderEnv, signal?: AbortSignal): boolean {
	if (signal?.aborted) return true;
	const offlineVal = env?.NYCODE_OFFLINE ?? getProviderEnvValue("NYCODE_OFFLINE", env);
	return offlineVal === "1";
}

/**
 * Asynchronously warm a reusable WebSocket connection in `websocketSessionCache` with `0` token
 * cost (handshake only). Strictly no-ops when `NYCODE_OFFLINE=1` or `signal` is aborted, and
 * swallows background handshake/network errors safely.
 */
export async function prewarmOpenAICodexSession(options: PrewarmOpenAICodexSessionOptions): Promise<boolean> {
	if (isPrewarmOffline(options.env, options.signal)) {
		return false;
	}
	if (!options.apiKey || !options.sessionId) {
		return false;
	}

	try {
		const accountId = extractAccountId(options.apiKey);
		const authRevision = computeAuthRevision(options.apiKey);
		const baseUrl = options.baseUrl ?? options.model?.baseUrl;
		const url = resolveCodexWebSocketUrl(baseUrl);
		const poolKey = buildWebSocketPoolKey(accountId, url, authRevision);

		const existingEntries = websocketSessionCache.get(options.sessionId);
		const existing = existingEntries?.get(poolKey);
		if (existing && !isWebSocketSessionExpired(existing) && isWebSocketReusable(existing.socket)) {
			return true;
		}

		const codexSessionId = clampOpenAIPromptCacheKey(options.sessionId) || uuidv7();
		const identityModel = {
			id: options.model?.id ?? "codex",
			provider: options.model?.provider ?? "openai-codex",
			api: (options.model?.api ?? "openai-codex-responses") as Api,
			baseUrl: baseUrl ?? DEFAULT_CODEX_BASE_URL,
		} as Model<"openai-codex-responses">;
		const identityHeaders = { originator: "nycode", ...getIdentityHeaders(identityModel, options.identity) };
		const wsHeaders = buildWebSocketHeaders(
			identityHeaders,
			options.model?.headers,
			options.headers,
			accountId,
			options.apiKey,
			codexSessionId,
		);
		const timeoutMs = normalizeTimeoutMs(options.timeoutMs) ?? DEFAULT_WEBSOCKET_CONNECT_TIMEOUT_MS;
		const connected = await connectWebSocket(
			url,
			wsHeaders,
			options.signal,
			timeoutMs,
			options.env,
			options.dispatcher,
		);
		if (options.signal?.aborted) {
			closeWebSocketSilently(connected.socket, 1000, "aborted");
			return false;
		}

		let poolEntries = websocketSessionCache.get(options.sessionId);
		if (poolEntries) {
			evictStaleAuthEntries(options.sessionId, poolEntries, accountId, url, authRevision);
			const raced = poolEntries.get(poolKey);
			if (raced && (raced.busy || (!isWebSocketSessionExpired(raced) && isWebSocketReusable(raced.socket)))) {
				closeWebSocketSilently(connected.socket, 1000, "duplicate_prewarm");
				return true;
			}
		} else {
			poolEntries = new Map();
			websocketSessionCache.set(options.sessionId, poolEntries);
		}

		const entry: CachedWebSocketConnection = {
			socket: connected.socket,
			busy: false,
			createdAt: Date.now(),
			accountId,
			url,
			authRevision,
		};
		poolEntries.set(poolKey, entry);
		scheduleSessionWebSocketExpiry(options.sessionId, poolKey, entry);
		return true;
	} catch {
		return false;
	}
}

const HTTP_STATUS_IN_MESSAGE_PATTERN = /(?:unexpected server response:\s*|http\s+|status(?:\s+code)?[:\s]+)(\d{3})\b/i;

function parseHttpStatusFromText(message: string | undefined): number | undefined {
	if (!message) return undefined;
	const match = message.match(HTTP_STATUS_IN_MESSAGE_PATTERN);
	if (!match) return undefined;
	const parsed = Number.parseInt(match[1]!, 10);
	return parsed >= 100 && parsed <= 599 ? parsed : undefined;
}

function extractWebSocketEventMetadata(event: unknown): { status?: number; headers?: Headers } {
	if (!event || typeof event !== "object") return {};
	const record = event as Record<string, unknown>;
	const nestedError =
		record.error && typeof record.error === "object" ? (record.error as Record<string, unknown>) : undefined;
	const responseObj =
		record.response && typeof record.response === "object"
			? (record.response as Record<string, unknown>)
			: nestedError?.response && typeof nestedError.response === "object"
				? (nestedError.response as Record<string, unknown>)
				: undefined;

	const rawStatus =
		typeof record.status === "number"
			? record.status
			: typeof record.statusCode === "number"
				? record.statusCode
				: typeof responseObj?.status === "number"
					? responseObj.status
					: typeof responseObj?.statusCode === "number"
						? responseObj.statusCode
						: typeof nestedError?.status === "number"
							? nestedError.status
							: typeof nestedError?.statusCode === "number"
								? nestedError.statusCode
								: undefined;
	const headers =
		toHeadersInstance(record.headers) ??
		toHeadersInstance(responseObj?.headers) ??
		toHeadersInstance(nestedError?.headers);
	return { status: rawStatus, headers };
}

function extractWebSocketError(event: unknown): Error {
	const metadata = extractWebSocketEventMetadata(event);
	if (event && typeof event === "object") {
		const message = "message" in event ? (event as { message?: unknown }).message : undefined;
		if (typeof message === "string" && message.length > 0) {
			const status = metadata.status ?? parseHttpStatusFromText(message);
			if (status !== undefined || metadata.headers !== undefined) {
				return new WebSocketTransportError(message, { status, headers: metadata.headers });
			}
			return new Error(message);
		}

		const nestedError = "error" in event ? (event as { error?: unknown }).error : undefined;
		if (nestedError instanceof Error && nestedError.message.length > 0) {
			const status = metadata.status ?? parseHttpStatusFromText(nestedError.message);
			if (status !== undefined || metadata.headers !== undefined) {
				return new WebSocketTransportError(nestedError.message, {
					status,
					headers: metadata.headers,
					cause: nestedError,
				});
			}
			return nestedError;
		}
		if (nestedError && typeof nestedError === "object" && "message" in nestedError) {
			const nestedMessage = (nestedError as { message?: unknown }).message;
			if (typeof nestedMessage === "string" && nestedMessage.length > 0) {
				const status = metadata.status ?? parseHttpStatusFromText(nestedMessage);
				if (status !== undefined || metadata.headers !== undefined) {
					return new WebSocketTransportError(nestedMessage, { status, headers: metadata.headers });
				}
				return new Error(nestedMessage);
			}
		}
	}
	if (metadata.status !== undefined || metadata.headers !== undefined) {
		return new WebSocketTransportError(`WebSocket error (HTTP ${metadata.status ?? "unknown"})`, {
			status: metadata.status,
			headers: metadata.headers,
		});
	}
	return new Error("WebSocket error");
}

function extractWebSocketCloseError(event: unknown): Error {
	const metadata = extractWebSocketEventMetadata(event);
	if (event && typeof event === "object") {
		const code = "code" in event ? (event as { code?: unknown }).code : undefined;
		const reason = "reason" in event ? (event as { reason?: unknown }).reason : undefined;
		const wasClean = "wasClean" in event ? (event as { wasClean?: unknown }).wasClean : undefined;
		const codeText = typeof code === "number" ? ` ${code}` : "";
		let reasonText = typeof reason === "string" && reason.length > 0 ? ` ${reason}` : "";
		if (!reasonText && code === WEBSOCKET_MESSAGE_TOO_BIG_CLOSE_CODE) {
			reasonText = " message too big";
		}
		const status = metadata.status ?? (typeof reason === "string" ? parseHttpStatusFromText(reason) : undefined);
		return new WebSocketCloseError(`WebSocket closed${codeText}${reasonText}`.trim(), {
			code: typeof code === "number" ? code : undefined,
			reason: typeof reason === "string" && reason.length > 0 ? reason : undefined,
			wasClean: typeof wasClean === "boolean" ? wasClean : undefined,
			status,
			headers: metadata.headers,
		});
	}
	return new Error("WebSocket closed");
}

async function decodeWebSocketData(data: unknown): Promise<string | null> {
	if (typeof data === "string") return data;
	if (data instanceof ArrayBuffer) {
		return new TextDecoder().decode(new Uint8Array(data));
	}
	if (ArrayBuffer.isView(data)) {
		const view = data as ArrayBufferView;
		return new TextDecoder().decode(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
	}
	if (data && typeof data === "object" && "arrayBuffer" in data) {
		const blobLike = data as { arrayBuffer: () => Promise<ArrayBuffer> };
		const arrayBuffer = await blobLike.arrayBuffer();
		return new TextDecoder().decode(new Uint8Array(arrayBuffer));
	}
	return null;
}

async function* parseWebSocket(
	socket: WebSocketLike,
	signal?: AbortSignal,
	idleTimeoutMs?: number,
): AsyncGenerator<Record<string, unknown>> {
	const queue: Record<string, unknown>[] = [];
	let pending: (() => void) | null = null;
	let done = false;
	let failed: Error | null = null;
	let sawCompletion = false;

	const wake = () => {
		if (!pending) return;
		const resolve = pending;
		pending = null;
		resolve();
	};

	const onMessage: WebSocketListener = (event) => {
		void (async () => {
			let text: string | null = null;
			try {
				if (!event || typeof event !== "object" || !("data" in event)) return;
				text = await decodeWebSocketData((event as { data?: unknown }).data);
				if (!text) return;
				const parsed = JSON.parse(text) as Record<string, unknown>;
				const type = typeof parsed.type === "string" ? parsed.type : "";
				if (type === "response.completed" || type === "response.done" || type === "response.incomplete") {
					sawCompletion = true;
					done = true;
				}
				queue.push(parsed);
				wake();
			} catch (cause) {
				failed = new CodexProtocolError(`Invalid Codex WebSocket JSON: ${formatThrownValue(cause)}`, {
					cause,
					payload: text,
				});
				done = true;
				wake();
			}
		})();
	};

	const onError: WebSocketListener = (event) => {
		failed = extractWebSocketError(event);
		done = true;
		wake();
	};

	const onClose: WebSocketListener = (event) => {
		if (sawCompletion) {
			done = true;
			wake();
			return;
		}
		if (!failed) {
			failed = extractWebSocketCloseError(event);
		}
		done = true;
		wake();
	};

	const onAbort = () => {
		failed = new Error("Request was aborted");
		done = true;
		wake();
	};

	socket.addEventListener("message", onMessage);
	socket.addEventListener("error", onError);
	socket.addEventListener("close", onClose);
	signal?.addEventListener("abort", onAbort);

	try {
		while (true) {
			if (signal?.aborted) {
				throw new Error("Request was aborted");
			}
			if (queue.length > 0) {
				yield queue.shift()!;
				continue;
			}
			if (done) break;
			let timeout: ReturnType<typeof setTimeout> | undefined;
			await new Promise<void>((resolve, reject) => {
				pending = resolve;
				if (idleTimeoutMs !== undefined && idleTimeoutMs > 0) {
					timeout = setTimeout(() => {
						const error = new Error(`WebSocket idle timeout after ${idleTimeoutMs}ms`);
						failed = error;
						done = true;
						pending = null;
						closeWebSocketSilently(socket, 1000, "idle_timeout");
						reject(error);
					}, idleTimeoutMs);
				}
			}).finally(() => {
				if (timeout) {
					clearTimeout(timeout);
				}
			});
		}

		if (failed) {
			throw failed;
		}
		if (!sawCompletion) {
			throw new Error("WebSocket stream closed before response.completed");
		}
	} finally {
		socket.removeEventListener("message", onMessage);
		socket.removeEventListener("error", onError);
		socket.removeEventListener("close", onClose);
		signal?.removeEventListener("abort", onAbort);
	}
}

function requestBodyWithoutInput(body: RequestBody): RequestBody {
	const { input: _input, previous_response_id: _previousResponseId, ...rest } = body;
	return rest;
}

function responseInputsEqual(a: ResponseInput | undefined, b: ResponseInput | undefined): boolean {
	return JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
}

function requestBodiesMatchExceptInput(a: RequestBody, b: RequestBody): boolean {
	return JSON.stringify(requestBodyWithoutInput(a)) === JSON.stringify(requestBodyWithoutInput(b));
}

function getCachedWebSocketInputDelta(
	body: RequestBody,
	continuation: CachedWebSocketContinuationState,
): ResponseInput | undefined {
	if (!requestBodiesMatchExceptInput(body, continuation.lastRequestBody)) {
		return undefined;
	}

	const currentInput = body.input ?? [];
	const baseline = [...(continuation.lastRequestBody.input ?? []), ...continuation.lastResponseItems];
	if (currentInput.length < baseline.length) {
		return undefined;
	}

	const prefix = currentInput.slice(0, baseline.length);
	if (!responseInputsEqual(prefix, baseline)) {
		return undefined;
	}

	return currentInput.slice(baseline.length);
}

function buildCachedWebSocketRequestBody(entry: CachedWebSocketConnection, body: RequestBody): RequestBody {
	const continuation = entry.continuation;
	if (!continuation) {
		return body;
	}

	const delta = getCachedWebSocketInputDelta(body, continuation);
	if (!delta || !continuation.lastResponseId) {
		entry.continuation = undefined;
		return body;
	}

	return orderResponsesRequestPayload({
		...body,
		previous_response_id: continuation.lastResponseId,
		input: delta,
	});
}

async function* startWebSocketOutputOnFirstEvent(
	events: AsyncIterable<ResponseStreamEvent>,
	onStart: () => void,
): AsyncGenerator<ResponseStreamEvent> {
	let started = false;
	for await (const event of events) {
		if (!started) {
			started = true;
			onStart();
		}
		yield event;
	}
}

async function processWebSocketStream(
	url: string,
	body: RequestBody,
	headers: Headers,
	output: AssistantMessage,
	stream: AssistantMessageEventStream,
	model: Model<"openai-codex-responses">,
	onStart: () => void,
	idleTimeoutMs: number | undefined,
	websocketConnectTimeoutMs: number | undefined,
	cacheSessionId: string | undefined,
	accountId: string,
	authRevision: string,
	grammarToolInputProperties: ReadonlyMap<string, string>,
	options?: OpenAICodexResponsesOptions,
	onTurnStateHeaders?: (headers: Headers | Readonly<Record<string, unknown>> | undefined) => void,
): Promise<void> {
	const { socket, handshakeHeaders, entry, reused, release } = await acquireWebSocket(
		url,
		headers,
		cacheSessionId,
		accountId,
		authRevision,
		options?.signal,
		websocketConnectTimeoutMs,
		options?.env,
		options?.dispatcher,
	);
	if (handshakeHeaders) {
		onTurnStateHeaders?.(handshakeHeaders);
		await options?.onResponse?.({ status: 101, headers: handshakeHeaders }, model);
		await notifyCodexRateLimitHeaders(handshakeHeaders, model, options?.onCodexRateLimits);
	}
	let keepConnection = true;
	const useCachedContext = options?.transport === "websocket-cached" || options?.transport === "auto";
	// ChatGPT Codex Responses rejects `store: true` ("Store must be set to false").
	// WebSocket continuation still works via connection-scoped previous_response_id state.
	const fullBody = body;
	const requestBody = orderResponsesRequestPayload(
		useCachedContext && entry ? buildCachedWebSocketRequestBody(entry, fullBody) : fullBody,
	);
	const stats = cacheSessionId ? getOrCreateWebSocketDebugStats(cacheSessionId) : undefined;
	if (stats) {
		stats.requests++;
		if (reused) stats.connectionsReused++;
		else stats.connectionsCreated++;
		if (useCachedContext) stats.cachedContextRequests++;
		if (requestBody.store === true) stats.storeTrueRequests++;
		stats.lastInputItems = requestBody.input?.length ?? 0;
		if (requestBody.previous_response_id) {
			stats.deltaRequests++;
			stats.lastDeltaInputItems = requestBody.input?.length ?? 0;
			stats.lastPreviousResponseId = requestBody.previous_response_id;
		} else {
			stats.fullContextRequests++;
			stats.lastDeltaInputItems = undefined;
			stats.lastPreviousResponseId = undefined;
		}
	}
	try {
		socket.send(JSON.stringify({ type: "response.create", ...requestBody }));
		await processResponsesStream(
			startWebSocketOutputOnFirstEvent(
				mapCodexEvents(
					parseWebSocket(socket, options?.signal, idleTimeoutMs),
					output,
					model,
					options?.onProviderStreamEvent,
					{
						onTurnStateHeaders,
						onResponse: options?.onResponse,
						onCodexRateLimits: options?.onCodexRateLimits,
					},
				),
				onStart,
			),
			output,
			stream,
			model,
			{
				serviceTier: options?.serviceTier,
				grammarToolInputProperties,
				resolveServiceTier: resolveCodexServiceTier,
				applyServiceTierPricing: (usage, serviceTier) => applyServiceTierPricing(usage, serviceTier, model),
			},
		);
		if (options?.signal?.aborted) {
			keepConnection = false;
		} else if (useCachedContext && entry && output.responseId) {
			const responseItems = convertResponsesMessages(
				model,
				normalizeContext({ messages: [output] }),
				CODEX_TOOL_CALL_PROVIDERS,
				{ grammarToolInputProperties },
			).filter((item) => item.type !== "function_call_output" && item.type !== "custom_tool_call_output");
			entry.continuation = {
				lastRequestBody: fullBody,
				lastResponseId: output.responseId,
				lastResponseItems: responseItems,
			};
		}
	} catch (error) {
		if (entry) {
			entry.continuation = undefined;
		}
		keepConnection = false;
		throw error;
	} finally {
		release({ keep: keepConnection });
	}
}

// ============================================================================
// Error Handling
// ============================================================================

function parseErrorResponseText(
	raw: string,
	status: number,
	statusText: string,
): { message: string; friendlyMessage?: string } {
	let message = raw || statusText || "Request failed";
	let friendlyMessage: string | undefined;

	try {
		const parsed = JSON.parse(raw) as {
			error?: { code?: string; type?: string; message?: string; plan_type?: string; resets_at?: number };
		};
		const err = parsed?.error;
		if (err) {
			const code = err.code || err.type || "";
			if (/usage_limit_reached|usage_not_included|rate_limit_exceeded/i.test(code) || status === 429) {
				const plan = err.plan_type ? ` (${err.plan_type.toLowerCase()} plan)` : "";
				const mins = err.resets_at
					? Math.max(0, Math.round((err.resets_at * 1000 - Date.now()) / 60000))
					: undefined;
				const when = mins !== undefined ? ` Try again in ~${mins} min.` : "";
				friendlyMessage = `You have hit your ChatGPT usage limit${plan}.${when}`.trim();
			}
			message = err.message || friendlyMessage || message;
		}
	} catch {}

	return { message, friendlyMessage };
}

// ============================================================================
// Auth & Headers
// ============================================================================

function extractAccountId(token: string): string {
	const accountId = extractOpenAICodexAccountId(token);
	if (!accountId) {
		throw new Error("Failed to extract accountId from token");
	}
	return accountId;
}

function buildBaseCodexHeaders(
	defaultHeaders: Record<string, string>,
	initHeaders: Record<string, string> | undefined,
	additionalHeaders: ProviderHeaders | undefined,
	accountId: string,
	token: string,
): Headers {
	// Defaults first so model and caller headers can override them, matching the other providers.
	const headers = new Headers(defaultHeaders);
	for (const [key, value] of Object.entries(initHeaders || {})) {
		headers.set(key, value);
	}
	for (const [key, value] of Object.entries(additionalHeaders || {})) {
		if (value === null) {
			headers.delete(key);
		} else {
			headers.set(key, value);
		}
	}
	headers.set("Authorization", `Bearer ${token}`);
	headers.set("chatgpt-account-id", accountId);
	return headers;
}

function buildSSEHeaders(
	defaultHeaders: Record<string, string>,
	initHeaders: Record<string, string> | undefined,
	additionalHeaders: ProviderHeaders | undefined,
	accountId: string,
	token: string,
	sessionId?: string,
): Headers {
	const headers = buildBaseCodexHeaders(defaultHeaders, initHeaders, additionalHeaders, accountId, token);
	headers.set("OpenAI-Beta", "responses=experimental");
	headers.set("accept", "text/event-stream");
	headers.set("content-type", "application/json");

	if (sessionId) {
		headers.set("session-id", sessionId);
		headers.set("x-client-request-id", sessionId);
	}

	return headers;
}

function buildWebSocketHeaders(
	defaultHeaders: Record<string, string>,
	initHeaders: Record<string, string> | undefined,
	additionalHeaders: ProviderHeaders | undefined,
	accountId: string,
	token: string,
	requestId: string,
): Headers {
	const headers = buildBaseCodexHeaders(defaultHeaders, initHeaders, additionalHeaders, accountId, token);
	headers.delete("accept");
	headers.delete("content-type");
	headers.delete("OpenAI-Beta");
	headers.delete("openai-beta");
	headers.set("OpenAI-Beta", OPENAI_BETA_RESPONSES_WEBSOCKETS);
	headers.set("x-client-request-id", requestId);
	headers.set("session-id", requestId);
	return headers;
}
