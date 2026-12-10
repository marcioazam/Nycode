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
- [x] 5. Fábricas e session_start pela medição
- [x] 6. Binário: receita de produção do Bun
- [x] 7. CI: Bun 1.4.5 na publicação
- [x] 8. Memo do contexto de fronteira se ≥5%
- [x] 9. fleet-ui: tick só com linhas
- [x] 10. Rodada A/B e lista de aprovação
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
- Tarefa 10: a partida usou `ab-start.py` no lugar do `hyperfine`, e o A6 das alavancas de partida usou o perfil do
  código da alavanca. Os desvios estão no log (01:58).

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

Seis rodadas locais sem API em 2026-12-10, até 01:58, com a carga da máquina entre 4 e 50 por outras sessões. Cada
rótulo é um artefato construído do seu commit na worktree A/B (`/tmp/leveza/ab-build.sh`): bundle npm sob node 24 e
binário Bun 1.4.5. Rótulos: base (2e2649f4e); t3, t4, t9 e t5, cumulativos nessa ordem; t6 e t6b, só binário; final
(6b30c2cae, o head).

| Rodada | Janela | Carga | Casos |
|---|---|---|---|
| 1 | até 01:31 | 4,1–7,2 | partida sem UI base/t3/t4/t9/Pi; TUI ociosa base × t9 |
| 2 | 01:35–01:41 | 6–15 | perfis de handler base/t3/t4/t5; partida sem UI; TUI pronta; RPC ×3; TUI ociosa base × t5 |
| 3 | 01:41–01:45 | 5,8–49,9 | pico de RSS isolado base/t9/t5; `--version`; RPC ×5; TUI pronta (node) |
| 4 | 01:50–01:54 | 4,2–23,7 | head final × base: partida sem UI e TUI ociosa |
| 5 | 01:55 | 6–12 | partida sem UI base/final/Pi em H1, n=10 (descartada: σ de 175 a 300 ms) |
| 6 | 01:56–01:57 | 16–23 | partida sem UI base/final/Pi em H1, n=20 (scorecard) |

### Decisão por alavanca (A6)

Medida das alavancas de partida: ms inclusivos da thread principal no handler ou na função que a alavanca muda
(`node --cpu-prof` com intervalo de 250 µs, H2, 10 rodadas intercaladas, `/tmp/leveza/ab-prof.py`). Os valores
incluem o custo do profiler e servem para comparar rótulos entre si. O porquê dessa medida está no log (01:58).

| Tarefa | Commit | Medida | Antes | Depois | Diferença (σ_a+σ_b) | Mínimo | Decisão |
|---|---|---|---|---|---|---|---|
| 3. status-line sem UI | 38862008e | handler `session_start` do status-line (base → t3) | 11,6±5,7 ms | 0,1±0,1 ms | −11,5 (5,8) | ≥5 ms | fica |
| 4. overrides uma vez | ddf28389c | resolução de overrides (`skillOverrideFor` em t3 → `skillOverrides` em t4) | 11,7±6,3 ms | 0,2±0,2 ms | −11,5 (6,5) | ≥5 ms | fica |
| 5. skill lida uma vez | 2877508e1 | YAML (`parseClaudeFrontmatter`, t4 → t5) | 62,0±21,3 ms | 15,0±4,3 ms | −47,0 (25,6) | ≥5 ms | fica |
| | | pico de RSS do `-p`, binário H2 (t9 → t5, rodada 3, n=5) | 230,3±1,0 MiB | 198,5±0,9 MiB | −31,8 (1,9) | ≥2 MiB | |
| 6. receita do Bun | 6d2634b89, e631347a0 | tamanho do binário | 166.365.360 B | 169.552.048 B | +3,19 MB | ≥1 MB a menos | revertida (c32d204c2) |
| 7. Bun 1.4.5 na publicação | 9b0044b0b | atualização de versão (D2), sem A6: o build local e os binários do A/B já usam 1.4.5 | | | | | fica |
| 8. memo do contexto de fronteira | — | `buildBoundaryContext` no CPU por turno (tarefa 2) | 3,1% | | | ≥5% | sem edição |
| 9. tick do fleet-ui | 56ddf4a45 | trocas de contexto voluntárias em 60 s ociosos, node, duas rodadas (n=6) | 841,7 | 594,8 | −29,3% | ≥30% | revertida (6b30c2cae) |

- Faixas brutas (mínimo a máximo) das medidas de perfil, sem sobreposição: status-line 8,2–27,0 → 0,0–0,3 ms;
  overrides 7,0–26,4 → 0,0–0,6 ms; YAML 49,2–118,5 → 11,0–26,0 ms.
- A tarefa 5 também cortou o `resources_discover` do claude-skills de 34,8±11,2 para 4,2±2,3 ms. A soma dos handlers
  medidos caiu de 168,0±113,7 ms (base) para 65,8±29,0 ms (t5).
