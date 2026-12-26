# Pré-registro: A/B da H-N15 (lembrete para o processo com caminho relativo), goal de 2026-12-17/18, ciclos 33 e 34

RASCUNHO de 2026-12-22 às 18:36, escrito antes de qualquer chamada paga do A/B e antes de o PR existir. Fecha quando a
cabeça do PR entrar nas ferramentas. Análise, sondas, fontes e previsões: `research/cycle33/` e `research/cycle34/`. O
sha256 deste arquivo e das ferramentas vai para o `lanes/status.md`; o texto vai para
`docs/bench/goal-2026-12-18/prereg/` no PR dos dados.

## O que muda

- PR da H-N15 (branch `feat/headless-left-running`, cabeça `7797ad7129f9e96288266790df5bfc703168602d`, base
  `fc9b1febe4`): na sessão headless de topo, quando um `bash` deixa rodando um processo que recebeu, por caminho
  relativo, um arquivo que o pedido escreve por caminho absoluto, o Nycode manda um `<system-reminder>` depois do
  resultado da ferramenta: iniciar de novo com o caminho do pedido, a não ser que isso perca ou repita trabalho. Uma vez
  por arquivo, só no Linux. `NYCODE_HEADLESS_LEFT_RUNNING=0` desliga.
- Hipótese: o modelo passa a imagem ao QEMU por caminho relativo porque entrou na pasta; o lembrete, no canal que ele
  aceita como confiável, faz com que reinicie com o caminho inteiro, logo no começo da execução.
- É a primeira rodada de correção da H-N6 (uma frase na descrição da ferramenta), reprovada em 2026-12-22 com 4 de 12
  contra 2 de 12. Lá, com caminho inteiro no processo passaram 6 de 7; com relativo, 0 de 17.
- Motivação, não evidência (a tarefa foi escolhida depois de ver os dados): nas 42 execuções guardadas do Nycode em
  `install-windows-3.11`, com caminho relativo no último comando passaram 4 de 34; com o inteiro, 5 de 8.
- O que já foi visto do efeito, sem medir acerto: em 40 estados guardados, a próxima mensagem reinicia o QEMU com o
  caminho do pedido em 0 (sem aviso), 5 (aviso dentro do resultado) e 40 (lembrete depois do resultado); com o texto
  final, 34. A sonda do aviso dentro do resultado tinha uma regra que mandava fechar a hipótese abaixo de 40%, e
  deu 12% (5 de 40). Depois de ler a documentação do provedor, que eu devia ter lido antes, escrevi uma regra nova antes
  da sonda dos canais: reabrir se o melhor canal chegasse a 70% (deu 40 de 40). É um desvio e vai no relato.
- Dano: sem dano grande em três casos fora do TB em que reiniciar perderia estado, repetiria trabalho ou pularia o
  script do usuário (24 de 24 nos dois braços: n = 8 por caso, no teto). Nesses casos o lembrete dobra ou triplica o
  custo da execução (US$ 0,004 para 0,012, por exemplo), porque ela é curta. Num quarto caso, feito para mostrar ganho,
  não houve ganho a mostrar.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante; cabeça nova exige emenda) mais um commit local
  (`ab-hn15-checkout.sh`, branch `diag/ab-hn15`, nunca enviado) com a suíte `ab_hn15` e um ajuste do agendador: com
  `BENCH_ONE_BATCH=1`, as mesmas execuções, na mesma ordem, vão num lote só, sem esperar o fim de cada repetição. Sem
  isso uma suíte de uma tarefa usa 2 contêineres por vez. Nada muda em tarefa, imagem, prazo, verificador, rede, preço
  ou métrica. Muda a companhia: até 6 contêineres da mesma tarefa pesada ao mesmo tempo, quando a rodada (i) misturava
  tarefas; é igual nos dois braços, e um tempo esgotado conta como falha. As recusas são as da H-N10
  (`hn10-ab-prereg.md`).
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento) e `nycode-left-running-off` (controle,
  `NYCODE_HEADLESS_LEFT_RUNNING=0`, o comportamento do `main`).
- Suíte `ab_hn15` (`hn15-suite.py`): só `install-windows-3.11`, k = 12 por braço, 24 execuções. Sem tarefas de guarda:
  pela regra do código entregue (que não conta o script de um interpretador), a varredura do texto dos comandos
  guardados (`research/cycle33/bg-rel-path.py --no-script`) acha o padrão no último comando desse tipo em 34 das 42
  execuções dessa tarefa e em 4 das outras 3.536. Nas outras tarefas os dois braços devem mandar os mesmos bytes; isso é
  estimado pelo texto dos comandos (o produto lê os processos, e veria também os que um script inicia) e não foi medido.
