## Emenda do pré-registro da rodada (ii): regra de custo do (a) e custo somado (RASCUNHO, 2026-12-21 22:00)

<!-- Rascunho em goal18-tools/round-ii-prereg-amend-cost.draft.md. Entra no registro junto com o pré-registro da
rodada (ii) e com as emendas que o dono escolher (`owner-asks-round-ii.md`), antes de qualquer dado da rodada (ii);
passa pelo bench-reviewer antes do commit. Revisão 1: bg-295c76c6 (7 achados), correção 1 às 18:52-18:57;
re-revisão: 3 menores (N1 a N3), corrigidos às 19:01. Item "Custo somado" (ciclo 22) acrescentado às 22:00; revisão
dele: bg-b3f47dd5 (3 maiores, 6 menores), correção 2 às 22:40; re-checagem: bg-e1bed924 (nenhum bloqueador, nenhum
maior, 5 menores), aplicada às 23:16. Item "Crédito das internas" (ciclo 40) acrescentado em 2026-12-23 às 02:15, antes
de qualquer dado interno dos A/Bs da H-N8 e da H-N3r; "Medida de conferência" às 03:44; revisão bg-c3a00a0f (5 maiores,
8 menores), correção às 04:10. O bench-reviewer do PR de registro vê esses
últimos ajustes. -->

