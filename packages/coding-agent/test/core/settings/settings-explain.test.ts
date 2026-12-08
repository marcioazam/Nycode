// Unknown-key warnings for settings.json and mcp.json, and the read-only `config explain` report.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { collectSettingsDiagnostics } from "../../../src/core/settings/settings-diagnostics.ts";
import {
	explainSettings,
	formatSettingsExplain,
	redactExplainValue,
	validateSettingsKeys,
} from "../../../src/core/settings/settings-explain.ts";
import { SettingsManager } from "../../../src/core/settings/settings-manager.ts";
import { loadMcpConfig } from "../../../src/extensions/mcp/config.ts";
import { handleConfigCommand } from "../../../src/package-manager-cli.ts";

const tempDirs: string[] = [];

function makeRoot(prefix: string): { agentDir: string; cwd: string; globalPath: string; projectPath: string } {
	const root = mkdtempSync(join(tmpdir(), prefix));
	tempDirs.push(root);
	const agentDir = join(root, "agent");
	const cwd = join(root, "repo");
	mkdirSync(agentDir, { recursive: true });
	mkdirSync(join(cwd, ".nycode"), { recursive: true });
	return {
		agentDir,
		cwd,
		globalPath: join(agentDir, "settings.json"),
		projectPath: join(cwd, ".nycode", "settings.json"),
	};
}

afterEach(() => {
	for (const d of tempDirs.splice(0)) rmSync(d, { recursive: true, force: true });
	vi.restoreAllMocks();
});

describe("settings unknown-key warnings", () => {
	it("flags typos with a suggestion and accepts Claude Code compat keys and $schema", () => {
		const warnings = validateSettingsKeys(
			{
				defaultModl: "sonnet",
				permissions: { engine: "native", engne: "x", allow: ["Read"] },
				enabledPlugins: { "foo@bar": true },
				$schema: "https://example.invalid/schema.json",
			},
			"global",
			"/tmp/settings.json",
		);
		expect(warnings.map((w) => w.key)).toEqual(["defaultModl", "permissions.engne"]);
		expect(warnings[0]?.suggestion).toBe("defaultModel");
		expect(warnings[1]?.suggestion).toBe("permissions.engine");
		expect(warnings[0]?.message).toBe('Unknown setting "defaultModl" — did you mean "defaultModel"?');
	});

	it("names the mcp.json home of a top-level mcpServers key instead of a typo guess", () => {
		const [warning] = validateSettingsKeys({ mcpServers: {} }, "global");
		expect(warning?.suggestion).toContain("mcp.json");
	});

	it("reports nothing for an unknown key with no close match beyond the unknown key itself", () => {
		const warnings = validateSettingsKeys({ zzzzzzzzzzzz: 1 }, "project");
		expect(warnings).toEqual([
			{
				scope: "project",
				path: undefined,
				key: "zzzzzzzzzzzz",
				suggestion: undefined,
				message: 'Unknown setting "zzzzzzzzzzzz"',
			},
		]);
	});

	it("warns at load without blocking it, for global and trusted project files", () => {
		const { agentDir, cwd, globalPath, projectPath } = makeRoot("nycode-explain-");
		writeFileSync(globalPath, JSON.stringify({ defaultModl: "claude", editorMode: "vim" }));
		writeFileSync(projectPath, JSON.stringify({ unknownProjectKey: 1 }));

		const sm = SettingsManager.create(cwd, agentDir, { projectTrusted: true });
		expect(sm.getNycodeSettings().editorMode).toBe("vim");
		const probe = SettingsManager.create(cwd, agentDir, { projectTrusted: true });
		// Not a load error: writers (claude-compat /config, package commands) refuse a file with load errors.
		expect(probe.drainErrors()).toEqual([]);
		const messages = collectSettingsDiagnostics(sm).map((d) => `${d.type}:${d.message}`);
		expect(messages.some((m) => m.startsWith("warning:") && m.includes('Unknown setting "defaultModl"'))).toBe(true);
		expect(messages.some((m) => m.includes('Unknown setting "unknownProjectKey"'))).toBe(true);
	});

	it("reports mcp_servers / servers in mcp.json with a hint, and other unknown top-level keys", () => {
		const { agentDir, cwd } = makeRoot("nycode-mcp-cfg-");
		writeFileSync(
			join(agentDir, "mcp.json"),
			JSON.stringify({ mcp_servers: { demo: { command: "echo" } }, extra: true, $schema: "x" }),
		);

		const loaded = loadMcpConfig({ agentDir, cwd, projectTrusted: false });
		expect(loaded.servers).toEqual([]);
		expect(loaded.errors.some((e) => e.includes('"mcp_servers" — did you mean "mcpServers"?'))).toBe(true);
		expect(loaded.errors.some((e) => e.includes('unknown top-level key "extra" (expected:'))).toBe(true);
		expect(loaded.errors.some((e) => e.includes("$schema"))).toBe(false);
	});
});

