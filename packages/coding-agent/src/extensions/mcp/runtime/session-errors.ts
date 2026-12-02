/** Classifies MCP call failures: which ones a reconnect can fix, and which ones the server may already have acted on. */

import { McpError, McpHttpError, McpSessionExpiredError } from "@nycode/mcp";

export function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/**
 * True when an MCP call failed because the server session expired (`McpSessionExpiredError`,
 * JSON-RPC `-32001`, `"Session not found"`) or the idle transport dropped (`ECONNRESET`, `EPIPE`,
 * `UND_ERR_SOCKET`, `"Transport is closed"`) before executing the request, making a single
 * transparent reconnect + retry safe.
 */
export function isRecoverableMcpSessionError(error: unknown): boolean {
	if (isExpiredMcpSession(error)) return true;
	const msg = errorMessage(error);
	return /\b(?:ECONNRESET|EPIPE|ECONNREFUSED|UND_ERR_SOCKET)\b|(?:transport|connection)\s+(?:is\s+)?closed/i.test(msg);
}

/** True when the server rejected the request because it no longer knows the session, so the request never ran. */
export function isExpiredMcpSession(error: unknown): boolean {
	if (error instanceof McpSessionExpiredError) return true;
	if (!(error instanceof McpError)) return false;
	return (
		error.code === -32001 ||
		/\b(?:session\s+(?:not\s+found|expired|invalid|closed)|unknown\s+session)\b/i.test(error.message)
	);
}

/** Network failures and overloaded or restarting servers, which are worth another attempt. */
export function isTransientError(error: unknown): boolean {
	if (error instanceof McpHttpError) {
		return error.status === 408 || error.status === 429 || (error.status >= 500 && error.status !== 501);
	}
	return error instanceof TypeError;
}
