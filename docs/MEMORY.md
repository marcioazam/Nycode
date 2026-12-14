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

- 2026-12-12 bench: o bundle do Harbor (`bench/harbor/bundle.sh`) não levava `packages/coding-agent/resources/`, que o
  pacote npm (`files`) e o binário (`build-binaries.sh`) levam. No contêiner do Terminal-Bench o prompt saía sem
  contrato (o piso do headless não acha `instructions/headless.md`), sem a ferramenta `skill` e com o `<ponytail>` do
  texto de reserva. Medido: 3.877 tokens no 1º pedido do controle das rodadas 1 e 2 do goal 2026-12-11 (mediana de 162,
  `docs/bench/goal-2026-12-11.md`); estimado pela contagem de caracteres (±60, sem medida de tokens): ~4.670 com
  `resources/`. O efeito no acerto não foi medido. A lista do §2.2 de `09-paridade-e-benchmark.md` partia do que o JS
  do bundle precisa para rodar, sem decisão sobre `resources/`. Agora o `bundle.sh` copia os arquivos rastreados de
  `resources/` menos o que o `resources/.npmignore` tira do pacote npm (`schemas/` não é lido pelo runtime e fica de
  fora), e falha se o contrato ou o ponytail não entrarem (checkout sem git ou `resources/` não rastreada). Rodadas de
  TB anteriores medem a variante sem `resources/`. Evidência: `bench/tests/harbor/test_nycode_bundle.py`.