- Tarefa 9 por rodada (t3, t4 e t5 não agem na TUI ociosa, então a rodada 2 mede o t9):

  | Rodada | Execução | Trocas de contexto, base → candidato | CPU (ticks de 10 ms) |
  |---|---|---|---|
  | 1, candidato t9 | node | 858,0±19,1 → 588,3±63,8 (−31,4%) | 32,3 → 28,0 |
  | 2, candidato t5 | node | 825,3±58,4 → 601,3±79,0 (−27,1%) | 33,3 → 26,3 |
  | 1, candidato t9 | binário | 11.730±566 → 11.366±278 (−3,1%) | 60,7 → 50,7 |
  | 2, candidato t5 | binário | 11.607,7±76,6 → 10.898,3±74,4 (−6,1%) | 69,0 → 54,3 |

  O efeito esperado sob node era de cerca de 240 das ~840 acordadas por minuto; no binário o timer de GC do Bun
  domina as trocas. O RssAnon não mudou.

### Head final contra a base (rodada 4)

`-p "say ok"` contra o stub, 10 rodadas intercaladas, CPU da árvore de processos (`/tmp/leveza/treecpu.py`):

| Caso | CPU (ms) | Parede (ms) | Pico de RSS (MiB) | Órfãos |
|---|---|---|---|---|
| binário H1 | 381,5±17,2 → 328,8±17,6 (−13,8%) | 198,7±9,0 → 188,2±11,2 (dentro de σ) | 150,4 → 144,9 (−5,5) | 1 → 0 |
| binário H2 | 875,5±35,1 → 617,8±21,1 (−29,4%) | 369,6±17,6 → 287,6±13,2 (−22,2%) | 229,3 → 198,4 (−30,9) | 0 → 0 |
| node H1 | 645,0±36,1 → 585,9±48,3 (dentro de σ) | 430,4±20,2 → 417,6±24,9 (dentro de σ) | 175,3 → 173,7 (−1,6) | 0 → 0 |
| node H2 | 940,7±44,1 → 776,8±32,6 (−17,4%) | 599,3±25,0 → 527,1±17,1 (−12,1%) | 202,1 → 181,3 (−20,8) | 0 → 0 |

- As diferenças em % passam de σ_base+σ_final, e o pico de RSS passa de σ nos quatro casos (σ ≤ 5 MiB).
- TUI ociosa (60 s, 3 rodadas): base e final iguais dentro de σ.
  - Binário: 12.042±245 contra 11.949±698 trocas de contexto, 64,7 contra 64,0 ticks de CPU, RssAnon de 74,7 MiB
    nos dois.
  - Node: 819,7±63,1 contra 817,3±24,4 trocas, 37,7 contra 35,7 ticks, RssAnon de 101,3 contra 101,7 MiB.

### Outras medidas

- Tamanho: o binário passou de 166.365.360 para 166.369.456 B (+4.096 B). O tarball npm (`npm pack --dry-run`,
  `/tmp/leveza/ab-pack.sh`) passou de 15.798.808 para 15.800.139 B empacotado e de 53.136.306 para 53.146.059 B
  desempacotado, com 5.322 arquivos nos dois.
- AC4: o head final envia o mesmo fingerprint da base nos quatro casos (binário e node, H1 e H2;
  `/tmp/leveza/ab-fp.sh`), com corpo de 13.514 B em H1 e 35.402 B em H2; o t5 também. Em H1 o `system` difere
  entre binário e node só pelo caminho do executável, como na base.
- Saída da CLI: `--help` (251 linhas) e `--list-models` (17 linhas) iguais entre base e final nos quatro casos
  (`/tmp/leveza/ab-cli.sh`).
- Pico de RSS isolado (rodada 3, `-p`, n=5, MiB):

  | Caso | base | t9 | t5 |
  |---|---|---|---|
  | binário H1 | 152,7±0,3 | 152,3±0,6 | 145,0±0,8 |
  | binário H2 | 231,9±1,1 | 230,3±1,0 | 198,5±0,9 |
  | node H1 | 175,7±0,6 | 175,3±0,8 | 173,8±0,7 |
  | node H2 | 201,7±1,0 | 204,7±4,9 | 181,3±0,3 |

  A queda vem do t5, não do t9 nem do build. Ela aparece também em H1 porque o claude-skills inclui as 12 skills
  embutidas em `resources/skills` (K6, `claude-skills/index.ts:84-86`). O bundle integ da tarefa 2 não tinha
  `resources/`, por isso lá o handler custava ~1 ms em H1.
- Por turno (RPC, H1, node, 8 pares alternados base × t5): 339±146 contra 336±155 ms de CPU por turno, com
  diferença pareada média de −3 ms. Nenhuma alavanca mantida roda por turno, e nenhuma regressão aparece. A
  dispersão vem da carga: os pares 1 a 3 ficaram em 155–260 ms, perto dos 157,5 ms da tarefa 2, e os pares 4 a 8 em
  400–545 ms.
