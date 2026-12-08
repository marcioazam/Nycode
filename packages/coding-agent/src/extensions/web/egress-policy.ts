/**
 * Web egress domain policy for web_fetch and web_search: `web.allowedDomains` / `web.blockedDomains`
 * from managed-settings.json and the global settings.json, plus `NYCODE_WEB_ALLOWED_DOMAINS` /
 * `NYCODE_WEB_BLOCKED_DOMAINS` (comma separated). Project settings are ignored on purpose, so a
 * repository cannot widen network egress. The check runs on the URL host, before any DNS lookup.
 */

import { readGlobalSettings } from "../../core/permissions/global-settings.ts";
import { readManagedSettings } from "../_shared/settings/managed-settings.ts";

/** A domain matches the host itself or any subdomain of it, as Claude's domain scoping does. */
export function domainMatches(host: string, domain: string): boolean {
	const d = domain.trim().toLowerCase().replace(/^\.+/, "");
	const h = host.trim().toLowerCase().replace(/\.+$/, "");
	return d.length > 0 && h.length > 0 && (h === d || h.endsWith(`.${d}`));
}

export interface WebEgressPolicy {
	/** Every layer (managed, global, env) that sets an allowlist; a host must match all of them. */
	allowLayers: readonly (readonly string[])[];
	blockedDomains: readonly string[];
}

function normalizeDomains(items: readonly unknown[]): string[] {
	return items
		.filter((item): item is string => typeof item === "string")
		.map((item) => item.trim().toLowerCase().replace(/^\.+/, ""))
		.filter((item) => item.length > 0);
}

/** The `web` object of a settings file (user input), or undefined when absent or malformed. */
function webSection(settings: Record<string, unknown>): Record<string, unknown> | undefined {
	const web = settings.web;
	return typeof web === "object" && web !== null && !Array.isArray(web) ? (web as Record<string, unknown>) : undefined;
}

function settingsList(web: Record<string, unknown> | undefined, key: string): string[] | undefined {
	const value = web?.[key];
	return Array.isArray(value) ? normalizeDomains(value) : undefined;
}

function envList(raw: string | undefined): string[] | undefined {
	return raw === undefined ? undefined : normalizeDomains(raw.split(","));
}

/** Blocked lists are unioned across layers; allowlists intersect (each set layer must allow the host). */
export function resolveWebEgressPolicy(sources?: {
	managed?: Record<string, unknown>;
	global?: Record<string, unknown>;
	env?: Readonly<Record<string, string | undefined>>;
}): WebEgressPolicy {
	const managed = webSection(sources?.managed ?? readManagedSettings());
	const global = webSection(sources?.global ?? (readGlobalSettings() as Record<string, unknown>));
	const env = sources?.env ?? process.env;
	const allowLayers = [
		settingsList(managed, "allowedDomains"),
		settingsList(global, "allowedDomains"),
		envList(env.NYCODE_WEB_ALLOWED_DOMAINS),
	].filter((layer): layer is string[] => layer !== undefined);
	const blockedDomains = [
		...new Set([
			...(settingsList(managed, "blockedDomains") ?? []),
			...(settingsList(global, "blockedDomains") ?? []),
			...(envList(env.NYCODE_WEB_BLOCKED_DOMAINS) ?? []),
		]),
	];
	return { allowLayers, blockedDomains };
}

/** Whether the policy lets a request reach `rawUrl`'s host. Blocked wins over allowed; an empty allowlist denies all. */
export function checkWebEgress(
	rawUrl: string,
	policy: WebEgressPolicy,
): { allowed: true } | { allowed: false; reason: string } {
	let host: string;
	try {
		host = new URL(rawUrl).hostname.toLowerCase();
	} catch {
		return { allowed: false, reason: `Invalid URL "${rawUrl}".` };
	}
	if (policy.blockedDomains.some((d) => domainMatches(host, d))) {
		return { allowed: false, reason: `Blocked by web.blockedDomains policy: host "${host}" is not allowed.` };
	}
	for (const layer of policy.allowLayers) {
		if (!layer.some((d) => domainMatches(host, d))) {
			const listDesc = layer.length > 0 ? layer.join(", ") : "none (empty allowlist)";
			return {
				allowed: false,
				reason: `Blocked by web.allowedDomains policy: host "${host}" is outside allowed domains (${listDesc}).`,
			};
		}
	}
	return { allowed: true };
}

/** Throws the policy's reason when `url` is not allowed. */
export function assertWebEgress(url: string, policy: WebEgressPolicy): void {
	const verdict = checkWebEgress(url, policy);
	if (!verdict.allowed) throw new Error(verdict.reason);
}
