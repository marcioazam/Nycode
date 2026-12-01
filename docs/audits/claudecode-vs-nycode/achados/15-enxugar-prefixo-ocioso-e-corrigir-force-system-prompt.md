# Achado 15 — Enxugar Prefixo Ocioso (`-1.000` a `-1.850` Tokens) e Corrigir `forceSystemPrompt`

## Metadados

| Campo | Valor |
|---|---|
| **Classe** | B (altera system prompt e ferramentas ativas padrão — **exige eval pareada obrigatória** em `bench/` antes de virar padrão) |
| **Prioridade** | P0 |
| **Tamanho** | M |
| **Onda / PR proposto** | Onda 1 — `PR 1.1` (depende de `PR 0.3`) |

---

## O que o Claude Code faz (com evidência)

A auditoria das docs oficiais (`prompt-caching.md`, `tools-reference.md`, `cli-reference.md`) e dos transcritos do benchmark (`comportamento.md` §§3–4) revela duas lições complementares sobre engenharia de prefixo:

1. **Onde o Claude Code já poda ferramentas sem uso ou indisponíveis:**
   - Em `tools-reference.md` (`#lsp-tool-behavior`, `code-intelligence.md`), a ferramenta `LSP` só é exposta quando há servidor/plugin de linguagem configurado.
   - Em `tools-reference.md` (`#glob-tool-behavior`, `#grep-tool-behavior`, `#task-tool-availability`), o CC remove `Glob`/`Grep` em Unix/WSL e omitiu `Task*`/`TodoWrite` em modelos pós-Opus 4.7 (`CHANGELOG.md` `2.1.233`, `2.1.268`) especificamente para economizar contexto.
   - Em `cli-reference.md` (`--bare`), o modo headless mínimo evita carregar extensões/instruções ociosas.
2. **Onde o Claude Code desperdiça prefixo (e por que o `nycode` vence em custo):**
   - Nos transcritos de `cc-vanilla` (`2.1.323`), o CC declara 27 ferramentas em `-p` (`first_request_tokens = 17.515–17.882` em S4/S5/S8), mas o Sonnet 5.5 chama `Bash` em **89%–100%** das vezes (e `0` subagentes em 1.600+ execuções auditadas). Esse prefixo ocioso + TTL 1h faz o CC custar **1,54×–1,68×** mais que o `nycode` em suítes limpas (`2,18×` com S1).

---

## Como o `nycode` faz

A auditoria determinística com `tiktoken o200k_base` sobre `origin/main` (`34ac275fc`) mediu **2.777 tokens `o200k`** de prefixo em `headless-lean` (`-p` de topo) e **5.790 tokens `o200k`** no interativo padrão (`docs-pointer` + 18 tools), descobrindo **cinco vazamentos/desperdícios concretos** no código:

1. **(a) Bug de `forceSystemPrompt` em `headless-lean` e `/add-dir`:**
   - `packages/coding-agent/src/extensions/headless-lean/index.ts:198-202` retorna `{ systemPrompt: \`${event.systemPrompt}\n\n${HEADLESS_PROMPT}\` }` em `before_agent_start`.
   - `packages/coding-agent/src/extensions/claude-compat/commands/session/adddir.ts:72-76` faz o mesmo com `<additional-working-directories>`.
   - Em `packages/coding-agent/src/core/extensions/runner.ts:1470-1472`, qualquer handler que devolva `result.systemPrompt` grava `currentOptions.forceSystemPrompt = result.systemPrompt`. Isso aciona `_installAgentForcedPromptProjection()` (`packages/coding-agent/src/core/agent-session.ts:1928-1943`), que **colapsa todas as `SystemMessage` em um único cabeçalho** — desligando diffs mid-convo de `SystemMessage.sections`, desligando `inline-tools-2026-09-15` e **anulando qualquer seção adicionada por extensões carregadas depois** na ordem de `packages/coding-agent/src/extensions/index.ts`. Como `headless-lean` carrega na linha `:117` e `docs-pointer` na linha `:119`, o `<docs>` completo (**260 `o200k` tok**) vaza em subagentes e provedores não-Anthropic!
