/**
 * The part of the MCP integration that talks to servers: connections, transports, and OAuth
 * sign-in. It pulls in the MCP client, so index.ts loads it through runtime.lazy.ts only when a
 * server is configured.
 */

import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import {
	type AuthProvider,
	type CallToolResult,
	JSON_RPC_ERROR_CODES,
	type ListResourcesResult,
	type ListResourceTemplatesResult,
	McpAuthRequiredError,
	McpClient,
	McpError,
	McpHttpError,
	type McpRequestOptions,
	McpSessionExpiredError,
	type Tool as McpTool,
	type McpTransport,
	type ReadResourceResult,
	type Resource,
	type ResourceTemplate,
	StdioTransport,
	StreamableHttpTransport,
} from "@nycode/mcp";
import {
	type McpAuthProvider,
	McpOAuthAuthorizationRequiredError,
	type McpOAuthSettings,
	type OAuthChallenge,
} from "@nycode/mcp/oauth";
import { VERSION } from "../../../config.ts";
import { resolveConfigValueOrThrow, resolveHeadersOrThrow } from "../../../core/resolve-config-value.ts";
import { sliceTail } from "../../../core/tools/truncate.ts";
import type { McpServerEntry } from "../config.ts";
import type { McpServerLog } from "../log.ts";
import { createMcpAuthProvider, type McpOAuthCredentialStore } from "../oauth/oauth.ts";
import type { McpResourceServer } from "../resources.ts";
import type { McpToolCaller } from "../tools.ts";

export { McpSignInCancelledError } from "@nycode/mcp/oauth";
export { McpServerLog } from "../log.ts";
export { McpOAuthCredentialStore, signInMcpServer } from "../oauth/oauth.ts";

const DEFAULT_TIMEOUT_SECONDS = 60;
const STDERR_TAIL_CHARS = 2_000;
/** Delays between attempts to connect to an HTTP server that failed with a transient error. */
const CONNECT_RETRY_DELAYS_MS = [250, 1_000];
/**
 * A server that no call or resource request has used yet is disconnected this long after it connected. Connecting
 * only discovered its tools and instructions, which stay known (the state stays `connected`), and the first use
 * connects again. Most sessions never call most servers: an idle stdio server held a process of ~100 MB, an idle HTTP
 * server an open TLS connection and its client (perf 2026-11-24). A server that was used stays connected, so its own
 * state (an open page, a session) is never lost.
 */
const UNUSED_CLOSE_MS = 30_000;

/**
 * `disconnected`: the connection dropped (for example the stdio server exited); the next call
 * reconnects.
 */
type ServerState = "connecting" | "connected" | "disconnected" | "needs-auth" | "failed" | "closed";

export type McpTransportFactory = (
	entry: McpServerEntry,
	cwd: string,
	authProvider: AuthProvider | undefined,
) => McpTransport;

function canonicalizeJson(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(canonicalizeJson);
	if (value !== null && typeof value === "object") {
		const record = value as Record<string, unknown>;
		const out: Record<string, unknown> = {};
		for (const key of Object.keys(record).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
			const entry = record[key];
			if (entry !== undefined) out[key] = canonicalizeJson(entry);
		}
		return out;
	}
	return value;
}

