// Regression test for S02G3R1-002: exact Claude MCP tool names (including dashed, dotted,
// slashed, overlong hashed, and collision-suffixed names) must translate to Nycode's sanitized
// registered name rather than being treated as server prefixes.
import { afterEach, describe, expect, it } from "vitest";
import { agentInvocationArgs, setKnownMcpAliases } from "../../../../../src/extensions/subagent/core/child.ts";
import {
	type AgentConfig,
	expandMcpDenyPatterns,
	expandMcpToolPatterns,
} from "../../../../../src/extensions/subagent/registry/agents.ts";

describe("expandMcpToolPatterns exact Claude MCP tool names (S02G3R1-002)", () => {
	afterEach(() => {
		setKnownMcpAliases([]);
	});

	it("translates exact dashed, dotted, slashed, overlong hashed, and collision-suffixed names", () => {
		const longClaude = "mcp__my-server__very_long_tool_name_that_exceeds_sixty_four_characters_total";
		const longNycode = "mcp__my_server__very_long_tool_name_that_exceeds_sixty__a1b2c3d4";
		const aliases = [
			{ claude: "mcp__my-server__delete-item", nycode: "mcp__my_server__delete_item" },
			{ claude: "mcp__my-server__delete_item", nycode: "mcp__my_server__delete_item_deadbeef" },
			{ claude: "mcp__my-server__list-items", nycode: "mcp__my_server__list_items" },
			{ claude: "mcp__api.v1__users/create", nycode: "mcp__api_v1__users_create" },
			{ claude: longClaude, nycode: longNycode },
		];

		expect(expandMcpToolPatterns(["mcp__my-server__delete-item"], aliases)).toEqual(["mcp__my_server__delete_item"]);
		expect(expandMcpToolPatterns(["mcp__my-server__delete_item"], aliases)).toEqual([
			"mcp__my_server__delete_item_deadbeef",
		]);
		expect(expandMcpToolPatterns(["mcp__api.v1__users/create"], aliases)).toEqual(["mcp__api_v1__users_create"]);
		expect(expandMcpToolPatterns([longClaude], aliases)).toEqual([longNycode]);
	});

	it("preserves server-wide, server-glob, and all-server patterns without treating exact tools as prefixes", () => {
		const aliases = [
			{ claude: "mcp__my-server__foo", nycode: "mcp__my_server__foo" },
			{ claude: "mcp__my-server__foo__bar", nycode: "mcp__my_server__foo__bar" },
			{ claude: "mcp__other__read", nycode: "mcp__other__read" },
		];

		expect(expandMcpToolPatterns(["mcp__my-server__foo"], aliases)).toEqual(["mcp__my_server__foo"]);
		expect(expandMcpToolPatterns(["mcp__my-server"], aliases)).toEqual([
			"mcp__my_server__foo",
			"mcp__my_server__foo__bar",
		]);
		expect(expandMcpToolPatterns(["mcp__my-server__*"], aliases)).toEqual([
			"mcp__my_server__foo",
			"mcp__my_server__foo__bar",
		]);
		expect(expandMcpToolPatterns(["mcp__*"], aliases)).toEqual([
			"mcp__my_server__foo",
			"mcp__my_server__foo__bar",
			"mcp__other__read",
		]);
	});

	it("passes exact disallowed Claude MCP tool names in sanitized form to child --exclude-tools", () => {
		setKnownMcpAliases([
			{ claude: "mcp__my-server__delete-item", nycode: "mcp__my_server__delete_item" },
			{ claude: "mcp__my-server__list-items", nycode: "mcp__my_server__list_items" },
		]);

		const agent: AgentConfig = {
			name: "guarded",
			description: "Agent denying one dashed MCP tool",
			disallowedTools: ["mcp__my-server__delete-item"],
			systemPrompt: "Be safe.",
			source: "user",
			filePath: "guarded.md",
		};

		const args = agentInvocationArgs(agent);
		const idx = args.indexOf("--exclude-tools");
		expect(idx).toBeGreaterThanOrEqual(0);
		expect(args[idx + 1]).toBe("mcp__my_server__delete_item");
	});

	// Deny side fails closed: a server the parent has not connected yet is absent from the roster, but the child may connect it.
	it("keeps raw wildcard and server-wide deny entries next to the expanded aliases for servers not yet known", () => {
		setKnownMcpAliases([{ claude: "mcp__a__read", nycode: "mcp__a__read" }]);
		const excluded = (disallowedTools: string[]): string[] => {
			const agent: AgentConfig = {
				name: "guarded",
				description: "Agent denying MCP tools",
				disallowedTools,
				systemPrompt: "Be safe.",
				source: "user",
				filePath: "guarded.md",
			};
			const args = agentInvocationArgs(agent);
			return (args[args.indexOf("--exclude-tools") + 1] ?? "").split(",");
		};

		expect(excluded(["mcp__*"])).toEqual(expect.arrayContaining(["mcp__a__read", "mcp__*"]));
		expect(excluded(["mcp__b__*"])).toContain("mcp__b__*");
		expect(excluded(["mcp__b"])).toContain("mcp__b");
		expect(excluded(["mcp__my-b__*"])).toContain("mcp__my_b__*");
		// An exact tool deny never becomes a prefix.
		expect(excluded(["mcp__b__tool"])).toEqual(["mcp__b__tool"]);
	});
});

describe("expandMcpDenyPatterns MCP resource tools", () => {
	const resourceTools = ["list_mcp_resources", "list_mcp_resource_templates", "read_mcp_resource"];

	it("denies the resource tools whenever mcp__* is denied", () => {
		expect(expandMcpDenyPatterns(["mcp__*"], [])).toEqual(expect.arrayContaining(resourceTools));
	});

	it("does not deny them for a single server or without mcp__*", () => {
		for (const entries of [["mcp__linear__*"], ["mcp__linear"], ["bash"]]) {
			for (const name of resourceTools) expect(expandMcpDenyPatterns(entries, [])).not.toContain(name);
		}
	});
});
