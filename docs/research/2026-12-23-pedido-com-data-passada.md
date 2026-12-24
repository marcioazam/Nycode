# Um pedido que fixa uma data passada (2026-12-23)

Pesquisa para a ADR-0074. Tudo abaixo foi medido com Claude Sonnet 5.5, esforço médio, em execuções sem interface.

## O problema

"A melhor ferramenta em agosto de 2025." O modelo vê a data, usa os dados de hoje e avisa que não a conferiu, ou que
tirou os itens novos por julgamento. Não falta ler a condição: falta cumprir.

Em `mteb-leaderboard`, do Terminal-Bench 2.1, 10 das 10 aprovações guardadas voltaram o repositório de dados à data, e
21 dos 23 clones das reprovações usaram `--depth 1`, que joga o histórico fora.

## A mudança

O Nycode lê o primeiro pedido antes de chamar o modelo. Quando ele fixa uma data que já passou ("as of August 2025", "em
vigor em agosto de 2025", "vigentes en agosto de 2025"), a frase de verificação do `<headless>` ganha outra no fim: o
que se baixa é de hoje; voltar àquela data, pelo commit, pela versão ou pela cópia arquivada, e não filtrar os dados de
hoje por julgamento. Uma data de hoje ou do futuro não conta, nem um ano que é parte de uma versão.

Não achei estudo que meça isso; o que há aqui é medição própria.

## O que foi medido antes do código

Emulador: o primeiro pedido do Nycode, a API de verdade, contêiner, teste escondido. Previsão e regra escritas antes de
cada leva; os casos de fora do bench foram escritos antes de qualquer execução deles.

**Três repositórios com o histórico da data pedida:**

| | frase de antes | com a nova |
|---|---|---|
| a melhor ferramenta de uma planilha | 0 de 7 | 7 de 7 |
| total com a tabela de taxas da época | 2 de 6 | 6 de 6 |
| quem aprovava naquele dia | 7 de 7 | 7 de 7 |
| US$ por execução | 1 | 1,17 |

Com a frase que o Nycode usa em repositórios sem teste (ADR-0073), 18 de 18 contra 6 de 18.

**`mteb-leaderboard`, a tarefa em que a falha apareceu:** no emulador, 7 de 7 com a frase contra 2 de 6 sem ela. A
triagem parou aí, duas vezes, por falta de memória na máquina (o plano era 12 por braço). Em `sparql-university`, a
outra tarefa com data, 6 de 6 nos dois braços.

## Dois outros traços que caíram antes do A/B

- **"O mais rápido possível."** O modelo mede uma vez e para na primeira versão que melhora, como descrevem o
  SWE-fficiency (arXiv 2511.06090) e o PerfAgent (arXiv 2607.19653). Pedir que ele meça pelo menos outras duas versões
  deu 1,145 vez a velocidade em quatro funções de fora do bench (percentis 10 e 90: 1,084 e 1,211), a 1,76 vez o custo.
  Saiu porque não há onde medir o acerto: `query-optimize` já passa em 39 de 44 na versão atual.
- **"Segue um exemplo; o programa vai rodar nos outros."** Pedir cópias mudadas do exemplo subiu de 0,66 para 0,78 a
  parte das entradas escondidas certas em cinco programas que leem um sensor (20 pares, percentis 10 e 90 da diferença:
  0,069 e 0,156). Em `video-processing`, que motivou a ideia, nada mudou: as cópias foram feitas, o programa acertou
  todas, e o vídeo escondido continuou errado (6 aprovações de 9 antes, 5 depois).

## Limites

- A ideia nasceu das falhas de uma tarefa. Os casos de fora do bench dizem que o traço existe fora dela; são três casos
  meus, pequenos.
- No Terminal-Bench 2.1 dois dos 89 pedidos fixam uma data passada; nas suítes internas, nenhum. O A/B pré-registrado
  roda só esses dois, porque nos outros o pedido ao modelo não muda.
- O traço é lido por palavras, em inglês, português e espanhol. Um que escapa só deixa a frase de antes.
