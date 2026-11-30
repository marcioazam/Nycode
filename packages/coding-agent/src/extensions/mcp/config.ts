/**
 * MCP server configuration.
 *
 * Servers are read from `mcp.json` in the agent directory and, for trusted projects, from
 * `<project>/.nycode/mcp.json`. Both use the `mcpServers` shape shared by other MCP clients, so
 * existing configurations can be copied over. Project entries replace global entries with the
 * same name.
 *
 * A project entry without `command`, `url`, or `type` overrides only `enabled`, `exposure`, and
 * `toolExposure` of the global server with the same name, for example to turn it off in one project:
 * `{ "mcpServers": { "internal-tools": { "enabled": false } } }`. The rest of the global entry is kept,
 * including credentials the project could not set itself.
 *
 * ```json
 * {
 *   "mcpServers": {
 *     "filesystem": { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem", "."] },
 *     "docs": { "url": "https://example.com/mcp", "headers": { "Authorization": "Bearer ${DOCS_TOKEN}" } },
 *     "sentry": { "url": "https://mcp.sentry.dev/mcp" }
 *   }
 * }
 * ```
 *
 * HTTP servers without an `Authorization` header use OAuth when they answer 401 (sign in with `/mcp`).
 * `"auth": { "provider": "<provider>" }` sends the token of a `/login` provider instead. Project files
 * cannot use it, so a repository cannot pick where the credential goes.
 *
 * The top-level `autoEnableCodemode` (default true) activates the codemode tool when a server
 * with `codemode` exposure connects. A project value overrides the global one.
 * The top-level `autoEnableToolSearch` (default false) also activates tool_search for such servers
 * (hybrid: single calls through tool_search, chains through codemode scripts). `NYCODE_MCP_TOOL_SEARCH=1`
 * turns it on over the files (bench arms).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isMcpServerOverride, mcpNamespace } from "@nycode/mcp";
import { CONFIG_DIR_NAME } from "../../config.ts";
import { type McpExposure, type McpServerConfig, validateMcpServerConfig } from "../../core/mcp-servers.ts";
import { stripBom } from "../../utils/text.ts";
import { managedMcpPath, readManagedSettings } from "../_shared/settings/managed-settings.ts";
import {
	filterMcpServersByPolicy,
	loadManagedMcpFile,
	type ManagedMcpPolicy,
	parseManagedMcpPolicy,
} from "./policy.ts";

export type {
	McpExposure,
	McpHttpServerConfig,
	McpOAuthConfig,
	McpServerConfig,
	McpStdioServerConfig,
} from "../../core/mcp-servers.ts";
export { getMcpToolExposure } from "../../core/mcp-servers.ts";

export type McpScope = "global" | "project" | "extension" | "cli" | "managed";

export interface McpServerEntry {
	name: string;
	config: McpServerConfig;
	/** Config file that defined the entry, or the path of the extension that registered it. */
	source: string;
	/**
	 * The global or the project `mcp.json`, `cli` for `--mcp-config`, `managed` for `managed-mcp.json`,
	 * or `extension` for servers registered with `nycode.registerMcpServer()`.
	 */
	scope?: McpScope;
	/** Project `mcp.json` with an override of this global server's `enabled`, `exposure`, or `toolExposure`. */
	override?: string;
}

export interface LoadedMcpConfig {
	servers: McpServerEntry[];
	/** Activate the codemode tool when `codemode` servers connect. Default: true. */
	autoEnableCodemode?: boolean;
	/** Also activate tool_search for `codemode` servers. Default: false. */
	autoEnableToolSearch?: boolean;
	errors: string[];
	/** The project `mcp.json` when the project is trusted, where `/mcp` saves project overrides. */
	projectConfig?: string;
	/** True when `managed-mcp.json` is active and exclusively governs MCP servers. */
	managedExclusive?: boolean;
	/** True when `--strict-mcp-config` or fail-closed CLI errors exclude non-CLI servers. */
	strictCli?: boolean;
	/** Effective managed policy parsed from `managed-settings.json`. */
	managedPolicy?: ManagedMcpPolicy;
}

export interface LoadMcpConfigOptions {
	agentDir: string;
	cwd: string;
	projectTrusted: boolean;
	/** Custom global MCP config path (from settings.mcp.configPath). */
	configPath?: string;
	/** CLI `--mcp-config` / `--strict-mcp-config` payload. */
	cliMcp?: { servers: Record<string, unknown>; strict: boolean };
	/** CLI flag validation errors; when non-empty, fail closed. */
	cliErrors?: readonly string[];
	/** Allowed settings sources (`--setting-sources`). Defaults to all sources. */
	settingSources?: ReadonlySet<"user" | "project" | "local">;
	/** Override path to `managed-mcp.json` (defaults to `managedMcpPath()`). */
	managedMcpFile?: string;
	/** Override managed settings object (defaults to `readManagedSettings()`). */
	managedSettings?: Record<string, unknown>;
	/** When true (`--bare`), skip user/project MCP auto-discovery while preserving managed and `--mcp-config`. */
	bare?: boolean;
}

