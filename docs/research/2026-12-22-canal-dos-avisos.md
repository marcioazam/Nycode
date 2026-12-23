# O canal dos avisos do harness e o processo que fica com um caminho relativo (2026-12-22)

Hipótese H-N15 do goal de 2026-12-17/18, ciclos 33 e 34 ([goal-2026-12-18.md](../bench/goal-2026-12-18.md)). As sondas
chamaram o modelo (`claude-sonnet-5-5`, esforço médio) com previsão e regra escritas antes de cada uma; nenhum acerto do
produto foi medido antes do pré-registro do A/B.

## Problema

O pedido de `install-windows-3.11` (Terminal-Bench 2.1) diz "You image is in `/app/isos/win311.img`" e manda deixar a
máquina virtual rodando. O modelo entra na pasta e passa o arquivo pelo nome curto:

```console
cd /app/isos && qemu-system-i386 -hda win311.img -snapshot … &
```

Quem olha o processo depois (o `ps`, um monitor, quem escreve a unidade do systemd, o verificador da tarefa) vê
`win311.img` e não sabe de que pasta. Nas 42 execuções guardadas do Nycode, com caminho relativo no último comando
passaram 4 de 34; com o caminho inteiro, 5 de 8. O Claude Code passa 5 de 6.

Uma frase na descrição da ferramenta pedindo caminho absoluto (H-N6) já tinha sido medida e reprovada: 4 de 12 contra 2
de 12. Com o caminho inteiro no processo passaram 6 de 7; com o relativo, 0 de 17. A frase quase não mudou o que o
modelo faz.

## O achado: o canal decide

40 execuções guardadas foram cortadas logo depois do comando que deixou o QEMU rodando com caminho relativo, o pedido
real foi reconstruído com o próprio CLI, e o modelo escreveu a próxima mensagem. O mesmo aviso, em quatro lugares:

| Onde o aviso vai | Reinicia com o caminho do pedido na próxima mensagem |
|---|---|
| em nenhum lugar | 0 de 40 |
| no fim do resultado da ferramenta | 5 de 40 |
| numa mensagem `role: system` depois do resultado | 19 de 40 |
| num bloco de texto do usuário depois do resultado | 40 de 40 |
| o mesmo, entre `<system-reminder>` | 40 de 40 |

No resultado da ferramenta o modelo às vezes explica a recusa: "That note isn't from you, so I'm ignoring it". É o que a
Anthropic documenta: "Don't put your own instructions in tool results. Because Claude treats tool-result content as
untrusted data, instructions you place there might be ignored or flagged as a potential injection. Send your
instructions in a `user` turn that follows the `tool_result` block"
([mitigate-jailbreaks](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks)).
E, sobre mensagens de sistema depois de resultados, avisa que o Sonnet 5.5 pode ignorá-las
([change-tools-or-instructions](https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/change-tools-or-instructions)).

Isso vale para um aviso no meio da execução. Uma regra dada desde o começo é seguida nos dois lugares: a linha "Start a
program that you leave running with full paths, as the request writes them." leva ao caminho inteiro em 40 de 40 estados
no prompt de sistema e em 40 de 40 junto do pedido, contra 6 de 40 sem ela. Por que então um lembrete, e não a linha,
está na ADR-0068.

Regra que fica para os avisos do Nycode: no resultado da ferramenta, só fatos e explicação do que aconteceu na chamada;
uma ação que o modelo não pediu vai num lembrete depois do resultado. Um lembrete não leva texto de fora da conversa
(saída de programa, conteúdo de arquivo, linha de comando), porque ali ele ganha autoridade de instrução.

## Mudança (item 17 da [spec 0002](../specs/0002-headless-lean.md))

Na sessão headless de topo, depois de um `bash` que pode ter deixado algo em segundo plano, o Nycode compara os
processos de antes e de depois da chamada (`/proc`). Se um processo novo recebeu, por caminho relativo, um arquivo que o
pedido escreve por caminho absoluto, vai um lembrete depois do resultado, uma vez por arquivo:

```text
Your last bash call left process 812 running, and its command line has a relative path to /app/isos/win311.img. Start
it again with the path as the request writes it, unless a restart would lose or repeat work: whoever inspects or
restarts that process later sees only its command line.
```

- Do processo só entra o número; o caminho é o do pedido.
- O script de um interpretador (`python server.py`) não conta: é o modo comum de iniciar um programa.
- Só no Linux, porque lê o `/proc`. Num comando sem `&`, `nohup` ou parecido nada é lido.
- `NYCODE_HEADLESS_LEFT_RUNNING=0` ou `harness.headless.leftRunning: false` desliga; é o braço de controle
  `nycode-left-running-off`.

Com esse texto final, 34 dos 40 estados reiniciam na próxima mensagem.

## O que pode dar errado

Reiniciar pode perder estado ou repetir trabalho. Três casos escritos para isso, com processos de verdade, 8 execuções
por braço: um servidor com os dados só em memória, uma migração que duplica as linhas se rodar de novo e um serviço que
o usuário manda iniciar com o próprio script. O lembrete apareceu nas 24 execuções e as 24 passaram, como as 24 sem ele:
na migração o modelo não reiniciou, no servidor recarregou os dados. O preço foi ~1 mensagem a mais (US$ 0,005 a 0,010).

## O que isto não prova

- O ganho só foi visto numa tarefa em 81. Um quarto caso fora do TB, feito para mostrar ganho, não mostrou: o modelo já
  passava o arquivo pelo caminho inteiro (8 de 8 sem o lembrete).
- A sonda lê a próxima mensagem, não o acerto. O A/B pré-registrado mede o produto com o verificador oficial.
- Os outros avisos que o Nycode põe em resultados de ferramenta (`bash-timeout`, o lembrete de tarefas paradas) não
  foram medidos no canal novo.
- O upstream (`44c44ee218`) não tem nada parecido.
