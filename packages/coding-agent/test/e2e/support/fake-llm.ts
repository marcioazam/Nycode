// A fake model provider on 127.0.0.1 for the E2E suite: it speaks the real wire protocols (OpenAI chat completions on
// `.../chat/completions`, Anthropic messages on `.../messages`), answers from a script or a responder, injects
// failures (HTTP errors, a hung request, a stream cut mid-reply) and records every request for assertions.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { anthropicFrames, errorBody, openAiFrames, type ReplyStep, type ToolCallSpec } from "./sse.ts";

export type Protocol = "openai" | "anthropic";

/** One request the CLI sent: the parsed JSON body is untrusted wire data, read through the helpers below. */
export interface RecordedRequest {
	protocol: Protocol;
	path: string;
	headers: IncomingMessage["headers"];
	body: Record<string, unknown>;
	/** 1-based order among the model requests this server received. */
	turn: number;
	/** Set for auxiliary model calls Nycode makes on its own (not agent turns), whoever answers them. */
	background?: "session-title";
	/** Set when the client dropped the connection before the reply ended (an abort of a `hang` or `stall`). */
	aborted?: boolean;
}

export type FakeStep =
	| ReplyStep
	| { kind: "error"; status: number; message: string; retryAfterSeconds?: number | undefined }
	| { kind: "hang" }
	| { kind: "cut"; text: string }
	| { kind: "stall"; text: string; toolCalls?: ToolCallSpec[] | undefined };

export type Responder = (request: RecordedRequest) => FakeStep | undefined;

export const reply = (text: string, thinking?: string): ReplyStep => ({ kind: "reply", text, thinking });
export const toolCall = (name: string, args: unknown, text?: string): ReplyStep => ({
	kind: "reply",
	text,
	toolCalls: [{ name, args }],
});
export const toolCalls = (calls: ToolCallSpec[], text?: string): ReplyStep => ({
	kind: "reply",
	text,
	toolCalls: calls,
});
export const httpError = (status: number, message = `fake provider error ${status}`, retryAfterSeconds?: number) =>
	({ kind: "error", status, message, retryAfterSeconds }) satisfies FakeStep;
export const hang = (): FakeStep => ({ kind: "hang" });
export const cut = (text: string): FakeStep => ({ kind: "cut", text });
/** Streams all of `text` (and the arguments of `toolCalls`), then holds the connection open with no terminal event: a
 * reply still streaming. */
export const stall = (text: string, toolCalls?: ToolCallSpec[]): FakeStep => ({ kind: "stall", text, toolCalls });
/** Anthropic only: the model refuses (`stop_reason: "refusal"`) with `explanation` and no content. */
export const refuse = (explanation: string): ReplyStep => ({ kind: "reply", refusal: explanation });

/** Text a request gets when neither a responder nor the script has a step for it. */
export const UNSCRIPTED_TEXT = "FAKE-LLM-UNSCRIPTED";

/** The title the default responder gives session-title requests (the session-title extension, UI sessions only). */
export const SESSION_TITLE = "E2E Session Title";
const SESSION_TITLE_SYSTEM = "You name a coding session from its first user message.";

