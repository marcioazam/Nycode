# Ciclo 45: a regra copiada acima da conferência, só onde nenhum teste está em jogo (H-N25)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-45/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Escrito em 2026-12-23 às 12:16, antes da primeira execução.

## O que motivou

- Depois das hipóteses adotadas, a parte que segura a rodada (ii) são as internas, e nelas sobra uma tarefa com perda
  grande: `plan-people-store-v2`, 13 de 20 com a frase da H-N8. Pela regra de partida, a parte interna fica em ~0,61;
  com essa tarefa em 19 de 20 ela passaria de 0,85 (conta do ciclo 44, por interpolação).
- O ciclo 42 mostrou a causa e o conserto: o modelo escreve o código e a asserção de memória, os dois com a mesma
  leitura errada; quando copia a regra do pedido acima da asserção, acerta (87 de 88, contra 112 de 182 sem copiar). A
  frase `ft2` faz copiar e passou em 40 de 40.
- Ela fechou por três motivos: custo (1,31 vez nas 15 tarefas medidas), os testes que as tarefas `multi` mandam entregar
  iam para `/tmp` (0 de 48 entregues) e a exposição do TB inteiro. As redações que tentaram dizer a exceção na própria
  frase perderam a força (`c1`, `ft5`).
- O que mudou desde então: o ciclo 42 terminou com a lição de que **fato que o harness pode ver não vai na frase**. Eu a
  usei para o disco (há arquivo de teste no projeto) e não para o pedido: se ele fala em teste, dá para ler no texto
  dele.

## Hipótese (H-N25)

Numa sessão headless de topo, dentro de um repositório git que não tem arquivo de teste, quando o pedido não fala em
teste, a frase de verificação passa a ser a que manda copiar cada regra acima da asserção, num arquivo temporário. Em
todo o resto fica a frase da H-N8, byte a byte.

- **Quem decide é o Nycode**, uma vez, antes do primeiro pedido: repositório (sobe até o `.git`), arquivo de teste (a
  varredura da H-N24, já revista três vezes) e a palavra "test" no pedido, sem olhar maiúsculas (cobre test, teste,
  tests, testing, pytest).
- **Alcance:** 11 das 50 internas (as `plan`, menos `plan-ask-contradiction`, que fala em teste), 10,3% do custo
  interno. No TB, só tarefa cuja imagem tem um repositório no diretório de trabalho: a contar pela sonda antes do PR.
- **Por que não é regra de tarefa:** o fato é do pedido e do projeto. Se há testes, ou se o pedido os quer, a
  conferência tem dono; se não há nenhum, ela é do modelo, e é aí que ele confirma a própria leitura.
- **O que pesa contra, dito antes:** é a décima leitura da mesma tarefa-alvo no emulador, e o texto foi escolhido nela.
  Só o A/B, com execuções novas, decide. As duas correções da H-N22 já foram gastas; esta é outra hipótese porque o
  mecanismo é outro (o pedido escolhe a frase), com texto que não muda.

## Textos (nenhum é novo)

- `ft2`: "Write the check before the work, in a temporary file, from the request alone: for each rule and example it
  states, a comment that copies it and one assertion under it, and for each list of accepted forms one input just
  outside the list, which must be rejected. Run it before the final reply."
- `ft4` = `ft2` + "Skip it when no file has to change." (nunca medida: a triagem 11 do ciclo 42 parou antes).

Nos três braços vai também a regra de teste da H-N3r, porque é com ela que a cabeça integrada roda: `h8r`, `ft2r`,
`ft4r`. Imagem sem `python`, diretório de trabalho com o nome que o produto lhe dá, e sem a linha da H-N11.

## Triagem 1: os pedidos de plano (dano)

As três `plan-ask` que recebem a frase nova, 20 por tarefa, `ft2r` e `ft4r` (120 execuções, ~US$ 2). Referência: `h8r`
59 de 60 nas três (ciclo 43).

