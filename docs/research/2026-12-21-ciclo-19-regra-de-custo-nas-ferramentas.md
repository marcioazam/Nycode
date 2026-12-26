# Ciclo 19 (2026-12-21): a regra de custo emendada nas ferramentas da rodada (ii)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-19/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Sem hipótese nova e sem gasto: só ferramentas e leituras, feitas durante o A/B da H-N6 (núcleos 22-23, `nice`).

## Pergunta

As ferramentas fixadas da rodada (ii), `goal18-tools/g18-verdict.py` (veredito) e `goal18-tools/power-round-ii.py`
(k e GO), leem o US$/acerto do (a) pela regra em vigor?

## Achado

- Não. As duas leem P(razão < 1) >= 0,80. A emenda do dono de 2026-12-21 ("Acerto First e Custo Second",
  ADR-0060, PR #661) pede P(razão < 1,25) >= 0,80. Elas têm hash no pré-registro e não se editam.
- Peso no poder (exploratório, sem adoção, 200 simulações; `analise/ciclo-19/explore-power.sh` e as duas saídas
  `explore-power-round-ii.out` e `explore-power-round-ii-amended.out`):

  | Δ no TB | k | Parte do TB do (a), ferramenta registrada | Parte do TB do (a), regra emendada |
  |---|---|---|---|
  | +0,00 | 4 | 0,06 | 0,20 |
  | +0,00 | 8 | 0,04 | 0,17 |
  | +0,03 | 4 | 0,30 | 0,73 |
  | +0,03 | 8 | 0,34 | 0,89 |

  A diferença é toda o custo contra o Pi no TB (razão 0,966 na rodada (i)). Pela ferramenta registrada ele limita a
  parte do TB a ~0,35 mesmo com +3 pp; pela regra emendada o limite volta a ser o acerto contra o CC. A parte
  interna do (a) dá 0,00 nas duas (não inferioridade por grupo, ciclo 9).
- Leitura da rodada (i) pela regra emendada (`analise/ciclo-19/cmp-reading.py`): 0 diferenças fora do custo. Contra
  o Pi no TB a razão 0,966 passa a passar: P(razão < 1) 0,665, P(razão < 1,25) 0,994. O (a) segue "não passa" pelo
  acerto contra o CC.

## O que foi feito

- `goal18-tools/g18-verdict-amended.py` (sha256 `efcdfd3d5e7f9420…`): carrega o `g18-verdict.py` sem mudança e chama
  o `a_entry` dele uma segunda vez com o custo do candidato dividido por 1,25. Os índices do bootstrap dependem do
  número de tarefas com custo nos dois lados, da semente e do `N_BOOT`; a escala não muda nenhum deles, então a
  segunda chamada dá a parcela com log da razão < log 1,25. Guarda a leitura registrada ao lado, recusa se algo além
  do custo mudar, e conta o `run_index` só pelas linhas decisivas com a regra emendada.
- `goal18-tools/power-round-ii-amended.py` (sha256 `89f2fe5f9c410ce5…`): o mesmo no `ahead` do poder; soma
  `cost_rule` e `amended_sha256` à linha do log de decisão; `--check-decision <ADOPTED>` confere, antes da partida,
  que a linha que decide veio dele e deu GO (o `round-ii-start.sh` registrado não lê esses campos).
- Revisão do bench (bench-reviewer `bg-295c76c6`): 7 achados (2 maiores: a execução que decide e a cláusula de
  partida do rascunho), corrigidos numa rodada; re-revisão em curso.
- Mutantes (`analise/ciclo-19/mutants.py`, `mutants.out`): os dois controles passam; os 10 mutantes caem (sem
  divisão, referência escalada, multiplicação, `run_index` sem filtro, sem guarda, trocas não aplicadas, linha sem
  `cost_rule`, conferência sem o GO).

## O que falta

- Uma emenda datada do pré-registro da rodada (ii), revisada pelo bench-reviewer, que ponha as duas ferramentas na
  tabela e o `--check-decision` na partida. Ela vai junto com as emendas que o dono escolher (internas e parede).
  Sem ela, a rodada (ii) seria julgada pela regra de custo antiga.
- Ressalva ao registro: a frase "a parte de custo nunca foi a que segurava" (emenda do dono, neste registro) vale
  para a leitura da rodada (i), que reprova pelo acerto. Na projeção da (ii) pela ferramenta registrada, o custo
  antigo contra o Pi vira o limite assim que o acerto contra o CC sobe.
