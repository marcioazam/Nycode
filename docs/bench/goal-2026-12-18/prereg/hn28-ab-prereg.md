# Pré-registro: A/B da H-N28 (um pedido que fixa uma data passada), goal de 2026-12-17/18, ciclo 46

RASCUNHO de 2026-12-23 às 16:14, escrito antes de qualquer chamada paga do A/B e antes de o PR existir. Fecha quando a
cabeça do PR entrar nas ferramentas. Análise, triagens e fontes: `research/cycle46/2026-12-23-ciclo-46-*.md` e a nota do
PR (`docs/research/2026-12-23-pedido-com-data-passada.md`). O sha256 deste arquivo e das ferramentas vai para o
`lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no PR dos dados.

## O que muda

- PR da H-N28 (branch `feat/headless-past-date-b`, cabeça `c3c7373989359b5b29c69c7cb79734345c3975ed`, em cima da branch
  da H-N25): na sessão headless de topo, a frase de verificação do `<headless>` ganha outra no fim quando o primeiro
  pedido fixa uma data que já passou ("as of August 2025"): o que se baixa é de hoje; voltar àquela data (o commit, a
  versão ou a cópia arquivada), e não filtrar os dados de hoje por julgamento.
- **Duas outras frases por traço do pedido saíram antes do A/B,** e este texto já as teve:
  - a H-N27 ("as fast as possible": medir mais duas versões): eu tinha posto `query-optimize` como alvo com a taxa das
    execuções guardadas (30 de 46), de várias versões; na versão atual ela passa em 39 de 44, e não há o que medir;
  - a H-N29 (um exemplo só, e o programa vai rodar em outras entradas): melhora casos de fora do bench e não mexe em
    `video-processing`, que a motivou (`research/cycle47/`).
- O que motivou (visto antes, não é evidência): `mteb-leaderboard` 10 de 42 nas execuções guardadas, com as 10
  aprovações usando o histórico do repositório de dados, e 3 de 4 na rodada (i).
- O que o emulador mostrou: em três repositórios de fora do bench com o histórico da data pedida, 20 de 20 com a frase
  contra 9 de 20 sem ela, a 1,17 vez o custo; junto com a frase da H-N25, 18 de 18 contra 6 de 18. Em
  `mteb-leaderboard`, 7 de 7 contra 2 de 6; a triagem parou aí, duas vezes, por falta de memória na máquina, e a regra
  dela pedia 4 a mais em 12 por braço: seguir para o A/B com 7 e 6 é decisão minha. `sparql-university`, 6 de 6 nos
  dois.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`; cabeça nova exige emenda) mais um commit local (`ab-hn28-checkout.sh`,
  branch `diag/ab-hn28`, nunca enviado) com o braço de controle, que não existe no PR (`hn28-control-arm.py`: com
  `NYCODE_AB_NO_TRAITS=1`, `fixesPastDate` diz não), a suíte `ab_hn28` e o lote único do agendador. O conteúdo é
  conferido no checkout e no lançamento (`--verify`): o tratamento é o PR.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento) e `nycode-traits-off` (controle).
- **Suíte: as duas tarefas do TB 2.1 cujo pedido muda**, pelo módulo do PR sobre os 89 pedidos do manifesto
  (`research/cycle46/traits.out`); sem sorteio. Alvo: `mteb-leaderboard`. Guarda: `sparql-university` (a data vem no
  pedido, nada se baixa). Nas outras 87 e em todas as internas os dois braços mandam os mesmos bytes.
- k = 20 por braço nas duas: 80 execuções, `--jobs 3`, braços intercalados por tarefa, num lote só (sem barreira entre
  repetições), `--no-early-stop --no-nycode-cache`.
- **Desvio da regra 5 do goal ("controle = main atual"):** o controle é o PR sem o traço, isto é, o `main` com a H-N8 e
  a H-N25. Nas duas tarefas (fora de um repositório git) isso é a frase da H-N8, já adotada. Nenhum texto diz que é
  ganho sobre o `main` de hoje.
- Regras de contas, token, arquivo, disco e desvios: as da H-N19 (`hn19-ab-prereg.md`). Começo por `wait-bench.sh` com
  `SHARED_LIMIT_S=4.6`: o processador é dividido com as sessões do dono, como será na rodada (ii). São 3 execuções ao
  mesmo tempo, e não as 6 das outras, porque cerca de uma em quatro de `mteb-leaderboard` lê todos os arquivos de
  resultado e toma os 8 GB do contêiner por 10 minutos ou mais (visto no emulador), e a máquina não teria memória para
  seis.
