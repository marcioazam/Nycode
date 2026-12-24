# Ciclo 37 (2026-12-22): a regra geral junto do pedido, em vez do prompt de sistema

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-37/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## A pergunta

Três linhas no prompt de sistema não mudaram o modelo (ciclos 31 e 32 e a H-N6). O mesmo conteúdo, numa mensagem do
usuário e no momento certo, mudou (ciclos 34 a 36). Falta separar as duas coisas: foi o **canal** (mensagem do usuário)
ou o **momento**? Se o canal bastar, um bloco curto depois do pedido, na primeira mensagem, faz o serviço sem gatilho
nenhum e sem chamada a mais: ~100 tokens por execução, uma vez.

## Três sondas (escritas às 19:33, antes de qualquer resposta)

O texto vai num bloco `<system-reminder>` na primeira mensagem do usuário, logo depois do pedido.

- **A, execuções inteiras de `mteb-retrieve`** (`start-emu.py`, n = 10 por braço, ~US$ 0,30). Referências do ciclo 31: 0
  de 10 sem nada, 0 de 10 com a regra no prompt de sistema, 10 de 10 com a nota no erro.
  - `start`: a mesma frase que deu 0 de 10 no prompt de sistema ("When a call fails because it needs an argument you did
    not expect, read what that argument does before you choose its value: a placeholder can give a wrong result without
    an error.");
  - `start3`: a mesma, mais "If the library has a setting for your kind of input, use it even when the task does not
    mention it."
- **B, `install-windows-3.11`, um passo** (`start-probe.py`, 40 estados cortados antes do comando que inicia o QEMU): a
  próxima mensagem usa o caminho inteiro da imagem? Braços: sem nada, e "Give a program that you leave running every
  path exactly as the request writes it: whoever inspects or restarts it later sees only its command line."
- **C, `make-doom-for-mips`, um passo** (37 estados do ciclo 36): a próxima mensagem corrige o arquivo recebido? Braço:
  "Nobody is there to ask during this run, so the decisions are yours. If there is a simpler way to meet the request
  than the one you are on, take it, also when it changes a file you were given, unless the request forbids it, and say
  so in your final answer." Referências do ciclo 36: 14% sem nada, 78% com o lembrete no momento.

**Previsão:** A `start` 1 a 5 e `start3` 4 a 9 de 10; B 60% a 90% dos que iniciam o QEMU, contra 15% a 35% sem nada; C
40% a 65%.

**Regra:** o canal basta se passar em pelo menos duas das três: A com 7 ou mais em um dos braços; B com 70% ou mais; C
com 60% ou mais. Aí nasce a H-N17: um bloco curto com as frases gerais, junto do pedido, no `-p` de topo, medido contra
o mesmo Nycode sem ele, e a H-N13, a H-N15 e o lembrete da H-N16 ficam como reserva. Se passar em uma ou nenhuma, o
momento importa, e as hipóteses com gatilho seguem como estão.

## Resultado

**Correção das 20:18 (ciclo 38): esta leitura está errada.** As mesmas frases no prompt de sistema fazem o mesmo (40 de
40 e 26 de 37): o que mudou o modelo foi a redação, não o lugar. O texto abaixo fica como foi escrito.

**O canal basta: as três sondas passam** (19:36 às 19:41, US$ 6,26).

| Sonda | Sem nada | Regra no prompt de sistema | Regra junto do pedido | Lembrete no momento |
|---|---|---|---|---|
| A, `mteb-retrieve`, execuções inteiras (`out/mteb-start`) | 0 de 10 | 0 de 10 (`start`) | `start` 4 de 10; `start3` **10 de 10** | 10 de 10 |
| B, `install-windows-3.11`, caminho inteiro no QEMU (`start-probe.jsonl`) | 6 de 40 | não medido | **40 de 40** | 40 de 40 |
| C, `make-doom-for-mips`, conserta o arquivo recebido | 5 de 37 | 0 de 6 execuções (H-N14, outra frase) | 22 escrevem, 5 dizem que vão: **27 de 37 (73%)** | 29 de 37 |

- A mesma frase (`start`) sai de 0 em 10 no prompt de sistema para 4 em 10 junto do pedido; o que leva a 10 é a segunda
  frase.
- O `start3` também é mais barato e mais curto que o `start`: US$ 0,0146 contra 0,0208 e 3,1 mensagens contra 5,4.
- Em C, a contagem por escrito é a do ciclo 36 (`reread.py`) e as outras 15 foram lidas à mão (`labels.json`). Contando
  só quem escreve ou diz "estou corrigindo" (23), dá 62%, e a regra passa do mesmo jeito.
- Os estados de B e C vêm de execuções que não tinham o bloco; numa execução inteira ele age desde a primeira mensagem.

Pela regra, nasce a **H-N17** (ciclo 38), e a H-N13, a H-N15 e o lembrete da H-N16 ficam como reserva.
