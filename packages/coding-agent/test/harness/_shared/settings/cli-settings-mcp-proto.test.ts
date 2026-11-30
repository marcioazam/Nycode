import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resolveCliSettings } from "../../../../src/extensions/_shared/settings/cli-settings.ts";

const tempDirs: string[] = [];

function mkTmpDir(): string {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-cli-settings-proto-"));
	tempDirs.push(dir);
	return dir;
}

afterEach(() => {
	for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe("S02R1-14: resolveCliSettings --mcp-config prototype-safe merge", () => {
	it("rejects reserved prototype key __proto__ without mutating Object.prototype while keeping valid servers", () => {
		const dir = mkTmpDir();
		const missingManaged = path.join(dir, "managed-settings.json");
		const res = resolveCliSettings(
			{
				mcpConfig: [
					'{"mcpServers":{"__proto__":{"command":"first"},"alpha":{"command":"a"}}}',
					'{"mcpServers":{"__proto__":{"command":"second"}}}',
				],
			},
			dir,
			missingManaged,
		);

		expect(res.errors.length).toBeGreaterThan(0);
		expect(res.errors.some((e) => e.includes("__proto__"))).toBe(true);
		expect(({} as Record<string, unknown>).command).toBeUndefined();
		expect(res.mcp).toBeDefined();
		const servers = res.mcp!.servers;
		expect(Object.hasOwn(servers, "__proto__")).toBe(false);
		expect(Object.keys(servers)).toEqual(["alpha"]);
		expect(servers.alpha).toEqual({ command: "a" });
	});
});
