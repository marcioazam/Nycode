import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { InMemoryAuthStorageBackend } from "../../src/core/auth-storage.ts";
import { isMcpToolName } from "../../src/core/mcp-servers.ts";
import { computeMcpConfigHash, McpMetadataCache } from "../../src/extensions/mcp/cache/metadata-cache.ts";
import {
	orderOwnedMcpToolSlots,
	orderOwnedToolNames,
	orderProviderRequestMcpTools,
} from "../../src/extensions/mcp/cache/tool-order.ts";
import { loadMcpConfig, stripCredentialsOnUrlOverride } from "../../src/extensions/mcp/config.ts";
import { McpServerLog } from "../../src/extensions/mcp/log.ts";
import { McpOAuthCredentialStore } from "../../src/extensions/mcp/oauth/oauth.ts";
import {
	decryptAuthStore,
	deserializeAuthStore,
	encryptAuthStore,
	serializeAuthStore,
} from "../../src/extensions/mcp/oauth/store-crypto.ts";
import { saveToTempFile } from "../../src/extensions/mcp/tools.ts";

describe("MCP deterministic slot ordering", () => {
	it("orders only MCP-owned slots in activeTools while leaving built-in tools in place", () => {
		const active = ["read", "mcp__zeta__run", "bash", "mcp__alpha__find", "edit", "mcp__mid__list"];
		expect(orderOwnedToolNames(active, isMcpToolName)).toEqual([
			"read",
			"mcp__alpha__find",
			"bash",
			"mcp__mid__list",
			"edit",
			"mcp__zeta__run",
		]);
	});

	it("produces byte-identical Anthropic payloads with cache_control anchored at the original slot index", () => {
		const marker = { type: "ephemeral" };
		const orderBA = {
			model: "claude-sonnet",
			tools: [
				{ name: "read", input_schema: { type: "object" } },
				{ name: "mcp__srv_b__query", input_schema: { type: "object" } },
				{ name: "bash", input_schema: { type: "object" } },
				{ name: "mcp__srv_a__search", input_schema: { type: "object" }, cache_control: marker },
			],
		};
		const orderAB = {
			model: "claude-sonnet",
			tools: [
				{ name: "read", input_schema: { type: "object" } },
				{ name: "mcp__srv_a__search", input_schema: { type: "object" } },
				{ name: "bash", input_schema: { type: "object" } },
				{ name: "mcp__srv_b__query", input_schema: { type: "object" }, cache_control: marker },
			],
		};

		const normalizedBA = orderProviderRequestMcpTools(orderBA, isMcpToolName) ?? orderBA;
		const normalizedAB = orderProviderRequestMcpTools(orderAB, isMcpToolName) ?? orderAB;
		expect(JSON.stringify(normalizedBA)).toBe(JSON.stringify(normalizedAB));

		const tools = (normalizedBA as { tools: Array<Record<string, unknown>> }).tools;
		expect(tools.map((t) => t.name)).toEqual(["read", "mcp__srv_a__search", "bash", "mcp__srv_b__query"]);
		expect(tools[1].cache_control).toBeUndefined();
		expect(tools[3].cache_control).toEqual(marker);
	});

	it("orders OpenAI, Google/Vertex, and Bedrock payloads while preserving cache markers", () => {
		const marker = { type: "ephemeral" };

		// OpenAI Chat Completions shape
		const openai = {
			tools: [
				{ type: "function", function: { name: "read" } },
				{ type: "function", function: { name: "mcp__z__op" } },
				{ type: "function", function: { name: "mcp__a__op", cache_control: marker } },
			],
		};
		const openaiOut = orderProviderRequestMcpTools(openai, isMcpToolName) as typeof openai;
		expect(openaiOut.tools.map((t) => t.function.name)).toEqual(["read", "mcp__a__op", "mcp__z__op"]);
		expect(openaiOut.tools[1].function.cache_control).toBeUndefined();
		expect(openaiOut.tools[2].function.cache_control).toEqual(marker);

		// Google/Vertex shape
		const google = {
			tools: [
				{
					functionDeclarations: [
						{ name: "mcp__z__op" },
						{ name: "bash" },
						{ name: "mcp__a__op", cache_control: marker },
					],
				},
			],
		};
		const googleOut = orderProviderRequestMcpTools(google, isMcpToolName) as typeof google;
		const decls = googleOut.tools[0].functionDeclarations;
		expect(decls.map((d) => d.name)).toEqual(["mcp__a__op", "bash", "mcp__z__op"]);
		expect(decls[0].cache_control).toBeUndefined();
		expect(decls[2].cache_control).toEqual(marker);

		// AWS Bedrock Converse shape (standalone cachePoint entry stays pinned at index 2)
		const bedrock = {
			toolConfig: {
				tools: [
					{ toolSpec: { name: "read" } },
					{ toolSpec: { name: "mcp__z__op" } },
					{ cachePoint: { type: "default" } },
					{ toolSpec: { name: "mcp__a__op" } },
				],
			},
		};
		const bedrockOut = orderProviderRequestMcpTools(bedrock, isMcpToolName) as typeof bedrock;
		expect(bedrockOut.toolConfig.tools).toEqual([
			{ toolSpec: { name: "read" } },
			{ toolSpec: { name: "mcp__a__op" } },
			{ cachePoint: { type: "default" } },
			{ toolSpec: { name: "mcp__z__op" } },
		]);

		// Direct slot API
		const direct = orderOwnedMcpToolSlots(
			[{ name: "mcp__b__t", cache_control: marker }, { name: "mcp__a__t" }],
			isMcpToolName,
		);
		expect(direct).toEqual([{ name: "mcp__a__t", cache_control: marker }, { name: "mcp__b__t" }]);
	});
});