- Checagem de manipulação, antes de qualquer custo (`hn28-manip-check.sh`, sem tokens): o bundle contra o servidor
  falso, com dois pedidos (sem traço, uma data passada) nos dois braços. A frase só pode aparecer no tratamento do
  segundo, e trocada pela de antes os pedidos têm de ser iguais.
- Guarda do mecanismo: nas duas tarefas, a mediana do primeiro pedido do tratamento tem de ser maior que a do controle
  pelos 52 tokens da frase (contagem do provedor, `research/cycle46/count.out`), com folga de 8, e toda execução contada
  tem de ter o tamanho gravado. Fora disso, NÃO MEDIDO.

## Estatística

- A conta das outras (H-N10, H-N19): as 80 tarefas fora do alvo entram com as constantes da rodada (i) (S_RATE 69,000,
  S_COST 6,918), a do alvo com as execuções do A/B. Bootstrap de 20.000 reamostras das execuções do alvo dentro de cada
  braço, semente 20270104; IC90 pelos percentis 5 e 95.
- Um NÃO MEDIDO não é adoção nem rejeição; um novo lançamento pede emenda com a causa, uma vez só.

## Regra de adoção (caminho A do goal)

ADOTA quando as três valem; senão, NÃO ADOTA:

1. P(Δ acerto > 0) ≥ 0,80;
2. US$/acerto do TB (razão pontual, tratamento sobre controle) ≤ 1,25;
3. na guarda, aprovações do tratamento > as do controle − 3 (de 20).

- Não há rodada de correção de texto: uma segunda redação depois dos dados seria outra hipótese.

## Poder (`hn28-power.py`; saída em `research/cycle46/power.out`)

- Condição 1: 0,99 se as taxas forem 0,85 e 0,35; 0,80 com 0,65; 0,58 com 0,55; sem efeito, 0,16 (a adoção falsa da
  regra).
- Condição 3: veto falso 0,00 a 0,01 se a guarda passa em 97% ou mais; dispara com 0,32 se o tratamento cair de 100%
  para 90%, com 0,79 se cair para 80%.
- Condição 2: uma tarefa de US$ 0,05 a 0,12 em US$ 7 não leva a razão a 1,25; ela só pega um custo absurdo.
- Tempo: ~2 h. Custo ~US$ 5.

## Desfechos

- Primário: a decisão acima.
- Descritivos, não decidem: aprovações, custo, parede, turnos e estouros por tarefa; em quantas execuções de
  `mteb-leaderboard` o histórico foi usado (leitura das transcrições); carga da máquina.
- Relato: qualquer texto diz que o ADOTA vem de 1 tarefa de 81, escolhida depois de ver os dados dela, com a frase lida
  nela no emulador; e cita ao lado os casos de fora do bench, que são três e meus.

## Previsão (escrita antes dos dados)

- `mteb-leaderboard`: tratamento 15 a 19 de 20, controle 5 a 12; custo 0,8 a 1,3 vez.
- `sparql-university`: 19 ou 20 de 20 nos dois braços.
- Decisão prevista: ADOTA.
- O que mostraria que a ideia está errada: o histórico usado e o resultado errado mesmo assim.

## Emendas

- 2026-12-23 18:19, antes de qualquer chamada paga: correções pós-revisão nas ferramentas da H-N28 —
  `hn28-ab-analyze.py` lê o 1º pedido e conta turnos nas sessões dos trials (`-` sem sessão; inclui
  `hn3r-ab-guards.py` e 6 scripts em `LIVE_TOOLS`), `ab-hn28-run.sh` copia `hn28-with-request.mjs`, e
  `hn28-control-arm.py` confere `ab-hn28.json` e `sota_cli.py`, atualiza `EDITS` para o loop de `fixesPastDate`
  e usa `no past-date sentence (fixesPastDate off)`.
- 2026-12-23 20:04, antes de qualquer chamada paga e de qualquer dado deste A/B: ele pode rodar **ao lado do A/B da
  H-N25** (pedido do dono de 18:13, "paralelize ao máximo"). As internas da H-N25 rodam o agente no host, 3 por vez, e
  este A/B roda 3 contêineres; nenhum outro bench roda junto. Os dois braços continuam intercalados por tarefa, então a
  carga da vizinha cai nos dois por igual. A regra de começo é a mesma (`wait-bench.sh`), sem contar os processos da
  H-N25 como outro bench (`wait-beside.sh`, `beside/pgrep`, com teste).
- 2026-12-23 20:36, antes de qualquer chamada paga e de qualquer dado deste A/B: **FECHADO.** PR #673 aberto com o gate
  verde, cabeça `c3c7373989359b5b29c69c7cb79734345c3975ed`; a base e as diferenças de `packages/` e de `bench/` foram
  gravadas nas ferramentas por `helpers/fill-ab-consts.py`.