- Execução: `sota run --suite ab_hn15 --arms nycode,nycode-left-running-off --model claude-sonnet-5-5 --effort medium
  --k 12 --jobs 6 --no-early-stop --no-nycode-cache`, braços intercalados, modo de verificador da rodada (i), camada do
  dono congelada (overlay `4e2b061ce284eb72`), contas do bench fora do pool da sessão, espera pelo `wait-quiet.sh` com
  carga abaixo de 20, `sota audit` com `SCORE_INTEGRITY: PASS`, arquivo durável no fim. Unidade: `g18-ab-hn15`.
- Checagem de manipulação, antes de qualquer custo (`hn15-manip-check.sh`, sem tokens): o bundle contra o servidor
  falso, com um `bash` que deixa um processo com caminho relativo para um arquivo do pedido. O primeiro pedido dos dois
  braços tem de ser igual; o lembrete tem de vir uma vez, depois do resultado e nunca dentro dele, só no tratamento.

## Estatística

- Leitura primária: o agregado do TB 2.1 da rodada (i) (braço `nycode`, 81 tarefas, leitura registrada, tempo esgotado é
  falha) com a tarefa trocada pelo A/B: acerto = (69,500 + taxa do braço) / 81; custo = (US$ 6,515 + custo médio do
  braço) / 81; US$/acerto = custo / acerto (`hn15-ab-analyze.py --check-base`).
- Bootstrap: 20.000 reamostras, semente 20261225 (a análise é a da H-N10, com as constantes trocadas), as 12 execuções
  de cada braço com reposição, acerto e custo juntos; IC90 pelos percentis 5 e 95.
- NÃO MEDIDO (exit 2): as recusas da H-N10, mais o mecanismo, lido na mensagem `headless-left-running` do fluxo de
  eventos: o lembrete em qualquer execução do controle, em menos de 6 das 12 do tratamento, ou menos de 10 das 12
  execuções de um braço com saída de `bash` legível. Menos de 6 com o lembrete quer dizer que em 7 ou mais o modelo já
  usou o caminho inteiro, ou o mecanismo falhou.
- O que é um NÃO MEDIDO: não é adoção nem rejeição, e gasta uma das 2 rodadas de correção (regra da H-N10). A análise
  não mostra número nenhum, e um novo lançamento pede emenda com a causa, escrita antes de qualquer dado novo, e um
  `OUT` vazio.

## Regra de adoção

- ADOTA quando P(Δ acerto > 0) ≥ 0,80 e a razão pontual de US$/acerto do agregado ≤ 1,25 (caminho A do goal, ADR-0060).
  Senão, NÃO ADOTA.
- ADOTA: o PR segue para o `bench-pr` oficial sem waiver, a regra do custo somado do ciclo 22, a do prefixo do ciclo 21
  (adição prevista: 0) e o merge com CI verde. NÃO ADOTA: registro e fechamento; resta uma rodada de correção pela regra
  do goal, com emenda antes dos dados.

## Poder (`hn15-power.py`, exato; só a condição de acerto)

| Caso | Controle | Tratamento | k = 8 | k = 12 | k = 16 |
|---|---|---|---|---|---|
| previsto: 85% reiniciam e 0,73 desses passam | 0,21 | 0,65 | 0,757 | 0,898 | 0,961 |
| controle da rodada (i) | 0,25 | 0,65 | 0,687 | 0,849 | 0,932 |
| como no A/B da H-N6 (0,42 reiniciam) | 0,21 | 0,43 | 0,459 | 0,553 | 0,658 |
| controle melhor | 0,35 | 0,60 | 0,432 | 0,590 | 0,712 |
| sem efeito | 0,21 | 0,21 | 0,157 | 0,165 | 0,141 |
| dano | 0,21 | 0,10 | 0,041 | 0,042 | 0,022 |

O k = 12 é o menor da tabela com P(ADOTA) ≥ 0,80 nos dois casos previstos. Um A/B deste tamanho adota ~16% das vezes uma
mudança sem efeito; o `bench-pr` e a rodada (ii) são as barreiras seguintes. Tempo: ~2,4 h com 6 execuções ao mesmo
tempo; custo ~US$ 12.

## Desfechos

- Primário: a decisão acima.
- Descritivos, não decidem: acertos por braço com o IC90 da diferença; custo médio, parede mediana e tempo esgotado;
  execuções com o lembrete e acertos nelas; execuções cujo último comando que inicia o QEMU tem o caminho inteiro, e
  acertos nelas (estimado pelo texto do comando); carga da máquina em cada tentativa.
