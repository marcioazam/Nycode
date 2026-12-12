// Credential, MCP, plugin and auto-mode subcommands (docs/cli.md "Credential commands", "MCP commands"), offline.
// `auth login` and the OAuth flows need a terminal or a browser: only their refusals are asserted here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const output = (run: { stdout: string; stderr: string }): string => `${run.stdout}${run.stderr}`;
const mcpFile = () => join(box.agentDir, "mcp.json");
const mcpServers = () =>
	(JSON.parse(readFileSync(mcpFile(), "utf8")) as { mcpServers: Record<string, unknown> }).mcpServers;

describe("auth", () => {
	test("check reports ready for a provider with a key, in text and JSON; print-api-key prints it", async () => {
		const text = await runCli(box, ["auth", "check", "--provider", "fake"]);
		expect(text.code, text.stderr).toBe(0);
		expect(text.stdout.trim()).toBe("ready");
		const json = await runCli(box, ["auth", "check", "--provider", "fake", "--json"]);
		expect(JSON.parse(json.stdout)).toEqual({ status: "ready", provider: "fake", authType: "api_key" });
		expect((await runCli(box, ["auth", "check", "--model", "fake/m1"])).stdout.trim()).toBe("ready");
		const key = await runCli(box, ["auth", "print-api-key", "--provider", "fake"]);
		expect(key.code, key.stderr).toBe(0);
		expect(key.stdout.trim()).toBe("fake-key");
	});

	test("check exits 1 for an unknown provider and 2 without a target; print-api-key and bearer fail", async () => {
		const unknown = await runCli(box, ["auth", "check", "--provider", "nope", "--json"]);
		expect(unknown.code).toBe(1);
		expect(JSON.parse(unknown.stdout)).toMatchObject({ status: "not_ready", reason: "provider_not_found" });
		const none = await runCli(box, ["auth", "check"]);
		expect(none.code).toBe(2);
		expect(output(none)).toContain("--provider");
		const key = await runCli(box, ["auth", "print-api-key", "--provider", "nope"]);
		expect(key.code).toBe(1);
		expect(output(key)).toContain('Unknown provider "nope"');
		const bearer = await runCli(box, ["auth", "print-bearer-token", "--provider", "fake"]);
		expect(bearer.code).toBe(1);
		expect(output(bearer)).toContain("not configured with an OAuth bearer token");
	});

	test("logout is safe to repeat; login without a provider, without a terminal, and an unknown command fail", async () => {
		for (let i = 0; i < 2; i++) {
			const logout = await runCli(box, ["auth", "logout", "fake"]);
			expect(logout.code, logout.stderr).toBe(0);
			expect(logout.stdout).toContain("No stored credentials for fake");
		}
		const noProvider = await runCli(box, ["auth", "logout"]);
		expect(noProvider.code).toBe(1);
		expect(output(noProvider)).toContain("Usage: nycode auth logout <provider>");
		const login = await runCli(box, ["auth", "login", "fake", "--api-key"]);
		expect(login.code).toBe(1);
		expect(output(login)).toContain("requires an interactive terminal");
		const bogus = await runCli(box, ["auth", "bogus"]);
		expect(bogus.code).toBe(1);
		expect(output(bogus)).toContain('Unknown auth command "bogus"');
	});
});

describe("mcp", () => {
	test("add, add-json, get and remove edit mcp.json; list reports a server that cannot connect with exit 1", async () => {
		expect((await runCli(box, ["mcp", "list"])).stdout).toContain("No MCP servers configured");
		const add = await runCli(box, ["mcp", "add", "s1", "--", "echo", "hi"]);
		expect(add.code, add.stderr).toBe(0);
		expect(mcpServers()).toEqual({ s1: { command: "echo", args: ["hi"] } });
		const addJson = await runCli(box, ["mcp", "add-json", "j1", '{"command":"echo","args":["x"]}']);
		expect(addJson.code, addJson.stderr).toBe(0);
		expect(Object.keys(mcpServers()).sort()).toEqual(["j1", "s1"]);

		const get = await runCli(box, ["mcp", "get", "j1"]);
		expect(get.code, get.stderr).toBe(0);
		expect(get.stdout).toContain("j1 (global): echo x");

		// `echo` exits at once without speaking MCP, so both servers fail to connect.
		const list = await runCli(box, ["mcp", "list", "--json"]);
		expect(list.code).toBe(1);
		const { servers } = JSON.parse(list.stdout) as { servers: { name: string; state: string; error: string }[] };
		expect(servers.map((s) => [s.name, s.state]).sort()).toEqual([
			["j1", "failed"],
			["s1", "failed"],
		]);
		// The failure text depends on whether `echo` exited before or after the handshake write: the write fails (Node's
		// "write EPIPE") or the transport closes first (McpConnectionClosedError). packages/mcp groups exactly these two
		// as a lost connection (client/stateless-helpers.ts, isConnectionLost).
		for (const server of servers) expect(server.error).toMatch(/^(?:MCP connection closed|write EPIPE)$/);

		for (const name of ["s1", "j1"]) {
			const remove = await runCli(box, ["mcp", "remove", name]);
			expect(remove.code, remove.stderr).toBe(0);
		}
		expect(mcpServers()).toEqual({});
	});

	test("bad arguments exit 1 and leave mcp.json alone", async () => {
		const cases: [string[], string][] = [
			[["mcp", "add"], "Usage: nycode mcp add"],
			[["mcp", "add", "s2", "--url", "notaurl"], "url must be an http or https URL"],
			[["mcp", "get", "nope"], 'No MCP server named "nope"'],
			[["mcp", "remove", "nope"], 'No global MCP server named "nope"'],
			[["mcp", "bogus"], 'Unknown mcp command "bogus"'],
		];
		for (const [args, expected] of cases) {
			const run = await runCli(box, args);
			expect(run.code, args.join(" ")).toBe(1);
			expect(output(run), args.join(" ")).toContain(expected);
		}
		expect(() => readFileSync(mcpFile(), "utf8")).toThrow();
		expect((await runCli(box, ["mcp", "reset-project-choices"])).code).toBe(0);
	});
});

