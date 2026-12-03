# Medição dos achados classe B nas sessões reais (2026-12-02)

Tarefa 18 de [implementacao.md](implementacao.md): antes de escrever código, medir quanto do custo ou das execuções cada
achado B ataca. Nenhuma chamada de modelo, só leitura dos registros de sessão.

## Base e método

- Fonte: `~/.nycode/agent/sessions/**/*.jsonl` modificados nos 30 dias anteriores a 2026-12-02: 556 sessões, 69.880
  mensagens do assistente, 71.462 chamadas de ferramenta (47.541 de `bash`), 3.931 mensagens do usuário. Custo somado:
  US$ 4.706,24, do campo `usage.cost.total` a preço de tabela. A conta do dono é por assinatura, então o valor serve para
  comparar proporções.
- Só a sessão principal. As regras de leitura seguem as de `docs/audits/engenharia-harness-pesquisa/medicao.md` (custo de
  uma chamada = custo da mensagem do assistente dividido pelo número de chamadas da mensagem).
- Scripts avulsos, somente leitura, fora do repositório, em `~/.local/share/nycode-audits/kimicode-vs-nycode/`:
  `kimi-b-measure.mjs` (todos os achados), `kimi-todo-measure.mjs` (achado 23) e `kimi-plan-results.mjs` (achado 24).
- Critério (plano, A8; mesma régua da ADR-0018): o achado segue se o que ele ataca soma pelo menos 0,5% do custo ou aparece
  em pelo menos 2% das execuções relevantes. Quem segue ganha PR própria atrás de chave `experimental.*` desligada e só vira
  padrão com ganho na rodada da suíte do bench que exercita o comportamento.
- Limite: o dono roda com bypass ligado, então pedidos de permissão não aparecem nos registros. A conta mede o que o
  achado mudaria, não o efeito da mudança.

## Resultado por achado

| Achado | O que foi contado | Valor | Critério | Decisão |
|---|---|---|---|---|
| 06 cache Kimi | mensagens de provedor Kimi ou Moonshot | 0 (US$ 0) | 0% | rejeitado: sem uso |
| 07 item 1 + 18 | erros 413, `request_too_large` ou "exceeds the maximum size" | 0, em 169 sessões com imagem | 0% | rejeitado |
| 12 item 2 | primeira resposta depois de troca de modelo (medição de 2026-12-01) | 2,1% do custo evitável | passa | adiado: decisão do dono sobre a PR #500 |
| 13 item 3 | erros 400 que citam `tool_use`, `tool_result` ou `tool_call_id` | 0 | 0% | rejeitado |
| 16 item 2 | resultado MCP sem texto e sem imagem | 1 de 796 (0,13%) | abaixo | rejeitado |
| 16 item 3 | resultado MCP com erro 401 ou de autenticação | 0 de 796 | 0% | rejeitado |
| 17 item 2 | mensagens do assistente com erro (ficam no contexto) | 517 (0,74%) | abaixo | rejeitado |
| 17 itens 3-4 | runs interrompidos | 431 de 3.931 (11,0%) | passa | adiado: `agent-loop.ts` em divisão no épico |
| 19 | sessões com compactação que releem arquivo já lido antes dela | 41 de 106 (38,7%); custo das releituras US$ 12,63 (0,27%) | passa (execuções) | segue: PR com chave, suíte `s10` |
| 20 item 2 | `bash` com `cd <subdir> &&` para pasta com `AGENTS.md` ou `CLAUDE.md` | 0 de 11.651 `cd` | 0% | rejeitado |
| 20 item 3 | `edit`/`write` em `AGENTS.md`, `CLAUDE.md` ou `SKILL.md` | 133, em 35 sessões (6,3%) | passa na contagem | rejeitado: quem edita é o próprio agente, que já tem o texto novo no contexto; recarregar duplica o texto e quebra o cache |
| 21 | `bash` com `tail` em arquivo; `wc -l` seguido de `read` | 66 (0,14% dos `bash`); 3 | abaixo | rejeitado; os 4.589 `sed -n` já têm `read` com `offset`/`limit` |
| 22 | `bash` que começa com `git` ou `gh` | 3.386 (7,1%) | passa na contagem | rejeitado por segurança (abaixo) |
| 23 item 1 | resultados de `todo` (fora `add` e `list`) com item pendente e nenhum `in_progress`, onde a dica apareceria; sessões com `todo` que terminam com item aberto | 850 de 3.810 (22,3%); 28 de 105 (26,7%) | passa | segue: PR com chave, suíte `s8` (`hard`) |
| 23 item 2 | resultados negados pelo guard | 8 | abaixo | rejeitado |
| 24 | sessões de plano com mais de um envio; envios recusados pelo usuário (`Plan not accepted`) | 19 de 44 (43,2%); 9 de 72 envios (12,5%) | passa | adiado: o ganho depende de uma pessoa escolhendo a abordagem, e o bench aprova sozinho, então nenhuma suíte mede; o registro não diz por que o plano foi recusado |
| 25 | sessões com `/btw` | 1 (4 entradas) | 0,18% | rejeitado |
| 26 | `bash` que estourou o tempo | 67 (0,14%), US$ 3,63 (0,08%) | abaixo | rejeitado; `run_in_background` e `backgroundOnTimeout` já cobrem o build longo |
| 27 | não ataca custo nem acerto | — | — | rejeitado: alcance de produto, como o KD14 |