- TUI até pronta (H1, n=8): binário 294,6±68,8 → 305,5±71,5 ms (t5); node 468,2±24,0 → 510,6±47,0 ms na rodada
  2 e 1.492,9±164,9 → 1.465,5±135,3 ms na rodada 3, com carga até 50. Diferenças dentro de σ: com UI o status-line
  continua rodando, e H1 só tem as 12 skills embutidas.
- `--version` (n=10): parede e CPU iguais (binário H1 97,3±12,0 → 92,4±5,0 ms; node H1 241,8±15,5 →
  238,8±10,3 ms). O `main.ts:161` sai antes de carregar extensões. O pico do binário caiu 1,3 MiB em H1 e 1,2 MiB
  em H2, acima de σ e abaixo do mínimo de 2 MiB, sem causa atribuída.

## Scorecard

Medidas locais sem API. Partida sem UI da rodada 6 (H1, n=20, carga 16–23); o resto das rodadas indicadas.

| Medida | Nycode base | Nycode final | Pi 1.8.0 (node) | Claude Code 2.1.340 | Final contra a referência |
|---|---|---|---|---|---|
| Partida sem UI, binário H1: CPU da árvore | 621,5±233,2 ms | 480,5±141,1 ms (mediana 412) | 421,8±90,4 ms (mediana 376) | não avaliado | lacuna dentro de σ (mediana +10%) |
| Partida sem UI, binário H1: parede | 372,6±248,9 ms | 287,6±108,5 ms (mediana 233) | 295,4±67,9 ms (mediana 258) | não avaliado | SOTA (empate, mediana −10%) |
| Partida sem UI, binário H1: pico de RSS | 149,3 MiB | 144,3 MiB | 112,0 MiB | não avaliado | lacuna de 32 MiB |
| `--version`, binário H1 (rodada 3) | 97,3 ms; 122,8 MiB | 92,4 ms; 121,5 MiB (t5) | 142,2 ms; 100,8 MiB | não avaliado | SOTA em tempo; lacuna de 21 MiB |
| TUI até pronta, binário H1 (rodada 2) | 294,6±68,8 ms | 305,5±71,5 ms (t5) | ≤244 ms (estimado) | não avaliado | lacuna estimada de ≥50 ms |
| TUI ociosa: RssAnon (rodadas 2 e 4) | 74,7 MiB | 74,7 MiB | 68,9 MiB | 91–93 MB (2026-11-24, config real) | lacuna de 5,8 MiB para o Pi |
| TUI ociosa: trocas de contexto em 60 s | 12.042 | 11.949 | 10,7 | não avaliado | lacuna (~1.100 vezes) |
| TUI ociosa: CPU em 60 s | 0,65 s | 0,64 s | 0 | não avaliado | lacuna |
| Binário | 166,4 MB | 166,4 MB | sem binário (instalação npm de 127,4 MB, sem o Node) | 296,8 MB | SOTA contra o Claude Code |
| CPU por turno (RPC, node) | 157,5 ms (tarefa 2) | igual à base (339 contra 336 ms sob carga) | não avaliado | não avaliado | não avaliado |

- A1 não foi atingida. O final empata com o Pi na parede da partida sem UI e passa o Pi no `--version`, mas perde em
  pico de RSS, RAM e CPU ociosos e tempo até a TUI pronta. O binário é 44% menor que o do Claude Code.
- Causas medidas:
  - O `--version` sai antes das extensões e já fica 21 MiB acima do Pi, então parte da lacuna de pico é o runtime
    e o código carregado. O resto vem da init de extensões (95 ms no perfil da base, A5).
  - Na TUI ociosa, o supervisor do binário ocupa 21 MiB de RssAnon, mais que a lacuna inteira para o Pi.
  - As trocas de contexto do binário vêm do timer de GC do Bun e das 8 threads de trabalho (tarefa 2:
    `BUN_GC_TIMER_DISABLE=1` corta 79%). Sob node restam o tick do fleet-ui (t9, −29%) e o poll de 2 s dos
    settings.
- O Pi 1.8.0 não imprime marcador de pronto (log 01:58). O teto estimado é a saída de 393,8±44,0 ms menos os 150 ms
  de espera do benchmark dele.
- Claude Code: só o tamanho do binário foi medido nesta rodada. Partida e TUI pedem login e rede, que este plano
  não usa. O RssAnon ocioso guardado (`docs/perf/render-leveza-2026-11-24.md`) foi medido com a config real e só
  serve de referência.
- CPU por turno do Pi e do Claude Code: não avaliado. O harness RPC desta rodada só fala o protocolo do Nycode.

## Lista de aprovação do dono (não aplicados)

Itens com custo visível ou que ficaram abaixo do mínimo de A6. Nenhum foi aplicado; cada um pede o "aprovo" do dono.

