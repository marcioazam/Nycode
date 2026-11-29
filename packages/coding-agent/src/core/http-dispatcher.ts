import { EventEmitter } from "node:events";
import * as undici from "undici";
import { type HttpProxyPolicy, resolveProxyPolicy, selectProxyUrl } from "./http-proxy-policy.ts";

export const DEFAULT_HTTP_IDLE_TIMEOUT_MS = 300_000;
// Node's 250ms default can terminate valid connection attempts on high-latency routes.
const DEFAULT_AUTO_SELECT_FAMILY_ATTEMPT_TIMEOUT_MS = 2_000;

export const HTTP_IDLE_TIMEOUT_CHOICES = [
	{ label: "30 sec", timeoutMs: 30_000 },
	{ label: "1 min", timeoutMs: 60_000 },
	{ label: "2 min", timeoutMs: 120_000 },
	{ label: "5 min", timeoutMs: 300_000 },
	{ label: "disabled", timeoutMs: 0 },
] as const;

const originalGlobalFetch = globalThis.fetch;
let installedGlobalFetch: typeof globalThis.fetch | undefined;
const emittedProxyWarnings = new Set<string>();

export function parseHttpIdleTimeoutMs(value: unknown): number | undefined {
	if (typeof value === "string") {
		const trimmed = value.trim();
		if (trimmed.toLowerCase() === "disabled") {
			return 0;
		}
		if (trimmed.length === 0) {
			return undefined;
		}
		return parseHttpIdleTimeoutMs(Number(trimmed));
	}

	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
		return undefined;
	}
	return Math.floor(value);
}

export function formatHttpIdleTimeoutMs(timeoutMs: number): string {
	const choice = HTTP_IDLE_TIMEOUT_CHOICES.find((item) => item.timeoutMs === timeoutMs);
	if (choice) {
		return choice.label;
	}
	return `${timeoutMs / 1000} sec`;
}

export function applyHttpProxySettings(httpProxy: string | undefined): void {
	const proxy = httpProxy?.trim();
	if (!proxy) return;
	process.env.HTTP_PROXY ??= proxy;
	process.env.HTTPS_PROXY ??= proxy;
}

const ignoreUndiciDispatcherError = (_error: unknown): void => {};

// Undici can emit an internal Client "error" while terminating a mid-stream
// fetch body. The body stream still rejects through reader.read(); this listener
// only prevents EventEmitter's unhandled "error" special case from crashing nycode.
function withUndiciErrorListener<T extends undici.Dispatcher>(dispatcher: T): T {
	if (dispatcher instanceof EventEmitter) {
		EventEmitter.prototype.on.call(dispatcher, "error", ignoreUndiciDispatcherError);
	}
	return dispatcher;
}

function createUndiciClient(origin: string | URL, options: object): undici.Dispatcher {
	return withUndiciErrorListener(new undici.Client(origin, options as undici.Client.Options));
}

function createUndiciOriginDispatcher(origin: string | URL, options: object): undici.Dispatcher {
	const dispatcherOptions = options as undici.Pool.Options;
	if (dispatcherOptions.connections === 1) {
		return createUndiciClient(origin, dispatcherOptions);
	}
	return withUndiciErrorListener(
		new undici.Pool(origin, {
			...dispatcherOptions,
			factory: createUndiciClient,
		}),
	);
}

class PolicyHttpProxyDispatcher extends undici.Dispatcher {
	private readonly policy: HttpProxyPolicy;
	private readonly directAgent: undici.Agent;
	private readonly proxyAgents = new Map<string, undici.ProxyAgent>();
	private readonly sharedOptions: Omit<undici.ProxyAgent.Options, "uri">;

	constructor(policy: HttpProxyPolicy, timeoutMs: number) {
		super();
		this.policy = policy;
		this.sharedOptions = {
			allowH2: false,
			// Keep HTTP origins on CONNECT tunnels as they were before Undici 8.7.
			proxyTunnel: true,
			bodyTimeout: timeoutMs,
			connect: {
				autoSelectFamilyAttemptTimeout: DEFAULT_AUTO_SELECT_FAMILY_ATTEMPT_TIMEOUT_MS,
			},
			headersTimeout: timeoutMs,
			clientFactory: createUndiciClient,
			factory: createUndiciOriginDispatcher,
		};
		this.directAgent = withUndiciErrorListener(
			new undici.Agent({
				allowH2: false,
				bodyTimeout: timeoutMs,
				connect: {
					autoSelectFamilyAttemptTimeout: DEFAULT_AUTO_SELECT_FAMILY_ATTEMPT_TIMEOUT_MS,
				},
				headersTimeout: timeoutMs,
				factory: createUndiciOriginDispatcher,
			}),
		);
	}