### Achado 22: por que a contagem não basta

`git status`, `git log`, `git diff` e `git show` executam programas da configuração do repositório: `core.fsmonitor` roda
em todo `status`, `diff.external` e os filtros `textconv` rodam no `diff` e no `show`, e `core.pager` roda quando há
terminal. Um repositório com `.git/config` hostil transformaria um comando classificado como somente leitura em execução
arbitrária, justamente nos modos que prometem não mudar nada (plano e `dontAsk`). Neutralizar isso exigiria reescrever o
comando com `-c core.fsmonitor=` e afins, o que o classificador não faz (ele só classifica,
`packages/coding-agent/src/core/permissions/guard/modes/classify.ts:1-2`). Como o dono roda com bypass, a taxa real de
pergunta também não pode ser medida nos registros.

## O que segue

| Achado | Chave proposta | Suíte do bench | Branch |
|---|---|---|---|
| 19 | `experimental.compactionRecoveryPointer` | `s10` (`long`, `--tier long`) | `feat/kimi-b-k19` |
| 23 item 1 | `experimental.todoHint` | `s8` (`hard`, `--tier hard`) | `feat/kimi-b-k23` |

As rodadas pagas só rodam com o "aprovo" do dono (tarefa 20).

## Resultado das rodadas (tarefa 20, 2026-12-02)

Com o "aprovo" do dono: `claude-sonnet-5-5`, k=3, braço `nycode` como controle na mesma branch, ordem dos braços
alternada por caso e repetição (quem roda primeiro paga a gravação do cache). Tokens somam entrada, saída, leitura e
gravação de cache; a razão é a média geométrica por par, com IC90 por bootstrap. Script, saídas e resumo:
`~/.local/state/bench/ab-kimi-2026-12-02/` (`run-ab.sh`, `summary.py`). Gasto total: US$ 28,85.

| Achado | Suíte | Pares | Acerto controle × chave | Custo controle × chave | Razão de tokens (IC90) | Decisão |
|---|---|---|---|---|---|---|
| 19 | `s10` | 27 | 27/27 × 27/27 | US$ 8,89 × 9,34 | 1,025 | rejeitado: mais caro sem ganho de acerto |
| 23 item 1 | `s8` | 36 | 35/36 × 35/36 | US$ 5,32 × 5,30 | 0,970 (0,898..1,045) | rejeitado: economia dentro do ruído |

- 19: o ponteiro apareceu nas 6 execuções que compactaram e o agente leu o log da sessão em 2; o controle acertou os
  mesmos casos sem ele. A `s10` não tem caso em que o resumo perca um fato necessário, então mede só o custo.
- 23 item 1: cada braço errou um caso que o outro acertou (`hard-api-v2-migration` r0, `hard-plugin-registry` r1).
- Pela regra de decisão (acerto igual ou maior e ganho de custo medido, ADR-0018), nenhuma chave vira padrão, e uma
  chave sempre desligada é código sem benefício: as PRs #501 e #502 foram fechadas sem merge (heads em
  `refs/pull/501/head` e `refs/pull/502/head`).
