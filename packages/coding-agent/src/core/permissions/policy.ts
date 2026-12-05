/**
 * Layered permission policy loader (`permissions.{allow,ask,deny,defaultMode,...}` and
 * `allowManagedPermissionRulesOnly`).
 *
 * Reads settings across managed > --settings > local > project > user, applies trust and
 * managed-only locks, validates working-directory boundaries, and memoizes by file
 * `(mtimeMs, size)` stat tokens so hot `gateToolCall` invocations stay sub-millisecond
 * while picking up live edits immediately.
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { CONFIG_DIR_NAME, getAgentDir, getSettingsPath } from "../../config.ts";
import { checkoutRoot, isHome } from "../../extensions/_shared/project/project-root.ts";
import { addDirFlagValue } from "../../extensions/_shared/seams/add-dir-flag.ts";
import { sharedSlot } from "../../extensions/_shared/seams/shared-slot.ts";
import { type CliSettings, cliSettings } from "../../extensions/_shared/settings/cli-settings.ts";
import {
	managedSettingsDropInDir,
	managedSettingsFile,
	readManagedSettings,
} from "../../extensions/_shared/settings/managed-settings.ts";
import { claudeSettingsSources } from "../../extensions/_shared/settings/settings-chain.ts";
import { statToken } from "../../extensions/_shared/util/stat-token.ts";
import { isRecord } from "../../extensions/_shared/util/values.ts";
import { globalPermissionsEngine } from "./global-settings.ts";
import { abspath, expanduser, isabs, join, realpath } from "./guard/py-path.ts";
import { inside } from "./guard/rules/read.ts";
import { AGENT_PERMISSIONS_ENV, parseAgentPermissions } from "./rules/agent-layer.ts";
import { claudeToolName } from "./rules/claude-tool-names.ts";
import { type CompiledPermissionRules, compilePermissionRules, isToolFullyDenied } from "./rules/evaluate.ts";

export type PermissionDefaultMode = "default" | "acceptEdits" | "plan" | "dontAsk" | "bypassPermissions";

/** What the agent layer (`NYCODE_AGENT_PERMISSIONS`) does beyond its rules: it can only narrow the session. */
export interface AgentRestriction {
	/** Overrides the session mode and switches bypass off for this process. */
	mode?: "dontAsk" | "plan" | undefined;
	/** The value was unreadable: allow rules are ignored so that only reads and read-only commands pass. */
	failClosed: boolean;
	/**
	 * One allow list per agent layer that restricts (`dontAsk` or `plan`). A call any of them does not allow gets no
	 * allow from the merged rules either, so a user's broad allow or a nested agent's wider list cannot widen it.
	 */
	allowGates: CompiledPermissionRules[];
}

export interface EffectivePermissionPolicy {
	engine: string;
	rules: CompiledPermissionRules;
	agent: AgentRestriction;
	defaultMode?: PermissionDefaultMode | undefined;
	additionalDirectories: string[];
	blockWritesOutsideWorkingDirectories: boolean;
	workingDirectoriesExclude: string[];
	allowManagedPermissionRulesOnly: boolean;
	disableBypassPermissionsMode: boolean;
}

export interface LoadPolicyOptions {
	cwd: string;
	projectRoot?: string;
	projectApproved: boolean;
	cli?: CliSettings;
	managedFile?: string;
}

interface ParsedLayer {
	allow: string[];
	ask: string[];
	deny: string[];
	defaultMode?: PermissionDefaultMode | undefined;
	additionalDirectories: string[];
	blockWritesOutsideWorkingDirectories?: boolean | undefined;
	workingDirectoriesExclude: string[];
	allowManagedPermissionRulesOnly?: boolean | undefined;
	disableBypassPermissionsMode?: boolean | undefined;
}

const VALID_DEFAULT_MODES: ReadonlySet<string> = new Set([
	"default",
	"acceptEdits",
	"plan",
	"dontAsk",
	"bypassPermissions",
]);

const sessionAddDirsSlot = sharedSlot<() => string[]>("session-add-dirs");

/** Allows live `/add-dir` session state to contribute additional working directories to the gate. */
export function setSessionAdditionalDirsReader(read: (() => string[]) | undefined): void {
	sessionAddDirsSlot.set(read);
}

const warnedProjectExternalDir = new Set<string>();
const policyCache = new Map<string, EffectivePermissionPolicy>();
const POLICY_CACHE_MAX = 64;

