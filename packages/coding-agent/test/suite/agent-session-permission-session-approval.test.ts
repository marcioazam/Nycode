// K03 at the AgentSession level: the session owns its "Permitir nesta sessão" approvals (per session, cleared on dispose).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BeforeToolCallContext } from "@nycode/agent-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPermissionPolicyCache } from "../../src/core/permissions/policy.ts";
import { createHarness, createTestUiContext, type Harness } from "./harness.ts";

const { initialAgentDir, initialBypass } = vi.hoisted(() => ({
	initialAgentDir: process.env.NYCODE_CODING_AGENT_DIR,
	initialBypass: process.env.NYCODE_BYPASS_PERMISSIONS,
}));

const SESSION = "Permitir nesta sessão";
let agentDir: string;

beforeEach(() => {
	agentDir = mkdtempSync(join(tmpdir(), "session-approval-agent-"));
	mkdirSync(agentDir, { recursive: true });
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
	delete process.env.NYCODE_BYPASS_PERMISSIONS;
	delete process.env.NYCODE_PERMISSION_MODE;
	writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ permissions: { engine: "native" } }));
	clearPermissionPolicyCache();
});

describe("AgentSession permission session approvals", () => {
	const harnesses: Harness[] = [];

	afterEach(() => {
		while (harnesses.length > 0) harnesses.pop()?.cleanup();
		rmSync(agentDir, { recursive: true });
		clearPermissionPolicyCache();
		if (initialAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
		else process.env.NYCODE_CODING_AGENT_DIR = initialAgentDir;
		if (initialBypass === undefined) delete process.env.NYCODE_BYPASS_PERMISSIONS;
		else process.env.NYCODE_BYPASS_PERMISSIONS = initialBypass;
	});

	async function sessionWithPrompt(answer: string): Promise<{ harness: Harness; select: ReturnType<typeof vi.fn> }> {
		const harness = await createHarness({ initialActiveToolNames: [] });
		harnesses.push(harness);
		const select = vi.fn(async () => answer);
		await harness.session.bindExtensions({ uiContext: createTestUiContext({ select }) });
		return { harness, select };
	}

	const call = (harness: Harness, command: string) =>
		harness.session.agent.beforeToolCall?.({
			toolCall: { type: "toolCall", id: "t1", name: "bash", arguments: { command } },
			args: { command },
		} as unknown as BeforeToolCallContext);

	it("remembers the choice for the identical call in this session, and still asks for a different command", async () => {
		const { harness, select } = await sessionWithPrompt(SESSION);
		expect(await call(harness, "sudo ls")).toBeUndefined();
		expect(select).toHaveBeenCalledTimes(1);

		expect(await call(harness, "sudo ls")).toBeUndefined();
		expect(select).toHaveBeenCalledTimes(1);

		await call(harness, "sudo ls -l");
		expect(select).toHaveBeenCalledTimes(2);
	});

	it("does not share the approval with another session", async () => {
		const a = await sessionWithPrompt(SESSION);
		const b = await sessionWithPrompt("Negar");
		expect(await call(a.harness, "sudo ls")).toBeUndefined();

		expect(await call(b.harness, "sudo ls")).toMatchObject({ block: true });
		expect(b.select).toHaveBeenCalledTimes(1);
	});

	// The approval set is private and the runner is invalidated by dispose, so the observable contract is that a
	// disposed session never lets the remembered call through again.
	it("does not let the remembered call through after the session is disposed", async () => {
		const { harness, select } = await sessionWithPrompt(SESSION);
		expect(await call(harness, "sudo ls")).toBeUndefined();

		harness.session.dispose();
		expect(await call(harness, "sudo ls")).toMatchObject({ block: true });
		expect(select).toHaveBeenCalledTimes(1);
	});
});
