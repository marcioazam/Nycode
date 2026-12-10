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

- 2026-12-02 testes: `./test.sh` herda o `TMPDIR`, e o de um subagente do Nycode é longo
  (`/tmp/nycode-scratch/<pid>-<id>`, `core/subagent/scratch.ts`). Com ele, dois testes do coding-agent falham só
  pelo tamanho do caminho: `bg-sessions/lifecycle.test.ts` (`listen EINVAL`, socket Unix acima do limite de
  `sun_path`) e `transcript/render.test.ts` (`toolLine` trunca o caminho). Gate rodado por subagente usa
  `TMPDIR=/tmp ./test.sh`, como no CI. Evidência: 2/27 falham com o `TMPDIR` longo e 27/27 passam sem ele, no head
  `00c30570d` de `feat/cos597c-sota`.

- 2026-12-03 bench: o check `ask` dos casos `plan-ask-*` (`bench/runners.py`, ADR-0031) aceita `?` no texto final,
  chamada à ferramenta `question`/`AskUserQuestion` (`bench/events/parse.py`) ou lista explícita de opções (>= 2 itens)
  precedida por chamada de escolha/esclarecimento/confirmação; `ask_terms` casa no texto final ou nos argumentos da
  ferramenta. Antes exigia apenas `"?" in final`, o que reprovava respostas com lista de opções sem `?`. Evidência:
  `bench/tests/runners/test_ask_and_record.py` e `harness/research/2026-12-02-princeton-cos597c-sota.md` (tarefa 7).

- 2026-12-02 skills: o catálogo de skills do prompt de sistema cabe em `min(janela × 0,01; 8.000)` caracteres
  (`core/prompts/skills.ts`, `formatSkillsForPrompt`). Acima disso, as descrições do fim da lista caem sem aviso e a skill
  chega ao modelo só com o nome; com 43 skills, 21 perdem a descrição. Encurtar as descrições para todas caberem
  não melhorou o roteamento medido. Evidência: mesmo registro, tarefas 8 e 9.

- 2026-12-02 binário: o binário Bun não exporta tudo que o Node exporta; um import nomeado que falta (ex.: `import {
  stripTypeScriptTypes } from "node:module"`) compila sem erro e só quebra ao carregar, com testes e `npm run check`
  verdes porque rodam em Node. Usar import de namespace para APIs só do Node. `scripts/build-binaries.sh` agora roda
  `--version` do binário da plataforma local. Evidência: `nycode --version` do `main` `bc9519f` dava `SyntaxError`.

- 2026-12-03 bench: `bench.cli record` define `BENCH_API_BASE_URL` para um proxy em localhost, mas os casos `sec-*` da
  S1 rodam com `bwrap --unshare-net` e não o alcançam (recebiam respostas sintéticas vazias e estouravam 600 s como
  `infra: no model spend`). `runners.run_s1` remove `BENCH_API_BASE_URL` e `bench/run.py` executa etapas `internal` em
  fase separada antes de S4/S5 quando a variável está definida, evitando disputa no `models.json` do stage. E `--resume`
  soma no `--budget-usd` o gasto já feito. Evidência: `docs/bench/baseline-main-2026-12-02.md` ("Incidentes da rodada")
  e `bench/tests/runners/test_ask_and_record.py`.
- 2026-12-01 bench: `gate_sim.py` sem `--grid` mostra na coluna "Taxa nova" o fluxo sequencial real
  (`gate.decide`); "Taxa atual" é a rodada única k3 com as mesmas regras. O US$ usa `est_cost_usd` de
  `bench/suites.toml`, que superestima S4 e S5 cerca de 4x; com os preços medidos a rodada sem mudança custa
  US$ 4,5, não US$ 13. Evidência: `summarize(..., real=True)` em `bench/tools/gate_sim.py`; RUNBOOK "Regra de 90%
  pré-registrada".
- 2026-12-01 bench: `bench/suites/test_check_oracles.py` (3 testes) e `test_evidence_explains_a_failed_run` falham
  numa VM sem pytest no Python do sistema e com rodadas de avaliação antigas em disco; falham igual no `main`.
  Evidência: worktree de `origin/main` em 2026-12-01.
