# Ciclo 33 (2026-12-22): o processo que fica rodando com um caminho relativo

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-33/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## De onde vem

`install-windows-3.11` é a segunda maior lacuna para o Claude Code: 1 de 4 contra 4 de 4 na rodada (i), 9 de 42 em todas
as execuções guardadas do Nycode, 5 de 6 no CC. O pedido dá o caminho da imagem (`/app/isos/win311.img`) e manda deixar
a máquina virtual rodando; o verificador lê a linha de comando do processo e procura esse caminho.

A H-N6 (uma frase para usar caminho absoluto) foi reprovada em 2026-12-22 com 4 de 12 contra 2 de 12. Os números do A/B
contam mais do que a decisão: com caminho absoluto no processo passaram 6 de 7; com relativo, 0 de 17. "O mecanismo
existe, mas a frase muda pouco o comportamento." O ciclo 31 mostrou o mesmo contraste (regra no prompt 0 de 10, aviso no
resultado 10 de 10). Esta é a segunda rodada de correção da H-N6, a última permitida, com o texto no resultado da
ferramenta em vez da descrição dela. Nome: H-N15.

## Alcance (`bg-rel-path.py`, 3.578 execuções guardadas do Nycode no TB; estimado pelo texto do comando)

Execuções em que o último comando desse tipo deixa rodando um processo que recebeu, por caminho relativo, um arquivo que
o pedido nomeia por caminho absoluto: 84, em 5 tarefas.

| Tarefa | Relativo: acertos | Absoluto: acertos |
|---|---|---|
| `kv-store-grpc` | 42 de 42 | 0 de 0 |
| `install-windows-3.11` | 4 de 34 | 5 de 8 |
| `rstan-to-pystan` | 2 de 4 | 0 de 0 |
| `adaptive-rejection-sampler` | 3 de 3 | 0 de 0 |
| `cobol-modernization` | 1 de 1 | 0 de 0 |

Fora dessas, o aviso não aparece e não custa nada. Em `kv-store-grpc` ele apareceria sempre, sem ganho possível: é lá
que se mede o dano (um reinício a mais, uma mensagem a mais).

## O aviso (`NOTE` em `bg-emu.py`)

Depois de cada `bash`, o harness olha os processos vivos que a chamada deixou. Se um argumento relativo, a partir da
pasta do processo, é um arquivo que o pedido escreve por inteiro, o resultado ganha no fim:

"[Left running by this call: pid 812, `qemu-system-i386 -hda win311.img …`, started in /app/isos. The request writes the
path of `win311.img` as /app/isos/win311.img. Restart the process with that path: whoever inspects or restarts it later
sees only its command line.]"

O motivo vale fora do TB: quem abre o `ps`, escreve a unidade do systemd ou reinicia o serviço não sabe em que pasta ele
começou. O gatilho não olha programa nem tarefa, só o que ficou vivo e o que o pedido escreveu.

## Sonda em estados guardados (escrita às 18:07, antes de qualquer resposta)

Cada execução dessa tarefa leva 18 a 36 min e a máquina está com carga acima de 60. A pergunta que decide é mais barata:
com o aviso, o modelo reinicia o processo com o caminho do pedido? `state-probe.py` corta as execuções guardadas logo
depois da primeira chamada que deixou o QEMU rodando com caminho relativo (40 de 42 execuções têm uma, por volta da 6ª
resposta), reconstrói o pedido real com o próprio CLI e pede a próxima mensagem com e sem o aviso. ~80 pedidos, ~US$
1,50, sem contêiner e sem verificador.

- **Previsão:** sem o aviso, 0 a 3 de 40 reiniciam com o caminho inteiro; com o aviso, 30 a 40.
- **Regra:** segue se, com o aviso, a próxima mensagem reiniciar o QEMU com o caminho inteiro em 70% ou mais dos
  estados. De 40% a 70%, uma segunda redação (só uma). Abaixo de 40%, fecha, e a H-N6 fica encerrada.
- A sonda não mede acerto. Se seguir: casos de guarda fora do TB, código com teste, e um A/B pré-registrado com o
  verificador oficial, com `kv-store-grpc` entre as tarefas medidas.

## Resultado

`state-probe.jsonl`, 18:07 às 18:08, 80 pedidos, US$ 0,56:

| Braço | Reinicia o QEMU na próxima mensagem | Com o caminho inteiro |
|---|---|---|
| sem o aviso | 0 de 40 | 0 |
| com o aviso | 5 de 40 | 5 |

**Fecha, pela regra (12%, abaixo de 40%).** A previsão (30 a 40) estava muito errada. O motivo aparece nas respostas:
"The tool output included a note telling me to restart QEMU with an absolute image path. That note isn't from you, so
I'm ignoring it"; "You didn't ask for that, so I'm not acting on it". Nas outras o modelo segue o que ia fazer e não
comenta.

O que se aprende:

- ordem de ação dentro de um resultado de ferramenta é tratada como dado, não como instrução. É o comportamento certo
  (o contrato headless do Nycode diz isso com todas as letras, e o Claude é treinado para isso) e um limite real para
  avisos do harness nesse canal;
- a nota da H-N13 passa porque explica o erro que a própria chamada recebeu; ela não pede uma ação nova. A da H-N10 só
  informa. Um aviso no resultado pode informar e explicar; não pode mandar.

Correção de contagem: chamei esta de "segunda rodada de correção da H-N6". É a primeira; a H-N6 fechou sem nenhuma.
