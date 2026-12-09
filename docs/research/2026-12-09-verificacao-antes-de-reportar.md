# Verificação antes de reportar: o ponytail no headless e as tarefas que só o Pi resolve (2026-12-09)

Hipótese 6 do goal de 2026-12-09 ([goal-2026-12-09.md](../bench/goal-2026-12-09.md)). Pesquisa sem gasto de bench,
sobre execuções já pagas: Nycode integ (`pano-tb21-integ-20261209`, parcial), Nycode 2.1.0, Claude Code 2.1.336 e
Pi 1.8.0 (rodadas de 2026-12-08).

## Pergunta

O Nycode para um passo de verificação antes do Pi? Se sim, o ponytail no modo headless (`harness.headless.ponytail:
"full"`) é a causa? Três trechos dele podem empurrar nessa direção:

- "End your reply with one or two lines: what you skipped or did not check": dá ao modelo uma saída aceita para
  declarar uma checagem como não feita em vez de fazê-la.
- "An installed dependency? Use it. Never add a dependency for a few lines": pode inibir instalar uma ferramenta só
  para checar (python-chess, primer3).
- "You are a lazy senior developer".

## Evidência nas transcrições

Tarefas que o Pi resolve e o Nycode não (Nycode = 2.1.0 + integ, até 4 execuções):

| Tarefa | Nycode | Pi | CC | O que o Pi fez a mais |
|---|---|---|---|---|
| chess-best-move | 0/4 | 2/2 | 0/2 | instala python-chess e enumera os mates; o Nycode lê o tabuleiro a olho ("I did not run a chess engine") |
| custom-memory-heap-crash | 0/4 | 2/2 | 2/2 | roda `./release >/dev/null; echo $?`, vê 139 e abre o gdb; o Nycode roda só `./release \| tail`, não vê o segfault e reporta "the program did not crash for me" |
| dna-insert | 0/4 | 1/2 | 0/2 | na execução que passa, instala `primer3` por apt e mede o Tm com `oligotm`; o Nycode reporta "oligotm isn't installed" |
| raman-fitting | 0/3 | 2/2 | 0/2 | erro de conversão de unidade do modelo |
| mteb-leaderboard | 0/4 | 1/2 | 1/2 | modelo escolhido errado; "did not check release dates" |
| make-doom-for-mips | 0/4 | 1/2 | 0/2 | timeout de 30 min |

Admissão de resultado não verificado no texto final (regex sobre "did not / couldn't / haven't ... run, check,
verify, confirm", "isn't installed", "by eye", "by hand"), nas 134 execuções pareadas sem erro de infraestrutura:

| Braço | Execuções com admissão | Falhas com admissão | Execuções sem admissão | Falhas sem admissão |
|---|---|---|---|---|
| Nycode integ | 90 (67%) | 17 | 44 | 9 |
| Nycode 2.1.0 | 82 (61%) | 14 | 52 | 13 |
| Pi 1.8.0 | 52 (39%) | 7 | 82 | 12 |

O Claude Code não entra: o trace dele tem outro formato e o script não extrai o texto final.

Das 13 execuções que o Pi resolve e o integ não, 9 terminam com admissão. Em pelo menos 5 (chess ×2,
custom-memory-heap-crash ×2, dna-insert r1), a checagem que faltou custava um comando ou uma instalação, e o Pi fez
essa checagem.

## Evidência contra

- A admissão acontece depois da decisão de parar, então separar as execuções por ela não prova causa. Boa parte da
  diferença (67% contra 39%) é mecânica: o ponytail manda escrever essa linha.
- O Claude Code, que não tem ponytail, também falha chess-best-move, raman-fitting, dna-insert e make-doom-for-mips
  (0/2 em cada). Nessas quatro tarefas, a diferença para o Pi pode ser variância do modelo em k2.
- Instalar ferramentas é igualmente frequente nos dois: o Nycode instala em 41 de 155 execuções, o Pi em 43 de 162.
- O prompt headless já pede verificação ("Before the final reply, check the result against the request line by
  line: run one assertion for each rule..."), e mesmo assim o modelo parou antes.
- A/B do ponytail de 2026-11-11 (84 células, benchmark do próprio ponytail): 42/42 nos dois braços, custo 0,80×. As
  tarefas eram pequenas e o acerto bateu no teto, então o A/B não mede o efeito no acerto do TB.
  Fonte: [decisoes-nucleo-harness-pessoal-2026-11-24.md](../harness/decisoes-nucleo-harness-pessoal-2026-11-24.md),
  seção B1.
- O padrão headless `off` (achado 15, `5692db913`) foi revertido em 2026-11-30 só por custo: +7% de saída e +18% de
  custo no bench-pr das suítes internas. O acerto no TB nunca foi medido
  ([integracao-main-2026-11-30.md](../audits/claudecode-vs-nycode/integracao-main-2026-11-30.md)).

## Evidência externa (Perplexity + keenable; URLs abertas)

| Afirmação | Fonte | Status |
|---|---|---|
| Num harness de agente, a falha mais comum foi o agente escrever a solução, reler o próprio código, achar que está bom e parar. Prompt de verificação mais um checklist antes de terminar levaram o TB 2.0 de 52,8 para 66,5 (vários ajustes juntos, sem isolar o efeito do prompt) | <https://www.langchain.com/blog/improving-deep-agents-with-harness-engineering> | verificada |
| Agir sobre uma suposição não verificada é o maior gatilho de erro decisivo em agentes de CLI (30,7%) | <https://latenteval.ai/research/how-coding-agents-fail-trajectories> | verificada (trecho da busca) |
| As falhas vêm de auto-verificação fraca, de declarar a tarefa inviável e de terminar cedo | <https://swe-marathon.org/swe-marathon-paper.pdf> | verificada (trecho da busca) |
| Contra: em modelos fortes, tirar o planejamento (que inclui turnos de verificação depois da edição) reduz custo com pouca ou nenhuma perda de acerto | <https://arxiv.org/html/2609.20804> | verificada |
| Contra: quando o agente entende a tarefa errado, a auto-verificação checa contra o mesmo erro | <https://turing.com/blog/terminal-bench-3-confident-failure> | verificada (trecho da busca) |

Nenhuma fonte mede o efeito de uma linha do tipo "diga o que não checou" no acerto.

## Certeza e decisão

Certeza de que tirar o ponytail no headless melhora o acerto no TB 2.1 sem regressão de custo: cerca de 60%. As
transcrições mostram o padrão de parar antes de verificar, mas não isolam o ponytail como causa. O Claude Code,
sem ponytail, falha 4 das 6 tarefas, e o efeito de custo medido antes vai no sentido contrário.

Fica abaixo de 90%, então não há mudança de código. Para subir a certeza, a medida é um A/B sem mudar o produto:

- Braço `nycode-ponytail-off` no bench (`bench/arms.toml`, `PONYTAIL_HEADLESS_MODE=off`, encaminhado ao container
  por `bench/harbor/nycode_agent.py`), no mesmo bundle do integ.
- TB 2.1 completo, 81 tarefas × k2, contra a rodada integ do mesmo build como controle. O ponytail age em todas as
  tarefas, então a rodada parcial seria a rodada inteira.
- Custo estimado: cerca de US$ 17.
- Regra de decisão: propor `off` no headless só se o acerto ficar ≥ integ com IC90 pareado sem perda, as recusas
  continuarem em zero e o US$/acerto ficar ≤ integ. A troca do padrão é decisão de harness: ADR novo e merge só com
  a palavra do dono.
