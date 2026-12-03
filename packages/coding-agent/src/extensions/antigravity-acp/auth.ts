import { randomUUID, scryptSync } from "node:crypto";

import { inspectAntigravityAuth } from "./acp/process/antigravity.ts";
import { providerAcpDirectory } from "./acp/process/credential-storage.ts";
import { MANAGED_AUTH_MARKER } from "./constants.ts";

export function newGoogleLoginMarker(): string {
	return `${MANAGED_AUTH_MARKER}:${randomUUID()}`;
}

export function isGoogleLoginMarker(value: string): boolean {
	return value.startsWith(`${MANAGED_AUTH_MARKER}:`);
}

export function hasSavedGoogleLogin(home?: string): boolean {
	return inspectAntigravityAuth(providerAcpDirectory(home), {}).status === "oauth-refreshable";
}

export function credentialIdentity(apiKey: string | undefined): string {
	if (!apiKey) return "ambient";
	if (isGoogleLoginMarker(apiKey)) return apiKey;
	return `api-key:${scryptSync(apiKey, "antigravity-acp-credential-identity-v1", 32).toString("hex")}`;
}
