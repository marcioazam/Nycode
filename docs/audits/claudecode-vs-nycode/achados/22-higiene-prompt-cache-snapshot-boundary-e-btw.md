# Achado 22 — Higiene de Prompt Cache: `/btw` Cacheado, `--system-prompt-snapshot`, Boundary, Jitter `/loop 5m` e Stagger de Fan-Out

## 1. Metadados

- **Classe:** B (altera montagem de requisições `/btw`, congelamento/divisão de system prompt, temporização de `/loop` e agendamento paralelo de subagentes; exige eval pareada de cache hit e custo)
- **Prioridade:** P1
- **Tamanho:** M
- **Onda / PR proposto:** Onda 1 — PR 1.4 (em conjunto com [Achado 23](23-webfetch-modelo-barato-e-websearch-nativo.md) e [Achado 25](25-edit-replace-all-escrita-atomica-e-read-before-edit.md)) ([plano-execucao.md](../plano-execucao.md))
- **Dependência:** PR 0.4 ([Achado 08](08-contabilidade-unificada-custos-e-cache-miss-diagnostics.md)) e PR 1.1 ([Achado 15](15-enxugar-prefixo-ocioso-e-corrigir-force-system-prompt.md))
- **Base `nycode` verificada:** `origin/main` (`34ac275fc`)
- **Base Claude Code verificada:** `v2.1.332` (`eb8e6d25`), Agent SDK TS `v0.3.332`, docs oficiais (`2026-11-29`)

---

## 2. O que o CC faz (com evidência)

O Claude Code aplica cinco mecanismos cirúrgicos de engenharia de prompt cache para evitar regravações frias em operações laterais, retomadas, reloads, loops e paralelismo:

1. **`/btw` reutilizando o prefixo em cache (`https://code.claude.com/docs/en/prompt-caching`, TS SDK `0.3.280` `askSideQuestion()`):**
   - Perguntas laterais `/btw` reusam o mesmo prefixo `tools` + `system` + histórico em cache da conversa principal (enviando apenas a pergunta lateral como turno efêmero no final, sem gravar na sessão), pagando preço de **cache read (`$0,10/MTok` no Sonnet 5.5)** em vez de input completo frio.
2. **`--system-prompt-snapshot <on|off>` e separação estático vs dinâmico (`cli-help/root.txt:90,234`, `https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts` L325–360, `https://code.claude.com/docs/en/prompt-caching`, `CHANGELOG.md` `2.1.98`, `2.1.257`, `2.1.267`, `2.1.275`):**
   - `--system-prompt-snapshot` vem ligado por padrão (`on`): grava o system prompt e definições de tools da 1ª requisição da sessão e reutiliza verbatim em `--resume` até a próxima compactação.
   - Marcador `SYSTEM_PROMPT_DYNAMIC_BOUNDARY` (SDK) / `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__` (CLI `--system-prompt` e `--system-prompt-file`, `2.1.275`) divide o system prompt em dois blocos com breakpoints de cache independentes (bloco estático global cacheado separado do bloco dinâmico por ticket/sessão).
   - `--exclude-dynamic-system-prompt-sections` (`2.1.98`, SDK `0.2.119`) move seções per-user/per-cwd (como caminho de memória, `cwd`, estado de git) do system prompt para a 1ª mensagem de usuário, habilitando cache cross-user/cross-workspace.
   - `Query.reloadPlugins({ holdOnCacheImpact: true })` (TS SDK `0.3.268`): segura recargas de plugins/extensões que invalidariam o prefixo em cache até um ponto seguro (compactação ou expiração do TTL).
3. **Jitter cache-aware em `/loop 5m` (`https://code.claude.com/docs/en/scheduled-tasks`):**
   - Um `/loop 5m` (`*/5 * * * *`) dispara **4 minutos e 45 segundos** após a execução anterior — exatamente **15 segundos antes** de o TTL de 5 minutos do prompt cache expirar — transformando toda iteração em cache hit quente.
4. **Stagger de prompt-cache em fan-out paralelo (`https://code.claude.com/docs/en/workflows#limits-and-safeguards`):**
   - `CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS` (padrão `5000` ms): quando um fan-out dispara múltiplos agentes com prefixo equivalente simultaneamente, segura todos exceto o 1º até o início da resposta do 1º (ou até o teto de 5s) e então libera os demais juntos, de modo que o 1º aquece o cache do prefixo compartilhado e os outros `N - 1` fazem **cache read** em vez de `N` cold cache writes simultâneos.

---

