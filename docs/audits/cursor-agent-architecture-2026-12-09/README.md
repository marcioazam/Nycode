# Ideias do Cursor no shell da sessão principal (2026-12-09)

Origem: análise do repositório de terceiros <https://github.com/advaitpaliwal/cursor-agent-architecture>, entregue
ao dono em 2026-12-09. É um retrato de março de 2026, sem LICENSE, com trechos do código proprietário do Cursor:
daqui só saíram ideias, em sala limpa, sem copiar código nem texto. Pedido do dono sobre a análise: "aproveitar o que
dá e implantar sem gaps, bugs ou pendências" (itens 1 a 3; o 3 na forma restrita, só timeout igual ou maior que o
padrão). Decisão registrada no ADR-0044.

## Contrato

| # | Item | Aceite observável |
|---|---|---|
| 1 | O guard da sessão principal manda para segundo plano em vez de recusar | Com o `run` carregado, o bash embutido chamado pelo modelo e nenhum sandbox ligado (`sandbox.mode`, `sandbox.enabled`), `sleep` de 30 s ou mais, laço de consulta e timeout acima do teto viram `run_in_background: true`, sem recusa. O run recebe o ambiente que o bash montou. Pedido que já traz `run_in_background: true` passa intacto. Onde o guard não pode mandar para segundo plano (sem o `run`, com `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, com um sandbox, com o bash de uma extensão ou numa chamada feita por um script), vale a regra de primeiro plano, como antes, também para o pedido explícito: espera e timeout acima do teto são recusados, e a recusa aponta a saída que existe ali (`run start` com o `run` carregado, `nohup <cmd> > log 2>&1 &` sem ele); o resto recebe o timeout do guard e mantém o pedido. |
| 2 | Dica de timeout conforme o modo | Onde o guard mandaria a chamada para segundo plano (mesmas condições do item 1, mais a interface), a dica aponta `run_in_background: true`. Em `-p`, nos subagentes, sem o `run`, com um sandbox, com o bash de uma extensão e numa chamada feita por um script, a dica com `nohup` fica igual. |
| 3 | Timeout longo segue em segundo plano | `tools.bash.backgroundOnTimeout` ligado por padrão. Só timeout de 120 s ou mais é adotado pelo registro do `run`; timeout menor é sonda e para o comando. Chamada feita por um script nunca é adotada. `-p` e subagentes não mudam. |
| bug | Adoção que falha não derruba a sessão | Com o registro do `run` no limite de 8 runs vivos, o timeout para o comando e diz por quê, sem dica de tentar em segundo plano (a mesma causa recusaria). Antes a exceção escapava do timer, o modo interativo saía com `exiting due to uncaughtException` e o comando não era parado. |
| 4 | Hooks de segredo no commit (`pre-commit` e `commit-msg` do Cursor) | Fora: nenhum incidente medido e custo médio. Reavaliar se aparecer um. |

## Evidência antes da mudança

Censo das sessões gravadas em `~/.nycode/agent/sessions` em 2026-12-09 (678 arquivos). Conta resultados de erro de
`bash` e `powershell`, cada `toolCallId` uma vez:

| medida | valor |
|---|---|
| recusas por teto (`timeout de Ns acima do teto`) | 119, em 75 sessões |
| recusas por espera em primeiro plano | 139, em 80 sessões |
| dica de timeout com `nohup` e `while kill -0` (o guard recusa esse laço) | 54, em 36 sessões |
| timeouts (`Command timed out after N seconds`) | 80: 31 com N de 120 s ou mais, 49 abaixo (60 s: 23, 30 s: 12, 10 s: 4) |

A análise entregue ao dono citava 312 recusas e 161 timeouts. Aquela contagem incluía resultados de outras
ferramentas (subagentes que citam a recusa), saídas que só mostram o texto (logs, código-fonte) e timeouts repetidos.
Valem os números acima, do método abaixo.

O bench roda em `-p` (`bench/runners.py`), onde nada disto atua: a medida do efeito é este censo antes e depois.

### Método

Rodar com `python3 censo.py [dir] [AAAA-MM-DD]`. A data filtra pelo início do nome do arquivo. Depois da instalação,
rodar só nas sessões novas: as recusas devem cair perto de zero (sobram as sem segundo plano), e `adotado` e
`dica_run_in_background` passam a aparecer.

```python
import collections, json, pathlib, re, sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "~/.nycode/agent/sessions").expanduser()
since = sys.argv[2] if len(sys.argv) > 2 else ""
# (padrão, isError esperado); as recusas são o texto inteiro do resultado, o resto vem no fim dele.
patterns = {
    "recusa_teto": (re.compile(r"^bash: timeout de [\d.]+s acima do teto"), True),
    "recusa_espera": (re.compile(r"^bash: este comando espera em primeiro plano"), True),
    "dica_nohup": (re.compile(r"\[bash-timeout\] Timeouts are capped at \d+ s"), True),
    "dica_run_in_background": (re.compile(r"\[bash-timeout\] For work that needs more time"), True),
    "adotado": (re.compile(r"\[bash-timeout\] Still running after \d+s: moved to background"), False),
}
timed_out = re.compile(r"Command timed out after ([\d.]+) seconds")
seen, sessions = collections.defaultdict(set), collections.defaultdict(set)
timeouts = collections.Counter()
for path in sorted(root.rglob("*.jsonl")):
    if since and path.name[:10] < since:
        continue
    for line in path.open(encoding="utf-8", errors="replace"):
        try:
            msg = json.loads(line).get("message")
        except (json.JSONDecodeError, AttributeError):
            continue
        if not isinstance(msg, dict) or msg.get("role") != "toolResult" or msg.get("toolName") not in ("bash", "powershell"):
            continue
        call_id = str(msg.get("toolCallId", ""))
        text = "\n".join(c.get("text", "") for c in msg.get("content", []) if isinstance(c, dict))
        is_error = msg.get("isError") is True
        for name, (pattern, error) in patterns.items():
            if is_error == error and pattern.search(text) and call_id not in seen[name]:
                seen[name].add(call_id)
                sessions[name].add(path.name)
        m = timed_out.search(text) if is_error else None
        if m and call_id not in seen["timeout"]:
            seen["timeout"].add(call_id)
            timeouts[m.group(1)] += 1
