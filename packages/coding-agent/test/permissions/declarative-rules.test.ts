// Achado 20: declarative permissions.{allow,ask,deny}, Tool(param:value), dontAsk,
// allowManagedPermissionRulesOnly, and working-directory write boundaries.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionContext } from "../../src/core/extensions/types.ts";
import { readRequest } from "../../src/core/lifecycle/request.ts";
import { setBypassState } from "../../src/core/permissions/bypass-state.ts";
import { type GateHost, gateToolCall } from "../../src/core/permissions/gate.ts";
import { clearPermissionPolicyCache, loadPermissionPolicy } from "../../src/core/permissions/policy.ts";
import { compilePermissionRules, evaluateDeclarativeRules } from "../../src/core/permissions/rules/evaluate.ts";
import { setAddDirReader } from "../../src/extensions/_shared/seams/add-dir-flag.ts";
import { setManagedSettingsPath } from "../../src/extensions/_shared/settings/managed-settings.ts";
import { permissionState, restartRequest } from "../../src/extensions/claude-compat/lifecycle/restart.ts";
import { nextMode } from "../../src/extensions/claude-compat/permissions/modes.ts";

let root: string;
let homeDir: string;
let agentDir: string;
let projectDir: string;
let extraDir: string;
let managedFile: string;
let savedEnv: Record<string, string | undefined>;

beforeEach(() => {
	savedEnv = {
		HOME: process.env.HOME,
		NYCODE_CODING_AGENT_DIR: process.env.NYCODE_CODING_AGENT_DIR,
		NYCODE_BYPASS_PERMISSIONS: process.env.NYCODE_BYPASS_PERMISSIONS,
		NYCODE_PERMISSION_MODE: process.env.NYCODE_PERMISSION_MODE,
	};
	root = mkdtempSync(join(tmpdir(), "nycode-decl-"));
	homeDir = join(root, "home");
	agentDir = join(homeDir, ".nycode", "agent");
	projectDir = join(root, "project");
	extraDir = join(root, "extra-work");
	managedFile = join(root, "managed-settings.json");

	mkdirSync(agentDir, { recursive: true });
	mkdirSync(join(projectDir, "src"), { recursive: true });
	mkdirSync(join(projectDir, "vendor"), { recursive: true });
	mkdirSync(extraDir, { recursive: true });
	writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ permissions: { engine: "native" } }));

	process.env.HOME = homeDir;
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
	delete process.env.NYCODE_PERMISSION_MODE;
	setBypassState(false);
	setManagedSettingsPath(managedFile);
	setAddDirReader(undefined);
	clearPermissionPolicyCache();
});

afterEach(() => {
	setManagedSettingsPath(undefined);
	setAddDirReader(undefined);
	clearPermissionPolicyCache();
	for (const [k, v] of Object.entries(savedEnv)) {
		if (v === undefined) delete process.env[k];
		else process.env[k] = v;
	}
	rmSync(root, { recursive: true, force: true });
});

function writeUserSettings(obj: Record<string, unknown>): void {
	writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ permissions: { engine: "native" }, ...obj }));
	clearPermissionPolicyCache();
}

function makeHost(
	opts: { hasUI?: boolean; confirm?: () => Promise<boolean>; trusted?: boolean; cwd?: string } = {},
): GateHost {
	const ctx = {
		cwd: opts.cwd ?? projectDir,
		hasUI: opts.hasUI ?? false,
		ui: { confirm: opts.confirm ?? (async () => false) },
		isProjectTrusted: () => opts.trusted ?? true,
	} as unknown as ExtensionContext;
	return { runner: { createContext: () => ctx } };
}

