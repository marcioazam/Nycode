import { Buffer } from "node:buffer";
import { StringDecoder } from "node:string_decoder";
import type { CallToolResult } from "./protocol/content.ts";
import {
	isJsonRpcId,
	isJsonRpcNotification,
	isJsonRpcRequest,
	isObject,
	JSON_RPC_ERROR_CODES,
	type JsonRpcId,
	type JsonRpcRequest,
	McpError,
	parseJsonRpcMessage,
	toError,
} from "./protocol/jsonrpc.ts";
import {
	type Implementation,
	LATEST_PROTOCOL_VERSION,
	SUPPORTED_PROTOCOL_VERSIONS,
	type ToolAnnotations,
} from "./protocol/types.ts";

const MAX_LINE_BYTES = 16 * 1024 * 1024;

export interface McpServerToolDefinition {
	readonly name: string;
	readonly title?: string;
	readonly description?: string;
	readonly inputSchema: Record<string, unknown>;
	readonly annotations?: ToolAnnotations;
	readonly _meta?: Record<string, unknown>;
	execute(args: Record<string, unknown>, context: { signal: AbortSignal }): Promise<CallToolResult>;
}

export interface StdioMcpServerOptions {
	readonly serverInfo: Implementation;
	readonly instructions?: string;
	readonly tools: readonly McpServerToolDefinition[];
	readonly input?: NodeJS.ReadableStream;
	readonly output?: NodeJS.WritableStream;
	readonly onError?: (error: Error) => void;
}

/**
 * Lightweight JSON-RPC 2.0 MCP server over newline-delimited stdio.
 * Supports `initialize`, `ping`, `tools/list`, `tools/call`, and `notifications/cancelled`.
 */
export class StdioMcpServer {
	private readonly serverInfo: Implementation;
	private readonly instructions: string | undefined;
	private readonly toolsByName = new Map<string, McpServerToolDefinition>();
	private readonly toolList: McpServerToolDefinition[];
	private readonly input: NodeJS.ReadableStream;
	private readonly output: NodeJS.WritableStream;
	private readonly onError: ((error: Error) => void) | undefined;
	private readonly inFlight = new Map<JsonRpcId, AbortController>();
	private buffer = "";
	/** UTF-8 bytes of the line in `buffer`. */
	private bufferBytes = 0;
	/** The current line exceeded MAX_LINE_BYTES: drop text through its newline. */
	private discarding = false;
	/** Keeps a multibyte character split across chunks until its last byte arrives. */
	private readonly decoder = new StringDecoder("utf8");
	private running = false;
	private onDataBound: ((chunk: Buffer | string) => void) | undefined;
	private onEndBound: (() => void) | undefined;

	constructor(options: StdioMcpServerOptions) {
		this.serverInfo = options.serverInfo;
		this.instructions = options.instructions;
		this.toolList = [...options.tools];
		for (const tool of options.tools) {
			this.toolsByName.set(tool.name, tool);
		}
		this.input = options.input ?? process.stdin;
		this.output = options.output ?? process.stdout;
		this.onError = options.onError;
	}

	start(): void {
		if (this.running) return;
		this.running = true;
		this.onDataBound = (chunk: Buffer | string) => this.handleChunk(chunk);
		this.onEndBound = () => {
			void this.stop();
		};
		this.input.on("data", this.onDataBound);
		this.input.on("end", this.onEndBound);
	}

	async stop(): Promise<void> {
		if (!this.running) return;
		this.running = false;
		if (this.onDataBound) this.input.off("data", this.onDataBound);
		if (this.onEndBound) this.input.off("end", this.onEndBound);
		this.onDataBound = undefined;
		this.onEndBound = undefined;
		for (const controller of this.inFlight.values()) {
			controller.abort("Server stopped");
		}
		this.inFlight.clear();
		// A restart reads fresh input: drop the unfinished line and any split character.
		this.buffer = "";
		this.bufferBytes = 0;
		this.discarding = false;
		this.decoder.end();
	}

	private send(message: object): void {
		if (!this.running) return;
		try {
			this.output.write(`${JSON.stringify(message)}\n`);
		} catch (err) {
			this.onError?.(toError(err));
		}
	}

	private handleChunk(chunk: Buffer | string): void {
		const text = typeof chunk === "string" ? chunk : this.decoder.write(chunk);
		// Only the new text is scanned and counted, so a long line arriving in many chunks stays linear.
		let start = 0;
		// `onError` or a tool may stop the server midway; the rest of the chunk is then dropped.
		while (this.running) {
			const nl = text.indexOf("\n", start);
			this.appendToLine(text.slice(start, nl === -1 ? undefined : nl));
			if (nl === -1) return;
			start = nl + 1;
			const line = this.discarding ? "" : this.buffer.replace(/\r$/, "").trim();
			this.buffer = "";
			this.bufferBytes = 0;
			this.discarding = false;
			if (line) void this.handleLine(line);
		}
	}