/** Clears the memoized policy cache (useful in tests that swap process env without touching files). */
export function clearPermissionPolicyCache(): void {
	policyCache.clear();
}

function stringArray(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.filter((item): item is string => typeof item === "string" && item.trim() !== "");
}

function parseLayer(raw: Record<string, unknown>): ParsedLayer {
	const perms = isRecord(raw.permissions) ? raw.permissions : undefined;
	const rawDefaultMode = typeof perms?.defaultMode === "string" ? perms.defaultMode.trim() : undefined;
	const defaultMode =
		rawDefaultMode !== undefined && VALID_DEFAULT_MODES.has(rawDefaultMode)
			? (rawDefaultMode as PermissionDefaultMode)
			: undefined;
	const disableBypass =
		raw.disableBypassPermissionsMode === "disable" || perms?.disableBypassPermissionsMode === "disable";

	return {
		allow: stringArray(perms?.allow),
		ask: stringArray(perms?.ask),
		deny: stringArray(perms?.deny),
		defaultMode,
		additionalDirectories: stringArray(perms?.additionalDirectories),
		blockWritesOutsideWorkingDirectories:
			typeof perms?.blockWritesOutsideWorkingDirectories === "boolean"
				? perms.blockWritesOutsideWorkingDirectories
				: undefined,
		workingDirectoriesExclude: stringArray(perms?.workingDirectoriesExclude),
		allowManagedPermissionRulesOnly:
			typeof raw.allowManagedPermissionRulesOnly === "boolean" ? raw.allowManagedPermissionRulesOnly : undefined,
		disableBypassPermissionsMode: disableBypass ? true : undefined,
	};
}

