/**
 * RPC Client for programmatic access to the coding agent (v1 + v2 bidirectional protocol).
 *
 * Spawns the agent in RPC mode, performs the `initialize` handshake, handles bidirectional
 * `extension_ui_request` and `control_request` callbacks asynchronously without deadlocking,
 * and provides a typed API for all operations.
 */

import { type ChildProcess, spawn } from "node:child_process";
import type { AgentMessage, ThinkingLevel } from "@nycode/agent-core";
import type { ImageContent } from "@nycode/ai";
import type {
	PromptDisposition,
	QueuedInputDisposition,
	SessionStats,
} from "../../core/agent-session/agent-session.ts";
import type { CompactionResult } from "../../core/compaction/index.ts";
import type { BashResult } from "../../core/exec/bash-executor.ts";
import type { SessionEntry, SessionTreeNode } from "../../core/session/session-manager.ts";
import type { RewindFilesOptions, RewindFilesResult } from "../../extensions/_shared/seams/rewind-files.ts";
import type { JsonAgentSessionEvent } from "../json-event.ts";
import { attachJsonlLineReader, serializeJsonLine } from "./jsonl.ts";
import type {
	RpcCommand,
	RpcContextUsageBreakdown,
	RpcControlCancelRequest,
	RpcControlRequest,
	RpcControlRequestPayload,
	RpcControlResponse,
	RpcControlResponsePayload,
	RpcExtensionUIRequest,
	RpcExtensionUIResponse,
	RpcInitializeCapabilities,
	RpcInitializeData,
	RpcMcpReconnectResult,
	RpcMcpServerStatus,
	RpcMcpToggleResult,
	RpcPermissionModeResult,
	RpcPromptErrorEvent,
	RpcResponse,
	RpcSessionState,
	RpcSlashCommand,
	RpcStopTaskResult,
} from "./rpc-types.ts";

// ============================================================================
// Types
// ============================================================================

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;
type RpcCommandBody = DistributiveOmit<RpcCommand, "id">;

export type RpcUIHandler = (
	request: RpcExtensionUIRequest,
	signal: AbortSignal,
) => Promise<RpcExtensionUIResponse | undefined> | RpcExtensionUIResponse | undefined;

export type RpcControlHandler = (
	request: RpcControlRequestPayload,
	signal: AbortSignal,
) => Promise<RpcControlResponsePayload> | RpcControlResponsePayload;

export interface RpcClientOptions {
	/** Path to the CLI entry point (default: `dist/cli.js`) */
	cliPath?: string;
	/** Working directory for the agent */
	cwd?: string;
	/** Environment variables */
	env?: Record<string, string>;
	/** Provider to use */
	provider?: string;
	/** Model ID to use */
	model?: string;
	/** Additional CLI arguments */
	args?: string[];
	/** Default request timeout in milliseconds (default: 30_000) */
	requestTimeoutMs?: number;
	/** Timeout for the `initialize` handshake in milliseconds (defaults to `requestTimeoutMs`) */
	initializeTimeoutMs?: number;
	/** Skip the v2 `initialize` handshake during `start()` (v1 compatibility) */
	skipInitialize?: boolean;
	/** Capabilities advertised in the `initialize` handshake */
	capabilities?: RpcInitializeCapabilities;
	/** Async handler for `extension_ui_request` dialogs/notifications (auto-cancels dialogs if omitted) */
	uiHandler?: RpcUIHandler;
	/** Async handler for `control_request` callbacks (`can_use_tool`, `hook_callback`; fail-closed if omitted) */
	controlHandler?: RpcControlHandler;
}

export interface ModelInfo {
	provider: string;
	id: string;
	contextWindow: number;
	reasoning: boolean;
}

export interface RpcRequestOptions {
	/** Optional AbortSignal cancelling the pending RPC request wait immediately. */
	signal?: AbortSignal;
	/** Per-request timeout in milliseconds; 0 waits without one. Default: the client's `requestTimeoutMs`, else 30_000. */
	timeoutMs?: number;
}

export type RpcClientEvent = JsonAgentSessionEvent | RpcPromptErrorEvent | RpcExtensionUIRequest;
export type RpcEventListener = (event: RpcClientEvent) => void;

