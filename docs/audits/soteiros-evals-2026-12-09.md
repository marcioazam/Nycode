# Auditoria SOTA de `packages/evals` (2026-12-09)

O dono pediu para auditar `packages/evals` com a skill `soteiros`, em todas as pastas (`src/`, `evals/`, `docker/`,
`test/` e configs), e corrigir o que ele aprovasse. A auditoria leu `origin/main` `2e2649f4e`, e eu reli no código cada
achado.

O plano aprovado está em `~/.nycode/agent/plans/2026-12-09-01a25c64.md`. Esse arquivo pertence à sessão e o próximo
plano o sobrescreve, então este registro copia as decisões que valem para o código. O plano é de nível T3 e passou por 3
rodadas de perguntas ao dono.

A execução roda no worktree `../nycode-soteiros-evals`, irmão do checkout principal, na branch
`fix/evals-soteiros-2026-12-09`, criada a partir de `origin/main` `2e2649f4e`, o mesmo commit da auditoria. A branch não tem upstream: quem define o destino é o
`git-delivery`. A autorização em vigor cobre commits na branch, push e PR sem merge. Merge, rodada de bench-pr e waiver
dependem da palavra do dono.

## Progresso

- [x] 1. Criar worktree, branch e registro
- [x] 2. Cobrir evals/, docker/ e configs no check
- [x] 3. Remover --experimental-strip-types
- [x] 4. Imagem node:26-slim com digest do dia
- [x] 5. Dependabot docker e comentário do vitest-evals
- [x] 6. Credencial filtrada no host, erro sem eco
- [x] 7. Limite por braço e posse em finally
- [x] 8. Hardening do docker run e /artifacts fechado
- [x] 9. Tirar 2 casos tautológicos do audit-class-b
- [x] 10. README: limite, hardening e imagem
- [x] 11. E2E Docker sem custo
- [x] 12. Revisão de código e segurança do diff
- [x] 13. Commits e gate único
- [x] 14. Revisão do plano executado
- [x] 15. PR sem merge, memória e vault

## Glossário

- Braço: uma execução isolada `(caso, variante, repetição)` num contêiner novo.
- Coorte: todos os braços planejados de uma invocação de `eval:docs`.
- UID 65532: o usuário sem privilégio para o qual o harness cai antes de o modelo agir.
- Fase root: o entrypoint e o vitest antes do `setuid`, que preparam diretórios, credencial e sandbox.
- E2E sem custo: um `eval:docs` real com `auth.json` falso (`leak_*`). O provedor responde 401 e nada é cobrado.

## Achados

As âncoras `arquivo:linha` desta seção são do `origin/main` `2e2649f4e`. As fontes foram acessadas em 2026-12-09.

