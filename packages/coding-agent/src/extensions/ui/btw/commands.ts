/**
 * Command parsing, subcommand routing (`/btw`, `/btw:tangent`, `/btw:inject`, `/btw:summarize`, `/btw:clear`),
 * and autocomplete suggestions for the `/btw` side channel.
 */

import type { AutocompleteItem } from "@nycode/tui";
import type { ExtensionAPI, ExtensionContext } from "../../../core/extensions/types.ts";
import { BtwOverlayComponent } from "./overlay.ts";
import { type BtwMode, type BtwSessionStore, deliverHandoffToMainAgent, readParentTranscript } from "./session.ts";

export type ParsedBtwAction =
	| { readonly kind: "ask"; readonly mode: BtwMode; readonly question: string }
	| { readonly kind: "inject"; readonly note: string }
	| { readonly kind: "summarize"; readonly focus: string }
	| { readonly kind: "clear" };

const BTW_SUBCOMMANDS: readonly { readonly value: string; readonly description: string }[] = [
	{ value: ":tangent", description: "Start a read-only tangent without main session context" },
	{ value: ":inject", description: "Inject the current /btw transcript into the main session" },
	{ value: ":summarize", description: "Summarize the /btw thread and hand off to the main session" },
	{ value: ":clear", description: "Clear the current branch's /btw side thread" },
];

export function getBtwArgumentCompletions(prefix: string): AutocompleteItem[] | null {
	const needle = prefix.trim().toLowerCase();
	if (needle && !needle.startsWith(":")) return null;
	const items = BTW_SUBCOMMANDS.filter((c) => !needle || c.value.startsWith(needle)).map((c) => ({
		value: c.value,
		label: c.value,
		description: c.description,
	}));
	return items.length > 0 ? items : null;
}

/**
 * Parses `/btw` command arguments (supports `:tangent`, `:inject`, `:summarize`, `:clear`, or a direct question).
 */
export function parseBtwArgs(args: string): ParsedBtwAction | undefined {
	const trimmed = args.trim();
	if (!trimmed) return undefined;

	if (/^:tangent(?:\s|$)/i.test(trimmed)) {
		return { kind: "ask", mode: "tangent-readonly", question: trimmed.replace(/^:tangent\s*/i, "").trim() };
	}
	if (/^:inject(?:\s|$)/i.test(trimmed)) {
		return { kind: "inject", note: trimmed.replace(/^:inject\s*/i, "").trim() };
	}
	if (/^:summarize(?:\s|$)/i.test(trimmed)) {
		return { kind: "summarize", focus: trimmed.replace(/^:summarize\s*/i, "").trim() };
	}
	if (/^:clear(?:\s|$)/i.test(trimmed)) {
		return { kind: "clear" };
	}

	return { kind: "ask", mode: "contextual-readonly", question: trimmed };
}

/**
 * Parses slash-prefixed `/btw:*` input lines (e.g. `/btw:tangent`, `/btw:inject`, `/btw:summarize`, `/btw:clear`).
 */
export function parseBtwSlashInput(text: string): ParsedBtwAction | undefined {
	const trimmed = text.trim();
	const match = /^\/btw:(tangent|inject|summarize|clear)(?:\s+([\s\S]*))?$/i.exec(trimmed);
	if (!match) return undefined;
	const sub = match[1].toLowerCase();
	const rest = (match[2] ?? "").trim();
	if (sub === "tangent") return { kind: "ask", mode: "tangent-readonly", question: rest };
	if (sub === "inject") return { kind: "inject", note: rest };
	if (sub === "summarize") return { kind: "summarize", focus: rest };
	return { kind: "clear" };
}

export interface BtwController {
	readonly session: BtwSessionStore;
	readonly executeAction: (action: ParsedBtwAction, ctx: ExtensionContext) => Promise<void>;
}

