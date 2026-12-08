import type { TUI } from "@nycode/tui";
import { Type } from "typebox";
import { beforeAll, describe, expect, test } from "vitest";
import type { ToolDefinition } from "../../../../../src/core/extensions/types.ts";
import { ToolExecutionComponent } from "../../../../../src/modes/interactive/components/tool-output/tool-execution.ts";
import { initTheme } from "../../../../../src/modes/interactive/theme/theme.ts";
import { stripAnsi } from "../../../../../src/text/ansi.ts";

function createBaseToolDefinition(name = "custom_tool"): ToolDefinition {
	return {
		name,
		label: name,
		description: "custom tool",
		parameters: Type.Any(),
		execute: async () => ({
			content: [{ type: "text", text: "ok" }],
			details: {},
		}),
	};
}

function createFakeTui(): TUI {
	return {
		requestRender: () => {},
	} as unknown as TUI;
}

describe("ToolExecutionComponent generic fallbacks", () => {
	beforeAll(() => {
		initTheme("dark");
	});

	test("shows arguments in the fallback call header", () => {
		const longValue = "x".repeat(200);
		const component = new ToolExecutionComponent(
			"custom_tool",
			"tool-args",
			{ query: "nycode", long: longValue, text: "line one\nline two" },
			{},
			createBaseToolDefinition(),
			createFakeTui(),
			process.cwd(),
		);

		const collapsed = stripAnsi(component.render(300).join("\n"));
		expect(collapsed).toContain('custom_tool query="nycode" long="xxx');
		expect(collapsed).toContain("...");
		expect(collapsed).not.toContain(longValue);

		component.setExpanded(true);
		const expanded = stripAnsi(component.render(300).join("\n"));
		expect(expanded).toContain("  query: nycode");
		expect(expanded).toContain(longValue);
		const expandedLines = expanded.split("\n").map((line) => line.trimEnd());
		const textLine = expandedLines.findIndex((line) => line.endsWith("  text: line one"));
		expect(textLine).toBeGreaterThan(-1);
		expect(expandedLines[textLine + 1]).toMatch(/^\s+ {4}line two$/);
	});

	// A restored session can name a tool that is not registered now; the fallback header must treat the name as data.
	test("drops terminal sequences from an unknown tool name in the generic fallback", () => {
		const component = new ToolExecutionComponent(
			"tool\x1b]52;c;ZXZpbA==\x07\x1b[2Jname",
			"tool-untrusted-name",
			{},
			{},
			undefined,
			createFakeTui(),
			process.cwd(),
		);

		const raw = component.render(120).join("\n");
		expect(raw).not.toContain("\x1b]52");
		expect(raw).not.toContain("\x1b[2J");
		expect(stripAnsi(raw)).toContain("tool");
		expect(stripAnsi(raw)).toContain("name");
	});

	test("limits a collapsed fallback result to ten visual lines when one logical line wraps", () => {
		const component = new ToolExecutionComponent(
			"custom_tool",
			"tool-long-line",
			{},
			{},
			createBaseToolDefinition(),
			createFakeTui(),
			process.cwd(),
		);
		component.updateResult(
			{ content: [{ type: "text", text: "x".repeat(2_000) }], details: {}, isError: false },
			false,
		);

		const rendered = stripAnsi(component.render(80).join("\n"));
		const outputRows = rendered.split("\n").filter((line) => /^x+$/.test(line.trim()));
		expect(outputRows.length).toBeLessThanOrEqual(10);
		expect(rendered).toContain("more lines");
	});

	test("collapses fallback results until expanded", () => {
		const toolDefinition: ToolDefinition = {
			...createBaseToolDefinition(),
		};

		const component = new ToolExecutionComponent(
			"custom_tool",
			"tool-6",
			{ foo: "bar" },
			{},
			toolDefinition,
			createFakeTui(),
			process.cwd(),
		);
		const output = Array.from({ length: 15 }, (_, index) => `line-${index + 1}`).join("\n");
		component.updateResult({ content: [{ type: "text", text: output }], details: {}, isError: false }, false);

		const collapsed = stripAnsi(component.render(120).join("\n"));
		expect(collapsed).toContain("custom_tool");
		expect(collapsed).toContain("line-10");
		expect(collapsed).not.toContain("line-11");
		expect(collapsed).toContain("5 more lines");
		expect(collapsed).toContain("to expand");

		component.setExpanded(true);
		const expanded = stripAnsi(component.render(120).join("\n"));
		expect(expanded).toContain("line-15");
		expect(expanded).not.toContain("more lines");
	});
});
