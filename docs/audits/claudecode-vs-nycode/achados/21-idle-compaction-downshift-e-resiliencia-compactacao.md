# Achado 21 — `idleCompaction` Pré-TTL 1h, Downshift Summarization, 3-Strike e Resiliência Pós-Compactação

## 1. Metadados

- **Classe:** B (altera fluxo de compactação, conteúdo pós-compactação, troca de modelo e timeout/background de shells em subagentes; exige eval pareada de retenção e custo)
- **Prioridade:** P1
- **Tamanho:** M
- **Onda / PR proposto:** Onda 3 — PR 3.1 (em conjunto com [Achado 18](18-microcompactacao-e-context-editing-api.md)) ([plano-execucao.md](../plano-execucao.md))
- **Dependência:** PR 1.1 ([Achado 15](15-enxugar-prefixo-ocioso-e-corrigir-force-system-prompt.md)) e PR 1.4 ([Achado 22](22-higiene-prompt-cache-snapshot-boundary-e-btw.md))
- **Base `nycode` verificada:** `origin/main` (`34ac275fc`)
- **Base Claude Code verificada:** `v2.1.332` (`eb8e6d25`), docs oficiais (`2026-11-29`)

---

## 2. O que o CC faz (com evidência)

O Claude Code trata compactação como mecanismo contínuo de preservação de cache e de estado útil em sessões longas:

1. **`idleCompaction` pré-TTL 1h (`https://code.claude.com/docs/en/settings-reference#idlecompaction`, `CHANGELOG.md` `2.1.290`, `2.1.299`, `2.1.302`, `2.1.314`):**
   - Ligado por padrão (`idleCompaction: true`). Quando uma sessão usa TTL de prompt cache de 1h, atingiu `≥ 200.000` tokens (`CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS`, piso `100.000`) e fica ociosa por ~54 minutos, o Claude Code compacta **antes** do TTL expirar e informa no terminal: `Compacted while idle, before the prompt cache expired`. Isso usa cache read barato na compactação e evita um cold cache write de 200K+ tokens quando o usuário retorna.
2. **Pré-sumarização em downshift de janela (`CHANGELOG.md` `2.1.301`):**
   - Ao trocar de um modelo de janela maior (ex.: 1M) para um de janela menor (ex.: 200K) com histórico que excede a janela destino, sumariza a conversa primeiro usando o **modelo anterior** antes de ativar o novo modelo.
3. **Resiliência 3-strike de sumarização (`CHANGELOG.md` `2.1.311`, `2.1.332`):**
   - Faz retry automático quando a resposta de compactação volta vazia/sem resumo; após 3 resumos cortados pelo limite de output (`max_tokens`/`length`), a tentativa final instrui explicitamente um resumo mais curto, evitando falha permanente no limite do contexto. Também trata recuperação de HTTP 413 atrás de gateways.
4. **Sobrevivência ativa pós-compactação (`https://code.claude.com/docs/en/context-window#what-survives-compaction`, `CHANGELOG.md` `2.1.304`):**
   - Além de recarregar `CLAUDE.md`, regras e `MEMORY.md`, re-injeta automaticamente:
     - os **5 arquivos modificados mais recentemente** (arquivos `> 5.000` tokens viram referência curta `Referenced file`);
     - os **corpos das skills invocadas** na sessão, limitados a **`5.000` tokens por skill** e **`25.000` tokens no total** (descartando as mais antigas primeiro).
5. **Sumarização direcional no `/rewind` (`https://code.claude.com/docs/en/checkpointing`, `CHANGELOG.md` `2.1.32`, `2.1.141`):**
   - O menu `/rewind` oferece tanto **`Summarize from here`** (comprime a partir daquele ponto) quanto **`Summarize up to here`** (comprime o passado antes daquele ponto mantendo os turnos recentes intactos), com instruções opcionais.
6. **Preservação do TTL 5m em subagentes (`CHANGELOG.md` `2.1.318`):**
   - Subagentes em background movem comandos shell para background após **3 minutos** (`180s`), antes de o cache de 5 minutos expirar, permitindo que o subagente responda ou consulte status sem perder o cache quente.

---

## 3. Como o `nycode` faz