- **Previsão:** `ft4r` 57 a 60; `ft2r` 54 a 60.
- **Regra:** o texto segue se passar em 57 ou mais de 60.

## Triagem 2: as outras oito `plan` (ganho, dano e custo)

`plan-people-store-v2` com 20 por braço e as outras sete com 4, os três braços intercalados (144 execuções, ~US$ 5).

- **Previsão:** `plan-people-store-v2`: `h8r` 11 a 14 de 20, `ft2r` e `ft4r` 18 a 20. As outras: 27 ou 28 de 28 nos
  três. Custo nas oito: 1,10 a 1,30 vez o do `h8r`.
- **Regra:** segue o texto que passar em 17 ou mais de 20 e em 4 ou mais que o `h8r`; perder no máximo 1 de 28 para ele
  nas outras; custar até 1,35 vez nas oito (isto é, até ~3,5% a mais no total das internas); e deixar arquivo de
  conferência no projeto em no máximo 1 de 48.

## Triagem 3: o dia a dia

Os oito pedidos a um projeto pequeno sem testes (`cycle42/mk-daily.py`), 4 por braço (96 execuções, ~US$ 1).

- **Previsão:** 32 de 32 nos três; conferência escrita em 0 ou 1 das 12 perguntas com `ft4r` e em 2 a 4 com `ft2r`.
- **Regra de escolha:** entre os textos que passarem nas duas primeiras, fica o que escreve conferência em menos
  perguntas; no empate, o mais barato. Se o escolhido atender menos de 31 de 32 ou deixar arquivo em 2 ou mais, a
  hipótese fecha.

**Se nenhum texto passar nas triagens 1 e 2, a H-N25 fecha, e não há correção de texto.** Se passar: código com teste,
revisão, PR em cima do #662 e A/B só nas 11 tarefas em que o pedido muda, contra a frase da H-N8.

### Resultado da triagem 1 (12:26, US$ 1,7): os dois textos seguem

`ft2r` 59 de 60, `ft4r` 60 de 60 (regra: 57). Dentro da previsão. A `ft4r` não escreve conferência nenhuma nos pedidos
que terminam em pergunta; a `ft2r`, em 4 de 60. US$ 0,0151 e 0,0130 por execução.

## Achado no caminho (12:27): a regra da H-N3r pode desfazer a H-N8

Na primeira metade da triagem 2, o controle `h8r` passou em **5 de 20** em `plan-people-store-v2`. A mesma frase, sem a
regra de teste da H-N3r, passou em 13 de 20 no A/B da H-N8 e em 17 de 30 no emulador (ciclo 42). E em 20 das 20 a
conferência virou um `test_people.py` dentro do projeto, o que com a `h8` sozinha não acontecia.

- **Hipótese:** a regra "também acrescente um teste" (para conserto de bug em projeto com testes) vaza para um pedido
  que não é conserto, num projeto sem testes: o modelo troca a asserção por regra do pedido por um teste de projeto,
  mais curto.
- Se for verdade, as duas adotadas se atrapalham na tarefa interna que mais pesa, e nenhum A/B veria: cada uma foi
  medida sem a outra.
- **Medida (escrita antes de rodar):** `h8` contra `h8r`, intercalados, 20 por braço em `plan-people-store-v2` e em
  `multi-timekit`, mesma imagem e mesmo diretório de trabalho. **Previsão:** `h8` 11 a 15 de 20, `h8r` 4 a 9;
  `multi-timekit` 18 a 20 nos dois. **Regra:** há interação se `h8r` passar em 5 ou mais a menos que `h8` numa das duas.
  Então a cabeça integrada não pode levar as duas como estão, e a saída (a H-N25, um texto da regra que não vaze, ou uma
  das duas fora) é decidida antes do PR de integração.

### O A/B da H-N3r já mostrava o vazamento, e a análise dele não olhava (12:28)

