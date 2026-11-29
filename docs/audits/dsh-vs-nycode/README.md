# Auditoria Comparativa: `deepseek-harness` (`dsh`) vs `nycode`

Auditoria técnica (a fase de auditoria não alterou código do `nycode` nem executou código do `dsh`; a implementação dos achados está em [implementacao.md](implementacao.md), com o estado dos gates da PR `#454` e o prompt de retomada no fim daquele arquivo) comparando o `deepseek-harness` (`dsh-v0.2.3-alpha.2`) contra o `nycode` (`docs/PRD.md` — harness de código leve, binário único e melhor custo x assertividade). Concluída com **100% de leitura verificada** de todas as linhas válidas de código, testes, benchmarks, scripts, CI, patches e manifests de ambos os repositórios, e **100% de comparação bilateral** (`dsh -> nycode` e `nycode -> dsh`).

## Identificação das fontes

- **`dsh` (`~/source/dsh-ref`)**: clone raso da tag `dsh-v0.2.3-alpha.2`, commit `4b399c39a6d1479cd84ca591b4d7c88e24d38a96` (licença MIT em `LICENSE:1-21`). Arquivos de instrução/automação (`.claude/`, `.agents/`, `AGENTS.md`, `CLAUDE.md`) vetados integralmente via `presente-de-grego`.
- **`nycode` (worktree isolada `/home/marcio/source/nycode-audit-dsh`)**: branch `docs/dsh-vs-nycode-audit` (`00fed2ae6150` na base do audit / `84793c294b43` em `main`).

## Método

1. **Coleta 100% verificável nos dois repositórios**: leitura completa linha a linha (`337` shards = `222` `dsh` + `115` `nycode`, **2.860.082 linhas** em **15.158 arquivos** válidos entre `dsh` e `nycode`), com registro por chunk nos logs e partição matemática exata contra `git ls-files` (`9.372 + 13.577 == 22.949` no `dsh`; `5.786 + 1.391 == 7.177` no `nycode`) em [cobertura-leitura.md](cobertura-leitura.md). Os **6160 arquivos não-código** dentro das 4 árvores do `dsh` têm escopo detalhado no inventário.
2. **Inventário e comparação 100% bilaterais**:
   - `dsh -> nycode`: mapeamento integral dos **8.124** arquivos da Fase 1 em `packages/`, `apps/`, `native/` e `python/` (**8.113** excluindo os `11` gerados) em [inventario.md](inventario.md), inventário complementar dos **605** arquivos de `benchmarks/`, `scripts/`, `.github/`, `patches/`, `<raiz>`, `vendor/cordis/src/` e manifests nativos em [inventario-complementar-dsh.md](inventario-complementar-dsh.md), e comparação de **100%** dos **417** pacotes/alvos do `dsh` em [comparacao-pacotes.md](comparacao-pacotes.md).
   - `nycode -> dsh`: comparação reversa integral de **100%** dos **5.786** arquivos válidos do `nycode` (`1.034.628` linhas) em [comparacao-reversa-nycode.md](comparacao-reversa-nycode.md).
3. **Medição estática de tokens (`o200k_base`)**: censo reproduzível dos system prompts, tool schemas, presets/modos (`standard`, `ptc`, `cordis`, `minimal`) e baselines do `nycode` (`puro`, `headless-lean`, `interativo`) ([censo.md](censo.md)).
4. **Classificação conservadora (Fase 3)**:
   - **Classe A**: custo zero de tokens e zero alteração em prompt, schema, seleção de modelo ou comportamento nominal.
   - **Classe B**: gasta tokens, mexe em prompt/tool schema/loop ou altera assertividade; **exige eval antes de adotar** (inclusive qualquer cogitação de Cordis).
   - **Classe C**: pior, já coberto pelo `nycode` ou fora do escopo do PRD.

## Resumo executivo e contagens