- **Compactação apenas reativa/absoluta (`packages/coding-agent/src/core/compaction/compaction.ts`, `threshold.ts`):**
  - `compactWhenOverLimit` (`core/compaction/threshold.ts:50-64`) dispara apenas ao final de `agent_settled` quando `tokens >= maxContextTokens` (`250.000` padrão), e `shouldCompact` (`compaction.ts:267-270`) dispara em `contextWindow - reserveTokens`. **Não existe `idleCompaction`** pré-expiração do cache.
  - `core/cache-warmer.ts:1-356` mantém o cache quente por pings de 1 token (até 30m ocioso), e `extensions/prefix-cache-1h/index.ts:25-40` só aplica TTL 1h em `tools`+`system` (deixando `messages` em 5m). Se o usuário se afasta por >30m numa sessão de 220K tokens, paga cold cache write total no retorno.
- **Troca de modelo sem pré-sumarização (`packages/coding-agent/src/core/agent-session.ts:2702-2722`):**
  - `setModel()` atribui `this.agent.state.model = model` diretamente sem verificar se o contexto atual ultrapassa a janela do novo modelo. A requisição seguinte estoura com erro de overflow no modelo destino (que muitas vezes nem consegue sumarizar um histórico maior que sua própria janela).
- **Falha imediata em resumo truncado (`packages/coding-agent/src/core/compaction/compaction.ts:585-593,618-638`):**
  - `getSummarizationFailure` (`:589-591`) falha de primeira em `stopReason === "length"` sem política 3-strike nem instrução de resumo mais curto; além disso, `completeSummarization` usa `cacheRetention: "none"` (`:630`) mesmo quando poderia reaproveitar cache quente em compactações com histórico preservado.
- **Pós-compactação sem re-injeção de código nem skills (`packages/coding-agent/src/core/compaction/utils.ts:32-35`):**
  - O resumo lista apenas caminhos em `<read-files>` e `<modified-files>`, sem re-injetar o conteúdo recente dos 5 arquivos modificados nem os corpos das skills invocadas na sessão — obrigando o modelo a reler arquivos e esquecendo instruções de skills após compactar.
- **`/rewind` sem `"Summarize up to here"` (`packages/coding-agent/src/extensions/git-checkpoint/index.ts:400-418`):**
  - `RESTORE_CHOICES` oferece apenas `summary` (que navega para trás com `navigateTree(..., { summarize: true })`, equivalente a `Summarize from here`), sem opção para comprimir os turnos anteriores mantendo os turnos mais recentes.
- **Subagentes sem auto-background em 3m (`packages/coding-agent/src/core/tools/bash-timeout.ts:13-31`, `core/settings-defaults.ts:94`):**
  - `tools.bash.backgroundOnTimeout` é `false` por padrão e o timeout padrão é `600s` (`10 min`), permitindo que um build ou teste de 4 minutos num subagente deixe o prompt cache de 5 minutos expirar.

---

## 4. Diferença concreta

- **Problema:** em sessões longas (≥ 200K tokens ou com trocas de modelo e pausas humanas), o `nycode` perde contexto útil logo após compactar, quebra ao dar downshift de 1M → 200K, aborta compactação em vez de encurtar o resumo quando atinge `length`, e paga cold cache writes evitáveis em pausas de ~1h ou builds longos de subagentes.
- **Exemplo concreto / traço curto:**
  1. Usuário trabalha 45 min numa sessão de `230K` tokens (Opus 1M), invoca a skill `pr-review` e edita 3 arquivos. Em seguida, troca para um modelo com janela de `200K` (ou faz pausa de 1h).
  2. **No `nycode` atual:**
     - No downshift, o próximo turno envia `230K` para uma janela de `200K` → erro de overflow; a recuperação tenta compactar usando o modelo de `200K` que também rejeita o input.
     - Após compactar, o modelo perdeu o corpo da skill `pr-review` e precisa gastar 3 turnos relendo os 3 arquivos editados.
  3. **Com a solução:**
     - `setModel()` detecta `230K > 200K - reserveTokens` e pré-sumariza ainda no modelo 1M antes de alternar.
     - Após pausa de ~54 min com cache de 1h (quando aplicável), `idleCompaction` compacta aproveitando o cache antes da expiração.
     - Pós-compactação anexa automaticamente os 5 arquivos modificados mais recentes (`≤ 5.000` tokens cada) e os corpos das skills invocadas (`≤ 5.000`/skill, `≤ 25.000` total).