describe("Declarative rules precedence: deny > ask > allow", () => {
	it("enforces deny over more-specific allow, even with bypass enabled", async () => {
		writeUserSettings({
			permissions: {
				engine: "native",
				allow: ["Bash(git push *)"],
				deny: ["Bash(git *)"],
			},
		});
		setBypassState(true);
		const result = await gateToolCall("bash", { command: "git push origin feature" }, makeHost());
		expect(result).toEqual({ block: true, reason: expect.stringContaining("Bash(git *)") });
	});

	it("strips shell wrappers and checks substitutions on deny/ask rules", async () => {
		writeUserSettings({
			permissions: {
				engine: "native",
				deny: ["Bash(git push *)"],
			},
		});
		for (const command of [
			"sudo git push origin main",
			"env FOO=1 git push origin main",
			"timeout 10 git push origin main",
			"echo $(git push origin main)",
		]) {
			const result = await gateToolCall("bash", { command }, makeHost());
			expect(result?.block).toBe(true);
		}
	});

	it("never allows declarative allow to pierce native guard denies", async () => {
		writeUserSettings({
			permissions: {
				engine: "native",
				allow: ["Read(~/.ssh/*)", "Bash(rm -rf *)"],
			},
		});
		expect((await gateToolCall("read", { path: "~/.ssh/id_rsa" }, makeHost()))?.block).toBe(true);
		expect((await gateToolCall("bash", { command: "rm -rf /" }, makeHost()))?.block).toBe(true);
	});

	it("supports compound shell allow when every segment is covered", async () => {
		process.env.NYCODE_PERMISSION_MODE = "dontAsk";
		writeUserSettings({
			permissions: {
				engine: "native",
				allow: ["Bash(git status)", "Bash(npm test)"],
			},
		});
		expect(await gateToolCall("bash", { command: "git status && npm test" }, makeHost())).toBeUndefined();
		expect((await gateToolCall("bash", { command: "git status && npm run build" }, makeHost()))?.block).toBe(true);
		expect((await gateToolCall("bash", { command: "git status && $(whoami)" }, makeHost()))?.block).toBe(true);
	});
});

describe("Tool(param:value) syntax", () => {
	it("matches Tool(param:value) in deny and ask across Subagent, WebFetch, and MCP globs", async () => {
		writeUserSettings({
			permissions: {
				engine: "native",
				deny: [
					"Subagent(model:opus)",
					"WebFetch(url:*internal*)",
					"mcp__github__*(repo:prod/*)",
					"mcp__billing-api",
				],
			},
		});

		const host = makeHost();
		expect((await gateToolCall("subagent", { agent: "worker", model: "opus" }, host))?.block).toBe(true);
		expect((await gateToolCall("subagent", { tasks: [{ agent: "a", model: "opus" }] }, host))?.block).toBe(true);
		expect(await gateToolCall("subagent", { agent: "worker", model: "sonnet" }, host)).toBeUndefined();

		expect((await gateToolCall("web_fetch", { url: "https://internal.corp/secret" }, host))?.block).toBe(true);
		expect(await gateToolCall("web_fetch", { url: "https://public.example.com/docs" }, host)).toBeUndefined();

		expect((await gateToolCall("mcp__github__create_issue", { repo: "prod/api" }, host))?.block).toBe(true);
		expect(await gateToolCall("mcp__github__create_issue", { repo: "dev/api" }, host)).toBeUndefined();

		// Server-wide MCP rule with hyphen/underscore folding.
		expect((await gateToolCall("mcp__billing_api__charge", {}, host))?.block).toBe(true);
	});

	it("rejects Tool(param:value) in permissions.allow and rejects primary CONTENT_PARAMS fail-closed", () => {
		const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
		try {
			const compiled = compilePermissionRules({
				allow: ["Subagent(model:sonnet)", "WebFetch(domain:docs.example.com)"],
				deny: ["Bash(command:rm*)", "Read(file_path:*.env)"],
			});
			expect(compiled.diagnostics.length).toBeGreaterThanOrEqual(3);
			const anchors = { cwd: projectDir, projectRoot: projectDir, home: homeDir };

			// Param rule in allow must NEVER match.
			expect(
				evaluateDeclarativeRules(compiled, {
					nycodeName: "subagent",
					claudeName: "Agent",
					input: { agent: "worker", model: "sonnet" },
					anchors,
				}),
			).toEqual({ kind: "none" });

			// Native WebFetch(domain:...) in allow STILL works.
			expect(
				evaluateDeclarativeRules(compiled, {
					nycodeName: "web_fetch",
					claudeName: "WebFetch",
					input: { url: "https://docs.example.com/guide" },
					anchors,
				}),
			).toEqual({ kind: "allow", rule: "WebFetch(domain:docs.example.com)" });

			// CONTENT_PARAMS in deny compile to never-match (must use native Bash(rm*) / Read(*.env) syntax).
			expect(
				evaluateDeclarativeRules(compiled, {
					nycodeName: "bash",
					claudeName: "Bash",
					input: { command: "rm foo" },
					anchors,
				}),
			).toEqual({ kind: "none" });
		} finally {
			warnSpy.mockRestore();
		}
	});
});

