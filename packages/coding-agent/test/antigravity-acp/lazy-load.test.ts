import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

const fakeAgent = fileURLToPath(new URL("fixtures/fake-agent.mjs", import.meta.url));
const HEAVY = [
	"zod",
	"unzipper",
	"@modelcontextprotocol/sdk/server/index.js",
	"@modelcontextprotocol/sdk/server/streamableHttp.js",
	"@agentclientprotocol/sdk/unstable",
] as const;

afterEach(() => {
	vi.resetModules();
	vi.doUnmock("../../src/extensions/antigravity-acp/acp/setup/setup.ts");
	for (const specifier of HEAVY) vi.doUnmock(specifier);
	delete (globalThis as Record<symbol, unknown>)[Symbol.for("nycode:antigravity-acp:runtime")];
});

/** Fresh module registry where every heavy dependency records its first import. */
function trackHeavyImports(): string[] {
	vi.resetModules();
	const loaded: string[] = [];
	for (const specifier of HEAVY) {
		vi.doMock(specifier, async (importOriginal) => {
			loaded.push(specifier);
			return importOriginal();
		});
	}
	return loaded;
}

describe("antigravity-acp startup path", () => {
	it("registers the provider and the permission tool without loading zod, unzipper, the MCP SDK or the ACP SDK", async () => {
		const loaded = trackHeavyImports();
		const { createFakeExtensionApi } = await import("./helpers/fake-extension-api.ts");
		const { registerAntigravityAcp } = await import("../../src/extensions/antigravity-acp/index.ts");
		const fake = createFakeExtensionApi(new Map());
		registerAntigravityAcp(fake.api, () => {
			throw new Error("no connection is opened at registration");
		});
		expect(fake.providers.map((provider) => provider.id)).toEqual(["antigravity-acp"]);
		expect(fake.tools.has("antigravity_acp_permission")).toBe(true);
		expect([...fake.commands.keys()].sort()).toEqual(["antigravity-acp", "gemini-acp"]);
		expect(loaded).toEqual([]);
	});

	it("loads the real connection (ACP SDK, zod) on first use only", async () => {
		const loaded = trackHeavyImports();
		// The runtime install is not under test: skip the download and keep the rest of setup.ts.
		vi.doMock("../../src/extensions/antigravity-acp/acp/setup/setup.ts", async (importOriginal) =>
			Object.assign({}, await importOriginal(), { ensureAntigravityAcpReady: async () => undefined }),
		);
		const { AntigravityRuntime } = await import("../../src/extensions/antigravity-acp/runtime/runtime.ts");
		class Probe extends AntigravityRuntime {
			async open() {
				await this.ensureAgentReady();
				return this.createConnection({ cwd: process.cwd(), command: process.execPath, args: [fakeAgent] });
			}
		}
		const runtime = new Probe();
		expect(loaded).toEqual([]);
		const connection = await runtime.open();
		try {
			const { AntigravityAcpConnection } = await import(
				"../../src/extensions/antigravity-acp/acp/protocol/connection.ts"
			);
			expect(connection).toBeInstanceOf(AntigravityAcpConnection);
			expect(loaded).toContain("@agentclientprotocol/sdk/unstable");
			expect(loaded).toContain("zod");
		} finally {
			await connection.close();
			await runtime.close();
		}
	});

	it("keeps the unzipper entry point the lazy extractor destructures", async () => {
		const { Open } = await import("unzipper");
		expect(typeof Open.file).toBe("function");
	});
});
