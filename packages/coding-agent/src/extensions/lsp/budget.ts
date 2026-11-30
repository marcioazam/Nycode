import type { ChildProcessWithoutNullStreams } from "node:child_process";
import path from "node:path";
import type { Diagnostic, ServerCapabilities } from "vscode-languageserver-protocol";
import { isPathIncluded, matchesAnyGlob } from "./_shared/glob.ts";
import { filePathToUri, findProjectRoot, normalizeRelativePath, uriToFilePath } from "./_shared/paths.ts";
import type { LoadedConfig, LspServerConfig, StoredDiagnostics } from "./_shared/types.ts";

export type DiagnosticVerdict =
	| { readonly kind: "clean"; readonly serverId: string; readonly documentVersion: number }
	| {
			readonly kind: "issues";
			readonly serverId: string;
			readonly errorCount: number;
			readonly warningCount: number;
			readonly truncated: boolean;
	  }
	| { readonly kind: "cold"; readonly serverId: string; readonly reason: "warming_up" | "not_published_yet" }
	| { readonly kind: "partial"; readonly serverId: string; readonly budgetMs: number; readonly lateQueued: boolean }
	| {
			readonly kind: "stale";
			readonly serverId: string;
			readonly diagnosticVersion: number;
			readonly documentVersion: number;
	  }
	| { readonly kind: "degraded"; readonly serverId: string; readonly errorMessage: string }
	| { readonly kind: "unchecked"; readonly reason: "no_matching_server" | "untrusted_project" };

export const LSP_HOOK_WALL_BUDGET_MS = {
	tool_result_edit: 4_000,
	turn_end: 2_000,
	session_shutdown: 500,
} as const;

export type WallBudgetResult<T> =
	| { readonly kind: "completed"; readonly value: T }
	| { readonly kind: "timed_out"; readonly budgetMs: number };

/**
 * Race an async operation against a hard wall-time budget.
 * When the budget expires, the underlying promise's eventual rejection is swallowed so
 * late background failures never trigger unhandled rejections.
 */
export async function withWallBudget<T>(
	promise: Promise<T>,
	budgetMs: number,
	signal?: AbortSignal,
): Promise<WallBudgetResult<T>> {
	if (signal?.aborted) {
		void promise.catch(() => {});
		throw new Error("aborted");
	}
	if (!Number.isFinite(budgetMs) || budgetMs <= 0) {
		void promise.catch(() => {});
		return { kind: "timed_out", budgetMs };
	}

	let timer: ReturnType<typeof setTimeout> | undefined;
	let settled = false;

	return new Promise<WallBudgetResult<T>>((resolve, reject) => {
		const cleanup = () => {
			if (timer !== undefined) {
				clearTimeout(timer);
				timer = undefined;
			}
			signal?.removeEventListener("abort", onAbort);
		};

		const onAbort = () => {
			if (settled) return;
			settled = true;
			cleanup();
			void promise.catch(() => {});
			reject(new Error("aborted"));
		};

		signal?.addEventListener("abort", onAbort, { once: true });

		timer = setTimeout(() => {
			if (settled) return;
			settled = true;
			cleanup();
			void promise.catch(() => {});
			resolve({ kind: "timed_out", budgetMs });
		}, budgetMs);
		timer.unref?.();

		promise.then(
			(value) => {
				if (settled) return;
				settled = true;
				cleanup();
				resolve({ kind: "completed", value });
			},
			(error) => {
				if (settled) return;
				settled = true;
				cleanup();
				reject(error);
			},
		);
	});
}

export interface LateAdvisoryEntry {
	readonly serverId: string;
	readonly file: string;
	readonly root?: string;
	readonly documentVersion: number;
	readonly message: string;
	readonly createdAt: number;
}

/**
 * Deduplicated queue of late LSP advisories (diagnostics that arrived after a hook
 * wall-time budget expired or from a turn-end dependent cascade).
 * Deduplicated by (serverId, file, documentVersion) so each file+version is delivered at most once.
 */
export class LateAdvisoryQueue {
	private readonly pendingByFile = new Map<string, LateAdvisoryEntry>();
	private readonly deliveredKeys = new Set<string>();

	private fileKey(serverId: string, file: string): string {
		return `${serverId}\u0000${file}`;
	}

	private versionKey(serverId: string, file: string, documentVersion: number): string {
		return `${serverId}\u0000${file}\u0000${documentVersion}`;
	}

	enqueue(entry: Omit<LateAdvisoryEntry, "createdAt">): boolean {
		if (!entry.message.trim()) return false;
		const vKey = this.versionKey(entry.serverId, entry.file, entry.documentVersion);
		if (this.deliveredKeys.has(vKey)) return false;

		const fKey = this.fileKey(entry.serverId, entry.file);
		const existing = this.pendingByFile.get(fKey);
		if (existing && existing.documentVersion >= entry.documentVersion) {
			return false;
		}

		this.pendingByFile.set(fKey, {
			...entry,
			createdAt: Date.now(),
		});
		return true;
	}