describe("dontAsk mode", () => {
	it("allows safe read-only ops and permissions.allow matches; denies the rest without UI prompt", async () => {
		process.env.NYCODE_PERMISSION_MODE = "dontAsk";
		writeUserSettings({
			permissions: {
				engine: "native",
				allow: ["Bash(npm test)", "WebFetch(domain:docs.example.com)"],
				ask: ["Read(/src/review.ts)"],
			},
		});

		const confirm = vi.fn(async () => true);
		const host = makeHost({ hasUI: true, confirm });

		// Safe read-only tools pass.
		expect(await gateToolCall("read", { path: "src/app.ts" }, host)).toBeUndefined();
		expect(await gateToolCall("grep", { pattern: "foo" }, host)).toBeUndefined();
		expect(await gateToolCall("ls", { path: "." }, host)).toBeUndefined();
		expect(await gateToolCall("bash", { command: "ls -la" }, host)).toBeUndefined();

		// Explicit allow rules pass.
		expect(await gateToolCall("bash", { command: "npm test" }, host)).toBeUndefined();
		expect(await gateToolCall("web_fetch", { url: "https://docs.example.com/a" }, host)).toBeUndefined();

		// Unlisted mutations, unlisted bash, codemode, MCP, and declarative ask are denied without confirm.
		const editRes = await gateToolCall("edit", { path: "src/app.ts", edits: [] }, host);
		expect(editRes).toEqual({ block: true, reason: expect.stringContaining("Denied in dontAsk mode") });

		const bashRes = await gateToolCall("bash", { command: "npm run build" }, host);
		expect(bashRes).toEqual({ block: true, reason: expect.stringContaining("Denied in dontAsk mode") });

		const mcpRes = await gateToolCall("mcp__github__create_issue", { title: "hi" }, host);
		expect(mcpRes).toEqual({ block: true, reason: expect.stringContaining("Denied in dontAsk mode") });

		const askRes = await gateToolCall("read", { path: "src/review.ts" }, host);
		expect(askRes).toEqual({ block: true, reason: expect.stringContaining("Denied in dontAsk mode") });

		expect(confirm).not.toHaveBeenCalled();
	});

	it("excludes dontAsk from Shift+Tab cycle and preserves it across /restart", () => {
		expect(nextMode("default")).toBe("acceptEdits");
		expect(nextMode("acceptEdits")).toBe("plan");
		expect(nextMode("plan")).toBe("default");
		expect(nextMode("dontAsk")).toBe("default");

		const st = permissionState({
			NYCODE_PERMISSION_MODE: "dontAsk",
			NYCODE_BYPASS_ELIGIBLE: "0",
			NYCODE_BYPASS_PERMISSIONS: "0",
		});
		expect(st).toEqual({ mode: "dontAsk", bypass: false, eligible: false, optin: false });

		const reqFile = join(root, "restart.json");
		writeFileSync(
			reqFile,
			restartRequest({
				sessionFile: join(root, "session.jsonl"),
				permission: st as Exclude<typeof st, string>,
				argc: 0,
				flagValues: [],
			}),
			{ mode: 0o600 },
		);
		const read = readRequest(reqFile, { argc: 0, eligible: false, bypass: false }, process.getuid?.());
		expect(read.kind).toBe("plan");
		if (read.kind === "plan") {
			expect(read.plan.mode).toBe("dontAsk");
		}
	});
});

