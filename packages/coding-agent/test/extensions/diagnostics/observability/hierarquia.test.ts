// Hierarquia de trace pai→filho→neto (U4, G2): o pai publica o traceparent do span da tool por toolCallId no slot
// `toolTraceparent`, o subagente passa TRACEPARENT no env do filho e o filho republica o seu.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "vitest";
import type { ExtensionAPI } from "../../../../src/core/extensions/types.ts";
import * as __d_index from "../../../../src/extensions/diagnostics/index.ts";
import {
	remoteTraceparent,
	toolTraceparent,
	traceparentEnv,
} from "../../../../src/extensions/_shared/trace/trace-seams.ts";

const m = __d_index;

type OtlpSpan = {
	traceId: string;
	spanId: string;
	parentSpanId?: string;
	name: string;
};
type OtlpBatch = {
	resourceSpans: Array<{
		scopeSpans: Array<{ spans: OtlpSpan[] }>;
	}>;
};
type Handler = (...a: unknown[]) => unknown;
type Lookup = (toolCallId: string) => string | undefined;

function cria(env: Record<string, string>) {
	const d = mkdtempSync(join(tmpdir(), "diag-hier-"));
	const handlers = new Map<string, Handler>();
	const nycode = {
		on: (n: string, h: Handler) => handlers.set(n, h),
		registerCommand() {},
		registerShortcut() {},
	};
	m.montar(nycode as unknown as ExtensionAPI, {
		env,
		dir: join(d, "diag"),
		console: { warn() {}, error() {} },
		processo: { on() {}, off() {} },
		crashes: join(d, "crashes.json"),
		colunas: () => 100,
		exec: async () => ({ code: 0, stdout: "", stderr: "" }),
	});
	const h = (n: string, ...a: unknown[]) => {
		const fn = handlers.get(n);
		assert.ok(fn, `missing handler ${n}`);
		return fn(...a);
	};
	const ctx = {
		hasUI: false,
		ui: { notify() {}, setStatus() {}, setWidget() {} },
		sessionManager: { getSessionId: () => "sess-1" },
	};
	return {
		env,
		h,
		start: () => h("session_start", {}, ctx),
		fim: () => h("session_shutdown", {}),
		traces: (): OtlpSpan[] =>
			existsSync(join(d, "diag", "traces.jsonl"))
				? readFileSync(join(d, "diag", "traces.jsonl"), "utf8")
						.trim()
						.split("\n")
						.flatMap((l) =>
							(JSON.parse(l) as OtlpBatch).resourceSpans.flatMap((r) => r.scopeSpans.flatMap((s) => s.spans)),
						)
				: [],
	};
}

const lookup = (): Lookup => {
	const fn = toolTraceparent.get();
	assert.ok(fn, "esperava lookup publicado");
	return fn;
};

test("span raiz do filho tem parentSpanId = span execute_tool subagent do pai; o filho republica o seu", async () => {
	const pai = cria({});
	pai.start();
	pai.h("agent_start", {});
	pai.h("tool_execution_start", { toolCallId: "t1", toolName: "subagent" });

	// O pai publica o traceparent do span da tool em curso, não o da raiz.
	const tpPai = lookup()("t1");
	assert.ok(tpPai, "lookup devolve traceparent para a tool em curso");
	const mtp = /^00-([0-9a-f]{32})-([0-9a-f]{16})-01$/.exec(tpPai);
	assert.ok(mtp, `formato W3C: ${tpPai}`);
	const spanToolPai = mtp[1] !== undefined ? mtp[2] : undefined;
	assert.ok(spanToolPai);
	assert.notEqual(spanToolPai, pai.env.TRACEPARENT?.split("-")[2], "não pode ser o span raiz");

	// traceparentEnv lê o lookup publicado: env do filho leva o span da tool.
	assert.deepEqual(traceparentEnv("t1"), { TRACEPARENT: tpPai });
	assert.deepEqual(traceparentEnv("inexistente"), {});
	assert.deepEqual(traceparentEnv(undefined), {});

	// O filho monta com TRACEPARENT do pai e a raiz da sua invocação aninha sob o span da tool.
	const filho = cria({ NYCODE_SUBAGENT: "1", TRACEPARENT: tpPai });
	filho.start();
	filho.h("agent_start", {});
	filho.h("tool_execution_start", { toolCallId: "t2", toolName: "subagent" });

	// O filho republica o lookup com os próprios spans (neto aninha sob a tool do filho).
	const tpFilho = lookup()("t2");
	assert.ok(tpFilho, "filho publica o próprio lookup");
	const mtF = /^00-([0-9a-f]{32})-([0-9a-f]{16})-01$/.exec(tpFilho);
	assert.ok(mtF);
	assert.equal(mtF[1], mtp[1], "mesmo trace id na árvore");
	const spanToolFilho = mtF[2];
	assert.notEqual(spanToolFilho, spanToolPai);

	await filho.fim();
	pai.h("tool_execution_end", { toolCallId: "t1", toolName: "subagent", durationMs: 5 });
	pai.h("agent_end", {});
	await pai.fim();

	// Neto: um processo montado com o traceparent do filho aninha sob o span de tool do filho.
	const neto = cria({ NYCODE_SUBAGENT: "1", TRACEPARENT: tpFilho });
	neto.start();
	neto.h("agent_start", {});
	await neto.fim(); // o encerramento fecha a invocação em curso

	const raizFilho = filho.traces().find((s) => s.name === "invoke_agent nycode");
	assert.ok(raizFilho, "raiz da invocação exportada pelo filho");
	assert.equal(raizFilho.parentSpanId, spanToolPai);
	assert.equal(raizFilho.traceId, mtp[1]);
	const raizNeto = neto.traces().find((s) => s.name === "invoke_agent nycode");
	assert.ok(raizNeto, "raiz da invocação exportada pelo neto");
	assert.equal(raizNeto.parentSpanId, spanToolFilho);
});

test("A4: o traceparent para servidores remotos (MCP) só sai com exportação OTLP de traces", async () => {
	const local = cria({});
	local.start();
	local.h("agent_start", {});
	local.h("tool_execution_start", { toolCallId: "m1", toolName: "mcp__srv__look" });
	assert.ok(toolTraceparent.get()?.("m1"), "processos filhos recebem o traceparent mesmo sem coletor");
	assert.equal(remoteTraceparent.get()?.("m1"), undefined);
	await local.fim();

	// Porta sem coletor e orçamento curto: o envio do encerramento falha logo, sem segurar o teste.
	const exportando = cria({
		OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://127.0.0.1:9/v1/traces",
		OTEL_EXPORTER_OTLP_TIMEOUT: "50",
	});
	exportando.start();
	exportando.h("agent_start", {});
	exportando.h("tool_execution_start", { toolCallId: "m2", toolName: "mcp__srv__look" });
	const tp = remoteTraceparent.get()?.("m2");
	assert.match(tp ?? "", /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
	assert.equal(tp, toolTraceparent.get()?.("m2"));
	assert.equal(remoteTraceparent.get()?.("desconhecida"), undefined);
	await exportando.fim();
});