1. **Binário minificado sem sourcemap (t6b).** Medido: 155.691.184 B, 10,67 MB (6,4%) a menos que a base.
   - Custo: no binário, linha e coluna dos stack traces apontam para o código minificado, e o log de crash e o bug
     report herdam isso. Os nomes de função ficam (`--keep-names`).
   - Aplicar: `--minify --keep-names` no `build:binary`, como em 6d2634b89 sem `--sourcemap`.
2. **Tarball npm sem `.map`.** Medido: os `.map` somam 19.322.065 B, 36% dos 53,1 MB desempacotados
   (`/tmp/leveza/ab-pack.sh`).
   - Custo: quem depura o pacote instalado perde o mapeamento para o TypeScript.
   - Aplicar: tirar `*.map` do pacote, ou parar de gerá-los no build.
3. **jiti e babel fora do binário.** Estimado, não medido: 1,7 MB (`jiti` 2.7.0: `babel.cjs` 1.526.691 B e
   `jiti.cjs` 190.082 B; o plano estimava 2,3 MB).
   - Custo: extensões do usuário em TypeScript precisam de outro carregador, com risco de comportamento diferente.
4. **highlight.js.** A 10.7.3 está em fim de vida e ocupa 1,71 MB no `node_modules`. O plano estima 1,3 MB a menos.
   - Custo: o código usa `lib/core.js` e os subpaths de linguagem dessa versão. Migrar para a 11.x ou registrar menos
     linguagens muda o realce de código, que é visível.
5. **tree-sitter-wasm opcional.** `@vscode/tree-sitter-wasm` 0.3.1 ocupa 22,1 MB no `node_modules`; o ganho no
   binário não foi medido.
   - Custo: a extensão syntax-check (`src/extensions/syntax-check/index.ts`) passaria a depender de instalação à
     parte.
6. **SDKs de provedor trocados por fetch**, em `packages/ai`, fora do escopo (A2). No `node_modules`:
   `@anthropic-ai/sdk` 0.137.0 com 14,9 MB, `openai` 7.65.0 com 24,2 MB e `@google/genai` 3.6.1 com 13,5 MB. A
   codificação do corpo no SDK custa ~21% do CPU por turno (tarefa 2).
   - Custo: reimplementar retry, streaming e erros de três SDKs.
7. **Animação de escrita da ui-visual desligada.** A extensão é registrada em `src/extensions/index.ts:156`
   (`transcriptRenderingExtension`) e a animação assina quadros em
   `transcript-rendering/motion/streaming-text.ts:308` (`assinarQuadro("ui-visual-escrita")`). O CPU durante o
   streaming não foi medido.
   - Custo: a animação some.
8. **Tick do fleet-ui parado sem linhas (t9).** Medido: 29,3% menos trocas de contexto na TUI ociosa sob node, 3% a
   6% menos no binário, e 13% a 21% menos CPU ocioso. Não é visível, mas ficou abaixo do mínimo de 30% de A6 e saiu
   por AC5.
   - Restaurar: `git revert 6b30c2cae`.

## Achados adiados (ai, agent, tui e fora do plano)

Evidência medida, sem edição neste branch. O próximo passo de cada item é hipótese, não medida.

1. **`emitContext` clona o contexto a cada turno.** O `structuredClone` custa 10% do CPU por turno com a sessão
   de 9,35 MB. O clone gera objetos novos, o cache por identidade do `hashMessage` (cache-stats) nunca acerta, e o
   hash custa mais 10%. Dono: coding-agent.
2. **Snapshot do git-checkpoint** (`gitShadow`): 26% do CPU por turno com sessão grande. O custo é o fork de um
   processo com heap grande a cada comando git. Dono: coding-agent; mexe no snapshot que o `/rewind` usa.
3. **Codificação do corpo no SDK:** `FallbackEncoder` 331 ms e `encode` do undici 126 ms em 20 turnos, ~21% do
   CPU por turno. Dono: SDK e `packages/ai`, depois do #561.
4. **Timer de GC do Bun.** Numa janela só (tarefa 2), `BUN_GC_TIMER_DISABLE=1` cortou 79% das trocas de contexto e
   35% do CPU da TUI ociosa, e o supervisor cresceu 3,3 MiB. Antes de virar alavanca precisa de A/B intercalado e de
   um teste de memória em sessão longa.
5. **Supervisor do binário com 21 MiB de RssAnon**, contra 2,5 MiB de um `bun -e` ocioso. Sozinho ele passa a
   lacuna inteira de RAM ociosa para o Pi (5,8 MiB). Próximo passo: medir o que `src/core/lifecycle/supervisor.ts`
   carrega.
6. **`--bytecode-order`** (PGO do layout do bytecode, doc do Bun v1.4.5): exige gravar um perfil no pipeline de
   release.
7. **`plugin-skills.ts`** ainda lê e parseia cada skill de plugin duas vezes (`parseCommandFile` em :158 e
   `parseSkillPaths` em :163), o padrão que a tarefa 5 corrigiu no claude-skills.
