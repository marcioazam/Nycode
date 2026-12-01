/**
 * Secrets obfuscator (audit finding 20), opt-in with `NYCODE_SECRETS_OBFUSCATE=1`: every request
 * to the model carries placeholders instead of secrets (sensitive environment values collected at
 * session start, and high-confidence credential shapes such as `sk-…`, `ghp_…`, `AKIA…` or the
 * password of `scheme://user:pass@host` wherever they appear), and tool arguments get the real
 * values back before the tool runs. Placeholders are HMAC-keyed per install, deterministic per
 * secret, so the masked history stays byte-identical across turns and keeps the prompt cache.
 */

import { getAgentDir } from "../../config.ts";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { collectEnvSecrets, placeholderKey } from "./collect.ts";
import { SecretObfuscator } from "./obfuscator.ts";

export default function secretsObfuscatorExtension(
	nycode: ExtensionAPI,
	env: Record<string, string | undefined> = process.env,
	agentDir: () => string = getAgentDir,
): void {
	if (env.NYCODE_SECRETS_OBFUSCATE !== "1") return;
	let obfuscator: SecretObfuscator | undefined;
	// Built on first use and frozen for the session: adding a secret later would rewrite cached history.
	const current = () => {
		obfuscator ??= new SecretObfuscator(placeholderKey(agentDir()), collectEnvSecrets(env));
		return obfuscator;
	};

	nycode.on("session_start", () => {
		obfuscator = undefined;
		return undefined;
	});

	nycode.on("context", (event) => {
		const messages = current().mask(event.messages);
		return messages === event.messages ? undefined : { messages };
	});

	nycode.on("tool_call", (event) => {
		current().unmaskInPlace(event.input as Record<string, unknown>);
		return undefined;
	});
}