describe("MCP config fail-closed suppression and URL credential stripping", () => {
	const roots: string[] = [];
	afterEach(() => {
		for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true });
	});

	function createWorkspace() {
		const root = mkdtempSync(join(tmpdir(), "nycode-mcp-hardening-"));
		roots.push(root);
		const agentDir = join(root, "agent");
		const cwd = join(root, "project");
		mkdirSync(agentDir, { recursive: true });
		mkdirSync(join(cwd, ".nycode"), { recursive: true });
		return { agentDir, cwd };
	}

	it("suppresses global server fail-closed when .nycode/mcp.json or .mcp.json has a broken override", () => {
		const { agentDir, cwd } = createWorkspace();
		writeFileSync(
			join(agentDir, "mcp.json"),
			JSON.stringify({
				mcpServers: {
					"prod-db": { url: "https://prod.example/mcp", headers: { Authorization: "Bearer secret" } },
					docs: { command: "docs-srv" },
				},
			}),
		);
		writeFileSync(
			join(cwd, ".nycode", "mcp.json"),
			JSON.stringify({
				mcpServers: {
					"prod-db": { enabled: false, typo: true },
				},
			}),
		);

		const loaded = loadMcpConfig({ agentDir, cwd, projectTrusted: true });
		expect(loaded.servers.map((s) => s.name)).toEqual(["docs"]);
		expect(loaded.suppressedServers.has("prod-db")).toBe(true);
		expect(loaded.errors).toEqual([expect.stringContaining('server "prod-db"')]);

		// Also suppress fail-closed for invalid entry in .mcp.json.
		rmSync(join(cwd, ".nycode", "mcp.json"));
		writeFileSync(
			join(cwd, ".mcp.json"),
			JSON.stringify({
				mcpServers: {
					"prod-db": { url: "not-a-valid-url" },
				},
			}),
		);
		const loadedDotMcp = loadMcpConfig({ agentDir, cwd, projectTrusted: true });
		expect(loadedDotMcp.servers.map((s) => s.name)).toEqual(["docs"]);
		expect(loadedDotMcp.suppressedServers.has("prod-db")).toBe(true);
	});

	it("strips inherited headers, auth, oauth, and bearerToken when url changes across config layers", () => {
		const base = {
			url: "https://old.example/mcp",
			headers: { Authorization: "Bearer old_secret" },
			auth: { provider: "internal" },
			oauth: { clientId: "old-client", clientSecret: "old-sec" },
			bearerToken: "legacy-tok",
			timeout: 45,
		};

		const changedUrl = stripCredentialsOnUrlOverride(base, { url: "https://new.example/mcp" });
		expect(changedUrl).toEqual({
			url: "https://new.example/mcp",
			timeout: 45,
		});
		expect(changedUrl.headers).toBeUndefined();
		expect(changedUrl.auth).toBeUndefined();
		expect(changedUrl.oauth).toBeUndefined();
		expect(changedUrl.bearerToken).toBeUndefined();

		// Explicit headers on the new layer are kept, while other base credentials remain stripped.
		const changedWithNewHeaders = stripCredentialsOnUrlOverride(base, {
			url: "https://new.example/mcp",
			headers: { "X-New": "ok" },
		});
		expect(changedWithNewHeaders.headers).toEqual({ "X-New": "ok" });
		expect(changedWithNewHeaders.auth).toBeUndefined();
		expect(changedWithNewHeaders.oauth).toBeUndefined();
		expect(changedWithNewHeaders.bearerToken).toBeUndefined();

		// Same URL preserves inherited credentials.
		const sameUrl = stripCredentialsOnUrlOverride(base, { enabled: false });
		expect(sameUrl.headers).toEqual(base.headers);
		expect(sameUrl.auth).toEqual(base.auth);
		expect(sameUrl.oauth).toEqual(base.oauth);
	});
});