export interface FakeLlm {
	/** Base URL without a path, e.g. http://127.0.0.1:41234 */
	readonly url: string;
	readonly requests: RecordedRequest[];
	/** The agent's own model requests: `requests` without the background ones (session title). */
	turns(): RecordedRequest[];
	/** Requests answered with UNSCRIPTED_TEXT because nothing was scripted for them. */
	readonly unscripted: RecordedRequest[];
	/** Appends steps answered in order. */
	script(...steps: FakeStep[]): void;
	/** Responders run before the script, newest first; one that returns undefined passes the request on.
	 * The oldest one, installed at start, answers session-title requests with SESSION_TITLE so they never consume
	 * a scripted step (the title request follows the first settled run and would race the next scripted reply). */
	route(responder: Responder): void;
	/** Resolves when `count` model requests have arrived. */
	waitForRequests(count: number, timeoutMs?: number): Promise<RecordedRequest[]>;
	close(): Promise<void>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

function blockText(content: unknown): string {
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content
		.map((part) => {
			if (!isRecord(part)) return "";
			if (typeof part.text === "string") return part.text;
			// Anthropic tool_result blocks nest their own content.
			if (part.type === "tool_result") return blockText(part.content);
			return "";
		})
		.join("\n");
}

function messages(request: RecordedRequest): Record<string, unknown>[] {
	const list = request.body.messages;
	return Array.isArray(list) ? list.filter(isRecord) : [];
}

/** Text of the last user message; Anthropic tool results (user turns of tool_result blocks) are skipped. */
export function lastUserText(request: RecordedRequest): string {
	const users = messages(request).filter((m) => m.role === "user");
	for (let i = users.length - 1; i >= 0; i--) {
		const content = users[i]?.content;
		const isToolResult = Array.isArray(content) && content.some((p) => isRecord(p) && p.type === "tool_result");
		if (!isToolResult) return blockText(content);
	}
	return "";
}

/** Every user message text, tool results excluded, in order. */
export function userTexts(request: RecordedRequest): string[] {
	return messages(request)
		.filter((m) => m.role === "user")
		.map((m) => m.content)
		.filter((c) => !(Array.isArray(c) && c.some((p) => isRecord(p) && p.type === "tool_result")))
		.map(blockText);
}

/** Tool result texts in order (OpenAI `tool` messages, Anthropic `tool_result` blocks). */
export function toolResults(request: RecordedRequest): string[] {
	const out: string[] = [];
	for (const m of messages(request)) {
		if (m.role === "tool") out.push(blockText(m.content));
		if (m.role === "user" && Array.isArray(m.content)) {
			for (const part of m.content)
				if (isRecord(part) && part.type === "tool_result") out.push(blockText(part.content));
		}
	}
	return out;
}

/** Arrival time of every agent request at the fake provider (a pass-through responder: it answers nothing). */
export function arrivals(llm: FakeLlm): number[] {
	const at: number[] = [];
	llm.route((request) => {
		if (!request.background) at.push(Date.now());
		return undefined;
	});
	return at;
}

/** The system prompt (OpenAI system/developer messages, Anthropic `system`). */
export function systemText(request: RecordedRequest): string {
	if (request.protocol === "anthropic") return blockText(request.body.system);
	return messages(request)
		.filter((m) => m.role === "system" || m.role === "developer")
		.map((m) => blockText(m.content))
		.join("\n");
}

/** Names of the tools offered to the model. */
export function toolNames(request: RecordedRequest): string[] {
	const tools = Array.isArray(request.body.tools) ? request.body.tools.filter(isRecord) : [];
	return tools
		.map((t) => (isRecord(t.function) ? t.function.name : t.name))
		.filter((n): n is string => typeof n === "string");
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
	const chunks: Buffer[] = [];
	for await (const chunk of req) chunks.push(chunk as Buffer);
	const raw = Buffer.concat(chunks).toString("utf8");
	const parsed: unknown = raw ? JSON.parse(raw) : {};
	return isRecord(parsed) ? parsed : {};
}

export async function startFakeLlm(): Promise<FakeLlm> {
	const requests: RecordedRequest[] = [];
	const unscripted: RecordedRequest[] = [];
	const queue: FakeStep[] = [];
	const responders: Responder[] = [(request) => (request.background ? reply(SESSION_TITLE) : undefined)];
	const sockets = new Set<Socket>();
	const waiters: Array<() => void> = [];

	const answer = (request: RecordedRequest, res: ServerResponse): void => {
		let step: FakeStep | undefined;
		for (const responder of responders) {
			step = responder(request);
			if (step) break;
		}
		step ??= queue.shift();
		if (!step) {
			unscripted.push(request);
			step = reply(UNSCRIPTED_TEXT);
		}
		const model = typeof request.body.model === "string" ? request.body.model : "fake";
		if (step.kind !== "cut") {
			res.on("close", () => {
				if (!res.writableEnded) request.aborted = true;
			});
		}
		if (step.kind === "hang") return; // held open until the client gives up or the server closes
		if (step.kind === "error") {
			const headers: Record<string, string> = { "content-type": "application/json" };
			if (step.retryAfterSeconds !== undefined) headers["retry-after"] = String(step.retryAfterSeconds);
			res.writeHead(step.status, headers);
			res.end(errorBody(request.protocol, step.status, step.message));
			return;
		}
		const replyStep: ReplyStep =
			step.kind === "cut"
				? { kind: "reply", text: step.text }
				: step.kind === "stall"
					? { kind: "reply", text: step.text, ...(step.toolCalls ? { toolCalls: step.toolCalls } : {}) }
					: step;
		const frames =
			request.protocol === "openai"
				? openAiFrames(replyStep, model, request.turn)
				: anthropicFrames(replyStep, model, request.turn);
		res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
		if (step.kind === "cut") {
			// The opening frames and part of the text arrive, then the connection drops without a terminal event.
			res.write(frames.slice(0, Math.max(2, Math.floor(frames.length / 2))).join(""));
			res.socket?.destroy();
			return;
		}
		if (step.kind === "stall") {
			// Every reply ends with three terminal frames in both protocols (OpenAI: finish, usage, [DONE]; Anthropic:
			// content_block_stop, message_delta, message_stop): everything before them goes out, tool arguments included.
			res.write(frames.slice(0, -3).join(""));
			return;
		}
		res.end(frames.join(""));
	};

	const server = createServer((req, res) => {
		const path = (req.url ?? "/").split("?")[0] ?? "/";
		if (req.method !== "POST") {
			res.writeHead(200, { "content-type": "application/json" });
			res.end(JSON.stringify({ object: "list", data: [] }));
			return;
		}
		const protocol: Protocol | undefined = path.endsWith("/chat/completions")
			? "openai"
			: path.endsWith("/messages")
				? "anthropic"
				: undefined;
		if (!protocol) {
			res.writeHead(404, { "content-type": "application/json" });
			res.end(JSON.stringify({ error: { message: `fake provider: no route for ${path}` } }));
			return;
		}
		readJson(req).then(
			(body) => {
				const request: RecordedRequest = { protocol, path, headers: req.headers, body, turn: requests.length + 1 };
				if (systemText(request).startsWith(SESSION_TITLE_SYSTEM)) request.background = "session-title";
				requests.push(request);
				for (const wake of waiters.splice(0)) wake();
				answer(request, res);
			},
			(error: unknown) => {
				res.writeHead(400, { "content-type": "application/json" });
				res.end(JSON.stringify({ error: { message: `fake provider: bad JSON: ${String(error)}` } }));
			},
		);
	});
	server.on("connection", (socket) => {
		sockets.add(socket);
		socket.on("close", () => sockets.delete(socket));
	});
	// The default closes an idle connection after 5 s, when a slow CLI may be about to use it again (ECONNRESET).
	server.keepAliveTimeout = 0;
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;

	return {
		url: `http://127.0.0.1:${port}`,
		requests,
		turns: () => requests.filter((request) => !request.background),
		unscripted,
		script: (...steps) => void queue.push(...steps),
		route: (responder) => void responders.unshift(responder),
		waitForRequests: (count, timeoutMs = 90_000) =>
			new Promise((resolve, reject) => {
				const timer = setTimeout(
					() => reject(new Error(`fake provider: ${requests.length}/${count} requests after ${timeoutMs} ms`)),
					timeoutMs,
				);
				const check = (): void => {
					if (requests.length >= count) {
						clearTimeout(timer);
						resolve(requests);
					} else waiters.push(check);
				};
				check();
			}),
		close: () =>
			new Promise<void>((resolve) => {
				for (const socket of sockets) socket.destroy();
				server.close(() => resolve());
			}),
	};
}
