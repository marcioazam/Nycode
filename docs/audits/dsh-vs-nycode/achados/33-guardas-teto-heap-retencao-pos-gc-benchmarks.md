# Achado 33: Guardas determinísticos de teto de heap V8 e retenção pós-GC em suíte offline

## O que o `dsh` faz

Em `benchmarks/support/built-worker.ts:30-102`, o `dsh` executa workers isolados de código JavaScript já compilado (`runBuiltBenchmarkWorker` + `assertBuiltBenchmarkRuntime`), removendo `NODE_OPTIONS`/`TSX_TSCONFIG_PATH` e injetando `--expose-gc`, `--max-old-space-size=<heapLimitMb>` e `--min/max-semi-space-size=<semiSpaceMb>` diretamente no subprocesso Node:

```ts
// benchmarks/support/built-worker.ts:40-50
const child = spawn(process.execPath, [
  ...options.exposeGc === true ? ['--expose-gc'] : [],
  ...options.heapLimitMb === undefined
    ? []
    : [`--max-old-space-size=${String(options.heapLimitMb)}`],
  ...options.semiSpaceMb === undefined
    ? []
    : [`--min-semi-space-size=${String(options.semiSpaceMb)}`, `--max-semi-space-size=${String(options.semiSpaceMb)}`],
  options.worker,
  ...options.args ?? [],
], { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'] })
```

Sobre esse executor, o `dsh` valida duas famílias de invariantes determinísticas de memória sem depender de relógio de parede frágil em CI:

1. **Teto duro de old-space (`128 MB`) em sessões longas**: `benchmarks/session-open/session-open.bench.ts:435-443,459-467,485-493` e `benchmarks/session-open/session-open.worker.ts:228-291` abrem, restauram e retomam um histórico sintético grande (`127.400` eventos) sob `CONSTRAINED_HEAP_MB = 128`, provando ausência de OOM e limitando `retainedHeapMb` pós-GC (`AGENT_RETAINED_HEAP_BUDGET_MB`).
2. **Detecção de retenção de `SlicedString` no V8**: `benchmarks/terminal-io/terminal-io.worker.ts:27-97` emite `513 * 64 KiB` (`~32,8 MiB`) onde cada chunk traz `56 KiB` de sequência `OSC` descartada seguida de `8 KiB` visível (`L30-34`), força `global.gc?.()` antes (`L55`) e depois (`L86`) e mede `retainedHeapBytes` (`L89`). Se um acumulador ou sanitizador usar `str.slice()` sem materializar cópia independente, o V8 retém os buffers pais `SeqOneByteString` inteiros no heap.

## Como o `nycode` faz hoje

1. `bench/contract/speed.py:101-133,233-267` mede latência pareada (`boot_s`, `turn_gap_s`, `exit_s`, `first_request_bytes`) em um roteiro curto de 3 turnos contra `FakeApi`, e `bench/tools/micro.sh:11-20` mede cold-start `--version` no `hyperfine` + pico externo `Maximum resident set size` via `/usr/bin/time -v`.
2. `packages/coding-agent/src/core/tools/output-accumulator.ts:35-120` e `packages/coding-agent/src/core/tools/truncate.ts:11-60` truncam caudas de texto decodificado por fatias de string, e `packages/coding-agent/src/core/session-manager.ts:285-350` reconstrói árvores JSONL em memória, mas **não existe nenhum teste em `packages/coding-agent/test/` ou `bench/`** que rode subprocesso compilado com `--expose-gc` e `--max-old-space-size=128` para barrar OOM em sessões longas ou retenção pós-GC de `SlicedString` em saídas grandes com escapes ANSI/OSC descartados.

## Diferença concreta