2. **(b) Bug de acoplamento em `headlessFloor` (`packages/coding-agent/src/extensions/headless-lean/index.ts:97-102`):**
   - `if (!withContract || !withSkills) return undefined;` exige que **ambos** `CONTRACT` e `SKILLS` estejam presentes. Se o usuário passar `--no-skills` ou não tiver skills visíveis, `headlessFloor` aborta silenciosamente e mantém `contract.md` completo (`250` `o200k` tok) em vez de `headless.md` (`171` tok; `+79` tok desperdiçados). Além disso, `:183` restringe `splitCwd`/`headlessFloor`/`trimDocs` apenas à API `anthropic-messages`.
3. **(c) `monitor` permanece ativo no modo `-p` headless (`-357` `o200k` tok recuperáveis):**
   - `packages/coding-agent/src/extensions/monitor/index.ts:141-144` recusa qualquer chamada quando `!ctx.hasUI` (*"Monitor is unavailable in a session without a UI"*).
   - Mesmo assim, `headlessTools()` (`extensions/headless-lean/index.ts:142-147`) filtra apenas `question` e `plan_mode_complete`, mantendo `monitor` ativo no `-p` e em subagentes: **298 `o200k` tok** do schema JSON (`monitor/index.ts:37-51,134`) + **14 tok** no `<tools>` + **45 tok** no `<rules>` = **357 `o200k` tok** 100% inutilizáveis.
4. **(d) 5 ferramentas `lsp_*` ativas por padrão sem nenhum servidor configurado (`-476` `o200k` tok no interativo):**
   - `packages/coding-agent/src/extensions/lsp/index.ts:679-764` registra `lsp_diagnostics` (46), `lsp_hover` (80), `lsp_definition` (80), `lsp_references` (100) e `lsp_symbols` (45) = **351 `o200k` tok** de schemas + **~125 tok** de snippets/guidelines = **~476 `o200k` tok** em toda sessão interativa, mesmo que `~/.nycode/agent/lsp.json` e `.nycode/lsp.json` não existam (`extensions/lsp/_shared/config/config.ts:123-160`).
5. **(e) `ponytail` `full` consome 48,2% do system prompt `-p` (`649` `o200k` tok) e `run`/`task_stop` sobrepõem `bash` em `-p` (`368` `o200k` tok):**
   - `packages/coding-agent/src/extensions/ponytail/config.ts:12` e `index.ts:248-256`: `DEFAULT_MODE = "full"` injeta **649 `o200k` tok** (`2.884` bytes de `packages/coding-agent/resources/skills/ponytail/SKILL.md`) em **toda sessão**, inclusive `-p` de topo (onde representa `649 / 1.346 = 48,2%` do system prompt!) e subagentes escritores.
   - `packages/coding-agent/src/extensions/run/tool.ts:17-30,122-161`: `run` (**299 `o200k` tok**) e `task_stop` (**69 `o200k` tok**) totalizam **368 `o200k` tok** de schema em `-p` (mais snippet no `<tools>`), com **0 chamadas** em 1.600+ execuções headless auditadas (`comportamento.md` §4.1) e sobreposição direta com `bash.run_in_background` (que já requer `ctx.hasUI === true` em `core/tools/bash.ts:311-325`).

---

## Diferença concreta

