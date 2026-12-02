/**
 * RPC mode: Headless operation with JSON stdin/stdout protocol.
 *
 * Used for embedding the agent in other applications.
 * Receives commands as JSON on stdin, outputs events and responses as JSON on stdout.
 *
 * Protocol:
 * - Commands: JSON objects with `type` field, optional `id` for correlation
 * - Responses: JSON objects with `type: "response"`, `command`, `success`, and optional `data`/`error`
 * - Events: AgentSessionEvent objects streamed as they occur
 * - Extension UI: Extension UI requests are emitted, client responds with extension_ui_response
 */

import * as crypto from "node:crypto";
import type { PromptOptions } from "../../core/agent-session.ts";
import type { AgentSessionRuntime } from "../../core/agent-session-runtime.ts";
import type {
	ExtensionUIContext,
	ExtensionUIDialogOptions,
	ExtensionWidgetOptions,
	WorkingIndicatorOptions,
} from "../../core/extensions/index.ts";
import {
	flushRawStdout,
	takeOverStdout,
	waitForRawStdoutBackpressure,
	writeRawStdout,
} from "../../core/output-guard.ts";
import { createProcessShutdown } from "../../core/process-shutdown.ts";
import { killTrackedDetachedChildren } from "../../utils/shell.ts";
import { writeDiagnosticsToStderr } from "../diagnostics-stderr.ts";
import { type Theme, theme } from "../interactive/theme/theme.ts";
import { toJsonEvent } from "../json-event.ts";
import { MIN_FRAME_LIMIT_BYTES, serializeLimited } from "./frame-limit.ts";
import { attachJsonlLineReader, serializeJsonLine } from "./jsonl.ts";
import { collectSlashCommands, RpcControlPlane } from "./rpc-control.ts";
import { MAX_PROMPT_ID_LENGTH, PromptIdStore } from "./rpc-idempotency.ts";
import type {
	RpcCommand,
	RpcControlCancelRequest,
	RpcControlRequest,
	RpcControlResponse,
	RpcExtensionUIRequest,
	RpcExtensionUIResponse,
	RpcPromptErrorEvent,
	RpcResponse,
	RpcSessionState,
} from "./rpc-types.ts";
import { MAX_LIVE_WAITERS, RpcWaiters } from "./rpc-wait.ts";

// Re-export types for consumers
export type {
	RpcCommand,
	RpcContextUsageBreakdown,
	RpcControlCancelRequest,
	RpcControlRequest,
	RpcControlResponse,
	RpcExtensionUIRequest,
	RpcExtensionUIResponse,
	RpcInitializeData,
	RpcPromptErrorEvent,
	RpcResponse,
	RpcSessionState,
} from "./rpc-types.ts";

// Commands that replace the session; they run one at a time and later commands wait for them.
const SESSION_SWITCH_COMMANDS: ReadonlySet<string> = new Set(["new_session", "switch_session", "fork", "clone"]);
// Commands that must act at once, even while a session switch is pending.
const IMMEDIATE_COMMANDS: ReadonlySet<string> = new Set(["abort", "steer", "abort_retry", "abort_bash"]);

/**
 * Run in RPC mode.
 * Listens for JSON commands on stdin, outputs events and responses on stdout.
 */
