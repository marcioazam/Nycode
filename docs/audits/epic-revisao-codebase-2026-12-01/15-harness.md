# 15: harness do repositório (`.nycode/`, `.github/`, hooks), revisão focada

Escopo: referências quebradas a caminhos movidos/renomeados no épico, scripts de hooks inexistentes, passos de workflow
apontando para arquivos removidos, instruções de skills com caminhos velhos. `.claude/` não existe (ADR-0021) — correto.
Método: extração de todas as referências a caminhos em `.nycode/**`, `.github/**`, `.husky/**`, `package.json` e
validação de existência uma a uma; os aparentes falsos positivos (globs, caminhos relativos a `apps/p2`, paths de
runtime) foram descartados por leitura do contexto.

## Achados

| id | sev | arquivo:linha | achado | evidência | status |
|---|---|---|---|---|---|
| U15-001 | baixa (doc) | `.nycode/skills/terminal-design.md:26` | apontava `movimento()` em `packages/coding-agent/src/extensions/ui/a11y.ts` — caminho movido no épico | arquivo real é `packages/coding-agent/src/extensions/_shared/ui/a11y.ts` (com `movimento()` em `:54`) | corrigido (2026-12-05): referência atualizada para `extensions/_shared/ui/a11y.ts` |
| U15-002 | baixa (hook morto) | `scripts/harness/repo/pre-commit.sh:50` | o gatilho do browser smoke incluía `packages/web-ui/*`, workspace removido do repositório | `packages/web-ui` não existe (removido upstream); a condição era morta — inócua porque `packages/ai/*` também dispara o mesmo check | corrigido (2026-12-05): padrão removido do `case`; shellcheck e `shfmt -i 2 -d` limpos |
| U15-003 | info (doc) | `.nycode/rules/chord-v2.md:15` | exemplos em `packages/chord/test/examples/NN-topic.ts` (plano); o layout real é `test/examples/<NN-NN-grupo>/<NN-topico>.ts` | `ls packages/chord/test/examples/`: subdiretórios `01-07-objects-and-state/` etc. com os `NN-topic.ts` dentro | corrigido (2026-12-05): instrução atualizada para `test/examples/<NN-NN-group>/<NN-topic>.ts` |
| U15-004 | — | `.github/workflows/ci.yml:159` (comentário), ci-static.yml, dependabot, CODEOWNERS, publish.yml | workflows conferidos um a um: todos os scripts/caminhos referenciados existem (`instruction-budget` com fetch-depth 0, `release_changelog_diff.py` em `scripts/ci/release/`, `npm-audit.mjs` em `scripts/dependencies/`, binaries é dir de saída criado pelo build) | varredura exaustiva sem ausência real | falsificado (suspeita inicial) |
| U15-005 | — | `scripts/ci/mutmut-baseline.json` ausente | o modo `mutation` do run-static.sh é documentado como informacional e o código degrada para "no baseline recorded: informational"; nunca existiu no git | intencional | falsificado |
| U15-006 | — | `.nycode/extensions/import-repro.ts` citando `.github/workflows/issue-analysis.yml` | workflow ausente no fork, mas é o comportamento projetado (H-026 corrigido em `7c6a273a8`): a extensão detecta a ausência e orienta o usuário; resta só a menção no comentário de cabeçalho | corrigido (H-026) | corrigido |
| U15-007 | — | hooks `.husky` | `pre-commit` chama `scripts/harness/repo/pre-commit.sh` (existe), que referencia `scripts/checks/check-lockfile-commit.mjs` e `scripts/check-leaks.sh` (ambos existem); demais arquivos em `.husky/_` são internos do husky | — | falsificado |
| U15-008 | — | tsconfig/biome cobrindo `.nycode/extensions` | incluídos (H-025) | `tsconfig.json:127`, `biome.json:33` | corrigido |
| U15-009 | — | `package.json` scripts | 42 scripts conferidos; nenhum aponta para arquivo inexistente (`release:p3/p4:local` apontam para `apps/p3\|p4/scripts/release-local.ts`, existentes) | — | falsificado |
| U15-010 | — | `.nycode/skills/p2-ui.md`, `add-llm-provider.md`, `benchmark-selection.md`, `github-work.md`, `release.md`, `interactive-testing.md`, `docs/README.md` | referências válidas: `docs/*.md` do p2-ui são relativas a `apps/p2` (existem); `docs/providers.md` existe em `packages/coding-agent/docs/`; `bench/sota-refs` é path de runtime (`~/.local/state/bench/sota-refs`), não do repo | — | falsificado |

## Fechamento (2026-12-05)

U15-001, U15-002 e U15-003 corrigidos na lane de fechamento (arquivos e evidências na tabela). Nenhum item aberto resta
nesta unidade.
