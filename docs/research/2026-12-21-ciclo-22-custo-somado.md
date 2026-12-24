# Ciclo 22 (2026-12-21): o custo somado das hipóteses e o gatilho do lembrete, exploratório, sem hipótese nova

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-22/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só dos dados guardados; nenhuma execução paga, nenhum gasto. Scripts em `analise/ciclo-22/` (cwd `/tmp`),
todos regerados por `run-all.sh` (`30b9f9de00473eff`), que também roda o `power-design.py` do ciclo 9
(`2ab75eb54dc1ba5b`, sem mudança):

| Script | sha256 (16) | Saída | sha256 (16) |
|---|---|---|---|
| `h17-per-task.py` | `fa0640df647e9b13` | `h17-per-task.out` | `caf3a96a77001e38` |
| `missing-tool-decl.py` | `0e541d29deea7f9a` | `missing-tool-decl.out` | `cc704cd9df546baf` |
| `gate-fires.py` | `54bdf4f3131e8c3a` | `gate-fires.out` | `c027c973bce31829` |
| `never-run.py` | `7831f326a2753213` | `never-run.out` | `1c6be76c2f896999` |
| `power-k.sh` | `dc23f2a581b7070f` | `power-k.out` | `c79be39e67b5b15d` |
| `reminder-split.py` | `a9cf4f15d783f492` | `reminder-split.out` | `bcc6af7b420d431b` |
| `s1-turns.py` | `fcf85e7d14227603` | `s1-turns.out` | `11c40d6b3c69b6e7` |
| `evidence-gate-scan.py` | `b1397d8aa5b718a8` | `evidence-gate-scan.out` | `e9214841af091399` |
| `check-cmds.mjs` | `0bcd08b63995eb60` | (usado pelo de cima e pelo de baixo) | |
| `gate-choice.py` | `97aaa4c29f223822` | `gate-choice.out` | `e84c3119a4f50d3c` |
| `cost-stack.py` | `e4cb72a19381781b` | `cost-stack.out` (k8) | `d3c540ae9cbf3cc6` |
| | | `cost-stack-k12.out` | `5732db7bca60b369` |
| | | `cost-stack-k16.out` | `5e97fb4ff7712df6` |
| `cost-stack-int.py` | `3551e1b740409aa2` | `cost-stack-int.out` | `2f292aaaef659027` |
| `ab-tb-scale.py` | `63a7dc46911b9e5a` | `ab-tb-scale-d2.out` | `407705ebc0a1f507` |
| `stack-choice.py` | `1704efc8d1995982` | `stack-example.out` | `07196f9160f1c492` |
| (entrada fictícia) | | `stack-example.jsonl` | `1b6b8b3d0b39eede` |

## Perguntas

1. Sobra nos dados guardados outra alavanca de acerto no TB?
2. Um k maior na rodada (ii) compensa um ganho de acerto menor?
3. O gatilho da H-N1' (6 ou mais chamadas de modelo) segue sendo o melhor com o custo contra o Pi na conta?
4. Cada hipótese adotada pode custar até 1,25x sozinha. Quanto custo somado o (a) aguenta?

Sem previsão escrita antes: a pergunta 4 nasceu da 3 (o lembrete derruba o US$/acerto contra o Pi antes de esgotar o
limite dele de adoção).

## 1. Alavancas de acerto: nenhuma hipótese

- Instalar a ferramenta que falta (a H17 do goal 11, "a check needs a missing tool"): aprovações em 324 execuções:
  controle 258, H17 265, placebo do mesmo tamanho 263, H20 267. A H17 ganha 7 do controle (+15 -8), mas só 2 do
  placebo (+13 -11), e o placebo sozinho ganha 5 do controle: o ganho não é do conteúdo da frase. O goal 11 rejeitou as
  duas em k4 (`docs/bench/goal-2026-12-11.md`, linhas 2639 e 2676). A H20 não tem o que tirar hoje: o prompt enxuto já
  corta a seção `<ponytail>` inteira (linha 2440).
- Declarar "não rodei" ou "não está instalado" na resposta final não prevê falha: 25 das 167 execuções do Nycode com a
  declaração falham, contra 19 das 157 sem ela; 142 execuções aprovadas também declaram (CC 93, Pi 125).