- 2026-11-26 subagentes: o campo `skills:` de um agente só encontra skills em `~/.nycode/agent/skills`, nos
  `.claude/skills` do cwd até a raiz e nas embutidas; não procura em `.nycode/skills`. Agentes do repositório que
  precisam de uma skill de `.nycode/skills` mandam lê-la pelo caminho. Evidência:
  `packages/coding-agent/src/extensions/claude-skills/index.ts:56-81`,
  `packages/coding-agent/src/extensions/subagent/registry/agents.ts:137-185`.
- 2026-11-26 hooks: hooks do `.claude/settings.json` do projeto somam-se aos padrões embutidos (`core-notes`); só o
  `hooks.<Evento>` de `~/.nycode/agent/settings.json` substitui o padrão daquele evento. Evidência:
  `packages/coding-agent/src/extensions/claude-hooks/config.ts:123-127` e `:266-267`.
- 2026-11-26 rules: uma rule de `.claude/rules/` com `paths:` é anexada quando um read, edit ou write toca um arquivo
  coberto pelos globs; sem `paths:` entra sempre. Evidência:
  `packages/coding-agent/src/extensions/claude-rules/index.ts:11-15`.
- 2026-12-01 bench: os trechos do `README.md` entre `<!-- bench:base -->` e `<!-- bench:rounds -->` (e os
  fechamentos `<!-- /bench:... -->`) são gerados a partir de `docs/bench`; edição à mão falha o `ci-static`
  (`python3 -m bench.cli publish --check`). Regravar com `publish --render`. Evidência: `bench/publish/readme.py`.
- 2026-11-26 harness: `.nycode/extensions/*.ts` fica fora do `tsconfig.json` e do `biome.json`, então o
  `npm run check` não verifica tipos nem formato dessas extensões. Evidência: `include` do `tsconfig.json` e
  `files.includes` do `biome.json`.
- 2026-11-26 ci: `scripts/ci/instruction_budget.py` só mede `packages/coding-agent/resources/{instructions,rules,skills,agents}`
  (de skills e agents, só `name` e `description`); o harness do repositório não conta. Evidência: o próprio script.
- 2026-11-26 changelog: seções lançadas linkam issues e PRs do repositório upstream; entradas novas do Nycode linkam
  `marcioazam/Nycode`. Evidência: `rg -o "github.com/[^/]+/[^/]+/(issues|pull)" packages/*/CHANGELOG.md`.
