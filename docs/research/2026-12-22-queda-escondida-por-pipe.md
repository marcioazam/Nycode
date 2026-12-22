# A queda escondida por um pipe (2026-12-22)

Hipótese H-N10 do goal de 2026-12-17/18, ciclo 26 ([goal-2026-12-18.md](../bench/goal-2026-12-18.md)). A análise só leu
execuções guardadas; o protótipo rodou em Bash local e em contêineres, sem chamada ao modelo. Nenhum acerto novo foi
medido antes do pré-registro do A/B.

## Problema

Num pipeline o status é o do último comando, e o Bash só anuncia a morte por sinal do último. Exemplo real, de uma
execução guardada (sem a parte que compila): o programa imprime o resultado e morre por SIGSEGV ao sair.

```console
$ ./release | tail -5; echo $?
Actual π: 3.141593
Error: 0.000835
Accuracy: 99.97%

=== Computation completed successfully ===
0
```

O programa caiu, o `tail` saiu com 0 e nada na saída diz isso. Quem lê só esse texto conclui que o programa funciona. O
hábito de cortar a saída com `| tail` é do modelo, nos três harnesses medidos, e o status que falta está ao alcance do
harness, no `PIPESTATUS` do próprio Bash.

## Perguntas

1. Quantas execuções guardadas têm uma queda escondida por um pipe, e o que muda quando o modelo a vê depois?
2. Que aviso resolve sem mudar o status nem a saída dos comandos que funcionam, e quanto custa?
3. Alguém já faz isso? O que deu errado?
4. O upstream já tem algo parecido?

## Evidência interna (sem gasto)

`custom-memory-heap-crash` (Terminal-Bench 2.1): o programa morre por SIGSEGV depois de imprimir tudo. As 46 execuções
guardadas do Nycode rodaram, na primeira vez, `./release | tail -5` ou `| tail -3`.

| O modelo viu a queda em algum comando depois? | Execuções | Passam |
|---|---|---|
| sim | 20 | 20 |
| não | 26 | 1 |

- O que separa as duas linhas é o comando seguinte: `./release >/dev/null; echo $?` mostra 139 e `./release 2>&1 |
  tail -15` esconde de novo. As 26 que não viram terminam dizendo que não reproduziram a falha; a que passou adivinhou a
  correção. O valgrind da imagem também não mostra a queda.
- A tabela mostra associação, não causa: quem insiste em testar pode ser também quem conserta. O mecanismo é direto (a
  informação que falta é a que a nota dá), mas só o A/B mede o efeito.
- O Claude Code e o Pi têm o mesmo hábito. Na rodada (i) passaram 3 de 4 e 2 de 4; o Nycode, 3 de 4.
- Fora dessa tarefa o caso é raro. Em 3.578 execuções do TB 2.1, com 25.348 chamadas de `bash` (54% com pipe), contei as
  que viram um programa morrer por sinal numa chamada e o puseram antes de um pipe em outra cuja saída não mostra a
  queda. É um limite superior, que não enxerga quem nunca viu a queda. São 24: 19 nessa tarefa, 3 em `write-compressor`,
  1 em `vulnerable-secret` e 1 em `gpt2-codegolf`. As 5 das outras três tarefas passaram.
- O 124 do `timeout` escondido por um pipe aparece em 47 execuções, sem diferença clara no acerto
  (`make-mips-interpreter`, com 30 delas: 0,87 com e 0,92 sem).
- Suítes internas, rodada (i): 454 chamadas de `bash`, 299 com pipe, nenhuma morte por sinal.
- A causa já estava em duas notas de 2026-12-09 ([sem background](2026-12-09-bash-sem-background.md), [teste de
  regressão](2026-12-09-teste-de-regressao.md)), com 2 execuções de dados. O `pipefail` tinha sido recusado no ADR-0016,
  e o aviso que não muda o status ficou como "hipótese se o padrão reaparecer".

## Protótipo

