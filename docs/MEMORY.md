# Memória do repositório

Fatos verificados sobre este repositório que um agente ou uma pessoa erraria sem saber. Não é diário nem lista de
tarefas: decisões vão para `ADR.md`, regras para o `AGENTS.md`, comportamento para `specs/`.

## Como usar

- Consultar antes de diagnosticar uma falha ou escolher um desenho: `rg -i <termos> docs/MEMORY.md`.
- Registrar só o que foi confirmado com evidência (arquivo:linha, comando e saída, PR) e que não está no `AGENTS.md`
  nem é óbvio pelo código.
- Formato: uma entrada por item, `- AAAA-MM-DD área: fato. Evidência: onde conferir.`
- Curadoria: quem muda o código que uma entrada descreve atualiza ou apaga a entrada na mesma mudança. Uma entrada
  cuja evidência não confere mais é apagada, não comentada. Limite de 100 entradas; acima disso, consolidar.
- Memória pessoal (preferências de uma pessoa, contexto de uma sessão) fica no `~/.nycode/agent/memory/`, não aqui.

## Entradas

- 2026-11-26 subagentes: o campo `skills:` de um agente só encontra skills em `~/.nycode/agent/skills`, nos
  `.claude/skills` do cwd até a raiz e nas embutidas; não procura em `.nycode/skills`. Agentes do repositório que
  precisam de uma skill de `.nycode/skills` mandam lê-la pelo caminho. Evidência:
  `packages/coding-agent/src/extensions/skills-compat/index.ts:56-81`,
  `packages/coding-agent/src/extensions/subagent/registry/agents.ts:137-185`.
- 2026-11-26 hooks: hooks do `.claude/settings.json` do projeto somam-se aos padrões embutidos (`core-notes`); só o
  `hooks.<Evento>` de `~/.nycode/agent/settings.json` substitui o padrão daquele evento. Evidência:
  `packages/coding-agent/src/extensions/hooks/config.ts:123-127` e `:266-267`.
- 2026-11-26 rules: uma rule de `.claude/rules/` com `paths:` é anexada quando um read, edit ou write toca um arquivo
  coberto pelos globs; sem `paths:` entra sempre. Evidência:
  `packages/coding-agent/src/extensions/claude-rules/index.ts:11-15`.
- 2026-11-26 harness: `.nycode/extensions/*.ts` fica fora do `tsconfig.json` e do `biome.json`, então o
  `npm run check` não verifica tipos nem formato dessas extensões. Evidência: `include` do `tsconfig.json` e
  `files.includes` do `biome.json`.
- 2026-11-26 ci: `scripts/ci/instruction_budget.py` só mede `packages/coding-agent/resources/{instructions,rules,skills,agents}`
  (de skills e agents, só `name` e `description`); o harness do repositório não conta. Evidência: o próprio script.
- 2026-11-26 changelog: seções lançadas linkam issues e PRs do repositório upstream; entradas novas do nycode linkam
  `marcioazam/nycode`. Evidência: `rg -o "github.com/[^/]+/[^/]+/(issues|pull)" packages/*/CHANGELOG.md`.
- 2026-11-26 upstream: `.nycode/extensions/import-repro.ts` cita `.github/workflows/issue-analysis.yml`, que não
  existe neste fork; `/ir` com URL de issue procura nos comentários o gist que o `github-actions` posta e, sem o
  workflow, não acha nada. Gist, `.jsonl` e arquivo local continuam funcionando. Evidência: `ls .github/workflows`,
  `.nycode/extensions/import-repro.ts:246-269`.
- 2026-12-01 ci: `scripts/ci/run-security.sh` roda o semgrep num clone do diretório git comum, onde `origin/main`
  aponta para o `main` **local**; um `BASE_SHA` passado como nome de ref deixava a baseline velha e achados já no
  `main` voltavam como novos. `scripts/ci/local.sh` agora resolve a base para SHA antes. Evidência: clone de teste
  com `git rev-parse origin/main` igual ao `main` local; gate do #475 em 2026-12-01 (`apps/p2/plugins/discord/worker.ts:328`).
- 2026-12-01 ci: `./test.sh` de várias worktrees em paralelo estoura timeouts de teste (`resource-loader.test.ts`
  30 s, `codemode.test.ts` 5 s) por carga; gates de PR rodam em série. Evidência: gate do #451 em 2026-12-01.
- 2026-12-01 bench: `gate_sim.py` sem `--grid` mostra na coluna "Taxa nova" o fluxo sequencial real
  (`gate.decide`); "Taxa atual" é a rodada única k3 com as mesmas regras. O US$ usa `est_cost_usd` de
  `bench/suites.toml`, que superestima S4 e S5 cerca de 4x; com os preços medidos a rodada sem mudança custa
  US$ 4,5, não US$ 13. Evidência: `summarize(..., real=True)` em `bench/tools/gate_sim.py`; RUNBOOK "Regra de 90%
  pré-registrada".
- 2026-12-01 bench: `bench/suites/test_check_oracles.py` (3 testes) e `test_evidence_explains_a_failed_run` falham
  numa VM sem pytest no Python do sistema e com rodadas de avaliação antigas em disco; falham igual no `main`.
  Evidência: worktree de `origin/main` em 2026-12-01.
- 2026-12-01 bench: os trechos do `README.md` entre `<!-- bench:base -->` e `<!-- bench:rounds -->` (e os
  fechamentos `<!-- /bench:... -->`) são gerados a partir de `docs/bench`; edição à mão falha o `ci-static`
  (`python3 -m bench.cli publish --check`). Regravar com `publish --render`. Evidência: `bench/publish/readme.py`.
- 2026-12-01 bench: o nycode não lê `ANTHROPIC_BASE_URL` do ambiente (a variável está só na lista de negação de
  env-settings); o braço chega a um proxy local pelo `providers.anthropic.baseUrl` do `models.json` do estágio, que
  sobrevive entre rodadas do mesmo sha. Por isso `bench_pi_base_url` remove a chave quando `BENCH_API_BASE_URL` não
  está definido. Evidência: `bench/contract/check.py:351`, `bench/arms/oauth-token.sh`.
- 2026-12-01 bench: `cpus` e `memory` em `bench/suites.toml` são a política do Harbor (`--cpus`, `--memory`), não
  quantidades. No Docker do Harbor 0.25.0, `auto` já é `limit`; o S2 fixa `limit` para um padrão futuro não mover o
  placar. As duas chaves entram na impressão da tarefa (`fingerprint.INERT_CFG` não as lista), então mudá-las
  invalida o cache do S2. `status = "obsolete"` sai de todo plano salvo `--only` (s3). Evidência: `bench/run.py`
  `_harbor_step`, `build_plan`.
- 2026-12-01 bench: `docs/bench/coverage-map.json` usa os caminhos deste monorepo. Glob sem arquivo rastreado falha
  `bench/tests/test_rounds.py::test_coverage_map_globs_match_tracked_files`. O mapa antigo (`claude-home/`,
  `extensions/plan-gate.ts`) não casava nada, então a sugestão de re-teste vanilla nunca saía.