## 3. Como o `nycode` faz

- **(a) `/btw` destrói o cache e achata o histórico (`packages/coding-agent/src/extensions/ui/btw.ts:17-59,79-93`):**
  - Substitui `systemPrompt` por uma string fixa `SYSTEM` (`:17-18`), concatena todo o histórico em texto plano dentro de `<conversa>...</conversa>` truncando `toolResult` em 500 chars (teto 200k chars, `:14-15,37-59`) e envia `{ cacheRetention: "none" }` (`:92`). Resultado: **0% de cache hit**, reprocessando todo o histórico em input cheio a cada `/btw` e perdendo o detalhe de resultados de ferramenta.
- **(b) Sem snapshot de system prompt, sem boundary genérico e sem `holdOnCacheImpact`:**
  - `packages/coding-agent/src/core/agent-session.ts:2054-2105` (`_prepareRun`) já constrói `SystemMessage.sections` e emite diffs mid-convo em modelos que suportam `supportsMidConvoSystemMessages`, mas em modelos sem suporte (`collapseSystemMessages` em `packages/ai/src/utils/transcript.ts:108-120`) ou em `--resume` após edição de arquivos de contexto/skills/extensões, o system prompt é reconstruído e invalida o prefixo inteiro. Não existe `--system-prompt-snapshot <on|off>`.
  - `packages/coding-agent/src/extensions/headless-lean/index.ts:67-84` faz apenas `splitCwd` em `anthropic-messages`; não existe marcador `SYSTEM_PROMPT_DYNAMIC_BOUNDARY` / `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__`, não existe flag `--exclude-dynamic-system-prompt-sections` nem opção `holdOnCacheImpact` em `session.reload()` (`core/agent-session.ts`).
- **(c) `/loop 5m` estoura o TTL de 5 min a cada ciclo (`packages/coding-agent/src/extensions/claude-compat/commands/agents/loop.ts:45-59`):**
  - `arm()` agenda `clock.setTimeout(..., st.ms)` com exatamente `300.000 ms` após o `agent_settled` (`:51,58`). Somando o tempo de geração do turno anterior + jitter do event loop + latência de rede, o intervalo entre cache write/read consecutivo excede `300s`, derrubando o cache de 5m em toda iteração!
- **(d) Fan-out paralelo de subagentes paga `N` cold writes (`packages/coding-agent/src/extensions/subagent/core/concurrency.ts:8-26`):**
  - `mapWithConcurrencyLimit` inicia todos os `limit` workers simultaneamente no mesmo tick (`new Array(limit).fill(null).map(...)`, `:17`). Quando o pai dispara `subagent({ tasks: [...] })` com 4× `Explore` (ou 4× `general-purpose`), todos os 4 filhos enviam o turno 1 ao mesmo tempo antes de qualquer cache write concluir na API — pagando **4× cold cache write** sobre o mesmo prefixo idêntico.

---

## 4. Diferença concreta

- **Problema:** o `nycode` já lidera em custo base (0,46×–0,65× CC), mas ainda desperdiça cache write/input frio em quatro cenários comuns de uso real: `/btw`, `/loop 5m`, fan-out paralelo de subagentes e recargas/retomadas com alterações de prompt.
- **Exemplo concreto / traço curto:**
  - *`/btw` em sessão de `60.000` tokens (Sonnet 5.5):*
    - Hoje (`ui/btw.ts:92`): input cheio `~40K` tokens × `$2,00/MTok` = `$0,080` + perde tool results acima de 500 chars.
    - Com reuso de prefixo em cache: `60K` tokens × `$0,10/MTok` (cache read) + `150` tokens da pergunta = **`$0,006`** (**13× mais barato** e com visão completa do histórico).
  - *Fan-out paralelo de 4× subagentes `Explore` (`6K` tokens de prefixo cada):*
    - Hoje: 4 requests em `t = 0 ms` → `4 × 6K = 24K` tokens de `cache_creation_5m`.
    - Com stagger (`5000 ms` máx. ou liberação no 1º `message_start` do worker 0): worker 0 escreve `6K` em `t = 0`, recebe 1º chunk em `t ≈ 600 ms`, libera workers 1–3 → `1 × 6K` write + `3 × 6K` cache read (**−70% no custo de prefixo do fan-out** com `< 1s` de atraso).
  - *`/loop 5m` em sessão de `50K` tokens (10 iterações):*
    - Hoje (`300s` fixos): 10 cold writes de `50K` = `500K` × `$2,50/MTok` = `$1,25`.
    - Com jitter cache-aware (`4m45s = 285s`): 1 write + 9 reads = `$0,125 + $0,045` = **`$0,17`** (**−86%**).
