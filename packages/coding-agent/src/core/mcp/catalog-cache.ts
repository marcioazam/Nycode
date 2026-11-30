// The tool catalog each MCP server last offered, kept in `<agentDir>/mcp-cache.json` (0600) under a hash of the server's
// config without secret values. A new session registers a server's cached tools at once, before the connection
// finishes, and the live list replaces them when it arrives; a changed config misses the cache.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Tool as McpTool } from "@nycode/mcp";
import { atomicWriteFile } from "../../extensions/_shared/util/atomic-write.ts";
import type { McpServerEntry } from "../../extensions/mcp/config.ts";

/** One server's cached catalog. */
export interface McpMetadataCacheEntry {
	readonly configHash: string;
	readonly updatedAt: string;
	readonly instructions?: string;
	readonly tools: readonly McpTool[];
}

interface CacheFile {
	version: 1;
	servers: Record<string, McpMetadataCacheEntry>;
}

// Values under these keys are secrets: the hash covers their names only, and they never reach the file.
const SECRET_KEYS = new Set(["env", "headers", "auth", "oauth", "bearerToken"]);

/** SHA-256 of the server's name and config, with the values of env, headers and auth left out. */
export function configHash(entry: McpServerEntry): string {
	const json = JSON.stringify({ name: entry.name, config: entry.config }, (key, value: unknown) =>
		SECRET_KEYS.has(key) && typeof value === "object" && value !== null ? Object.keys(value).sort() : value,
	);
	return createHash("sha256").update(json).digest("hex");
}

/** The cached catalog of `entry`, or undefined when there is none or its config changed since. */
export function readCachedCatalog(file: string, entry: McpServerEntry): McpMetadataCacheEntry | undefined {
	const cached = readCache(file).servers[entry.name];
	return cached?.configHash === configHash(entry) ? cached : undefined;
}

/** Stores the catalog `entry` offers now. A write error is ignored: the cache only saves time. */
export function writeCachedCatalog(
	file: string,
	entry: McpServerEntry,
	tools: readonly McpTool[],
	instructions: string | undefined,
	now: Date = new Date(),
): void {
	const cache = readCache(file);
	cache.servers[entry.name] = {
		configHash: configHash(entry),
		updatedAt: now.toISOString(),
		...(instructions ? { instructions } : {}),
		tools,
	};
	try {
		atomicWriteFile(file, `${JSON.stringify(cache)}\n`, { mode: 0o600 });
	} catch {
		// read-only or full agent dir: the next session connects without the cache
	}
}

/** The cache file, or an empty one when it is missing, unreadable or of another shape (a trust boundary: it is disk). */
function readCache(file: string): CacheFile {
	try {
		const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
		if (typeof raw === "object" && raw !== null && "version" in raw && raw.version === 1 && "servers" in raw) {
			const servers = raw.servers;
			if (typeof servers === "object" && servers !== null && !Array.isArray(servers))
				return { version: 1, servers: validEntries(servers as Record<string, unknown>) };
		}
	} catch {
		// missing or corrupt: start over
	}
	return { version: 1, servers: {} };
}

function validEntries(servers: Record<string, unknown>): Record<string, McpMetadataCacheEntry> {
	const out: Record<string, McpMetadataCacheEntry> = {};
	for (const [name, value] of Object.entries(servers)) {
		if (typeof value !== "object" || value === null) continue;
		const { configHash: hash, tools } = value as { configHash?: unknown; tools?: unknown };
		if (typeof hash === "string" && Array.isArray(tools) && tools.every(isTool))
			out[name] = value as McpMetadataCacheEntry;
	}
	return out;
}

const isTool = (tool: unknown): boolean =>
	typeof tool === "object" &&
	tool !== null &&
	typeof (tool as { name?: unknown }).name === "string" &&
	typeof (tool as { inputSchema?: unknown }).inputSchema === "object";
