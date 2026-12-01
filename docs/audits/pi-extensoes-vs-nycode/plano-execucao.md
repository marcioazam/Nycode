# Plano de Execução Futuro (Ondas, Dependências e PRs)

> **Escopo**: plano de execução proposto para depois que o dono aprovar os itens um a um. **Nenhuma mudança de código foi aplicada ao `nycode` nesta entrega.**

## 1. Estratégia em 3 Ondas

1. **Onda 1 — Vitórias Rápidas Classe A (`9` achados, `0` tokens extras, alto ROI imediato)**:
   - Foco em endurecimento de segurança (`guard`, `memory`, `mcp`, `gate` anti-TOCTOU), redução real de gasto (`cacheRetention: "short"` em subagentes, `-446` tok ao ocultar `question` em headless) e observabilidade/ergonomia pura (`/context`, `/btw`, primitivos TUI).
   - Os PRs puramente visuais (`A-06` `/btw` UI e `A-09` primitivos TUI em `packages/tui` + `extensions/ui`) caem na classe **não-funcional** do `bench/classify/affects.py` (sem rodada de benchmark paga), enquanto os PRs de guard/mcp/subagent entram na fila única de `bench-pr` um por vez.
2. **Onda 2 — Melhorias Classe B em TypeScript Puro de Alto ROI (`7` achados)**:
   - Foco nos ganhos de assertividade e economia líquida de contexto: `/goal` com pré-gate determinístico (`B-01`), `lsp` honesto com budget (`B-02`), `web` Readability/cache/busca (`B-03`), FTS5 pós-`tool_result` (`B-04`), subagentes deadline/ceiling/outbox (`B-05`), `plan-mode` anti-drift (`B-06`) e `find`/`grep` TS puro (`B-07`).
   - Cada PR roda isolado com eval pareado em `packages/evals/` e/ou `bench/` (gate sequencial: limite inferior IC90 `> -10 pp`, custo `<= 1,10`, turnos `<= 1,10`, segurança limpa; sem rerodar referências guardadas `cc-vanilla`/`pi-vanilla`).
3. **Onda 3 — Evoluções Classe B Estruturais e Opcionais (`4` achados)**:
   - Scanner pós-`read` + FTS5 memória (`B-08`), Speculative PTC e `payloads` no `codemode` (`B-09`), compressão em camadas *tier-1* (`B-10`, condicionada aos resultados empíricos de `B-04`!) e modo servidor ACP para IDEs (`B-11`).

## 2. Grafo de Dependências entre Ondas e Achados

```mermaid
flowchart TD
    A01["A-01 Guard Git/Bash (03)"] --> B08["B-08 Scanner Read + FTS5 Memoria (19)"]
    A02["A-02 Subagente Short Cache + TOCTOU (06)"] --> B05["B-05 Subagente Deadline/Outbox/Ceiling (15)"]
    A03["A-03 Memoria Scanner Escrita + STANDING (04)"] --> B08
    A04["A-04 MCP Cache-Safe + Redacao Spill (05)"] --> B03["B-03 Web Readability + Cache + Busca (10)"]
    A05["A-05 /context Observacional (01)"] --> B04["B-04 FTS5 pos-tool_result (11)"]
    B04 --> B10["B-10 Compressao Camadas Tier-1 (12)"]
    A06["A-06 /btw Streaming + Handoff (02)"]
    A07["A-07 Question Headless + Ponytail Tree (07)"]
    A08["A-08 Edit Fila Ordenada + SSE Watchdog (09)"] --> B02["B-02 LSP Honestidade + Budget + Acoes (13)"]
    A09["A-09 TUI Primitivos + Mermaid (08)"]
    B01["B-01 /goal Verify Command + Auditor (14)"]
    B06["B-06 plan-mode Latch + Drift (17)"]
    B07["B-07 find/grep Guardas + Cursor (18)"]
    B05 --> B09["B-09 Codemode Payloads + Speculative PTC (16)"]
    A01 --> B11["B-11 Modo Servidor ACP + Ponte CLI (20)"]
```

## 3. Fatiamento Recomendado em PRs Atômicos (1 Preocupação por PR)

Respeitando a regra de fila única do `bench-pr` (`docs/bench/RUNBOOK.md`) e os limites de estrutura (`<= 800` linhas/arquivo, `<= 7` arquivos de código/diretório):

