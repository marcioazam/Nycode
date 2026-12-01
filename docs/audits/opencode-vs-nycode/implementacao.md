# Implementação dos achados (OpenCode -> nycode)

Registro da implementação dos 23 achados de `backlog.md` na branch `epic/opencode-audit-improvements` (base `origin/main`
`a34c16261` mais a pasta desta auditoria). Pedido do dono (2026-11-30): "Implementar 100% sem pendencias, gaps ou bugs".

Regra, a mesma da implementação irmã (`docs/audits/dsh-vs-nycode/implementacao.md`):

- **Classe A** entra ligada: não muda prompt, schema nem custo do modelo.
- **Classe B** entra desligada atrás de `experimental.*` em `settings.json` (ou `NYCODE_EXP_*`), com 0 token a mais
  enquanto desligada. Ligar por padrão depende do eval do achado; o resultado de cada eval fica na seção "Evals".
- Tudo testado offline (provedor `faux`, repositórios git temporários). Verificação única no fim (`npm run check`,
  `./test.sh`, `scripts/ci/run-static.sh` com cobertura >= 80% no diff).

## Revalidação contra `a34c16261`

O PR #465 (auditoria Claude Code, 35 achados) entrou no main depois da auditoria. Quatro leituras independentes
(2026-11-30) conferiram cada achado contra esse main; decisões resultantes:

