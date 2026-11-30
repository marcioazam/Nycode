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
	it("preserves a server named __proto__ as an own property without mutating the target prototype", () => {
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

		expect(res.errors).toEqual([]);
		expect(res.mcp).toBeDefined();
		const servers = res.mcp!.servers;
		expect(Object.getPrototypeOf(servers)).toBeNull();
		expect(Object.hasOwn(servers, "__proto__")).toBe(true);
		expect(Object.keys(servers).sort()).toEqual(["__proto__", "alpha"]);
		expect(Object.getOwnPropertyDescriptor(servers, "__proto__")?.value).toEqual({ command: "second" });
		expect(servers.alpha).toEqual({ command: "a" });

		// Forwarded private copy must also preserve the __proto__ server in serialized JSON.
		const copyIndex = res.forwardArgs.indexOf("--mcp-config");
		expect(copyIndex).toBeGreaterThanOrEqual(0);
		const copyPath = res.forwardArgs[copyIndex + 1]!;
		const forwarded = JSON.parse(fs.readFileSync(copyPath, "utf-8")) as {
			mcpServers: Record<string, unknown>;
		};
		expect(Object.hasOwn(forwarded.mcpServers, "__proto__")).toBe(true);
		expect(Object.getOwnPropertyDescriptor(forwarded.mcpServers, "__proto__")?.value).toEqual({ command: "second" });
		expect(forwarded.mcpServers.alpha).toEqual({ command: "a" });
	});
});