| Classificação | Quantidade principal | Escopo nos `417` alvos `dsh` | Regra de decisão |
|---|---:|---:|---|
| **Classe A** | **19** achados | `33` pacotes/alvos relacionados | Adotar via PRs enxutos e independentes com `./test.sh` + cobertura >= 80% no diff (`0` eval de modelo necessário). |
| **Classe B** | **15** achados | `40` pacotes/alvos relacionados | Só avançar após eval comparativo controlado em `packages/evals` ou `bench/` mantendo referências guardadas sem re-execução. |
| **Classe C** | **16** categorias | `344` pacotes/alvos (`82,5%` dos alvos) | Rejeitar; `nycode` já supera ou o recurso (Cordis, Electron/Web UI, Office, CUA, cron no Turno 1, conectores IM, upload DeepSeek, SEA/patches `pnpm`) viola `docs/PRD.md`. |
| **Total** | **50** itens (`34` no backlog + `16` categorias rejeitadas) | **417** alvos `dsh` + **5.786** arq. `nycode` | `diff` restrito a `docs/audits/dsh-vs-nycode/`. |

### Destaques principais

- **Orçamento de Turno 1 e modos**: o `nycode` vence com margem larga em concisão (`3.802` toks em headless / `6.508` toks no interativo contra `8.182–8.676` toks no `dsh` `standard`/`ptc`/`cordis`), principalmente por carregar `codemode` e `tool_search` sob demanda (`model-only`) em vez de declarar `schedule_*`, `office_*`, `plugin_manager` e `workflow` desde o Turno 1.
- **Vantagens claras de Classe A no `dsh` (19 achados)**: pool paralelo `maxParallelToolCalls=10` com barreiras exclusivas (`01`), sandbox OS real no kernel com raízes canônicas e diagnóstico de runner (`02`), escrita atômica (`03`), lease e flush pré-tool/LLM (`04`), TTL de `spill` (`05`), redatores consentidos (`06`), controlador `process-shutdown` de 5s (`17`), hardening Git de worktrees (`18`), contenção de erro + cap em spill streaming (`19`), `waitResolvers` sem polling + cap UTF-8 (`20`), guarda de versão futura/reescrita atômica de sessão (`21`), sanitização ANSI/bidi + pin `user` de título (`22`), redação de segredos MCP (`23`), cerca `{pid, started}` + `CREATE_SUSPENDED` Win32 (`24`), servidor HTTP/SSE de falhas offline (`25`), política `ALL_PROXY`/loopback (`26`), busca fuzzy NFKD/CJK na TUI (`27`), guardas determinísticos `--max-old-space-size=128` e retenção pós-GC contra `SlicedString` V8 (`33`) e validação de links/âncoras Markdown + limpeza `*_PROXY` no Vitest + catraca AST de `catch` vazio (`34`).
- **Apostas de alto retorno Classe B que dependem de eval (15 achados)**: pruner pré-compactação + replay no cache (`07`), isolamento estrito de `system[0]` vs cauda (`08`), spill estruturado em buscas + offload visual (`09`), `subagent_fork` para reuso de KV cache (`10`), retry em `EMPTY_RESPONSE` + anti-loop (`11`), preset `minimal` + PTY `OSC 133;D` (`12`), promoção em timeout `bash` (`13`), DAG+CAS em `team` (`14`), busca FTS5 `deferred` (`15`), guarda estrita `next()` sem Cordis (`16`), cursor delta/supressão pós-stop/wakeups em `run` (`28`), rota `/anthropic` em `deepseek-flash` + calculadora visual V4.1 (`29`), `ENV_OVERRIDES` + preâmbulo 1-linha PS (`30`), `structured_output` + `omitClosingText` em subagentes (`31`) e estimador unificado + delta ancorado em `usage` (`32`).

## Índice da documentação

