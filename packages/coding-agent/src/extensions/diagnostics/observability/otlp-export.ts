/**
 * OTLP export: TracesData as JSON Lines (a rotated file) and OTLP/HTTP POSTs of traces, metrics and logs, in
 * http/protobuf (the default) or http/json, with optional gzip and retries of transient failures (OTLP Exporter spec).
 */

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import {
	encodeOtlpLogs,
	encodeOtlpMetrics,
	encodeOtlpTraces,
	type OtlpLogRecord,
	type OtlpMetricInput,
	type OtlpSpanInput,
	type OtlpTracesData,
	parseOtelHeaders,
	type SpanAttributes,
	toOtlpLogs,
	toOtlpMetrics,
	toOtlpTraces,
} from "@nycode/ai";
import { rotacionar } from "../issue-log.ts";
import { ERROR_CATEGORY_ATTR } from "./error-category.ts";
import type { Attrs, Span } from "./span-trail.ts";

const SCOPE = { name: "nycode.diagnostico" } as const;

export type OtlpSignal = "traces" | "metrics" | "logs";
export type OtlpProtocol = "http/protobuf" | "http/json";
export type OtlpCompression = "gzip" | "none";

/** Largest OTLP HTTP request body (4 MiB), measured before compression. */
export const MAX_OTLP_PAYLOAD_BYTES = 4 * 1024 * 1024;

/** Default budget of one export, retries included (`OTEL_EXPORTER_OTLP_TIMEOUT`, 10 s). */
const TIMEOUT_PADRAO_MS = 10_000;
const MAX_TENTATIVAS = 5;
/** Statuses OTLP/HTTP says to retry; any other fails for good. */
const STATUS_REPETIVEIS: ReadonlySet<number> = new Set([408, 429, 502, 503, 504]);
/** An HTTP field name (RFC 9110 token): only such a name is safe to repeat in a failure message. */
const NOME_HEADER = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Padrão: 72 MiB no total (arquivo atual + .1 + .2), ≥ 24 h ao volume medido sem Status quieto. */
const TETO_TRILHA_PADRAO_TOTAL_BYTES = 72 * 1024 * 1024;
const ARQUIVOS_TRILHA = 3;

const gzipAsync = promisify(gzip);

/** `NYCODE_DIAG_TRACES_MAX_MB` é o teto total em MiB; o valor devolvido é o teto por arquivo da rotação. Inválido = padrão. */
export function lerTetoTrilhaBytes(env: Record<string, string | undefined>): number {
	const bruto = env.NYCODE_DIAG_TRACES_MAX_MB?.trim();
	const mb = bruto !== undefined && /^\d+(?:\.\d+)?$/.test(bruto) ? Number(bruto) : Number.NaN;
	const total = Number.isFinite(mb) && mb > 0 ? mb * 1024 * 1024 : TETO_TRILHA_PADRAO_TOTAL_BYTES;
	return Math.max(1024, Math.ceil(total / ARQUIVOS_TRILHA));
}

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

/** Redacts the body, the event name and the text attributes of an exported log record. */
function redigirLog(r: OtlpLogRecord, extras: readonly RedatorTelemetria[]): OtlpLogRecord {
	const base = {
		...r,
		body: redigirTextoTelemetria(r.body, extras),
		...(r.eventName !== undefined ? { eventName: redigirTextoTelemetria(r.eventName, extras) } : {}),
	};
	if (!r.attributes) return base;
	const attributes: SpanAttributes = {};
	for (const [k, v] of Object.entries(r.attributes)) {
		if (v === undefined) continue;
		attributes[k] = typeof v === "string" ? redigirTextoTelemetria(v, extras) : v;
	}
	return { ...base, attributes };
}

