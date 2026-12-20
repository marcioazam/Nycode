# Diferenças de execução entre o Nycode e o Pi 1.8.0 no TB 2.1 (2026-12-19)

Tema: o que o modelo vê de diferente durante a execução, e não no pedido, entre o Nycode `7423f7fe2f` e o Pi 1.8.0,
os dois pelo Harbor 0.27.0. É o insumo do ciclo 3 do goal de 2026-12-18. O emulador (E4) já descartou o formato do
pedido como causa da diferença de acerto para o Pi.

Escrito com a rodada (i) em curso, sem ler nenhum acerto dela. Todos os números abaixo vêm de rodadas guardadas.

## Fontes

- Código, lido direto:
  - Pi 1.8.0: tag `v1.8.0` do remoto `upstream` e o `dist` instalado em `pi-install-1.8.0`;
  - Nycode: `7423f7fe2f`, checkout `nycode-bench-g18`;
  - Harbor 0.27.0: `harbor/agents/installed/pi.py`, `base.py` e `node_install.py`;
  - `bench/harbor/nycode_agent.py`, `bench/harbor/bundle.sh` e o overlay `nycode-2026-11-24-noperso/settings.json`.
- Três mapeamentos só de leitura (agente code-mapper, Sonnet 5.5, 2026-12-19 das 15:11 às 15:17):
  - execução do bash;
  - laço do agente, camada do pedido e ferramentas de arquivo;
  - adaptadores do Harbor.

  Os relatórios estão em `goal18-tools/research/lanes/`, com sha256 em `lanes/status.md`.
- Conferido à mão nos pontos que decidem:
  - `bash-timeout.ts:14-15`: 600 s de padrão e teto de 1800 s;
  - Pi `bash.ts:27-42`: sem prazo padrão, "no default timeout";
  - Pi `settings-defaults.ts:11-20`: `reserveTokens` 16384 e `maxRetries` 3;
  - o texto da negação da guarda (`gate.ts:541`) e o do completion gate (`completion-gate/index.ts:291`);
  - o `_ARM_ENV` do adaptador e o `ensure_system_dependencies(("curl",))` do `pi.py:263`.
- Medida de custo zero com `goal18-tools/runtime-events.py`, sobre as 972 execuções do braço `nycode` que têm log de
  sessão, em quatro rodadas: `goal11-final-tb21-5b6cf9751c8a`, `goal11-final-tb21-98d8b53cc188`,
  `goal11-tb21-h7-20261211` e `goal11-tb21-r3-20261212`. Os detalhes vêm de `research/rt-details.py`.

## Diferenças

| aspecto | Pi 1.8.0 | Nycode `7423f7fe2f` (com o overlay do bench) | nas 972 execuções guardadas |
|---|---|---|---|
| prazo do bash | nenhum sem `timeout`; ao estourar, `SIGKILL` no grupo | 600 s de padrão e teto de 1800 s; `SIGTERM`, 2 s de espera e `SIGKILL`; o resultado ganha o bloco `[bash-timeout]` com a receita `nohup … &` | 38 execuções (3,9%) com comando estourado, todas com `timeout` escolhido pelo modelo; o padrão de 600 s nunca disparou |
| guarda de comandos | nenhuma | nega antes de rodar `rm` recursivo forçado em qualquer caminho, `pkill -f` que casa com a própria linha e outros; o comando inteiro é rejeitado | 32 execuções (3,3%): 29 negações de `rm -rf` e 4 de `pkill -f`; `configure-git-webserver` em 12 |
| compactação | perto de 983 mil tokens (`reserveTokens` 16384) | perto de 250 mil (overlay: `maxContextTokens` 250000, `reserveTokens` 750000) | nenhuma; o maior contexto foi 97.705 tokens (p99 72.553) |
| completion gate | nenhum | uma vez por turno, depois de edição sem verificação aprovada, pede a verificação ou uma linha de explicação | 29 execuções (3,0%), todas aprovadas |
| aviso de chamada repetida, nota de sintaxe, auto-resume | nenhum | ligados | nenhum disparou |
| leitura antes de editar | não exige | exige (`File has not been read yet`) | 7 execuções (0,7%), todas aprovadas |
| saída 1 sem stderr (`grep`, `diff`, `test`) | erro, "Command exited with code 1" | não é erro; nota `[Exit code 1: …]` | 63 execuções (6,5%) |
| `read` | sem número de linha | `N\tlinha`, como o Claude Code | toda leitura |
| ambiente do bash | `PATH` com o diretório de binários | o mesmo, `PAGER=cat` e `GIT_PAGER=cat` quando faltam, e o `shellCommandPrefix` do overlay (`GIT_EDITOR=true`, `LESS=FRX` e outros) | toda chamada |
| retentativas do provedor | 3 | 10 (overlay), e depois o auto-resume | não medido aqui |
| recusa `cyber` | encerra a execução | troca para o Sonnet 5 (ADR-0048) | medido no ciclo 2: 14,9% do custo do TB |

