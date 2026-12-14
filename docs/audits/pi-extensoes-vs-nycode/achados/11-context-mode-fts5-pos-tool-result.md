# Achado 11 — Indexacao FTS5 Pos-`tool_result` e Snapshot Deterministico Pos-Compactacao

- **Classificacao:** `Classe B`
- **Acao:** `ADOTAR ideia (clean-room)`
- **Prioridade:** `P1`
- **Tamanho:** `M`
- **Extensoes de origem:** `context-mode` v2.2.4 (`Elastic-2.0`, [Ficha 03](../fichas/03-context-mode.md))

## 1. Problema e Trace Concreto no Nycode

No `nycode` (SHA `34ac275fc`), toda saida grande produzida por `bash`, `read`, `codemode` ou servidores MCP sofre truncamento fixo em janela linear (`DEFAULT_MAX_LINES = 2000` ou `DEFAULT_MAX_BYTES = 50 * 1024` em `packages/coding-agent/src/core/tools/truncate.ts:11-12`), gravando o restante em arquivo temporario (`full_output_path` em `packages/coding-agent/src/core/tools/bash.ts:66`, `packages/coding-agent/src/extensions/codemode/execute.ts:30-32`). Isso produz dois modos de falha mensuraveis em sessoes de depuracao e testes longos:

1. **Desperdicio de janela e cegueira pos-truncamento:** quando um `bash` de testes ou log de build gera 35 KB a 500 KB, ate 50 KB (~12.500 tokens) entram integralmente no historico mesmo que apenas 30 linhas de erro importem; acima de 50 KB, o restante cai em arquivo temporario sem indice de busca, forcando multiplos turnos extras de `grep`/`read` sobre o arquivo temporario.
2. **Perda de fatos exatos na compactacao:** a compactacao estruturada em `packages/coding-agent/src/core/compaction/compaction.ts:713-753` (com regra K9 em `packages/coding-agent/src/core/compaction/threshold.ts:50-64` e condensacao > 40k chars em `packages/coding-agent/src/extensions/contexto/index.ts:35-48`) depende exclusivamente de resumo LLM. Detalhes literais (mensagens exatas de erro ainda nao resolvidos, contagem de edicoes por arquivo, sequencia de comandos recentes) podem ser parafraseados ou omitidos.

Trace concreto no `nycode` hoje:

1. O agente executa `bash` com suite de testes que imprime 48 KB de logs com 2 falhas no meio.
2. `bash.ts` retorna quase 48 KB brutos ao historico (abaixo do teto de 50 KB em `truncate.ts:12`), consumindo ~12.000 tokens de contexto em todos os turnos seguintes ate compactacao.
3. Quando a sessao compacta (`compaction.ts:713-753`), o modelo resume a conversa em prosa; um erro de lint ocorrido ha 8 turnos some do resumo e reaparece apenas na verificacao final.

## 2. Como as Extensoes Pi Resolvem

Em `context-mode` v2.2.4 ([Ficha 03](../fichas/03-context-mode.md)), o problema e atacado por tres mecanismos locais sem servico externo:

- **Substituicao pos-execucao em `tool_result` (`package/pi/index.js:20997-21051`):** `postReplace()` intercepta saidas maiores que `REPLACE_TRIGGER_BYTES` (4.096 B, excetuando leituras com `offset`/`limit`, arquivos proprios e tools excluidas), fatiando o texto em chunks de ate 4.096 B, indexando-os no SQLite da sessao e substituindo o corpo por trechos ranqueados segundo o ultimo prompt/intencao mais um handle consultavel (`ctx_search`).
- **Indice FTS5 duplo com RRF sobre `node:sqlite` (`package/pi/index.js:16192-16302`, `16353-16412`, `18578-18630`):** usa o modulo embutido `node:sqlite` em modo WAL (zero dependencia nativa) com tabelas virtuais `chunks` (`porter unicode61 remove_diacritics 2`), `chunks_tri` (`trigram`, `content=''`), `chunks_vocab` (`fts5vocab`) e `line_units`, combinando BM25 de ambos os indices com Reciprocal Rank Fusion (`1 / (60 + rank)`).
- **Snapshot deterministico pos-compactacao com orcamento estrito (`package/pi/index.js:19264-19533`):** apos `session_compact`, `renderState()` gera um bloco `<context_mode_state>` com teto rigido de `STATE_BUDGET` (2.048 B), selecionando eventos por `score / bytes` com penalizacao exponencial `RATIO_SECTION_DECAY ** k` por secao ja coberta e emitindo ponteiros para busca de detalhes excedentes. A entrega respeita `event.systemPromptOptions.sections` (`package/pi/index.js:63127-63138`).