| Componente do prefixo | Atual `nycode` (`34ac275fc`) | Proposto | Economia (`o200k_base`) |
|---|---|---|---|
| `forceSystemPrompt` (`headless-lean` / `adddir`) | Colapsa `SystemMessage.sections`, desliga `inline-tools`, vaza `<docs>` (`260` tok em subagentes) | `addPromptSection()` preservando `sections`, diffs mid-convo e `docs-pointer` | `~195–260` tok em subagentes + preserva cache em trocas mid-convo |
| `headlessFloor` sem `<skills>` | No-op silencioso com `--no-skills` (`+79` tok) | Desacopla `CONTRACT` de `SKILLS`; funciona em qualquer provedor | `79` tok com `--no-skills` |
| `monitor` em `-p` / sem UI | Ativo (falha sempre sem UI) | Removido quando `!ctx.hasUI` | **−357 tok** em `-p` e subagentes |
| `lsp_*` sem servidor em `lsp.json` | 5 tools ativas em todo interativo | Inativas por padrão; ativadas só se `lsp.json` tiver servidor habilitado | **−476 tok** no interativo sem LSP |
| `ponytail` em `-p` | `full` (`649` tok = 48,2% do system prompt `-p`) | Opt-in ou versão concisa em `-p` (decidido por A/B pareado) | **−500 a −649 tok** em `-p` |
| `run` + `task_stop` em `-p` de topo | Ativas (`0` usos em 1.600+ runs) | Removidas em `-p` de topo (opt-in via `harness.headless.tools=all`) | **−368+ tok** em `-p` |
| **Total prefixo `-p` de topo** | **2.777 tok** | **~1.350–1.550 tok** (meta `≤ 1.750`) | **−1.200 a −1.400 tok (−43% a −50%)** |
| **Total prefixo interativo (sem LSP)** | **5.790 tok** | **~4.700–5.300 tok** (meta `≤ 4.800` com ponytail conciso) | **−476 a −1.100 tok** |

---

## Benefício

1. **Ampliação imediata da vantagem de custo do `nycode`:** derruba o prefixo `-p` para ~10×–12× menor que o turno 1 do `cc-vanilla` (`17,5k` tokens), economizando em cache write e cache read de **toda** execução headless, CI e benchmark.
2. **Restauração real da infraestrutura de cache do `nycode`:** eliminar `forceSystemPrompt` reativa `SystemMessage.sections`, diffs mid-convo e `inline-tools-2026-09-15` em headless, subagentes e sessões que usam `/add-dir`.
3. **Menos distrações para o modelo:** remove schemas de ferramentas que nunca funcionam sem UI (`monitor`) ou que não têm backend configurado (`lsp_*` sem servidor).

---

## Custo

- **Tokens / turno:** **negativo (economia líquida de `−1.000` a `−1.850` tokens por requisição)**.
- **Latência:** leve redução no TTFT do turno 1 (menos tokens de prefixo para pré-processar) e menos trabalho de regex sobre `payload.system` quando `headlessFloor` migrar para `systemPromptOptions`.
- **Manutenção:** baixa — remove gambiarras de string-concat em `before_agent_start` e substitui pelo mecanismo canônico `addPromptSection` (`extensions/_shared/commands/prompt-options.ts:36-45`).

---

## Riscos

1. **Queda de acerto ao enxugar ou desligar `ponytail` em `-p`:** instruções do `ponytail` (como *"Before you write: read the task and the code it touches"*, *"check edge cases"*, *"run a self-check"*) podem contribuir para o acerto do `nycode` em tarefas difíceis como `Hard 12` (`s8`).
   - *Mitigação:* **nunca** remover cegamente; testar dois candidatos em A/B pareado na Base 42 e no Hard 12 (`k=3`): Candidato A (`ponytail: "off"` em `-p` de topo, mantendo o checklist já existente em `HEADLESS_PROMPT` e `headless.md`) vs Candidato B (`ponytail: "lite"` compacto ~150 tok em `-p`). Só promover o candidato que mantiver acerto sem regressão.
2. **Ordem de execução com `docs-pointer` e `splitCwd`:** ao migrar `headless-lean` para `addPromptSection`, o texto `<headless>` passa a integrar `SystemMessage.sections` (em vez de concatenar no fim depois de `<cwd>`).
   - *Mitigação:* conferir nos testes de payload Anthropic que `splitCwd` continua retirando `<cwd>` do bloco com `cache_control` e movendo-o para o bloco final sem marcador, mantendo prefixo byte-idêntico entre diretórios.
