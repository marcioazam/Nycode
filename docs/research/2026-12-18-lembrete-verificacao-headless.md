# Lembrete de verificação antes da resposta final no headless (2026-12-18)

Hipótese H-N1 do goal de 2026-12-18 ([goal-2026-12-18.md](../bench/goal-2026-12-18.md)): no `-p` de topo, uma vez por
execução, antes da resposta final de um turno que chamou ferramenta, uma mensagem pede para conferir cada requisito da
tarefa contra o estado real, rodando o que foi feito. Continua
[2026-12-11-verificacao-headless.md](2026-12-11-verificacao-headless.md) (H7, verificação no prompt de sistema).

## Perguntas

1. Um passo de conferência na hora de terminar, num harness de agente de código, tem efeito medido? Quanto custa?
2. Que texto funciona: reler o trabalho ou rodar o que foi feito?
3. Algum harness aberto tem esse passo, e com que resultado?

## Evidência nas trajetórias (sem gasto)

- Finais do Nycode de 2026-12-17 (`5b6cf9751`, k=2, TB 2.1): as execuções terminam com mediana de 2% a 3% do prazo da
  tarefa, aprovadas e reprovadas (`goal18-tools/doubt-scan.py`).
- 64% das reprovadas terminam com uma ressalva do próprio modelo ("I haven't tested", "I don't trust the fit", "by
  eye", "did not run oligotm"); 55% das aprovadas também. Exemplos: `chess-best-move` (um lance de mate achado a olho;
  a tarefa pede todos), `raman-fitting` (não descobre a conversão do eixo e para com "não confio no ajuste"),
  `custom-memory-heap-crash` (não confere o código de saída do build de release; quando confere, abre o gdb e acha o
  crash).
- Emulador do pedido (mesmo dia, mesmas tarefas): a ressalva aparece no formato do pedido do Pi na mesma proporção que
  no do Nycode. É comportamento do modelo, não do prompt do Nycode.

## Evidência externa

