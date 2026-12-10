import assert from "node:assert/strict";
import fc from "fast-check";
import { afterEach, beforeEach, test, vi } from "vitest";
import {
	criarGuardaLaco,
	criarTrilha,
	lerTraceparent,
} from "../../../../src/extensions/diagnostics/observability/span-trail.ts";

// The rendering reads TERM: pin it so the suite does not depend on the shell it runs in.
beforeEach(() => {
	vi.stubEnv("TERM", "xterm-256color");
});
afterEach(() => {
	vi.unstubAllEnvs();
});

const T = "a".repeat(32);
const S = "b".repeat(16);

function fake(extra: object = {}) {
	let t = 1000;
	let n = 0;
	const avanca = (ms: number) => {
		t += ms;
		return t;
	};
	const id = (b: number) => (++n).toString(16).padStart(b * 2, "0");
	return { avanca, trilha: criarTrilha({ agora: () => t, id, ...extra }) };
}

test("lerTraceparent aceita só o formato W3C", () => {
	assert.deepEqual(lerTraceparent(`00-${T}-${S}-01`), { traceId: T, spanId: S });
	for (const v of [
		undefined,
		"",
		`00-${T}-${S}`,
		`01-${T}-${S}-01`,
		`00-${"0".repeat(32)}-${S}-01`,
		`00-${T}-${"0".repeat(16)}-01`,
		`00-${T.toUpperCase()}-${S}-01`,
		`00-${T.slice(1)}-${S}-01`,
		`00-${T}-${S}-1`,
		`00-${T}-${S}-zz`,
		` 00-${T}-${S}-01`,
		`00-${T}-${S}-01\n`,
	])
		assert.equal(lerTraceparent(v), undefined, String(v));
});

test("ids aleatórios são hex minúsculo de 32 e 16 caracteres", () => {
	const t = criarTrilha();
	assert.equal(t.traceId, undefined); // nenhum trace antes da primeira invocação
	assert.match(t.abrirRaiz("r"), /^[0-9a-f]{16}$/);
	assert.match(t.traceId ?? "", /^[0-9a-f]{32}$/);
	assert.match(t.abrir("x"), /^[0-9a-f]{16}$/);
});

test("entrada válida: a raiz usa o traceId dela e é filha do span recebido", () => {
	const { trilha } = fake();
	trilha.definirEntrada(`00-${T}-${S}-01`);
	const raiz = trilha.abrirRaiz("invoke_agent nycode");
	assert.equal(trilha.traceId, T);
	assert.equal(trilha.traceparent(), `00-${T}-${raiz}-01`);
	assert.equal(trilha.fechar(raiz)?.parentId, S);
});

test("entrada inválida: a raiz abre um trace novo, sem pai", () => {
	const { trilha } = fake();
	trilha.definirEntrada("lixo");
	const raiz = trilha.abrirRaiz("invoke_agent nycode");
	assert.notEqual(trilha.traceId, T);
	assert.equal(trilha.fechar(raiz)?.parentId, undefined);
});

test("cada raiz abre o seu trace; sem raiz aberta, traceparent() não tem span", () => {
	const { trilha } = fake();
	const r1 = trilha.abrirRaiz("invoke_agent nycode");
	const t1 = trilha.traceId;
	trilha.fechar(r1);
	assert.equal(trilha.traceparent(), undefined);
	assert.equal(trilha.traceId, t1); // o último trace continua visível para o /diagnostico
	trilha.abrirRaiz("invoke_agent nycode");
	assert.notEqual(trilha.traceId, t1);
});

test("fora de invocação: sob a entrada honrada, senão um trace só do span", () => {
	const { trilha } = fake();
	const a = trilha.evento("a");
	const b = trilha.evento("b");
	assert.equal(a.parentId, undefined);
	assert.notEqual(a.traceId, b.traceId);
	trilha.definirEntrada(`00-${T}-${S}-01`);
	const c = trilha.evento("c");
	assert.equal(c.traceId, T);
	assert.equal(c.parentId, S);
});