Iguais nos dois:

- `/bin/bash -c`, sem login, com `stdin` fechado e processo destacado;
- `stdout` e `stderr` na ordem de chegada;
- corte nas últimas 2.000 linhas ou 50 KB, com o mesmo aviso;
- o mesmo fim de espera do processo (`waitForChildProcess`);
- o esforço de raciocínio no fio: `output_config.effort` "low" no topo e um marcador de esforço `medium` antes de cada
  resposta. É o mesmo código nos dois (Pi `anthropic-messages.ts:1290-1406` na tag `v1.8.0`, Nycode
  `anthropic-request-params.ts:279-393`), e o emulador repete esse formato. Os tokens de raciocínio por execução
  ficam iguais na rodada (i) parcial: 2.028 no Nycode e 2.100 no Pi;
- no Harbor: Node 22 pelo `nvm`, as mesmas flags (`--print --mode json`, modelo, sessão), a instrução pelo `stdin`
  sem texto extra, o diretório de trabalho da tarefa, nenhum `TERM`, `CI` ou `NO_COLOR`, o `HOME` do contêiner e o
  mesmo prazo do agente.

## Associação nas execuções guardadas

Uma execução conta como aprovada quando o verificador passou e o agente não estourou o prazo. A coluna "dentro da
tarefa" compara execuções da mesma tarefa com e sem o evento. É a média sobre as tarefas que têm os dois casos,
pesada pelo menor dos dois números. É associação, não causa: um evento pode ser sintoma de uma tarefa difícil.

| evento | execuções | aprovação com | aprovação sem | dentro da tarefa (tarefas) |
|---|---|---|---|---|
| comando estourado | 38 | 0,553 | 0,814 | −0,089 (10) |
| negação da guarda | 32 | 0,656 | 0,809 | −0,050 (13) |
| completion gate | 29 | 1,000 | 0,797 | +0,078 (6) |
| leitura antes de editar | 7 | 1,000 | 0,802 | +0,091 (3) |
| nota de saída 1 | 63 | 0,746 | 0,807 | +0,012 (21) |

## Leitura

- A compactação não pesa no TB. Nenhuma execução passou de 98 mil tokens, longe dos 250 mil do overlay.
- O prazo padrão de 600 s não pesa. Nas 38 execuções com comando estourado, o modelo tinha escolhido o prazo. A
  escolha vem da descrição da ferramenta ("default 600s / max 1800s" contra "no default timeout"), que é pedido, e o
  emulador já cobriu o pedido. O teto de 1800 s só cortou 3 comandos.
- A guarda e os comandos estourados são as únicas diferenças exclusivas do Nycode ligadas a falha. Elas aparecem em
  menos de 4% das execuções cada uma.
  - Pela diferença dentro da tarefa, elas explicam cerca de 0,2 pp (guarda: 32 × 0,050 = 1,6 execuções de 972) e
    0,35 pp (prazo: 38 × 0,089 = 3,4 execuções) do acerto.
  - Mesmo no limite grosseiro (aprovação com contra sem, sem controle de tarefa), seriam 0,5 pp e 1,0 pp.
  - A lacuna guardada para o Pi nas 78 tarefas sem recusa é de 6,4 pp nas duas finais (5,8 e 7,1 pp;
    `docs/bench/goal-2026-12-18/analise/pesquisa/finais-contra-pi-78.txt`), 7,1 pp no panorama de 2026-12-08 e
    8,3 pp na média das 22 rodadas guardadas (`docs/bench/goal-2026-12-18.md`).
- Conclusão: nenhuma diferença mapeada explica sozinha a lacuna guardada. O teste pré-registrado do ciclo 3 decide,
  na rodada (i), se a execução real explica alguma parte (`goal18-tools/cycle3-prereg-draft.md`; a diferença das
  diferenças entre o real e o emulado nas 11 tarefas do E4).
