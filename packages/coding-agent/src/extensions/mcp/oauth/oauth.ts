/**
 * OAuth sign-in for remote MCP servers: nycode's credential store and its side of the sign-in.
 *
 * Connections never start a browser flow on their own. They send the stored access token and, after
 * a 401, try the stored refresh token. When that is not possible they fail with
 * `McpOAuthAuthorizationRequiredError`, and the user signs in through `/mcp` or `nycode mcp login`, which
 * run nycode-mcp's sign-in (PKCE, nycode's Client ID Metadata Document or dynamic client registration) against
 * a loopback callback or a pasted redirect URL.
 *
 * Credentials live in `<agent-dir>/mcp-auth.json`, keyed by server name and URL.
 */

import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { oauthErrorHtml, oauthSuccessHtml } from "@nycode/ai/utils/oauth-page";
import { mcpNamespace } from "@nycode/mcp";
import {
	completeMcpSignIn,
	createMcpAuthProvider as createAuthProvider,
	listenForLoopbackSignIn,
	type McpAuthProvider,
	type McpOAuthServerStore,
	type McpOAuthSettings,
	type McpOAuthState,
	McpRefreshLockBusyError,
	type OAuthCallbackPage,
	type OAuthChallenge,
	startMcpSignIn,
	waitForLoopbackSignIn,
} from "@nycode/mcp/oauth";
import lockfile from "proper-lockfile";
import { APP_NAME, getAgentDir } from "../../../config.ts";
import { type AuthStorageBackend, FileAuthStorageBackend } from "../../../core/auth-storage.ts";
import { type AuthStoreCryptoOptions, deserializeAuthStore, serializeAuthStore } from "./store-crypto.ts";

/** A refresh lock that its holder stopped renewing (the process was killed) is taken over after this. */
const REFRESH_LOCK_STALE_MS = 20_000;
/** How long to wait for another process's refresh: longer than a stale lock lives. */
const REFRESH_LOCK_WAIT_MS = 25_000;
const REFRESH_LOCK_RETRY_MS = 100;

type StoredStates = Record<string, McpOAuthState>;

function parseStates(content: string | undefined, crypto: AuthStoreCryptoOptions): StoredStates {
	return deserializeAuthStore(content, crypto) as StoredStates;
}

function serializeStates(states: StoredStates, crypto: AuthStoreCryptoOptions): string {
	return serializeAuthStore(states as Record<string, unknown>, crypto);
}

/**
 * Keys of a server's state: by name and URL, so servers sharing a URL keep separate accounts, and the
 * legacy key by URL alone, written by older versions.
 */
function storeKeys(name: string, serverUrl: string): { key: string; legacyKey: string } {
	const legacyKey = String(new URL(serverUrl));
	return { key: `${mcpNamespace(name)}|${legacyKey}`, legacyKey };
}

/** Per-server OAuth state (client registration, tokens, pending PKCE verifier) in `mcp-auth.json`. */
export class McpOAuthCredentialStore {
	private readonly backend: AuthStorageBackend;
	/** Directory for the refresh lock files. Without one, refreshes are only serialized in this process. */
	private readonly lockDir: string | undefined;
	private readonly crypto: AuthStoreCryptoOptions;

	constructor(backend?: AuthStorageBackend, lockDir?: string, crypto: AuthStoreCryptoOptions = {}) {
		const defaultPath = join(getAgentDir(), "mcp-auth.json");
		this.backend = backend ?? new FileAuthStorageBackend(defaultPath);
		this.lockDir = backend ? lockDir : getAgentDir();
		this.crypto = {
			encryptionKey: crypto.encryptionKey,
			aad: crypto.aad ?? (backend ? "nycode:mcp-auth:custom" : `nycode:mcp-auth:${defaultPath}`),
		};
	}

	forServer(name: string, serverUrl: string): McpOAuthServerStore {
		const { key, legacyKey } = storeKeys(name, serverUrl);
		return {
			// The first server to load legacy state takes it over; others with the same URL sign in again.
			load: () =>
				this.backend.withLock((current) => {
					const states = parseStates(current, this.crypto);
					if (states[key] || !states[legacyKey]) return { result: states[key] };
					states[key] = states[legacyKey];
					delete states[legacyKey];
					return { result: states[key], next: serializeStates(states, this.crypto) };
				}),
			save: (state) =>
				this.write((states) => {
					states[key] = state;
				}),
			withRefreshLock: (fn) => this.withRefreshLock(key, fn),
		};
	}