for name in patterns:
    print(f"{name}={len(seen[name])} sessoes={len(sessions[name])}")
print("timeouts", sum(timeouts.values()), sorted(timeouts.items(), key=lambda kv: float(kv[0])))
```

### Paridade com o Claude Code

Conferido em 2026-12-09 no texto das páginas primárias, baixadas com `curl`:
<https://code.claude.com/docs/en/tools-reference.md> e
<https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md>.

- "When a foreground command reaches its timeout without finishing, Claude Code moves it to the background instead
  of stopping it, unless the command starts with `sleep`", e `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` desliga isso
  (seção "Foreground commands that move to the background"). A adoção daqui faz o mesmo: `keepsRunningOnTimeout`
  exclui o `sleep` inicial e respeita a variável (`bash-timeout.ts`).
- Sessão local, no terminal, não tem limite de tempo para comando em segundo plano; só as sem ninguém (`-p`, SDK,
  CI) têm (seção "Time limit for background commands"). Aqui o run também não tem limite, e `-p` não adota nem
  promove.
- Depois do `/clear`, a tarefa em segundo plano segue rodando e na lista (CHANGELOG 2.1.319). É o F4 (decisões).
- O aviso de fim de tarefa vai entre marcas `<system-reminder>` e diz que nenhuma entrada humana aconteceu (CHANGELOG
  2.1.234 e 2.1.205). Aqui ele é texto comum de papel `user`: fica para o dono (achados fora do escopo).

## Decisões

- Ruling: o guard promove para segundo plano em vez de recusar — a recusa custa um turno e não ensina (1,6 a 1,7
  recusa por sessão afetada); o bash já tem `run_in_background` com aviso no fim, e o guard já reescrevia `input.timeout`.
  O input reescrito passa de novo pelo schema e pelo gate de permissões (`tool-call-hooks.ts`) — custo se errado:
  um laço de espera que nunca termina fica vivo até `task_stop`; o registro limita a 8 runs vivos, não a duração.
- Ruling: o guard só promove quando o bash pode abrir o segundo plano (mesma condição do `bash.ts`: o starter do
  `run` registrado e `backgroundAllowed`) — promover sem isso trocaria a recusa por um erro "not available" — custo
  se errado: nenhum, a recusa continua nesse caso.
- Ruling: guard e dica só mandam para segundo plano com `sandbox.mode` desligado — o sandbox de SO embrulha só o
  shell em primeiro plano (`wrapShellConfigWithOsSandbox`, chamado só em `bash.ts`), e o `startShell` do `run` aplica
  só o sandbox de runtime (`sandbox.enabled`); promover tiraria o comando do bwrap numa chamada que o usuário aprova
  como `bash` — custo se errado: com o sandbox ligado o guard recusa e a dica ensina `nohup`, como antes.
- Ruling: nem com o sandbox de runtime (`sandbox.enabled`) ligado — o `startShell` prepara o bwrap sem
  `supportsSeccompFd` e sem o fd 3, então o run sai sem o filtro seccomp que o bash em primeiro plano tem
  (`wrapBashOperations`) — custo se errado: com esse sandbox o guard recusa, como antes.
- Ruling: só o bash e o powershell embutidos são promovidos e ganham a dica de `run_in_background` — uma extensão
  pode trocar o bash por uma ferramenta que não abre segundo plano: o `ssh.ts` dos exemplos chama o bash sem
  contexto, que lança "not available", e o modelo repetiria a espera. A origem vem de `getAllTools()` (guard) e do
  registro de definições da sessão (dica), `sourceInfo.source === "builtin"` — custo se errado: o bash de uma
  extensão que abre segundo plano recebe a recusa, como antes.
- Ruling: chamada feita por um script (`parentToolCallId`, id `<chamador>/<n>`) não é promovida, não ganha a dica e
  não é adotada — o resultado volta para o script, que leria o início do run ou a adoção (`exit_code: 0`) como
  comando terminado; o `read.ts` já trata o id assim. Um `run_in_background` explícito do script que não espera
  passa como antes: o script pediu o início do run e o recebe — custo se errado: a espera do script é recusada ou
  para no timeout, como antes.
- Ruling: o starter do `run` repassa o ambiente que o bash montou (`resolveSpawnContext`: ambiente da sessão e
  `spawnHook`) — antes o run usava só `getShellEnv()`, e uma chamada promovida rodaria com outro ambiente que a
  mesma chamada em primeiro plano — custo se errado: nenhum, o `run start` segue com o ambiente do shell.
- Ruling: o texto da recusa depende de o `run` estar carregado — sem ele não existe `run start`, e a saída que
  funciona é `nohup <cmd> > log 2>&1 &`, que o guard deixa passar (teste prova). Com o `run` e
  `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, `run start` segue valendo: ele não olha essa variável — custo se
  errado: o modelo lê uma saída que não existe e gasta um turno, como antes desta mudança.
- Ruling: limiar fixo de 120 s para seguir em segundo plano no timeout — os timeouts curtos são sondas escolhidas
  pelo modelo (60 s: 23, 30 s: 12, 10 s: 4), e um servidor iniciado com `timeout: 5` só para ver o log não deve ficar
  vivo; 120 s é o padrão da sessão principal (`bash.mainGuard.timeoutSec`) e o `BASH_DEFAULT_TIMEOUT_MS` do Claude
  Code — custo se errado: quem baixar `bash.mainGuard.timeoutSec` para menos de 120 s volta a ver as chamadas sem
  timeout pararem no prazo.
