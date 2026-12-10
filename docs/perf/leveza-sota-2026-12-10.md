# Leveza SOTA: partida, RAM, binário e ociosidade (2026-12-10)

Pedido (dono, 2026-12-09): "Deixar a performance e Leveza SOTA com deixe tudo performatico e mais leve possivel".
Registro vivo da execução do plano `~/.nycode/agent/plans/2026-12-10-01a25d8a.md` (T2). Branch
`fix/leveza-sota-2026-12-10` na worktree `~/source/nycode-leveza`, base `origin/main` 2e2649f4e.

## Objetivo e limites

- Objetivo: menos tempo de partida, RAM, peso do binário e CPU por turno e ociosa, sem mudança visível. Cada alavanca
  precisa de A/B local sem API (stub Anthropic) e fica registrada aqui com média±σ.
- Fora de escopo:
  - tamanho do pedido ao modelo, porque muda acerto e custo e exige bench pago;
  - `packages/tui`, onde outra sessão soteiros está ativa;
  - `packages/ai` e `packages/agent`, que têm o PR #561 e a worktree soteiros do agent abertos (os achados ficam
    registrados abaixo);
  - fsync por append, parse completo no `/resume`, `message_update` por delta e o snapshot do git-checkpoint, por
    durabilidade, formato persistido, contrato RPC e dados do `/rewind`;
  - imports preguiçosos por modo (A5);
  - cortes visíveis, que vão para a lista de aprovação.

## Decisões e suposições

As perguntas da rodada 1 (meta, escopo, remoção, entrega) voltaram com "Bypass is on". As recomendações viraram
suposições ⚠, vetáveis pelo dono.

- D1: execução em worktree nova a partir de 2e2649f4e. O checkout principal está sujo em 5845b49b6 e outra sessão
  edita `packages/tui`.
- D2: publicação passa a usar Bun 1.4.5 (antes 1.4.4). É a estável mais nova (release de 2026-11-19, só correções de
  segurança; dist-tag `latest` no npm). O build local já usa 1.4.5.
