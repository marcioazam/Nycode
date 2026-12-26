# 0008: bash que estoura o tempo segue em segundo plano (O4)

Estado: ligado por padrão desde a ADR-0044 (`tools.bash.backgroundOnTimeout`, env `NYCODE_BASH_TIMEOUT_BG`), com piso
de 120 s. Numa sessão com UI o comando vai para o registro de runs. O trap descrito abaixo serve a quem chama o bash sem
contexto e, desde a ADR-0069, ao `-p` de topo quando o próprio modelo limitou o comando com `timeout N` acima de 120 s
(spec 0002, item 18). Fora disso, `-p` e subagentes param no timeout. A medição contra o T1 não se aplica a esse caminho
(ver a última seção).

## Problema medido

O pi mata a árvore do processo no timeout e lança erro; o trabalho do comando se perde e o modelo costuma reexecutar o
mesmo comando. No Terminal-Bench houve 18 timeouts de bash em 8 tentativas. Kimi Code
(`bash_auto_background_on_timeout`), OpenCode 2.3, ZCode (`auto_on_timeout`) e Hermes convergem em deixar o comando
vivo e devolver um identificador.

## Comportamento

Com `PI_BASH_TIMEOUT_BG=1`, o hook `tool_call` de `extensions/bash-timeout` (harness Nycode; no Nycode absorvido em `packages/coding-agent/src/core/tools/shell/bash.ts`, K8, F7) reescreve o comando do `bash`
(sem tocar no pi):

1. T = `decide(timeout)` (padrão 600 s, teto 1800 s, como no T1); `timeout` do pi passa a T + 60 s, folga para o pi
   não matar antes.
2. `wrapForBackground(command, T, id)` devolve um script POSIX sh: o comando roda em segundo plano com a saída (stdout
   e stderr) em `${TMPDIR:-/tmp}/pi-bg/<id>.log`; um vigia manda `USR1` ao shell após T s se o comando ainda vive.
3. Fim normal: o shell imprime o log inteiro e sai com o exit code original.
4. Estouro: o trap imprime os últimos 4000 bytes do log e `[bash-timeout] Still running after T s: left running in
   the background (pid P, log L). Do not start another copy. ...`, e sai com 0; o comando continua vivo.
   A mensagem sugere esperar com `while kill -0 P 2>/dev/null; do sleep 2; done`, que volta assim que o job
   acaba: no TB o harness Nycode pedia 173 s de `sleep` fixo por sessão contra 41,5 s do Claude Code (mesmas tarefas).
5. Não embrulha comando vazio, terminado em `&` nem iniciado pela palavra `sleep`.

Sem a env o comportamento é o de antes, byte a byte; `TIMEOUT_HINT` segue valendo nesse caminho.

## Limites conhecidos

- Sem streaming: a saída só aparece ao fim (ou no estouro); durante a espera o modelo não vê progresso.
- Processos em segundo plano contam no limite total da tarefa e não são mortos pelo pi; ficam órfãos até acabarem.
- O pid é o do grupo `{ ... }` em segundo plano; matá-lo não mata netos (ex.: um `sleep` filho), e o `timeout` põe o
  filho dele noutro grupo de processos. Por isso a mensagem termina com `To stop it: kill P …`, com todos os processos
  da árvore naquela hora (`pgrep`, ou `/proc` numa imagem sem ele). O que o programa abrir depois não está na lista.
  Ninguém espera pelo comando que ficou: ele grava o próprio código de saída em `<log>.rc`, e a mensagem diz onde. Um
  shell põe o SIGINT como ignorado no que roda em segundo plano; o comando o repõe, para `timeout -s INT` valer como em
  primeiro plano (no `bash`; o `dash` não deixa).
- Log em `/tmp` sem rotação nem limpeza; o `id` vem do `toolCallId` sanitizado.
- Comando que lê stdin recebe `/dev/null` (já era assim no pi).
- Testado com `sh`, `dash` e `bash`; outro shell não foi testado.

## Predição falsificável

Com a env ligada, as reexecuções do mesmo comando após timeout e as tentativas mortas com trabalho perdido caem; o
acerto fica ≥ o do T1 nas tarefas com timeout e o custo ≤ 1,05× o do T1, medido contra o T1 no mesmo lote. Se algum
critério falhar, a opção continua desligada.

## ADR-0044 (2026-12-09)

- Numa sessão com UI e com a extensão `run`, um timeout de 120 s ou mais entrega o processo vivo ao registro de
  runs (`onTimeoutAdopt`). O modelo recebe o id e o log e é avisado quando o comando termina, sem `while kill -0`.
- Abaixo de 120 s o timeout é sonda e o comando para. 49 dos 80 timeouts do censo eram assim.
- Chamada feita por um script (`parentToolCallId`) nunca é adotada: o script leria a adoção como comando terminado
  com código 0.
- Numa sessão o trap do shell não é usado: sem a extensão `run`, o comando para no timeout. O trap só vale quando
  não há contexto, como num teste ou num embed.
- Se a adoção falhar (registro no limite de 8 runs vivos), o comando para como um timeout comum e a mensagem diz o
  motivo, sem dica de tentar em segundo plano: a mesma causa recusaria a nova tentativa. Antes o erro escapava do
  timer.
- A predição acima media o trap no Terminal-Bench (`-p`), mas em `-p` nada muda. A predição da ADR-0044 é medida pelo
  censo das sessões gravadas: o script está em `docs/audits/cursor-agent-architecture-2026-12-09/README.md`.

## Testes

`extensions/bash-timeout/index.test.ts` (harness Nycode; no Nycode, teste ao lado do `bash.ts`, definido em F7): saída e exit code (0 e 3), heredoc e aspas, estouro (retorno em cerca de T s,
pid e log na mensagem, processo vivo e terminando depois), stderr, env desligada, hook (T + 60, `&`, `sleep`), nos
shells `sh`, `dash` e `bash` quando existem.

Hoje em `packages/coding-agent/test/`:

- `core/tools/shell/bash-timeout.test.ts`: trap, piso de 120 s e matriz de adoção por sessão.
- `core/tools/shell/bash-exit-and-graceful.test.ts`: adoção real, sonda e limite de runs.
- `suite/tools/bash-timeout-hint.test.ts`: dica por modo.
- `extensions/bash-main-guard/index.test.ts`: promoção e recusas do guarda.
