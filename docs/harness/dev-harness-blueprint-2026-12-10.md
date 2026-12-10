# Harness de desenvolvimento pelo SOTA Repository Guide (2026-12-10)

Registro vivo do plano `~/.nycode/agent/plans/2026-12-10-01a25d93.md` (T2). Aplica o guia
`~/source/blueprint/base-software-rules` (checklists `guide/core.md`, `guide/gates-and-signals.md`,
`guides/github/ci.md`, `guides/living-docs.md`, `guides/agent-runtime-harness.md`, `guides/scripts-contract.md`) ao
harness de **desenvolvimento** do Nycode: hooks git, `scripts/`, `.github/workflows`, `AGENTS.md`, `CONTRIBUTING.md`,
`.nycode/` e `docs/`. O harness do produto (`packages/coding-agent/resources`, extensões, runtime) fica fora.

Worktree: `~/source/nycode-dev-harness`, branch `chore/dev-harness-blueprint`, base `origin/main` 2e2649f4e.
Decisão registrada: ADR-0049 em `docs/ADR.md`.

## Decisões

Bypass ligado: as perguntas do plano não chegaram ao dono; valeu a opção recomendada de cada uma (vetável).

| id | decisão | alternativa rejeitada |
|:-|:-|:-|
| D1 | `CI-03`: um ponto único `check\|fast\|pr\|full` que só chama os comandos existentes | só documentar (hooks e CI seguem divergentes); unificar a lógica dos workflows no script (diff grande nos checks obrigatórios) |
| D2 | `pre-commit` roda `fast` (somente leitura, segundos); `pre-push` novo roda `pr` | manter `npm run check` com `--write` no commit; não ter `pre-push` |
| D3 | `CI-20`: `timeout-minutes` medido em todo job sem limite e o desvio do teto de 5 min registrado no `docs/ADR.md` | fatiar os jobs até caber em 5 min; timeouts sem ADR |
| D4 | itens extras só de higiene de agente: `AGENTS.md` ≤150 linhas, template de PR, `docs/ci-local.md`; ponte `CLAUDE.md` avaliada | expiração de waivers (`GATE-14`), aviso de docs-impact (`LDOC-05`), lychee offline (`LDOC-07`) |

Premissas: A1 mover seções do `AGENTS.md` sem apagar regra; A2 local do script (ver Surpresas); A3 sem trocar nomes de
jobs nem de checks obrigatórios; A4 entrega = PR aberto, sem merge nem waiver de `bench-pr`; A5 worktree próprio a
partir de `origin/main`.

## Aceite

- AC1: WHEN o script roda em `check|fast|pr|full` THE SYSTEM SHALL imprimir uma linha `passed`/`failed` por passo
  executado, `skipped` com motivo para passo sem entrada, e sair com código diferente de zero se algum passo falhou.
- AC2: IF o modo falta ou é desconhecido THEN THE SYSTEM SHALL sair com 2 e uma linha de uso antes de rodar qualquer
  passo.
- AC3: WHEN qualquer modo roda THE SYSTEM SHALL deixar a árvore como estava (sem `--write`, sem regenerar, sem
  `git add`).
- AC4: WHEN um commit é feito THE SYSTEM SHALL rodar `fast` pelo `.husky/pre-commit`, e WHEN um push é feito THE
  SYSTEM SHALL rodar `pr` pelo `.husky/pre-push`.
- AC5: WHEN um arquivo staged tem violação de formatação THE SYSTEM SHALL reprovar o `fast` citando o arquivo.
- AC6: WHEN qualquer job de workflow roda THE SYSTEM SHALL ter `timeout-minutes` explícito.
- AC7: WHEN o build-check do CI roda THE SYSTEM SHALL usar `verify-all.sh check` (o `npm run check` sem `--write`),
  então diferença de formatação reprova. (O plano dizia `npm run check:ro`; o modo `check` do script evita duplicar a
  cadeia do `package.json`.)