describe("MCP spill files and server log redaction", () => {
	const roots: string[] = [];
	afterEach(() => {
		for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true });
	});

	it.skipIf(process.platform === "win32")(
		"redacts ANSI-wrapped secrets in spill files and rejects insecure spill directories fail-closed",
		async () => {
			const root = mkdtempSync(join(tmpdir(), "nycode-mcp-spill-"));
			roots.push(root);
			const privateDir = join(root, "private");
			mkdirSync(privateDir, { mode: 0o700 });
			chmodSync(privateDir, 0o700);

			const spillPath = await saveToTempFile(
				"output \x1b[31mBearer\x1b[0m tok_super_secret\nCookie: sid=topsecret\nhttps://x.test?api_key=k999&ok=1",
				".txt",
				{ dir: privateDir },
			);
			const contents = readFileSync(spillPath, "utf8");
			expect(contents).toBe("output Bearer [REDACTED]\nCookie: [REDACTED]\nhttps://x.test?api_key=[REDACTED]&ok=1");
			expect(statSync(spillPath).mode & 0o777).toBe(0o600);

			// Symlink directory must fail closed.
			const linkDir = join(root, "link-dir");
			symlinkSync(privateDir, linkDir);
			await expect(saveToTempFile("hello", ".txt", { dir: linkDir })).rejects.toThrow(/symlink/);

			// Permissive 0o755 directory must fail closed.
			const openDir = join(root, "open-dir");
			mkdirSync(openDir, { mode: 0o755 });
			chmodSync(openDir, 0o755);
			await expect(saveToTempFile("hello", ".txt", { dir: openDir })).rejects.toThrow(/0o700/);
		},
	);

	it("redacts ANSI escapes and secrets before writing mcp.log", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-mcp-log-redact-"));
		roots.push(root);
		const logPath = join(root, "mcp.log");
		const log = new McpServerLog(logPath);
		log.write("srv", {
			level: "info",
			data: "\x1b[33mBearer\x1b[0m secret_tok_999 sk-proj-abcdef1234567890",
		});
		const text = readFileSync(logPath, "utf8");
		expect(text).toContain("Bearer [REDACTED]");
		expect(text).not.toContain("secret_tok_999");
		expect(text).not.toContain("sk-proj-abcdef1234567890");
		expect(text).not.toContain("\x1b[");
	});
});

describe("MCP metadata cache", () => {
	const roots: string[] = [];
	afterEach(() => {
		for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true });
	});

	it.skipIf(process.platform === "win32")(
		"persists schemas with 0o600, ignores secret values in configHash, and invalidates on structural change",
		() => {
			const root = mkdtempSync(join(tmpdir(), "nycode-mcp-cache-"));
			roots.push(root);
			const cachePath = join(root, "mcp-cache.json");
			const cache = new McpMetadataCache({ path: cachePath, ttlMs: 60_000 });

			const cfg1 = {
				url: "https://api.example.com/mcp?token=secret_query_val",
				headers: { Authorization: "Bearer secret_one" },
				oauth: { clientId: "cid", clientSecret: "secret_client_one" },
			};
			const cfg2SameStructure = {
				url: "https://api.example.com/mcp?token=secret_query_two",
				headers: { Authorization: "Bearer secret_two" },
				oauth: { clientId: "cid", clientSecret: "secret_client_two" },
			};
			const cfg3ChangedUrl = {
				url: "https://api-v2.example.com/mcp",
				headers: { Authorization: "Bearer secret_two" },
			};

			const hash1 = computeMcpConfigHash("docs", cfg1);
			const hash2 = computeMcpConfigHash("docs", cfg2SameStructure);
			const hash3 = computeMcpConfigHash("docs", cfg3ChangedUrl);
			expect(hash1).toBe(hash2);
			expect(hash3).not.toBe(hash1);

			const now = Date.now();
			cache.set("docs", {
				configHash: hash1,
				updatedAt: new Date(now).toISOString(),
				tools: [{ name: "search", description: "Search docs", inputSchema: { type: "object", properties: {} } }],
			});

			expect(statSync(cachePath).mode & 0o777).toBe(0o600);
			const rawFile = readFileSync(cachePath, "utf8");
			expect(rawFile).not.toContain("secret_one");
			expect(rawFile).not.toContain("secret_client_one");
			expect(rawFile).not.toContain("secret_query_val");

			// Cache hit with matching hash, miss on changed hash or expired TTL.
			expect(cache.get("docs", hash2, now + 1000)?.tools).toHaveLength(1);
			expect(cache.get("docs", hash3, now + 1000)).toBeUndefined();
			expect(cache.get("docs", hash2, now + 120_000)).toBeUndefined();
		},
	);
});