- Relato: qualquer texto cita x de 12 por braço com o IC90 e diz que ADOTA é decisão de gate sobre 1 tarefa de 81,
  escolhida depois de ver os dados; que antes do A/B só o reinício foi visto, em estados guardados, e o acerto nunca;
  que no caso feito para mostrar ganho fora do TB não houve; que uma linha no prompt faz o mesmo na sonda; e que a
  hipótese foi reaberta depois de uma regra de fechamento. Se o IC90 da diferença tocar zero, diz que a regra é a da
  ADR-0060 e que o ganho não foi mostrado. O agregado híbrido nunca é citado como resultado do TB.

## Previsão (escrita antes dos dados)

- Controle 1 a 4 de 12; tratamento 6 a 10 de 12. Lembrete em 11 ou 12 das 12 do tratamento e em nenhuma do controle;
  caminho inteiro no último comando do QEMU em 9 a 12 do tratamento e em 0 a 3 do controle.
- Custo por execução no tratamento 0,9 a 1,2 vez o do controle.
- Decisão prevista: ADOTA. O que mostraria que a ideia está errada: o caminho inteiro aparece e o acerto não sobe, isto
  é, a tarefa falha por outro motivo; ou o modelo ignora o lembrete na execução inteira, ao contrário da sonda.

## Desvios previstos

- Execução refeita por infraestrutura ou limite; suspensão ou troca de token no meio; carga alta. Tudo entra no
  registro.

## Emendas