- AC8: WHEN um agente carrega as instruções do repositório THE SYSTEM SHALL achar o `AGENTS.md` com ≤150 linhas,
  os comandos do script e toda regra movida alcançável por link, sem duplicar contexto no Nycode.
- AC9: WHEN um PR é aberto THE SYSTEM SHALL mostrar `Assisted-by:` para assistência de IA (`AI-09`) e a linha de
  About/topics (`LDOC-04`).

Fora do escopo: `GATE-14`, `LDOC-05`, `LDOC-07`, reestruturar jobs para 5 min, ruleset e nomes de checks
obrigatórios, qualquer mudança em `packages/`.

## Mapa guia → estado (antes desta mudança, `origin/main` 2e2649f4e)

| item | estado antes | nesta mudança |
|:-|:-|:-|
| `CI-03` ponto único `fast\|pr\|full` | `npm run check`, `./test.sh`, `scripts/ci/local.sh` e o hook, separados | `scripts/harness/repo/verify-all.sh`; hooks e build-check o chamam |
| `CI-04` omitir o que não tem entrada | o hook não dizia o que pulava | linhas `skipped` com motivo |
| `CI-20`/`GH-CI-04` `timeout-minutes` | 3 jobs do `ci.yml` sem limite (default de 360 min) | 10/30/5 min medidos + ADR-0049 |
| `scripts-contract` verificação somente leitura | hook rodava Biome com `--write` e `git add` de tudo o que estava staged | `fast`, `check` e `pr` só leem |
| build-check reprova formatação | `npm run check` formatava no runner e passava | `verify-all.sh check` reprova |
| `DOC-05` `AGENTS.md` ~100-150 linhas | 187 linhas | 131 |
| `AVOID-18`/ponte do cliente | sem `CLAUDE.md` | continua sem: ADR-0021 (o dono quer Claude Code vanilla, nada de `.claude/`) |
| `AI-09` trailer de máquina | template pedia `Co-Authored-By:` | `Assisted-by: <agent>:<model>` |
| `LDOC-04` linhas de docs e About | só "Docs updated" | as duas linhas do guia |
| `CI-05`, `CI-11`, `CI-12`, `GH-CI-01/02/05/08/11` | já atendidos (ruleset, SHAs, `permissions: {}`, sem `pull_request_target`, `concurrency`) | nada |
| `GATE-12`, `GATE-13`, `SEC-08` | atendidos (gitleaks + trufflehog, dependency-review, `npm ci`) | nada |

## Surpresas

- O checkout principal (`~/source/nycode`) estava em HEAD destacado antigo (5845b49b6) com 148 arquivos alterados de
  outras sessões; a descoberta do plano leu essa árvore. Em `origin/main` os scripts foram reorganizados em
  subpastas (`scripts/checks/`, `scripts/dependencies/`, ...) e o hook já delegava a `scripts/harness/repo/pre-commit.sh`.
- `scripts/` (7 arquivos de código diretos), `scripts/ci/` (7) e `scripts/checks/` (7) estão no limite de 7 por
  pasta, então o script não cabe em `scripts/verify-all` (local do guia). Fica em `scripts/harness/repo/`, ao lado do
  hook que ele substitui, que o `bench/classify/affects.py` já classifica como ferramenta de desenvolvimento.
- Em todo worktree deste repositório o husky não roda (`core.hooksPath=.husky/_` compartilhado; o `.husky/_` do
  worktree só tem os hooks do git-lfs porque o `prepare: husky` nunca rodou sob `--ignore-scripts`). Fora do escopo.
- O repositório guarda 8 arquivos em Git LFS, mas com `core.hooksPath=.husky/_` o `git lfs pre-push` não rodava no
  checkout principal (o shim do husky sai 0 sem `.husky/pre-push`). O `.husky/pre-push` novo chama o `git lfs
  pre-push` depois do `verify-all.sh pr`, com o stdin das refs preservado.
- O próximo número livre no `docs/ADR.md` era 0042, não 0008 como o plano supôs.

## Log de decisões da execução

