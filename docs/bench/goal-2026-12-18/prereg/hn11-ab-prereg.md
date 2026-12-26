# Pré-registro: A/B da H-N11 (turnos perdidos e cache regravado), goal de 2026-12-17/18, ciclo 27

Fechado em 2026-12-22 às 15:42, com o PR #666 aberto, antes de qualquer chamada paga e de qualquer dado do A/B. O
desenho é de ~08:40, antes do código; às 11:26 perdeu uma tarefa e ganhou outro limite de carga, e entre 15:16 e 15:42
recebeu os consertos da revisão de bancada, também sem dado nenhum: o que mudou e por quê está em "Emendas", no fim. Os
dados guardados usados aqui (acerto, custo e parede do braço `nycode` por tarefa do TB 2.1, rodada (i) incluída) já eram
conhecidos. O sha256 deste arquivo e das ferramentas vai para o `lanes/status.md`; o texto vai para
`docs/bench/goal-2026-12-18/prereg/` no PR dos dados.

## O que muda

- PR da H-N11 (#666, branch `feat/headless-savings`, cabeça `f4a7d2cfbb1fe3b71cf2ce21650dd218ac47a9c2`, base
  `fc9b1febe4`). Uma chave, `harness.headless.savings` (`NYCODE_HEADLESS_SAVINGS=0` desliga), liga três mudanças do `-p`
  de topo em modelos Anthropic:
  - **B, programas ausentes:** uma linha depois de `<cwd>` no prompt, `Not on PATH at start: python3, file, xxd`, com os
    que faltam entre 14 nomes fixos;
  - **C, duas linhas a menos em `<rules>`:** a das variáveis `NYCODE_*` e a que repete a descrição de `edits[].oldText`;
  - **D, cache mantido durante um comando longo:** o aquecedor de cache que já existe refresca sempre que perder o cache
    custa mais do que o refresco (hoje só quando a economia estimada passa de US$ 0,05).
- O mesmo PR traz a correção A', sem chave: `read`, `grep`, `find` e `ls` esperam as chamadas anteriores da mesma
  mensagem.
- Hipótese medida: o modelo gasta um turno para descobrir que um programa não existe na imagem. Sem isso o custo por
  execução cai e o acerto não muda.
- Motivação, não evidência: nas execuções guardadas do Nycode, `python3` falta em 25 das 79 imagens medidas, `file` em
  73 e `xxd` em 76; o desperdício somado é estimado em 1,4 a 3,0% do custo do TB (B) mais 1,5% (D).

### O que este A/B não mede

- **A'**, que está nos dois braços.
- **D.** Ela só age num comando de mais de 270 s, e nenhuma das 13 tarefas tem um (a execução mediana inteira leva de 47
  a 149 s). A única tarefa de custo estável que a exercita, `rstan-to-pystan`, leva 11 minutos por execução e sozinha
  triplicaria a duração do A/B (ver "Emendas"). D fica no PR apoiada em:
  - conta: US$ 0,108 dos US$ 7,00 que uma passada pelas 81 tarefas custa, −1,5%, com os refrescos descontados, os que
    não servem para nada incluídos, salvo os da única pausa de mais de 1 h, a suspensão da máquina (13 refrescos,
    US$ 0,024; com ela, US$ 0,102 e −1,46%) (`research/cycle27/d-net.out`, com os preços da tabela do provedor);
  - comportamento já visto: na rodada (i) o aquecedor fez 25 refrescos, 24 só de leitura, e nos 6 pedidos que vieram
    depois de uma pausa refrescada o cache devolveu o prompt anterior inteiro (`warm-check-ny.out`);
  - testes de unidade e o E2E J4-27, com a chave ligada e desligada;
  - D não muda o conteúdo de nenhum pedido, então não tem como mudar o acerto.
- **Checagem registrada de D,** uma vez, na primeira rodada do TB 2.1 com o PR no `main` (em princípio a rodada (ii)),
  no braço `nycode`, com `hn11-d-check.py`, que imprime `D FICA` ou `D SAI`. D fica quando as duas valem:
  1. ao menos 90% dos pedidos depois de uma pausa refrescada leem do cache o prompt anterior inteiro (até 200 tokens
     regravados), com no mínimo 10 pedidos assim; menos que isso reprova;
  2. todos os refrescos somados custam menos que a regravação evitada: os tokens do prompt anterior lidos do cache
     depois de uma pausa de mais de 5 minutos × a diferença entre gravar e ler (US$ 2,50 e 0,10 por milhão).

  Se sair, D sai por PR próprio, e o registro diz isso. A decisão deste A/B não depende dela. A rodada (i), ainda sem D,
  tem 6 pedidos assim e a ferramenta a reprova pelo mínimo; com D, `d-net.out` prevê ~27 em 324 execuções, ~80 com k 12.