- **Solução necessária vs complexidade opcional:**
  - **Necessário:** downshift pre-summarization, retry 3-strike com resumo encurtado em `length`/vazio, re-injeção pós-compactação (5 arquivos + skills com teto), `idleCompaction` configurável, `"Summarize up to here"` no `/rewind`, e auto-background de shell em subagentes após 180s.
  - **Opcional / adiado:** compactação assíncrona server-side (`compact-2026-09-04`), tratada no Achado 18.

---

## 5. Benefício

- **Menos cold writes em sessões interativas longas:** compactar antes do TTL de 1h transforma um cold write de 200K+ tokens num cache read seguido de histórico compacto.
- **Zero falhas em downshift de modelo e compactações no limite:** elimina o deadlock de trocar 1M → 200K e a quebra por `stopReason: "length"` na sumarização.
- **Maior retenção e menos turnos de re-leitura pós-compactação:** o modelo retoma já com os 5 arquivos mais recentes e as instruções das skills ativas em contexto.
- **Melhor eficiência de cache em subagentes:** auto-background em 3m impede expiração do TTL de 5m durante comandos longos.

---

## 6. Custo (tokens/turno, latência, manutenção)

- **Tokens por turno:**
  - Em sessões normais sem compactação: **`0` tokens extras**.
  - Imediatamente após compactação: até `5 × 5.000 = 25.000` tokens (arquivos modificados, só os que couberem no teto por arquivo; maiores viram referência curta) + até `25.000` tokens (skills invocadas, apenas se houver skills efetivamente usadas). Em sessões típicas com 2–3 arquivos pequenos e 1 skill: `~3.000–8.000` tokens (compensados por evitar 2–4 turnos de `read` repetidos).
  - Em `idleCompaction`: gasta 1 chamada de sumarização durante a ociosidade (~$0,02–$0,08), evitando cold write posterior de ~$0,50–$1,60 em 200K+ tokens.
- **Latência:** `idleCompaction` roda em background enquanto o usuário está ausente (`0 ms` percebido); downshift adiciona 1 chamada de sumarização apenas quando `tokens > novaJanela - reserve`.
- **Manutenção:** moderada (`M`), concentrada em `core/compaction/`, `core/agent-session.ts`, `git-checkpoint/` e `subagent/`.

---

## 7. Riscos

- **Custo surpresa em `idleCompaction` se usuário abandonar a sessão para sempre:** se a sessão nunca for retomada após 54 min, a compactação ociosa gastou 1 chamada sem uso posterior. Mitigação: ativar apenas quando o contexto atingiu `≥ 200.000` tokens **e** a sessão usa TTL de 1h (ou `compaction.idle.enabled`), respeitar `--no-session`/headless (nunca rodar em `-p` nem subagentes) e parar após 1 compactação ociosa por ciclo de inatividade.
- **Re-injeção de arquivos grandes ou deletados pós-compactação:** ler arquivo gigante ou FIFO bloquearia a retomada. Mitigação: aplicar guarda de tamanho (`≤ 5.000` tokens via estimativa de bytes/chars + teto de leitura), pular binários/FIFOs (Achado 04) e emitir apenas `Referenced file: <path>` acima do limite.
- **Auto-background de 3m em subagentes `-p`:** se o subagente não tiver mecanismo de aguardar/ler o log do shell movido para background, pode terminar prematuramente. Mitigação: só mover para background em subagentes quando a ferramenta `run` (ou leitura do arquivo de log) estiver disponível no loadout do filho, devolvendo o caminho do log + PID + instrução de acompanhamento.

---

## 8. Nota de clean-room

Especificação clean-room construída a partir dos contratos públicos documentados (`settings-reference.md`, `context-window.md`, `checkpointing.md`, `CHANGELOG.md` `2.1.32`–`2.1.332`). Nenhum código do Claude Code é utilizado ou portado; toda a implementação estende os módulos próprios de compactação, checkpoint e subagentes do `nycode`.

---

## 9. Spec de execução

### Arquivos a tocar

