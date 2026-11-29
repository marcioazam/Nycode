/** Exportação OTLP JSON: TracesData em JSON Lines (arquivo com rotação) e POST OTLP/HTTP opcional. Puro (sem nycode). */

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { rotacionar } from "../registro.ts";
import type { Attrs, Span } from "./trilha.ts";

/** Limite máximo de bytes por requisição HTTP OTLP exportada (4 MiB). */
export const MAX_OTLP_PAYLOAD_BYTES = 4 * 1024 * 1024;

export type RedatorTelemetria = (texto: string) => string;

const PADROES_SEGREDO_PADRAO: readonly [RegExp, string][] = [
	[/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, "$1[redacted]"],
	[/\b(sk-[A-Za-z0-9_-]{12,})\b/g, "[redacted]"],
	[/\b(gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,})\b/g, "[redacted]"],
	[/\b(AKIA[0-9A-Z]{16})\b/g, "[redacted]"],
	[/([?&](?:api_key|apikey|token|access_token|client_secret|password)=)[^&\s"'#]+/gi, "$1[redacted]"],
	[/\b(https?:\/\/)([^/\s:@]+):([^/\s@]+)@/gi, "$1[redacted]:[redacted]@"],
];

/** Redige tokens Bearer, chaves de API comuns e credenciais em URLs de textos exportados. */
export function redigirTextoTelemetria(texto: string, extras: readonly RedatorTelemetria[] = []): string {
	let atual = texto;
	for (const [rx, sub] of PADROES_SEGREDO_PADRAO) {
		atual = atual.replace(rx, sub);
	}
	for (const redator of extras) {
		try {
			atual = redator(atual);
		} catch {
			// Um redator customizado defeituoso não deve interromper os demais nem derrubar a exportação.
		}
	}
	return atual;
}

function redigirSpan(s: Span, extras: readonly RedatorTelemetria[]): Span {
	const attrsRedigidos: Attrs = {};
	for (const [k, v] of Object.entries(s.attrs)) {
		attrsRedigidos[k] = typeof v === "string" ? redigirTextoTelemetria(v, extras) : v;
	}
	return {
		...s,
		nome: redigirTextoTelemetria(s.nome, extras),
		attrs: attrsRedigidos,
		...(s.erro !== undefined ? { erro: redigirTextoTelemetria(s.erro, extras) } : {}),
	};
}

type Valor = { stringValue: string } | { intValue: string } | { doubleValue: number } | { boolValue: boolean };

const valor = (v: Attrs[string]): Valor => {
	if (typeof v === "boolean") return { boolValue: v };
	if (typeof v === "number") {
		if (!Number.isFinite(v)) return { stringValue: String(v) }; // JSON não representa NaN/Infinity
		return Number.isInteger(v) ? { intValue: String(v) } : { doubleValue: v };
	}
	return { stringValue: String(v) };
};
const attrs = (a: Record<string, string | number | boolean>) =>
	Object.entries(a).map(([key, v]) => ({ key, value: valor(v) }));
const nanos = (ms: number) => (BigInt(Math.trunc(ms)) * 1_000_000n).toString();

/** TracesData do OTLP/JSON; evento tem fim = início; kind 3 (CLIENT) para `chat …`, senão 1 (INTERNAL). */
export function paraOtlp(spans: Span[], recurso: Record<string, string>): object {
	return {
		resourceSpans: [
			{
				resource: { attributes: Object.entries(recurso).map(([key, v]) => ({ key, value: { stringValue: v } })) },
				scopeSpans: [
					{
						scope: { name: "nycode.diagnostico" },
						spans: spans.map((s) => ({
							traceId: s.traceId,
							spanId: s.spanId,
							...(s.parentId ? { parentSpanId: s.parentId } : {}),
							name: s.nome,
							kind: s.nome.startsWith("chat ") ? 3 : 1,
							startTimeUnixNano: nanos(s.inicio),
							endTimeUnixNano: nanos(s.tipo === "evento" ? s.inicio : (s.fim ?? s.inicio)),
							attributes: attrs(s.attrs),
							status: s.erro !== undefined ? { code: 2, message: s.erro } : { code: 1 },
						})),
					},
				],
			},
		],
	};
}

/** `OTEL_EXPORTER_OTLP_HEADERS`: `k=v,k2=v2`; pares sem `=` ou sem chave são ignorados. */
export function lerHeaders(v: string | undefined): Record<string, string> {
	const r: Record<string, string> = {};
	for (const par of (v ?? "").split(",")) {
		const i = par.indexOf("=");
		const k = i > 0 ? par.slice(0, i).trim() : "";
		if (k) r[k] = par.slice(i + 1).trim();
	}
	return r;
}

export interface OpcoesExportador {
	arquivo?: string;
	endpoint?: string;
	headers?: Record<string, string>;
	recurso: Record<string, string>;
	fetch?: typeof fetch;
	lote?: number;
	fila?: number;
	maxBytes?: number;
	maxPayloadBytes?: number;
	redatores?: readonly RedatorTelemetria[];
	aoFalhar?: (msg: string) => void;
	filtro?: (s: Span) => Span;
}

export function criarExportador(o: OpcoesExportador) {
	const lote = Math.max(1, o.lote ?? 100);
	const limite = o.fila ?? 1000;
	const maxBytes = o.maxBytes ?? 5 * 1024 * 1024;
	const maxPayloadBytes = Math.max(1024, o.maxPayloadBytes ?? MAX_OTLP_PAYLOAD_BYTES);
	const redatores: RedatorTelemetria[] = [...(o.redatores ?? [])];
	const dito = new Set<string>();
	let fila: Span[] = [];
	let preparado = false;

	const falhar = (msg: string) => {
		if (dito.has(msg)) return;
		dito.add(msg);
		try {
			o.aoFalhar?.(msg);
		} catch {
			// Ignora falhas no callback de diagnóstico.
		}
	};

	const endpointTrimmed = o.endpoint?.trim();
	let url: string | undefined;
	if (endpointTrimmed) {
		try {
			const u = new URL(endpointTrimmed);
			if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(u.protocol);
			if (u.username || u.password) throw new Error("credentials-in-url");
			url = `${endpointTrimmed.replace(/\/+$/, "")}/v1/traces`;
		} catch {
			falhar("endpoint OTLP inválido (só http: e https:, sem credenciais na URL)");
		}
	}

	const gravar = (linha: string) => {
		const a = o.arquivo;
		if (!a) return;
		try {
			if (!preparado) {
				mkdirSync(dirname(a), { recursive: true });
				preparado = true;
			}
			rotacionar(a, maxBytes);
			appendFileSync(a, `${linha}\n`, { mode: 0o600 });
		} catch (e) {
			falhar(`falha ao gravar ${a}: ${e instanceof Error ? e.message : String(e)}`);
		}
	};

	const enviar = async (corpo: string) => {
		if (!url) return;
		const payloadBytes = Buffer.byteLength(corpo, "utf-8");
		if (payloadBytes > maxPayloadBytes) {
			falhar(`OTLP ${url}: payload excedeu teto de ${maxPayloadBytes} bytes (${payloadBytes} bytes descartados)`);
			return;
		}
		try {
			const f = o.fetch ?? globalThis.fetch;
			const r = await f(url, {
				method: "POST",
				headers: { ...o.headers, "content-type": "application/json" },
				body: corpo,
				redirect: "error",
				signal: AbortSignal.timeout(5000),
			});
			if (!r.ok) falhar(`OTLP ${url}: HTTP ${r.status}`);
		} catch (e) {
			falhar(`OTLP ${url}: ${e instanceof Error ? e.message : String(e)}`);
		}
	};

	return {
		registrarRedator(r: RedatorTelemetria): void {
			redatores.push(r);
		},
		enfileirar(s: Span): void {
			fila.push(s);
			if (fila.length > limite) fila = fila.slice(fila.length - limite);
		},
		async descarregar(): Promise<void> {
			const pegos = fila; // troca síncrona: chamadas concorrentes veem a fila vazia
			fila = [];
			try {
				const recursoRedigido: Record<string, string> = {};
				for (const [k, v] of Object.entries(o.recurso)) {
					recursoRedigido[k] = redigirTextoTelemetria(v, redatores);
				}
				for (let i = 0; i < pegos.length; i += lote) {
					const parte = pegos.slice(i, i + lote);
					gravar(JSON.stringify(paraOtlp(parte, o.recurso)));
					if (url) {
						const filtrados = o.filtro
							? parte.map((s) => {
									try {
										return o.filtro!(s);
									} catch {
										return s;
									}
								})
							: parte;
						const redigidos = filtrados.map((s) => redigirSpan(s, redatores));
						await enviar(JSON.stringify(paraOtlp(redigidos, recursoRedigido)));
					}
				}
			} catch (e) {
				falhar(`exportação: ${e instanceof Error ? e.message : String(e)}`);
			}
		},
	};
}