- Tarefas escritas na sessão principal, não num `swarm-worker`: o desenho já estava completo no contexto e cada brief
  seria do tamanho da mudança (`swarm-orchestration`, degrau 1).
- `scripts/harness/repo/pre-commit.sh` removido: o `fast` cobre lockfile e vazamento; `tsc`, `check:browser-smoke`
  (já dentro do `npm run check`) e o check do p2 foram para o `pr` (pre-push). O novo `git add` dos staged saiu: ele
  também colocava no commit edições não staged.
- Modo `check` acrescentado ao script: lê a cadeia `check` do `package.json` e roda sem o `--write`; se a cadeia
  deixar de começar pelo passo do Biome, falha em vez de adivinhar.
- `fast` usa o binário nativo do Biome (o fallback WASM do `biome-check.mjs` é para Termux); o `pr` roda o check
  completo. O Biome lê o arquivo do disco, então um arquivo staged só em parte é conferido como está no disco, não
  como vai no commit; o check do CI pega o que escapar. Os dois atalhos estão anotados no código.
- Ponte `CLAUDE.md` não criada: ADR-0021 (Claude Code vanilla, sem `.claude/`). Reverter isso pede uma ADR nova.
- `AGENTS.md`: Changelog e Dependências foram para `CONTRIBUTING.md` (seções `#changelog` e
  `#dependencies-and-install-security`); regras de revisão de PR, issues, comentários e fechamento por commit foram
  para `.nycode/skills/github-work.md`; as seções de p2/p3/p4, tmux e release viraram uma lista "Area guides". Cada
  regra removida foi conferida contra o novo local (comparação linha a linha, 42 linhas, 0 perdidas).
- Testes: `scripts/harness/repo/test_verify_all.py` (12 casos, repositório git descartável com stubs) e
  `scripts/checks/git-hooks.test.mjs` (renomeado de `pre-commit-stdin.test.mjs`; 3 casos com os hooks reais,
  incluindo stdin do `git lfs pre-push` e parada antes do LFS quando o verify falha).
- Desvios da tarefa 1 em relação ao plano, por desenho:
  - O teste é `scripts/harness/repo/test_verify_all.py` (pytest), não `scripts/verify-all.test.mjs`: fica ao lado do
    script, no padrão do `test_git_guard.py`, e o pytest do `ci-static` roda essa pasta. O `test:scripts` só acha
    `scripts/*/*.test.mjs` (um nível), então um `.test.mjs` ali nunca rodaria.
  - Sem a flag `--print`: o teste roda o script de verdade num repositório descartável, com stubs que registram cada
    chamada, e prova ordem, parada no primeiro erro e árvore intacta, o que uma lista impressa não provaria; o script
    não ganha código só para teste. O caso do arquivo mal formatado roda no repositório real (AC5 em Evidência),
    porque o Biome de verdade precisa do `node_modules` e do `biome.json` dele.
  - O `fast` lê só o índice. Fora do hook, sem nada staged, os passos de arquivo saem como `skipped`: o que já está
    commitado (`BASE...HEAD`) é entrada do `pr`, que roda o check inteiro e os gates do `local.sh` sobre o diff, e
    repetir lockfile, vazamento e Biome ali duplicaria o `pr`.
  - Passo sem entrada não roda e aparece como `skipped (motivo)`, nunca `passed` (AC1, `CI-04`).
  - Markdownlint e check-refs dos `.md` ficam no `ci-static` (`pr` e `full`), não no `fast`, como no glossário do
    plano; o check da tarefa 4 que os citava no `fast` passou pelos gates finais.
  - Tarefa 3: 12 runs em vez de 10, e o máximo em vez do p95 (com 12 amostras o p95 por posição é o próprio máximo).