const DIALOG_UI_METHODS = new Set<RpcExtensionUIRequest["method"]>(["select", "confirm", "input", "editor"]);
const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;

// ============================================================================
// RPC Client
// ============================================================================

export class RpcClient {
	private process: ChildProcess | null = null;
	private stopReadingStdout: (() => void) | null = null;
	private eventListeners: RpcEventListener[] = [];
	private pendingRequests = new Map<
		string,
		{ resolve: (response: RpcResponse) => void; reject: (error: Error) => void }
	>();
	private inFlightUiRequests = new Map<string, AbortController>();
	private inFlightControlRequests = new Map<string, AbortController>();
	private requestId = 0;
	private stderr = "";
	private exitError: Error | null = null;
	private initializeResult: RpcInitializeData | null = null;
	private options: RpcClientOptions;

	constructor(options: RpcClientOptions = {}) {
		this.options = options;
	}

	/** Start the RPC agent process and complete the `initialize` handshake. */
	async start(): Promise<void> {
		if (this.process) {
			throw new Error("Client already started");
		}

		this.exitError = null;
		this.initializeResult = null;

		const cliPath = this.options.cliPath ?? "dist/cli.js";
		const args = ["--mode", "rpc"];

		if (this.options.provider) args.push("--provider", this.options.provider);
		if (this.options.model) args.push("--model", this.options.model);
		if (this.options.args) args.push(...this.options.args);

		const childProcess = spawn("node", [cliPath, ...args], {
			cwd: this.options.cwd,
			env: { ...process.env, ...this.options.env },
			stdio: ["pipe", "pipe", "pipe"],
		});
		this.process = childProcess;

		childProcess.stderr?.on("data", (data) => {
			this.stderr += data.toString();
			process.stderr.write(data);
		});

		const spawnedPromise = new Promise<void>((resolve, reject) => {
			childProcess.once("spawn", () => resolve());
			childProcess.once("error", (err) => reject(err));
			childProcess.once("exit", (code, signal) => reject(this.createProcessExitError(code, signal)));
		});
		// Prevent unhandled rejections if spawn settles after another failure path.
		spawnedPromise.catch(() => {});

		childProcess.once("exit", (code, signal) => {
			if (this.process !== childProcess) return;
			const error = this.createProcessExitError(code, signal);
			this.exitError = error;
			this.abortInFlightCallbacks();
			this.rejectPendingRequests(error);
		});
		childProcess.once("error", (error) => {
			if (this.process !== childProcess) return;
			const processError = new Error(`Agent process error: ${error.message}. Stderr: ${this.stderr}`);
			this.exitError = processError;
			this.abortInFlightCallbacks();
			this.rejectPendingRequests(processError);
		});
		childProcess.stdin?.on("error", (error) => {
			if (this.process !== childProcess) return;
			const stdinError =
				this.exitError ?? new Error(`Agent process stdin error: ${error.message}. Stderr: ${this.stderr}`);
			this.exitError = stdinError;
			this.rejectPendingRequests(stdinError);
		});

		this.stopReadingStdout = attachJsonlLineReader(childProcess.stdout!, (line) => {
			this.handleLine(line);
		});

		try {
			await spawnedPromise;
			if (!this.options.skipInitialize) {
				const capabilities = this.buildInitializeCapabilities();
				const initTimeout = this.options.initializeTimeoutMs ?? this.options.requestTimeoutMs;
				const initData = await this.initialize(capabilities, initTimeout);
				const hasBlockingHook = capabilities?.hooks?.some((hook) => hook.onFailure === "block") ?? false;
				if (hasBlockingHook && !initData.hookOnFailureSupported) {
					throw new Error("RPC server does not support hook onFailure='block'; failing closed");
				}
				this.initializeResult = initData;
			}
		} catch (err) {
			await this.stop();
			throw err;
		}
	}