- `packages/coding-agent/src/core/compaction/compaction.ts` — retry 3-strike para resposta vazia ou `stopReason === "length"` (com prompt progressivamente mais conciso na tentativa final e tratamento de 413), além da montagem do bloco pós-compactação (5 arquivos modificados + skills invocadas).
- `packages/coding-agent/src/core/compaction/idle.ts` (novo) — agendador `IdleCompactionController` (timer configurável padrão `54 min`, limiar `200.000` tokens / `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS` piso `100.000`, `compaction.idleCompaction`, desativado em `-p`/subagentes, 1 disparo por período ocioso, notificação `"Compacted while idle, before the prompt cache expired"`).
- `packages/coding-agent/src/core/compaction/post-compact.ts` (novo) — coletor dos últimos 5 arquivos modificados (<= 5.000 tokens inline; > 5.000 tokens como `Referenced file`) e rastreador de skills invocadas na sessão (<= 5.000 tokens/skill, <= 25.000 tokens total, FIFO descartando as mais antigas).
- `packages/coding-agent/src/core/agent-session.ts` — integrar `IdleCompactionController` ao ciclo `agent_settled`/`prompt`/`dispose`, executar pré-sumarização no `previousModel` dentro de `setModel()` (`:2702-2722`) quando `tokens > model.contextWindow - reserveTokens`, e registrar skills invocadas no ramo.
- `packages/coding-agent/src/core/settings-nycode-schema.ts` e `core/settings-defaults.ts` — adicionar `compaction.idleCompaction` (`boolean`, padrão `true` apenas em sessões interativas elegíveis após eval), `compaction.idleMinTokens` (`200000`), `compaction.postCompactMaxFiles` (`5`), `compaction.postCompactMaxSkillTokens` (`25000`).
- `packages/coding-agent/src/extensions/git-checkpoint/index.ts` — adicionar `"Summarize up to here"` ao menu `/rewind` (`RESTORE_CHOICES`), gerando resumo dos turnos anteriores ao checkpoint selecionado e preservando os turnos subsequentes via `context_edit` / `compaction` parcial, com prompt opcional de instruções.
- `packages/coding-agent/src/core/tools/bash-timeout.ts` e `packages/coding-agent/src/extensions/subagent/core/child.ts` — configurar auto-background em `180s` (`3 min`) para shells em subagentes em background quando `run` estiver disponível (desativável via `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`).

### Contrato

- **`IdleCompactionController`:** dispara no máximo uma vez por janela ociosa quando: `hasUI === true`, `NYCODE_SUBAGENT !== "1"`, `idleCompaction !== false`, TTL de cache de 1h ativo (ou elegível), `tokens >= Math.max(100_000, idleMinTokens)` e nenhum turno em execução. Qualquer input do usuário ou `/compact` reseta o timer.
- **Downshift em `setModel(newModel)`:** se `previousModel && newModel.contextWindow < previousModel.contextWindow` e `contextTokens > newModel.contextWindow - reserveTokens`, executa `compact()` usando `previousModel` antes de chamar `appendModelChange` e atualizar `this.agent.state.model`.
- **3-strike em `generateSummaryWithUsage`:**
  - Tentativa 1: prompt normal.
  - Tentativa 2 (se resposta vazia ou `stopReason === "length"`): retry com instrução de concisão (`50%` menor) e corte mais agressivo de `toolResult`.
  - Tentativa 3 (final): instrução estrita de resumo ultracurto (máx. 800 tokens, apenas objetivo, estado atual, arquivos modificados e próximos passos). Se falhar, reporta erro sem corromper sessão.
- **Re-injeção pós-compactação:** emite bloco estruturado anexado ao contexto pós-compactação contendo até 5 arquivos modificados mais recentes (ordenados por última escrita/edição; inline se `≤ 5.000` tokens, referência se `> 5.000`) e corpos de skills invocadas (`≤ 5.000` tokens/skill, teto acumulado `25.000` tokens, descartando as mais antigas).

### Passos de implementação

