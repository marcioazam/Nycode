# Timeout do bash no modo headless: Claude Code, Pi e Nycode (2026-12-11)

Pesquisa da hipótese H9 de `docs/bench/goal-2026-12-11.md`.

## Pergunta

O Nycode estoura o tempo do agente no TB 2.1 de 2 a 4 vezes mais que o Pi e o Claude Code. Como os outros dois tratam
um comando de bash que demora?

## Dados guardados (sem gasto)

- Estouros de tempo do agente (`AgentTimeoutError`) por execução: Nycode 2.1.0 5/162, integ 3/141, main
  `85dcb369b` 3/81 e ponytail-off 4/80 na rodada 1 (rep 0), Pi 1.8.0 2/162, Claude Code 2.1.336 1/162
  (`/tmp/goal11/gap.py`, cópia em `~/.local/state/bench/goal11-tools/`).
- Em 13 das 15 falhas do Nycode por estouro, a última chamada de bash pediu um `timeout` maior que o tempo que restava
  à tarefa; o modelo não recebeu o turno de volta antes do corte. Os valores pedidos copiam a escala da descrição do
  parâmetro (600, 900, 1500, 1800). Relatório: `/tmp/goal11/forensics-tb21-timeouts.md`.
- No `-p` o Nycode mata o comando no timeout: a adoção em segundo plano (ADR-0044) pede UI e o registro do `run`, e o
  fallback por trap do shell (`wrapForBackground`, `core/tools/shell/bash-timeout.ts`) só vale para chamadas sem
  contexto (`core/tools/shell/bash.ts`, `useShellTrapFallback`). A descrição do parâmetro diz "default 600s / max 1800s
  in headless/subagent mode".

## Fontes primárias (lidas em 2026-12-11)

| Afirmação | Fonte | Trecho | Estado |
|---|---|---|---|
| Padrão de 2 minutos | <https://code.claude.com/docs/en/env-vars> | "Default timeout for a foreground Bash or PowerShell tool command, in milliseconds (default: 120000, or 2 minutes)…" | verificada |
| Teto de 10 minutos | <https://code.claude.com/docs/en/env-vars> | "Maximum timeout the model can set for a foreground Bash or PowerShell tool command, in milliseconds (default: 600000, or 10 minutes). The effective ceiling is the larger of this and `BASH_DEFAULT_TIMEOUT_MS`…" | verificada |
| No timeout o comando vai para segundo plano | <https://code.claude.com/docs/en/tools-reference> | "When a foreground command reaches its timeout without finishing, Claude Code moves it to the background instead of stopping it, unless the command starts with `sleep`." | verificada |
| O modelo é avisado | <https://code.claude.com/docs/en/tools-reference> | "`Command did not complete within its 120s timeout and was moved to the background`, with the seconds matching the timeout that applied, followed by the task ID and the path of the file the output is being written to." | verificada |
| Desligável | <https://code.claude.com/docs/en/tools-reference> | "Setting `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` or running in bare mode disables auto-backgrounding, so a command that reaches its timeout stops instead." | verificada |
| Limite do comando em segundo plano em sessão sem ninguém | <https://code.claude.com/docs/en/tools-reference> | "A command that starts in the foreground and then moves to the background at its timeout gets 30 minutes from the move…" e, adiante, "In a run with the `-p` flag whose prompt you pass as text rather than with `--input-format stream-json`, both defaults are 10 minutes instead of 30." (requer v2.1.285 ou posterior) | verificada |

- Consultas: Perplexity (`perplexity_search`, "Claude Code Bash tool default/maximum timeout and auto-background"),
  Keenable (busca e leitura ao vivo das duas páginas). O Perplexity citou também a entrada 2.0.19 do CHANGELOG do
  `anthropics/claude-code` ("Auto-background long-running bash commands instead of killing them"); não foi aberta,
  fica como lacuna e não é usada.
- Revisão independente: o `claim-verifier` (anthropic23, Sonnet 5.5) releu as páginas em 2026-12-11 ~17:57. Todas as
  afirmações conferem. As correções dele já estão no texto: o limite de 10 minutos no `-p` com prompt em texto, o
  desligamento por `--bare`, o escopo do teto de espera, as citações cortadas e a conferência do Pi na versão 1.8.0.
- Pi 1.8.0: o bash não tem timeout padrão. Conferido no pacote 1.8.0 instalado para o bench
  (`dist/core/tools/bash.js`: `resolveTimeoutMs` devolve vazio sem `timeout`, e o esquema diz "Timeout in seconds
  (optional, no default timeout)") e no `main` do upstream. O modelo do Pi limitou os próprios comandos (`timeout 60`
  dentro do comando) nas execuções guardadas.

## Conclusão para a H9

O comportamento do Claude Code no `-p` é o mesmo que o Nycode já tem no modo interativo: padrão de 120 s, teto de
600 s e segundo plano no timeout, com aviso, pid e log. O `--bare` e `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` desligam o
segundo plano (o comando para no prazo). Nem o braço `claude-vanilla` nem o agente `claude_code` do Harbor desta
máquina passam um dos dois; a referência do CC no TB rodou em outro PC, e isso não foi conferido nela. A H9 testa levar
isso ao `-p` do Nycode atrás de uma chave experimental. A decisão é do A/B pré-registrado, não desta pesquisa.

## Fim do turno com um comando em segundo plano (conferido em 2026-12-11 ~17:28)

- Claude Code, documentação oficial (<https://code.claude.com/docs/en/headless>, lida pelo Keenable e citada pelo
  Perplexity em 2026-12-11): "After Claude finishes its turn and stdin has closed, a `claude -p` run can stay open to
  wait for background work that Claude started." Para um comando que a conversa principal mandou para segundo plano,
  "the run waits until the command exits or reaches its time limit. Claude then takes one more turn with the outcome.
  While the command runs, the 10-minute cap doesn't end the wait." O teto de 10 minutos
  (`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`) vale para subagentes e workflows em segundo plano e para Monitor watches
  (wakeups de `/loop` passam dele); um comando em segundo plano iniciado pela conversa principal espera até sair ou
  até o próprio limite, que é de 10 minutos no `-p` com prompt em texto.
- Nycode, braço da H9 (`NYCODE_HEADLESS_BASH_BG=1`, build `cb98c86e5`), sonda no servidor falso sem gasto
  (`goal11-tools/h9-exit-probe.sh`, com o `settings.json` do estágio do bench): um comando de ~150 s com prazo de
  120 s voltou aos 120 s com o aviso, que traz o pid, o log e o laço `while kill -0` para esperar. O `-p` saiu aos
  122,4 s, logo depois da resposta final, com o comando ainda vivo.
- Leitura: o braço da H9 copia o prazo e o segundo plano do Claude Code, mas não a espera no fim do turno. Se o
  modelo terminar o turno com um build em segundo plano, o verificador do TB roda com o build pela metade; o aviso
  manda esperar, e o modelo decide. A rodada 2 mede essa variante como está. Uma espera no fim do turno, com mais um
  turno para o modelo, seria outra hipótese, com pré-registro e A/B próprios.