	/** Stop the RPC agent process. */
	async stop(): Promise<void> {
		const childProcess = this.process;
		if (!childProcess) {
			this.rejectPendingRequests(new Error("RPC client stopped"));
			return;
		}

		this.stopReadingStdout?.();
		this.stopReadingStdout = null;
		this.abortInFlightCallbacks();
		this.rejectPendingRequests(new Error("RPC client stopped"));

		if (childProcess.exitCode === null && childProcess.signalCode === null) {
			childProcess.kill("SIGTERM");
			await new Promise<void>((resolve) => {
				const timeout = setTimeout(() => {
					childProcess.kill("SIGKILL");
					resolve();
				}, 1000);
				childProcess.once("exit", () => {
					clearTimeout(timeout);
					resolve();
				});
			});
		}

		this.process = null;
	}

	/** Whether the child process is currently alive. */
	isRunning(): boolean {
		return this.process !== null && this.process.exitCode === null && this.process.signalCode === null;
	}

	/** Last `initialize` handshake payload returned by the server, if performed. */
	getInitializeResult(): RpcInitializeData | null {
		return this.initializeResult;
	}

	/** Subscribe to agent events. */
	onEvent(listener: RpcEventListener): () => void {
		this.eventListeners.push(listener);
		return () => {
			const index = this.eventListeners.indexOf(listener);
			if (index !== -1) this.eventListeners.splice(index, 1);
		};
	}

	/** Get collected stderr output (useful for debugging). */
	getStderr(): string {
		return this.stderr;
	}

	// =========================================================================
	// v2 Control Plane Methods
	// =========================================================================

	async initialize(capabilities?: RpcInitializeCapabilities, timeoutMs?: number): Promise<RpcInitializeData> {
		const cmd: RpcCommandBody = capabilities ? { type: "initialize", capabilities } : { type: "initialize" };
		const response = await (timeoutMs !== undefined ? this.send(cmd, { timeoutMs }) : this.send(cmd));
		const data = this.getData<RpcInitializeData>(response);
		this.initializeResult = data;
		return data;
	}

	async cancelControlRequest(requestId: string): Promise<{ cancelled: boolean }> {
		const response = await this.send({ type: "control_cancel_request", request_id: requestId });
		return this.getData(response);
	}

	async setPermissionMode(mode: string, bypass?: boolean): Promise<RpcPermissionModeResult> {
		const response = await this.send({
			type: "set_permission_mode",
			mode,
			...(bypass !== undefined ? { bypass } : {}),
		});
		return this.getData(response);
	}

	async getMcpStatus(): Promise<RpcMcpServerStatus[]> {
		const response = await this.send({ type: "mcp_status" });
		return this.getData<{ servers: RpcMcpServerStatus[] }>(response).servers;
	}

	async reconnectMcpServer(serverName: string, timeoutMs?: number): Promise<RpcMcpReconnectResult> {
		const cmd: RpcCommandBody = { type: "mcp_reconnect", serverName };
		const response = await (timeoutMs !== undefined ? this.send(cmd, { timeoutMs }) : this.send(cmd));
		return this.getData(response);
	}

	async toggleMcpServer(serverName: string, enabled: boolean): Promise<RpcMcpToggleResult> {
		const response = await this.send({ type: "mcp_toggle", serverName, enabled });
		return this.getData(response);
	}

	async stopTask(taskId: string): Promise<RpcStopTaskResult> {
		const response = await this.send({ type: "stop_task", taskId });
		return this.getData(response);
	}

	async getContextUsage(): Promise<RpcContextUsageBreakdown | null> {
		const response = await this.send({ type: "get_context_usage" });
		return this.getData(response);
	}

	// =========================================================================
	// Command Methods
	// =========================================================================

	async prompt(
		message: string,
		images?: ImageContent[],
		streamingBehavior?: "steer" | "followUp",
	): Promise<PromptDisposition> {
		const response = await this.send({ type: "prompt", message, images, streamingBehavior });
		return this.getData<{ disposition: PromptDisposition }>(response).disposition;
	}

	async steer(message: string, images?: ImageContent[]): Promise<QueuedInputDisposition> {
		const response = await this.send({ type: "steer", message, images });
		return this.getData<{ disposition: QueuedInputDisposition }>(response).disposition;
	}