	private getProxyAgent(proxyUri: string): undici.ProxyAgent {
		let agent = this.proxyAgents.get(proxyUri);
		if (!agent) {
			agent = withUndiciErrorListener(
				new undici.ProxyAgent({
					...this.sharedOptions,
					uri: proxyUri,
				}),
			);
			this.proxyAgents.set(proxyUri, agent);
		}
		return agent;
	}

	override dispatch(options: undici.Agent.DispatchOptions, handler: undici.Dispatcher.DispatchHandler): boolean {
		const proxyUri = selectProxyUrl(options.origin, this.policy);
		if (!proxyUri) {
			return this.directAgent.dispatch(options, handler);
		}
		return this.getProxyAgent(proxyUri).dispatch(options, handler);
	}

	private closeAll(): Promise<void> {
		return Promise.all([
			this.directAgent.close(),
			...[...this.proxyAgents.values()].map((agent) => agent.close()),
		]).then(() => undefined);
	}

	private destroyAll(err: Error | null): Promise<void> {
		return Promise.all([
			this.directAgent.destroy(err),
			...[...this.proxyAgents.values()].map((agent) => agent.destroy(err)),
		]).then(() => undefined);
	}

	override close(callback: () => void): void;
	override close(): Promise<void>;
	override close(callback?: () => void): Promise<void> | void {
		const done = this.closeAll();
		if (!callback) return done;
		void done.then(callback, callback);
	}

	override destroy(err: Error | null, callback: () => void): void;
	override destroy(callback: () => void): void;
	override destroy(err: Error | null): Promise<void>;
	override destroy(): Promise<void>;
	override destroy(errOrCallback?: Error | null | (() => void), callback?: () => void): Promise<void> | void {
		const cb = typeof errOrCallback === "function" ? errOrCallback : callback;
		const err = typeof errOrCallback === "function" ? null : (errOrCallback ?? null);
		const done = this.destroyAll(err);
		if (!cb) return done;
		void done.then(cb, cb);
	}
}

export function createPolicyHttpDispatcher(
	timeoutMs: number = DEFAULT_HTTP_IDLE_TIMEOUT_MS,
	env: NodeJS.ProcessEnv = process.env,
	onWarning?: (warning: string) => void,
): undici.Dispatcher {
	const normalizedTimeoutMs = parseHttpIdleTimeoutMs(timeoutMs);
	if (normalizedTimeoutMs === undefined) {
		throw new Error(`Invalid HTTP idle timeout: ${String(timeoutMs)}`);
	}
	const policy = resolveProxyPolicy(env);
	for (const warning of policy.warnings) {
		if (onWarning) {
			onWarning(warning);
		} else if (!emittedProxyWarnings.has(warning)) {
			emittedProxyWarnings.add(warning);
			process.stderr.write(`[nycode:http-proxy] ${warning}\n`);
		}
	}
	return withUndiciErrorListener(new PolicyHttpProxyDispatcher(policy, normalizedTimeoutMs));
}

export function configureHttpDispatcher(timeoutMs: number = DEFAULT_HTTP_IDLE_TIMEOUT_MS): void {
	const dispatcher = createPolicyHttpDispatcher(timeoutMs, process.env);
	undici.setGlobalDispatcher(dispatcher);
	// Keep fetch and the dispatcher on the same undici implementation. Node 26.0's
	// bundled fetch can otherwise consume compressed responses through npm undici's
	// dispatcher without decompressing them, causing response.json() failures.
	// If a caller replaced fetch after module load, preserve that deliberate override.
	const shouldInstallGlobals =
		installedGlobalFetch === undefined
			? globalThis.fetch === originalGlobalFetch
			: globalThis.fetch === installedGlobalFetch;
	if (shouldInstallGlobals) {
		undici.install?.();
		installedGlobalFetch = globalThis.fetch;
	}
}