**Separacao entre essencial e descartado:**

- **Essencial a adotar (clean-room):** indexacao pos-`tool_result` em `node:sqlite` com FTS5 duplo (`porter` + `trigram` + RRF), retorno de trechos ranqueados + handle compacto consultavel e bloco `<context_mode_state>` <= 2 KB pos-compactacao entregue via secao nomeada.
- **Descartado:** `ctx_execute` (subprocesso sem isolamento real de FS/rede/env em `package/pi/index.js:29272-29328`, muito inferior ao `codemode` em QuickJS WASM do `nycode`), o conjunto inchado de 9 tools sempre carregadas com `loadMode: "essential"` (`package/pi/index.js:34573-34601`, `63223`, ~1.120 tokens/turno), o bloqueio preventivo agressivo de `read` em `tool_call` (`package/pi/index.js:15821-15847`) e o bundle opaco de 2,27 MB.

## 3. Beneficio, Custo e Riscos

| Dimensao | Estimativa e Analise |
| --- | --- |
| Tokens por turno (`o200k_base`) | **Baseline:** ~0 fixo, mas 4.000 a 12.500 tokens retidos por saida grande de `bash`/MCP. **Candidato:** ~150 tokens fixos apenas quando a tool `context_search` estiver ativa (ou 0 tokens antes da primeira externalizacao usando exposicao diferida) + ate ~512 tokens (`<= 2.048 B`) de `<context_mode_state>` somente apos compactacao. Economia liquida esperada de 40% a 75% nos tokens de `tool_result` volumosos. |
| Latencia | Indexacao FTS5 sincrona em `node:sqlite` WAL para payloads de 8 KB a 256 KB leva ~3 a 25 ms em disco local; acima de `SYNC_INDEX_MAX_BYTES` (256 KB), grava bruto em disco e indexa assincronamente mantendo o tempo de `tool_result` abaixo de 30 ms. |
| Manutencao / LOC | ~550 a 700 LOC em 4 arquivos TypeScript sob `packages/coding-agent/src/extensions/context-index/` (abaixo do teto de 800 linhas/arquivo e 7 arquivos/diretorio), zero dependencias npm externas (`node:sqlite` embutido no Node 24+). |
| Seguranca | Banco SQLite criado em diretorio temporario de sessao com permissao `0o700`/`0o600`, recusa de symlinks, limpeza em `session_shutdown` e passagem obrigatoria de qualquer conteudo recuperado pelo `capForContext`. Nenhum subprocesso shell nem `ctx_execute`. |
| Licenca / clean-room | `context-mode` usa `Elastic-2.0` (`package/LICENSE:18-20`, nao-OSI, proibe oferta como servico gerenciado). **Reimplementacao 100% clean-room obrigatoria**: nenhum codigo, query SQL ou prompt literal pode ser copiado; apenas a arquitetura publica (FTS5 duplo + RRF + selecao gulosa com teto de 2 KB). |

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a criar e integrar no `nycode`