- **Solução necessária vs complexidade opcional:**
  - **Necessário:** (a) `/btw` usando `systemPrompt` + `messages` reais do ramo com `cacheRetention` da sessão e sem tools mutáveis (ou mesmas declarações de tools do prefixo + instrução de não chamar ferramentas para manter breakpoint de tools 100% idêntico!); (b) `--system-prompt-snapshot <on|off>` (default `on`), `SYSTEM_PROMPT_DYNAMIC_BOUNDARY` / `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__`, `--exclude-dynamic-system-prompt-sections` e `reload({ holdOnCacheImpact: true })`; (c) jitter `−15s` em `/loop` para intervalos de 5m (e alinhamento sub-TTL configurável); (d) stagger de fan-out por grupo de prefixo equivalente em `subagent` (`NYCODE_SUBAGENT_PREFIX_STAGGER_MS`, padrão `5000` ms, com liberação antecipada no 1º evento de resposta do líder).
  - **Opcional / adiado:** pool global de aquecimento entre processos `nycode` independentes.

---

## 5. Benefício

- **Economia direta e imediata de dólares em produção:** redução de `70%–92%` em `/btw`, `/loop 5m` e fan-out paralelo de subagentes, ampliando a vantagem de custo do `nycode`.
- **Qualidade maior nas respostas de `/btw`:** o modelo vê o histórico integral (incluindo `toolResult` completo já em cache) em vez de texto achatado e cortado em 500 chars.
- **Estabilidade de cache em retomadas (`--resume`) e reloads de extensões:** elimina invalidações acidentais causadas por edições externas em arquivos de instrução/plugins durante uma sessão quente.
- **`0` tokens adicionados** ao prefixo padrão.

---

## 6. Custo (tokens/turno, latência, manutenção)

- **Tokens por turno:** **`0` tokens extras** no prefixo padrão; economia líquida em `/btw`, `/loop` e fan-out paralelo.
- **Latência:**
  - `/btw`: **mais rápido** (cache read tem TTFT muito menor que prefill frio de 40K tokens).
  - Fan-out paralelo: `+0,5s a +5s` (teto configurável) apenas para os workers `2..N` de um mesmo agente/modelo até o 1º token/evento do worker 1.
  - `/loop 5m`: dispara 15s mais cedo (`285s` vs `300s`).
- **Manutenção:** moderada (`M`). Atenção ao contrato exato de cache breakpoint no `/btw` (se a sessão principal enviou `tools`, o `/btw` precisa preservar exatamente o mesmo bloco `tools` + `system` + `messages` na requisição, instruindo no turno efêmero que é uma pergunta lateral sem uso de ferramentas — ou usando `tool_choice: { type: "none" }` quando o provedor preserva o prefixo com `tool_choice`, validado por teste!).

---

## 7. Riscos

- **`tool_choice` vs invalidação de cache por provedor:** na Anthropic, alterar a lista de `tools` invalida o cache, e `tool_choice: "none"` pode variar de comportamento com extended thinking. Mitigação: manter exatamente a lista `tools` e `system` da última requisição da sessão em `/btw`, adicionar a pergunta lateral como última mensagem `user` efêmera com instrução explícita de resposta direta sem chamadas de ferramenta (recusando/ignorando qualquer `toolCall` se o modelo emitir), e verificar cache hit real na eval.
- **Stale snapshot em `--system-prompt-snapshot on`:** se o usuário editar `AGENTS.md`/`CLAUDE.md` esperando efeito imediato em `--resume`, o snapshot congelado segurará a versão antiga até `/compact` ou `/reload --force`. Mitigação: documentar no aviso de `/resume` e `/reload`, suportar `--system-prompt-snapshot off` e limpar snapshot explicitamente em `/compact` e `/clear`.
- **Stagger travando fan-out se o worker 1 falhar no boot:** se o líder demorar ou falhar antes de emitir o 1º evento, não pode segurar os demais indefinidamente. Mitigação: teto rígido `staggerMs` (padrão `5000 ms`) com liberação imediata em caso de erro/fechamento do líder ou recebimento do 1º `message_start`.

---

## 8. Nota de clean-room

Implementação estritamente clean-room baseada nos comportamentos documentados (`prompt-caching.md`, `modifying-system-prompts.md`, `scheduled-tasks.md`, `workflows.md`, `cli-help/root.txt:90,234` e TS SDK `0.3.268`). Nenhum código de `anthropics/claude-code` é portado.

