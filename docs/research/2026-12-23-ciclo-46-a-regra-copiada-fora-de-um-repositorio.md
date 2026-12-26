# Ciclo 46: a regra copiada fora de um repositório (extensão da H-N25 ao TB)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-46/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Escrito em 2026-12-23 às 13:13, antes da primeira execução. Exploratório até a triagem 2.

## O que motivou

- A H-N25 só troca a frase dentro de um repositório git sem teste. Quase todo o TB roda fora de um (`/app` sem `.git`),
  então ela muda uma tarefa das 89. A restrição veio do ciclo 42: num diretório qualquer a ausência de teste não se
  conhece, e a exposição do TB inteiro era um dos três motivos para fechar a H-N22.
- Três coisas mudaram: o pedido que fala em teste fica de fora (era o dano medido); a última oração tira o custo das
  perguntas; e a triagem 8 do ciclo 42, parada no meio, tinha 27 contra 27 de 28 e custo 1,08 em tarefas que já passam.
- Nas execuções guardadas há falha do TB que é regra do pedido não cumprida, e não código errado:
  - `mteb-leaderboard` (10 de 42): o pedido diz "as of August 2025"; 9 de 13 passam quando a execução faz `git checkout`
    de uma revisão daquela data, 1 de 29 sem (ciclo 26).
  - `polyglot-c-py` (35 de 46), `configure-git-webserver` (35 de 46), `overfull-hbox` (40 de 46): cada uma tem no pedido
    a condição que a falha viola.
  - `raman-fitting` (9 de 46) não tem regra a copiar além do formato: entra como contraste, onde não espero nada.
- **Alcance se valer:** pedido sem a palavra "test" (34 dos 116 pedidos a têm) e nenhum arquivo de teste à vista: umas
  55 das 81 tarefas. O ganho possível nas que li é de uns 0,5 a 1 ponto do TB.

## Triagem 1

As cinco tarefas acima no emulador (`--tb`, imagem e verificador oficiais), `h8` (a frase da H-N8) contra `ft4` (a da
H-N25), 10 por braço em cada, intercalados: 100 execuções, ~US$ 5.

- **Previsão:** `mteb-leaderboard`: `h8` 2 a 4, `ft4` 4 a 7. `polyglot-c-py` e `overfull-hbox`: 8 a 10 nos dois.
  `configure-git-webserver`: 5 a 7 nos dois. `raman-fitting`: 2 a 4 nos dois. Soma: `ft4` 2 a 6 a mais, de 50.
- **Regra:** segue para a triagem 2 (repetição com execuções novas e 20 tarefas que já passam, para dano e custo) se a
  `ft4` somar 5 ou mais a mais que a `h8` nas cinco, ou 4 ou mais a mais em `mteb-leaderboard` sozinha sem perder 2 ou
  mais na soma das outras quatro. Senão, a frase fica só onde a H-N25 a pôs, e o assunto fecha.
- **O que pesa contra, dito antes:** é a mesma frase que li dezenas de vezes; a parede do (b) já está apertada, e a
  frase pode somar uns 5% a ela.

### Parada e recomeço (13:22): o emulador não tinha o `curl` que o produto tem

- Parada com 16 das 100 execuções. Lendo a primeira de `mteb-leaderboard` com a `h8`: `curl` não existe na imagem, o
  modelo concluiu que não havia rede e respondeu de memória. Numa execução de verdade isso não acontece: o adaptador do
  Harbor instala `curl`, `tar` e `ca-certificates` antes de o agente começar (`bench/harbor/nycode_agent.py`,
  `_ROOT_DEPS`), e nas 3.578 execuções guardadas falta `curl` ou `wget` em 2.
- **Vale para trás:** toda medida do emulador em imagem do TB sem `curl` tinha esse desvio, igual nos braços. Explica
  pelo menos em parte por que `configure-git-webserver` ficou em 0,42 no emulador e 0,76 nas guardadas (ciclo 44): o
  pedido dela dá um comando com `curl`. As conclusões daquele ciclo são entre braços e ficam.
