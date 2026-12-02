import { readFileSync } from "node:fs";
import type { AgentTool } from "@nycode/agent-core";
import { fauxAssistantMessage, fauxToolCall } from "@nycode/ai";
import { Type } from "typebox";
import { afterEach, describe, expect, it } from "vitest";
import { capToolResultContent } from "../src/utils/tool-result-cap.ts";
import { createHarness, getToolResult, type Harness } from "./suite/harness.ts";

function textTool(name: string, text: string): AgentTool {
	return {
		name,
		label: name,
		description: name,
		parameters: Type.Object({}),
		execute: async () => ({ content: [{ type: "text", text }], details: {} }),
	};
}

describe("central cap for non-built-in tool results (K13 item 2)", () => {
	const harnesses: Harness[] = [];

	afterEach(() => {
		while (harnesses.length > 0) harnesses.pop()?.cleanup();
	});

	async function run(name: string, text: string): Promise<string> {
		const harness = await createHarness({ tools: [textTool(name, text)] });
		harnesses.push(harness);
		harness.setResponses([
			fauxAssistantMessage([fauxToolCall(name, {})], { stopReason: "toolUse" }),
			fauxAssistantMessage("ok"),
		]);
		await harness.session.prompt("go");
		const content = getToolResult(harness, name).content;
		expect(content).toHaveLength(1);
		const block = content[0];
		if (block.type !== "text") throw new Error("expected text");
		return block.text;
	}

	it("replaces a 1 MB extension result by head + tail + saved path", async () => {
		const full = `${"a".repeat(500_000)}${"b".repeat(500_000)}`;
		const seen = await run("ext_big", full);
		const path = /full output saved to ([^\]]+)\]/.exec(seen)?.[1];
		expect(path).toBeTruthy();
		expect(seen.startsWith("a".repeat(20_000))).toBe(true);
		expect(seen.endsWith("b".repeat(20_000))).toBe(true);
		expect(seen).toContain(`\n\n[... ${full.length - 40_000} characters omitted; full output saved to ${path}]\n\n`);
		expect(seen.length).toBeLessThan(41_000);
		expect(readFileSync(path as string, "utf8")).toBe(full);
	});

	it("leaves a 49,999-char extension result unchanged", async () => {
		const text = "x".repeat(49_999);
		expect(await run("ext_small", text)).toBe(text);
	});

	it("never changes a built-in tool result over 50k chars", async () => {
		const content = [{ type: "text" as const, text: "y".repeat(120_000) }];
		expect(await capToolResultContent("read", content)).toBe(content);
	});

	it("leaves results that already carry a truncation marker and images alone", async () => {
		const marked = [{ type: "text" as const, text: `${"z".repeat(60_000)}\n[truncated 5 chars]` }];
		expect(await capToolResultContent("ext", marked)).toBe(marked);
		const image = [{ type: "image" as const, data: "AAAA", mimeType: "image/png" }];
		expect(await capToolResultContent("ext", image)).toBe(image);
	});
});