- Primeiro gate final, em 6023244cd (`verify-all.sh full`), reprovou no `check` em 32 s: o worktree novo não tinha os
  dados de modelo ignorados pelo git (`packages/ai/src/providers/data/`), e o `tsc` acusou dezenas de erros como
  `TS18046: 'modelDataManifest' is of type 'unknown'` e `'"claude-sonnet-4-6"' is not assignable to parameter of type
  'never'`. Causa: pré-requisito de todo checkout novo que nenhum documento citava, não defeito do código (o CI roda
  `npm run build` antes do Check). Correção: o `check` testa a pasta antes do `tsc` e reprova citando `npm run
  hydrate:model-data`; `docs/ci-local.md`, `CONTRIBUTING.md` e `AGENTS.md` dizem o pré-requisito; teste novo
  `test_check_names_the_missing_model_data`.
- O `full` trocou `npm run build` por `npm run build:offline`: o `build` roda o `generate-models`, que reescreve
  arquivos versionados (`packages/ai/src/models.generated.ts` e os shards), contra o AC3 (sem regeneração). O
  `build:offline` só valida os dados (`check:model-data`) e compila o `dist/` que o `./test.sh` importa.
- Gate final pelo `git-deliver gate` (check `verify-all-full` = `bash scripts/harness/repo/verify-all.sh full`): a
  mesma execução é o gate do plano e a prova que o `publish` da tarefa 7 exige, sem um segundo gate. O git-deliver
  também confere a árvore limpa antes e depois (AC3 no repositório real).
- O gate roda na sessão principal, não no gate-runner do plano: os três modelos Gemini da política de roteamento
  ficaram sem cota até 2026-12-10 04:03 UTC, e o dono proíbe subagente Claude (regra de 2026-12-03). O git-delivery
  e o plan-reviewer esperam a cota voltar.
- Segundo gate final, em 9e028d0ec, reprovou no `ci-gates` (625 s): o pytest do `ci-static` roda com HOME
  descartável, sem identidade git, e os 12 casos de `test_verify_all.py` caíram no `git commit` do `setUp` (exit
  128); na máquina passavam pelo `~/.gitconfig`. Vermelho reproduzido com `env -i PATH="$PATH" HOME=$(mktemp -d)`
  (12 falham). Correção: `GIT_ENV` fixa identidade e isola a configuração global em toda chamada ao git do teste;
  12/12 passam com HOME vazio e com o normal, e os 3 de `git-hooks.test.mjs` também com HOME vazio. Fato novo em
  `docs/MEMORY.md`. O resto do gate desse head passou: `check` (58 s), `ci-security`, `instruction-budget`,
  `ci-mutation`.
- Terceiro gate final, em 7b952b568, passou `check` (62 s), `ci-gates` (321 s) e `build` (25 s) e reprovou no `test`
  (543 s) com 1 falha em 14.500: o caso de `runtime-safety-abort.test.ts` do antigravity-acp que espera a chamada do
  bridge e o pedido de permissão na mesma fatia. Sem relação com o diff (nenhum arquivo em `packages/`). Reproduzido
  sob carga, 1/72 com 24 execuções em paralelo e 0/20 em série (carga da máquina entre 25 e 33 com outras sessões):
  corrida de 20 ms no `fake-agent.mjs` entre o bridge MCP e o pedido de permissão ACP. Corrigir o teste fica fora do
  escopo (`packages/`); o defeito foi para o `docs/MEMORY.md` e para o relatório final. Uma nova execução informada do
  gate roda no head seguinte; se a falha voltar, o plano para e o dono decide.
- Quarto gate final, em a558bc0fb (a nova execução informada), passou: exit 0 em 642 s (`check` 31 s, `ci-gates`
  217 s, `build` 9 s, `test` 385 s; coding-agent com 14.444 passando, 56 pulados e nenhuma falha). O PR não abriu
  logo: às 02:50 UTC, e de novo às 03:12, toda faixa Gemini tentada (neon, carbon, hydrogen) estava sem cota até 04:03.
  Na espera, a revisão própria do diff achou dois textos errados, corrigidos só em docs: o ADR-0049 dizia "cerca
  de 2 min a mais por push" (estimativa do plano), mas os gates mediram `check` de 31 a 62 s e `scripts/ci/local.sh`
  de 217 a 321 s, de 4 a 6,5 min; e o `docs/MEMORY.md` tinha uma entrada de 2026-11-26 dizendo que o `npm run check`
  não cobre `.nycode/extensions/*.ts`, mas o `tsconfig.json` e o `biome.json` incluem a pasta desde o #539 (entrada
  apagada, pela regra de curadoria do arquivo). O gate final roda de novo no head seguinte.

