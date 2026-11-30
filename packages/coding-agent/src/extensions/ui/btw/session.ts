/**
 * In-memory and branch-persisted session state for `/btw` side conversations.
 * Read-only by default (zero tools passed to the model), hidden from main LLM context,
 * and branch-aware via `btw-thread` custom session entries.
 */

import type { AgentMessage } from "@nycode/agent-core";
import type { Api, Context, Message, Model } from "@nycode/ai";
import type { ExtensionAPI, ExtensionContext } from "../../../core/extensions/types.ts";

export const MAX_CONTEXT_CHARS = 200_000;
const MAX_TOOL_RESULT_CHARS = 500;
export const BTW_ENTRY_TYPE = "btw-thread";

export type BtwMode = "contextual-readonly" | "tangent-readonly";
export type BtwWidthMode = "framed" | "full-borderless";

export type BtwTurnState =
	| { readonly kind: "idle" }
	| { readonly kind: "streaming"; readonly controller: AbortController; readonly partialText: string }
	| { readonly kind: "aborted"; readonly partialText: string };

export type BtwHandoffAction =
	| { readonly kind: "inject"; readonly transcript: string }
	| { readonly kind: "summarize"; readonly summary: string };

export interface BtwThreadEntry {
	readonly mode: BtwMode;
	readonly question: string;
	readonly answer: string;
	readonly timestamp: number;
}

export type BtwPersistedRecord =
	| { readonly kind: "entry"; readonly entry: BtwThreadEntry }
	| { readonly kind: "reset"; readonly timestamp: number };

export interface LegacyMsg {
	role?: string;
	content?: unknown;
}

const CONTEXTUAL_SYSTEM_PROMPT =
	"You are answering a side-channel question about the current conversation. Be concise and direct. You are strictly read-only: you have no tools and cannot modify files or state.";

const TANGENT_SYSTEM_PROMPT =
	"You are answering an independent tangent question without the main session history. Be concise and direct. You are strictly read-only: you have no tools and cannot modify files or state.";

const SUMMARIZE_SYSTEM_PROMPT =
	"Summarize the side-channel Q&A thread below into a concise, actionable note for the main coding assistant. Preserve concrete file paths, decisions, and findings. Do not invent facts.";

function textOf(content: unknown): string {
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content
		.map((c: { type?: string; text?: string; name?: string }) =>
			c?.type === "text" ? (c.text ?? "") : c?.type === "toolCall" ? `[ferramenta ${c.name}]` : "",
		)
		.filter(Boolean)
		.join("\n");
}

/** Text transcript of parent messages (user, assistant, truncated tool results). */
export function transcript(messages: LegacyMsg[]): string[] {
	const parts: string[] = [];
	for (const m of messages) {
		const text = textOf(m.content).trim();
		if (!text) continue;
		if (m.role === "user") parts.push(`Usuário: ${text}`);
		else if (m.role === "assistant") parts.push(`Assistente: ${text}`);
		else if (m.role === "toolResult") parts.push(`Resultado de ferramenta: ${text.slice(0, MAX_TOOL_RESULT_CHARS)}`);
	}
	return parts;
}

/** Keeps the most recent transcript segments that fit within `budget`. */
export function trimContext(parts: string[], budget = MAX_CONTEXT_CHARS): string[] {
	let used = 0;
	let start = parts.length;
	while (start > 0 && used + parts[start - 1].length <= budget) used += parts[--start].length;
	return parts.slice(start);
}