test("pai explícito conhecido fica no trace dele; desconhecido é ignorado", () => {
	const { trilha } = fake();
	const r1 = trilha.abrirRaiz("invoke_agent nycode");
	const antigo = trilha.abrir("antigo");
	trilha.fechar(antigo);
	trilha.fechar(r1);
	const r2 = trilha.abrirRaiz("invoke_agent nycode");
	const tardio = trilha.evento("tardio", {}, undefined, antigo);
	assert.equal(tardio.parentId, antigo);
	assert.equal(tardio.traceId, trilha.traceIdDe(r1));
	const orfao = trilha.evento("órfão", {}, undefined, "f".repeat(16));
	assert.equal(orfao.parentId, r2);
	assert.equal(orfao.traceId, trilha.traceIdDe(r2));
});

test("fechar a raiz grava os contadores nela e os zera para a próxima", () => {
	const { trilha } = fake();
	trilha.contar("nycode.hook.status.quiet");
	trilha.contar("nycode.hook.status.quiet");
	const r1 = trilha.abrirRaiz("invoke_agent nycode");
	assert.equal(trilha.fechar(r1)?.attrs["nycode.hook.status.quiet.count"], 2);
	const r2 = trilha.abrirRaiz("invoke_agent nycode");
	assert.equal(trilha.fechar(r2)?.attrs["nycode.hook.status.quiet.count"], undefined);
});

test("abrir/fechar: pai padrão é a raiz, durMs usa o relógio injetado, attrs mesclam", () => {
	const { trilha, avanca } = fake();
	const raiz = trilha.abrirRaiz("invoke_agent nycode");
	const a = trilha.abrir("a", { x: 1 });
	avanca(25);
	const s = trilha.fechar(a, { y: "z" });
	assert.ok(s);
	assert.equal(s.parentId, raiz);
	assert.equal(s.durMs, 25);
	assert.equal((s.fim ?? 0) - s.inicio, 25);
	assert.deepEqual(s.attrs, { x: 1, y: "z" });
	assert.equal(s.tipo, "span");
	assert.equal(s.traceId, trilha.traceId);
	assert.equal(trilha.fechar(a), undefined); // já fechado
});

test("pai explícito e erro", () => {
	const { trilha } = fake();
	const p = trilha.abrir("p");
	const f = trilha.abrir("f", {}, p);
	assert.equal(trilha.fechar(f, {}, "boom")?.parentId, p);
	assert.equal(trilha.recentes()[0]?.erro, "boom");
});

test("fechar id desconhecido devolve undefined", () => {
	assert.equal(fake().trilha.fechar("nada"), undefined);
});

test("evento é instantâneo, filho da raiz, e chama aoFechar", () => {
	const vistos: string[] = [];
	const { trilha } = fake({ aoFechar: (s: { nome: string }) => vistos.push(s.nome) });
	const raiz = trilha.abrirRaiz("invoke_agent nycode");
	const e = trilha.evento("ev", { k: true }, "ruim");
	assert.equal(e.tipo, "evento");
	assert.equal(e.durMs, 0);
	assert.equal(e.fim, e.inicio);
	assert.equal(e.parentId, raiz);
	assert.equal(e.erro, "ruim");
	const a = trilha.abrir("sp");
	trilha.fechar(a);
	assert.deepEqual(vistos, ["ev", "sp"]);
});

test("aoFechar que lança não propaga", () => {
	const { trilha } = fake({
		aoFechar: () => {
			throw new Error("x");
		},
	});
	assert.doesNotThrow(() => trilha.evento("e"));
	assert.doesNotThrow(() => trilha.fechar(trilha.abrir("a")));
});

test("anel descarta os mais antigos; mais novo por último", () => {
	const { trilha } = fake({ max: 3 });
	for (let i = 0; i < 5; i++) trilha.evento(`e${i}`);
	assert.deepEqual(
		trilha.recentes().map((s) => s.nome),
		["e2", "e3", "e4"],
	);
});

test("máximo padrão do anel é 500", () => {
	const { trilha } = fake();
	for (let i = 0; i < 520; i++) trilha.evento(`e${i}`);
	const r = trilha.recentes();
	assert.equal(r.length, 500);
	assert.equal(r[0]?.nome, "e20");
});

