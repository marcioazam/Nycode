/**
 * `/btw <question>`: read-only side channel with streaming (`streamSimple`), continuous follow-ups,
 * non-capturing `top-center` floating overlay, full-width borderless copy mode (`app.btw.toggleFullWidth`),
 * 2-stage Esc (1st aborts stream, 2nd closes), `/btw:tangent`, `/btw:inject`, `/btw:summarize`, `/btw:clear`,
 * and branch-aware hidden custom session entries (`btw-thread`) that never pollute main LLM context.
 */

import { Container, Markdown, Text } from "@nycode/tui";
import type { ExtensionAPI, ExtensionCommandContext } from "../../core/extensions/types.ts";
import { KeybindingsManager } from "../../core/keybindings.ts";
import { BorderedLoader } from "../../modes/interactive/components/bordered-loader.ts";
import { DynamicBorder } from "../../modes/interactive/components/dynamic-border.ts";
import { getMarkdownTheme } from "../../modes/interactive/theme/theme.ts";
import { createBtwController, getBtwArgumentCompletions, parseBtwArgs, parseBtwSlashInput } from "./btw/commands.ts";
import {
	BTW_ENTRY_TYPE,
	BtwSessionStore,
	buildPrompt,
	filterBtwFromContext,
	type LegacyMsg,
	MAX_CONTEXT_CHARS,
	transcript,
	trimContext,
} from "./btw/session.ts";

export { BTW_ENTRY_TYPE, buildPrompt, filterBtwFromContext, MAX_CONTEXT_CHARS, transcript, trimContext };
export { getBtwArgumentCompletions, parseBtwArgs, parseBtwSlashInput } from "./btw/commands.ts";
export { BtwOverlayComponent, buildBtwOverlayOptions } from "./btw/overlay.ts";
export type {
	BtwHandoffAction,
	BtwMode,
	BtwPersistedRecord,
	BtwThreadEntry,
	BtwTurnState,
	BtwWidthMode,
} from "./btw/session.ts";
export { BtwSessionStore } from "./btw/session.ts";

const LEGACY_SYSTEM =
	"Você responde uma pergunta lateral sobre a conversa abaixo. Responda de forma breve e direta. Você não pode usar ferramentas nem alterar nada.";

async function runLegacyOneShot(question: string, ctx: ExtensionCommandContext): Promise<void> {
	const model = ctx.model;
	if (!model) return ctx.ui.notify("Nenhum modelo selecionado", "warning");
	if (!ctx.modelRegistry.hasConfiguredAuth(model)) {
		return ctx.ui.notify(`Sem autenticação para ${model.provider}/${model.id}`, "warning");
	}
	try {
		const sm = ctx.sessionManager as unknown as { buildSessionContext(): { messages: LegacyMsg[] } };
		const parts = transcript(sm.buildSessionContext().messages);
		const answer = await ctx.ui.custom<string | undefined>((tui, theme, _kb, done) => {
			const loader = new BorderedLoader(tui, theme, `/btw com ${model.id}… (Esc cancela)`);
			loader.onAbort = () => done(undefined);
			ctx.modelRegistry
				.complete(
					model,
					{
						systemPrompt: LEGACY_SYSTEM,
						messages: [
							{
								role: "user",
								content: [{ type: "text", text: buildPrompt(parts, question) }],
								timestamp: Date.now(),
							},
						],
					},
					{ signal: loader.signal, cacheRetention: "none" },
				)
				.then((r) => {
					if (loader.signal.aborted) return;
					if (r.stopReason === "error") throw new Error(r.errorMessage ?? "erro do modelo");
					done(
						r.content
							.map((c) => (c.type === "text" ? c.text : ""))
							.join("\n")
							.trim() || "(sem resposta)",
					);
				})
				.catch((e) => {
					if (loader.signal.aborted) return;
					ctx.ui.notify(`/btw falhou: ${e instanceof Error ? e.message : String(e)}`, "error");
					done(undefined);
				});
			return loader;
		});
		if (answer === undefined) return;
		await ctx.ui.custom<void>(
			(_tui, theme, kb, done) => {
				const keybindings = kb ?? new KeybindingsManager();
				const border = new DynamicBorder((s: string) => theme.fg("accent", s));
				const box = new Container();
				box.addChild(border);
				box.addChild(new Text(theme.fg("accent", theme.bold(`/btw ${question}`)), 1, 0));
				box.addChild(new Markdown(answer, 1, 1, getMarkdownTheme()));
				box.addChild(new Text(theme.fg("dim", "Enter ou Esc para fechar"), 1, 0));
				box.addChild(border);
				return {
					render: (w: number) => box.render(w),
					invalidate: () => box.invalidate(),
					handleInput: (d: string) => {
						if (
							keybindings.matches(d, "tui.select.confirm") ||
							keybindings.matches(d, "tui.input.submit") ||
							keybindings.matches(d, "tui.select.cancel") ||
							keybindings.matches(d, "app.interrupt")
						) {
							done();
						}
					},
				};
			},
			{ overlay: true },
		);
	} catch (e) {
		ctx.ui.notify(`/btw falhou: ${e instanceof Error ? e.message : String(e)}`, "error");
	}
}

export default function (nycode: ExtensionAPI): void {
	const session = new BtwSessionStore();
	const controller = createBtwController(nycode, session);

	if (typeof nycode.on === "function") {
		nycode.on("context", (event) => {
			const filtered = filterBtwFromContext(event.messages);
			return filtered.length === event.messages.length ? undefined : { messages: filtered };
		});

		nycode.on("session_start", (_event, ctx) => {
			const branch = ctx?.sessionManager?.getBranch?.();
			session.restoreFromBranch(branch);
		});

		nycode.on("session_tree", (_event, ctx) => {
			const branch = ctx?.sessionManager?.getBranch?.();
			session.restoreFromBranch(branch);
		});

		nycode.on("session_shutdown", () => {
			session.resetInMemory();
		});

		nycode.on("input", async (event, ctx) => {
			if (event.source === "extension") return undefined;
			const action = parseBtwSlashInput(event.text);
			if (!action) return undefined;
			await controller.executeAction(action, ctx);
			return { action: "handled" as const };
		});
	}

	nycode.registerCommand("btw", {
		description:
			"Read-only side conversation with streaming overlay (/btw <question>, /btw:tangent, /btw:inject, /btw:summarize)",
		getArgumentCompletions: getBtwArgumentCompletions,
		handler: async (args: string, ctx: ExtensionCommandContext) => {
			const parsed = parseBtwArgs(args);
			if (!parsed) {
				ctx.ui.notify("Uso: /btw <pergunta>", "warning");
				return;
			}
			if (
				parsed.kind === "ask" &&
				parsed.mode === "contextual-readonly" &&
				typeof ctx.modelRegistry?.streamSimple !== "function"
			) {
				await runLegacyOneShot(parsed.question, ctx);
				return;
			}
			try {
				await controller.executeAction(parsed, ctx);
			} catch (e) {
				ctx.ui.notify(`/btw falhou: ${e instanceof Error ? e.message : String(e)}`, "error");
			}
		},
	});
}
