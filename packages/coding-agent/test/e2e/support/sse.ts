// Wire encoders of the fake model: the OpenAI chat-completions stream and the Anthropic messages stream, as the
// provider SDKs Nycode uses parse them. Every reply is split into several deltas, like a real stream.

export interface ToolCallSpec {
	name: string;
	/** A JSON value (serialized here) or a raw JSON string, sent verbatim, to test malformed arguments. */
	args: unknown;
	id?: string;
}

export interface ReplyStep {
	kind: "reply";
	// `| undefined`: the step helpers forward optional arguments as they are (exactOptionalPropertyTypes).
	text?: string | undefined;
	thinking?: string | undefined;
	toolCalls?: ToolCallSpec[];
	usage?: { input: number; output: number };
	/** Anthropic only: the reply stops with `stop_reason: "refusal"` and this explanation in `stop_details`. */
	refusal?: string;
}

const DEFAULT_USAGE = { input: 10, output: 5 };

const dataFrame = (data: unknown): string => `data: ${JSON.stringify(data)}\n\n`;
const namedFrame = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;

/** Splits text into chunks of `size` code points so the client sees several deltas. */
export function pieces(text: string, size = 8): string[] {
	const chars = [...text];
	const out: string[] = [];
	for (let i = 0; i < chars.length; i += size) out.push(chars.slice(i, i + size).join(""));
	return out;
}

const argText = (call: ToolCallSpec): string => (typeof call.args === "string" ? call.args : JSON.stringify(call.args));

/** The SSE frames of one chat-completions reply (reasoning in `reasoning_content`, as llama.cpp sends it). */
export function openAiFrames(reply: ReplyStep, model: string, turn: number): string[] {
	if (reply.refusal !== undefined)
		throw new Error("fake provider: a refusal stop exists only in the Anthropic protocol");
	const base = { id: `chatcmpl-${turn}`, object: "chat.completion.chunk", created: 0, model };
	const chunk = (delta: object, finish: string | null = null): string =>
		dataFrame({ ...base, choices: [{ index: 0, delta, finish_reason: finish }] });
	const out = [chunk({ role: "assistant", content: "" })];
	for (const part of pieces(reply.thinking ?? "")) out.push(chunk({ reasoning_content: part }));
	for (const part of pieces(reply.text ?? "")) out.push(chunk({ content: part }));
	const calls = reply.toolCalls ?? [];
	calls.forEach((call, index) => {
		const id = call.id ?? `call_${turn}_${index}`;
		out.push(chunk({ tool_calls: [{ index, id, type: "function", function: { name: call.name, arguments: "" } }] }));
		for (const part of pieces(argText(call), 16)) {
			out.push(chunk({ tool_calls: [{ index, function: { arguments: part } }] }));
		}
	});
	out.push(chunk({}, calls.length > 0 ? "tool_calls" : "stop"));
	const usage = reply.usage ?? DEFAULT_USAGE;
	out.push(
		dataFrame({
			...base,
			choices: [],
			usage: {
				prompt_tokens: usage.input,
				completion_tokens: usage.output,
				total_tokens: usage.input + usage.output,
			},
		}),
	);
	out.push("data: [DONE]\n\n");
	return out;
}

/** The SSE events of one Anthropic messages reply: thinking (signed), text and tool_use blocks, in that order. */
export function anthropicFrames(reply: ReplyStep, model: string, turn: number): string[] {
	const usage = reply.usage ?? DEFAULT_USAGE;
	const out = [
		namedFrame("message_start", {
			type: "message_start",
			message: {
				id: `msg_${turn}`,
				type: "message",
				role: "assistant",
				model,
				content: [],
				stop_reason: null,
				stop_sequence: null,
				usage: { input_tokens: usage.input, output_tokens: 1 },
			},
		}),
	];
	let index = 0;
	const block = (start: object, deltas: object[]): void => {
		out.push(namedFrame("content_block_start", { type: "content_block_start", index, content_block: start }));
		for (const delta of deltas)
			out.push(namedFrame("content_block_delta", { type: "content_block_delta", index, delta }));
		out.push(namedFrame("content_block_stop", { type: "content_block_stop", index }));
		index++;
	};
	if (reply.thinking) {
		block({ type: "thinking", thinking: "", signature: "" }, [
			...pieces(reply.thinking).map((thinking) => ({ type: "thinking_delta", thinking })),
			{ type: "signature_delta", signature: `fake-signature-${turn}` },
		]);
	}
	if (reply.text)
		block(
			{ type: "text", text: "" },
			pieces(reply.text).map((text) => ({ type: "text_delta", text })),
		);
	const calls = reply.toolCalls ?? [];
	calls.forEach((call, i) => {
		block(
			{ type: "tool_use", id: call.id ?? `toolu_${turn}_${i}`, name: call.name, input: {} },
			pieces(argText(call), 16).map((partial_json) => ({ type: "input_json_delta", partial_json })),
		);
	});
	const stop =
		reply.refusal === undefined
			? { stop_reason: calls.length > 0 ? "tool_use" : "end_turn" }
			: { stop_reason: "refusal", stop_details: { type: "refusal", category: null, explanation: reply.refusal } };
	out.push(
		namedFrame("message_delta", {
			type: "message_delta",
			delta: { ...stop, stop_sequence: null },
			usage: { output_tokens: usage.output },
		}),
	);
	out.push(namedFrame("message_stop", { type: "message_stop" }));
	return out;
}

/** The JSON error body each API returns with a non-2xx status. */
export function errorBody(protocol: "openai" | "anthropic", status: number, message: string): string {
	const type = status === 429 ? "rate_limit_error" : status === 529 ? "overloaded_error" : "api_error";
	return JSON.stringify(
		protocol === "openai" ? { error: { message, type, code: status } } : { type: "error", error: { type, message } },
	);
}
