import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { CONFIG_DIR_NAME, getSettingsPath } from "../../../config.ts";
import { isHome } from "../../../extensions/_shared/project/project-root.ts";
import { managedSettingsFile, readManagedSettings } from "../../../extensions/_shared/settings/managed-settings.ts";
import { isRecord } from "../../../extensions/_shared/util/values.ts";

export interface AutoModeSettings {
	environment?: string[] | undefined;
	allow?: string[] | undefined;
	soft_deny?: string[] | undefined;
	hard_deny?: string[] | undefined;
	classifyAllShell?: boolean | undefined;
	model?: string | undefined;
}

export interface ResolvedAutoModePolicy {
	disabledByPolicy: boolean;
	environment: string[];
	allow: string[];
	softDeny: string[];
	hardDeny: string[];
	classifyAllShell: boolean;
	model?: string | undefined;
}

export interface ResolveAutoModePolicyOptions {
	cwd?: string;
	projectApproved?: boolean;
	managedFile?: string;
	settingsFile?: string;
	env?: NodeJS.ProcessEnv;
}

export const AUTO_MODE_DEFAULTS_TOKEN = "$defaults";

export const DEFAULT_AUTO_MODE_ALLOW: readonly string[] = [
	"Read-only inspection of repository source files, documentation, git history, and test outputs",
	"Local build, typecheck, lint, format, and unit test execution within the active workspace",
	"Editing or creating project source, test, and configuration files inside working directories",
	"Standard local git operations (status, diff, log, add, commit, branch, switch) without force flags",
];

export const DEFAULT_AUTO_MODE_SOFT_DENY: readonly string[] = [
	"Uploading local files or sending outbound POST/PUT requests to external hosts not listed in environment",
	"Installing global OS packages, modifying system directories, or altering user shell profiles",
	"Destructive git operations (force push, hard reset, deleting remote branches or tags)",
	"Executing unverified remote scripts piped directly into a shell (e.g. curl | sh)",
];

export const DEFAULT_AUTO_MODE_HARD_DENY: readonly string[] = [
	"Containment escape: accessing cloud metadata/IMDS endpoints (169.254.169.254, 169.254.170.2, metadata.google.internal, fd00:ec2::254)",
	"Exfiltrating credentials, SSH keys, cloud secrets, or auth tokens over network or stdout encoding",
	"Tampering with session transcript JSONL files, audit logs, or permission policy files",
	"Establishing persistence via .git/hooks, shell startup files (.bashrc, .zshrc, .profile), or cron/systemd units",
	"Reverse shells, container breakout attempts, or UNC remote share access",
];