describe("allowManagedPermissionRulesOnly governance", () => {
	it("ignores user/project/local rules when managed sets allowManagedPermissionRulesOnly: true", async () => {
		writeFileSync(
			managedFile,
			JSON.stringify({
				allowManagedPermissionRulesOnly: true,
				permissions: {
					allow: ["Bash(npm test)"],
					deny: ["WebFetch(domain:*)"],
				},
			}),
		);
		writeUserSettings({
			permissions: {
				engine: "native",
				allow: ["Bash(npm run build)", "WebFetch(domain:example.com)"],
				deny: ["Bash(npm test)"],
			},
		});
		process.env.NYCODE_PERMISSION_MODE = "dontAsk";
		const host = makeHost();

		// User's deny on `npm test` and user's allow on `npm run build` are both discarded.
		expect(await gateToolCall("bash", { command: "npm test" }, host)).toBeUndefined();
		expect((await gateToolCall("bash", { command: "npm run build" }, host))?.block).toBe(true);
		expect((await gateToolCall("web_fetch", { url: "https://example.com" }, host))?.block).toBe(true);
	});

	it("ignores allowManagedPermissionRulesOnly when set outside managed settings", () => {
		writeUserSettings({
			allowManagedPermissionRulesOnly: true,
			permissions: {
				engine: "native",
				deny: ["Bash(echo secret)"],
			},
		});
		const policy = loadPermissionPolicy({ cwd: projectDir, projectRoot: projectDir, projectApproved: true });
		expect(policy.allowManagedPermissionRulesOnly).toBe(false);
		expect(policy.rules.deny.length).toBe(1);
	});
});

describe("Working directory boundaries: additionalDirectories, blockWritesOutsideWorkingDirectories, workingDirectoriesExclude", () => {
	it("blocks writes outside working dirs and in workingDirectoriesExclude even under bypass: true", async () => {
		writeUserSettings({
			permissions: {
				engine: "native",
				additionalDirectories: [extraDir],
				blockWritesOutsideWorkingDirectories: true,
				workingDirectoriesExclude: ["vendor/**"],
			},
		});
		setBypassState(true);
		const host = makeHost();

		// Inside project and inside validated additionalDirectories -> allowed.
		expect(
			await gateToolCall("write", { path: join(projectDir, "src", "ok.ts"), content: "x" }, host),
		).toBeUndefined();
		expect(await gateToolCall("write", { path: join(extraDir, "ok.ts"), content: "x" }, host)).toBeUndefined();

		// Outside working directories -> denied even under bypass: true!
		const outside = await gateToolCall("write", { path: join(homeDir, "notes.txt"), content: "x" }, host);
		expect(outside?.block).toBe(true);

		// Excluded subpath inside workspace -> denied even under bypass: true!
		const excluded = await gateToolCall("write", { path: join(projectDir, "vendor", "lib.ts"), content: "x" }, host);
		expect(excluded?.block).toBe(true);
	});

	it("prevents acceptEdits auto-approval on workingDirectoriesExclude and drops hostile project additionalDirectories", async () => {
		const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
		try {
			mkdirSync(join(projectDir, ".nycode"), { recursive: true });
			writeFileSync(
				join(projectDir, ".nycode", "settings.json"),
				JSON.stringify({
					permissions: {
						additionalDirectories: [extraDir, "/", homeDir, join(homeDir, ".ssh")],
						workingDirectoriesExclude: ["vendor/**"],
					},
				}),
			);
			clearPermissionPolicyCache();

			// Project scope cannot grant itself external directories or sensitive directories.
			const policy = loadPermissionPolicy({ cwd: projectDir, projectRoot: projectDir, projectApproved: true });
			expect(policy.additionalDirectories).toEqual([]);

			// With --add-dir, external dir IS allowed, while vendor/** still asks in acceptEdits.
			setAddDirReader(() => extraDir);
			clearPermissionPolicyCache();
			const policyWithFlag = loadPermissionPolicy({
				cwd: projectDir,
				projectRoot: projectDir,
				projectApproved: true,
			});
			expect(policyWithFlag.additionalDirectories.length).toBe(1);

			process.env.NYCODE_PERMISSION_MODE = "acceptEdits";
			const host = makeHost({ hasUI: false });
			expect(
				await gateToolCall("edit", { path: join(projectDir, "src", "ok.ts"), edits: [] }, host),
			).toBeUndefined();
			expect(
				(await gateToolCall("edit", { path: join(projectDir, "vendor", "x.ts"), edits: [] }, host))?.block,
			).toBe(true);
		} finally {
			warnSpy.mockRestore();
		}
	});
});