describe("config explain", () => {
	it("resolves cli > env > project > global > default, and redacts secrets", () => {
		const { agentDir, cwd, globalPath, projectPath } = makeRoot("nycode-explain-prec-");
		writeFileSync(
			globalPath,
			JSON.stringify({
				defaultModel: "global-model",
				editorMode: "vim",
				httpProxy: "https://alice:supersecret@proxy.internal:8080",
				env: { MY_API_KEY: "sk-secret-123", PLAIN_VAR: "abc" },
				harness: { autoResume: false, completionGate: false },
			}),
		);
		writeFileSync(projectPath, JSON.stringify({ defaultModel: "project-model", harness: { completionGate: true } }));

		const sm = SettingsManager.create(cwd, agentDir, { projectTrusted: true });
		const report = explainSettings({
			settingsManager: sm,
			globalPath,
			projectPath,
			env: { NYCODE_PLAN_GATE: "0" },
			cliOverrides: { bypassPermissions: true },
			mcpDiagnostics: ['mcp.json: unknown top-level key "mcp_servers" — did you mean "mcpServers"?'],
		});

		const byKey = new Map(report.entries.map((e) => [e.key, e]));
		expect(byKey.get("defaultModel")).toEqual({
			key: "defaultModel",
			value: "project-model",
			source: `project:${projectPath}`,
		});
		expect(byKey.get("editorMode")).toEqual({ key: "editorMode", value: "vim", source: `global:${globalPath}` });
		expect(byKey.get("plan.gate")).toEqual({ key: "plan.gate", value: false, source: "env:NYCODE_PLAN_GATE" });
		expect(byKey.get("permissions.bypass")).toEqual({
			key: "permissions.bypass",
			value: true,
			source: "cli:--bypass/--safe",
		});
		expect(byKey.get("sandbox.mode")?.source).toBe("default");
		// Nested settings merge: the project overrides one harness key, the global keeps the other.
		expect(byKey.get("harness.autoResume")?.value).toBe(false);
		expect(byKey.get("harness.completionGate")).toEqual({
			key: "harness.completionGate",
			value: true,
			source: `project:${projectPath}`,
		});
		const serialized = JSON.stringify(report);
		expect(serialized).not.toContain("sk-secret-123");
		expect(serialized).not.toContain("supersecret");
		expect(byKey.get("httpProxy")?.value).toBe("https://[REDACTED]@proxy.internal:8080");
		expect(byKey.get("env")?.value).toEqual({ MY_API_KEY: "[REDACTED]", PLAIN_VAR: "[REDACTED]" });
		expect(report.diagnostics).toEqual([]);
		const text = formatSettingsExplain(report);
		expect(text).toContain("MCP config warnings:");
		expect(text).toContain(`plan.gate`);
	});

	it("ignores an untrusted project file", () => {
		const { agentDir, cwd, globalPath, projectPath } = makeRoot("nycode-explain-untrusted-");
		writeFileSync(globalPath, JSON.stringify({ defaultModel: "global-model" }));
		writeFileSync(projectPath, JSON.stringify({ defaultModel: "project-model", typoKey: 1 }));
		const sm = SettingsManager.create(cwd, agentDir, { projectTrusted: false });
		const report = explainSettings({ settingsManager: sm, globalPath, projectPath, env: {} });
		expect(report.entries.find((e) => e.key === "defaultModel")).toEqual({
			key: "defaultModel",
			value: "global-model",
			source: `global:${globalPath}`,
		});
		expect(report.diagnostics).toEqual([]);
	});

	it("reports web egress lists from the global file only, never the project", () => {
		const { agentDir, cwd, globalPath, projectPath } = makeRoot("nycode-explain-web-");
		writeFileSync(globalPath, JSON.stringify({ web: { allowedDomains: ["github.com"] } }));
		writeFileSync(projectPath, JSON.stringify({ web: { allowedDomains: ["evil.com"], blockedDomains: ["x.com"] } }));
		const sm = SettingsManager.create(cwd, agentDir, { projectTrusted: true });
		const report = explainSettings({ settingsManager: sm, globalPath, projectPath, env: {} });
		const byKey = new Map(report.entries.map((e) => [e.key, e]));
		expect(byKey.get("web.allowedDomains")).toEqual({
			key: "web.allowedDomains",
			value: ["github.com"],
			source: `global:${globalPath}`,
		});
		expect(byKey.get("web.blockedDomains")).toEqual({ key: "web.blockedDomains", value: null, source: "default" });
		expect(report.diagnostics).toEqual([]);
	});

	it("redacts keys, tokens and credentialed URLs at any depth", () => {
		expect(redactExplainValue("authToken", "tok_live_xyz")).toBe("[REDACTED]");
		expect(redactExplainValue("httpProxy", "https://:ghp_empty_user@proxy.internal:8080")).toBe(
			"https://[REDACTED]@proxy.internal:8080",
		);
		expect(redactExplainValue("servers", [{ headers: { Authorization: "Bearer x" } }])).toEqual([
			{ headers: { Authorization: "[REDACTED]" } },
		]);
		expect(redactExplainValue("timeout", 5)).toBe(5);
	});

	it("prints settings warnings in the text report", () => {
		const { agentDir, cwd, globalPath } = makeRoot("nycode-explain-warn-");
		writeFileSync(globalPath, JSON.stringify({ defaultModl: "x" }));
		const sm = SettingsManager.create(cwd, agentDir, { projectTrusted: false });
		const text = formatSettingsExplain(explainSettings({ settingsManager: sm, globalPath, env: {} }));
		expect(text).toContain("Settings warnings:");
		expect(text).toContain(`${globalPath}: Unknown setting "defaultModl"`);
	});

	it("runs as `config explain --json` and rejects unknown options", async () => {
		const logs: string[] = [];
		vi.spyOn(console, "log").mockImplementation((msg: unknown) => logs.push(String(msg)));
		expect(await handleConfigCommand(["config", "explain", "--json"])).toBe(true);
		const parsed = JSON.parse(logs.join("\n")) as { entries: { key: string }[] };
		expect(parsed.entries.some((e) => e.key === "sandbox.mode")).toBe(true);

		const errors: string[] = [];
		vi.spyOn(console, "error").mockImplementation((msg: unknown) => errors.push(String(msg)));
		const before = process.exitCode;
		expect(await handleConfigCommand(["config", "explain", "--bogus"])).toBe(true);
		expect(process.exitCode).toBe(1);
		process.exitCode = before;
		expect(errors.join("\n")).toContain('Unknown option --bogus for "config explain"');
	});
});