3. **Usuário cria `.nycode/lsp.json` no meio da sessão:** com `lsp_*` inativas inicialmente quando não há `lsp.json`, o usuário precisará ativá-las ao adicionar um servidor.
   - *Mitigação:* `/reload` reavalia `loadLspConfig(ctx)` e ativa as 5 ferramentas via `inline-tools-2026-09-15` sem quebrar o cache do prefixo.
4. **Automação `-p` que explicitamente precise de `run` / `task_stop`:**
   - *Mitigação:* preservado por `harness.headless.tools=all` (`NYCODE_HEADLESS_TOOLS=all`) e `--tools +run,+task_stop`.

---

## Nota de clean-room

Esta especificação é estritamente clean-room. Todos os problemas foram descobertos por auditoria direta do código-fonte e medição `tiktoken` do próprio `nycode` (`34ac275fc`). Nenhuma instrução ou texto de prompt do Claude Code é copiado; o objetivo é justamente preservar a identidade enxuta e superior em custo × benefício do `nycode`.

---

## Spec de execução

### Arquivos a tocar

- `packages/coding-agent/src/extensions/headless-lean/index.ts`:
  - Trocar `{ systemPrompt: ... }` (`:198-202`) por `addPromptSection(event, "headless", HEADLESS_PROMPT_BODY)` (`extensions/_shared/commands/prompt-options.ts:36-45`).
  - Desacoplar `withContract` de `withSkills` em `headlessFloor()` (`:97-102`), aplicando cada transformação de forma independente (e preferencialmente manipulando `event.systemPromptOptions` quando disponível para cobrir todos os provedores, mantendo fallback em `before_provider_request`).
  - Adicionar `"monitor"` a `headlessTools()` (`:142-147`) — vale para todo `!ctx.hasUI` (inclusive subagentes).
  - Adicionar `"run"` e `"task_stop"` a `UNUSED_HEADLESS` (`:150`) para `-p` de topo (respeitando `harness.headless.tools=all`).
- `packages/coding-agent/src/extensions/claude-compat/commands/session/adddir.ts` (`:72-76`):
  - Trocar retorno `{ systemPrompt: ... }` por `addPromptSection(event, "additional_working_directories", ...)` (com fallback `{ systemPrompt }` somente se `addPromptSection` retornar `false`).
- `packages/coding-agent/src/extensions/monitor/index.ts` (`:162-170`):
  - Em `session_start`, desativar `monitor` automaticamente quando `!ctx.hasUI` (além de quando `bash` não está ativo).
- `packages/coding-agent/src/extensions/lsp/index.ts` (`:652-764`):
  - Checar presença de servidores habilitados em `loadLspConfig(ctx)` no `session_start` (evitando prompt interativo de trust no startup se `.nycode/lsp.json` existir sem aprovação — usar helper leve `hasConfiguredLspServers(ctx)` que verifica `~/.nycode/agent/lsp.json` e `.nycode/lsp.json` já aprovado ou existente) e remover `lsp_*` das ferramentas ativas quando não houver servidor configurado.
- `packages/coding-agent/src/extensions/ponytail/index.ts` (`:219-256`) e `config.ts`:
  - Suportar política separada para modo headless (`PONYTAIL_HEADLESS_MODE` / `harness.headless.ponytail`, default a definir pela eval A/B: `"off"` ou `"lite"`), mantendo `DEFAULT_MODE = "full"` no interativo salvo override do usuário (`PONYTAIL_DEFAULT_MODE` ou `config.json`).

### Contrato