1. Implementar `core/compaction/post-compact.ts` com rastreamento de arquivos modificados (integrado a `utils.ts`) e skills invocadas, respeitando os limites `5k`/`25k` e guarda contra arquivos binários/ausentes.
2. Atualizar `core/compaction/compaction.ts` com retry 3-strike em `length`/vazio e recuperação de 413 (reduzindo janela de entrada antes de reenviar).
3. Implementar pré-sumarização no `previousModel` em `agent-session.ts:setModel()`.
4. Implementar `core/compaction/idle.ts` com relógio injetável para testes determinísticos e conectá-lo ao `AgentSession`.
5. Adicionar `"Summarize up to here"` (e campo opcional de instruções para ambas as opções `Summarize from here` / `Summarize up to here`) em `extensions/git-checkpoint/index.ts`.
6. Habilitar auto-background de `180s` em `bash-timeout.ts` para subagentes em background (condicionado à disponibilidade de leitura de log/`run`).

### Testes

- `packages/coding-agent/test/compaction/resilience.test.ts` (faux provider):
  - simula 2 respostas `stopReason: "length"` e 1 resposta vazia, comprovando que a 3ª tentativa envia prompt mais curto e conclui a compactação;
  - simula 413 e verifica retry com redução de entrada.
- `packages/coding-agent/test/compaction/downshift.test.ts`: troca de modelo `1M → 200K` com `220K` tokens verifica que `completeSummarization` recebe o modelo anterior (`1M`) antes de aplicar `appendModelChange`.
- `packages/coding-agent/test/compaction/idle.test.ts` (timers falsos): valida disparo em 54m com `≥ 200K`, cancelamento ao chegar prompt, piso `100K`, não-disparo em `-p`/subagentes e limite de 1 disparo por ciclo ocioso.
- `packages/coding-agent/test/compaction/post-compact.test.ts`: verifica re-injeção exata de 5 arquivos mais recentes (inline vs `Referenced file` >5k) e orçamento de skills (5k/skill, 25k total, remoção das mais antigas).
- `packages/coding-agent/test/harness/extensions/git-checkpoint/rewind-summarize.test.ts`: testa `Summarize from here` e `Summarize up to here` preservando turnos posteriores.
- `packages/coding-agent/test/subagent/bg-shell-timeout.test.ts`: valida auto-background após 180s em subagente com relógio simulado.

### Plano de eval (baseline vs candidato)

Conforme `docs/bench/RUNBOOK.md`:

1. **Eval de retenção pós-compactação (`packages/evals/`):** criar `packages/evals/evals/compaction-retention.eval.ts` com `describeEval` (5 tarefas sintéticas de edição multi-arquivo com invocação de skill e compactação forçada no meio do fluxo, `runs-per-variant 3`):
   - **Baseline:** `nycode` sem re-injeção pós-compactação e sem 3-strike.
   - **Candidato:** `nycode` com re-injeção de 5 arquivos + skills + 3-strike.
   - **Métricas:** acerto final após compactação (meta: lift positivo, `≥ +15 pp`), número de re-leituras redundantes após compactar (meta: queda `≥ 40%`) e custo total da sessão.
2. **Gate de regressão (`bench/`):** rodar `bench-pr` (`tier pr`, Base 42 tarefas) contra `docs/bench/baseline-main` — meta: `PASS` no olhar 1 (`0` tokens extras nas tarefas curtas da Base 42, razão de custo `≤ 1,05`, razão de turnos `≤ 1,05`).

---

## 10. Critério de aceite

1. `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura ≥ 80% no diff) passam sem erros nem avisos.
2. Testes unitários provam: `idleCompaction` pré-TTL 1h, downshift sumarizando no modelo anterior, 3-strike em `length`/vazio, re-injeção de 5 arquivos + skills (`5k`/`25k`), `"Summarize up to here"` no `/rewind` e auto-background em 3m nos subagentes.
3. Eval de retenção pós-compactação em `packages/evals/` confirma melhoria ou paridade de acerto sem inflar custo total.
4. `bench-pr` em `success` na Base 42.

---

## 11. Rollback

- **Runtime:** desativar `compaction.idleCompaction: false` em `settings.json` (ou `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS` / flag de desativação) e `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` para o auto-background de 3m.
- **Código:** reverter PR 3.1 (ou somente os commits de `idle.ts`/`post-compact.ts`). Nenhuma alteração de formato incompatível em JSONL v3 (`compaction` e `context_edit` já são tipos nativos de `SessionManager`).