- D3: o binário adota a receita de produção da doc do Bun v1.4.5, `bun build --compile --minify --sourcemap --bytecode`
  ([executables.mdx](https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/bundler/executables.mdx)), mais
  `--keep-names` ([minifier.mdx](https://raw.githubusercontent.com/oven-sh/bun/bun-v1.4.5/docs/bundler/minifier.mdx)).
  Hoje o build não minifica.
- A1 ⚠ (~65%): a meta é empatar ou bater o Pi 1.8.0 e o Claude Code em cada medida local sem API. Se não der, este
  registro mostra a distância e a causa medida.
- A2 ⚠ (~70%): o escopo é coding-agent, build e CI. Os achados de ai e agent esperam o #561 e o soteiros do agent.
- A3 ⚠ (~85%): nada é removido e nada muda para quem usa. O fingerprint do pedido fica igual e os cortes visíveis vão
  para a lista de aprovação.
- A4 ⚠ (~80%): um branch com um commit por alavanca e PR aberto via git-delivery. Sem merge, sem rodada bench-pr e sem
  waiver.
- A5 (~90%): não há imports preguiçosos por modo. O Pi 1.8.0 (`dist/main.js:46`) importa InteractiveMode, runPrintMode
  e runRpcMode estaticamente e mesmo assim parte em 172±6 ms. No perfil da base, a init de extensões custa 95 ms e o
  compile 25 ms.
- A6 (~90%): uma alavanca tem ganho quando a diferença de médias passa de σ_base+σ_cand e atinge um destes mínimos:
  - ≥5 ms na partida;
  - ≥2 MiB de RSS;
  - ≥1 MB de binário;
  - ≥5% de CPU por turno;
  - ≥30% menos trocas de contexto voluntárias em 60 s ociosos.
- A7 (~90%): statusLine não roda sem UI, em paridade com o Claude Code. A doc
  [code.claude.com/docs/en/statusline](https://code.claude.com/docs/en/statusline) descreve o status line como uma
  linha da UI e não diz nada sobre o modo print.

## Fontes de versão (acesso 2026-12-10)

- Bun 1.4.5 é a estável mais nova (GitHub release de 2026-11-19, dist-tag `latest` no npm). `publish.yml:57` usava
  1.4.4.
- Node 26 é a LTS ativa mais nova (26.15.0); a linha 24 está em 24.24.0 (endoflife.date). `engines` é `>=22.19.0`.
- highlight.js 10.7.3 tem fim de vida, mas o código usa `lib/core.js` e os subpaths de linguagem dessa versão (vai para
  a lista de aprovação).

## Aceitação

- AC1: sem UI, o session_start do status-line não executa o comando statusLine, não arma timer e não observa arquivos.
- AC2: o claude-skills resolve a cadeia de `skillOverrides` uma vez por passada, com o mesmo catálogo.
- AC3: alavanca que fica tem ganho medido segundo A6.
- AC4: base e candidato enviam o mesmo fingerprint do pedido (sha256 de `system`, `tools` e `messages`).
- AC5: alavanca sem ganho, ou que muda o fingerprint, sai por `git revert` e fica registrada.
- AC6: o binário com as flags novas passa no smoke e fica ≥1 MB menor.
- AC7: com a TUI ociosa e sem linhas de subagente, o tick de 250 ms do fleet-ui não dispara.
- AC8: a publicação usa Bun 1.4.5.
- AC9: um handler de fronteira inerte não força a reconstrução da projeção, e o contexto fica igual ao reconstruído.
- AC10: o gate final passa no head commitado com ≥80% de cobertura nos arquivos próprios alterados.

## Progresso

- [x] 1. Criar worktree, deps e registro /docs
- [x] 2. Perfilar artefatos já construídos
- [x] 3. status-line: nada sem UI
- [x] 4. claude-skills: overrides 1x por passada
- [ ] 5. Fábricas e session_start pela medição
- [x] 6. Binário: receita de produção do Bun
- [x] 7. CI: Bun 1.4.5 na publicação
- [x] 8. Memo do contexto de fronteira se ≥5%
- [x] 9. fleet-ui: tick só com linhas
- [ ] 10. Rodada A/B e lista de aprovação
- [ ] 11. Gate único (gate-runner)
- [ ] 12. Entrega: PR aberto via git-delivery
- [ ] 13. Captura no IA-Brain
- [ ] 14. Revisão do plano (plan-reviewer, último passo)

## Método de medição

Tudo roda localmente, sem API e sem compilar nada durante o trabalho (regra do contrato: medição única no fim).

- Stub: `/tmp/leveza/stub.py`, cópia do `/tmp/anthropic-stub.py` que também grava o fingerprint de cada pedido.
- H1: HOME vazio com `models.json` apontando para o stub. É comparável ao Pi.
- H2: HOME com skills, agents, instructions e prompts de `~/.nycode/agent` e `~/.claude/skills`, sem auth, sessões ou
  settings.
- Partida: `hyperfine -N -w 2 -r 10`, intercalando base e candidato no mesmo comando; pico de RSS por `/usr/bin/time`.
- TUI: tempo até o marcador `NYCODE_STARTUP_BENCHMARK_READY`. Ociosidade: 60 s em tmux, com RssAnon e o delta de
  `voluntary_ctxt_switches` lidos de `/proc/<pid>/status`.
- Turno: RPC com 20 prompts contra o stub, retomando (`--session`) uma cópia da maior sessão de até 10 MB. Mede-se o
  CPU do processo por turno.

## Linha de base (tarefa 2)

Artefatos usados só para ranquear (não são a base do A/B, que é construída na tarefa 10): o binário instalado
2.1.0 e o bundle integ 742bf1890 (`/tmp/ny-integ-bundle`, minificado só em espaço e sintaxe, com nomes de função
legíveis). Carga da máquina de 29 a 48 (outras sessões rodando vitest); por isso as comparações usam tempo de CPU e
rodadas intercaladas.

### Fingerprint do 1º pedido (stub, `-p "say ok"`)

| Artefato | HOME | system | tools | messages | corpo |
|---|---|---|---|---|---|
| binário 2.1.0 | H1 | `02d2c17b09a17c0e` | `34d2c74205364797` | `d9b07206b0a5f0d5` | 13512 B |
| bundle integ | H1 | `b9eab245a753e240` | `a188f42a74989a95` | `d9b07206b0a5f0d5` | 10259 B |
| binário 2.1.0 | H2 | `d3756a4c23a9ddb8` | `0d5ef853602e2a8b` | `d9b07206b0a5f0d5` | 35402 B |
| bundle integ | H2 | `6c8b0fe29b5edcfa` | `a28640f7a5e3a3f3` | `d9b07206b0a5f0d5` | 34195 B |

O fingerprint se repete entre execuções do mesmo artefato, então serve de prova de igualdade no A/B (AC4).

### Partida sem UI

- Árvore de processos do binário em `-p`, H1, 6 rodadas intercaladas (`/tmp/leveza/treecpu.py`, subreaper que
  soma o CPU dos órfãos):

  | Config | parede | CPU da árvore | órfãos |
  |---|---|---|---|
  | padrão (statusLine embutido) | 247±30 ms | 501±49 ms | 1 |
  | `statusLine.command: ""` | 250±9 ms | 465±16 ms | 0 |

  Sem UI, o status-line dispara `node statusline.mjs`, que sai como órfão (o atualizador de uso) e custa cerca de
  37 ms de CPU e um processo node a mais por execução. A parede não muda porque `-p` não espera o comando; o
  handler ainda gasta 7,8 ms no caminho crítico (spawn de 4,9 ms). É o alvo da tarefa 3.
- Perfil de CPU do bundle sob node (`--cpu-prof`, 3 rodadas por HOME, `/tmp/leveza/prof.py`): parede média de 447 ms
  em H1 e 597 ms em H2. Handlers com ≥2 ms em H2 (ms inclusivos, média):

  | Handler | H1 | H2 | Onde vai o tempo |
  |---|---|---|---|
  | claude-skills `session_start` | 1,0 | 51,8 | `collectLocalSkillEntries` 39,7: YAML 30,8, `parseSkillPaths` 13,6, `skillOverrideFor` 8,2 |
  | claude-skills `resources_discover` | 0,6 | 27,9 | `skillAt` 25,6: YAML 18,5; `collectDirectSkillNames` 14,6 |
  | status-line `session_start` | 7,8 | 7,8 | `runCommand` → spawn 4,9 |
  | subagent `session_start` | 4,8 | 4,8 | `pruneOrphanTreeDirs`: readdir de `/tmp` (3,7 mil entradas) 3,6 |
  | subagent `session_shutdown` | 3,7 | 3,3 | `cleanupOwnTreeDir`: readdir de `/tmp` 3,2 |
  | context-file-imports `before_agent_start` | 1,7 | 2,5 | leituras de instruções |

  Todas as fábricas ficam em ≤1,6 ms (maior: diagnostics 1,59; claude-compat 1,01; effort-sandwich 0,98). Self
  time dominante: compilação de módulos 34,6 ms, GC 31,8, YAML ~25, `readFileSync` 10,5.

### TUI ociosa (60 s em tmux, H1 salvo indicação; `/tmp/leveza/idle.py` soma todas as threads e processos)

| Processo | RssAnon | PSS | CPU (ticks de 10 ms) | trocas de contexto voluntárias | threads |
|---|---|---|---|---|---|
| Pi 1.8.0 | 68,4 MiB | 69,6 MiB | 1 | 10 | 11 |
| Nycode 2.1.0 (binário): supervisor + CLI | 21,1 + 53,5 = 74,6 MiB | 85,6 MiB | 111 | 6598 | 9 + 16 |
| Nycode 2.1.0 (binário), H2 | 81,6 MiB | 93,0 MiB | 124 | 7006 | 9 + 18 |
| Nycode 2.1.0 (binário), `BUN_GC_TIMER_DISABLE=1` | 77,3 MiB | 88,2 MiB | 50 | 2150 | 2 + 10 |
| Nycode bundle sob node 24 | 99,6 MiB | 106,7 MiB | 49 | 707 | 7 + 11 |
| piso: `bun -e` ocioso / `node -e` ocioso | 2,5 / 7,9 MiB | 18,9 / 8,8 MiB | 1 / 0 | 68 / 0 | 2 / 7 |

- No binário, as trocas de contexto vêm do runtime: o `strace` mostra 8 threads de trabalho do Bun com 23 a 28
  `futex`/s cada e a thread principal com `epoll_pwait2` de 8 ms. Na mesma janela, `BUN_GC_TIMER_DISABLE=1` cortou
  79% das trocas e 35% do CPU. Fica como achado, não como alavanca: muda a política de GC, e o supervisor cresceu
  3,3 MiB.
- No bundle sob node, o JS ocioso gasta cerca de 53 ms de CPU em 30 s:
  - o tick de 250 ms do fleet-ui chama `view()` → `buildRows` → `getContextUsage` uma vez por segundo, mesmo sem
    linhas (10,3 + 3,8 ms em 30 s). É o alvo da tarefa 9;
  - o poll de 2 s dos settings do claude-compat (`statSync`) custa 3 ms.

### Turno (RPC, bundle sob node, H1)

Retomada de uma cópia da maior sessão ≤10 MB (9,35 MB, 476 linhas), 20 prompts contra o stub
(`/tmp/leveza/rpcturns.py`). O corpo do pedido tem 7,3 MB (425 → 482 mensagens). O custo é de 157,5 ms de CPU e
170,5 ms de parede por turno, com partida de 448 ms. Distribuição dos 2510 ms ocupados nos 20 turnos:

| Item | ms | % | Dono |
|---|---|---|---|
| `spawn` do snapshot do git-checkpoint (`gitShadow`: fork de um processo com heap grande) | 658 | 26 | coding-agent, fora do escopo |
| codificação do corpo no SDK (`FallbackEncoder` 331, `encode` do undici 126 e conversões) | ~520 | ~21 | SDK e ai, fora do escopo |
| `fingerprintRequest`/`hashMessage` (cache-stats) | 257 | 10 | coding-agent, achado |
| `structuredClone` em `emitContext` (evento `context`) | 249 | 10 | coding-agent, achado |
| `buildBoundaryContext` | 77 | 3,1 | tarefa 8: abaixo do limiar de 5% |

### Decisões da tarefa 2

- Tarefa 8: `buildBoundaryContext` ocupa 3,1% do CPU por turno, abaixo do limiar de 5%. Registrada como "abaixo do
  limiar", sem edição.
- Lista-alvo da tarefa 5:
  - Nenhum item dos arquivos listados no plano é elegível:
    - as fábricas ficam ≤1,6 ms;
    - o custo do subagent (readdir de `/tmp` no início e no fim da sessão) é limpeza de arquivos, que a
      tarefa 5 proíbe mover, e cresce com o tamanho de `/tmp`.
  - Entra um item pela regra (a), achado pela medição fora da lista: o claude-skills.
    - No `session_start` lê cada SKILL.md duas vezes e roda o YAML três vezes: `parseCommandFile`, o `name` e
      `parseSkillPaths`.
    - No `resources_discover` da mesma passada roda o YAML dos mesmos arquivos de novo (`skillAt` e
      `directSkillName`).
    - Ganho esperado de cerca de 40 ms em H2.
    - Fica nos arquivos da tarefa 4, em commit próprio depois dela.

## Resultados (tarefa 10)

(preencher)

## Scorecard

(preencher)

## Lista de aprovação do dono (cortes visíveis, não aplicados)

(preencher na tarefa 10)

## Achados adiados (ai, agent, tui)

(preencher na tarefa 10)

## Surpresas

- A partida sem UI roda o comando statusLine (claude-hud) e deixa um processo node órfão por execução, inclusive
  em subagentes e em `-p`.
- O binário ocioso tem 25 threads em dois processos (supervisor e CLI) e cerca de 110 trocas de contexto por
  segundo, contra 0,2 por segundo do Pi. A maior parte vem do timer de GC do Bun. O supervisor sozinho ocupa
  21 MiB de RssAnon, enquanto `bun -e` ocioso ocupa 2,5 MiB.
- Com sessão grande, 20% do CPU por turno vai para clonar o contexto (`emitContext`) e depois reaplicar o hash
  em todas as mensagens. O clone gera objetos novos, e o cache por identidade do `hashMessage` nunca acerta.
- O snapshot do git-checkpoint custa 26% do CPU por turno com sessão grande. O tempo é o fork de um processo com
  heap grande a cada comando git, não o git em si.
- O tempo das fábricas no `NYCODE_TIMING=1` engana. A primeira fábrica (llama.cpp, 41 ms) absorve tudo desde
  `resetTimings("extensions")` (`resource-loader.ts:214`): reload de settings, `packageManager.resolve` e a
  descoberta de skills. O ranking usa perfil de CPU.

## Log de decisões

- 2026-12-09 23:40: a lista-alvo da tarefa 5 sai da medição. Nenhum item dos arquivos listados no plano é
  elegível; o parse duplicado de frontmatter do claude-skills entra pela regra (a), nos arquivos da tarefa 4, em
  commit próprio. Desvio registrado: o plano listava fábricas, e a medição mostrou que o custo está nos handlers.
- 2026-12-09 23:40: a tarefa 8 fica sem edição, porque `buildBoundaryContext` ficou em 3,1% do CPU por turno
  (limiar de 5%).
- 2026-12-09 23:40: os itens por turno achados fora do plano vão para "Achados adiados", com evidência: clone do
  `emitContext` mais hash, spawn do git-checkpoint e timer de GC do Bun.
- 2026-12-09 23:55: a cota Antigravity acabou para todos os modelos e esforços permitidos (neon, hydrogen e carbon
  em high, medium e low; volta em 2026-12-10T04:03Z). A regra do dono proíbe subagente Claude. As tarefas 6 e 7 são
  edições de uma linha e foram feitas na sessão principal (commits 6d2634b89 e 9b0044b0b). As tarefas 3, 4, 5 e 9
  esperam os workers.
- 2026-12-09 23:55: na tarefa 6 o ganho e o smoke ficam para a rodada A/B (AC6). A doc do Bun v1.4.5 também descreve
  `--bytecode-order`, um PGO do layout do bytecode ("cold start went from 1.0s to 0.53s and memory at startup dropped
  by 40 MB" num CLI grande). Fica fora do plano porque exige gravar um perfil no pipeline de release. Vai como
  próxima alavanca, com medida local se a rodada A/B tiver folga.
- 2026-12-10 00:05: desvio de ordem. A preparação da rodada A/B (tarefa 10) começou antes das tarefas 3, 4, 5 e 9,
  enquanto a cota não volta. Uma worktree destacada em `~/.cache/leveza-ab` (base 2e2649f4e, `npm ci` e
  `build:offline`) gera os artefatos de cada alavanca: bundle npm sob node e binário Bun pelo `build:binary` do
  próprio commit. Só `packages/coding-agent` muda entre os commits medidos, e o script de build falha se outro pacote
  diferir da base. Os dados de modelo do `packages/ai`, gerados e fora do git, vêm da worktree integ (742bf1890),
  cujo catálogo e `src` são iguais aos da base; a cópia do checkout principal (5845b49b6) quebrou o `tsc`. Nenhuma
  medida é tomada antes de todas as alavancas estarem prontas, para que a rodada fique intercalada e próxima no
  tempo.
- 2026-12-10 00:25: tarefa 6, tamanho (AC6). A receita completa (`--minify --keep-names --sourcemap`, commit
  6d2634b89) deixou o binário 3,19 MB maior: 169.552.048 B contra 166.365.360 B da base. Variantes sobre o mesmo
  `dist` (`/tmp/leveza/binvar.sh`; o runtime do Bun 1.4.5 ocupa 107.394.952 B):

  | Flags além de `--compile --bytecode` | Binário (B) | Diferença da base |
  |---|---|---|
  | nenhuma (base) | 166.365.360 | 0 |
  | `--minify` | 155.687.088 | −10,68 MB |
  | `--minify --keep-names` | 155.691.184 | −10,67 MB |
  | `--minify --keep-names --sourcemap` | 169.552.048 | +3,19 MB |
  | `--minify-whitespace --minify-syntax` | 160.270.512 | −6,09 MB |
  | `--sourcemap` | 181.180.592 | +14,82 MB |

  O sourcemap embutido custa 13,9 MB, mais do que o minify economiza. Decisão inicial (corrigida às 00:40): sai
  `--sourcemap` (commit próprio,
  rótulo t6b no A/B), e `--keep-names` fica (4 KB) para manter o `.name` de funções e classes. Custo: no binário,
  linha e coluna dos stack traces apontam para o código minificado, e o log de crash e o bug report herdam isso. Os
  nomes de função continuam. A base também não tinha sourcemap; o bundle npm não muda.
- 2026-12-10 00:40: correção da decisão das 00:25. O plano aprovado (Riscos) manda: sem ganho ≥1 MB com o
  sourcemap, a variante sem sourcemap vai para a lista de aprovação, não para o branch. O smoke do AC6 também pede
  stack trace com arquivo de origem, que só o sourcemap dá. A receita completa falha o AC6 (+3,19 MB), então sai
  por `git revert` (AC5): o commit c32d204c2 reverte e631347a0 e 6d2634b89, e os dois arquivos voltam a ser iguais
  aos da base. A tarefa 7 (Bun 1.4.5 na publicação) fica. A rodada A/B mede t6 (com sourcemap) e t6b (sem) só no
  binário, como evidência para o item da lista de aprovação. As alavancas seguintes partem das flags da base.
- 2026-12-10 01:16: tarefas 3, 4 e 9. Feitas por swarm-worker (gemini-4-neon, high) depois da volta da cota,
  revisadas na sessão principal e commitadas uma por alavanca: 38862008e (status-line), ddf28389c (skillOverrides)
  e 56ddf4a45 (fleet-ui). Rótulos t3, t4 e t9 no A/B, nessa ordem e cumulativos.
  - Tarefa 3: o `session_start` zera o estado, exporta o resources root e retorna sem UI antes de ler totais,
    resolver o statusLine, armar timer, observar arquivos ou rodar o comando. `costTotal` e `totalOutputTokens` só
    servem à UI e ao payload do comando, então pular a semeadura sem UI não muda nada fora dela. Fica de fora um
    resto pré-existente, que não é do `session_start`: `scheduleExpiryRefresh` (`after_provider_response`) ainda arma
    sem UI um timer `unref` que termina num `scheduleRefresh` vazio (vai para os achados).
  - Tarefa 9: o tick para quando, já assinado ao source, não há nada para desenhar, e o listener do source rearma
    quando surgem linhas. Descartei o rearme também por `finishedCount` (cogitado para um run de topo que começa e
    termina com o tick parado): sem linhas, `renderPanel` devolve `[]` e `tabbed` não desenha grupo inativo, então
    "✓ N done" nunca aparece sem linhas. O source é memoizado uma vez por processo e o poll de 1 s dele continua
    chamando o listener com o tick parado, então linhas novas aparecem no mesmo tempo da base.
  - O Biome acusou `noVoidTypeReturn` no `tick` anotado como `(): void` com `return render()`. A anotação saiu e a
    instrução ficou igual à da base. O LSP de TypeScript não sobe nesta worktree (o TypeScript 7 não traz
    `tsserver.js`), então a checagem de tipos fica para o gate (tarefa 11).
