import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "../../../../src/extensions/antigravity-acp/config.ts";
import type { AntigravityRuntime } from "../../../../src/extensions/antigravity-acp/runtime/runtime.ts";
import { must } from "../../must.ts";

const setup = vi.hoisted(() => ({
	ensureAntigravityAcpReady: vi.fn(async (onProgress?: (message: string) => void) => onProgress?.("installed")),
	inspectRuntimeSetup: vi.fn(() => ({ installedVersion: "1.5.22", approvedVersion: "1.5.22", platform: "linux-x64" })),
}));
vi.mock("../../../../src/extensions/antigravity-acp/acp/setup/setup.ts", () => setup);

const { runSetupWizard } = await import("../../../../src/extensions/antigravity-acp/acp/setup/wizard.ts");

interface Notice {
	message: string;
	level: string;
}

function context(apiKey: string | undefined, choice: string | undefined) {
	const notices: Notice[] = [];
	const ctx = {
		ui: {
			notify: (message: string, level: string) => notices.push({ message, level }),
			select: vi.fn(async () => choice),
		},
		modelRegistry: { getApiKeyForProvider: vi.fn(async () => apiKey) },
	};
	return { ctx: ctx as unknown as Parameters<typeof runSetupWizard>[0], notices };
}

function fakeRuntime(discover: () => Promise<unknown[]>) {
	let mode = "default";
	const runtime = {
		setPermissionMode: vi.fn(async (next: string) => {
			mode = next;
		}),
		discoverModels: vi.fn(discover),
		snapshot: vi.fn(async () => ({ permissionMode: mode })),
	};
	return runtime as unknown as AntigravityRuntime & typeof runtime;
}

describe("runSetupWizard", () => {
	beforeEach(() => {
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", fs.mkdtempSync(path.join(os.tmpdir(), "agy-wizard-")));
	});

	it("stops after the runtime check when no credential is stored", async () => {
		const { ctx, notices } = context(undefined, undefined);
		const runtime = fakeRuntime(async () => []);
		await runSetupWizard(ctx, runtime);
		expect(setup.ensureAntigravityAcpReady).toHaveBeenCalled();
		expect(notices.at(-1)).toEqual({
			message: "Runtime 1.5.22 ready. Run /login antigravity-acp to sign in before validating it.",
			level: "warning",
		});
		expect(runtime.discoverModels).not.toHaveBeenCalled();
	});

	it("saves the chosen permission mode and reports the discovered models", async () => {
		const { ctx, notices } = context("key", "auto-edit — allow edits; ask for commands");
		const runtime = fakeRuntime(async () => [{}, {}, {}]);
		await runSetupWizard(ctx, runtime);
		expect(runtime.setPermissionMode).toHaveBeenCalledWith("auto_edit");
		expect(loadConfig().permissions).toBe("auto_edit");
		const summary = must(notices.at(-1), "summary notice");
		expect(summary.level).toBe("info");
		expect(summary.message).toContain("Models discovered: 3");
		expect(summary.message).toContain("Permission mode: auto-edit.");
	});

	it("keeps the mode when the selector is dismissed and reports a failed probe", async () => {
		const { ctx, notices } = context("key", undefined);
		const runtime = fakeRuntime(async () => {
			throw new Error("API key not valid");
		});
		await runSetupWizard(ctx, runtime);
		expect(runtime.setPermissionMode).not.toHaveBeenCalled();
		expect(notices.at(-1)).toEqual({
			message: "Antigravity authentication probe failed: API key not valid",
			level: "error",
		});
	});
});