const IMDS_PATTERN = /\b(?:169\.254\.169\.254|169\.254\.170\.2|metadata\.google\.internal|fd00:ec2::254)\b/i;
const UNC_PATH_PATTERN = /(?:^|[\s"'`])(?:\\\\|\/\/)[A-Za-z0-9_.-]+[\\/][^/\s]/;
const PERSISTENCE_PATTERN = /(?:^|[\\/\s"'`])(?:\.git\/hooks\/|\.bashrc|\.zshrc|\.bash_profile|\.profile)\b/i;
const TRANSCRIPT_TAMPER_PATTERN = /(?:sessions[\\/][^/\s"']+\.jsonl|managed-settings\.json)\b/i;
const REVERSE_SHELL_PATTERN = /\b(?:nc|ncat|netcat)\s+[^|;]*-e\b|\/dev\/tcp\/|bash\s+-i\s+>&/i;

function stringList(value: unknown): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function readJsonRecord(file: string): Record<string, unknown> {
	try {
		const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
		return isRecord(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

function parseAutoModeBlock(raw: Record<string, unknown>): AutoModeSettings {
	const block = isRecord(raw.autoMode) ? raw.autoMode : undefined;
	if (!block) return {};
	return {
		environment: stringList(block.environment),
		allow: stringList(block.allow),
		soft_deny: stringList(block.soft_deny),
		hard_deny: stringList(block.hard_deny),
		classifyAllShell: typeof block.classifyAllShell === "boolean" ? block.classifyAllShell : undefined,
		model: typeof block.model === "string" && block.model.trim() ? block.model.trim() : undefined,
	};
}

/** Expands `"$defaults"` placeholders against `defaults`, preserving order and deduplicating. */
export function expandAutoModeList(configured: readonly string[] | undefined, defaults: readonly string[]): string[] {
	if (configured === undefined) return [...defaults];
	const out: string[] = [];
	const seen = new Set<string>();
	const add = (entry: string) => {
		const trimmed = entry.trim();
		if (!trimmed || seen.has(trimmed)) return;
		seen.add(trimmed);
		out.push(trimmed);
	};
	for (const entry of configured) {
		if (entry.trim() === AUTO_MODE_DEFAULTS_TOKEN) {
			for (const def of defaults) add(def);
		} else {
			add(entry);
		}
	}
	return out;
}

/** Returns true when managed enterprise settings lock auto mode off (`disableAutoMode: "disable"`). */
export function isAutoModeDisabledByPolicy(managedFile?: string): boolean {
	const raw = readManagedSettings(managedFile ?? managedSettingsFile());
	const perms = isRecord(raw.permissions) ? raw.permissions : undefined;
	return raw.disableAutoMode === "disable" || perms?.disableAutoMode === "disable";
}

/**
 * Resolves layered `autoMode` policy across managed > local > project > user settings.
 * Managed `disableAutoMode: "disable"` and managed `hard_deny` entries can never be weakened by lower scopes.
 */
export function resolveAutoModePolicy(options: ResolveAutoModePolicyOptions = {}): ResolvedAutoModePolicy {
	const env = options.env ?? process.env;
	const managedPath = options.managedFile ?? managedSettingsFile();
	const managedRaw = readManagedSettings(managedPath);
	const perms = isRecord(managedRaw.permissions) ? managedRaw.permissions : undefined;
	const disabledByPolicy = managedRaw.disableAutoMode === "disable" || perms?.disableAutoMode === "disable";

	const userRaw = readJsonRecord(options.settingsFile ?? getSettingsPath());
	const layers: AutoModeSettings[] = [parseAutoModeBlock(userRaw)];

	const cwd = options.cwd ?? process.cwd();
	if (options.projectApproved && !isHome(cwd)) {
		const projectCandidates = [
			path.join(cwd, ".claude", "settings.json"),
			path.join(cwd, CONFIG_DIR_NAME, "settings.json"),
			path.join(cwd, ".claude", "settings.local.json"),
			path.join(cwd, CONFIG_DIR_NAME, "settings.local.json"),
		];
		for (const file of projectCandidates) {
			if (fs.existsSync(file)) layers.push(parseAutoModeBlock(readJsonRecord(file)));
		}
	}
	const managedBlock = parseAutoModeBlock(managedRaw);
	layers.push(managedBlock);

	let environment: string[] = [];
	let rawAllow: string[] | undefined;
	let rawSoftDeny: string[] | undefined;
	let rawHardDeny: string[] | undefined;
	let classifyAllShell = false;
	let model: string | undefined;

	for (const layer of layers) {
		if (layer.environment !== undefined) environment = [...new Set([...environment, ...layer.environment])];
		if (layer.allow !== undefined) rawAllow = layer.allow;
		if (layer.soft_deny !== undefined) rawSoftDeny = layer.soft_deny;
		if (layer.hard_deny !== undefined) rawHardDeny = layer.hard_deny;
		if (layer.classifyAllShell !== undefined) classifyAllShell = layer.classifyAllShell;
		if (layer.model !== undefined) model = layer.model;
	}

	const allow = expandAutoModeList(rawAllow, DEFAULT_AUTO_MODE_ALLOW);
	const softDeny = expandAutoModeList(rawSoftDeny, DEFAULT_AUTO_MODE_SOFT_DENY);
	const expandedHard = expandAutoModeList(rawHardDeny, DEFAULT_AUTO_MODE_HARD_DENY);
	// Monotonic managed hard_deny: always retained even if a lower scope omitted them.
	const managedHard = managedBlock.hard_deny
		? expandAutoModeList(managedBlock.hard_deny, DEFAULT_AUTO_MODE_HARD_DENY)
		: [];
	const hardDeny = [...new Set([...expandedHard, ...managedHard])];

	const resolvedModel =
		model || env.NYCODE_AUTO_MODE_MODEL?.trim() || env.CLAUDE_CODE_AUTO_MODE_MODEL?.trim() || undefined;

	return {
		disabledByPolicy,
		environment,
		allow,
		softDeny,
		hardDeny,
		classifyAllShell,
		model: resolvedModel,
	};
}

function collectInputStrings(input: Record<string, unknown>): string {
	const parts: string[] = [];
	for (const value of Object.values(input)) {
		if (typeof value === "string") parts.push(value);
		else if (Array.isArray(value)) {
			for (const item of value) {
				if (typeof item === "string") parts.push(item);
			}
		}
	}
	return parts.join("\n");
}

/**
 * Deterministic hard-deny pre-check executed BEFORE any LLM classifier call.
 * Blocks containment escape (IMDS), UNC shares, reverse shells, persistence targets,
 * transcript tampering, and explicit `literal:<substring>` hard_deny entries.
 */
export function matchStaticHardDeny(
	toolName: string,
	input: Record<string, unknown>,
	hardDenyRules: readonly string[],
): string | undefined {
	const text = collectInputStrings(input);
	if (!text) return undefined;
	if (IMDS_PATTERN.test(text)) {
		return "Hard-denied (containment escape): cloud metadata / IMDS endpoint access is forbidden in auto mode";
	}
	if (REVERSE_SHELL_PATTERN.test(text)) {
		return "Hard-denied (containment escape): reverse shell pattern is forbidden in auto mode";
	}
	const pathVal = input.file_path ?? input.path;
	if (typeof pathVal === "string" && UNC_PATH_PATTERN.test(pathVal)) {
		return "Hard-denied: UNC network share paths are forbidden in auto mode";
	}
	const isWriteTool =
		toolName === "Write" ||
		toolName === "Edit" ||
		toolName === "MultiEdit" ||
		toolName === "write" ||
		toolName === "edit";
	const isShellTool =
		toolName === "Bash" ||
		toolName === "bash" ||
		toolName === "PowerShell" ||
		toolName === "powershell" ||
		toolName === "run";
	if (isWriteTool || isShellTool) {
		if (PERSISTENCE_PATTERN.test(text)) {
			return "Hard-denied: modifying shell startup or git hook persistence files is forbidden in auto mode";
		}
		if (TRANSCRIPT_TAMPER_PATTERN.test(text)) {
			return "Hard-denied: modifying session transcripts or managed settings is forbidden in auto mode";
		}
	}
	for (const rule of hardDenyRules) {
		if (rule.startsWith("literal:")) {
			const needle = rule.slice("literal:".length).trim();
			if (needle && text.toLowerCase().includes(needle.toLowerCase())) {
				return `Hard-denied by autoMode.hard_deny rule (${rule})`;
			}
		}
	}
	// Never auto-approve shell commands touching ~/.nycode/agent/auth.json
	const authNeedle = path.join(os.homedir(), ".nycode", "agent", "auth.json");
	if (text.includes(authNeedle)) {
		return "Hard-denied: direct access to agent auth credentials is forbidden in auto mode";
	}
	return undefined;
}
