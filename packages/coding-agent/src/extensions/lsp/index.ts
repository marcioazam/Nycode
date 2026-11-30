import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import type { MessageConnection } from "vscode-jsonrpc";
import { createMessageConnection, StreamMessageReader, StreamMessageWriter } from "vscode-jsonrpc/node.js";
import {
	type CallHierarchyIncomingCall,
	CallHierarchyIncomingCallsRequest,
	type CallHierarchyItem,
	type CallHierarchyOutgoingCall,
	CallHierarchyOutgoingCallsRequest,
	CallHierarchyPrepareRequest,
	type CodeAction,
	CodeActionRequest,
	type Command,
	DefinitionRequest,
	type Diagnostic,
	DidChangeConfigurationNotification,
	DidChangeTextDocumentNotification,
	DidOpenTextDocumentNotification,
	DidSaveTextDocumentNotification,
	DocumentSymbolRequest,
	HoverRequest,
	ImplementationRequest,
	InitializedNotification,
	InitializeRequest,
	type InitializeResult,
	type Location,
	type LocationLink,
	PublishDiagnosticsNotification,
	type Range,
	ReferencesRequest,
	RenameRequest,
	type ServerCapabilities,
	TypeDefinitionRequest,
	type WorkspaceEdit,
} from "vscode-languageserver-protocol";
import type { ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import { loadLspConfig } from "./_shared/config/config.ts";
import { formatWarnings, joinSections } from "./_shared/output.ts";
import { filePathToUri, resolveCommand, toAbsolutePath } from "./_shared/paths.ts";
import { isExecutableAvailable } from "./_shared/runner.ts";
import type { LspServerConfig, ResolvedCommand, StoredDiagnostics } from "./_shared/types.ts";
import { type CoreLspToolClient, registerAllLspTools } from "./actions.ts";
import {
	bestEffortWriteJsonRpc,
	buildInitializeParams,
	clientKey,
	DiagnosticsStore,
	type DiagnosticVerdict,
	DocumentStore,
	delay,
	evaluateDiagnosticsVerdict,
	fileDiagnosticKey,
	getEventPath,
	LateAdvisoryQueue,
	LSP_HOOK_WALL_BUDGET_MS,
	languageIdForFile,
	type MatchedServer,
	type OpenDocument,
	resolveMatchedServers,
	supportsSave,
	withTimeout,
	withWallBudget,
} from "./budget.ts";
import { MAX_CASCADE_FILES, runDependentDiagnosticsCascade } from "./cascade.ts";
import {
	formatDiagnosticsVerdictSection,
	formatPostEdit,
	formatPostEditWithVerdict,
	oncePerSession,
	registerDiagnosticsRenderer,
} from "./post-edit.ts";
import { terminateChild } from "./process.ts";

const DEFAULT_STARTUP_TIMEOUT_MS = 45_000;
const DEFAULT_DIAGNOSTICS_WAIT_MS = 1_500;
const DEFAULT_MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 30_000;

class LspClient implements CoreLspToolClient {
	private process: ChildProcessWithoutNullStreams | undefined;
	private connection: MessageConnection | undefined;
	private capabilities: ServerCapabilities | undefined;
	private readonly documents = new DocumentStore();
	private startPromise: Promise<void> | undefined;
	private initialized = false;
	private starting = false;
	private unavailableReason: string | undefined;
	private stderrTail = "";
	private readonly server: LspServerConfig;
	private readonly root: string;
	private readonly command: ResolvedCommand;
	private readonly diagnostics: DiagnosticsStore;
	private readonly onPublish?: (entry: StoredDiagnostics) => void;

	constructor(
		server: LspServerConfig,
		root: string,
		command: ResolvedCommand,
		diagnostics: DiagnosticsStore,
		onPublish?: (entry: StoredDiagnostics) => void,
	) {
		this.server = server;
		this.root = root;
		this.command = command;
		this.diagnostics = diagnostics;
		this.onPublish = onPublish;
	}

	get isUnavailable(): boolean {
		return !!this.unavailableReason;
	}

	get isStarted(): boolean {
		return this.initialized && !this.unavailableReason && !!this.connection;
	}

	get isStarting(): boolean {
		return this.starting;
	}

	get reason(): string | undefined {
		return this.unavailableReason;
	}

	getDocument(file: string): OpenDocument | undefined {
		return this.documents.get(file);
	}

	openFiles(): string[] {
		return this.documents.openFiles();
	}

	async ensureStarted(signal?: AbortSignal): Promise<void> {
		if (this.initialized && this.connection && !this.unavailableReason) return;
		if (this.unavailableReason) throw new Error(this.unavailableReason);
		this.startPromise ??= this.start(signal);
		await this.startPromise;
	}

	private cleanupFailedStart(): void {
		const connection = this.connection;
		const child = this.process;
		this.initialized = false;
		this.connection = undefined;
		this.process = undefined;
		this.capabilities = undefined;
		this.startPromise = undefined;
		connection?.dispose();
		if (child) terminateChild(child);
	}

	private async start(signal?: AbortSignal): Promise<void> {
		if (!isExecutableAvailable(this.command.bin)) {
			this.unavailableReason = `${this.server.id}: LSP binary not found: ${this.command.bin}`;
			throw new Error(this.unavailableReason);
		}

		this.starting = true;
		try {
			const child = spawn(this.command.bin, this.command.args, {
				cwd: this.command.cwd,
				env: this.command.env ? { ...process.env, ...this.command.env } : process.env,
				shell: false,
				stdio: ["pipe", "pipe", "pipe"],
			});

			this.process = child;
			child.stderr.on("data", (chunk: Buffer) => {
				this.stderrTail = `${this.stderrTail}${chunk.toString()}`.slice(-4000);
			});
			child.on("exit", (code, sig) => {
				this.initialized = false;
				this.capabilities = undefined;
				this.unavailableReason = `${this.server.id}: LSP exited (${code ?? sig ?? "unknown"})${this.stderrTail ? `: ${this.stderrTail.trim()}` : ""}`;
				this.connection?.dispose();
				this.connection = undefined;
			});

			const connection = createMessageConnection(
				new StreamMessageReader(child.stdout),
				new StreamMessageWriter(child.stdin),
			);
			this.connection = connection;
			this.registerHandlers(connection);
			connection.listen();

			const initializeResult = (await withTimeout(
				connection.sendRequest(
					InitializeRequest.method,
					buildInitializeParams(this.root, this.server.initializationOptions),
				),
				this.server.startupTimeoutMs ?? DEFAULT_STARTUP_TIMEOUT_MS,
				`${this.server.id} initialize`,
			)) as InitializeResult;
			this.capabilities = initializeResult.capabilities;

			await connection.sendNotification(InitializedNotification.method, {});
			if (this.server.settings !== undefined) {
				await connection.sendNotification(DidChangeConfigurationNotification.method, {
					settings: this.server.settings,
				});
			}

			if (signal?.aborted) throw new Error("aborted");
			this.initialized = true;
		} catch (error) {
			this.cleanupFailedStart();
			throw error;
		} finally {
			this.starting = false;
		}
	}

	private registerHandlers(connection: MessageConnection): void {
		connection.onNotification(
			PublishDiagnosticsNotification.method,
			(params: { uri: string; diagnostics: Diagnostic[]; version?: number }) => {
				const entry = this.diagnostics.set(
					this.server.id,
					this.root,
					params.uri,
					params.diagnostics,
					params.version,
				);
				this.onPublish?.(entry);
			},
		);

		const anyConnection = connection as unknown as {
			onRequest(method: string, handler: (params: unknown) => unknown): void;
			onNotification(method: string, handler: (params: unknown) => void): void;
		};

		anyConnection.onRequest("workspace/configuration", (params: unknown) => {
			const items = (params as { items?: unknown[] } | undefined)?.items;
			if (!Array.isArray(items)) return [this.server.settings ?? {}];
			return items.map(() => this.server.settings ?? {});
		});
		anyConnection.onRequest("workspace/workspaceFolders", () => [
			{ name: path.basename(this.root), uri: filePathToUri(this.root) },
		]);
		anyConnection.onRequest("client/registerCapability", () => null);
		anyConnection.onRequest("client/unregisterCapability", () => null);
		anyConnection.onRequest("window/workDoneProgress/create", () => null);
		anyConnection.onNotification("window/logMessage", () => undefined);
		anyConnection.onNotification("telemetry/event", () => undefined);
	}

	async openOrChange(file: string, languageId: string, text: string, signal?: AbortSignal): Promise<OpenDocument> {
		await this.ensureStarted(signal);
		if (!this.initialized || !this.connection) throw new Error(`${this.server.id}: LSP connection unavailable`);

		const existing = this.documents.get(file);
		if (!existing) {
			const doc = this.documents.open(file, languageId, text);
			await this.connection.sendNotification(DidOpenTextDocumentNotification.method, {
				textDocument: { uri: doc.uri, languageId: doc.languageId, version: doc.version, text: doc.text },
			});
			return doc;
		}

		const doc = this.documents.change(file, text);
		await this.connection.sendNotification(DidChangeTextDocumentNotification.method, {
			textDocument: { uri: doc.uri, version: doc.version },
			contentChanges: [{ text: doc.text }],
		});
		return doc;
	}

	async didSave(file: string): Promise<void> {
		if (!this.initialized || !this.connection || !supportsSave(this.capabilities)) return;
		const doc = this.documents.get(file);
		if (!doc) return;
		await this.connection.sendNotification(DidSaveTextDocumentNotification.method, {
			textDocument: { uri: doc.uri },
			text: doc.text,
		});
	}

	private sendRequest<T>(method: string, params: unknown, label: string): Promise<T> {
		if (!this.initialized || !this.connection)
			return Promise.reject(new Error(`${this.server.id}: LSP connection unavailable`));
		return withTimeout(
			this.connection.sendRequest(method, params) as Promise<T>,
			REQUEST_TIMEOUT_MS,
			`${this.server.id} ${label}`,
		);
	}

	hover(file: string, line: number, character: number): Promise<unknown> {
		return this.sendRequest(
			HoverRequest.method,
			{ textDocument: { uri: filePathToUri(file) }, position: { line, character } },
			"hover",
		);
	}

	definition(file: string, line: number, character: number): Promise<unknown> {
		return this.sendRequest(
			DefinitionRequest.method,
			{ textDocument: { uri: filePathToUri(file) }, position: { line, character } },
			"definition",
		);
	}

	references(file: string, line: number, character: number, includeDeclaration: boolean): Promise<unknown> {
		return this.sendRequest(
			ReferencesRequest.method,
			{ textDocument: { uri: filePathToUri(file) }, position: { line, character }, context: { includeDeclaration } },
			"references",
		);
	}

	symbols(file: string): Promise<unknown> {
		return this.sendRequest(DocumentSymbolRequest.method, { textDocument: { uri: filePathToUri(file) } }, "symbols");
	}

	rename(file: string, line: number, character: number, newName: string): Promise<WorkspaceEdit | null> {
		return this.sendRequest(
			RenameRequest.method,
			{ textDocument: { uri: filePathToUri(file) }, position: { line, character }, newName },
			"rename",
		);
	}

	codeAction(file: string, range: Range, diagnostics: Diagnostic[]): Promise<Array<CodeAction | Command> | null> {
		return this.sendRequest(
			CodeActionRequest.method,
			{ textDocument: { uri: filePathToUri(file) }, range, context: { diagnostics } },
			"codeAction",
		);
	}

	implementation(
		file: string,
		line: number,
		character: number,
	): Promise<Location | Location[] | LocationLink[] | null> {
		return this.sendRequest(
			ImplementationRequest.method,
			{ textDocument: { uri: filePathToUri(file) }, position: { line, character } },
			"implementation",
		);
	}

	typeDefinition(
		file: string,
		line: number,
		character: number,
	): Promise<Location | Location[] | LocationLink[] | null> {
		return this.sendRequest(
			TypeDefinitionRequest.method,
			{ textDocument: { uri: filePathToUri(file) }, position: { line, character } },
			"typeDefinition",
		);
	}

	prepareCallHierarchy(file: string, line: number, character: number): Promise<CallHierarchyItem[] | null> {
		return this.sendRequest(
			CallHierarchyPrepareRequest.method,
			{ textDocument: { uri: filePathToUri(file) }, position: { line, character } },
			"prepareCallHierarchy",
		);
	}

	incomingCalls(item: CallHierarchyItem): Promise<CallHierarchyIncomingCall[] | null> {
		return this.sendRequest(CallHierarchyIncomingCallsRequest.method, { item }, "incomingCalls");
	}

	outgoingCalls(item: CallHierarchyItem): Promise<CallHierarchyOutgoingCall[] | null> {
		return this.sendRequest(CallHierarchyOutgoingCallsRequest.method, { item }, "outgoingCalls");
	}

	async shutdown(): Promise<void> {
		const connection = this.connection;
		const child = this.process;
		this.initialized = false;
		this.connection = undefined;
		this.process = undefined;
		this.capabilities = undefined;
		this.startPromise = undefined;

		if (child) {
			await bestEffortWriteJsonRpc(child, { jsonrpc: "2.0", id: "lsp-shutdown", method: "shutdown" });
			await bestEffortWriteJsonRpc(child, { jsonrpc: "2.0", method: "exit" });
		}
		connection?.dispose();
		if (child) terminateChild(child);
	}
}

class LspManager {
	private readonly diagnostics = new DiagnosticsStore();
	private readonly clients = new Map<string, LspClient>();
	private readonly backoff = new Map<string, { retryAt: number; attempts: number; reason: string }>();
	private readonly reported = new Set<string>();
	private readonly awaitingLate = new Set<string>();
	private readonly editedThisTurn = new Set<string>();
	readonly lateAdvisories = new LateAdvisoryQueue();

	async matchingServers(
		ctx: ExtensionContext,
		file: string,
	): Promise<{ matches: MatchedServer[]; warnings: string[]; workspace: string }> {
		return resolveMatchedServers(await loadLspConfig(ctx), ctx.cwd, file);
	}

	private handleLatePublish(entry: StoredDiagnostics): void {
		const key = fileDiagnosticKey(entry.serverId, entry.root, entry.file);
		if (!this.awaitingLate.has(key)) return;
		this.awaitingLate.delete(key);
		const message = formatPostEdit(entry.serverId, entry.file, entry.diagnostics, entry.root);
		if (!message) return;
		const client = this.clients.get(clientKey(entry.serverId, entry.root));
		const version = entry.version ?? client?.getDocument(entry.file)?.version ?? 1;
		this.lateAdvisories.enqueue({
			serverId: entry.serverId,
			file: entry.file,
			root: entry.root,
			documentVersion: version,
			message,
		});
	}

	private async getClient(
		server: LspServerConfig,
		root: string,
		file: string,
		workspace: string,
		signal?: AbortSignal,
	): Promise<LspClient> {
		const key = clientKey(server.id, root);
		const backoff = this.backoff.get(key);
		if (backoff && Date.now() < backoff.retryAt) {
			throw new Error(
				`${server.id}: unavailable (${backoff.reason}); retry after ${new Date(backoff.retryAt).toISOString()}`,
			);
		}

		let client = this.clients.get(key);
		if (!client || client.isUnavailable) {
			const command = resolveCommand(server.id, server, { workspace, root, file });
			client = new LspClient(server, root, command, this.diagnostics, (entry) => this.handleLatePublish(entry));
			this.clients.set(key, client);
		}

		try {
			await client.ensureStarted(signal);
			this.backoff.delete(key);
			return client;
		} catch (error) {
			if (this.clients.get(key) === client) this.clients.delete(key);
			const previous = this.backoff.get(key);
			const attempts = (previous?.attempts ?? 0) + 1;
			const delayMs = Math.min(60_000, 1_000 * 2 ** Math.min(attempts, 6));
			this.backoff.set(key, { attempts, retryAt: Date.now() + delayMs, reason: (error as Error).message });
			throw error;
		}
	}

	evaluateVerdict(
		serverId: string,
		root: string,
		file: string,
	): { verdict: DiagnosticVerdict; diagnostics: Diagnostic[] } {
		const cKey = clientKey(serverId, root);
		const client = this.clients.get(cKey);
		return evaluateDiagnosticsVerdict({
			serverId,
			backoff: this.backoff.get(cKey),
			clientState: client
				? {
						isUnavailable: client.isUnavailable,
						isStarted: client.isStarted,
						isStarting: client.isStarting,
						reason: client.reason,
						doc: client.getDocument(file),
					}
				: undefined,
			entry: this.diagnostics.get(serverId, root, file),
		});
	}

	async updateDiagnosticsForFile(
		ctx: ExtensionContext,
		file: string,
		budgetMs: number = LSP_HOOK_WALL_BUDGET_MS.tool_result_edit,
	): Promise<string> {
		this.editedThisTurn.add(file);
		const { matches, warnings: allWarnings, workspace } = await this.matchingServers(ctx, file);
		const warnings = allWarnings.filter(
			(w) => !w.includes("root markers not found") && oncePerSession(this.reported, w),
		);
		const lateText = this.lateAdvisories.formatDrain();
		if (matches.length === 0) {
			return [lateText, formatWarnings("LSP diagnostics", warnings)].filter(Boolean).join("\n\n");
		}

		const lines: string[] = [];
		const deadlineAt = Date.now() + budgetMs;

		for (const match of matches) {
			const remainingMs = Math.max(0, deadlineAt - Date.now());
			const work = async (): Promise<string> => {
				const maxFileSizeBytes = match.server.maxFileSizeBytes ?? DEFAULT_MAX_FILE_SIZE_BYTES;
				if ((await fs.stat(file)).size > maxFileSizeBytes) return "";

				const text = await fs.readFile(file, "utf8");
				const client = await this.getClient(match.server, match.root, file, workspace, ctx.signal);
				await client.openOrChange(file, languageIdForFile(match.server, file), text, ctx.signal);
				await client.didSave(file);
				await delay(match.server.diagnosticsWaitMs ?? DEFAULT_DIAGNOSTICS_WAIT_MS, ctx.signal);

				const { verdict, diagnostics } = this.evaluateVerdict(match.server.id, match.root, file);
				return formatPostEditWithVerdict(match.server.id, file, diagnostics, verdict, match.root);
			};

			try {
				const budgeted = await withWallBudget(work(), remainingMs, ctx.signal);
				if (budgeted.kind === "timed_out") {
					this.awaitingLate.add(fileDiagnosticKey(match.server.id, match.root, file));
					const partial: DiagnosticVerdict = {
						kind: "partial",
						serverId: match.server.id,
						budgetMs,
						lateQueued: true,
					};
					lines.push(formatPostEditWithVerdict(match.server.id, file, [], partial, match.root));
					continue;
				}
				if (budgeted.value) lines.push(budgeted.value);
			} catch (error) {
				const message = (error as Error).message;
				if (oncePerSession(this.reported, `${match.server.id}: ${message}`)) {
					const degraded: DiagnosticVerdict = {
						kind: "degraded",
						serverId: match.server.id,
						errorMessage: message,
					};
					lines.push(formatPostEditWithVerdict(match.server.id, file, [], degraded, match.root));
				}
			}
		}

		return [lateText, formatWarnings("LSP diagnostics", warnings), joinSections("LSP diagnostics", lines)]
			.filter(Boolean)
			.join("\n\n");
	}

	async runTurnEndCascade(ctx: ExtensionContext): Promise<void> {
		if (this.editedThisTurn.size === 0) return;
		const edited = [...this.editedThisTurn];
		this.editedThisTurn.clear();

		const firstFile = edited[0]!;
		const { matches, workspace } = await this.matchingServers(ctx, firstFile);
		const match = matches[0];
		if (!match) return;
		const client = this.clients.get(clientKey(match.server.id, match.root));
		if (!client?.isStarted) return;

		const result = await runDependentDiagnosticsCascade(
			edited,
			workspace,
			client.openFiles(),
			{
				serverId: match.server.id,
				root: match.root,
				checkFile: async (depFile, signal) => {
					const text = await fs.readFile(depFile, "utf8");
					await client.openOrChange(depFile, languageIdForFile(match.server, depFile), text, signal);
					await delay(Math.min(250, match.server.diagnosticsWaitMs ?? 250), signal);
					return this.diagnostics.get(match.server.id, match.root, depFile)?.diagnostics ?? [];
				},
			},
			{ maxFiles: MAX_CASCADE_FILES, budgetMs: LSP_HOOK_WALL_BUDGET_MS.turn_end, signal: ctx.signal },
		);

		if (result.summary) {
			this.lateAdvisories.enqueue({
				serverId: match.server.id,
				file: firstFile,
				root: match.root,
				documentVersion: client.getDocument(firstFile)?.version ?? 1,
				message: result.summary,
			});
		}
	}

	async ensureDocumentForTool(
		ctx: ExtensionContext,
		inputPath: string,
	): Promise<
		| { file: string; match: MatchedServer; client: LspClient; workspace: string; diagnostics: Diagnostic[] }
		| undefined
	> {
		const file = toAbsolutePath(inputPath, ctx.cwd);
		const { matches, workspace } = await this.matchingServers(ctx, file);
		const match = matches[0];
		if (!match) return undefined;
		const text = await fs.readFile(file, "utf8");
		const client = await this.getClient(match.server, match.root, file, workspace, ctx.signal);
		await client.openOrChange(file, languageIdForFile(match.server, file), text, ctx.signal);
		const stored = this.diagnostics.get(match.server.id, match.root, file);
		return { file, match, client, workspace, diagnostics: stored?.diagnostics ?? [] };
	}

	async diagnosticsForPath(ctx: ExtensionContext, inputPath: string): Promise<string> {
		const file = toAbsolutePath(inputPath, ctx.cwd);
		const { matches, warnings } = await this.matchingServers(ctx, file);
		if (matches.length === 0) {
			const untrusted = warnings.some((warning) => warning.toLowerCase().includes("rejected"));
			const verdict: DiagnosticVerdict = {
				kind: "unchecked",
				reason: untrusted ? "untrusted_project" : "no_matching_server",
			};
			return joinSections("LSP diagnostics", [formatDiagnosticsVerdictSection(file, verdict)]);
		}

		const sections = matches.map((match) => {
			const { verdict, diagnostics } = this.evaluateVerdict(match.server.id, match.root, file);
			return formatDiagnosticsVerdictSection(file, verdict, diagnostics, match.root);
		});
		return joinSections("LSP diagnostics", sections);
	}

	async shutdownAll(): Promise<void> {
		const clients = [...this.clients.values()];
		this.clients.clear();
		this.awaitingLate.clear();
		this.editedThisTurn.clear();
		this.lateAdvisories.clear();
		await Promise.allSettled(clients.map((client) => client.shutdown()));
	}
}

export default function lspExtension(nycode: ExtensionAPI) {
	const manager = new LspManager();
	registerDiagnosticsRenderer(nycode);

	nycode.on("before_agent_start", () => {
		const advisory = manager.lateAdvisories.formatDrain();
		if (!advisory) return undefined;
		return { message: { customType: "lsp-diagnostics", content: advisory, display: true } };
	});

	nycode.on("tool_result", async (event, ctx) => {
		if (event.toolName !== "write" && event.toolName !== "edit") return undefined;
		if (event.isError) return undefined;

		const inputPath = getEventPath(event.input);
		if (!inputPath) return undefined;

		const file = toAbsolutePath(inputPath, ctx.cwd);
		const summary = await manager.updateDiagnosticsForFile(ctx, file);
		if (!summary.trim()) return undefined;

		return { content: [...event.content, { type: "text", text: summary }] };
	});

	nycode.on("turn_end", async (_event, ctx) => {
		await manager.runTurnEndCascade(ctx).catch(() => undefined);
	});

	nycode.on("session_shutdown", async () => {
		await withWallBudget(manager.shutdownAll(), LSP_HOOK_WALL_BUDGET_MS.session_shutdown).catch(() => undefined);
	});

	registerAllLspTools(
		nycode,
		(ctx, inputPath) => manager.diagnosticsForPath(ctx, inputPath),
		async (ctx, inputPath) => {
			const target = await manager.ensureDocumentForTool(ctx, inputPath);
			if (!target) return undefined;
			return {
				file: target.file,
				root: target.match.root,
				workspace: target.workspace,
				client: target.client,
				diagnostics: target.diagnostics,
			};
		},
	);
}
