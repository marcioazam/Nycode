import type { Tool } from "@nycode/ai";

import { PERMISSION_TOOL_NAME } from "../constants.ts";
import { projectToolSchema } from "./schema.ts";

// Kept apart from bridge.ts so the runtime can fingerprint tools without loading the MCP SDK (a measured startup cost).

export interface BridgeTool {
	mcpName: string;
	piName: string;
	description: string;
	inputSchema: Record<string, unknown>;
	originalSchema: Tool["parameters"];
}

export interface ToolOmission {
	name: string;
	reason: string;
}

export function piToolFingerprint(tools: readonly Tool[]): string {
	const omissions: ToolOmission[] = [];
	const projected = projectTools(tools, omissions);
	return projectionFingerprint(projected, omissions);
}

export function projectionFingerprint(tools: BridgeTool[], omissions: ToolOmission[]): string {
	return JSON.stringify([tools.map((tool) => [tool.mcpName, tool.description, tool.inputSchema]), omissions]);
}

export function planToolProjection(tools: readonly Tool[]): ToolOmission[] {
	const omissions: ToolOmission[] = [];
	projectTools(tools, omissions);
	return omissions;
}

export function projectTools(tools: readonly Tool[], omissions: ToolOmission[]): BridgeTool[] {
	const output: BridgeTool[] = [];
	const names = new Set<string>();
	for (const tool of tools) {
		if (tool.name === PERMISSION_TOOL_NAME) continue;
		const mcpName = `pi_${tool.name}`.replace(/[^a-zA-Z0-9_-]/gu, "_").slice(0, 64);
		if (!mcpName || names.has(mcpName)) {
			omissions.push({ name: tool.name, reason: "duplicate or invalid projected name" });
			continue;
		}
		const projected = projectToolSchema(tool.parameters);
		if (projected.kind === "omitted") {
			omissions.push({ name: tool.name, reason: `schema omitted (${projected.reason})` });
			continue;
		}
		const inputSchema = projected.schema;
		names.add(mcpName);
		output.push({
			mcpName,
			piName: tool.name,
			description: tool.description,
			inputSchema,
			originalSchema: tool.parameters,
		});
	}
	return output;
}