1. Nenhuma extensão embutida (`headless-lean`, `adddir`) aciona `forceSystemPrompt` no fluxo padrão: `currentOptions.forceSystemPrompt` permanece `undefined`, preservando `SystemMessage.sections`, diffs mid-convo, `inline-tools-2026-09-15` e `docs-pointer`.
2. Com `--no-skills` em `-p`, `headlessFloor` continua trocando `contract.md` por `headless.md`.
3. Em qualquer sessão `!ctx.hasUI`, `nycode.getActiveTools()` não contém `"monitor"`.
4. Em sessão interativa sem `lsp.json` (ou com todos servidores `enabled: false`), `nycode.getActiveTools()` não contém `lsp_*`. Com servidor habilitado, as 5 tools `lsp_*` ficam ativas.
5. Em `-p` de topo (salvo `harness.headless.tools=all`), `run` e `task_stop` ficam inativas; `ponytail` segue o modo vencedor da eval A/B.
6. Prefixo medido com `tiktoken o200k_base` em projeto vazio: `≤ 1.750` tokens em `-p` de topo e `≤ 4.800` tokens no interativo sem LSP.

### Passos

1. Refatorar `headless-lean/index.ts` e `adddir.ts` para `addPromptSection` e verificar que `forceSystemPrompt` não é mais disparado.
2. Desacoplar `CONTRACT` e `SKILLS` em `headlessFloor` e remover `monitor` em `!ctx.hasUI` + `run`/`task_stop` em `UNUSED_HEADLESS`.
3. Tornar a ativação das 5 ferramentas `lsp_*` condicionada à existência de ao menos 1 servidor habilitado em `lsp.json`.
4. Adicionar chave configurável `harness.headless.ponytail` (`"off" | "lite" | "full"`) em `ponytail/index.ts` e `settings-nycode-schema.ts`.
5. Escrever testes unitários de contagem de tokens, `forceSystemPrompt === undefined`, `splitCwd` intacto e `lsp_*` condicional.
6. Executar a eval pareada (Base 42 + Hard 12) comparando baseline vs Candidato A (`ponytail=off` em `-p`) e Candidato B (`ponytail=lite` em `-p`), registrando resultados em `docs/bench/` antes de fixar o default.

### Testes

- `packages/coding-agent/test/extensions/headless-lean.test.ts`:
  - Confirmar `systemPromptOptions.forceSystemPrompt === undefined` após `before_agent_start` em `-p` e com `/add-dir`.
  - Confirmar que `docs-pointer` (carregado após `headless-lean`) continua operando em subagentes (zero vazamento de `<docs>` completo).
  - Confirmar `headlessFloor` ativo mesmo com `--no-skills` (sem bloco `<skills>`).
  - Confirmar que `monitor`, `run` e `task_stop` são removidas em `-p` de topo e mantidas sob `NYCODE_HEADLESS_TOOLS=all` (exceto `monitor`, que nunca serve sem UI).
  - Confirmar que `splitCwd` continua isolando `<cwd>` no bloco final sem `cache_control`.
- `packages/coding-agent/test/extensions/lsp-lazy-activation.test.ts`:
  - Sem `lsp.json` → `lsp_*` inativas; com servidor habilitado em `lsp.json` → 5 tools `lsp_*` ativas; com servidor `enabled: false` → inativas.
- `packages/coding-agent/test/extensions/ponytail-headless.test.ts`: verifica `PONYTAIL_HEADLESS_MODE` e precedência sobre default em `-p` sem afetar interativo.
- Verificação padrão: `npm run check`, `./test.sh`, `scripts/ci/run-static.sh` (≥ 80% cobertura).

### Plano de eval

**Obrigatório — Classe B (`docs/bench/RUNBOOK.md`).** Nunca rerodar `cc-vanilla` (regra de 2026-11-25); comparar exclusivamente **baseline `nycode`** (`docs/bench/baseline-main`, k12, 42 tarefas, e `sota-2026-11-25/nycode` k3, Hard 12) contra o **candidato `nycode`** na mesma máquina com `flock` no lock do bench:

