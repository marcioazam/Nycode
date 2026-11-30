/**
 * Managed extension governance policies:
 * - `allowManagedModsOnly`: strips executable code modules from user/project/marketplace
 *   plugins while preserving built-in, managed, and purely declarative components (skills/commands).
 * - `forceHotReloadPrompt`: confirms before hot-reloading newly written extension code with
 *   `"Não agora"` strictly at index 0 to prevent accidental Enter approval.
 */

import { readManagedSettings } from "../../../extensions/_shared/settings/managed-settings.ts";
import type {
	ExtensionOriginSource,
	ExtensionUIContext,
	ManagedExtensionPolicy,
	MarketplaceMatcher,
} from "../types.ts";

/** First option in hot-reload confirmation prompts to prevent accidental Enter acceptance. */
export const HOT_RELOAD_NOT_NOW = "Não agora";
export const HOT_RELOAD_ALLOW_NOW = "Recarregar agora";

function parseMarketplaceMatcher(raw: unknown): MarketplaceMatcher | undefined {
	if (typeof raw === "string" && raw.trim().length > 0) {
		return { kind: "name", name: raw.trim() };
	}
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return undefined;
	const rec = raw as Record<string, unknown>;
	if (rec.kind === "name" && typeof rec.name === "string") return { kind: "name", name: rec.name };
	if (rec.kind === "host" && typeof rec.host === "string") return { kind: "host", host: rec.host };
	if (rec.kind === "prefix" && typeof rec.prefix === "string") return { kind: "prefix", prefix: rec.prefix };
	if (rec.kind === "repo" && typeof rec.repo === "string") return { kind: "repo", repo: rec.repo };
	// Also tolerate Claude-style `{ source: "github", repo: "org/repo" }` or `{ host: "..." }`
	if (typeof rec.repo === "string" && rec.repo.length > 0) return { kind: "repo", repo: rec.repo };
	if (typeof rec.host === "string" && rec.host.length > 0) return { kind: "host", host: rec.host };
	if (typeof rec.prefix === "string" && rec.prefix.length > 0) return { kind: "prefix", prefix: rec.prefix };
	if (typeof rec.name === "string" && rec.name.length > 0) return { kind: "name", name: rec.name };
	return undefined;
}

function parseMatchers(raw: unknown): MarketplaceMatcher[] | undefined {
	if (!Array.isArray(raw)) return undefined;
	const parsed: MarketplaceMatcher[] = [];
	for (const item of raw) {
		const matcher = parseMarketplaceMatcher(item);
		if (matcher) parsed.push(matcher);
	}
	return parsed;
}

/** Read enterprise extension governance keys strictly from `managed-settings.json`. */
export function readManagedExtensionPolicy(managedFile?: string): ManagedExtensionPolicy {
	const raw = readManagedSettings(managedFile);
	const policy: ManagedExtensionPolicy = {};
	if (typeof raw.allowManagedModsOnly === "boolean") {
		policy.allowManagedModsOnly = raw.allowManagedModsOnly;
	}
	if (typeof raw.forceHotReloadPrompt === "boolean") {
		policy.forceHotReloadPrompt = raw.forceHotReloadPrompt;
	}
	const strict = parseMatchers(raw.strictKnownMarketplaces);
	if (strict !== undefined) policy.strictKnownMarketplaces = strict;
	const blocked = parseMatchers(raw.blockedMarketplaces);
	if (blocked !== undefined) policy.blockedMarketplaces = blocked;
	if (raw.extensionsIsolation === "worker" || raw.extensionsIsolation === "in-process") {
		policy.extensionsIsolation = raw.extensionsIsolation;
	}
	return policy;
}

export interface PolicyFilterCandidate {
	readonly path: string;
	readonly source: ExtensionOriginSource;
	/** True for declarative-only components (skills, prompt commands, agent markdown). */
	readonly declarativeOnly?: boolean;
}

/**
 * Applies `allowManagedModsOnly`: removes executable modules from user/project/marketplace
 * sources while keeping builtin, managed, and purely declarative components intact.
 */
export function filterExtensionsByManagedPolicy<T extends PolicyFilterCandidate>(
	candidates: readonly T[],
	policy: ManagedExtensionPolicy,
): { allowed: T[]; stripped: T[] } {
	if (!policy.allowManagedModsOnly) {
		return { allowed: candidates.slice(), stripped: [] };
	}
	const allowed: T[] = [];
	const stripped: T[] = [];
	for (const candidate of candidates) {
		const isPrivileged = candidate.source === "builtin" || candidate.source === "managed";
		if (isPrivileged || candidate.declarativeOnly === true) {
			allowed.push(candidate);
		} else {
			stripped.push(candidate);
		}
	}
	return { allowed, stripped };
}

/**
 * Prompt user before hot-reloading a newly written extension module when
 * `forceHotReloadPrompt` is enabled. Always places `"Não agora"` at index 0.
 */
export async function confirmHotReload(
	ui: Pick<ExtensionUIContext, "select">,
	extensionPath: string,
	policy: ManagedExtensionPolicy,
): Promise<boolean> {
	if (!policy.forceHotReloadPrompt) return true;
	const options = [HOT_RELOAD_NOT_NOW, HOT_RELOAD_ALLOW_NOW];
	const selected = await ui.select(`Recarregar extensão modificada (${extensionPath})?`, options);
	return selected === HOT_RELOAD_ALLOW_NOW;
}

/** Resolve effective isolation mode for third-party extensions, honoring rollback env var. */
export function resolveThirdPartyIsolationMode(
	policy: ManagedExtensionPolicy,
	env: NodeJS.ProcessEnv = process.env,
): "worker" | "in-process" {
	const envOverride = env.NYCODE_EXTENSIONS_ISOLATION?.trim();
	if (envOverride === "in-process") return "in-process";
	if (envOverride === "worker") return "worker";
	return policy.extensionsIsolation ?? "worker";
}
