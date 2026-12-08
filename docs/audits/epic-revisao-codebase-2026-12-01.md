# Épico: revisão ponto a ponto da codebase (2026-12-01)

Branch `epic/codebase-review-2026-12-01`, worktree `~/source/nycode-epic-codebase-review`, base `origin/main` `a563d0a25`.

## Objetivo

Revisar toda a codebase, unidade por unidade, e registrar cada achado com evidência (arquivo:linha, reprodução ou trace), severidade e correção proposta. Cada unidade só fecha com o status preenchido na tabela abaixo.

## Linha de base

- Pente-fino de 2026-11-26 (`pente-fino-2026-11-26.md`, fora do main; plano em `plano-remediacao-2026-11-27.md`): 425 achados; os 63 altos estão marcados como corrigidos. Os médios e baixos das tabelas compactas do plano entram como entrada desta revisão: revalidar cada um contra o código atual (corrigido, ainda presente, obsoleto).
- Auditorias comparativas em `docs/audits/*-vs-nycode/` não são refeitas aqui; só se cruzam quando tocam a mesma unidade.

## Método por unidade

1. `codegraph explore` da unidade; leitura completa dos arquivos (não trechos).
2. Eixos: correção, segurança (fronteiras de confiança, sanitização de terminal, shell, segredos), ciclo de vida de processos e recursos, erros explícitos, tipagem (regras do `AGENTS.md`: sem `any`, sem `in` em uniões, sem checagens redundantes), estrutura (≤ 800 linhas, ≤ 7 arquivos por diretório), testes (cobertura, determinismo, flakiness) e docs.
3. Cada achado é confirmado ou falsificado antes de entrar no relatório; suspeita sem prova fica como "suspeita".
4. Correções: só após o relatório da unidade; bug fix com TDD (vermelho, depois verde). Verificação completa (`npm run check`, `./test.sh`, p2/p3) uma vez, no fim do épico.

## Unidades

Contagens: arquivos de código versionados (fonte / teste) em 2026-12-01.

| # | Unidade | Fonte | Teste | Status |
|---|---------|------:|------:|--------|
| 1 | `packages/coding-agent/src/core` | 273 | — | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 2 | `packages/coding-agent/src/extensions` | 501 | — | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 3 | `packages/coding-agent/src/modes` | 104 | — | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 4 | `packages/coding-agent/src/{cli,utils}` + restante | ~215 | — | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 5 | `packages/coding-agent` testes | — | 990 | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 6 | `packages/ai` (api, auth, providers, utils) | 279 | 225 | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 7 | `packages/chord` (host, node, store, surfaces) | 316 | 570 | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 8 | `packages/durable` | 109 | 181 | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 9 | `packages/tui` | 51 | 72 | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 10 | `packages/{agent,codemode,env,evals,mcp,schema,telemetry}` | 166 | 104 | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 11 | `apps/p2` (hosts, runtime, tui, web) | 629 | 308 | fora deste PR: estrutura e ciclos dos apps vão no PR separado de apps (decisão do dono 2026-12-05); achados de código já corrigidos aqui |
| 12 | `apps/p3` + `apps/p2-mac` | 70 | 56 | fora deste PR: estrutura e ciclos dos apps vão no PR separado de apps (decisão do dono 2026-12-05); achados de código já corrigidos aqui |
| 13 | `scripts/` (ci, harness, fork) | 106 | 27 | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 14 | `bench/` (sem `suites/` de dados) | ~ | 103 | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 15 | Harness do repo (`.nycode/`, `.claude/`, `.github/`) | — | — | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |
| 16 | Médios/baixos herdados do plano de remediação | — | — | verificado (relatórios sem `aberto`/`pendente`; decisões do dono listadas em `erros-historico.md` e nos relatórios; gate final no head do PR) |

Status: `pendente`, `em revisão`, `relatório pronto`, `corrigido`, `verificado`.

## Achados

Um arquivo por unidade em `docs/audits/epic-revisao-codebase-2026-12-01/NN-<unidade>.md`, com: id, severidade, arquivo:linha, evidência, correção proposta, status.
