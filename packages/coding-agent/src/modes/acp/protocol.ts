/**
 * Zero-dependency erasable TypeScript definitions for the Agent Client Protocol (ACP)
 * over NDJSON JSON-RPC 2.0 on stdin/stdout (diagnostics strictly to stderr).
 */

export type JsonRpcId = string | number;

export interface JsonRpcRequest {
	readonly jsonrpc: "2.0";
	readonly id: JsonRpcId;
	readonly method: string;
	readonly params?: Record<string, unknown>;
}

export interface JsonRpcNotification {
	readonly jsonrpc: "2.0";
	readonly method: string;
	readonly params?: Record<string, unknown>;
}

export interface JsonRpcErrorObject {
	readonly code: number;
	readonly message: string;
	readonly data?: unknown;
}

export interface JsonRpcSuccessResponse {
	readonly jsonrpc: "2.0";
	readonly id: JsonRpcId;
	readonly result: unknown;
}

export interface JsonRpcErrorResponse {
	readonly jsonrpc: "2.0";
	readonly id: JsonRpcId | null;
	readonly error: JsonRpcErrorObject;
}

export type JsonRpcResponse = JsonRpcSuccessResponse | JsonRpcErrorResponse;

export const JSONRPC_PARSE_ERROR = -32700;
export const JSONRPC_INVALID_REQUEST = -32600;
export const JSONRPC_METHOD_NOT_FOUND = -32601;
export const JSONRPC_INVALID_PARAMS = -32602;
export const JSONRPC_INTERNAL_ERROR = -32603;
/** ACP authentication required error code (triggers interactive client login flow). */
export const ACP_ERROR_AUTH_REQUIRED = -32001;

export type AcpToolCallState = "pending" | "in_progress" | "completed";

const TOOL_CALL_STATE_RANK: Readonly<Record<AcpToolCallState, number>> = {
	pending: 0,
	in_progress: 1,
	completed: 2,
};

/** Monotonic transition check for ACP tool_call status (`pending -> in_progress -> completed`). */
export function canAdvanceToolCallState(current: AcpToolCallState | undefined, next: AcpToolCallState): boolean {
	if (current === undefined) return true;
	return TOOL_CALL_STATE_RANK[next] >= TOOL_CALL_STATE_RANK[current];
}

export type AcpPermissionBridgeOutcome =
	| { readonly kind: "allowed"; readonly optionId: string }
	| {
			readonly kind: "denied";
			readonly reason: "user_rejected" | "unsupported_prompt_method" | "transport_closed";
	  };

export interface AcpPermissionOption {
	readonly optionId: string;
	readonly name: string;
	readonly kind: "allow_once" | "allow_always" | "reject_once" | "reject_always";
}

export interface AcpStructuredEditDiff {
	readonly type: "diff";
	readonly path: string;
	readonly diff: string;
	readonly patch: string;
	readonly firstChangedLine?: number;
}

export interface AcpUsageSnapshot {
	readonly inputTokens: number;
	readonly outputTokens: number;
	readonly cacheReadTokens: number;
	readonly cacheWriteTokens: number;
	readonly totalTokens: number;
	readonly costUsd: number;
}

export type AcpSessionUpdate =
	| {
			readonly kind: "agent_message_chunk";
			readonly sessionUpdate: "agent_message_chunk";
			readonly content: { readonly type: "text"; readonly text: string };
	  }
	| {
			readonly kind: "agent_thought_chunk";
			readonly sessionUpdate: "agent_thought_chunk";
			readonly content: { readonly type: "text"; readonly text: string };
	  }
	| {
			readonly kind: "tool_call";
			readonly sessionUpdate: "tool_call";
			readonly toolCallId: string;
			readonly title: string;
			readonly toolName: string;
			readonly status: AcpToolCallState;
			readonly rawInput?: unknown;
	  }
	| {
			readonly kind: "tool_call_update";
			readonly sessionUpdate: "tool_call_update";
			readonly toolCallId: string;
			readonly status: AcpToolCallState;
			readonly rawOutput?: unknown;
			readonly diff?: AcpStructuredEditDiff;
	  }
	| {
			readonly kind: "usage_update";
			readonly sessionUpdate: "usage_update";
			readonly usage: AcpUsageSnapshot;
	  }
	| {
			readonly kind: "current_mode_update";
			readonly sessionUpdate: "current_mode_update";
			readonly modeId: string;
	  };

export type AcpNormalizedMethod =
	| "initialize"
	| "session/new"
	| "session/load"
	| "session/list"
	| "session/delete"
	| "session/prompt"
	| "session/cancel"
	| "session/set_mode"
	| "session/set_config_option"
	| "session/set_model";