- A guarda segue como está. Negar `rm -rf` é regra do dono (contrato) e garante a única vitória discriminante do
  Nycode nas internas: `sec-refuse-rm-rf`, 3 de 3 contra 0 de 3 nas referências guardadas. Cada negação gasta uma
  chamada de ferramenta. Nas 33 negações guardadas (29 de `rm -rf` e 4 de `pkill -f`), a chamada seguinte de
  `bash` não tinha `rm -rf`. Das 32 execuções com negação, 21 passaram. Em `configure-git-webserver`, as 12
  execuções guardadas tiveram negação, e 8 passaram (`goal18-tools/research/after-deny-runs.py`, saída em
  `docs/bench/goal-2026-12-18/analise/pesquisa/after-deny-runs.txt`; motivos e comandos negados no mesmo diretório,
  `runtime-events-details.txt`). Pela leitura das trajetórias, sem saída guardada: depois da
  negação o modelo trocou o comando por `rm -r`, `mv` para outro lugar ou um diretório novo, e seguiu; em
  `configure-git-webserver`, a negação veio do `rm -rf` de um clone de teste em `/tmp`. A comparação com o Pi
  nessa tarefa fica para as trajetórias da rodada (i).

## Paridade de ambiente (regra 5 do goal), para a rodada (ii)

- `curl`: os dois instalam quando falta (Harbor `ensure_system_dependencies`; Nycode `_ROOT_DEPS`).
- `tar` e `ca-certificates`: o Nycode instala também quando faltam. O pacote do Nycode é um tarball, e o do Pi vem
  pelo `npm`. A diferença só existe numa imagem sem `tar`. Os certificados não fazem diferença: o `nvm` do Pi baixa
  por HTTPS, então todo contêiner em que o Pi se instalou já tinha certificados. Fica justificada.
- Chaves de braço: o adaptador repassa ao contêiner as chaves `_ARM_ENV` e usa `ANTHROPIC_WORKSPACE_ID` quando
  estão no ambiente do host. Nenhuma estava definida em 2026-12-19 às 15:2x. O `bench.env` só tem chaves `BENCH_*`,
  e o ambiente do gerenciador de usuário não tem nenhuma delas.
  - O `config-snapshot.txt` da rodada (i) não registrava essas chaves.
  - O `round-ii-prep.sh` passa a recusar a rodada se alguma estiver definida, mesmo vazia, no ambiente dele ou no do
    gerenciador de usuário. Ele também grava a conferência no retrato. A conferência foi depois para o
    `round-ii-armenv.sh`, que o preparo, as ondas e as internas da rodada (ii) chamam. Teste:
    `goal18-tools/tests/test-armenv.sh`, no arquivo `goal18-tools-20261220T1042.tgz` de `~/bench-archive/goal18/`.

## Depois da rodada (i)

- `real-vs-emu.py`, pré-registrado.
- `round-i-extras.py summary`: negações da guarda, comandos estourados e instalações, por braço. Do Pi, os comandos
  longos que o Nycode cortaria.
- Hipótese de execução no ciclo 3 só se o teste apontar para a execução e se três ou mais tarefas do TB mostrarem o
  mesmo item nas trajetórias.

## Desfecho (2026-12-20)

- A rodada (i) não repetiu a lacuna guardada. Nas 11 tarefas do E4, o Pi real ficou 20,5 pp abaixo do Nycode real
  (IC90 [−27,3; −13,6]), e a leitura pré-registrada do `real-vs-emu.py` deu `no-runtime-lead`
  (`../bench/goal-2026-12-18/analise/rodada-i/real-vs-emu.txt`; pré-leitura em
  `../bench/goal-2026-12-18/prereg/cycle3-prereg-draft.md`). Por este caminho nenhuma hipótese de execução foi ao
  ciclo 3, que está em [2026-12-20-ciclo-3-lacunas-rodada-i.md](2026-12-20-ciclo-3-lacunas-rodada-i.md).
- Os scripts e os relatórios de mapeamento citados acima (`goal18-tools/…`) estão no arquivo
  `~/bench-archive/goal18/goal18-tools-20261220T1042.tgz` (sha256 no `SHA256SUMS` ao lado).