	get size(): number {
		return this.pendingByFile.size;
	}

	hasPending(): boolean {
		return this.pendingByFile.size > 0;
	}

	drain(): LateAdvisoryEntry[] {
		if (this.pendingByFile.size === 0) return [];
		const drained = [...this.pendingByFile.values()];
		this.pendingByFile.clear();
		for (const entry of drained) {
			this.deliveredKeys.add(this.versionKey(entry.serverId, entry.file, entry.documentVersion));
		}
		return drained;
	}

	formatDrain(): string {
		const entries = this.drain();
		if (entries.length === 0) return "";
		return `[LSP late_advisory]\n${entries.map((entry) => entry.message).join("\n\n")}`;
	}

	clear(): void {
		this.pendingByFile.clear();
		this.deliveredKeys.clear();
	}
}

export interface OpenDocument {
	readonly file: string;
	readonly uri: string;
	readonly languageId: string;
	readonly version: number;
	readonly text: string;
}

export function clientKey(serverId: string, root: string): string {
	return `${serverId}\u0000${root}`;
}

export function fileDiagnosticKey(serverId: string, root: string, file: string): string {
	return `${serverId}\u0000${root}\u0000${file}`;
}

export function getEventPath(input: Record<string, unknown>): string | undefined {
	return typeof input.path === "string" && input.path.trim() ? input.path : undefined;
}

export function languageIdForFile(server: LspServerConfig, file: string): string {
	const extension = path.extname(file);
	return server.languageIdByExtension?.[extension] ?? (extension.replace(/^\./, "") || "plaintext");
}

export function couldMatchBeforeRoot(file: string, cwd: string, include?: string[], exclude?: string[]): boolean {
	const candidates = [...new Set([normalizeRelativePath(path.relative(cwd, file)), path.basename(file)])];
	const included =
		!include || include.length === 0 || candidates.some((candidate) => matchesAnyGlob(include, candidate));
	if (!included) return false;
	return !candidates.some((candidate) => matchesAnyGlob(exclude, candidate));
}

export function supportsSave(capabilities: ServerCapabilities | undefined): boolean {
	const sync = capabilities?.textDocumentSync;
	if (!sync || typeof sync === "number") return false;
	return !!sync.save;
}

export interface MatchedServer {
	readonly server: LspServerConfig;
	readonly root: string;
	readonly relFile: string;
}

export function resolveMatchedServers(
	loaded: LoadedConfig<LspServerConfig>,
	cwd: string,
	file: string,
): { matches: MatchedServer[]; warnings: string[]; workspace: string } {
	const warnings = [...loaded.warnings];
	const projectLayer = loaded.layers.find((layer) => layer.scope === "project");
	const workspace = projectLayer ? path.dirname(projectLayer.dir) : cwd;
	const matches: MatchedServer[] = [];

	for (const server of loaded.items) {
		if (server.enabled === false) continue;
		if (!couldMatchBeforeRoot(file, cwd, server.include, server.exclude)) continue;

		const root = findProjectRoot(file, server.rootMarkers, cwd);
		if (!root) {
			warnings.push(`${server.id}: root markers not found (${(server.rootMarkers ?? []).join(", ") || "none"})`);
			continue;
		}
		const relFile = normalizeRelativePath(path.relative(root, file));
		if (relFile.startsWith("..") || path.isAbsolute(relFile)) continue;
		if (!isPathIncluded(relFile, server.include, server.exclude)) continue;
		matches.push({ server, root, relFile });
	}

	return { matches, warnings, workspace };
}

export function buildInitializeParams(root: string, initializationOptions: unknown) {
	const rootUri = filePathToUri(root);
	return {
		processId: process.pid,
		rootUri,
		workspaceFolders: [{ name: path.basename(root), uri: rootUri }],
		capabilities: {
			window: { workDoneProgress: true },
			workspace: {
				configuration: true,
				workspaceFolders: true,
				didChangeWatchedFiles: { dynamicRegistration: true },
			},
			textDocument: {
				synchronization: { didOpen: true, didChange: true, didSave: true },
				publishDiagnostics: { relatedInformation: true, versionSupport: true },
				hover: {},
				definition: {},
				references: {},
				documentSymbol: {},
				rename: { prepareSupport: false },
				codeAction: {},
				implementation: {},
				typeDefinition: {},
				callHierarchy: {},
			},
		},
		initializationOptions: initializationOptions ?? {},
	};
}

export function delay(ms: number, signal?: AbortSignal): Promise<void> {
	if (ms <= 0) return Promise.resolve();
	if (signal?.aborted) return Promise.reject(new Error("aborted"));
	return new Promise((resolve, reject) => {
		const timeout = setTimeout(resolve, ms);
		const abort = () => {
			clearTimeout(timeout);
			reject(new Error("aborted"));
		};
		signal?.addEventListener("abort", abort, { once: true });
	});
}

export function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
	let timeout: NodeJS.Timeout | undefined;
	const timeoutPromise = new Promise<never>((_resolve, reject) => {
		timeout = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
	});
	return Promise.race([promise, timeoutPromise]).finally(() => {
		if (timeout) clearTimeout(timeout);
	});
}