| Achado | Estado no `a34c16261` | Decisão |
|---|---|---|
| 01 reparo de input | parcial (só sugestões de nome) | implementar o resto: string JSON no lugar de objeto/array, chaves extras em objeto fechado, raiz serializada, alias de nome Claude -> nycode; aceitar o reparo só quando o resultado valida |
| 02 snapshots e `/redo` | aberto | `/redo` ligado; mudanças feitas por `bash` entram no checkpoint atrás de flag até medir latência. Não copiar o `git add -A` do OC: restaurar a árvore inteira sobrescreveria o trabalho de outra sessão no mesmo cwd |
| 03 Esc retira a última mensagem | aberto | ligado, reaproveitando `navigateTree`; o `git-checkpoint` não pergunta sobre arquivos nesse caso |
| 04 aprovações salvas | parcial (#465 já consome `permissions.allow`) | falta oferecer "permitir sempre" e gravar a regra; recusar regras com `*` (o bug #66000 do OC) |
| 05 regras ordenadas por agente | parcial (regras em camadas feitas) | last-match superado: o main usa `deny > ask > allow`, mais seguro; implementar só a parte por agente (frontmatter `permissions`) |
| 06 compactação com prefixo em cache | parcial (`NYCODE_COMPACT_CACHE_REUSE`) | implementar o pré-cálculo em background atrás de flag |
| 07 `/goal` com juiz no prefixo | aberto | implementar atrás de flag |
| 08 `/goal`: lembrete e estagnação | aberto | lembrete do objetivo no anexo pós-compactação do #465 (ligado, só custa após compactar); estagnação por motivo repetido atrás de flag |
| 09 continuação após limite de saída | parcial (núcleo atrás de env) | teto 2 com erro explícito, instrução nas tool calls truncadas, flag por setting |
| 10 resumo no `maxTurns` | aberto | implementar atrás de flag (o passo nasce no processo filho) |
| 11 dica no erro do edit | aberto | implementar atrás de flag |
| 12 ocultar tools negadas | aberto, desbloqueado pelo #465 | implementar atrás de flag |
| 13 verbosidade baixa OpenAI/Azure | aberto | implementar atrás de flag, só GPT-5+ em `openai` e `azure-openai-responses` |
| 14 busca de sessões | feito atrás de flag | só eval e docs |
| 15 Code Mode para MCP | superado: MCP já entra em Code Mode por padrão e não há catálogo para diffar | falta só o braço de bench "só `tool_search`" da decisão do dono de 2026-11-25 |
| 16 prompt por família | aberto | extensão com prompt GPT próprio atrás de flag |
| 17 `apply_patch` | aberto | extensão atrás de flag, só para GPT-5+ |
| 18 aviso de fork | aberto | implementar atrás de flag |
| 19 prompts MCP | feito pelo #465 | só os testes que faltam (servidor sem a capability, remoção no `list_changed`) |
| 20 identidade do modelo | aberto | extensão atrás de flag, seção dinâmica (não invalida o prefixo estático) |
| 21 trabalho em andamento após compactação | aberto | lista de runs ativos depois da compactação, atrás de flag |
| 22 afinidade de cache pai/filhos | aberto | chave do pai passada ao filho atrás de flag |
| 23 instruções como diff | aberto | o diff não pode substituir a seção (o contrato de replay de `SystemMessage` reconstrói o prompt pelas seções); a seção completa continua no estado e o adaptador envia ao modelo só a nota de diff, atrás de flag |

## Flags novas (classe B)

| Achado | Chave `experimental.*` | Variável |
|---|---|---|
| 02 | `checkpointShellChanges` | `NYCODE_EXP_CHECKPOINT_SHELL` |
| 06 | `compactPrecompute` | `NYCODE_EXP_COMPACT_PRECOMPUTE` |
| 07 | `goalSessionJudge` | `NYCODE_EXP_GOAL_SESSION_JUDGE` |
| 08 | `goalStallOnRepeat` | `NYCODE_EXP_GOAL_STALL` |
| 09 | `outputTokenContinue` | `NYCODE_EXP_OUTPUT_CONTINUE` (o antigo `NYCODE_OUTPUT_TOKEN_CONTINUE` continua valendo) |
| 10 | `subagentMaxTurnsSummary` | `NYCODE_EXP_MAXTURNS_SUMMARY` |
| 11 | `editMissHint` | `NYCODE_EXP_EDIT_MISS_HINT` |
| 12 | `hideDeniedTools` | `NYCODE_EXP_HIDE_DENIED_TOOLS` |
| 13 | `openaiLowVerbosity` | `NYCODE_EXP_OPENAI_LOW_VERBOSITY` |
| 16 | `gptPrompt` | `NYCODE_EXP_GPT_PROMPT` |
| 17 | `applyPatch` | `NYCODE_EXP_APPLY_PATCH` |
| 18 | `forkNotice` | `NYCODE_EXP_FORK_NOTICE` |
| 20 | `modelIdentity` | `NYCODE_EXP_MODEL_IDENTITY` |
| 21 | `compactRunsCheckpoint` | `NYCODE_EXP_COMPACT_RUNS` |
| 22 | `subagentCacheAffinity` | `NYCODE_EXP_SUBAGENT_CACHE_AFFINITY` |
| 23 | `instructionDiff` | `NYCODE_EXP_INSTRUCTION_DIFF` |

## Unidades e ondas

Arquivos de cada lane são exclusivos dentro da onda. `agent-session.ts` e `sdk.ts` só são tocados pela onda 3.
CHANGELOGs, `docs/settings.md`, `schemas/settings.schema.json` e o registro de extensões novas em `extensions/index.ts`
ficam com a sessão principal.

| Onda | Lane | Achados | Arquivos |
|---|---|---|---|
| 0 | principal | flags | `settings-nycode.ts`, `settings-defaults.ts`, `settings-nycode-schema.ts`, `test/experimental-features.test.ts` |
| 1 | A | 01, 09, 10 (pacote `agent`) | `packages/schema`, `packages/agent`, `packages/ai/src/utils/json-parse.ts` |
| 1 | P | 04, 05 (camada de política), 12 (regra) | `core/permissions/**`, `extensions/claude-compat/commands/settings/permissions.ts` |
| 1 | E | 11, 17 | `core/tools/edit-diff.ts`, `core/tools/edit-miss-hint.ts`, `extensions/apply-patch/**` |
| 1 | S | 05 (frontmatter), 10 (pai), 18, 21, 22 (env) | `extensions/subagent/**` |
| 2 | AI | 13, 23 | `packages/ai/src/api/{openai-responses,azure-openai-responses,openai-verbosity}.ts`, `ai/src/types.ts`, adaptadores de system, `core/system-prompt.ts` |
| 2 | G | 06 (módulo), 07, 08 | `core/compaction/{precompute,post-compact,idle}.ts`, `extensions/goal/**`, `extensions/_shared/model/model-complete.ts` |
| 2 | C | 02, 03, 19 | `extensions/git-checkpoint/**`, `modes/interactive/mode-actions/lifecycle.ts`, `core/extensions/types.ts`, testes MCP |
| 2 | X | 15, 16, 20 | `extensions/model-prompt/**`, `extensions/model-identity/**`, `extensions/mcp/config.ts`, `bench/` |
| 3 | W | ligação de 01, 03, 06, 08, 09, 10, 12, 13, 22, 23 | `core/agent-session.ts`, `core/sdk.ts` |

## Evals

Rodados em 2026-12-01 na assinatura (OAuth), sem custo por token. Saídas brutas em `/tmp/oc-impl/` (máquina local).

### `eval:edit` (`packages/evals/evals/edit-format.eval.ts`): achados 11 e 17

Comando: `NYCODE_PROVIDER=<p> NYCODE_MODEL=<m> npm run eval:edit -w packages/evals`, uma execução por caso.

| Modelo | Braço | Acertos | Tokens totais (soma) | Chamadas de tool |
|---|---|---|---|---|
| `anthropic/claude-haiku-5-5` | `edit` (oldText/newText) | 5/5 | 60.021 | 16 |
| `anthropic/claude-haiku-5-5` | `apply_patch` | 5/5 | 65.564 | 15 |
| `openai-codex/gpt-5.6-luna` | `edit` (oldText/newText) | 5/5 | 33.526 | 16 |
| `openai-codex/gpt-5.6-luna` | `apply_patch` | 5/5 | 37.030 | 14 |

Os 5 casos são os 3 de um arquivo e os 2 de vários arquivos (rodada 2 no Haiku, rodada 3 no GPT).

- **17 (`apply_patch`)**: mesmo acerto do `edit` nos dois modelos e 9-10% a mais de tokens; menos chamadas só nos casos de
  vários arquivos. Sem ganho medido: `experimental.applyPatch` fica desligada.
- **11 (dica no erro do `edit`)**: não exercitado. Nos dois modelos o modelo leu o arquivo antes e nenhum `edit` falhou
  (0 erros de tool, 0 leituras após erro, com a dica ligada ou não). Uma variante só com `edit` não serve: o `edit`
  recusa arquivo não lido. `experimental.editMissHint` fica desligada até haver um caso que provoque o erro.
- **Defeitos achados pelo eval e corrigidos**: o caso de renomear em três arquivos não dizia quais arquivos (o braço
  não tem busca); e o `edit_lines` do protótipo hashline-lite perdia uma edição quando o modelo mandava duas para o
  mesmo arquivo em paralelo (agora passa pela `withFileMutationQueue`, com teste de regressão).

### Bench s9 (comportamento): pacote das 16 flags B

`nycode` contra `nycode-opencode-b` (as 16 `NYCODE_EXP_*` ligadas, `bench/arms.toml`), suíte s9, k=1,
`claude-sonnet-5-5`, cabeça `49bf54258`, US$ 0,50 no total. Rodadas em
`~/.local/state/bench/runs/opencode-b-49bf54258/`.

| Braço | Acertos | Custo (US$) | Turnos | Erros de tool | Parede (mediana) |
|---|---|---|---|---|---|
| `nycode` | 5/6 | 0,274 | 26 | 1 | 14,8 s |
| `nycode-opencode-b` | 5/6 | 0,222 | 25 | 0 | 17,3 s |

A tarefa que falhou é a mesma nos dois braços (`beh-short-contract`). Pareado por tarefa: custo 0,81x (cache hit
+13 pp), parede 1,12x (tempo de modelo), 1ª requisição +1% (6,1 mil tokens). Com k=1 e 6 tarefas é um teste de
fumaça: o pacote não quebrou tarefa nem aumentou custo. As tarefas s9 não usam subagente, não compactam e não rodam
GPT, então não medem os achados 06, 07, 08, 10, 13, 16, 17, 18, 21 e 22.

### Decisão de padrão

Nenhuma flag B muda para ligada nesta entrega: nenhum eval mostrou ganho por flag com poder estatístico. Cada uma
pede ablação própria (braço com só aquela flag, tier `hard` ou `behavior` com k=3), na fila do bench e dentro do teto
de custo da noite. A 13 (`openaiLowVerbosity`) não pode ser medida na assinatura: ela não vale para o login ChatGPT
(`openai-codex`) e só se aplica com chave de API OpenAI ou Azure.

## Contratos de teste alterados

- `packages/ai/test/validation-probes.test.ts` (sondas de revisão do `validateToolArguments`): quatro saídas mudaram
  porque o achado 01 pede o reparo. Antes, chave desconhecida em objeto fechado (`additionalProperties: false`) era
  rejeitada e uma string JSON no lugar de array virava array de um item; agora a chave cai e a string vira o array,
  só quando o resultado valida. O caso `filter bad leaf` passa pelo mesmo motivo: sem a chave `x`, o `eq: 1` converte
  para `"1"` como já convertia em `filter valid`. Os casos que ainda não validam depois do reparo seguem rejeitados
  (`filter deep bad`). Risco registrado no achado 01: uma chave inventada pelo modelo some sem aviso.
- Testes que usavam modelos retirados do models.dev em 2026-12-01 passaram para o sucessor da mesma família, sem
  mudar asserções; o modelo padrão do provedor `opencode` passou de `kimi-k2.7-code` (retirado) para `kimi-k3`.

## Checkpoint

- [x] Revalidação contra `a34c16261`.
- [x] Onda 0 (flags): `c095a91e2`.
- [x] Ondas 1-3: `d0937caec`, `b304fb5be`, `b05bb703c` (camadas de permissão de agente encadeadas no 05 e ligação
  de 01 e 09 no `Agent` feitas pela sessão principal).
- [x] Deriva do catálogo: o models.dev retirou 23 modelos em 2026-12-01 (entre eles `anthropic/claude-sonnet-4-5`);
  os testes que dependiam deles passaram para os sucessores (`c5ebbd047`).
- [x] Evals.
- [ ] Gate final, revisão, docs e CHANGELOGs.
- [ ] PR aberto (sem merge), `bench-pr`, CI.
