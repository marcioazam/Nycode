import path from "node:path";

import type { Provider } from "@nycode/ai";

import { providerAcpDirectory } from "../acp/process/credential-storage.ts";
import { AcpSessionStore } from "../acp/setup/session-store.ts";
import { configureDefaultAuth } from "../acp/setup/setup.ts";
import { loadConfig, resolveConfigRoot } from "../config.ts";
import { PACKAGE_VERSION } from "../constants.ts";
import { createAntigravityProvider } from "../provider.ts";
import { type AntigravityConnectionFactory, AntigravityRuntime } from "./runtime.ts";

export interface SharedRuntime {
	runtime: AntigravityRuntime;
	provider: Provider<"antigravity-acp">;
	refs: number;
	version: string;
	key: symbol;
}

// Pi loads every extension instance without a module cache, so the record lives on globalThis.
const slots = globalThis as unknown as Record<symbol, SharedRuntime | undefined>;

/** `account` (`antigravity-acp2`, …) is an extra Google login: its own GEMINI_HOME, agy conversations and session
 * store under `<config root>/accounts/<account>/`; omitted, the profile's main account. */
export function acquireSharedRuntime(
	connectionFactory?: AntigravityConnectionFactory,
	account?: string,
): SharedRuntime {
	const key = Symbol.for(account ? `pi-antigravity-acp:runtime:${account}` : "pi-antigravity-acp:runtime");
	let shared = slots[key];
	if (shared?.version !== PACKAGE_VERSION) {
		// A different package version never shares; an unreferenced old stack would otherwise leak.
		if (shared && shared.refs === 0) void shared.runtime.close();
		const config = loadConfig();
		const root = account ? path.join(resolveConfigRoot(), "accounts", account) : undefined;
		const geminiHome = root && path.join(root, "gemini");
		// The main account's auth settings are written by ensureAntigravityAcpReady; an extra account's here.
		if (geminiHome && !connectionFactory) configureDefaultAuth(providerAcpDirectory(geminiHome));
		const store = root && !connectionFactory ? new AcpSessionStore(path.join(root, "sessions.json")) : undefined;
		const runtime = new AntigravityRuntime(connectionFactory, config.permissions, store, {
			toolActivityMode: config.toolActivity,
			...(geminiHome ? { geminiHome } : {}),
		});
		const provider = createAntigravityProvider(runtime, account).provider;
		shared = { runtime, provider, refs: 0, version: PACKAGE_VERSION, key };
		slots[key] = shared;
	}
	shared.refs += 1;
	return shared;
}

// Children loaded without extensions stream through the runtime without a ref, so only quit closes it.
export async function releaseSharedRuntime(shared: SharedRuntime, reason: string): Promise<void> {
	shared.refs = Math.max(0, shared.refs - 1);
	if (shared.refs > 0 || reason !== "quit") return;
	if (slots[shared.key] === shared) delete slots[shared.key];
	await shared.runtime.close();
}
