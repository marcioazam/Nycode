## Emenda do pré-registro da rodada (ii): critério (a) (2026-12-26, 20:20, antes de qualquer dado da rodada)

- **O que muda.** No TB 2.1 contra o Claude Code, passa com diferença medida de pelo menos 5 pontos e P(Δ > 0) >= 0,80
  (M5m); antes, P(Δ >= 5 pontos) >= 0,80 (M5). Em US$/acerto contra o Pi, no TB 2.1 e nas internas, passa com P(razão <
  1,5) >= 0,80 (P15); antes, 1,25. Contra o Claude Code o limite continua 1,25. Nada mais muda.
- **Quem e quando.** O dono, em 2026-12-26 às 19:51: "sim, B", em resposta a "Critério da rodada final: A, B ou C?". O
  agente propôs as três opções em 2026-12-25 e recomendou a B.
- **Por quê, dito como foi.** As execuções feitas entre a rodada (i) e esta deram ao Nycode 92,4% no TB 2.1, contra
  85,4% do Claude Code guardado, com o custo por acerto em 1,25 vez o do Pi. Por elas, o critério anterior quase não
  podia passar: provar 5 pontos com 81 tarefas pede uma vantagem maior que a estimada, e o custo contra o Pi estava em
  cima do limite. É uma escolha feita depois de ver estimativas, e facilita passar. Nenhuma execução da rodada existia.
- **Chance simulada do (a)**, 300 rodadas, com as duas leituras do custo (1,442 e 1,324 vez a rodada (i)): critério
  anterior 0,00 e 0,04; opção B 0,58 e 0,76; opção C (limite de 1,4) 0,17 e 0,65.
- **O que o leitor sempre vê ao lado:** o (a) pelo critério anterior (`verdict_m5_125`) no relatório e no README; P(Δ >=
  5 pontos), P(razão < 1,25) contra o Pi e o veredito de cada um no `verdict.json` e na tabela do relatório.
- **A regra de parada que isto reabre.** `rest-prereg.md` e a emenda dele, de 2026-12-25, pedem duas bases com P((a)) >=
  0,50, e a primeira, abaixo disso, encerra a conta sem medir mais nada. No critério anterior ela deu 0,00 a 0,04:
  NO-GO. A escolha do dono muda o critério que as duas bases leem, e por isso a primeira é lida de novo, com as mesmas
  execuções, 1.000 rodadas e o custo medido; só se der >= 0,50 o complemento de 38 tarefas é medido. O resto da regra
  não muda: as mesmas contagens, a mesma ordem, o mesmo limite, nenhuma medida repetida.
- **Aviso sobre a chance.** O revisor de 2026-12-25 estima que uma chance simulada entre 0,50 e 0,65 está alta em 0,05 a
  0,20. O número sai sempre com este aviso ao lado.
- **Conta de poder.** As taxas do TB vêm das cabeças integradas (`rest-prereg.md` e a emenda dela). O custo é o maior
  entre o dos A/Bs (1,19) e o medido nas cabeças integradas (`round-ii-tb-cost.json`): cada tarefa com o mesmo peso, só
  as execuções da cabeça mais nova que a rodou, contra a rodada (i), pela contagem da ferramenta de poder. Fixado aqui
  antes de rodar o complemento de 38 tarefas. O limite para lançar continua P((a)) >= 0,50.