O comando com um `|` recebe na primeira linha `eval "$NYCODE_BASH_PRELUDE";`. O corpo, numa variável de ambiente que o
próprio corpo apaga, põe duas armadilhas: `DEBUG`, que o Bash roda antes de cada comando, e `EXIT`. As duas leem o
`PIPESTATUS` do pipeline que acabou e escrevem uma linha no stderr se um comando que não é o último morreu por um sinal
de falha. O Bash devolve o `$?` depois da armadilha, e desde a versão 4.2 também o `PIPESTATUS`; numa versão
mais antiga o prelúdio põe só a `EXIT`, para não mudar o que o comando lê.

| Desenho | Execuções da tarefa que recebem a nota (de 46) |
|---|---|
| só `EXIT` | 8 |
| `EXIT` e `DEBUG` | 46 |

- Alcance medido com os 16 primeiros comandos distintos das 46 execuções, rodados na imagem da tarefa. Só o `EXIT` não
  basta porque quase todos continuam depois do pipeline (`; echo $?`, `; cat user.h`, um depurador).
- 116 comandos, com e sem o prelúdio, nas imagens oficiais do Bash 3.2.57, 4.0.44, 4.1.17, 4.2.53, 4.3.48, 4.4.23,
  5.0.18, 5.1.16, 5.2.37 e 5.3.20 e, da 5.1 em diante, também nas versões 5.1.4, 5.2.15, 5.2.21 e 5.3.9 de
  distribuições. Mesmo status e mesma saída, fora 4 a 6 casos por versão: o `$_` lido antes de qualquer comando ou logo
  depois da nota muda; a nota vai para onde o comando mandar o stderr (`exec 2>&1`); um comando com armadilha `DEBUG`
  própria a rodava uma vez a mais. Os outros dois são de teste: um comando sem pipe e um que pergunta pela variável
  interna. O código entregue não põe o prelúdio em comando sem pipe nem com armadilha `DEBUG`.
- Quedas sem a nota, entre os casos que deviam tê-la: 2 a partir do Bash 4.2 (`eval 'a | b'; x` e um pipeline seguido
  de `( )` ou de uma função) e 35 no 3.2, 4.0 e 4.1, que só têm a armadilha `EXIT`. Nenhuma nota a mais em nenhuma
  versão.
- Tempo de CPU no Bash 5.3.9, mediana de 9 medidas intercaladas (`slow6.py`):

| Caso | Sem | Com |
|---|---|---|
| chamada vazia | 3,9 ms | 3,6 ms (ruído) |
| 100 mil comandos internos seguidos | 100 ms | 135 ms |
| 300 comandos externos | 106 ms | 127 ms |
| 3.000 comandos externos | 1.140 ms | 1.299 ms |
| 1.000 pipelines | 1.271 ms | 1.393 ms |
| 5.000 pipelines | 5.613 ms | 5.932 ms |

  A armadilha `DEBUG` se retira depois de 5.000 comandos; sem isso um laço longo pagaria por todos. O que continua é o
  custo da `EXIT` em cada comando externo, que o Bash roda num processo filho: 0,01 a 0,06 ms por comando em laços de
  1.000 a 12.000 (`slow7.py`).

## Evidência externa