8. **`scheduleExpiryRefresh`** (`status-line/index.ts:423`, chamado em :486 pelo `after_provider_response`): sem UI
   ainda arma um timer `unref` que termina num `scheduleRefresh` vazio.
9. **O subagent lê o `/tmp` inteiro** no início da sessão (`pruneOrphanTreeDirs`, `subagent/index.ts:340`,
   3,6 ms) e no fim (`cleanupOwnTreeDir`, :382, 3,2 ms). O custo cresce com o `/tmp`, que aqui tem 3,7 mil
   entradas.
10. **O worker de imagem carrega a TUI inteira.** `src/image/decode-limit.ts:1` importa `getImageDimensions` do
    barrel `"@nycode/tui"`, e o worker chega a ele por `image-resize-worker.ts` → `image-resize-core.ts`. A correção
    pede um subpath em `packages/tui`, fora do escopo.
11. **ai e agent (A2):** hash da thread Anthropic duas vezes por turno, `toToolDeclaration` com JSON round-trip por
    tool por turno, `copyOpenPath` por delta e buffers sem teto no stream-proxy. Esperam o #561 e o soteiros do
    agent.
12. **`tool-renderer-examples.test.ts` sensível à carga.** O caso "built-in tool renderer" cria duas sessões inteiras
    e carrega o exemplo frio pelo jiti. Levou 10 a 14 s frio com carga 10, e passou do timeout de 60 s no gate 2,
    com carga 39 e três gates em paralelo. O limite passou do padrão de 30 s (`vitest.config.ts:40`) para 60 s no
    #539, depois de um gate de 2026-12-06. Próximo passo
    (hipótese): reaproveitar a sessão de base entre os casos ou aquecer o jiti antes de medir. Dono: testes do
    coding-agent.
13. **`anthropic-oauth.test.ts` do ai exige a porta 53692 livre na máquina.** Dois casos usam a porta fixa do
    callback OAuth da Anthropic (`127.0.0.1:53692`): um espera essa porta no `redirect_uri` e o outro a ocupa ele
    mesmo para forçar o fallback. Com outro processo segurando a porta, os dois falham, como no gate 4 (head
    5017d79ab); o código sob teste age certo e cai numa porta livre. Repro: `/tmp/leveza/oauth-port-repro.sh`.
    Próximo passo (hipótese): o teste recebe a porta preferida ou usa uma porta efêmera. Dono: testes do ai (fora
    do escopo, A2).
14. **`runtime-safety-abort.test.ts` do antigravity-acp depende de uma folga de 20 ms.** O runtime devolve as
    chamadas de ferramenta ao loop do agente em lotes, um por resposta (a "fatia" do código). O caso "resumes a
    bridge call and a permission request raised by the same inference together" (`:102-111`) espera a chamada da
    ponte MCP e o pedido de permissão na mesma fatia. O fixture (`test/antigravity-acp/fixtures/fake-agent.mjs`)
    manda o pedido pelo stdio 20 ms depois de conectar o cliente MCP (`:368`, `:633-634`), antes mesmo de enviar o
    `tools/call` pelo HTTP (`:635`). Se o runtime processa a permissão primeiro, ela fecha a fatia
    (`runtime/binding-pool.ts:431-435`), e `requestPiTool` (`:372`) recusa com erro a chamada da ponte que chega
    depois. No gate 5 (head 42330abf6, carga até 17) a fatia saiu só com a permissão. Repro
    (`/tmp/leveza/acp-race-repro.sh` e `acp-race-repro2.sh`): 8/8 verdes ociosa ou com 3 laços de CPU dividindo um
    núcleo com o teste; com cota de CPU no cgroup do teste, 1/6 vermelho a 25% e 3/6 a 10%, com a mesma mensagem.
    Próximo passo (hipótese): o fixture só pede a permissão depois que o runtime registra a chamada da ponte; e
    conferir se a recusa da chamada atrasada também atinge o produto sob carga, onde o agente ACP receberia um erro.
    Dono: testes e runtime do antigravity-acp (fora do escopo).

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
- 2026-12-10 01:31: tarefa 5, commit 2877508e1 (rótulo t5 no A/B, cumulativo sobre t9). Feita por swarm-worker
  (gemini-4-neon, high) e revisada na sessão principal.
  - `collectLocalSkillEntries` lê cada arquivo uma vez e roda o YAML uma vez: `commandFromFrontmatter` (separado de
    `parseCommandFile`, que continua igual para os outros chamadores) e `skillPathsFrom` reaproveitam o mesmo
    frontmatter.
  - Um memo por passada leva o frontmatter do `session_start` ao `resources_discover`. Cada acerto confere mtime e
    tamanho com `stat`, e o `stat` vem antes da leitura, então uma escrita no meio deixa o memo velho, nunca falso.
    O `resources_discover` esvazia o memo num `finally`, e o `session_shutdown` também.
  - Arquivo com frontmatter inválido não entra no memo (o caminho de leitura continua o da base). O retry de
    `withQuotedFreeText` só reescreve `description`, `argument-hint` e `when_to_use`, então o teste com `name` e
    `allowed-tools` quebrados continua rejeitado.
  - Fica de fora `plugin-skills.ts`, que ainda lê e parseia cada skill de plugin duas vezes (`parseCommandFile` e
    `parseSkillPaths`); vai para os achados.