function toSpanInput(s: Span): OtlpSpanInput {
	// Recording errors (semconv): a failed span carries `error.type`, here the error category or `_OTHER`.
	const categoria = s.attrs[ERROR_CATEGORY_ATTR];
	return {
		traceId: s.traceId,
		spanId: s.spanId,
		...(s.parentId !== undefined ? { parentSpanId: s.parentId } : {}),
		name: s.nome,
		kind: s.nome.startsWith("chat ") ? 3 : 1,
		startTimeMs: s.inicio,
		endTimeMs: s.tipo === "evento" ? s.inicio : (s.fim ?? s.inicio),
		attributes:
			s.erro !== undefined
				? { ...s.attrs, "error.type": categoria === undefined ? "_OTHER" : String(categoria) }
				: s.attrs,
		status: s.erro !== undefined ? { code: 2, message: s.erro } : { code: 1 },
	};
}

/** TracesData do OTLP/JSON; evento tem fim = início; kind 3 (CLIENT) para `chat …`, senão 1 (INTERNAL). */
export function paraOtlp(spans: Span[], recurso: Record<string, string>): OtlpTracesData {
	return toOtlpTraces(spans.map(toSpanInput), recurso, SCOPE);
}

/** `OTEL_EXPORTER_OTLP_HEADERS`: `k=v,k2=v2`; pares sem `=` ou sem chave são ignorados. */
export function lerHeaders(v: string | undefined): Record<string, string> {
	return parseOtelHeaders(v);
}

/** `Retry-After` in ms: whole seconds or an HTTP date (a past date = 0); any other value = undefined. */
export function lerRetryAfter(valor: string | null, agoraMs: number): number | undefined {
	const v = valor?.trim();
	if (!v) return undefined;
	if (/^\d+$/.test(v)) return Number(v) * 1000;
	// Every HTTP date (RFC 9110) starts with the weekday; without this check V8's `Date.parse` takes "-3" or "12" as dates.
	if (!/^[A-Za-z]{3}/.test(v)) return undefined;
	const data = Date.parse(v);
	return Number.isNaN(data) ? undefined : Math.max(0, data - agoraMs);
}

/** Waits `ms` without holding the process open; returns early when `sinal` aborts. */
function dormirPadrao(ms: number, sinal: AbortSignal): Promise<void> {
	return new Promise((resolve) => {
		const fim = () => {
			clearTimeout(timer);
			sinal.removeEventListener("abort", fim);
			resolve();
		};
		const timer = setTimeout(fim, ms);
		timer.unref();
		sinal.addEventListener("abort", fim, { once: true });
		if (sinal.aborted) fim();
	});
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
	maxPayloadBytes?: number;
	redatores?: readonly RedatorTelemetria[];
	aoFalhar?: (msg: string) => void;
	filtro?: (s: Span) => Span;
	coletarMetricas?: () => OtlpMetricInput[];
	/** Protocol per signal; absent = http/protobuf. */
	protocolos?: Readonly<Partial<Record<OtlpSignal, OtlpProtocol | undefined>>>;
	/** Budget of each export per signal, retries included; absent = 10000 ms. */
	timeoutsMs?: Readonly<Partial<Record<OtlpSignal, number>>>;
	compressao?: Readonly<Partial<Record<OtlpSignal, OtlpCompression>>>;
	/** Nycode's version, for the User-Agent. */
	versao?: string;
	/** Temporality of the exported metrics; must be that of the buffer `coletarMetricas` reads. Default delta. */
	temporalidade?: "delta" | "cumulative";
	/** Period of the metrics export; without it metrics only go out in `encerrar` and `descarregar({ metricas })`. */
	intervaloMetricasMs?: number;
	agora?: () => number;
	/** Source of the backoff jitter, in [0, 1). */
	aleatorio?: () => number;
	dormir?: (ms: number, sinal: AbortSignal) => Promise<void>;
}

function validarEndpoint(raw: string | undefined, falhar: (msg: string) => void): string | undefined {
	const trimmed = raw?.trim();
	if (!trimmed) return undefined;
	try {
		const u = new URL(trimmed);
		if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(u.protocol);
		if (u.username || u.password) throw new Error("credentials-in-url");
		return trimmed;
	} catch {
		falhar("endpoint OTLP inválido (só http: e https:, sem credenciais na URL)");
		return undefined;
	}
}

const mensagemDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function criarExportador(o: OpcoesExportador) {
	const lote = Math.max(1, o.lote ?? 100);
	const limite = o.fila ?? 1000;
	const maxBytes = o.maxBytes ?? lerTetoTrilhaBytes({});
	const maxPayloadBytes = Math.max(1024, o.maxPayloadBytes ?? MAX_OTLP_PAYLOAD_BYTES);
	const redatores: RedatorTelemetria[] = [...(o.redatores ?? [])];
	const agora = o.agora ?? Date.now;
	const aleatorio = o.aleatorio ?? Math.random;
	const dormir = o.dormir ?? dormirPadrao;
	const f = o.fetch ?? globalThis.fetch;
	const userAgent = `Nycode-OTLP-Exporter-JavaScript/${o.versao ?? "unknown"}`;
	const dito = new Set<string>();
	let fila: Span[] = [];
	let filaLogs: OtlpLogRecord[] = [];
	let preparado = false;
	/** Aborts the sends and retry waits in flight when the signal given to `encerrar` fires. */
	const encerramento = new AbortController();
	const emVoo = new Set<Promise<void>>();
	let encerrando: Promise<void> | undefined;
	/** Set by `encerrar` after its last flush: no export after shutdown (OTel SDK spec), so later flushes do nothing. */
	let fechado = false;

	const falhar = (msg: string) => {
		if (dito.has(msg)) return;
		if (dito.size >= 500) dito.clear();
		dito.add(msg);
		try {
			o.aoFalhar?.(msg);
		} catch {
			// Ignora falhas no callback de diagnóstico.
		}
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
				mkdirSync(dirname(a), { recursive: true, mode: 0o700 });
				preparado = true;
			}
			rotacionar(a, maxBytes);
			appendFileSync(a, `${linha}\n`, { mode: 0o600 });
		} catch (e) {
			falhar(`falha ao gravar ${a}: ${mensagemDe(e)}`);
		}
	};

	/** POSTs one batch: serializes it in the signal's protocol and retries transient failures within the budget. */
	const enviar = async (
		sinal: OtlpSignal,
		url: string,
		json: unknown,
		protobuf: () => Uint8Array<ArrayBuffer>,
		extraHeaders: Record<string, string>,
	) => {
		// Messages name the signal and the origin only: the path or the query string may carry a credential.
		const destino = `${sinal} ${new URL(url).origin}`;
		const emJson = o.protocolos?.[sinal] === "http/json";
		let dados: Uint8Array<ArrayBuffer>;
		try {
			dados = emJson ? Buffer.from(JSON.stringify(json), "utf8") : protobuf();
		} catch (e) {
			falhar(`OTLP ${destino}: lote não serializável (${mensagemDe(e)})`);
			return;
		}
		if (dados.byteLength > maxPayloadBytes) {
			falhar(
				`OTLP ${destino}: payload excedeu teto de ${maxPayloadBytes} bytes (${dados.byteLength} bytes descartados)`,
			);
			return;
		}
		const gzipado = o.compressao?.[sinal] === "gzip";
		const corpo = gzipado ? await gzipAsync(dados) : dados;
		// A user header may replace the User-Agent; the body type is always the protocol's. An invalid header stays out of
		// the request, and its failure never quotes the value: the `Headers` error does, and the value may be a credential.
		const headers = new Headers({ "user-agent": userAgent });
		for (const [k, v] of Object.entries({ ...o.headers, ...extraHeaders })) {
			try {
				headers.set(k, v);
			} catch {
				falhar(`OTLP ${destino}: header ${NOME_HEADER.test(k) ? `"${k}"` : "com nome"} inválido, enviado sem ele`);
			}
		}
		headers.set("content-type", emJson ? "application/json" : "application/x-protobuf");
		if (gzipado) headers.set("content-encoding", "gzip");
		const orcamento = o.timeoutsMs?.[sinal] ?? TIMEOUT_PADRAO_MS;
		const inicio = agora();
		for (let tentativa = 1; ; tentativa++) {
			const restante = orcamento - (agora() - inicio);
			if (encerramento.signal.aborted || restante <= 0) {
				falhar(`OTLP ${destino}: envio interrompido (${encerramento.signal.aborted ? "encerramento" : "timeout"})`);
				return;
			}
			let motivo: string;
			let espera: number | undefined;
			// One controller per attempt, tied to the shutdown signal and to the remaining budget; both let go when the attempt
			// ends, so no attempt stays attached to the exporter's long-lived signal.
			const tentativaAtual = new AbortController();
			const abortar = () => tentativaAtual.abort(encerramento.signal.reason);
			encerramento.signal.addEventListener("abort", abortar, { once: true });
			const prazo = setTimeout(() => tentativaAtual.abort(new Error(`sem resposta em ${orcamento} ms`)), restante);
			prazo.unref();
			try {
				const r = await f(url, {
					method: "POST",
					headers,
					body: corpo,
					redirect: "error",
					signal: tentativaAtual.signal,
				});
				try {
					await r.body?.cancel();
				} catch {
					// The response body is not needed; cancelling it only frees the connection.
				}
				if (r.ok) return;
				motivo = `HTTP ${r.status}`;
				if (!STATUS_REPETIVEIS.has(r.status)) {
					falhar(`OTLP ${destino}: ${motivo}`);
					return;
				}
				espera = lerRetryAfter(r.headers.get("retry-after"), agora());
			} catch (e) {
				if (encerramento.signal.aborted) {
					falhar(`OTLP ${destino}: envio interrompido (encerramento)`);
					return;
				}
				motivo = mensagemDe(e);
			} finally {
				clearTimeout(prazo);
				encerramento.signal.removeEventListener("abort", abortar);
			}
			const backoff = Math.min(5000, 1000 * 1.5 ** (tentativa - 1)) * (0.5 + 0.5 * aleatorio());
			const ms = espera ?? backoff;
			if (tentativa >= MAX_TENTATIVAS || ms >= orcamento - (agora() - inicio)) {
				falhar(`OTLP ${destino}: ${motivo} (${tentativa} ${tentativa === 1 ? "tentativa" : "tentativas"})`);
				return;
			}
			await dormir(ms, encerramento.signal);
		}
	};

	const descarregarAgora = async (op?: { metricas?: boolean }): Promise<void> => {
		// Invariant: queues and metrics are taken before the first `await`, so concurrent flushes never repeat anything; the
		// local trail is written before it too, so a process that exits at the shutdown cap still has every batch on disk.
		const pegos = fila;
		fila = [];
		const logsPegos = filaLogs;
		filaLogs = [];
		const metricasPegas = op?.metricas && metricsUrl && o.coletarMetricas ? o.coletarMetricas() : [];
		const partes: Span[][] = [];
		for (let i = 0; i < pegos.length; i += lote) partes.push(pegos.slice(i, i + lote));
		try {
			for (const parte of partes) gravar(JSON.stringify(paraOtlp(parte, o.recurso)));
		} catch (e) {
			falhar(`exportação: ${mensagemDe(e)}`);
		}

		const needsNetwork =
			(tracesUrl !== undefined && pegos.length > 0) ||
			(metricsUrl !== undefined && metricasPegas.length > 0) ||
			(logsUrl !== undefined && logsPegos.length > 0);
		if (!needsNetwork) return;

		let dynamicHeaders: Record<string, string> = {};
		if (o.headersProvider) {
			try {
				dynamicHeaders = await o.headersProvider();
			} catch {}
		}
		const recursoRedigido: Record<string, string> = {};
		for (const [k, v] of Object.entries(o.recurso)) recursoRedigido[k] = redigirTextoTelemetria(v, redatores);

		const traces = async () => {
			if (!tracesUrl) return;
			const filtro = o.filtro;
			for (const parte of partes) {
				const rede = filtro
					? parte.map((s) => {
							try {
								return filtro(s);
							} catch {
								return s;
							}
						})
					: parte;
				const dados = paraOtlp(
					rede.map((sp) => redigirSpan(sp, redatores)),
					recursoRedigido,
				);
				await enviar("traces", tracesUrl, dados, () => encodeOtlpTraces(dados), {
					...o.signalHeaders?.traces,
					...dynamicHeaders,
				});
			}
		};
		const metricas = async () => {
			if (!metricsUrl || metricasPegas.length === 0) return;
			const dados = toOtlpMetrics(metricasPegas, recursoRedigido, SCOPE, {
				temporality: o.temporalidade ?? "delta",
			});
			await enviar("metrics", metricsUrl, dados, () => encodeOtlpMetrics(dados), {
				...o.signalHeaders?.metrics,
				...dynamicHeaders,
			});
		};
		const logs = async () => {
			if (!logsUrl) return;
			for (let i = 0; i < logsPegos.length; i += lote) {
				const parteLogs = logsPegos.slice(i, i + lote).map((r) => redigirLog(r, redatores));
				const dados = toOtlpLogs(parteLogs, recursoRedigido, SCOPE);
				await enviar("logs", logsUrl, dados, () => encodeOtlpLogs(dados), {
					...o.signalHeaders?.logs,
					...dynamicHeaders,
				});
			}
		};
		// The signals go out in parallel, as the SDK's separate exporters do: a slow or retrying collector path for one signal
		// never spends the shutdown budget of the others.
		for (const r of await Promise.allSettled([traces(), metricas(), logs()]))
			if (r.status === "rejected") falhar(`exportação: ${mensagemDe(r.reason)}`);
	};

	/** A flush registered in `emVoo`, so `encerrar` can wait for it; after `encerrar`, nothing. */
	const descarregar = (op?: { metricas?: boolean }): Promise<void> => {
		if (fechado) return Promise.resolve();
		const p: Promise<void> = descarregarAgora(op).finally(() => emVoo.delete(p));
		emVoo.add(p);
		return p;
	};

	// Like the SDK's periodic reader, never two metric exports at once: a tick that finds the previous one still in flight
	// is skipped (a cumulative point carries the totals, a delta one waits for the next collection).
	let periodicoEmVoo = false;
	const periodico =
		metricsUrl !== undefined && o.intervaloMetricasMs !== undefined
			? setInterval(() => {
					if (periodicoEmVoo) return;
					periodicoEmVoo = true;
					void descarregar({ metricas: true }).finally(() => {
						periodicoEmVoo = false;
					});
				}, o.intervaloMetricasMs)
			: undefined;
	periodico?.unref();

	return {
		/** A valid traces endpoint exists: only then is trace context worth sending to remote servers. */
		exportaTraces: tracesUrl !== undefined,
		registrarRedator(r: RedatorTelemetria): void {
			redatores.push(r);
		},
		enfileirar(s: Span): void {
			fila.push(s);
			if (fila.length > limite) fila = fila.slice(fila.length - limite);
		},
		enfileirarLog(record: OtlpLogRecord): void {
			filaLogs.push(record);
			if (filaLogs.length > limite) filaLogs = filaLogs.slice(filaLogs.length - limite);
		},
		/** Spans and logs in the queues; metrics only with `{ metricas: true }` (the periodic export and shutdown). */
		descarregar,
		/**
		 * Last flush, metrics included, then a wait for everything in flight; when `sinal` fires, sends and retry waits are
		 * aborted. Idempotent: a second call returns the same promise. A flush asked for afterwards sends nothing.
		 */
		encerrar(sinal: AbortSignal): Promise<void> {
			encerrando ??= (async () => {
				if (periodico !== undefined) clearInterval(periodico);
				const abortar = () => encerramento.abort();
				sinal.addEventListener("abort", abortar, { once: true });
				if (sinal.aborted) abortar();
				void descarregar({ metricas: true });
				fechado = true;
				await Promise.allSettled([...emVoo]);
				sinal.removeEventListener("abort", abortar);
			})();
			return encerrando;
		},
	};
}
