// H-N9: a command run by the real bash tool is told the container's CPU limit (a quota of 1 CPU on a 24-CPU machine).
import type * as Os from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExtensionToolContext } from "../../../../../src/core/extensions/types.ts";
import { createBashToolDefinition } from "../../../../../src/core/tools/shell/bash.ts";

vi.mock("node:os", async (importOriginal) => {
	const actual = await importOriginal<typeof Os>();
	return {
		...actual,
		availableParallelism: () => 1,
		cpus: () => Array.from({ length: 24 }, () => ({}) as Os.CpuInfo),
	};
});

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("bash CPU limit", () => {
	it.skipIf(process.platform === "win32")("passes OMP_NUM_THREADS and OMP_THREAD_LIMIT to the command", async () => {
		vi.stubEnv("OMP_NUM_THREADS", undefined);
		vi.stubEnv("OMP_THREAD_LIMIT", undefined);
		const tool = createBashToolDefinition(process.cwd(), { exposeSessionEnvironment: false });
		const result = await tool.execute(
			"tc-cpu",
			{ command: 'echo "$OMP_NUM_THREADS $OMP_THREAD_LIMIT"' },
			undefined,
			undefined,
			{ hasUI: false, cwd: process.cwd() } as unknown as ExtensionToolContext,
		);
		const text = result.content.map((c) => (c.type === "text" ? c.text : "")).join("");
		expect(text).toContain("1 1");
	});
});