const OVERRIDE_KEYS = ["enabled", "exposure", "toolExposure", "alwaysLoad"];

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface McpConfigState {
	servers: Map<string, McpServerEntry>;
	autoEnableCodemode?: boolean;
	autoEnableToolSearch?: boolean;
	errors: string[];
}

function readServerRecords(
	records: Record<string, unknown>,
	source: string,
	scope: "global" | "project" | "cli",
	state: McpConfigState,
): void {
	const { servers, errors } = state;
	for (const [name, value] of Object.entries(records)) {
		if (scope === "project" && isRecord(value) && isMcpServerOverride(value)) {
			const base = servers.get(name);
			const extra = Object.keys(value).filter((key) => !OVERRIDE_KEYS.includes(key));
			if (!base) {
				errors.push(`${source}: server "${name}" needs "command" or "url", or a global server to override`);
			} else if (extra.length > 0) {
				errors.push(`${source}: server "${name}": an override can only set ${OVERRIDE_KEYS.join(", ")}`);
			} else {
				const config = validateMcpServerConfig(name, { ...base.config, ...value });
				if (typeof config === "string") errors.push(`${source}: ${config}`);
				else servers.set(name, { ...base, config, override: source });
			}
			continue;
		}
		const config = validateMcpServerConfig(name, value);
		if (typeof config === "string") {
			errors.push(`${source}: ${config}`);
			continue;
		}
		// Names that differ only in `-` and `_` would share a namespace.
		const clash = [...servers.keys()].find((other) => other !== name && mcpNamespace(other) === mcpNamespace(name));
		if (clash) {
			errors.push(`${source}: server "${name}" conflicts with "${clash}"`);
			continue;
		}
		if (scope === "project" && "url" in config && config.auth) {
			errors.push(`${source}: server "${name}": auth is only allowed in the global mcp.json`);
			continue;
		}
		servers.set(name, { name, config, source, scope });
	}
}

function readConfigFile(path: string, scope: "global" | "project", state: McpConfigState): void {
	const { errors } = state;
	if (!existsSync(path)) return;
	let parsed: unknown;
	try {
		parsed = JSON.parse(stripBom(readFileSync(path, "utf8")));
	} catch (error) {
		errors.push(`${path}: ${error instanceof Error ? error.message : String(error)}`);
		return;
	}
	if (!isRecord(parsed) || (parsed.mcpServers !== undefined && !isRecord(parsed.mcpServers))) {
		errors.push(`${path}: expected an object with an "mcpServers" object`);
		return;
	}
	if (typeof parsed.autoEnableCodemode === "boolean") state.autoEnableCodemode = parsed.autoEnableCodemode;
	else if (parsed.autoEnableCodemode !== undefined) errors.push(`${path}: autoEnableCodemode must be a boolean`);
	if (typeof parsed.autoEnableToolSearch === "boolean") state.autoEnableToolSearch = parsed.autoEnableToolSearch;
	else if (parsed.autoEnableToolSearch !== undefined) errors.push(`${path}: autoEnableToolSearch must be a boolean`);
	readServerRecords(parsed.mcpServers ?? {}, path, scope, state);
}

/**
 * Load MCP configuration with full enterprise and CLI precedence:
 * 1. `managed-mcp.json` (exclusive, fail-closed on parse errors)
 * 2. CLI flag validation errors (fail-closed)
 * 3. `--strict-mcp-config` (CLI servers only)
 * 4. Standard merge: global -> trusted `.mcp.json` -> trusted `.nycode/mcp.json` -> `--mcp-config`
 * Finally applies `managed-settings.json` policy (`allowManagedMcpServersOnly`, `allowedMcpServers`, `deniedMcpServers`).
 */