test("spans abertos limitados a 1000: o mais antigo é descartado, nunca a raiz em curso", () => {
	const { trilha } = fake();
	const raiz = trilha.abrirRaiz("invoke_agent nycode");
	const primeiro = trilha.abrir("p");
	for (let i = 0; i < 1000; i++) trilha.abrir("x");
	assert.equal(trilha.fechar(primeiro), undefined);
	assert.ok(trilha.fechar(raiz));
});

test("traceparent(spanId) usa o span dado, no trace dele; span desconhecido não tem traceparent", () => {
	const { trilha } = fake();
	trilha.abrirRaiz("invoke_agent nycode");
	const a = trilha.abrir("a");
	assert.equal(trilha.traceparent(a), `00-${trilha.traceId}-${a}-01`);
	assert.equal(trilha.traceparent(S), undefined);
	assert.equal(trilha.traceIdDe(S), undefined);
});

test("resumo soma tokens, conta por nome e erros", () => {
	const { trilha } = fake();
	trilha.fechar(trilha.abrir("chat m", { "gen_ai.usage.input_tokens": 10, "gen_ai.usage.output_tokens": 3 }));
	trilha.fechar(
		trilha.abrir("chat m", { "gen_ai.usage.input_tokens": 5, "gen_ai.usage.output_tokens": "9" }),
		{},
		"e",
	);
	trilha.evento("ev");
	const r = trilha.resumo();
	assert.deepEqual(r, { spans: 3, erros: 1, tokensEntrada: 15, tokensSaida: 3, porNome: { "chat m": 2, ev: 1 } });
});

test("propriedade: lerTraceparent aceita W3C válido e nunca lança para entradas arbitrárias", () => {
	const hex32 = fc.stringMatching(/^[0-9a-f]{32}$/).filter((s) => !/^0+$/.test(s));
	const hex16 = fc.stringMatching(/^[0-9a-f]{16}$/).filter((s) => !/^0+$/.test(s));
	const hex2 = fc.stringMatching(/^[0-9a-f]{2}$/);
	fc.assert(
		fc.property(hex32, hex16, hex2, (traceId, spanId, flags) => {
			assert.deepEqual(lerTraceparent(`00-${traceId}-${spanId}-${flags}`), { traceId, spanId });
		}),
		{ numRuns: 100 },
	);
	fc.assert(
		fc.property(fc.string({ maxLength: 80 }), (raw) => {
			const res = lerTraceparent(raw);
			if (res !== undefined) {
				assert.match(res.traceId, /^[0-9a-f]{32}$/);
				assert.match(res.spanId, /^[0-9a-f]{16}$/);
			}
		}),
		{ numRuns: 100 },
	);
});

test("propriedade: guarda de laço é invariante à ordem das chaves e tolera objetos cíclicos", () => {
	fc.assert(
		fc.property(
			fc.dictionary(fc.stringMatching(/^[a-z]{1,6}$/), fc.oneof(fc.integer(), fc.string({ maxLength: 10 })), {
				minKeys: 1,
				maxKeys: 6,
			}),
			(obj) => {
				const reversed = Object.fromEntries(Object.entries(obj).reverse());
				const g = criarGuardaLaco(2);
				assert.equal(g.aoChamar("1", "read", obj), undefined);
				g.aoResultado("1", { ok: true });
				assert.equal(g.aoChamar("2", "read", reversed), undefined);
				g.aoResultado("2", { ok: true });
				assert.ok(g.aoChamar("3", "read", obj));
			},
		),
		{ numRuns: 50 },
	);
	const cyclic: Record<string, unknown> = { a: 1 };
	cyclic.self = cyclic;
	const g = criarGuardaLaco(2);
	assert.equal(g.aoChamar("c1", "bash", cyclic), undefined);
	g.aoResultado("c1", cyclic);
	assert.equal(g.aoChamar("c2", "bash", cyclic), undefined);
	g.aoResultado("c2", cyclic);
	assert.ok(g.aoChamar("c3", "bash", cyclic));
});
