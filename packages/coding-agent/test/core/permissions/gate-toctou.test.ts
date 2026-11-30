import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ExtensionContext } from "../../../src/core/extensions/types.ts";
import {
	bumpPermissionModeEpoch,
	isBypassOn,
	permissionModeEpoch,
	setBypassState,
} from "../../../src/core/permissions/bypass-state.ts";
import { type GateHost, gateToolCall } from "../../../src/core/permissions/gate.ts";

function makeHost(options: {
	hasUI: boolean;
	confirm: (title: string, message: string) => Promise<boolean>;
}): GateHost {
	return {
		runner: {
			createContext: () =>
				({
					cwd: process.cwd(),
					hasUI: options.hasUI,
					ui: {
						confirm: options.confirm,
					},
				}) as unknown as ExtensionContext,
		},
	};
}

describe("gateToolCall anti-TOCTOU modeEpoch and subagent safety", () => {
	const savedEnv: Record<string, string | undefined> = {};
	const envKeys = ["NYCODE_BYPASS_PERMISSIONS", "NYCODE_PERMISSION_MODE", "NYCODE_SUBAGENT", "NYCODE_OFFLINE"];

	beforeEach(() => {
		for (const key of envKeys) savedEnv[key] = process.env[key];
		setBypassState(false);
		delete process.env.NYCODE_PERMISSION_MODE;
		delete process.env.NYCODE_SUBAGENT;
		delete process.env.NYCODE_OFFLINE;
	});

	afterEach(() => {
		for (const key of envKeys) {
			if (savedEnv[key] === undefined) delete process.env[key];
			else process.env[key] = savedEnv[key];
		}
	});

	it("allows an ask-guarded command when mode and bypass stay unchanged during confirmation", async () => {
		const host = makeHost({
			hasUI: true,
			confirm: async () => true,
		});

		const result = await gateToolCall("bash", { command: "git push --force origin feature-branch" }, host);
		expect(result).toBeUndefined();
	});

	it("blocks when permissionModeEpoch advances while ctx.ui.confirm is pending", async () => {
		const before = permissionModeEpoch();
		const host = makeHost({
			hasUI: true,
			confirm: async () => {
				bumpPermissionModeEpoch();
				return true;
			},
		});

		const result = await gateToolCall("bash", { command: "git push --force origin feature-branch" }, host);
		expect(permissionModeEpoch()).toBeGreaterThan(before);
		expect(result).toEqual({
			block: true,
			reason: "Permission mode changed during confirmation; retry under the current mode.",
		});
	});

	it("blocks when bypass state toggles while ctx.ui.confirm is pending", async () => {
		expect(isBypassOn()).toBe(false);
		const host = makeHost({
			hasUI: true,
			confirm: async () => {
				setBypassState(true);
				return true;
			},
		});

		const result = await gateToolCall("bash", { command: "git push --force origin feature-branch" }, host);
		expect(result).toEqual({
			block: true,
			reason: "Permission mode changed during confirmation; retry under the current mode.",
		});
	});

	it("blocks when NYCODE_PERMISSION_MODE changes while ctx.ui.confirm is pending", async () => {
		const host = makeHost({
			hasUI: true,
			confirm: async () => {
				process.env.NYCODE_PERMISSION_MODE = "plan";
				return true;
			},
		});

		const result = await gateToolCall("bash", { command: "git push --force origin feature-branch" }, host);
		expect(result).toEqual({
			block: true,
			reason: "Permission mode changed during confirmation; retry under the current mode.",
		});
	});

	it("terminates when user declines confirmation in UI mode", async () => {
		const host = makeHost({
			hasUI: true,
			confirm: async () => false,
		});

		const result = await gateToolCall("bash", { command: "git push --force origin feature-branch" }, host);
		expect(result?.block).toBe(true);
		expect(result?.terminate).toBe(true);
	});

	it("blocks catastrophic destructive commands under NYCODE_SUBAGENT=1 even with bypass enabled", async () => {
		process.env.NYCODE_SUBAGENT = "1";
		setBypassState(true);
		const host = makeHost({
			hasUI: false,
			confirm: async () => true,
		});

		const result = await gateToolCall("bash", { command: "rm -rf /" }, host);
		expect(result?.block).toBe(true);
		expect(result?.reason).toContain("Bloqueado");
	});
});
