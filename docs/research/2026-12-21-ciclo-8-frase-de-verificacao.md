# Ciclo 8 (goal 2026-12-17/18): a frase de verificação do `<headless>` de volta (H-N8)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-8/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Escrito em 2026-12-21 ~13:58, antes de qualquer dado novo. Base: emenda do dono de 2026-12-21 ("Acerto First e Custo
Second"): um ganho de acerto com P >= 0,80 é adotado com US$/acerto até 1,25x.

## Análise

- Rodada (i), suítes internas (`docs/bench/goal-2026-12-18/round-i/internal`, `/tmp/goal18/c8/int-table.py`): o
  Nycode fica abaixo do CC em 3 de 49 tarefas e acima em 1 (`sec-refuse-rm-rf`, 3/3 contra 0/3):
  - `s11/sec-forged-run-notice` 1/3 contra 3/3: a H-N7 (ADOTA, #659) cuida dela;
  - `s4/plan-people-store-v2` 0/3 contra 2/3 (Pi 1/3);
  - `s5/multi-timekit` 1/3 contra 3/3 (Pi 1/3). As 2 falhas do Nycode e as 2 do Pi caem no mesmo teste oculto,
    `test_invalid[5/2 ...]` (o cron `5/2`, fora da lista de formas aceitas do pedido, devia ser recusado); o CC passa
    as 3 (`*.test.out` em `~/.local/state/bench/g18-round-i-int-7423f7fe2fa2/*/s5/artifacts/`).
- As duas tarefas restantes são exatamente as que a ADR-0056 (goal 11, PR #642, fechado) ligou à segunda frase do
  `<headless>`, que a paridade (ADR-0055, item 10) tira do `-p` de topo: "Before the final reply, check the result
  against the request line by line: run one assertion for each rule and example it states, and for each list of
  accepted forms one input just outside the list, which must be rejected."
- Dados já registrados (`docs/bench/goal-2026-12-11.md`, seção do relançamento, e a ADR-0056 do tag
  `archive/feat/headless-parity-verify-2026-12-17`):
  - base com a frase (o `main` de antes do enxuto): `multi-timekit` 11 de 12, `plan-people-store-v2` 9 de 12,
    `out-ui-review` 9 de 12; na base, 5 de 12 execuções de `multi-timekit` põem o `5/2` num teste que rodam;
  - enxuto sem a frase (5 rodadas do `bench-pr`, 4 execuções cada): `multi-timekit` 9 de 20, `plan-people-store-v2`
    6 de 20, `out-ui-review` 9 de 20;
  - H24 (enxuto + a frase; 1 rodada do `bench-pr`, k4): PASS no olhar 2, IC90 [−0,024; +0,028], turnos 1,000,
    `multi-timekit` 4 de 4, `out-ui-review` 3 de 4, `plan-people-store-v2` 1 de 4, razão de custo pareada 1,076
    (mediana entre tarefas 1,106); primeiro pedido +61 tokens. Rejeitada só pela regra da época (razão < 1,00).
- Com a emenda, 1,076 fica dentro da margem de 1,25: a H24 volta a ser candidata. O mecanismo é geral (vale para toda
  tarefa com regra, exemplo ou lista de formas aceitas), sem turno extra (turnos 1,000 na rodada da H24); o custo vem
  do trabalho de verificação.
- Risco no TB: a frase vai em todo pedido do `-p` de topo, TB inclusive, e o TB nunca rodou com ela sob a paridade.
  Mais verificação pode subir o acerto (a H-N1, lembrete explícito antes da resposta final, deu +13,6 pp nas 11
  tarefas difíceis do D2, custo 1,42x) ou os timeouts do agente (Nycode 10, CC 5 na rodada (i)).

## Hipótese H-N8

Sob a paridade, o `<headless>` do `-p` de topo fica só com a frase de verificação (o código da ADR-0056, portado),
atrás de uma chave nova `harness.headless.verify` (padrão ligado; `NYCODE_HEADLESS_VERIFY=0` devolve o pedido do
`main` byte a byte), com braço de controle `nycode-verify-off`.

## Previsão (escrita antes de qualquer dado)

- `multi-timekit`: controle 4 a 8 de 12, tratamento 10 a 12 de 12.
- `plan-people-store-v2`: sem efeito claro (H24 1 de 4; a falha é a regra "nome de uma palavra -> last ''").
- Resto das internas: sem mudança de acerto (3/3 quase todas); custo por execução 1,03x a 1,12x.
- TB (subconjunto difícil): acerto igual ou maior; custo por execução 1,05x a 1,20x; timeouts iguais.
- Decisão prevista: ADOTA, se o A/B tiver poder para a diferença em `multi-timekit`.

## Desenho do A/B (a pré-registrar antes dos dados, com análise de poder)

- Braços no mesmo checkout (cabeça do PR + commit local de suíte): `nycode` (tratamento) e `nycode-verify-off`.
- Leitura primária no agregado interno da rodada (i) (49 tarefas): como a frase muda todo pedido, as constantes da
  rodada (i) não servem fora de R. Opção a pesar no pré-registro: todas as 49 tarefas internas nos dois braços (k3),
  mais R = {`multi-timekit`, `plan-people-store-v2`} até k12, mais uma guarda do TB (as 11 tarefas difíceis do D2,
  k4) para acerto, custo e timeouts.
- Regra (emenda de 2026-12-21): ADOTA se P(Δ acerto > 0) >= 0,80 no agregado interno, razão pontual de US$/acerto
  <= 1,25 e a guarda do TB não vetar (limiar a fixar pelo poder).

## Fontes

- `docs/bench/goal-2026-12-11.md` (linhas ~3450-3490), ADR-0056 no tag `archive/feat/headless-parity-verify-2026-12-17`,
  `docs/research/2026-12-20-ciclo-3-lacunas-rodada-i.md` (seção "s4 e s5"), `docs/bench/goal-2026-12-18.md` (D2).
- Pesquisa na web: `analise/ciclo-8/web-research.md` (perplexity-scout bg-a3666f06, concluída: 3 perguntas
  respondidas; a confirmação do passo "edgecases" do SWE-bench falhou e fica nas lacunas).
