import type * as ChildProcess from "node:child_process";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installPluginFromMarketplace } from "../../../src/core/plugins/installer.ts";
import { fetchGitSubdir } from "../../../src/core/plugins/marketplace.ts";

vi.mock("node:child_process", async (importOriginal) => {
	const actual = await importOriginal<typeof ChildProcess>();
	return { ...actual, execFileSync: vi.fn(() => Buffer.alloc(0)) };
});

const tempDirs: string[] = [];

afterEach(() => {
	vi.mocked(execFileSync).mockClear();
	for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function expectBounded(): void {
	const calls = vi.mocked(execFileSync).mock.calls;
	expect(calls.length).toBeGreaterThan(0);
	for (const [command, args, options] of calls) {
		const label = `${command} ${(args ?? []).slice(0, 3).join(" ")}`;
		expect({ label, timeout: options?.timeout, killSignal: options?.killSignal }).toEqual({
			label,
			timeout: 600_000,
			killSignal: "SIGKILL",
		});
	}
}

describe("plugin install child processes", () => {
	it("bounds the three git calls of a git-subdir fetch", () => {
		const dest = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "nycode-mkt-child-")), "out");
		tempDirs.push(path.dirname(dest));

		// The mocked clone leaves nothing behind, so the fetch ends at "not found": the calls are what matters.
		expect(() =>
			fetchGitSubdir({ kind: "git-subdir", url: "https://example.test/r.git", subdir: "a", ref: "v1" }, dest),
		).toThrow(/not found/);

		expect(vi.mocked(execFileSync)).toHaveBeenCalledTimes(3);
		expectBounded();
	});

	it("bounds the npm install of a plugin with dependencies", async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-mkt-npm-"));
		tempDirs.push(root);
		const mktDir = path.join(root, "market");
		fs.mkdirSync(path.join(mktDir, ".claude-plugin"), { recursive: true });
		fs.mkdirSync(path.join(mktDir, "dep-plugin"));
		fs.writeFileSync(
			path.join(mktDir, "dep-plugin", "index.js"),
			'export default function(api) { api.registerCommand("dep", { handler: async () => {} }); }\n',
		);
		fs.writeFileSync(
			path.join(mktDir, "dep-plugin", "package.json"),
			JSON.stringify({ name: "dep-plugin", dependencies: { left: "1.0.0" } }),
		);
		fs.writeFileSync(
			path.join(mktDir, ".claude-plugin", "marketplace.json"),
			JSON.stringify({ name: "m", plugins: [{ name: "dep-plugin", version: "1.0.0", source: "./dep-plugin" }] }),
		);

		await installPluginFromMarketplace({
			marketplaceRoot: mktDir,
			pluginName: "dep-plugin",
			agentDir: path.join(root, "agent"),
			policy: {},
		});

		expect(vi.mocked(execFileSync).mock.calls.map(([command]) => command)).toEqual(["npm"]);
		expectBounded();
	});
});