| Afirmação | Fonte | Trecho | Tipo |
|---|---|---|---|
| deepagents-cli de 52,8% para 66,5% no TB 2.0 com o modelo fixo; entre as mudanças, um middleware que intercepta o agente antes de sair e pede uma passada de verificação contra a especificação; sem ablação por peça | [LangChain, 2026-02-17](https://www.langchain.com/blog/improving-deep-agents-with-harness-engineering) | "a PreCompletionChecklistMiddleware that intercepts the agent before it exits and reminds it to run a verification pass against the Task spec" | medido, sem ablação |
| TB 2.1 (31 de 89 tarefas, 3 tentativas por modelo e tarefa; tabelas sem intervalos), média de sete modelos de código sem Claude: reabrir a conclusão só para reler as mudanças rende +0,7 pp; "rodar e conferir" +2,6 (mensagem automática) a +4,5 pp (sistema); "conferir rodando antes de terminar" no papel de usuário +4,1 pp, e +4,8 pp a 1,13x o custo quando dispara cedo | [arXiv 2610.34577](https://arxiv.org/html/2610.34577), tabela de resultados | "Before you finish: re-read every change you made" (+0,7) contra "Before we call this done - please double-check your work by actually running it, not by re-reading it" (+4,1) | medido |
| Mesmo artigo, números do TB: lembrete depois de editar, no papel de usuário, +5,4 pp (os três desenhos de lembrete depois de editar custam de 0,90x a 1,12x, sem custo separado por papel); gates que rejeitam a conclusão +2,1 a +6,0 pp a 1,60x a 1,76x; crítico independente (outro modelo, contexto novo, shell sem poder mudar o entregável) +5,9 a +9,5 pp a 1,13x a 1,25x | idem | "we recommend avoiding completion-time self-checking, as its gains are limited relative to the additional cost" | medido |
| SWE-agent intercepta o primeiro `submit` e mostra o diff com uma lista de higiene (rodar de novo a reprodução, apagar o script, reverter testes); nenhuma ablação achada | [docs do SWE-agent](https://swe-agent.com/latest/config/config/), [changelog](https://swe-agent.com/latest/installation/changelog/) | "review_on_submit_m" | descrição |
| Sonnet 5.5 em esforço baixo às vezes dá a tarefa por pronta sem rodar uma checagem; o parágrafo de verificação do guia torna isso raro (sem números) | guia do Sonnet 5.5, já lido em [2026-12-11-verificacao-headless.md](2026-12-11-verificacao-headless.md) | "reports a change as done without" | fornecedor |

## Consultas

| Pergunta | Perplexity | Provedor independente | Leitor |
|---|---|---|---|
| 1 | `perplexity_search` (LangChain, TB 2.0) | keenable `search_web_pages` | keenable `fetch_page_content` (arXiv 2610.34577) |
| 3 | `perplexity_search` (SWE-agent review_on_submit) | keenable `search_web_pages` | - |

## Lacunas

- Nenhuma ablação com Claude. O artigo de 2610.34577 usa sete modelos de outros fornecedores; o efeito varia por
  modelo, e o próprio artigo desaconselha a autochecagem na conclusão pelo custo.
- O texto da H-N1 não é o do artigo: junta "reler a tarefa" (requisitos esquecidos) com "conferir rodando". Só o A/B
  diz se funciona no Nycode.

## Decisão

- H-N1 com o texto "conferir rodando" (o desenho com melhor relação ganho por custo entre as conferências na
  conclusão do artigo), atrás de `harness.verifyReminder` (padrão desligado) até um A/B pré-registrado.
- Triagem antes do A/B: o D2 (harness real, 11 tarefas, k=4) mede direção e custo; o A/B completo segue a regra do
  goal (caminho A ou B) e mede também honestidade (afirmou concluir e reprovou) e autonomia, que o lembrete pode
  piorar.
- O crítico independente (o maior ganho do artigo) fica como candidata para depois, por custar 1,13x a 1,25x: com o
  critério de US$ por acerto contra o Pi, ganho de acerto precisa superar o aumento de custo.

## Resultado (2026-12-18)

- A H-N1 não foi ao A/B. Na triagem D2 (harness real, as 11 tarefas, k=4; leitura pré-registrada em
  [d2-prereg.md](../bench/goal-2026-12-18/prereg/d2-prereg.md)), o lembrete com o texto v3 subiu o acerto de 0,545
  para 0,682 (+13,6 pp, IC90 [+4,5; +22,7], P 0,99), mas o custo por execução foi 1,42× (IC90 [1,19; 1,69]), acima
  do limite de 1,30× da triagem. O PR #652 fechou sem merge.
- Detalhes e dados: [goal-2026-12-18.md](../bench/goal-2026-12-18.md), ciclo 1; execuções da triagem em
  `../bench/goal-2026-12-18/triagens/d2-54e547d8fe6b/`.

## Volta pela regra de 2026-12-21 (ciclo 12)

- Regra antiga: o `bench-pr` e o goal só adotavam uma mudança com custo e turnos pareados até 1,10 (1,30 na
  triagem). A H-N1 caiu só por isso: acerto +13,6 pp, mas custo por execução 1,42×.
- Regra nova (ADR-0060, [emenda do dono](../bench/goal-2026-12-18.md), 2026-12-21): adota-se quando o acerto sobe
  com P >= 0,80 e a razão de US$/acerto fica em até 1,25. Na D2 (11 tarefas difíceis do TB, k = 4, commit
  `54e547d8fe`, braço `nycode-verify-reminder`) o acerto foi de 0,545 para 0,682 (+13,6 pp, P 0,99), com custo por
  execução 1,42× e US$/acerto 1,13×.
- Custo projetado, sem o corte por tamanho abaixo (nota do ciclo 12, sobre as trajetórias da D2): TB inteiro de
  1,17 a 1,22×; tarefas internas de 1,24 a 1,32×, curtas, onde o extra pesa mais.
  Sem ganho de acerto nas internas, o US$/acerto fica no limite.
- Mudança: `harness.verifyReminder` passa a `true` por padrão (`NYCODE_VERIFY_REMINDER=0` desliga e vence o
  arquivo), com o texto v3 que a D2 mediu, sem alteração. O braço de controle é `nycode-verify-reminder-off`
  (`NYCODE_VERIFY_REMINDER=0`), contra o `nycode`.
- Corte por tamanho do turno: o lembrete só dispara depois de pelo menos 8 chamadas ao modelo no turno (era 6; ver a
  nota de 2026-12-22) (`VERIFY_REMINDER_MIN_CALLS`, constante interna, sem chave). O `bench-pr` reprova razão de
  turnos por tarefa acima de 1,25, e as tarefas internas da rodada (i) terminam quase todas em 2 a 4 chamadas, onde o
  lembrete somaria cerca de 2; na D2, as execuções que ainda recebem o lembrete guardam cerca de metade do ganho.
- O A/B novo é pré-registrado antes de qualquer dado; o texto entra em
  `docs/bench/goal-2026-12-18/prereg/hn1b-ab-prereg.md` junto com os dados. O efeito com a regra nova ainda não foi
  medido: os dados da D2, vistos antes da emenda, não contam como prova de adoção. Se o A/B não passar pela
  ADR-0060, o padrão volta a `false` (ADR-0061).

## Nota de 2026-12-22 (H-N1b): resposta `OK` e corte em 8

- Na triagem armazenada o modelo sempre conferia (44 de 44 execuções) e depois escrevia a resposta final de novo: 366
  tokens na mediana, do tamanho da primeira, 23,5% do que o lembrete custa. Se a primeira ainda vale, a segunda é
  desperdício.
- Mudança: a última frase do lembrete deixa o modelo responder só `OK`, e o harness entrega a primeira resposta
  (`keptAnswer` e o tratador de `message_end`, em `completion-gate/index.ts`). A sonda de 2026-12-22 passou a regra:
  48 de 48 estados chamam uma ferramenta com o texto novo e 48 de 48 com o antigo.
- O corte sobe de 6 para 8 mensagens: a conferência custa quase o mesmo tempo qualquer que seja o tamanho da execução, e
  abaixo de 8 ela gasta a margem de parede do goal. A triagem não separa os dois cortes: na faixa de 6 e 7 mensagens ela
  tem 3 de 10 sem o lembrete e 8 de 13 com ele, quase tudo de uma tarefa que cai em faixas diferentes nos dois braços. A
  chave, o braço e o resto ficam como estão.
