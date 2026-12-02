# Rejeitados (classe C) e duplicados

Cada candidato classe C da Fase 2 com o motivo, e cada candidato que duplica achado de auditoria irmã (`codex-vs-nycode`,
`zcode-vs-nycode` na `origin/main`). As auditorias `opencode-vs-nycode` e `ohmypi-vs-nycode` não existem na `origin/main`
(verificado com `git ls-tree -d origin/main docs/audits/` em 2026-11-30), então não houve cruzamento com elas.

## Pior que o nycode ou já coberto pelo nycode

| Id | Candidato | Motivo | Evidência |
|---|---|---|---|
| KA6 | Caixa `remind` no loop | o nycode injeta lembretes por extensão no evento `context`; um terceiro canal no loop não muda o resultado | [01](comparacoes/01-loop-e-sessao.md) |
| KA12 | Blob store `blobref:` para mídia | ganho só em tamanho do arquivo de sessão; quebra o JSONL legível | [02](comparacoes/02-modelo-de-mensagens.md) |
| KA13 | Teto de tokens para áudio e vídeo | o nycode não envia áudio nem vídeo | [02](comparacoes/02-modelo-de-mensagens.md) |
| KA21 | Aviso de cache frio antes de enviar | o `CacheWarmer` e o prefixo de 1 h resolvem sem interromper o usuário | [14](comparacoes/14-cache-de-prompt.md) |
| KA25 | Prompt de sistema maior no estilo Kimi | template do Kimi ≥1.563 tokens contra 415 do nycode, sem ganho medido; mesma linha do codex C-01 | [15](comparacoes/15-prompts-de-sistema.md) |
| KA26 | Lembrete de virada de data | caso raro, custo de manutenção sem ganho medido | [15](comparacoes/15-prompts-de-sistema.md) |
| KA31 | Goal sem contar tempo offline | o nycode reinicia contadores como o Claude Code por compatibilidade deliberada (`packages/coding-agent/src/extensions/goal/index.ts:704`) | [24](comparacoes/24-retomada-de-sessao.md) |
| KB2 | Edit de uma substituição com `replace_all` | o lote de edições do nycode economiza voltas | [03](comparacoes/03-edit.md) |
| KB3 | Remover a correspondência aproximada do edit | o Kimi não tem; no nycode reduz falhas | [03](comparacoes/03-edit.md) |
| KB6 | `ReadMediaFile` com recorte e vídeo | schema caro e útil só com visão forte; o `read` já lê imagem | [04](comparacoes/04-read-write.md) |
| KB7 | `append` no `write` | coberto por `bash` e `edit`; somaria tokens ao schema de toda sessão | [04](comparacoes/04-read-write.md) |
| KB10 | Download verificado de `rg`/`fd` | já implementado (`PINNED_TOOL_SHA256`, `packages/coding-agent/src/utils/tools-manager.ts:45`) | [05](comparacoes/05-grep-glob.md) |
| KB13 | Estado `lost` para tarefas após crash | o `run` é por sessão viva; persistir exige journal próprio para caso raro | [06](comparacoes/06-shell.md) |
| KB15 | `cwd` por chamada no bash | `cd dir && cmd` resolve sem tokens extras | [06](comparacoes/06-shell.md) |
| KB16 | Provedor gerenciado de fetch | específico da conta Moonshot | [07](comparacoes/07-web.md) |
| KB17 | Fetch local sem guarda SSRF | pior que o nycode (DNS pinning, bloqueio de privado) | [07](comparacoes/07-web.md) |
| KB20 | Goal operado por tools do modelo | auto-avaliação já rejeitada no codex C-10; ~1.050 tokens fixos | [08](comparacoes/08-todo-e-goal.md) |
| KB21 | Fila persistida de goals | UX sem ganho de custo ou acerto | [08](comparacoes/08-todo-e-goal.md) |
| KC2 | Revisões versionadas do plano | o arquivo do plano e o git já guardam histórico | [10](comparacoes/10-plan-mode.md) |
| KC6 | Modo Tower | experimental no próprio Kimi, 13 tools e lembrete de 1.273 tokens; lanes + `git-delivery` já cobrem | [09](comparacoes/09-subagentes-e-swarm.md) |
| KC7 | Pool de modelos exposto ao modelo | o roteador determinístico do nycode é mais barato e previsível | [09](comparacoes/09-subagentes-e-swarm.md) |
| KC16 | Barreira de compactação no undo | a árvore do nycode resume ramos; a barreira tira flexibilidade | [12](comparacoes/12-checkpoints-e-time-travel.md) |
| KC17 | Fork durante turno ativo | baixo uso, custo médio | [12](comparacoes/12-checkpoints-e-time-travel.md) |
| KC19 | Tool `Skill` geral | custo fixo de schema sem ganho sobre `read` | [19](comparacoes/19-skills-e-commands.md) |
| KC24 | Hook de lote de tools | `PreToolUse` por chamada cobre os casos reais | [20](comparacoes/20-hooks-e-extensoes.md) |
| KC25 | `NotifyUser`, `cron`, previsão de prompt, lembrete de data | experimentais ou de nicho no Kimi, com custo fixo de tokens | [20](comparacoes/20-hooks-e-extensoes.md) |
| KC26 | Timeout de hook fail-open | pior: um hook de segurança travado liberaria a ação | [20](comparacoes/20-hooks-e-extensoes.md) |
| KD3 | Upload de mídia `ms://` | exclusivo da plataforma Moonshot | [16](comparacoes/16-adaptacoes-modelos-kimi.md) |
| KD4 | Thinking booleano vs lista de esforços | o nycode já mapeia esforços pelo models.dev | [16](comparacoes/16-adaptacoes-modelos-kimi.md) |
| KD13 | SSE legado no MCP | transporte depreciado; recusa deliberada (`packages/mcp/src/config.ts:126`) | [18](comparacoes/18-mcp.md) |
| KD14 | Servidor ACP | alcance de produto, não custo nem acerto; decisão de produto do dono | [21](comparacoes/21-acp-e-ide.md) |
| KD18 | Servidor KAP no núcleo | o `apps/p2` é o lugar do servidor; aumentaria superfície do núcleo | [22](comparacoes/22-wire-kap-sdk.md) |
| KD19 | Execução remota na CLI | `packages/env` existe; plugar na CLI é decisão de produto | [22](comparacoes/22-wire-kap-sdk.md) |
| KD20 | Remote Control por relay | serviço da nuvem Kimi | [22](comparacoes/22-wire-kap-sdk.md) |
| KD24 | Transcrição dobrável, chips, exportação Markdown, sonda de latência, pesquisa | UX de produto fora do foco de custo e acerto | [23](comparacoes/23-desktop-vs-tui.md) |
| KD27 | Analytics remoto de produto | contra a postura de privacidade e o corte de tráfego externo | [25](comparacoes/25-telemetria.md) |
| KD30 | Renovação proativa de OAuth MCP | sob demanda com lock já funciona | [26](comparacoes/26-config-e-login.md) |
| KD31 | Escrita de config preservando formato | JSON não tem comentários | [26](comparacoes/26-config-e-login.md) |
| KD32 | Auto-update com rollout gradual | infraestrutura de distribuição, fora do foco | [26](comparacoes/26-config-e-login.md) |

