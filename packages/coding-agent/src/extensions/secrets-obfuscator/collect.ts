// Which environment values count as secrets, and the per-install placeholder key (audit finding 20).

import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const SENSITIVE_NAME = /(KEY|TOKEN|SECRET|PASSWORD|PASSWD|PASS|CREDENTIAL|AUTH|PRIVATE|COOKIE|SESSION)/i;
/** Shorter values are too likely to be ordinary words or test fixtures. */
export const MIN_SECRET_LENGTH = 16;
/** Bits per character; English words and repeated characters score below this. */
export const MIN_ENTROPY = 3.0;

/** Values of sensitive-looking variables that are long and random enough to be real secrets. */
export function collectEnvSecrets(env: Record<string, string | undefined>): string[] {
	const secrets: string[] = [];
	for (const [name, value] of Object.entries(env)) {
		if (!value || !SENSITIVE_NAME.test(name)) continue;
		if (value.length >= MIN_SECRET_LENGTH && shannonEntropy(value) >= MIN_ENTROPY) secrets.push(value);
	}
	return secrets;
}

/** Shannon entropy of `text` in bits per character. */
export function shannonEntropy(text: string): number {
	const counts = new Map<string, number>();
	for (const char of text) counts.set(char, (counts.get(char) ?? 0) + 1);
	let entropy = 0;
	for (const count of counts.values()) {
		const p = count / text.length;
		entropy -= p * Math.log2(p);
	}
	return entropy;
}

/**
 * The per-install HMAC key at `<agentDir>/secret-placeholder.key`, created (mode 0600) on first
 * use. Without it a prompt-injected model cannot forge a placeholder that unmasks to a secret.
 */
export function placeholderKey(agentDir: string): Buffer {
	const path = join(agentDir, "secret-placeholder.key");
	try {
		const key = readFileSync(path);
		if (key.length >= 32) return key;
	} catch {
		// first use: create it below
	}
	const key = randomBytes(32);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, key, { mode: 0o600 });
	return key;
}