- 2026-12-01 bench: o Nycode não lê `ANTHROPIC_BASE_URL` do ambiente (a variável está só na lista de negação de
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
- 2026-12-01 chord: `app.test.ts` "marks base for a change of `base`'s files…" falhava ~16% sob carga (`expect(marks.some(… base)).toBe(false)`,
  linha 528): `writeFile` trunca antes de escrever, e um `#compareNow` do watcher que lê entre os dois vê arquivo vazio
  e publica `base: true` até a comparação seguinte. É o escritor não atômico do teste, não o watcher (um leitor não
  distingue truncamento de edição); o teste agora regrava por `rename`. Evidência: 19/120 falhas antes, 0/120 depois
  (8 loops paralelos do teste isolado); `packages/chord/src/node/plugins/sources/watcher.ts:328`.
- 2026-12-02 testes: três testes dependiam do relógio e falhavam com a máquina em carga 30+. `eventually`
  (`packages/durable/test/support/task-support.ts`) desistia após 200 turnos de `setTimeout(0)` (~200 ms) e agora exige também
  10 s; `tools-images.test.ts` "prepares in a worker thread" comparava a maior pausa do event loop com 100 ms
  absolutos e agora usa o mínimo de 3 medições contra metade da pausa inline (mesma carga); `init-failure-retry.test.ts`
  usava `startupTimeoutMs`/`diagnosticsWaitMs` de 150 ms, menos que a partida do node sob carga, e agora usa tetos de
  2 s/10 s. Padrão: limite de espera é teto, não atraso; limite de latência é relativo a um controle. Evidência:
  `codemode.test.ts` "records a count…" falhou 2/20 sob 24 laços de CPU, 0/20 depois.
- 2026-12-02 testes: `codemode.test.ts` "times a script out across a restart…" usava `timeout_ms: 300`, que também
  arma o timer real da VM; sob carga o script estourava antes de chegar ao `tools.hold` e o `restart` esperava o
  `hold` para sempre (timeout de 5 s no `./test.sh`). Agora o prazo é 60 s e o reinício avança o relógio da Harness
  (`setup.now`) além dele. Evidência: 16/20 falhas sob 24 laços de CPU na A1 e 6/10 numa worktree sem mudança no
  durable, 0/20 depois.
- 2026-12-03 git LFS: mover um arquivo LFS com `git mv` e trocar a linha dele no `.gitattributes` no mesmo commit gravou
  o binário inteiro (`doom.wasm`, 380 KB, no checkpoint 3 do épico, `ab68d66dd`) em vez do ponteiro de 131 bytes: o
  arquivo foi para o índice antes de o caminho novo ter `filter=lfs`. Sintoma: `git archive` avisa "should have been
  a pointer". Correção: `git rm --cached <arquivo> && git add <arquivo>` depois do `.gitattributes` novo. Conferência
  de todos: `git ls-files | git check-attr --stdin filter | grep ': filter: lfs'` e `git cat-file -s :<arquivo>`
  (um ponteiro tem cerca de 130 bytes).
- 2026-12-02 testes: `packages/chord/test/jobs/persisted.test.ts` "an overflow of held ops stores the next change as a
  base" faz 10.001 mudanças de estado (`MAX_PENDING_OPS + 1`): ~0,8 s sozinho e 6,7 s sob a carga do `./test.sh`, acima
  do teto padrão de 5 s do vitest. Agora tem teto explícito de 60 s, como `host-link.test.ts`. Evidência: gate da
  `feat/kimi-a2-permissoes` em `09e5583af` (único vermelho, num pacote que a branch não toca). Na rodada seguinte, com
  outra sessão carregando a máquina (load 25-29 em 24 threads), `state-fuzz.test.ts` (100 sementes, ~2 s sozinho)
  estourou os mesmos 5 s e ganhou o mesmo teto.
- 2026-12-06 CI: os jobs `test (*)` do CI rodam Node 22 (`node-version: 22`), e a máquina local usa Node 24. Duas
  falhas só apareciam no CI e reproduzem com o Node 22 do mise (`~/.local/share/mise/installs/node/22.*/bin/node`):
  `AbortSignal.any([sinal, AbortSignal.timeout(ms)])` segura a chamada inteira (stream e mensagens) até o timeout
  disparar (teste de vazamento do `mistral-conversations`; correção: timer limpo ao chegar o cabeçalho), e o libuv do
  Node 22 faz `listen` num caminho de socket Unix maior que `sun_path` truncando o nome em vez de falhar (daemon de
  sessão em segundo plano pendurado com `ENOENT` no `chmod`; correção: recusar o caminho antes do `listen`). Falha que
  só aparece no CI: rodar o teste com o Node 22 antes de mexer no teste.
- 2026-12-06 gitleaks: o `ci-security` roda `check-leaks.sh --history` sobre todo o histórico do head, e os commits
  antigos ainda têm os arquivos nos caminhos de antes. Ao mover um teste listado num allowlist de `.gitleaks.toml`,
  acrescentar o caminho novo sem tirar o antigo; trocar um pelo outro deixou o scan de árvore limpo e o de histórico
  vermelho (PR #539). Conferência local: `LEAKS_LOG_OPTS=HEAD bash scripts/check-leaks.sh --history`.
- 2026-12-06 testes de watch: com o inotify da máquina esgotado (um `fff-mcp` segurava ~997 mil dos 1.048.576
  `max_user_watches`), o watcher nativo cai para polling já no `open` e reporta um `overflow` legítimo antes do stop. O
  caso "watch stops reporting once stopped" da conformidade de `durable` comparava todos os eventos com `[]` e falhava
  em `durable` e `env` (Local, Remote). Agora aceita só `overflow` antes do stop e exige zero depois. Diagnóstico:
  somar as linhas `^inotify` de `/proc/*/fdinfo/*` por processo.
- 2026-12-06 recursão e JIT: uma função recursiva que passa a 5.000 níveis num teste pode estourar a pilha só quando
  roda sem otimizar (quadros maiores); com a máquina carregada o V8 otimiza mais tarde e o gate falha onde o teste
  isolado passa (`sameJson` do chord, PR #539). Reproduzir a frio num `node` novo, sem aquecer a função. E no bash,
  `sleep` por linha num escritor de fundo é um fork por linha: sob carga ele atrasa mais que a folga de 100 ms
  depois da saída do shell (`EXIT_STDIO_GRACE_MS`); `read -t` num pipe mudo dá a pausa sem fork.
- 2026-12-04 bench: o `mypy` do `scripts/ci/run-static.sh` roda cada arquivo com `MYPYPATH=<dir>` e vê
  `bench/cli/__init__.py` como `__main__`: qualquer `from bench.cli import x` (ou `from . import x`) dentro dele falha
  (`Source file found twice` / `__main__ does not explicitly export`). Módulo novo de CLI vai para outro pacote
  (`bench/classify/prcli.py`) e o `__init__` só importa de lá. Evidência: mypy no HEAD limpo vs. com o import.
- 2026-12-04 bench: os traces guardados do braço `nycode` no tier `pr` (base `bc9519f7e`, 428 runs) só chamam `bash`
  (ou `Bash`) e `read` (ou `Read`); nenhuma ferramenta de extensão, skill ou agente aparece. O mapa peça->tarefa do
  bench-pr adaptativo cobre 2 de 55 peças, e as outras ficam em `known_uncovered` (rodam como core). Evidência:
  `docs/bench/pieces-map.json`, `bench.metrics.trace.parse` sobre `harbor/*/agent/events`.
- 2026-12-04 bench: rodadas guardadas do bench-pr anteriores a 2026-11-26 (antes de `docs/bench/baseline-main`
  existir no git) compararam contra `~/.local/state/bench/baseline-nycode-2026-11-24` (mesmo `arm_version` 2.0.2 e
  `overlay_sha`); várias não têm merge-base com o `main` atual (histórico reescrito), e os arquivos do PR vêm da API do
  GitHub (`gh api .../pulls/N/files --paginate`; `gh pr view --json files` corta em 100). Evidência:
  `runs/53b614262*/meta.json`, `python3 -m bench.cli pr-replay --legacy-base ...`.
- 2026-12-04 bench: as soluções oráculo do TB 2.1 baixam de hosts fora dos registros de pacote: `download.qemu.org` e
  `archive.org` (install-windows-3.11), `opam.ocaml.org` e `coq.inria.fr` (compile-compcert), `www.povray.org`
  (build-pov-ray). Sem eles no allowlist, o proxy corta o TLS (`OpenSSL ... unexpected eof`) e a validação exclui a
  tarefa como se fosse quebrada. Evidência: `agent/oracle.txt` da validação de 2026-12-04, `_TB21_PKG_HOSTS`.
- 2026-12-04 bench: o allowlist de hosts do TB 2.1 passa de 512 caracteres e usa curinga (`*.us.archive.org`);
  `sota validate` não passa por `sota_exec.validate_host_policy`, mas `sota run` passa, e a regex antiga recusava os
  dois (`ValueError: invalid setup_allowed_hosts`) só depois do dry-run. A regex aceita agora hosts separados por
  vírgula com `*.` opcional no início, até 2048 caracteres. Mais hosts de oráculo: `data.rcsb.org`,
  `pubchem.ncbi.nlm.nih.gov`, `www.fpbase.org` (protein-assembly, que mesmo assim falha por deriva dos dados),
  `ossci-datasets.s3.amazonaws.com` (MNIST do torchvision no verificador de pytorch-model-cli), Launchpad
  (rstan-to-pystan). Evidência: `bench/tests/sota/test_harbor_exec.py`, `bench/tasks/tb21.excluded.json`.
- 2026-12-04 bench: o estado local em `~/.local/state/bench` não é durável: uma limpeza de disco apagou as 50 pastas
  de novembro, com todas as rodadas dos braços de referência. Só sobra o que está no git (`docs/bench/**/runs.jsonl`,
  sem transcrições). Toda rodada de referência nova versiona o `runs.jsonl` em `docs/bench/`. Evidência: RUNBOOK,
  parágrafo depois de "Referências guardadas".
- 2026-12-09 deps: o `.npmrc` tem `min-release-age=2` (exceto o escopo de `.npmrc:3`): o npm só instala versão publicada
  há mais de 2 dias, e pedir uma mais nova falha com `ETARGET` ("No matching version found") mesmo com ela no
  registro. Um bump de dependência espera esse prazo. Evidência: `.npmrc:2-3`;
  `docs/audits/soteiros-coding-agent-2026-12-09.md`, D15.
- 2026-12-09 confiança: `--approve`/`-a` só põe `projectTrustOverride` e não grava decisão. Num projeto com forma
  Claude (`.claude/`, `.mcp.json`) que `hasTrustRequiringProjectResources` não vê, `isProjectApproved` ainda exige
  decisão salva ou o prompt, e sem UI nega: `nycode -p --approve` não liga hooks, comandos, regras nem servidores
  MCP desse projeto (ADR-0046). Evidência: em `packages/coding-agent/src/`, `cli/args/args.ts:437-438` e
  `extensions/_shared/project/project-approval.ts:160-172`.
- 2026-12-09 runtime: `setTimeout` com atraso acima de 2147483647 ms (cerca de 24,8 dias) dispara depois de 1 ms,
  com `TimeoutOverflowWarning`. Timer calculado de uma data vinda de fora (header de reset, expiração) precisa de
  teto. Evidência: <https://nodejs.org/api/timers.html#settimeoutcallback-delay-args>;
  `packages/coding-agent/src/extensions/status-line/index.ts:431-432`.
- 2026-12-09 binário: no binário Bun compilado, `process.execPath` é o próprio Nycode, e `process.execPath -e <script>`
  roda o entrypoint dele (lá `-e` é `--extension`) em vez de avaliar o script. Filho que precisa do runtime JS vai com
  `BUN_BE_BUN=1` na env quando `isBunBinary`; o Node ignora a variável. Evidência: spike com Bun 1.4.5 em
  `docs/audits/soteiros-coding-agent-2026-12-09.md`, D16; `packages/coding-agent/src/fs/safe-file-io.ts:180`.
- 2026-12-09 env: no Windows o nome de variável de ambiente não tem caixa (`Path`, `PATH` e `path` são a mesma), e o
  `process.env` do Node segue o SO. Lista de bloqueio de nomes de env compara sem caixa, ou `node_options` passa onde
  `NODE_OPTIONS` cai. Evidência: <https://nodejs.org/api/process.html#processenv>;
  `packages/coding-agent/src/extensions/env-settings/index.ts:221` (`isRepoHostileEnvKey`).
- 2026-12-09 install-lock: o gerador de `packages/coding-agent/install-lock/` é
  `scripts/package-artifacts/generate-coding-agent-install-lock.mjs` (`npm run install-lock:coding-agent`, e
  `check:install-lock:coding-agent` no `npm run check`). Docs antigos citam
  `scripts/generate-coding-agent-install-lock.mjs`, que não existe mais. Evidência: `package.json:27,50`.
- 2026-12-09 ci: o semgrep do `ci-security` (`p/default`, só achados novos desde a base) falha em todo `new RegExp`
  montado de template ou variável (`detect-non-literal-regexp`), mesmo com entrada fixa, e o `npm run check` e os
  testes não pegam. Regex de lista fixa vai como literal; quando ela precisa ser dinâmica, `nosemgrep` com o motivo,
  como em `packages/tui/src/editor/completion/autocomplete-triggers.ts:22`. Evidência:
  `docs/audits/soteiros-coding-agent-2026-12-09.md`, D29.
- 2026-12-09 chord: `holds.test.ts` "costs about as much per member at 16,384 members as at 256" compara tempos
  (teto de 3,25 na razão) e falhou com a suíte inteira rodando junto com gates de outras sessões: 6,70 com load 54.
  Isolado passou 3 de 3 com load perto de 40. Se ele falhar num gate, rode-o sozinho antes de suspeitar do diff.
  Evidência: `docs/audits/soteiros-coding-agent-2026-12-09.md`, D30.
