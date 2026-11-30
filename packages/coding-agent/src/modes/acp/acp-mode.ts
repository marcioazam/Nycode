/**
 * Native in-process ACP (Agent Client Protocol) server mode (`nycode --mode acp`).
 *
 * Runs directly on top of AgentSessionRuntime with zero wrapper subprocesses, zero
 * automatic network traffic on startup/session creation (respecting NYCODE_OFFLINE),
 * NDJSON JSON-RPC 2.0 on stdin/stdout, and diagnostics strictly on stderr.
 */

import * as fs from "node:fs";
import type { ThinkingLevel } from "@nycode/agent-core";
import type { ImageContent } from "@nycode/ai";
import { APP_NAME, VERSION } from "../../config.ts";
import type { AgentSessionRuntime } from "../../core/agent-session-runtime.ts";
import {
	flushRawStdout,
	takeOverStdout,
	waitForRawStdoutBackpressure,
	writeRawStdout,
} from "../../core/output-guard.ts";
import { bumpPermissionModeEpoch, setBypassState } from "../../core/permissions/bypass-state.ts";
import { SessionManager } from "../../core/session-manager.ts";
import { killTrackedDetachedChildren } from "../../utils/shell.ts";
import { writeDiagnosticsToStderr } from "../diagnostics-stderr.ts";
import { attachJsonlLineReader, serializeJsonLine } from "../rpc/jsonl.ts";
import {
	type AcpPermissionClient,
	type AcpPermissionRequestParams,
	createAcpExtensionUIContext,
	parseAcpPermissionResponse,
} from "./permissions.ts";
import {
	type AcpPermissionBridgeOutcome,
	type AcpSessionUpdate,
	authRequiredError,
	classifyJsonRpcMessage,
	JSONRPC_INTERNAL_ERROR,
	JSONRPC_INVALID_PARAMS,
	JSONRPC_INVALID_REQUEST,
	JSONRPC_METHOD_NOT_FOUND,
	JSONRPC_PARSE_ERROR,
	type JsonRpcId,
	type JsonRpcRequest,
	jsonRpcError,
	jsonRpcNotification,
	jsonRpcResult,
	normalizeAcpMethod,
} from "./protocol.ts";
import { AcpSessionEventTranslator } from "./session.ts";

export interface AcpServerOptions {
	readonly writeLine?: (line: string) => void;
	readonly writeStderr?: (text: string) => void;
}

export interface AcpServer {
	/** Bind the current runtime session and prepare to accept NDJSON lines. */
	start(): Promise<void>;
	/** Process one NDJSON JSON-RPC 2.0 line from the client. */
	handleLine(line: string): Promise<void>;
	/** Access the fail-closed permission bridge client (e.g., for projectTrust requests). */
	readonly permissionClient: AcpPermissionClient;
	/** Cleanly detach listeners and fail-close any pending outbound permission requests. */
	close(): Promise<void>;
}

const VALID_THINKING_LEVELS: ReadonlySet<string> = new Set(["off", "minimal", "low", "medium", "high", "xhigh", "max"]);

function extractPromptContent(params: Record<string, unknown> | undefined): {
	readonly text: string;
	readonly images?: ImageContent[];
} {
	if (!params) return { text: "" };
	if (typeof params.text === "string") return { text: params.text };
	if (typeof params.message === "string") return { text: params.message };
	if (Array.isArray(params.prompt)) {
		const texts: string[] = [];
		const images: ImageContent[] = [];
		for (const item of params.prompt) {
			if (typeof item !== "object" || item === null || Array.isArray(item)) continue;
			const block = item as Record<string, unknown>;
			if (block.type === "text" && typeof block.text === "string") {
				texts.push(block.text);
			} else if (block.type === "image" && typeof block.data === "string" && typeof block.mimeType === "string") {
				images.push({ type: "image", data: block.data, mimeType: block.mimeType });
			}
		}
		return { text: texts.join("\n"), ...(images.length > 0 ? { images } : {}) };
	}
	return { text: "" };
}