1. **Medição determinística de prefixo (custo `$0`):**
   - Extrair payload da 1ª requisição (`faux` provider ou snapshot de teste) e medir `tiktoken o200k_base` antes vs depois:
     - Alvo `-p` de topo: `2.777` → **`≤ 1.750` tok** (meta ideal `~1.400` tok).
     - Alvo interativo sem LSP: `5.790` → **`≤ 4.800` tok**.
2. **Ablação pareada em Hard 12 (`s8`, `k=3`, Sonnet 5.5 — onde `ponytail` tem maior chance de influenciar qualidade):**
   - Rodar sob trava única (`docs/bench/RUNBOOK.md:499-502`):
     - Braço 1 (Candidato A: `ponytail=off` em `-p` + cortes `monitor`/`run`/`task_stop` + fix `forceSystemPrompt`): `flock "${BENCH_STATE:-$HOME/.local/state/bench}/lock" python3 bench/run.py run --arm nycode --tier hard --model claude-sonnet-5-5 --budget-usd 4 --jobs 6 --out <dir-A>`
     - Braço 2 (Candidato B: `ponytail=lite` em `-p`, se Candidato A perder > 1 execução em S8): mesmo comando com `--out <dir-B>`.
   - Comparar contra `sota-2026-11-25/nycode` (`35/36`, `$1,699`) e contra a referência guardada `hard-2026-11/cc-vanilla` (`36/36`, `$2,622`) via `python3 bench/run.py scoreboard`.
   - **Critério de aprovação S8:** acerto `≥ 35/36` (limite inferior IC90 pareado `> -10 pp`, idealmente `≥ 0`), razão de turnos `≤ 1,05`, custo total `≤ 0,95×` baseline (`≤ $1,61`).
3. **Gate oficial Base 42 (`bench-pr` sequencial, `docs/bench/RUNBOOK.md:160-182`):**
   - `bench-pr.sh --pr <N>` (teto `BENCH_PR_BUDGET=12`, `--jobs 6`, modelo `claude-sonnet-5-5`) contra `docs/bench/baseline-main` (`k12`, `$1,552`, `first_request_tokens = 7.769`).
   - **Critério de aprovação Base 42:** `bench-pr` `PASS` (IC90 pareado > `-10 pp`, segurança 100%, razão de turnos `≤ 1,05`, **razão de custo `≤ 0,95×`** baseline e redução visível em `first_request_tokens`).
4. **Registro:** salvar resumo em `docs/bench/` citando os dois diretórios e o vencedor (`off` vs `lite`) antes de habilitar o default em `main`.

---

## Critério de aceite

1. `forceSystemPrompt` não é mais ativado por `headless-lean` nem `/add-dir`; `SystemMessage.sections`, diffs mid-convo, `inline-tools-2026-09-15` e `docs-pointer` funcionam integralmente em `-p`, subagentes e sessões com `/add-dir`.
2. `headlessFloor` atua mesmo com `--no-skills`.
3. `monitor` é removido sem UI; `lsp_*` ficam inativas sem servidor configurado em `lsp.json`; `run`/`task_stop` ficam inativas em `-p` de topo (opt-in via `harness.headless.tools=all`).
4. Prefixo medido com `tiktoken o200k_base` cai para `≤ 1.750` tok em `-p` e `≤ 4.800` tok no interativo sem LSP.
5. Eval pareada em Hard 12 (`s8` k3) e gate `bench-pr` Base 42 passam integralmente com custo `≤ 0,95×` baseline e zero regressão de acerto/segurança.
6. `npm run check` e `./test.sh` verdes.

---

## Rollback

- Em runtime sem deploy: `NYCODE_HEADLESS_TOOLS=all` restaura `run`/`task_stop`; `PONYTAIL_HEADLESS_MODE=full` restaura `ponytail full` em `-p`; `NYCODE_HEADLESS_LEAN=0` desliga todo `headless-lean`.
- Em código: `git revert <sha>` devolve o comportamento anterior sem impacto em sessões persistidas.