1. **Orçamento de memória determinístico vs tempo de parede**: `nycode` vence na avaliação estatística pareada de eficácia/custo em tarefas reais (`bench/` S1–S9 com bootstrap BCa), mas só mede RSS de `--version`; `dsh` testa abertura/continuação de sessões grandes sob teto V8 explícito (`--max-old-space-size=128`) e mede heap retido após `global.gc()`.
2. **Proteção contra `SlicedString` V8**: `dsh` exercita especificamente o padrão "prefixo grande descartado + fatia curta retida" (`terminal-io.worker.ts:30-36,86-90`); `nycode` não tem guarda contra retenção de string pai em `OutputAccumulator`, `truncateTail` ou `RunRegistry`.
3. **Escopo estrito**: os benchmarks Playwright/browser do `dsh` (`long-session-browser`, `rightbar-drag-browser`, `user-text.bench.client.ts`) e a calibração `PassMark` (`scaling-report.ts`) permanecem **rejeitados** por pertencerem à superfície Web GUI ([rejeitados.md#c15](../rejeitados.md#c15-superfícies-acp-sdk-json-rpc-python-sdk-desktop-electron-web-ui-e-typert)).

## Classificação

**Classe A** — Guardas determinísticos de memória e retenção pós-GC executados apenas na suíte de testes offline; `0` tokens no prompt/schema e `0` mudança no comportamento nominal do modelo.

## Benefício esperado

- Impede regressões silenciosas de memória (OOM em sessões de centenas de turnos ou retenção de dezenas de MiB por `SlicedString` em saídas `bash`/`run` volumosas) antes do merge.
- Evita falsos positivos em runners compartilhados de CI por testar limites de bytes de heap pós-GC e código de saída sob `--max-old-space-size`, em vez de latência em milissegundos.

## Custo

- **Tokens/turno**: `0`.
- **Latência de runtime**: `0` (executado apenas em testes offline).
- **Manutenção**: baixa (~120 linhas em um teste dedicado + helper de worker em `packages/coding-agent/test/`).

## Riscos e modos de falha

- Executar o worker via loader TypeScript inflaria o baseline de heap e invalidaria `--max-old-space-size=128`; o teste deve exigir `dist/` compilado (`npm run build`) ou pular explicitamente apenas fora do modo compilado, com asserção de execução real no CI (`./test.sh` roda após `npm run build` em `.github/workflows/ci.yml:52-55`).
- O V8 pode manter `SlicedString` para fatias >= `13` bytes; caso o teste detecte retenção real em `OutputAccumulator` ou `RunRegistry`, desacoplar a fatia final retida (`Buffer.from(slice, "utf-8").toString("utf-8")`) libera imediatamente a string pai com custo desprezível.

## Licença

Código de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Implementação limpa sobre `node:child_process`, `node:v8` e `global.gc` nativos do Node.

## Proposta para o `nycode`

1. Adicionar helper enxuto `packages/coding-agent/test/helpers/constrained-worker.ts` (< 80 linhas) que spawna `process.execPath` limpo (`NODE_OPTIONS` removido) com `--expose-gc` e `--max-old-space-size=<mb>` sobre entradas compiladas em `dist/`.
2. Criar `packages/coding-agent/test/memory-retention.test.ts` cobrindo dois casos offline determinísticos:
   - abertura e reconstrução de contexto via `SessionManager` sobre uma sessão JSONL sintética de `800` turnos (~`20 MiB` de `toolResult`s) sob `--max-old-space-size=128`, verificando `exitCode === 0` e heap retido pós-GC proporcional apenas à janela ativa;
   - ingestão de `32 MiB` em chunks de `64 KiB` (`56 KiB` descartados + `8 KiB` no final) em `OutputAccumulator` e `RunRegistry`, forçando `global.gc()` e verificando que `heapUsed` retido permanece `< 4 MiB` (aplicando desacoplamento `Buffer.from(s).toString()` na cauda final se necessário).

## Testes necessários

- Executar o novo teste contra uma versão artificialmente retentora (`bigString.slice(-1024)` guardado em array) para confirmar que o guarda falha de forma reproduzível, e contra a implementação limpa para confirmar aprovação estável.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Verificar com `npm run build`, `npm run check` e execução direta do teste via Vitest.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e `./test.sh` verdes; zero flakiness em 5 execuções consecutivas; cobertura >= 80% no diff.
- **Rollback**: reverter o arquivo de teste (e eventual materialização de string na cauda de `OutputAccumulator`) sem impacto em formato de sessão ou APIs.

## Prioridade

**Média-Baixa (Classe A)** — Excelente rede de segurança determinística contra regressões de memória em sessões longas com zero custo de runtime.