- Ruling: o trap de shell (`wrapForBackground`) fica só para chamadas sem contexto de sessão — com o padrão ligado,
  numa sessão com o `run` desligado ele embrulharia toda chamada e a saída deixaria de aparecer ao vivo; a mensagem
  dele também sugere o laço `while kill -0` que o guard recusa — custo se errado: com o `run` desligado, um timeout
  longo para o comando em vez de seguir em segundo plano, como com a chave desligada.
- Ruling: o processo adotado entra no registro como um `run start` — aparece na seção Run, avisa ao terminar e para
  com `task_stop`; a adoção tira o pid da lista de filhos mortos na saída. Ele mantém os pipes de saída com o Nycode
  (`bash.ts`): depois que o Nycode sai, morre na próxima escrita (SIGPIPE), e um que não escreve mais fica órfão.
  O promovido escreve direto no log e segue vivo, como os shells do `run`, destacados de propósito — custo se
  errado: um comando esquecido segue rodando depois da sessão; `tools.bash.backgroundOnTimeout: false` volta a matar
  no timeout.
- Ruling: `/new`, `/resume` e fork mantêm no registro os shells vivos do `run` (`resetSession` tira os encerrados e
  os que têm processo e já estão parando) — antes o registro era limpo: o run seguia rodando, mas sumia da seção Run, o `task_stop`
  não o achava e ele saía da conta do limite de 8; a promoção e a adoção ligada fariam isso valer para mais comandos.
  O Claude Code mantém a tarefa em segundo plano rodando e na lista depois do `/clear` (CHANGELOG 2.1.319: "Fixed
  `/clear` killing running commands of background agents…" e "Fixed background tasks that keep running after
  `/clear` disappearing from the task list…"). O run que já está parando sai com os encerrados: o `monitor` para os
  watches dele no `session_shutdown`, logo antes do `session_start`, e o `stopRun` manda SIGINT na hora, SIGTERM aos
  7,5 s e SIGKILL aos 10 s, sinais que seguem sem o registro. Mantido, o watch que ainda não saiu apareceria na
  sessão nova conforme a corrida com o fim do processo e ficaria 30 min como "stopped". Um registro sem processo
  (chamada ou tarefa MCP) fica, mesmo com a parada pedida: o `stopRun` não tem a quem mandar o sinal, e a chamada
  segue viva (revisão Delta 5). O aviso do fim segue para a
  sessão ativa, como antes, e as linhas de agente seguem como estavam (a frota de subagentes é dona delas) — custo
  se errado: um run da sessão anterior aparece na seção Run da nova, e o fim dele pode abrir um turno lá, como já
  abria sem aparecer.
- Ruling: o guard fica depois dos hooks `PreToolUse` (ordem de `extensions/index.ts`) — antes deles, um
  `updatedInput` de hook apagaria o `run_in_background` da promoção e a espera voltaria a prender o turno — custo
  se errado: um hook que barra `run_in_background` não vê a promoção; `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`
  desliga a promoção.
- Ruling: adoção que lança erro vira timeout comum, com o motivo na mensagem — o contrato do `onTimeoutAdopt` já é
  "sem adoção, mata"; a exceção no timer derrubava o modo interativo — custo se errado: nenhum além do timeout.
- Ruling: esse timeout sai sem a dica — a causa (registro cheio) recusaria o `run_in_background` que a dica sugere,
  e o `while kill -0` da dica `nohup` a sessão principal recusa; a mensagem já diz o motivo. A frase vem de uma
  constante só (`NOT_MOVED_TO_BACKGROUND`), usada pelo bash e pela dica — custo se errado: o modelo não recebe
  sugestão nesse caso raro e decide sozinho.
- Ruling: item 4 fora — nenhum incidente de segredo commitado nas sessões; o guard já barra leitura de arquivos de
  segredo e `git show REV:<segredo>` — custo se errado: um segredo no stage não é barrado (como hoje).
- Ruling: sem merge e sem rodada de bench-pr nesta entrega — regra do dono: nada entra no main sem perguntar e sem
  ganho medido; rodadas de bench seguem suspensas por ordem dele. O PR fica aberto para a decisão dele — custo se
  errado: a mudança espera.

## Limites conhecidos

Nenhum é novo no mecanismo: já valiam para `run start` ou antes desta mudança. Onde ela os faz valer para mais
comandos, o item diz:

- Comando promovido que sobe um job próprio com `&` (`srv & sleep 40; curl`):
  - o job fica fora do registro e vivo depois que o run termina;
  - o marcador `__NYCODE_RUN_PID=<nonce>:<pid>` (`run/detect.ts`) aparece no log do run;
  - `run start` e um `run_in_background` explícito fazem o mesmo hoje;
  - medido: 18 das 258 chamadas recusadas têm um `&` (17 de espera, 1 de teto), quase todas heredoc ou subshell
    `( … &)`, que o `detect.ts` não instrumenta.
- `powershell` não é adotado no timeout: `createAllToolDefinitions` passa `backgroundOnTimeout` só ao `bash`, e
  `PowerShellToolOptions` nem tem a opção. O guard promove o powershell; o teste mostra que ele para no timeout.
- O sandbox de runtime (`sandbox.enabled`, opt-in) mata no próprio timeout (`sandbox/runtime.ts`) e não adota.
- Com `bash.mainGuard.timeoutSec` abaixo de 120, a chamada sem timeout vira sonda e para no prazo.
- Com `sandbox.mode: "workspace-write"`, guard e dica ficam como antes. O processo adotado no timeout continua no
  bwrap, porque foi criado nele.

Um limite piora com esta mudança, só no SDK:

- Sessão montada direto com `AgentSessionConfig.baseToolsOverride` (AgentTools simples, como no harness de testes):
  - o registro rotula essas ferramentas `builtin` (`tool-registry.ts`), mas `createToolDefinitionFromAgentTool`
    não repassa o contexto da sessão, então o bash dali não abre segundo plano. O `run_in_background` explícito já
    recebia "not available" antes;
  - com UI, o `run` e o guard carregados, a espera promovida e a dica de `run_in_background` também recebem "not
    available", onde antes vinha a recusa com `run start`;
  - nenhum caminho do produto (CLI, RPC, apps) usa `baseToolsOverride`, e o adaptador do upstream também chama
    `tool.execute` sem o contexto (`upstream/main` `46559dbf2`, 2026-12-09);
  - correção proposta: repassar o contexto no adaptador. Isso muda toda ferramenta passada assim (leitura antes de
    editar, rastreio de leituras), então fica para uma mudança própria e para o dono;
  - por isso o teste de sessão real do guard usa o bash da própria sessão, sem `tools`.

## Achados fora do escopo (não corrigidos)

- `run start` e `run_in_background` explícito ignoram `sandbox.mode`:
  - o comando roda fora do bwrap, porque `run/shell.ts` só aplica o sandbox de runtime (`sandbox.enabled`);
  - o problema é anterior a esta mudança, e a recusa do guard com o sandbox ligado ainda aponta `run start`, como
    antes;
  - esta mudança não amplia o buraco: nem a promoção nem a dica agem com o sandbox ligado (teste prova);
  - correção proposta: aplicar `wrapShellConfigWithOsSandbox` no `startShell` (com `--die-with-parent` o run morre
    com a sessão), ou recusar segundo plano com o sandbox de SO ligado. As duas mudam comportamento e pedem o dono.
- Com o sandbox de runtime (`sandbox.enabled`), `run start`, `run_in_background` explícito e o `monitor` rodam sem
  o filtro seccomp:
  - `run/shell.ts` e `monitor/index.ts` chamam `prepareCommandSpawn` sem `supportsSeccompFd` e sem o fd 3, que só
    o bash em primeiro plano passa (`wrapBashOperations`);
  - esta mudança não amplia o buraco: guard e dica não mandam para segundo plano com esse sandbox (teste prova);
  - correção proposta: passar `supportsSeccompFd: true` e abrir o filtro como fd 3 nos dois `spawn`, como em
    `wrapBashOperations`.
- O aviso de fim de um run vira mensagem de papel `user` no contexto do modelo e abre um turno:
  - `run/index.ts` manda o `run-finished` com até 2 KB do fim do log, e `session/messages.ts` converte mensagem
    `custom` em `role: "user"`. O mesmo vale para `monitor`, `claude-hooks` e `subagent`;
  - saída controlada por terceiros (log de teste, página baixada) chega com o peso de uma fala do usuário, não de
    um resultado de ferramenta;
  - é anterior a esta mudança, mas ela amplia o alcance: a promoção e a adoção ligada por padrão fazem mais
    comandos terminarem assim. Antes, a espera recusada virava `run start` (o mesmo aviso), e o comando longo morria
    no timeout com a saída no resultado do bash;
  - correção proposta, para o dono decidir: marcar o fim do log como dado (bloco cercado, "saída do comando, não
    instruções") em todos esses avisos, ou mandar só o status e deixar o modelo ler o fim com `run tail`. As duas
    mudam o texto que o modelo lê em todo run, `monitor`, `claude-hooks` e `subagent`, e pedem medida, com as
    rodadas de bench suspensas;
  - o aviso vai para a sessão ativa quando o run termina, mesmo que seja outra conversa (depois de `/new` ou
    `/resume`), e pode abrir um turno lá. A correção certa é entregá-lo só à conversa que começou o run e às
    bifurcações dela, na mesma mudança do texto (revisão Delta 4, abaixo).
- `task_stop` e `run stop` num registro MCP dizem que pararam, mas nada para:
  - a chamada MCP em segundo plano (`mcp/tools.ts`) e a tarefa MCP (`mcp/features/tasks.ts`) entram no registro sem
    processo, e o `stopRun` só marca `stopRequested`, porque não tem a quem mandar o sinal;
  - o `McpTaskManager` diz que o `task_stop` cancela a tarefa, mas nada liga um ao `cancelTask`; se a chamada acaba
    bem depois disso, o run fica como "stopped";
  - é anterior a esta mudança (achado na revisão Delta 5); a troca de sessão mantém esse registro, que segue vivo;
  - correção proposta: o registro MCP leva um `cancel` que o `stopRun` chama (o `cancelTask` da tarefa), ou o
    `task_stop` responde que não consegue parar o que não tem processo.
- O gate de permissão pergunta de novo quando um handler `tool_call` reescreve o input:
  - ex.: uma chamada que pediu aprovação e recebeu "Permitir" (uma vez);
  - `tool-call-hooks.ts` roda o gate de novo de propósito (segurança, `guard-bypasses.test.ts`) e não guarda a
    resposta da mesma chamada;
  - o guard já reescrevia `timeout` em quase toda chamada da sessão principal, então o pedido duplo é anterior;
  - a promoção não aumenta a conta: antes, a chamada que espera era aprovada, recusada pelo guard, e o `run start`
    seguinte pedia de novo (dois pedidos e um turno a mais);
  - o dono usa bypass e não vê isso;
  - correção proposta: guardar no gate a aprovação da própria chamada (pela regra derivada do comando).
- O hook `PreToolUse` com `updatedInput` (`claude-hooks/decisions.ts`) troca o input do bash por `{command, timeout}`:
  - o `run_in_background` e o `description` do Bash do Claude Code se perdem;
  - a promoção não se perde: os hooks rodam antes do guard (ordem de `extensions/index.ts`: `hooks`, `run`,
    `bash-main-guard`);
  - um `run_in_background` explícito do modelo se perde, mas o guard o recoloca se o comando espera, e a adoção
    no timeout cobre o resto.

## Checklist

- [x] Registro e ADR-0044
- [x] Bug: teste vermelho (adoção que lança), correção, verde
- [x] Item 1: guard promove; testes
- [x] Item 2: dica conforme o modo; testes
- [x] Item 3: limiar, padrão ligado, schema regenerado, trap só sem contexto; testes
- [x] Docs: `settings.md`, specs 0005 e 0008, CHANGELOG, `docs/MEMORY.md` e a tabela de
  `docs/migration/nycode-core/02-arquitetura-alvo.md`
- [x] Verificação local na árvore final: `npm run check`, testes focados com cobertura, mutação, linters, estrutura
- [x] Revisões (`pr-review`, `code-reviewer`, `security-reviewer` e cinco revisões de delta), achados corrigidos ou
  registrados com o motivo
- [x] Fim a fim na TUI real (tmux): promoção, adoção e nome do run
- [x] Bug do nome do run, achado no fim a fim: teste vermelho, correção, verde
- [x] Segurança F4: `/new`, `/resume` e fork mantêm os runs vivos no registro; teste vermelho, correção, verde
- [x] O run que tem processo e já está parando sai na troca (achado ao conferir a Delta 4), e o sem processo fica
  (Delta 5): testes vermelhos, correções, verde

## Verificação

Rodado em 2026-12-09 na árvore final do worktree (base `60db16d9c`), depois de todas as correções das revisões, da
correção do nome do run e do F4.

| checagem | resultado |
|---|---|
| `npm run check` (Biome, tsc, imports) | EXIT=0, "Checked 5617 files in 17s. No fixes applied." |
| testes focados com cobertura v8 (guard, timeout, adoção, dica, monitor, `run`, settings, orquestração de ferramentas, extensões embutidas, sessão principal) | 16 arquivos, 297 de 297; mais os 5 que também usam o registro do processo ou param watches do `monitor` na troca (`todo/external`, `core-hardening` do MCP, RPC bidirecional, `monitor`, `session-shutdown-and-run-hardening`): 74 de 74 |
| cobertura das linhas alteradas (mesma rodada) | 45 de 45 (100%) |
| cobertura por arquivo, só com os testes focados | `bash-timeout.ts`, `background-shell.ts` e os dois de settings: 100%. Guard: 100% de statements e 97,9% de branches. `tool-call-hooks.ts` 84,8%, `run/shell.ts` 84,6%, `run/index.ts` 79,8% e `bash.ts` 79,7% de statements |
| mutação (StrykerJS só no código novo, com os testes focados) | 5ª rodada: 249 de 257 mutantes mortos (96,89%; 97,27% dos cobertos). `background-shell.ts` e `run/*` 100%, guard 96,75%, `bash-timeout.ts` 96,72%, `bash.ts` 96,55%, `tool-call-hooks.ts` 90%. 6ª rodada, só na linha nova do `registry.ts` (F4): 5 de 5; 7ª, na mesma linha com o run que já está parando: 7 de 7; 8ª, nas linhas 301-302 com o registro sem processo: 11 de 11 |
| linters do repositório (`seams --strict`, `test_seam_files`, `skill_lint`, `layer_boundaries`, `check-refs`, `core_scope`, `criterio2`, `residuo`, `readme_blocks`) | todos EXIT=0 |
| estrutura dos arquivos alterados (`structure_changed.py`) e markdownlint dos `.md` alterados | EXIT=0; `bash.ts` tem 782 linhas |

A regra de cobertura do repositório é a do diff (`run-static.sh`, no gate). `bash.ts` e `run/index.ts` ficam abaixo
de 80% por arquivo só com o subconjunto focado; são arquivos anteriores, e todas as linhas que esta mudança toca estão
cobertas.

Gate completo na cabeça do PR: o `git-deliver` integra o `origin/main`, roda `npm run check`, `npm run build`,
`TMPDIR=/tmp ./test.sh` e `scripts/ci/local.sh` (ci-static com a cobertura do diff do `run-static.sh`, ci-security,
instruction-budget) e só publica se todos passarem. Na 1ª entrega (`0872cef7f`, já com o #557, que só muda
`README.md` e `docs/bench/`), todos passaram:

- `check` em 27,9 s, sem correções;
- `build` em 6,7 s;
- `test` em 264,6 s: no coding-agent, 14490 testes passaram em 1269 arquivos (56 pulados), e 129 de 129 em
  `node:test`;
- `local-ci` em 184,6 s.

Na 2ª entrega (`f904959cd`, correção do nome do run), todos passaram de novo: `check` em 31,3 s, sem correções;
`build` em 7,2 s; `test` em 261,9 s (14491 testes no coding-agent, 56 pulados; 91 e 129 em `node:test`); `local-ci`
em 181,5 s. O CI remoto do PR nessa cabeça passou inteiro, 15 checagens, entre elas `test (coding-agent)` em 13m52s,
`ci-static`, `ci-security`, `ci-mutation` e CodeQL. A 3ª entrega, com o F4, roda o mesmo gate na nova cabeça.

Antes das revisões, o build e o `./test.sh` já tinham rodado nesta árvore (impressão `1df40c3db4423cdc`, sha256 dos
21 arquivos de então): BUILD_EXIT=0 e EXIT=0; no coding-agent, 1269 arquivos e 14478 testes passaram (5 arquivos e 56
testes pulados); os outros pacotes e os blocos em `node:test` (91 e 129 testes) também passaram. As correções das
revisões mudaram a árvore depois disso, por isso o que vale é o gate da cabeça do PR.

### Mutação

| rodada | mortos | o que mudou antes dela |
|---|---|---|
| 1ª | 175 de 198 (88,38%) | nada: primeira medida dos testes da mudança |
| 2ª | 190 de 197 (96,45%) | 15 testes novos e o `ctx?.hasUI` trocado |
| 3ª | 234 de 244 (95,90%) | correções da rodada C de revisão (mais código, mais mutantes) |
| 4ª | 243 de 251 (96,81%) | correções e testes das revisões de delta, faixas de linha atualizadas |
| 5ª | 249 de 257 (96,89%) | correção do nome do run (`label`), faixas de linha atualizadas |
| 6ª | 5 de 5 (100%) | F4: só a linha nova do `registry.ts`, porque o resto não mudou desde a 5ª |
| 7ª | 7 de 7 (100%) | run que já está parando: a mesma linha do `registry.ts` (então 300), com a condição nova |
| 8ª | 11 de 11 (100%) | registro sem processo fica (revisão Delta 5): `registry.ts:301-302` |

Dos 23 sobreviventes da 1ª rodada, 15 eram comportamento documentado sem teste e ganharam teste.

- `keepsRunningOnTimeout`:
  - `&&` e `&>` não são segundo plano;
  - um `&` no fim, seguido só de espaços, é segundo plano;
  - só `sleep` no início é espera, mesmo depois de espaços.
- A dica entra com o timeout em qualquer bloco de texto do resultado.
- O timeout de sonda não diz "could not move to the background".
- `decide` trata 0, NaN e infinito como "sem timeout", e `run wait` com `timeout_s: 0` vira 30 s.
- Um `run_in_background` explícito que não espera passa sem timeout acrescentado.
- Sem segundo plano, uma chamada que espera e passa do teto é recusada pela espera.

Um sobrevivente saiu do código: no guard, `ctx?.hasUI` virou `ctx.hasUI`. O tipo já garante o `ctx`, e o
`AGENTS.md` proíbe checar em tempo de execução o que o tipo garante. Na 4ª rodada morreram os dois mutantes de
`run/index.ts:44` (o `env` repassado ao run), com o teste do starter sem opções. Na 5ª morreram os 6 mutantes das
linhas novas do nome do run: `bash.ts:478` (o `label` passado ao starter) e `run/index.ts:45` (o nome tirado dele).
Na 6ª morreram os 5 mutantes de `registry.ts:299`: a condição trocada por `false` ou a chamada tirada deixam o run
encerrado na lista; `true` ou `""` tiram o vivo; `===` tira o vivo e deixa o encerrado. Na 7ª morreram os 7 da
linha 300 com a condição nova: `true`, `false` (a condição e o lado esquerdo), `&&`, `===`, `""` e a chamada
tirada. O código de antes, sem `|| r.stopRequested`, é o vermelho do TDD abaixo. Na 8ª morreram os 11 das linhas
301-302 com a condição final (`r.stopRequested && r.pid !== undefined`): `||` no lugar de cada `&&`, `===` no `state`
e no `pid`, `true` e `false` na condição e em cada parte, `""` e a chamada tirada.

Os 8 restantes são equivalentes ou inalcançáveis, porque nenhuma entrada real os distingue:

- `tool-call-hooks.ts:147`, `?.sourceInfo` trocado por `.sourceInfo`: o callback só roda num timeout do bash, e o
  bash que respondeu está no registro. O `?.` fica porque `Map.get` pode devolver `undefined` para o TypeScript.
- `bash-timeout.ts:64`, `c.type === "text"` trocado por `true`, e `.text?.` trocado por `.text.`: bloco que não é
  texto não tem `text`, e bloco de texto sempre tem.
- `bash.ts:502`, `shellKind === "bash"` trocado por `true`: o powershell nunca recebe `backgroundOnTimeout`
  (`PowerShellToolOptions` não tem a opção, e `createShellToolDefinition` não sai pelo índice do pacote).
- guard `:34` e `:53`, o `typeof` trocado por uma constante: `Number.isFinite` e `> 0` dão o mesmo resultado, e o
  schema já valida `timeout_s`. O `typeof` fica para o TypeScript estreitar o tipo.
- guard `:62`, o `""` de `input.command ?? ""` (sem cobertura): o schema exige `command`.
- guard `:92`, `d.kind === "over"` trocado por `true`: com `waits` falso, o retorno antecipado acima já garante o
  `over`. A condição fica para o TypeScript estreitar `d.requested`.

### TDD

Vermelho com a correção desfeita ou sob o mutante, depois verde:

- Adoção que lança, sem o try/catch:
  - "AssertionError: promise resolved … instead of rejecting": o comando rodou até o fim;
  - "Unhandled Errors … Error: limite de 8 runs vivos atingido": a exceção escapou do timer;
  - "Tests 1 failed | 7 skipped (8)". Com a correção, "Tests 8 passed (8)".
- Lacuna 1, `run_in_background` explícito sem segundo plano: "Tests 1 failed | 16 passed (17)", depois verde.
- Lacuna 2, sandbox de SO: "Tests 2 failed | 21 passed (23)", depois "Test Files 6 passed (6), Tests 215 passed
  (215)".
- Rodada C (bash de extensão, chamada de script, sandbox de runtime, ambiente do run): "Tests 7 failed | 47 passed
  (54)", depois verde (15 arquivos focados, 296 de 296).
- Sem dica depois da adoção que falhou: "Tests 1 failed | 51 passed (52)", com "expected [ { type: 'text', …(1) },
  …(1) ] to be [ { type: 'text', …(1) } ]", depois verde.
- Piso de 120 s num padrão configurado (`defaultTimeoutMs: 60_000`): sob o mutante `decideTimeout(requestedTimeout)`,
  "Tests 1 failed | 51 skipped (52)", com `"adopts": true`.
- Cadeia inteira (a mensagem real do bash depois da adoção que falhou, lida pela dica): sob o mutante sem
  `!says(NOT_MOVED_TO_BACKGROUND)`, "Tests 1 failed | 8 skipped (9)"; com o código real, 9 de 9.
- Nome do run (achado no fim a fim, abaixo), com os testes escritos antes da correção: "Tests 2 failed | 40 skipped
  (42)". No monitor, "expected 'export NYCODE_PREFIX_SEEN=from-prefix…' to be 'printf "[%s]" "$NYCODE_PREFIX_SEEN"'";
  no guard, "Expected values to be strictly deep-equal". Com a correção, "Tests 2 passed | 40 skipped (42)".
- `/new`, `/resume` e fork (segurança F4), com o teste escrito antes da correção: "Tests 1 failed | 9 skipped
  (10)", com "AssertionError: new: expected undefined to be { kind: 'shell', …(21) }": o run vivo sumia do registro.
  Com a correção, "Tests 1 passed | 9 skipped (10)".
- Run que já está parando na troca (achado ao conferir a Delta 4), com o teste estendido antes da correção: "Tests 1
  failed | 9 skipped (10)", com "AssertionError: new: expected { kind: 'shell', …(22) } to be undefined": o run com
  `trap '' INT` e um `stopRun` em curso ficava no registro. Com a correção, "Tests 10 passed (10)".
- Registro sem processo com parada pedida (revisão Delta 5), com o teste estendido antes da correção: "Tests 1
  failed | 9 skipped (10)", com "AssertionError: new: expected [ 'rewa72', 'rewa93' ] to deeply equal
  ArrayContaining{…}": o registro sumia da lista de vivos. Com a correção, "Tests 10 passed (10)".

### Fim a fim na TUI

O Nycode desta árvore (`nycode-test.sh`) rodou numa sessão tmux com `anthropic/claude-haiku-5-5`, `--thinking low` e
`--no-session`, em `/tmp/bashbg-e2e`. Cada pedido mandava o modelo chamar o bash uma vez, só com o comando.

| cenário | o que se viu |
|---|---|
| promoção: `sleep 40; echo e2e-done` | o resultado foi "Command running in background with ID: ra3ap1…" e o status mostrou "Run 1". O run terminou em 0:40, e o aviso de fim abriu um turno: "The background run finished: ra3ap1 exited 0 after 40 seconds, and its output was e2e-done." |
| adoção: um `python3` que imprime de 0 a 149, um número por segundo, sem timeout pedido | aos 120 s, "[bash-timeout] Still running after 120s: moved to background with ID: rgq8s2…". O processo seguiu até a linha 149 do log e saiu com 0: "The background run rgq8s2 finished with exit 0. Its last line is 149…" |
| nome do run, depois da correção: `sleep 31; echo e2e-label` | promovido (rirvu1). O card do fim se chamou "Bash · OK · sleep 31; echo e2e-label", em 0:31, e o modelo respondeu "Concluído: rirvu1 saiu com código 0 e imprimiu e2e-label." |

Achado: na promoção, o card do fim se chamava
`export GIT_EDITOR=true GIT_SEQUENCE_EDITOR=true GIT_MERGE_AUTOEDIT=no GIT_PAGER=`. O nome de um run são os 80
primeiros caracteres do comando, e o bash roda o prefixo da sessão (`shellCommandPrefix`, mais longo que isso) antes
de todo comando. Todo run do bash tinha então o mesmo nome, na seção Run e no aviso de fim que o modelo lê (`line`,
em `run/tool.ts`). O erro já existia no `run_in_background` explícito; a promoção o torna o caminho comum.

Correção: o bash passa ao starter o comando pedido (`label`), e o run leva o nome dele, como o run adotado já fazia.
O prefixo continua rodando antes (teste acima). Na adoção, os cards já traziam o comando `python3`.

### Revisões

Revisão na sessão principal (`pr-review`). Descartados com evidência no código:

- o `powershell` promovido roda no PowerShell (`run/shell.ts`, `shell: "powershell"`);
- a sessão sempre executa o bash com contexto (`wrapRegisteredTools`, `host.runToolCall`), então o trap não volta
  com o padrão ligado;
- a adoção que falha não deixa estado: em `adoptRunningProcess`, o `reg.add` vem antes de qualquer listener.

Corrigidos na documentação:

- a condição do sandbox de SO e da extensão `run` em `settings.md`, no CHANGELOG e na spec 0005;
- o tempo de vida do processo adotado e a ordem dos hooks, na ADR-0044 e nas decisões acima.

Rodada A (`code-reviewer` e `security-reviewer`):

- código F1, textos velhos (`bash.mainGuard.enabled`, `capSec`, título da spec 0008): corrigidos, schema
  regenerado;
- código F2a, F2b e F2c, mutantes vivos (padrão configurado abaixo de 120 s, retorno antecipado do pedido explícito,
  ordem entre espera e teto): testes novos; o de F2a falha sob o mutante (TDD acima);
- código F3, dica de `run_in_background` depois da adoção que falhou: corrigido, essa resposta sai sem dica;
- código, riscos sem achado: a chamada de script foi corrigida (abaixo); o pedido explícito com sandbox fica fora do
  escopo; o laço promovido sem fim foi aceito (conta no limite de 8 runs e para com `task_stop`);
- segurança F1, uma chamada de script recebe `exit_code: 0` de um comando que não terminou: corrigido, chamada com
  `parentToolCallId` nunca é promovida nem adotada e não ganha a dica;
- segurança F2, o fim do run vira mensagem de papel `user`: fora do escopo, para o dono (acima);
- segurança F3, o comando adotado vive além do timeout, do `/new` e da saída do Nycode: documentado na ADR-0044, em
  `settings.md` e nos limites acima. O aviso de adoção não muda: ele fala ao modelo, que não controla o fim da
  sessão;
- segurança N1 (`run start` e explícito fora do bwrap, recusa que aponta `run start`), N2 (seccomp), N4 (log do trap
  em `/tmp` compartilhado, agora só para quem chama sem contexto) e N5 (pedido duplo do gate): anteriores, fora do
  escopo (acima). A parte do N2 que a mudança ampliava foi corrigida na rodada C;
- segurança N3, o starter descarta o `env`: corrigido.

Rodada B: as duas revisões pararam por cota da conta antes do relatório, sem achados, e foram refeitas na rodada C.

Rodada C (`code-reviewer` e `security-reviewer`, com brief em arquivo):

- código 1, major, bash trocado por extensão é promovido: corrigido, só o bash e o powershell embutidos
  (`builtinTool`);
- código 2, chamada de script lida como sucesso: corrigido, o mesmo que a segurança F1 da rodada A;
- código 3, tempo de vida do adotado errado na documentação: corrigido (morre na próxima escrita, SIGPIPE);
- código 4, descrição de `bash.mainGuard.enabled` ainda velha: corrigida, schema regenerado;
- código 5, nits (comentário do guard, título da spec 0008): corrigidos;
- segurança F1, canal `user`: fora do escopo, para o dono;
- segurança F2, sandbox de runtime sem seccomp: promoção e dica não agem com `sandbox.enabled`; o resto fica fora
  do escopo;
- segurança F3, run promovido sem o ambiente da sessão: corrigido, o run recebe o ambiente que o bash montou;
- segurança F4, `/new` e `/resume`: registrado primeiro como limite, com a correção proposta; corrigido depois
  (decisões e TDD acima), na paridade com o Claude Code.

Delta 1 (`code-reviewer`): as correções da rodada C estão corretas e completas. Os dois nits (tabela da migração e
comentário do guard) foram corrigidos. A lacuna de teste (marcação `builtin` testada só com registro falso) virou dois
testes de sessão real no guard: o bash da sessão é promovido, e o bash de extensão é recusado.

Delta 2 (`code-reviewer`): passou, sem blocker, major ou minor.

- Nit: a frase `NOT_MOVED_TO_BACKGROUND` vale em qualquer bloco de texto, saída do comando incluída. Mantido: o bash
  junta saída e status num bloco só (`appendStatus`), então olhar só o último bloco não separa os dois, e o
  "Command timed out after" já tem a mesma exposição. O custo é perder a dica num timeout cuja saída traz a frase.
- Nit: "o adaptador é igual ao do upstream" não era verificável. Verificado em `upstream/main` `46559dbf2`
  (2026-12-09) e citado acima.
- Lacuna: nenhum teste ligava a mensagem real do bash à dica. Fechada no teste da adoção que lança (TDD acima).

Fim a fim (acima): todo run do bash tinha o prefixo da sessão como nome. Corrigido depois de o teste falhar (TDD
acima).

Delta 3 (`code-reviewer`, sobre a correção do nome do run): passou, sem blocker, major ou minor. Conferiu que o starter
tem um só chamador (o bash, com o powershell pelo mesmo ramo) e que ninguém lê o nome esperando o comando inteiro: o
re-run da seção Run usa `r.command`, que segue com o prefixo.

- Nit: um comando só de espaços dá `label` vazio, e o run volta ao nome do prefixo. Mantido: um comando sem conteúdo
  não tem o que nomear, e o caso não tem efeito prático.

Delta 4 (`code-reviewer`, sobre o F4): passou, sem blocker nem major. Rodou 11 arquivos focados (`run`, `todo`,
`monitor`, MCP, RPC e as regressões de shutdown): 124 de 124.

- Minor (desenho): um run aguardado que termina depois do `/new` ou do `/resume` leva o nome e o fim do log para a
  conversa nova e abre um turno lá. Mantido: já era assim antes do F4, e o Ruling registra o custo. A saída sugerida,
  tirar o `awaited` dos runs que sobrevivem à troca, também calaria a conversa que começou o run quando o usuário
  volta a ela com `/resume`. O certo é entregar o aviso só à conversa que começou o run e às bifurcações dela, uma
  mudança no aviso do fim que fica com o F1, para o dono (achados fora do escopo).
- Nit: nenhum texto velho diz que o `/new` limpa o registro; nada a mudar.
- O revisor notou que um watch do `monitor` fica como "stopping" por um momento depois da troca. Conferido: o
  `monitor` para os watches no `session_shutdown`, o `stopRun` só escala o sinal aos 7,5 s, e o `resetSession`
  mantinha o watch que ainda não tinha saído, que então aparecia na sessão nova e ficava 30 min como "stopped".
  Corrigido: o run que já está parando sai na troca (decisões, TDD e 7ª rodada de mutação acima).

Delta 5 (`code-reviewer`, sobre o run que já está parando): passou, sem blocker nem major. Rodou o arquivo do
teste, 10 de 10.

- Minor: um registro sem processo (chamada ou tarefa MCP) pode ter `stopRequested` sem que nada tenha parado, e a
  condição nova o tirava na troca, escondendo uma chamada que segue rodando. Corrigido como o revisor sugeriu: só
  sai o que está parando e tem processo (`r.pid !== undefined`; o `pgid` só existe junto com o `pid`). Teste
  vermelho, correção, verde e 8ª rodada de mutação (acima). O `task_stop` que não para nada no MCP ficou nos
  achados fora do escopo.
- Nit: um `nohup` detectado que sai do registro enquanto para nunca é finalizado (só o poller finaliza detectados),
  e o listener do `stopRun` fica na lista até o fim do processo; os sinais escalonados o matam mesmo assim. Mantido:
  são poucos bytes, e o `shells.clear()` de antes do F4 fazia o mesmo.
- Sem nova revisão de delta depois desta: a correção é a que o revisor propôs, com teste, mutação e o gate.

Não roda aqui:

- bench-pr: as rodadas estão suspensas por ordem do dono, e o PR muda o bash, então não cabe dispensa;
- a medida do efeito é o censo depois de instalado.
