/**
 * Estado de trace do diagnóstico: a trilha do processo, os spans abertos de agente, turno, tool e chamada de modelo,
 * e o traceparent de cada tool em curso, publicado para o subagente aninhar os spans do filho sob ela.
 */

import { type Attrs, criarTrilha, type Span } from "./observability/span-trail.ts";

export interface OpcoesContextoTrace {
	readonly env: Record<string, string | undefined>;
	readonly agora: () => number;
	/** Processo de subagente (NYCODE_SUBAGENT=1). */
	readonly filho: boolean;
	/** Cada span fechado (exportação, detector). */
	readonly aoFechar: (s: Span) => void;
}

export function criarContextoTrace(o: OpcoesContextoTrace) {
	// Trilha: uma por processo; o filho herda o trace id de TRACEPARENT, o pai publica o seu para os filhos.
	const trilha = criarTrilha({
		agora: o.agora,
		...(o.env.TRACEPARENT !== undefined ? { traceparent: o.env.TRACEPARENT } : {}),
		aoFechar: o.aoFechar,
	});
	if (!o.filho) o.env.TRACEPARENT = trilha.traceparent();
	let spanAgente: string | undefined;
	let spanTurno: string | undefined;
	const spansTool = new Map<string, string>();
	// G2: o traceparent do span de uma tool em curso, por toolCallId, para o subagente passar ao filho
	// (o filho aninha sob `execute_tool subagent`, não sob a raiz). O filho também publica o seu: netos aninham igual.
	(globalThis as Record<symbol, unknown>)[Symbol.for("nycode:diag-traceparent")] = (toolCallId: string) => {
		const spanId = spansTool.get(toolCallId);
		return spanId ? trilha.traceparent(spanId) : undefined;
	};
	const spansChat = new Set<string>();
	const pai = () => spanTurno ?? spanAgente;
	/** Span ativo para a correlação: tool em curso, senão chamada de modelo, senão turno, senão a raiz. */
	const spanAtivo = () => [...spansTool.values()].at(-1) ?? [...spansChat].at(-1) ?? spanTurno ?? trilha.raizId;

	return {
		trilha,
		spansChat,
		pai,
		spanAtivo,
		iniciarAgente(): void {
			spanAgente = trilha.abrir("invoke_agent nycode", {
				"gen_ai.operation.name": "invoke_agent",
				"gen_ai.agent.name": "nycode",
			});
		},
		encerrarAgente(): void {
			if (spanAgente) trilha.fechar(spanAgente);
			spanAgente = spanTurno = undefined;
		},
		iniciarTurno(turnIndex: unknown): void {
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
		/** Fecha o span da tool e devolve o id dele, ou undefined se a tool não tinha span aberto. */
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
