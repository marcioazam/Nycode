# Rascunho: pré-registro do A/B de hipóteses (goal de 2026-12-18), depois da rodada inicial (i)

Vai para `docs/bench/goal-2026-12-18.md` num PR próprio, antes de qualquer dado do A/B. Os campos com {{...}} saem da
análise da rodada (i) (trajetórias dos três braços) e da pesquisa.

## Hipóteses

Para cada hipótese, antes do A/B, sem tarefa nomeada no código:

- Mecanismo geral visto nas trajetórias da rodada (i), com as execuções que o mostram ({{trials}}).
- Mudança no produto (atrás de uma variável de ambiente no branch de medida; `bench/harbor/nycode_agent.py`
  `_ARM_ENV` e um braço em `bench/arms.toml`), com teste (TDD) e revisão de código.
- Previsão escrita: tarefas onde o efeito deve aparecer, sinal e tamanho ({{+x pp, −y% custo}}).
- O que já foi medido e não se repete: limite do prazo do bash (H9, −3,1 pp; H22, −1,2 pp), frase de autonomia
  (H17: +0,6 pp contra o placebo), retirada da frase de fim do ponytail (H20: +2,8 pp a 1,09× o US$/acerto),
  aviso de prazo restante (pesquisa de 2026-12-17).

## Desenho

- Braços: o controle (o produto medido na rodada (i)) e até {{3}} candidatos, intercalados por tarefa com a mesma
  semente, no TB 2.1 (81 tarefas), k={{4}}, `--jobs 6`, na mesma janela; nenhuma referência (as referências só voltam
  na rodada final (ii), que o goal autoriza uma vez).
- Suítes internas: só quando a hipótese mexe no que elas medem ({{sim/não}}), com o mesmo desenho da rodada (i).
- Pontuação e exclusões: as da rodada (i) (seção "Pontuação e exclusões"), sem mudança.

## Regra de adoção (por braço, contra o controle; `bench.sota.stats_paired.paired_comparison`)

A do goal (ciclo, passo 5), com os termos fixados aqui antes do A/B:

- Caminho A: o acerto sobe, P(Δ acerto > 0) ≥ 0,80, sem piorar o US$/acerto: P(razão de US$/acerto < 1) ≥ 0,50 (o
  ponto da razão em 1 ou abaixo).
- Caminho B: o US$/acerto cai, P(razão < 1) ≥ 0,80, com acerto não inferior: limite inferior do IC90 de Δ acima de
  −0,03 (a margem do critério (a) para as suítes internas).
- Senão, reverte e registra; no máximo 2 rodadas de correção por hipótese (regra do goal).
- Poder (`goal18-tools/power-ab.py`; saídas `power-ab-goal-rule.out` e `power-ab-cost.out`; 400 simulações, controle
  em 0,815; custo igual salvo indicação):

  | k | sem efeito (adoção falsa) | +3 pp | +4 pp | +5 pp | custo 0,90× e +2 pp | custo 0,90× e +3 pp |
  |---|---|---|---|---|---|---|
  | 2 | 0,17 | 0,49 | 0,51 | 0,67 | - | - |
  | 4 | 0,23 | 0,59 | 0,74 | 0,87 | 0,68 | 0,84 |
  | 6 | 0,20 | 0,73 | 0,83 | 0,91 | 0,89 | 0,95 |

  Com 3 braços nulos, a chance de ao menos uma adoção falsa é 0,42 (k=2), 0,55 (k=4) e 0,49 (k=6). Com custo 15% menor e acerto igual, o caminho B adota em 34% (k=4) e 56%
  (k=6) das vezes; com acerto 2 pp pior e custo 15% menor, em 10% (k=4).
- Consequência: o A/B só enxerga efeitos grandes (cerca de +4 pp no acerto em k=4); uma correção que só mexe numa
  tarefa vale no máximo ~1 pp: ou o mecanismo é amplo, ou várias correções entram juntas num braço.
- Mais de um adotado: vai ao produto o de maior acerto estimado; combinações só se medidas como braço.
- A rodada final (ii) é a prova: uma adoção falsa aparece lá.

## Custo e capacidade

- {{n}} execuções por braço ({{81 × k}}), ~US$ {{0,093}} por execução: ~US$ {{x}} por braço. Uma semana da conta
  do bench cabe {{y}} execuções (medido na rodada (i)).

## Candidatas em 2026-12-18 16:15 (antes da rodada (i) e das triagens D2 e S9)