## Duplicados de auditorias irmãs (não viram achado novo)

| Id | Candidato | Achado irmão que já cobre | Observação |
|---|---|---|---|
| KA4 | Escalonador por acesso a caminho | codex achado 09 (execução híbrida com RwLock) | o `ToolScheduler` do Kimi (`packages/agent-core-v2/src/agent/toolExecutor/toolScheduler.ts:20`) é referência de implementação |
| KA18 | Reuso de cache e corte progressivo na compactação por padrão | zcode achado 22 | código no nycode atrás de flag; o Kimi usa por padrão, evidência a favor de ligar |
| KA30 | Lock entre processos e leitura reversa na retomada | codex achados 04 e 37 | |
| KB11 | Parser AST de bash no guard | codex achado 11, zcode achado 12 | `packages/tree-sitter-bash` do Kimi (MIT, TS puro, suíte diferencial) é alternativa de implementação |
| KC8 | Subagente no mesmo processo | codex achado 15 | |
| KC9 | Fan-out por template com 128 itens | codex C-11 (rejeitado) | mesmo motivo |
| KC20 | Watcher de skills | zcode achado 10 | |
| KC21 | `PATH` sem `cwd` | zcode achado 16 | |
| KD9 | Taxonomia tipada de erros | codex achado 22, zcode achado 03 | |
| KD25 | OSC 7501 com filhos e passthrough tmux | codex achado 27 | |
| KD28 | Log rotativo com redação | codex achado 02, zcode achado 18 | |
| KD33 | `doctor` de config | codex achado 35 | |

