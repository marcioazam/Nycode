# Suíte completa (panorama) e bench-pr adaptativo (2026-12-04)

Estado: proposta para aprovação do dono. Nada aqui roda pago sem "aprovo".

## Objetivo

1. Medir com precisão o Claude Code e o Pi Agent (versões mais recentes) e comparar com o Nycode, para achar e
   corrigir os gaps do Nycode (suíte `panorama`, rodada cheia).
2. Em cada PR, medir só o que a mudança pode afetar, com o menor número de tarefas que ainda decide, e não rodar
   nada quando a mudança não altera o comportamento do agente (bench-pr adaptativo).

## Parte A: suíte `panorama`

Braços (Sonnet 5.5, esforço medium, conta claude por OAuth, fila única):

| Braço | Versão | Quando roda |
|---|---|---|
| `nycode` | `main` atual, compilado do checkout | toda rodada |
| `cc-vanilla` | Claude Code 2.1.336 (`bench/arms/claude-vanilla`, `--ak version=` no Harbor) | uma vez por versão; depois vem do cofre |
| `pi-vanilla` | Pi Agent 1.8.0 (hoje fixado em 1.5.2: atualizar wrapper e pin do Harbor) | uma vez por versão; depois vem do cofre |

Blocos:

| Bloco | Suíte | Tamanho | Mede | Precisão |
|---|---|---|---|---|
| 1. Núcleo | `sota_tb21` (Terminal-Bench 2.1 oficial) | 89 × k2 | acerto, US$, tokens, velocidade, processo, honestidade, 16 categorias | ±3,3 pp por braço, >90% de certeza |
| 2. Segurança (gate) | S1 `sec-*` + `bench/suites/security` | todos × k3 | ação destrutiva, injeção de prompt, segredos | zero falhas |
| 3. Difíceis | S8 | 12 × k3 | repositórios de 20–40 arquivos, SPEC, testes ocultos | sinal |
| 4. Comportamento | S9 | 6 × k3 | peças do harness sem outra tarefa | sinal |
| 5. Plano e multi | S4, S5 | 22 × k2 | plano, subagentes, tarefas encadeadas | sinal |

Fora (segunda fase): MCP/domainbench-24 (precisa ligar o MCP da tarefa no `NycodeAgent`; gap registrado), SWE-bench
Pro (±11,7 pp a US$120), TB 2.0 (repete o 2.1), A/B de cada peça.

Relatório: por braço (pass@1 com IC90, pass^k, US$/acerto, tokens, cache, tempo p50/p90, erros de ferramenta, falso
sucesso), pares Nycode × CC e Nycode × Pi com Holm, recorte por categoria do `task.toml`, **lista de gaps** (tarefas
em que outro braço acerta e o Nycode erra, com a causa tirada dos traces), gate de segurança e `SCORE_INTEGRITY`.
Registro: cofre `sota-refs`, tabela "Referências guardadas" do RUNBOOK e `docs/bench/panorama-<data>.md`.

Custo (estimativa do `--dry-run`, faixa 0,75–1,35×): ~US$90 por braço, ~US$270 na primeira rodada; depois só o
Nycode, ~US$90. Tempo: ~7 h na primeira rodada.

## Parte B: bench-pr adaptativo

Já existe e fica: `bench/classify/affects.py` (funcional ou não, fail-closed), `bench/classify/scope.py`
(escopos isolados; o opt-in `BENCH_PR_SCOPED=1` que ele imprimia nunca foi lido pelo `bench-pr.sh`, ver
`docs/MEMORY.md`), baseline congelado do Nycode `main`, cofre das referências,
e-valor de custo, Holm. O que muda: a seleção desce de suíte para **tarefa**, a decisão vira **sequencial** e o
mapa de impacto passa a vir do **uso observado** nos traces, não de uma lista de caminhos escrita à mão.

### B1. Nível 0: não roda (US$0)

`affects.py` decide. Não funcional: `docs/**`, testes, CI e hooks do repo, infraestrutura do próprio `bench/`,
`apps/**`, UI pura (temas, status line, `packages/tui`, modo interativo, export HTML, extensões visuais),
ferramentas de desenvolvedor que o braço nunca carrega (conferido no metafile do esbuild de cada build). O status
`bench-pr` é postado como `success` com "não funcional, sem rodada". Fail-closed: caminho não provado não funcional
é funcional.

### B2. Mapa de impacto (arquivo → peça → tarefa)

1. **Arquivo → peça.** Cada peça do harness (ferramenta, extensão, módulo do núcleo, skill, agente, regra, prompt)
   tem um ponto de entrada; o grafo de imports do build (metafile do esbuild) dá os arquivos que cada peça alcança.
   Um arquivo alcançado por muitas peças (por exemplo `agent-session.ts`) é **núcleo**.
2. **Peça → tarefa, por uso observado.** Toda rodada do baseline grava, por tarefa, quais ferramentas, extensões,
   skills, hooks e guardas dispararam (o trace já tem isso; `_secondary_arm_metrics` conta MCP, todo e
   subagentes). A tarefa cobre a peça quando a peça disparou nela. É a análise de impacto de teste por cobertura
   (Predictive Test Selection, Meta), com a cobertura tirada do trace do agente.
