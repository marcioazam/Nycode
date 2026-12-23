// Settings key validation (non-blocking warnings with typo suggestions) and `nycode config explain` provenance resolver.
import type { SettingsManager } from "./settings-manager.ts";
import { type Env, resolveBypassPermissions, resolveNycodeSettings } from "./settings-nycode.ts";
import { type Settings, SettingsSchema } from "./settings-schema.ts";
import type { SettingsScope } from "./storage/settings-storage.ts";

export interface SettingsKeyWarning {
	scope: SettingsScope;
	path?: string | undefined;
	key: string;
	suggestion?: string | undefined;
	message: string;
}

interface ExplainedSetting {
	key: string;
	value: unknown;
	source: string;
}

export interface SettingsExplainReport {
	entries: ExplainedSetting[];
	diagnostics: string[];
	mcpDiagnostics: string[];
}

/** Claude Code compatibility and metadata top-level keys accepted without warning. */
const CLAUDE_COMPAT_TOP_KEYS = new Set([
	"$schema",
	"enabledPlugins",
	"extraKnownMarketplaces",
	"disableAllHooks",
	"cleanupPeriodDays",
	"includeCoAuthoredBy",
	"alwaysThinkingEnabled",
	"model",
	"effortLevel",
	"companyAnnouncements",
	"attribution",
	"spinnerTipsEnabled",
	"respectGitignore",
	"autoUpdatesChannel",
	"language",
	"viewMode",
	"vimInsertModeRemaps",
	"autoMemoryEnabled",
	"autoMemoryDirectory",
	"outputStyle",
	"skillOverrides",
	"allowedHttpHookUrls",
	"disableSkillShellExecution",
]);

/** Claude Code compatibility keys inside `permissions` accepted without warning. */
const CLAUDE_COMPAT_PERMISSION_KEYS = new Set([
	"allow",
	"deny",
	"ask",
	"defaultMode",
	"additionalDirectories",
	"disableBypassPermissionsMode",
]);

const KNOWN_TOP_KEY_ALIASES: Readonly<Record<string, string>> = {
	mcp_servers: "mcp (or put mcpServers in mcp.json)",
	mcpServers: "mcp.json (top-level mcpServers belongs in mcp.json, not settings.json)",
	default_model: "defaultModel",
	default_provider: "defaultProvider",
	thinking_level: "defaultThinkingLevel",
	editor_mode: "editorMode",
	status_line: "statusLine",
};

function levenshtein(a: string, b: string): number {
	const m = a.length;
	const n = b.length;
	const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
	for (let i = 1; i <= m; i++) {
		let prev = dp[0] ?? 0;
		dp[0] = i;
		for (let j = 1; j <= n; j++) {
			const temp = dp[j] ?? 0;
			dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, temp, dp[j - 1] ?? 0);
			prev = temp;
		}
	}
	return dp[n] ?? 0;
}

function closestKey(key: string, candidates: readonly string[]): string | undefined {
	const lower = key.toLowerCase();
	let best: string | undefined;
	let bestDist = 4;
	for (const candidate of candidates) {
		const dist = levenshtein(lower, candidate.toLowerCase());
		if (dist < bestDist) {
			bestDist = dist;
			best = candidate;
		}
	}
	return best;
}