	async followUp(message: string, images?: ImageContent[]): Promise<QueuedInputDisposition> {
		const response = await this.send({ type: "follow_up", message, images });
		return this.getData<{ disposition: QueuedInputDisposition }>(response).disposition;
	}

	async abort(): Promise<void> {
		await this.send({ type: "abort" });
	}

	async clearQueue(): Promise<{ steering: string[]; followUp: string[] }> {
		const response = await this.send({ type: "clear_queue" });
		return this.getData(response);
	}

	async newSession(parentSession?: string): Promise<{ cancelled: boolean }> {
		const response = await this.send({ type: "new_session", parentSession });
		return this.getData(response);
	}

	async getState(): Promise<RpcSessionState> {
		const response = await this.send({ type: "get_state" });
		return this.getData(response);
	}

	async setModel(provider: string, modelId: string): Promise<{ provider: string; id: string }> {
		const response = await this.send({ type: "set_model", provider, modelId });
		return this.getData(response);
	}

	async cycleModel(): Promise<{
		model: { provider: string; id: string };
		thinkingLevel: ThinkingLevel;
		isScoped: boolean;
	} | null> {
		const response = await this.send({ type: "cycle_model" });
		return this.getData(response);
	}

	async getAvailableModels(): Promise<ModelInfo[]> {
		const response = await this.send({ type: "get_available_models" });
		return this.getData<{ models: ModelInfo[] }>(response).models;
	}

	async setThinkingLevel(level: ThinkingLevel): Promise<void> {
		await this.send({ type: "set_thinking_level", level });
	}

	async cycleThinkingLevel(): Promise<{ level: ThinkingLevel } | null> {
		const response = await this.send({ type: "cycle_thinking_level" });
		return this.getData(response);
	}

	async getAvailableThinkingLevels(): Promise<ThinkingLevel[]> {
		const response = await this.send({ type: "get_available_thinking_levels" });
		return this.getData<{ levels: ThinkingLevel[] }>(response).levels;
	}

	async setSteeringMode(mode: "all" | "one-at-a-time"): Promise<void> {
		await this.send({ type: "set_steering_mode", mode });
	}

	/**
	 * Cap event frames at `maxBytes` (at least 16 KiB): bigger events arrive shrunk with
	 * `truncatedFrame: true`. `null` restores unbounded frames. Responses are never cut.
	 */
	async setFrameLimit(maxBytes: number | null): Promise<void> {
		await this.send({ type: "set_frame_limit", maxBytes });
	}

	/**
	 * Set follow-up mode.
	 */
	async setFollowUpMode(mode: "all" | "one-at-a-time"): Promise<void> {
		await this.send({ type: "set_follow_up_mode", mode });
	}

	async compact(customInstructions?: string, timeoutMs?: number): Promise<CompactionResult> {
		const cmd: RpcCommandBody = { type: "compact", customInstructions };
		const response = await (timeoutMs !== undefined ? this.send(cmd, { timeoutMs }) : this.send(cmd));
		return this.getData(response);
	}

	async setAutoCompaction(enabled: boolean): Promise<void> {
		await this.send({ type: "set_auto_compaction", enabled });
	}

	async setAutoRetry(enabled: boolean): Promise<void> {
		await this.send({ type: "set_auto_retry", enabled });
	}

	async abortRetry(): Promise<void> {
		await this.send({ type: "abort_retry" });
	}

	async bash(command: string, timeoutMs?: number): Promise<BashResult> {
		const cmd: RpcCommandBody = { type: "bash", command };
		const response = await (timeoutMs !== undefined ? this.send(cmd, { timeoutMs }) : this.send(cmd));
		return this.getData(response);
	}

	async abortBash(): Promise<void> {
		await this.send({ type: "abort_bash" });
	}

	async getSessionStats(): Promise<SessionStats> {
		const response = await this.send({ type: "get_session_stats" });
		return this.getData(response);
	}

	async exportHtml(outputPath?: string): Promise<{ path: string }> {
		const response = await this.send({ type: "export_html", outputPath });
		return this.getData(response);
	}

	async switchSession(sessionPath: string): Promise<{ cancelled: boolean }> {
		const response = await this.send({ type: "switch_session", sessionPath });
		return this.getData(response);
	}