## Desenho

- É um A/B do caminho B do goal ("US$/acerto cai com P >= 0,80 com acerto não inferior, margem fixada antes do A/B"). O
  ganho de acerto previsto é zero.
- Checkout de medida: a cabeça do PR (`PR_HEAD`; cabeça nova exige emenda) mais um commit local que só acrescenta a
  suíte `ab_hn11` (`ab-hn11-checkout.sh`, branch `diag/ab-hn11`, nunca enviado). As recusas são as da H-N10
  (`hn10-ab-prereg.md`).
- O que o A/B mede: a rodada (i) (código `7423f7fe2f`) mais os deltas gravados mais o PR. As constantes fora de R vêm da
  rodada (i): os números absolutos levam esse rótulo.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento, ligado pelo padrão do PR) e `nycode-savings-off`
  (controle, `NYCODE_HEADLESS_SAVINGS=0`, isto é, o `main` mais A').
- **R, 7 tarefas,** por regra escrita em `hn11-suite.py` e aplicada pelo programa: corte previsto (estimativa baixa de B
  mais D) ≥ 3% do custo de uma execução; aprovação quase certa (6 de 6 nas duas rodadas completas que correram com
  controle de carga, e ≥ 0,9 entre todas as execuções guardadas que terminaram com resposta); coeficiente de variação do
  custo ≤ 0,5; mediana da execução inteira ≤ 300 s. Dá: `bn-fit-modify`, `merge-diff-arc-agi-task`, `regex-log`,
  `sparql-university`, `sqlite-db-truncate`, `torch-tensor-parallelism`, `write-compressor`.
  - A regra foi escrita DEPOIS de ver a tabela de acerto e custo guardada. Ela escolhe tarefas em que o custo se mede
    bem, não tarefas em que o tratamento já foi visto ganhar: nenhum dado do tratamento existe.
  - Por que só tarefas de aprovação quase certa: uma tarefa resolvida vale ~US$ 0,10 na razão, mais do que o corte
    previsto em R inteiro (US$ 0,03 a 0,07). Com tarefas instáveis o ruído do acerto decidiria o A/B.
  - O limite de 300 s não escolhe tarefa pelo resultado: das que cumprem as outras condições, a mais longa abaixo dele
    leva 149 s e a mais curta acima, 666 s; qualquer limite entre as duas dá o mesmo R.
  - Ficou fora, entre outras, `polyglot-c-py` (corte previsto de 30%, mas 35 de 46 aprovações). Fora de R o efeito
    conta como zero: é conservador no custo. No acerto não: as tarefas instáveis não são vistas aqui ("Desvios
    previstos").
- **Guarda, 6 tarefas,** em que nenhum corte é previsto (< 1%): sorteio único com `random.Random(20261226).sample` de um
  conjunto de 26 com 6 de 6 nas duas rodadas com controle de carga, taxa ≥ 0,9 em todas as linhas guardadas, mesma regra
  de variação e mediana ≤ 600 s. O conjunto: `build-pmars`, `cancel-async-tasks`, `circuit-fibsqrt`,
  `cobol-modernization`, `code-from-image`, `constraints-scheduling`, `count-dataset-tokens`, `distribution-search`,
  `extract-elf`, `fix-code-vulnerability`, `fix-git`, `git-leak-recovery`, `headless-terminal`, `hf-model-inference`,
  `log-summary-date-ranges`, `mailman`, `make-mips-interpreter`, `modernize-scientific-stack`,
  `multi-source-data-merger`, `nginx-request-logging`, `openssl-selfsigned-cert`, `prove-plus-comm`, `pypi-server`,
  `pytorch-model-cli`, `pytorch-model-recovery`, `reshard-c4-data`. Sorteadas: `cobol-modernization`,
  `constraints-scheduling`, `fix-code-vulnerability`, `hf-model-inference`, `openssl-selfsigned-cert`, `pypi-server`.
  A mudança das 11:26 não mexeu no conjunto nem na semente, e o sorteio é o mesmo.
- O arquivo é `ab-hn11-suite.json`, escrito às 11:41, sha256
  `4c0268c145fc66b2f859be40491951df55525a654fc09e34094c6c109c53386d`; as ferramentas recusam outro. Digests e estratos
  copiados do manifesto `sota_tb21`; `n_official` = 13.
- Execução: `sota run --suite ab_hn11 --arms nycode,nycode-savings-off --model claude-sonnet-5-5 --effort medium --k 20
  --jobs 6 --no-early-stop --no-nycode-cache`, braços intercalados por tarefa, e o resto como na H-N10, limite de carga
  incluído: uma tentativa começa com carga de 15 min < 20 (padrão do `wait-quiet.sh`: 10), 9 GiB de memória livre, swap
  até 81% e nenhum outro bench, gate, teste ou build correndo. Unidade: `g18-ab-hn11`. Teto técnico do gasto: US$ 700; o
  driver exige ao menos 3 vezes a maior estimativa do plano.
  - Por que 20: nas execuções guardadas do Nycode destas 13 tarefas que têm a carga medida (`load-hn11.out`), 197 de 197
    passaram com carga abaixo de 12 e 91 de 93 entre 12 e 24. As 2 falhas são de `sparql-university` (13 de 15; contra
    13 de 13 abaixo de 12, Fisher p ≈ 0,5). `regex-log` e `hf-model-inference` não têm execução entre 12 e 24; entre 24
    e 36 passaram 4 de 4 cada uma. De 24 para cima, o verificador de `torch-tensor-parallelism` estourou o prazo dele
    uma vez em 5.
  - O que esse número é: a média da carga de 1 minuto durante cada execução. O portão olha a carga de 15 minutos no
    começo de uma tentativa de ~2 h, que roda com as 6 vagas do próprio A/B. `torch-tensor-parallelism` e
    `write-compressor` têm uma execução só entre 12 e 24. Dentro da mesma tarefa, a diferença de acerto entre as duas
    faixas é −0,004 (erro padrão 0,016).
  - A carga pode subir depois do começo. O driver a grava no começo e no fim de cada tentativa
    (`attempts/attempt-N/load.txt`) e a análise a cita. Os braços são intercalados: carga não favorece nenhum deles.
- Linhas de infraestrutura e de limite: a regra da rodada (i) (`round-i-resume.py`), no máximo 6 tentativas.
- Checagem de manipulação, antes de qualquer custo (`hn11-manip-check.sh`, sem tokens): o bundle de medida roda contra o
  servidor falso local com o Node 22.24.0, um passo de `bash` e um `PATH` de teste em que faltam exatamente `python3`,
  `file` e `xxd`. O primeiro pedido do tratamento tem a linha exata depois de `<cwd>` e nenhuma das duas linhas de
  `<rules>`; o do controle tem as duas e não tem a linha; todo o resto dos dois pedidos é igual; e no segundo pedido de
  cada braço o prompt de sistema e as ferramentas são os mesmos do primeiro. Falhou: o A/B não roda. Ela confere B e C:
  D tem só a guarda do controle (abaixo), e A' está nos dois braços, sem chave.

## Custo por execução

`cost_usd` do Harbor soma as mensagens e deixa fora os refrescos (`cache_warm`), nos dois braços e também no Pi. Como D
gasta refrescos, aqui o custo de uma execução é `cost_usd` mais o `cost.total` de cada entrada `cache_warm` dos arquivos
de sessão da execução, nos dois braços e nas constantes. Na rodada (i) isso soma US$ 0,1088 em 324 execuções (0,39%), e
nenhum nas 13 tarefas daqui. O resultado traz também a leitura só com `cost_usd`; ela não decide.

## Estatística

- Leitura primária: o agregado do TB 2.1 da rodada (i) (braço `nycode`, 81 tarefas) com as 7 tarefas de R trocadas pelo
  A/B. Para cada braço: acerto = (soma das taxas da rodada (i) nas 74 fora de R + a soma das 7 taxas do braço) / 81;
  custo = (soma do custo médio nas mesmas 74 + a soma dos 7 custos médios do braço) / 81; US$/acerto = custo / acerto.
  Constantes (`research/cycle27/hn11-base.out`; timeout do agente conta como falha): soma das taxas 62,750; soma dos
  custos médios US$ 6,7490 com refrescos (US$ 6,7218 só com `cost_usd`).
- Bootstrap: 20.000 reamostras, semente 20261226, estratificado por tarefa: em cada tarefa de R e em cada braço, as 20
  execuções são reamostradas com reposição (acerto e custo de uma execução andam juntos). IC90 pelos percentis 5 e 95. A
  ordem dos sorteios (em cada reamostra, as tarefas de R na ordem da lista, primeiro as execuções do tratamento, depois
  as do controle) e os índices dos percentis são os do código: o sha256 dele é o registro.
- A guarda não entra no agregado; entra só no veto.
- Guardas de NÃO MEDIDO: as da H-N10 (cabeça, braços, modelo, esforço, suíte, k, `jobs`, overlay, rede, verificador,
  prazo, auditoria, linha fora da suíte, repetida, de infraestrutura ou sem custo, base da rodada (i)); ferramenta que
  decide (`ab-hn11-run.sh`, `hn11-ab-analyze.py`, `hn10-ab-analyze.py`, `round-i-analyze.py`, `round-i-resume.py`,
  `ratelimit.py`, `transcript.py`) alterada depois de um lançamento que chegou a pagar; e as do mecanismo:
  - em cada uma das 13 tarefas, o tamanho do primeiro pedido (entrada + cache lido + cache gravado da primeira resposta)
    tem um valor só por braço, e o do tratamento é menor em 1 a 91 tokens. As duas linhas de `<rules>` sozinhas tiram
    99, pela contagem do próprio provedor (`hn11-count.py`, grátis; `research/cycle27/hn11-count.json`): um tratamento
    sem a linha de programas ausentes, que é a hipótese medida, é recusado. Na rodada (i) esse tamanho não variou em
    nenhuma das 81 tarefas. O corte esperado em cada tarefa, pelos programas que faltam na imagem dela, é de 52 a
    71 tokens; a análise o mostra ao lado do medido e não decide por ele;
  - nenhuma entrada `cache_warm` com a nota "extension override" no controle;
  - execução paga sem arquivo de sessão legível (fora linha de infraestrutura já refeita): não dá para somar os
    refrescos dela. Nos dados guardados isso não
    aconteceu nenhuma vez (324 execuções da rodada (i) e as 12 cortadas por prazo nos A/Bs).
- **O que é um NÃO MEDIDO:** não é adoção nem rejeição. A análise não mostra número nenhum e o gasto fica registrado. Um
  novo lançamento pede emenda com a causa, escrita antes de qualquer dado novo, e um `OUT` vazio; só um. Não conta como
  rodada de correção, porque nada terá sido corrigido depois de ver resultado. Um segundo NÃO MEDIDO fecha a hipótese
  como não medida.

## Regra de adoção

ADOTA quando as três valem; senão NÃO ADOTA:

1. P(razão de US$/acerto < 1) ≥ 0,80 no agregado;
2. P(Δ acerto > −0,5 ponto) ≥ 0,80 no agregado, o que equivale a perder menos de 5,8 pontos na média das 7 tarefas de R;
3. nenhum veto de guarda: aprovações do tratamento ≤ aprovações do controle − 4 (de 120 cada), ou razão de custo da
   guarda (média geométrica, nas 6 tarefas, da razão entre os custos médios) > 1,05.

A margem do item 2 é mais estreita que a da H-N4 (limite inferior do IC90 > −3 pontos no agregado e Δ ≥ −0,10 em R)
porque o dono pôs o acerto em primeiro lugar (ADR-0060). O item 3 existe porque a mudança mexe em toda execução: um
custo maior nas tarefas sem corte previsto apagaria o ganho.

- ADOTA: o PR segue para `bench-pr` oficial sem waiver, a regra do custo somado do ciclo 22 (linha própria em `CASES`,
  que lê só `cost_usd`),
  a do prefixo do ciclo 21 (o prefixo cai) e merge com CI verde. O registro diz que D entrou sem A/B próprio.
- NÃO ADOTA: registro e fechamento do PR; A' pode seguir sozinha como correção (`fix(agent)`), com os testes dela. No
  máximo 2 rodadas de correção, cada uma com emenda antes dos dados.

## Poder

P(ADOTA) por simulação (`hn11-power.py`; 1.000 experimentos, 1.000 reamostras em cada um; saída em
`research/cycle27/hn11-power.out`). Cada execução simulada sorteia um dos custos guardados da tarefa (reescalado para a
média da rodada (i)), multiplicado pelo efeito do caso, e o acerto pela taxa da tarefa. Em cada célula, o primeiro
número usa a taxa das execuções que terminaram com resposta; o segundo, a de todas as linhas guardadas, com as rodadas
em máquina carregada (pessimista). O erro de simulação é de até 0,016. "B baixo" e "B alto" são as duas estimativas do
que se perde com programas ausentes ("Previsão").

| Caso | k 16 | k 20 | k 24 |
|---|---|---|---|
| B alto | 0,94 / 0,86 | 0,96 / 0,89 | 0,95 / 0,88 |
| B baixo | 0,87 / 0,74 | 0,89 / 0,79 | 0,91 / 0,79 |
| metade de B baixo | 0,61 / 0,49 | 0,62 / 0,52 | 0,64 / 0,52 |
| sem efeito | 0,21 / 0,21 | 0,21 / 0,19 | 0,19 / 0,20 |
| R 5% mais caro | 0,07 / 0,09 | 0,05 / 0,07 | 0,03 / 0,05 |
| B baixo, cada tarefa de R perde 5 pontos | 0,22 / 0,19 | 0,19 / 0,18 | 0,17 / 0,17 |
| B baixo, guarda 5% mais cara | 0,42 / 0,36 | 0,45 / 0,38 | 0,43 / 0,39 |

**k = 20.** A regra do rascunho era o menor k em que os casos previstos passam de 0,80 também com as taxas pessimistas.
Sem `rstan-to-pystan` nenhum k da tabela cumpre isso em B baixo (0,74, 0,79 e 0,79). Fico com 20 porque 24 custa 20% a
mais sem ganhar nada: o veto de acerto da guarda é uma diferença absoluta e dispara mais à toa com mais execuções
(leitura pessimista: 4 a 6% com k 16, 6 a 7% com k 20, 6 a 11% com k 24); e 16 é pior nos dois casos previstos.

São 520 execuções e ~US$ 17. O `sota run` só começa uma repetição quando a última execução da anterior acaba, então a
tarefa mais longa marca o passo: 2,1 h com `--jobs 6` (`ab-hours.py`; P10 a P90 de 2,0 a 2,1 h).

Leitura honesta: um A/B deste tamanho adota ~20% das vezes uma mudança sem efeito no custo, porque a regra pede
P ≥ 0,80. Uma mudança que encarecesse R em 5% passaria em 5 a 7% das vezes; uma que tirasse 5 pontos de cada tarefa de
R, em 18 a 19%, porque a economia prevista compensa parte da perda na razão e a margem fica perto disso. O `bench-pr`
(42 tarefas) e a rodada (ii) são as barreiras seguintes.

## Desfechos

- Primário: a decisão acima.
- Secundários (descritivos): razão de custo só de R e por tarefa, com IC90; mensagens por execução gastas com programa
  ausente (`hn11-hits.py`), por braço; refrescos por execução, com o custo e com o que o pedido seguinte leu do cache;
  parede mediana e timeouts por braço; razão de custo da guarda com IC90; turnos por execução; execuções em que o modelo
  instala um dos programas da linha, por braço (o risco de a linha ser lida como "instale isto"); carga da máquina no
  começo e no fim de cada tentativa.
- Relato: PR, `goal-2026-12-18.md` e qualquer texto do README citam a razão de custo medida em R com o IC90 e dizem que
  o agregado é híbrido (74 tarefas constantes + 7 medidas) e que D não foi medida aqui. O híbrido nunca é citado como
  resultado do TB. Se o IC90 da razão tocar 1, o texto diz "não mostrado".

## Previsão (escrita antes dos dados)

- Mensagens gastas com programa ausente no controle: de 0,57 a 1,48 por execução conforme a tarefa, 0,98 na média de R;
  no tratamento, ≤ 0,2.
- Corte do custo por execução em R (B baixo / B alto): `bn-fit-modify` 9 / 11%; `merge-diff-arc-agi-task` 4 / 5%;
  `regex-log` 28 / 49%; `sparql-university` 21 / 38%; `sqlite-db-truncate` 4 / 6%; `torch-tensor-parallelism` 13 / 22%;
  `write-compressor` 12 / 37%. Soma do custo de R: 0,88x (baixo) a 0,75x (alto).
- Agregado: US$/acerto de 0,990x a 0,995x; Δ acerto de −0,3 a +0,3 ponto.
- Guarda: diferença de −2 a +2 aprovações em 120; razão de custo de 0,97 a 1,02.
- Refrescos: nenhum, ou quase, nos dois braços.
- Decisão prevista: ADOTA.
- O que mostraria que a ideia está errada: o modelo lê a linha e instala tudo antes de começar; ou troca o turno perdido
  por outro (procura um substituto) e o custo de R não cai.

## Desvios previstos

- Os da H-N10: execução refeita por infraestrutura ou limite; suspensão, troca de token ou outro bench no meio (retoma
  no mesmo `OUT`); cabeça do PR que muda antes do A/B (emenda); preços regenerados pelo build.
- O efeito fora de R e da guarda fica suposto nulo, embora a linha e as regras mudem em toda execução. As tarefas de
  acerto instável não são vistas aqui: só pelo `bench-pr` do PR e pela rodada (ii).
- Este A/B não decide o critério final do goal.

## Comandos

```bash
# constantes gravadas por helpers/fill-ab-consts.py em 2026-12-22 às 12:24, com o PR #666 aberto e a CI verde
T18=~/.local/state/bench/goal18-tools
C27=$T18/research/cycle27
python3 $T18/hn11-suite.py --repo <checkout> --predict $C27/hn11-predict.json --answered $C27/hn11-answered.json \
  --out $T18/ab-hn11-suite.json
SUITE_JSON=$T18/ab-hn11-suite.json bash $T18/ab-hn11-checkout.sh
bash ~/.local/state/bench/goal11-tools/launch-unit.sh g18-ab-hn11 CHECKOUT=/home/marcio/source/nycode-ab-hn11 \
  SUITE_JSON=$T18/ab-hn11-suite.json -- bash $T18/ab-hn11-run.sh
python3 $T18/hn11-ab-analyze.py --round-i ~/.local/state/bench/g18-round-i-tb21-7423f7fe2fa2 \
  --wt ~/source/nycode-bench-g18 --ab ~/.local/state/bench/g18-ab-hn11-<sha12> --head <PR_HEAD> --out <dir>
```

## Emendas

- 2026-12-22, das 11:26 às 11:41, com o PR ainda no gate, antes de existir o driver do A/B, de qualquer chamada paga e
  de qualquer dado. A regra de adoção, as margens, os vetos, a semente e a guarda não mudaram.
  - **`rstan-to-pystan` saiu de R** (o limite da execução mediana caiu de 900 para 300 s; 8 → 7 tarefas, 14 → 13 na
    suíte). Motivo: medi que o `sota run` espera a última execução de uma repetição para começar a seguinte
    (`bench/sota/interleave.py`; `wave-eff.py`: o A/B da H-N6 usou 37% das vagas). Com ela o A/B levaria 6,2 h, não as
    ~2,9 h que este rascunho dizia (era só o trabalho dividido pelas vagas), e pediria carga abaixo de 10, porque ela
    estoura o prazo em máquina carregada (7 cortes em 14 com carga de 36 ou mais). Sem ela: 2,1 h, com carga até 20.
  - **Preço da troca:** D deixa de ser medida aqui ("O que este A/B não mede"), e a previsão para R encolhe (era 0,72x a
    0,83x). Recusei as alternativas: um segundo lançamento só para D gastaria ~4 h de máquina quieta para medir uma
    conta de aritmética, e um k menor só para essa tarefa quebraria a estratificação.
  - **Constantes, poder e horas recalculados** com as 7 tarefas; o k continua 20, pela razão escrita em "Poder".
  - **Limite de carga 20,** no lugar de 10, com os dados das 13 tarefas.
- 2026-12-22, das 15:16 às 15:42, depois da revisão de bancada (`lanes/review-hn11-tools.md`: 2 achados maiores, 6
  menores), antes de qualquer chamada paga e de qualquer dado. A regra de adoção, R, a guarda, k, as margens, os vetos e
  a semente não mudaram.
  - **Guarda do mecanismo refeita.** Ela pedia o tratamento 10 a 80 tokens menor, com base numa estimativa de ~68 tokens
    para as duas linhas de `<rules>`; com esse número, a faixa aceitaria um tratamento sem a linha nova. A contagem do
    provedor (15:42) deu 99 para as duas linhas e de 52 a 71 com a linha de cada tarefa: a faixa antiga separava os dois
    casos por sorte. Os limites agora vêm da contagem.
  - **Checagem de D** com ferramenta própria (`hn11-d-check.py`, 5 casos de teste), número mínimo de pedidos e veredito
    impresso; antes, uma das duas contas não estava em ferramenta nenhuma.
  - Execução paga sem sessão legível recusa dizendo qual foi (às 15:49, depois da rechecagem, a linha de infraestrutura
    já refeita deixou de recusar). O texto ganhou o que é um NÃO MEDIDO, o alcance da
    checagem de manipulação, o que a medida de carga é, a ordem dos sorteios e a conta de D com a suspensão.
- 2026-12-22 23:46, antes de qualquer chamada paga e de qualquer dado deste A/B: **ele ganha duas formas de começar**
  (`wait-bench.sh`, 7 casos no `test_wait_bench.py`). A cada 5 minutos a espera olha uma de duas condições. Sem reserva,
  a regra registrada, com uma diferença: um gate, teste ou build só impede o começo se for deste repositório
  (`wait-own.sh`). Os das outras sessões do dono estão de pé quase o tempo todo (120 de 120 leituras em 12 min,
  `research/cycle31/other-vitest.out`) e já contam na carga, cujo limite não muda; com a regra antiga, este A/B não
  começaria nem com carga baixa. Se o dono reservar um dos dois blocos de 6 núcleos para o bench (`AllowedCPUs` em
  `user-1000.slice`), a carga média conta trabalho que não chega aos contêineres, e vale o que eles recebem: memória e
  swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de 1 CPU com a conta fixa em até 2,65
  s de CPU (2,38 a 2,50 s com a máquina folgada; 2,9 a 4,3 s carregada) e parede até 1,05 vez a CPU. Nada mais muda.

- **2026-12-23 09:26, antes de qualquer chamada paga e de qualquer dado deste A/B: início com o processador dividido.**
  - Às ~09:11 o dono pediu de volta o processador inteiro. Sem a reserva, a regra registrada espera a carga média de 15
    minutos cair abaixo de 20; com as sessões dele ela ficou entre 26 e 77 nas 276 medidas de 22/12.
  - Só quando não há reserva e a regra registrada recusa, vale o que os contêineres recebem (`wait-bench.sh`,
    `SHARED_LIMIT_S=4.6`): memória e swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de
    1 CPU com a conta fixa em até 4,6 s de CPU (2,4 s com a máquina folgada; 4,54 s na pior das 276 medidas) e parede
    até 1,10 vez a CPU. Isto é: um núcleo inteiro quando o contêiner pede, até 1,95 vez mais lento.
  - Por que serve aqui: nas 207 aprovações guardadas do Nycode nas 13 tarefas deste A/B, nenhuma passaria do prazo com
    todo o tempo de ferramenta 1,95 vez maior (`research/cycle43/slow-host.out`). Os braços vão intercalados, então o
    que sobrar de efeito é igual nos dois.
  - O que não se mediu: o acerto com o processador dividido. A carga no começo e no fim de cada etapa paga vai no
    relato, e a hora em que a reserva foi desligada também.

- **2026-12-23 09:49, antes de qualquer chamada paga e de qualquer dado deste A/B: correção da emenda das 09:26 (revisão
  de bancada).** O fator é 2,14, e não 1,95: a regra aceita 4,6 s de CPU com parede de até 1,10 vez a CPU (4,6 × 1,10 /
  2,36). Uma aprovação cortada no prazo conta como perdida. Com isso, 0 das 207 aprovações guardadas nas 13 tarefas se
  perderia, e a mais longa usaria 17% do prazo; 5 têm uma chamada sem duração, contada como 0 s
  (`research/cycle43/slow-host.out`). Com o processador dividido, um gate ou teste deste repositório não impede o
  começo, como já era com a reserva: quem o mede são as sondas. Ficam fora da conta o `timeout` que o modelo dá a um
  comando, o limite do verificador e as horas previstas, que podem dobrar (se o token vencer no meio, vale a regra de
  sempre: outra tentativa).
- **2026-12-23 15:12, antes de qualquer chamada paga e de qualquer dado deste A/B:** a reserva de CPU acabou com o
  reinício das 12:39; vale a regra do processador dividido, que este A/B já tinha, olhada a cada 60 s e não a cada 300
  (`POLL_S=60` na linha de lançamento). As condições são as mesmas.
