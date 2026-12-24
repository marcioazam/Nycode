# Ciclo 9 (2026-12-21): desenho da rodada (ii) sob a emenda do dono

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-9/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Exploratório, não decide nada; nenhuma execução paga, nenhuma linha em `power-decisions.log`. Script
`goal18-tools/analise/ciclo-9/power-design.py` (versão 1 sha256 `5ed35e3b00968467`, versão 2 `2ab75eb54dc1ba5b`, só
acrescenta `--tb-deltas`, `--only-tb` e as médias do perfil); saídas `power-design.out.txt` (`632b5f0f99194bcc`) e
`power-design-tb.out.txt` (`59422797348d16ee`). Escrito e rodado às 15:21 a 15:25, antes de qualquer dado dos A/Bs da
H-N6 e da H-N8.

## Pergunta

A rodada (ii) segue bloqueada pelo poder (ciclo 3: P((a)) <= 0,016 pela regra do rascunho). A emenda do dono de
2026-12-21 trocou o custo do critério (a) por não inferioridade (razão de US$/acerto < 1,25 com P >= 0,80). Com ela,
o que segura o (a), e que mudança de desenho, que só o dono pode emendar, o tornaria alcançável?

## Método

- Mesmas funções do `power-round-ii.py` (sha256 `e75d71be9fb2424b`, importado sem mudança): leitura simétrica, ajuste
  beta-binomial por braço, sorteio a posteriori por tarefa, crédito do A/B adotado (`override_counts`, `shrink_delta`).
- Diferenças: o k das internas vira parâmetro (o `power-round-ii.py` fixa 3); o US$/acerto segue a emenda (parcela do
  bootstrap conjunto de `_paired_cost_per_solved` com log da razão < log 1,25, contra a razão < 1 que o
  `power-round-ii.py` ainda lê); a não inferioridade por suíte é lida nas margens 0,03, 0,10 e sem checagem, nas
  mesmas simulações. O `--self-test` confere que o caminho rápido dá o mesmo que `paired_comparison` (P do acerto,
  limite inferior do IC90, parcela do US$/acerto).
- 300 simulações, 500 reamostragens, semente 20261219. Erro de Monte Carlo perto de 0,03 em P = 0,5.
- Cenários internos: I0 nada; I1m H-N7 como medida (`sec-forged-run-notice` 30/30); I2 I1m mais a H-N8 no melhor caso
  (`plan-people-store-v2` e `multi-timekit` 20/20). TB: T0 nada; T6 H-N6 no melhor caso plausível
  (`install-windows-3.11` de 1/4 para 11/12, Δ do TB +0,0082); T+d um Δ de TB qualquer. Modos: com o desconto do
  rascunho (`shrink`) e sem ele (`noshrink`, o A/B pelo valor de face, teto fora da regra).

## Resultado

- Com a emenda, as checagens de custo passam em perto de 1,000 das simulações em todos os cenários. O que segura o (a)
  é o acerto contra o CC (TB e internas) e a não inferioridade por suíte.
- TB, verdade do perfil: Nycode 0,8611, CC 0,8549, Pi 0,7932. P(parte do TB):

| Cenário | k4 | k8 | k12 |
|---|---|---|---|
| T0 | 0,223 | 0,180 | 0,123 |
| T6, sem desconto | 0,337 | 0,347 | 0,357 |
| T+0,02, sem desconto | 0,517 | 0,580 | 0,713 |
| T+0,03, sem desconto | 0,713 | 0,817 | 0,920 |
| T+0,04, sem desconto | 0,820 | 0,957 | 0,980 |

- Em T0 o P cai com o k: o bootstrap agrupado por tarefa mede a variação entre tarefas, que mais repetições não
  reduzem; com Δ verdadeiro de +0,006, mais repetições só tiram o ruído que às vezes empurrava o P para cima. O TB
  precisa de cerca de +0,03 sobre a rodada (i), pelo valor de face, para P 0,82 com k8: perto de 3 tarefas inteiras
  viradas a mais contra o CC.
- Internas, melhor caso (I2 sem desconto). Com o desconto do rascunho, toda célula fica em 0,063 ou menos.

| k das internas | margem 0,03 (o goal) | margem 0,10 | sem checagem por suíte |
|---|---|---|---|
| 3 (o goal) | 0,347 | 0,360 | 0,510 |
| 10 | 0,267 | 0,457 | 0,660 |

- Com margem 0,03, k10 fica abaixo de k3: o sorteio a posteriori dá a cada braço a sua taxa verdadeira por tarefa, e
  com 10 repetições diferenças pequenas entre elas já derrubam o IC90 de um grupo pequeno.
- Produto, todas as alavancas (I2 sem desconto, k10, sem checagem por suíte; T6 sem desconto, k12): perto de 0,24.
  No desenho fixo do goal (k3, margem 0,03), pelo valor de face: perto de 0,12.

## Leitura do agrupamento histórico do TB

O agrupamento de todas as rodadas Sonnet 5.5 guardadas (`/tmp/goal18/c6/pool-tb.py`, ciclo 6; versões diferentes do
Nycode) dá Nycode 1.060/1.296 (0,818), CC 415/486 (0,854), Pi 399/486 (0,821). A vantagem de +0,006 da rodada (i)
contra o CC pode ser otimista. Detalhe por execução (`analise/ciclo-9/tb-gap-detail.py`, sha256
`b5d21ce5f3c59daa`, campo `wall_s`): em `polyglot-c-py` e `custom-memory-heap-crash` as falhas do Nycode são mais
curtas que os acertos dele (medianas 10 s contra 15 s e 28 s contra 42 s, com sobreposição), o que é compatível com
parar sem conferir (trajetórias não lidas). As duas estão na parte B do A/B da H-N8.

## Conclusão

- Nenhuma emenda só do desenho interno destrava a rodada (ii): o acerto do TB contra o CC limita o P((a)) perto de
  0,36 mesmo com a H-N6 perfeita.
- Destravar pede ganho novo no TB contra o CC, de cerca de +3 pp. `make-doom-for-mips` (ciclo 7, sem hipótese) vale
  +0,012 com 4/4. `break-filter-js-from-html` foi o alvo da H-N4, rejeitada. `torch-pipeline-parallelism` é erro
  numérico. O resto pode vir da H-N8 na parte B.
- Pede também uma emenda do dono nas internas (k e/ou a não inferioridade por suíte). Com I2, k10 e sem checagem por
  suíte, mais T+0,03 com k8, o produto fica perto de 0,54.
