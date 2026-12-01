/**
 * Redacts resolved MCP server secrets (HTTP headers, stdio env values, OAuth clientSecret, and
 * active Bearer tokens) from transport errors, stderr tails, and `isError` tool results.
 */

const MIN_SECRET_LENGTH = 6;
const BEARER_PREFIX_RE = /^bearer\s+/i;

/**
 * Normalize and sort non-trivial secret candidates longest-first, including URL-encoded forms so
 * query/body reflections do not leak credentials.
 */
export function collectMcpSecrets(rawValues: Iterable<string | undefined>): string[] {
	const candidates = new Set<string>();
	for (const raw of rawValues) {
		if (!raw) continue;
		const trimmed = raw.trim();
		if (trimmed.length >= MIN_SECRET_LENGTH) {
			candidates.add(trimmed);
			const encoded = encodeURIComponent(trimmed);
			if (encoded.length >= MIN_SECRET_LENGTH) candidates.add(encoded);
		}
		if (BEARER_PREFIX_RE.test(trimmed)) {
			const bare = trimmed.replace(BEARER_PREFIX_RE, "").trim();
			if (bare.length >= MIN_SECRET_LENGTH) {
				candidates.add(bare);
				const encodedBare = encodeURIComponent(bare);
				if (encodedBare.length >= MIN_SECRET_LENGTH) candidates.add(encodedBare);
			}
		}
	}
	return [...candidates].sort((a, b) => b.length - a.length);
}

/** Replace every occurrence of `secrets` in `text` with `[redacted]`. */
export function redactMcpText(text: string, secrets: readonly string[]): string {
	if (!text || secrets.length === 0) return text;
	let out = text;
	for (const secret of secrets) {
		if (secret.length >= MIN_SECRET_LENGTH && out.includes(secret)) {
			out = out.replaceAll(secret, "[redacted]");
		}
	}
	return out;
}