---

## 9. Spec de execução

### Arquivos a tocar

- `packages/coding-agent/src/extensions/ui/btw.ts` — substituir achatamento de texto e `cacheRetention: "none"` por construção de requisição que reaproveita `system` + `tools` + `messages` projetados do ramo atual com `cacheRetention` da sessão, anexando a pergunta lateral como mensagem `user` efêmera (sem persistir no `SessionManager`), e registrando o uso em `appendUsage` (alinhado ao Achado 08).
- `packages/coding-agent/src/core/agent-session.ts` e `packages/coding-agent/src/core/session-manager.ts` — persistir snapshot do system prompt da 1ª requisição (`system_prompt_snapshot` entry ou metadata de sessão) quando `--system-prompt-snapshot on` (padrão), reaplicando-o em `--resume` até a próxima compactação; adicionar `reload({ holdOnCacheImpact?: boolean })` marcando pendência de reload quando tools/system mudariam e aplicando-o automaticamente pós-compactação ou quando cache estiver frio.
- `packages/coding-agent/src/core/system-prompt.ts` e `packages/ai/src/api/anthropic-messages.ts` — suportar `SYSTEM_PROMPT_DYNAMIC_BOUNDARY` / `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__` gerando dois blocos de sistema com breakpoints de cache independentes (bloco estático antes da fronteira; bloco dinâmico após a fronteira); generalizar `--exclude-dynamic-system-prompt-sections` para mover `cwd`, caminhos de memória e estado dinâmico para a 1ª mensagem de usuário em qualquer provedor.
- `packages/coding-agent/src/cli/args.ts` — adicionar `--system-prompt-snapshot <on|off>` (default `on`) e `--exclude-dynamic-system-prompt-sections`.
- `packages/coding-agent/src/extensions/claude-compat/commands/agents/loop.ts` — aplicar jitter cache-aware (`CACHE_TTL_5M_GUARD_MS = 15_000`): quando `ms === 300_000` (ou múltiplo limítrofe do TTL 5m ativo da sessão, descontando duração do último turno), disparar em `Math.max(minMs, 300_000 - 15_000 - lastTurnMs)` (`285s` nominal) e informar o intervalo efetivo na notificação.
- `packages/coding-agent/src/extensions/subagent/core/concurrency.ts` e `packages/coding-agent/src/extensions/subagent/core/modes.ts` — agrupar tarefas paralelas pela chave `(agent, model, effort, cwd)` e aplicar stagger cache-aware (`NYCODE_SUBAGENT_PREFIX_STAGGER_MS`, padrão `5000` ms, `0` desliga): o 1º item de cada grupo inicia imediatamente; os itens `2..N` do mesmo grupo aguardam o primeiro `message_start` (ou erro/exit) do 1º item ou o timeout de `5000 ms`, o que vier primeiro.

### Contrato

- **`/btw` cacheado:** `complete(model, context, options)` recebe exatamente os mesmos `tools`, `system` e histórico normalizado do último turno da sessão, `cacheRetention: sessionCacheRetention` (nunca `"none"`), e uma mensagem final `user` instruindo resposta breve sem chamadas de ferramenta. Se `r.content` tentar chamar ferramenta, descarta o bloco de tool call e retorna o texto (ou fallback legível).
- **Boundary:** uma linha literal `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__` em `--system-prompt` / `--system-prompt-file` (ou constante exportada `SYSTEM_PROMPT_DYNAMIC_BOUNDARY` no SDK) divide `system` em `[staticBlock (com cache_control), dynamicBlock (sem ou com cache_control independente)]`.
- **Snapshot:** `--system-prompt-snapshot on` (padrão) congela o system prompt da 1ª requisição; `--system-prompt-snapshot off` recalcula a cada sessão/resume.
- **Reload seguro:** `session.reload({ holdOnCacheImpact: true })` retorna `{ applied: boolean; heldReason?: "cache_impact" }`; quando retido, aplica automaticamente no próximo `compact()` ou quando `Date.now() - lastRequestAt > cacheTtlMs`.
- **Stagger:** `staggerKey = `${agent}:${model}:${effort}:${cwd}``; se o grupo tem `length === 1` ou `staggerMs === 0`, atraso é `0 ms`.

### Passos de implementação