function getSchemaProperties(schema: unknown): Record<string, unknown> | undefined {
	if (typeof schema !== "object" || schema === null) return undefined;
	const props = (schema as { properties?: unknown }).properties;
	return typeof props === "object" && props !== null && !Array.isArray(props)
		? (props as Record<string, unknown>)
		: undefined;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Inspect a parsed settings object against SettingsSchema (plus Claude compat allowlist).
 * Non-blocking: returns warnings with typo suggestions without throwing.
 */
export function validateSettingsKeys(
	settings: Record<string, unknown>,
	scope: SettingsScope,
	path?: string,
): SettingsKeyWarning[] {
	const warnings: SettingsKeyWarning[] = [];
	const rootProps = getSchemaProperties(SettingsSchema) ?? {};
	const validateObject = (record: Record<string, unknown>, props: Record<string, unknown>, prefix: string): void => {
		const known = Object.keys(props);
		const knownSet = new Set(known);
		for (const [key, value] of Object.entries(record)) {
			if (prefix === "" && CLAUDE_COMPAT_TOP_KEYS.has(key)) continue;
			if (prefix === "permissions" && CLAUDE_COMPAT_PERMISSION_KEYS.has(key)) continue;
			const fullKey = prefix ? `${prefix}.${key}` : key;
			if (!knownSet.has(key)) {
				const alias = prefix === "" ? KNOWN_TOP_KEY_ALIASES[key] : undefined;
				const closest = alias ? undefined : closestKey(key, known);
				const suggestion = alias ?? (closest ? (prefix ? `${prefix}.${closest}` : closest) : undefined);
				const hint = suggestion ? ` — did you mean "${suggestion}"?` : "";
				warnings.push({
					scope,
					path,
					key: fullKey,
					suggestion,
					message: `Unknown setting "${fullKey}"${hint}`,
				});
				continue;
			}
			if (!isPlainRecord(value)) continue;
			const nestedProps = getSchemaProperties(props[key]);
			if (!nestedProps) continue;
			validateObject(value, nestedProps, fullKey);
		}
	};

	validateObject(settings, rootProps, "");
	return warnings;
}

const SECRET_KEY_RE = /(api[_-]?key|token|secret|password|passwd|auth|credential)/i;
const URL_CREDENTIAL_RE = /([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^/\s@:]*:[^/\s@]*@|[^/\s@:]+@)/g;

/** Redact sensitive settings values (env blocks, keys/tokens/secrets, headers, credentialed URLs). */
export function redactExplainValue(keyPath: string, value: unknown): unknown {
	const leaf = keyPath.split(".").pop() ?? keyPath;
	if (leaf === "env" || leaf === "headers" || leaf === "secrets") {
		if (isPlainRecord(value)) {
			const redacted: Record<string, string> = {};
			for (const k of Object.keys(value)) {
				redacted[k] = "[REDACTED]";
			}
			return redacted;
		}
		return "[REDACTED]";
	}
	if (SECRET_KEY_RE.test(leaf)) {
		return "[REDACTED]";
	}
	if (typeof value === "string") {
		return value.replace(URL_CREDENTIAL_RE, "$1[REDACTED]@");
	}
	if (Array.isArray(value)) {
		return value.map((item, idx) => redactExplainValue(`${keyPath}[${idx}]`, item));
	}
	if (isPlainRecord(value)) {
		const out: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(value)) {
			out[k] = redactExplainValue(`${keyPath}.${k}`, v);
		}
		return out;
	}
	return value;
}

function readNested(obj: Record<string, unknown>, path: string): unknown {
	let cur: unknown = obj;
	for (const part of path.split(".")) {
		// Own properties only: an inherited key (`constructor`, `__proto__`) is never a setting.
		const own = isPlainRecord(cur) ? Object.getOwnPropertyDescriptor(cur, part) : undefined;
		if (!own) return undefined;
		cur = own.value;
	}
	return cur;
}

function sourceOf(opts: {
	key: string;
	global: Record<string, unknown>;
	project: Record<string, unknown>;
	globalPath?: string | undefined;
	projectPath?: string | undefined;
	envVar?: string;
	env: Env;
	cliFlag?: string;
	cliSet?: boolean;
	globalOnly?: boolean;
}): string {
	if (opts.cliSet && opts.cliFlag) return `cli:${opts.cliFlag}`;
	if (opts.envVar && opts.env[opts.envVar] !== undefined) return `env:${opts.envVar}`;
	if (!opts.globalOnly && readNested(opts.project, opts.key) !== undefined) {
		return opts.projectPath ? `project:${opts.projectPath}` : "project";
	}
	if (readNested(opts.global, opts.key) !== undefined) {
		return opts.globalPath ? `global:${opts.globalPath}` : "global";
	}
	return "default";
}

