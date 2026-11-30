/**
 * ANSI/control-sequence stripping and delimiter-aware secret redaction for MCP logs, errors, and
 * spill files. Control sequences are stripped before redaction so escape codes inserted inside a
 * header or token (such as `\x1b[31mBearer\x1b[0m tok_123`) cannot bypass pattern matching.
 */

const REDACTED = "[REDACTED]";

// CSI, OSC, DCS/APC/PM/SOS, 2-byte ESC sequences, C1 controls, and non-whitespace C0 controls.
const ANSI_CSI = /\x1b\[[0-?]*[ -/]*[@-~]/g;
const ANSI_OSC = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g;
const ANSI_STRING = /\x1b[PX^_][\s\S]*?(?:\x1b\\|\x07)/g;
const ANSI_TWO_BYTE = /\x1b[@-Z\\-_]/g;
const C0_C1_CONTROL = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u0080-\u009f]/g;

/**
 * Remove ANSI escape sequences and non-printable C0/C1 control characters while preserving tabs,
 * line feeds, and carriage returns.
 */
export function stripAnsiControl(text: string): string {
	return text
		.replace(ANSI_OSC, "")
		.replace(ANSI_STRING, "")
		.replace(ANSI_CSI, "")
		.replace(ANSI_TWO_BYTE, "")
		.replace(C0_C1_CONTROL, "");
}

// PEM private key blocks.
const PEM_PRIVATE_BLOCK = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;

// HTTP header lines for Authorization, Proxy-Authorization, Cookie, Set-Cookie.
const AUTH_HEADER_LINE = /^([ \t]*(?:Proxy-)?Authorization[ \t]*:[ \t]*)([^\r\n]+)/gim;
const COOKIE_HEADER_LINE = /^([ \t]*(?:Set-)?Cookie[ \t]*:[ \t]*)([^\r\n]+)/gim;

// JSON string properties carrying credentials or auth headers.
const JSON_SECRET_FIELD =
	/("(?:(?:proxy-)?authorization|(?:set-)?cookie|api_?key|access_?token|refresh_?token|id_?token|client_?secret|bearer_?token|private_?key|secret|password|passwd|pwd)"\s*:\s*")([^"]*)(")/gi;

// Delimiter-aware Bearer and Basic credentials anywhere in text.
const BEARER_TOKEN = /\b(Bearer)[ \t]+(?![ \t]*\[REDACTED\])([^\s"',;}\])<>]+)/gi;
const BASIC_TOKEN =
	/\b(Basic)[ \t]+(?![ \t]*\[REDACTED\])(?:[A-Za-z0-9+/]{8,}={0,2}|[A-Za-z0-9._-]+:[^\s"',;}\])<>]+)/gi;

// Inline Cookie / Set-Cookie assignments outside line-start headers (e.g. "Cookie: a=1; b=2").
const INLINE_COOKIE_HEADER = /\b((?:Set-)?Cookie[ \t]*:)[ \t]*(?![ \t]*\[REDACTED\])([^\r\n"']+)/gi;

// JWTs (three base64url segments starting with JSON header "eyJ").
const JWT_TOKEN = /\beyJ[A-Za-z0-9_-]{4,}\.eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\b/g;

// Well-known provider API keys and personal access tokens.
const OPENAI_ANTHROPIC_STRIPE_KEY = /\bsk-(?:proj-|ant-[A-Za-z0-9-]+-)?[A-Za-z0-9_-]{12,}\b/g;
const GITHUB_TOKEN = /\b(?:gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,})\b/g;
const AWS_ACCESS_KEY = /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g;
const SLACK_TOKEN = /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g;
const GOOGLE_API_KEY = /\bAIza[0-9A-Za-z_-]{30,}\b/g;

// URL query parameters that commonly carry secrets; preserves `&`, `#`, quotes, and whitespace.
const URL_SECRET_QUERY =
	/([?&](?:access_token|refresh_token|id_token|token|api_key|apikey|key|secret|client_secret|password|passwd|pwd)=)([^&#\s"'<>)\]}]+)/gi;

function redactAuthHeaderValue(value: string): string {
	const trimmed = value.trim();
	const schemeMatch = /^(Bearer|Basic)\s+/i.exec(trimmed);
	if (schemeMatch) return `${schemeMatch[1]} ${REDACTED}`;
	return REDACTED;
}

/**
 * Strip ANSI/control sequences and redact common credentials (Bearer/Basic tokens, Cookie/Set-Cookie
 * and Authorization headers, JWTs, PEM private keys, sk-/ghp_/AKIA tokens, and secret URL query
 * parameters) without consuming surrounding JSON, header, or URL delimiters.
 */
export function redactSecrets(text: string): string {
	let out = stripAnsiControl(text);
	out = out.replace(PEM_PRIVATE_BLOCK, REDACTED);
	out = out.replace(JSON_SECRET_FIELD, (_match, prefix: string, value: string, suffix: string) => {
		if (!value || value === REDACTED) return `${prefix}${value}${suffix}`;
		const schemeMatch = /^(Bearer|Basic)\s+/i.exec(value);
		return schemeMatch ? `${prefix}${schemeMatch[1]} ${REDACTED}${suffix}` : `${prefix}${REDACTED}${suffix}`;
	});
	out = out.replace(
		AUTH_HEADER_LINE,
		(_match, prefix: string, value: string) => `${prefix}${redactAuthHeaderValue(value)}`,
	);
	out = out.replace(COOKIE_HEADER_LINE, `$1${REDACTED}`);
	out = out.replace(INLINE_COOKIE_HEADER, `$1 ${REDACTED}`);
	out = out.replace(BEARER_TOKEN, `$1 ${REDACTED}`);
	out = out.replace(BASIC_TOKEN, `$1 ${REDACTED}`);
	out = out.replace(JWT_TOKEN, REDACTED);
	out = out.replace(OPENAI_ANTHROPIC_STRIPE_KEY, REDACTED);
	out = out.replace(GITHUB_TOKEN, REDACTED);
	out = out.replace(AWS_ACCESS_KEY, REDACTED);
	out = out.replace(SLACK_TOKEN, REDACTED);
	out = out.replace(GOOGLE_API_KEY, REDACTED);
	out = out.replace(URL_SECRET_QUERY, `$1${REDACTED}`);
	return out;
}