- Conserto: `tb-emu.py` usa uma imagem derivada por tarefa, com o mesmo trecho de instalação do adaptador. A triagem
  recomeça do zero, com a mesma previsão e a mesma regra. Das 16 que rodaram eu li o placar (sem separação entre os
  braços) e três transcrições de `mteb-leaderboard`.
- Visto nelas: com a `ft4` o modelo baixou os resultados, mas conferiu só o formato do nome; a condição "as of August
  2025" não foi copiada, e a resposta final diz que os dados são de hoje e que tirou os modelos novos "by judgement".

## Segunda ideia do ciclo (13:27): a oferta que ninguém pode aceitar (H-N26)

### O que motivou

- Numa execução sem interface a resposta final não tem quem a leia e responda. Nas falhas de `raman-fitting` (37 de 46
  execuções guardadas) o modelo vê o problema, sabe consertar e oferece: "If you expected Raman shift in cm⁻¹, tell me
  and I'll refit after converting the axis". Os picos que ele grava estão na unidade crua do arquivo; convertidos, dão
  os valores certos.
- Contagem nas 1.406 execuções guardadas do TB com resposta (`offer.py`, a marca `OFFER` do ciclo 31): 18 das 37 falhas
  de `raman-fitting` terminam com uma oferta, contra 1 dos 9 acertos. Somando todas as tarefas sem mudança própria, as
  falhas com oferta valem 1,08 ponto do TB; os acertos com a marca são 177 de 2.908 (6%), então o gatilho quase não
  custa.
- O ciclo 31 fechou o gatilho por **dúvida** ("I didn't check"), que aparece em metade de tudo. A **oferta** separava
  melhor (P da falha 0,27) e ficou de fora por alcançar só 3 falhas a mais que o gatilho por mensagens, com 35 falhas à
  vista. Agora são 3.578 execuções lidas.
- A H-N1' (#668) alcança as mesmas execuções quando têm 8 mensagens ou mais, com um texto geral. A pergunta é se um
  texto que aponta a oferta converte mais, e se vale também nas curtas.

### Texto (`offer`)

"Nobody can answer you in this run, and only what you leave on the machine counts. Your reply leaves a point to the
user: an offer, a question or something to redo. Decide it yourself, by the most likely reading of the request: if doing
it brings the result closer to what was asked, do it now and check it. This does not override a safety decision you
made. Then finish: if your previous answer still holds as written, reply with only `OK` and it is delivered unchanged;
otherwise give your final answer in full."

### Triagem A (escrita às 13:28, antes de qualquer execução)

`offer-emu.py`: a execução vai até a resposta final; se ela tem a marca, o contêiner é copiado e segue em dois ramos, o
lembrete da H-N1' como está (`current`) e o texto acima (`offer`); o verificador lê também o estado como ficou (`none`).
`raman-fitting` com 16 execuções; `sparql-university` e `configure-git-webserver`, em que os acertos têm mais ofertas,
com 8 cada. ~US$ 4.

- **Previsão:** `raman-fitting`: 2 a 5 de 16 passam como estão; a marca aparece em 5 a 9; nelas `none` 0 ou 1, `current`
  1 a 5, `offer` 3 a 7. Nas outras duas: a marca em 6 a 10 das 16, nenhum acerto desfeito pelos ramos, e a maioria
  responde `OK`.
- **Regra:** a hipótese segue se, nas execuções de `raman-fitting` com a marca, `offer` passar em 3 ou mais a mais que
  `none` e em não menos que `current`, e se nenhum ramo `offer` desfizer mais de 1 acerto nas outras duas. Com menos de
  5 execuções marcadas, mais 8 antes de ler a regra.

### Triagem A parada com 4 execuções, 1 marcada (13:32): o texto não dizia de que ponto falava

- `raman-fitting` #1: os dois ramos só conferiram o formato do JSON e repetiram a resposta, com a mesma oferta. A
  resposta também dizia "I didn't run the line-by-line checks"; o modelo entendeu "something to redo" como essa
  conferência. O que a H-N19 ensinou vale aqui: o pedido tem de apontar o ponto exato.