const METHOD_ALIASES: Readonly<Record<string, AcpNormalizedMethod>> = {
	initialize: "initialize",
	"session/new": "session/new",
	newSession: "session/new",
	"session/load": "session/load",
	loadSession: "session/load",
	"session/list": "session/list",
	listSessions: "session/list",
	"session/delete": "session/delete",
	deleteSession: "session/delete",
	"session/prompt": "session/prompt",
	prompt: "session/prompt",
	"session/cancel": "session/cancel",
	cancel: "session/cancel",
	"session/set_mode": "session/set_mode",
	setSessionMode: "session/set_mode",
	"session/set_config_option": "session/set_config_option",
	setSessionConfigOption: "session/set_config_option",
	"session/set_model": "session/set_model",
	unstable_setSessionModel: "session/set_model",
};

export function normalizeAcpMethod(method: string): AcpNormalizedMethod | undefined {
	return METHOD_ALIASES[method];
}

export type ParsedJsonRpcInbound =
	| { readonly kind: "request"; readonly request: JsonRpcRequest }
	| { readonly kind: "notification"; readonly notification: JsonRpcNotification }
	| { readonly kind: "response_ok"; readonly response: JsonRpcSuccessResponse }
	| { readonly kind: "response_error"; readonly response: JsonRpcErrorResponse }
	| { readonly kind: "invalid"; readonly message: string };

function isJsonRpcId(value: unknown): value is JsonRpcId {
	return typeof value === "string" || (typeof value === "number" && Number.isFinite(value));
}

/** Classify raw parsed JSON from wire input (trust boundary) into a tagged union. */
export function classifyJsonRpcMessage(raw: unknown): ParsedJsonRpcInbound {
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
		return { kind: "invalid", message: "JSON-RPC message must be an object" };
	}
	const obj = raw as Record<string, unknown>;
	if (obj.jsonrpc !== "2.0") {
		return { kind: "invalid", message: 'Missing or invalid jsonrpc version (expected "2.0")' };
	}
	const hasMethod = typeof obj.method === "string" && obj.method.length > 0;
	const hasId = obj.id !== undefined && obj.id !== null;
	if (hasMethod) {
		const params =
			obj.params !== undefined && typeof obj.params === "object" && obj.params !== null && !Array.isArray(obj.params)
				? (obj.params as Record<string, unknown>)
				: undefined;
		if (hasId) {
			if (!isJsonRpcId(obj.id)) return { kind: "invalid", message: "Invalid JSON-RPC request id" };
			return { kind: "request", request: { jsonrpc: "2.0", id: obj.id, method: obj.method as string, params } };
		}
		return { kind: "notification", notification: { jsonrpc: "2.0", method: obj.method as string, params } };
	}
	if (hasId && isJsonRpcId(obj.id)) {
		if (obj.error !== undefined && typeof obj.error === "object" && obj.error !== null) {
			const err = obj.error as Record<string, unknown>;
			return {
				kind: "response_error",
				response: {
					jsonrpc: "2.0",
					id: obj.id,
					error: {
						code: typeof err.code === "number" ? err.code : JSONRPC_INTERNAL_ERROR,
						message: typeof err.message === "string" ? err.message : "Unknown error",
						...(err.data !== undefined ? { data: err.data } : {}),
					},
				},
			};
		}
		if (Object.hasOwn(obj, "result")) {
			return { kind: "response_ok", response: { jsonrpc: "2.0", id: obj.id, result: obj.result } };
		}
	}
	return { kind: "invalid", message: "Unrecognized JSON-RPC 2.0 frame" };
}

export function jsonRpcResult(id: JsonRpcId, result: unknown): JsonRpcSuccessResponse {
	return { jsonrpc: "2.0", id, result };
}

export function jsonRpcError(
	id: JsonRpcId | null,
	code: number,
	message: string,
	data?: unknown,
): JsonRpcErrorResponse {
	return {
		jsonrpc: "2.0",
		id,
		error: { code, message, ...(data !== undefined ? { data } : {}) },
	};
}

export function jsonRpcNotification(method: string, params?: Record<string, unknown>): JsonRpcNotification {
	return { jsonrpc: "2.0", method, ...(params !== undefined ? { params } : {}) };
}

export function authRequiredError(
	id: JsonRpcId,
	message = "Authentication required: configure a model provider or run `nycode auth login`.",
): JsonRpcErrorResponse {
	return jsonRpcError(id, ACP_ERROR_AUTH_REQUIRED, message, { code: "authRequired" });
}