Nas tarefas `plan` (projeto sem teste nenhum, pedido que não é conserto), execuções que deixaram um arquivo de teste que
ninguém pediu, pelos diffs guardados:

| | `plan-people-store-v2` | as outras sete |
|---|---|---|
| `main` (controle da H-N8) | 0 de 20 | 0 de 21 |
| frase da H-N8 | 0 de 20 | 0 de 21 |
| `main` (controle da H-N3r) | 0 de 3 | 0 de 21 |
| **regra da H-N3r** | **3 de 3** | **18 de 21** |

A regra diz "in a project that has its own tests", e o modelo a cumpre num projeto que não tem nenhum. O verificador só
olha o comportamento, então o A/B aprovou sem ver. É arquivo a mais no projeto do usuário, e, junto da frase da H-N8,
parece custar o acerto (medida `pair-1` em curso).

**Decisão:** quem sabe se o projeto tem testes é o Nycode. Na integração, a regra da H-N3r só vai ao pedido quando a
varredura acha um arquivo de teste. O texto não muda; muda só onde ele aparece, e cada lado já foi medido no A/B dela:
com testes, as linhas do tratamento (`beh-short-contract` 10 de 10); sem testes, as do controle. No TB, a regra some de
quase todas as tarefas (6 das 89 têm teste), e com ela os 79 tokens e o trabalho a mais.

**Efeito nesta triagem:** as tarefas `plan` não vão receber a regra, então os braços certos são `h8`, `ft2` e `ft4`, sem
ela. As triagens 2 e 3 param (`h8r` 5 de 20, `ft2r` 20 de 20 e `ft4r` 18 de 20 na tarefa-alvo; o resto parcial não foi
lido por tarefa) e recomeçam sem a regra, com as mesmas previsões e regras. A triagem 1 vale: nela a regra só
atrapalharia, e os dois textos passaram.

### Resultado da medida `pair-1` (12:36, US$ 3,1): a hipótese da interação caiu

| | `h8` | `h8r` (com a regra da H-N3r) |
|---|---|---|
| `plan-people-store-v2` | 5 de 20 | 10 de 20 |
| `multi-timekit` | 20 de 20 | 20 de 20 |
| execuções que deixaram `test_people.py` no projeto | 0 de 20 | 20 de 20 |

A previsão era `h8` 11 a 15 e `h8r` 4 a 9; saiu o contrário, dentro do ruído. **A regra da H-N3r não tira acerto da
frase da H-N8.** O que sobra do achado é o arquivo de teste que ninguém pediu, em todas as execuções: é defeito da
mudança adotada (o texto diz "in a project that has its own tests"), não perda de acerto. A decisão de só mandar a regra
onde a varredura vê um arquivo de teste fica, por essa razão e porque tira a regra e o trabalho a mais de 83 das 89
tarefas do TB.

O emulador, nesta imagem, dá à `h8` 5 de 20 onde o A/B deu 13 de 20 (Fisher bilateral p = 0,03): é mais duro que o real
nesta tarefa. Serve para comparar braços entre si, não para prever a taxa do A/B.

### Resultado das triagens 2 e 3 (12:53, US$ 6,1): segue a `ft4`

A máquina reiniciou às 12:39 no meio da triagem 2; as execuções gravadas ficaram, o resto rodou das 12:47 às 12:53.

| | `h8` | `ft2` | `ft4` | regra |
|---|---|---|---|---|
| `plan-people-store-v2` | 5 de 20 | 19 de 20 | **20 de 20** | 17 ou mais, e 4 a mais que a `h8` |
| as outras sete `plan` | 28 de 28 | 28 de 28 | 28 de 28 | perder no máximo 1 |
| US$ por execução nas oito (média por tarefa) | 0,0312 | 0,0342 (1,09×) | 0,0310 (0,99×) | até 1,35× |
| conferência deixada no projeto | 0 de 48 | 0 de 48 | 0 de 48 | no máximo 1 |
| dia a dia | 32 de 32 | 32 de 32 | 32 de 32 | 31 ou mais |
| conferência escrita nas 12 perguntas | 0 | 5 | **0** | a menor vence |
| US$ por execução no dia a dia | 0,0064 | 0,0106 | 0,0075 (1,17×) | desempate |