## Progresso

- [x] 1. verify-all com modos fast/pr/full
- [x] 2. Hooks pre-commit fast e pre-push pr
- [x] 3. Timeouts medidos e check read-only no CI
- [x] 4. AGENTS.md enxuto e ponte CLAUDE.md
- [x] 5. PR template: Assisted-by e About
- [ ] 6. Record, gate final e revisão
- [ ] 7. Entrega: PR aberto sem merge

Os itens 6 e 7 fecham depois do commit que contém este registro: o gate roda no head exato e o PR abre nele, então
marcá-los aqui mudaria o head testado. O resultado de cada um fica na prova do git-deliver, no corpo do PR e no
relatório final da sessão.

## Evidência

Medição dos timeouts: 12 últimos runs verdes do `ci.yml` em `main` (ids 47291874560..48252538603, 2026-12-04 a
2026-12-09), duração por job em minutos:

| job | mín | máx | limite |
|:-|-:|-:|-:|
| build-check | 2,0 | 3,5 | 10 |
| test (coding-agent) | 8,3 | 13,4 | 30 (matriz) |
| test (other) | 3,2 | 5,7 | 30 (matriz) |
| test (chord) / test (durable) | 2,1 / 2,7 | 4,7 / 4,4 | 30 (matriz) |
| mcp-conformance | 0,9 | 2,2 | 5 |

Checagens durante o trabalho (rápidas, sem build nem suíte):

- AC5 no repositório real: `.ts` mal formatado staged → `verify-all fast: failed biome (exit 1)` citando o arquivo;
  árvore limpa depois.
- `actionlint` e `zizmor --offline` limpos no `ci.yml`; varredura de `timeout-minutes`: nenhum job sem limite nos 10
  workflows.
- `shellcheck -x` e `shfmt -i 2 -d` limpos em `verify-all.sh` e nos hooks; `ruff check`, `ruff format`, `mypy --strict`
  limpos no teste Python.
- `python3 bench/run.py affects --base origin/main --head HEAD`: não funcional, 17 arquivos (docs, testes, repo
  tooling, developer tooling); sem rodada nem status de `bench-pr` neste PR (A4).

Gate final: `git-deliver gate --base main --check verify-all-full='bash scripts/harness/repo/verify-all.sh full'` no
head que contém este registro. Exit e tempo por check, head e base ficam na prova
(`<git-dir>/git-deliver/proof-<head>.json`, com os logs completos) e na seção Evidence do corpo do PR.

## Resultado por critério

| AC | evidência |
|:-|:-|
| AC1, AC2 | `test_verify_all.py`: linha por passo, `skipped` com motivo, parada no primeiro erro, exit 2 sem passo |
| AC3 | `test_fast_checks_the_staged_files_and_never_restages`; nenhum modo chama `--write`, `git add` ou `npm run build`; o git-deliver confere a árvore no gate final |
| AC4 | `git-hooks.test.mjs` com os hooks reais; `sh .husky/pre-commit` real antes de cada commit (`verify-all fast: ok`) |
| AC5 | `.ts` mal formatado staged no repositório real → `failed biome` citando o arquivo |
| AC6 | varredura dos 10 workflows: todo job com `timeout-minutes`; `actionlint` e `zizmor --offline` limpos |
| AC7 | build-check do `ci.yml` roda `verify-all.sh check` (o `npm run check` sem `--write`) |
| AC8 | `AGENTS.md` com 131 linhas, os modos do script na seção Commands, cada regra movida com link; sem `CLAUDE.md` (ADR-0021) |
| AC9 | `.github/PULL_REQUEST_TEMPLATE.md` com `Assisted-by:` e as linhas de docs e About |
