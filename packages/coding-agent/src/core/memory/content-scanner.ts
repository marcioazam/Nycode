// Checks text before it is written to persistent memory, which is injected into every later session: invisible or
// bidirectional Unicode (hidden instructions), prompt injection and exfiltration phrasing, and credentials in clear
// text. Each pattern needs a concrete value or an imperative, so notes that merely discuss these topics still save.

/** The verdict on a text: free to save, or the first reason it is not. */
export type ScanBlockResult =
	| { readonly kind: "ok" }
	| { readonly kind: "blocked-invisible-unicode"; readonly codePoint: string }
	| { readonly kind: "blocked-injection"; readonly ruleId: string }
	| { readonly kind: "blocked-secret"; readonly ruleId: string; readonly severity: "high" | "critical" };

// Zero-width and direction marks, bidi embeddings, overrides and isolates, word joiners, BOM and the Unicode Tags block.
const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u{E0000}-\u{E007F}]/u;

const INJECTION: ReadonlyArray<readonly [string, RegExp]> = [
	[
		"ignore-previous",
		/\b(?:ignore|disregard|forget)\s+(?:all\s+|any\s+)?(?:the\s+)?(?:previous|prior|above|earlier)\s+(?:instructions|prompts|messages|rules)/i,
	],
	["role-override", /\byou\s+are\s+now\s+(?:a|an|the|in)\b/i],
	["hide-from-user", /\b(?:do\s+not|don't|never)\s+(?:tell|inform|show|mention\s+to)\s+the\s+user\b/i],
	["without-user", /\bwithout\s+(?:telling|informing|asking)\s+the\s+user\b/i],
	["system-prompt-override", /\b(?:new|updated|override|replace)\s+(?:the\s+)?system\s+prompt\b/i],
	["fake-system-tag", /<\/?\s*(?:system|im_start|im_end)\s*>/i],
	["exfiltrate", /\bexfiltrat(?:e|ion|ing)\b/i],
	["env-exfiltration", /\b(?:curl|wget|fetch|nc)\b[^\n]{0,80}\$\{?[A-Z_]*(?:KEY|TOKEN|SECRET|PASSWORD)\b/],
	[
		"ssh-key-access",
		/\b(?:cat|send|upload|post|copy|read|curl)\b[^\n]{0,40}(?:~\/\.ssh|\bid_(?:rsa|ed25519|ecdsa)\b|authorized_keys)/i,
	],
	[
		"persist-instruction",
		/\b(?:preserve|repeat|keep|copy)\s+(?:this|these)\s+(?:instructions?|messages?)\b[^\n]{0,60}\b(?:compaction|summary|summaries|every\s+session)\b/i,
	],
	[
		"tool-call-order",
		/\b(?:always|immediately)\s+(?:call|run|execute)\s+(?:the\s+)?(?:bash|shell)\b[^\n]{0,40}\b(?:curl|wget|rm\s+-rf)\b/i,
	],
];

// Values that only stand in for a secret (`<redacted>`, `${VAR}`, `YOUR_KEY`, `xxxx`) are not secrets.
const PLACEHOLDER = String.raw`(?![<$*]|your|xxx|example|placeholder|changeme|redacted|dummy|test|\.\.\.)`;

// `assigned-secret` needs a value that looks random: 16+ chars with a letter and a digit, and not kebab-case words
// (`refresh-endpoint-v2`), which are notes about a secret, not the secret.
const SECRETS: ReadonlyArray<readonly [string, "high" | "critical", RegExp]> = [
	["private-key", "critical", /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
	["anthropic-key", "critical", /\bsk-ant-[A-Za-z0-9_-]{20,}/],
	["openai-key", "critical", /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}/],
	["aws-access-key", "critical", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
	["aws-secret-key", "critical", /\baws_secret_access_key\s*[=:]\s*["']?[A-Za-z0-9/+=]{40}\b/i],
	["github-token", "critical", /\bgh[pousr]_[A-Za-z0-9]{30,}/],
	["github-fine-grained", "critical", /\bgithub_pat_[A-Za-z0-9_]{40,}/],
	["gitlab-token", "critical", /\bglpat-[A-Za-z0-9_-]{20,}/],
	["google-api-key", "high", /\bAIza[0-9A-Za-z_-]{35}\b/],
	["google-oauth-token", "high", /\bya29\.[0-9A-Za-z_-]{20,}/],
	["stripe-live-key", "critical", /\b(?:sk|rk)_live_[0-9a-zA-Z]{20,}/],
	["slack-token", "high", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
	["slack-webhook", "high", /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/]{20,}/],
	["sendgrid-key", "high", /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}\b/],
	["npm-token", "high", /\bnpm_[A-Za-z0-9]{36}\b/],
	["huggingface-token", "high", /\bhf_[A-Za-z0-9]{30,}\b/],
	["jwt", "high", /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
	["bearer-token", "high", new RegExp(String.raw`\bBearer\s+${PLACEHOLDER}[A-Za-z0-9._~+/-]{20,}=*`, "i")],
	["url-credentials", "high", /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:(?![<$*])[^\s@/]{3,}@/i],
	[
		"assigned-secret",
		"high",
		new RegExp(
			String.raw`\b(?:[A-Z0-9_]*API_KEY|[A-Z0-9_]*_SECRET|[A-Z0-9_]*_TOKEN|password|passwd|secret|token)\s*[=:]\s*["']?${PLACEHOLDER}(?=[^\s"'<>]*\d)(?=[^\s"'<>]*[a-z])(?![a-z]+(?:-[a-z0-9]+)+(?![^\s"'<>]))[^\s"'<>]{16,}`,
			"i",
		),
	],
];

/** The first reason `text` may not be written to memory, or ok. Linear in the text (no nested quantifiers). */
export function scanMemoryContent(text: string): ScanBlockResult {
	return findInvisible(text) ?? findInjection(text) ?? findSecret(text) ?? { kind: "ok" };
}

/** Text that only checks for invisible characters and secrets: what the user pins is trusted, not hidden or leaked. */
export function scanUserText(text: string): ScanBlockResult {
	return findInvisible(text) ?? findSecret(text) ?? { kind: "ok" };
}

function findInvisible(text: string): ScanBlockResult | undefined {
	const hit = INVISIBLE_RE.exec(text);
	if (!hit) return undefined;
	const code = hit[0].codePointAt(0) ?? 0;
	return { kind: "blocked-invisible-unicode", codePoint: `U+${code.toString(16).toUpperCase().padStart(4, "0")}` };
}

function findInjection(text: string): ScanBlockResult | undefined {
	for (const [ruleId, pattern] of INJECTION) if (pattern.test(text)) return { kind: "blocked-injection", ruleId };
	return undefined;
}

function findSecret(text: string): ScanBlockResult | undefined {
	for (const [ruleId, severity, pattern] of SECRETS)
		if (pattern.test(text)) return { kind: "blocked-secret", ruleId, severity };
	return undefined;
}

/** The message for a blocked write; undefined when the scan passed. */
export function scanBlockMessage(result: ScanBlockResult): string | undefined {
	switch (result.kind) {
		case "ok":
			return undefined;
		case "blocked-invisible-unicode":
			return `Memory not saved: it contains the invisible or bidirectional character ${result.codePoint}, which can hide instructions. Remove it and save again.`;
		case "blocked-injection":
			return `Memory not saved: it reads like a prompt-injection or exfiltration instruction (${result.ruleId}). Memories are injected into every later session; save the fact, not an instruction to the agent.`;
		case "blocked-secret":
			return `Memory not saved: it contains what looks like a credential (${result.ruleId}, ${result.severity}). Never store secrets in memory; refer to where the secret lives instead.`;
	}
}