## Correções da Fase 1 encontradas na Fase 2

As notas de leitura da Fase 1 foram escritas sobre a `origin/main` anterior ao #460. Conferidas na worktree integrada:

| Nota da Fase 1 | Situação atual no nycode |
|---|---|
| "sem repeat breaker" (`inventario/agent-core-v2-04.md`, `-16.md`) | há aviso de repetição a partir de 3 chamadas idênticas (`packages/agent/src/agent-loop.ts:311-336`); falta só a parada |
| "pool fixo sem backoff em 429" (`agent-core-v2-08.md`, `-22.md`, `-23.md`) | controlador AIMD com redução em 429 e `ProviderStopError` (`packages/coding-agent/src/extensions/subagent/core/concurrency.ts:1-8`) |
| "download de `fd`/`rg` sem SHA-256" (`agent-core-v2-09.md`, `app-kimi-code-06.md`) | `PINNED_TOOL_SHA256` e `verifyArchiveSha256` (`packages/coding-agent/src/utils/tools-manager.ts:45`, `:70`) |
| "sem guarda contra bomba de pixels" (`agent-core-v2-14.md`) | `MAX_DECODED_IMAGE_PIXELS` (`packages/coding-agent/src/utils/image-process.ts:28`, `:96`) |
| "toolResult órfão mantido" | `transformMessages` descarta órfãos e duplicados (`packages/ai/src/api/transform-messages.ts:179-180`) |
| "goal sem orçamento" (`agent-core-v2-07.md`, `-21.md`) | `--budget-tokens` e `--max-minutes` (`packages/coding-agent/src/extensions/goal/session.ts:20-50`) |

## Itens de achado rejeitados na implementação (2026-12-02)

Decididos ao revalidar o backlog contra a `main` `fc8d22a68` ([implementacao.md](implementacao.md)).

| Item | Motivo | Evidência |
|---|---|---|
| 17 item 1 (parada por repetição) | laço real = 0,06% do custo medido nas sessões reais; abaixo do critério | `docs/ADR.md`, ADR-0018 |
| 14 item 4 (modelo por variável de ambiente) | `--model` cobre CI; o próprio achado manda descartar nesse caso | `packages/coding-agent/src/cli/args.ts` |
| 04 item 3, parte `team` | o nycode não tem modo `team`; a parte plano × goal já está na `main` | `packages/coding-agent/src/extensions/plan-mode/index.ts:296-298` |
| PR #474 (achado 01) | fechada sem merge: o #465 implementou o achado de forma mais completa | `packages/coding-agent/src/core/tools/edit.ts:264`, `read.ts:173` |
| 06, 07 item 1, 13 item 3, 16 itens 2-3, 17 item 2, 18, 20 itens 2-3, 21, 22, 23 item 2, 25, 26, 27 | incidência abaixo do critério nas sessões reais, ou risco (22), ou fora de custo e acerto (27) | [medicao.md](medicao.md) |
| 19 (PR #501), 23 item 1 (PR #502) | rodadas pagas sem ganho: 19 mais caro com acerto igual na `s10`; 23 com economia de tokens dentro do ruído na `s8`. Gatilho do 19: uma suíte em que a compactação perca um fato que a tarefa exige | [medicao.md](medicao.md), "Resultado das rodadas" |