- 2026-12-10 01:58: tarefa 10, desvios de método.
  - Partida: `/tmp/leveza/ab-start.py` com `treecpu.py` no lugar do `hyperfine`. O hyperfine mede só o processo, e o
    órfão do status-line sobrevive a ele; o subreaper soma o CPU da árvore inteira.
  - A6 das alavancas de partida passou do processo para o código da alavanca (ms inclusivos do handler ou da
    função no perfil de CPU). A troca foi decidida depois da rodada 1, em que a soma σ_base+σ_cand do CPU do processo
    ficou entre 108 e 230 ms, acima do efeito esperado de cada alavanca (5 a 50 ms). A grandeza é a mesma (ms no
    caminho crítico da partida) e o limiar não mudou.
  - Como a troca veio depois de ver dados, o registro mostra os números do processo ao lado. Na rodada 1 nenhuma
    alavanca isolada passou no processo (t3 −44,6 ms com σ de 214,9 no binário H1, por exemplo). O acumulado base →
    t4 passou no binário H2 (−177,2 com σ de 155,4) e no node H1 (−114,3 com σ de 108,5). O head final passou no
    processo na rodada 4, com −13,8% a −29,4% de CPU em três dos quatro casos.
  - O pico de RSS ficou no nível do processo, porque resiste à carga (σ perto de 1 MiB mesmo com carga 50).
- 2026-12-10 01:58: fonte de ruído. A carga veio de outras sessões: nybot com prisma e vitest, e os testes do
  nybot-logging-sota. O bench noturno (pid 2230755) estava vivo em estado S, a 0% de CPU e sem containers de tarefa.
  Os 11 containers docker são serviços de pé há 6 dias. A rodada 5 saiu com σ de 175 a 300 ms e foi repetida uma
  vez com n=20 (rodada 6).
- 2026-12-10 01:58: o Pi 1.8.0 não tem marcador de pronto. O `PI_STARTUP_BENCHMARK` (`dist/main.js:883-895`) roda
  a init, espera 150 ms, desmonta e sai sem imprimir marcador (`rc 99` no `readyw.py`). O tempo até pronta do Pi fica
  como teto estimado: saída menos 150 ms.
- 2026-12-10 01:58: a tarefa 9 sai por `git revert` (6b30c2cae). Foram 29,3% menos trocas de contexto sob node
  (31,4% e 27,1% nas duas rodadas), abaixo dos 30% de A6, e 3% e 6% menos no binário. Vai para a lista de
  aprovação.
  - O AC7 fica sem atender: o AC5 manda tirar alavanca sem ganho, e o AC7 dependia dela.
  - A prova vermelha do gate (tarefa 11) fica com o teste da tarefa 3 (`test/extensions/status-line/headless.test.ts`).
    Os testes das tarefas 4 e 5 entram como prova vermelha opcional.
- 2026-12-10 01:58: o título do PR muda. Nenhuma alavanca de binário ou de ociosidade ficou, então o título do plano
  ("partida, binário e ociosidade mais leves") enganaria. O PR sai como
  `fix(coding-agent): lighter headless startup and skill discovery`, em inglês como os títulos do `main`.
- 2026-12-10 01:58: aceitação ao fim da tarefa 10. AC1, AC2, AC3, AC4, AC5 e AC8 estão atendidos. AC6 e AC7 não, porque
  as alavancas saíram por AC5. O AC9 não se aplica, já que a tarefa 8 ficou sem edição. O AC10 fica com o gate
  (tarefa 11).
- 2026-12-10 02:20: tarefa 11, o pré-voo da cobertura TS (`/tmp/leveza/ts-cov.sh`) achou os 6 testes de
  `test/extensions/status-line/provider.test.ts` vermelhos ("o status line não gravou o payload"). O contexto falso
  compartilhado do arquivo não tinha `hasUI`, campo obrigatório de `ExtensionContext`
  (`src/core/extensions/types/context.ts:42`). Na base o `session_start` rodava o comando antes de checar `hasUI`; desde
  a tarefa 3 ele retorna sem UI antes do comando, e o contexto falso virou um contexto sem UI. O arquivo testa o caminho
  com UI (o payload do comando só existe para a linha da UI), então o contexto ganha `hasUI: true`, como os contextos
  falsos de `fallback.test.ts`, `assembled-display.test.ts` e `plan-section-fixtures.ts`. Nenhuma asserção mudou. A
  prova vermelha da tarefa 3 rodou só `headless.test.ts`, por isso a falha só apareceu aqui.