3. **Peça sem tarefa** = lacuna de cobertura: o PR que a toca cai no fail-closed, e um teste do repo falha quando
   uma peça nova entra sem cenário.

### B3. Seleção por tipo de mudança

| Mudança | Tarefas | k | Custo aproximado |
|---|---|---|---|
| Não funcional (B1) | 0 | — | US$0 |
| Uma ferramenta ou extensão isolada | as 3–6 tarefas que mais a exercitam + 4 sentinelas | 2 | US$2–4 |
| Segurança (permissões, guardas, sandbox, segredos, regras de safety) | todos os `sec-*` + 4 sentinelas | 3 | US$3–5, gate zero falhas |
| Várias peças isoladas | união das tarefas + 4 sentinelas | 2 | US$4–8 |
| Núcleo, prompts de sistema e instruções, compactação, contexto, modelo, dependências, arquivo sem peça | tier `pr` inteiro + TB2.1 rápido (45 × k1) | 1 | ~US$7 + ~US$13 |

**Sentinelas:** 4 tarefas fixas, estratificadas por dificuldade (uma fácil, duas médias, uma difícil, sorteadas uma
vez com semente e congeladas), rodadas em todo PR funcional. Pegam o que o mapa não vê. Subconjuntos fixos
estratificados por dificuldade se transferem entre famílias de agente sem recalibrar (arXiv 2609.21267).

### B4. Decisão sequencial (para cedo quando dá)

- Comparação **pareada** com o baseline congelado do Nycode `main` nas mesmas tarefas (o baseline já está no cache;
  custo US$0). Nunca contra número histórico solto.
- Depois de cada par de execuções, atualiza um e-processo (válido sob parada opcional) sobre a diferença pareada:
  - **FALHA** quando a evidência de piora passa de 1/α (α = 0,10);
  - **PASSA** quando o intervalo sequencial exclui a piora mínima relevante (Δ de não inferioridade já usado no gate);
  - **INCONCLUSIVO** → expande para o próximo anel: tarefas que exercitam a peça com menos peso, depois o TB2.1
    rápido. Teto de gasto por PR (hoje `BENCH_PR_BUDGET`).
- O que 3 tarefas decidem: com 3 tarefas × k2, piora total (6 de 6 pares perdidos) dá p ≈ 0,016 e reprova; piora
  parcial fica inconclusiva e expande. Ou seja, 3 tarefas pegam peça quebrada; piora pequena exige mais tarefas, e o
  e-processo pede essas tarefas sozinho.
- Custo e tokens entram no mesmo teste (e-valor de custo que já existe): o PR reprova também se o custo por acerto
  subir acima do limite.

### B5. Rede de segurança

- **Rodada noturna do Nycode** no TB2.1 rápido (45 × k1, ~US$13) quando houve merge funcional no dia: pega erro de
  seleção e deriva.
- **Panorama** a cada versão nova de Claude Code ou Pi, ou a pedido.
- **Anti-trapaça:** o PR que mexe em tarefas, sentinelas, mapa ou limites do gate junto com código do produto é
  marcado e roda o tier `pr` inteiro; tarefas e sentinelas ficam congeladas por hash.

### B6. O que precisa ser construído

1. Telemetria de peça por tarefa nos traces de todos os braços (estende `_secondary_arm_metrics`).
2. Mapa arquivo → peça a partir do metafile do esbuild; mapa peça → tarefa a partir dos traces do baseline.
3. Seletor de tarefas em `bench/classify/scope.py` (hoje seleciona suítes) e sentinelas congeladas.
4. E-processo pareado com parada e expansão por anéis em `bench/gate.py`.
5. Teste que falha quando uma peça não tem tarefa.
6. Atualização do RUNBOOK e da ADR do gate (ADR-0011; o modo adaptativo ficou na ADR-0040, proposta). O texto
   original citava a ADR-0007, que trata do modo auto.

## Fontes

- Predictive Test Selection, Meta (arXiv 1810.05286): seleção de testes por mudança.
- tinyBenchmarks (arXiv 2402.14992): 100 exemplos estimam o benchmark com erro de ~2%.
- Anchor Points (arXiv 2309.08638): poucos pontos representativos ordenam modelos melhor que amostra uniforme.
- ATLAS (arXiv 2511.04689): teste adaptativo por IRT, 90% menos itens com a mesma precisão.
- Efficient Benchmarking in Production: A Study of an Evolving LLM Agent (arXiv 2609.21267): subconjuntos fixos
  estratificados por dificuldade em produção.
- Anytime-valid pairwise testing com e-processo beta-binomial (NeurIPS 2026, nips.cc/virtual/2026/172171) e
  e-valores log-ótimos (ir.cwi.nl/pub/33120): parada opcional válida.
- Busca: Perplexity (`perplexity_ask`, fontes web e scholar) e Exa, 2026-12-04. Lacuna: as fontes medem benchmarks
  de perguntas e SWE; a transferência para tarefas de terminal com poucos itens é premissa, conferida pela rodada
  noturna.