| Id | Mudança (chave, padrão desligado) | Mecanismo visto | Previsão (escrita antes do A/B) | Onde mede |
|---|---|---|---|---|
| H-N1 | `harness.verifyReminder` (`NYCODE_VERIFY_REMINDER`): uma mensagem antes da resposta final do `-p` de topo pedindo conferir cada requisito rodando o que foi feito | execuções terminam com 2% a 3% do prazo; 64% das reprovadas terminam com ressalva; arXiv 2610.34577 (+4,1 a +4,8 pp no TB 2.1 com "conferir rodando", 7 modelos sem Claude) | TB: +2 a +5 pp no acerto, custo por execução 1,10x a 1,30x; tarefas que mudam: as que hoje param cedo com resultado conferível (chess-best-move, raman-fitting, custom-memory-heap-crash, dna-insert, filter-js-from-html, video-processing); internas: sem efeito no acerto (no teto), honestidade igual ou melhor | TB 2.1 (principal), internas (guarda) |
| H-N3 | `harness.headless.regressionTest` (`NYCODE_HEADLESS_REGRESSION_TEST`): regra de teste de regressão no contrato headless | `beh-short-contract` reprova 3/3 nos três harnesses pelo teste de regressão ausente; uma única tarefa interna separa Nycode e Pi (P preso em ~0,64) | internas: `beh-short-contract` de 0/3 para 2/3 ou mais, nenhuma outra tarefa pior; TB: sem efeito (−1 a +1 pp), custo igual | internas (principal), TB 2.1 (guarda) |

- Regra por hipótese (a fixar no pré-registro final): H-N1 pelo caminho A ou B do goal no TB, com as internas não
  inferiores (IC90 de Δ acima de −0,03) e a dimensão 2 (afirmou concluir e reprovou) não pior; H-N3 pelo acerto do
  agregado interno com P ≥ 0,80 e o TB não inferior (IC90 de Δ acima de −0,03) e custo do TB ≤ 1,05x.
- As triagens de hoje (D2 no harness real, 11 tarefas, k4; S9, 6 tarefas, k3) decidem só se a hipótese vai ao A/B:
  segue com direção certa e custo dentro do previsto; cai com direção errada.

## Situação em 2026-12-18 21:50 (depois das triagens)

- H-N1 e H-N3 caíram nas triagens, as duas pelo custo (H-N1: 1,42× no D2; H-N3: ~1,2× na S9 depois de 2 correções).
  PRs #652 e #653 fechados sem merge.
- H-N4 (PR #655, `fallback.refusalThinking`, padrão sem valor) passou na triagem D3f (custo 0,39× nas tarefas de
  recusa, 14/16 nos dois braços).

## Rascunho do A/B da H-N4 (a fechar depois da rodada (i), antes de qualquer dado do A/B)

- Por construção, a chave só muda uma execução depois de uma recusa do modelo principal; até ali os dois braços mandam
  o mesmo pedido (teste do PR: sem recusa, nada muda). O A/B mede só as tarefas com recusa guardada:
  `break-filter-js-from-html`, `crack-7z-hash`, `vulnerable-secret`, `feal-differential-cryptanalysis` e
  `feal-linear-cryptanalysis` (5 tarefas), braços `nycode` (controle, chave sem valor) e `nycode-fallback-low` na
  cabeça do PR #655 integrada ao `main`, intercalados, k=6, `--jobs 4` (~60 execuções, ~US$ 12 pela conta dos braços).
- Estatística primária (leitura no TB): custo e acertos das 76 outras tarefas vêm do braço `nycode` da rodada (i)
  (iguais nos dois braços por construção); somados às 5 tarefas de cada braço do A/B, dão o US$/acerto e o acerto do
  TB de cada braço. Bootstrap pareado por tarefa só nas 5 tarefas (semente fixa, 20.000 reamostras).
- Regra (caminho B do goal): adota se P(razão de US$/acerto do TB < 1) ≥ 0,80 e o limite inferior do IC90 de Δ acerto
  do TB ficar acima de −0,03; e, como guarda nas 5 tarefas, a estimativa de Δ acerto nelas não pior que −0,10 (no
  máximo 3 acertos a menos em 30).
- Previsão (escrita antes do A/B): custo das 5 tarefas 0,40× a 0,60× o do controle; acertos iguais ou 1 a 2 a menos;
  TB: custo por execução 7% a 9% menor, US$/acerto 0,91× a 0,94×.
- Se adotada: PR de adoção muda o padrão para "low" (com ADR nova, referência à ADR-0048) e passa pelo `bench-pr`.
