# Lane L13A: scripts/ci e scripts/harness (sem scripts/harness/repo)

Prefixo dos achados: U13A. Base: HEAD 6fe7959d53c5272c92be9da2bb856ee4785732b5 (worktree `epic/codebase-review-2026-12-01`).
Escopo: `scripts/ci/**` e `scripts/harness/**` exceto `scripts/harness/repo/**` (fora de escopo: hooks vivos).
Linguagens: Python, shell, algum `.mjs`. Equivalentes dos checks TypeScript: `ruff check`, `ruff format`, `mypy --strict`, `shellcheck`, `shfmt -i 2`.

## Diário

- 2026-12-01 (início): relatório criado; `git status --porcelain scripts/ci scripts/harness` vazio na partida. Próximo: ler os comandos de lint em `scripts/ci/run-static.sh` e `.github/workflows`, depois ler cada arquivo.

## Inventário

Arquivos de código (py, sh, mjs) e dados rastreados. Linhas via `wc -l`. "lido" = lido por inteiro nesta lane.

| arquivo | linhas | lido | achados |
|---|---|---|---|
| scripts/ci/changed-files.sh | 24 | não | |
| scripts/ci/install-tools.sh | 51 | não | |
| scripts/ci/instruction_budget.py | 165 | não | |
| scripts/ci/instruction_budget.baseline.json (dados) | 28 | não | |
| scripts/ci/test_instruction_budget.py | 103 | não | |
| scripts/ci/local.sh | 94 | não | |
| scripts/ci/run-security.sh | 183 | não | |
| scripts/ci/run-static.sh | 266 | não | |
| scripts/ci/lint/boundaries/layer_boundaries.py | 294 | não | |
| scripts/ci/lint/boundaries/test_layer_boundaries.py | 110 | não | |
| scripts/ci/lint/core_scope.py | 173 | não | |
| scripts/ci/lint/test_core_scope.py | 283 | não | |
| scripts/ci/lint/criterio2/criterio2.py | 228 | não | |
| scripts/ci/lint/criterio2/test_criterio2.py | 222 | não | |
| scripts/ci/lint/criterio2/criterio2-allow.txt (dados) | 36 | não | |
| scripts/ci/lint/residuo/residuo.py | 269 | não | |
| scripts/ci/lint/residuo/test_residuo.py | 268 | não | |
| scripts/ci/lint/residuo/residuo-allow.txt (dados) | 83 | não | |
| scripts/ci/lint/skill_lint.py | 104 | não | |
| scripts/ci/lint/test_skill_lint.py | 243 | não | |
| scripts/ci/lint/structure_changed.py | 184 | não | |
| scripts/ci/lint/test_changed_files.py | 153 | não | |
| scripts/ci/lint/structure/structure.py | 289 | não | |
| scripts/ci/lint/structure/test_structure.py | 247 | não | |
| scripts/ci/lint/structure-upstream.txt (dados, intocável) | 68 | não | |
| scripts/ci/markdownlint.jsonc (config) | 26 | não | |
| scripts/ci/markdownlint/package.json (config) | 11 | não | |
| scripts/ci/markdownlint/package-lock.json (lock) | 1411 | n/a | |
| scripts/ci/merge-policy/merge-policy.sh | 48 | não | |
| scripts/ci/merge-policy/test_merge_policy.sh | 63 | não | |
| scripts/ci/osv-scanner.toml (config) | 3 | não | |
| scripts/ci/release/binary_headers.py | 178 | não | |
| scripts/ci/release/test_binary_headers.py | 128 | não | |
| scripts/ci/release/release_changelog_diff.py | 167 | não | |
| scripts/ci/release/test_release_changelog_diff.py | 223 | não | |
| scripts/ci/requirements-ci.in (dados) | 12 | n/a | |
| scripts/ci/requirements-ci.txt (lock) | 950 | n/a | |
| scripts/ci/seams/check-seams.sh | 63 | não | |
| scripts/ci/seams/seam-files.sh | 10 | não | |
| scripts/ci/seams/test_check_seams.sh | 48 | não | |
| scripts/ci/seams/test_seam_files.sh | 23 | não | |
| scripts/harness/cache-misses.sh | 41 | não | |
| scripts/harness/test_cache_misses.py | 144 | não | |
| scripts/harness/gen-code-blocks-languages.py | 109 | não | |
| scripts/harness/test_gen_code_blocks_languages.py | 103 | não | |
| scripts/harness/port-agents.py | 184 | não | |
| scripts/harness/test_port_agents.py | 89 | não | |
| scripts/harness/ui-gates/lib.sh | 82 | não | |
| scripts/harness/ui-gates/nycode-ui-final-gate.sh | 68 | não | |
| scripts/harness/ui-gates/README.md (doc) | 59 | não | |
| scripts/harness/ui-gates/terminal-sota/e2e.sh | 198 | não | |
| scripts/harness/ui-gates/terminal-sota/gate.sh | 62 | não | |
| scripts/harness/ui-gates/test_nycode_ui_final_gate.py | 87 | não | |

## Achados

| id | severidade | arquivo:linha | evidência | correção | status |
|---|---|---|---|---|---|

## TDD

(nenhum ainda)

## Estrutura

(antes/depois: a preencher)

## Mapa de renomeações

(nenhum; propostas ficam em "Ripples fora do escopo" com a lista completa de referências)

## Tipagem estrita (equivalentes: ruff, mypy --strict, shellcheck, shfmt)

(a preencher: comandos exatos e contagens antes/depois)

## Testes

(a preencher)

## Achados herdados

(a preencher via `grep -n 'scripts/ci\|scripts/harness' docs/audits/plano-remediacao-2026-11-27.md`)

## Ripples fora do escopo

(nenhum ainda)

## Candidatos a teste de propriedade

(a preencher)

## O que não foi feito e por quê

(a preencher)
