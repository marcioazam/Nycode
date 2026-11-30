/**
 * Persistent MCP tool metadata cache (`<agentDir>/mcp-cache.json`).
 *
 * Keyed by a SHA-256 `configHash` of structural server configuration fields only (secret values
 * such as header values, environment variable values, and OAuth client secrets are never hashed or
 * written to disk). Persisted atomically with mode `0o600`.
 */

import { createHash, randomBytes } from "node:crypto";
import {
	closeSync,
	constants,
	existsSync,
	fsyncSync,
	mkdirSync,
	openSync,
	readFileSync,
	renameSync,
	unlinkSync,
	writeSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { Tool as McpTool } from "@nycode/mcp";
import { getAgentDir } from "../../../config.ts";
import type { McpServerConfig } from "../config.ts";

export interface McpMetadataCacheTool {
	readonly name: string;
	readonly title?: string;
	readonly description?: string;
	readonly inputSchema: Record<string, unknown>;
	readonly outputSchema?: Record<string, unknown>;
}

export interface McpMetadataCacheEntry {
	readonly configHash: string;
	readonly updatedAt: string;
	readonly instructions?: string;
	readonly hasResources?: boolean;
	readonly tools: readonly McpMetadataCacheTool[];
}

interface CacheFileShape {
	readonly version: 1;
	readonly servers: Record<string, McpMetadataCacheEntry>;
}

const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const DIR_MODE = 0o700;
const FILE_MODE = 0o600;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function canonicalize(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(canonicalize);
	if (!isRecord(value)) return value;
	const sorted: Record<string, unknown> = {};
	for (const key of Object.keys(value).sort()) {
		const v = value[key];
		if (v !== undefined) sorted[key] = canonicalize(v);
	}
	return sorted;
}

/** Strip query string and embedded userinfo from a URL before hashing so URL tokens never enter the hash. */
function structuralUrl(rawUrl: string): string {
	try {
		const parsed = new URL(rawUrl);
		return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
	} catch {
		return rawUrl.split("?", 1)[0] ?? rawUrl;
	}
}

/**
 * Compute a deterministic SHA-256 hash of a server's structural configuration, deliberately
 * excluding all secret values (header values, env values, OAuth client secrets, URL query params).
 */
export function computeMcpConfigHash(name: string, config: McpServerConfig): string {
	const structural: Record<string, unknown> = {
		name,
		exposure: config.exposure ?? "codemode",
		toolExposure: config.toolExposure ?? {},
		timeout: config.timeout,
		description: config.description,
	};
	if ("url" in config) {
		structural.transport = "http";
		structural.url = structuralUrl(config.url);
		// Include header names only, never header values.
		structural.headerNames = Object.keys(config.headers ?? {})
			.map((key) => key.toLowerCase())
			.sort();
		if (config.auth) {
			structural.authProvider = config.auth.provider;
		}
		if (config.oauth) {
			// Include OAuth structural fields only, never clientSecret.
			structural.oauth = {
				clientId: config.oauth.clientId,
				callbackPort: config.oauth.callbackPort,
				callbackUrl: config.oauth.callbackUrl,
				scope: config.oauth.scope,
				clientName: config.oauth.clientName,
				clientRegistration: config.oauth.clientRegistration,
				authServerMetadataUrl: config.oauth.authServerMetadataUrl
					? structuralUrl(config.oauth.authServerMetadataUrl)
					: undefined,
			};
		}
	} else {
		structural.transport = "stdio";
		structural.command = config.command;
		structural.args = config.args ?? [];
		structural.cwd = config.cwd;
		// Include env var names only, never env values.
		structural.envKeys = Object.keys(config.env ?? {}).sort();
	}

	return createHash("sha256")
		.update(JSON.stringify(canonicalize(structural)), "utf8")
		.digest("hex");
}

/** Project discovered MCP tools into cacheable metadata without runtime-only `_meta`. */
export function toCacheTools(tools: readonly McpTool[]): McpMetadataCacheTool[] {
	return tools.map((tool) => ({
		name: tool.name,
		...(tool.title !== undefined ? { title: tool.title } : {}),
		...(tool.description !== undefined ? { description: tool.description } : {}),
		inputSchema: tool.inputSchema,
		...(tool.outputSchema !== undefined ? { outputSchema: tool.outputSchema } : {}),
	}));
}

function isCacheEntry(value: unknown): value is McpMetadataCacheEntry {
	if (!isRecord(value)) return false;
	if (typeof value.configHash !== "string" || typeof value.updatedAt !== "string") return false;
	if (!Array.isArray(value.tools)) return false;
	return value.tools.every((tool) => isRecord(tool) && typeof tool.name === "string" && isRecord(tool.inputSchema));
}

function atomicWriteSecretFile(filePath: string, content: string): void {
	const dir = dirname(filePath);
	mkdirSync(dir, { recursive: true, mode: DIR_MODE });
	const tmpPath = `${filePath}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
	const flags = constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | (constants.O_NOFOLLOW ?? 0);
	let fd: number | undefined;
	try {
		fd = openSync(tmpPath, flags, FILE_MODE);
		writeSync(fd, content, 0, "utf8");
		fsyncSync(fd);
		closeSync(fd);
		fd = undefined;
		renameSync(tmpPath, filePath);
	} catch (error) {
		if (fd !== undefined) {
			try {
				closeSync(fd);
			} catch {}
		}
		try {
			unlinkSync(tmpPath);
		} catch {}
		throw error;
	}
}

export interface McpMetadataCacheOptions {
	/** Cache file path. Defaults to `<agentDir>/mcp-cache.json`. */
	readonly path?: string;
	/** Entry TTL in milliseconds. Defaults to 24 hours. */
	readonly ttlMs?: number;
}

/** Persistent disk cache of discovered MCP server tool schemas keyed by `configHash`. */
export class McpMetadataCache {
	readonly path: string;
	private readonly ttlMs: number;

	constructor(options: McpMetadataCacheOptions = {}) {
		this.path = options.path ?? join(getAgentDir(), "mcp-cache.json");
		this.ttlMs = options.ttlMs ?? DEFAULT_CACHE_TTL_MS;
	}

	private readAll(): Record<string, McpMetadataCacheEntry> {
		if (!existsSync(this.path)) return {};
		try {
			const parsed: unknown = JSON.parse(readFileSync(this.path, "utf8"));
			if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.servers)) return {};
			const entries: Record<string, McpMetadataCacheEntry> = {};
			for (const [serverName, entry] of Object.entries(parsed.servers)) {
				if (isCacheEntry(entry)) entries[serverName] = entry;
			}
			return entries;
		} catch {
			return {};
		}
	}

	private writeAll(servers: Record<string, McpMetadataCacheEntry>): void {
		const payload: CacheFileShape = { version: 1, servers };
		atomicWriteSecretFile(this.path, `${JSON.stringify(payload, null, 2)}\n`);
	}

	/** Return the cached metadata for `serverName` when `configHash` matches and the entry is fresh. */
	get(serverName: string, configHash: string, now: number = Date.now()): McpMetadataCacheEntry | undefined {
		const entry = this.readAll()[serverName];
		if (!entry || entry.configHash !== configHash) return undefined;
		const updatedMs = Date.parse(entry.updatedAt);
		if (!Number.isFinite(updatedMs) || now - updatedMs > this.ttlMs) return undefined;
		return entry;
	}

	/** Save discovered metadata for `serverName` atomically with mode `0o600`. */
	set(serverName: string, entry: McpMetadataCacheEntry): void {
		const all = this.readAll();
		all[serverName] = entry;
		this.writeAll(all);
	}

	/** Remove cached metadata for `serverName`. */
	delete(serverName: string): boolean {
		const all = this.readAll();
		if (!Object.hasOwn(all, serverName)) return false;
		delete all[serverName];
		this.writeAll(all);
		return true;
	}
}
