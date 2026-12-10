// Replaces secrets with keyed placeholders on the way to the model and restores them in tool
// arguments on the way back (audit finding 20).

import { createHmac } from "node:crypto";

// High-confidence credential shapes; anything looser would mask ordinary code.
const CREDENTIAL_PATTERNS: RegExp[] = [
	/\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/g,
	/\bgh[pousr]_[A-Za-z0-9]{36,}/g,
	/\bgithub_pat_[A-Za-z0-9_]{40,}/g,
	/\bxox[abprs]-[A-Za-z0-9-]{10,}/g,
	/\bAKIA[0-9A-Z]{16}\b/g,
	/\bAIza[0-9A-Za-z_-]{35}\b/g,
	/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]+?-----END [A-Z ]*PRIVATE KEY-----/g,
];
// The password of `scheme://user:password@host`.
const URL_PASSWORD = /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:([^\s@/]{6,})@/gi;
const PLACEHOLDER = /«secret:[0-9a-f]{12}»/g;
const IS_PLACEHOLDER = /^«secret:[0-9a-f]{12}»$/;
// Strings at these keys are identifiers or signed data: changing them breaks replay or cache.
const SKIP_KEYS = new Set([
	"id",
	"toolCallId",
	"signature",
	"thinkingSignature",
	"textSignature",
	"api",
	"provider",
	"model",
	"role",
	"type",
	"customType",
	"mimeType",
	"data",
	"stopReason",
]);
const SKIP_BLOCKS = new Set(["thinking", "redacted_thinking", "image"]);

/** Masks known and pattern-matched secrets with HMAC placeholders; one per session. */
export class SecretObfuscator {
	private readonly key: Buffer;
	private readonly known: readonly string[];
	private readonly bySecret = new Map<string, string>();
	private readonly byPlaceholder = new Map<string, string>();

	/** `known` are the secrets collected at session start (frozen: the prompt cache depends on it). */
	constructor(key: Buffer, known: readonly string[]) {
		this.key = key;
		// Longest first, so a secret that contains another is masked whole.
		this.known = [...new Set(known)].sort((a, b) => b.length - a.length);
	}

	/** `text` with every secret replaced by its placeholder; the same secret always maps the same way. */
	maskText(text: string): string {
		let out = text;
		for (const secret of this.known) if (out.includes(secret)) out = out.split(secret).join(this.placeholder(secret));
		for (const pattern of CREDENTIAL_PATTERNS) out = out.replace(pattern, (match) => this.placeholder(match));
		return out.replace(URL_PASSWORD, (whole, password: string) => {
			if (IS_PLACEHOLDER.test(password)) return whole;
			return whole.replace(`:${password}@`, `:${this.placeholder(password)}@`);
		});
	}

	/** A deep copy of `value` with every eligible string masked; unchanged values keep their identity. */
	mask<T>(value: T): T {
		return this.walk(value, (text) => this.maskText(text)) as T;
	}

	/** `value` with this session's placeholders turned back into the secrets, in place (tool arguments). */
	unmaskInPlace(value: Record<string, unknown>): void {
		for (const [key, child] of Object.entries(value)) {
			if (typeof child === "string") value[key] = this.unmaskText(child);
			else if (child && typeof child === "object") this.unmaskInPlace(child as Record<string, unknown>);
		}
	}

	/** `text` with this session's placeholders restored; a placeholder it never issued stays as is. */
	unmaskText(text: string): string {
		return text.replace(PLACEHOLDER, (placeholder) => this.byPlaceholder.get(placeholder) ?? placeholder);
	}

	private placeholder(secret: string): string {
		let placeholder = this.bySecret.get(secret);
		if (!placeholder) {
			placeholder = `«secret:${createHmac("sha256", this.key).update(secret).digest("hex").slice(0, 12)}»`;
			this.bySecret.set(secret, placeholder);
			this.byPlaceholder.set(placeholder, secret);
		}
		return placeholder;
	}

	private walk(value: unknown, map: (text: string) => string): unknown {
		if (typeof value === "string") return map(value);
		if (Array.isArray(value)) {
			const next = value.map((item) => this.walk(item, map));
			return next.every((item, i) => item === value[i]) ? value : next;
		}
		if (!value || typeof value !== "object") return value;
		const record = value as Record<string, unknown>;
		if (typeof record.type === "string" && SKIP_BLOCKS.has(record.type)) return value;
		let changed = false;
		const next: Record<string, unknown> = {};
		for (const [key, child] of Object.entries(record)) {
			const mapped = SKIP_KEYS.has(key) ? child : this.walk(child, map);
			if (mapped !== child) changed = true;
			next[key] = mapped;
		}
		return changed ? next : value;
	}
}