export interface ExplainSettingsInput {
	settingsManager: SettingsManager;
	globalPath?: string;
	projectPath?: string;
	env?: Env;
	cliOverrides?: {
		bypassPermissions?: boolean;
	};
	mcpDiagnostics?: string[];
}

function deepMergeRecords(base: Record<string, unknown>, override: Record<string, unknown>): Record<string, unknown> {
	const out: Record<string, unknown> = { ...base };
	for (const [k, v] of Object.entries(override)) {
		if (v === undefined) continue;
		const prev = out[k];
		if (isPlainRecord(prev) && isPlainRecord(v)) {
			out[k] = deepMergeRecords(prev, v);
		} else {
			out[k] = v;
		}
	}
	return out;
}

/** Build a redacted, multi-layer precedence report for `nycode config explain`. */
export function explainSettings(input: ExplainSettingsInput): SettingsExplainReport {
	const env = input.env ?? process.env;
	const globalSettings = input.settingsManager.getGlobalSettings() as Record<string, unknown>;
	const projectSettings = (
		input.settingsManager.isProjectTrusted() ? input.settingsManager.getProjectSettings() : {}
	) as Record<string, unknown>;
	const merged = deepMergeRecords(globalSettings, projectSettings) as Settings;
	const ny = resolveNycodeSettings(merged, env);
	const bypassVal = resolveBypassPermissions({
		flag: input.cliOverrides?.bypassPermissions,
		env,
		settings: globalSettings as Settings,
	});

	const common = {
		global: globalSettings,
		project: projectSettings,
		globalPath: input.globalPath,
		projectPath: input.projectPath,
		env,
	};

	const entries: ExplainedSetting[] = [
		{
			key: "defaultProvider",
			value: input.settingsManager.getDefaultProvider() ?? null,
			source: sourceOf({ ...common, key: "defaultProvider" }),
		},
		{
			key: "defaultModel",
			value: input.settingsManager.getDefaultModel() ?? null,
			source: sourceOf({ ...common, key: "defaultModel" }),
		},
		{
			key: "defaultThinkingLevel",
			value: input.settingsManager.getDefaultThinkingLevel() ?? null,
			source: sourceOf({ ...common, key: "defaultThinkingLevel" }),
		},
		{
			key: "permissions.engine",
			value: resolveNycodeSettings(globalSettings as Settings, env).permissions.engine,
			source: sourceOf({ ...common, key: "permissions.engine", globalOnly: true }),
		},
		{
			key: "permissions.bypass",
			value: bypassVal,
			source: sourceOf({
				...common,
				key: "permissions.bypass",
				envVar: "NYCODE_BYPASS_PERMISSIONS",
				cliFlag: "--bypass/--safe",
				cliSet: input.cliOverrides?.bypassPermissions !== undefined,
				globalOnly: true,
			}),
		},
		{
			key: "sandbox.mode",
			value: ny.sandbox.mode,
			source: sourceOf({ ...common, key: "sandbox.mode", envVar: "NYCODE_SANDBOX_MODE" }),
		},
		{
			key: "compaction.maxContextTokens",
			value: ny.compaction.maxContextTokens,
			source: sourceOf({ ...common, key: "compaction.maxContextTokens", envVar: "NYCODE_COMPACT_AT" }),
		},
		{
			key: "harness.completionGate",
			value: ny.harness.completionGate,
			source: sourceOf({ ...common, key: "harness.completionGate", envVar: "NYCODE_COMPLETION_GATE" }),
		},
		{
			key: "harness.verifyReminder",
			value: ny.harness.verifyReminder,
			source: sourceOf({ ...common, key: "harness.verifyReminder", envVar: "NYCODE_VERIFY_REMINDER" }),
		},
		{
			key: "harness.typedResultCheck",
			value: ny.harness.typedResultCheck,
			source: sourceOf({ ...common, key: "harness.typedResultCheck", envVar: "NYCODE_TYPED_RESULT_CHECK" }),
		},
		{
			key: "harness.prefixCache1h",
			value: ny.harness.prefixCache1h,
			source: sourceOf({ ...common, key: "harness.prefixCache1h", envVar: "NYCODE_PREFIX_CACHE_1H" }),
		},
		{
			key: "harness.autoResume",
			value: ny.harness.autoResume,
			source: sourceOf({ ...common, key: "harness.autoResume", envVar: "NYCODE_AUTO_RESUME" }),
		},
		{
			key: "plan.gate",
			value: ny.plan.gate,
			source: sourceOf({ ...common, key: "plan.gate", envVar: "NYCODE_PLAN_GATE" }),
		},
		{
			key: "mcp.configPath",
			value: ny.mcp.configPath,
			source: sourceOf({ ...common, key: "mcp.configPath", envVar: "NYCODE_MCP_CONFIG" }),
		},
		{
			key: "web.allowedDomains",
			value: readNested(globalSettings, "web.allowedDomains") ?? null,
			source: sourceOf({
				...common,
				key: "web.allowedDomains",
				envVar: "NYCODE_WEB_ALLOWED_DOMAINS",
				globalOnly: true,
			}),
		},
		{
			key: "web.blockedDomains",
			value: readNested(globalSettings, "web.blockedDomains") ?? null,
			source: sourceOf({
				...common,
				key: "web.blockedDomains",
				envVar: "NYCODE_WEB_BLOCKED_DOMAINS",
				globalOnly: true,
			}),
		},
		{
			key: "editorMode",
			value: ny.editorMode,
			source: sourceOf({ ...common, key: "editorMode" }),
		},
	];

	// Surface explicitly configured env/httpProxy/custom blocks with mandatory redaction.
	const seen = new Set(entries.map((e) => e.key));
	for (const k of new Set([...Object.keys(globalSettings), ...Object.keys(projectSettings)])) {
		if (
			seen.has(k) ||
			k === "permissions" ||
			k === "harness" ||
			k === "compaction" ||
			k === "plan" ||
			k === "mcp" ||
			k === "web" ||
			k === "sandbox"
		) {
			continue;
		}
		const gVal = globalSettings[k];
		const pVal = projectSettings[k];
		const val =
			isPlainRecord(gVal) && isPlainRecord(pVal) ? deepMergeRecords(gVal, pVal) : k in projectSettings ? pVal : gVal;
		entries.push({
			key: k,
			value: redactExplainValue(k, val),
			source: sourceOf({ ...common, key: k }),
		});
	}

	const keyWarnings = [
		...validateSettingsKeys(globalSettings, "global", input.globalPath),
		...(input.settingsManager.isProjectTrusted()
			? validateSettingsKeys(projectSettings, "project", input.projectPath)
			: []),
	].map((w) => (w.path ? `${w.path}: ${w.message}` : `${w.scope}: ${w.message}`));

	return {
		entries: entries.map((e) => ({ ...e, value: redactExplainValue(e.key, e.value) })),
		diagnostics: keyWarnings,
		mcpDiagnostics: [...(input.mcpDiagnostics ?? [])],
	};
}

/** Render a concise plain-text explanation table for CLI output. */
export function formatSettingsExplain(report: SettingsExplainReport): string {
	const lines: string[] = [];
	const keyWidth = Math.max(24, ...report.entries.map((e) => e.key.length));
	for (const entry of report.entries) {
		const rendered = typeof entry.value === "string" ? entry.value : JSON.stringify(entry.value);
		lines.push(`${entry.key.padEnd(keyWidth)}  ${rendered}  [${entry.source}]`);
	}
	if (report.diagnostics.length > 0) {
		lines.push("", "Settings warnings:");
		for (const d of report.diagnostics) lines.push(`  - ${d}`);
	}
	if (report.mcpDiagnostics.length > 0) {
		lines.push("", "MCP config warnings:");
		for (const d of report.mcpDiagnostics) lines.push(`  - ${d}`);
	}
	return lines.join("\n");
}