- O portão de conclusão do produto disparou em 7 das 324 execuções da rodada (i), e as 7 passaram. Em 215 das 324 a
  última escrita de código sai pelo shell, que o portão não vê, mas só 11 terminam com código nunca rodado, e 9 dessas
  passam: estender o portão ao shell não alcança falhas.

## 2. k maior ajuda pouco abaixo de +2 pp

P da parte do TB do (a), por ganho verdadeiro de acerto do Nycode no TB sobre a rodada (i) (valor de face, custo igual;
300 simulações, erro até +-0,03):

| Ganho | k8 | k12 | k16 | k20 | k24 |
|---|---|---|---|---|---|
| 0 | 0,18 | 0,12 | 0,16 | 0,13 | 0,12 |
| +1,5 pp | 0,47 | 0,58 | 0,65 | 0,64 | 0,71 |
| +2 pp | 0,58 | 0,71 | 0,82 | 0,81 | 0,86 |
| +2,5 pp | 0,71 | 0,86 | 0,91 | 0,94 | 0,95 |
| +3 pp | 0,82 | 0,92 | 0,96 | 0,98 | 0,99 |

A grade registrada da rodada (ii) para em k12. O que falta é ganho de acerto, e não execução: a partir de +2 pp, k12 já
dá 0,71. Não peço k maior.

## 3. O gatilho da H-N1' fica em 6 chamadas

O lembrete custa em média 2,4 vezes a última chamada da execução (D2: extra de US$ 0,70 em US$ 2,62; 55% saída, 30%
escrita de cache, 15% leitura). Um gatilho que dispara mais cedo alcança mais falhas, mas o extra pesa mais nas
execuções curtas. Parte do TB do (a), com a H-N6 já somada; "conserta" é a fração das falhas alcançadas que o lembrete
vira em aprovação (o D2 dá 0,30 nas 11 tarefas difíceis); k16; a última coluna soma outro ×1,05 de custo de outra
hipótese. "Mudança sem checagem" é uma edição ou um comando que muda arquivo depois da última checagem aprovada:

| Gatilho | Custo no TB | Conserta 0,15: P | Conserta 0,30: P | 0,30 com mais ×1,05 |
|---|---|---|---|---|
| nenhum (só H-N6) | 1,000 | 0,31 | - | - |
| **6 ou mais chamadas (hoje)** | 1,128 | 0,76 | 0,97 | 0,84 |
| 6 ou mais, com mudança sem checagem | 1,124 | 0,72 | 0,95 | 0,85 |
| 5 ou mais, idem | 1,137 | 0,76 | 0,97 | 0,79 |
| 4 ou mais, idem | 1,168 | 0,80 | 0,95 | 0,59 |
| 3 ou mais, idem | 1,212 | 0,53 | 0,82 | 0,26 |
| mudança sem checagem, qualquer tamanho | 1,218 | 0,51 | 0,77 | 0,21 |
| toda execução com ferramenta | 1,227 | 0,42 | 0,70 | 0,16 |
| idem à mudança, e última chamada até 15% do custo da execução | 1,096 | 0,70 | 0,93 | 0,91 |
| idem à mudança, e última chamada até 20% do custo da execução | 1,119 | 0,76 | 0,96 | 0,89 |

- Nenhum gatilho supera o de 6 chamadas com folga, e os mais largos perdem no custo contra o Pi. A H-N1' segue como foi
  escrita: nada muda no código, no pré-registro nem nas ferramentas dela.
- Os dois últimos ficam como desenho de uma rodada de correção se o custo somado a bloquear. Outro: pedir que o modelo
  responda só "OK" quando nada mudou, e o harness manter a resposta final de antes. A segunda resposta final é 23,5% do
  extra, então o custo iria no máximo de ×1,128 para ~×1,098.
- Dado já visto: a tabela escolhe entre desenhos com os mesmos dados que sugeriram o lembrete. Ela não prova nada.

## 4. O custo somado: o limite de 1,25x vale por hipótese, o (a) lê a soma

O US$/acerto do Nycode na rodada (i) é 0,966 do US$/acerto do Pi no TB. O (a) pede razão abaixo de 1,25 com P >= 0,80.
P dessa checagem, por custo do Nycode no TB (k12, valor de face; contra o CC ela sempre passa):