1. Refatorar `extensions/ui/btw.ts` para reutilizar o contexto real da sessão (via método dedicado de projeção somente leitura em `AgentSession` em vez de cast inseguro em `ctx.sessionManager`) preservando `tools` e `system` em cache.
2. Implementar `SYSTEM_PROMPT_DYNAMIC_BOUNDARY` / `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__` e `--exclude-dynamic-system-prompt-sections` em `core/system-prompt.ts`, `cli/args.ts` e `packages/ai/src/api/anthropic-messages.ts`.
3. Implementar `--system-prompt-snapshot <on|off>` e `reload({ holdOnCacheImpact: true })` em `core/agent-session.ts` + `core/session-manager.ts`.
4. Atualizar `extensions/claude-compat/commands/agents/loop.ts` com o cálculo cache-aware de `4m45s` para `/loop 5m`.
5. Adicionar coordenação de stagger por chave de prefixo em `extensions/subagent/core/concurrency.ts` e `modes.ts` (sinalizando liberação assim que `runSingleAgent` receber `message_start`).

### Testes

- `packages/coding-agent/test/harness/extensions/ui/btw-cache.test.ts`: verifica que o payload enviado pelo `/btw` tem prefixo `tools` + `system` + `messages[0..n-1]` byte-idêntico ao último turno da sessão e não envia `cacheRetention: "none"`.
- `packages/coding-agent/test/core/system-prompt-snapshot-boundary.test.ts`: testa congelamento de snapshot em `--resume`, descongelamento pós-compactação, `--system-prompt-snapshot off`, divisão exata em `__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__`, `--exclude-dynamic-system-prompt-sections` e `reload({ holdOnCacheImpact: true })`.
- `packages/coding-agent/test/harness/extensions/claude-compat/loop-jitter.test.ts`: testa `/loop 5m` disparando em `285_000 ms` (4m45s) com relógio injetado e preservando intervalos maiores (ex.: `1h`).
- `packages/coding-agent/test/subagent/parallel-stagger.test.ts`: testa 4 tarefas do mesmo agente (worker 0 inicia em `t=0`; workers 1–3 liberam assim que worker 0 emite `message_start`, ou em `5000 ms` se travar) e tarefas de agentes distintos iniciando em paralelo sem espera cruzada.

### Plano de eval (baseline vs candidato)

Conforme `docs/bench/RUNBOOK.md`:

1. **Medição direta de cache hit (`packages/evals/`):** criar `packages/evals/evals/prompt-cache-hygiene.eval.ts` com 2 cenários pareados (`runs-per-variant 3`):
   - **Cenário 1 (`/btw` pós-3 turnos):** comparar `cache_read_input_tokens / total_input_tokens` e custo USD do `/btw` — meta: baseline `0%` hit vs candidato `≥ 80%` hit e custo `≤ 0,20×`.
   - **Cenário 2 (fan-out paralelo de 4 subagentes `Explore`):** comparar soma de `cache_creation_input_tokens` dos 4 filhos — meta: queda `≥ 55%` nos tokens gravados frios (de ~4× para ~1× prefixo) sem regressão de acerto.
2. **Gate de regressão (`bench/`):** rodar `bench-pr` (`tier pr`, Base 42 tarefas) contra `docs/bench/baseline-main` — meta: `PASS` no olhar 1 com razão de custo `≤ 1,00` e `IC90 > -10 pp`.

---

## 10. Critério de aceite

1. `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura ≥ 80% no diff) passam sem erros nem avisos.
2. `/btw` alcança `≥ 80%` de cache hit em sessões quentes e contabiliza seu uso nos totais da sessão.
3. `--system-prompt-snapshot` (default `on`), `SYSTEM_PROMPT_DYNAMIC_BOUNDARY`, `--exclude-dynamic-system-prompt-sections` e `reload({ holdOnCacheImpact: true })` testados e validados.
4. `/loop 5m` agenda a cada `4m45s` (15s antes do TTL 5m) e fan-out paralelo aplica stagger liberando no 1º `message_start` (teto `5000 ms`).
5. `bench-pr` verde (`success`) na Base 42.

---

## 11. Rollback

- **Flags de rollback imediato em runtime:** `--system-prompt-snapshot off` e `NYCODE_SUBAGENT_PREFIX_STAGGER_MS=0` desativam snapshot e stagger sem alterar código.
- **Rollback em código:** cada um dos 4 subcomponentes (`ui/btw.ts`, `agent-session.ts`/`system-prompt.ts`, `loop.ts`, `subagent/core/concurrency.ts`) é independente e pode ser revertido isoladamente dentro do PR 1.4 sem afetar o restante.
