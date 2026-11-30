/**
 * Defensive environment sanitization for optional external CLI / subprocess bridges:
 * - Strips parent session & storage override variables so a child CLI cannot hijack or corrupt
 *   the host's session storage.
 * - Rejects untrusted repository config overrides (`allowProjectConfig: false`).
 * - Strips dynamic-loader injection variables (`NODE_OPTIONS`, `LD_PRELOAD`, `DYLD_INSERT_LIBRARIES`).
 */

/** Environment variables that control session/storage roots or parent runtime state and must be stripped. */
export const BLOCKED_CLI_CHILD_ENV_KEYS: ReadonlySet<string> = new Set([
	"NYCODE_SESSION_DIR",
	"NYCODE_CODING_AGENT_DIR",
	"NYCODE_FLEET_DIR",
	"NYCODE_FLEET_RUN_ID",
	"NYCODE_SUBAGENT_ROUTING_FILE",
	"NYCODE_AGENT_HOOKS",
	"CLAUDE_SESSION_ID",
	"CLAUDE_PROJECT_DIR",
	"CLAUDE_SETTINGS_PATH",
	"NODE_OPTIONS",
	"LD_PRELOAD",
	"LD_LIBRARY_PATH",
	"DYLD_INSERT_LIBRARIES",
	"DYLD_LIBRARY_PATH",
	"BASH_ENV",
	"ENV",
]);

/** Prefixes blocked from leaking parent internal state into external CLI bridges. */
const BLOCKED_PREFIXES: readonly string[] = ["NYCODE_INTERNAL_", "PI_INTERNAL_"];

export interface SanitizeCliChildEnvOptions {
	/** Enforced policy: untrusted repository configurations are never loaded by CLI bridges. */
	readonly allowProjectConfig?: false;
	/** Optional explicit allowlist of parent env keys to keep (still subject to blocked-key stripping). */
	readonly allowlist?: readonly string[];
	/** Additional keys to strip beyond the default denylist. */
	readonly stripKeys?: readonly string[];
	/** Explicit non-storage overrides to set on the sanitized child environment. */
	readonly extra?: Readonly<Record<string, string>>;
}

function isBlockedKey(key: string, extraStrip: ReadonlySet<string>): boolean {
	if (BLOCKED_CLI_CHILD_ENV_KEYS.has(key) || extraStrip.has(key)) return true;
	return BLOCKED_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/**
 * Produce a sanitized environment map for spawning an external CLI subprocess (`shell: false`).
 * Always enforces user-only / no-project-config isolation and strips storage override variables.
 */
export function sanitizeCliChildEnv(
	parentEnv: Readonly<Record<string, string | undefined>>,
	options: SanitizeCliChildEnvOptions = {},
): Record<string, string> {
	const allowSet = options.allowlist ? new Set(options.allowlist) : undefined;
	const extraStrip = new Set(options.stripKeys ?? []);
	const out: Record<string, string> = {};

	for (const [key, value] of Object.entries(parentEnv)) {
		if (value === undefined) continue;
		if (allowSet && !allowSet.has(key)) continue;
		if (isBlockedKey(key, extraStrip)) continue;
		out[key] = value;
	}

	if (options.extra) {
		for (const [key, value] of Object.entries(options.extra)) {
			// Even caller-provided extras cannot sneak blocked storage/loader overrides past the guard.
			if (isBlockedKey(key, extraStrip)) continue;
			out[key] = value;
		}
	}

	// Explicitly signal user-only mode (no repo/project config loading).
	out.NYCODE_CLI_BRIDGE_NO_PROJECT_CONFIG = "1";
	return out;
}
