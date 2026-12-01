# Backlog Priorizado de Oportunidades (`Classe A` primeiro, depois `Classe B` por Benefício/Custo)

> **Estado**: 100% documental — **nenhum item foi implementado no `nycode`**. Cada item abaixo depende de aprovação explícita do dono, item a item, antes de virar PR de código.

## 1. Classe A — Custo Zero em Tokens, Zero Mudança de Prompt/Schema/Loop, Sem Dep Nova (`9` Achados)

Todos os itens abaixo mantêm `0` tokens extras por turno (o Achado `07` reduz `-446` tok em headless e o Achado `06` reduz custo de cache-write `2×` em subagentes efêmeros), não alteram o comportamento nominal do modelo e não exigem rodada paga de eval em `bench/` (validados por testes determinísticos e, onde aplicável, `bench/contract/speed.py`).

| Ordem | ID | Achado | Ação | Prioridade | Tokens/turno | Tamanho | Onda | Arquivos-alvo no `nycode` |
|---:|---|---|---|---|---:|:---:|:---:|---|
| 1 | `A-01` | [03 — Guard Git destrutivos, one-liners e segredos em Bash](achados/03-guard-git-destrutivos-e-segredos-bash.md) | `MELHORAR existente` | `P1` | `0` | `M` | Onda 1 | `packages/coding-agent/src/core/permissions/guard/{decide,bash/rules,shlex}.ts` |
| 2 | `A-02` | [06 — Subagente `cacheRetention: "short"`, TOCTOU `modeEpoch` e `session-scratch`](achados/06-subagente-cache-short-toctou-e-scratch.md) | `MELHORAR existente` | `P1` | `0` (`-50%` cache write filhos) | `M` | Onda 1 | `packages/coding-agent/src/extensions/subagent/`, `core/permissions/gate.ts` |
| 3 | `A-03` | [04 — Scanner de escrita na memória e `STANDING.md`](achados/04-memoria-scanner-escrita-e-standing.md) | `MELHORAR existente` | `P1` | `0` | `P` | Onda 1 | `packages/coding-agent/src/extensions/memory/index.ts` |
| 4 | `A-04` | [05 — MCP: ordenação determinística cache-safe, override fail-closed e redação pré-spill](achados/05-mcp-ordenacao-cache-override-e-redacao.md) | `MELHORAR existente` | `P1` | `0` | `M` | Onda 1 | `packages/mcp/src/input-schema.ts`, `packages/coding-agent/src/extensions/mcp/{index,config,tools,log}.ts` |
| 5 | `A-05` | [01 — `/context` observacional com mapa proporcional e `/context injections`](achados/01-context-view-diagnostico-observacional.md) | `MELHORAR existente` | `P1` | `0` | `P` | Onda 1 | `packages/coding-agent/src/extensions/context-usage/index.ts` |
| 6 | `A-06` | [02 — `/btw` interativo com streaming, largura total e handoff](achados/02-btw-streaming-overlay-e-handoff.md) | `MELHORAR existente` | `P1` | `0` | `P` | Onda 1 | `packages/coding-agent/src/extensions/ui/btw.ts`, `src/core/keybindings.ts` |
| 7 | `A-07` | [07 — Ocultar `question` em headless (`-446` tok), `prepareArguments` e `ponytail` `session_tree`](achados/07-question-headless-ux-e-ponytail-tree.md) | `MELHORAR existente` | `P2` | `0` (`-446` headless) | `PP` | Onda 1 | `packages/coding-agent/src/extensions/question/`, `extensions/ponytail/index.ts` |
| 8 | `A-08` | [09 — Fila ordenada de edição anti-deadlock, `GIT_OPTIONAL_LOCKS=0` e watchdog SSE](achados/09-edit-fila-ordenada-git-locks-e-sse.md) | `MELHORAR existente` | `P2` | `0` | `P` | Onda 1 | `packages/coding-agent/src/core/tools/edit.ts`, `packages/ai/src/utils/retry.ts` |
| 9 | `A-09` | [08 — Primitivos TUI puros (`MaskedInput`, clique passivo OSC 8, `contentRows`, Mermaid lazy)](achados/08-tui-primitivos-seguros-e-mermaid.md) | `ADOTAR ideia (clean-room)` | `P2` | `0` (UI pura) | `M` | Onda 1 | `packages/tui/src/`, `packages/coding-agent/src/extensions/code-blocks/` |

## 2. Classe B — Ordenados por Razão Benefício / Custo (`11` Achados — Todos Exigem Eval Pareado)

Todos os itens abaixo tocam prompt, schema, `tool_result`, loop de execução, compactação ou introduzem novo protocolo/dependência. Nenhum pode ser mesclado sem passar pelo eval pareado especificado no respectivo documento (`packages/evals/` e/ou `bench/`, sem rerodar referências guardadas `cc-vanilla`/`pi-vanilla`).