- 2026-12-10 02:20: tarefa 11, desvio de executor. O gate roda pelo `git-deliver gate` (agente git-delivery), não
  pelo gate-runner. O `publish` do git-deliver só aceita uma prova verde e limpa do próprio git-deliver para o head
  exato, então gate-runner e git-deliver rodariam o gate duas vezes, cada uma de 15 a 30 min com a máquina carregada.
  - Checagens: `npm run build:offline` (os testes de Chord e Durable leem `dist/`), `npm run check`, `./test.sh`,
    `scripts/ci/local.sh` e a cobertura TS do diff (`/tmp/leveza/ts-cov.sh`: vitest com v8 e diff-cover ≥80 contra
    a base; falha se um dos 4 arquivos alterados faltar no relatório). O `structure (changed)` roda dentro do
    `local.sh`.
  - O `structure.py` rodou na sessão principal: nenhum achado nos caminhos alterados (o maior arquivo tem 704 linhas e
    `test/extensions/claude-skills` está no limite, com 7 arquivos) e 355 achados anteriores fora deles.
  - Cobertura: o AGENTS.md do repositório mede os 80% no diff ("Own files need at least 80% coverage, measured on
    the diff"). O pré-voo no head 553a968d7 deu 93% (73 linhas, 5 sem cobertura em `claude-skills/index.ts`). Por
    arquivo inteiro, em linhas: `command-file.ts` 93,2%, `claude-skills/index.ts` 85,0%, `skill-tool.ts` 82,2% e
    `status-line/index.ts` 74,3%. As linhas que este branch muda no `status-line/index.ts` estão 100% cobertas.
- 2026-12-10 02:40: tarefa 11, gate 1 no head df0e973ef: `build`, `check`, `test` (370,7 s), `ts-coverage` e, dentro do
  `local.sh`, ci-security e instruction-budget passaram; o ci-static falhou só no `residuo` (D-30, D-45), que barra o
  nome do Pi fora das exceções de `scripts/ci/lint/residuo/residuo-allow.txt`. As 18 linhas acusadas são deste
  registro, todas com "Pi" maiúsculo: a referência externa do scorecard (Pi 1.8.0), como nos registros do bench.
  - Correção: uma exceção só para este arquivo, classe `produto-externo` e regex `\bPi\b` (as regex da lista não
    ignoram caixa, `residuo.py:106`). É mais estreita que a do precedente em `docs/research/` (o estudo de lacunas
    contra o Claude Code, liberado com `*`): outra grafia que apareça aqui continua barrada.
  - O gate inteiro roda de novo no head novo, porque a prova do git-deliver vale só para o head exato.
- 2026-12-10 03:13: tarefa 11, gate 2 no head e26fefeee. `build`, `check`, `local-ci` (com o `residuo` verde) e
  `ts-coverage` passaram. O `test` caiu num caso só, por timeout de 60 s:
  `test/examples/extensions/rendering/tool-renderer-examples.test.ts`, "keeps the system prompt unchanged for the
  'built-in tool renderer' example". O teste não é deste branch.
  - Carga: três gates de outras sessões rodavam ao mesmo tempo, com carga 39. A suíte do coding-agent levou 291,8 s,
    contra 137,7 s no gate 1 com o mesmo código (de df0e973ef para e26fefeee só mudaram o registro e a lista do
    `residuo`). O import somado foi de 1.560 para 3.596 s.
  - Diagnóstico (`/tmp/leveza/renderer-ab.sh`): o arquivo isolado, base e head intercalados, 3 pares, carga 9 a 17.
    Esse caso levou 13,8, 1,4 e 1,7 s na base e 10,1, 3,9 e 1,9 s no head; a 1ª rodada de cada lado é fria. Todos
    passaram, então o head não deixa o teste mais lento nem trava. O próprio teste já anota o efeito ("~3 s idle,
    past 30 s on a loaded host", gate de 2026-12-06), e o `docs/MEMORY.md` manda rodar gates de PR em série (entrada
    de 2026-12-01 sobre `./test.sh` de várias worktrees).
  - Decisão: o gate 3 espera a máquina sem outro vitest e com carga abaixo de 12, como manda o `docs/MEMORY.md`. O
    timeout do teste não muda neste branch: aumentar o limite seria afrouxar um teste fora do escopo. Vai para os
    achados (item 12).
- 2026-12-10 03:13: as caixas 11 a 14 do Progresso ficam desmarcadas neste registro, porque marcar uma delas muda o
  head que o gate prova. Como no PR #573, o estado final dessas tarefas fica no corpo do PR e no relatório final.
- 2026-12-10 10:35: revisão de código do PR #577 (skill `pr-review`, duas lentes `code-reviewer` — confiabilidade e
  corretude; testes — e revisão da sessão principal). Resultado: 0 defeitos no código, 6 lacunas de teste (mutações
  que passavam) e 1 lacuna de doc.
  - F1 (`frontmatter-once.test.ts`): asserções explícitas de re-parse dos 4 conteúdos válidos no 2º `resources_discover`
    e caso novo provando o dreno do memo no `session_shutdown`.
  - F2 (`managed-skill-overrides.test.ts`): espião de `readSettingsChain` no `setup()` real (1 leitura da cadeia
    gerenciada em `session_start`) e caso novo cobrindo a recusa por `skillOverrides` no `execute` da tool `skill`.
  - F3 (`frontmatter-once.test.ts`): dois casos com `utimesSync` isolando a invalidação só por mtime (mesmo tamanho) e
    só por tamanho (mesmo mtime).
  - F4 (`headless.test.ts`): transições UI → sem UI (disposer do watcher e 0 timers no `turn_end`) e sem UI → UI na
    mesma instância.
  - F5 (`frontmatter-once.test.ts`): colisão por nome no caminho memorizado de `skillAt` e `directSkillName` batendo
    com a descoberta a frio e sem re-parse.
  - F6 (`frontmatter-once.test.ts`): espião de `node:fs` `readFileSync` afirmando 0 leituras nos 4 caminhos memorizados.
  - D1 (`packages/coding-agent/docs/settings.md`): frase registrando que print (`-p`) e JSON não rodam `statusLine`,
    timer nem watcher, enquanto RPC e ACP continuam rodando.
  - Provas vermelhas M1 a M10: aplicadas uma a uma só em `packages/coding-agent/src`, todas vermelhas na asserção-alvo e
    revertidas (`src/` igual ao HEAD).
  - Item "não provado" da lente de testes descartado: possível vazamento de `statusPendente` entre testes; o vitest roda
    os testes de um arquivo em ordem e o teste 4 espera `false`.
  - Próximo passo: o gate inteiro roda de novo no head novo.
