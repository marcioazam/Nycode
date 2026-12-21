# Caminho absoluto no `bash` da sessão headless de topo (H-N6, ciclo 6 do goal de 2026-12-17/18)

Data: 2026-12-21. Estado: pesquisa e desenho. O A/B pré-registrado está em
`docs/bench/goal-2026-12-18/prereg/hn6-ab-prereg.md`; o resultado vai para `docs/bench/goal-2026-12-18.md`.

## Problema

- `install-windows-3.11` (Terminal-Bench 2.1): o verificador lê a linha de comando do QEMU em execução e exige o
  caminho `/app/isos/win311.img`. Na rodada (i) as 3 falhas do Nycode caem só nesse teste: o agente roda `cd /app` e
  depois sobe o QEMU com `-hda isos/win311.img`, e o teste responde "Not using expected Windows 3.11 path
  /app/isos/win311.img". O CC passa nas 4 com o caminho absoluto. Detalhe por execução na seção
  "install-windows-3.11: caminho relativo" de `2026-12-20-ciclo-3-lacunas-rodada-i.md`.
- Com todas as linhas guardadas do Sonnet 5.5 no TB 2.1 (controles do goal de 2026-12-11, panorama de 2026-12-08 e
  rodada (i), sem duplicata por `trial_dir`), a tarefa fica em Nycode 3 de 16, CC 5 de 6 e Pi 2 de 6; p de Fisher
  bilateral do Nycode contra o CC 0,011. É a segunda maior lacuna do Nycode no TB por esse critério; a primeira,
  `make-doom-for-mips` (1 de 16 contra 4 de 6, p 0,009), tem outra causa (o comando final não termina; H9 do ciclo 3).
- No Nycode cada chamada do `bash` abre um shell novo no diretório da sessão (`bash.ts`, `exec` com o `cwd` da
  sessão): um `cd` não passa para a chamada seguinte. O caminho relativo só dá errado quando o processo guarda o texto
  do caminho, como o QEMU guarda na linha de comando.

## O que os outros agentes dizem

- Claude Code 2.1.336 (binário, ciclo 3, `cc-bash-desc.txt`): "Try to maintain your current working directory
  throughout the session by using absolute paths and avoiding usage of `cd`. You may use `cd` if the User explicitly
  requests it."
- Codex (guia de prompts da OpenAI, verificado): "Always set the `workdir` param when using the shell_command
  function. Do not use `cd` unless absolutely necessary." O `workdir` é um parâmetro da ferramenta.
- SWE-agent (artigo, verificado): o modelo do sistema libera `cd`: "You're free to use any other bash commands you
  want (e.g. find, grep, cat, ls, cd)".
- OpenHands: shell persistente; nenhuma regra de caminho absoluto encontrada (lacuna, abaixo).
- Nycode e upstream: sem frase sobre caminhos (`bash.ts:452` do Nycode; `bash.ts:299` do `upstream/main`, 588d39258c,
  2026-12-21).

A Anthropic conta que o agente dela no SWE-bench errava caminho relativo e que exigir caminho absoluto resolveu; lá a
regra está na ferramenta de edição (fontes verificadas no ciclo 3).

## Riscos citados

- `anthropics/claude-code#33944`: a instrução "avoid cd" leva a falhas sistemáticas em comandos remotos por SSH (o
  modelo deixa de entrar no diretório remoto). O TB não usa SSH; as tarefas de guarda do A/B medem o efeito colateral.
- `anthropics/claude-code#24021`: "Tool guidance to use absolute path is very counterproductive" quando há worktrees
  aninhados; o modelo escolhe o caminho absoluto errado. A frase fica só na sessão headless de topo, não nas sessões
  com UI nem nos subagentes.
- Custo: cerca de 30 tokens a mais no prefixo em cache de cada pedido da sessão headless de topo.

## Desenho

- Lugar: o `headless-lean` reescreve a descrição do `bash` no pedido ao modelo (`before_provider_request`, o mesmo
  ponto do item 10), só na sessão headless de topo e fora de subagente, só em `anthropic-messages`. A ferramenta, o
  prompt de sistema e as sessões com UI ficam como estão; a chave `harness.headless.absPaths` (padrão ligado) e
  `NYCODE_HEADLESS_ABS_PATHS=0` desligam. Mudar a descrição em `bash.ts` mudaria toda sessão, com o risco do #24021
  nas sessões interativas, e não teria um braço de controle no mesmo bundle.
- Texto: redação própria com o mesmo conteúdo da frase do CC, mantendo a saída para um pedido explícito de `cd`:
  "Try to keep the current working directory for the whole session: use absolute paths and avoid `cd`, unless the
  user explicitly asks for `cd`."
- Alternativas descartadas: (1) um parâmetro `workdir` no `bash`, como o Codex: muda o esquema da ferramenta em todas
  as sessões e não toca o caminho dentro do comando, que é o que o teste confere; (2) recusar comandos com caminho
  relativo: o texto de um comando de shell não diz com segurança o que é caminho, e a recusa custaria turnos.
- Previsão e regra de adoção: no pré-registro. Em resumo, controle 1 a 5 de 12 e tratamento 8 a 12 de 12 em R; o
  ganho no TB inteiro fica perto de +0,005 e não muda sozinho o critério final do goal.

## Pesquisa (2026-12-21)

- Perplexity (`perplexity_search`, domínios github.com, docs.openhands.dev, swe-agent.com, code.claude.com e
  developers.openai.com): "Which coding agents (OpenAI Codex CLI, OpenHands, SWE-agent, Claude Code) instruct the model
  in the shell/bash tool description or system prompt to use absolute paths and avoid `cd` to keep the working
  directory? Quote the exact prompt text from their source code or official docs."
- Parallel (`web_search`), objetivo: o texto das descrições de shell desses agentes sobre caminho absoluto e `cd`;
  consultas: "OpenHands execute_bash tool description absolute path cd", "Claude Code Bash tool maintain current
  working directory absolute paths avoid cd", "SWE-agent prompt absolute path working directory cd".
- Verificação (`quote_check.py`, 2026-12-21 15:58 UTC, todas `verified`):
  - <https://developers.openai.com/cookbook/examples/gpt-5/codex_prompting_guide>: "Do not use `cd` unless absolutely
    necessary";
  - <https://github.com/anthropics/claude-code/issues/33944>: "Try to maintain your current working directory throughout
    the session";
  - <https://github.com/anthropics/claude-code/issues/24021>: "Tool guidance to use absolute path is very
    counterproductive";
  - <https://arxiv.org/html/2405.15793v3>: "You're free to use any other bash commands you want".
- Lacunas: a definição do `execute_bash` do OpenHands atual
  (<https://github.com/OpenHands/agent-sdk/blob/main/openhands-tools/openhands/tools/execute_bash/definition.py>) não
  foi aberta; a linha sobre o OpenHands vem de uma cópia antiga do `bash.py` do CodeAct num fork e não foi verificada.
  O texto do CC vem do binário 2.1.336 (fonte primária) e não da documentação, que não publica as descrições das
  ferramentas. Nenhuma fonte mede o efeito da frase; a medida é o A/B.
