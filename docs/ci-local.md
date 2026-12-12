# CI local

`scripts/ci/local.sh` roda nesta máquina os mesmos gates do CI remoto, com os mesmos scripts, binários fixados por
sha256 e pacotes Python com hash, num HOME descartável.

| Gate | Comando que o script chama | Tempo medido (2026-11-15) |
|---|---|---|
| ci-static | `scripts/ci/run-static.sh` | 46 s |
| ci-security | `scripts/ci/run-security.sh` | 14 s |
| instruction-budget | `scripts/ci/instruction_budget.py check` | menos de 1 s |
| ci-mutation (só com `--mutation`) | `scripts/ci/run-static.sh mutation` | depende dos arquivos alterados |

## Uso

```bash
bash scripts/ci/local.sh            # os três gates obrigatórios
bash scripts/ci/local.sh --mutation # mais a mutação dos .py alterados
```

- **Saída:** uma linha por gate (`ok` ou `FAIL` com as últimas 40 linhas do log) e o tempo total.
- **Exit:** 0 tudo verde, 1 algum gate reprovou, 124 limite de tempo.
- **Limite de tempo:** 15 min para a execução inteira (`CI_LOCAL_MAX_S`, default 900). Passar disso é falha.
- **Base da comparação:** `BASE_SHA` (default `origin/main`); rode `git fetch origin` antes.
- **Cache:** `CI_LOCAL_CACHE` (default `~/.cache/nycode-ci`) guarda os binários e o venv; a primeira execução instala.
- **Histórico de segredos:** só o histórico do `HEAD` é varrido (`LEAKS_LOG_OPTS=HEAD`), porque um clone compartilhado
  guarda branches de outros trabalhos.

O gate de benchmark não entra aqui: o `bench/tools/bench-pr.sh` já roda nesta máquina (ver `docs/bench/RUNBOOK.md`).

## Ponto único: `verify-all.sh`

`scripts/harness/repo/verify-all.sh` é a entrada única de verificação de hooks, CI e quem desenvolve (ADR-0049). Só
lê: nunca formata, refaz o stage nem publica. Imprime `passed`, `failed` ou `skipped` (com o motivo) por passo e
para no primeiro que falha.

| Modo | Quem chama | Passos |
|---|---|---|
| `fast` | `.husky/pre-commit` | lockfile, vazamento e Biome dos arquivos staged |
| `check` | build-check do `ci.yml`, depois do build | `npm run check` sem o `--write` do Biome |
| `pr` | `.husky/pre-push` | `check`, `apps/p2` quando a mudança o alcança e `scripts/ci/local.sh` |
| `full` | antes do commit final (gate) | `pr` com `--mutation`, `npm run build:offline`, `./test.sh` e `npm run test:e2e` |

- **Exit:** 0 tudo verde, 1 algum passo reprovou, 2 uso errado.
- **Pré-requisito do `check`, `pr` e `full`:** os dados de modelo em `packages/ai/src/providers/data/` (ignorados pelo
  git), que o `tsc` e o `build:offline` leem. Um checkout novo roda `npm run hydrate:model-data` (ou `npm run build`)
  uma vez antes; sem eles o `check` reprova com essa instrução. O `full` usa o `build:offline` porque o `npm run
  build` regenera o catálogo versionado.
- **Base do `pr`:** a mesma do `local.sh` e do `scripts/ci/changed-files.sh` (`BASE_SHA`, senão o merge-base com
  `origin/main`); o diff é do que está commitado.
- **Formatação:** quando o `fast` ou o `check` reprovam no Biome, `npm run check` (com `--write`) corrige.
- **E2E (`npm run test:e2e`):** a suíte offline da spec `docs/specs/0013-suite-e2e.md` roda o CLI construído
  (`packages/coding-agent/dist/bundle/cli.js`, ou `NYCODE_E2E_CLI`) contra um provedor falso em 127.0.0.1, em
  sandbox com HOME descartável. Pede o build antes e o `tmux` no PATH; sem o bundle ou sem o tmux ela reprova,
  nunca pula. Fica fora do `./test.sh` (o `vitest.config.ts` exclui `test/e2e/**`). Um arquivo só:
  `cd packages/coding-agent && npx vitest --run --config vitest.e2e.config.ts test/e2e/<área>/<arquivo>`.
  A rodada com modelo real não faz parte de nenhum nível: é a lane live opt-in `bench/e2e_live`
  (`NYCODE_E2E_LIVE=1`, `--budget-usd` até 2), descrita em `docs/bench/e2e-live.md`.

## Quando o CI remoto não roda

Decisão do dono (2026-11-15): se o CI remoto não puder rodar (por exemplo, cobrança do GitHub Actions), o CI local o
substitui. Por isso os checks obrigatórios do ruleset não fixam mais o GitHub Actions como origem.

1. Confirme a indisponibilidade e guarde a evidência (mensagem de cobrança do job).
2. Integre a `main` atual no branch do PR e faça o push.
3. Rode `bash scripts/ci/local.sh --mutation --post` nesse head: cada gate vira um status no commit
   (`ci-static`, `ci-security`, `instruction-budget`, `ci-mutation`), com `success` ou `failure`.
4. Rode o `bench-pr.sh --pr N`.
5. Registre o SHA testado, os comandos, os resultados e os checks remotos indisponíveis.

- **`--post` recusa** árvore suja ou `HEAD` não publicado (exit 2): o status tem de descrever o commit publicado.
- **Um check remoto vermelho não é coberto por um status local verde.** Quando existem um check do Actions e um
  status com o mesmo nome, o GitHub exige os dois. Se a cobrança fizer os jobs falharem na partida, desligue os
  workflows (`gh workflow disable ci-static.yml`, idem `ci-security.yml` e `instruction-budget.yml`) e publique um
  commit novo, para que o head não carregue o check falho; religue quando a cobrança voltar. Este caminho não foi
  exercitado com uma falha real de cobrança.
- **Contrapartida aceita:** qualquer credencial com escrita no repositório consegue publicar esses status.
- Nunca use `--admin` nem desligue a proteção da branch.