| PR | Onda | Achado(s) | Tipo `bench-pr` | Gates obrigatórios |
|---|---|---|---|---|
| `PR-01` | Onda 1 | `A-01` ([03](achados/03-guard-git-destrutivos-e-segredos-bash.md)) | Funcional | `npm run check`, `./test.sh`, `scripts/ci/local.sh`, `bench-pr` (foco segurança S1) |
| `PR-02` | Onda 1 | `A-02` ([06](achados/06-subagente-cache-short-toctou-e-scratch.md)) | Funcional | `npm run check`, `./test.sh`, `bench-pr` (validar queda de custo em subagentes) |
| `PR-03` | Onda 1 | `A-03` ([04](achados/04-memoria-scanner-escrita-e-standing.md)) | Funcional | `npm run check`, `./test.sh`, testes unitários de injection/BiDi/segredos, `bench-pr` |
| `PR-04` | Onda 1 | `A-04` ([05](achados/05-mcp-ordenacao-cache-override-e-redacao.md)) | Funcional | `npm run check`, `./test.sh`, `mcp-conformance`, `bench-pr` |
| `PR-05` | Onda 1 | `A-05` ([01](achados/01-context-view-diagnostico-observacional.md)) | Funcional (`context-usage`) | `npm run check`, `./test.sh`, `bench-pr` |
| `PR-06` | Onda 1 | `A-06` ([02](achados/02-btw-streaming-overlay-e-handoff.md)) + `A-09` ([08](achados/08-tui-primitivos-seguros-e-mermaid.md)) | Não-funcional (UI pura) | `npm run check`, `./test.sh`, `tmux` interactive-testing, `bench-pr` sem rodada |
| `PR-07` | Onda 1 | `A-07` ([07](achados/07-question-headless-ux-e-ponytail-tree.md)) + `A-08` ([09](achados/09-edit-fila-ordenada-git-locks-e-sse.md)) | Funcional | `npm run check`, `./test.sh`, `bench-pr` |
| `PR-08` | Onda 2 | `B-01` ([14](achados/14-goal-verify-command-e-auditor-isolado.md)) | Funcional + Eval | `packages/evals/` + `bench-pr` |
| `PR-09` | Onda 2 | `B-02` ([13](achados/13-lsp-honestidade-budget-e-acoes.md)) | Funcional + Eval | `packages/evals/` + `bench/run.py --tier hard` + `bench-pr` |
| `PR-10` | Onda 2 | `B-03` ([10](achados/10-web-extracao-cache-e-busca-plugavel.md)) | Funcional + Eval | `packages/evals/` + testes SSRF/O_NOFOLLOW + `bench-pr` |
| `PR-11` | Onda 2 | `B-04` ([11](achados/11-context-mode-fts5-pos-tool-result.md)) | Funcional + Eval | `bench/run.py --tier pr` e `--tier hard` (medir economia de tokens e acerto) |
| `PR-12` | Onda 2 | `B-05` ([15](achados/15-subagente-deadline-ceiling-outbox-e-structured.md)) | Funcional + Eval | `packages/evals/` + testes anti-deadlock + `bench-pr` |
| `PR-13` | Onda 2 | `B-06` ([17](achados/17-plan-mode-latch-cache-drift-e-perfis.md)) + `B-07` ([18](achados/18-find-grep-guardas-git-e-paginacao.md)) | Funcional + Eval | `packages/evals/` + `bench-pr` |
| `PR-14` | Onda 3 | `B-08` ([19](achados/19-protecao-injecao-read-encolhimento-e-fts5-memoria.md)) | Funcional + Eval | Testes injection/encolhimento/FTS5 + `bench-pr` |
| `PR-15` | Onda 3 | `B-09` ([16](achados/16-codemode-payloads-ptc-especulativo-e-replay.md)) | Funcional + Eval | `packages/codemode` + `packages/durable` + `bench/run.py --tier hard` |
| `PR-16` | Onda 3 | `B-10` ([12](achados/12-billion-context-compressao-seletiva-camadas.md)) | Funcional + Eval | Só iniciar após `PR-11`; exige eval de sessões longas + `bench-pr` |
| `PR-17` | Onda 3 | `B-11` ([20](achados/20-modo-servidor-acp-e-ponte-cli-externo.md)) | Funcional + Contrato | Suíte de contrato ACP + revisão de dependência lockfile (`NYCODE_ALLOW_LOCKFILE_CHANGE=1`) |

## 4. Protocolo de Aprovação

1. Revisar este PR puramente documental (`docs/audits/pi-extensoes-vs-nycode/`).
2. Selecionar explicitamente quais achados (`A-01..A-09`, `B-01..B-11`) entram na fila.
3. Implementar um PR atômico por vez, com `npm run check`, `./test.sh`, eval pareado quando Classe B e entrega isolada via `git-delivery`.