- FINDING: packages/evals/docker/entrypoint.ts:163 - o vitest roda sem limite de tempo. Um laço síncrono no código que o modelo escreve trava o braço e a coorte, porque o vitest 4.1.12 desliga o timeout do RPC (`vitest/dist/chunks/rpc.MzXet3jl.js:117`, `timeout: -1`); target: filho com limite rígido, `spawnSync` com `timeout` e `killSignal` (nodejs.org/api/child_process.html, 2026-12-09). F1, alta.
- FINDING: packages/evals/docker/entrypoint.ts:124 - um erro depois do chown para 65532 (falha do spawn, ou estouro do limite) pula a devolução da posse nas linhas 164-175, e o `.eval/` fica com dono 65532 ou root; target: devolver a posse em `finally` (nodejs.org/api/child_process.html, 2026-12-09). F2, média.
- FINDING: package.json:20 - o `check` raiz não passa `tsc` nem Biome em `packages/evals/evals/**`, `docker/**` e `*.config.ts` (`biome.json:30-46`). O U10F-002 passou por essa lacuna (`docs/audits/epic-revisao-codebase-2026-12-01/10f-evals.md:66,202`); target: todo TS próprio sob `tsc --noEmit` e Biome no CI, como o irmão `tsc --noEmit -p packages/coding-agent/examples/tsconfig.json` (typescriptlang.org/docs/handbook/compiler-options.html, 2026-12-09). F3, média.
- FINDING: packages/evals/src/docker.ts:100 - o `docker run` não tem NNP, cap-drop nem limites, e o código do modelo roda em processo com `child_process`; target: regras #3, #4 e #7 do OWASP Docker Security Cheat Sheet (cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html, 2026-12-09). F4, média.
- FINDING: packages/evals/src/docker.ts:123 - o host monta o `auth.json` inteiro durante todo o braço; o entrypoint o copia (`entrypoint.ts:122`), e o worker faz parse do arquivo todo. O código do modelo roda nesse worker (`evals/docs/extensions.docs.eval.ts:50`, `reload`) e pode pedir ao vitest principal, que roda como root, para ler qualquer arquivo pela RPC (`globalThis.__vitest_worker__.rpc.fetch`; `vitest/dist/chunks/init.k9zZ9sLh.js:233`, `cli-api.B0Pz1_R7.js:973-1014,2743-2757`, sem checagem de `fs.allow`). O forks pool devolve uma cópia 0644 (`cli-api.B0Pz1_R7.js:1013-1029,3126`). Isso foi lido no código, não executado; target: segredo restrito ao que cada carga precisa (OWASP Secrets Management Cheat Sheet §2.3, "scoped strictly to the specific secrets and operations required for each workload", 2026-12-09). F5, média.
- FINDING: packages/evals/src/docker.ts:80 - o `SyntaxError` do `JSON.parse` vai como `cause`, e o V8 cita a entrada nessa mensagem. Um `auth.json` malformado pode ecoar uma credencial no terminal; target: OWASP Logging Cheat Sheet, "Data to exclude: Access tokens; Authentication passwords; Encryption keys and other primary secrets" (2026-12-09). F6, baixa.
- FINDING: packages/evals/docker/entrypoint.ts:124 - `/artifacts` recebe chown para o 65532 sem que nada escreva ali como 65532. O código do modelo pode encher o disco do host pela bind mount, que não tem limite (o tmpfs conta no `--memory`), ou plantar um symlink `vitest.json` que o host segue (`src/docker.ts:175-176`). `NYCODE_EVAL_ARTIFACT_DIR` (`src/docker.ts:110`) não tem leitor; target: regra #8 do OWASP Docker Security Cheat Sheet, volumes com o mínimo de escrita (2026-12-09). F7, média.
- FINDING: packages/evals/docker/Dockerfile:1 - usa `node:24-slim`, a LTS de manutenção, fixada por digest sem atualizador (linhas 1 e 21); target: a LTS ativa `node:26-slim` por digest e Dependabot `docker` (cronograma do nodejs.org: Node 26 é Active LTS desde 2026-10-28; OWASP Docker #13; github/docs `dependabot-options-reference.md`, 2026-12-09). F8, média.
- FINDING: packages/evals/package.json:11 - usa `--experimental-strip-types`, como `Dockerfile:36`. Esse alias não tem efeito desde o Node 24.12/25.2; target: type stripping estável, ligado por padrão desde o 22.18 (nodejs.org/api/typescript.html v26.15.0; nodejs/node#60600, 2026-12-09). F9, baixa.
- FINDING: .github/dependabot.yml:45 - o ignore do vitest-evals diz "0.18.x requires vitest >=5", mas 0.16 e 0.17 aceitam o vitest 4. O bloqueio real da 0.17.0 é o esquema v2 do relatório; target: comentário com o motivo real (notas da versão 0.17.0 do vitest-evals, #104, 2026-12-09). F10, baixa.
- FINDING: packages/evals/test/audit-class-b-evals.test.ts:43 - 2 casos tautológicos (linhas 43-48 e 82-111): um confere o tamanho de um array constante, o outro confere que o nome devolvido é o nome passado; target: o teste verifica o comportamento, não a fixture (D6). F11, baixa.
- FINDING: vitest.base.ts:76 - desde o #539 (`6df0983fc`), o config base lê `packages/ai/package.json` ao ser importado.
  - A imagem de eval leva `vitest.base.ts` sem `packages/ai` (`docker/install-runtime.mjs:58-62`; `docker/entrypoint.ts:49` exige `/repo/packages` só com `evals`).
  - O `vitest.evals.config.ts` importa o base mesmo no contêiner, onde só usa `evalConfig` (linha 67).
  - Por isso toda descoberta de `eval:docs` cai com `ENOENT`. O achado veio do E2E da tarefa 11, não da leitura.
  - Target: o config da imagem carrega no layout que a imagem leva, como o README promete ("Discovers the selected cases in both images", `packages/evals/README.md`, 2026-12-09). F12, alta.

## Log de decisões

- D1 (dono, 2026-12-09): `node:26-slim` com o digest do dia da execução nos dois `FROM`. Os prebuilds do tui são N-API (`packages/tui/native/napi.h`).
- D2 (dono): Dependabot `docker` para `/packages/evals/docker`, mensal, com cooldown de 7 dias, sem majors e com o rótulo `dependencies` (R36).
- D3 (dono): o vitest-evals fica em 0.15.0, e o comentário do ignore passa a dar o motivo real.
- D4 (dono): hardening completo:
  - NNP;
  - `--cap-drop ALL` mais `--cap-add` CHOWN, DAC_OVERRIDE, FOWNER, KILL, SETUID e SETGID;
  - `--pids-limit 1024` e `--memory 4g`;
  - credencial só do provedor escolhido, filtrada no host (D13);
  - `/artifacts` fechado ao UID 65532 e sem `NYCODE_EVAL_ARTIFACT_DIR`.
- D5 (dono): a verificação usa só o E2E sem custo. Nenhuma rodada paga.
- D6 (dono): remover os 2 casos tautológicos e manter o caso que lê a eval.
  - Contrato antigo de `test/audit-class-b-evals.test.ts`: 3 casos. O primeiro conferia que a constante `AUDIT_EVAL_SPECS` tinha 1 item, o achado 26 e 1 arquivo, ou seja, a própria fixture. O segundo lia a eval. O terceiro montava 2 harnesses e um `StructuredOutputJudge` e conferia que o nome devolvido era o nome passado e que `run` era função.
  - Contrato novo: só o caso que lê `evals/compaction-algorithmic-fallback.eval.ts` e confere imports, `describeEval`, o harness, `judgeThreshold: null`, o par baseline/candidate, os invariantes de TS e os marcadores do achado.
  - Motivo: os 2 casos removidos passam com qualquer código de produção, porque só relem a fixture ou ecoam o argumento. Também saíram os campos `expectedTools` e `suitePrefix`, que só o terceiro caso lia, e os imports de `vitest-evals` e `../src/harness.ts`.
- D7 (dono): o lock das dependências do avaliador fica só no relatório.
- D8: o limite fica dentro do contêiner.
  - `runBounded` usa `spawnSync` com `timeout` e `killSignal: "SIGKILL"`, e devolve a posse em `finally`.
  - O padrão é 30 min: até 4 × 300 s entre ganchos e teste, mais a partida.
  - `NYCODE_EVAL_TASK_TIMEOUT_MS`, lido por `parseId`, sobrescreve o padrão. O host a repassa quando está definida, e o entrypoint a valida antes de qualquer chown.
  - Rejeitado: timeout no host com `--init`, porque o tini mataria o entrypoint antes do chown.
- D9: sem `--init`. Com o entrypoint como PID 1, um Ctrl-C deixa o braço terminar sozinho e devolver a posse. Um handler de SIGINT não ajudaria, porque só roda depois que o `spawnSync` volta.
- D10: o gate segue o padrão irmão, com `tsc -p` no `check` e 3 globs no `biome.json`. O `include` do `tsconfig.json` raiz não muda, porque o #556 edita essa linha.
- D11: `requireEvalAuthFile` lê o `auth.json` do host e exige um objeto JSON com a chave própria do provedor.
  - Grava só essa entrada num arquivo 0600 (`flag: "wx"`) dentro de `mkdtempSync(join(tmpdir(), "nycode-eval-auth-"))`, que cria o diretório 0700.
  - Registra `process.once("exit", …)` com `rmSync` e devolve o caminho filtrado.
  - O erro não leva `cause` nem conteúdo do arquivo. Não há helper novo, porque há um só chamador.
- D12: os commits não levam escopo de pacote (`fix:`, `docs:`), porque `evals` não está na lista de escopos do AGENTS.md. O gate e o Dependabot usam `fix(ci):`.
- D13 (dono, rodada 3): a filtragem fica no host, porque a RPC root do vitest (F5) alcança o mount. Isso substitui a filtragem no entrypoint que o plano previa antes. Opções rejeitadas: passar a credencial por stdin (`docker run -i`, com diff maior) e manter o desenho anterior.
- D14 (sessão principal, 2026-12-09): o F12 entra nesta PR. Sem ele, o E2E da tarefa 11 não passa da descoberta, e o defeito está no caminho `eval:docs` auditado.
  - A correção é a menor: `vitest.base.ts` só lê o manifesto do `ai` se ele existe. Sem o manifesto, não cria esses aliases, que a imagem não usa. O teste de regressão fica em `test/entrypoint.test.ts`, porque `test/` já tem 7 arquivos de código.
  - Rejeitado: levar `packages/ai/package.json` para a imagem, porque quebra o `assertWorkspace`, que só aceita `evals` em `/repo/packages`.
  - Rejeitado: separar o config da imagem do config do host, porque o diff fica maior em `install-runtime.mjs`, `entrypoint.ts` e nos scripts.
  - O #556 muda `vitest.base.ts` só nas linhas 24-55 e 88-119 da base. Esta correção muda as linhas 1 e 74-78.
- D15 (sessão principal, revisão da tarefa 12): `--memory-swap 4g`, igual ao `--memory`, deixa os contêineres sem swap (SR-2).
  - Só com `--memory 4g`, o contêiner podia usar mais 4 GiB de swap, porque o Docker dá tanto swap quanto o `--memory` quando o host tem swap (Pesquisa). Este host tem um `/swapfile` de 32G, com 26,3G em uso.
  - Na imagem, `memory.swap.max` dava `4294967296` só com `--memory 4g` e foi a `0` com `--memory-swap 4g`. No E2E repetido, os 4 contêineres têm `MemorySwap` igual a `Memory`.
  - A flag só se soma às do AC10, que continua valendo.
- D16 (sessão principal, tarefa 13): um `# nosemgrep` com o id da regra e o motivo, na linha antes do `ENTRYPOINT` do `Dockerfile`.
  - A regra `dockerfile.security.missing-user-entrypoint.missing-user-entrypoint` (`p/default`) já dispara no `ENTRYPOINT` da base. O `run-security.sh` usa `--baseline-commit` e só a conta como nova porque a tarefa 3 mudou o texto da linha (Surpresas).
  - O contêiner começa como root de propósito: o entrypoint e o vitest checam a imagem e preparam a credencial como root, e o harness cai para o UID 65532 antes de o modelo agir (`src/harness.ts:177-179`), como dizem as linhas 24-26 do `Dockerfile`.
  - O repositório já suprime regras assim, com o id e o motivo (`packages/codemode/src/declarations.ts:182`, `scripts/harness/trajetorias.py:35`).
  - Rejeitado: tirar a regra do `run-security.sh`, que afrouxa o gate do repositório inteiro; devolver a flag morta ao `ENTRYPOINT` (F9); um `USER` sem privilégio no fim do estágio, que acaba com a fase root.
- Tarefas 2 a 5 na sessão principal: o plano as dava a um `swarm-worker`, mas cada edição tinha até 4 linhas (e o tsc já passava), então vale o degrau 1 de `~/.nycode/agent/skills/swarm-orchestration/SKILL.md`, do harness pessoal e fora do repo (edição em contexto menor que o brief).
- Tarefa 6 em diante na sessão principal (2026-12-09 22:10Z): o `swarm-worker` com o brief da tarefa 6 falhou por cota (`gemini-4-neon-medium` e `gemini-4-carbon-medium`, reset às 23:03:45Z). A mesma skill pessoal manda a unidade de alto risco (segredos, segurança, concorrência) começar no nível da sessão, e as tarefas 6, 7 e 8 são desse tipo. A crítica independente fica com os revisores de contexto novo da tarefa 12.
- Tarefa 7, teste do limite: o plano pedia `-e "for(;;){}"` com 200 ms. O filho do teste ignora SIGTERM e gira por no máximo 10 s, e o limite é de 1 s. Com o laço infinito, a mutação sem `timeout` ou sem `killSignal` travaria a suíte, porque o `spawnSync` bloqueia o worker e o timeout do vitest não dispara; com o laço limitado, ela falha. O 1 s dá tempo de o filho instalar o handler de SIGTERM antes do kill, mesmo numa máquina lenta, e assim a mutação sem `killSignal` fica vermelha de verdade.
- Revisão do plano (T3): o `security-reviewer` de contexto novo não rodou, porque os 3 modelos de subagente (antigravity neon, carbon e hydrogen) estavam sem cota em 2026-12-09 21:25Z. Fiz a revisão adversarial na sessão principal, com cada ponto conferido no código. Ela levou a D13, ao F5 e ao F7 refeitos e às notas abaixo. A tarefa 12 revisa o diff com contexto novo.
- Tarefa 12: o `swarm-worker` `bg-71b1869c` (antigravity neon, effort medium) fez a rodada 1 de correções, e eu a conferi na sessão principal: li o diff, vi o mesmo vermelho com a mutação que tira a correção e rodei o verde. Os revisores não rodaram de novo, porque a rodada soma 26 linhas novas e 7 removidas, e o `plan-reviewer` da tarefa 14 lê o diff final.
- Tarefa 13, gate na sessão principal: o plano pedia o `gate-runner`. Rodei os mesmos comandos num script com log por passo (`/tmp/ev-gate.sh`, pelo `run`), porque os 3 modelos de subagente ficaram sem cota 2 vezes em 2026-12-09 e o gate leva 17 min. As reexecuções depois das correções também rodaram na sessão. O `plan-reviewer` da tarefa 14 recebe os logs.

## Não feito

- vitest-evals 0.17 (D3) e typebox 1.4.8, que é um bump do repositório inteiro.
- Dependências transitivas do avaliador sem lock (`docker/install-runtime.mjs:27-39`, D7). O `npm install` não tem timeout total, mas o `fetch-timeout` do npm limita cada requisição.
- `readTaskObservation` engole a causa do erro de parse (`src/report.ts:141-144`).
- O refresh OAuth feito no contêiner não volta ao host (hipótese A7, pré-existente).
- A credencial do provedor escolhido continua ao alcance do código do modelo, na memória do worker e pela RPC (risco residual).
- A mesma RPC deixa o código do modelo, rodando em processo, ler fontes do avaliador que só o root lê (outras evals e oráculos). Fechar isso exige rodar as extensões fora do worker.
- Um módulo carregado depois do `setuid` ganha uma cópia 0644 nova, que `protectTransformedModules` (`src/harness.ts:136-158`) não protege.
- Se o processo do host morrer por sinal (Ctrl-C), a cópia filtrada da credencial sobra em `$TMPDIR/nycode-eval-auth-*`, com modo 0600 e legível só pelo usuário.
- Sem `--init` (D9). `docker stop` ou `docker kill` pula a devolução da posse, porque o PID 1 está bloqueado no `spawnSync`.
- `FOWNER` fica no `--cap-add` (`src/docker.ts:117`), embora o `security-reviewer` o ache sobrando (SR-1).
  - A lista de capabilities é decisão do dono (D4) e está no AC10.
  - Com `CHOWN`, a fase root pode tomar a posse de qualquer arquivo e agir como dona, então tirar `FOWNER` não reduz o que ela alcança.
  - O sandbox não fica com nenhuma: o `process.setuid` para 65532 (`src/harness.ts:179`) esvazia os conjuntos permitido, efetivo e ambiente (capabilities(7), Pesquisa).
  - Só uma rodada paga, em que as ferramentas do modelo criam arquivos do 65532, provaria que nenhum caminho da fase root precisa dele.
- A corrida entre `existsSync`/`statSync` e `readFileSync` em `requireEvalAuthFile` (`src/docker.ts:74-76`, SR-3). As 2 checagens são anteriores à branch (`7d07ffec8`), e só quem já escreve no diretório do agente do host, ou seja, o próprio usuário confiável, alcança a janela. Nenhuma mensagem de erro leva conteúdo do arquivo (D11).
- Se `restoreArtifactOwnership` lançar no `finally` de `runBounded` (`docker/entrypoint.ts:114-116`), essa exceção toma o lugar da do estouro no stderr. O contêiner sai com 1 nos 2 casos.

## Pesquisa (2026-12-09)

- Node: type stripping (nodejs.org/api/typescript.html v26.15.0; nodejs/node#60600); cronograma de releases (Node 26 é Active LTS desde 2026-10-28); `child_process.spawnSync` com `timeout` e `killSignal`.
- OWASP Docker Security Cheat Sheet, regras #3, #4, #7, #8 e #13; OWASP Secrets Management Cheat Sheet §2.3; OWASP Logging Cheat Sheet, "Data to exclude".
- Docker: `docker run --init`; documentação do docker-node sobre PID 1, que não responde a SIGINT sem handler; pid_namespaces(7), sobre sinais para o init vindos de um namespace ancestral.
- Dependabot: `github/docs` `content/code-security/reference/supply-chain-security/dependabot-options-reference.md`. Docker aceita `cooldown.default-days`, mas não `semver-*-days`. No dependabot-core, `file_fetcher.rb` usa `DOCKER_REGEXP = /dockerfile|containerfile/i`, e `file_parser.rb` pula arquivos sem `FROM`.
- vitest 4.1.12 (código instalado): o RPC do worker sem timeout (`rpc.MzXet3jl.js:117`); `fetch` e `transform` expostos ao worker (`cli-api.B0Pz1_R7.js:2743-2786`); cópias temporárias do forks pool (`:1013-1029`, `cacheFs = true` em `:3126`); env do fork montado de `process.env` e `test.env` (`:3715-3722`).
- Docker rootless: `docs.docker.com/engine/security/rootless/tips/` (2026-12-09). "Limiting resources with cgroup-related `docker run` flags such as `--cpus`, `--memory`, `--pids-limit` is supported only when running with cgroup v2 and systemd." e "When these conditions are not satisfied, rootless mode ignores the cgroup-related `docker run` flags."
- Sinais no Node v26.15.0 (fonte da tag, 2026-12-09): `doc/api/process.md:669-672` diz que SIGTERM e SIGINT têm handlers padrão que restauram o terminal e saem com `128 + signal number`. Em `src/node.cc`, `SignalExit` (`:187-190`) só chama `ResetStdio()` e `raise(signo)`, e é registrado para os 2 sinais com `SA_RESETHAND` (`:484`, `:623-624`).
- Docker, `docs.docker.com/engine/containers/resource_constraints/`, seção "`--memory-swap` details" (2026-12-09): "If `--memory-swap` is unset, and `--memory` is set, the container can use as much swap as the `--memory` setting, if the host has swap memory configured." e "If `--memory-swap` is set to the same value as `--memory`, and `--memory` is set to a positive integer, the container doesn't have access to swap."
- capabilities(7), do pacote `manpages` 6.17-1 do host (2026-12-09), seção "Effect of user ID changes on capabilities": "If one or more of the real, effective, or saved set user IDs was previously 0, and as a result of the UID changes all of these IDs have a nonzero value, then all capabilities are cleared from the permitted, effective, and ambient capability sets." Na mesma página, `CAP_CHOWN` é "Make arbitrary changes to file UIDs and GIDs", e `CAP_FOWNER` contorna as checagens que exigem ser dono do arquivo (`chmod(2)`, `utime(2)`, ACLs, sticky bit).

## Verificação

Preenchida tarefa a tarefa: comando, resultado e head.

### Tarefa 2 (base `2e2649f4e`)

- `node_modules/.bin/tsc --noEmit -p packages/evals/tsconfig.json`: EXIT=0, 0 erros, 2,83 s. Esse é o custo extra do `check`.
- `node scripts/biome-check.mjs` (sem `--write`) com os 3 globs novos: EXIT=0, sem diagnóstico.
- Prova do gate: com `const planted: number = "x";` no fim de `packages/evals/evals/smoke.eval.ts`, o tsc sai 1 com `smoke.eval.ts(20,7): error TS2322: Type 'string' is not assignable to type 'number'.`. Depois de restaurar, `git diff --exit-code -- packages/evals/evals/smoke.eval.ts` sai 0.
- Em `packages/evals`, `NYCODE_PROVIDER=anthropic NYCODE_MODEL=claude-haiku-5-5 node ../../node_modules/vitest/dist/cli.js list --config vitest.evals.config.ts --project host --project edit --project audit`: EXIT=0, 66 linhas de casos.

### Tarefa 3 (head `6c2f19dea` mais a edição)

- `rg -n "experimental-strip-types" packages/evals`: sem resultado (exit 1). A linha do script era a 12 de `packages/evals/package.json`, não a 11 do plano.
- `env -u NYCODE_PROVIDER -u NYCODE_MODEL npm run eval:docs -w packages/evals`: o npm roda `node src/cli.ts` e sai 1 com `Error: Set NYCODE_PROVIDER and NYCODE_MODEL, or pass --provider and --model.` em `src/cli-options.ts:67:34`. O TS roda sem a flag no Node 24.22.3 local; a imagem sobe na tarefa 11.

### Tarefa 4 (head `48cdc620c` mais a edição)

- `https://hub.docker.com/v2/repositories/library/node/tags/26-slim` (2026-12-09 22:0xZ): `digest` `sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818`, `tag_last_pushed` 2026-12-09T17:52:29Z. Manifesto amd64 `sha256:162e49f4…`.
- `docker buildx imagetools inspect node:26-slim`: o mesmo digest do índice OCI.
- `rg -c "^FROM node:26-slim@sha256:d1bc497d… AS " packages/evals/docker/Dockerfile`: 2 (`AS builder` e `AS evaluator`).
- `docker run --rm node:26-slim@sha256:d1bc497d… node --version`: `v26.15.0`.

### Tarefa 5 (head `99c5ad839` mais a edição)

- `python3 -c 'import yaml; yaml.safe_load(open(".github/dependabot.yml"))'`: EXIT=0. A última entrada é `docker` em `/packages/evals/docker`, mensal, `cooldown.default-days: 7`, rótulo `dependencies` e `ignore` de `version-update:semver-major` para `"*"`.
- As chaves seguem a referência de opções do Dependabot (`github/docs`, `dependabot-options-reference.md`, 2026-12-09): o Docker aceita `cooldown.default-days`, mas não `semver-*-days`. Nenhum script do repositório valida o `dependabot.yml` além do parse.
- O comentário do ignore do vitest-evals dá os 2 motivos de D3: o esquema v2 do relatório na 0.17.0, que só uma rodada paga prova, e o peer `vitest >=5 <6` da 0.18.x.

### Tarefa 6 (head `ede37e0ef` mais a edição)

Comando, em `packages/evals`: `node ../../node_modules/vitest/dist/cli.js --run --config vitest.test.config.ts test/docker.test.ts`.

- Vermelho, com o `src/docker.ts` de `ede37e0ef` e o teste novo: `Tests 3 failed | 4 passed (7)`.
  - "copies only the selected provider's entry…": `expected '{"anthropic":{"type":"api_key","key":…' not to contain 'leak_other'`. O caminho devolvido era o `auth.json` do host.
  - "removes the filtered copy's directory…": `expected undefined to be defined`, porque nada registrava o listener de `exit`.
  - "rejects invalid JSON without echoing…": a cadeia de `cause` trazia `Unexpected token 'l', ..."thropic": leak_secre"... is not valid JSON`, ou seja, o V8 cita a entrada (F6).
  - As 4 linhas de rejeição (arquivo ausente, array, null, provedor ausente) já passavam e ficam como guarda.
- Verde, depois da correção: `Tests 7 passed (7)`. Biome sem diagnóstico nos 2 arquivos; `tsc --noEmit -p packages/evals/tsconfig.json` sai 0.
- A leitura do arquivo fica fora do `try`. Assim, um `EACCES` sai com o erro do fs, que cita só o caminho, e não como "not valid JSON".

### Tarefa 7 (head `8ba5b5617` mais a edição)

Comando, em `packages/evals`: `node ../../node_modules/vitest/dist/cli.js --run --config vitest.test.config.ts test/entrypoint.test.ts`.

- Vermelho antes da implementação: `Tests 10 failed | 3 passed`. Os 10 casos novos falharam porque `resolveTaskTimeoutMs`, `runBounded` e `restoreArtifactOwnership` não existiam.
- Verde: `Tests 13 passed (13)`, em 1,12 s. Junto com `test/docker.test.ts`: `Tests 20 passed (20)`. Biome sem diagnóstico; `tsc --noEmit -p packages/evals/tsconfig.json` sai 0.
- Prova de mutação (`/tmp/t7-mutate.sh`): cada mutação foi feita sozinha no `docker/entrypoint.ts`, e o arquivo foi restaurado depois de cada uma. No fim, `cmp` com a cópia deu idêntico.
  - Sem `timeout`: 1 vermelho, `expected undefined to be an instance of Error`. O filho rodou os 10 s e saiu 0.
  - Sem `killSignal`: 1 vermelho, `expected 10022 to be less than 5000`. O SIGTERM foi ignorado.
  - Sem `finally` (cleanup só no caminho de sucesso): 2 vermelhos, `expected "vi.fn()" to be called 1 times, but got 0 times`, no estouro e no comando inexistente.

### Tarefa 8 (head `ecbc315e5` mais a edição)

Comando, em `packages/evals`: `node ../../node_modules/vitest/dist/cli.js --run --config vitest.test.config.ts test/docker.test.ts`, com `vi.mock("node:child_process")` e um `docker run` falso.

- Vermelho, com o `src/docker.ts` de `ecbc315e5` e os testes novos: `Tests 2 failed | 9 passed (11)`.
  - "hardens the container…": `expected [ 'run --rm', …(26) ] to deeply equal ArrayContaining{…}`. Não havia nenhuma das flags.
  - "passes NYCODE_EVAL_TASK_TIMEOUT_MS…": `expected 'run --rm --read-only --tmpfs /tmp:rw,…' to contain '--env NYCODE_EVAL_TASK_TIMEOUT_MS=5000'`.
  - "returns the report path only when…" e "throws when discovery exits non-zero" já passavam e ficam como guarda.
- Verde: `test/docker.test.ts`, `test/entrypoint.test.ts` e `test/harness.test.ts` juntos dão `Tests 46 passed (46)`. O `harness.test.ts:113` continua a testar a regra do prefixo `NYCODE_EVAL_*`. Biome limpo depois do `--write` (só quebra de linha); `tsc --noEmit -p packages/evals/tsconfig.json` sai 0.
- `rg -n "NYCODE_EVAL_ARTIFACT_DIR" packages/evals/src packages/evals/docker`: sem resultado (exit 1). O único `chownTree("/artifacts", …)` que restou é o de `restoreArtifactOwnership`, para o UID do host. Em `/artifacts` só escreve o processo principal do vitest, que roda como root (`--json=/artifacts/discovered-tests.json` e `--outputFile=/artifacts/vitest.json` em `docker/entrypoint.ts`).

### Tarefa 9 (head `324ea8604` mais a edição)

- Em `packages/evals`, `node ../../node_modules/vitest/dist/cli.js --run --config vitest.test.config.ts test/audit-class-b-evals.test.ts`: `Tests 1 passed (1)`. O `vitest list` mostra só "Achado 26 (…) exists and follows describeEval + harness contracts", ou seja, 1 caso por spec.
- Biome sem diagnóstico. Diff: 44 linhas removidas, nenhuma adicionada.

### Tarefa 10 (head `4c2e1f125` mais a edição)

Releitura do README contra o código. Cada afirmação nova aponta para a linha que a sustenta:

- Imagem: `docker/Dockerfile:1` e `:21` (`FROM node:26-slim@sha256:d1bc497d…`, estágios `builder` e `evaluator`). Dependabot: `.github/dependabot.yml:54-64`, a entrada `docker` em `/packages/evals/docker`, mensal, com `ignore` de `version-update:semver-major`.
- Limite:
  - `docker/entrypoint.ts:85`, `resolveTaskTimeoutMs`: sem a variável, 1_800_000 ms (30 min). Com ela, `parseId` exige inteiro positivo (`src/input-validation.ts:3-8`).
  - `:94-106`, `runBounded`, com `timeout` e `killSignal: "SIGKILL"`.
  - `:147`, a primeira linha de `runEntrypoint`, antes de qualquer `chown` ou vitest.
  - O repasse à descoberta e a cada braço fica em `src/docker.ts:137-139`.
- `errored`: `src/cli.ts:96-99` usa `erroredObservation` quando não há `vitest.json`; em `src/report.ts`, `:101-102` levam um caso `failed` a `errored`, e `:118-119` montam a observação. Um limite inválido derruba a descoberta: `src/docker.ts:177` lança `${variant} eval discovery failed.` antes de planejar os braços.
- Ctrl-C: `docker/entrypoint.ts:211-213` põe `restoreArtifactOwnership("/artifacts", …)` no `finally` de `runBounded`. O `docker run` sem `-t` repassa o sinal ao PID 1 (`--sig-proxy`, ligado por padrão). O handler nativo do Node volta a disposição a `SIG_DFL` e re-levanta o sinal (Pesquisa), e o kernel ignora esse sinal para o init do namespace de PID (pid_namespaces(7)). A prova empírica fica na tarefa 11.
- Endurecimento: `src/docker.ts:111-124`, com as flags e a lista de `--cap-add`. O comportamento do Docker rootless está na Pesquisa.
- Credencial: `src/docker.ts:67-98`, `requireEvalAuthFile`.
  - Copia só a entrada do provedor para `mkdtempSync(join(tmpdir(), "nycode-eval-auth-"))`, que cria o diretório com modo 0700.
  - Grava o arquivo com modo `0600` e `flag: "wx"`, e `process.once("exit")` apaga o diretório.
  - O mount `readonly` está em `src/docker.ts:146`.
- markdownlint (`scripts/ci/markdownlint.jsonc`) no README e no registro: exit 0.

### Tarefa 11 (head `a9cdd76ff` mais as edições)

F12, em `packages/evals`, com `node ../../node_modules/vitest/dist/cli.js --run --config vitest.test.config.ts test/entrypoint.test.ts`:

- O caso novo monta num diretório temporário os 4 arquivos que `install-runtime.mjs` leva (`package.json`, `vitest.base.ts`, `packages/evals/package.json`, `packages/evals/vitest.evals.config.ts`), mais um symlink para o `node_modules`. Depois roda `node vitest.evals.config.ts` com `NYCODE_EVAL_CONTAINER=1`.
- Vermelho, com o `vitest.base.ts` da base: `Tests 1 failed | 13 passed (14)`, com `ENOENT: no such file or directory, open '<tmp>/packages/ai/package.json'`, o mesmo sintoma do contêiner.
- Verde, depois da correção: `test/entrypoint.test.ts` e `test/docker.test.ts` juntos dão `Tests 25 passed (25)`.
- `tsc --noEmit -p packages/evals/tsconfig.json` sai 0. O `--listFilesOnly` mostra `vitest.base.ts` nesse projeto e no `tsconfig.json` raiz. O Biome não checa `vitest.base.ts`, que está fora de `files.includes` desde antes desta branch.
- O `node_modules` real continua no lugar depois do teste. O `rmSync` recursivo apaga o link, não o alvo.

E2E sem custo, em 2026-12-09 entre 22:19Z e 22:31Z, com Docker 29.1.3 rootful, cgroup v2 e driver systemd.

- Preparação: `AGENT=$(mktemp -d)` com um `auth.json` 0600 contendo `leak_e2e_anthropic` e `leak_e2e_other`. O sha256 era `69b08037…`. O `TMPDIR` não estava definido, então a cópia filtrada vai para `/tmp`.
- (b) Primeira rodada, na head `a9cdd76ff`: as 2 imagens foram construídas, e a descoberta caiu no F12 (acima). Mesmo assim:
  - `rg -l leak_e2e packages/evals/.eval` saiu 1, sem resultado;
  - o sha256 não mudou, e não sobrou diretório `nycode-eval-auth-*`;
  - os 3 caminhos do run ficaram com `1000:1000`.
- (b) Depois do F12, na head `844b42a8a`: `NYCODE_CODING_AGENT_DIR=$AGENT npm run eval:docs -w packages/evals -- --provider anthropic --model claude-haiku-5-5 -t "adds the model"` saiu 1 em 114 s.
  - Gerou `discovery/{without_docs,with_docs}/discovered-tests.json`.
  - `observations.jsonl` tem os 2 braços com `"outcome":"errored"`. Cada `tasks/*/vitest.json` tem 1 caso `failed` com `Error: 401 authentication_error: invalid x-api-key`. O 401 mostra que a cópia filtrada chegou ao provedor.
  - `report.txt` diz `Pairs 0/1 eligible` e "Pass rate withheld because pairs are blocked". O segundo braço rodou depois do primeiro falhar, ou seja, a coorte seguiu.
  - `find <run> -printf '%U:%G'` dá 24 caminhos, todos `1000:1000`, que é o `id -u`:`id -g`.
  - `rg -l leak_e2e packages/evals/.eval` saiu 1. O sha256 do `auth.json` continua `69b08037…`. Sobraram 0 diretórios `/tmp/nycode-eval-auth-*`.
- (c) Com `NYCODE_EVAL_TASK_TIMEOUT_MS=1`, saiu 1 em 6 s.
  - O stderr do contêiner mostra `Error: /usr/local/bin/node failed to run or exceeded its 1 ms limit.` com `[cause]: Error: spawnSync /usr/local/bin/node ETIMEDOUT`, e o host mostra `without_docs eval discovery failed.`.
  - Não há `discovered-tests.json`, e `discovery/without_docs` ficou com `1000:1000`.
- (d) Com `NYCODE_EVAL_TASK_TIMEOUT_MS=abc`, saiu 1 em 4 s, com `Error: NYCODE_EVAL_TASK_TIMEOUT_MS must be a positive integer.` e nenhuma linha do vitest no log. `discovery/without_docs` ficou com `1000:1000`.
- Depois de (c) e (d), que saíram por exceção não tratada no host, sobraram 0 diretórios `nycode-eval-auth-*`: o listener de `exit` roda nesse caminho também.
- (e) `docker ps -a | rg nycode-evals`: nada, depois de cada rodada.
- (a) `docker run --rm --entrypoint node <imagem> --version` deu `v26.15.0` nas 2 imagens.
- (f) As flags de AC10, mais `--read-only` e `--entrypoint sh`, na imagem `with_docs`, deram `CapEff: 00000000000000eb`, `NoNewPrivs: 1`, `1024` e `4294967296`.
- (g) Prova do parágrafo do Ctrl-C no README. Rodei `docker run -d --rm --entrypoint node <with_docs> -e 'require("node:child_process").spawnSync("sleep", ["30"])'`:
  - depois de `docker kill --signal INT`, `State.Running` continuou `true`;
  - depois de `--signal TERM`, também `true`;
  - depois de `docker kill` (SIGKILL), o contêiner sumiu.
- `npm run clean -w packages/evals` saiu 0 sem sudo e apagou `packages/evals/.eval`. Apaguei `$AGENT` com `rm -r`, e o `git status` ficou limpo.
- Cobertura dos ACs:
  - AC3 e AC4: (a), (b).
  - AC7: (c) prova o SIGKILL e a saída sem relatório na descoberta. O estouro de um braço não foi provocado no E2E, porque a descoberta e o braço levam cerca de 1,6 s cada e um limite entre os dois seria instável. Esse caminho fica com os testes de `runBounded`, de `runTask` sem `vitest.json` e com `src/cli.ts:96-99`.
  - AC8: (d). AC9: (b), (c), (d). AC10: (f). AC11: (b) e os testes de `requireEvalAuthFile`.
  - AC13: (b), com os artefatos só do host e o diretório 0700 criado pelo host.
  - AC16: (c) e (d) na descoberta, e o teste de `dockerArgs` nos braços. AC17: (b), (c), (d).

### Tarefa 12 (revisão na head `4c6d877e9`, correções em `056ea694f`)

Revisores de contexto novo, só leitura, com os briefs `/tmp/t12-brief-code.md` e `/tmp/t12-brief-security.md`:

- As primeiras chamadas falharam por cota: neon às 22:32Z, hydrogen às 22:38Z e carbon às 22:40Z. Esperei até 23:06Z, e os 2 revisores rodaram em `antigravity-acp2/gemini-4-neon` com effort high.
- `code-reviewer`: `APPROVE`, com 3 achados menores. Rodou os 4 arquivos de teste de `packages/evals` (48 testes) e o tsc, que saiu 0.
- `security-reviewer`: `APPROVE`, com 4 achados baixos. Rodou 3 arquivos de teste (47 testes).
- Minha revisão na sessão principal não achou nada bloqueante. A nota sobre o `finally` de `runBounded` foi para o Não feito.

| Achado | Onde, na head `4c6d877e9` | Destino |
| --- | --- | --- |
| CR-1: o fallback `= []` esconde uma terceira chamada que falta, e o `--env` não é conferido antes da imagem | `test/docker.test.ts:167-170` | Corrigido: `optionsBeforeImage` e `expect(calls).toHaveLength(3)` |
| CR-2: com `indexOf` em -1, o `slice(0, -1)` passa a conferir quase todos os argumentos | `test/docker.test.ts:140-141` | Corrigido: `optionsBeforeImage` exige índice maior que 0 |
| CR-3: o teste do F12 não confere `result.error` | `test/entrypoint.test.ts:153-160` | Corrigido |
| SR-1: `FOWNER` sobrando | `src/docker.ts:117` | Não feito, com o motivo |
| SR-2: sem `--memory-swap` | `src/docker.ts:123-124` | Corrigido (D15) |
| SR-3: corrida entre `existsSync`/`statSync` e `readFileSync` | `src/docker.ts:74-76` | Não feito, com o motivo |
| SR-4: o teste não confere `--read-only` nem o mount `readonly` da credencial | `test/docker.test.ts:135-155` | Corrigido |

Rodada 1 de correções (de no máximo 2), no `swarm-worker` `bg-71b1869c`, em `packages/evals` com `node ../../node_modules/vitest/dist/cli.js --run --config vitest.test.config.ts`:

- Vermelho, só com os testes novos: `Tests 1 failed | 24 passed (25)`. Falha "hardens the container before the image name…" com `AssertionError: expected [ 'run --rm', …(44) ] to deeply equal ArrayContaining{…}`, porque falta `--memory-swap 4g`.
- Verde: `test/docker.test.ts` com `test/entrypoint.test.ts` dá `Tests 25 passed (25)`, e os 4 arquivos de teste dão `Tests 48 passed (48)`.
- `tsc --noEmit -p packages/evals/tsconfig.json` saiu 0, o Biome nos 3 arquivos TS saiu 0 e o markdownlint no README saiu 0. `scripts/check-leaks.sh --staged` deu gitleaks, trufflehog e identifiers limpos.
- Mutações em `src/docker.ts` (`/tmp/t12-mutate.sh`). Todas deixam `test/docker.test.ts` vermelho pela asserção certa, e o `cmp` confirma o arquivo restaurado:
  - sem `--memory-swap 4g`: o mesmo vermelho do worker;
  - sem `--read-only`: `expected [ 'run', '--rm', …(44) ] to include '--read-only'`;
  - mount da credencial sem `readonly`: `expected [ 'run --rm', …(46) ] to deeply equal ArrayContaining{…}`;
  - nome da imagem logo depois de `run`: 2 testes falham, com `expected [ 'run' ] to include '--read-only'` e `expected 'run' to contain '--env NYCODE_EVAL_TASK_TIMEOUT_MS=5000'`;
  - sem o nome da imagem: os mesmos 2 testes falham, com `expected -1 to be greater than 0`.
- Swap, à mão, na imagem `with_docs` da tarefa 11 (`sha256:9360834d1a32`): só com `--memory 4g`, `memory.max` e `memory.swap.max` deram `4294967296`; com `--memory-swap 4g`, `memory.swap.max` deu `0`. O `swapon --show` do host mostra `/swapfile` com 32G, 26,3G em uso.

E2E (b) repetido na head `056ea694f` (`/tmp/t12-b.sh`), com um `auth.json` falso igual ao da tarefa 11. Um watcher de `docker events` grava o `HostConfig` de cada contêiner que sobe.

- Primeira rodada (run de 23:20:46Z): saiu 1 em 60 s e reconstruiu as 2 imagens, criadas às 23:21:16Z e 23:21:27Z. O watcher falhou (Surpresas).
- Segunda rodada (run de 23:22:15Z), com o watcher corrigido: saiu 1 em 13 s. Os 4 contêineres (descoberta e braço, nas 2 variantes) subiram com `Memory=4294967296 MemorySwap=4294967296 PidsLimit=1024 ReadonlyRootfs=true CapDrop=[ALL] CapAdd=[CAP_CHOWN CAP_DAC_OVERRIDE CAP_FOWNER CAP_KILL CAP_SETGID CAP_SETUID] SecurityOpt=[no-new-privileges]`. O `MemorySwap` do Docker soma memória e swap, então ser igual a `Memory` quer dizer swap zero.
- As 2 rodadas repetiram o resultado da tarefa 11:
  - `discovered-tests.json` nas 2 variantes;
  - os 2 braços `errored`, com `401 authentication_error: invalid x-api-key`, e `Pairs 0/1 eligible`;
  - 24 caminhos com `1000:1000`, e `rg -l leak_e2e packages/evals/.eval` saiu 1;
  - o sha256 do `auth.json` ficou `69b08037…`, sobraram 0 diretórios `nycode-eval-auth-*` e nenhum contêiner.
- Limpeza: `npm run clean -w packages/evals` saiu 0, apaguei os 2 `$AGENT` com `rm -r`, não sobrou processo `docker events` e o `git status` ficou limpo.
- Cobertura dos ACs: o teste de `dockerArgs` passa a fixar `--read-only`, `--memory-swap 4g` e o mount `readonly` da credencial (AC10, AC11), e o `HostConfig` mostra o AC10 nos contêineres reais.

### Tarefa 13 (gate na head `093ae32cf`, correções em `abea3fa88` e `e522c52f9`)

Gate único na head `093ae32cf`, com `origin/main` em `2e2649f4e` e Node v24.22.3 (`/tmp/ev-gate.sh`, 16 min 46 s). A árvore continuou limpa depois do `check`, que roda o Biome com `--write`, e no fim do gate.

| Passo | Comando | Saída | Tempo |
| --- | --- | --- | --- |
| 1 | `npm run build` | 0 | 13 s |
| 2 | `npm run check`, que inclui `tsc --noEmit -p packages/evals/tsconfig.json` e `check:browser-smoke` | 0 | 58 s |
| 3 | `npm run check` em `apps/p2` | 0 | 34 s |
| 4 | `TMPDIR=/tmp ./test.sh` | 0 | 539 s |
| 5 | `BASE_SHA=2e2649f4e… bash scripts/ci/local.sh` | 1 | 348 s |
| 6 | cobertura v8 de `src/docker.ts` e `docker/entrypoint.ts`, depois `diff-cover --fail-under 80` (`/tmp/ev-coverage.sh`) | 0 | 11 s |
| 7 | `scripts/check-leaks.sh --staged` nos 13 arquivos do diff | 0 | 2 s |
| 8 | `python3 bench/run.py affects --base 2e2649f4e… --head HEAD` | 0 | 0 s |
| 9 | `~/.nycode/agent/bin/structure/structure.py --json` | 1 | 2 s |

- `./test.sh`: nenhuma suíte falhou. `packages/evals` deu 13 arquivos e 127 testes.
- Passo 5, `ci-static`: o `check-refs` achou 3 referências deste registro a skills que não estão no repositório (linhas 102, 103 e 316: `swarm-orchestration` e `system`, do harness pessoal). O `e522c52f9` cita o caminho fora do repositório, e `python3 scripts/check-refs.py` sai 0. O `scripts/refs-allow.txt` só aceita caminhos sob `packages/coding-agent/resources` e ficou como estava.
- Passo 5, `ci-security`: o `semgrep --error` achou `dockerfile.security.missing-user-entrypoint.missing-user-entrypoint` em `packages/evals/docker/Dockerfile:36`. O semgrep 1.186.0 da mesma imagem, com `--config p/default` sobre 3 cópias do `Dockerfile`, deu o achado na base e na head e nenhum na cópia com o `# nosemgrep`. Os 3 avisos `PartialParsing` da linha 5 (`,rw`) aparecem nas 3 cópias. O `abea3fa88` põe o `# nosemgrep` (D16).
- O resto do `local.sh` passou na primeira rodada: pytest com 1189 testes, `diff-cover` sem linha Python no diff, osv-scanner sem grupo HIGH ou CRITICAL, e `instruction-budget`.
- Passo 9: 366 achados, todos anteriores à branch (por exemplo `over-800-lines:apps/p3/plugins/host-bridge/test/fixture/stand-in.js:3256`). Nenhum toca `packages/evals` nem `vitest.base.ts`. O maior arquivo de código alterado tem 219 linhas, e `packages/evals/src` e `packages/evals/test` têm 7 arquivos de código cada.

Reexecuções na head `e522c52f9`, que só muda o comentário do `Dockerfile` e este registro:

- `local.sh`: 0 em 283 s, com `ci-static`, `ci-security` e `instruction-budget` ok.
- `affects`: 0, `functional`. A única linha `F` é `package.json: dependencies and package contents`.
- `structure.py`: os mesmos 366 achados, nenhum novo.
- Build, `check`, p2, `./test.sh` e cobertura valem da head `093ae32cf`: nenhum teste lê o `Dockerfile`, o Biome pula Dockerfiles (`scripts/biome-check.mjs:69`) e nenhum check de `scripts/dependencies` o lê. `check-refs`, markdownlint e `check-leaks.sh --staged` rodaram nos arquivos de cada commit.

Cobertura das linhas alteradas:

- Passo 6: 84% no total (26 linhas, 4 sem cobertura). `src/docker.ts` tem 100%. `docker/entrypoint.ts` tem 71,4%, sem as linhas 147, 211, 212 e 214 de `runEntrypoint`, que só roda como PID 1 na imagem. O `diff-cover` local é o 12.0.0; o `scripts/ci/requirements-ci.txt` fixa o 11.0.1.
- Para os 80% por arquivo, medi com `NODE_V8_COVERAGE` o que o V8 do vitest não vê (`/tmp/ev-gate/10-line-coverage.txt`). Um leitor (`/tmp/t13-v8lines.mjs`) dá a contagem do range mais interno que contém o começo de cada linha.
  - `entrypoint.ts`, numa descoberta real na imagem `without_docs` (`/tmp/t13-e2ecov.sh`: os argumentos de `dockerArgs`, credencial falsa, saída 0, artefatos com `1000:1000`): as linhas 147, 211, 212 e 214 deram 1. As linhas de controle batem com o caminho: a 87 deu 0, porque sem a variável o `return` da 86 é tomado; a 109 deu 0, porque não houve erro; a 113, a 115, a 121 e a 122 deram 1. `entrypoint.ts`, `input-validation.ts`, `vitest.base.ts` e `vitest.evals.config.ts` são iguais na imagem e no worktree (`cmp`), e o strip de tipos mantém o tamanho (8252 caracteres), então os offsets do V8 são os do `.ts`. Com os testes de unidade, as 14 linhas do diff ficam cobertas.
  - O V8 conta a linha 214 pelo contador do corpo da função. A prova de que ela roda é outra descoberta, com `--project no-such-project` (`/tmp/ev-gate/10b-exit-status.txt`): o contêiner sai 1 com o erro do vitest ("No projects matched the filter"), sem frame do entrypoint no log, com a linha 109 em 0 e os artefatos com `1000:1000`. Sem o `process.exit(status)`, o Node sairia 0.
  - `vitest.base.ts` fica fora do V8 do vitest, que carrega a config empacotada. Uma rodada do teste da F12 com `--configLoader native` (`/tmp/t13-basecov.sh`, saída 0) mediu as 5 linhas executáveis do diff. No layout do repositório, as linhas 1, 78, 79 e 80 deram 1 e a 81 deu 0. No layout da imagem (o filho do teste), as linhas 1, 78, 79 e 81 deram 1 e a 80 deu 0. São 5 de 5.
- Os arquivos de teste e o `Dockerfile` não entram na conta.

Os 2 fatos da tarefa 13 em Surpresas foram também para o `docs/MEMORY.md`, entre as linhas 160 e 161, longe dos trechos que o #556 muda nesse arquivo.

### Tarefa 14 (revisão na head `22a0bb635`)

- Antes da revisão, o `local.sh` e o `affects` rodaram de novo na head `22a0bb635`, que só acrescenta este registro e o `docs/MEMORY.md`.
  - `local.sh`: 0 em 263 s, com `ci-static`, `ci-security` e `instruction-budget` ok.
  - `affects`: 0, `functional`, com a mesma única linha `F`.
- O `plan-reviewer` rodou em contexto novo (`antigravity-acp2/gemini-4-neon`, esforço high). Recebeu o plano, este registro, o diff `2e2649f4e...HEAD`, os logs do gate e os do E2E. A primeira resposta veio sem a linha de veredito. Retomada, a mesma rodada fechou com `PLAN_REVIEW: complete`.
- O relatório confere as tarefas 1 a 13, os 17 ACs, os 8 desvios e as restrições duras, e não traz achado.
  - Na head, rodou de novo os 3 arquivos de teste alterados, com 26 de 26 passando, e o `check-refs.py`, que saiu 0.
  - Julgou válida a medição por `NODE_V8_COVERAGE` e `--configLoader native`: cada arquivo executável alterado cobre todas as linhas alteradas.
  - Não achou test gaming nos 3 arquivos de teste.
- O `git merge-tree` contra a head de cada PR aberta em 2026-12-09 não deu conflito. Além do #556, o #561 mexe em `vitest.base.ts`, e o #558, o #559, o #565, o #566 e o #569 mexem em `docs/MEMORY.md`.

### Tarefa 15 (PR #572 na head `63256b618`)

- O `git-delivery` rodou `git-deliver ship --no-merge`.
  - O `integrate` não mudou a head, porque o `origin/main` continuava em `2e2649f4e`.
  - O gate da prova rodou na head `63256b618`: `local-ci` (`bash scripts/ci/local.sh`) saiu 0 em 233 s, e `affects` saiu 0.
  - O push e a PR #572 vieram em seguida, no estado `OPEN` e `MERGEABLE`, com o título do plano.
- Não houve merge, rodada de bench-pr nem waiver.
- A memória `nycode-soteiros-evals-2026-12-09` e a nota de lições `Projects/nycode/Soteiros-Evals-Lessons-2026-12-09.md` do vault pessoal foram gravadas. A nota tem 5 lições, e as de semgrep e `check-refs` ficaram só no `docs/MEMORY.md`.
- Este commit, que marca a caixa 15, sobe pelo mesmo `ship --no-merge`, com gate novo na head nova.

## Surpresas

- Tarefa 2: o primeiro tsc de `packages/evals` deu 44 erros `TS2307 Cannot find module '../../data/*.json'`, todos em `packages/ai`. Os dados de modelo são gerados e ficam no `.gitignore` (`packages/ai/src/providers/data/`). Depois de `npm run generate:models`, o tsc deu 0 erros. O CI roda `npm run build`, que gera esses dados, antes do `npm run check` (`.github/workflows/ci.yml:43,46`). O tsc raiz depende dos mesmos dados. Os erros reais em `evals/`, `docker/` e configs eram 0.
- Tarefa 6: depois das 2 chamadas de `subagent` que falharam por cota (com `cwd` neste worktree), apareceu `./skills/system/run-workflow/SKILL.md`, não rastreado, na raiz do worktree. O arquivo é idêntico (`cmp`) a `~/.nycode/agent/skills/system/run-workflow/SKILL.md`, então o harness o materializa no `cwd` do subagente. Apaguei só esse arquivo e os diretórios vazios. O checkout principal tem um `skills/` não rastreado igual, de 2026-11-27, que não toquei. Isso é defeito do harness e fica fora do escopo.
- Tarefa 10: o plano dizia que o Docker rootless ou o cgroup v1 "pode rejeitar" `--memory` e `--pids-limit`. A documentação do Docker diz que o modo rootless ignora essas flags sem cgroup v2 e systemd, e o README diz isso.
- Tarefa 10: o entrypoint não fica "sem handler" de SIGINT, porque o Node registra um handler nativo. Esse handler só re-levanta o sinal com a disposição padrão, e o init do namespace ignora o sinal. Por isso o README descreve o efeito: o PID 1 não morre pela ação padrão de um sinal. O `docker stop` também entrou no README, porque manda SIGKILL depois de 10 s e assim pula a devolução da posse, como já dizia o Não feito.
- Tarefa 11: o E2E achou o F12. As 2 imagens foram construídas no Node 26 sem erro, mas a descoberta `without_docs` caiu em `failed to load config from /repo/packages/evals/vitest.evals.config.ts`, com `ENOENT: no such file or directory, open '/repo/packages/ai/package.json'`. O defeito vem do #539 e já está na base `2e2649f4e`: o `eval:docs` não roda na `main` desde então.
- Tarefa 12: no Docker 29.1.3, `docker events --format '{{.ID}}'` falha com `can't evaluate field ID in type *events.Message`. O ID do contêiner está em `{{.Actor.ID}}`.
- Tarefa 13: o semgrep do `run-security.sh` reconhece um achado da base pelo trecho casado. Mudar o texto de uma linha com achado antigo o faz voltar como novo: a regra do `ENTRYPOINT` existia na base e só derrubou o `local.sh` quando a linha perdeu `--experimental-strip-types`.
- Tarefa 13: o `check-refs` exige que os nomes de skill citados em `docs/` existam em `packages/coding-agent/resources/skills`. Uma skill do harness pessoal citada pelo nome derruba o `ci-static`; citada pelo caminho fora do repositório, passa.

## Resultados

### Feito

| Tarefa | Antes | Depois | Teste vermelho |
| --- | --- | --- | --- |
| 2 (F3) | O `check` não passava tsc nem Biome em `evals/`, `docker/` e `*.config.ts` | `tsc --noEmit -p packages/evals/tsconfig.json` no `check` e 3 globs no `biome.json` | Com um erro plantado em `smoke.eval.ts`, o tsc sai 1 com `TS2322` |
| 3 (F9) | `--experimental-strip-types` no script `eval:docs` e no `Dockerfile` | O Node roda o TS sem a flag | Não se aplica (flag sem efeito); o `eval:docs` roda na tarefa 11 |
| 4 (F8) | `node:24-slim`, a LTS de manutenção | `node:26-slim@sha256:d1bc497d…` nos 2 `FROM` | Não se aplica; `v26.15.0` nas 2 imagens (tarefa 11, (a)) |
| 5 (F8, F10) | Sem Dependabot `docker`; o ignore do vitest-evals dava um motivo errado | Dependabot `docker` mensal, com cooldown de 7 dias e sem majors; o comentário dá os 2 motivos reais | Não se aplica; parse do YAML |
| 6 (F5, F6) | O host montava o `auth.json` inteiro, e o `SyntaxError` ia como `cause` | Só a entrada do provedor, num arquivo 0600 dentro de um diretório 0700 apagado no `exit`; erro sem `cause` | 3 de 7 testes falham |
| 7 (F1, F2) | O vitest rodava sem limite, e a posse só voltava no caminho feliz | `runBounded` com `timeout` e SIGKILL; a posse volta no `finally` | 10 de 13 testes falham; 3 mutações vermelhas |
| 8 (F4, F7) | `docker run` sem NNP, cap-drop nem limites; `/artifacts` com chown para o 65532 e `NYCODE_EVAL_ARTIFACT_DIR` | NNP, `--cap-drop ALL` com 6 capabilities, `--pids-limit 1024` e `--memory 4g`; `/artifacts` fechado ao 65532 | 2 de 11 testes falham |
| 9 (F11) | 3 casos, 2 deles tautológicos | Só o caso que lê a eval (D6) | Não se aplica (remoção) |
| 10 | O README não falava de limite, hardening, credencial nem imagem | O README cobre o AC15 | Não se aplica; releitura contra o código |
| 11 (F12) | `vitest.base.ts` lia `packages/ai/package.json` sem checar, e a descoberta caía com `ENOENT` | O manifesto só é lido se existe | 1 de 14 testes falha, com `ENOENT` |
| 12 (SR-2, SR-4, CR-1 a CR-3) | Sem `--memory-swap`; os testes de `dockerArgs` não fixavam a ordem nem todas as flags | `--memory-swap 4g` (D15); os testes exigem as opções antes da imagem, as 3 chamadas, `--read-only` e o mount `readonly` | 1 de 25 testes falha; 5 mutações vermelhas |
| 13 | O `local.sh` falhava no `check-refs` e no semgrep | As skills pessoais citadas pelo caminho; `# nosemgrep` no `ENTRYPOINT` (D16) | O `local.sh` sai 1 na head `093ae32cf` e 0 na `e522c52f9` |

### Critérios de aceitação

| AC | Estado | Evidência |
| --- | --- | --- |
| AC1 | atendido | tarefa 2; passo 2 da tarefa 13 |
| AC2 | atendido | tarefa 2: o erro plantado faz o tsc sair 1 com `TS2322`, e o `check` encadeia o tsc com `&&` |
| AC3 | atendido | tarefa 3; tarefa 11 (b) |
| AC4 | atendido | tarefa 4; tarefa 11 (a) |
| AC5 | atendido no arquivo | tarefa 5. O Dependabot só roda no GitHub, depois do merge |
| AC6 | atendido | tarefa 5 |
| AC7 | atendido | tarefa 7; tarefa 11 (c). O estouro de um braço fica com os testes (tarefa 11, Cobertura dos ACs) |
| AC8 | atendido | tarefa 7; tarefa 11 (d) |
| AC9 | atendido | tarefa 7; tarefa 11 (b), (c), (d); as 2 descobertas da tarefa 13 |
| AC10 | atendido | tarefas 8 e 12; tarefa 11 (f) |
| AC11 | atendido | tarefa 6; tarefa 11 (b) |
| AC12 | atendido | tarefa 6 |
| AC13 | atendido | tarefa 8; tarefa 11 (b) |
| AC14 | atendido | tarefa 9 |
| AC15 | atendido | tarefa 10 |
| AC16 | atendido | tarefa 8; tarefa 11 (c), (d) |
| AC17 | atendido | tarefa 6; tarefa 11 (b), (c), (d) |

## Fechamento 2026-12-11

Base `85dcb369b` (`origin/main`, que já contém o #582, o merge das 25 PRs abertas, entre elas a #572 desta auditoria). Cada item que seguia aberto foi reclassificado com a evidência no HEAD. Classes: (a) já corrigido ou aceito; (b) defeito aberto com alvo estável citado; (c) decisão do dono ou rodada paga; (d) nota, sem alvo estável citado; (e) não avaliado no registro.

Contagem (18 linhas): (a) 2, (b) 2 (os 2 corrigidos, nenhum aberto), (c) 0 sem decisão, (c) decidido 9 (sim 0, não 9: Q1 não, Q2 opção A, Q3 opção A, as 3 decisões antigas D4, D7 e D8/D9 mantidas e `typebox` 1.4.9, patch que vem pelo Dependabot), (d) 4, (e) 1. Os 2 itens (b) corrigidos têm teste vermelho e depois verde, em `packages/evals`.

| Item (linha do registro) | Classe | Evidência e teste |
| --- | --- | --- |
| Caixas de Progresso 1 a 15 (l.18-32) e as notas de tarefa 15 (l.377-379) | (a) | Todas as caixas já estão `[x]`. O #582 (`e8433dfdb`, `gh api pulls/582` com `merged: true`) fez o merge sem veto, o que torna moot "sem merge, bench-pr nem waiver" e o commit que marcava a caixa 15. |
| Cobertura de `docker/entrypoint.ts` só por V8 manual nas linhas 147, 211-214 (l.350-355) | (a) | O `diff-cover` de 84% passou no gate da tarefa 13 e o `local.sh` saiu 0 (l.341-343). A medição manual cobre as 14 linhas, e `runEntrypoint` só roda como PID 1 na imagem. |
| `FOWNER` no `--cap-add` (SR-1, l.125-129) | (c) decidido | D4 (l.68-73) fixa a lista de capabilities e o AC10 a repete. O dono decidiu; `src/docker.ts:117` ainda a tem. Só uma rodada paga provaria que a fase root não precisa dela. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Mantém a D4; sem rodada paga para provar o contrário. |
| Sem `--init` (D9, l.124) | (c) decidido | D8 (l.80-84) rejeitou o timeout no host com `--init`, porque o tini mataria o entrypoint antes do chown, e D9 (l.85) fixou o desenho. O README (`packages/evals/README.md:90`) descreve o efeito de `docker stop` e `docker kill`. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Mantém a D8 e a D9. |
| Dependências transitivas do avaliador sem lock (l.117) | (c) decidido | D7 (l.79): o lock fica só no relatório. `docker/install-runtime.mjs:28-39` instala com `--ignore-scripts --omit=dev` e versões exatas só para as dependências diretas do avaliador. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Mantém a D7. |
| `vitest-evals` 0.17 (l.116) | (c) decidido | D3 (l.67) o deixa em 0.15.0. O `dependabot.yml:45-51` ignora as minors, e `npm view vitest-evals` dá 0.19.0 como última. A 0.17.0 tem peer `vitest >=4 <5`. Só uma rodada paga prova o esquema v2 do relatório. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem rodada paga para validar a 0.17 agora; uma rodada única quando o repositório for ao vitest 5 (a 0.18 em diante exige o vitest 5). Pergunta Q1. |
| `typebox` 1.4.8 (l.116) | (c) decidido | `packages/{ai,coding-agent,schema,evals}/package.json` têm `1.4.7`, e `npm view typebox version` dá 1.4.9. É um bump do repositório inteiro, com lockfile e `install-lock`, fora desta passada. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): vem pelo Dependabot, com o cooldown de 7 dias do repositório (política de cadeia de suprimentos). Fonte: docs/bench/goal-2026-12-11.md, Decisões delegadas, Dependências. |
| `readTaskObservation` engole a causa (l.118) | (b), corrigido | `src/report.ts`: `printReadFailure` imprime `new Error(msg, { cause })` nos 3 `catch` (relatório ilegível, métrica inválida, nota fora de 0 a 1), e a observação segue `errored`. Alvo: ES2022 `Error.cause` e a regra do contrato de engenharia "failures explicit". Testes: `test/report/observation.test.ts`, "prints the cause when the report cannot be read…", "…a metric is invalid…", "…the score is out of range…". |
| Exceção no `finally` sobrescreve o erro de estouro (l.131) | (b), corrigido | `docker/entrypoint.ts` `runBounded`: se a execução e o cleanup falham, lança `AggregateError([erro, erroDoCleanup])` com a mensagem do estouro; se só o cleanup falha, lança o erro dele. Testes: `test/entrypoint.test.ts`, "keeps the limit failure when the cleanup throws too" e "reports the cleanup failure when the command itself succeeded". |
| Refresh OAuth no contêiner não volta ao host (A7, l.119) | (c) decidido | `src/harness.ts:323-325` guarda a credencial num `InMemoryCredentialStore`, então um token renovado nunca é gravado. Se o provedor girar o refresh token, o do host ficaria inválido. Sem fonte do provedor citada, é hipótese. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Opção A da Q2: `requireEvalAuthFile` continua aceitando `oauth`; a ressalva está no `packages/evals/README.md` (parágrafo depois da credencial do provedor), com a recomendação de chave de API. Recusar seria agir por hipótese. Pergunta Q2. |
| Credencial do provedor ao alcance do código do modelo (l.120) | (c) decidido | Ver a avaliação abaixo. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Opção A da Q3: aceita o risco residual de o código do modelo ler a credencial do provedor pelo RPC do worker do vitest; o `packages/evals/README.md` orienta usar uma chave de API dedicada com teto de gasto. Pergunta Q3. |
| A mesma RPC lê fontes do avaliador que só o root lê (l.121) | (c) decidido | Mesma causa e mesma prova (abaixo): o worker, já com UID 65532, pede ao vitest principal, root, para transformar qualquer caminho. Atinge oráculos e outras evals (integridade), não a credencial. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Risco residual aceito, como na Q3 (opção A). |
| Módulo carregado depois do `setuid` ganha cópia legível (`protectTransformedModules`, l.122) | (c) decidido | `src/harness.ts:136-158` só protege o que já estava no cache. A cópia nova é 0664 na prova (0644 com o `umask 0o022` do `docker/entrypoint.ts:187`). O cache tem de ficar legível ao worker, então não há `chmod` que feche isso. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Risco residual aceito, como na Q3 (opção A). |
| Resíduo da cópia filtrada em `$TMPDIR` se o host morre por sinal (l.123) | (d) | O `README.md:102` já documenta e manda apagar à mão. O `spawnSync` do host bloqueia o laço de eventos, então um handler de SIGINT só rodaria depois do braço, e o desenho certo (docker assíncrono ou credencial por stdin) já foi rejeitado em D13. O arquivo é 0600 num diretório 0700, a mesma proteção do `auth.json` de origem. |
| Corrida `existsSync`/`statSync` e `readFileSync` (SR-3, l.130) | (d) | `src/docker.ts:74-76`. Quem alcança a janela já escreve no diretório do agente do host, o mesmo usuário dono da credencial, então nenhum limite de confiança é cruzado. O substituto (`open` mais `fstat`) precisa de `O_NONBLOCK` para não travar num FIFO, e fica maior que a janela que fecha. |
| `diff-cover` local 12.0.0 contra o 11.0.1 de `requirements-ci.txt` (l.350) | (d) | Diferença de versão local, sem efeito no gate do CI. |
| Defeito do harness que materializa `skills/` no `cwd` do subagente (l.384) | (d) | Fora do repositório (harness pessoal), sem alvo neste código. |
| AC5: o Dependabot `docker` só roda no GitHub depois do merge (l.419) | (e), não avaliável aqui | `.github/dependabot.yml:52-64` tem a entrada. `gh pr list --search "head:dependabot/docker"` volta vazio, porque o primeiro ciclo mensal, com cooldown de 7 dias, ainda não rodou. Reavaliar depois do primeiro ciclo. |

### Avaliação da credencial ao alcance do código do modelo (item do l.120)

Medido neste HEAD com um projeto vitest 4.1.12 descartável em `/tmp`, sem provedor nem contêiner:

- O código do teste, no worker, chama `globalThis.__vitest_worker__.rpc.fetch("/tmp/<qualquer arquivo fora do root>", undefined, "ssr", {})`. O vitest principal devolve `{ file, id, tmp, … }` sem checar `fs.allow`, e grava no cache uma cópia transformada do arquivo.
- O worker lê essa cópia em `tmp` e obtém o conteúdo (`?raw` de um `.txt` volta como `export default "<texto>"`). Modo da cópia: 0664 nesse shell.
- No contêiner o principal é root e o worker é 65532, então o mesmo pedido alcança `/run/nycode-eval-secrets/auth.json` e as fontes `evals/`, `src/` e `docker/`, que a fase root deixa legíveis só por ela (`docker/entrypoint.ts:162-172`).
- Esse arquivo só tem a entrada do provedor escolhido (D11 e D13). Essa mesma credencial já está na memória do worker (`src/harness.ts:323-325`) e na API pública de extensões: `ModelRegistry.getApiKeyAndHeaders` e `getApiKeyForProvider` (`packages/coding-agent/src/core/models/model-registry.ts:89,201`) devolvem a chave a qualquer extensão, e o código que o modelo escreve carrega como extensão pelo `reload`.
- Conclusão: fechar a RPC não esconderia a credencial, porque ela segue na memória do mesmo processo. O ganho de fechar a RPC seria só a integridade dos oráculos. O `README.md:102` já avisa que o código do modelo alcança a credencial. Nada aqui se corrige sem rodar as extensões fora do worker, ou sem um proxy de credencial: é decisão de desenho (Q3).

### Perguntas ao dono (classe (c))

- Q1. Autoriza uma rodada paga para validar o `vitest-evals` 0.17 (esquema v2 do relatório)? Recomendo não: a 0.17 é a última com peer `vitest` 4, e a 0.18 em diante exige o vitest 5. Uma rodada só para a 0.17 serve pouco; melhor fazer uma rodada única quando o repositório for ao vitest 5. **Decidido em 2026-12-11 (delegação do dono): não; uma rodada quando o repositório for ao vitest 5.**
- Q2. Recusar, em `requireEvalAuthFile`, credenciais `oauth` (erro pedindo uma API key)? Opções: A) só documentar no README; B) recusar. Recomendo A, com uma medição única numa conta descartável (renovar no contêiner e testar o login do host). Sem fonte do provedor sobre a rotação, recusar seria agir por hipótese. **Decidido em 2026-12-11 (delegação do dono): A, documentado no README; sem recusa e sem a medição paga.**
- Q3. Aceitar o risco residual (código do modelo lê a credencial do provedor e as fontes do avaliador), ou investir em rodar as extensões fora do worker do vitest, ou num proxy de credencial? Opções: A) aceitar, e o README orienta usar uma chave dedicada com teto de gasto; B) redesenhar. Recomendo A: a credencial já é pública para extensões por desenho, e B é um projeto grande. **Decidido em 2026-12-11 (delegação do dono): A, documentado no README (chave dedicada com teto de gasto).**

### Verificação do fechamento

Em `packages/evals`, com `node ../../node_modules/vitest/dist/cli.js --run --config vitest.test.config.ts <arquivo>`:

- `test/entrypoint.test.ts`: vermelho `AssertionError: expected Error: chown failed to be an instance of AggregateError` (`Tests 1 failed | 15 passed (16)`); verde `Tests 16 passed (16)`.
- `test/report/observation.test.ts`: vermelho `Tests 3 failed | 13 passed (16)` (`expected "error" to be called 1 times, but got 0 times`); verde `Tests 16 passed (16)`.
- Biome (`format --write` e `lint`) limpo nos 4 arquivos. `structure_changed.py`: 0 problemas. `tsc --noEmit -p packages/evals/tsconfig.json`: nenhum erro em `packages/evals`; sobra um erro de `packages/ai/src/providers/openai/openai.ts`, porque os dados gerados de modelos (`npm run generate:models`) não existem neste worktree.
- `packages/evals` não tem `CHANGELOG.md` (pacote privado), então não há entrada a registrar.
- Decisões de 2026-12-11 (delegação do dono): Q1 não, Q2 A, Q3 A; só documentação (`packages/evals/README.md`), sem código novo nesta etapa.
