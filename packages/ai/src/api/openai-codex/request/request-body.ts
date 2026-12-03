// Codex Responses request body and reasoning-effort resolution.

import type { Model } from "../../../types/model-types.ts";
import type { TranscriptContext } from "../../../types/tools-and-context.ts";
import { resolveTranscriptTools } from "../../../utils/transcript.ts";
import { convertResponsesMessages } from "../../openai/responses/convert-messages.ts";
import {
	buildResponsesOutputSchemaFormat,
	convertResponsesTools,
	getResponsesToolSupport,
	orderResponsesRequestPayload,
} from "../../openai/responses/request-payload.ts";
import type { OpenAICodexResponsesOptions, RequestBody } from "../codex-types.ts";

export const CODEX_TOOL_CALL_PROVIDERS = new Set(["openai", "openai-codex", "opencode"]);

// The Responses API rejects max_output_tokens below 16: https://github.com/earendil-works/pi/issues/6265
const MIN_OUTPUT_TOKENS = 16;

// Fixed reasoning.effort while configuration_update items carry the thinking level.
const CONFIGURATION_UPDATE_REQUEST_EFFORT = "medium";

/** Effort to send in configuration_update items, or undefined to send it as reasoning.effort. */
export function getConfigurationUpdateEffort(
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

export function buildRequestBody(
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
		...(configurationUpdateEffort === undefined ? {} : { configurationUpdateEffort }),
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
		...(cacheSessionId === undefined ? {} : { prompt_cache_key: cacheSessionId }),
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