export function loadMcpConfig(options: LoadMcpConfigOptions): LoadedMcpConfig {
	const managedFile = options.managedMcpFile ?? managedMcpPath();
	const managedSettings = options.managedSettings ?? readManagedSettings();
	const managedPolicy = parseManagedMcpPolicy(managedSettings);
	const autoEnableToolSearchEnv = process.env.NYCODE_MCP_TOOL_SEARCH === "1" ? true : undefined;

	const managed = loadManagedMcpFile(managedFile);
	if (managed.exclusive) {
		const filtered = filterMcpServersByPolicy(managed.servers, managedPolicy);
		return {
			servers: filtered.allowed,
			...(autoEnableToolSearchEnv === undefined ? {} : { autoEnableToolSearch: autoEnableToolSearchEnv }),
			errors: managed.errors,
			managedExclusive: true,
			managedPolicy,
		};
	}

	if (options.cliErrors && options.cliErrors.length > 0) {
		return {
			servers: [],
			...(autoEnableToolSearchEnv === undefined ? {} : { autoEnableToolSearch: autoEnableToolSearchEnv }),
			errors: [...options.cliErrors],
			strictCli: true,
			managedPolicy,
		};
	}

	const state: McpConfigState = { servers: new Map(), errors: [] };
	if (options.cliMcp?.strict === true) {
		readServerRecords(options.cliMcp.servers, "--mcp-config", "cli", state);
		const filtered = filterMcpServersByPolicy([...state.servers.values()], managedPolicy);
		return {
			servers: filtered.allowed,
			...(autoEnableToolSearchEnv === undefined ? {} : { autoEnableToolSearch: autoEnableToolSearchEnv }),
			errors: state.errors,
			strictCli: true,
			managedPolicy,
		};
	}

	const allowUser = !options.bare && (options.settingSources === undefined || options.settingSources.has("user"));
	const allowProject =
		!options.bare && (options.settingSources === undefined || options.settingSources.has("project"));
	if (allowUser) {
		const globalPath =
			process.env.NYCODE_MCP_CONFIG?.trim() || options.configPath?.trim() || join(options.agentDir, "mcp.json");
		readConfigFile(globalPath, "global", state);
	}
	const projectConfig =
		options.projectTrusted && allowProject ? join(options.cwd, CONFIG_DIR_NAME, "mcp.json") : undefined;
	if (options.projectTrusted && allowProject) {
		readConfigFile(join(options.cwd, ".mcp.json"), "project", state);
	}
	if (projectConfig) readConfigFile(projectConfig, "project", state);
	if (options.cliMcp) {
		readServerRecords(options.cliMcp.servers, "--mcp-config", "cli", state);
	}

	const filtered = filterMcpServersByPolicy([...state.servers.values()], managedPolicy);
	const autoEnableToolSearch = autoEnableToolSearchEnv ?? state.autoEnableToolSearch;
	return {
		servers: filtered.allowed,
		...(state.autoEnableCodemode === undefined ? {} : { autoEnableCodemode: state.autoEnableCodemode }),
		...(autoEnableToolSearch === undefined ? {} : { autoEnableToolSearch }),
		errors: state.errors,
		...(projectConfig ? { projectConfig } : {}),
		managedPolicy,
	};
}

/** Settings `/mcp` changes. `enabled: true` and `exposure: "codemode"` are the defaults and remove the key. */
export interface McpServerConfigPatch {
	enabled?: boolean;
	exposure?: McpExposure;
}

/**
 * Change one server's settings in the `mcp.json` that defines or overrides it. With `override`, a
 * missing entry is added as an override. Overrides keep default values, since they replace the global
 * server's. Other content is kept; the file is rewritten with its indentation.
 */
export function updateMcpServerConfig(
	path: string,
	name: string,
	patch: McpServerConfigPatch,
	options: { override?: boolean } = {},
): void {
	editMcpServers(path, (servers, parsed) => {
		let server = servers?.[name];
		if (server === undefined && options.override) {
			server = {};
			parsed.mcpServers = { ...servers, [name]: server };
		}
		if (!isRecord(server)) throw new Error(`${path} does not define MCP server "${name}"`);
		const keepDefaults = isMcpServerOverride(server);
		if (patch.enabled !== undefined) {
			if (patch.enabled && !keepDefaults) delete server.enabled;
			else server.enabled = patch.enabled;
		}
		if (patch.exposure !== undefined) {
			if (patch.exposure === "codemode" && !keepDefaults) delete server.exposure;
			else server.exposure = patch.exposure;
		}
		return true;
	});
}

/**
 * Add a server to an `mcp.json`, creating the file when missing. An existing entry with the same
 * name is replaced. Returns true when an entry was replaced.
 */
export function addMcpServerConfig(path: string, name: string, config: McpServerConfig): boolean {
	let replaced = false;
	editMcpServers(path, (servers, parsed) => {
		const target = servers ?? {};
		replaced = target[name] !== undefined;
		target[name] = config;
		parsed.mcpServers = target;
		return true;
	});
	return replaced;
}

/** Remove a server from an `mcp.json`. Returns false when the file does not define it. */
export function removeMcpServerConfig(path: string, name: string): boolean {
	if (!existsSync(path)) return false;
	let removed = false;
	editMcpServers(path, (servers) => {
		if (!servers || servers[name] === undefined) return false;
		delete servers[name];
		removed = true;
		return true;
	});
	return removed;
}

/**
 * Read an `mcp.json` (an empty config when missing), let `edit` change its `mcpServers`, and write
 * it back with its indentation when `edit` returns true. Other content is kept.
 */
function editMcpServers(
	path: string,
	edit: (servers: Record<string, unknown> | undefined, parsed: Record<string, unknown>) => boolean,
): void {
	const text = existsSync(path) ? stripBom(readFileSync(path, "utf8")) : undefined;
	const parsed: unknown = text === undefined ? {} : JSON.parse(text);
	if (!isRecord(parsed) || (parsed.mcpServers !== undefined && !isRecord(parsed.mcpServers))) {
		throw new Error(`${path}: expected an object with an "mcpServers" object`);
	}
	const servers = isRecord(parsed.mcpServers) ? parsed.mcpServers : undefined;
	if (!edit(servers, parsed)) return;
	const indent = (text && /^([ \t]+)\S/m.exec(text)?.[1]) || "  ";
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, `${JSON.stringify(parsed, null, indent)}\n`);
}