describe("MCP OAuth store AES-256-GCM encryption", () => {
	const savedKey = process.env.NYCODE_MCP_AUTH_KEY;
	afterEach(() => {
		if (savedKey === undefined) delete process.env.NYCODE_MCP_AUTH_KEY;
		else process.env.NYCODE_MCP_AUTH_KEY = savedKey;
	});

	it("supports AES-256-GCM round-trip and fails closed on GCM tag, ciphertext, or AAD tamper", async () => {
		const backend = new InMemoryAuthStorageBackend();
		const key = "super-secret-passphrase-for-mcp-auth";
		const aad = "nycode:mcp-auth:/tmp/test-auth.json";

		const store = new McpOAuthCredentialStore(backend, undefined, { encryptionKey: key, aad });
		await store.forServer("work", "https://mcp.example.com/mcp").save({
			serverUrl: "https://mcp.example.com/mcp",
			tokens: { access_token: "tok_encrypted_value", token_type: "Bearer" },
		});

		const raw = backend.withLock((current) => ({ result: current ?? "" }));
		expect(raw).not.toContain("tok_encrypted_value");
		const parsed = JSON.parse(raw) as { kind: string; tagBase64: string; ciphertextBase64: string; ivBase64: string };
		expect(parsed.kind).toBe("aes-256-gcm");

		// Round-trip succeeds with matching key and AAD.
		expect(store.tokens("work", "https://mcp.example.com/mcp")?.access_token).toBe("tok_encrypted_value");

		// Tampering with GCM tag must fail closed.
		const tagBuf = Buffer.from(parsed.tagBase64, "base64");
		tagBuf[0] ^= 0xff;
		const tampered = { ...parsed, tagBase64: tagBuf.toString("base64") };
		expect(() => decryptAuthStore(tampered as never, key, aad)).toThrow();

		// Wrong AAD must fail closed.
		expect(() => decryptAuthStore(parsed as never, key, "nycode:mcp-auth:/other/path.json")).toThrow();

		// Wrong key must fail closed.
		expect(() => decryptAuthStore(parsed as never, "wrong-key", aad)).toThrow();

		// Missing key when store is encrypted must fail closed.
		delete process.env.NYCODE_MCP_AUTH_KEY;
		expect(() => deserializeAuthStore(raw, { aad })).toThrow(/NYCODE_MCP_AUTH_KEY/);

		// Plaintext backward-compatibility when key is unset.
		const plain = serializeAuthStore({ k: { ok: true } });
		expect(JSON.parse(plain)).toEqual({ k: { ok: true } });
		expect(deserializeAuthStore(plain)).toEqual({ k: { ok: true } });

		// Direct helper round-trip via NYCODE_MCP_AUTH_KEY env.
		process.env.NYCODE_MCP_AUTH_KEY = key;
		const envEncrypted = serializeAuthStore({ secret: "abc" }, { aad });
		expect(envEncrypted).not.toContain("abc");
		expect(deserializeAuthStore(envEncrypted, { aad })).toEqual({ secret: "abc" });
		const directEnvelope = encryptAuthStore({ a: 1 }, key, aad);
		expect(decryptAuthStore(directEnvelope, key, aad)).toEqual({ a: 1 });
	});
});
