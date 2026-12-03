/** How the MCP runtime classifies and reports connection and call failures. */

import { sanitizeErrorText } from "@nycode/ai";
import { McpError, McpHttpError, McpSessionExpiredError } from "@nycode/mcp";
import { sliceTail } from "../../../core/tools/truncate.ts";
import { stripAnsi } from "../../../utils/ansi.ts";

const STDERR_TAIL_CHARS = 2_000;

export function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/**
 * Truncate, strip ANSI/VT escapes, drop a cut leading line when truncated, and mask credentials
 * from stdio server stderr before surfacing it in diagnostics.
 */
export function formatSanitizedStderrTail(rawStderr: string, maxChars = STDERR_TAIL_CHARS): string | undefined {
	const cleaned = stripAnsi(rawStderr).trim();
	if (!cleaned) return undefined;
	let tail = sliceTail(cleaned, maxChars);
	if (tail.length < cleaned.length) {
		const firstNewline = tail.indexOf("\n");
		if (firstNewline !== -1 && firstNewline + 1 < tail.length) {
			tail = tail.slice(firstNewline + 1);
		}
	}
	return sanitizeErrorText(tail.trim(), maxChars) || undefined;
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