export async function runRpcMode(runtimeHost: AgentSessionRuntime): Promise<never> {
	takeOverStdout();
	let session = runtimeHost.session;
	let unsubscribe: (() => void) | undefined;
	let unsubscribeBackpressure: (() => void) | undefined;

	const output = (obj: RpcResponse | RpcExtensionUIRequest | RpcControlRequest | RpcPromptErrorEvent | object) => {
		writeRawStdout(serializeJsonLine(obj));
	};
	// Event frame cap set by `set_frame_limit` (audit finding 21); undefined keeps v1's unbounded frames.
	let frameLimit: number | undefined;
	const outputEvent = (event: object) => {
		writeRawStdout(frameLimit === undefined ? serializeJsonLine(event) : serializeLimited(event, frameLimit));
	};

	const promptIds = new PromptIdStore();
	const waiters = new RpcWaiters();
	// A prompt command is running from its arrival until `session.prompt` settles, before the agent shows as busy.
	let promptsInFlight = 0;
	const isBusy = (): boolean => !session.isIdle || promptsInFlight > 0;

	const controlPlane = new RpcControlPlane((req) => {
		output(req);
		// A permission prompt waits for the host: `wait` answers so the client can respond.
		if (req.request.kind === "can_use_tool") waiters.release();
	});

	const success = <T extends RpcCommand["type"]>(
		id: string | undefined,
		command: T,
		data?: object | null,
	): RpcResponse => {
		if (data === undefined) {
			return { id, type: "response", command, success: true } as RpcResponse;
		}
		return { id, type: "response", command, success: true, data } as RpcResponse;
	};

	const error = (id: string | undefined, command: string, message: string): RpcResponse => {
		return { id, type: "response", command, success: false, error: message };
	};

	// Pending extension UI requests waiting for response
	const pendingExtensionRequests = new Map<
		string,
		{
			resolve: (value: RpcExtensionUIResponse) => void;
			reject: (error: Error) => void;
			abortController: AbortController;
		}
	>();

	// Extension shutdown requests (ctx.shutdown()) wait until input is attached, no command is
	// being handled, and the session is idle. See checkShutdownRequested().
	let shutdownRequested = false;
	let inputReady = false;
	let activeCommands = 0;
	let shutdownSignal: NodeJS.Signals | undefined;

	/** Helper for dialog methods with signal/timeout and `control_cancel_request` support */
	function createDialogPromise<T>(
		opts: ExtensionUIDialogOptions | undefined,
		defaultValue: T,
		request: Record<string, unknown>,
		parseResponse: (response: RpcExtensionUIResponse) => T,
	): Promise<T> {
		if (opts?.signal?.aborted) return Promise.resolve(defaultValue);

		const id = crypto.randomUUID();
		const abortController = new AbortController();
		return new Promise((resolve, reject) => {
			let settled = false;
			let timeoutId: ReturnType<typeof setTimeout> | undefined;

			const cleanup = () => {
				if (timeoutId) clearTimeout(timeoutId);
				opts?.signal?.removeEventListener("abort", onAbort);
				abortController.signal.removeEventListener("abort", onAbort);
				pendingExtensionRequests.delete(id);
			};

			const settle = (value: T) => {
				if (settled) return;
				settled = true;
				cleanup();
				resolve(value);
			};

			const onAbort = () => settle(defaultValue);
			opts?.signal?.addEventListener("abort", onAbort, { once: true });
			abortController.signal.addEventListener("abort", onAbort, { once: true });

			if (opts?.timeout) {
				timeoutId = setTimeout(() => settle(defaultValue), opts.timeout);
			}

			pendingExtensionRequests.set(id, {
				resolve: (response: RpcExtensionUIResponse) => settle(parseResponse(response)),
				reject: (err: Error) => {
					if (settled) return;
					settled = true;
					cleanup();
					reject(err);
				},
				abortController,
			});
			output({ type: "extension_ui_request", id, ...request } as RpcExtensionUIRequest);
			waiters.release();
		});
	}

	/** Cancel an in-flight UI dialog or control-plane callback by request_id. */
	function cancelPendingRequest(requestId: string): boolean {
		const pendingUi = pendingExtensionRequests.get(requestId);
		if (pendingUi) {
			pendingUi.abortController.abort();
			return true;
		}
		return controlPlane.cancelControlRequest(requestId);
	}

	/**
	 * Create an extension UI context that uses the RPC protocol.
	 */
	const createExtensionUIContext = (): ExtensionUIContext => ({
		select: (title, options, opts) =>
			// Frozen v1 RpcExtensionUIResponse wire format distinguishes variants by field presence.
			createDialogPromise(opts, undefined, { method: "select", title, options, timeout: opts?.timeout }, (r) =>
				"cancelled" in r && r.cancelled ? undefined : "value" in r ? r.value : undefined,
			),

		confirm: async (title, message, opts) => {
			const routed = await controlPlane.tryHandleConfirmViaCanUseTool(message, opts?.signal);
			if (routed.handled) {
				return routed.confirmed;
			}
			// Frozen v1 RpcExtensionUIResponse wire format distinguishes variants by field presence.
			return createDialogPromise(opts, false, { method: "confirm", title, message, timeout: opts?.timeout }, (r) =>
				"cancelled" in r && r.cancelled ? false : "confirmed" in r ? r.confirmed : false,
			);
		},

		input: (title, placeholder, opts) =>
			// Frozen v1 RpcExtensionUIResponse wire format distinguishes variants by field presence.
			createDialogPromise(opts, undefined, { method: "input", title, placeholder, timeout: opts?.timeout }, (r) =>
				"cancelled" in r && r.cancelled ? undefined : "value" in r ? r.value : undefined,
			),

		notify(message: string, type?: "info" | "warning" | "error"): void {
			// Fire and forget - no response needed
			output({
				type: "extension_ui_request",
				id: crypto.randomUUID(),
				method: "notify",
				message,
				notifyType: type,
			} as RpcExtensionUIRequest);
		},

		onTerminalInput(): () => void {
			// Raw terminal input not supported in RPC mode
			return () => {};
		},

		setStatus(key: string, text: string | undefined): void {
			// Fire and forget - no response needed
			output({
				type: "extension_ui_request",
				id: crypto.randomUUID(),
				method: "setStatus",
				statusKey: key,
				statusText: text,
			} as RpcExtensionUIRequest);
		},

		setWorkingMessage(_message?: string): void {
			// Working message not supported in RPC mode - requires TUI loader access
		},

		setWorkingVisible(_visible: boolean): void {
			// Working visibility not supported in RPC mode - requires TUI loader access
		},

		setWorkingIndicator(_options?: WorkingIndicatorOptions): void {
			// Working indicator customization not supported in RPC mode - requires TUI loader access
		},

		setHiddenThinkingLabel(_label?: string): void {
			// Hidden thinking label not supported in RPC mode - requires TUI message rendering access
		},

		setWidget(key: string, content: unknown, options?: ExtensionWidgetOptions): void {
			// Only support string arrays in RPC mode - factory functions are ignored
			if (content === undefined || Array.isArray(content)) {
				output({
					type: "extension_ui_request",
					id: crypto.randomUUID(),
					method: "setWidget",
					widgetKey: key,
					widgetLines: content as string[] | undefined,
					widgetPlacement: options?.placement,
				} as RpcExtensionUIRequest);
			}
			// Component factories are not supported in RPC mode - would need TUI access
		},

		setFooter(_factory: unknown): void {
			// Custom footer not supported in RPC mode - requires TUI access
		},

		setHeader(_factory: unknown): void {
			// Custom header not supported in RPC mode - requires TUI access
		},

		setTitle(title: string): void {
			// Fire and forget - host can implement terminal title control
			output({
				type: "extension_ui_request",
				id: crypto.randomUUID(),
				method: "setTitle",
				title,
			} as RpcExtensionUIRequest);
		},

		async custom() {
			// Custom UI not supported in RPC mode
			return undefined as never;
		},

		pasteToEditor(text: string): void {
			// Paste handling not supported in RPC mode - falls back to setEditorText
			this.setEditorText(text);
		},

		setEditorText(text: string): void {
			// Fire and forget - host can implement editor control
			output({
				type: "extension_ui_request",
				id: crypto.randomUUID(),
				method: "set_editor_text",
				text,
			} as RpcExtensionUIRequest);
		},

		getEditorText(): string {
			// Synchronous method can't wait for RPC response
			// Host should track editor state locally if needed
			return "";
		},

		editor(title: string, prefill?: string): Promise<string | undefined> {
			// Frozen v1 RpcExtensionUIResponse wire format distinguishes variants by field presence.
			return createDialogPromise(undefined, undefined, { method: "editor", title, prefill }, (r) =>
				"cancelled" in r && r.cancelled ? undefined : "value" in r ? r.value : undefined,
			);
		},

		addAutocompleteProvider(): void {
			// Autocomplete provider composition is not supported in RPC mode
		},

		setEditorComponent(): void {
			// Custom editor components not supported in RPC mode
		},

		getEditorComponent() {
			// Custom editor components not supported in RPC mode
			return undefined;
		},

		get theme() {
			return theme;
		},

		getAllThemes() {
			return [];
		},

		getTheme(_name: string) {
			return undefined;
		},

		setTheme(_theme: string | Theme) {
			// Theme switching not supported in RPC mode
			return { success: false, error: "Theme switching not supported in RPC mode" };
		},

		getToolsExpanded() {
			// Tool expansion not supported in RPC mode - no TUI
			return false;
		},

		setToolsExpanded(_expanded: boolean) {
			// Tool expansion not supported in RPC mode - no TUI
		},
	});

	runtimeHost.setRebindSession(async () => {
		await rebindSession();
		// stderr, never stdout: stdout carries the RPC protocol.
		writeDiagnosticsToStderr(runtimeHost.takeUnreportedDiagnostics());
	});

	let detachInput = () => {};

	/** Dispose the runtime within the grace timeout and exit. Runs once; later calls do nothing. */
	const shutdownController = createProcessShutdown(
		async () => {
			// Stop reading first, so no command starts against a runtime that is being disposed.
			detachInput();
			// A pending `wait` answers now instead of when its timer fires after the process is gone.
			waiters.release();
			for (const [id, pending] of pendingExtensionRequests) {
				pendingExtensionRequests.delete(id);
				pending.abortController.abort();
				pending.reject(new Error("RPC mode is shutting down"));
			}
			controlPlane.dispose();
			unsubscribe?.();
			unsubscribeBackpressure?.();
			await runtimeHost.dispose();
			process.stdin.pause();
			if (shutdownSignal !== "SIGTERM") {
				await flushRawStdout();
			}
		},
		{
			complete: (code) => {
				// dispose() only starts killing a running `bash` command, which on Windows loses the race with
				// exit. After the last await, so it also catches a shell spawned after the abort.
				killTrackedDetachedChildren();
				process.exit(code);
			},
			forceExit: (code) => {
				killTrackedDetachedChildren();
				process.exit(code);
			},
		},
	);

	function shutdown(exitCode = 0): Promise<void> {
		return shutdownController.shutdown(exitCode);
	}

	/**
	 * Shut down if an extension requested it and nothing still needs the process: input is attached,
	 * no command (including a prompt that has not settled) is being handled, and the session is idle.
	 * Each of those ending calls this again.
	 */
	function checkShutdownRequested(): void {
		if (
			!shutdownRequested ||
			shutdownController.isShuttingDown ||
			!inputReady ||
			activeCommands > 0 ||
			!session.isIdle
		)
			return;
		void shutdown();
	}

	const rebindSession = async (): Promise<void> => {
		session = runtimeHost.session;
		controlPlane.installToolHooks(session);
		// Subscribe before binding so events emitted by session_start handlers (e.g. appended entries) reach the client.
		unsubscribe?.();
		unsubscribeBackpressure?.();
		unsubscribe = session.subscribe((event) => {
			outputEvent(toJsonEvent(event));
			if (event.type === "agent_end") waiters.release();
			if (event.type === "agent_settled") {
				checkShutdownRequested();
			}
		});
		unsubscribeBackpressure = session.agent.subscribe(async () => {
			await waitForRawStdoutBackpressure();
		});
		await session.bindExtensions({
			uiContext: createExtensionUIContext(),
			mode: "rpc",
			commandContextActions: {
				waitForIdle: () => session.waitForIdle(),
				newSession: async (options) => runtimeHost.newSession(options),
				fork: async (entryId, forkOptions) => {
					const result = await runtimeHost.fork(entryId, forkOptions);
					return { cancelled: result.cancelled };
				},
				navigateTree: async (targetId, options) => {
					const result = await session.navigateTree(targetId, {
						summarize: options?.summarize,
						customInstructions: options?.customInstructions,
						replaceInstructions: options?.replaceInstructions,
						label: options?.label,
					});
					return { cancelled: result.cancelled };
				},
				switchSession: async (sessionPath, options) => {
					return runtimeHost.switchSession(sessionPath, options);
				},
				reload: async () => {
					await session.reload();
				},
			},
			shutdownHandler: () => {
				shutdownRequested = true;
				// An idle session has no command response or agent_settled left to check the flag.
				// Check on the next tick so the requesting handler finishes first.
				setImmediate(checkShutdownRequested);
			},
			onError: (err) => {
				output({ type: "extension_error", extensionPath: err.extensionPath, event: err.event, error: err.error });
			},
		});
	};

	const registerSignalHandlers = (): void => {
		const signals: NodeJS.Signals[] = ["SIGTERM", "SIGHUP"];

		for (const signal of signals) {
			const exitCode = signal === "SIGHUP" ? 129 : 143;
			// Handlers stay registered until exit: without one, a signal during shutdown would kill
			// the process before dispose() finishes (for example a pending MCP token refresh).
			process.on(signal, () => {
				killTrackedDetachedChildren();
				if (!shutdownController.isShuttingDown) {
					shutdownSignal = signal;
				}
				shutdownController.interrupt(exitCode);
			});
		}
	};

	await rebindSession();
	registerSignalHandlers();

	// Handle a single command
	const handleCommand = async (command: RpcCommand): Promise<RpcResponse | undefined> => {
		const id = command.id;
		// Wire input: a key that is not a non-empty string cannot name a command, and ignoring it would run twice.
		if (command.type === "prompt" || command.type === "steer" || command.type === "follow_up") {
			const { promptId } = command;
			if (promptId !== undefined && !(typeof promptId === "string" && promptId)) {
				return error(id, command.type, "promptId must be a non-empty string");
			}
			if (promptId !== undefined && promptId.length > MAX_PROMPT_ID_LENGTH) {
				return error(id, command.type, `promptId must be at most ${MAX_PROMPT_ID_LENGTH} characters`);
			}
		}

		switch (command.type) {
			// =================================================================
			// Handshake & Control Plane (v2)
			// =================================================================

			case "initialize": {
				return success(id, "initialize", controlPlane.initialize(session, command.capabilities));
			}

			case "control_cancel_request": {
				const cancelled = cancelPendingRequest(command.request_id);
				return id !== undefined ? success(id, "control_cancel_request", { cancelled }) : undefined;
			}

			case "set_permission_mode": {
				const result = controlPlane.setPermissionMode(command.mode, command.bypass);
				return success(id, "set_permission_mode", result);
			}

			case "mcp_status": {
				const servers = await controlPlane.getMcpStatus(session);
				return success(id, "mcp_status", { servers });
			}

			case "mcp_reconnect": {
				const result = await controlPlane.reconnectMcpServer(command.serverName);
				return success(id, "mcp_reconnect", result);
			}

			case "mcp_toggle": {
				const result = await controlPlane.toggleMcpServer(session, command.serverName, command.enabled);
				return success(id, "mcp_toggle", result);
			}

			case "stop_task": {
				const result = controlPlane.stopTask(command.taskId);
				return success(id, "stop_task", result);
			}

			case "get_context_usage": {
				const breakdown = controlPlane.getContextUsage(session);
				return success(id, "get_context_usage", breakdown);
			}

			// =================================================================
			// Prompting
			// =================================================================

			case "prompt": {
				const { promptId } = command;
				const duplicate = promptId === undefined ? undefined : promptIds.claim("prompt", promptId, id);
				if (duplicate) return duplicate;
				// Start prompt handling immediately, but emit the authoritative response only after
				// prompt preflight succeeds. Queued and immediately handled prompts also count as success.
				let preflightSucceeded = false;
				// Extension commands run inside prompt(); defer shutdown requests until it settles.
				activeCommands++;
				promptsInFlight++;
				const promptOptions: PromptOptions & { verbatim?: boolean } = {
					images: command.images,
					streamingBehavior: command.streamingBehavior,
					source: "rpc",
					...(command.verbatim !== undefined ? { verbatim: command.verbatim } : {}),
					preflightResult: (disposition) => {
						preflightSucceeded = true;
						const accepted = success(id, "prompt", { disposition });
						if (promptId !== undefined) promptIds.accept("prompt", promptId, accepted);
						output(accepted);
					},
				};
				void session
					.prompt(command.message, promptOptions)
					.catch((e: unknown) => {
						const message = e instanceof Error ? e.message : String(e);
						if (!preflightSucceeded) {
							const failed = error(id, "prompt", message);
							if (promptId !== undefined) promptIds.reject("prompt", promptId, failed);
							output(failed);
						} else {
							const promptError: RpcPromptErrorEvent = {
								type: "prompt_error",
								...(id !== undefined ? { id } : {}),
								error: message,
							};
							output(promptError);
						}
					})
					.finally(() => {
						// Settled without any answer: free the key so a resend runs and a waiting duplicate answers.
						if (promptId !== undefined && !preflightSucceeded) {
							promptIds.reject("prompt", promptId, error(id, "prompt", "Prompt ended without being accepted"));
						}
						activeCommands--;
						promptsInFlight--;
						if (!isBusy()) waiters.release();
						checkShutdownRequested();
					});
				return undefined;
			}

			case "steer": {
				return promptIds.run("steer", command.promptId, id, async () =>
					success(id, "steer", {
						disposition: await session.steer(command.message, command.images, { source: "rpc" }),
					}),
				);
			}

			case "follow_up": {
				return promptIds.run("follow_up", command.promptId, id, async () =>
					success(id, "follow_up", {
						disposition: await session.followUp(command.message, command.images, { source: "rpc" }),
					}),
				);
			}

			case "wait": {
				// Wire input: a non-number would make the timer fire at once or never.
				if (command.timeoutMs !== undefined && !(Number.isFinite(command.timeoutMs) && command.timeoutMs >= 0)) {
					return error(id, "wait", "timeoutMs must be a non-negative number");
				}
				const interactionPending = pendingExtensionRequests.size > 0 || controlPlane.hasPendingRequests;
				if (!isBusy() || interactionPending) return success(id, "wait", { timedOut: false });
				if (waiters.size >= MAX_LIVE_WAITERS) {
					return error(id, "wait", `too many pending wait commands (max ${MAX_LIVE_WAITERS})`);
				}
				return success(id, "wait", await waiters.wait(command.timeoutMs));
			}

			case "abort": {
				await session.abort();
				return success(id, "abort");
			}

			case "clear_queue": {
				return success(id, "clear_queue", session.clearQueue());
			}

			case "new_session": {
				const options = command.parentSession ? { parentSession: command.parentSession } : undefined;
				const result = await runtimeHost.newSession(options);
				return success(id, "new_session", result);
			}

			// =================================================================
			// State
			// =================================================================

			case "get_state": {
				const state: RpcSessionState = {
					model: session.model,
					thinkingLevel: session.thinkingLevel,
					isStreaming: session.isStreaming,
					isCompacting: session.isCompacting,
					steeringMode: session.steeringMode,
					followUpMode: session.followUpMode,
					sessionFile: session.sessionFile,
					sessionId: session.sessionId,
					sessionName: session.sessionName,
					autoCompactionEnabled: session.autoCompactionEnabled,
					messageCount: session.messages.length,
					pendingMessageCount: session.pendingMessageCount,
				};
				return success(id, "get_state", state);
			}

			// =================================================================
			// Model
			// =================================================================

			case "set_model": {
				const models = session.modelRuntime.getAvailableSnapshot();
				const model = models.find((m) => m.provider === command.provider && m.id === command.modelId);
				if (!model) {
					return error(id, "set_model", `Model not found: ${command.provider}/${command.modelId}`);
				}
				await session.setModel(model);
				return success(id, "set_model", model);
			}

			case "cycle_model": {
				const result = await session.cycleModel();
				if (!result) {
					return success(id, "cycle_model", null);
				}
				return success(id, "cycle_model", result);
			}

			case "get_available_models": {
				const models = session.modelRuntime.getAvailableSnapshot();
				return success(id, "get_available_models", { models });
			}

			// =================================================================
			// Thinking
			// =================================================================

			case "set_thinking_level": {
				session.setThinkingLevel(command.level);
				return success(id, "set_thinking_level");
			}

			case "cycle_thinking_level": {
				const level = session.cycleThinkingLevel();
				if (!level) {
					return success(id, "cycle_thinking_level", null);
				}
				return success(id, "cycle_thinking_level", { level });
			}

			case "get_available_thinking_levels": {
				const levels = session.getAvailableThinkingLevels();
				return success(id, "get_available_thinking_levels", { levels });
			}

			// =================================================================
			// Queue Modes
			// =================================================================

			case "set_steering_mode": {
				session.setSteeringMode(command.mode);
				return success(id, "set_steering_mode");
			}

			case "set_frame_limit": {
				// Wire input: a client may send anything here.
				const max = command.maxBytes;
				if (max !== null && (typeof max !== "number" || !Number.isFinite(max) || max < MIN_FRAME_LIMIT_BYTES))
					return error(id, "set_frame_limit", `maxBytes must be null or a number >= ${MIN_FRAME_LIMIT_BYTES}`);
				frameLimit = max ?? undefined;
				return success(id, "set_frame_limit");
			}

			case "set_follow_up_mode": {
				session.setFollowUpMode(command.mode);
				return success(id, "set_follow_up_mode");
			}

			// =================================================================
			// Compaction
			// =================================================================

			case "compact": {
				const result = await session.compact(command.customInstructions);
				return success(id, "compact", result);
			}

			case "set_auto_compaction": {
				session.setAutoCompactionEnabled(command.enabled);
				return success(id, "set_auto_compaction");
			}

			// =================================================================
			// Retry
			// =================================================================

			case "set_auto_retry": {
				session.setAutoRetryEnabled(command.enabled);
				return success(id, "set_auto_retry");
			}

			case "abort_retry": {
				session.abortRetry();
				return success(id, "abort_retry");
			}

			// =================================================================
			// Bash
			// =================================================================

			case "bash": {
				const gated = await session.gateUserBashCall(command.command);
				if (gated?.block) {
					return error(id, "bash", gated.reason ?? "Command blocked by permission policy");
				}

				const eventResult = await session.extensionRunner.emitUserBash({
					type: "user_bash",
					command: command.command,
					excludeFromContext: command.excludeFromContext ?? false,
					cwd: session.sessionManager.getCwd(),
				});

				if (eventResult?.result) {
					session.recordBashResult(command.command, eventResult.result, {
						excludeFromContext: command.excludeFromContext,
					});
					return success(id, "bash", eventResult.result);
				}

				const result = await session.executeBash(command.command, undefined, {
					excludeFromContext: command.excludeFromContext,
					id,
					operations: eventResult?.operations,
				});
				return success(id, "bash", result);
			}

			case "abort_bash": {
				session.abortBash();
				return success(id, "abort_bash");
			}

			// =================================================================
			// Session
			// =================================================================

			case "get_session_stats": {
				const stats = session.getSessionStats();
				return success(id, "get_session_stats", stats);
			}

			case "export_html": {
				const path = await session.exportToHtml(command.outputPath);
				return success(id, "export_html", { path });
			}

			case "switch_session": {
				const result = await runtimeHost.switchSession(command.sessionPath);
				return success(id, "switch_session", result);
			}

			case "fork": {
				const result = await runtimeHost.fork(command.entryId);
				return success(id, "fork", { text: result.selectedText, cancelled: result.cancelled });
			}

			case "clone": {
				const leafId = session.sessionManager.getLeafId();
				if (!leafId) {
					return error(id, "clone", "Cannot clone session: no current entry selected");
				}
				const result = await runtimeHost.fork(leafId, { position: "at" });
				return success(id, "clone", { cancelled: result.cancelled });
			}

			case "get_fork_messages": {
				const messages = session.getUserMessagesForForking();
				return success(id, "get_fork_messages", { messages });
			}

			case "get_entries": {
				const sessionManager = session.sessionManager;
				let entries = sessionManager.getEntries();
				if (command.since !== undefined) {
					const sinceIndex = entries.findIndex((e) => e.id === command.since);
					if (sinceIndex === -1) {
						return error(id, "get_entries", `Entry not found: ${command.since}`);
					}
					entries = entries.slice(sinceIndex + 1);
				}
				return success(id, "get_entries", { entries, leafId: sessionManager.getLeafId() });
			}

			case "get_tree": {
				const sessionManager = session.sessionManager;
				return success(id, "get_tree", { tree: sessionManager.getTree(), leafId: sessionManager.getLeafId() });
			}

			case "get_last_assistant_text": {
				const text = session.getLastAssistantText();
				return success(id, "get_last_assistant_text", { text });
			}

			case "set_session_name": {
				const name = command.name.trim();
				if (!name) {
					return error(id, "set_session_name", "Session name cannot be empty");
				}
				session.setSessionName(name);
				return success(id, "set_session_name");
			}

			case "rewind_files": {
				const result = await controlPlane.rewindFiles(command.entryId, command.userMessageId, command.dryRun);
				return success(id, "rewind_files", result);
			}

			// =================================================================
			// Messages
			// =================================================================

			case "get_messages": {
				return success(id, "get_messages", { messages: session.messages });
			}

			// =================================================================
			// Commands (available for invocation via prompt)
			// =================================================================

			case "get_commands": {
				return success(id, "get_commands", { commands: collectSlashCommands(session) });
			}

			default: {
				const unknownCommand = command as { type: string };
				return error(id, unknownCommand.type, `Unknown command: ${unknownCommand.type}`);
			}
		}
	};

	// Session switches run one at a time and every later command waits for them, so a pipelined
	// `new_session` + `prompt` never runs the prompt against the session being replaced.
	let sessionSwitch: Promise<unknown> = Promise.resolve();

	const handleInputLine = async (line: string) => {
		if (shutdownController.isShuttingDown) return;
		let parsed: unknown;
		try {
			parsed = JSON.parse(line);
		} catch (parseError: unknown) {
			output(
				error(
					undefined,
					"parse",
					`Failed to parse command: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
				),
			);
			await waitForRawStdoutBackpressure();
			return;
		}

		// Handle extension UI responses, control responses, and control cancellations without blocking stdin dispatch.
		if (typeof parsed === "object" && parsed !== null && "type" in parsed) {
			if (parsed.type === "extension_ui_response") {
				const response = parsed as RpcExtensionUIResponse;
				const pending = pendingExtensionRequests.get(response.id);
				if (pending) {
					pendingExtensionRequests.delete(response.id);
					pending.resolve(response);
				}
				return;
			}
			if (parsed.type === "control_response") {
				const response = parsed as RpcControlResponse;
				queueMicrotask(() => {
					controlPlane.handleControlResponse(response);
				});
				return;
			}
			if (parsed.type === "control_cancel_request") {
				const cancel = parsed as RpcControlCancelRequest;
				queueMicrotask(() => {
					const cancelled = cancelPendingRequest(cancel.request_id);
					if (cancel.id !== undefined) {
						output(success(cancel.id, "control_cancel_request", { cancelled }));
					}
				});
				return;
			}
		}

		// Trust boundary: wire input. Anything but an object would crash the handlers below.
		if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
			output(error(undefined, "parse", "Command must be a JSON object"));
			await waitForRawStdoutBackpressure();
			return;
		}

		const command = parsed as RpcCommand;
		// A pending `wait` holds no work: counting it would delay an extension `ctx.shutdown()` until it answers.
		const counted = command.type !== "wait";
		if (counted) activeCommands++;
		try {
			let response: RpcResponse | undefined;
			try {
				if (IMMEDIATE_COMMANDS.has(command.type)) {
					response = await handleCommand(command);
				} else if (SESSION_SWITCH_COMMANDS.has(command.type)) {
					const run = sessionSwitch.then(() => handleCommand(command));
					sessionSwitch = run.catch(() => {});
					response = await run;
				} else {
					await sessionSwitch;
					response = await handleCommand(command);
				}
			} finally {
				if (counted) activeCommands--;
			}
			if (response) {
				output(response);
				await waitForRawStdoutBackpressure();
			}
		} catch (commandError: unknown) {
			output(
				error(
					command.id,
					command.type,
					commandError instanceof Error ? commandError.message : String(commandError),
				),
			);
			await waitForRawStdoutBackpressure();
		} finally {
			checkShutdownRequested();
		}
	};

	const onInputEnd = () => {
		void shutdown();
	};
	process.stdin.on("end", onInputEnd);

	detachInput = (() => {
		const detachJsonl = attachJsonlLineReader(process.stdin, (line) => {
			void handleInputLine(line);
		});
		return () => {
			detachJsonl();
			process.stdin.off("end", onInputEnd);
		};
	})();
	inputReady = true;
	// Handle a shutdown requested during startup (e.g. from session_start).
	checkShutdownRequested();

	// Keep process alive forever
	return new Promise(() => {});
}