- 2026-12-10 10:53: gate 4 no head 5017d79ab. `build`, `check`, `local-ci` e `ts-coverage` passaram. O `test` caiu
  em 2 casos de `packages/ai/test/auth/oauth/authorization-code/anthropic-oauth.test.ts`, um arquivo que este branch
  não toca (`git diff 2e2649f4e..HEAD -- packages/ai` vazio).
  - Causa: às 10:42 outro processo segurava `127.0.0.1:53692`, a porta fixa do callback OAuth da Anthropic. Um caso
    recebeu `listen EADDRINUSE` ao ocupar a porta ele mesmo; no outro, o código caiu numa porta livre (32861) e o
    teste esperava 53692. Às 10:52 a porta já estava livre; o processo que a segurava não foi identificado.
  - Repro (`/tmp/leveza/oauth-port-repro.sh`): 9/9 com a porta livre; as mesmas 2 falhas, com as mesmas mensagens,
    com outro processo segurando a porta; 9/9 de novo depois de soltá-la.
  - Decisão: o teste não muda neste branch (o ai fica fora do escopo, A2) e vai para os achados (item 13). O gate
    inteiro roda de novo no head novo, com a porta 53692 conferida livre antes do lançamento.
- 2026-12-10 11:21: gate 5 no head 42330abf6, lançado às 10:56 com carga 8,3, que subiu até 17 com sessões de
  outros projetos. `build`, `check`, `local-ci` e `ts-coverage` passaram. O `test` caiu em 1 caso de
  `packages/coding-agent/test/antigravity-acp/runtime/runtime-safety-abort.test.ts`, que passou no gate 4.
  - Fora do diff: `git diff 2e2649f4e..HEAD` vazio em `src/extensions/antigravity-acp` e `test/antigravity-acp`;
    o grafo de imports do teste (esbuild, 545 arquivos, `binding-pool.ts` como controle) não tem nenhum dos 4
    arquivos de `src/` mudados.
  - Causa: corrida de 20 ms no fixture entre a chamada da ponte MCP (HTTP) e o pedido de permissão (stdio); sob
    carga a permissão chega antes e a primeira fatia sai só com ela (achado 14).
  - Repro: 3 laços de CPU dividindo um núcleo com o teste não bastaram (8/8 verdes); a um quarto de núcleo, o
    caminho do `tools/call` ainda coube nos 20 ms. Uma cota de CPU só no cgroup do teste
    (`systemd-run --user --scope -p CPUQuota=`) para os processos dele por dezenas de ms, como numa máquina
    carregada, sem carregar os núcleos das outras sessões: 1/6 vermelho a 25% e 3/6 a 10%, com a mesma mensagem.
  - Decisão: o teste não muda neste branch e vai para os achados (item 14). O gate 6 roda no head deste registro e
    só lança com as cargas de 1 e de 5 minutos abaixo de 12 (a de 5 minutos evita lançar numa pausa curta de um
    período carregado). Para o head medido não andar a cada falha alheia ao diff, uma falha assim no gate 6 fica só
    no corpo do PR, com diagnóstico, e o gate roda de novo no mesmo head.
