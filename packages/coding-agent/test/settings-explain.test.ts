import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { collectSettingsDiagnostics } from "../src/core/settings-diagnostics.ts";
import {
	explainSettings,
	formatSettingsExplain,
	redactExplainValue,
	validateSettingsKeys,
} from "../src/core/settings-explain.ts";
import { SettingsManager } from "../src/core/settings-manager.ts";
import { loadMcpConfig } from "../src/extensions/mcp/config.ts";
import { handleConfigCommand } from "../src/package-manager-cli.ts";

describe("settings unknown-key diagnostics and config explain (A06)", () => {
	const tempDirs: string[] = [];

	afterEach(() => {
		for (const d of tempDirs.splice(0)) rmSync(d, { recursive: true, force: true });
		vi.restoreAllMocks();
	});

	it("warns on typos and unknown keys in settings.json without blocking load, while allowing Claude compat keys", () => {
		const warnings = validateSettingsKeys(
			{
				defaultModl: "sonnet",
				permissions: { engine: "native", sandbx: "read-only", allow: ["Read"] },
				enabledPlugins: { "foo@bar": true },
				$schema: "https://example.invalid/schema.json",
			},
			"global",
			"/tmp/settings.json",
		);
		expect(warnings.map((w) => w.key)).toEqual(["defaultModl", "permissions.sandbx"]);
		expect(warnings[0]?.suggestion).toBe("defaultModel");
		expect(warnings[1]?.suggestion).toBe("permissions.sandbox");
	});

	it("surfaces unknown settings key warnings via SettingsManager.drainErrors() and collectSettingsDiagnostics()", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-explain-"));
		tempDirs.push(root);
		const agentDir = join(root, "agent");
		const cwd = join(root, "repo");
		mkdirSync(agentDir, { recursive: true });
		mkdirSync(join(cwd, ".nycode"), { recursive: true });
		writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ defaultModl: "claude", editorMode: "vim" }));
		writeFileSync(join(cwd, ".nycode", "settings.json"), JSON.stringify({ unknownProjectKey: 1 }));

		const sm = SettingsManager.create(cwd, agentDir, { projectTrusted: true });
		expect(sm.getNycodeSettings().editorMode).toBe("vim");
		const diags = collectSettingsDiagnostics(sm);
		expect(diags.some((d) => d.type === "warning" && d.message.includes('Unknown setting "defaultModl"'))).toBe(true);
		expect(diags.some((d) => d.type === "warning" && d.message.includes('Unknown setting "unknownProjectKey"'))).toBe(
			true,
		);
	});

	it("reports actionable hint when mcp.json uses mcp_servers or servers instead of mcpServers", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-mcp-cfg-"));
		tempDirs.push(root);
		const agentDir = join(root, "agent");
		const cwd = join(root, "repo");
		mkdirSync(agentDir, { recursive: true });
		mkdirSync(cwd, { recursive: true });
		writeFileSync(join(agentDir, "mcp.json"), JSON.stringify({ mcp_servers: { demo: { command: "echo" } } }));

		const loaded = loadMcpConfig({ agentDir, cwd, projectTrusted: false });
		expect(loaded.servers).toEqual([]);
		expect(loaded.errors.some((e) => e.includes('did you mean "mcpServers"'))).toBe(true);
	});

	it("explains multi-layer precedence and redacts secrets in env, keys, headers and credentialed URLs", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-explain-prec-"));
		tempDirs.push(root);
		const agentDir = join(root, "agent");
		const cwd = join(root, "repo");
		mkdirSync(agentDir, { recursive: true });
		mkdirSync(join(cwd, ".nycode"), { recursive: true });
		const globalPath = join(agentDir, "settings.json");
		const projectPath = join(cwd, ".nycode", "settings.json");
		writeFileSync(
			globalPath,
			JSON.stringify({
				defaultModel: "global-model",
				editorMode: "vim",
				httpProxy: "https://alice:supersecret@proxy.internal:8080",
				env: { MY_API_KEY: "sk-secret-123", PLAIN_VAR: "abc" },
				permissions: { sandbox: "read-only" },
			}),
		);
		writeFileSync(
			projectPath,
			JSON.stringify({
				defaultModel: "project-model",
				permissions: { sandbox: "off" },
			}),
		);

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
		expect(byKey.get("editorMode")).toEqual({
			key: "editorMode",
			value: "vim",
			source: `global:${globalPath}`,
		});
		expect(byKey.get("plan.gate")).toEqual({
			key: "plan.gate",
			value: false,
			source: "env:NYCODE_PLAN_GATE",
		});
		expect(byKey.get("permissions.bypass")).toEqual({
			key: "permissions.bypass",
			value: true,
			source: "cli:--bypass/--safe",
		});
		// permissions.sandbox is global-only: project override to "off" must not take effect.
		expect(byKey.get("permissions.sandbox")).toEqual({
			key: "permissions.sandbox",
			value: "read-only",
			source: `global:${globalPath}`,
		});
		// Secrets redacted in output.
		const serialized = JSON.stringify(report);
		expect(serialized).not.toContain("sk-secret-123");
		expect(serialized).not.toContain("supersecret");
		expect(byKey.get("httpProxy")?.value).toBe("https://[REDACTED]@proxy.internal:8080");
		expect(byKey.get("env")?.value).toEqual({ MY_API_KEY: "[REDACTED]", PLAIN_VAR: "[REDACTED]" });
		expect(redactExplainValue("authToken", "tok_live_xyz")).toBe("[REDACTED]");
		expect(redactExplainValue("httpProxy", "https://:ghp_empty_user@proxy.internal:8080")).toBe(
			"https://[REDACTED]@proxy.internal:8080",
		);
		expect(formatSettingsExplain(report)).toContain("MCP config warnings:");
	});

	it("deep-merges nested settings, keeps web egress global-only, validates nested typos, and accepts Claude compat keys (H-6, H-7, M-2)", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-explain-deep-"));
		tempDirs.push(root);
		const agentDir = join(root, "agent");
		const cwd = join(root, "repo");
		mkdirSync(agentDir, { recursive: true });
		mkdirSync(join(cwd, ".nycode"), { recursive: true });
		const globalPath = join(agentDir, "settings.json");
		const projectPath = join(cwd, ".nycode", "settings.json");
		writeFileSync(
			globalPath,
			JSON.stringify({
				autoMemoryEnabled: true,
				outputStyle: "concise",
				harness: { autoResume: false, completionGate: false },
				web: { allowedDomains: ["github.com"] },
			}),
		);
		writeFileSync(
			projectPath,
			JSON.stringify({
				harness: { completionGate: true },
				web: { allowedDomains: ["evil.com"] },
			}),
		);
		const sm = SettingsManager.create(cwd, agentDir, { projectTrusted: true });
		const report = explainSettings({ settingsManager: sm, globalPath, projectPath, env: {} });
		const byKey = new Map(report.entries.map((e) => [e.key, e]));
		expect(byKey.get("harness.autoResume")?.value).toBe(false);
		expect(byKey.get("harness.completionGate")?.value).toBe(true);
		// web.allowedDomains is global-only; project value must be ignored.
		expect(byKey.get("web.allowedDomains")).toEqual({
			key: "web.allowedDomains",
			value: ["github.com"],
			source: `global:${globalPath}`,
		});
		expect(report.diagnostics).toEqual([]);
	});

	it("handles `nycode config explain --json` read-only CLI command", async () => {
		const logs: string[] = [];
		vi.spyOn(console, "log").mockImplementation((msg: unknown) => logs.push(String(msg)));
		const handled = await handleConfigCommand(["config", "explain", "--json"]);
		expect(handled).toBe(true);
		const parsed = JSON.parse(logs.join("\n"));
		expect(Array.isArray(parsed.entries)).toBe(true);
		expect(parsed.entries.some((e: { key: string }) => e.key === "permissions.sandbox")).toBe(true);
	});
});