const SHUTDOWN_WRITE_TIMEOUT_MS = 100;

export async function bestEffortWriteJsonRpc(
	child: ChildProcessWithoutNullStreams,
	message: Record<string, unknown>,
): Promise<void> {
	const writable =
		child.exitCode === null &&
		child.signalCode === null &&
		child.stdin.writable &&
		!child.stdin.destroyed &&
		!child.stdin.writableEnded;
	if (!writable) return;

	const json = JSON.stringify(message);
	const payload = `Content-Length: ${Buffer.byteLength(json, "utf8")}\r\n\r\n${json}`;
	await new Promise<void>((resolve) => {
		let done = false;
		const finish = () => {
			if (done) return;
			done = true;
			clearTimeout(timeout);
			resolve();
		};
		const timeout = setTimeout(finish, SHUTDOWN_WRITE_TIMEOUT_MS);
		timeout.unref();

		try {
			child.stdin.write(payload, "utf8", finish);
		} catch {
			finish();
		}
	});
}

export class DocumentStore {
	private readonly documents = new Map<string, OpenDocument>();

	get(file: string): OpenDocument | undefined {
		return this.documents.get(file);
	}

	open(file: string, languageId: string, text: string): OpenDocument {
		const doc: OpenDocument = { file, uri: filePathToUri(file), languageId, version: 1, text };
		this.documents.set(file, doc);
		return doc;
	}

	change(file: string, text: string): OpenDocument {
		const existing = this.documents.get(file);
		if (!existing) throw new Error(`document not opened: ${file}`);
		const updated: OpenDocument = { ...existing, version: existing.version + 1, text };
		this.documents.set(file, updated);
		return updated;
	}

	openFiles(): string[] {
		return [...this.documents.keys()];
	}
}

export class DiagnosticsStore {
	private readonly diagnostics = new Map<string, StoredDiagnostics>();

	set(serverId: string, root: string, uri: string, diagnostics: Diagnostic[], version?: number): StoredDiagnostics {
		const file = uriToFilePath(uri);
		const entry: StoredDiagnostics = {
			serverId,
			root,
			file,
			version,
			diagnostics,
			updatedAt: Date.now(),
		};
		// Retain empty diagnostic arrays so we distinguish "server confirmed 0 errors" (clean)
		// from "server never published diagnostics for this file" (cold).
		this.diagnostics.set(fileDiagnosticKey(serverId, root, file), entry);
		return entry;
	}

	get(serverId: string, root: string, file: string): StoredDiagnostics | undefined {
		return this.diagnostics.get(fileDiagnosticKey(serverId, root, file));
	}
}

export interface VerdictEvaluationInput {
	readonly serverId: string;
	readonly backoff?: { readonly retryAt: number; readonly reason: string };
	readonly clientState?: {
		readonly isUnavailable: boolean;
		readonly isStarted: boolean;
		readonly isStarting: boolean;
		readonly reason?: string;
		readonly doc?: OpenDocument;
	};
	readonly entry?: StoredDiagnostics;
	readonly now?: number;
}

export function evaluateDiagnosticsVerdict(input: VerdictEvaluationInput): {
	verdict: DiagnosticVerdict;
	diagnostics: Diagnostic[];
} {
	const { serverId, backoff, clientState, entry, now = Date.now() } = input;
	if (backoff && now < backoff.retryAt) {
		return { verdict: { kind: "degraded", serverId, errorMessage: backoff.reason }, diagnostics: [] };
	}
	if (clientState?.isUnavailable) {
		return {
			verdict: { kind: "degraded", serverId, errorMessage: clientState.reason ?? "server unavailable" },
			diagnostics: [],
		};
	}
	if (!clientState || !clientState.isStarted) {
		return {
			verdict: { kind: "cold", serverId, reason: clientState?.isStarting ? "warming_up" : "not_published_yet" },
			diagnostics: [],
		};
	}
	if (!entry) {
		return { verdict: { kind: "cold", serverId, reason: "not_published_yet" }, diagnostics: [] };
	}
	if (clientState.doc && entry.version !== undefined && entry.version < clientState.doc.version) {
		return {
			verdict: {
				kind: "stale",
				serverId,
				diagnosticVersion: entry.version,
				documentVersion: clientState.doc.version,
			},
			diagnostics: entry.diagnostics,
		};
	}
	if (entry.diagnostics.length > 0) {
		const errorCount = entry.diagnostics.filter((d) => d.severity === undefined || d.severity === 1).length;
		const warningCount = entry.diagnostics.filter((d) => d.severity === 2).length;
		return {
			verdict: { kind: "issues", serverId, errorCount, warningCount, truncated: entry.diagnostics.length > 20 },
			diagnostics: entry.diagnostics,
		};
	}
	return {
		verdict: { kind: "clean", serverId, documentVersion: clientState.doc?.version ?? entry.version ?? 1 },
		diagnostics: [],
	};
}