describe("plugin", () => {
	test("install from a local marketplace, list, details and uninstall", async () => {
		box.write(
			"mk/.claude-plugin/marketplace.json",
			JSON.stringify({
				name: "mk",
				owner: { name: "o" },
				plugins: [{ name: "e2e-plug", source: "./plug-src", description: "d" }],
			}),
		);
		box.write(
			"mk/plug-src/.claude-plugin/plugin.json",
			JSON.stringify({ name: "e2e-plug", version: "1.0.0", description: "d" }),
		);
		expect((await runCli(box, ["plugin", "list"])).stdout).toContain("No plugins installed.");
		const install = await runCli(box, ["plugin", "install", "e2e-plug", "--marketplace", "mk"]);
		expect(install.code, install.stderr).toBe(0);
		expect(install.stdout).toContain("Installed e2e-plug@mk");
		expect((await runCli(box, ["plugin", "list"])).stdout).toContain("e2e-plug@mk");
		expect((await runCli(box, ["plugin", "details", "e2e-plug@mk"])).stdout).toContain("id: e2e-plug@mk");
		const uninstall = await runCli(box, ["plugin", "uninstall", "e2e-plug@mk"]);
		expect(uninstall.code, uninstall.stderr).toBe(0);
		expect((await runCli(box, ["plugin", "list"])).stdout).toContain("No plugins installed.");
	});

	test("validate accepts a clean plugin and rejects eval and child_process; other bad calls exit 1", async () => {
		box.write("clean/index.js", "export const ok = 1;\n");
		const clean = await runCli(box, ["plugin", "validate", "clean"]);
		expect(clean.code, clean.stderr).toBe(0);
		expect(clean.stdout).toContain("status: ok");
		box.write("evil/index.js", 'import { exec } from "node:child_process";\neval("1+1");\nexec("true");\n');
		const evil = await runCli(box, ["plugin", "validate", "evil"]);
		expect(evil.code).toBe(1);
		expect(output(evil)).toContain("[no-eval]");
		expect(output(evil)).toContain("[forbidden-module]");

		const cases: [string[], string][] = [
			[["plugin", "validate", "missing-dir"], "Path does not exist"],
			[["plugin", "install", "x"], "Missing --marketplace"],
			[["plugin", "uninstall", "nothere"], 'Plugin "nothere" is not installed'],
			[["plugin", "bogus"], 'Unknown plugin subcommand "bogus"'],
		];
		for (const [args, expected] of cases) {
			const run = await runCli(box, args);
			expect(run.code, args.join(" ")).toBe(1);
			expect(output(run), args.join(" ")).toContain(expected);
		}
	});
});

describe("auto-mode", () => {
	test("defaults and config print the rule sets, and reset removes a custom autoMode block", async () => {
		const defaults = JSON.parse((await runCli(box, ["auto-mode", "defaults"])).stdout) as { allow: string[] };
		expect(defaults.allow.length).toBeGreaterThan(0);
		box.setSettings({ autoMode: { allow: ["CUSTOM-ALLOW-RULE"] } });
		const config = await runCli(box, ["auto-mode", "config", "--json"]);
		expect(JSON.parse(config.stdout)).toMatchObject({ allow: ["CUSTOM-ALLOW-RULE"] });
		const reset = await runCli(box, ["auto-mode", "reset"]);
		expect(reset.code, reset.stderr).toBe(0);
		expect(reset.stdout).toContain("Removed custom autoMode settings");
		expect(JSON.parse(readFileSync(join(box.agentDir, "settings.json"), "utf8"))).not.toHaveProperty("autoMode");
		expect((await runCli(box, ["auto-mode", "reset"])).stdout).toContain("No custom autoMode settings found");
	});

	test("critique reports the missing environment and an unknown subcommand exits 1", async () => {
		const critique = await runCli(box, ["auto-mode", "critique"]);
		expect(critique.code, critique.stderr).toBe(0);
		expect(critique.stdout).toContain("[info]");
		const bogus = await runCli(box, ["auto-mode", "bogus"]);
		expect(bogus.code).toBe(1);
		expect(output(bogus)).toContain('Unknown auto-mode subcommand "bogus"');
	});
});
