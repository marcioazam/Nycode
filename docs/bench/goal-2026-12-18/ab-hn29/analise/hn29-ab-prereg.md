# Pré-registro: A/B da H-N29 (o relógio da execução), goal de 2026-12-17/18, ciclo 52

Escrito em 2026-12-24, ~17:30, antes de qualquer chamada paga do A/B. O sha256 deste arquivo e das ferramentas vai para
o `lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no PR dos dados.

## O que muda

- PR #676 (branch `feat/headless-run-clock`, cabeça `34f378143adc5817379823050c519664cbf68a69`, em cima do `main` `8ca3fb5770`): na sessão headless de
  topo, uma chamada de `bash` que pediu mais tempo do que falta para o 20º minuto da execução devolve a vez nele (depois
  dele, em 10 minutos), e uma mensagem diz há quantos minutos a execução roda e pede para parar uma conferência a mais de
  um trabalho pronto. `NYCODE_HEADLESS_RUN_CLOCK=0` desliga.
- Hipótese: o modelo termina o trabalho, confere de novo com um laço de até 30 minutos e perde o prazo com a resposta
  certa no disco; avisado do tempo, ele para e responde.
- Motivação, não evidência (a tarefa foi escolhida depois de ver os dados): `schemelike-metacircular-eval` passou em 6 de
  12 execuções guardadas desde a rodada (i), e as 6 falhas são prazo esgotado com o verificador aprovando o arquivo.
- O que já foi visto do efeito: uma resposta do modelo a partir do estado guardado (`research/cycle52/wait-probe.py`):
  para o laço em 19 de 20 com a frase, em 12 de 20 só com a vez de volta. Em `train-fasttext`, dada aos 7 a 11 minutos, a
  frase cortou a busca de parâmetros em 9 de 16; por isso a regra só age no 20º minuto.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante) mais um commit local (`ab-hn29-checkout.sh`) com a suíte
  `ab_hn29` e um lote só. Nada muda em tarefa, imagem, prazo, verificador, rede, preço ou métrica.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento) e `nycode-run-clock-off` (controle).
- Suíte `ab_hn29` (`hn29-suite.py`, sem sorteio): o alvo `schemelike-metacircular-eval` e a guarda `train-fasttext`, a
  outra tarefa que a regra alcança (7 de 28) e que o controle costuma passar. k = 12 por braço, 48 execuções. sha256 da
  suíte: `5e6b1d426f97df44b6b4c63f99aaf9450774fa79177221782dcd4b87759c806f`.
- Fora da suíte, e dito aqui: a regra alcança também uma tarefa de criptoanálise (17 de 44), em que o modelo espera do
  mesmo jeito com a frase (16 de 20 na sondagem); e uma ou duas execuções de `regex-chess`, `extract-moves-from-video`,
  `install-windows-3.11` e `mteb-leaderboard`. As outras 74 não mudam.
- Execução: `sota run --suite ab_hn29 --k 12 --jobs 6 --no-early-stop --no-nycode-cache`, Sonnet 5.5, esforço medium,
  braços intercalados, verificador e camada do dono da rodada (i), `sota audit` com `SCORE_INTEGRITY: PASS`, arquivo
  durável. Unidade `g18-ab-hn29`. Início pela regra de espera das outras (`wait-bench.sh`).
- Checagem de manipulação, sem custo (`hn29-manip-check.sh`): um processo que diz ter 1.300 s, um `sleep` cem vezes mais
  rápido e uma chamada de 20 s que pediu 1.800. O primeiro pedido tem de ser igual nos dois braços; a vez volta aos 600 s,
  com a frase depois do resultado, só no tratamento.

## Estatística

- Leitura primária: o agregado do TB 2.1 da rodada (i) (81 tarefas; tempo esgotado é falha) com o alvo trocado pelo A/B:
  acerto = (69,000 + taxa do braço) / 81; custo = (US$ 6,659 + custo médio do braço) / 81.
- Bootstrap: 20.000 reamostras, semente 20261225, as 12 execuções de cada braço com reposição; IC90 pelos percentis.
- NÃO MEDIDO (exit 2): as recusas da H-N10, mais o mecanismo: a frase em qualquer execução do controle; em menos de 4 das
  12 do tratamento no alvo; ou menos de 11 de 12 execuções de um braço com saída de `bash` legível.

## Regra de adoção

ADOTA quando P(Δ acerto > 0) >= 0,80, a razão pontual de US$/acerto do agregado <= 1,25 e as aprovações do tratamento na
guarda são mais que as do controle menos 3 (de 12). Senão, NÃO ADOTA. No máximo 2 rodadas de correção.

## Poder (`hn29-power.py`, exato; só a condição de acerto)

| Case | control | treatment | k = 8 | k = 12 | k = 16 |
|---|---|---|---|---|---|
| expected: stored control, 0.93 with the clock | 0.50 | 0.93 | 0.862 | 0.941 | 0.974 |
| control of the emulator and of older code | 0.70 | 0.93 | 0.573 | 0.714 | 0.735 |
| the clock saves half of the late runs | 0.50 | 0.75 | 0.472 | 0.599 | 0.718 |
| no effect | 0.50 | 0.50 | 0.120 | 0.154 | 0.189 |
| harm | 0.50 | 0.40 | 0.059 | 0.064 | 0.072 |

guard veto, k = 12: no harm, stored rate 0.067, falls to 0.6 0.620, falls to 0.4 0.924

k = 12 basta para o caso previsto. Um A/B deste tamanho adota ~15% das vezes uma mudança sem efeito; o `bench-pr` e a
rodada (ii) são as barreiras seguintes.

## Previsão (escrita antes dos dados)

- `schemelike-metacircular-eval`: controle 5 a 9 de 12; tratamento 10 a 12. A frase em 6 a 10 das 12 do tratamento.
  Parede mediana menor no tratamento; custo por execução entre 0,85 e 1,1 vez.
- `train-fasttext`: 9 a 12 nos dois braços; a frase em 1 a 5 do tratamento.
- Decisão prevista: ADOTA. No TB inteiro isso vale até +0,5 ponto.
- O que mostraria que a ideia está errada: a frase chega e o modelo espera outra vez até o prazo, ou para antes de o
  arquivo estar certo.

## Relato

Qualquer texto cita x de 12 por braço com o IC90 e diz que ADOTA é decisão de gate sobre 1 tarefa de 81, escolhida depois
de ver os dados. O agregado híbrido nunca é citado como resultado do TB.

## Emendas

(nenhuma)