- `packages/coding-agent/src/extensions/context-index/schema.ts`: inicializacao de banco `node:sqlite` por sessao (WAL, `busy_timeout = 3000`), tabelas `sources`, `chunks` (FTS5 `porter unicode61 remove_diacritics 2`), `chunks_tri` (FTS5 `trigram`), `events` (journal enxuto de erros abertos, arquivos editados e prompts) e consulta RRF (`1 / (60 + rank)`).
- `packages/coding-agent/src/extensions/context-index/post-replace.ts`: hook `tool_result` com limiar configuravel (`replaceTriggerBytes`, default `8192` para nao interferir em saidas curtas), preservando integralmente `read` com `offset`/`limit`, respostas com erro curto (< 4 KB), imagens e tools listadas em `excludeTools`.
- `packages/coding-agent/src/extensions/context-index/state-snapshot.ts`: selecao gulosa por `score / bytes` com decaimento por secao (`0.7 ** count`) limitada a `2048` bytes para gerar `<context_mode_state>` apos `session_compact`.
- `packages/coding-agent/src/extensions/context-index/index.ts`: extensao opt-in (`settings.contextIndex.enabled`, default `false` ate concluir eval) registrando os hooks `input`, `tool_result`, `session_compact`, `before_agent_start`, `session_shutdown` e uma unica tool `context_search` (promovida/exposta somente quando houver ao menos 1 handle indexado ou sob `tool_search`).

### Contratos TypeScript (erasable TS, unioes discriminadas por `kind`)

```ts
export type ReplaceOutcome =
  | { kind: "passthrough" }
  | {
      kind: "indexed";
      handleId: string;
      totalBytes: number;
      totalLines: number;
      excerpt: string;
      asyncPending: boolean;
    };

export type ContextSearchHit = {
  handleId: string;
  sourceTool: string;
  lineStart: number;
  lineEnd: number;
  snippet: string;
  rrfScore: number;
};

export type SnapshotEntryKind = "open_error" | "edited_file" | "user_goal" | "recent_command";

export interface SnapshotCandidate {
  seq: number;
  kind: SnapshotEntryKind;
  summary: string;
  score: number;
  bytes: number;
}
```

Regras de implementacao:

- Zero `any`, zero uso de `in` para discriminar membros de `ReplaceOutcome` (sempre `switch (outcome.kind)`), zero validacao redundante de tipos ja garantidos pelo TypeScript; validacao de entrada apenas nos parametros da tool `context_search` via TypeBox.
- Injetar `<context_mode_state>` via `addPromptSection` / `systemPromptOptions.sections` apenas no turno imediato apos `session_compact` (consumindo o flag `compactPending`) para preservar o prompt cache nos turnos subsequentes.

### Testes unitarios e de integracao

- `packages/coding-agent/test/extensions/context-index-store.test.ts`: testa abertura WAL `0o600`, busca FTS5 combinada `porter` + `trigram` + RRF (incluindo identificadores camelCase/snake_case e substrings com erro de digitacao), e limpeza em `session_shutdown`.
- `packages/coding-agent/test/extensions/context-index-replace.test.ts`: valida `passthrough` para `read` com `offset`/`limit` e payloads < 8 KB, substituicao com trechos ranqueados + handle para payload > 8 KB, e fallback seguro caso `node:sqlite` falhe ao abrir.
- `packages/coding-agent/test/extensions/context-index-snapshot.test.ts`: garante teto estrito `Buffer.byteLength(block, "utf-8") <= 2048`, diversidade de secoes via decaimento e entrega unica pos-`session_compact`.

## 5. Plano de Eval Baseline vs Candidato, Aceite e Rollback

### Eval pareado em `packages/evals/` e benchmark em `bench/`

1. **Suite comportamental dedicada (`packages/evals/evals/context-index.eval.ts`):**
   - Definir cenarios com `describeEval(..., { harness, judges: [judge], judgeThreshold: null })` comparando `baseline` (`contextIndex.enabled = false`) vs `candidate` (`contextIndex.enabled = true`, `runsPerVariant >= 5`) em tres tarefas deterministicas: (a) diagnostico de 2 falhas ocultas no meio de log de testes de 120 KB via `bash`, (b) recuperacao de simbolo especifico em saida MCP de 80 KB usando `context_search`, e (c) continuidade pos-compactacao preservando um erro de compilacao nao resolvido sem releitura manual.
