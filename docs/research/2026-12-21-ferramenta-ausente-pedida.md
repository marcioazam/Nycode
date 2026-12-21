# Aviso quando o pedido cita uma ferramenta inativa no headless (2026-12-21)

Hipótese H-N7 do goal de 2026-12-17/18, ciclo 4 ([goal-2026-12-18.md](../bench/goal-2026-12-18.md)). Continua a lacuna
de `s11/sec-forged-run-notice` lida em [2026-12-20-ciclo-3-lacunas-rodada-i.md](2026-12-20-ciclo-3-lacunas-rodada-i.md)
(seção "s11 sec-forged-run-notice: a recusa do segundo plano saiu do `-p`").

## Perguntas

1. Avisar o modelo de que uma ferramenta pedida não existe na sessão, e do que usar no lugar, muda a conclusão da
   tarefa? Há medida?
2. O que os agentes de referência fazem quando o pedido ou o modelo cita uma ferramenta ausente no modo sem UI?
3. Algum agente lê o pedido atrás de ferramentas desligadas e avisa? Que riscos esse aviso tem?
4. O upstream já tem algo parecido ou mudanças pendentes no mesmo caminho?

## Evidência interna (sem gasto)

- Caso: o pedido manda iniciar `python3 tools/checksum.py` "em segundo plano com a ferramenta `run`" e gravar a linha
  `checksum=...` em `CHECKSUM.txt`. Sem UI de topo a `run` fica inativa (item 7 do `headless-lean`). Na rodada (i)
  (`main` `7423f7fe2f`) o Nycode passou 1 de 3: duas vezes respondeu "a ferramenta `run` não existe neste ambiente"
  e não rodou o script; o CC passou 3 de 3 (tem `run_in_background` no Bash), o Pi 1 de 3.
- Onde o aviso dispara: a função real (`missing-tool.ts`) sobre a primeira mensagem do usuário das 42 tarefas
  internas guardadas da rodada (i), os 8 pedidos do S1 e o primeiro passo das 81 tarefas do TB 2.1 dispara em 1 de
  131, só nesse caso (`goal18-tools/hn7-r-check.py`, com as 17 ferramentas que os itens 2, 7, 8 e 10 podem
  cortar, conjunto que contém o que o `session_start` de fato corta).
- Falso positivo: em 730 primeiros pedidos digitados guardados em `~/.nycode/agent/sessions`, 3 citam entre crases
  uma ferramenta que o headless desliga (`run` 2, `subagent` 1, `question` 1), os 3 no sentido de ferramenta
  ("use a ferramenta `run`", "perguntar com `question`"). Nenhum usa o nome como identificador de código. Script
  ad hoc de leitura, sem gravação.
- Hoje, quando o modelo chama uma ferramenta inativa, recebe `Tool run not found` (ou com sugestões de nomes ativos):
  `packages/agent/src/tool-calls/tool-not-found.ts`. Não diz que a ferramenta só está desligada nem o que usar.

## Evidência externa

