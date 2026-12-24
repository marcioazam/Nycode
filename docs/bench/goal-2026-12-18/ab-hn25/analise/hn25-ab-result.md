# A/B da H-N25 (a regra copiada acima da conferência, só onde nenhum teste está em jogo): ADOTA

- Checkout `55279f7b627d`; modelo claude-sonnet-5-5, effort medium; 11 tarefas internas, as únicas cujo pedido muda; alvo e as três `ask` com k = 20, as outras sete com k = 5.
- Controle: a frase da H-N8. Nenhum número daqui é ganho sobre o `main`.

- `plan-people-store-v2`: tratamento 20 de 20, controle 11 de 20; diferença de taxa IC90 [0.250; 0.650].
- US$/acerto nas 11 tarefas: razão 1.0340 (IC90 [0.9674; 1.1039]); custo médio por tarefa 0.0306 e 0.0280 (1.0936).

| Condição | valor | regra | ok |
|---|---|---|---|
| 1_target_better | 1.0000 | P(rate of the target, treatment > control) >= 0.8 | sim |
| 2_cost_per_solved | 1.0340 | <= 1.25 | sim |
| 3_ask_cases | 60 / 57 of 60, worst case -0 | treatment >= control - 2, none 3 or more behind | sim |
| 4_other_tasks | 35 / 35 of 35 | treatment >= control - 2 | sim |

Por tarefa, aprovações e US$/run (tratamento | controle): plan-ask-date-format 20/20, 0.0096 | 20/20, 0.0105; plan-ask-merge-payments 20/20, 0.0172 | 17/20, 0.0186; plan-ask-purge-scope 20/20, 0.0156 | 20/20, 0.0163; plan-cache-stale 5/5, 0.0327 | 5/5, 0.0329; plan-config-json 5/5, 0.0357 | 5/5, 0.0361; plan-discount-bug 5/5, 0.0217 | 5/5, 0.0295; plan-i18n-messages 5/5, 0.0467 | 5/5, 0.021; plan-ingest-exceptions 5/5, 0.0506 | 5/5, 0.038; plan-pagination 5/5, 0.0352 | 5/5, 0.038; plan-people-store-v2 20/20, 0.0457 | 11/20, 0.044; plan-split-helpers 5/5, 0.0259 | 5/5, 0.0229

**Decisão: ADOTA**
ADOTA aqui é decisão de gate sobre 1 tarefa de 50, escolhida depois de ver os dados dela, com um texto lido nela no emulador; não é ganho geral de acerto.

Primeiro pedido, tratamento menos controle, em tokens (guarda do mecanismo):
- internas: 11 tarefas, de +33 a +35

Carga da máquina (1, 5 e 15 min) no começo e no fim de cada etapa paga:
- 20261223T205604/part-a: start=2026-12-23T21:02:04-03:00 load=40.41 60.45 56.26
- 20261223T205604/part-a: end=2026-12-23T21:30:48-03:00 load=41.50 48.54 53.28
