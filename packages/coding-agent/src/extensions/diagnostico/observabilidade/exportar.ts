/** Exportação OTLP JSON: TracesData em JSON Lines (arquivo com rotação) e POST OTLP/HTTP para traces, metrics e logs. */

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
	type OtlpLogRecord,
	type OtlpMetricInput,
	type OtlpSpanInput,
	parseOtelHeaders,
	toOtlpLogs,
	toOtlpMetrics,
	toOtlpTraces,
} from "@nycode/ai";
import { rotacionar } from "../registro.ts";
import type { Span } from "./trilha.ts";

const SCOPE = { name: "nycode.diagnostico" } as const;

function toSpanInput(s: Span): OtlpSpanInput {
	return {
		traceId: s.traceId,
		spanId: s.spanId,
		parentSpanId: s.parentId,
		name: s.nome,
		kind: s.nome.startsWith("chat ") ? 3 : 1,
		startTimeMs: s.inicio,
		endTimeMs: s.tipo === "evento" ? s.inicio : (s.fim ?? s.inicio),
		attributes: s.attrs,
		status: s.erro !== undefined ? { code: 2, message: s.erro } : { code: 1 },
	};
}

/** TracesData do OTLP/JSON; evento tem fim = início; kind 3 (CLIENT) para `chat …`, senão 1 (INTERNAL). */
export function paraOtlp(spans: Span[], recurso: Record<string, string>): object {
	return toOtlpTraces(spans.map(toSpanInput), recurso, SCOPE);
}

/** `OTEL_EXPORTER_OTLP_HEADERS`: `k=v,k2=v2`; pares sem `=` ou sem chave são ignorados. */
export function lerHeaders(v: string | undefined): Record<string, string> {
	return parseOtelHeaders(v);
}

export interface OpcoesExportador {
	arquivo?: string;
	endpoint?: string;
	endpoints?: {
		traces?: string;
		metrics?: string;
		logs?: string;
	};
	headers?: Record<string, string>;
	signalHeaders?: {
		traces?: Record<string, string>;
		metrics?: Record<string, string>;
		logs?: Record<string, string>;
	};
	headersProvider?: () => Promise<Record<string, string>>;
	recurso: Record<string, string>;
	fetch?: typeof fetch;
	lote?: number;
	fila?: number;
	maxBytes?: number;
	aoFalhar?: (msg: string) => void;
	filtro?: (s: Span) => Span;
	coletarMetricas?: () => OtlpMetricInput[];
}

function validarEndpoint(raw: string | undefined, falhar: (msg: string) => void): string | undefined {
	if (!raw) return undefined;
	try {
		const u = new URL(raw);
		if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(u.protocol);
		return raw;
	} catch {
		falhar("endpoint OTLP inválido (só http: e https:)");
		return undefined;
	}
}

export function criarExportador(o: OpcoesExportador) {
	const lote = Math.max(1, o.lote ?? 100);
	const limite = o.fila ?? 1000;
	const maxBytes = o.maxBytes ?? 5 * 1024 * 1024;
	const dito = new Set<string>();
	let fila: Span[] = [];
	let filaLogs: OtlpLogRecord[] = [];
	let preparado = false;

	const falhar = (msg: string) => {
		if (dito.has(msg)) return;
		dito.add(msg);
		try {
			o.aoFalhar?.(msg);
		} catch {}
	};

	const legacyBase = o.endpoint ? validarEndpoint(o.endpoint, falhar) : undefined;
	const tracesUrl = o.endpoints
		? validarEndpoint(o.endpoints.traces, falhar)
		: legacyBase
			? `${legacyBase.replace(/\/+$/, "")}/v1/traces`
			: undefined;
	const metricsUrl = o.endpoints ? validarEndpoint(o.endpoints.metrics, falhar) : undefined;
	const logsUrl = o.endpoints ? validarEndpoint(o.endpoints.logs, falhar) : undefined;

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

	const enviar = async (targetUrl: string, corpo: string, extraHeaders: Record<string, string>) => {
		try {
			const f = o.fetch ?? globalThis.fetch;
			const r = await f(targetUrl, {
				method: "POST",
				headers: { ...o.headers, ...extraHeaders, "content-type": "application/json" },
				body: corpo,
				signal: AbortSignal.timeout(5000),
			});
			if (!r.ok) falhar(`OTLP ${targetUrl}: HTTP ${r.status}`);
		} catch (e) {
			falhar(`OTLP ${targetUrl}: ${e instanceof Error ? e.message : String(e)}`);
		}
	};

	return {
		enfileirar(s: Span): void {
			fila.push(s);
			if (fila.length > limite) fila = fila.slice(fila.length - limite);
		},
		enfileirarLog(record: OtlpLogRecord): void {
			filaLogs.push(record);
			if (filaLogs.length > limite) filaLogs = filaLogs.slice(filaLogs.length - limite);
		},
		async descarregar(): Promise<void> {
			const pegos = fila; // troca síncrona: chamadas concorrentes veem a fila vazia
			fila = [];
			const logsPegos = filaLogs;
			filaLogs = [];
			const metricasPegas = metricsUrl && o.coletarMetricas ? o.coletarMetricas() : [];

			const needsNetwork =
				(tracesUrl !== undefined && pegos.length > 0) ||
				(metricsUrl !== undefined && metricasPegas.length > 0) ||
				(logsUrl !== undefined && logsPegos.length > 0);

			let dynamicHeaders: Record<string, string> = {};
			if (needsNetwork && o.headersProvider) {
				try {
					dynamicHeaders = await o.headersProvider();
				} catch {}
			}

			try {
				for (let i = 0; i < pegos.length; i += lote) {
					const parte = pegos.slice(i, i + lote);
					gravar(JSON.stringify(paraOtlp(parte, o.recurso)));
					if (tracesUrl) {
						const rede = o.filtro
							? parte.map((s) => {
									try {
										return o.filtro!(s);
									} catch {
										return s;
									}
								})
							: parte;
						await enviar(tracesUrl, JSON.stringify(paraOtlp(rede, o.recurso)), {
							...o.signalHeaders?.traces,
							...dynamicHeaders,
						});
					}
				}
				if (metricsUrl && metricasPegas.length > 0) {
					await enviar(metricsUrl, JSON.stringify(toOtlpMetrics(metricasPegas, o.recurso, SCOPE)), {
						...o.signalHeaders?.metrics,
						...dynamicHeaders,
					});
				}
				if (logsUrl && logsPegos.length > 0) {
					for (let i = 0; i < logsPegos.length; i += lote) {
						const parteLogs = logsPegos.slice(i, i + lote);
						await enviar(logsUrl, JSON.stringify(toOtlpLogs(parteLogs, o.recurso, SCOPE)), {
							...o.signalHeaders?.logs,
							...dynamicHeaders,
						});
					}
				}
			} catch (e) {
				falhar(`exportação: ${e instanceof Error ? e.message : String(e)}`);
			}
		},
	};
}