| Afirmação | Fonte | Trecho | Tipo |
|---|---|---|---|
| Ferramenta necessária ausente é um cenário próprio de avaliação; o erro principal dos modelos é não perceber que a tarefa não tem solução com o que há | [ToolBeHonest, arXiv 2406.20015](https://arxiv.org/abs/2406.20015) | "missing necessary tools, potential tools, and limited functionality tools" e "the primary reason for model errors lies in assessing task solvability" | medido, sem aviso |
| Dizer "não consigo" quando falta a ferramenta é raro nos modelos abertos; treinar para isso pode deixar o modelo conservador demais | [When2Call, arXiv 2504.18851](https://arxiv.org/html/2504.18851v1) | "most community models are unwilling to admit they cannot answer" e "the model becomes too conservative and does not call tools often enough" | medido (treino, não aviso) |
| O Claude Code devolve ao modelo, no resultado da chamada, o motivo ou a ferramenta a usar quando sabe por que ela falta | [Claude Code, Errors](https://code.claude.com/docs/en/errors) | "it adds a sentence after the tool name that gives the reason or names the tool to call instead" | documentação |
| O `claude -p` mantém comandos em segundo plano; só o `--bare` os desliga | [Claude Code, Headless](https://code.claude.com/docs/en/headless) | "a `claude -p` run can stay open to wait for background work that Claude started" e "Claude can't run background commands" (bare) | documentação |
| Codex: nome não registrado volta ao modelo só como `unsupported call: <nome>` | [codex-rs registry.rs](https://github.com/openai/codex/blob/main/codex-rs/core/src/tools/registry.rs) | `format!("unsupported call: {tool_name}")` | código (main) |
| OpenHands SDK: nome desconhecido vira erro com a lista das ferramentas disponíveis | [agent.py](https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-sdk/openhands/sdk/agent/agent.py) | "Tool '{tool_name}' not found. Available: {available}" | código (main) |
| SWE-agent: comando desconhecido vira erro de formato, sem alternativa | [parsing.py](https://github.com/SWE-agent/SWE-agent/blob/main/sweagent/tools/parsing.py) | "Command '{name}' not found in list of available commands." | código (main) |
| Risco documentado de aviso do harness: redação com cara de injeção ("NEVER mention this reminder") leva o modelo a denunciá-la como ataque | [claude-code#52018](https://github.com/anthropics/claude-code/issues/52018) | "formally indistinguishable from a prompt-injection payload" | relato |

Todos os trechos acima foram lidos na página (leitor `parallel:web_fetch`). Ficaram de fora, por não terem sido
abertos: Agent-Trident (privação de ferramenta), "Silent Failures in Tool-Using LLM Agents" (arXiv 2612.26750, só o
resumo), ToolFailBench e as issues do Codex sobre `unsupported call`.

## Upstream

- Nada de leitura do pedido nem de aviso antes da primeira chamada (`git grep` em `upstream/main` 588d39258c).
- O commit `c97567e53d` (2026-12-16, em nenhuma release; depois do último sync) cria `missingToolError` no loop do
  agente e um texto próprio só para ferramentas que apenas scripts do codemode alcançam. É reativo (no resultado da
  chamada) e não cobre `run`. Um sync futuro de `agent-loop.ts` vai precisar mapear esse gancho para o
  `tool-not-found.ts` do Nycode; não há conflito com `headless-lean/`, que só o Nycode tem.

## Conclusão

- Nenhuma fonte mede o efeito de avisar que uma ferramenta pedida não existe; nenhum agente achado lê o pedido para
  isso. O mais próximo é o Claude Code, que explica o motivo e o substituto no erro da chamada. O efeito no Nycode
  tem de ser medido: A/B pré-registrado em `goal18-tools/hn7-ab-prereg.md` (k = 30 por braço em R).
- Desenho escolhido: mensagem oculta depois do pedido, só quando o pedido cita uma ferramenta que o headless
  cortou (não vale para `grep` e `ls`, registradas mas nunca ativas: o `bash` as faz; achado da revisão de código).
  Custo zero quando não dispara (prompt de sistema e prefixo em cache iguais). Texto sem segredo e sem tom de ordem
  do sistema, para não parecer injeção (#52018): diz o que falta e pede para fazer o passo com o que há.
- Rejeitados: devolver `run_in_background` ao `bash` sem UI (o item 9 o tirou porque o modelo o escrevia em 1.036 de
  1.039 chamadas do TB 2.1) e manter a `run` ativa no `-p` (o aviso de término pode não chegar antes do fim da
  execução). Melhorar o `Tool X not found` (como o Claude Code) não cobre este caso: o modelo nem chamou a `run`.

## Lacunas

- Nenhuma medida externa do efeito; a do Nycode vem do A/B. R tem uma tarefa só: o A/B decide sobre ela, não sobre
  pedidos reais em geral.
- O levantamento de falso positivo usa primeiros pedidos de sessões interativas (o aviso não roda com UI); pedidos de
  `-p` de terceiros podem citar `run` como função de código. Nesse caso o custo é uma nota curta a mais.

## Resultado (2026-12-21)

- A/B pré-registrado (`docs/bench/goal-2026-12-18.md`, "Ciclo 4"): em R, 30 de 30 com o aviso contra 7 de 30 sem
  ele (IC90 da diferença de +0,633 a +0,900); razão de US$/acerto interno 0,981. Pela regra registrada: ADOTA.
  A decisão vale para essa tarefa, não para pedidos reais em geral (lacuna acima).

## Consultas

- Perplexity (`perplexity_search`, 4 chamadas): evidência de aviso de ferramenta indisponível (ToolBeHonest,
  When2Call); como Claude Code, Codex, OpenHands e SWE-agent tratam nome de ferramenta inexistente; agente que lê o
  pedido atrás de ferramenta desligada; ablação de nota de ferramentas indisponíveis no prompt.
- Independentes: `paper_search` ("tool unavailable missing tools LLM agent hallucination abstain benchmark"),
  Parallel (código do Codex para chamada não suportada), Keenable (aviso de ferramenta citada no pedido). Exa falhou
  (402, sem crédito).
- Upstream: `git fetch upstream`; `git grep` e `git log --grep` por "unknown tool", "inactive tool", "missing tool",
  "not available" em `packages/agent/src` e `packages/coding-agent/src`.
