# Pré-registro: A/B da H-N19 (o resultado digitado volta uma vez para conferência), goal de 2026-12-17/18, ciclo 41

RASCUNHO de 2026-12-23 às 05:12, escrito antes de qualquer chamada paga do A/B e antes de o PR existir. Fecha quando a
cabeça do PR entrar nas ferramentas. Análise, triagem e fontes: `research/cycle41/`. O sha256 deste arquivo e das
ferramentas vai para o `lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no PR dos dados.

## O que muda

- PR da H-N19 (branch `feat/typed-result-check`, cabeça `d5861d03df6a5d701c4225bf6cfff967fe962835`, em cima da branch do
  #668): na sessão headless de topo, quando a execução ia terminar com um resultado que ela só digitou num arquivo
  (`echo`, `printf`, here-document) e nenhum comando dela rodou um programa, o Nycode devolve a vez uma vez com um
  pedido: refazer a conta com um programa, se um puder, comparar e corrigir o arquivo. `NYCODE_TYPED_RESULT_CHECK=0`
  desliga.
- Hipótese: nesses casos o modelo resolve de cabeça e confia. Relendo, ele confirma o erro; rodando um programa, acha.
- Motivação, não evidência (a tarefa foi escolhida depois de ver os dados): em `chess-best-move`, 39 das 46 execuções
  guardadas só digitaram a resposta (45 das 46 terminam com resposta, todas com menos de 8 mensagens), e 1 delas passou;
  das 7 que rodaram um programa, 6 passaram.
- O que já foi visto do efeito, no emulador (API real, ferramentas na imagem da tarefa, verificador oficial, sem o
  produto): a partir do mesmo ponto, 2 de 15 sem o pedido e 15 de 15 com ele em `chess-best-move`; 6 de 6 nos dois em
  `constraints-scheduling`; fora do TB, nas execuções em que ele dispara, 39 de 45 sem e 45 de 45 com ele. Duas redações
  foram medidas lado a lado, com o mesmo resultado.
- O PR leva também o conjunto do #668 (lembrete das execuções longas, volta da vez em 120 s), ligado nos dois braços.
  Ele só age em execuções de 8 mensagens ou mais e em esperas acima de 120 s, raras nestas três tarefas (2 das 129
  execuções guardadas delas que terminam com resposta), e age igual nos dois braços.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante; cabeça nova exige emenda) mais um commit local
  (`ab-hn19-checkout.sh`, branch `diag/ab-hn19`, nunca enviado) com a suíte `ab_hn19` e o ajuste do agendador da H-N13 e
  da H-N15 (`BENCH_ONE_BATCH=1`: as mesmas execuções, na mesma ordem, num lote só). Nada muda em tarefa, imagem, prazo,
  verificador, rede, preço ou métrica. As recusas são as da H-N10 (`hn10-ab-prereg.md`).
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento) e `nycode-typed-result-off` (controle,
  `NYCODE_TYPED_RESULT_CHECK=0`).
- Suíte `ab_hn19` (`hn19-suite.py`, sem sorteio): o alvo `chess-best-move` e, como guarda, as duas outras tarefas em que
  o gatilho dispara nas 3.412 execuções guardadas que terminam com resposta: `constraints-scheduling` (41 de 42) e
  `torch-tensor-parallelism` (3 de 42). k = 20 por braço, 120 execuções. Nas outras 78 tarefas os dois braços devem
  mandar os mesmos bytes; isso vem da varredura dos comandos guardados com o código do PR, não de uma medida. sha256 da
  suíte: `ff8be4ffaf1aa650d0e74809bf7071155d2846f4d7efb9816ef9e0349729ee6d`.
- Execução: `sota run --suite ab_hn19 --arms nycode,nycode-typed-result-off --model claude-sonnet-5-5 --effort medium
  --k 20 --jobs 6 --no-early-stop --no-nycode-cache`, braços intercalados, modo de verificador da rodada (i), camada do
  dono congelada (overlay `4e2b061ce284eb72`), contas do bench fora do pool da sessão, espera pelo `wait-bench.sh`
  (carga abaixo de 20, ou o processador reservado e duas sondas), `sota audit` com `SCORE_INTEGRITY: PASS`, arquivo
  durável no fim. Unidade: `g18-ab-hn19`.
- Checagem de manipulação, antes de qualquer custo (`hn19-manip-check.sh`, sem tokens): o bundle contra o servidor
  falso, com um `bash` que digita o resultado e outro que o calcula. O primeiro pedido dos dois braços tem de ser igual;
  o pedido de conferência tem de vir uma vez, como última mensagem da terceira chamada, só no tratamento e só no
  resultado digitado.

## Estatística

- Leitura primária: o agregado do TB 2.1 da rodada (i) (braço `nycode`, 81 tarefas, leitura registrada, tempo esgotado é
  falha) com o alvo trocado pelo A/B: acerto = (69,250 + taxa do braço) / 81; custo = (US$ 6,973 + custo médio do braço)
  / 81; US$/acerto = custo / acerto (`hn19-ab-analyze.py --check-base`). As tarefas de guarda não entram no agregado,
  nem no acerto nem na condição de custo; entram só no veto, e o custo delas (previsto em até 1,8 vez em
  `constraints-scheduling`) sai descritivo.
- Bootstrap: 20.000 reamostras, semente 20261225 (a análise é a da H-N10, com as constantes trocadas), as 20 execuções
  de cada braço com reposição, acerto e custo juntos; IC90 pelos percentis 5 e 95.
- NÃO MEDIDO (exit 2): as recusas da H-N10, mais o mecanismo, lido no fluxo de eventos: o pedido em qualquer execução do
  controle, nas três tarefas; em menos de 8 das 20 do tratamento em `chess-best-move`; ou menos de 18 das 20 execuções
  de um braço com saída de `bash` legível nessa tarefa; ou mais de 2 das 40 de guarda do controle sem fluxo legível.
  Menos de 8 quer dizer que em 13 ou mais o modelo rodou um programa por conta própria, ou que o mecanismo falhou.
- Um NÃO MEDIDO não é adoção nem rejeição, e gasta uma das 2 rodadas de correção (regra da H-N10).

## Regra de adoção

- ADOTA quando P(Δ acerto > 0) ≥ 0,80, a razão pontual de US$/acerto do agregado ≤ 1,25 e as aprovações do tratamento
  nas duas tarefas de guarda são mais que as do controle menos 3 (de 40 cada). Senão, NÃO ADOTA (caminho A do goal,
  ADR-0060).
- ADOTA: o PR segue para a integração com as outras adotadas, o `bench-pr` oficial sem waiver, a regra do custo somado
  do ciclo 22, a do prefixo do ciclo 21 (adição prevista: 0) e o merge com CI verde. NÃO ADOTA: registro e fechamento,
  no máximo 2 rodadas de correção com emenda antes dos dados.
- A H-N19 usa o código do #668. Se o conjunto dele não for adotado, ela entra com `harness.verifyReminder` e
  `harness.headless.longRun` desligados por padrão, e isso fica escrito no registro.

## Poder (`hn19-power.py`, exato; só a condição de acerto)

| Caso | Controle | Tratamento | k = 12 | k = 16 | k = 20 |
|---|---|---|---|---|---|
| previsto: controle como o guardado | 0,16 | 0,95 | 1,000 | 1,000 | 1,000 |
| controle como no emulador | 0,35 | 0,95 | 0,995 | 0,999 | 1,000 |
| controle como na rodada (i) | 0,50 | 0,95 | 0,964 | 0,985 | 0,996 |
| o pedido só resolve dois terços | 0,16 | 0,65 | 0,945 | 0,984 | 0,991 |
| sem efeito | 0,16 | 0,16 | 0,168 | 0,127 | 0,144 |
| dano | 0,16 | 0,05 | 0,020 | 0,013 | 0,011 |

Para a decisão bastava k = 12; o k = 20 vem do veto e da medida. Veto com k = 20: falso em 0,018 (taxas guardadas) a
0,095 (0,95 em cada); dispara em 0,73 se uma das tarefas cair a 0,8 e em 0,99 se cair a 0,6. Um A/B deste tamanho adota
~14% das vezes uma mudança sem efeito; o `bench-pr` e a rodada (ii) são as barreiras seguintes. Tempo: ~30 min; custo
~US$ 4.

## Desfechos

- Primário: a decisão acima.
- Descritivos, não decidem: acertos por braço com o IC90 da diferença; custo médio, parede mediana e tempo esgotado;
  execuções com o pedido e acertos nelas; execuções que rodaram um programa depois dele (um comando cuja primeira
  palavra, por uma divisão simples, está fora da lista de "olhar" do produto); a guarda tarefa a tarefa, com o custo;
  carga da máquina em cada tentativa.
- Relato: qualquer texto cita x de 20 por braço com o IC90 e diz que ADOTA é decisão de gate sobre 1 tarefa de 81,
  escolhida depois de ver os dados, e que o efeito foi visto antes no emulador. O agregado híbrido nunca é citado como
  resultado do TB. Se o IC90 da diferença tocar zero, o texto diz que o ganho não foi mostrado.

## Previsão (escrita antes dos dados)

- `chess-best-move`: controle 2 a 9 de 20; tratamento 17 a 20 de 20. O pedido em 12 a 19 das 20 do tratamento e em
  nenhuma do controle.
- `constraints-scheduling`: 19 ou 20 de 20 nos dois braços; o pedido em 18 a 20 do tratamento; custo por execução 1,4 a
  1,8 vez o do controle.
- `torch-tensor-parallelism`: 19 ou 20 de 20 nos dois; o pedido em 0 a 4.
- Razão de US$/acerto do agregado: 0,985 a 0,995. Decisão prevista: ADOTA.
- O que mostraria que a ideia está errada: o pedido chega e o modelo responde `OK` sem rodar nada, ou roda e troca uma
  resposta certa por uma errada.

## Desvios previstos

- Execução refeita por infraestrutura ou limite; suspensão ou troca de token no meio; carga alta. Tudo entra no
  registro.

## Emendas
- 2026-12-23 07:19, antes de qualquer chamada paga e de qualquer dado deste A/B: **FECHADO.** PR #671 aberto com o gate
  verde, cabeça `d5861d03df6a5d701c4225bf6cfff967fe962835`; a base e as diferenças de `packages/` e de `bench/` foram
  gravadas nas ferramentas por `helpers/fill-ab-consts.py`.
- 2026-12-23 07:33, antes de qualquer chamada paga: a checagem de manipulação digitava o resultado num arquivo de
  `/tmp`, que o código revisado do PR trata como nota do modelo; o ensaio do lançamento recusou. Ela passou a escrever
  num arquivo do projeto (`move.txt`), como a tarefa. Nada mais mudou.

- **2026-12-23 09:26, antes de qualquer chamada paga e de qualquer dado deste A/B: início com o processador dividido.**
  - Às ~09:11 o dono pediu de volta o processador inteiro. Sem a reserva, a regra registrada espera a carga média de 15
    minutos cair abaixo de 20; com as sessões dele ela ficou entre 26 e 77 nas 276 medidas de 22/12.
  - Só quando não há reserva e a regra registrada recusa, vale o que os contêineres recebem (`wait-bench.sh`,
    `SHARED_LIMIT_S=4.6`): memória e swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de
    1 CPU com a conta fixa em até 4,6 s de CPU (2,4 s com a máquina folgada; 4,54 s na pior das 276 medidas) e parede
    até 1,10 vez a CPU. Isto é: um núcleo inteiro quando o contêiner pede, até 1,95 vez mais lento.
  - Por que serve aqui: nas 35 aprovações guardadas do Nycode nas três tarefas deste A/B, nenhuma passaria do prazo com
    todo o tempo de ferramenta 1,95 vez maior (`research/cycle43/slow-host.out`). Os braços vão intercalados, então o
    que sobrar de efeito é igual nos dois.
  - O que não se mediu: o acerto com o processador dividido. A carga no começo e no fim de cada etapa paga vai no
    relato, e a hora em que a reserva foi desligada também.

- **2026-12-23 09:49, antes de qualquer chamada paga e de qualquer dado deste A/B: correção da emenda das 09:26 (revisão
  de bancada).** O fator é 2,14, e não 1,95: a regra aceita 4,6 s de CPU com parede de até 1,10 vez a CPU (4,6 × 1,10 /
  2,36). Uma aprovação cortada no prazo conta como perdida. Com isso, 0 das 35 aprovações guardadas nas três tarefas se
  perderia, e a mais longa usaria 5% do prazo (`research/cycle43/slow-host.out`). Com o processador dividido, um gate ou
  teste deste repositório não impede o começo, como já era com a reserva: quem o mede são as sondas. Ficam fora da conta
  o `timeout` que o modelo dá a um comando, o limite do verificador e as horas previstas, que podem dobrar (se o token
  vencer no meio, vale a regra de sempre: outra tentativa).
