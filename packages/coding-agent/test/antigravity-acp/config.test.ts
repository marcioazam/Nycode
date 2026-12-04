import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	isPermissionMode,
	isRuntimeUpdateMode,
	isToolActivityMode,
	loadConfig,
	permissionModeLabel,
	resolveConfigPath,
	resolveConfigRoot,
	resolveUtilityCwd,
	savePermissionMode,
	saveRuntimeUpdateMode,
	saveToolActivityMode,
} from "../../src/extensions/antigravity-acp/config.ts";

const directories: string[] = [];

function tempDir(prefix: string): string {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
	directories.push(directory);
	return directory;
}

afterEach(() => {
	for (const directory of directories.splice(0)) fs.rmSync(directory, { recursive: true, force: true });
});

const DEFAULTS = { permissions: "default", runtimeUpdates: "manual", toolActivity: "compact", nativeWorkflows: false };

describe("permission configuration", () => {
	it("defaults to default/manual and persists explicit modes", () => {
		const file = path.join(tempDir("antigravity-acp-config-"), "nested", "config.json");
		expect(loadConfig(file)).toEqual(DEFAULTS);
		saveRuntimeUpdateMode("notify", file);
		savePermissionMode("auto_edit", file);
		saveToolActivityMode("off", file);
		expect(loadConfig(file)).toEqual({
			permissions: "auto_edit",
			runtimeUpdates: "notify",
			toolActivity: "off",
			nativeWorkflows: false,
		});
		if (process.platform !== "win32") expect(fs.statSync(file).mode & 0o777).toBe(0o600);
	});

	it("defaults agy to yolo only under bypass, and a saved mode still wins", () => {
		const file = path.join(tempDir("antigravity-acp-bypass-"), "config.json");
		vi.stubEnv("NYCODE_BYPASS_PERMISSIONS", "1");
		expect(loadConfig(file).permissions).toBe("yolo");
		savePermissionMode("default", file);
		expect(loadConfig(file).permissions).toBe("default");
		vi.stubEnv("NYCODE_BYPASS_PERMISSIONS", "0");
		fs.writeFileSync(file, "{}");
		expect(loadConfig(file).permissions).toBe("default");
	});

	it("falls back to the defaults for malformed JSON and unknown values", () => {
		const file = path.join(tempDir("antigravity-acp-bad-"), "config.json");
		fs.writeFileSync(file, "{not json");
		expect(loadConfig(file)).toEqual(DEFAULTS);
		fs.writeFileSync(file, JSON.stringify({ permissions: "root", runtimeUpdates: "sometimes", toolActivity: 3 }));
		expect(loadConfig(file)).toEqual(DEFAULTS);
	});

	it("requires an explicit native workflow opt-in and preserves it when saving other settings", () => {
		const file = path.join(tempDir("antigravity-acp-workflows-"), "config.json");
		for (const value of [undefined, false, "true", 1, null]) {
			fs.writeFileSync(file, JSON.stringify({ nativeWorkflows: value }));
			expect(loadConfig(file).nativeWorkflows).toBe(false);
		}
		fs.writeFileSync(file, JSON.stringify({ nativeWorkflows: true }));
		savePermissionMode("default", file);
		saveRuntimeUpdateMode("manual", file);
		saveToolActivityMode("off", file);
		expect(loadConfig(file).nativeWorkflows).toBe(true);
	});

	it("validates and persists toolActivity modes while defaulting invalid values to compact", () => {
		const file = path.join(tempDir("antigravity-acp-tool-activity-"), "config.json");

		expect(isToolActivityMode("off")).toBe(true);
		expect(isToolActivityMode("compact")).toBe(true);
		expect(isToolActivityMode("full")).toBe(true);
		expect(isToolActivityMode("verbose")).toBe(false);

		fs.writeFileSync(file, JSON.stringify({ permissions: "yolo", runtimeUpdates: "notify", toolActivity: "bogus" }));
		expect(loadConfig(file).toolActivity).toBe("compact");

		saveToolActivityMode("full", file);
		expect(loadConfig(file).toolActivity).toBe("full");
		saveToolActivityMode("compact", file);
		expect(loadConfig(file).toolActivity).toBe("compact");
	});

	it("resolves the profile under the Nycode agent directory", () => {
		const agentDir = tempDir("antigravity-acp-agent-");
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", agentDir);
		expect(resolveConfigRoot()).toBe(path.join(agentDir, "antigravity-acp-provider"));
		expect(resolveConfigPath()).toBe(path.join(agentDir, "antigravity-acp-provider", "config.json"));
		expect(loadConfig()).toEqual(DEFAULTS);
		savePermissionMode("default");
		expect(loadConfig().permissions).toBe("default");
		expect(fs.existsSync(resolveConfigPath())).toBe(true);
	});

	it("expands a tilde agent directory against the home directory", () => {
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", "~/test-agent-dir");
		expect(resolveConfigRoot()).toBe(path.join(os.homedir(), "test-agent-dir", "antigravity-acp-provider"));
	});

	it("does not migrate a legacy Pi or Gemini profile", () => {
		const home = tempDir("antigravity-acp-home-");
		const legacy = path.join(home, ".pi", "agent", "antigravity-acp-provider");
		fs.mkdirSync(legacy, { recursive: true });
		fs.writeFileSync(path.join(legacy, "config.json"), JSON.stringify({ permissions: "auto_edit" }));
		vi.spyOn(os, "homedir").mockReturnValue(home);
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", path.join(home, "agent"));
		expect(loadConfig()).toEqual(DEFAULTS);
		expect(fs.existsSync(resolveConfigPath())).toBe(false);
		vi.restoreAllMocks();
	});

	it("creates a private utility cwd inside the profile", () => {
		const agentDir = tempDir("antigravity-acp-util-");
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", agentDir);
		const cwd = resolveUtilityCwd();
		expect(cwd).toBe(path.join(agentDir, "antigravity-acp-provider", "utility-cwd"));
		expect(fs.statSync(cwd).isDirectory()).toBe(true);
		if (process.platform !== "win32") expect(fs.statSync(cwd).mode & 0o777).toBe(0o700);
	});

	it("validates mode guards and labels", () => {
		expect(["default", "auto_edit", "yolo"].every(isPermissionMode)).toBe(true);
		expect(isPermissionMode("root")).toBe(false);
		expect(["automatic", "notify", "manual"].every(isRuntimeUpdateMode)).toBe(true);
		expect(isRuntimeUpdateMode("auto")).toBe(false);
		expect(permissionModeLabel("auto_edit")).toBe("auto-edit");
		expect(permissionModeLabel("yolo")).toBe("yolo");
	});
});
