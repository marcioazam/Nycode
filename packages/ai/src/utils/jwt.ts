const OPENAI_AUTH_JWT_CLAIM_PATH = "https://api.openai.com/auth";

/**
 * Decodes a JWT payload segment (base64url or standard base64, with or without valid `=` padding)
 * into a JSON object, or returns `null` when malformed.
 */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
	const parts = token.split(".");
	if (parts.length !== 3) return null;
	const segment = parts[1];
	if (!segment) return null;

	const unpadded = segment.replace(/=+$/, "");
	const padLength = segment.length - unpadded.length;
	if (unpadded.length === 0 || padLength > 2 || unpadded.length % 4 === 1) return null;
	if (padLength > 0 && segment.length % 4 !== 0) return null;
	if (!/^[A-Za-z0-9+/_-]+$/.test(unpadded)) return null;

	const normalized = unpadded.replace(/-/g, "+").replace(/_/g, "/");
	const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
	try {
		const binary = atob(padded);
		const bytes = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i++) {
			bytes[i] = binary.charCodeAt(i);
		}
		const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
		return parsed && typeof parsed === "object" && !Array.isArray(parsed)
			? (parsed as Record<string, unknown>)
			: null;
	} catch {
		return null;
	}
}

/** Extracts `chatgpt_account_id` from an OpenAI Codex OAuth JWT access token. */
export function extractOpenAICodexAccountId(token: string): string | null {
	const payload = decodeJwtPayload(token);
	const auth = payload?.[OPENAI_AUTH_JWT_CLAIM_PATH];
	if (!auth || typeof auth !== "object" || Array.isArray(auth)) return null;
	const accountId = (auth as { chatgpt_account_id?: unknown }).chatgpt_account_id;
	return typeof accountId === "string" && accountId.length > 0 ? accountId : null;
}
