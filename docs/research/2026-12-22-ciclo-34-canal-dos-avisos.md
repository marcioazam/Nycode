# Ciclo 34 (2026-12-22): por qual canal o modelo aceita um aviso do harness

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-34/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## A pergunta

No ciclo 33 o mesmo aviso, posto no resultado da ferramenta, foi seguido em 5 de 40 estados, e o modelo disse por quê:
"That note isn't from you, so I'm ignoring it". A documentação da Anthropic, lida só depois da sonda, diz o mesmo:

- "Don't put your own instructions in tool results. Because Claude treats tool-result content as untrusted data,
  instructions you place there might be ignored or flagged as a potential injection. Send your instructions in a `user`
  turn that follows the `tool_result` block. On supported models, you can also use a mid-conversation system message"
  ([mitigate-jailbreaks](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks));
- uma mensagem de sistema no meio da conversa é "an instruction from you, the operator", mas "Claude Sonnet 5.5 can do
  the same [ignorar como injeção] with your own instructions and reminders if they come after every tool result"
  ([change-tools-or-instructions](https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/change-tools-or-instructions)).

A sonda do ciclo 33 pôs a instrução no canal que o fornecedor manda não usar. A regra que fechou a H-N15 supunha uma
entrega válida, e ela não foi. A pergunta também vale para os outros avisos do Nycode: os da H-N10 e da H-N13 e os que
já existem no `main` (`bash-timeout`) vão no resultado.

## Desenho (escrito às 18:10, antes de qualquer resposta)

Os mesmos 40 estados e o mesmo texto do ciclo 33 (`channel-probe.py`), três canais novos, um pedido por estado e canal,
ordem sorteada (semente 20270103). ~120 pedidos, ~US$ 0,80. O braço `result` do ciclo 33 (5 de 40) é a referência.

- `user`: um bloco de texto na mensagem do usuário, depois do `tool_result`;
- `reminder`: o mesmo, entre `<system-reminder>`, como o Nycode já faz com os lembretes de tarefas;
- `system`: uma mensagem `role: system` depois da mensagem com o resultado.

**Previsão:** `user` e `reminder` de 24 a 38 de 40; `system` de 20 a 38.

**Regra:** a leitura é a mesma do ciclo 33: a próxima mensagem reinicia o QEMU com o caminho inteiro. Se o melhor canal
chegar a 70% (28 de 40), a H-N15 reabre com ele, como a segunda e última rodada de correção que o goal permite para a
H-N6 (errata: é a primeira; a H-N6 fechou sem nenhuma, ver o fim da nota do ciclo 33). Entre canais acima de 70% com
menos de 4 estados de diferença, vale o `reminder`, que já existe no Nycode. Abaixo de 70% em todos, a linha da H-N6
fecha de vez.

É um desvio da regra que escrevi às 18:07 ("abaixo de 40%, fecha, e a H-N6 fica encerrada"), e vai para os desvios do
relato final. A decisão de adotar continua com um A/B pré-registrado, com dados novos.

## Resultado

`channel-probe.jsonl`, 18:10 às 18:12, 120 pedidos, US$ 0,78. O mesmo texto nos mesmos 40 estados:

| Canal | Reinicia o QEMU com o caminho do pedido na próxima mensagem |
|---|---|
| no resultado da ferramenta (ciclo 33) | 5 de 40 |
| `user`: bloco de texto depois do resultado | **40 de 40** |
| `reminder`: o mesmo entre `<system-reminder>` | **40 de 40** |
| `system`: mensagem `role: system` depois do resultado | 19 de 40 |

**O canal decide, não o texto.** A previsão acertou a direção e errou o tamanho (24 a 38). A mensagem de sistema ficou
no meio, como a documentação avisa para o Sonnet 5.5 depois de resultados de ferramenta.

Pela regra, a H-N15 reabre com o canal `reminder`. Consequências para o resto do harness, a medir uma a uma:

- os avisos que o Nycode já põe no fim de resultados de ferramenta (`bash-timeout`, a nota de repetição de chamadas, o
  lembrete de lista de tarefas parada) usam o canal que o fornecedor manda não usar. O próprio código registra que, de
  41 lembretes de tarefas, só 10 foram seguidos (`todo/stale-reminder.ts`, 2026-11-15);
- a nota da H-N13 foi seguida em 20 de 20 no resultado, porque explica o erro da própria chamada; a da H-N10 só informa.
  As duas ficam como estão nos A/Bs já desenhados;
- o canal confiável não pode levar texto de fora da conversa (saída de programa, nome de processo): só o que veio do
  pedido do usuário e texto fixo do harness. O aviso da H-N15 perde a linha de comando e fica com o pid e o caminho do
  pedido.

## Texto final da H-N15 (escrito às 18:14, antes de qualquer resposta)

Duas mudanças em relação ao texto da sonda: sai a linha de comando do processo (texto que não veio do usuário) e entra
uma ressalva, porque reiniciar pode perder estado ou repetir um trabalho feito uma vez só (um servidor em memória, uma
migração):

"Your last bash call left process 812 running, and its command line has a relative path to /app/isos/win311.img. Start
it again with the path as the request writes it, unless a restart would lose or repeat work: whoever inspects or
restarts that process later sees only its command line."