| Custo no TB | ganho 0 | +1 pp | +2 pp | +3 pp |
|---|---|---|---|---|
| ×1,10 | 0,97 | 0,98 | 1,00 | 1,00 |
| ×1,12 | 0,91 | 0,94 | 0,98 | 0,99 |
| ×1,14 | 0,84 | 0,89 | 0,93 | 0,96 |
| **×1,15** | **0,80** | 0,86 | 0,90 | 0,94 |
| ×1,16 | 0,74 | 0,83 | 0,87 | 0,90 |
| ×1,18 | 0,56 | 0,69 | 0,78 | 0,85 |
| ×1,20 | 0,40 | 0,50 | 0,64 | 0,74 |
| ×1,25 | 0,09 | 0,16 | 0,24 | 0,31 |

- No TB cabe um custo somado de ~×1,15. Com k16 a tabela é quase a mesma (×1,15: 0,84; ×1,20: 0,43).
- Nas internas (k3, com a H-N7) cabe até ×1,30: P 1,00 até ×1,20, 0,997 em ×1,25, 0,872 em ×1,30, 0,325 em ×1,35.
- As hipóteses da fila podem passar disso juntas: H-N1' ~×1,13 a ×1,145 e H-N8 prevista em ×1,05 a ×1,20 nas tarefas
  difíceis do TB. Cada uma cabe sozinha no limite de adoção; o produto das duas pode passar de ×1,15.
- Não há corte de custo barato para compensar: no mesmo modelo o Nycode custa o que o Pi custa (E4 no emulador, 0,998x,
  IC90 0,851 a 1,146), e a H-N4 (fallback de recusa mais barato) foi NÃO ADOTA porque perdeu acerto.
- Achado sobre o pré-registro da rodada (ii): a razão de custo por mudança que entra no poder (linhas 42 a 44 do
  `round-ii-prereg-draft.md`) põe as tarefas fora do A/B com custo igual ao da rodada (i). Para um texto que age em
  toda execução, isso esconde quase todo o extra. No D2 a leitura registrada daria 1,028, e a extrapolada, 1,227 pelo
  custo depois do lembrete (IC90 1,185 a 1,275) ou 1,252 pela diferença entre os braços (1,160 a 1,349;
  `ab-tb-scale-d2.out`). A rodada (ii) mediria o custo cheio: o poder sairia otimista.

## Decisão: regra do custo somado, registrada antes de qualquer resultado de A/B

Escrita às 21:50 de 2026-12-21, com o A/B da H-N6 em 138 de 168 (acerto e custo não lidos) e os da H-N8, H-N1' e H-N3r
não começados. Vale para toda hipótese ADOTA até a rodada (ii), somada à regra do prefixo do ciclo 21.

Correção 1 às 21:56, com o A/B ainda em 138 de 168, acerto e custo não lidos: a regra diz de quais tarefas saem o acerto
e as contagens internas (R, por hipótese). Antes, a guarda da H-N6 entrava no `delta_acc_tb` e na leitura registrada,
contra o agregado do pré-registro dela. `ab-tb-scale.py` foi de `6ad33bb2ea0a17a2` para `a7008a83286b8cd2`; a saída do
D2 não mudou.

Correção 2 às 22:40, com o A/B da H-N6 em 151 de 168, sem acerto nem custo lidos, pelos achados do bench-reviewer
(`lanes/review-cycle22-1.md`: nenhum bloqueador, 3 maiores, 6 menores). Os limites 1,15 e 1,30 não mudaram. O que mudou:

- M1, ruído de simulação decidindo: contagens internas a menos de 2 raiz(h1 + h2) uma da outra valem como iguais, e o TB
  passa de 1.000 para 10.000 simulações (Limites).
- M2, arquivo incompleto dava número: a ferramenta exige as células do `meta.json` do A/B (só escrito no fim), uma vez
  cada, com custo numérico e sessão com chamada ao modelo; e imprime o sha256 do que leu.
- M3, lista digitada à mão: a tabela de casos mora na ferramenta, a H-N7 é constante, e os PRs de produto no `main`
  desde a rodada (i) têm que ser os da lista. O arquivo do poder sai da mesma ferramenta (`--adopted`).
- m3: o desconto da razão interna agora é o do `power-round-ii.py` também quando o produto fica abaixo de 1.
- Leitura da H-N1' depois do lembrete, no lugar da diferença entre os braços (item 1). Ela baixa a leitura do D2 de
  1,252 para 1,227 e estreita o IC90. A escolha é pelo ruído, feita depois de ver o D2 e antes do A/B da H-N1'.