| Ordem | ID | Achado | Ação | Prioridade | Delta Tokens/turno (`o200k_base`) | Tamanho | Onda | Eval obrigatório |
|---:|---|---|---|---|---:|:---:|:---:|---|
| 10 | `B-01` | [14 — `/goal`: `Verify command` trust-gated, caps tempo/idle e auditor isolado](achados/14-goal-verify-command-e-auditor-isolado.md) | `MELHORAR existente` | `P1` | `0` fixo (economiza idas ao juiz; auditor opt-in) | `M` | Onda 2 | `packages/evals/` + `bench/` (`--tier pr`) |
| 11 | `B-02` | [13 — `lsp`: contrato de honestidade `verdict`, `HOOK_WALL_BUDGET_MS` e ações extras](achados/13-lsp-honestidade-budget-e-acoes.md) | `MELHORAR existente` | `P1` | `+40..80` tok no schema `lsp` | `M` | Onda 2 | `packages/evals/` + `bench/` (`--tier hard`) |
| 12 | `B-03` | [10 — `web`: Readability/Markdown, cache `O_NOFOLLOW`/`0o600` paginado e busca plugável](achados/10-web-extracao-cache-e-busca-plugavel.md) | `ADICIONAR capacidade` | `P1` | `+120..220` tok (sob demanda/configurável) | `G` | Onda 2 | `packages/evals/` + `bench/` (`--tier pr`) |
| 13 | `B-04` | [11 — Indexação FTS5 pós-`tool_result` grande e `<context_mode_state>` pós-compactação](achados/11-context-mode-fts5-pos-tool-result.md) | `ADOTAR ideia (clean-room)` | `P1` | `+180..250` tok schema; **economiza milhares** em saídas longas | `M` | Onda 2 | `bench/` (`--tier pr` + `--tier hard`) |
| 14 | `B-05` | [15 — Subagente: `timeout_ms` + deadline steer, ceiling monotônico, `outbox`, pool `nested` e `structured_output`](achados/15-subagente-deadline-ceiling-outbox-e-structured.md) | `MELHORAR existente` | `P1` | `+60..110` tok no schema `subagent` | `G` | Onda 2 | `packages/evals/` + `bench/` (`--tier hard`) |
| 15 | `B-06` | [17 — `plan-mode`: latch `framingDelivered`, snapshot anti-drift e perfis por fase](achados/17-plan-mode-latch-cache-drift-e-perfis.md) | `MELHORAR existente` | `P2` | **Reduz** tokens repetidos entre turnos em `plan-mode` | `P` | Onda 2 | `packages/evals/` + `bench/` (`--tier pr`) |
| 16 | `B-07` | [18 — `find`/`grep` TS puro: guarda anti-wildcard, `[modified in git]`, `exclude` e cursor](achados/18-find-grep-guardas-git-e-paginacao.md) | `ADOTAR ideia (clean-room)` | `P2` | `+25` tok nos schemas `find`/`grep` | `P` | Onda 2 | `bench/` (`--tier pr` + `--tier hard`) |
| 17 | `B-08` | [19 — Scanner pós-`read`, guarda anti-encolhimento `>60%` e índice FTS5 `node:sqlite` na memória](achados/19-protecao-injecao-read-encolhimento-e-fts5-memoria.md) | `ADOTAR ideia (clean-room)` | `P2` | `+20..35` tok (parâmetro de busca FTS5) | `M` | Onda 3 | `packages/evals/` + `bench/` (segurança S1 + S8) |
| 18 | `B-09` | [16 — `codemode`: mapa `payloads`, Speculative PTC, preflight TS e `resumeFromRunId`](achados/16-codemode-payloads-ptc-especulativo-e-replay.md) | `ADOTAR ideia (clean-room)` | `P2` | `+35` tok quando `codemode` ativo | `G` | Onda 3 | `packages/evals/` + `bench/` (`--tier hard`) |
| 19 | `B-10` | [12 — Compressão seletiva em camadas (*tier-1*) preservando prefix cache](achados/12-billion-context-compressao-seletiva-camadas.md) | `ADOTAR ideia (clean-room)` | `P2` | `+110..190` tok tools + nudges condicionais | `G` | Onda 3 | `bench/` (`--tier hard` + sessões longas) |
| 20 | `B-11` | [20 — Modo servidor ACP (`nycode --mode acp`) para IDEs e ponte CLI externa](achados/20-modo-servidor-acp-e-ponte-cli-externo.md) | `ADICIONAR capacidade` | `P3` | `0` tok no prompt (novo transporte/protocolo) | `G` | Onda 3 | Suíte de contrato ACP + `packages/evals/` |
