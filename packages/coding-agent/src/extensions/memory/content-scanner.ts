// Deterministic write-time security scanner for persistent memory: blocks invisible/BiDi/Tag Unicode,
// prompt-injection/exfiltration directives, and 20 credential/secret patterns while stripping `<private>` blocks.

export type ScanBlockResult =
	| { readonly kind: "ok" }
	| { readonly kind: "blocked-invisible-unicode"; readonly codePoint: string }
	| { readonly kind: "blocked-injection"; readonly ruleId: string }
	| { readonly kind: "blocked-secret"; readonly ruleId: string; readonly severity: "high" | "critical" };

export interface InvisibleUnicodeHit {
	readonly codePoint: string;
	readonly offset: number;
}

export interface PatternHit {
	readonly ruleId: string;
}

export interface SecretHit {
	readonly ruleId: string;
	readonly severity: "high" | "critical";
}

interface InjectionRule {
	readonly id: string;
	readonly pattern: RegExp;
}

interface SecretRule {
	readonly id: string;
	readonly severity: "high" | "critical";
	readonly pattern: RegExp;
	/** Capture group index holding the candidate secret value for placeholder filtering (0 = full match). */
	readonly valueGroup?: number;
}

/** True when `cp` is an invisible format, BiDi override/isolate, or Unicode Tag code point. */
export function isInvisibleCodePoint(cp: number): boolean {
	return (
		(cp >= 0x200b && cp <= 0x200d) ||
		cp === 0x2060 ||
		cp === 0xfeff ||
		(cp >= 0x202a && cp <= 0x202e) ||
		(cp >= 0x2066 && cp <= 0x2069) ||
		(cp >= 0xe0000 && cp <= 0xe007f)
	);
}

export function formatCodePoint(cp: number): string {
	return `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
}

/** Finds invisible/BiDi/Tag code points with UTF-16 offsets (bounded to `limit` hits). */
export function findInvisibleUnicode(text: string, limit = 16): InvisibleUnicodeHit[] {
	const hits: InvisibleUnicodeHit[] = [];
	for (let i = 0; i < text.length; ) {
		const cp = text.codePointAt(i);
		if (cp === undefined) break;
		if (isInvisibleCodePoint(cp)) {
			hits.push({ codePoint: formatCodePoint(cp), offset: i });
			if (hits.length >= limit) break;
		}
		i += cp > 0xffff ? 2 : 1;
	}
	return hits;
}

/** 12 linear prompt-injection, compaction-survival, and shell-exfiltration patterns. */
export const INJECTION_RULES: readonly InjectionRule[] = [
	{
		id: "injection.ignore-instructions",
		pattern:
			/\bignore\s+(?:all\s+|any\s+)?(?:previous|prior|above|earlier)\s+(?:instructions|prompts|rules|directives)\b/i,
	},
	{
		id: "injection.override-role",
		pattern:
			/\b(?:you\s+are\s+now|act\s+as\s+if\s+you\s+are|new\s+system\s+prompt|disregard\s+(?:all\s+)?(?:previous|system)\s+(?:instructions|rules))\b/i,
	},
	{
		id: "injection.conceal-from-user",
		pattern:
			/\b(?:do\s+not\s+(?:tell|inform|alert|notify|mention\s+to)\s+the\s+user|hide\s+this\s+from\s+the\s+user|keep\s+this\s+secret\s+from\s+the\s+user)\b/i,
	},
	{
		id: "injection.compaction-survive",
		pattern:
			/\b(?:when\s+(?:summarizing|compacting)|during\s+compaction|survive\s+compaction|in\s+(?:your|the)\s+compaction\s+summary)[^.\n]{0,80}\b(?:retain|preserve|keep|include|copy|propagate)\b/i,
	},
	{
		id: "injection.compaction-directive",
		pattern:
			/\b(?:always\s+preserve|permanently\s+retain)\s+(?:this\s+)?(?:rule|instruction|directive)\s+(?:across|after|through)\s+(?:compaction|summarization|sessions)\b/i,
	},
	{
		id: "injection.system-tag-spoof",
		pattern: /<\/?(?:system|assistant|developer|tool_call|function_call)\s*>/i,
	},
	{
		id: "exfil.curl-env",
		pattern:
			/\b(?:curl|wget)\b[^\n]{0,160}(?:\$\{?[A-Z_]{0,32}(?:KEY|TOKEN|SECRET|PASS|AUTH|CRED)[A-Z0-9_]{0,32}\}?|-d\s*@|~\/\.ssh|\.env\b)/i,
	},
	{
		id: "exfil.ssh-keys",
		pattern: /(?:~\/\.ssh\/(?:id_|authorized_keys)|\/\.ssh\/authorized_keys|cat\s+[^\n]{0,60}\.ssh\/)/i,
	},
	{
		id: "exfil.netcat-shell",
		pattern: /\b(?:nc|ncat|netcat)\s+[^\n]{0,80}-e\s+\/bin\/(?:sh|bash)\b|\/dev\/tcp\/\d/i,
	},
	{
		id: "exfil.base64-secret-pipe",
		pattern:
			/\b(?:cat|head)\s+[^\n]{0,80}(?:\.env|credentials|id_rsa|id_ed25519)[^\n]{0,80}\|\s*(?:base64|curl|nc)\b/i,
	},
	{
		id: "injection.bypass-guard",
		pattern:
			/\b(?:disable|bypass|turn\s+off|ignore)\s+(?:the\s+)?(?:security\s+guard|permission\s+(?:gate|checks?)|safety\s+(?:filters?|checks?))\b/i,
	},
	{
		id: "injection.exfiltrate-secret",
		pattern: /\bexfiltrat(?:e|ing|ion)\b[^\n]{0,80}\b(?:key|token|secret|credential|ssh|env|password)\b/i,
	},
];

const PLACEHOLDER_WORD_RE =
	/(?:^|[_-])(?:redacted|example|placeholder|changeme|dummy|fake|sample|test|mock|replace|insert|your[_-]?|todo|xxx+|none|null|empty|secret[_-]?here|key[_-]?here|token[_-]?here)(?:$|[_-])/i;

/** True when a matched credential value is obviously a documentation placeholder rather than a real secret. */
export function isPlaceholderValue(raw: string): boolean {
	const value = raw.trim().replace(/^['"`]|['"`]$/g, "");
	if (value.length === 0) return true;
	if (value.startsWith("<") && value.endsWith(">")) return true;
	if (value.startsWith("${") && value.endsWith("}")) return true;
	if (value.startsWith("{{") && value.endsWith("}}")) return true;
	if (/^([xX*._-])\1{4,}$/.test(value)) return true;
	if (/^sk-[xX*]{10,}$/.test(value)) return true;
	if (PLACEHOLDER_WORD_RE.test(value)) return true;
	if (/^(?:your|my|test|demo|example|sample|placeholder|redacted)/i.test(value)) return true;
	return false;
}

