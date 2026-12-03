import type {
	ApiStreamOptions,
	AssistantMessageEventStream,
	Model,
	Provider,
	RefreshModelsContext,
	SimpleStreamOptions,
	TranscriptContext,
} from "@nycode/ai";

import { AGENT_PLATFORM_MARKER, agentPlatformConfigured } from "./acp/policy/compliance.ts";
import { AntigravityAcpError } from "./acp/protocol/errors.ts";
import { hasSavedGoogleLogin, isGoogleLoginMarker, newGoogleLoginMarker } from "./auth.ts";
import { FALLBACK_MODELS, modelForAcpStream, PROVIDER_ID, projectModels, restoreModels } from "./models.ts";
import { AntigravityRuntime } from "./runtime/runtime.ts";

export interface AntigravityProviderBundle {
	provider: Provider<"antigravity-acp">;
	runtime: AntigravityRuntime;
}

/** `id` other than PROVIDER_ID is an extra account (`antigravity-acp2`, …): Google login only, never an ambient key. */
export function createAntigravityProvider(
	runtime = new AntigravityRuntime(),
	id = PROVIDER_ID,
): AntigravityProviderBundle {
	const extra = id !== PROVIDER_ID;
	// The catalog stays tagged PROVIDER_ID inside (restore/persist); the registry sees this provider's id.
	const tag = (list: Model<"antigravity-acp">[]) => (extra ? list.map((model) => ({ ...model, provider: id })) : list);
	let models = [...FALLBACK_MODELS];
	let listed = tag(models);
	const label = extra ? `Google Antigravity (ACP) ${id}` : "Google Antigravity (ACP)";
	const setModels = (next: Model<"antigravity-acp">[]) => {
		models = next;
		listed = tag(next);
	};
	const provider: Provider<"antigravity-acp"> = {
		id,
		name: label,
		auth: {
			oauth: {
				name: label,
				loginLabel: "Sign in with Google",
				async login(interaction) {
					interaction.notify({ type: "progress", message: "Starting Antigravity Google login…" });
					await runtime.loginGoogle(
						interaction.signal,
						(message) => interaction.notify({ type: "progress", message }),
						{
							showAuthorizationUrl(url, instructions) {
								interaction.notify({
									type: "info",
									message: instructions,
									links: [{ url, label: "Google authorization" }],
								});
							},
							promptForCallback: (signal) =>
								interaction.prompt({
									type: "manual_code",
									message: "Paste the final localhost callback URL (or authorization code):",
									placeholder: "http://127.0.0.1:PORT/?state=…&code=…",
									signal,
								}),
						},
					);
					const marker = newGoogleLoginMarker();
					return {
						type: "oauth",
						// The marker identifies the login without copying Google's tokens into Pi's auth store.
						refresh: marker,
						access: marker,
						expires: Number.MAX_SAFE_INTEGER,
					};
				},
				async refresh(credential) {
					return credential;
				},
				async toAuth(credential) {
					return { apiKey: savedGoogleLogin(credential.access, runtime.geminiHome, id) };
				},
			},
			apiKey: {
				name: "Antigravity Gemini API key",
				async login(interaction) {
					const key = await interaction.prompt({
						type: "secret",
						message: "Gemini API key",
						placeholder: "AIza…",
					});
					if (!key.trim()) throw new Error("Gemini API key is required");
					interaction.notify({ type: "progress", message: "Verifying Gemini API key…" });
					await runtime.verifyApiKey(key.trim(), interaction.signal, (message) =>
						interaction.notify({ type: "progress", message }),
					);
					return { type: "api_key", key: key.trim() };
				},
				async check({ ctx, credential }) {
					if (credential?.key) return { type: "api_key", source: "Pi auth store" };
					if (await ctx.env("GEMINI_API_KEY")) return { type: "api_key", source: "GEMINI_API_KEY" };
					if (agentPlatformConfigured()) return { type: "api_key", source: "Agent Platform environment" };
					return undefined;
				},
				async resolve({ ctx, credential }) {
					const key = credential?.key ?? (await ctx.env("GEMINI_API_KEY"));
					if (key) {
						return {
							auth: { apiKey: key },
							source: credential?.key ? "Pi auth store" : "GEMINI_API_KEY",
						};
					}
					// Compliant Agent Platform path: agy reads GOOGLE_API_KEY or GOOGLE_CLOUD_PROJECT/LOCATION (+ ADC) itself.
					if (agentPlatformConfigured())
						return { auth: { apiKey: AGENT_PLATFORM_MARKER }, source: "Agent Platform environment" };
					return undefined;
				},
			},
		},
		getModels: () => listed,
		async refreshModels(context: RefreshModelsContext) {
			if (!context.allowNetwork) {
				// Restore the last discovered catalog before Pi resolves startup model
				// patterns, so models outside the offline fallback stay selectable.
				const restored = restoreModels(context.stored?.models ?? []);
				if (restored.length === 0) return;
				await context.publish({ update: () => setModels(restored) });
				return;
			}
			let discovered: ReturnType<typeof projectModels>;
			try {
				const key =
					context.credential?.type === "oauth"
						? savedGoogleLogin(context.credential.access, runtime.geminiHome, id)
						: context.credential?.type === "api_key"
							? context.credential.key
							: extra
								? undefined
								: process.env.GEMINI_API_KEY?.trim() ||
									(agentPlatformConfigured() ? AGENT_PLATFORM_MARKER : undefined);
				if (!key) return;
				discovered = projectModels(await runtime.discoverModels(key, context.signal));
			} catch {
				// Startup refresh must not hide the conservative offline catalog when
				// authentication is absent, expired, or temporarily unavailable.
				return;
			}
			if (discovered.length === 0) return;
			await context.publish({
				persist: { models: discovered, checkedAt: Date.now() },
				update: () => setModels(discovered),
			});
		},
		stream(model, context, options) {
			return stream(runtime, modelForAcpStream(model, models), context, options);
		},
		streamSimple(model, context, options) {
			return stream(runtime, modelForAcpStream(model, models), context, options);
		},
	};
	// Owner decision (2026-11-27): Google login only; an extra account must never fall back to an ambient key.
	if (extra) delete provider.auth.apiKey;
	return { provider, runtime };
}

function savedGoogleLogin(marker: string, home: string | undefined, id: string): string {
	if (!isGoogleLoginMarker(marker) || !hasSavedGoogleLogin(home)) {
		throw new AntigravityAcpError("auth", `No saved Google login for this Pi profile. Run /login ${id}.`);
	}
	return marker;
}

function stream(
	runtime: AntigravityRuntime,
	model: Model<"antigravity-acp">,
	context: TranscriptContext,
	options: ApiStreamOptions<"antigravity-acp"> | SimpleStreamOptions | undefined,
): AssistantMessageEventStream {
	return runtime.stream(model, context, options as SimpleStreamOptions | undefined).stream;
}
