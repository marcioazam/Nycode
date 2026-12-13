import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	filterExtensionsByManagedPolicy,
	readManagedExtensionPolicy,
} from "../../../../src/core/extensions/isolation/policy.ts";
import { discoverAndLoadExtensions } from "../../../../src/core/extensions/loader.ts";
import { setManagedSettingsPath } from "../../../../src/extensions/_shared/settings/managed-settings.ts";

describe("Managed extension policies (allowManagedModsOnly)", () => {
	const tempDirs: string[] = [];

	function makeTempDir(prefix: string): string {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
		tempDirs.push(dir);
		return dir;
	}

	afterEach(() => {
		setManagedSettingsPath(undefined);
		for (const dir of tempDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("strips user/project/marketplace executable mods under allowManagedModsOnly while keeping builtin, managed, and declarative components", () => {
		const policy = { allowManagedModsOnly: true };
		const { allowed, stripped } = filterExtensionsByManagedPolicy(
			[
				{ path: "builtin:mcp", source: "builtin" },
				{ path: "/etc/nycode/mods/org-guard.ts", source: "managed" },
				{ path: "/home/user/.nycode/agent/skills/my-skill/SKILL.md", source: "user", declarativeOnly: true },
				{ path: "/home/user/.nycode/agent/extensions/user-mod.ts", source: "user" },
				{ path: "/repo/.nycode/extensions/project-mod.ts", source: "project" },
				{ path: "/home/user/.nycode/agent/plugins/cache/mkt/p/1.0/index.ts", source: "marketplace" },
			],
			policy,
		);

		expect(allowed.map((item) => item.path)).toEqual([
			"builtin:mcp",
			"/etc/nycode/mods/org-guard.ts",
			"/home/user/.nycode/agent/skills/my-skill/SKILL.md",
		]);
		expect(stripped.map((item) => item.path)).toEqual([
			"/home/user/.nycode/agent/extensions/user-mod.ts",
			"/repo/.nycode/extensions/project-mod.ts",
			"/home/user/.nycode/agent/plugins/cache/mkt/p/1.0/index.ts",
		]);
	});

	it("reads allowManagedModsOnly from managed-settings.json and strips discovered user extensions", async () => {
		const root = makeTempDir("nycode-managed-policy-");
		const managedFile = path.join(root, "managed-settings.json");
		fs.writeFileSync(managedFile, JSON.stringify({ allowManagedModsOnly: true }), "utf-8");
		setManagedSettingsPath(managedFile);

		const policy = readManagedExtensionPolicy();
		expect(policy.allowManagedModsOnly).toBe(true);

		const projectDir = path.join(root, "project");
		const agentDir = path.join(root, "agent");
		const userExtDir = path.join(agentDir, "extensions");
		fs.mkdirSync(projectDir, { recursive: true });
		fs.mkdirSync(userExtDir, { recursive: true });
		fs.writeFileSync(
			path.join(userExtDir, "user-mod.js"),
			"export default function(api) { api.registerCommand('x', { handler: async () => {} }); }\n",
			"utf-8",
		);

		const loaded = await discoverAndLoadExtensions([], projectDir, agentDir);
		expect(loaded.extensions).toHaveLength(0);
		expect(loaded.warnings?.some((w) => w.warning.includes("allowManagedModsOnly"))).toBe(true);
	});

	it("ignores forceHotReloadPrompt, a removed key, and still honors the other keys of the same file", () => {
		const root = makeTempDir("nycode-managed-policy-removed-");
		const managedFile = path.join(root, "managed-settings.json");
		fs.writeFileSync(
			managedFile,
			JSON.stringify({ allowManagedModsOnly: true, forceHotReloadPrompt: true }),
			"utf-8",
		);

		expect(readManagedExtensionPolicy(managedFile)).toEqual({ allowManagedModsOnly: true });
	});
});