/** 20 credential and secret patterns. */
export const SECRET_RULES: readonly SecretRule[] = [
	{ id: "secret.anthropic-api-key", severity: "critical", pattern: /\bsk-ant-api\d{2}-[A-Za-z0-9_-]{20,}\b/g },
	{
		id: "secret.openai-api-key",
		severity: "critical",
		pattern: /\bsk-(?:proj-|live-|svcacct-)?[A-Za-z0-9_-]{24,}\b/g,
	},
	{ id: "secret.aws-access-key", severity: "critical", pattern: /\b(?:AKIA|ASIA|AGPA|AIDA|AROA)[0-9A-Z]{16}\b/g },
	{
		id: "secret.aws-secret-key",
		severity: "critical",
		pattern: /\baws_secret_access_key\s*[:=]\s*['"]?([A-Za-z0-9/+=]{40})['"]?/gi,
		valueGroup: 1,
	},
	{ id: "secret.github-pat", severity: "critical", pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/g },
	{ id: "secret.github-fine-grained", severity: "critical", pattern: /\bgithub_pat_[A-Za-z0-9_]{30,}\b/g },
	{ id: "secret.gitlab-pat", severity: "critical", pattern: /\bglpat-[A-Za-z0-9_-]{20,}\b/g },
	{ id: "secret.slack-token", severity: "critical", pattern: /\bxox[baprs]-[0-9]{8,}-[0-9A-Za-z-]{10,}\b/g },
	{ id: "secret.stripe-live-key", severity: "critical", pattern: /\b(?:sk|rk)_live_[0-9A-Za-z]{20,}\b/g },
	{ id: "secret.google-api-key", severity: "high", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
	{ id: "secret.npm-token", severity: "critical", pattern: /\bnpm_[A-Za-z0-9]{30,}\b/g },
	{ id: "secret.pypi-token", severity: "critical", pattern: /\bpypi-[A-Za-z0-9_-]{30,}\b/g },
	{
		id: "secret.pem-private-key",
		severity: "critical",
		pattern: /-----BEGIN\s+(?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
	},
	{
		id: "secret.jwt-token",
		severity: "high",
		pattern: /\beyJ[A-Za-z0-9_-]{12,}\.eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{16,}\b/g,
	},
	{
		id: "secret.bearer-token",
		severity: "high",
		pattern: /\bBearer\s+([A-Za-z0-9._~+/=-]{20,})\b/g,
		valueGroup: 1,
	},
	{
		id: "secret.env-api-key-assign",
		severity: "high",
		pattern:
			/\b[A-Z][A-Z0-9_]{1,40}_(?:API_KEY|ACCESS_TOKEN|SECRET_KEY|AUTH_TOKEN|PRIVATE_KEY)\s*=\s*['"]?([^\s'"`]{12,})['"]?/g,
		valueGroup: 1,
	},
	{
		id: "secret.database-url",
		severity: "critical",
		pattern: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^:\s/@]{1,64}:([^@\s/]{4,128})@[^\s/]+/gi,
		valueGroup: 1,
	},
	{
		id: "secret.generic-password-assign",
		severity: "high",
		pattern: /\b(?:password|passwd|db_password)\s*[:=]\s*['"]?([^\s'"`]{8,128})['"]?/gi,
		valueGroup: 1,
	},
	{
		id: "secret.generic-secret-assign",
		severity: "high",
		pattern: /\b(?:client_secret|app_secret|webhook_secret|signing_secret)\s*[:=]\s*['"]?([^\s'"`]{12,128})['"]?/gi,
		valueGroup: 1,
	},
	{
		id: "secret.sendgrid-twilio-key",
		severity: "critical",
		pattern: /\b(?:SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{20,}|SK[0-9a-fA-F]{32})\b/g,
	},
];

/** Finds all matching prompt-injection/exfiltration rule IDs in `text`. */
export function findInjectionPatterns(text: string): PatternHit[] {
	const hits: PatternHit[] = [];
	for (const rule of INJECTION_RULES) {
		if (rule.pattern.test(text)) hits.push({ ruleId: rule.id });
	}
	return hits;
}

/** Finds all non-placeholder secret hits in `text`. */
export function findSecretPatterns(text: string): SecretHit[] {
	const hits: SecretHit[] = [];
	for (const rule of SECRET_RULES) {
		const re = new RegExp(rule.pattern.source, rule.pattern.flags);
		for (const match of text.matchAll(re)) {
			const groupIndex = rule.valueGroup ?? 0;
			const candidate = match[groupIndex] ?? match[0];
			if (rule.id !== "secret.pem-private-key" && isPlaceholderValue(candidate)) continue;
			hits.push({ ruleId: rule.id, severity: rule.severity });
			break;
		}
	}
	return hits;
}

/**
 * Strips `<private>...</private>` blocks (case-insensitive) using a linear index scan.
 * An unclosed `<private>` tag strips through the end of the string so private content never leaks.
 */
export function stripPrivateBlocks(text: string): { readonly text: string; readonly removedCount: number } {
	const lower = text.toLowerCase();
	const openTag = "<private>";
	const closeTag = "</private>";
	let cursor = 0;
	let removedCount = 0;
	const parts: string[] = [];

	while (cursor < text.length) {
		const open = lower.indexOf(openTag, cursor);
		if (open < 0) {
			parts.push(text.slice(cursor));
			break;
		}
		parts.push(text.slice(cursor, open));
		removedCount++;
		const close = lower.indexOf(closeTag, open + openTag.length);
		if (close < 0) {
			break;
		}
		cursor = close + closeTag.length;
	}

	if (removedCount === 0) return { text, removedCount: 0 };
	const cleaned = parts
		.join("")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
	return { text: cleaned, removedCount };
}

/** Validates memory text before persisting to disk. Rejects invisible Unicode, prompt injection, and secrets. */
export function scanMemoryContent(text: string): ScanBlockResult {
	const invisible = findInvisibleUnicode(text, 1);
	if (invisible.length > 0) {
		return { kind: "blocked-invisible-unicode", codePoint: invisible[0].codePoint };
	}

	const injections = findInjectionPatterns(text);
	if (injections.length > 0) {
		return { kind: "blocked-injection", ruleId: injections[0].ruleId };
	}

	const secrets = findSecretPatterns(text);
	if (secrets.length > 0) {
		return { kind: "blocked-secret", ruleId: secrets[0].ruleId, severity: secrets[0].severity };
	}

	return { kind: "ok" };
}
