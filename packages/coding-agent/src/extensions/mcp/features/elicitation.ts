import type { ElicitationCreateParams, ElicitationResult } from "@nycode/mcp";
import { openBrowser } from "../../../browser/open-browser.ts";
import type { ExtensionContext } from "../../../core/extensions/types.ts";

export const MAX_ELICITATION_URL_LENGTH = 8_000;

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export type UrlValidationResult =
	| { readonly ok: true; readonly url: URL; readonly domain: string }
	| { readonly ok: false; readonly reason: string };

/**
 * Validate an MCP `url` elicitation target:
 * - max 8,000 characters
 * - `https:` only (or `http:` strictly on loopback for local development)
 */
export function validateElicitationUrl(rawUrl: string | undefined): UrlValidationResult {
	if (!rawUrl || !rawUrl.trim()) return { ok: false, reason: "Missing elicitation URL" };
	if (rawUrl.length > MAX_ELICITATION_URL_LENGTH) {
		return { ok: false, reason: `Elicitation URL exceeds ${MAX_ELICITATION_URL_LENGTH} characters` };
	}
	let parsed: URL;
	try {
		parsed = new URL(rawUrl);
	} catch {
		return { ok: false, reason: "Invalid elicitation URL" };
	}
	if (parsed.protocol === "https:") {
		return { ok: true, url: parsed, domain: parsed.host };
	}
	if (parsed.protocol === "http:" && LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) {
		return { ok: true, url: parsed, domain: parsed.host };
	}
	return { ok: false, reason: `Unsupported elicitation URL scheme: ${parsed.protocol}` };
}

export interface ElicitationHookRunner {
	onElicitation?(event: {
		server: string;
		params: ElicitationCreateParams;
	}): Promise<ElicitationResult | undefined> | ElicitationResult | undefined;
	onElicitationResult?(event: {
		server: string;
		params: ElicitationCreateParams;
		result: ElicitationResult;
	}): Promise<void> | void;
}

export interface HandleElicitationOptions {
	readonly ctx?: ExtensionContext;
	readonly openUrl?: (url: string) => void;
	readonly hooks?: ElicitationHookRunner;
	readonly signal?: AbortSignal;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function promptFormFields(
	serverName: string,
	params: ElicitationCreateParams,
	ctx: ExtensionContext,
	signal: AbortSignal | undefined,
): Promise<ElicitationResult> {
	const banner = `[MCP: ${serverName}] ${params.message}`;
	const schema = isPlainObject(params.requestedSchema) ? params.requestedSchema : undefined;
	const props = schema && isPlainObject(schema.properties) ? schema.properties : undefined;
	const entries = props ? Object.entries(props) : [];

	if (entries.length === 0) {
		const accepted = await ctx.ui.confirm(banner, "Approve request?");
		return accepted ? { action: "accept", content: {} } : { action: "decline" };
	}

	const content: Record<string, unknown> = {};
	for (const [key, rawField] of entries) {
		if (signal?.aborted) return { action: "cancel" };
		const field = isPlainObject(rawField) ? rawField : {};
		const title = typeof field.title === "string" ? field.title : key;
		const desc = typeof field.description === "string" ? field.description : "";
		const promptLabel = desc ? `${banner}\n${title} — ${desc}` : `${banner}\n${title}`;

		if (field.type === "boolean") {
			content[key] = await ctx.ui.confirm(promptLabel, key);
			continue;
		}
		if (Array.isArray(field.enum) && field.enum.every((v) => typeof v === "string")) {
			const choice = await ctx.ui.select(promptLabel, field.enum as string[]);
			if (choice === undefined) return { action: "cancel" };
			content[key] = choice;
			continue;
		}
		const placeholder = field.default !== undefined ? String(field.default) : "";
		const value = await ctx.ui.input(promptLabel, placeholder, { signal });
		if (value === undefined) return { action: "cancel" };
		if (field.type === "number" || field.type === "integer") {
			const num = Number(value.trim());
			if (!Number.isFinite(num)) return { action: "cancel" };
			content[key] = field.type === "integer" ? Math.trunc(num) : num;
		} else {
			content[key] = value;
		}
	}
	return { action: "accept", content };
}

/**
 * Handle an MCP server's `elicitation/create` request (both `form` and `url` modes).
 * Declines safely when no UI is present unless an explicit `Elicitation` hook decides it.
 */
export async function handleElicitation(
	serverName: string,
	params: ElicitationCreateParams,
	options: HandleElicitationOptions = {},
): Promise<ElicitationResult> {
	const finish = async (result: ElicitationResult): Promise<ElicitationResult> => {
		try {
			await options.hooks?.onElicitationResult?.({ server: serverName, params, result });
		} catch {
			// A failing ElicitationResult hook does not change the answer already given.
		}
		return result;
	};

	try {
		const hookResult = await options.hooks?.onElicitation?.({ server: serverName, params });
		if (hookResult) return finish(hookResult);
	} catch {
		// A failing Elicitation hook falls back to asking the user.
	}

	const ctx = options.ctx;
	if (!ctx?.hasUI) {
		return finish({ action: "decline" });
	}

	const mode = params.mode ?? (params.url !== undefined ? "url" : "form");
	if (mode === "url") {
		const validated = validateElicitationUrl(params.url);
		if (!validated.ok) return finish({ action: "decline" });
		const approved = await ctx.ui.confirm(
			`MCP server "${serverName}" wants to open a URL`,
			`${params.message}\n\nDomain: ${validated.domain}\nURL: ${validated.url.href}`,
		);
		if (!approved) return finish({ action: "decline" });
		(options.openUrl ?? openBrowser)(validated.url.href);
		return finish({ action: "accept" });
	}

	const result = await promptFormFields(serverName, params, ctx, options.signal);
	return finish(result);
}
