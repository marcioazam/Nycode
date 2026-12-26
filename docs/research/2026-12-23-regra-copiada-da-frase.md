# A regra copiada acima da asserção, onde nenhum teste está em jogo (2026-12-23)

Pesquisa para a ADR-0073. Tudo abaixo foi medido com Claude Sonnet 5.5, esforço médio.

## O problema

A frase de verificação do `<headless>` (`harness.headless.verify`) pede uma asserção por regra do pedido. No A/B dela,
`plan-people-store-v2` foi de 5 para 13 de 20. As que ainda falham falham sempre do mesmo jeito: o pedido diz que um
nome de uma palavra só deixa `last` vazio, o modelo grava o nome em `last`, e a asserção que ele escreve confere isso
mesmo. Código e asserção saem na mesma mensagem, os dois de memória, e a segunda confirma o erro do primeiro.

Nas execuções lidas uma a uma, a que copia a regra do pedido num comentário acima da asserção acerta 87 de 88 vezes; a
que não copia, 112 de 182. Duas fontes dizem o mesmo por outro caminho:

- "Specification Grounding Drives Test Effectiveness for LLM Code" (arXiv 2607.06636,
  <https://arxiv.org/html/2607.06636>): dar as regras do pedido em lista, um teste por regra, levou o código certo de
  62% para 100% nos três modelos Claude medidos.
- "Evaluating and Mitigating the Misguidance Effect of Buggy Code in LLM-Generated Unit Tests" (ISSTA 2026,
  <https://arxiv.org/html/2607.22883v1>): mostrar o código com defeito sobe os testes que confirmam o defeito de 0,46%
  para 3,84%. Daí a conferência vir antes do trabalho.

## Por que a frase não vale para todo pedido

A frase que manda copiar as regras funciona sozinha: 20 de 20, três vezes. Mas ela manda escrever a conferência num
arquivo temporário, e num pedido que **quer** testes o modelo passa a pô-los em `/tmp`: em 48 execuções desses pedidos,
nenhuma entregou os testes no projeto. O verificador da suíte não vê isso, o usuário vê. As redações que tentaram dizer
a exceção na própria frase perderam a força (14 e 17 de 20): o modelo passa a copiar menos.

## A mudança

O fato que falta na frase não é do modelo, é do pedido e do projeto, e o Nycode lê os dois antes de chamar o modelo:

- o pedido não fala em teste (a palavra, em qualquer das formas que a lista cobre) nem aponta para um documento (`.md`,
  `.txt`, um endereço), onde o pedido de testes pode estar;
- o pedido não quer o melhor resultado possível ("as fast as possible"); e
- o diretório de trabalho está num repositório git em que a varredura não vê arquivo de teste.

Só com os três a frase é a nova. Em qualquer dúvida (varredura incompleta, fora de um repositório) fica a de antes, byte
a byte. "Skip it when no file has to change." fecha a frase: sem isso o modelo escrevia conferência em 5 de 12 perguntas
simples; com ela, em nenhuma, e a execução fica mais barata.

## O que foi medido antes do código

Emulador: o primeiro pedido do Nycode, a API de verdade, contêiner, o repositório da tarefa com um commit, o teste
oculto da suíte. Previsão e regra escritas antes de cada leva.

| Medida | frase de antes | sem a última oração | a escolhida |
|---|---|---|---|
| `plan-people-store-v2`, de 20 | 5 | 19 | **20** |
| as outras sete tarefas `plan` que mudam, de 28 | 28 | 28 | 28 |
| pedidos vagos que devem virar pergunta (três tarefas), de 60 | 59 | 59 | 60 |
| oito pedidos do dia a dia num projeto pequeno sem testes, de 32 | 32 | 32 | 32 |
| US$ por execução nas oito tarefas `plan` | 1 | 1,09 | **0,99** |
| US$ por execução no dia a dia | 1 | 1,66 | 1,17 |
| arquivo de conferência deixado no projeto, de 68 | 0 | 0 | 0 |

A linha dos pedidos vagos tem, nas três colunas, também a regra de teste de outra mudança (ADR-0062).

**Um dano achado antes do PR:** em quatro casos de fora do bench que pedem "o mais rápido possível" (funções em Python
puro, 6 execuções por braço), as soluções com a frase nova rodam a 0,84 vez a velocidade das de antes (percentis 10 e 90:
0,79 e 0,89): o modelo escreve a conferência, acerta e para na primeira versão. Por isso esses pedidos ficam com a frase
de antes. Os números do `prime-list`, o pior caso: 1,19 contra 2,52 vezes a versão simples.

## Limites

- **O ganho foi visto numa tarefa só**, e a frase foi escolhida nela, depois de dezenas de leituras. Em seis casos de
  fora do bench as duas frases acertaram 36 de 36: não estraga, e também não mostra ganho.
- No bench interno a frase nova chega a 11 das 50 tarefas; no Terminal-Bench 2.1, a uma das 89 da lista. O A/B
  pré-registrado, com execuções novas nas 11, decide.
- "latest" e "specific" também casam com a lista de palavras: o único efeito é ficar a frase de antes.
- Um pedido numa língua que a lista não cobre, e que peça testes, recebe a frase nova; os testes podem ir para `/tmp`.
- A varredura só lê nomes de arquivo. Um projeto em Rust com os testes dentro do código conta como sem testes.
