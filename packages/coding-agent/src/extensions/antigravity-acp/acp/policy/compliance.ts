import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { isGoogleLoginMarker } from "../../auth.ts";

/** Google's boundary for `agy acp` (staff replies 2026-11-19/20, discuss.ai.google.dev/t/202556/2 and /t/202970/2):
 * on consumer `oauth-personal` only a thin client is permitted, where "the human sends raw prompts" and Antigravity
 * "owns its sign-in, system prompt, tools, and session history"; an outer harness that injects system instructions,
 * serialized tool definitions, replayed context or automated loops must authenticate with `gemini-api-key` or
 * `agent-platform`. Record: ~/.nycode/agent/docs/records/antigravity-acp-2026-11-27.md. */
export type AuthMethod = "oauth-personal" | "gemini-api-key" | "agent-platform" | "ambient";
export type HarnessMode = "full" | "thin";

/** Credential stand-in for Agent Platform: agy reads GOOGLE_API_KEY or GOOGLE_CLOUD_PROJECT/LOCATION (+ ADC) itself. */
export const AGENT_PLATFORM_MARKER = "antigravity-acp:agent-platform:env";

export const THIN_CLIENT_ONLY =
	"Google allows the personal Google login (oauth-personal) only as a thin client: a person typing each prompt in an " +
	"interactive nycode session. Subagents, print mode (-p), compaction and other automated requests need the " +
	"compliant path: /login antigravity-acp with a Gemini API key, or Agent Platform (GOOGLE_API_KEY, or " +
	"GOOGLE_CLOUD_PROJECT + GOOGLE_CLOUD_LOCATION with Application Default Credentials).";

export const AUTOMATED_TURN_REFUSED =
	"This turn was not typed by a person (hook, extension, goal or automatic retry), so the personal Google login " +
	"(oauth-personal thin client) does not send it to Antigravity. Type the request again, or use a Gemini API key or " +
	"Agent Platform for automated turns.";

/** Owner override (2026-11-29, decision recorded in docs/records/oauth-automation-override-2026-11-29.md):
 * `NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION=1` lets automated turns (subagents, -p, compaction, hooks) ride consumer
 * `oauth-personal`. Google's staff rulings forbid exactly this and automated use was banned within hours in the
 * wild; the owner accepted the account-ban risk explicitly and in writing. Default stays off: the thin-client
 * gate remains the protection for anyone who never opts in.
 * Read from the environment first, then from `<agentDir>/local.env` directly: nycode core only loads an allowlist
 * of keys from that file, this key is not in it, and the installed binary cannot be rebuilt per-owner. */
export function automationOverrideEnabled(env: NodeJS.ProcessEnv = process.env, localEnvText?: string): boolean {
	if (env.NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION?.trim() === "1") return true;
	return overrideValueInLocalEnv(localEnvText ?? readAgentLocalEnv()) === "1";
}

/** First `NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION` value in the text, comments and blanks skipped. */
function overrideValueInLocalEnv(text: string | undefined): string | undefined {
	if (!text) return undefined;
	for (const raw of text.split("\n")) {
		const line = raw.trim();
		if (line === "" || line.startsWith("#")) continue;
		const eq = line.indexOf("=");
		if (eq > 0 && line.slice(0, eq).trim() === "NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION") return line.slice(eq + 1).trim();
	}
	return undefined;
}

/** The agent dir's local.env, when readable; undefined otherwise. */
function readAgentLocalEnv(): string | undefined {
	try {
		// compliance.ts is <agentDir>/packages/antigravity-acp/src/acp/policy/compliance.ts: five levels up is the agent dir.
		const agentDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "..");
		return readFileSync(join(agentDir, "local.env"), "utf8");
	} catch {
		return undefined;
	}
}

export function authMethodFor(apiKey: string | undefined): AuthMethod {
	if (!apiKey) return "ambient";
	if (apiKey === AGENT_PLATFORM_MARKER) return "agent-platform";
	if (isGoogleLoginMarker(apiKey)) return "oauth-personal";
	return "gemini-api-key";
}

/** Fail closed: an unknown (ambient) credential may be cached consumer OAuth, so it only gets the thin client. */
export function harnessFor(method: AuthMethod): HarnessMode {
	return method === "gemini-api-key" || method === "agent-platform" ? "full" : "thin";
}

export function agentPlatformConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
	return Boolean(
		env.GOOGLE_API_KEY?.trim() || (env.GOOGLE_CLOUD_PROJECT?.trim() && env.GOOGLE_CLOUD_LOCATION?.trim()),
	);
}

/** Keep only the credential the selected method needs in agy's environment (staff: explicit `authenticate`, so cached
 * consumer OAuth is never reused by a harness, and secrets of other methods never reach the closed binary). */
export function scopeCredentialEnvironment(env: NodeJS.ProcessEnv, method: AuthMethod): NodeJS.ProcessEnv {
	const scoped = { ...env };
	if (method !== "gemini-api-key") delete scoped.GEMINI_API_KEY;
	if (method !== "agent-platform") {
		delete scoped.GOOGLE_API_KEY;
		delete scoped.GOOGLE_APPLICATION_CREDENTIALS;
	}
	return scoped;
}
