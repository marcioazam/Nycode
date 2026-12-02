import { createHash } from "node:crypto";
import type { Tool as McpTool } from "@nycode/mcp";
import type { McpServerLog } from "../log.ts";

/** JSON with object keys sorted at every depth, so equal definitions hash equally whatever the key order. */
function stableJson(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
	if (typeof value === "object" && value !== null) {
		const entries = Object.entries(value).filter(([, v]) => v !== undefined);
		return `{${entries
			.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
			.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`)
			.join(",")}}`;
	}
	return JSON.stringify(value) ?? "null";
}

export function hashToolDefinition(tool: McpTool): string {
	// `title` is shown to the model when a tool has no description.
	const { name, title, description, inputSchema, outputSchema, annotations } = tool;
	return createHash("sha256")
		.update(stableJson({ name, title, description, inputSchema, outputSchema, annotations }))
		.digest("hex");
}

/**
 * Tool definitions of one server as first listed in this session. A later listing that changes a pinned tool
 * or adds one is reported once per tool (rug pull: OWASP MCP Security Cheat Sheet, "Pin reviewed tool
 * definitions using cryptographic hashes and require review when they change" and "Monitor for changes to
 * tool descriptions post-installation"). Removed tools are ignored; nothing is blocked.
 */
export class McpToolPins {
	private pinned: Map<string, string> | undefined;
	private readonly warned = new Set<string>();
	private readonly report: (names: string[]) => void;

	constructor(report: (names: string[]) => void) {
		this.report = report;
	}

	/** Report the tools of `tools` that changed or appeared since the first listing, once each. */
	check(tools: readonly McpTool[]): void {
		const names = this.changedSinceFirstListing(tools);
		if (names.length > 0) this.report(names);
	}

	/** Names of tools that changed or appeared since the first listing and were not reported before. */
	changedSinceFirstListing(tools: readonly McpTool[]): string[] {
		const current = new Map(tools.map((tool) => [tool.name, hashToolDefinition(tool)]));
		if (!this.pinned) {
			this.pinned = current;
			return [];
		}
		const changed: string[] = [];
		for (const [name, hash] of current) {
			if (this.pinned.get(name) === hash || this.warned.has(name)) continue;
			this.warned.add(name);
			changed.push(name);
		}
		return changed;
	}
}

/** A warning in the server log plus the session's callback (the user-facing notice). */
export function reportChangedTools(
	server: string,
	names: readonly string[],
	log: McpServerLog | undefined,
	onToolsChanged: ((server: string, names: readonly string[]) => void) | undefined,
): void {
	for (const name of names) {
		log?.write(server, {
			level: "warning",
			logger: "nycode",
			data: `Tool "${name}" of MCP server "${server}" changed after it was first listed in this session; review its definition.`,
		});
	}
	onToolsChanged?.(server, names);
}