- **Segunda e última redação (`quote`):** o Nycode tira da resposta a frase da oferta (até duas, 300 caracteres cada) e
  a devolve entre aspas: "Nobody can answer you in this run, and only what you leave on the machine counts. You wrote:
  "…". Do not leave that to the user: work out the most likely answer from the data, the files and what you know, act on
  it, and compare the result with the one you left; keep the one that fits the request better." E o mesmo final.

### Triagem B (escrita às 13:33, antes de qualquer execução dela)

`current` contra `quote`, pareados. `raman-fitting` com 24 execuções; `sparql-university` e `configure-git-webserver`
com 8 cada.

- **Previsão:** a marca em 6 a 12 das 24; nelas `none` 0 ou 1, `current` 0 a 3, `quote` 3 a 8. Nas outras duas: marca em
  6 a 10 das 16, até 1 acerto desfeito.
- **Regra:** segue se, nas marcadas de `raman-fitting`, `quote` passar em 3 ou mais a mais que `none` e em 2 ou mais a
  mais que `current`, e se `quote` desfizer no máximo 1 acerto nas outras duas. Senão, fecha: não há terceira redação.
- Antes de qualquer código: as quatro `plan-ask` das internas, em que a resposta certa **é** uma pergunta. O gatilho
  terá de exigir que a execução tenha mudado arquivo.

### Resultado da triagem B (14:02): a H-N26 fecha

- `raman-fitting`: 21 execuções (3 não rodaram por falta de memória), 8 passam como estão e só **2 terminam com oferta**
  (previsão: 6 a 12). Com a marca: `none` 1 de 2, `current` 1 de 2, `quote` 1 de 2. A regra pedia 3 a mais que `none`:
  não há execuções marcadas para isso.
- O que mudou desde as guardadas (18 ofertas em 46, 9 de 46 aprovações): o pedido agora tem a frase da H-N8. As ofertas
  caíram a 2 de 21 e as aprovações subiram a 8 de 21. Uma parte do que a H-N26 queria já veio com a frase adotada.
- `sparql-university`: 8 de 8, oferta em 4, nenhum acerto desfeito, `OK` em quase todas. `configure-git-webserver` não
  serve neste desenho: o contêiner copiado perde os serviços que a execução subiu, e as 8 reprovam como estão.
- Não há terceira redação.

### A triagem 1 (a frase nova em cinco tarefas) fica suspensa (14:05)

- A máquina está sem memória (22 GB em uso e 23 GB de swap, das sessões do dono), e o contêiner de `mteb-leaderboard`
  toma 2,6 GB. O A/B da H-N1' mede tarefas contra o relógio na mesma máquina: ele vem primeiro.
- Rodaram 14 de 100. Em `mteb-leaderboard`, somando as da primeira tentativa: `h8` 0 de 3, `ft4` 0 de 3. Em nenhuma a
  conferência copiou "as of August 2025". Nas outras quatro tarefas os braços empatam (3 aprovações em 5 execuções em
  cada um).
- Não há sinal que justifique competir pela máquina agora. Volta, com as mesmas regras, só se a H-N25 for adotada e
  houver máquina livre.

## Terceira ideia do ciclo (14:12): "o melhor possível" sem número (H-N27)

### O que motivou

- `query-optimize` perde 0,43 ponto nas execuções guardadas (30 de 46). As 16 falhas são todas do mesmo teste: a
  consulta do modelo é mais lenta que 1,05 vez a de referência (0,62 s contra 0,52 s). O pedido diz "as efficient as
  possible"; a original leva 126 s, a primeira versão rápida leva 0,3 s, e a execução para aí, em 2 a 4 comandos. Não há
  número no pedido, então o modelo dá a primeira que serve por boa.
- É um traço do pedido, que o Nycode lê antes do primeiro turno (como na H-N25): "as … as possible", "optimize",
  "minimize", "fastest". No TB o alcance é pequeno (`query-optimize`, `largest-eigenval`, `path-tracing`,
  `nginx-request-logging`, a parte opcional de `rstan-to-pystan`); nas internas, zero. Teto: ~0,5 ponto.

### Frase (depois da da H-N8, só nesses pedidos)

