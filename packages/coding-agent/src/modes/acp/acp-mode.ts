/**
 * ACP mode (`--mode acp`, audit finding 21 phase 2): nycode as an Agent Client Protocol agent for
 * editors such as Zed. JSON-RPC 2.0, one message per line on stdin/stdout; logs go to stderr only.
 *
 * Supported: `initialize`, `authenticate` (no methods), `session/new` (any absolute cwd; a session
 * per id, built like the SDK does), `session/prompt` (text, image, resource, resource_link blocks,
 * streamed back as `session/update` message, thought and tool-call updates) and `session/cancel`.
 * MCP servers of `session/new` (stdio and HTTP) join the session next to nycode's own `mcp.json`.
 * Not offered (capabilities say so): `session/load`, SSE MCP servers and client fs/terminal bridges
 * (tools run locally, as in the CLI).
 */

import { isAbsolute } from "node:path";
import { VERSION } from "../../config.ts";
import type { AgentSession } from "../../core/agent-session.ts";
import type { AgentSessionRuntime } from "../../core/agent-session-runtime.ts";
import { createAgentSessionFromServices, createAgentSessionServices } from "../../core/agent-session-services.ts";
import { writeRawStdout } from "../../core/output-guard.ts";
import { SessionManager } from "../../core/session-manager.ts";
import { attachJsonlLineReader } from "../rpc/jsonl.ts";
import {
	ACP_PROTOCOL_VERSION,
	type AcpContentBlock,
	mcpServersFromAcp,
	promptFromBlocks,
	stopReasonFor,
	updateForEvent,
} from "./acp-protocol.ts";

type JsonRpcId = string | number;
type Incoming = { jsonrpc?: string; id?: JsonRpcId; method?: string; params?: Record<string, unknown> };

/** JSON-RPC error codes used here. */
const INVALID_PARAMS = -32602;
const METHOD_NOT_FOUND = -32601;
const INTERNAL_ERROR = -32603;

class AcpError extends Error {
	readonly code: number;
	constructor(code: number, message: string) {
		super(message);
		this.code = code;
	}
}

/** Serve ACP on stdio until stdin closes. */
export async function runAcpMode(runtime: AgentSessionRuntime): Promise<void> {
	const sessions = new Map<string, { session: AgentSession; cancelled: boolean }>();
	const send = (message: object) => writeRawStdout(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);

	async function newSession(params: Record<string, unknown>): Promise<{ sessionId: string }> {
		const cwd = params.cwd;
		if (typeof cwd !== "string" || !isAbsolute(cwd))
			throw new AcpError(INVALID_PARAMS, "cwd must be an absolute path");
		const mcpServers = mcpServersFromAcp(params.mcpServers);
		const services = await createAgentSessionServices({
			cwd,
			modelRuntime: runtime.services.modelRuntime,
			resourceLoaderOptions: {
				extensionFactories: [
					{
						name: "acp-mcp-servers",
						hidden: true,
						factory: (nycode) => {
							for (const server of mcpServers) nycode.registerMcpServer(server.name, server.config);
						},
					},
				],
			},
		});
		const { session } = await createAgentSessionFromServices({
			services,
			sessionManager: SessionManager.create(cwd),
			model: runtime.session.model,
			thinkingLevel: runtime.session.thinkingLevel,
		});
		await session.bindExtensions({ mode: "print" });
		const sessionId = session.sessionId;
		sessions.set(sessionId, { session, cancelled: false });
		session.subscribe((event) => {
			const update = updateForEvent(event);
			if (update) send({ method: "session/update", params: { sessionId, update } });
		});
		return { sessionId };
	}

	async function prompt(params: Record<string, unknown>): Promise<{ stopReason: string }> {
		const entry = sessions.get(String(params.sessionId));
		if (!entry) throw new AcpError(INVALID_PARAMS, `unknown sessionId ${String(params.sessionId)}`);
		if (!Array.isArray(params.prompt))
			throw new AcpError(INVALID_PARAMS, "prompt must be an array of content blocks");
		const { text, images } = promptFromBlocks(params.prompt as AcpContentBlock[]);
		entry.cancelled = false;
		await entry.session.prompt(text, { images, source: "rpc" });
		await entry.session.waitForIdle();
		const last = entry.session.messages.findLast((message) => message.role === "assistant");
		const lastStop = last?.role === "assistant" ? last.stopReason : undefined;
		if (lastStop === "error" && !entry.cancelled) {
			throw new AcpError(
				INTERNAL_ERROR,
				last?.role === "assistant" ? (last.errorMessage ?? "model error") : "model error",
			);
		}
		return { stopReason: stopReasonFor(entry.cancelled, lastStop) };
	}

	async function dispatch(message: Incoming): Promise<unknown> {
		const params = message.params ?? {};
		switch (message.method) {
			case "initialize":
				return {
					protocolVersion: ACP_PROTOCOL_VERSION,
					agentCapabilities: {
						loadSession: false,
						promptCapabilities: { image: true, audio: false, embeddedContext: true },
						mcpCapabilities: { http: true, sse: false },
					},
					agentInfo: { name: "nycode", title: "Nycode", version: VERSION },
					authMethods: [],
				};
			case "authenticate":
				return {};
			case "session/new":
				return newSession(params);
			case "session/prompt":
				return prompt(params);
			case "session/cancel": {
				const entry = sessions.get(String(params.sessionId));
				if (entry) {
					entry.cancelled = true;
					await entry.session.abort();
				}
				return undefined;
			}
			default:
				throw new AcpError(METHOD_NOT_FOUND, `method not found: ${String(message.method)}`);
		}
	}

	const handleLine = async (line: string) => {
		if (!line.trim()) return;
		let message: Incoming;
		try {
			message = JSON.parse(line) as Incoming;
		} catch {
			send({ id: null, error: { code: -32700, message: "parse error" } });
			return;
		}
		// Responses to requests this agent never sends, and notifications without handlers, end here.
		if (typeof message.method !== "string") return;
		try {
			const result = await dispatch(message);
			if (message.id !== undefined) send({ id: message.id, result: result ?? null });
		} catch (error) {
			if (message.id === undefined) return;
			const code = error instanceof AcpError ? error.code : INTERNAL_ERROR;
			send({ id: message.id, error: { code, message: (error as Error).message } });
		}
	};

	await new Promise<void>((resolve) => {
		attachJsonlLineReader(process.stdin, (line) => void handleLine(line));
		process.stdin.on("end", resolve);
	});
	for (const { session } of sessions.values()) session.dispose();
}