	/**
	 * A lock file per server. When the process exits, proper-lockfile removes the locks it holds; when
	 * it is killed, the lock goes stale because it is no longer renewed, and the next process takes it over.
	 * Throws `McpRefreshLockBusyError` when another process holds the lock for the whole wait.
	 */
	private async withRefreshLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
		if (!this.lockDir) return fn();
		mkdirSync(this.lockDir, { recursive: true, mode: 0o700 });
		const hash = createHash("sha256").update(key).digest("hex").slice(0, 16);
		const release = await lockfile
			.lock(join(this.lockDir, `mcp-auth-refresh-${hash}`), {
				realpath: false,
				stale: REFRESH_LOCK_STALE_MS,
				retries: {
					retries: REFRESH_LOCK_WAIT_MS / REFRESH_LOCK_RETRY_MS,
					factor: 1,
					minTimeout: REFRESH_LOCK_RETRY_MS,
					maxTimeout: REFRESH_LOCK_RETRY_MS,
				},
				// The default throws from a timer. A lost lock at worst lets two refreshes overlap.
				onCompromised: () => {},
			})
			.catch((error: unknown) => {
				// proper-lockfile reports a lock held by another process as `ELOCKED`.
				if (error instanceof Error && "code" in error && error.code === "ELOCKED")
					throw new McpRefreshLockBusyError();
				throw error;
			});
		try {
			return await fn();
		} finally {
			await release().catch(() => undefined);
		}
	}

	/** The stored tokens of a server, for noticing sign-ins done by another process. Does not take over legacy state. */
	tokens(name: string, serverUrl: string): McpOAuthState["tokens"] {
		const { key, legacyKey } = storeKeys(name, serverUrl);
		const states = this.backend.withLock((current) => ({ result: parseStates(current, this.crypto) }));
		return (states[key] ?? states[legacyKey])?.tokens;
	}

	/** Returns whether credentials were stored for the server. Removes legacy state the server would take over. */
	remove(name: string, serverUrl: string): boolean {
		const { key, legacyKey } = storeKeys(name, serverUrl);
		return this.backend.withLock((current) => {
			const states = parseStates(current, this.crypto);
			const stored = key in states ? key : legacyKey in states ? legacyKey : undefined;
			if (!stored) return { result: false };
			delete states[stored];
			return { result: true, next: serializeStates(states, this.crypto) };
		});
	}

	private write(update: (states: StoredStates) => void): void {
		this.backend.withLock((current) => {
			const states = parseStates(current, this.crypto);
			update(states);
			return { result: undefined, next: serializeStates(states, this.crypto) };
		});
	}
}

/** nycode's client identity for sign-in and refresh. It publishes no Client ID Metadata Documents, so it registers dynamically. */
const NYCODE_CLIENT = { clientName: APP_NAME };

/** nycode-mcp's `createMcpAuthProvider` with nycode's client identity. */
export function createMcpAuthProvider(options: {
	serverUrl: string;
	store: McpOAuthServerStore;
	settings: () => McpOAuthSettings;
	onChallenge: (challenge: OAuthChallenge) => void;
}): McpAuthProvider {
	return createAuthProvider({ ...options, ...NYCODE_CLIENT });
}

export interface McpSignInPrompt {
	/** Show the authorization URL to the user and open it in a browser. */
	showAuthorizationUrl(url: URL): void;
	/**
	 * Ask for the redirect URL from the browser address bar, for when the browser cannot reach the
	 * loopback callback (for example over SSH). Aborted once the callback arrives or the sign-in is
	 * cancelled. Resolves to `undefined` or an empty string when the user cancels.
	 */
	promptForRedirectUrl(signal: AbortSignal): Promise<string | undefined>;
}

function renderCallbackPage(page: OAuthCallbackPage): string {
	return page.ok
		? oauthSuccessHtml("Signed in to the MCP server. You may now close this page.")
		: oauthErrorHtml(page.message, page.details);
}

/**
 * Sign in to an MCP server. Uses the stored refresh token when possible; otherwise runs the browser
 * authorization code flow against a loopback callback or a pasted redirect URL. Tokens are saved to
 * `store`. Aborting `signal` stops the sign-in at any step with `McpSignInCancelledError`; requests to
 * the authorization server are also time-limited.
 */
export async function signInMcpServer(options: {
	serverUrl: string;
	store: McpOAuthServerStore;
	settings: McpOAuthSettings;
	challenge?: OAuthChallenge;
	prompt: McpSignInPrompt;
	signal?: AbortSignal;
}): Promise<void> {
	const { serverUrl, store, challenge, prompt, signal } = options;
	const { settings } = options;
	const { callback, redirectUrl } = await listenForLoopbackSignIn({
		serverUrl,
		store,
		settings,
		renderPage: renderCallbackPage,
	});
	try {
		const signIn = { serverUrl, store, settings, redirectUrl, challenge, signal, ...NYCODE_CLIENT };
		const authorization = await startMcpSignIn(signIn);
		if (authorization.kind === "authorized") return;
		prompt.showAuthorizationUrl(new URL(authorization.authorizationUrl));
		const response = await waitForLoopbackSignIn({
			callback,
			authorization,
			promptForRedirectUrl: (promptSignal) => prompt.promptForRedirectUrl(promptSignal),
			signal,
		});
		await completeMcpSignIn({ ...signIn, authorization, response });
	} finally {
		await callback.close();
	}
}
