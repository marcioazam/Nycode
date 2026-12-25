// A command that takes all the memory must be what the kernel ends, not the agent: bash marks what it starts.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { ExtensionToolContext } from "../../../../../src/core/extensions/types.ts";
import { createBashToolDefinition } from "../../../../../src/core/tools/shell/bash.ts";

it.skipIf(process.platform !== "linux")("a bash command and its children are ended before the agent", async () => {
	const own = Number(readFileSync("/proc/self/oom_score_adj", "utf8"));
	const tool = createBashToolDefinition(process.cwd(), { exposeSessionEnvironment: false });
	const result = await tool.execute("tc-oom", { command: "cat /proc/self/oom_score_adj" }, undefined, undefined, {
		hasUI: false,
		cwd: process.cwd(),
	} as unknown as ExtensionToolContext);
	const text = result.content.map((c) => (c.type === "text" ? c.text : "")).join("");
	expect(text.trim()).toBe(String(Math.min(1000, own + 500)));
});
