/**
 * Trace state of diagnostics: one trace per invocation (prompt), the open agent, turn, tool and model-call spans, and the
 * traceparent of each tool in flight, published for the processes and servers that tool reaches.
 */

import { remoteTraceparent, toolTraceparent } from "../_shared/trace/trace-seams.ts";
import { type Attrs, criarTrilha, type Span } from "./observability/span-trail.ts";

export interface OpcoesContextoTrace {
	readonly env: Record<string, string | undefined>;
	readonly agora: () => number;
	/** A subagent process (NYCODE_SUBAGENT=1). */
	readonly filho: boolean;
	/** Every closed span (export, detector). */
	readonly aoFechar: (s: Span) => void;
	/** OTLP trace export is configured: only then does a traceparent go to remote servers (MCP). */
	readonly exportaTraces: () => boolean;
}

export function criarContextoTrace(o: OpcoesContextoTrace) {
	const trilha = criarTrilha({ agora: o.agora, aoFechar: o.aoFechar });
	// W3C input: the TRACEPARENT of whoever started the process, read once. A subagent always honors it (it nests under the
	// parent's tool); the other modes decide in `definirModo`.
	const entrada = o.env.TRACEPARENT;
	if (o.filho) trilha.definirEntrada(entrada);
	let spanAgente: string | undefined;
	let spanTurno: string | undefined;
	/** The process TRACEPARENT before the invocation in progress, restored when it ends. */
	let tpAnterior: string | undefined;
	const spansTool = new Map<string, string>();
	// G2: the traceparent of a tool span in flight, by toolCallId, for the processes the tool starts (subagent, bash): the
	// child nests under `execute_tool <tool>`, not under the root. The child publishes its own, so grandchildren nest too.
	const traceparentDaTool = (toolCallId: string) => {
		const spanId = spansTool.get(toolCallId);
		return spanId ? trilha.traceparent(spanId) : undefined;
	};
	toolTraceparent.set(traceparentDaTool);
	// A4: a third-party MCP server only gets trace ids when the spans they belong to reach a collector.
	remoteTraceparent.set((toolCallId) => (o.exportaTraces() ? traceparentDaTool(toolCallId) : undefined));
	const spansChat = new Set<string>();
	const pai = () => spanTurno ?? spanAgente;
	/** The active span for correlation: the tool in flight, else the model call, else the turn, else the invocation root. */
	const spanAtivo = () => [...spansTool.values()].at(-1) ?? [...spansChat].at(-1) ?? spanTurno ?? spanAgente;

	const encerrarAgente = (): void => {
		if (spanAgente === undefined) return;
		// A run that fails mid-tool ends without tool_execution_end, a shutdown mid-turn without turn_end: what is still open
		// closes with its root, so it is exported, never stays "active" for the next prompt's correlation and never trips
		// the stuck-tool warning. Not an error: the tool did not fail, the invocation stopped first. Model-call spans stay
		// with the wire observer, which closes them with their usage when the stream ends.
		for (const id of spansTool.values()) trilha.fechar(id, { "nycode.tool.interrupted": true });
		spansTool.clear();
		if (spanTurno !== undefined) trilha.fechar(spanTurno);
		trilha.fechar(spanAgente);
		spanAgente = spanTurno = undefined;
		if (tpAnterior === undefined) delete o.env.TRACEPARENT;
		else o.env.TRACEPARENT = tpAnterior;
	};

	return {
		trilha,
		spansChat,
		pai,
		spanAtivo,
		/**
		 * The session mode (`ctx.mode`). Outside interactive mode (`-p`, json, rpc) the W3C input is honored: each prompt
		 * becomes a child of the caller. In the TUI it is ignored: an inherited terminal does not tie hours of a session to
		 * someone else's trace.
		 */
		definirModo(modo: string | undefined): void {
			trilha.definirEntrada(o.filho || (modo !== undefined && modo !== "tui") ? entrada : undefined);
		},
		/** Opens the invocation root and puts its traceparent in the process env (hooks and child processes inherit it). */
		iniciarAgente(sessao: string | undefined): void {
			encerrarAgente();
			spanAgente = trilha.abrirRaiz("invoke_agent nycode", {
				"gen_ai.operation.name": "invoke_agent",
				"gen_ai.agent.name": "nycode",
				...(sessao !== undefined ? { "gen_ai.conversation.id": sessao } : {}),
			});
			tpAnterior = o.env.TRACEPARENT;
			const tp = trilha.traceparent(spanAgente);
			if (tp !== undefined) o.env.TRACEPARENT = tp;
		},
		/** Closes the invocation root in progress, if any, and gives the env back the TRACEPARENT from before it. */
		encerrarAgente,
		iniciarTurno(turnIndex: unknown): void {
			// A turn that never got turn_end closes when the next one starts, instead of staying open for good.
			if (spanTurno !== undefined) trilha.fechar(spanTurno);
			spanTurno = trilha.abrir(
				"turn",
				typeof turnIndex === "number" ? { "nycode.turn.index": turnIndex } : undefined,
				spanAgente,
			);
		},
		encerrarTurno(): void {
			if (spanTurno) trilha.fechar(spanTurno);
			spanTurno = undefined;
		},
		iniciarTool(nome: string, toolCallId: unknown): void {
			const attrs: Attrs = { "gen_ai.operation.name": "execute_tool", "gen_ai.tool.name": nome };
			if (typeof toolCallId === "string") attrs["gen_ai.tool.call.id"] = toolCallId;
			const id = trilha.abrir(`execute_tool ${nome}`, attrs, pai());
			if (typeof toolCallId === "string") spansTool.set(toolCallId, id);
		},
		/** Closes the tool's span and returns its id, or undefined when the tool had no open span. */
		encerrarTool(toolCallId: string, attrs: Attrs, erro: string | undefined): string | undefined {
			const id = spansTool.get(toolCallId);
			if (id) {
				spansTool.delete(toolCallId);
				trilha.fechar(id, attrs, erro);
			}
			return id;
		},
	};
}
