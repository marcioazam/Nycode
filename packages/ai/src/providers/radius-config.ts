import type { OAuthCredential } from "../auth/types.ts";
import type { Model } from "../types/model-types.ts";
import type { ThinkingLevelMap } from "./model-schema.ts";
import {
	MAX_CATALOG_RESPONSE_BYTES,
	readBoundedErrorResponse,
	readBoundedResponseJson,
} from "../utils/errors/error-body.ts";
import { ownedSlice } from "../utils/text/text.ts";

const RADIUS_CONFIG_TIMEOUT_MS = 15_000;

export type RadiusGatewayModel = {
	id: string;
	name: string;
	reasoning: boolean;
	thinkingLevelMap?: ThinkingLevelMap;
	input: ("text" | "image")[];
	cost: Model<"nycode-messages">["cost"];
	contextWindow: number;
	maxTokens: number;
};

export type RadiusGatewayConfig = {
	baseUrl: string;
	models: RadiusGatewayModel[];
};

export type RadiusOAuthCredential = OAuthCredential & {
	gatewayConfig?: RadiusGatewayConfig;
};

function isRadiusGatewayModel(value: unknown): value is RadiusGatewayModel {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
	const model = value as Partial<RadiusGatewayModel>;
	return (
		typeof model.id === "string" &&
		typeof model.name === "string" &&
		typeof model.reasoning === "boolean" &&
		Array.isArray(model.input) &&
		typeof model.cost === "object" &&
		model.cost !== null &&
		!Array.isArray(model.cost) &&
		typeof model.contextWindow === "number" &&
		typeof model.maxTokens === "number"
	);
}

function sanitizeRadiusGatewayConfig(config: unknown): RadiusGatewayConfig | undefined {
	if (typeof config !== "object" || config === null || Array.isArray(config)) return undefined;
	const { baseUrl, models } = config as Partial<RadiusGatewayConfig>;
	if (typeof baseUrl !== "string" || !Array.isArray(models)) return undefined;
	return {
		baseUrl,
		models: models.filter(isRadiusGatewayModel).map((model) => ({ ...model })),
	};
}

export function normalizeRadiusGatewayUrl(value: string): string {
	const withScheme = /^https?:\/\//iu.test(value) ? value : `https://${value}`;
	return withScheme.replace(/\/+$/u, "");
}

/** Normalize a configured gateway origin; there is no default, so a missing one is an error naming the variable. */
export function requireRadiusGateway(value: string | undefined): string {
	if (!value?.trim()) throw new Error("There is no default Radius gateway: set NYCODE_RADIUS_GATEWAY.");
	return normalizeRadiusGatewayUrl(value.trim());
}

export function getRadiusCredentialConfig(credential: OAuthCredential | undefined): RadiusGatewayConfig | undefined {
	return sanitizeRadiusGatewayConfig((credential as RadiusOAuthCredential | undefined)?.gatewayConfig);
}

export function getRadiusModelsFromConfig(providerId: string, config: RadiusGatewayConfig): Model<"nycode-messages">[] {
	return config.models.map((model) => ({
		...model,
		api: "nycode-messages",
		provider: providerId,
		baseUrl: config.baseUrl,
	}));
}

export function getRadiusModels(
	providerId: string,
	credential: OAuthCredential | undefined,
): Model<"nycode-messages">[] {
	const config = getRadiusCredentialConfig(credential);
	return config ? getRadiusModelsFromConfig(providerId, config) : [];
}

function truncateHttpBody(body: string): string {
	const trimmed = body.trim();
	return trimmed.length > 512 ? `${ownedSlice(trimmed, 0, 512)}…` : trimmed;
}

export async function loadRadiusGatewayConfig(
	gateway: string,
	apiKey?: string,
	signal?: AbortSignal,
): Promise<RadiusGatewayConfig> {
	const headers: Record<string, string> = { accept: "application/json" };
	if (apiKey) headers.authorization = `Bearer ${apiKey}`;
	// A gateway that accepts the connection and never answers must not stall the catalog refresh.
	const timeout = AbortSignal.timeout(RADIUS_CONFIG_TIMEOUT_MS);
	const response = await fetch(new URL("/v1/config", gateway), {
		headers,
		signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
	});
	if (!response.ok) {
		const detail = await readBoundedErrorResponse(response, { signal });
		throw new Error(`Could not load Radius config from ${gateway}: ${response.status}: ${truncateHttpBody(detail)}`);
	}
	const rawConfig = await readBoundedResponseJson(response, { maxBytes: MAX_CATALOG_RESPONSE_BYTES, signal });
	const config = sanitizeRadiusGatewayConfig(rawConfig);
	if (!config) throw new Error(`Invalid Radius config from ${gateway}`);
	return config;
}
