// The LSP client (vscode-languageserver-protocol) loads on the first language-server use, not at registration.
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ENV_AGENT_DIR } from "../../../../src/config.ts";
import type { ExtensionAPI, ExtensionContext } from "../../../../src/core/extensions/types.ts";

const fakeServer = fileURLToPath(new URL("../fixtures/fake-server.mjs", import.meta.url));
const savedAgentDir = process.env[ENV_AGENT_DIR];

afterEach(() => {
	vi.doUnmock("vscode-languageserver-protocol");
	vi.resetModules();
	if (savedAgentDir === undefined) delete process.env[ENV_AGENT_DIR];
	else process.env[ENV_AGENT_DIR] = savedAgentDir;
});

describe("lsp extension startup path", () => {
	it("registers without loading the language-server protocol library, then loads it on the first tool call", async () => {
		vi.resetModules();
		const loaded: string[] = [];
		vi.doMock("vscode-languageserver-protocol", async (importOriginal) => {
			loaded.push("vscode-languageserver-protocol");
			return importOriginal();
		});
		const base = realpathSync(mkdtempSync(path.join(tmpdir(), "lsp-lazy-")));
		const agentDir = path.join(base, "agent");
		process.env[ENV_AGENT_DIR] = agentDir;
		mkdirSync(agentDir, { recursive: true });
		const workspace = path.join(base, "ws");
		mkdirSync(workspace);
		writeFileSync(path.join(workspace, "marker.root"), "");
		writeFileSync(path.join(workspace, "good.txt"), "fine\n");
		writeFileSync(
			path.join(agentDir, "lsp.json"),
			JSON.stringify({
				servers: [
					{
						id: "fake",
						include: ["**/*.txt"],
						rootMarkers: ["marker.root"],
						bin: process.execPath,
						args: [fakeServer],
						cwd: "{root}",
						diagnosticsWaitMs: 200,
						startupTimeoutMs: 10_000,
					},
				],
			}),
		);
		type Handler = (event: unknown, ctx: ExtensionContext) => Promise<unknown>;
		const handlers = new Map<string, Handler>();
		const tools = new Map<string, { parameters: unknown; execute: (...args: unknown[]) => Promise<unknown> }>();
		const api = {
			on: (name: string, fn: Handler) => handlers.set(name, fn),
			registerTool: (tool: {
				name: string;
				parameters: unknown;
				execute: (...args: unknown[]) => Promise<unknown>;
			}) => tools.set(tool.name, tool),
			registerMessageRenderer: () => undefined,
			getSettings: () => ({}),
			getActiveTools: () => [...tools.keys()],
			setActiveTools: () => undefined,
		};
		const ctx = { cwd: workspace, hasUI: false } as unknown as ExtensionContext;
		const { default: lspExtension } = await import("../../../../src/extensions/lsp/index.ts");
		lspExtension(api as unknown as ExtensionAPI);
		await handlers.get("session_start")?.({}, ctx);
		expect([...tools.keys()].sort()).toEqual([
			"lsp_definition",
			"lsp_diagnostics",
			"lsp_hover",
			"lsp_references",
			"lsp_symbols",
		]);
		expect(loaded).toEqual([]);

		try {
			await tools.get("lsp_diagnostics")?.execute("id", { path: "good.txt" }, undefined, undefined, ctx);
			expect(loaded).toEqual(["vscode-languageserver-protocol"]);
		} finally {
			await handlers.get("session_shutdown")?.({}, ctx);
		}
	});
});