- **Inventário, cobertura e comparação bilateral (`100%`)**:
  - [cobertura-leitura.md](cobertura-leitura.md) — prova verificável de 100% de leitura e partição exata `git ls-files` (`337` shards, `15.158` arquivos, `2.860.082` linhas nos dois repositórios).
  - [comparacao-pacotes.md](comparacao-pacotes.md) — índice das `70` comparações em `comparacao/<grupo>.md` cobrindo `100%` dos `417` pacotes e alvos `dsh -> nycode`.
  - [comparacao-reversa-nycode.md](comparacao-reversa-nycode.md) — índice da comparação reversa `nycode -> dsh` cobrindo `100%` dos `5.786` arquivos válidos do `nycode` em `comparacao-nycode/*.md`.
  - [inventario.md](inventario.md) — mapeamento Fase 1 (`8.124` arquivos em `64` subarquivos `inventario/*.md`).
  - [inventario-complementar-dsh.md](inventario-complementar-dsh.md) — inventário individual dos `605` arquivos complementares lidos no `dsh` (`benchmarks/`, `scripts/`, `.github/`, `patches/`, `<raiz>`, `vendor/cordis/src/` e manifests nativos).
  - [censo.md](censo.md) — medições reproduzíveis `tiktoken` (`o200k_base`) do Turno 1, catálogo de `78` tools do `dsh` e `25` tools do `nycode`.
- **Decisões e priorização**:
  - [matriz.md](matriz.md) — matriz técnica por subsistema/área com citações `arquivo:linha`.
  - [backlog.md](backlog.md) — tabela priorizada (`19` Classe A primeiro, depois `15` Classe B).
  - [implementacao.md](implementacao.md) — estado da implementação de cada achado, chaves `experimental.*` e itens adiados.
  - [rejeitados.md](rejeitados.md) — `16` categorias Classe C (`C01..C16`) cobrindo `344` alvos com justificativa concreta.
  - [fontes.md](fontes.md) — buscas web, documentação oficial, commits e lacunas registradas.
- **Achados Classe A (`01–06`, `17–27`, `33–34`)**:
  - [01 — Pool de concorrência com barreiras no `agent-loop`](achados/01-pool-concorrencia-barreiras-tools.md)
  - [02 — Sandbox de SO (`bwrap`, Landlock, Seatbelt, primitivas e adendos Win32)](achados/02-sandbox-os-bwrap-landlock-seatbelt.md)
  - [03 — Escrita atômica e locks no tool `write`](achados/03-escrita-atomica-fs-locks.md)
  - [04 — Flush pré-tool/pré-LLM e lease exclusivo de sessão](achados/04-checkpoint-flush-lease-sessao.md)
  - [05 — Limpeza com TTL (30 dias) e diretório `0o700` para spill/temp](achados/05-limpeza-ttl-arquivos-spill-temp.md)
  - [06 — Guardião de telemetria estrito (`FEEDBACK_ONLY`) e redatores](achados/06-telemetria-consentida-por-feedback.md)
  - [17 — Controlador de encerramento delimitado por timeout (`5s`) e duplo sinal](achados/17-controlador-encerramento-delimitado.md)
  - [18 — Hardening Git (`GIT_*` limpos, `hooksPath=/dev/null`, filtros) em worktree](achados/18-hardening-git-worktree-subagent.md)
  - [19 — Contenção de erro no `WriteStream` e teto de bytes em spill](achados/19-contencao-erro-limite-spill.md)
  - [20 — `waitResolvers` sem polling e teto UTF-8 no `RunRegistry`](achados/20-wait-resolvers-e-teto-bytes-run.md)
  - [21 — Guarda contra versão futura e reescrita atômica em `SessionManager`](achados/21-guarda-versao-futura-migracao-sessao.md)
  - [22 — Sanitização `OSC`/`CSI`/`ESC`/bidi e fixação `user` de título](achados/22-sanitizacao-controle-titulo-e-pin-usuario.md)
  - [23 — Redação de segredos resolvidos em erros de transporte e `isError` MCP](achados/23-redacao-segredos-erros-mcp.md)
  - [24 — Cerca `{pid, started}`, `detached` em `execCommand` e `CREATE_SUSPENDED` Win32](achados/24-cerca-pid-start-time-e-win-job-suspenso.md)
  - [25 — Servidor HTTP/SSE loopback determinístico para injeção de falhas em testes](achados/25-servidor-falhas-http-sse-testes.md)
  - [26 — Política pura de proxy (`ALL_PROXY`, loopback estrito, lowercase vazio)](achados/26-politica-proxy-http-loopback-all-proxy.md)
  - [27 — Dobramento NFKD de diacríticos, letras cortadas e fronteira CJK na busca TUI](achados/27-dobramento-diacriticos-cjk-busca-tui.md)
  - [33 — Guardas determinísticos de teto de heap V8 (`128 MB`) e retenção pós-GC (`SlicedString`)](achados/33-guardas-teto-heap-retencao-pos-gc-benchmarks.md)
  - [34 — Validação de links/âncoras Markdown em `check-refs.py`, limpeza de `*_PROXY` no Vitest e catraca `catch` vazio](achados/34-validacao-links-markdown-proxy-vitest-e-catch-vazio.md)