	async fork(entryId: string): Promise<{ text: string; cancelled: boolean }> {
		const response = await this.send({ type: "fork", entryId });
		return this.getData(response);
	}

	async clone(): Promise<{ cancelled: boolean }> {
		const response = await this.send({ type: "clone" });
		return this.getData(response);
	}

	async getForkMessages(): Promise<Array<{ entryId: string; text: string }>> {
		const response = await this.send({ type: "get_fork_messages" });
		return this.getData<{ messages: Array<{ entryId: string; text: string }> }>(response).messages;
	}

	async getEntries(since?: string): Promise<{ entries: SessionEntry[]; leafId: string | null }> {
		const response = await this.send({ type: "get_entries", since });
		return this.getData<{ entries: SessionEntry[]; leafId: string | null }>(response);
	}

	async getTree(): Promise<{ tree: SessionTreeNode[]; leafId: string | null }> {
		const response = await this.send({ type: "get_tree" });
		return this.getData<{ tree: SessionTreeNode[]; leafId: string | null }>(response);
	}

	async getLastAssistantText(): Promise<string | null> {
		const response = await this.send({ type: "get_last_assistant_text" });
		return this.getData<{ text: string | null }>(response).text;
	}

	async setSessionName(name: string): Promise<void> {
		await this.send({ type: "set_session_name", name });
	}

	async rewindFiles(userMessageId: string, options?: RewindFilesOptions): Promise<RewindFilesResult> {
		const response = await this.send({
			type: "rewind_files",
			entryId: userMessageId,
			userMessageId,
			dryRun: options?.dryRun,
		});
		return this.getData<RewindFilesResult>(response);
	}

	async getMessages(): Promise<AgentMessage[]> {
		const response = await this.send({ type: "get_messages" });
		return this.getData<{ messages: AgentMessage[] }>(response).messages;
	}

	async getCommands(): Promise<RpcSlashCommand[]> {
		const response = await this.send({ type: "get_commands" });
		return this.getData<{ commands: RpcSlashCommand[] }>(response).commands;
	}

	// =========================================================================
	// Helpers
	// =========================================================================

	waitForIdle(timeout = 60000): Promise<void> {
		return new Promise((resolve, reject) => {
			const timer = setTimeout(() => {
				unsubscribe();
				reject(new Error(`Timeout waiting for agent to become idle. Stderr: ${this.stderr}`));
			}, timeout);

			const unsubscribe = this.onEvent((event) => {
				if (event.type === "agent_settled") {
					clearTimeout(timer);
					unsubscribe();
					resolve();
				}
			});
		});
	}

	/**
	 * Collect events until agent becomes idle.
	 */
	collectEvents(timeout = 60000): Promise<RpcClientEvent[]> {
		return this.startEventCollection(timeout).promise;
	}

	/**
	 * Send prompt and wait for completion, returning all events.
	 * When the prompt disposition is "handled", resolves with events collected so far without waiting for agent_settled.
	 */
	async promptAndWait(message: string, images?: ImageContent[], timeout = 60000): Promise<RpcClientEvent[]> {
		const collector = this.startEventCollection(timeout);
		// Prevent unhandled rejection if the collector times out while prompt() is awaiting its response.
		collector.promise.catch(() => {});
		try {
			const disposition = await this.prompt(message, images);
			if (disposition === "handled") {
				collector.finish();
			}
		} catch (error) {
			collector.cancel();
			throw error;
		}
		return collector.promise;
	}

	private startEventCollection(timeout: number): {
		promise: Promise<RpcClientEvent[]>;
		finish: () => void;
		cancel: () => void;
	} {
		const events: RpcClientEvent[] = [];
		let settled = false;
		let timer: ReturnType<typeof setTimeout>;
		let unsubscribe: () => void = () => {};
		let resolvePromise!: (events: RpcClientEvent[]) => void;

		const cleanup = () => {
			clearTimeout(timer);
			unsubscribe();
		};

		const promise = new Promise<RpcClientEvent[]>((resolve, reject) => {
			resolvePromise = resolve;
			timer = setTimeout(() => {
				if (settled) return;
				settled = true;
				unsubscribe();
				reject(new Error(`Timeout collecting events. Stderr: ${this.stderr}`));
			}, timeout);

			unsubscribe = this.onEvent((event) => {
				events.push(event);
				if (event.type === "agent_settled" && !settled) {
					settled = true;
					cleanup();
					resolve(events);
				}
			});
		});

		return {
			promise,
			finish: () => {
				if (settled) return;
				settled = true;
				cleanup();
				resolvePromise(events);
			},
			cancel: () => {
				if (settled) return;
				settled = true;
				cleanup();
			},
		};
	}

