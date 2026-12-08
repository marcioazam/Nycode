import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runPluginCli } from "../../../src/core/plugins/cli.ts";
import {
	configurePluginSecret,
	getPluginOptionEnv,
	installPluginFromMarketplace,
	listInstalledPlugins,
	pruneOrphanedPlugins,
} from "../../../src/core/plugins/installer.ts";
import { validatePluginDirectory, validatePluginSource } from "../../../src/core/plugins/validator.ts";
import { computeSha256, createZipBuffer, extractZipSafe } from "../../../src/core/plugins/zip-extract.ts";

describe("Safe marketplace installer, ZIP security, git-subdir, renames, secrets, and validator", () => {
	const tempDirs: string[] = [];

	function makeTempDir(prefix: string): string {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
		tempDirs.push(dir);
		return dir;
	}

	afterEach(() => {
		for (const dir of tempDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("rejects zip-slip, symlink entries, and zip bombs during ZIP extraction", () => {
		const dest = makeTempDir("nycode-zip-dest-");

		// Zip-slip
		const slipZip = createZipBuffer([{ path: "../escaped.txt", data: "evil" }]);
		expect(() => extractZipSafe(slipZip, dest)).toThrow(/Zip-slip/i);

		// Symlink entry (Unix mode 0o120777)
		const symlinkZip = createZipBuffer([{ path: "link.txt", data: "/etc/passwd", unixMode: 0o120777 }]);
		expect(() => extractZipSafe(symlinkZip, dest)).toThrow(/Symlink entry rejected/i);

		// Zip bomb (exceeds maxTotalBytes)
		const bombZip = createZipBuffer([{ path: "big.bin", data: Buffer.alloc(4096, 0x41) }]);
		expect(() => extractZipSafe(bombZip, dest, { maxTotalBytes: 1024 })).toThrow(/ZIP bomb rejected/i);
	});

	it("installs archive .zip with valid SHA-256, rejects invalid SHA-256, and resolves renames", async () => {
		const root = makeTempDir("nycode-mkt-archive-");
		const agentDir = path.join(root, "agent");
		const mktDir = path.join(root, "marketplace");
		fs.mkdirSync(path.join(mktDir, ".claude-plugin"), { recursive: true });

		const goodPluginZip = createZipBuffer([
			{
				path: "index.ts",
				// fixture plugin source: real-world plugins are loosely typed
				data: `export default function (api: any): void {
					api.on("turn_start", () => {});
					api.registerTool({ name: "hello_tool", label: "Hello", description: "Hi", parameters: { type: "object", properties: {} }, execute: async () => ({ content: [], details: {} }) });
				}\n`,
			},
		]);
		const archiveFile = path.join(mktDir, "hello-1.0.0.zip");
		fs.writeFileSync(archiveFile, goodPluginZip);
		const validSha = computeSha256(goodPluginZip);
		const wrongSha = "0".repeat(64);

		fs.writeFileSync(
			path.join(mktDir, ".claude-plugin", "marketplace.json"),
			JSON.stringify({
				name: "acme-market",
				renames: { "old-hello": "new-hello" },
				plugins: [
					{
						name: "new-hello",
						version: "1.0.0",
						source: { source: "archive", url: "./hello-1.0.0.zip", sha256: validSha },
					},
					{
						name: "bad-sha",
						version: "1.0.0",
						source: { source: "archive", url: "./hello-1.0.0.zip", sha256: wrongSha },
					},
				],
			}),
			"utf-8",
		);

		// Valid SHA-256 + rename resolution
		const installed = await installPluginFromMarketplace({
			marketplaceRoot: mktDir,
			pluginName: "old-hello",
			agentDir,
			skipNpmInstall: true,
		});
		expect(installed.record.id).toBe("new-hello@acme-market");
		expect(installed.renamedFrom).toBe("old-hello");
		expect(installed.validation.hooks).toEqual(["turn_start"]);
		expect(installed.validation.tools).toEqual(["hello_tool"]);
		expect(fs.existsSync(path.join(installed.record.installPath, "index.ts"))).toBe(true);

		// Invalid SHA-256 fails closed
		await expect(
			installPluginFromMarketplace({
				marketplaceRoot: mktDir,
				pluginName: "bad-sha",
				agentDir,
				skipNpmInstall: true,
			}),
		).rejects.toThrow(/SHA-256 mismatch/);
	});

	it("installs git-subdir fixture securely and enforces strictKnownMarketplaces / blockedMarketplaces", async () => {
		const root = makeTempDir("nycode-mkt-git-");
		const repoDir = path.join(root, "mono-repo");
		const agentDir = path.join(root, "agent");
		const mktDir = path.join(root, "marketplace");

		fs.mkdirSync(path.join(repoDir, "plugins", "sub-a"), { recursive: true });
		fs.mkdirSync(path.join(repoDir, "other"), { recursive: true });
		fs.writeFileSync(
			path.join(repoDir, "plugins", "sub-a", "index.js"),
			'export default function(api) { api.registerCommand("sub", { handler: async () => {} }); }\n',
			"utf-8",
		);
		fs.writeFileSync(path.join(repoDir, "other", "unrelated.txt"), "not included", "utf-8");

		execFileSync("git", ["init", "-q"], { cwd: repoDir });
		execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: repoDir });
		execFileSync("git", ["config", "user.name", "Test User"], { cwd: repoDir });
		execFileSync("git", ["add", "."], { cwd: repoDir });
		execFileSync("git", ["commit", "-q", "-m", "initial"], { cwd: repoDir });

		fs.mkdirSync(path.join(mktDir, ".claude-plugin"), { recursive: true });
		fs.writeFileSync(
			path.join(mktDir, ".claude-plugin", "marketplace.json"),
			JSON.stringify({
				name: "corp-market",
				plugins: [
					{
						name: "sub-a",
						version: "2.1.0",
						source: { source: "git-subdir", url: repoDir, subdir: "plugins/sub-a" },
					},
				],
			}),
			"utf-8",
		);

		// Blocked marketplace rejected
		await expect(
			installPluginFromMarketplace({
				marketplaceRoot: mktDir,
				pluginName: "sub-a",
				agentDir,
				policy: { blockedMarketplaces: [{ kind: "name", name: "corp-market" }] },
				skipNpmInstall: true,
			}),
		).rejects.toThrow(/blockedMarketplaces/);

		// strictKnownMarketplaces rejects unlisted marketplace
		await expect(
			installPluginFromMarketplace({
				marketplaceRoot: mktDir,
				pluginName: "sub-a",
				agentDir,
				policy: { strictKnownMarketplaces: [{ kind: "name", name: "only-official" }] },
				skipNpmInstall: true,
			}),
		).rejects.toThrow(/strictKnownMarketplaces/);

		// Allowed when listed in strictKnownMarketplaces
		const res = await installPluginFromMarketplace({
			marketplaceRoot: mktDir,
			pluginName: "sub-a",
			agentDir,
			policy: { strictKnownMarketplaces: [{ kind: "name", name: "corp-market" }] },
			skipNpmInstall: true,
		});
		expect(res.record.id).toBe("sub-a@corp-market");
		expect(fs.existsSync(path.join(res.record.installPath, "index.js"))).toBe(true);
		expect(fs.existsSync(path.join(res.record.installPath, "unrelated.txt"))).toBe(false);
	});

	it("stores userConfig secrets with 0600 permissions as CLAUDE_PLUGIN_OPTION_<KEY> and exercises CLI subcommands", async () => {
		const root = makeTempDir("nycode-mkt-cli-");
		const agentDir = path.join(root, "agent");
		const mktDir = path.join(root, "marketplace");
		const srcDir = path.join(mktDir, "my-plugin");
		fs.mkdirSync(path.join(mktDir, ".claude-plugin"), { recursive: true });
		fs.mkdirSync(srcDir, { recursive: true });
		fs.writeFileSync(
			path.join(srcDir, "index.ts"),
			// fixture plugin source: real-world plugins are loosely typed
			'export default function(api: any) { api.on("agent_start", () => {}); }\n',
			"utf-8",
		);
		fs.writeFileSync(
			path.join(mktDir, ".claude-plugin", "marketplace.json"),
			JSON.stringify({
				name: "local-mkt",
				plugins: [{ name: "my-plugin", version: "1.0.0", source: "./my-plugin" }],
			}),
			"utf-8",
		);

		const installRes = await runPluginCli(["install", "my-plugin", "--marketplace", mktDir], {
			agentDir,
			cwd: root,
			skipNpmInstall: true,
		});
		expect(installRes.exitCode).toBe(0);
		expect(listInstalledPlugins(agentDir)).toHaveLength(1);

		const envName = configurePluginSecret("my-plugin@local-mkt", "api_endpoint", "https://example.invalid", agentDir);
		expect(envName).toBe("CLAUDE_PLUGIN_OPTION_API_ENDPOINT");
		expect(getPluginOptionEnv("my-plugin@local-mkt", agentDir)).toEqual({
			CLAUDE_PLUGIN_OPTION_API_ENDPOINT: "https://example.invalid",
		});

		const secretPath = path.join(agentDir, "plugins", "secrets", "my-plugin_local-mkt.json");
		expect(fs.statSync(secretPath).mode & 0o777).toBe(0o600);

		const detailsRes = await runPluginCli(["details", "my-plugin@local-mkt"], { agentDir, cwd: root });
		expect(detailsRes.exitCode).toBe(0);
		expect(detailsRes.output).toContain("hooks: agent_start");
		expect(detailsRes.output).toContain("configured_options: API_ENDPOINT");

		const validateRes = await runPluginCli(["validate", srcDir], { agentDir, cwd: root });
		expect(validateRes.exitCode).toBe(0);
		expect(validateRes.output).toContain("status: ok");

		// Simulate orphaned old version and prune
		const oldDir = path.join(agentDir, "plugins", "cache", "local-mkt", "my-plugin", "0.9.0");
		fs.mkdirSync(oldDir, { recursive: true });
		fs.writeFileSync(path.join(oldDir, ".orphaned_at"), new Date().toISOString());
		expect(pruneOrphanedPlugins(agentDir)).toContain(oldDir);

		const uninstallRes = await runPluginCli(["uninstall", "my-plugin@local-mkt"], { agentDir, cwd: root });
		expect(uninstallRes.exitCode).toBe(0);
		expect(listInstalledPlugins(agentDir)).toHaveLength(0);
	});

	it("static validator rejects eval, new Function, dynamic import(), node:fs, child_process, and obfuscation", () => {
		expect(validatePluginSource('export default () => eval("1+1");', "a.js").ok).toBe(false);
		expect(validatePluginSource('export default () => new Function("return 1")();', "b.js").ok).toBe(false);
		expect(validatePluginSource('export default async () => await import("./x.js");', "c.js").ok).toBe(false);
		expect(validatePluginSource('import fs from "node:fs"; export default () => fs;', "d.ts").ok).toBe(false);
		expect(validatePluginSource('const cp = require("child_process"); export default () => cp;', "e.js").ok).toBe(
			false,
		);
		const hexStorm = `export default () => "${"\\x41".repeat(16)}";`;
		expect(validatePluginSource(hexStorm, "f.js").ok).toBe(false);

		const cleanDir = makeTempDir("nycode-valid-dir-");
		fs.writeFileSync(
			path.join(cleanDir, "plugin.ts"),
			// fixture plugin source: real-world plugins are loosely typed
			'export default function(api: any): void { api.on("session_start", () => {}); }\n',
		);
		const report = validatePluginDirectory(cleanDir);
		expect(report.ok).toBe(true);
		expect(report.hooks).toEqual(["session_start"]);
	});
});