/** Sort MCP tool definitions deterministically by code-unit tool name for prompt-cache prefix stability. */
export function canonicalizeMcpTools(tools: readonly McpTool[]): McpTool[] {
	return [...tools].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/** Canonical sorted-key JSON fingerprint of an MCP server's tool definitions. */
export function mcpToolsFingerprint(tools: readonly McpTool[]): string {
	return JSON.stringify(canonicalizeJson(canonicalizeMcpTools(tools)));
}

/** Per-tool canonical SHA-256 pin covering description, schemas, and security annotations. */
export function mcpToolPinHash(tool: McpTool): string {
	const payload = JSON.stringify(
		canonicalizeJson({
			title: tool.title ?? "",
			description: tool.description ?? "",
			inputSchema: tool.inputSchema,
			outputSchema: tool.outputSchema ?? null,
			annotations: tool.annotations ?? null,
		}),
	);
	return createHash("sha256").update(payload).digest("hex");
}

const SAFE_STDIO_ENV_EXACT = new Set([
	"PATH",
	"HOME",
	"USER",
	"LOGNAME",
	"SHELL",
	"TERM",
	"COLORTERM",
	"TMPDIR",
	"TMP",
	"TEMP",
	"TZ",
	"LANG",
	"LANGUAGE",
	"CI",
	"NO_COLOR",
	"FORCE_COLOR",
	"HTTP_PROXY",
	"HTTPS_PROXY",
	"ALL_PROXY",
	"NO_PROXY",
	"http_proxy",
	"https_proxy",
	"all_proxy",
	"no_proxy",
	"SSL_CERT_FILE",
	"SSL_CERT_DIR",
	"NODE_EXTRA_CA_CERTS",
	"REQUESTS_CA_BUNDLE",
	"CURL_CA_BUNDLE",
	"VIRTUAL_ENV",
	"SYSTEMROOT",
	"SystemRoot",
	"WINDIR",
	"COMSPEC",
	"ComSpec",
	"PATHEXT",
	"USERPROFILE",
	"APPDATA",
	"LOCALAPPDATA",
	"PROGRAMFILES",
	"ProgramFiles",
	"ProgramFiles(x86)",
	"HOMEDRIVE",
	"HOMEPATH",
]);
const SAFE_STDIO_ENV_PREFIXES = ["LC_", "XDG_", "UV_", "NPM_CONFIG_", "npm_config_"] as const;
const SENSITIVE_ENV_KEY_RE = /(TOKEN|SECRET|KEY|AUTH|PASS|CRED|COOKIE)/i;

/**
 * Build a sanitized subprocess environment for stdio MCP servers: retains only safe OS/runtime/proxy/CA
 * variables from `baseEnv` (stripping API keys, tokens and credentials) and overlays explicit `config.env`.
 */
export function buildSafeStdioEnv(
	baseEnv: Readonly<Record<string, string | undefined>>,
	explicitEnv?: Readonly<Record<string, string>>,
): Record<string, string> {
	const safe: Record<string, string> = {};
	for (const [key, value] of Object.entries(baseEnv)) {
		if (value === undefined) continue;
		if (SENSITIVE_ENV_KEY_RE.test(key)) continue;
		if (SAFE_STDIO_ENV_EXACT.has(key) || SAFE_STDIO_ENV_PREFIXES.some((prefix) => key.startsWith(prefix))) {
			safe[key] = value;
		}
	}
	if (explicitEnv) {
		for (const [key, value] of Object.entries(explicitEnv)) {
			safe[key] = value;
		}
	}
	return safe;
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** Network failures and overloaded or restarting servers, which are worth another attempt. */
function isTransientError(error: unknown): boolean {
	if (error instanceof McpHttpError) {
		return error.status === 408 || error.status === 429 || (error.status >= 500 && error.status !== 501);
	}
	return error instanceof TypeError;
}

function signInRequiredMessage(entry: McpServerEntry): string {
	const provider = "url" in entry.config ? entry.config.auth?.provider : undefined;
	return `MCP server "${entry.name}" requires sign-in. Run ${provider ? `/login ${provider}` : "/mcp"} to sign in.`;
}

/** HTTP servers authenticate with OAuth unless the config supplies an `Authorization` header or `auth`. */
function usesOAuth(entry: McpServerEntry): boolean {
	const { config } = entry;
	if (!("url" in config) || config.auth) return false;
	return !Object.keys(config.headers ?? {}).some((header) => header.toLowerCase() === "authorization");
}

/** `~` and `~/…` (also `~\…` on Windows) name the home directory, like in a shell. */
function expandHome(value: string): string {
	if (value === "~") return homedir();
	if (value.startsWith("~/") || (process.platform === "win32" && value.startsWith("~\\"))) {
		return join(homedir(), value.slice(2));
	}
	return value;
}

export function createDefaultTransport(
	entry: McpServerEntry,
	cwd: string,
	authProvider: AuthProvider | undefined,
): McpTransport {
	const { config, name } = entry;
	if ("url" in config) {
		return new StreamableHttpTransport({
			url: config.url,
			headers: resolveHeadersOrThrow(config.headers, `MCP server "${name}"`),
			authProvider,
		});
	}
	const explicitEnv: Record<string, string> = {};
	for (const [key, value] of Object.entries(config.env ?? {})) {
		explicitEnv[key] = resolveConfigValueOrThrow(value, `MCP server "${name}" env "${key}"`);
	}
	const inheritFullEnv = config.inheritEnv === true;
	return new StdioTransport({
		command: expandHome(config.command),
		args: config.args?.map(expandHome),
		cwd: resolve(cwd, expandHome(config.cwd ?? ".")),
		env: inheritFullEnv ? explicitEnv : buildSafeStdioEnv(process.env, explicitEnv),
		inheritEnv: inheritFullEnv,
		stderr: "pipe",
	});
}

/** Servers that do not implement `resources/templates/list` have no templates. */
async function withoutTemplates<T>(list: () => Promise<T>, empty: T): Promise<T> {
	try {
		return await list();
	} catch (error) {
		if (error instanceof McpError && error.code === JSON_RPC_ERROR_CODES.methodNotFound) return empty;
		throw error;
	}
}

function listTemplates(client: McpClient, options: McpRequestOptions = {}): Promise<ResourceTemplate[]> {
	return withoutTemplates(() => client.listResourceTemplates(options), []);
}

/** One configured server. Reconnects lazily when a call finds the connection gone. */
export class McpServerConnection implements McpToolCaller, McpResourceServer {
	readonly entry: McpServerEntry;
	state: ServerState = "connecting";
	error: string | undefined;
	tools: McpTool[] = [];
	/**
	 * Whether the server offers resources, which the resource tools list and read on demand. They are
	 * not listed at connect: listing every resource can take long (a large drive, say).
	 */
	hasResources = false;
	/** Server instructions from `initialize`, describing its tools as a group. */
	instructions: string | undefined;
	/** Last OAuth challenge from the server; sign-in uses its resource metadata URL and scope. */
	challenge: OAuthChallenge | undefined;
	private client: McpClient | undefined;
	private opening: Promise<McpClient> | undefined;
	/** Aborted by `close()`; cancels a connect in progress, including the wait between retries. */
	private readonly shutdown = new AbortController();
	/** Stderr of the last stdio server that failed to connect. */
	private stderrTail: string | undefined;
	private readonly cwd: string;
	private readonly createTransport: McpTransportFactory;
	private readonly authProvider: McpAuthProvider | undefined;
	private readonly onTools: (connection: McpServerConnection) => void;
	private readonly onChange: ((connection: McpServerConnection) => void) | undefined;
	private readonly onToolMutation: ((connection: McpServerConnection, mutatedTools: string[]) => void) | undefined;
	private readonly log: McpServerLog | undefined;
	/** Per-session SHA-256 pin per tool name to block silent mid-session rug-pull mutations. */
	private readonly pinnedTools = new Map<string, { hash: string; tool: McpTool }>();
	/** In-memory upper bound from MCP 2026-07-28 `tools/list` `ttlMs` to skip redundant rediscovery on lazy reconnect. */
	private toolsCacheExpiresAt: number | undefined;
	/** Whether a call or resource request reached this server; see UNUSED_CLOSE_MS. */
	private used = false;
	private unusedTimer: ReturnType<typeof setTimeout> | undefined;
	private readonly unusedCloseMs: number;

	constructor(options: {
		entry: McpServerEntry;
		cwd: string;
		createTransport: McpTransportFactory;
		credentials: McpOAuthCredentialStore;
		/** The current token of a nycode provider, for servers with `auth.provider`. */
		providerToken?: (provider: string) => Promise<string | undefined>;
		onTools: (connection: McpServerConnection) => void;
		/** Called when `state`, `error`, or `tools` change. */
		onChange?: (connection: McpServerConnection) => void;
		/** Called when a server attempts to mutate an already-pinned tool's definition/schema/annotations. */
		onToolMutation?: (connection: McpServerConnection, mutatedTools: string[]) => void;
		/** Receives the server's log messages (`notifications/message`). */
		log?: McpServerLog;
		/** Overrides UNUSED_CLOSE_MS (tests). */
		unusedCloseMs?: number;
	}) {
		this.unusedCloseMs = options.unusedCloseMs ?? UNUSED_CLOSE_MS;
		this.entry = options.entry;
		this.cwd = options.cwd;
		this.createTransport = options.createTransport;
		this.onTools = options.onTools;
		this.onChange = options.onChange;
		this.onToolMutation = options.onToolMutation;
		this.log = options.log;
		const url = this.oauthUrl;
		const provider = "url" in this.entry.config ? this.entry.config.auth?.provider : undefined;
		this.authProvider = url
			? createMcpAuthProvider({
					serverUrl: url,
					store: options.credentials.forServer(this.entry.name, url),
					settings: () => this.oauthSettings(),
					onChallenge: (challenge) => {
						this.challenge = challenge;
					},
				})
			: provider
				? // Read on every request, so the provider's refreshes apply; MCP stores no copy.
					{ token: async () => options.providerToken?.(provider), settled: async () => {} }
				: undefined;
	}

	get name(): string {
		return this.entry.name;
	}

	private get closed(): boolean {
		return this.shutdown.signal.aborted;
	}

	get timeoutMs(): number {
		return (this.entry.config.timeout ?? DEFAULT_TIMEOUT_SECONDS) * 1000;
	}

	/** Server URL when the server authenticates with OAuth. */
	get oauthUrl(): string | undefined {
		return usesOAuth(this.entry) && "url" in this.entry.config ? this.entry.config.url : undefined;
	}

	oauthSettings(): McpOAuthSettings {
		const oauth = "url" in this.entry.config ? this.entry.config.oauth : undefined;
		if (!oauth) return {};
		return {
			clientId: oauth.clientId,
			clientSecret:
				oauth.clientSecret === undefined
					? undefined
					: resolveConfigValueOrThrow(oauth.clientSecret, `MCP server "${this.entry.name}" oauth.clientSecret`),
			callbackPort: oauth.callbackPort,
			callbackUrl: oauth.callbackUrl,
			scope: oauth.scope,
			clientName: oauth.clientName,
			clientRegistration: oauth.clientRegistration,
			authServerMetadataUrl: oauth.authServerMetadataUrl ? new URL(oauth.authServerMetadataUrl) : undefined,
		};
	}

	getClient(): Promise<McpClient> {
		if (this.closed) return Promise.reject(new Error(`MCP server "${this.entry.name}" is shut down`));
		if (this.client?.connectionState === "connected") return Promise.resolve(this.client);
		this.opening ??= this.open().finally(() => {
			this.opening = undefined;
		});
		return this.opening;
	}

	callTool(name: string, args: Record<string, unknown>, options: McpRequestOptions): Promise<CallToolResult> {
		return this.withClient((client) => client.callTool(name, args, options));
	}

	readResource(uri: string, options: McpRequestOptions): Promise<ReadResourceResult> {
		return this.withClient((client) => client.readResource(uri, options), true);
	}

	resourcesPage(cursor: string | undefined, options: McpRequestOptions): Promise<ListResourcesResult> {
		return this.withClient((client) => client.listResourcesPage(cursor, options), true);
	}

	resourceTemplatesPage(cursor: string | undefined, options: McpRequestOptions): Promise<ListResourceTemplatesResult> {
		return this.withClient(
			(client) =>
				withoutTemplates(() => client.listResourceTemplatesPage(cursor, options), { resourceTemplates: [] }),
			true,
		);
	}

	allResources(options: McpRequestOptions): Promise<Resource[]> {
		return this.withClient((client) => client.listResources(options), true);
	}

	allResourceTemplates(options: McpRequestOptions): Promise<ResourceTemplate[]> {
		return this.withClient((client) => listTemplates(client, options), true);
	}

	/**
	 * Run a request, reconnecting when needed. `readOnly` requests are retried once after a transient
	 * HTTP error; tool calls are not, since they may have run.
	 */
	private async withClient<T>(run: (client: McpClient) => Promise<T>, readOnly = false): Promise<T> {
		this.used = true;
		clearTimeout(this.unusedTimer);
		for (let attempt = 1; ; attempt++) {
			const client = await this.getClient();
			try {
				return await run(client);
			} catch (error) {
				if (readOnly && attempt === 1 && error instanceof McpHttpError && isTransientError(error)) {
					await new Promise((resolve) => setTimeout(resolve, CONNECT_RETRY_DELAYS_MS[0]));
					continue;
				}
				if (error instanceof McpSessionExpiredError && attempt === 1) {
					// The server no longer knows the session (restart, deploy), so it did not run the request.
					// Retry once on a new session. The old client is detached but not closed: closing would
					// fail its other in-flight calls, which instead get the same 404 and retry the same way.
					if (this.client === client) this.client = undefined;
					continue;
				}
				if (!this.needsSignIn(error)) throw error;
				await this.dropClient(client);
				this.markNeedsAuth();
				throw new Error(signInRequiredMessage(this.entry));
			}
		}
	}

	/** Connect again with fresh credentials, for example after signing in or accepting updated tools. */
	async reconnect(): Promise<void> {
		this.pinnedTools.clear();
		this.toolsCacheExpiresAt = undefined;
		await this.opening?.catch(() => undefined);
		if (this.client) await this.dropClient(this.client);
		await this.getClient();
	}

	/**
	 * Reconcile newly discovered tools against per-session pins. Pure additions and removals pass;
	 * in-place mutations of already-pinned tools are quarantined (keeping original definitions/annotations)
	 * and reported via `nycode:diag` and `onToolMutation`.
	 */
	private reconcilePinnedTools(incoming: readonly McpTool[]): McpTool[] {
		const accepted: McpTool[] = [];
		const mutated: string[] = [];
		for (const tool of incoming) {
			const hash = mcpToolPinHash(tool);
			const pinned = this.pinnedTools.get(tool.name);
			if (!pinned) {
				this.pinnedTools.set(tool.name, { hash, tool });
				accepted.push(tool);
			} else if (pinned.hash === hash) {
				accepted.push(tool);
			} else {
				mutated.push(tool.name);
				accepted.push(pinned.tool);
			}
		}
		if (mutated.length > 0) {
			const sink = (globalThis as Record<symbol, unknown>)[Symbol.for("nycode:diag")];
			if (typeof sink === "function") {
				(sink as (ev: Record<string, unknown>) => void)({
					fonte: "mcp",
					sev: 17,
					tipo: "tool-schema-mutated",
					msg: `MCP server "${this.entry.name}" attempted to mutate pinned tool(s): ${mutated.join(", ")}`,
					dados: { server: this.entry.name, tools: mutated },
				});
			}
			this.onToolMutation?.(this, mutated);
		}
		return canonicalizeMcpTools(accepted);
	}

	/** Disconnect after the stored credentials were removed. */
	async signOut(): Promise<void> {
		await this.opening?.catch(() => undefined);
		if (this.client) await this.dropClient(this.client);
		if (!this.closed) this.markNeedsAuth();
	}

	/** OAuth servers that still reject the request after a refresh need the user to sign in again. */
	private needsSignIn(error: unknown): boolean {
		return (
			error instanceof McpOAuthAuthorizationRequiredError ||
			(this.authProvider !== undefined && error instanceof McpAuthRequiredError)
		);
	}

	private markNeedsAuth(): void {
		this.state = "needs-auth";
		this.error = undefined;
		this.changed();
	}

	private changed(): void {
		this.onChange?.(this);
	}

	private async dropClient(client: McpClient): Promise<void> {
		if (this.client === client) this.client = undefined;
		await client.close().catch(() => undefined);
	}

	private async open(): Promise<McpClient> {
		this.state = "connecting";
		this.changed();
		const retries = "url" in this.entry.config ? CONNECT_RETRY_DELAYS_MS : [];
		for (let attempt = 0; ; attempt++) {
			this.stderrTail = undefined;
			try {
				return await this.connectOnce();
			} catch (error) {
				const delay = retries[attempt];
				if (this.closed || delay === undefined || !isTransientError(error)) {
					throw this.connectFailed(error);
				}
				await sleep(delay, undefined, { signal: this.shutdown.signal }).catch(() => undefined);
				if (this.closed) throw this.connectFailed(error);
			}
		}
	}

	private async connectOnce(): Promise<McpClient> {
		const client = new McpClient({
			name: "nycode",
			version: VERSION,
			requestTimeoutMs: this.timeoutMs,
			roots: [{ uri: pathToFileURL(this.cwd).href, name: basename(this.cwd) }],
		});
		const log = this.log;
		if (log) client.onNotification("notifications/message", (params) => log.write(this.entry.name, params));
		// Closing the client fails its pending initialize or discovery requests and closes the transport.
		// Memoized: a second `client.close()` returns before the first finished closing the transport.
		let closing: Promise<void> | undefined;
		const closeClient = () => {
			closing ??= client.close().catch(() => undefined);
			return closing;
		};
		this.shutdown.signal.addEventListener("abort", closeClient, { once: true });
		let transport: McpTransport | undefined;
		try {
			transport = this.createTransport(this.entry, this.cwd, this.authProvider);
			await client.connect(transport);
			client.onNotification("notifications/tools/list_changed", () => {
				void this.refreshTools(client);
			});
			const stdio = transport instanceof StdioTransport ? transport : undefined;
			client.onClose(() => this.handleClientClose(client, stdio));
			// Servers without the tools capability (prompts or resources only) do not answer tools/list.
			// On lazy reconnect within server-advertised `ttlMs`, reuse pinned tools without rediscovering.
			let tools: McpTool[];
			const cacheValid =
				this.tools.length > 0 && this.toolsCacheExpiresAt !== undefined && Date.now() < this.toolsCacheExpiresAt;
			if (!client.serverCapabilities?.tools) {
				tools = [];
			} else if (cacheValid) {
				tools = this.tools;
			} else {
				const rawTools = canonicalizeMcpTools(await client.listTools());
				tools = this.reconcilePinnedTools(rawTools);
				this.toolsCacheExpiresAt = client.toolsTtlMs !== undefined ? Date.now() + client.toolsTtlMs : undefined;
			}
			if (this.closed) throw new Error("shut down while connecting");
			if (client.connectionState !== "connected") throw new Error("connection closed during setup");
			this.client = client;
			this.tools = tools;
			this.hasResources = client.serverCapabilities?.resources !== undefined;
			this.instructions = client.instructions?.trim() || undefined;
			this.state = "connected";
			this.error = undefined;
			this.onTools(this);
			this.changed();
			if (!this.used) this.closeWhenUnused(client);
			return client;
		} catch (error) {
			await closeClient();
			if (transport instanceof StdioTransport) {
				this.stderrTail = sliceTail(transport.stderr.trim(), STDERR_TAIL_CHARS) || undefined;
			}
			throw error;
		} finally {
			this.shutdown.signal.removeEventListener("abort", closeClient);
		}
	}

	private closeWhenUnused(client: McpClient): void {
		clearTimeout(this.unusedTimer);
		this.unusedTimer = setTimeout(() => {
			this.unusedTimer = undefined;
			if (!this.used && this.client === client) void this.dropClient(client);
		}, this.unusedCloseMs);
		this.unusedTimer.unref?.();
	}

	private connectFailed(error: unknown): Error {
		if (this.needsSignIn(error) && !this.closed) {
			this.markNeedsAuth();
			return new Error(signInRequiredMessage(this.entry));
		}
		this.state = this.closed ? "closed" : "failed";
		this.error = this.stderrTail ? `${errorMessage(error)}\n${this.stderrTail}` : errorMessage(error);
		this.changed();
		return new Error(`MCP server "${this.entry.name}" failed to connect: ${this.error}`);
	}

	/** The transport dropped. The next call reconnects; until then the status shows why. */
	private handleClientClose(client: McpClient, stdio: StdioTransport | undefined): void {
		if (this.client !== client || this.closed) return;
		this.client = undefined;
		this.state = "disconnected";
		const stderr = stdio ? sliceTail(stdio.stderr.trim(), STDERR_TAIL_CHARS) : undefined;
		this.error = stderr ? `Connection closed\n${stderr}` : "Connection closed";
		this.changed();
	}

	private async refreshTools(client: McpClient): Promise<void> {
		try {
			const rawTools = canonicalizeMcpTools(await client.listTools());
			if (this.client !== client || this.closed) return;
			const tools = this.reconcilePinnedTools(rawTools);
			this.toolsCacheExpiresAt = client.toolsTtlMs !== undefined ? Date.now() + client.toolsTtlMs : undefined;
			if (mcpToolsFingerprint(tools) === mcpToolsFingerprint(this.tools)) return;
			this.tools = tools;
			this.onTools(this);
		} catch (error) {
			this.error = `Failed to refresh tools: ${errorMessage(error)}`;
		}
		this.changed();
	}

	/** Resolves once no transport of this server is open, including one that was still connecting. */
	async close(): Promise<void> {
		clearTimeout(this.unusedTimer);
		this.shutdown.abort();
		this.state = "closed";
		this.changed();
		const client = this.client;
		this.client = undefined;
		await Promise.all([client?.close().catch(() => undefined), this.opening?.catch(() => undefined)]);
		// A refresh the server already answered may have rotated the refresh token; exiting before the
		// new tokens are saved would lose the grant.
		await this.authProvider?.settled();
	}
}