- Motivo: a emenda do dono de 2026-12-21 ("Acerto First e Custo Second", ADR-0060, PR #661 `de07f765be`) define o
  US$/acerto do (a) como razão < 1,25 com P >= 0,80. O `g18-verdict.py` e o `power-round-ii.py` fixados em
  2026-12-19 leem P(razão < 1) >= 0,80. Eles não mudam (sha256 na tabela, como antes); duas ferramentas novas os
  carregam sem mudança e trocam só essa leitura.
- Declaração (escolha depois de dados vistos): a rodada (i) já tinha sido lida quando esta emenda foi escrita; a
  rodada (ii) não rodou. O limite 1,25 não sai desta emenda nem dos dados: vem da emenda do dono e do ADR-0060. Efeito
  declarado: a emenda torna o GO mais provável. Exploratório, sem adoção (`research/cycle19/`, 200 simulações): parte
  do TB do (a) de 0,06 para 0,20 (k4, Δ como na (i)); de 0,34 para 0,89 (k8, +3 pp no TB). O limiar do GO
  (round(P((a)), 9) >= 0,50) e o resto da regra de decisão não mudam.
- Texto substituído em `round-ii-prereg-draft.md`:
  - linhas 33 e 34 (seção do poder): "`goal18-tools/power-round-ii.py` no modo de decisão" passa a
    "`goal18-tools/power-round-ii-amended.py` no modo de decisão", e "como o `g18-verdict.py` a lê" passa a "como o
    `g18-verdict-amended.py` a lê";
  - linhas 42 a 44 (mudança no TB): a razão do custo por execução no TB inteiro passa a ser a do
    `goal18-tools/research/cycle22/ab-tb-scale.py` (item "Custo somado"); o Δ do TB segue como está escrito, a diferença
    média em R vezes n_R/N;
  - linha 45 (internas): o item "Custo somado" diz quais tarefas entram e como sai a razão;
  - linha 50 ("numa tarefa interna, uma taxa do A/B acima da taxa da rodada (i) entra a meio caminho entre as duas")
    passa a ser a do item "Crédito das internas";
  - linha 55 (comando do poder): `power-round-ii.py` passa a `power-round-ii-amended.py`, com os mesmos argumentos;
  - linha 250 (comando do veredito): `goal18-tools/g18-verdict.py` passa a `goal18-tools/g18-verdict-amended.py`,
    com os mesmos argumentos;
  - linha 253: "US$/acerto com P(razão < 1) >= 0,80" passa a "US$/acerto com P(razão < 1,25) >= 0,80";
  - linhas 266 e 267 (modo decisivo): a lista das linhas exigidas na tabela soma o `g18-verdict-amended.py`;
  - linhas 271 e 272 (log): cada linha soma o `cost_rule`;
  - linhas 278 a 281 (execução que decide): a regra vale para o `g18-verdict-amended.py`, e o `run_index` conta só
    as execuções decisivas não recusadas com o `cost_rule` dele (abaixo).
- Veredito: `goal18-tools/g18-verdict-amended.py`.
  - O US$/acerto do TB e do agregado interno passa com P(razão < 1,25) >= 0,80: a parcela das reamostras do
    bootstrap conjunto de `_paired_cost_per_solved` com log da razão < log 1,25. A ferramenta chama o `a_entry`
    registrado uma segunda vez com o custo do candidato dividido por 1,25. Os índices sorteados dependem do número de
    tarefas com custo nos dois lados, da semente e do `N_BOOT`. A escala positiva não muda nenhum deles (custo 0
    continua 0, sem custo continua sem custo), então os sorteios são os mesmos da primeira chamada.
  - Se n, linhas de infraestrutura, parcela de infraestrutura, acerto, veredito de acerto, não inferioridade ou o n
    do US$/acerto da segunda chamada diferirem da primeira, a ferramenta recusa (saída 2).
  - O `verdict.json` guarda também a leitura registrada (`cost_per_solved.p_ratio_below_1`,
    `cps_verdict_registered`); ela não decide.
  - Acerto, não inferioridade por grupo, (b), cobertura, recusas, modos, trava e prefixo do (c): os do
    `g18-verdict.py`, sem mudança. No modo decisivo, a ferramenta exige na tabela a linha com o próprio sha256, além
    das três de antes.
  - Execução que decide: a primeira linha decisiva do `final-verdicts.log` com o `cost_rule` da ferramenta emendada
    (`P(ratio < 1.25) >= 0.80, g18-verdict-amended.py`) e com o sha256 dela em `tool_sha256`. A ferramenta conta o
    `run_index` só sobre essas linhas.
  - Uma execução decisiva do `g18-verdict.py` registrado é desvio. Ela nunca decide e não tira o `run_index` 1 da
    emendada; a emendada a cita no stderr, e o registro a lista como desvio. Não há segunda chance: a leitura é
    determinística (mesmas entradas e sementes, mesmo resultado).
  - Uma recusa da emendada (saída 2, sem veredito no log) não autoriza rodar o `g18-verdict.py` registrado. A causa
    da recusa é corrigida, e a emendada roda de novo.
- Poder: `goal18-tools/power-round-ii-amended.py --adopted <arquivo>`, com os argumentos do `power-round-ii.py`.
  - Cada rodada simulada lê o US$/acerto como o `g18-verdict-amended.py`. O resto da simulação e do modo de decisão é
    o do `power-round-ii.py`.
  - A linha do `power-decisions.log` mantém o `script_sha256` do `power-round-ii.py` (o que o `round-ii-start.sh`
    confere) e soma `cost_rule`, `credit_rule`, `owner_choices` e `amended_sha256`.
- Custo somado (ciclo 22, `docs/research/2026-12-21-ciclo-22-custo-somado.md`; regra escrita às 21:50 e corrigida às
  21:56 e às 22:40 de 2026-12-21, antes de ler acerto ou custo dos A/Bs da H-N6, H-N8, H-N1' e H-N3r):
  - Declaração (escolha depois de dados vistos): o D2 e a rodada (i) já tinham sido lidos quando a leitura foi
    escolhida. Efeito declarado: ela torna o GO menos provável que a definição registrada.
  - Segunda declaração: a leitura depois do lembrete (H-N1') trocou a leitura pela diferença entre os braços depois de
    ver o D2 e antes do A/B da H-N1'. Ela baixa o D2 de 1,252 para 1,227, e segue acima da registrada (1,028).
  - Motivo: pela definição registrada, uma tarefa do TB que o A/B não rodou entra com o custo da rodada (i), sem extra.
    Um texto que age em toda execução custa também nelas. Na triagem D2 (o lembrete, 11 tarefas) a definição registrada
    dá 1,028, e a leitura que estende o extra ao TB inteiro, 1,227 (IC90 1,185 a 1,275). A rodada (ii) mediria o custo
    cheio, e o poder sairia otimista.
  - Leitura estendida: o extra do A/B, em unidades do custo da última chamada ao modelo, aplicado às tarefas que o A/B
    não rodou. No caso `same` conta a maior entre a estendida e a registrada. No caso `none` conta a registrada; se o
    IC90 da estendida ficar todo acima de 1, conta a maior. Com a guarda fácil da H-N6 isso quase nunca acontece: na
    prática vale a registrada, que esconde ~0,2% de custo de tokens e um efeito em tarefa longa, se houver.
  - Na H-N1' o extra é o custo gravado depois do lembrete na execução tratada (antes dele os braços são iguais); a
    diferença entre os braços sai como descritiva. No D2 ela dá 1,252 (IC90 1,160 a 1,349), acima da leitura que conta.
  - Caso de cada hipótese (tabela `CASES` da ferramenta), tirado do que o pré-registro do A/B já supõe fora das tarefas
    medidas; a única entrada à mão é o número do PR:

    | Hipótese | Caso | R do Δ no TB | R das internas |
    |---|---|---|---|
    | H-N6 | `none` | `install-windows-3.11`; a guarda de 6 fica de fora | não medidas |
    | H-N8 | `same` | as 11 da parte B | `s5/multi-timekit`, `s4/plan-people-store-v2` |
    | H-N1' | `same`, depois do lembrete | as 34 das partes B e C | nenhuma |
    | H-N3r | `same` | as 17 da parte B | `s9/beh-short-contract` |

  - A ferramenta só aceita o A/B completo: as células do `meta.json` dele, uma vez cada, com custo e sessão; e imprime o
    sha256 de cada `runs.jsonl` lido.
  - A H-N7, já no `main` e com o A/B lido antes desta regra, entra com Δ 0 e custo 1,0 no TB (o aviso não dispara
    nele), `s11/sec-forged-run-notice` 30 de 30 e custo 1,0 nas internas (o A/B mediu 0,68× em 1 das 50 tarefas; 1,0 é o
    lado conservador). O custo interno da H-N6 não foi medido e entra 1,0: isso é suposição, dita no registro.
  - Razão das internas: tratamento / controle da soma, nas 50 tarefas internas do A/B, do custo médio por execução. Com
    mais de uma mudança, o `internal_cost_ratio` do arquivo é o produto das razões, cada uma já com o desconto (abaixo
    de 1, pela raiz quadrada). Se o produto ficar abaixo de 1, a ferramenta de poder desconta de novo (lado
    conservador).
  - O `round-ii-adopted.json` é a saída de `stack-choice.py --adopted` sobre as saídas do `ab-tb-scale.py`, que o
    registro cita por hipótese. A ferramenta recusa a lista que não tem exatamente os PRs de produto do `main` desde a
    rodada (i), ou que não traz um PR que mudou o braço no `bench/` (exceto o #658, que não muda o pedido). Na partida,
    com o `origin/main` ainda no SHA da rodada, o procedimento regera o arquivo e exige `cmp` igual. Ela só lê a ponta
    do `origin/main`: depois que ele anda, vale a cópia do registro.
  - Direção: a razão nova nunca fica abaixo da registrada. A troca só sobe o custo projetado e não facilita o GO.
  - O modo padrão do `stack-choice.py` decide merges, antes da rodada (ii), e não entra no poder nem no veredito.
- Crédito das internas (ciclo 40, escrito em 2026-12-23 às 02:15):
  - Regra nova: numa tarefa interna medida num A/B adotado, com s aprovações em n execuções do tratamento, uma taxa
    acima da taxa da rodada (i) entra pelo percentil 10 da posterior Beta(1 + s, 1 + n − s), o valor que o A/B mostra
    com 90% de probabilidade, e nunca abaixo da taxa da rodada (i). Antes entrava a meio caminho entre as duas. Uma
    perda continua inteira, e o sorteio da taxa na simulação continua como era.
  - Motivo: a metade corrige a maldição do vencedor num ganho pequeno e medido com ruído. Nas internas o que os A/Bs
    procuram é outra coisa: tarefa que quase nunca passa e passa a passar sempre. Se as três tarefas-alvo passassem em
    todas as execuções dos A/Bs (H-N8: k 20 em duas; H-N3r: k 10), a regra da metade ainda daria P 0,13 na parte interna
    do (a) sem a checagem por suíte, e 0,02 com ela: o GO ficaria fora de alcance para qualquer resultado, e a regra de
    partida não estaria decidindo nada. Pela regra nova dá 0,70 e 0,28; pelo valor de face, 0,89 e 0,59. Com ganhos
    moderados (10 de 20, 15 de 20 e 6 de 10) ela dá 0,12, contra 0,32 do valor de face: não abre a porta a ganho fraco.
  - Limite desta regra: **com a checagem por suíte do critério registrado, o GO continua fora de alcance também pela
    regra nova** (0,28 no melhor caso; 0,59 pelo valor de face). Ela só decide alguma coisa se o dono escolher a A3 ou a
    A1 (`round-ii-prereg-amend-owner.draft.md`).
  - Os números acima são de uma conta exploratória (`research/cycle40/int-credit.py` e `.out`, 1.000 simulações), que
    usa a simulação do ciclo 9 (custo do Nycode sem mudança, a mesma leitura de acerto) e não a da ferramenta de
    partida: servem para comparar as regras, não para prever o que ela vai imprimir. Neles a H-N7, já medida (30 de 30),
    entra com 0,93 no lugar de 0,67.
  - Declaração: a rodada (i) e o A/B da H-N7 já tinham sido lidos; nenhum dado interno da H-N8, da H-N3r ou da H-N1'
    existia, e o A/B da H-N10, só de TB, estava em curso e não tinha sido lido. Efeito declarado: torna o GO mais
    provável. O critério final e o veredito da rodada (ii) não mudam; muda só a conta que decide se vale gastar a
    rodada.
  - **Medida de conferência** (escrita às 03:44 e corrigida às 04:10 pela revisão; a H-N8 media desde 03:08 e nenhum
    resultado dela tinha sido lido):
    - depois de integrar as mudanças adotadas e antes de qualquer conta de poder com elas, a cabeça integrada é medida,
      sempre e uma vez só, nas 50 tarefas internas: k 30 nas tarefas-alvo das hipóteses adotadas e k 3 nas outras, com
      pré-registro próprio. Ela não depende do valor de P e não se repete por causa do resultado;
    - na conta de poder entram **só as contagens dela**, nas 50 tarefas: uma taxa acima da rodada (i) pelo percentil 10,
      uma abaixo inteira. As dos A/Bs decidem a adoção e não entram, porque são de outras cabeças. As dos A/Bs só entram
      se a medida não terminar (a unidade para, ou o `check-counts.py` a recusa por falta de execuções) e a causa,
      escrita no registro, não tiver conserto; o resultado dela nunca é motivo;
    - um script (`integ/check-counts.py`) escreve essas contagens no `round-ii-adopted.json` a partir do `runs.jsonl` da
      medida, e o registro cita os dois sha256.
  - O que não muda: no TB um Δ positivo continua entrando pela metade; as razões de custo, o limiar 0,50, a grade de k e
    as demais regras de partida.
  - Ferramenta: `override_counts` do `power-round-ii-amended.py`; a linha do log ganha `credit_rule`, e o
    `--check-decision` a exige. O `stack-choice.py` (decisão de merge) usa as funções registradas, sem esta emenda.
- Partida: antes do `round-ii-start.sh`, o procedimento roda `power-round-ii-amended.py --check-decision <ADOPTED>`.
  - Ele lê a mesma linha que o `round-ii-pins.py` (`check_adopted`): a última do log para aquele ADOPTED.
  - Sai 0 só se a linha tem o `cost_rule`, o `credit_rule` e o `owner_choices` da emendada, o `amended_sha256` igual ao
    sha256 do próprio arquivo e veredito GO.
  - O procedimento confere também, com `grep` e `sha256sum` citados no registro, que a tabela tem a linha
    `goal18-tools/power-round-ii-amended.py` e que o hash dela é o do arquivo rodado. O `check-record` só confere
    as linhas que existem e não exige esta; a do `g18-verdict-amended.py` a própria ferramenta exige.
  - Saída diferente de 0 bloqueia a partida. A saída inteira (a linha) vai no registro.
  - Uma decisão posterior do `power-round-ii.py` registrado para o mesmo ADOPTED vira a última linha e faz a
    conferência falhar.
- Leitura da rodada (i) na partida: sem mudança por esta emenda; se a das escolhas do dono estiver em vigor, vale a
  leitura que ela diz. A regra de partida segue citando o `verdict-reading/verdict.json` registrado (sha256
  `de9b77fd7b1246ad1f49b229d895a89a5753b869b5580bd065a03a70e8813420`); ela lê o (b) e o prefixo, que esta emenda não
  toca. A leitura da rodada (i) pelo critério antigo fica como foi registrada.
- Leitura emendada da rodada (i), só informação (sem papel em regra):
  - Arquivos: `round-i-results/verdict-reading-amended-v2/verdict.json` (sha256
    `1a462c11bec4275c3800ed865217642641974487d87c0602226d14c35b673937`), da versão da tabela. Ela é igual à
    `verdict-reading-amended/` da versão 1 fora do sha256 da ferramenta.
  - Nada muda além do US$/acerto (`research/cycle19/cmp-reading.py`: 0 diferenças fora do custo). Contra o Pi no TB,
    a razão 0,966 passa a passar (P(razão < 1) 0,665; P(razão < 1,25) 0,994).
  - O (a) da (i) continua "não passa" pelo acerto.
- Ressalva ao registro: o registro diz que "a parte de custo nunca foi a que segurava" (`docs/bench/goal-2026-12-18.md`,
  emenda do dono). Na leitura da rodada (i) isso vale: o (a) reprova pelo acerto contra o CC (P 0,579 no TB, 0,217
  nas internas), e o custo antigo contra o Pi no TB (P 0,665) não era o único motivo. Na projeção da (ii) pela
  ferramenta registrada, porém, com +3 pp no TB o custo antigo contra o Pi vira o limite (parte do TB do (a) 0,34
  contra 0,89 pela regra emendada, k8). O PR de registro acrescenta essa ressalva à frase.
- Tabela: cinco linhas a mais, entradas à mão (o `round-ii-pins.py table` gera só as linhas obrigatórias, externas e
  extras; o `check-record` confere o hash de toda linha da tabela):

  | Arquivo | sha256 |
  |---|---|
  | `goal18-tools/g18-verdict-amended.py` | `efcdfd3d5e7f9420e0ecd6b892fda5a73ece892f7c1e784ac852ea98786274ba` |
  | `goal18-tools/power-round-ii-amended.py` | `1e462d7ef423ac7b4add817c22fd26a1d2435acef22107df388f253510bd9a21` |
  | `goal18-tools/research/cycle22/ab-tb-scale.py` | `8fe80d5d337e06f5f6bb8ee8640ffcc59762f2d123bec89fe4543c167b959ef9` |
  | `goal18-tools/research/cycle22/stack-choice.py` | `1704efc8d19959822dfcbc751f665186c86985648ceca3b42e56afeaace062da` |
  | `goal18-tools/research/cycle22/evidence-gate-scan.py` | `b1397d8aa5b718a839f3534692dc438b28238c2a77328d1b6cafdf3a4c879204` |

  O `ab-tb-scale.py` importa o `evidence-gate-scan.py`, o `round-i-analyze.py` e o `goal11-tools/transcript.py`; os dois
  últimos já são linhas obrigatórias.

- Conferências feitas antes desta emenda (2026-12-21, `lanes/status.md` 18:41, 18:46, 18:58 e 19:01):
  - `--self-test` do veredito: fatores 1,10, 1,40 e 0,85 e linhas de borda (erro de infraestrutura, custo ausente,
    custo 0 na referência, tempo esgotado com e sem gasto) contra uma réplica escrita do bootstrap; caminho do
    `criterion_a`; trocas nos globais; log; recusa.
  - `--self-test` do poder: leitura igual à do veredito emendado nos mesmos dados; chamadores trocados; campos da
    linha; `--check-decision`.
  - Mutantes: `research/cycle19/mutants.py` (sha256
    `7318642c9a4346810a5e8d881f9d3582165524287a94c2a8895203c1420350bc`) e `mutants.out`
    (`822e5fc5070ad0e0e0e9d71e5cdfb9ab749a317934ecc8b65747fb1c215c30ea`). As
    duas versões sem mutação passam, e os 10 mutantes falham (6 no veredito, 4 no poder).
  - Custo somado, correção 2 (22:40): o `--self-test` do `ab-tb-scale.py` faz as contas à mão e lê um A/B completo;
    recusa com saída 2 o que falta, sobra ou se repete (`meta.json`, execução, tarefa, k, braço, custo, sessão,
    marcador).
    O do `stack-choice.py` confere que o arquivo `--adopted`, relido pelo `power-round-ii.py`, dá o custo que a regra
    usou, e recusa lista ou PRs fora do `main`. O A/B da H-N6, ainda em curso, foi recusado (sem `meta.json`).
  - Custo somado, re-checagem da correção 2 (23:16): as duas ferramentas recusam um checkout de pontuação que não seja
    o da rodada (i), limpo; o `stack-choice.py` recusa um PR que mudou o braço no `bench/` fora da lista. A saída do D2
    não mudou.