/**
 * Create an in-process ACP JSON-RPC 2.0 server backed by `AgentSessionRuntime`.
 * Transport is injectable (`writeLine`) so tests can drive it in memory without spawning a process.
 */
export function createAcpServer(runtimeHost: AgentSessionRuntime, options: AcpServerOptions = {}): AcpServer {
	const writeLine = options.writeLine ?? ((line: string) => writeRawStdout(line));
	const writeStderr = options.writeStderr ?? ((text: string) => process.stderr.write(text));

	let session = runtimeHost.session;
	let unsubscribe: (() => void) | undefined;
	let closed = false;
	let nextOutboundId = 1;
	let currentMode = process.env.NYCODE_PERMISSION_MODE ?? "default";

	const pendingPermissions = new Map<
		JsonRpcId,
		{
			readonly options: AcpPermissionRequestParams["options"];
			readonly resolve: (outcome: AcpPermissionBridgeOutcome) => void;
		}
	>();

	const sendFrame = (frame: object): void => {
		if (closed) return;
		writeLine(serializeJsonLine(frame));
	};

	const emitSessionUpdate = (sessionId: string, update: AcpSessionUpdate): void => {
		sendFrame(
			jsonRpcNotification("session/update", {
				sessionId,
				update,
			}),
		);
	};

	const translator = new AcpSessionEventTranslator(() => session.sessionId, emitSessionUpdate);

	const permissionClient: AcpPermissionClient = {
		requestPermission(params: AcpPermissionRequestParams): Promise<AcpPermissionBridgeOutcome> {
			if (closed) {
				return Promise.resolve({ kind: "denied", reason: "transport_closed" });
			}
			if (params.signal?.aborted) {
				return Promise.resolve({ kind: "denied", reason: "user_rejected" });
			}
			const id: JsonRpcId = `perm-${nextOutboundId++}`;
			return new Promise<AcpPermissionBridgeOutcome>((resolve) => {
				let timer: ReturnType<typeof setTimeout> | undefined;
				const settle = (outcome: AcpPermissionBridgeOutcome): void => {
					if (timer) clearTimeout(timer);
					params.signal?.removeEventListener("abort", onAbort);
					if (pendingPermissions.delete(id)) {
						resolve(outcome);
					}
				};
				const onAbort = () => settle({ kind: "denied", reason: "user_rejected" });
				params.signal?.addEventListener("abort", onAbort, { once: true });
				if (params.timeoutMs && params.timeoutMs > 0) {
					timer = setTimeout(() => settle({ kind: "denied", reason: "user_rejected" }), params.timeoutMs);
					timer.unref?.();
				}
				pendingPermissions.set(id, { options: params.options, resolve: settle });
				sendFrame({
					jsonrpc: "2.0",
					id,
					method: "session/request_permission",
					params: {
						sessionId: params.sessionId,
						toolCall: { title: params.title },
						...(params.message ? { description: params.message } : {}),
						options: params.options,
					},
				});
			});
		},
	};

	const uiContext = createAcpExtensionUIContext({
		getSessionId: () => session.sessionId,
		client: permissionClient,
		onUnsupportedMethod: (method) => {
			writeStderr(`nycode-acp: unsupported UI prompt method "${method}" rejected fail-closed\n`);
		},
	});

	const rebindSession = async (): Promise<void> => {
		session = runtimeHost.session;
		unsubscribe?.();
		unsubscribe = session.subscribe((event) => {
			translator.handleEvent(event);
		});
		await session.bindExtensions({
			uiContext,
			mode: "rpc",
			commandContextActions: {
				waitForIdle: () => session.waitForIdle(),
				newSession: async (opts) => runtimeHost.newSession(opts),
				fork: async (entryId, forkOpts) => {
					const res = await runtimeHost.fork(entryId, forkOpts);
					return { cancelled: res.cancelled };
				},
				navigateTree: async (targetId, opts) => {
					const res = await session.navigateTree(targetId, opts);
					return { cancelled: res.cancelled };
				},
				switchSession: async (sessionPath, opts) => runtimeHost.switchSession(sessionPath, opts),
				reload: async () => session.reload(),
			},
			shutdownHandler: () => {
				void close();
			},
			onError: (err) => {
				writeStderr(`nycode-acp extension error (${err.extensionPath} ${err.event}): ${err.error}\n`);
			},
		});
	};

	runtimeHost.setRebindSession(async () => {
		await rebindSession();
		writeDiagnosticsToStderr(runtimeHost.takeUnreportedDiagnostics());
	});

	const handleRequest = async (req: JsonRpcRequest): Promise<void> => {
		const normalized = normalizeAcpMethod(req.method);
		if (!normalized) {
			sendFrame(jsonRpcError(req.id, JSONRPC_METHOD_NOT_FOUND, `Method not found: ${req.method}`));
			return;
		}
		const params = req.params;

		try {
			switch (normalized) {
				case "initialize": {
					// Zero network calls (respects NYCODE_OFFLINE): return static capabilities only.
					sendFrame(
						jsonRpcResult(req.id, {
							protocolVersion: 1,
							agentInfo: { name: APP_NAME, version: VERSION },
							agentCapabilities: {
								loadSession: true,
								listSessions: true,
								deleteSession: true,
								promptCapabilities: { image: true, embeddedContext: true },
								modes: ["default", "plan", "bypass", "safe"],
							},
						}),
					);
					return;
				}

				case "session/new": {
					const parentSession = typeof params?.parentSession === "string" ? params.parentSession : undefined;
					const res = await runtimeHost.newSession(parentSession ? { parentSession } : undefined);
					if (res.cancelled) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INTERNAL_ERROR, "Session creation cancelled"));
						return;
					}
					sendFrame(
						jsonRpcResult(req.id, {
							sessionId: session.sessionId,
							cwd: session.sessionManager.getCwd(),
							mode: currentMode,
							model: session.model ? `${session.model.provider}/${session.model.id}` : null,
							thinkingLevel: session.thinkingLevel,
						}),
					);
					return;
				}

				case "session/load": {
					const sessionId = typeof params?.sessionId === "string" ? params.sessionId : undefined;
					const sessionPath = typeof params?.sessionPath === "string" ? params.sessionPath : undefined;
					const cwdOverride = typeof params?.cwd === "string" ? params.cwd : undefined;
					const targetPath =
						sessionPath ??
						(sessionId
							? SessionManager.findById(
									cwdOverride ?? session.sessionManager.getCwd(),
									sessionId,
									session.sessionManager.getSessionDir(),
								)
							: undefined);
					if (!targetPath) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INVALID_PARAMS, "Session not found"));
						return;
					}
					const res = await runtimeHost.switchSession(targetPath, cwdOverride ? { cwdOverride } : undefined);
					if (res.cancelled) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INTERNAL_ERROR, "Session load cancelled"));
						return;
					}
					sendFrame(
						jsonRpcResult(req.id, {
							sessionId: session.sessionId,
							cwd: session.sessionManager.getCwd(),
							mode: currentMode,
							model: session.model ? `${session.model.provider}/${session.model.id}` : null,
						}),
					);
					return;
				}

				case "session/list": {
					const cwd = typeof params?.cwd === "string" ? params.cwd : session.sessionManager.getCwd();
					const sessionDir = session.sessionManager.getSessionDir();
					const list = await SessionManager.list(cwd, sessionDir);
					sendFrame(
						jsonRpcResult(req.id, {
							sessions: list.map((item) => ({
								sessionId: item.id,
								cwd: item.cwd,
								path: item.path,
								name: item.name,
								modified: item.modified.toISOString(),
								messageCount: item.messageCount,
							})),
						}),
					);
					return;
				}

				case "session/delete": {
					const sessionId = typeof params?.sessionId === "string" ? params.sessionId : undefined;
					if (!sessionId) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INVALID_PARAMS, "sessionId is required"));
						return;
					}
					const file = SessionManager.findById(
						session.sessionManager.getCwd(),
						sessionId,
						session.sessionManager.getSessionDir(),
					);
					if (!file || !fs.existsSync(file)) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INVALID_PARAMS, `Session not found: ${sessionId}`));
						return;
					}
					fs.unlinkSync(file);
					sendFrame(jsonRpcResult(req.id, { deleted: true, sessionId }));
					return;
				}

				case "session/prompt": {
					if (!session.model) {
						sendFrame(authRequiredError(req.id));
						return;
					}
					const { text, images } = extractPromptContent(params);
					if (!text && (!images || images.length === 0)) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INVALID_PARAMS, "Prompt content is required"));
						return;
					}
					const settledPromise = translator.beginTurn();
					try {
						await session.prompt(text, { images, source: "rpc" });
					} catch (error) {
						const msg = error instanceof Error ? error.message : String(error);
						translator.failTurn(error instanceof Error ? error : new Error(msg));
						if (/api key|auth|credential|login|unauthenticated/i.test(msg)) {
							sendFrame(authRequiredError(req.id, msg));
						} else {
							sendFrame(jsonRpcError(req.id, JSONRPC_INTERNAL_ERROR, msg));
						}
						return;
					}
					const settlement = await settledPromise;
					sendFrame(jsonRpcResult(req.id, { stopReason: settlement.stopReason }));
					return;
				}

				case "session/cancel": {
					await session.abort();
					sendFrame(jsonRpcResult(req.id, { cancelled: true }));
					return;
				}

				case "session/set_mode": {
					const modeId =
						typeof params?.modeId === "string"
							? params.modeId
							: typeof params?.mode === "string"
								? params.mode
								: undefined;
					if (!modeId) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INVALID_PARAMS, "modeId is required"));
						return;
					}
					currentMode = modeId;
					if (modeId === "bypass") {
						setBypassState(true);
					} else if (modeId === "safe" || modeId === "default") {
						setBypassState(false);
						delete process.env.NYCODE_PERMISSION_MODE;
						bumpPermissionModeEpoch();
					} else if (modeId === "plan") {
						setBypassState(false);
						process.env.NYCODE_PERMISSION_MODE = "plan";
						bumpPermissionModeEpoch();
					} else {
						process.env.NYCODE_PERMISSION_MODE = modeId;
						bumpPermissionModeEpoch();
					}
					emitSessionUpdate(session.sessionId, {
						kind: "current_mode_update",
						sessionUpdate: "current_mode_update",
						modeId,
					});
					sendFrame(jsonRpcResult(req.id, { modeId }));
					return;
				}

				case "session/set_config_option": {
					const configId = typeof params?.configId === "string" ? params.configId : undefined;
					const value = params?.value;
					if (!configId) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INVALID_PARAMS, "configId is required"));
						return;
					}
					if (configId === "thinkingLevel" && typeof value === "string" && VALID_THINKING_LEVELS.has(value)) {
						session.setThinkingLevel(value as ThinkingLevel);
						sendFrame(jsonRpcResult(req.id, { configId, value }));
						return;
					}
					if (configId === "autoCompaction" && typeof value === "boolean") {
						session.setAutoCompactionEnabled(value);
						sendFrame(jsonRpcResult(req.id, { configId, value }));
						return;
					}
					sendFrame(jsonRpcError(req.id, JSONRPC_INVALID_PARAMS, `Unsupported config option "${configId}"`));
					return;
				}

				case "session/set_model": {
					const rawModel =
						typeof params?.modelId === "string"
							? params.modelId
							: typeof params?.model === "string"
								? params.model
								: undefined;
					const explicitProvider = typeof params?.provider === "string" ? params.provider : undefined;
					if (!rawModel) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INVALID_PARAMS, "modelId is required"));
						return;
					}
					const slash = rawModel.indexOf("/");
					const provider = explicitProvider ?? (slash !== -1 ? rawModel.slice(0, slash) : undefined);
					const modelId = slash !== -1 && !explicitProvider ? rawModel.slice(slash + 1) : rawModel;
					const available = session.modelRuntime.getAvailableSnapshot();
					const found = available.find((m) => (provider ? m.provider === provider : true) && m.id === modelId);
					if (!found) {
						sendFrame(jsonRpcError(req.id, JSONRPC_INVALID_PARAMS, `Model not found: ${rawModel}`));
						return;
					}
					await session.setModel(found);
					sendFrame(jsonRpcResult(req.id, { modelId: `${found.provider}/${found.id}` }));
					return;
				}
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			sendFrame(jsonRpcError(req.id, JSONRPC_INTERNAL_ERROR, message));
		}
	};

	const handleLine = async (line: string): Promise<void> => {
		if (!line.trim()) return;
		let parsed: unknown;
		try {
			parsed = JSON.parse(line);
		} catch (error) {
			sendFrame(
				jsonRpcError(
					null,
					JSONRPC_PARSE_ERROR,
					`Invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
				),
			);
			return;
		}

		const classified = classifyJsonRpcMessage(parsed);
		switch (classified.kind) {
			case "invalid":
				sendFrame(jsonRpcError(null, JSONRPC_INVALID_REQUEST, classified.message));
				return;
			case "response_error": {
				const id = classified.response.id;
				if (id !== null) {
					const pending = pendingPermissions.get(id);
					pending?.resolve({ kind: "denied", reason: "user_rejected" });
				}
				return;
			}
			case "response_ok": {
				const pending = pendingPermissions.get(classified.response.id);
				if (pending) {
					pending.resolve(parseAcpPermissionResponse(classified.response.result, pending.options));
				}
				return;
			}
			case "notification": {
				const normalized = normalizeAcpMethod(classified.notification.method);
				if (normalized === "session/cancel") {
					await session.abort();
				}
				return;
			}
			case "request":
				await handleRequest(classified.request);
				return;
		}
	};

	const close = async (): Promise<void> => {
		if (closed) return;
		closed = true;
		for (const [, pending] of [...pendingPermissions.entries()]) {
			pending.resolve({ kind: "denied", reason: "transport_closed" });
		}
		pendingPermissions.clear();
		unsubscribe?.();
		unsubscribe = undefined;
	};

	return {
		start: rebindSession,
		handleLine,
		permissionClient,
		close,
	};
}

/** Run nycode in native ACP server mode over stdin/stdout NDJSON JSON-RPC 2.0. */
export async function runAcpMode(runtimeHost: AgentSessionRuntime): Promise<never> {
	takeOverStdout();
	const server = createAcpServer(runtimeHost, {
		writeLine: (line) => writeRawStdout(line),
		writeStderr: (text) => process.stderr.write(text),
	});
	await server.start();

	let shuttingDown = false;
	let detachInput = () => {};
	const shutdown = async (exitCode = 0, signal?: NodeJS.Signals): Promise<void> => {
		if (shuttingDown) return;
		shuttingDown = true;
		await server.close();
		await runtimeHost.dispose();
		detachInput();
		process.stdin.pause();
		if (signal !== "SIGTERM") {
			await flushRawStdout();
		}
		killTrackedDetachedChildren();
		process.exit(exitCode);
	};

	for (const signal of ["SIGTERM", "SIGHUP"] as const) {
		const exitCode = signal === "SIGHUP" ? 129 : 143;
		process.on(signal, () => {
			killTrackedDetachedChildren();
			void shutdown(exitCode, signal);
		});
	}

	detachInput = attachJsonlLineReader(process.stdin, (line) => {
		void server.handleLine(line).then(() => waitForRawStdoutBackpressure());
	});
	process.stdin.on("end", () => {
		void shutdown(0);
	});

	return new Promise<never>(() => {});
}