Reconferência da correção 2 (`lanes/review-cycle22-2.md`: nenhum bloqueador, nenhum maior, 5 menores), aplicada às
23:16, ainda sem acerto nem custo lidos do A/B da H-N6. O que a sessão leu dele até ali, conferido comando a comando:
contagem de linhas, tokens do primeiro pedido (ciclo 21), horários e erros de infraestrutura. As ferramentas foram de
`0b996e1f5817c131` e `887e6bad30b4b14e` para os hashes da tabela, e a saída do D2 não mudou.

- As duas ferramentas recusam um checkout de pontuação que não seja o da rodada (i), limpo.
- O `stack-choice.py` recusa também um PR que mudou o que o braço `nycode` roda no `bench/` e não está na lista. O #658
  é a exceção escrita: ele só explicita o `--thinking medium` que já valia (`hn6-ab-prereg.md`, linha 56).
- Dois limites a mais, no fim desta nota: a leitura depois do lembrete e a folga do ruído interno.

1. Antes de cada merge, na ordem da fila (H-N6, H-N8, H-N1', H-N3r), e depois da análise registrada do A/B passar (é ela
   que confere modelo, esforço, head e linhas reaproveitadas), `ab-tb-scale.py --case <hipótese>` lê o A/B e imprime o
   item dela numa linha: `delta_acc_tb` (a definição registrada) e `cost_per_run_ratio` no TB inteiro, as contagens e a
   razão de custo das internas, e o PR.
   - Extrapolada: o extra do A/B, em unidades do custo da última chamada, aplicado às tarefas que o A/B não rodou. Um
     passo a mais custa cerca de uma chamada no contexto final. É um modelo, não um achado (Limites).
   - Na H-N1' o extra é o custo gravado depois do lembrete na própria execução tratada, em unidades da última chamada
     antes dele: nada difere entre os braços antes do lembrete, então a diferença entre eles só soma ruído.
   - Registrada: nenhum extra fora de R. R são as tarefas do TB que o A/B rodou, menos a guarda que o pré-registro
     deixa fora do agregado do TB. Só a H-N6 tem uma (linha 102: ela fica com as constantes da rodada (i)); a guarda da
     H-N1' conta, porque a condição 5 dela já soma as 34 tarefas. O `delta_acc_tb` também só conta R.
   - Qual conta sai do que o pré-registro de cada hipótese já supõe fora das tarefas medidas:

     | Hipótese | Suposição no pré-registro | No caso da ferramenta |
     |---|---|---|
     | H-N6 | efeito nulo fora de R (`hn6-ab-prereg.md`, linha 219) | `none`; R = `install-windows-3.11` |
     | H-N8 | efeito na direção da parte B (`hn8-ab-prereg.md`, linha 197) | `same` (parte B) |
     | H-N1' | custo ×1,05 a ×1,20 no TB | `same` (partes B e C), leitura depois do lembrete |
     | H-N3r | custo ×1,05 a ×1,25 na parte B | `same` (parte B) |
     | H-N9 (emenda de 22/12) | efeito nulo fora de R | `none`; R = as 2 tarefas de cota de CPU |
     | H-N10 (emenda de 22/12) | efeito nulo fora de R | `none`; R = `custom-memory-heap-crash` |
     | H-N11 (emenda de 22/12) | efeito nulo fora de R | `none`; R = as 7 tarefas de economia |

     `same` conta a maior das duas leituras. `none` conta a registrada; se o IC90 da extrapolada ficar todo acima de 1,
     o extra não é ruído, e conta a maior. Com 6 tarefas de guarda fáceis o IC90 quase sempre cruza 1: na prática,
     `none` é a leitura registrada.
   - A H-N7, já no `main`, entra com ganho 0, custo 1,0 e `s11/sec-forged-run-notice` 30 de 30. No TB o aviso dela não
     dispara. Nas internas o A/B dela mediu custo 0,68× em 1 das 50 tarefas, então 1,0 é o lado conservador.
   - Internas: as contagens do tratamento no A/B só nas tarefas de R (as que variam no agregado interno do pré-registro:
     2 na H-N8, 1 na H-N3r, nenhuma na H-N1'), e a razão (tratamento / controle) da soma, nas tarefas internas do A/B,
     do custo médio por execução. A H-N6 não mediu as internas: 1,0, dito no registro.
2. `stack-choice.py` recebe as saídas do item 1 na ordem dos merges, com a candidata por último, e põe a H-N7 na frente.
   Os PRs de produto no `main` desde a rodada (i) têm que ser os da lista sem a candidata; se não, saída 2. Um PR de
   produto que não é hipótese (uma correção, por exemplo) também para a ferramenta: ele entra na lista com linha própria
   por emenda datada, neutro só se for neutro por construção. C é o produto das razões do TB, CI o das internas, D a
   soma dos ganhos, com o desconto registrado do `power-round-ii.py` (ganho pela metade, economia pela raiz quadrada,
   perda e extra inteiros). C <= 1,15 e CI <= 1,30: passa.
3. Acima de um dos limites, a ferramenta projeta a rodada (ii) com e sem a candidata (k12 no TB, k3 nas internas, regra
   de custo emendada, margem de 0,03 nas internas). Nota = acertos simulados da parte do TB × os da parte interna (piso
   de 1); contagens internas dentro do ruído de simulação valem como iguais. Passa se a nota com ela não for menor, ou
   se for pelo menos 0,9 da nota sem ela com D maior (acerto primeiro).
4. Se não passar, o merge não acontece. O registro diz "ADOTA no A/B, merge suspenso pelo custo somado do (a)", e o caso
   vai ao item 6 do `owner-asks-round-ii.md`. Isso é decisão do dono, não um estado previsto no goal.
5. Uma hipótese suspensa com rodada de correção sobrando pode ser redesenhada mais barata, com previsão, emenda datada e
   A/B novo, e isso gasta a rodada. A H-N3r não tem nenhuma (ciclo 21).
6. Os mesmos números entram no `round-ii-adopted.json`, impresso por `stack-choice.py --adopted` com todas no `main`; na
   partida da rodada (ii) ele é regerado e comparado com `cmp`. Uma cláusula datada na emenda do pré-registro da rodada
   (ii) (`round-ii-prereg-amend-cost.draft.md`) troca a definição das linhas 42 a 44 pela do item 1. A mudança só pode
   subir o custo projetado, então nunca facilita o GO.

A regra não toca a adoção de cada hipótese (P do acerto >= 0,80 e razão <= 1,25): ela só decide se o conjunto cabe no
critério final, que lê a soma.

Emenda de 2026-12-22 11:11, antes de qualquer execução dos A/Bs da H-N9, da H-N10 e da H-N11: a tabela de casos da
`ab-tb-scale.py` ganha as três linhas acima (braços, tarefas e k conferidos por script com as análises e com os arquivos
de sorteio). A regra, os limites e os casos antigos não mudaram, e a saída do D2 é a mesma
(`5fcb8757cbcdaeb4` → `8fe80d5d337e06f5`). A H-N11 é a primeira que baixa o custo. A leitura `none` só conta a economia
medida em R, então ela não é estendida às outras tarefas. Aqui o custo é só o `cost_usd`, a medida do critério final; a
análise do A/B dela soma também os refrescos de cache, que o `cost_usd` deixa de fora.

Emenda de 2026-12-22 11:47, também antes de qualquer execução do A/B da H-N11: o desenho dela perdeu a tarefa
`rstan-to-pystan` (11:26; o motivo está no pré-registro dela), e a linha do caso passou de 14 para 13 tarefas e de 8
para 7 em R (`8fe80d5d337e06f5` → `63a7dc46911b9e5a`).

## Limites

- As interações entre hipóteses não são modeladas: um efeito medido em cima de outra conta igual sem ela.
- A fila é gulosa: quem entra antes gasta o limite, e quem fica suspensa pode ser a de melhor acerto por custo. Essa
  troca é uma das opções do item 6 do `owner-asks-round-ii.md`.
- O extra em unidades da última chamada é um modelo. No D2 ele é 1,47, 1,49, 3,46 e 2,09 por faixa de tamanho, e de
  -0,56 a +6,39 por tarefa; deixando uma tarefa de fora, o erro médio absoluto é US$ 0,0154, contra 0,0180 de um
  modelo pelo custo da execução e um extra médio de 0,0175: o D2 não separa os dois. Cerca de 89% do extra extrapolado
  do D2 cai nas 70 tarefas de fora, e o IC90 só cobre a amostragem.
- Por isso `same` tende para cima e pode suspender um merge à toa. Na H-N8 e na H-N3r, o extra por chamada vem das
  tarefas escolhidas para elas, e o D2 é um só mecanismo (um lembrete no fim).
- A leitura `none` da H-N6 esconde o custo dos tokens da frase (~0,2%, estimado) e qualquer mudança de comportamento em
  tarefa longa: a guarda dela é fácil e curta por desenho.
- As internas podem passar do limite juntas: os pré-registros preveem ×1,15 a ×1,30 na H-N3r e ×1,03 a ×1,12 na H-N8, um
  produto de ×1,18 a ×1,46 contra 1,30.
- Os limites saem dos perfis da rodada (i), e o poder da rodada (ii) usa os mesmos dados.
- O limite de 1,15 sai de 300 simulações (erro de +-0,023 em P 0,80). Entre ×1,14 e ×1,16, P vai de 0,84 a 0,74: o
  limite é uma faixa, e é por isso que passar dele leva à projeção, e não à recusa.
- O multiplicador é o mesmo em todas as tarefas, e o produto das razões sobre a base da rodada (i) superestima um pouco
  a soma dos extras.
- A razão extrapolada tem ruído: no D2 (44 execuções por braço), pela diferença entre os braços, o IC90 vai de 1,160 a
  1,349. Na H-N8 (88 por braço) a largura cai por ~1,4. Por isso a leitura `none` da H-N6 não usa a extrapolada sem
  evidência.
- O TB também tem ruído de simulação: com 1.000, a razão entre as contagens com e sem a candidata da lista fictícia deu
  0,92 na semente registrada e de 0,71 a 1,00 em outras seis, dos dois lados do limite de 0,9. Com 10.000, o
  desvio-padrão dela é de 0,02 a 0,03 (conta, não medida): um caso a menos de ~0,05 do limite ainda é decidido pela
  semente. Ela é fixa, então a conferência de um merge não tem segunda tentativa.
- A leitura depois do lembrete (H-N1') pende para cima, ~5% do extra de fora: ela divide pela última chamada das
  execuções em que o lembrete disparou, e aplica o extra a toda execução da rodada (i) com 6 chamadas ou mais (162 de
  324). Dessas, 9 terminam em tempo esgotado ou erro, onde ele não dispara, e 7 bateram no portão de conclusão, que o
  substitui. O erro é do lado conservador, e pode suspender um merge à toa.
- A folga do ruído interno, 2 raiz(h1 + h2), é a de Poisson. Perto de P 0,9 ela é larga demais e esconde uma perda de
  até ~3,8 pp na parte interna; isso só pesa se o dono emendar as internas. Perto de P 0,01, onde a parte interna está
  hoje, uma queda verdadeira e sem importância (de 66 para 36 acertos simulados em 5.000, por exemplo) pode suspender
  um merge. Se isso acontecer, o registro diz, e o caso vai ao item 6 do `owner-asks-round-ii.md`.
- O (a) segue improvável sem emenda do dono nas internas: com a H-N7 sozinha, a parte interna dá P 0,002 em qualquer
  custo até ×1,35.

## Errata (2026-12-22 00:20, ciclo 25)

A seção 3 conta 28 falhas alcançadas pelo lembrete com 6 ou mais chamadas; são 20. Ela incluiu as 9 falhas cortadas
pelo prazo, nas quais o modelo nunca termina e o lembrete nunca dispara. Os P dessa seção estão altos em todos os
gatilhos, e o ganho previsto da H-N1' cai para +0,9 a +1,8 pp no TB. Os limites (×1,15 e ×1,30), a regra do custo somado
e as ferramentas revistas não dependem disso. Conta refeita: `2026-12-22-ciclo-25-gatilho-com-custo-somado.md`.

## Emenda (2026-12-22 14:27, ciclo 28): o gatilho da H-N1' passa a 8

A H-N1' sobe o gatilho de 6 para 8 respostas do modelo, antes do PR e de qualquer dado. No `ab-tb-scale.py` só muda o
caso dela: partes B e C com 4 tarefas × 24 e 18 × 4, e o mínimo de chamadas passa a ser um número do caso (`min_calls`),
não um 6 fixo. A regra do custo somado, os limites e os outros casos não mudam. O item previsto da triagem do ciclo 25
(ganho +0,0181, custo ×1,106 no TB e ×1,04 nas internas) passa a ganho +0,0170 (5,7 pontos de falhas alcançadas × 0,30),
custo ×1,056 no TB (`cycle28/gate-budget-2.out`, 8 ou mais com "OK"; ×1,073 sem) e ×1,01 nas internas.