A `h8` da tarefa-alvo é a do `pair-1` (mesma imagem, mesmo texto, 20 execuções, na mesma meia hora). Os dois textos
passam em tudo; pela regra de escolha fica a **`ft4`**: não escreve conferência em pergunta nenhuma e custa menos. A
previsão de custo (1,10 a 1,30×) errou para mais: a conferência em arquivo temporário substitui a que a `h8` já fazia,
não soma.

**Não medido aqui:** se o ganho existe fora da tarefa-alvo. Nos seis casos fora do bench do ciclo 42 a `h8` já acertava
36 de 36, então eles só mostram que a frase não estraga.

### O TB (12:59, US$ 0,45): a única tarefa que muda não perde

A sonda do produto (`tb-probe.out`) acha 1 das 89 tarefas com repositório sem teste no diretório de trabalho e pedido
que não fala em teste: `fix-git`. No emulador, com a imagem e o verificador oficiais: `h8` 10 de 10 (US$ 0,0226) e `ft4`
10 de 10 (US$ 0,0221). O A/B não precisa de parte do TB; a exposição entra no pré-registro como limite declarado.

### Pedido ao provedor (12:57)

Contagem do provedor (`count.out`): a `ft4` soma 34 tokens ao primeiro pedido onde entra (2.313 contra 2.279); nos
outros, zero. O critério (c) mede o prefixo num diretório sem repositório, então não muda.

### Antes do PR (13:18): revisão minha do código, sem revisor disponível

- `testFilesOf` não via o `tests.py` do Django (`loja/tests.py`): entrou na lista de nomes, com teste.
- "Raise the coverage of the parser" pede testes sem dizer "test": `coverage` e `cobertura` entraram em `NAMES_TESTS`,
  com teste. Nenhum dos pedidos das 50 internas nem do TB tem essas palavras, então o desenho do A/B não muda.
- A sonda nas 89 imagens do TB rodou de novo com o código final: 1 tarefa em repositório sem teste e pedido que não o
  cita (`fix-git`); 82 fora de um repositório ou sem resposta certa (46 delas com pedido que não fala em teste); 6 com
  teste.
- Mutantes da análise do A/B: 14, um sobreviveu (empate na taxa do alvo), e virou caso de teste.
- 14:14, mais um caso: um pedido que só aponta para um documento ("Do what TASK.md asks", um endereço de issue) tem as
  regras, e talvez o pedido de testes, lá dentro. `MAY_WANT_TESTS` passou a incluir `.md`, `.txt` e endereços: esses
  pedidos ficam com a frase de antes. Nenhum dos 11 pedidos do A/B muda; a sonda do TB dá a mesma tarefa.

### O que a H-N25 muda na conta de lançamento da rodada (ii) (14:32, `int-check-hn25.out`; simulação, não decide)

Parte interna do (a), k 20, sem o corte por suíte (as escolhas A1 e A3 do dono, ainda sem resposta), pela regra do
percentil 10:

| conferência da cabeça integrada (alvo / `multi-timekit` / `beh-short-contract`, de 30) | P(acima do CC em acerto) |
|---|---|
| sem a H-N25: 20 / 29 / 29 | 0,61 |
| com ela: 29 / 29 / 29 | 0,85 |
| com ela: 27 / 29 / 29 | 0,81 |
| com ela: 24 / 29 / 29 | 0,74 |

Com 0,81, a parte do TB (metade de cada ganho) precisa de 0,62 para o produto chegar a 0,50; hoje ela está em 0,535 com
+2,72 pontos. Falta ~0,6 ponto medido: basta uma das três da fila que mexem no TB (H-N1', H-N15, H-N9).