- 2026-12-12 ci: o CI hidrata os dados de modelos do catálogo ao vivo do models.dev (`npm run hydrate:model-data`),
  então um modelo que o models.dev remove quebra `build-check` e `test (other)` em todo PR no mesmo dia (`getModel`
  com id removido deixa de compilar e `openai-responses-compat.test.ts` cai em `undefined.compat`), sem mudança
  no repositório. O upstream costuma corrigir; portar só a parte de catálogo, fiel ao texto, para o próximo sync
  mesclar limpo. Caso de 2026-12-12: o models.dev removeu OpenAI `gpt-5`, `gpt-5-mini`, `gpt-5-nano` e `gpt-5-pro`;
  os testes passaram para `gpt-5.4-mini` / `gpt-5.4` / `gpt-5.1` (o caso "sem xhigh"). Evidência: PR #606, run
  48993663633, jobs 150693729785 e 150693729659; commit upstream 7175d0663 (#13058). No mesmo dia a lista
  `zai-coding-plan` caiu de 8 para 3 modelos (restaram `glm-5.3`, `glm-5.3-flash`, `glm-5.4`); o upstream não tinha
  correção, então a correção é própria, só em testes (#608): ids trocados pelos três restantes (o `glm-5.3-flash`
  no teste de preço de API, porque o preço dele no plano é zero), e o que valia só para `glm-5.2` e `-highspeed`
  (mapa `off: "none"`, custo zero sem preço de API) passou para
  `packages/ai/test/catalog/providers/labs-cn/zai-models.test.ts`, com fonte sintética.

- 2026-12-12 testes: num e2e com tmux, `tmux kill-server` volta antes de as CLIs que ele derruba terminarem o
  desligamento, e uma CLI ainda gravando no diretório do agente fez o `rmSync` da limpeza falhar com `ENOTEMPTY`
  mesmo com novas tentativas. A limpeza espera sair todo processo que cita o diretório privado na linha de comando
  (`pgrep -f`) e só então remove; quem sobra depois do prazo leva SIGKILL. Evidência: CI do #595, job 150747235632
  (`native-cli-e2e.test.ts`, `ENOTEMPTY ... dequeue/agent`); `test/modes/interactive/send-now/teardown.ts` e o teste
  ao lado.

- 2026-12-02 testes: `./test.sh` herda o `TMPDIR`, e o de um subagente do Nycode é longo
  (`/tmp/nycode-scratch/<pid>-<id>`, `core/subagent/scratch.ts`). Com ele, dois testes do coding-agent falham só
  pelo tamanho do caminho: `bg-sessions/lifecycle.test.ts` (`listen EINVAL`, socket Unix acima do limite de
  `sun_path`) e `transcript/render.test.ts` (`toolLine` trunca o caminho). Gate rodado por subagente usa
  `TMPDIR=/tmp ./test.sh`, como no CI. Evidência: 2/27 falham com o `TMPDIR` longo e 27/27 passam sem ele, no head
  `00c30570d` de `feat/cos597c-sota`.
  Em 2026-12-12 o mesmo erro apareceu em `extensions/cross-session/` (`hardening`, `security-and-uds`,
  `confirm-preview`: 10 de 14 falham com `TMPDIR` de 110 caracteres); os três passaram a criar o diretório dos sockets
  com `mkdtempSync` em `/tmp`, como os testes de `bg-sessions`.

- 2026-12-10 testes: `Failed to load extension "builtin:subagent": EACCES: permission denied, rm
  '/tmp/nycode-scratch/<pid>-<id>'` ao abrir um subagente vem de um scratch antigo (dono morto) com um diretório
  trancado (`chmod 000`): a varredura (`sweepScratch`, `core/subagent/scratch.ts`) chama `rmSync` sem `try`.
  Recuperar com `chmod -R u+rwX <dir>` e `rm -r <dir>`. A origem era o bench, num gate rodado por subagente (herda o
  `TMPDIR` dele): o `finally` do `run_case` (`bench/runners.py`) não apagava um workdir com diretório trancado
  quando o agente estourava o tempo ou quando um mutante do ci-mutation quebrava a limpeza. Agora o `finally`
  destranca antes de apagar, e o `run-static.sh mutation` põe o `TMPDIR` dos testes dentro do scratch e o apaga com
  `chmod -R`. Evidência: `bench-h-rodir-*/hidden` (modo 000) em `/tmp/nycode-scratch/2285631-71a70352`;
  `test_agent_timeout_removes_a_workdir_the_agent_locked` e o caso "locked ones included" de
  `scripts/checks/run-static.test.mjs`.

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

- 2026-12-12 bench: `bench run --resume` agora refaz só linhas de infraestrutura (`runners.is_infra`: erro sem custo,
  `infra`, `harbor exit`), como o `sota run --resume` já fazia; antes, refazia também falhas pagas (timeout do agente
  com custo, `refusal`, `max_budget_usd`), dando uma segunda chance ao braço retomado. Evidência:
  `_kept_runs` em `bench/run.py` e `test_execute_resume_reruns_only_infra` em `bench/tests/test_cli.py`.
- 2026-12-12 bench: no TB 2.x pelo Harbor, quando a conta OAuth do bench esgota a cota, qualquer braço (Nycode ou de
  referência) termina a execução com `ApiRateLimitError` e a transcrição (`agent/pi.txt`) traz "Server requested Ns retry
  delay". A janela da conta reabre N segundos depois do fim dessa execução. Retomar antes disso só gera outra linha
  de infraestrutura. Uma rodada de 810 execuções usou quatro janelas, e a última execução, ao bater no limite,
  segurou a rodada por 14.447 s. Evidência: `latest_reset` em `goal11-tools/r2-resume-prep.py` e o registro da
  rodada 2 em `docs/bench/goal-2026-12-11.md`.
- 2026-12-12 bench: numa etapa interna (S1), o `bench/run.py run --resume` refaz todas as repetições de um caso que
  tenha alguma faltando ou de infraestrutura, porque o runner de evals recebe um único `--k`. Depois, `fresh()`
  descarta as repetições que já tinham resultado, mas o custo delas foi pago. Num braço de referência (`cc-vanilla`,
  `pi-vanilla`), isso roda de novo um caso já rodado. Por isso uma rodada parcial de referência na S1 para e espera
  decisão, em vez de ser retomada. Evidência: `bench/run.py`, etapa `internal` (`todo`, `runners.run_s1` e
  `fresh(part)`).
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
- 2026-12-10 ci: `scripts/ci/instruction_budget.py` mede dois grupos, cada um com o seu teto: `product`
  (`packages/coding-agent/resources/{instructions,rules,skills,agents}`; de skills e agents, só `name` e `description`)
  e `repo` (o `AGENTS.md` inteiro e `name` e `description` das skills e agents de `.nycode/`). Encolher um grupo não
  libera o crescimento do outro. Evidência: `group_totals` e `ceilings` no próprio script (ADR-0050).
- 2026-12-10 rules: uma rule de `.nycode/rules/` nunca é anexada pelo Nycode, que procura só `.claude/rules/`, e o
  repositório não tem `.claude/` (ADR-0021). Ela só chega ao modelo pelo link no `AGENTS.md`, que
  `scripts/harness/repo/test_harness_pointers.py` exige. Evidência:
  `packages/coding-agent/src/extensions/claude-rules/index.ts:381`.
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
- 2026-11-26 upstream: o gist de sessão que `/ir` procura nos comentários de uma issue é postado pelo workflow
  `.github/workflows/issue-analysis.yml` do upstream, que não existe neste fork. Com URL de issue, `/ir` pergunta à API
  do GitHub se o repositório tem o workflow (`repoRunsIssueAnalysis`) e, sem ele, falha dizendo para importar por gist,
  URL de compartilhamento ou `.jsonl`; se a checagem falha (rede, limite), a busca nos comentários decide. Evidência:
  `.nycode/extensions/import-repro.ts`, `repoRunsIssueAnalysis` e o erro logo abaixo dela.
- 2026-12-01 ci: `scripts/ci/run-security.sh` roda o semgrep num clone do diretório git comum, onde `origin/main`
  aponta para o `main` **local**; um `BASE_SHA` passado como nome de ref deixava a baseline velha e achados já no
  `main` voltavam como novos. `scripts/ci/local.sh` agora resolve a base para SHA antes. Evidência: clone de teste
  com `git rev-parse origin/main` igual ao `main` local; gate do #475 em 2026-12-01.
- 2026-12-01 ci: `./test.sh` de várias worktrees em paralelo estoura timeouts de teste por carga; gates de PR rodam
  em série. Evidência: gate do #451 em 2026-12-01.
- 2026-12-02 testes: `packages/coding-agent/test/extensions/lsp/init-failure-retry.test.ts` usava
  `startupTimeoutMs`/`diagnosticsWaitMs` de 150 ms, menos que a partida do node com a máquina em carga 30+, e agora
  usa tetos de 2 s/10 s. Padrão: limite de espera é teto, não atraso; limite de latência é relativo a um controle.
  com `git rev-parse origin/main` igual ao `main` local; gate do #475 em 2026-12-01 (`apps/p2/plugins/discord/worker.ts:328`).
- 2026-12-01 ci: `./test.sh` de várias worktrees em paralelo estoura timeouts de teste (`resource-loader.test.ts`
  30 s, `codemode.test.ts` 5 s) por carga; gates de PR rodam em série. Evidência: gate do #451 em 2026-12-01.
- 2026-12-09 testes: com um Terminal-Bench de outra sessão na máquina (load 40+ em 24 threads), o `./test.sh` falha
  em testes do `coding-agent` que passam sozinhos: `runtime-safety-abort.test.ts` "resumes a bridge call and a
  permission request…" (a janela de lote fecha antes da chamada `echo`), `late-tool-result`, `runtime-safety-lifecycle`
  e `runtime-safety-quota` do `antigravity-acp`, `tool-renderer-examples.test.ts` (60 s) e `bidirectional-protocol.test.ts`
  (timeout no `initialize`). Antes de culpar uma mudança, rode esses arquivos sozinhos e confira `uptime`. Evidência:
  duas rodadas com 1 e 6 falhas, os 6 arquivos com 108 de 108 testes passando sozinhos (`docs/audits/soteiros-agent-2026-12-09.md`).
- 2026-12-12 bench: com uma rodada paga no mesmo host e o gate a nice 19 (pytest em 559 s em vez de ~240 s), dois testes de
  `bench` falharam por carga: `bench/routing/test_run.py::test_unknown_cost_and_timeout` (o `timeout=0.5` do
  `run_attempt` corre desde o `Popen`; a partida do interpretador do falso passava disso e o `message_end` sem custo
  não era lido: `cost_unknown == 0`) e os três testes de `bench/tests/select/test_replay.py` que gravam com o braço
  falso (`make_case` tem `timeout_s` 3, curto para interpretador mais uma ida HTTP). Um `time.sleep` no topo do
  falso reproduz as duas falhas; os testes agora usam teto de 5 s (o falso dorme 30 s) e `timeout_s=120` (a corrida
  acaba quando o braço sai). Timeout curto só cabe onde ele é o comportamento testado e o falso já emitiu antes dele.
  Evidência: `test_unknown_cost_and_timeout` em `bench/routing/test_run.py` e `ARM_TIMEOUT_S` em
  `bench/tests/select/test_replay.py`; o gate de 2026-12-12 03:36 (rodada paga no host) falhou nos dois, e o do
  `187f963d0` (carga 20 a 40) passou.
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
- 2026-12-06 CI: os jobs `test (*)` do CI rodam Node 22 (`node-version: 22`), e a máquina local usa Node 24. Duas
  falhas só apareciam no CI e reproduzem com o Node 22 do mise (`~/.local/share/mise/installs/node/22.*/bin/node`):
  `AbortSignal.any([sinal, AbortSignal.timeout(ms)])` segura a chamada inteira (stream e mensagens) até o timeout
  disparar (teste de vazamento do `mistral-conversations`; correção: timer limpo ao chegar o cabeçalho), e o libuv do
  Node 22 faz `listen` num caminho de socket Unix maior que `sun_path` truncando o nome em vez de falhar (daemon de
  sessão em segundo plano pendurado com `ENOENT` no `chmod`; correção: recusar o caminho antes do `listen`). Falha que
  só aparece no CI: rodar o teste com o Node 22 antes de mexer no teste. Vale também para teste de tempo: em 2026-12-11
  o `emphasis-scaling.test.ts` mediu 9,1x para entrada 4x no CI (limite 8x) e passou no gate local, porque o parse
  superlinear de Markdown pesa mais no Node 22 (`"[x] ".repeat(n)`: 14x no Node 22 contra 8,7x no Node 24). Evidência:
  PR #595, job `test (other)` de `c831dc2cf`.
- 2026-12-06 gitleaks: o `ci-security` roda `check-leaks.sh --history` sobre todo o histórico do head, e os commits
  antigos ainda têm os arquivos nos caminhos de antes. Ao mover um teste listado num allowlist de `.gitleaks.toml`,
  acrescentar o caminho novo sem tirar o antigo; trocar um pelo outro deixou o scan de árvore limpo e o de histórico
  vermelho (PR #539). Conferência local: `LEAKS_LOG_OPTS=HEAD bash scripts/check-leaks.sh --history`.
- 2026-12-06 recursão e JIT: uma função recursiva que passa a 5.000 níveis num teste pode estourar a pilha só quando
  roda sem otimizar (quadros maiores); com a máquina carregada o V8 otimiza mais tarde e o gate falha onde o teste
  isolado passa (PR #539). Reproduzir a frio num `node` novo, sem aquecer a função. E no bash,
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
- 2026-12-09 ci: o semgrep de `scripts/ci/run-security.sh` (`--baseline-commit`) reconhece um achado da base pelo
  trecho casado; mudar o texto de uma linha com achado antigo o faz voltar como novo e derruba o `local.sh`. A regra
  `missing-user-entrypoint` do `ENTRYPOINT` de `packages/evals/docker/Dockerfile` existia na base e só falhou quando a
  linha perdeu `--experimental-strip-types`. Evidência: semgrep 1.186.0 avulso nas cópias base e head do `Dockerfile`
  (as duas com o achado), `docs/audits/soteiros-evals-2026-12-09.md` (tarefa 13).
- 2026-12-09 docs: `scripts/check-refs.py` (no `ci-static`) exige que as skills citadas pelo nome com hífen em
  `docs/` existam em `packages/coding-agent/resources/skills` (`SKILL_PATTERNS`, `:38-44`); uma skill do harness
  pessoal citada assim derruba o gate. Cite pelo caminho fora do repositório (`~/.nycode/agent/skills/<nome>/SKILL.md`);
  o `scripts/refs-allow.txt` só vale para caminhos sob `packages/coding-agent/resources`. O mesmo vale para o comando:
  `skill:` seguido de um nome em minúsculas, em qualquer arquivo publicado (comentário de código, Markdown, JSON), conta
  como skill citada; o placeholder do comando escrito assim reprovou o gate do PR #597 (comentário de
  `headless-lean/index.ts`) e o do PR #599 (linha de status de `docs/bench/goal-2026-12-11.json`). Escreva o nome entre
  `<` e `>` ou descreva o comando. Evidência:
  `scripts/check-refs.py:296-301`, `docs/audits/soteiros-evals-2026-12-09.md` (tarefa 13).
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
- 2026-12-08 fork: `scripts/fork/all.sh` e `scripts/fork/post.sh` editam a árvore do upstream, que mantém o layout
  dele (ex.: `scripts/generate-coding-agent-install-lock.mjs` direto em `scripts/`). Trocar esses alvos pelos caminhos
  deste repositório quebra o sync: com `set -e`, o all.sh para no primeiro `sed -i` sem alvo. Conferir cada alvo com
  `git cat-file -e upstream/main:<caminho>`. Evidência: `docs/audits/zero-legado-2026-12-08/README.md`, Surpresas.
- 2026-12-08 npm: depois de apagar um workspace, `npm install --package-lock-only --ignore-scripts` pode deixar a pasta
  dele no lock marcada `extraneous`; uma segunda passada a tira. Rodar até o lock parar de mudar. Evidência:
  `docs/audits/zero-legado-2026-12-08/README.md`, Surpresas (a pasta de exemplo de tutorial do pacote apagado).
- 2026-12-08 worktree: um worktree novo não tem os dados de modelo (`packages/ai/src/providers/data/`, ignorados pelo
  git) nem `dist/`; antes de knip, testes ou bench rodar `npm ci --ignore-scripts`, `npm run hydrate:model-data` e
  `npm run build:offline` (o `build` regenera arquivos rastreados de modelo). O `core.hooksPath` (`.husky/_`) vem da
  config git comum e aponta para um diretório gerado que o worktree não tem: ali o `git commit` não roda o
  pre-commit, e `bash scripts/harness/repo/verify-all.sh fast` roda à mão. Evidência: `git config --get core.hooksPath`.
- 2026-12-08 exports: aumento de módulo não é import. `packages/coding-agent/src/core/keybindings/keybindings.ts`
  aumenta `Keybindings` com `declare module "@nycode/tui"`, e nem o knip nem um sensor de imports veem esse uso; sem o
  `export` no tui, o aumento não se funde e o `tsc` acusou 119 erros TS2345 em `keyof Keybindings`. Antes de tirar o
  export de uma interface: `rg -n 'declare module' --hidden`. Evidência: `docs/audits/zero-legado-2026-12-08/README.md`,
  tarefa 10.
- 2026-12-08 knip: workspace cujo `exports` aponta para `dist/` precisa listar as fontes das entradas em `entry` no
  `knip.json`. Sem isso, o modo `--include-entry-exports` não acusou nenhum export público do telemetry (escondia 36).
  Evidência: `knip.json`, workspace `packages/telemetry`; `docs/audits/zero-legado-2026-12-08/README.md`, tarefa 10.
- 2026-12-08 ci-static: tocar arquivo shell ou `.md` do upstream (fora das costuras ativas) faz o `shfmt -i 2` e o
  `markdownlint` checarem o arquivo inteiro, que tem tabs do upstream (`test.sh`, `packages/mcp/README.md`). Prefira
  não editar o arquivo; se a edição for necessária, registre a exceção (regra 2 da seção 7 do 08 proíbe reformatar).
  Evidência: `docs/audits/zero-legado-2026-12-08/README.md`, seção Gate.
- 2026-12-08 fork: `scripts/fork/tests/test_reproduction.sh` toma do commit upstream os arquivos `/vendor/` do lado de
  `f523ebd25`, porque o `rename.py` pula `/vendor/` desde o #539 e o commit de renome guardou `ldexp nycode cos` no
  `highlight.min.js`. Evidência: `scripts/fork/rename.py:23`; seção 4.3 do 08.
- 2026-12-09 bench: `sota run` só repassa ao Harbor as variáveis de `ALLOWED_HOST_ENV_KEYS`
  (`bench/harbor/sota_exec.py`); sem `NYCODE_BUNDLE` na lista, o agente instalava `/tmp/nycode-bundle.tgz` em vez do
  bundle pedido. O cache de execuções do Nycode tinha como chave só o commit do repo de bench, então uma rodada com
  outro bundle reaproveitava execuções de um bundle anterior; a chave agora inclui o sha256 do bundle
  (`_nycode_build_key` em `bench/sota/interleave.py`). Medida de mudança no produto com bundle próprio usa também
  `--no-nycode-cache`. Evidência: `test_build_harbor_env_passes_host_nycode_bundle` e
  `test_nycode_cache_never_reuses_runs_of_another_bundle`; rodada `iter1b-refusal-20261209` (4 linhas
  `reused_from_cache`).
- 2026-12-09 ci: `scripts/ci/run-static.sh` põe `~/.local/bin` na frente do `PATH`, então um `mypy` instalado como
  ferramenta do uv (`~/.local/bin/mypy`) vence o venv do CI. Sem `pytest` nesse ambiente, todo teste Python alterado
  falha o `mypy --strict (changed)` com `import-not-found` e `untyped-decorator`, que o CI (venv de
  `scripts/ci/requirements-ci.txt`) não mostra. Correção local: `uv tool install --force mypy==<versão do
  requirements-ci.txt> --with pytest==<idem> --with types-pyyaml==<idem>`. Evidência: gate local do #558 em
  `97a5c6c87` (19 erros) contra o mesmo `mypy` no venv do CI (0).
- 2026-12-09 extensões: o ACP liga várias conversas no mesmo processo. Cada `session/new` chama `bindExtensions` com
  instâncias novas das extensões e mantém as anteriores ligadas: o `AgentSession.dispose()` que o ACP chama no
  `session/load` de um id aberto e na saída não emite `session_shutdown` (só o `AgentSessionRuntime` emite, na troca
  de conversa e no `dispose` dele). Estado de extensão no nível do processo (registro de runs, `backgroundShell`) vê
  então mais de uma conversa ligada ao mesmo tempo, o que não acontece na TUI, no `-p` nem no RPC. Evidência:
  `modes/acp/acp-mode.ts` (`openSession`, `loadSession` e o fim de `runAcpMode`), `AgentSession.dispose` e
  `AgentSessionRuntime.dispose` em `core/agent-session/`, teste (l) de
  `test/extensions/run/conversation-targeting.test.ts`.
- 2026-12-09 codemode: no quickjs-wasi 3.7.1, um erro não capturável dentro de um job de promise (OOM depois de um
  `await`) faz `qjs_execute_pending_job()` devolver < 0 com o erro pendente na VM. O dreno de `vm.ts` lança
  `new JSException(vm.getException())`, como o `executePendingJobs()` da biblioteca; um `new Error(...)` genérico
  some com o `InternalError: out of memory`. Evidência: `limits-and-lifetime.test.ts`, "ends a script that runs out
  of memory after an await", vermelho nos 3 backends com `Error: Promise job failed` (registro
  `docs/audits/soteiros-codemode-2026-12-09.md`).
- 2026-12-10 ci: o `scripts/ci/local.sh` roda cada gate com HOME descartável (`local.sh:73`), então o pytest do
  `ci-static` não tem identidade git nem `~/.gitconfig`. Um teste Python que faz `git commit` num repositório temporário
  passa na máquina de quem desenvolve e falha no gate com exit 128 (`Author identity unknown`). O teste fixa a
  identidade e isola a configuração (`GIT_CONFIG_GLOBAL=/dev/null`, `GIT_CONFIG_NOSYSTEM=1`, `GIT_AUTHOR_*`,
  `GIT_COMMITTER_*`) em toda chamada ao git. Evidência: `GIT_ENV` em `scripts/harness/repo/test_verify_all.py`; 12/12
  falham com `env -i PATH="$PATH" HOME=$(mktemp -d)` sem ele e passam com ele.
- 2026-12-10 testes: o caso "resumes a bridge call and a permission request raised by the same inference together" de
  `packages/coding-agent/test/antigravity-acp/runtime/runtime-safety-abort.test.ts` falha sob carga com `expected echo
  and permission calls, got [antigravity_acp_permission]`. O `fixtures/fake-agent.mjs` manda o pedido de permissão pelo
  ACP 20 ms depois de chamar a ferramenta pelo bridge MCP; quando a chamada do bridge chega depois, o pedido de
  permissão fecha a fatia sozinho (`requestPermission` em `runtime/binding-pool.ts`) e o teste só vê a permissão. Uma
  falha desse caso no `./test.sh` não aponta para a mudança em teste. Evidência: falhou no gate de um branch sem diff
  em `packages/`; 0/20 falhas em série e 1/72 com 24 execuções em paralelo (`vitest --run <arquivo> -t <nome>`).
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
- 2026-12-10 scripts: `rm -r` sem `-f` pergunta antes de apagar arquivo somente leitura quando o stdin é um terminal, e o
  git grava os objetos com modo 0444. Por isso o `trap` de um script que cria repositório temporário travava o gate
  rodado num terminal. Agora o `local.sh` dá `</dev/null` aos gates (`:74`), e os `rm -r` de `test_merge_policy.sh:8`
  e de `run-security.sh:141,162` também leem de `/dev/null`. O semgrep roda com `--user "$(id -u):$(id -g)"` e
  `HOME=/tmp` (`run-security.sh:156`): como root, deixava em `~/.cache/nycode-ci` arquivos que só saem com `sudo`. As
  ferramentas do gate local ficam em `bin-<hash de install-tools.sh>` (`local.sh:17`), então um bump de pin reinstala
  todas. Evidência: `scripts/checks/regressions/test_ci_cleanup.py`.
- 2026-12-10 scripts: o `check-leaks.sh --staged` varre uma cópia do índice (`git checkout-index`), não a árvore de
  trabalho. Evidência: `scripts/checks/regressions/test_check_leaks.py`.
- 2026-12-09 tui: o marked decodifica referências numéricas (`&#27;`, `&#x9b;`, `&#13;`) no `inlineText`, depois do
  `sanitizeMarkdownSource` que o `Markdown` roda na fonte (`packages/tui/src/markdown/markdown.ts:108`). Limpar só a
  fonte deixa um controle C0 ou C1 escrito como referência chegar ao terminal: o token também precisa ser limpo
  (`MarkdownTokenizer.inlineText` em `packages/tui/src/markdown/markdown-parser.ts`). Um `new Marked()` próprio, fora
  desse tokenizer, não tem a limpeza. Evidência: `node_modules/marked/lib/marked.esm.js:14,54` (marked 18.3.0) e o caso
  "numeric reference" de `packages/tui/test/markdown/markdown-hardening.test.ts`.
- 2026-12-09 bench: `beh-short-contract` (suíte `behavior`) falha 0/3 nos três braços do panorama de 2026-12-08
  no mesmo item, `test_regression_test_catches_the_bug`: o modelo corrige o código mas não cria teste, porque o teste
  existente (`test_total_with_coupon`) já falhava antes da correção. Uma regra de teste de regressão no ponytail
  (commit `e1f421182`, revertido) não mudou nada: 0/3 → 0/3, e o modelo respondeu que o teste existente já cobre o
  caso. Evidência: `~/.local/state/bench/iter3-regtest-20261209-s9-behavior` e
  `docs/research/2026-12-09-teste-de-regressao.md`.
- 2026-12-09 chord: `installs-and-transfer.test.ts` ("a hold arriving meanwhile starts the worker after it", review
  M1) falha sob carga com `[true, true]`. O `exportData` (`running-app.ts`) solta a trava do worker e ainda espera o
  `rm` do diretório de staging no `finally`; nessa janela o worker do hold chega a `running`, e o laço do teste, que
  amostra até a promise resolver, conta isso como "rodou durante o export". A ordem do produto está certa (o worker só
  sobe depois do pack); o teste observa a promise em vez da trava. Evidência: gate do #563 em `d4ca113da` com a
  rodada TB 2.1 em paralelo (1 falha em 5.590); isolado, 5 de 5 passam.
- 2026-12-09 bench: o bench não mede o que só vale na sessão interativa: ele roda o Nycode em `-p`. Lá o
  `bash-main-guard` não atua (`isMainInteractive` pede `hasUI`), e o bash não adota timeout (`backgroundAllowed`
  pede `hasUI`). Isso se mede pelo censo das sessões gravadas em `~/.nycode/agent/sessions`, antes e depois. O
  script está em `docs/audits/cursor-agent-architecture-2026-12-09/README.md`. Evidência: `bench/runners.py:448`
  (`-p --mode json`), `extensions/_shared/ui/main-session.ts`, `extensions/_shared/seams/background-shell.ts`.
- 2026-12-09 sandbox: o sandbox de SO (`sandbox.mode: "workspace-write"`, bwrap ou Seatbelt) embrulha só o bash em
  primeiro plano. `run start` e `run_in_background` sobem o comando pela extensão `run`, que aplica só o sandbox de
  runtime (`sandbox.enabled`), e sem o filtro seccomp que o bash em primeiro plano recebe (`supportsSeccompFd`, fd 3).
  Quem manda algo para segundo plano precisa checar os dois sandboxes, como faz `canRunInBackground`. Os shells do
  `run` escrevem direto no log e seguem vivos quando o Nycode sai. O processo adotado no timeout mantém os pipes de
  saída com o Nycode: depois da saída morre na próxima escrita (SIGPIPE), e um que não escreve fica órfão.
  Evidência: `core/permissions/os-sandbox.ts` (`wrapShellConfigWithOsSandbox`, chamado só em
  `core/tools/shell/bash.ts`), `core/sandbox/runtime.ts` (`wrapBashOperations`), `extensions/run/shell.ts`
  (`startShell`, `adoptRunningProcess`), `extensions/run/section.ts` (`shutdown`).
- 2026-12-09 bash: o comando que o bash roda começa pelo `shellCommandPrefix` da sessão (`export GIT_EDITOR=true …`,
  mais de 80 caracteres), que vem antes do comando pedido. Um nome tirado do comando que roda sai igual para todos:
  os runs de `run_in_background` se chamavam todos `export GIT_EDITOR=true GIT_SEQUENCE_EDITOR=true …` (o nome de um
  run são os 80 primeiros caracteres) até o bash passar o comando pedido no `label`. Nome ou rótulo vem do comando
  pedido (`requestedCommand`). Evidência: `core/settings/settings-defaults.ts` (`shellCommandPrefix`),
  `core/tools/shell/bash.ts` (`bgCommand`, `label: requestedCommand`), `extensions/run/shell.ts` (`label`).
- 2026-12-09 estrutura: o `scripts/ci/lint/structure_changed.py` tira o `packages/ai/src/models.generated.ts` só do
  limite de linhas (`excluded()`). A contagem de arquivos do diretório soma todo arquivo de código, ele incluso, então
  `packages/ai/src/` já está no limite de 7 e um arquivo novo ali reprova o gate. Evidência: `check()` do script
  (laço `for directory in sorted(dirs)`), `find packages/ai/src -maxdepth 1 -type f` no `2e2649f4e`.
- 2026-12-09 testes: o `vitest.base.ts` e os `packages/*/vitest.config.ts` ficam fora do `include` do `tsconfig.json`
  e do `files.includes` do `biome.json`. O `npm run check` não verifica o formato nem o lint deles, e só verifica os
  tipos do `vitest.base.ts` pelos testes que o importam (`vitest-env-isolation.test.ts` no ai,
  `vitest-proxy-scrub.test.ts` no coding-agent). Para checar os tipos de um config, use um `tsconfig` temporário que
  estende o raiz e inclui o arquivo. Evidência: os dois `includes`, e `scripts/biome-check.mjs`, que roda
  `biome check .`.
- 2026-12-10 bench: o `BENCH_PR_SCOPED=1` que o `bench/classify/scope.py` imprimia para diff isolado (#533) nunca foi
  lido pelo `bench/tools/bench-pr.sh`, e o `scoped_gate` do mesmo arquivo não tem chamador fora dos testes: todo PR
  funcional roda o tier `pr` inteiro. Contrato antigo do modo `pr_scoped`: custo das suítes afetadas e economia de até
  82%. Contrato novo: custo e comando do gate que de fato roda (`bench/tools/bench-pr.sh --pr <PR>`), economia zero, e
  o custo das suítes só como nota. Evidência: `rg -n SCOPED bench/tools/` vazio; `test_scope.py`.
- 2026-12-10 harness: a extensão `claude-rules` do produto anexa regras por caminho só de `.claude/rules/` (projeto
  aprovado) e de `~/.nycode/agent/rules/`, nunca de `.nycode/rules/`; as regras do repositório chegam pelo link no
  `AGENTS.md` (ADR-0021, `scripts/harness/repo/test_harness_pointers.py`). Um checkout do snapshot `04669c852`, que
  versionava `.claude/rules/bench-sota.md`, deixa a cópia ignorada pelo git no checkout, e ela passa a ser anexada e a
  divergir da regra versionada; apagar a cópia. Evidência: `packages/coding-agent/src/extensions/claude-rules/index.ts`
  (`findNearestDir(cwd, ".claude/rules")`); `git log --all -- .claude/rules/bench-sota.md`.
- 2026-12-10 bench: a versão do Harbor que uma rodada usou está no `lock.json` de cada job (`/harbor/version`). O
  "0.25.0" do `harbor_bin()` antigo valia só sem `harbor` no `PATH`; o daqui (`uv tool`) foi 0.26.0, 0.27.0 e, desde
  2026-12-09 13:15, 0.28.0. Na 0.27.0 o agente instalado do Harbor que o `NycodeAgent` estende roda o CLI do agente
  num pipe com `| tee`, por `sh -c`, e o `pipefail` só vale quando o `sh` da imagem o tem; sem ele, uma saída com erro
  do CLI termina com status 0. A 0.28.0 propaga o status do CLI pelo descritor 3 (#4563). O commit do dataset git fica
  em `result.json` (`config.task.git_commit_id`) em todas essas versões, e o S2 o confere (ADR-0051). Evidência:
  `~/.local/share/uv/tools/harbor/uv-receipt.toml`; a classe base que `bench/harbor/nycode_agent.py` importa, em
  `harbor/agents/installed/` das duas versões no cache do uv.
- 2026-12-11 tui: extensão embutida que alcança um campo privado do TUI por cast (`tui as never`, `as unknown as`)
  não tem checagem de tipo, e uma refatoração da TUI a quebra sem erro nem teste vermelho. A divisão do
  `tui-alt-screen.ts` em `alt-screen/` (#539) trocou o campo `openUrl` por uma constante do construtor; a
  `code-blocks`, que embrulhava esse campo, passou a mostrar `/copy-code` em todo bloco no fullscreen e o clique deixou
  de copiar. O que a extensão precisa da TUI vira gancho público K10 (`packages/tui/src/alt-screen/public-hooks.ts`)
  com teste. Evidência: `git show 6df0983fc -- packages/tui/src/alt-screen/tui-alt-screen.ts`
  (`const openUrl = options.openUrl`); `packages/coding-agent/test/extensions/code-blocks/click.test.ts`.
- 2026-12-11 extensões: no RPC e no ACP, `ctx.hasUI` é verdadeiro (o contexto de UI não é o `noOpUIContext`), mas
  `ui.custom()` devolve `undefined` sem desenhar nada. Extensão que mostra componente próprio precisa também de
  `ctx.mode === "tui"` (`docs/rpc-extension-ui.md`). A `sheet-dialogs` (folha) olhava só `hasUI` e trocava o
  `confirm` por um cartão `custom()`, cujo resultado `undefined` vira `false`: toda confirmação de permissão em RPC
  era negada sem `extension_ui_request`, e no ACP (`bindExtensions` com mode `"print"` e `acpUiContext`, que espalha
  o `noOpUIContext`) o cliente nunca era consultado. Evidência: `test/e2e/tools/permissions-rpc.e2e.test.ts` (T67,
  vermelho antes do fix) e `test/extensions/sheet-dialogs/index.test.ts`; o caso ACP pelo código
  (`src/modes/acp/acp-mode.ts`, `acp-permissions.ts`, `sheet-dialogs/confirm.ts`).
- 2026-12-11 rpc: as respostas do RPC saem por `JSON.stringify`, que apaga campo `undefined`; um contrato
  `string | null` no `rpc-types.ts` precisa de `?? null` explícito no `command-handler.ts`, senão o cliente recebe
  `data: {}` e o tipo mente. O `get_last_assistant_text` sem texto respondia assim. Evidência:
  `test/e2e/sessions/rpc-session.e2e.test.ts` (B3, vermelho antes do fix) e
  `test/modes/rpc/server/command-handler.test.ts`.
- 2026-12-11 compactação: o `summarizeForCompaction` (`core/agent-session/compaction/summarization.ts`) roda o
  resumo com reaproveitamento de cache antes do `compact()`, e esse é o caminho padrão desde a rodada s10. Regra que
  só existe dentro do `compact()` não vale nele: o `compaction.mode: "algorithmic"` mandava pedido de resumo, e um
  erro recuperável que esgotou as tentativas falhava a compactação em vez de cair no resumo algorítmico (ADR-0026).
  As duas regras moram em `algorithmicCompaction` e `algorithmicFallback` (`core/compaction/compaction.ts`), chamadas
  pelos dois caminhos; regra nova de compactação vale para os dois. Evidência:
  `test/e2e/sessions/compaction-auto.e2e.test.ts` (B1 e B2, vermelhos antes do fix) e os três casos finais de
  `test/core/compaction/summary/summary-recovery.test.ts`.
- 2026-12-11 testes: o TUI que perde o terminal (tmux `kill-server`, janela fechada) grava `terminal_lost` em
  `<agentDir>/crashes.json` e ainda fecha `diag/traces.jsonl` e transcrições ao sair. Um harness que mata o tmux e
  apaga o HOME logo em seguida vê o diretório recriado depois do `rm`: 145 sandboxes `/tmp/nye2e-*` vazaram numa
  madrugada de testes. O `cleanup()` do sandbox E2E mata por SIGKILL todo processo com o HOME do sandbox (varre
  `/proc/*/environ`) e espera antes do `rm`. Evidência: `src/core/bug-report/crash-log.ts` (`terminal_lost`) e
  `packages/coding-agent/test/e2e/support/sandbox.e2e.test.ts` (vermelho sem a varredura).
- 2026-12-11 codemode: um `CodemodeSandbox` criado sem `wasm` e `workerUrl` procura o worker ao lado do módulo
  `@nycode/codemode`, que não existe no bundle (`dist/bundle/chunks/worker.js`); o binário standalone também depende
  do caminho que `getCodemodeWorkerSpecifier()` resolve (`bun-binary`). Todo sandbox do coding-agent passa
  `loadQuickJSWasm(getQuickJSWasmPath())` e `getCodemodeWorkerSpecifier()` (`src/config.ts`), como
  `extensions/codemode/execute.ts`. O runner de workflows não passava: todo `workflow` no CLI construído falhava com
  `Cannot find module '…/chunks/worker.js'`, e os testes de unidade, que rodam do fonte, não viam. Evidência:
  `test/e2e/agentic/delegation.e2e.test.ts` (E1-8, vermelho antes do fix).
- 2026-12-11 skills: `--no-skills` (`-ns`) e `--bare` valem para o carregador de recursos, mas não para as skills que
  a `claude-skills` entrega por `resources_discover` nem para a expansão e a ferramenta dela; essas só param com
  `NYCODE_SUBAGENT_NO_SKILLS=1`, a chave do subagente roteado (`extensions/subagent/routing/apply.ts`). O
  `applyStartupFlags` (`src/cli/startup/startup-flags.ts`) liga a chave com as duas flags, e os processos filhos a
  herdam. Evidência: `test/e2e/cli/flags-resources.e2e.test.ts` (`-ns disables…`, vermelho antes do fix) e
  `test/cli/args/session-and-resource-flags.test.ts`.
- 2026-12-11 permissões: o ACP liga as extensões com `mode: "print"` e uma UI que só repassa `confirm` ao cliente
  (`acpUiContext`, `src/modes/acp/acp-permissions.ts`); `select` e os outros diálogos respondem como sem UI. O gate
  perguntava com `select` (permitir, nesta sessão, sempre, negar), e toda escrita em modo default no ACP era negada
  sem `session/request_permission`. O `promptAllow` (`src/core/permissions/gate.ts`) usa `confirm` quando
  `ctx.mode === "print"`, então no ACP não há "permitir sempre". Pergunta que precisa chegar ao cliente ACP é
  `confirm`. Evidência: `test/e2e/modes/acp.e2e.test.ts` (vermelho antes do fix) e
  `test/core/permissions/gate.test.ts`.
- 2026-12-11 rpc: o servidor RPC só confere que a linha é um objeto JSON e segue com `parsed as RpcCommand`
  (`src/modes/rpc/rpc-mode.ts`); os campos não são validados contra o tipo de `rpc-types.ts`. Enum que vem do cliente
  precisa de checagem no `command-handler.ts`: `set_steering_mode` e `set_follow_up_mode` aceitavam qualquer texto e
  o gravavam nas configurações globais (`setGlobal`). Evidência: `test/e2e/modes/rpc-queue.e2e.test.ts` (vermelho
  antes do fix) e `test/modes/rpc/server/command-handler.test.ts`.
- 2026-12-11 edição: desde #539 o `read` numera cada linha (número alinhado e tab, `formatNumberedLines` em
  `src/core/tools/read/read.ts`; `NYCODE_READ_LINE_NUMBERS=0` desliga), e quem pós-processa o texto do `read` recebe
  esse prefixo. A `hashline-edit` (#471, `NYCODE_EDIT_MODE=hashline`) gerava a tag da linha numerada e o
  `edit_lines` confere a linha do arquivo, então nenhuma tag casava. `withoutReadNumbers`
  (`src/extensions/hashline-edit/hashline.ts`) tira o prefixo antes da tag. Evidência:
  `test/e2e/integrations/edits.e2e.test.ts` (hashline, vermelho antes do fix) e
  `test/extensions/hashline-edit/hashline-edit.test.ts`.
- 2026-12-11 comandos: dois comandos de extensão com o mesmo nome viram `nome:1` e `nome:2`
  (`src/core/extensions/runner/registry-queries.ts`), e o `/nome` puro não casa com nenhum: vai ao modelo como
  texto. A `claude-compat` e a `diagnostics` registravam `doctor` desde a v2.0.3 (#446); a `claude-compat` agora só
  registra `/checkup`. Nome de comando de extensão embutida precisa ser único entre as embutidas. Evidência:
  `test/e2e/integrations/misc.e2e.test.ts` (dois testes, vermelhos antes do fix) e
  `test/extensions/claude-compat/clear.test.ts`.
- 2026-12-11 extensões: depois de um `ctx.abort()` o run não drena a fila: `handlePostAgentRun`
  (`src/core/agent-session/run/run-lifecycle.ts`) devolve false com `agentRunAbortRequested`. Um
  `sendMessage(..., { triggerTurn: true })` feito no `agent_end` cai como steer (a sessão ainda está em run) e espera
  o próximo prompt. Quem aborta e quer um turno novo envia no `agent_settled`, que adia o envio para depois do settle
  (`deferredSettledActions`) e abre um run novo. Era o caso do stream-edit guard (`src/extensions/tool-guards/`).
  Evidência: `test/e2e/integrations/guards.e2e.test.ts` (dois testes, vermelhos antes do fix) e
  `test/extensions/tool-guards/tool-guards.test.ts`.
- 2026-12-11 extensões: `nycode.getSettings()` lança erro durante o carregamento das extensões (o runtime só ganha as
  ações no `bindCore`). Uma fábrica que lê settings ali e cai num `try` lê o padrão: a `cross-session` nunca registrava
  `list_agents` e `send_message` com `crossSession.enabled: true`, embora servisse o socket. Registro que depende de
  settings vai no `session_start`, como `apply-patch` e `context-index`. Evidência:
  `test/e2e/process/session/cross-session.e2e.test.ts` (vermelhos antes do fix) e
  `test/extensions/cross-session/security-and-uds.test.ts`.
- 2026-12-11 /cd: a transição de cwd (`src/core/cwd-switch/transition.ts`) só está ligada no modo interativo
  (`session-selectors.ts`), mas o marcador `nycode.session-cwd` é global e vale em todo modo. Nos modos headless o
  `switchSession` reabria a sessão no cwd antigo e o `/cd` anunciava o novo; agora `command-context-actions.ts` recusa.
  Ligar `/cd` fora do interativo exige um `TransitionHost` nesses modos. Evidência:
  `test/e2e/context/compat-commands.e2e.test.ts` (F2-20) e `test/modes/command-context-actions.test.ts`.
- 2026-12-11 tui: o `marked` corta o texto inline antes de cada `[`, então o ESC de uma cor que um transformer do
  `Markdown` acrescenta chega sozinho no fim de um pedaço. Sanitizar todo pedaço (CWE-150, desde o #582) apagava esse
  ESC, e a marca da mensagem do usuário virava `[38;5;141m❯[39m`. Só o pedaço decodificado (`text !== raw`) passa
  pelo sanitizer (`markdown-parser.ts`). Evidência: `packages/tui/test/markdown/markdown.test.ts` ("Transformer
  output") e `test/e2e/tui-ui/transcript-view.e2e.test.ts` (H8).
- 2026-12-11 extensões: o `message_end` chega às extensões antes de a sessão gravar a mensagem
  (`events/event-dispatch.ts`: extensões, ouvintes e só então `appendMessage`). Quem lê `getBranch()` ali não vê a
  mensagem nova: o sticky-prompt perdia o prompt mais recente. Use a mensagem do evento. Evidência:
  `test/extensions/sticky-prompt/index.test.ts` (BUG-K) e `test/e2e/tui-ui/transcript-view.e2e.test.ts` (H14).
- 2026-12-11 tui: o host de overlays guarda o objeto de opções e o lê a cada quadro, e o sticky-prompt se posiciona
  mudando esse objeto no `visible`. `TuiAltScreen.showOverlay` copiava as opções sem `maxHeight` (#539), e o overlay
  ficava com uma coluna no canto. Não copie opções de overlay. Evidência: H14 e
  `tui-alt-screen-rendering-and-indicator.test.ts` ("reads an overlay's options on every frame").
- 2026-12-11 --bare: o `NYCODE_BARE` só desliga o que cada dono checa com `isBareMode()` (`cli/args/bare-mode.ts`);
  o `noContextFiles` do resource loader cobre só os arquivos de contexto do core. A `context-file-imports` lê sozinha
  o `CLAUDE.md` do usuário, o `CLAUDE.local.md`, o `.claude/CLAUDE.md` e os aninhados, e a `claude-rules` as regras
  do usuário e do projeto; nenhuma checava. Quem descobre recurso por conta própria checa `isBareMode()` (memory,
  claude-hooks, mcp, context-file-imports, claude-rules). Não arme `CLAUDE_CODE_DISABLE_CLAUDE_MDS` no bare: ele
  tira também o contrato embutido (`core/prompts/builtin-instructions.ts`). Evidência: `cli-switches.test.ts` e
  `test/extensions/claude-rules/context-files.test.ts` (BUG-M) e `test/e2e/flags/instructions.e2e.test.ts`.
- 2026-12-11 CLI: uma flag que o `args.ts` conhece mas o `startup-flags.ts` repassa em `parsed.unknownFlags` precisa
  de um `registerFlag` numa extensão. O `applyExtensionFlagValues` (`agent-session/agent-session-services.ts`) faz
  de toda entrada sem registro um erro "Unknown option", e o `getFlag` só responde a flag que a própria extensão
  registrou (`extensions/loading/extension-api.ts`). O `--managed-only` nunca foi registrado (#465) e abortava todo
  run. Evidência: `cli-switches.test.ts` (BUG-N) e `test/e2e/flags/instructions.e2e.test.ts` (G3-3).
- 2026-12-11 hooks: o hub headless (`src/modes/json-event.ts`) só entrega o que alguém publica; o
  `emitHookLifecycleEvent` não tinha chamador e o `--include-hook-events` nunca imprimiu nada. Publica agora o
  `dispatchHook` (`extensions/claude-hooks/index.ts`), caminho de toda execução de hook, menos os `internal` do core.
  Os hooks de um evento rodam em paralelo (`Promise.all`): as respostas não seguem a ordem declarada. Evidência:
  `test/extensions/claude-hooks/bridge/events-and-env-file.test.ts` (BUG-O) e `test/e2e/flags/events.e2e.test.ts`.
- 2026-12-11 temas: o `modes/interactive/theme/theme.ts` lê `<agent-dir>/themes/` direto para listar, carregar por
  nome e vigiar, fora do resource loader que o `--no-themes` filtra; com `--no-themes` ou `--bare`, o
  `--use-theme <nome>` ainda aplicava o tema dessa pasta. O `main.ts` desliga essas leituras
  (`setCustomThemesDirEnabled`); um `--theme <caminho>` explícito continua valendo. Evidência:
  `test/modes/interactive/theme/theme-picker.test.ts` (BUG-P) e `test/e2e/flags/tui.e2e.test.ts` (G3-15).
- 2026-12-11 subagentes: desde o #477 cada filho troca o `TMPDIR` pelo seu scratch privado
  (`core/subagent/scratch.ts`), então o `os.tmpdir()` de um filho não é o do pai. O que a árvore divide entre
  processos sai do `scratchBase()` (`NYCODE_SCRATCH_BASE`, o `os.tmpdir()` da sessão principal): a raiz da frota
  (`fleet/store.ts`, senão o `team` do filho dava "no fleet directory") e o orçamento da lane
  (`nesting/index.ts`, senão cada processo tinha orçamento próprio). Evidência:
  `test/extensions/subagent/fleet/fleet.test.ts` e `nesting/subagent-nesting.test.ts` (BUG-Q) e
  `test/e2e/agentic/delegation.e2e.test.ts` (I3-13).
- 2026-12-11 lsp: um publish vazio apaga a entrada do `DiagnosticsStore` (`extensions/lsp/diagnostics.ts`), mas fica
  registrado em `published`. "Sem diagnóstico guardado" não quer dizer "servidor calado": com `lspV2` o
  `silentVerdict` só olhava se o arquivo estava aberto e chamava de `cold` um arquivo limpo. Agora pergunta
  `publishedFor(versão do documento aberto)`; publish sem versão conta, como no `waitForPublish`. Evidência:
  `test/extensions/lsp/v2/lsp-v2.test.ts` e `reactive/reactive-diagnostics.test.ts` (BUG-R) e
  `test/e2e/integrations/lsp-dap.e2e.test.ts` (I3-3).
- 2026-12-11 sessões `--bg`: o `stop`/`kill` pelo socket só fecha o servidor do daemon (`BgDaemonServer.stop`);
  quem encerra o processo é o `onStopRequested`, que o `main.ts` não ligava desde o #465. O run seguia com o
  socket fechado e o status "stopped". O `main.ts` liga agora o callback a um SIGTERM (stop) ou SIGKILL (kill) do
  próprio processo, depois do `stopped`. Evidência: `test/e2e/cli/background.e2e.test.ts` (I1-8, BUG-S).
- 2026-12-11 sessões `--bg`: só o processo com `NYCODE_BG_DAEMON=1` e `NYCODE_BG_ID` é o daemon de uma sessão
  (`cli/startup/launch.ts`, `main.ts`); um `--bg` sem eles é lançador e abre outra sessão com id novo. O
  `respawnBgSession` (`core/background-sessions/client.ts`) lançava assim e deixava o meta num pid morto; agora
  passa as duas variáveis (mais `--name` e `NYCODE_BG_WORKTREE`) e espera o processo antigo sair, porque o novo
  toma o lock da sessão e o caminho do socket. O limite segue aberto: um `--bg` é um run de print destacado
  (`resolveAppMode` com stdio ignorado dá print; `BgDaemonServer.writeOutput` não tem chamador) e o daemon relançado
  não tem prompt, então termina na hora. O que um respawn deve rodar é decisão do dono. Evidência:
  `test/e2e/cli/background.e2e.test.ts` (I1-7, BUG-T, bloqueado na parte da sessão viva).
- 2026-12-11 prompt: o `experimental.instructionDiff` monta a nota de diff (`prompt-loadout.ts`
  `preparePromptAndToolLoadout`), mas ela não chega ao fio no CLI. Com as extensões padrão, subagent, delegation,
  headless-lean e context-file-imports devolvem `systemPrompt` no `before_agent_start` a cada turno, e a projeção do
  prompt forçado (`installAgentForcedPromptProjection`) junta toda mensagem system num head só. Com `--no-extensions`,
  depois de `/reload` o pedido ainda leva uma única system com o arquivo novo inteiro (causa não isolada). O teste de
  unidade só vê a nota porque reaplica a loadout sem extensão que force o prompt. Evidência:
  `test/e2e/settings/experimental-2.e2e.test.ts` (J2-18, BUG-U, bloqueado).
- 2026-12-11 paleta de comandos: todo comando que uma extensão embutida registra precisa de uma linha (grupo e
  descrição pt-BR) em `extensions/command-palette/catalog.ts`; `test/extensions/command-palette/catalog.test.ts` lê
  os `registerCommand` do código e falha com "sem entrada no catálogo". O fix do BUG-F registrou `/checkup` sem a
  linha, e só a rodada de unidade da lane J5 pegou.
- 2026-12-11 ui-state: o `ui/editor.ts` resolvia o arquivo de estado por `resolveNycodeSettings` (env
  `NYCODE_UI_STATE` > `terminal.uiState` > `<agentDir>/ui-state.json`), mas o `a11y.ts` (/movimento), o
  `working.ts` (/dicas) e a paleta de comandos (recentes) liam só o env. Todos usam agora `uiStatePath(nycode)`
  (`extensions/_shared/ui/a11y.ts`). Evidência: `a11y.test.ts`, `working.test.ts` e `command-palette/index.test.ts`
  (BUG-V) e `test/e2e/display/settings-fx.e2e.test.ts` (J5-1).
- 2026-12-11 movimento: o nível efetivo é o mais estrito entre o ambiente (`NYCODE_REDUCED_MOTION`, `TERM`) e a
  escolha salva (`/movimento`), guardada no `globalThis` por `definirMovimento`; o `terminal.reducedMotion` do
  settings não entrava nessa conta, só no `reducedMotion(nycode)` dos avisos. O `a11y.ts` agora eleva a escolha salva
  para `reduzido` no `session_start` e no `/movimento` quando a configuração está ligada. Os avisos do core e o
  fleet-ui ainda leem só o env. Evidência: `a11y.test.ts` (BUG-W) e `settings-fx.e2e.test.ts` (J5-2).
- 2026-12-11 tui (modo regular): qualquer overlay, mesmo `nonCapturing` e vazio, desliga o ramo do `clearOnShrink`
  (`tui-main-screen.ts`, `hasOverlayEntries`) e completa cada quadro até a altura do terminal. O sticky-prompt
  montava um overlay também no modo regular, onde não desenha nada; agora só monta em `TuiAltScreen`. É o único
  overlay fixo das extensões padrão (o do `/btw` é passageiro). Evidência: `sticky-prompt/index.test.ts` (BUG-X) e
  `settings-fx.e2e.test.ts` (J5-3).
- 2026-12-11 settings: um setter do `SettingsManager` que valida (por exemplo `setEditorPaddingX`, 0 a 3) não protege
  o valor escrito à mão no `settings.json`; o getter precisa da mesma regra. O `getEditorPaddingX` passou a limitar.
  Evidência: `settings-display.test.ts` (BUG-Y) e `settings-fx.e2e.test.ts` (J5-5).
- 2026-12-11 code-blocks: a extensão substitui o `renderToken` do Markdown e desenha código e diagramas por conta
  própria, então as opções de `markdown.*` que o renderizador do core lê não chegam a ela sozinhas: o
  `markdown.mermaid: "off"` era ignorado e hoje é lido no `session_start`; o `markdown.codeBlockIndent` segue sem
  efeito com a extensão, por desenho (o bloco tem padding próprio). Evidência: `code-blocks/mermaid.test.ts`
  (BUG-Z) e `settings-fx.e2e.test.ts` (J5-7).
- 2026-12-11 extensões: `nycode.sendUserMessage` expande `/skill:` e templates e despacha comandos só com
  `expandPromptTemplates: true` (padrão `false` desde a v2.0.3); sem a opção o texto vai cru ao modelo. Os aliases
  `/ponytail-*` (`extensions/ponytail/index.ts` `sendAlias`) nasceram sem ela e nunca expandiram a skill; o teste de
  unidade fixava o texto cru e foi corrigido para o contrato do `docs/extensions.md` (o irmão
  `claude-compat/commands/skills/prompts.ts` já passava a opção). Evidência: `test/extensions/ponytail/index.test.ts`
  (BUG-AA) e `test/e2e/commands/extension.e2e.test.ts` (K1-9).
- 2026-12-11 login (TUI): o Esc do `LoginDialogComponent` aborta o `signal` do diálogo antes de rejeitar o prompt com
  "Login cancelled", e a fila de credenciais do `model-runtime` (`operationSignal`) rejeita primeiro com o AbortError
  do signal ("This operation was aborted"). Comparar só a mensagem não basta: o cancelamento se reconhece por
  `dialog.signal.aborted`, como o `cli/auth/auth-login.ts` já fazia. Evidência:
  `test/modes/interactive/mode-actions/auth-prompt.test.ts` (BUG-AB) e `test/e2e/commands/builtin.e2e.test.ts` (K2-4).
- 2026-12-11 atalhos: o claude-compat troca padrões do core em memória (`CLAUDE_KEYBINDINGS`,
  `extensions/claude-compat/shortcuts.ts`); uma ação que ele não lista fica com o padrão do core, que outra extensão
  pode capturar antes. O `app.model.cycleBackward` ficou em `shift+ctrl+p`, que o plan mode pega, e nenhuma tecla
  voltava o modelo; a doc e o comentário do próprio arquivo já diziam `ctrl+shift+,`. Evidência:
  `keybindings-fresh-install.test.ts` (BUG-AC) e `test/e2e/display/keys-2.e2e.test.ts` (K3-21).
- 2026-12-11 dicas de tecla: `keyDisplayText` de uma ação sem tecla devolve `""`, e uma dica montada com ela sai
  "·  to set as default". O claude-compat desliga `app.thinking.save` (`[]`), então o seletor do `/thinking` mostrava
  a dica vazia; agora a omite. As outras dicas montadas com `keyDisplayText` usam ações que o claude-compat não
  desliga. Evidência: `thinking-selector.test.ts` (BUG-AD) e `test/e2e/display/keys-2.e2e.test.ts` (K3-19).
- 2026-12-11 subagentes (cont. do BUG-Q): arquivo que um processo da árvore escreve para outro ler depois vai no
  `scratchBase()`, nunca no `os.tmpdir()` de um filho, que é o scratch apagado na saída dele. O transcript de run
  cortado por `maxTurns` (`handback/result-notes.ts` `writeCappedTranscript`) ia para o scratch do spawner. Os
  `mkdtemp(os.tmpdir())` que só o próprio processo usa ficam no scratch. Achado da revisão de código da suíte.
  Evidência: `handback-hardening.test.ts` (BUG-AE).
- 2026-12-11 vitest: o vitest encerra os workers com sinal, então um `process.on("exit")` dentro de um worker de teste
  não roda no fim da rodada. Estado de uma rodada inteira (o compile cache das CLIs da suíte E2E) vai num
  `globalSetup` (`test/e2e/global-setup.ts`), que roda no processo principal antes e depois dos workers; o
  diretório por worker que o testou vazava uma pasta por worker. Evidência: a Decisão do compile cache na spec
  0013 e a contagem de raízes `/tmp/nye2e-*` depois de uma rodada (zero).
- 2026-12-11 claude-compat: o controlador de interface (`Symbol.for("nycode.ui-controls")`) só existe no TUI
  interativo (`modes/interactive/ui-controls`); em print, JSON, RPC e ACP `getControls()` devolve `undefined` e
  `/color` e `/focus` respondem `MISSING` (`claude-compat/interface/controls.ts`). O texto dizia "ainda não portado",
  falso desde que o TUI o tem (BUG-AF). Evidência: `test/e2e/commands/compat.e2e.test.ts` (K5-8 e K5-9).
- 2026-12-11 subagent: o `run.ts` não tem a API da extensão; os settings da sessão chegam aos pontos de spawn pelo
  registro de `configureChildEnv` (`subagent/env/child-env.ts`, refeito a cada `session_start`). O reinício de um filho
  que falhou lê `respawnEnabled()` dali; antes só `NYCODE_SUBAGENT_RESPAWN === "0"` o desligava e `subagent.respawn`
  no settings.json era resolvido sem consumidor (BUG-AG). Um teste E2E de reinício usa
  `NYCODE_SUBAGENT_RESPAWN_DELAY_MS` (padrão 20 s e 60 s). Evidência: `test/e2e/agentic/delegation.e2e.test.ts` (X3).
- 2026-12-11 medição: o pico de RSS (`ru_maxrss`, `/usr/bin/time`) do binário Bun do Nycode varia ~28 MiB com a
  residência das páginas do próprio executável (tmpfs ou cache de página, mais o fault-around do kernel), sem mudança
  no build: o mesmo arquivo mediu 94 MiB e 122 MiB no `--version` com 10 minutos de diferença, e duas árvores com o
  mesmo código pareceram diferir 29 MiB. Compare builds só em rodadas intercaladas na mesma janela e use RssAnon
  (smaps) como custo por processo. Evidência: `docs/perf/setup-lazy-binario-2026-12-11.md`.
- 2026-12-11 binário: compile variantes do binário a partir do `packages/coding-agent` da própria árvore, como o
  `build:binary`. Uma entrada fora do repositório que importa `@nycode/ai/...` pelo `node_modules` puxa o `dist`,
  enquanto o CLI resolve `@nycode/*` pelos `paths` do tsconfig (o `src`), e módulos com estado ficam duplicados
  (`auth/oauth/load.ts`): o registro cai numa cópia e o uso lê a outra. Sintoma: `Cannot find module
  '/$bunfs/root/authorization-code/anthropic.ts'` no login.
- 2026-12-11 bench: o braço `nycode` (`bench/arms/nycode`, via `bench_pi_base_url` de `bench/arms/oauth-token.sh`)
  reescreve o `providers.anthropic.baseUrl` do `models.json` do stage a cada partida: usa `$BENCH_API_BASE_URL` e
  REMOVE a chave quando a variável não existe. Quem redireciona o braço a um servidor local só escrevendo o
  `models.json` faz o braço chamar a API real (401 com token falso, gasto real com o token real); defina também
  `BENCH_API_BASE_URL` no ambiente do braço (feito em `bench/faults/run.py`, `bench/contract/check.py` e
  `speed.py`). Os dois braços de referência (o agente upstream e o Claude Code) não leem a variável. Evidência:
  `bench_pi_base_url`;
  `test_arm_base_url_set_and_removed` em `bench/tests/select/test_replay.py`.
- 2026-12-11 bench: o Harbor grava os arquivos de compose de cada trial em `TMPDIR` e precisa deles até o
  `docker compose down`. Num host que limpa o tmpfs `/tmp` (aqui, o `~/.local/bin/tmp-guard` apaga entradas ociosas
  há 30 min com o `/tmp` acima de 80%), um trial longo perdia esses arquivos: o `down` falhava e o contêiner seguia de
  pé com o agente vivo. O bench passa ao Harbor `TMPDIR=$BENCH_STATE/harbor-tmp` nos três caminhos que o chamam
  (`sota run`, as suítes Harbor internas e o `sota validate`; `bench/runners.py` `harbor_tmpdir`), por último, sem
  que um braço o troque; o processo do bench mantém o próprio `TMPDIR`, onde
  `bench/arms/oauth-token.sh` guarda a trava de refresh. Uma suspensão do host não dispara o timeout do agente antes
  da hora (o asyncio usa o relógio monotônico), mas soma a janela ao `wall_s` e pode vencer o token OAuth. Evidência:
  `~/.local/state/tmp-guard.log` e o journal de 2026-12-11 (04:22-08:56); testes `test_*_gives_harbor_a_disk_tmpdir`.
- 2026-12-13 bench: uma rodada longa do TB (`sota run`, horas) não impede a suspensão do host, e um desligamento
  pedido pela sessão gráfica mata a rodada. Na rodada 3 do goal 2026-12-11 o host suspendeu às 03:21 (`systemd-logind`),
  acordou às 10:18:57 e desligou às 10:19:48 (`gnome-shell endSessionDialog` às 10:19:46): 7 trials morreram sem
  linha, que o `--resume` refaz, e 1 gravou com custo `401 ... OAuth access token has expired`. Essa linha o
  `--resume` não refaz (`runners.is_infra` só refaz erro sem custo), e o `stats.excluded_run` tira a tarefa do
  pareamento. Lançar como unidade de usuário do systemd sob `systemd-inhibit --what=sleep:idle --mode=block`, que
  bloqueia a suspensão pelo logind (um pedido forçado ainda passa). O inibidor não cobre o desligamento, e a unidade
  também morre nele: a recuperação é o `--resume` mais a retirada das linhas pagas de infraestrutura. Evidência:
  journal de 2026-12-13 (03:21:24, 10:18:57, 10:19:46 e 10:19:48) e "Incidente da rodada 3" em
  `docs/bench/goal-2026-12-11.md`.
- 2026-12-11 testes: limite de tempo de parede em teste unitário falha com a máquina carregada pelo bench. O `reads
  deep nesting without recursion and in linear time` (`packages/ai/test/utils/json/streaming-json/`
  `malformed-changes-and-cost.test.ts`) pedia menos de 5 s de `performance.now()` e reprovou o gate local com 6.483 ms
  (carga ~105 em 24 threads: rodada de bench, suíte em paralelo). Fora da suíte, com carga ~100, o mesmo trabalho
  levou 3,7 a 5,3 s de parede e 1,8 a 2,1 s de CPU. O teste passou a medir CPU (`process.cpuUsage`), com o mesmo
  limite de 5 s: a regra antiga (parede) media a fila do escalonador, a nova mede o trabalho do parser. Teste de custo
  novo mede CPU, não parede. Evidência: o gate local (`verify-all.sh full`) de 2026-12-11 no head `ac311dd85`. O mesmo
  vale para o prazo por teste de um teste que sobe processo real: os casos de
  `packages/coding-agent/test/antigravity-acp/runtime/late-tool-result.test.ts` tinham 3 s cada (~1,3 s isolados) e
  um estourou num gate local de 2026-12-11 com carga ~80; o prazo passou a 15 s, como o do
  `session-store-concurrency.test.ts` da mesma extensão, e continua pegando travamento (os asserts são de
  comportamento, não de tempo). E `packages/tui/test/markdown/inline/emphasis-scaling.test.ts` media parede (melhor de
  três) e reprovou com carga ~74 (401 ms para ~70 ms de trabalho); agora mede CPU, e o parser quadrático de antes
  ainda reprova (13 s de CPU).
- 2026-12-11 retry: o retry do agente (`retry.enabled`; `prepareRetry` em `core/agent-session/run/recovery.ts`)
  espera só o backoff exponencial (`retry.baseDelayMs * 2^(n-1)`, teto `retry.maxAgentDelayMs`) e não lê o
  `Retry-After` de um 429, como o upstream. Quem espera o atraso pedido pelo servidor é o retry do provedor
  (`retry.provider.maxRetries`, padrão 0, teto `retry.provider.maxRetryDelayMs`). Um teste que afirme "atraso
  respeitado" no retry do agente só passa enquanto a partida do CLI é lenta. Evidência: spec 0013, linhas P1, P2 e
  J3-5 e o vermelho provocado I22.
- 2026-12-11 testes E2E (TUI): com `remain-on-exit on`, quando o processo do painel sai o tmux escreve "Pane is dead"
  depois de uma quebra de linha na última linha e rola a tela uma linha; um texto impresso logo antes da saída (o
  anúncio do `--tmux`) sobe para o histórico. Leia com `capture-pane -J -S -`. E provar ausência (nenhum pedido ao
  provedor) pede um controle positivo, não um prazo: o run assenta 50 a 90 ms depois do pedido, antes de qualquer
  timer. Evidência: spec 0013, "Testes corrigidos" (G3-12: 4 falhas em 10 execuções isoladas antes, 0 depois; K4-1
  `off` e o vermelho provocado I23).
- 2026-12-11 gate local: o `pytest` do `ci-static` roda ~1300 testes Python num processo, sob `coverage` com
  `patch = subprocess`, nesta máquina dividida com outras sessões (OOM de containers e swap quase cheia durante o
  gate). Teste do bench com folga de tempo de parede curta reprova ali e passa isolado: a fixture `speed_arms` do
  `bench/contract` (0,1 s entre o efeito e o limiar) e o prazo de 3 s do agente no `make_case` falharam, cada um
  num gate, e o `timeout=0.5` do `bench/routing` (`test_unknown_cost_and_timeout`) em outro. O `patch = subprocess`
  liga a cobertura em todo subprocesso Python: o CLI falso de um teste leva umas 5 vezes mais para partir (mediana
  de 14 para 70 ms com load 20). Folga é o efeito muito acima do ruído de partida de processo, e uma asserção sobre
  runs mostra o erro de cada run. Para reproduzir sem carregar a máquina, limite a CPU só da árvore do teste
  (`systemd-run --user --scope -p CPUQuota=10% -- coverage run -m pytest ...`, com o coveragerc do
  `run-static.sh`). Antes de chamar o gate de vermelho, leia o journal (`journalctl --since ... | grep -i oom`).
  Evidência: spec 0013, "Andamento" (`728ad36cb`, `94c37c273`, `7a68ccf5a`).
- 2026-12-11 gate local (inotify): com os watches de inotify do usuário esgotados, os testes de `fs.watch` do
  `./test.sh` reprovavam o gate em `ea9a4613a`; desde o `d815ffde8` usam observador falso (entrada do 2791 abaixo).
  Antes de chamar um gate de vermelho por `fs.watch`, rode `node -e "require('fs').watch('/tmp')"`. Nesse estado o
  `tail -F` também cai ("OS file watch limit reached"), e `tail ---disable-inotify -F` segue o arquivo. Uma janela de
  relógio entre processos (o lote de 100 ms do `antigravity-acp`) só se reproduz com a CPU da árvore a 5%
  (`CPUQuota`), não a 10% ou 20%. Evidência: spec 0013, "Andamento" (quinto gate, `5281f4079`).
- 2026-12-11 permissões: "esta UI sabe selecionar?" é `ctx.ui.select !== noOpUIContext.select`, não o `ctx.mode`. Um
  host com UI parcial espalha o `noOpUIContext` (`core/extensions/runner/no-op-ui.ts`) e sobrescreve o que tem: o ACP
  sobrescreve só o `confirm`, que vira `session/request_permission`. Um embutidor do SDK liga uma UI com `select`
  próprio também em modo `print`; tratar `print` como ACP tirou dele as opções "nesta sessão" e "sempre". A
  comparação só vale porque o `UIPromptTracker` (`runner.setUIContext` embrulha toda UI ligada) mantém o `select`
  no-op como está; um teste que passe a UI sem o wrap não vê isso (o E2E do ACP viu).
  Evidência: `test/suite/agent-session-permission-session-approval.test.ts` (3 vermelhos no `./test.sh` do gate
  final), `test/core/permissions/gate.test.ts` ("an SDK embedder" e o caso do ACP com o wrap) e
  `test/e2e/modes/acp.e2e.test.ts` ("a write in default mode asks the client").
- 2026-12-11 run (`extensions/run`): o processo de um job é destacado e `unref` de propósito (o CLI pode sair com
  jobs vivos), e o poller e os timers do `stop` também são `unref`. Em `-p` nada mais segura o event loop enquanto o
  modelo espera um job (`run wait`): sem pedido em voo, o Node sai com código 0 e a promessa do agente pendente. O
  timer do `waitFor` (`registry.ts`) é `ref` por isso. Sinal de defeito do tipo: saída 0, stderr vazio e eventos
  JSON cortados num `tool_execution_start`. `process.getActiveResourcesInfo()` lista só o que segura o loop
  (timer `unref` fica de fora) e serve de teste. Evidência: `test/e2e/process/run.e2e.test.ts` (E2-51, e o E2-2
  que falhava raro sob carga) e `test/extensions/run/log-cap-and-wait.test.ts`.
- 2026-12-11 testes: o TruffleHog do `ci-security` (`scripts/check-leaks.sh`, também em resultados não verificados)
  marca um literal de string `esquema://usuário:senha@host` como URI com credencial, mesmo falsa. Num teste que
  precisa de URL com credencial, monte-a em tempo de execução com a API `URL` (`url.username`, `url.password`), em vez
  de pôr o arquivo na lista de exclusão do script: a exclusão tira o arquivo inteiro da varredura. Evidência:
  `packages/coding-agent/test/self-update/managed-install-fetch.test.ts` (o literal reprovou o gate local; a versão
  com a API `URL` passa no TruffleHog e o teste ainda falha se o erro repetir a URL).
- 2026-12-11 testes: no fixture `packages/coding-agent/test/antigravity-acp/fixtures/fake-agent.mjs`, a ordem entre a
  chamada da ponte MCP (HTTP) e um pedido de permissão (stdio) não pode depender de atraso fixo. Com a máquina
  carregada, o `setTimeout(..., 20)` depois do handshake disparava antes de a ponte receber a chamada, e o caso
  `resumes a bridge call and a permission request raised by the same inference together`
  (`runtime-safety-abort.test.ts`) reprovou o gate local. O fixture agora manda o pedido quando o POST do `tools/call`
  volta: o servidor do SDK (1.32.2, modo SSE) despacha a chamada ao handler antes de devolver a resposta. Vermelho
  reproduzido com 50 ms de atraso injetado na ponte (3 de 3 falhas), verde com a correção e o mesmo atraso (3 de 3).
  Na ordem inversa (permissão antes da chamada da ponte), o `requestPiTool` (`runtime/binding-pool.ts`) recusa a
  chamada com um erro explícito para o modelo; é o desenho atual e não tem teste.
- 2026-12-11 testes: quando acabam os watches de inotify do usuário (`fs.inotify.max_user_watches`, 1.048.576 no
  host de desenvolvimento, onde um único processo de ferramenta segurava ~1,03 milhão), `fs.watch` lança exceção
  depois de o Node montar o `FSWatcher`. O objeto fica em `process._getActiveHandles()`, sem ouvintes. O
  `2791-fswatch-error-crash.test.ts` procurava ali o observador do tema e reprovou o gate com "BUG: FSWatcher has no
  error handler", embora o tema tivesse seguido sem observador, como deve. O teste agora troca `fs.watch` por um
  `EventEmitter` falso (`fake-watch.mts`, importado antes do tema). Evidência: numa sonda com o `fs.watch` embrulhado,
  a chamada lançou em 9 de 9 execuções com o total do usuário a 239 watches do teto. O vermelho foi reproduzido com
  um `fs.watch` que lança (2 de 2) e o verde, com a troca (2 de 2). Tirar o `on("error")` de `src/fs/fs-watch.ts`
  ainda reprova o teste. Teste que precisa de observador deve usar um falso, não o inotify do host.
- 2026-12-11 testes: dois casos do padrão "limite de espera é teto, não atraso" (entrada de 2026-12-02) reprovaram o
  gate local com a máquina carregada. `codemode-worker-admission.test.ts` esperava workers reais com o `vi.waitFor`
  padrão de 1 s (cada partida leva ~0,25 s sozinha) e falhou com carga 60+; agora 10 s, como os testes de MCP.
  `bidirectional-protocol.test.ts` (RPC): o `initialize` do servidor de teste, que carrega as fontes TypeScript do
  agente, herdava os 5 s do teste de travamento e estourou com carga ~40; o handshake agora usa os 30 s padrão do
  cliente (`initializeTimeoutMs`), e os 5 s ficam só para o `prompt` que o teste confere.
- 2026-12-11 CI: o gate local (`verify-all.sh`) não roda o job `mcp-conformance` do CI (`npm run
  test:mcp-conformance`, que baixa `@modelcontextprotocol/conformance` com `npx`). Mudança no fluxo de autorização do
  cliente MCP que muda o que a suíte reporta só aparece no CI: um check que deixa de ser reportado conta como regressão
  contra `packages/coding-agent/test/extensions/mcp/conformance/baseline.json`. Ao mexer em `src/extensions/mcp/`,
  rodar `npm run test:mcp-conformance` antes do push e atualizar o baseline e o README da pasta na mesma mudança.
  Evidência: PR #595, job `mcp-conformance` de `c831dc2cf` (`auth/resource-mismatch` deixou de reportar
  `authorization-server-metadata` depois que o cliente passou a conferir o recurso antes de consultar o servidor de
  autorização).