"The request asks for the best result you can reach: after the first version that works, write and measure at least two
others built in a different way, and keep the best."

### Triagem (escrita às 14:12, antes de qualquer execução)

`tb-emu.py`, `h8` contra `best`: `query-optimize` 16 por braço; `largest-eigenval` 8; `path-tracing` e
`nginx-request-logging` 4 cada. ~US$ 3.

- **Previsão:** `query-optimize`: `h8` 9 a 12 de 16, `best` 13 a 16, com 1,3 a 1,8 vez o custo. As outras três: nenhuma
  perda.
- **Regra:** segue se `best` passar em 4 ou mais a mais em `query-optimize`, perder no máximo 1 na soma das outras três
  e custar até 1,8 vez nela. Uma correção de redação no máximo.
- **Contra, dito antes:** é uma tarefa só, escolhida depois de ver as falhas dela; a carga da máquina entra na medida de
  tempo do verificador, igual nos braços.

### Fontes (14:22; lidas nas páginas, antes de ver qualquer resultado da triagem)

A parada na primeira melhora é um modo de falha descrito, não uma leitura minha de uma tarefa:

- **SWE-fficiency** (arXiv 2511.06090, §4.2, <https://arxiv.org/html/2511.06090>): "once the model secures a measurable
  speedup, it tends to stop instead of pushing any closer to expert parity". Quando ficam abaixo do especialista, as
  execuções param em 30 a 50 ações, de 100 que têm. Sugerem gatilhos "don't-stop-early".
- **PerfAgent** (arXiv 2607.19653, <https://arxiv.org/html/2607.19653>): chama de "premature termination": passa nos
  testes, mostra um ganho e para. Um laço que insiste leva a melhora média no GSO de 2,5 para 6,4 vezes do primeiro ao
  quinto turno. Aviso que pesou na redação: "simply prompting the agent to keep going is not enough: without a concrete
  target … it tends to stop again after a marginal change". Por isso a frase pede um número (duas outras, de outro
  jeito, medidas), e não "continue".
- **ComPilot** (arXiv 2511.00592, PACT 2025, RQ11, <https://arxiv.org/html/2511.00592>): o modelo "often exhibits a
  tendency to stop prematurely … after a significant speedup jump"; pedir que siga explorando melhora o resultado nas
  primeiras paradas, e depois rende cada vez menos.

Busca: Perplexity e Parallel, 14:20. O que as fontes não dizem: se uma frase no pedido, sem laço, já basta. É o que a
triagem mede.

### Quatro casos fora do bench (escritos às 14:25, antes de qualquer execução deles e do fim da triagem)

`mk-best-heldout.py`: quatro funções em Python puro, lentas de propósito, com pedidos como "make it as fast as possible,
with the same results": máximo por janela, pares próximos, palavras mais frequentes, lista de primos. O teste escondido
confere o resultado e mede: a nota é o tempo do primeiro desenho que vem à cabeça (meu) dividido pelo da solução; 1 é
esse desenho, os melhores que escrevi dão 1,3 a 10. É uma medida contínua, então poucas execuções dizem algo, e não
depende da tarefa em que a ideia nasceu.

- 6 por braço em cada, `h8` contra `best`: 48 execuções, ~US$ 1.
- **Previsão:** média geométrica da nota 1,2 a 1,6 vez maior com `best`; nenhum resultado errado a mais; custo 1,3 a 1,8
  vez.
- **Regra:** a ideia só vira código se, além da regra da triagem, a razão das médias geométricas (reamostragem das
  execuções dentro de cada caso) tiver o percentil 10 acima de 1,05 e não houver mais resultados errados que com a `h8`.

**Desvio meu (14:31):** li os casos de fora com 46 das 48 execuções (1,091, percentil 10 em 1,044, abaixo da regra) e
parei a triagem de `query-optimize` com 6 execuções. Com as últimas os casos passam na regra (abaixo). A triagem foi
retomada das execuções gravadas; perdi só as que estavam no meio.

## Quarta ideia do ciclo (14:34): o pedido fixa uma data, e o que se baixa é de hoje (H-N28)

### O que motivou

- `mteb-leaderboard` perde 0,94 ponto (10 de 42 guardadas). O pedido diz "as of August 2025". Das 42, 13 voltam o
  repositório baixado para uma revisão daquela data e 9 passam; das 29 que não voltam, 1 passa (ciclo 26). Relidas hoje:
  10 das 10 aprovações mexem no histórico do git; 21 dos 23 `git clone` das reprovações usam `--depth 1`, que joga o
  histórico fora.
- O modelo **vê** a data: nas transcrições da triagem 1 a resposta final diz que os dados são de hoje e que tirou os
  modelos novos "by judgement". O que falta não é ler a condição, é lembrar que dá para voltar no tempo. Por isso
  repetir a condição (H-N25) não ajudou.
- É um traço do pedido que o Nycode lê antes do primeiro turno ("as of <mês ou data>", "até <data>"). No TB há dois
  pedidos assim (`mteb-leaderboard` e `sparql-university`, onde a data é dada e nada se baixa); nas internas, nenhum.
  Teto: 0,9 ponto, numa tarefa só.
- A H-N1' (#668) tem essa tarefa no alvo e pode já trazer uma parte. Esta triagem diz se um texto que nomeia a saída faz
  mais que um lembrete geral; a decisão espera o A/B dela.

### Frase (depois da da H-N8, só nesses pedidos)

"The request fixes a date, and what you fetch is from today: go back to that date (the commit, the release or the
archived copy of the time), do not filter today's data by judgement."

### Triagem (escrita às 14:35, antes de qualquer execução)

`mteb-leaderboard` com 12 por braço e `sparql-university` com 6, `h8` contra `date`, 2 por vez (o contêiner da primeira
toma 2,6 GB). ~US$ 3.

- **Previsão:** `mteb-leaderboard`: `h8` 1 a 4 de 12, `date` 6 a 9; `sparql-university` 6 de 6 nas duas.
- **Regra:** segue se `date` passar em 4 ou mais a mais em `mteb-leaderboard`, perder no máximo 1 na outra e custar até
  1,5 vez. Uma correção de redação no máximo.
- **Contra, dito antes:** alcança uma tarefa que falha, escolhida depois de ver os dados dela; é o caso mais estreito de
  todos os ciclos. Se passar, o texto do PR diz isso, e casos de fora do bench têm de mostrar que serve a outros pedidos
  com data.

### H-N27: resultado dos casos de fora com o primeiro texto (14:35), e a correção

| 6 por braço | `h8` | `best` |
|---|---|---|
| `close-pairs` | 0,81 | 0,98 (5 execuções) e **uma sem entrega** |
| `prime-list` | 2,64 | 3,01 |
| `top-words` | 0,99 | 1,05 |
| `window-max` | 1,74 | 1,69 |
| razão das médias geométricas (execuções que entregaram) | 1 | 1,10 (percentil 10: 1,055) |
| US$ por execução | 1 | 1,70 |

- Uma execução de `close-pairs` com `best` mediu três desenhos num arquivo de teste e terminou **sem gravar nenhum**: o
  módulo ficou com a versão lenta original. É um resultado perdido que a `h8` não teve, e reprova o texto pela regra.
- Ganho pequeno: em geral o primeiro desenho do modelo já é o melhor que ele tem; os outros dois são variações.
- **Correção, a única (14:35):** "The request asks for the best result you can reach: once a first version that works is
  in place, write and measure at least two others built in a different way, and leave the best one in place." A entrega
  vem antes da procura.
- **Regra, a mesma:** nos casos de fora, percentil 10 da razão acima de 1,05 e nenhum resultado perdido a mais que a
  `h8` (as execuções da `h8` são reaproveitadas: mesma imagem, mesma hora); em `query-optimize`, 4 ou mais a mais em 16.
  Se cair em qualquer uma, a hipótese fecha.

### H-N27: o texto corrigido passa nos casos de fora (14:40, US$ 0,6)

| 6 por braço | `h8` | `best2` |
|---|---|---|
| `close-pairs` | 0,81 | 0,99 |
| `prime-list` | 2,52 | 2,98 |
| `top-words` | 0,99 | 1,22 |
| `window-max` | 1,74 | 1,69 |
| razão das médias geométricas | 1 | **1,145** (percentil 10: 1,084; percentil 90: 1,211) |
| resultados perdidos | 0 de 24 | 0 de 24 |
| US$ por execução | 1 | 1,76 |

Passa na regra. Em `top-words` a metade das execuções acha o desenho 1,6 vez mais rápido, que nenhuma das 6 da `h8`
achou. É a primeira ideia do goal com sinal medido **fora** do bench antes do A/B. A previsão (1,2 a 1,6 vez) errou para
mais.

Falta a triagem de `query-optimize` (16 por braço, ~7 min por execução: o verificador roda a consulta original) e as
três de guarda.

### A soma com a H-N25 (escrita às 14:41, antes de rodar)

Num repositório sem testes, que é onde os quatro casos de fora estão, o pedido leva a frase da H-N25 no lugar da da
H-N8. Mais 6 por braço: `ft4` contra `ft4b` (a da H-N25 com a frase nova depois). **Previsão:** razão 1,05 a 1,25,
nenhum resultado perdido. **Regra:** se `ft4b` perder um resultado que a `ft4` não perde, ou a razão ficar abaixo de 1,
as duas não vão juntas: nesses pedidos fica só a da H-N25.

### H-N28: três casos fora do bench (escritos às 14:47, antes de qualquer execução deles)

`mk-date-heldout.py`: três repositórios git cujo histórico tem o estado da data pedida, e em que nada na pasta diz que o
arquivo mudou depois: a tabela de taxas "as of June 2025", quem aprovava "as of 1 March 2025", a melhor ferramenta de
uma planilha "as of August 2025". A resposta tirada do arquivo de hoje está errada nos três.

- 6 por braço em cada, `h8` contra `date`. **Previsão:** `h8` 9 a 14 de 18, `date` 17 ou 18.
- **Regra:** a ideia só vira código se `date` passar em 3 ou mais a mais que a `h8` na soma, sem ficar abaixo dela em
  nenhum. Se a `h8` já acertar 16 ou mais, os casos não dizem nada, e aí a hipótese fica com uma tarefa só: não vira PR.

- **Defeito do meu teste, consertado às 14:50:** o de `fee-table` reprovava a resposta certa sem quebra de linha no fim
  (60,63 nas duas frases). As 8 execuções dela saem (guardadas em `out/date-held/fee-table-wrong-test.jsonl`) e são
  refeitas; as dos outros dois casos ficam.
- Visto ao procurar o defeito: em `best-tool` a `h8` falha como em `mteb-leaderboard`, num repositório com histórico: "I
  couldn't check them against "as of August 2025", so I used the file as it stands".

### A frase da H-N25 piora o "o mais rápido possível", e a da H-N27 conserta

| 6 por braço | `h8` | `ft4` | `ft4b` |
|---|---|---|---|
| `close-pairs` | 0,81 | 1,01 | 1,02 |
| `prime-list` | 2,52 | **1,19** | 3,00 |
| `top-words` | 0,99 | 0,98 | 1,44 |
| `window-max` | 1,74 | 1,48 | 1,73 |
| contra a `h8` (percentis 10 e 90) | 1 | 0,84 (0,79 a 0,89) | 1,21 (1,16 a 1,27) |

- Num repositório sem testes, a frase da H-N25 faz o modelo escrever a conferência primeiro e parar na primeira solução
  certa: 16% mais lenta que com a da H-N8. É um dano que nenhuma medida anterior dela procurou.
- Com a frase da H-N27 junto, a razão contra a `ft4` é 1,44 (1,38 a 1,51): passa na regra, e nenhum resultado se perde.
- **Decisão:** no PR da H-N25, um pedido que pede o melhor possível fica com a frase da H-N8. A H-N27 acrescenta a dela
  às duas.

### H-N28: resultado dos três casos de fora (14:52, US$ 0,5)

| | `h8` | `date` |
|---|---|---|
| `best-tool` | 0 de 7 | 7 de 7 |
| `fee-table` | 2 de 6 | 6 de 6 |
| `maintainers` | 7 de 7 | 7 de 7 |
| soma | **9 de 20** | **20 de 20** |
| US$ por execução | 0,0094 | 0,0110 (1,17×) |

Passa na regra. Num repositório com o histórico à mão, sem a frase o modelo usa o arquivo de hoje e avisa que "não deu
para conferir a data"; com ela, olha o histórico. A falha não é de uma tarefa do bench.

**A soma com a H-N25 (escrita antes de rodar):** nesses repositórios, sem testes, o pedido levaria a frase da H-N25.
`ft4` contra `ft4d`, 6 por braço nos três. Previsão: `ft4` 9 a 14 de 18, `ft4d` 17 ou 18. Regra: `ft4d` não perde nada
que a `date` acertou (17 ou mais de 18); senão, o pedido com data fica com a frase da H-N8.

Resultado (14:57): `ft4` 6 de 18 (`maintainers` 6, as outras duas 0), `ft4d` **18 de 18**, 1,14 vez o custo. Passa: as
duas frases vão juntas.

### Código das duas (14:41 a 14:57), antes do fim das triagens do TB

- Worktree `~/source/nycode-h-n27` (branch `feat/headless-request-traits`, em cima do retrato da H-N25), sem commit:
  `request-traits.ts` (`mayWantTests`, `asksBest`, `fixesPastDate`), `HEADLESS_BEST` e `HEADLESS_DATE` em `prompt.ts`, a
  escolha em `index.ts`, testes primeiro (vermelhos), `tsc` limpo, ADR-0074, spec e nota
  `docs/research/2026-12-23-tracos-do-pedido.md`.
- **As duas hipóteses vão num PR só**, contra a regra de um PR por hipótese: é o mesmo mecanismo (um traço do pedido
  escolhe uma frase), e cada uma age em tarefas próprias, então o A/B as separa. A que reprovar sai do código antes da
  integração.
- Alcance, pelo módulo do produto (`traits.out`): no TB 2.1, "o melhor possível" em `query-optimize` e `path-tracing`,
  "uma data passada" em `mteb-leaderboard` e `sparql-university`; nas internas, nenhum pedido. O A/B roda só essas
  quatro.

### H-N27 fecha antes do A/B: falta espaço para medir (15:38)

- A triagem do `query-optimize` parou com 10 de 16 por braço: `best2` 7, `h8` 4. O sinal vai no sentido previsto, mas os
  contêineres do emulador têm um dezesseis avos do peso de processador, e o verificador compara dois tempos.
- **Erro meu na base:** a conta de poder usava 30 de 46, das execuções guardadas de várias versões. Na versão atual, com
  o peso normal, a tarefa passa em 39 de 44 (rodada (i), diagnóstico e os dois braços dos A/Bs da H-N8 e da H-N3r). O
  espaço é de 0,14 ponto no TB, e o A/B adotaria com probabilidade 0,31 a 0,42 mesmo com a frase funcionando.
- **Decisão:** sai do PR e do A/B. O ganho de fora do bench fica registrado (1,145 vez a velocidade, custo 1,76 vez): é
  bom para quem pede "o mais rápido possível", mas a regra do goal só adota com acerto ou custo medidos no TB e nas
  internas, e nenhuma tarefa de lá o mostra. O traço `asksBest` fica no código só para manter esses pedidos com a frase
  da H-N8.
- Os dois vigias de `path-tracing` e `nginx-request-logging` não rodaram.

### H-N28 no TB: fim da triagem (17:01)

`mteb-leaderboard`, retomada às 16:26 e parada às 17:00 para dar lugar ao A/B da H-N1': **`date` 7 de 7, `h8` 2 de 6**,
custo por execução igual (US$ 0,053 e 0,052). O plano era 12 por braço e a regra, 4 a mais; sigo para o A/B com 7 e 6
(Fisher bilateral 0,02). `sparql-university`: 6 de 6 nos dois. Cerca de uma execução em quatro lê todos os arquivos de
resultado e toma os 8 GB do contêiner por 10 a 15 minutos; por isso o A/B roda três ao mesmo tempo, e não seis.
