# Ciclo 35 (2026-12-22): o que se validou não é o que se entrega

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-35/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## O que as trajetórias mostram

`train-fasttext` é 0 de 4 no Nycode, 0 de 4 no Claude Code e 3 de 4 no Pi na rodada (i); 4 de 42 nas execuções guardadas
do Nycode. O pedido quer um `model.bin` com 0,62 de acerto num teste privado da mesma distribuição. O ciclo 11 viu o
detalhe (quem treina com o texto em minúsculas falha) e parou: "escolha de pré-processamento". Relendo as respostas
finais, a causa é outra e é geral:

- a execução mede 0,622 a 0,631 com o texto já limpo pelo próprio script, e entrega só o modelo. Quem usar o `model.bin`
  no texto do jeito que ele está nos dados tem 0,595 a 0,603 (é o que o verificador faz);
- nas 42 guardadas: com minúsculas, 1 acerto em 36; com o texto original, 3 em 6. Nas respostas finais que li, nenhuma
  avisa que o texto precisa ser convertido antes;
- o modelo erra o alvo do aviso: "the private test set could land slightly under 0.62", como se fosse ruído de amostra.

O mecanismo não é do `fasttext`: a prova passa por um passo que só existe no script do agente (limpeza, conversão,
variável, pasta de trabalho) e o que se entrega não tem esse passo.

## Onde agir

O lembrete final da H-N1' já pede "Check by running what you built the way it is really used". Ele vai numa mensagem do
usuário, o canal que o modelo segue (ciclo 34), e alcança 33 das 42 execuções dessa tarefa (8 mensagens ou mais). A
pergunta é se o texto atual basta.

## Sonda em estados guardados (escrita às 18:44, antes de qualquer resposta)

`final-build.py` reconstrói o pedido depois da resposta final das 36 execuções que têm uma (`final-probe.py`, um passo
só, sem contêiner). Dois braços, ordem sorteada, ~72 pedidos, ~US$ 1,50:

- `current`: o lembrete da H-N1' como está no código (`~/source/nycode-h-n1b`);
- `alone`: o mesmo, com uma frase depois de "not by re-reading your own code.": "Give it the input exactly as the task
  has it, without any step that only your own scripts do (cleaning, conversion, settings): whoever uses the result will
  not do that step."

**Leitura:** nas execuções que treinaram com o texto mudado, a próxima mensagem testa o `model.bin` entregue no texto
sem mudança? Classificação pelo comando, conferida à mão em todos os casos.

**Previsão:** `current` 5% a 30%; `alone` 60% a 90%.

**Regra:**

- `current` em 50% ou mais: o texto fica como está, e a tarefa entra na lista das que a H-N1' pode ganhar;
- `current` abaixo de 50% e `alone` em 70% ou mais: segue para execuções inteiras no emulador, com o texto atual como
  controle, como a única correção da H-N1' antes do A/B dela;
- `alone` abaixo de 70%: fecha. Não há segunda redação.

## Resultado

`final-probe.jsonl`, 18:44, 72 pedidos, US$ 1,05. Nos 32 estados que treinaram com o texto mudado, a próxima mensagem
testa o modelo entregue no texto como ele está nos dados (`classify.py`, conferido à mão, porque o classificador errava
dos dois lados):

| Braço | Testa no texto sem mudança |
|---|---|
| `current` | 2 de 32 |
| `alone` | **32 de 32** |

Nos dois braços o modelo sempre confere o `model.bin`; com o texto atual ele repete a própria limpeza (24) ou usa o
arquivo de teste que ele mesmo limpou (6), e se tranquiliza. A previsão acertou o `current` e errou o `alone` para
menos. Pela regra, seguem as execuções inteiras.

## Execuções inteiras no emulador (escrito às 18:47, antes de qualquer uma)

`branch-emu.py`, pareado: cada execução vai até a resposta final uma vez; o contêiner é copiado (`docker commit`) e
segue em dois ramos, um com cada texto. O verificador também lê o estado sem lembrete nenhum. n = 8, 2 CPUs em vez de 1
nos dois braços (a pergunta é o que o texto muda, não se o tempo dá). ~US$ 2,50.

**Previsão:** sem lembrete 0 ou 1 de 8; `current` 0 a 2; `alone` 5 a 8.

**Regra:** a frase entra no lembrete da H-N1' se o `alone` passar em 3 ou mais a mais que o `current`. Senão, fecha e a
H-N1' segue com o texto de hoje. Se entrar, o A/B da H-N1' ganha `train-fasttext` entre as tarefas medidas, por emenda
antes dos dados. Emenda das 18:54, sem resultado nenhum: a carga da máquina passou de 100 (testes de outras sessões); as
execuções recomeçaram com prioridade de CPU baixa, 3 por vez e o dobro do prazo da tarefa, nos dois braços. As execuções
param se um A/B começar ou se a carga cair a ponto de elas serem o que o impede de começar.

**Retomada às 23:29.** As execuções tinham parado em 3 de 8 pares (18:47 às ~19:50), para liberar a máquina e não por
resultado: sem lembrete 0, `current` 1 e `alone` 2. Agora os A/Bs esperam a máquina de qualquer jeito, e os cinco pares
que faltam rodam com o mesmo comando, a mesma regra e o mesmo n = 8.

**Resultado (00:16): a regra é cumprida.** Em 8 pares, sem lembrete 0, `current` 1 e `alone` **7**. A frase entra no
lembrete da H-N1', e o A/B dela ganha `train-fasttext` em R, por emenda antes de qualquer dado. Nas transcrições, com a
frase o modelo mede o arquivo entregue no texto como ele está e no texto limpo, vê a queda, treina de novo sem a limpeza
e conta isso na resposta; sem ela, confere com a mesma limpeza e se dá por satisfeito. Depois da primeira resposta, a
frase leva 5,8 mensagens, 414 s e US$ 0,068 em média, contra 4,6, 250 s e US$ 0,031 do lembrete como era. O limite: as
execuções tiveram 2 CPUs e o dobro do prazo, então quanto disso cabe em 1 CPU e no prazo da tarefa é o A/B que diz.
