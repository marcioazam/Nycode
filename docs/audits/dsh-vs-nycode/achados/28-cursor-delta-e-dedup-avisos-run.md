# Achado 28: Cursor delta, supressão de wakeup pós-stop e orçamento de wakeups em `run`

## O que o `dsh` faz

Em `packages/jobs/tool-jobs/src/index.ts:40-80,150-205,240-310`, a interface para jobs em segundo plano impõe quatro controles ausentes na extensão `run` do `nycode`:
1. **Orçamento anti-loop de wakeups (`maxConsecutiveWakes`)** (`tool-jobs/src/index.ts:51-59,251-275`): limita quantos turnos automáticos de conclusão um proprietário pode abrir consecutivamente até haver novo input humano (`message.source.kind === 'user'`), evitando cadeias infinitas em que um wakeup inicia novo job cujo término acorda outro turno.
2. **Inlining condicionado (`inlineOutputBytes = 2048`)** (`index.ts:61-74,150-205`): só anexa saída completa no aviso se couber em `2048` bytes UTF-8; acima disso, deixa a leitura sob demanda para a tool.
3. **Cursor por modelo e deduplicação de avisos** (`index.ts:261-284`, junto a `modelCursor` em `packages/jobs/jobs-local/src/index.ts:485-655`): retira avisos pendentes na inbox se o modelo já consumiu a saída pela tool antes da entrega, suprime notificações redundantes quando o próprio modelo encerrou via kill ou terminou esperando com `wait`.

## Como o `nycode` faz hoje

Em `packages/coding-agent/src/extensions/run/index.ts:1-80` e `registry.ts:16-61,140-275`:
1. O `nycode` já possui superfície enxuta unificada (`run` + `task_stop` + `bash.run_in_background` + `monitor`), superior às 3 tools separadas do `dsh` em economia de tokens de schema, e já limita `run wait` a 30s na sessão principal via `bash-main-guard`.
2. Contudo, `run/index.ts:62-70` dispara `nycode.sendMessage(..., { triggerTurn: true })` ao término de um shell `awaited` verificando apenas `if (!r.awaited || r.waiters > 0) return` — **não verifica `r.stopRequested === true`**. Se o modelo pediu `run stop` explícito e o processo ainda estava em fuga/teardown, a finalização pode acordar um turno extra inútil.
3. Além disso, `run tail` envia linhas recentes de `RunRecord.tail` sem cursor delta incremental e não existe teto `maxConsecutiveWakes` entre inputs do usuário.

## Diferença concreta

1. **Supressão em `stopRequested`**: no `nycode`, `run/index.ts:62` não checa `!r.stopRequested`; no `dsh`, desligamentos iniciados pelo modelo (`killedByModel`) suprimem notificações de conclusão ruidosas.
2. **Orçamento `maxConsecutiveWakes`**: `dsh` degrada wakeups em série além da cota para injeção passiva; `nycode` sempre dispara `triggerTurn: true`.
3. **Cursor delta + cap inline**: `dsh` evita reenviar texto já visto em `job_output`; `run tail` do `nycode` repete linhas da cauda fixa.

## Classificação

**Classe B** — Altera comportamento observado pelo modelo (supressão de wakeup após stop, leitura por delta em vez de tail repetido e degradação de `triggerTurn` acima de `maxConsecutiveWakes`), impactando frequência de turnos e tokens em tarefas de background: exige eval antes de promover por padrão.

## Benefício esperado

- Redução de turnos ociosos disparados depois que o próprio modelo cancelou um comando em segundo plano (`stopRequested`).
- Menos tokens repetidos quando o modelo inspeciona `run tail` repetidamente durante builds ou suítes demoradas.
- Proteção contra loops autônomos caros de job -> wakeup -> job via `maxConsecutiveWakes`.

## Custo

- **Tokens/turno**: `0` extras no Turno 1 (mantendo `run` + `task_stop` atuais, sem dividir nas 3 tools do `dsh`); reduz tokens de retorno repetido em acompanhamento de jobs longos.
- **Latência**: neutra ou menor (menos wakeups espúrios).
- **Manutenção**: baixa-média (~60 linhas em `extensions/run/{index,registry}.ts`).

## Riscos e modos de falha

- Cursor delta mal sincronizado pode fazer o modelo perder contexto caso ignore um retorno antigo de `run tail`: oferecer opção ou cabeçalho claro `[lines X..Y; log: <path>]` no texto do delta.
- `maxConsecutiveWakes` muito baixo poderia atrasar um pipeline legítimo de 3 etapas encadeadas sem intervenção humana: iniciar alto em eval (ex.: `8` ou opt-in) antes de fixar padrão.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Reescrita idiomática na extensão `run` do `nycode` (sem Cordis nem separação em 3 tools).

## Proposta para o `nycode`

1. **Supressão pós-stop** (`packages/coding-agent/src/extensions/run/index.ts:62-70`): ignorar `triggerTurn: true` quando `r.stopRequested === true`.
2. **Orçamento de wakeups** (`run/index.ts`): rastrear `consecutiveAutoWakes` por sessão, resetando em `input` humano (`agent_start`/user message) e rebaixando além de `maxConsecutiveWakes` para mensagem passiva.
3. **Cursor incremental e cap inline** (`run/registry.ts` e `run/tool.ts`): adicionar suporte opcional a cursor de linhas/offset no `run tail` e limite de `2048` bytes no `finishMessage` com link direto ao `r.logPath`.

## Testes necessários

- Testes Vitest em `packages/coding-agent/test/` validando: `stopRequested === true` não dispara `sendMessage({ triggerTurn: true })`; contador `maxConsecutiveWakes` reseta após input humano; cursor delta retorna apenas linhas novas e respeita teto inline de bytes.

## Plano de eval

- **Métrica**: taxa de conclusão em tarefas com build/testes longos em background (`bash`/`run`), total de turnos e tokens totais (`input + output`), comparando baseline vs candidato com cursor delta + supressão `stopRequested` + `maxConsecutiveWakes`.
- **Onde rodar**: cenários assíncronos em `packages/evals` e `bench/` (Terminal-Bench 2.0) mantendo as referências guardadas descritas em `docs/bench/RUNBOOK.md`.
- **Critério**: melhora ou empate em assertividade (IC BCa 90% >= `-0.10`) com redução de turnos/tokens excedentes (`mediana <= 1.00`).

## Critérios de aceite e rollback

- **Aceite**: `npm run check`, suíte Vitest de `run` e eval comparativo aprovados.
- **Rollback**: reverter ajustes em `extensions/run/{index,registry,tool}.ts`.

## Prioridade

**Média-Alta (Classe B)** — Correção barata de `stopRequested` com ganho concreto em sessões de execução paralela.