export function createBtwController(nycode: ExtensionAPI, session: BtwSessionStore): BtwController {
	const executeHandoffInject = (note: string, ctx: ExtensionContext): void => {
		if (session.getEntries().length === 0) {
			ctx.ui.notify("No /btw thread to inject yet.", "warning");
			return;
		}
		const transcriptText = session.formatTranscriptForInject(note || undefined);
		deliverHandoffToMainAgent(nycode, ctx, { kind: "inject", transcript: transcriptText });
		ctx.ui.notify(
			typeof ctx.isIdle === "function" && !ctx.isIdle()
				? "/btw transcript queued as follow-up for main session."
				: "/btw transcript injected into main session.",
			"info",
		);
	};

	const executeHandoffSummarize = async (focus: string, ctx: ExtensionContext): Promise<void> => {
		if (session.getEntries().length === 0) {
			ctx.ui.notify("No /btw thread to summarize yet.", "warning");
			return;
		}
		if (!ctx.model) {
			ctx.ui.notify("Nenhum modelo selecionado", "warning");
			return;
		}
		if (!ctx.modelRegistry.hasConfiguredAuth(ctx.model)) {
			ctx.ui.notify(`Sem autenticação para ${ctx.model.provider}/${ctx.model.id}`, "warning");
			return;
		}
		try {
			const summary = await session.summarizeThread(ctx, focus || undefined);
			deliverHandoffToMainAgent(nycode, ctx, { kind: "summarize", summary });
			ctx.ui.notify(
				typeof ctx.isIdle === "function" && !ctx.isIdle()
					? "/btw summary queued as follow-up for main session."
					: "/btw summary delivered to main session.",
				"info",
			);
		} catch (error) {
			ctx.ui.notify(`/btw:summarize failed: ${error instanceof Error ? error.message : String(error)}`, "error");
		}
	};

	const executeAskStreaming = async (mode: BtwMode, question: string, ctx: ExtensionContext): Promise<void> => {
		if (!question) {
			ctx.ui.notify(
				mode === "tangent-readonly" ? "Usage: /btw:tangent <question>" : "Uso: /btw <pergunta>",
				"warning",
			);
			return;
		}
		const model = ctx.model;
		if (!model) {
			ctx.ui.notify("Nenhum modelo selecionado", "warning");
			return;
		}
		if (!ctx.modelRegistry.hasConfiguredAuth(model)) {
			ctx.ui.notify(`Sem autenticação para ${model.provider}/${model.id}`, "warning");
			return;
		}

		const parentParts = mode === "contextual-readonly" ? readParentTranscript(ctx) : [];
		let overlayRef: BtwOverlayComponent | undefined;
		let requestRenderFn: (() => void) | undefined;

		const runTurn = (nextQuestion: string, nextMode: BtwMode): void => {
			void session
				.streamQuestion({
					question: nextQuestion,
					mode: nextMode,
					ctx,
					model,
					parentTranscript: nextMode === "contextual-readonly" ? parentParts : [],
					nycode,
					onDelta: () => {
						overlayRef?.invalidate();
						requestRenderFn?.();
					},
				})
				.then((result) => {
					if (result.kind === "error") {
						overlayRef?.setError(`/btw falhou: ${result.message}`);
						ctx.ui.notify(`/btw falhou: ${result.message}`, "error");
					}
					requestRenderFn?.();
				});
		};

		await ctx.ui.custom<void>(
			(tui, theme, kb, done) => {
				requestRenderFn = () => tui.requestRender();
				const overlay = new BtwOverlayComponent({
					session,
					theme,
					keybindings: kb,
					modelLabel: model.id,
					callbacks: {
						onFollowUp: (inputText) => {
							const slash = parseBtwSlashInput(inputText) ?? parseBtwArgs(inputText);
							if (!slash) return;
							if (slash.kind === "inject") {
								executeHandoffInject(slash.note, ctx);
								done();
								return;
							}
							if (slash.kind === "summarize") {
								done();
								void executeHandoffSummarize(slash.focus, ctx);
								return;
							}
							if (slash.kind === "clear") {
								session.clear(nycode);
								tui.requestRender();
								return;
							}
							runTurn(slash.question, slash.mode === "tangent-readonly" ? "tangent-readonly" : mode);
						},
						onClose: () => {
							done();
						},
						onRequestRender: () => {
							tui.requestRender();
						},
					},
				});
				overlayRef = overlay;
				runTurn(question, mode);
				return overlay;
			},
			{
				overlay: true,
				overlayOptions: () => overlayRef?.getOverlayOptions() ?? { anchor: "top-center", nonCapturing: true },
			},
		);
	};

	const executeAction = async (action: ParsedBtwAction, ctx: ExtensionContext): Promise<void> => {
		if (action.kind === "clear") {
			session.clear(nycode);
			ctx.ui.notify("/btw thread cleared.", "info");
			return;
		}
		if (action.kind === "inject") {
			executeHandoffInject(action.note, ctx);
			return;
		}
		if (action.kind === "summarize") {
			await executeHandoffSummarize(action.focus, ctx);
			return;
		}
		await executeAskStreaming(action.mode, action.question, ctx);
	};

	return { session, executeAction };
}