export function buildPrompt(parts: string[], question: string): string {
	return `<conversa>\n${trimContext(parts).join("\n\n")}\n</conversa>\n\nPergunta lateral (responda brevemente, sem ferramentas): ${question}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseThreadEntry(raw: unknown): BtwThreadEntry | undefined {
	if (!isRecord(raw)) return undefined;
	if (typeof raw.question !== "string" || typeof raw.answer !== "string") return undefined;
	const mode: BtwMode = raw.mode === "tangent-readonly" ? "tangent-readonly" : "contextual-readonly";
	const timestamp = typeof raw.timestamp === "number" ? raw.timestamp : Date.now();
	return { mode, question: raw.question, answer: raw.answer, timestamp };
}

/**
 * Strips any hidden BTW messages/notes so side conversations never leak into the main LLM context.
 */
export function filterBtwFromContext(messages: readonly AgentMessage[]): AgentMessage[] {
	return messages.filter((msg) => {
		const rec = msg as unknown as { customType?: unknown };
		return rec.customType !== BTW_ENTRY_TYPE && rec.customType !== "btw-note";
	});
}

export class BtwSessionStore {
	private entries: BtwThreadEntry[] = [];
	private mode: BtwMode = "contextual-readonly";
	private turnState: BtwTurnState = { kind: "idle" };
	private pendingQuestion: string | undefined;

	getEntries(): readonly BtwThreadEntry[] {
		return this.entries;
	}

	getMode(): BtwMode {
		return this.mode;
	}

	setMode(mode: BtwMode): void {
		this.mode = mode;
	}

	getTurnState(): BtwTurnState {
		return this.turnState;
	}

	getPendingQuestion(): string | undefined {
		return this.pendingQuestion;
	}

	/** Aborts any active stream and preserves partial output in `aborted` state. */
	abortActiveTurn(): boolean {
		if (this.turnState.kind !== "streaming") return false;
		const { controller, partialText } = this.turnState;
		this.turnState = { kind: "aborted", partialText };
		controller.abort();
		return true;
	}

	clear(nycode?: ExtensionAPI): void {
		this.abortActiveTurn();
		this.entries = [];
		this.pendingQuestion = undefined;
		this.turnState = { kind: "idle" };
		if (nycode && typeof nycode.appendEntry === "function") {
			const record: BtwPersistedRecord = { kind: "reset", timestamp: Date.now() };
			nycode.appendEntry(BTW_ENTRY_TYPE, record);
		}
	}

	resetInMemory(): void {
		this.abortActiveTurn();
		this.entries = [];
		this.pendingQuestion = undefined;
		this.turnState = { kind: "idle" };
	}

	restoreFromBranch(branchEntries: readonly unknown[] | undefined): void {
		this.resetInMemory();
		if (!Array.isArray(branchEntries)) return;
		const restored: BtwThreadEntry[] = [];
		for (const raw of branchEntries) {
			if (!isRecord(raw) || raw.type !== "custom" || raw.customType !== BTW_ENTRY_TYPE) continue;
			const data = raw.data;
			if (!isRecord(data)) continue;
			if (data.kind === "reset") {
				restored.length = 0;
				continue;
			}
			const parsed = data.kind === "entry" ? parseThreadEntry(data.entry) : parseThreadEntry(data);
			if (parsed) {
				restored.push(parsed);
				this.mode = parsed.mode;
			}
		}
		this.entries = restored;
	}

	addEntry(entry: BtwThreadEntry, nycode?: ExtensionAPI): void {
		this.entries.push(entry);
		this.mode = entry.mode;
		if (nycode && typeof nycode.appendEntry === "function") {
			const record: BtwPersistedRecord = { kind: "entry", entry };
			nycode.appendEntry(BTW_ENTRY_TYPE, record);
		}
	}

	buildContextForQuestion(question: string, mode: BtwMode, parentTranscript: readonly string[]): Context {
		const messages: Message[] = [];
		const priorEntries = this.entries.filter((e) => e.mode === mode);
		const now = Date.now();

		for (let i = 0; i < priorEntries.length; i++) {
			const item = priorEntries[i];
			const userText =
				i === 0 && mode === "contextual-readonly" && parentTranscript.length > 0
					? buildPrompt([...parentTranscript], item.question)
					: item.question;
			messages.push({
				role: "user",
				content: [{ type: "text", text: userText }],
				timestamp: item.timestamp,
			});
			messages.push({
				role: "assistant",
				content: [{ type: "text", text: item.answer }],
				api: "openai-completions",
				provider: "btw",
				model: "btw",
				usage: {
					input: 0,
					output: 0,
					cacheRead: 0,
					cacheWrite: 0,
					totalTokens: 0,
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
				},
				stopReason: "stop",
				timestamp: item.timestamp,
			});
		}

		const nextUserText =
			priorEntries.length === 0 && mode === "contextual-readonly" && parentTranscript.length > 0
				? buildPrompt([...parentTranscript], question)
				: question;

		messages.push({
			role: "user",
			content: [{ type: "text", text: nextUserText }],
			timestamp: now,
		});

		// Strictly read-only: tools is omitted.
		return {
			systemPrompt: mode === "tangent-readonly" ? TANGENT_SYSTEM_PROMPT : CONTEXTUAL_SYSTEM_PROMPT,
			messages,
		};
	}

	/**
	 * Streams a `/btw` answer using `ctx.modelRegistry.streamSimple`, updating `turnState` incrementally.
	 */
	async streamQuestion(params: {
		readonly question: string;
		readonly mode: BtwMode;
		readonly ctx: ExtensionContext;
		readonly model: Model<Api>;
		readonly parentTranscript: readonly string[];
		readonly nycode?: ExtensionAPI;
		readonly onDelta?: (partialText: string) => void;
	}): Promise<
		| { readonly kind: "completed"; readonly entry: BtwThreadEntry }
		| { readonly kind: "aborted"; readonly partialText: string }
		| { readonly kind: "error"; readonly message: string }
	> {
		const { question, mode, ctx, model, parentTranscript, nycode, onDelta } = params;
		this.abortActiveTurn();

		const controller = new AbortController();
		this.mode = mode;
		this.pendingQuestion = question;
		this.turnState = { kind: "streaming", controller, partialText: "" };
		onDelta?.("");

		const context = this.buildContextForQuestion(question, mode, parentTranscript);
		let accumulated = "";

		try {
			const stream = ctx.modelRegistry.streamSimple(model, context, {
				signal: controller.signal,
				cacheRetention: "none",
			});

			for await (const event of stream) {
				if (controller.signal.aborted) {
					this.turnState = { kind: "aborted", partialText: accumulated };
					return { kind: "aborted", partialText: accumulated };
				}
				if (event.type === "text_delta") {
					accumulated += event.delta;
					this.turnState = { kind: "streaming", controller, partialText: accumulated };
					onDelta?.(accumulated);
				} else if (event.type === "done") {
					const finalFromMessage = event.message.content
						.map((c) => (c.type === "text" ? c.text : ""))
						.join("\n")
						.trim();
					if (finalFromMessage && !accumulated.trim()) {
						accumulated = finalFromMessage;
					}
				} else if (event.type === "error") {
					if (event.reason === "aborted" || controller.signal.aborted) {
						this.turnState = { kind: "aborted", partialText: accumulated };
						return { kind: "aborted", partialText: accumulated };
					}
					const message = event.error.errorMessage ?? "model error";
					this.turnState = { kind: "idle" };
					this.pendingQuestion = undefined;
					return { kind: "error", message };
				}
			}

			if (controller.signal.aborted) {
				this.turnState = { kind: "aborted", partialText: accumulated };
				return { kind: "aborted", partialText: accumulated };
			}

			const answer = accumulated.trim() || "(no response)";
			const entry: BtwThreadEntry = {
				mode,
				question,
				answer,
				timestamp: Date.now(),
			};
			this.addEntry(entry, nycode);
			this.pendingQuestion = undefined;
			this.turnState = { kind: "idle" };
			onDelta?.(answer);
			return { kind: "completed", entry };
		} catch (error) {
			if (controller.signal.aborted) {
				this.turnState = { kind: "aborted", partialText: accumulated };
				return { kind: "aborted", partialText: accumulated };
			}
			this.turnState = { kind: "idle" };
			this.pendingQuestion = undefined;
			return { kind: "error", message: error instanceof Error ? error.message : String(error) };
		}
	}

	formatTranscriptForInject(note?: string): string {
		const blocks = this.entries.map((e, idx) => `Q${idx + 1} (${e.mode}): ${e.question}\nA${idx + 1}: ${e.answer}`);
		const prefix = note?.trim() ? `Note: ${note.trim()}\n\n` : "";
		return `[Side-channel /btw transcript]\n${prefix}${blocks.join("\n\n")}`;
	}

	async summarizeThread(ctx: ExtensionContext, focus?: string): Promise<string> {
		const model = ctx.model;
		if (!model) throw new Error("No model selected");
		const rawTranscript = this.formatTranscriptForInject(focus);
		const context: Context = {
			systemPrompt: SUMMARIZE_SYSTEM_PROMPT,
			messages: [
				{
					role: "user",
					content: [{ type: "text", text: rawTranscript }],
					timestamp: Date.now(),
				},
			],
		};

		if (typeof ctx.modelRegistry.streamSimple === "function") {
			let text = "";
			const stream = ctx.modelRegistry.streamSimple(model, context, {
				cacheRetention: "none",
				reasoning: undefined,
			});
			for await (const event of stream) {
				if (event.type === "text_delta") text += event.delta;
				else if (event.type === "done" && !text.trim()) {
					text = event.message.content.map((c) => (c.type === "text" ? c.text : "")).join("\n");
				} else if (event.type === "error") {
					throw new Error(event.error.errorMessage ?? "summary failed");
				}
			}
			return text.trim() || rawTranscript;
		}

		const result = await ctx.modelRegistry.complete(model, context, { cacheRetention: "none" });
		if (result.stopReason === "error") throw new Error(result.errorMessage ?? "summary failed");
		return (
			result.content
				.map((c) => (c.type === "text" ? c.text : ""))
				.join("\n")
				.trim() || rawTranscript
		);
	}
}

export function readParentTranscript(ctx: ExtensionContext): string[] {
	const sm = ctx.sessionManager as unknown as {
		buildSessionContext?: () => { messages: LegacyMsg[] };
	};
	if (!sm || typeof sm.buildSessionContext !== "function") return [];
	return transcript(sm.buildSessionContext().messages);
}

export function deliverHandoffToMainAgent(nycode: ExtensionAPI, ctx: ExtensionContext, action: BtwHandoffAction): void {
	const payload = action.kind === "inject" ? action.transcript : `[Summary from /btw]\n${action.summary}`;
	const idle = typeof ctx.isIdle === "function" ? ctx.isIdle() : true;
	if (typeof nycode.sendUserMessage === "function") {
		nycode.sendUserMessage(payload, idle ? undefined : { deliverAs: "followUp" });
	}
}