	// =========================================================================
	// Internal
	// =========================================================================

	private buildInitializeCapabilities(): RpcInitializeCapabilities | undefined {
		const configured = this.options.capabilities;
		const canUseTool = configured?.canUseTool ?? (this.options.controlHandler !== undefined ? true : undefined);
		if (canUseTool === undefined && !configured?.hooks) {
			return undefined;
		}
		return {
			...(canUseTool !== undefined ? { canUseTool } : {}),
			...(configured?.hooks ? { hooks: configured.hooks } : {}),
		};
	}

	private writeStdin(payload: object): void {
		const stdin = this.process?.stdin;
		if (!stdin || stdin.destroyed || !stdin.writable) return;
		try {
			stdin.write(serializeJsonLine(payload));
		} catch {
			// Ignore broken pipe writes during shutdown.
		}
	}

	private handleLine(line: string): void {
		let data: unknown;
		try {
			data = JSON.parse(line);
		} catch {
			return;
		}
		if (typeof data !== "object" || data === null || !("type" in data)) {
			return;
		}
		const record = data as { type: string; id?: string };

		if (record.type === "response" && record.id && this.pendingRequests.has(record.id)) {
			const pending = this.pendingRequests.get(record.id)!;
			this.pendingRequests.delete(record.id);
			pending.resolve(data as RpcResponse);
			return;
		}

		if (record.type === "extension_ui_request") {
			const uiReq = data as RpcExtensionUIRequest;
			void this.dispatchExtensionUIRequest(uiReq);
			for (const listener of [...this.eventListeners]) {
				listener(uiReq);
			}
			return;
		}

		if (record.type === "control_request") {
			void this.dispatchControlRequest(data as RpcControlRequest);
			return;
		}

		if (record.type === "control_cancel_request") {
			const cancel = data as RpcControlCancelRequest;
			this.inFlightControlRequests.get(cancel.request_id)?.abort();
			this.inFlightUiRequests.get(cancel.request_id)?.abort();
			return;
		}

		for (const listener of [...this.eventListeners]) {
			listener(data as RpcClientEvent);
		}
	}

	private async dispatchExtensionUIRequest(request: RpcExtensionUIRequest): Promise<void> {
		const isDialog = DIALOG_UI_METHODS.has(request.method);
		const controller = new AbortController();
		if (isDialog) {
			this.inFlightUiRequests.set(request.id, controller);
		}
		try {
			if (!this.options.uiHandler) {
				if (isDialog) {
					this.writeStdin({ type: "extension_ui_response", id: request.id, cancelled: true });
				}
				return;
			}
			const result = await this.options.uiHandler(request, controller.signal);
			if (!isDialog || controller.signal.aborted) return;
			this.writeStdin(result ?? { type: "extension_ui_response", id: request.id, cancelled: true });
		} catch {
			if (isDialog && !controller.signal.aborted) {
				this.writeStdin({ type: "extension_ui_response", id: request.id, cancelled: true });
			}
		} finally {
			if (isDialog) {
				this.inFlightUiRequests.delete(request.id);
			}
		}
	}