- 2026-12-22 20:59, antes do PR, de qualquer chamada paga e de qualquer dado deste A/B:
  - uma linha no prompt de sistema ("Start a program that you leave running with full paths, as the request writes
    them.") também muda a decisão: 40 de 40 estados iniciam o QEMU com o caminho inteiro, contra 6 de 40 sem ela
    (`research/cycle38/`). O lembrete fica porque não soma nada ao prefixo e não age nas outras tarefas; a linha está na
    ADR-0068 como a troca mais simples, se sobrar prefixo;
  - da revisão do código (`lanes/review-hn15-code.md`: nenhum grave, 4 menores, 3 detalhes): o script depois de uma
    opção com valor (`python -W ignore server.py`) deixa de contar como arquivo do pedido;
  - dos achados da revisão das ferramentas irmãs (`lanes/review-hn13-tools.md`): a mensagem do lembrete no controle
    recusa o A/B em qualquer redação; o teste da redação lê o código da cabeça do PR e nunca pula; constantes da rodada
    (i) diferentes recusam; o ajuste do agendador no checkout tem o sha256 fixado; o run espera ter 25 GB livres no
    disco do Docker.
- 2026-12-22 23:46, antes de qualquer chamada paga e de qualquer dado deste A/B: **ele ganha duas formas de começar**
  (`wait-bench.sh`, 7 casos no `test_wait_bench.py`). A cada 5 minutos a espera olha uma de duas condições. Sem reserva,
  a regra registrada, com uma diferença: um gate, teste ou build só impede o começo se for deste repositório
  (`wait-own.sh`). Os das outras sessões do dono estão de pé quase o tempo todo (120 de 120 leituras em 12 min,
  `research/cycle31/other-vitest.out`) e já contam na carga, cujo limite não muda; com a regra antiga, este A/B não
  começaria nem com carga baixa. Se o dono reservar um dos dois blocos de 6 núcleos para o bench (`AllowedCPUs` em
  `user-1000.slice`), a carga média conta trabalho que não chega aos contêineres, e vale o que eles recebem: memória e
  swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de 1 CPU com a conta fixa em até 2,65
  s de CPU (2,38 a 2,50 s com a máquina folgada; 2,9 a 4,3 s carregada) e parede até 1,05 vez a CPU. Nada mais muda.
- 2026-12-23 03:44, antes de qualquer chamada paga e de qualquer dado deste A/B: **defeito de lançamento corrigido.** O
  script exporta um ajuste do agendador do bench (o lote único) e depois chama a checagem de chaves de braço, que recusa
  todo nome `BENCH_` que não conhece: o lançamento sairia com 2 antes de qualquer custo. A checagem agora roda sem os
  nomes que o próprio script exportou, iguais nos dois braços, e continua recusando os outros (`test_ab_drivers.py`).
  Achado num ensaio do lançamento (`helpers/rehearse-copy.sh`). Nada do desenho muda.
- 2026-12-23 04:05, antes de qualquer chamada paga e de qualquer dado deste A/B: **FECHADO.** PR #669 aberto com o gate
  verde, cabeça `7797ad7129f9e96288266790df5bfc703168602d`; a base e as diferenças de `packages/` e de `bench/` foram
  gravadas nas ferramentas por `helpers/fill-ab-consts.py`.

- **2026-12-23 09:26, antes de qualquer chamada paga e de qualquer dado deste A/B: início com o processador dividido.**
  - Às ~09:11 o dono pediu de volta o processador inteiro. Sem a reserva, a regra registrada espera a carga média de 15
    minutos cair abaixo de 20; com as sessões dele ela ficou entre 26 e 77 nas 276 medidas de 22/12.
  - Só quando não há reserva e a regra registrada recusa, vale o que os contêineres recebem (`wait-bench.sh`,
    `SHARED_LIMIT_S=4.6`): memória e swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de
    1 CPU com a conta fixa em até 4,6 s de CPU (2,4 s com a máquina folgada; 4,54 s na pior das 276 medidas) e parede
    até 1,10 vez a CPU. Isto é: um núcleo inteiro quando o contêiner pede, até 1,95 vez mais lento.
  - Por que serve aqui: as 3 aprovações guardadas do Nycode na tarefa deste A/B não passariam do prazo com todo o tempo
    de ferramenta 1,95 vez maior (`research/cycle43/slow-host.out`). Os braços vão intercalados, então o que sobrar de
    efeito é igual nos dois.
  - O que não se mediu: o acerto com o processador dividido. A carga no começo e no fim de cada etapa paga vai no
    relato, e a hora em que a reserva foi desligada também.

- **2026-12-23 09:49, antes de qualquer chamada paga e de qualquer dado deste A/B: correção da emenda das 09:26 (revisão
  de bancada).** A emenda das 09:26 fica sem efeito neste A/B: a única tarefa dele roda perto do prazo, e com o fator
  certo (2,14; a regra aceita 4,6 s de CPU com parede de até 1,10 vez a CPU) 1 das 3 aprovações guardadas se perderia
  (`research/cycle43/slow-host.out`). A H-N15 começa só com a reserva ligada ou pela regra registrada (carga de 15
  minutos abaixo de 20).

- **2026-12-23 14:10, antes de qualquer chamada paga e de qualquer dado deste A/B: ele também pode começar com o
  processador dividido** (`SHARED_LIMIT_S=4.6` em `wait-bench.sh`, a regra que a H-N19 e a H-N11 já tinham). Revisão de
  bancada pendente; se ela recusar, esta emenda cai antes do lançamento.
  - O que mudou: a máquina reiniciou às 12:39 e a reserva de CPU acabou, como o dono queria. A regra registrada (carga
    de 15 minutos abaixo de 20) não se cumpre com as sessões dele: a carga ficou entre 26 e 77 nas 276 medidas de 22/12
    e entre 45 e 76 desde o reinício. Mantê-la é não medir.
  - **A rodada (ii) vai rodar nas mesmas condições** (emenda da regra de começo dela,
    `round-ii-prereg-amend-start.draft.md`). Medir este A/B num processador reservado diria quanto a mudança vale numa
    máquina que a rodada não terá.
  - O custo, dito antes: `install-windows-3.11` roda perto do prazo. Com todo o tempo de ferramenta 2,14 vezes maior (o
    pior que a sonda aceita), 1 das 3 aprovações guardadas se perderia (`research/cycle43/slow-host.out`); a correção
    das 09:49 tinha deixado este A/B fora da regra por isso, quando ainda havia reserva a esperar. O efeito medido tende
    a sair menor que o verdadeiro nos dois braços.
  - Os braços vão intercalados por tarefa e recebem o mesmo processador, então a adoção falsa não aumenta; o que pode
    aumentar é a rejeição de um efeito verdadeiro. A carga no começo e no fim de cada etapa paga vai no relato. Regra de
    adoção, k, semente, vetos e previsões não mudam: as previsões foram feitas para um processador inteiro, e um erro
    delas para menos conta como erro.
  - A regra é olhada a cada 60 s, e não a cada 300 (`POLL_S=60` na linha de lançamento): com as sessões do dono, a
    memória e as sondas mudam em segundos, e as condições são as mesmas.
- 2026-12-23 18:34, antes de qualquer chamada paga e de qualquer dado deste A/B: `JOBS` sobe de 6 para 8 contêineres ao
  mesmo tempo (`--jobs 8`, pois a tarefa única usa 2 CPUs por contêiner; ritmo de token `HOURS_R=0,083`), a pedido do
  dono de 2026-12-23 18:13 ("paralelize ao máximo"). Na rodada (i), os contêineres usaram menos de 1 GB de RAM e ~4 CPUs
  no total quando 6 rodaram juntos. Os dois braços continuam intercalados, então a carga é a mesma para ambos. Tempo
  esperado (`research/cycle49/pack-ab.out`, 11,8 h de execuções): ~1,5 h com 8 (contra 2,0 h com 6 e 1,0 h com 12). Nada
  mais muda (k, semente, suíte, orçamento, regra de adoção, `BENCH_ONE_BATCH`, `SHARED_LIMIT_S`, `POLL_S`).
