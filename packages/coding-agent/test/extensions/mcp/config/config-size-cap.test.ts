import { mkdirSync, mkdtempSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setManagedSettingsPath } from "../../../../src/extensions/_shared/settings/managed-settings.ts";
import { loadMcpConfig } from "../../../../src/extensions/mcp/config.ts";

// A config file above 64 MiB is reported, not read whole into memory (the .mcp.json of an untrusted-size repo).
describe("MCP config file size cap", () => {
	let root: string;
	beforeEach(() => {
		root = mkdtempSync(join(tmpdir(), "nycode-mcp-cap-"));
		setManagedSettingsPath(join(root, "managed-settings.json"));
	});
	afterEach(() => {
		setManagedSettingsPath(undefined);
		rmSync(root, { recursive: true, force: true });
	});

	it("reports a .mcp.json above 64 MiB and still loads the other files", () => {
		const agentDir = join(root, "agent");
		const cwd = join(root, "project");
		mkdirSync(agentDir, { recursive: true });
		mkdirSync(cwd, { recursive: true });
		writeFileSync(join(agentDir, "mcp.json"), JSON.stringify({ mcpServers: { ok: { command: "x" } } }));
		const dotMcp = join(cwd, ".mcp.json");
		writeFileSync(dotMcp, '{"mcpServers":{}}');
		truncateSync(dotMcp, 65 * 1024 * 1024);

		const loaded = loadMcpConfig({ agentDir, cwd, projectTrusted: true });

		expect(
			loaded.errors.some((e) => e.includes(dotMcp) && e.includes("is 68157440 bytes") && e.includes("64 MiB")),
		).toBe(true);
		expect(loaded.servers.map((s) => s.name)).toContain("ok");
	});
});
