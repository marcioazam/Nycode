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

## Outros harnesses e evidência medida (conferido em 2026-12-11 ~23:55, para a H22)

Pesquisa com Perplexity e provedores independentes (Exa, Parallel, Keenable); páginas primárias lidas pelo
`perplexity-scout` e relidas pelo `claim-verifier` em 2026-12-12 ~00:05, que corrigiu as linhas do Codex e do
OpenHands e o escopo de três números. Só entram as afirmações conferidas na fonte; as outras estão nas lacunas.

| Harness | Prazo padrão por comando | No prazo | Fonte |
|---|---|---|---|
| Codex CLI (`exec_command`) | no modo interativo, o padrão, o comando devolve o controle após ~10 s; a variante one-shot tem prazo de 10 s (`DEFAULT_EXEC_COMMAND_TIMEOUT_MS`), que o modelo muda com `timeout_ms` | no modo interativo não mata: o comando segue rodando; na variante one-shot, mata o grupo de processos (código 124) | `codex-rs/core/src/exec.rs` e `codex-rs/core/src/tools/handlers/unified_exec/exec_command.rs` (commit `60947e2`) |
| Gemini CLI | prazo de inatividade, que recomeça a cada saída do comando; valor ≤ 0 desliga | cancela o comando e manda a saída parcial; o modelo pode pedir `is_background` | `packages/core/src/tools/shell.ts` |
| OpenHands (SDK) | sem `timeout`, pausa quando o comando fica sem saída nova e pergunta ao modelo; com `timeout`, prazo suave: ao estourar, também pergunta se continua ou para | não mata no prazo suave (código −1: ainda rodando) | `openhands-tools/openhands/tools/terminal/definition.py` |
| mini-SWE-agent | 30 s; o modelo não escolhe | mata o grupo de processos e devolve erro | `src/minisweagent/environments/local.py` |
| Terminus 2 (versão do terminal-bench 1) | o modelo escolhe quanto esperar por comando, até 60 s; o envio não bloqueia | o comando segue no terminal (lido do envio sem bloqueio) | `terminal_bench/agents/terminus_2/terminus_2.py` |

- Medida publicada (HarnessTax, <https://arxiv.org/abs/2612.05657>, 2026-12-03), no TB-Science (prazo de 8 h por
  execução), com um modelo: uma de 70 execuções do Pi "hangs on one command until the deadline because Pi's bash tool
  lacks a default timeout". O mesmo trabalho mede que, quando define o prazo explicitamente, o modelo o aumenta em 94%
  de 3.841 definições; que embrulha comandos no próprio `timeout` em 79% das execuções do Claude Code e 72% das do Pi;
  e que um modelo pôs o `timeout` do Pi em todas as 70 execuções que chamaram o `bash` (nenhuma travou), contra 22 de
  67 de outro modelo. A mediana de uma execução no TB2 (contêiner inteiro, com preparo e verificação; todos os
  modelos e harnesses) é de ~4 min.
- Não há ablação publicada que varie só o prazo por comando. A comparação de 30 s (mini-swe-agent) com nenhum prazo
  (Pi, OpenCode) no SWE-Bench Pro V2 (<https://arxiv.org/abs/2610.24206>) troca o scaffold inteiro. O
  <https://arxiv.org/abs/2611.08417> varia o prazo do agente no TB 2.1, não o de cada comando: no prazo padrão, mais
  da metade das falhas termina por prazo (de 18% a 68% conforme o harness), e um prazo maior fecha a maior parte da
  diferença entre Codex e Terminus-2 com modelos da OpenAI.
- Leitura para a H22: dos harnesses conferidos, a maioria devolve o controle ao modelo e deixa o comando rodando
  (Codex no modo interativo, Claude Code, Terminus 2, OpenHands no prazo suave); matar no prazo é o caso do
  mini-SWE-agent (30 s) e do Gemini CLI (inatividade); entre os da tabela, só o Pi deixa o comando sem prazo,
  bloqueando até ele sair (o 2610.24206 descreve o OpenCode do mesmo jeito). Sem prazo, um comando que nunca termina
  consome o prazo do agente (o caso do Pi no HarnessTax). Com prazo de 600 s que mata, o Nycode perdeu comandos de
  CPU pesada na rodada 1. O desenho mais comum entre os conferidos é o da H9 (o padrão do Claude Code: devolve o
  controle e deixa rodando); isso é frequência entre harnesses, não efeito medido. A H22 só roda se a H9 não chegar
  ao produto, como diz a emenda. A certeza de ganho da H22 é baixa a média; quem decide é o A/B.
- Lacunas: não conferi o valor padrão do Gemini CLI (300 s, segundo o Perplexity), a versão do Terminus 2 que o
  Harbor usa no TB2, nem o ponto de uso da variante one-shot do Codex (qual configuração a ativa). O número de "34
  execuções do Pi travadas" (Li et al., arXiv 2610.00917) só aparece num resumo secundário e fica de fora. Os
  `timeout_sec` por tarefa do TB 2.1 não foram listados.