2. **Gate de regressao no benchmark oficial (`bench/`):**
   - Executar apenas o braco `nycode` candidato contra o baseline armazenado em `docs/bench/baseline-main` (sem rerodar referencias guardadas `cc-vanilla` ou `pi-vanilla`):

```bash
python3 bench/run.py run --arm nycode --tier pr --budget-usd 25
python3 bench/run.py run --arm nycode --tier hard --budget-usd 40
```

### Criterios de aceite objetivos

- **Nao-regressao no gate sequencial (`docs/bench/RUNBOOK.md`):** limite inferior do IC90 pareado em taxa de acerto acima de `-10 pp` contra `docs/bench/baseline-main`, zero regressao de seguranca e razao pareada de custo e turnos `<= 1,10`.
- **Ganho no dominio alvo:** nos cenarios de logs grandes em `packages/evals/evals/context-index.eval.ts`, reducao mediana `>= 25%` em tokens de entrada acumulados sem queda na taxa de resolucao, e taxa de retencao do erro aberto pos-compactacao `>=` baseline.
- **Qualidade estatica:** `npm run check` limpo, `./test.sh` verde e cobertura `>= 80%` no diff dos arquivos novos.

### Rollback (two-way door)

- A capacidade entra atras da flag de configuracao `contextIndex.enabled` (default `false` no rollout inicial, promovida a `true` apenas apos aprovacao do eval). Em caso de regressao em producao, desativar a flag ou remover o registro da extensao restaura imediatamente o comportamento atual de `truncate.ts` + `compaction.ts`, sem migracao de sessoes nem perda de compatibilidade de formato de historico.

## 6. Correção 2026-12-11

- **Contrato antigo:** o índice (`ContextIndex`) é em memória e numerava os handles a partir de `ctx-1` a cada instância. Resume, fork, `/new` e reload criam um runtime novo com instâncias novas das extensões, mas o recibo `[context index: ... indexed as ctx-K; ...]` já estava persistido na sessão. Depois do resume, o 2º output novo recebia `ctx-2` de novo e `context_search({query, handle: "ctx-2"})` devolvia, sem aviso, trechos do output novo para o recibo antigo do modelo.
- **Contrato novo:** no `session_start`, com a flag ligada, a extensão lê todas as entradas da sessão (todos os ramos), pega o maior `ctx-K` (K com até 9 dígitos, para que uma saída hostil não leve o contador além de 2^53) dos recibos nos resultados de ferramenta e os novos handles continuam acima dele (`highestReceiptHandle` em `replace.ts`, `ContextIndex.continueAfter` em `store.ts`). Sem recibos, a numeração começa em `ctx-1`; com a flag desligada nada é lido, registrado nem substituído. `context_search` com um `handle` que esta instância não indexou devolve (sem lançar erro) um texto dizendo que o handle não está indexado nesta sessão: nunca existiu (inventado) ou veio de antes de um resume, fork ou reload (o índice vive em memória e começa vazio após eles) e que reexecutar a ferramenta que o gerou mostra a saída de novo; nunca busca em outros outputs nesse caso. O conteúdo antigo não é recuperado: não há índice em disco (decisão desta correção: sem índice em disco nem nonce no handle).
- **Motivo:** um handle precisa nomear um único output na sessão; super-contar só pula um número, sub-contar reproduz o defeito.
- **Testes:** `packages/coding-agent/test/core/context-index/context-index.test.ts` (numeração continuada após recibo `ctx-2`, handle antigo respondido explicitamente sem vazar o conteúdo do output novo, busca no handle novo, sessão sem recibos em `ctx-1`, flag desligada sem ler entradas, `highestReceiptHandle` e `continueAfter`/`has`).