- **Achados Classe B (`07–16`, `28–32`)**:
  - [07 — Pruner de `tool/result` pré-compactação e sumarização com replay no cache](achados/07-compaction-cache-prefix-e-pruner.md)
  - [08 — Isolamento do prefix cache para `memory`, regras e `plan-mode`](achados/08-isolamento-prefix-cache-injecoes-dinamicas.md)
  - [09 — Spill em `grep`/`find`, orçamento unificado e offload reativo de imagens](achados/09-spill-orcamento-grep-find-e-offload-imagens.md)
  - [10 — `subagent_fork` com herança de histórico pai para reuso de KV cache](achados/10-subagent-fork-reuso-kv-cache.md)
  - [11 — Lembrete anti-repetição `[3,5,8]` e retry em `EMPTY_RESPONSE`](achados/11-guarda-repeticao-tool-e-retry-resposta-vazia.md)
  - [12 — Experimento preset minimal (2 tools), PTY persistente e prontidão `OSC 133;D`](achados/12-preset-minimal-pty-persistente.md)
  - [13 — Promoção automática de timeout no `bash` para job em background](achados/13-promocao-automatica-timeout-bash-jobs.md)
  - [14 — DAG `blockedBy` e CAS por revisão no board `subagent/team`](achados/14-dag-dependencias-cas-task-board-team.md)
  - [15 — Busca FTS5 SQLite cross-session sob demanda (`deferred`)](achados/15-busca-fts5-sessoes-sob-demanda.md)
  - [16 — Arquitetura Cordis vs `ExtensionRunner` (não migrar; guarda estrita `next()`)](achados/16-arquitetura-cordis-vs-extensoes.md)
  - [28 — Cursor delta em `run tail`, supressão pós-`stopRequested` e `maxConsecutiveWakes`](achados/28-cursor-delta-e-dedup-avisos-run.md)
  - [29 — Rota `/anthropic` para `deepseek-flash` (`in-history` + `addition-only`) e visão V4.1](achados/29-deepseek-flash-anthropic-cache-e-visao-v41.md)
  - [30 — Higiene não interativa `ENV_OVERRIDES` e preâmbulo PowerShell sem `\n`](achados/30-higiene-env-bash-e-preambulo-pwsh.md)
  - [31 — `structured_output` escopado por filho, `omitClosingText` e `X_OK` em subagentes](achados/31-structured-output-e-dedup-subagent.md)
  - [32 — Estimador único de tokens e projeção por delta assinado sobre âncora `usage`](achados/32-estimador-unificado-e-delta-ancorado-contexto.md)