	private async dispatchControlRequest(envelope: RpcControlRequest): Promise<void> {
		const controller = new AbortController();
		this.inFlightControlRequests.set(envelope.request_id, controller);
		try {
			let response: RpcControlResponsePayload;
			if (!this.options.controlHandler) {
				response =
					envelope.request.kind === "can_use_tool"
						? { kind: "deny", message: "No can_use_tool handler" }
						: { kind: "error", error: "No hook_callback handler" };
			} else {
				try {
					response = await this.options.controlHandler(envelope.request, controller.signal);
				} catch (err) {
					const message = err instanceof Error ? err.message : String(err);
					response =
						envelope.request.kind === "can_use_tool"
							? { kind: "deny", message: `can_use_tool handler error: ${message}` }
							: { kind: "error", error: message };
				}
			}
			if (controller.signal.aborted) return;
			const reply: RpcControlResponse = {
				type: "control_response",
				request_id: envelope.request_id,
				response,
			};
			this.writeStdin(reply);
		} finally {
			this.inFlightControlRequests.delete(envelope.request_id);
		}
	}

	private abortInFlightCallbacks(): void {
		for (const controller of [...this.inFlightUiRequests.values()]) controller.abort();
		for (const controller of [...this.inFlightControlRequests.values()]) controller.abort();
		this.inFlightUiRequests.clear();
		this.inFlightControlRequests.clear();
	}

	private createProcessExitError(code: number | null, signal: NodeJS.Signals | null): Error {
		return new Error(`Agent process exited (code=${code} signal=${signal}). Stderr: ${this.stderr}`);
	}

	private rejectPendingRequests(error: Error): void {
		for (const pending of this.pendingRequests.values()) {
			pending.reject(error);
		}
		this.pendingRequests.clear();
	}

	/**
	 * Send a raw typed RPC command with optional cancellation signal or custom timeout.
	 */
	async request<T = unknown>(command: RpcCommandBody, options?: RpcRequestOptions): Promise<T> {
		const response = await this.send(command, options);
		return this.getData<T>(response);
	}

	async send(command: RpcCommandBody, options?: RpcRequestOptions): Promise<RpcResponse> {
		if (options?.signal?.aborted) {
			throw options.signal.reason instanceof Error ? options.signal.reason : new Error("RPC request aborted");
		}
		const childProcess = this.process;
		const stdin = childProcess?.stdin;
		if (!childProcess || !stdin) {
			throw new Error("Client not started");
		}
		if (this.exitError) {
			throw this.exitError;
		}
		if (childProcess.exitCode !== null) {
			const error = this.createProcessExitError(childProcess.exitCode, childProcess.signalCode);
			this.exitError = error;
			throw error;
		}
		if (stdin.destroyed || !stdin.writable) {
			const error = new Error(`Agent process stdin is not writable. Stderr: ${this.stderr}`);
			this.exitError = error;
			throw error;
		}

		const id = `req_${++this.requestId}`;
		const fullCommand = { ...command, id } as RpcCommand;
		const timeoutMs = options?.timeoutMs ?? this.options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;

		return new Promise((resolve, reject) => {
			const cleanup = () => {
				if (timeout !== undefined) clearTimeout(timeout);
				options?.signal?.removeEventListener("abort", onAbort);
			};

			const onAbort = () => {
				cleanup();
				this.pendingRequests.delete(id);
				reject(options?.signal?.reason instanceof Error ? options.signal.reason : new Error("RPC request aborted"));
			};

			const timeout =
				timeoutMs > 0
					? setTimeout(() => {
							cleanup();
							this.pendingRequests.delete(id);
							reject(new Error(`Timeout waiting for response to ${command.type}. Stderr: ${this.stderr}`));
						}, timeoutMs)
					: undefined;

			options?.signal?.addEventListener("abort", onAbort, { once: true });

			this.pendingRequests.set(id, {
				resolve: (response) => {
					cleanup();
					resolve(response);
				},
				reject: (error) => {
					cleanup();
					reject(error);
				},
			});

			try {
				stdin.write(serializeJsonLine(fullCommand));
			} catch (error: unknown) {
				const writeError = error instanceof Error ? error : new Error(String(error));
				const pending = this.pendingRequests.get(id);
				this.pendingRequests.delete(id);
				pending?.reject(writeError);
			}
		});
	}

	private getData<T>(response: RpcResponse): T {
		if (!response.success) {
			const errorResponse = response as Extract<RpcResponse, { success: false }>;
			throw new Error(errorResponse.error);
		}
		const successResponse = response as Extract<RpcResponse, { success: true; data: unknown }>;
		return successResponse.data as T;
	}
}