	private appendToLine(text: string): void {
		if (this.discarding) return;
		this.bufferBytes += Buffer.byteLength(text, "utf8");
		if (this.bufferBytes <= MAX_LINE_BYTES) {
			this.buffer += text;
			return;
		}
		this.buffer = "";
		this.discarding = true;
		this.onError?.(new Error(`MCP stdio server line exceeded ${MAX_LINE_BYTES} bytes`));
	}

	private async handleLine(line: string): Promise<void> {
		let parsed: unknown;
		try {
			parsed = parseJsonRpcMessage(JSON.parse(line));
		} catch (err) {
			this.send({
				jsonrpc: "2.0",
				id: null,
				error: {
					// Valid JSON that is not a JSON-RPC message is an Invalid Request, not a Parse error.
					code: err instanceof McpError ? err.code : JSON_RPC_ERROR_CODES.parseError,
					message: toError(err).message,
				},
			});
			return;
		}

		if (isJsonRpcNotification(parsed)) {
			if (
				parsed.method === "notifications/cancelled" &&
				isObject(parsed.params) &&
				isJsonRpcId(parsed.params.requestId)
			) {
				this.inFlight.get(parsed.params.requestId)?.abort(parsed.params.reason ?? "Cancelled");
			}
			return;
		}

		if (!isJsonRpcRequest(parsed)) return;
		await this.handleRequest(parsed);
	}

	private async handleRequest(req: JsonRpcRequest): Promise<void> {
		try {
			switch (req.method) {
				case "initialize": {
					const requested =
						isObject(req.params) && typeof req.params.protocolVersion === "string"
							? req.params.protocolVersion
							: LATEST_PROTOCOL_VERSION;
					const negotiated = (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
						? requested
						: LATEST_PROTOCOL_VERSION;
					this.send({
						jsonrpc: "2.0",
						id: req.id,
						result: {
							protocolVersion: negotiated,
							capabilities: { tools: {} },
							serverInfo: this.serverInfo,
							...(this.instructions !== undefined ? { instructions: this.instructions } : {}),
						},
					});
					return;
				}
				case "ping": {
					this.send({ jsonrpc: "2.0", id: req.id, result: {} });
					return;
				}
				case "tools/list": {
					this.send({
						jsonrpc: "2.0",
						id: req.id,
						result: {
							tools: this.toolList.map((tool) => ({
								name: tool.name,
								...(tool.title !== undefined ? { title: tool.title } : {}),
								...(tool.description !== undefined ? { description: tool.description } : {}),
								inputSchema: tool.inputSchema,
								...(tool.annotations !== undefined ? { annotations: tool.annotations } : {}),
								...(tool._meta !== undefined ? { _meta: tool._meta } : {}),
							})),
						},
					});
					return;
				}
				case "tools/call": {
					if (!isObject(req.params) || typeof req.params.name !== "string") {
						throw new McpError(JSON_RPC_ERROR_CODES.invalidParams, "Missing tool name");
					}
					const tool = this.toolsByName.get(req.params.name);
					if (!tool) {
						throw new McpError(JSON_RPC_ERROR_CODES.methodNotFound, `Unknown tool: ${req.params.name}`);
					}
					const args = isObject(req.params.arguments) ? req.params.arguments : {};
					const controller = new AbortController();
					this.inFlight.set(req.id, controller);
					try {
						const result = await tool.execute(args, { signal: controller.signal });
						// A cancelled request gets no response, not even its error (MCP cancellation).
						if (!controller.signal.aborted) this.send({ jsonrpc: "2.0", id: req.id, result });
					} catch (err) {
						if (!controller.signal.aborted) throw err;
					} finally {
						this.inFlight.delete(req.id);
					}
					return;
				}
				default: {
					this.send({
						jsonrpc: "2.0",
						id: req.id,
						error: {
							code: JSON_RPC_ERROR_CODES.methodNotFound,
							message: `Method not found: ${req.method}`,
						},
					});
				}
			}
		} catch (err) {
			const errorObj =
				err instanceof McpError
					? { code: err.code, message: err.message, ...(err.data !== undefined ? { data: err.data } : {}) }
					: { code: JSON_RPC_ERROR_CODES.internalError, message: toError(err).message };
			this.send({ jsonrpc: "2.0", id: req.id, error: errorObj });
		}
	}
}

export function createStdioMcpServer(options: StdioMcpServerOptions): StdioMcpServer {
	return new StdioMcpServer(options);
}