function readJsonRecord(file: string): Record<string, unknown> {
	try {
		const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf-8"));
		return isRecord(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

function fileToken(file: string): string {
	try {
		return statToken(file);
	} catch {
		return "missing";
	}
}

function managedDropInToken(managedFile: string): string {
	const dir = managedSettingsDropInDir(managedFile);
	try {
		const entries = fs
			.readdirSync(dir)
			.filter((name) => name.endsWith(".json") && !name.startsWith("."))
			.sort((a, b) => a.localeCompare(b, "en"));
		return entries.map((name) => `${name}=${fileToken(path.join(dir, name))}`).join(",");
	} catch {
		return "missing";
	}
}

function forbiddenAdditionalRoots(): string[] {
	const home = expanduser("~");
	const homes = [...new Set([home, realpath(home)])];
	const agent = getAgentDir();
	const roots: string[] = [agent, realpath(agent)];
	for (const h of homes) {
		for (const sub of [".ssh", ".aws", ".gnupg", ".kube", ".config/claude-secrets", ".config/gcloud"]) {
			const full = join(h, sub);
			roots.push(full, realpath(full));
		}
	}
	return [...new Set(roots)];
}

/** Validates one candidate directory for `additionalDirectories`; returns canonical path or undefined if unsafe. */
function validateAdditionalDir(
	raw: string,
	cwd: string,
	projectRoot: string,
	fromProjectScope: boolean,
): string | undefined {
	const trimmed = raw.trim();
	if (trimmed === "" || trimmed.includes("\0")) return undefined;
	const expanded = trimmed.startsWith("~") ? expanduser(trimmed) : trimmed;
	const lex = abspath(isabs(expanded) ? expanded : join(cwd, expanded));
	const real = realpath(lex);
	const home = expanduser("~");
	const homeReal = realpath(home);

	for (const cand of [lex, real]) {
		if (cand === "/" || cand === home || cand === homeReal) return undefined;
		if (forbiddenAdditionalRoots().some((bad) => inside(cand, bad))) return undefined;
	}

	if (fromProjectScope) {
		const projLex = abspath(projectRoot);
		const projReal = realpath(projLex);
		const withinProject =
			(inside(lex, projLex) || inside(lex, projReal)) && (inside(real, projLex) || inside(real, projReal));
		if (!withinProject) {
			const key = `${projectRoot}:${trimmed}`;
			if (!warnedProjectExternalDir.has(key)) {
				warnedProjectExternalDir.add(key);
				console.warn(
					`nycode-permissions: ignoring project additionalDirectories entry "${trimmed}" outside project root ${projectRoot}`,
				);
			}
			return undefined;
		}
	}

	return real;
}

function parseAddDirFlag(raw: unknown): string[] {
	if (typeof raw !== "string" || raw.trim() === "") return [];
	return raw
		.split(",")
		.map((part) => part.trim())
		.filter(Boolean);
}

interface LayerFiles {
	user: string[];
	project: string[];
	local: string[];
	flag: string[];
}

function collectLayerFiles(cwd: string, projectApproved: boolean, cli: CliSettings): LayerFiles {
	const home = os.homedir();
	const sources = claudeSettingsSources(cwd, home, projectApproved, process.platform, undefined, cli);
	const files: LayerFiles = { user: [], project: [], local: [], flag: [] };
	const pushUnique = (list: string[], file: string) => {
		const normalized = path.resolve(file);
		if (!list.includes(normalized)) list.push(normalized);
	};

	if (cli.sources.has("user")) {
		pushUnique(files.user, getSettingsPath());
	}
	for (const src of sources) {
		if (src.scope === "user") pushUnique(files.user, src.file);
		else if (src.scope === "project") pushUnique(files.project, src.file);
		else if (src.scope === "local") pushUnique(files.local, src.file);
		else if (src.scope === "flag") pushUnique(files.flag, src.file);
	}
	if (projectApproved && !isHome(cwd)) {
		if (cli.sources.has("project")) pushUnique(files.project, path.join(cwd, CONFIG_DIR_NAME, "settings.json"));
		if (cli.sources.has("local")) pushUnique(files.local, path.join(cwd, CONFIG_DIR_NAME, "settings.local.json"));
	}
	return files;
}

function mergeLayers(layers: ParsedLayer[]): ParsedLayer {
	const merged: ParsedLayer = {
		allow: [],
		ask: [],
		deny: [],
		additionalDirectories: [],
		workingDirectoriesExclude: [],
	};
	for (const layer of layers) {
		merged.allow.push(...layer.allow);
		merged.ask.push(...layer.ask);
		merged.deny.push(...layer.deny);
		merged.additionalDirectories.push(...layer.additionalDirectories);
		merged.workingDirectoriesExclude.push(...layer.workingDirectoriesExclude);
		if (layer.defaultMode !== undefined) merged.defaultMode = layer.defaultMode;
		if (layer.blockWritesOutsideWorkingDirectories !== undefined) {
			merged.blockWritesOutsideWorkingDirectories = layer.blockWritesOutsideWorkingDirectories;
		}
	}
	return merged;
}

/** Loads and memoizes the effective layered permission policy for `options.cwd`. */
export function loadPermissionPolicy(options: LoadPolicyOptions): EffectivePermissionPolicy {
	const cwd = options.cwd || process.cwd();
	const projectRoot = options.projectRoot ?? checkoutRoot(cwd);
	const cli = options.cli ?? cliSettings();
	const managedFile = options.managedFile ?? managedSettingsFile();
	const files = collectLayerFiles(cwd, options.projectApproved, cli);
	const addDirRaw = addDirFlagValue();
	const sessionDirs = sessionAddDirsSlot.get()?.() ?? [];
	const globalSettingsFile = getSettingsPath();

	const cacheKey = JSON.stringify([
		cwd,
		projectRoot,
		options.projectApproved,
		managedFile,
		fileToken(managedFile),
		managedDropInToken(managedFile),
		fileToken(globalSettingsFile),
		[...cli.sources].sort(),
		files.user.map((f) => [f, fileToken(f)]),
		files.project.map((f) => [f, fileToken(f)]),
		files.local.map((f) => [f, fileToken(f)]),
		files.flag.map((f) => [f, fileToken(f)]),
		addDirRaw ?? "",
		sessionDirs,
		process.env[AGENT_PERMISSIONS_ENV] ?? "",
	]);

	const cached = policyCache.get(cacheKey);
	if (cached !== undefined) return cached;

	const engine = globalPermissionsEngine();
	const managed = parseLayer(readManagedSettings(managedFile));
	const user = mergeLayers(files.user.map((f) => parseLayer(readJsonRecord(f))));
	const project = mergeLayers(files.project.map((f) => parseLayer(readJsonRecord(f))));
	const local = mergeLayers(files.local.map((f) => parseLayer(readJsonRecord(f))));
	const flag = mergeLayers(files.flag.map((f) => parseLayer(readJsonRecord(f))));

	// Managed-only enterprise locks: never honored from user/project/local/flag.
	const allowManagedPermissionRulesOnly = managed.allowManagedPermissionRulesOnly === true;
	const disableBypassPermissionsMode = managed.disableBypassPermissionsMode === true;

	// The agent layer sits between flag and managed. Managed-only drops its allow/ask/deny lists from the merged
	// rules but keeps `mode` and the allow gates, which only narrow; an unreadable value still fails closed.
	const agentLayer = parseAgentPermissions(process.env[AGENT_PERMISSIONS_ENV]);
	const agentLayers = agentLayer.kind === "layers" ? agentLayer.layers : [];
	const restricting = agentLayers.filter((layer) => layer.mode !== undefined);
	const agent: AgentRestriction =
		agentLayer.kind === "invalid"
			? { mode: "dontAsk", failClosed: true, allowGates: [] }
			: {
					// plan is stricter than dontAsk; the strictest layer sets the mode.
					mode: restricting.some((layer) => layer.mode === "plan") ? "plan" : restricting[0]?.mode,
					failClosed: false,
					allowGates: restricting.map((layer) =>
						compilePermissionRules({ deny: [], ask: [], allow: layer.allow }),
					),
				};

	// Declarative rules: when managed-only is enabled, discard all non-managed rules.
	const ruleLayers: Pick<ParsedLayer, "allow" | "ask" | "deny">[] = allowManagedPermissionRulesOnly
		? [managed]
		: [user, project, local, flag, ...agentLayers, managed];
	const rules = compilePermissionRules({
		deny: ruleLayers.flatMap((l) => l.deny),
		ask: ruleLayers.flatMap((l) => l.ask),
		allow: ruleLayers.flatMap((l) => l.allow),
	});
	if (agentLayer.kind === "invalid") {
		rules.diagnostics.push(`${agentLayer.reason}: failing closed`);
		console.warn(`nycode-permissions: ${agentLayer.reason}: failing closed`);
	}

	// defaultMode: managed > flag > local > project > user.
	let defaultMode: PermissionDefaultMode | undefined =
		managed.defaultMode ?? flag.defaultMode ?? local.defaultMode ?? project.defaultMode ?? user.defaultMode;
	if (defaultMode === "bypassPermissions" && disableBypassPermissionsMode) {
		defaultMode = "default";
	}

	// blockWritesOutsideWorkingDirectories: managed=true cannot be weakened by lower scopes.
	const blockWritesOutsideWorkingDirectories =
		managed.blockWritesOutsideWorkingDirectories === true
			? true
			: (flag.blockWritesOutsideWorkingDirectories ??
				local.blockWritesOutsideWorkingDirectories ??
				project.blockWritesOutsideWorkingDirectories ??
				user.blockWritesOutsideWorkingDirectories ??
				false);

	// workingDirectoriesExclude: monotonic union across layers (managed entries can never be removed).
	const workingDirectoriesExclude = [
		...new Set([
			...managed.workingDirectoriesExclude,
			...flag.workingDirectoriesExclude,
			...local.workingDirectoriesExclude,
			...project.workingDirectoriesExclude,
			...user.workingDirectoriesExclude,
		]),
	];

	// additionalDirectories: validated across trusted layers; project scope restricted inside projectRoot.
	const additionalSet = new Set<string>();
	const addFrom = (entries: readonly string[], fromProjectScope: boolean) => {
		for (const entry of entries) {
			const validated = validateAdditionalDir(entry, cwd, projectRoot, fromProjectScope);
			if (validated !== undefined) additionalSet.add(validated);
		}
	};
	addFrom(managed.additionalDirectories, false);
	addFrom(flag.additionalDirectories, false);
	addFrom(parseAddDirFlag(addDirRaw), false);
	addFrom(sessionDirs, false);
	addFrom(user.additionalDirectories, false);
	addFrom(local.additionalDirectories, false);
	addFrom(project.additionalDirectories, true);

	const policy: EffectivePermissionPolicy = {
		engine,
		rules,
		agent,
		defaultMode,
		additionalDirectories: [...additionalSet],
		blockWritesOutsideWorkingDirectories,
		workingDirectoriesExclude,
		allowManagedPermissionRulesOnly,
		disableBypassPermissionsMode,
	};

	if (policyCache.size >= POLICY_CACHE_MAX) policyCache.clear();
	policyCache.set(cacheKey, policy);
	return policy;
}

/** The registered tool names that a `deny` rule without a specifier removes entirely (`Edit`, `mcp__srv`, `mcp__*`). */
export function fullyDeniedToolNames(
	options: { cwd: string; projectApproved: boolean },
	names: readonly string[],
): string[] {
	const { rules } = loadPermissionPolicy(options);
	return names.filter((name) => isToolFullyDenied(rules, { nycodeName: name, claudeName: claudeToolName(name) }));
}