| Afirmação | Fonte | Trecho |
|---|---|---|
| O status do pipeline é o do último comando | [manual do Bash](https://www.gnu.org/software/bash/manual/html_node/Pipelines.html) | "The exit status of a pipeline is the exit status of the last command in the pipeline, unless the pipefail option is enabled" |
| Morte por sinal N vira 128+N | [manual do Bash](https://www.gnu.org/software/bash/manual/html_node/Exit-Status.html) | "When a command terminates on a fatal signal whose number is N, Bash uses the value 128+N as the exit status" |
| A armadilha `DEBUG` roda antes de cada comando simples | [manual do Bash](https://www.gnu.org/software/bash/manual/html_node/Bourne-Shell-Builtins.html) | "is executed before every simple command" |
| aft: nota só quando há evidência no `PIPESTATUS` | [issue 186](https://github.com/cortexkit/aft/issues/186) | "the warning is evidence-based, not shape-based" |
| aft: a nota só cobre um pipeline sozinho; um usuário mostrou a forma que escapa, a mais comum aqui | [issue 186](https://github.com/cortexkit/aft/issues/186) | "echo header; cmd \| filter; echo footer" |
| deepagents: por que não o `pipefail` | [issue 5955](https://github.com/langchain-ai/deepagents/issues/5955) | "fixes the reported case and breaks a more common one" |
| Claude Code: o hábito de cortar a saída dos testes | [issue 104504](https://github.com/anthropics/claude-code/issues/104504) | "1,514 of 2,084 test runs (73%) were piped through" |
| agent-trace: o mesmo em outro projeto | [issue 790](https://github.com/Siddhant-K-code/agent-trace/issues/790) | "216 of 220 full-suite runs were piped into" |
| Codex: a receita oficial guarda o status à mão | [livro de receitas](https://developers.openai.com/cookbook/examples/codex/secure_quality_gitlab) | "CODEX_RC=${PIPESTATUS[0]}" |

Os trechos foram conferidos por script nas páginas (`goal18-tools/research/cycle26/quotes.json` e `quotes2.json`).

## Upstream

Nada parecido no upstream até `44c44ee218` (2026-12-21) nem na história do Nycode. `git grep` em `packages/` só acha
`pipefail` em dois scripts de build, e o único `PIPESTATUS` é o de um script de `apps/`; `git log -S` pelos dois nomes
no código do agente sai vazio.

## Conclusão

- Desenho escolhido: `EXIT` e `DEBUG`, uma linha no stderr, sem mudar o status, só no `bash` com um `|`, só para sinais
  de falha: SIGILL, SIGTRAP, SIGABRT, SIGBUS, SIGFPE, SIGKILL, SIGUSR1 (que no macOS é o SIGBUS), SIGSEGV, SIGXCPU,
  SIGXFSZ e SIGSYS (status 132 a 139, 152, 153 e 159). Nenhum token no pedido e nenhum turno a mais.
  `NYCODE_BASH_PIPE_CRASH=0` desliga e serve de braço de controle.
- Rejeitados: `pipefail` (muda o status de `| head`), só o `EXIT` (8 de 46), uma frase no prompt (tokens em toda sessão;
  a H-N6 mostrou que uma frase muda pouco um hábito), avisar de qualquer status diferente de 0 (ruído em `grep` e
  `head`, sem efeito medido).
- O efeito no acerto tem de ser medido: A/B pré-registrado (`docs/bench/goal-2026-12-18/prereg/hn10-ab-prereg.md`).

## Lacunas

- A tarefa-alvo foi escolhida depois de ver os dados guardados: a previsão vale como priori, não como medida. É uma
  tarefa em 81.
- Pipelines dentro de funções, `( )`, `$( )`, `eval` e comandos em segundo plano ficam sem nota, e também a ferramenta
  `run`, os comandos no sandbox de `sandbox.enabled`, os que usam `set -x`, `set -v` ou armadilha `DEBUG` própria, o
  Windows nativo e outros shells.
- No Bash anterior ao 4.2 só o último pipeline da chamada é lido. Isso inclui o `/bin/bash` 3.2 do macOS, testado aqui
  pela imagem oficial 3.2.57 em Linux, não num Mac.

## Consultas

- Perplexity (1 pergunta: harnesses que avisam do status escondido por um pipe) e Parallel (2 consultas independentes:
  agentes e `PIPESTATUS`; armadilha `DEBUG` e `PIPESTATUS` no Bash); as respostas estão em
  `goal18-tools/research/cycle26/sources/`.
- Upstream: `git fetch upstream`; `git grep` e `git log -S` pelos nomes acima.