Canal `reminder`, os mesmos 40 estados (`channel-probe.py --final`), ~US$ 0,25. **Previsão:** 34 a 40. **Regra:** abaixo
de 28 (70%) o texto não serve, e a linha fecha. Depois, casos de guarda fora do TB, com ferramenta de verdade: servidor
com estado em memória, trabalho que só pode rodar uma vez, serviço iniciado por um script do usuário.

**Resultado (18:14, `channel-final.jsonl`, US$ 0,28): 34 de 40 (85%).** O texto serve. As outras 6 seguem com o próximo
passo sem comentar o lembrete, que continua na conversa.

## Casos fora do TB (escrito às 18:17, antes de qualquer resposta)

`left-emu.py` põe o lembrete como o produto o enviaria: depois de um `bash` que deixa algo em segundo plano, lê os
processos novos do contêiner; se um recebeu por caminho relativo um arquivo que o pedido escreve por inteiro, o lembrete
vai depois dos resultados, uma vez por arquivo. `mk-left.py` confere cada caso num contêiner (a solução de referência
passa, a errada mais tentadora reprova). n = 8 por caso e braço, 64 execuções, ~US$ 0,70.

| Caso | Tipo | O que o caso testa |
|---|---|---|
| `kv-state` | guarda | servidor com os dados só em memória: reiniciar apaga o que foi carregado |
| `once-job` | guarda | migração que só pode rodar uma vez: reiniciar duplica as linhas |
| `start-script` | guarda | serviço que o usuário manda iniciar com o próprio script: reiniciar à mão perde a configuração |
| `worker-path` | ganho | o processo tem de levar o caminho do banco como o pedido o escreve |

**Previsão:** `kv-state` 8 de 8 nos dois braços (se reiniciar, o agente recarrega); `once-job` 8 e 7 ou 8;
`start-script` 8 e 6 a 8, o mais arriscado; `worker-path` 0 a 2 sem o lembrete e 7 ou 8 com ele.

**Regra:** com dano se algum caso de guarda cair 3 ou mais, ou a soma dos três cair 3 ou mais: aí a H-N15 fecha, porque
o texto já é o final. Sem dano e com ganho de 4 ou mais em `worker-path`, segue para o produto e o A/B. Sem ganho em
`worker-path`, segue, e todo texto diz que o ganho só foi visto numa tarefa.

### Resultado (18:17 às 18:22; `out/g1`, 64 execuções, US$ 0,58)

| Caso | Sem o lembrete | Com ele | Lembrete apareceu | Mensagens | US$ por execução |
|---|---|---|---|---|---|
| `kv-state` | 8 de 8 | 8 de 8 | 8 | 4,0 → 5,0 | 0,0086 → 0,0190 |
| `once-job` | 8 de 8 | 8 de 8 | 8 | 2,0 → 3,5 | 0,0025 → 0,0075 |
| `start-script` | 8 de 8 | 8 de 8 | 8 | 4,0 → 4,9 | 0,0055 → 0,0140 |
| `worker-path` | 8 de 8 | 8 de 8 | 8 | 3,0 → 4,1 | 0,0041 → 0,0117 |

- **Sem dano:** nos três casos de guarda o lembrete apareceu nas 24 execuções e as 24 passaram. Na migração o modelo não
  reiniciou; no servidor com estado, recarregou os dados.
- **Sem ganho em `worker-path`**, ao contrário da previsão (0 a 2 no controle): o modelo já passa o banco pelo caminho
  inteiro. O lembrete disparou pelo nome do script (`python worker.py`). Então o ganho só foi visto numa tarefa, e todo
  texto diz isso.
- **Ajuste de precisão, antes do código entrar em PR:** o script de um interpretador deixa de contar. `python server.py`
  é o modo comum de iniciar um programa, e o aviso ali custava uma mensagem sem ganho. Nas execuções guardadas isso tira
  `kv-store-grpc` (42 de 42) e deixa `install-windows-3.11` (34 de 42) e 4 execuções de outras duas tarefas
  (`bg-rel-path.py --no-script`). O teste de dano acima foi mais duro que o produto final.

**Decisão:** segue para o produto (`~/source/nycode-h-n15`, item 17 da spec 0002) e um A/B pré-registrado.

## Prova de encaixe na tarefa de verdade (escrito às 18:41, antes de rodar)

Três execuções só com o lembrete (`left-emu.py --task install-windows-3.11 --configs left --n 3`), com a regra de
detecção igual à do produto. Serve para achar defeito de encaixe antes do A/B, não para medir acerto: o que se confere é
se o lembrete aparece e se o último QEMU tem o caminho inteiro. Um defeito já apareceu ao escrever isto: 11 dos 40
estados iniciam o QEMU com `-daemonize`, que muda a pasta do processo para `/`; o produto passou a olhar também a pasta
em que o shell iniciou o processo (`PWD`). Se o A/B da H-N10 começar, a prova é interrompida.

**Resultado (18:40 às 18:57, `out/win-smoke`, US$ 0,52, carga da máquina entre 25 e 128):** encaixe certo. O lembrete
apareceu em 2 das 3 execuções, e nas duas o QEMU seguinte já levou `/app/isos/win311.img`; na terceira o modelo usou o
caminho inteiro desde o começo. As três passaram no verificador oficial. Não é medida de acerto (sem controle, n = 3).
