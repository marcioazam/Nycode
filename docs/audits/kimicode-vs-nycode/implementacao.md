# Implementação da auditoria Kimi Code: revalidação e execução

Registro da execução do backlog ([backlog.md](backlog.md)) sobre a `origin/main` `fc8d22a68` (2026-12-02). Antes de
escrever código, cada um dos 27 achados foi conferido de novo contra a `main` atual, porque os PRs #460, #465, #475,
\#476, #477, #480, #484 e #499 mudaram parte do que a auditoria descrevia. Plano aprovado:
`~/.nycode/agent/plans/2026-12-02-01a2365f.md`.

## Regras de execução

- Classe A: três PRs (A1 robustez, A2 permissões e isolamento, A3 medição e contratos), sem merge sem o dono, com
  `bench-pr` em cada uma.
- Classe B: medir a incidência antes de escrever código (`medicao.md`, tarefa 18). Um achado B segue quando o
  que ele ataca soma pelo menos 0,5% do custo medido ou aparece em pelo menos 2% das execuções relevantes (mesma régua da
  ADR-0018). O achado aprovado vai em PR própria, com chave `experimental.*` desligada e payload idêntico ao da `main`. A
  chave só vira padrão depois de rodada `s10` com o "aprovo" do dono.
- Sessão: sem tipo de entrada novo e sem subir `CURRENT_SESSION_VERSION`. O que precisar persistir usa entrada `custom`.
- RPC: idempotência por campo novo `promptId`, nunca por `id`, que só correlaciona resposta
  (`packages/coding-agent/src/modes/rpc/rpc-types.ts:159`, `:167`).
- Nenhum arquivo novo em `packages/coding-agent/src/core/permissions/`, que já tem 7 arquivos de código.

## Revalidação dos 27 achados

Legenda de estado: **feito** (nada a implementar), **parcial** (parte já está na `main`), **aplicável** (nada feito),
**rejeitado** (motivo em [rejeitados.md](rejeitados.md)), **adiado** (gatilho na seção seguinte).

| Achado | Estado na `main` | Evidência | O que resta | Destino |
|---|---|---|---|---|
| 01 codificação | feito, falta a nota | `edit` recusa não UTF-8 (`core/tools/edit.ts:264`); `read` decodifica UTF-16 (`core/tools/read.ts:173`), pelo #465 | marca `[decoded from UTF-16]` no `read` | tarefa 3 (A1) |
| 02 journal | parcial | `flush()` faz fsync (`core/session-manager.ts:1591-1610`) antes de cada tool de topo (`core/agent-session.ts:1010`) e de cada requisição (`:1337`, `:1367`); versão futura recusada (`session-manager.ts:553-556`) | fsync das entradas gravadas depois da última requisição do run (resposta final, `agent_end`) | tarefa 2 (A1) |
| 03 permissões | parcial | allow/ask/deny e "permitir sempre" gravado (#465, #480); `core/permissions/gate.ts` sem memória de sessão; `core/trust-manager.ts:40-57` lista mcp.json, hooks e skills só no digest | "permitir nesta sessão"; divulgação do que o trust ativa | tarefa 7 (A2) |
| 04 subagentes | parcial | mutex plano × goal feito (`extensions/plan-mode/index.ts:296-298`, ZCode 15); o nycode não tem modo `team`; `core/worktree/manager.ts` cria a worktree do `HEAD`, sem o WIP do pai; nenhum veto de escrita fora da worktree | itens 1 (WIP do pai) e 2 (veto de fuga) | tarefa 8 (A2) |
| 05 checkpoint | aplicável | snapshot só antes do run (`extensions/git-checkpoint/index.ts:54-61`) | snapshot de fim de turno | tarefa 9 (A2) |
| 06 cache Kimi | aplicável | `packages/ai/catalog/families/kimi.ts` sem chave de cache; mudança de catálogo, não cabe atrás de chave | medir com conta `kimi-coding` autenticada | tarefa 18; sem conta, adiado |
| 07 provedores | aplicável | todo 413 é estouro de contexto (`packages/ai/src/utils/overflow.ts:12`); retomada sem fluxo de modelo aposentado; SOCKS recusado | item 2 (A); item 1 vai junto do 18 (B); item 3 só se o undici 8.13.1 tiver agente SOCKS nativo | tarefa 5 (A1); item 1 na tarefa 18 |
| 08 RPC | aplicável | `id` só correlaciona (`modes/rpc/rpc-types.ts:159-170`) | `promptId`, `wait` com teto de 60 s, golden | tarefa 16 (A3) |
| 09 invariantes | aplicável | sem guarda de prefixo na suíte | fixtures de protocolo e guarda de prefixo | tarefa 15 (A3) |
| 10 TUI | item 1 feito (#476) | `packages/tui` corta linha larga | item 2 (colagem sem bracketed paste) em `packages/tui/src/components/editor.ts`, que o épico está movendo | adiado |
| 11 medição | parcial | relatório de economia (#484), `core/cache-stats.ts` (#465) | componente da quebra, timing por passo, estimativa CJK | tarefa 12 (A3) |
| 12 teto | parcial | teto de config (F-08 da economia de contexto) | item 1 teto observado (A); item 2 compactar na troca de modelo | item 1 na tarefa 4 (A1); item 2 adiado |
| 13 busca | item 1 feito (#475) | timeout parcial e `EAGAIN` em `core/tools/grep.ts:145` e `find.ts` | item 2 teto central de 50 mil caracteres (só `core/btw/session.ts:30` corta resultado); item 3 retry de 400 estrutural | item 2 na tarefa 3 (A1); item 3 na tarefa 18 |
| 14 ergonomia | aplicável, item 4 rejeitado | `/skill:` só no início (`core/agent-session.ts:3264-3265`); `agents.ts` sem `override`; goal em `-p` só espera (`extensions/goal/index.ts:652-657`) | itens 1, 2 e 3; item 4 coberto por `--model` | tarefa 14 (A3) |
| 15 pacotes | parcial | git já tem stage e rollback (`ensureGitRef`); `installNpm` (`core/package-manager.ts:1273`) sem integridade nem rollback | npm: stage, integridade, rollback | tarefa 10 (A2) |
| 16 MCP | parcial | `ping()` existe (`packages/mcp/src/client.ts:463`) e o runtime não o usa antes de declarar queda | item 1 (A); itens 2 e 3 (B) | tarefa 13 (A3); itens 2-3 na tarefa 18 |
| 17 laço | item 1 rejeitado | ADR-0018: laço real = 0,06% do custo; aviso de repetição continua (`packages/agent/src/agent-loop.ts`) | itens 2-4 em `agent-loop.ts`, que o épico está dividindo | B, adiado |
| 18 mídia | parcial | `experimental.imageOffloadOnOverflow` (`core/settings-nycode.ts:26`, `core/agent-session.ts:4350-4351`) | estender a chave ao 413 por bytes (achado 07 item 1) | tarefa 18 (B) |
| 19 compactação | aplicável | sem ponteiro de recuperação | ponteiro e orçamento de mensagens do usuário | tarefa 18 (B) |
| 20 AGENTS.md | item 1 feito (#465) | `extensions/context-imports/index.ts:643-688` só dispara em tools de arquivo (`core/permissions/rules/tool-target.ts`); nenhum watcher de contexto | item 2 (`cd` no bash), item 3 (recarga) | tarefa 18 (B) |
| 21 tools de leitura | modo lista feito | `grep` `outputMode` (`core/tools/grep.ts:33`, `:45`); `read` só tem `offset`/`limit` (`core/tools/read.ts:37-38`) | cauda e coluna no `read` | tarefa 18 (B) |
| 22 bash git/gh | aplicável | `READONLY` sem git/gh (`core/permissions/guard/modes/classify.ts:16-21`); o lexer próprio basta, sem parser AST | medir taxa de pergunta; `git status/log/diff` executa programas da config do repositório (`core.fsmonitor`, `diff.external`, textconv) | tarefa 18 (B, com security-reviewer) |
| 23 textos curtos | aplicável | sem dica no `todo` | dica e negação | tarefa 18 (B) |
| 24 plano | aplicável | plano sem opções | até três abordagens | tarefa 18 (B) |
| 25 /btw | cache feito | `/btw` sem tools (`core/btw/session.ts:1-3`) e sem streaming | tools só leitura e streaming | tarefa 18 (B) |
| 26 desanexar | parcial | `run_in_background` e `backgroundOnTimeout` no `bash` (`core/tools/bash.ts:9-12`); nenhum atalho em `core/keybindings.ts` | atalho para desanexar o que já roda | tarefa 18 (B) |
| 27 importar CC | aplicável | sem importador | `nycode import-sessions` | tarefa 18 (B) |

Caminhos sem prefixo de pacote são relativos a `packages/coding-agent/src/`.

A coluna Destino é a de antes da medição. O destino final dos itens da tarefa 18 está em [medicao.md](medicao.md):
seguiram 19 e 23 item 1 (PRs #501 e #502, fechadas sem merge depois das rodadas da tarefa 20); ficam adiados 12 item 2, 17 itens 3-4 e 24 (tabela abaixo); os demais,
06 incluído (nenhuma mensagem Kimi nas sessões), são rejeitados ([rejeitados.md](rejeitados.md)).

## Decisões da execução

- 13 item 3 sai da tarefa 3 e vai para a medição (tarefa 18). `transformMessages` já descarta `toolResult` órfão e
  duplicado em toda requisição (`packages/ai/src/api/transform-messages.ts:175-180`) e não tem modo estrito: repetir com
  a mesma transformação manda o mesmo payload e recebe o mesmo 400. Um modo estrito novo só se justifica se as sessões
  reais tiverem 400 estrutural.
- 15: a integridade do tarball fica com o npm, que confere o `integrity` do lockfile e do registro em toda
  instalação; a PR A2 acrescenta só o backup, o rollback e a checagem do resultado instalado.
- 02, medição de AC2: o fsync de uma sessão de 2 MB em ext4 (`~/.local/share/nycode-audits/kimicode-vs-nycode/fsync-bench.mjs`, 2 × 20 execuções) levou em
  média 5,8 e 6,2 ms (máximo 9,4 ms). Ele roda uma vez por run (`agent_end`), não por turno: num run de um só turno
  passa da meta de 5 ms em cerca de 1 ms; com dois turnos ou mais fica abaixo. Mantido, porque a alternativa é perder
  a resposta final num crash.
- 11, payload igual (AC15): o timing só toca o stream de saída (`packages/ai/src/api/lazy.ts`) e grava
  `usage.firstTokenMs`/`usage.streamMs` na mensagem do assistente. Nenhum conversor de `packages/ai/src/api` ou
  `providers` lê o `usage` de mensagens do contexto (as ocorrências de `rg "(msg|message|m)\.usage"` leem o `usage` da resposta do stream, como
  `anthropic-messages.ts:1174-1178`), então o payload não
  muda; não há teste byte a byte separado.
- 13 item 2 vale só para tools que não são embutidas: as embutidas já truncam em 50 KB, e o `read` com `allow_large`
  passa disso de propósito. O arquivo completo vai para `writeOutputFile`, o mesmo destino do `_shakeLargeToolResults`.

- 07 item 3: o undici 8.13.1 já exporta `Socks5ProxyAgent` (`node_modules/undici/index.js:11`, `:41`), então SOCKS5
  entra sem dependência nova. SOCKS4 e PAC continuam recusados.
- 07 item 2: a sessão com modelo aposentado abria com outro modelo em silêncio (`Could not restore ... Using <padrão>`).
  Agora abre sem modelo e avisa; o envio cai no erro existente de "nenhum modelo", e `-p` sai com 1.
- 03: a aprovação de sessão só aparece onde o "permitir sempre" já aparece. Hosts sem `AgentSession` (`nycode mcp
  serve`, checagem por arquivo do `apply_patch`, `send_message` entre sessões) mantêm o prompt de três opções.

- 12 item 1: o teto observado vale para a decisão de compactar (`_exceedsCompactionThreshold`, `_checkCompaction`).
  Precompute, dobra em camadas, microcompact e `getContextUsage` seguem com a janela declarada. O valor gravado é a
  estimativa local da requisição recusada, que é conservadora (code review da A1, achado 6).

- 11 item 3 (estimativa CJK): vale para a estimativa do `packages/ai` (`clampMaxTokensToContext`, cadeias de fallback,
  compactação do durable). A compactação do coding-agent mantém o estimador calibrado próprio
  (`core/compaction/compaction.ts`): trocá-lo muda quando sessões não ASCII compactam, e isso pediria medição própria
  (code review da A3, achado 2). Só conta como token inteiro o caractere a partir de U+0800, para não inflar texto
  acentuado em pt-BR.

- 07 item 2, revisão de TUI: o rodapé embutido mostra `no-model`, mas a UI padrão usa a linha de status da extensão
  `footer`, que mostra `?` sem modelo (`resources/statusline/calm-statusline.mjs:246`). A linha de status não muda
  nesta PR: mudança visual só a pedido do dono. O aviso `is no longer available; choose one with /model` aparece na
  abertura e cobre o caso.
- 13 item 2, revisão de TUI: a nota `[... N characters omitted; full output saved to <path>]` fica entre as duas
  pontas; o card recolhido pode não mostrá-la. O modelo recebe o texto inteiro; só a visão recolhida é afetada.
- 03, revisão de TUI: a borda do prompt de trust sai colorida com `NO_COLOR=1`, porque o prompt aparece antes do tema
  carregar. O problema é anterior a esta PR e fica fora dela.

## Cobertura das linhas novas

O `run-static.sh` só mede cobertura de Python. As linhas TypeScript novas foram medidas com v8
(`~/.local/share/nycode-audits/kimicode-vs-nycode/ts-diffcov.mjs` e `kimi-cov-all.sh`: comandos acrescentados por
arquivo, contra `origin/main`). A primeira medição deixou arquivos abaixo de 80% nas três PRs; os testes novos
(`ce53d1272` e `c072bc93e` na A1, `14e1f0353` na A2, `6957d90f2` na A3) levaram cada arquivo a pelo menos 80%. Fica
descoberta só a guarda sem modelo de `_precomputeSummary` (`agent-session.ts`, A1), alcançável apenas por corrida;
o arquivo está em 91%.

A medição achou um defeito no Bedrock, já presente na `main` para esquemas de proxy recusados: o erro de proxy era
lançado fora do `try` do stream, que rejeitava sem tratamento e nunca terminava. Corrigido com teste antes da
correção (`c072bc93e`, vermelho por timeout e rejeição não tratada, verde depois).

## Testes existentes com contrato alterado (PR A1)

O `doces-ou-travessuras` (`--base origin/main`) apontou 3 TRAVESSURA e 2 REVIEW; todos são mudança de contrato pedida
pelo achado 07, nenhum afrouxa a checagem:

| Teste | Contrato antigo | Contrato novo | Evidência |
|---|---|---|---|
| `packages/ai/test/node-http-proxy.test.ts` ("rejects SOCKS and PAC") | todo SOCKS recusado | SOCKS5 aceito; SOCKS4 e PAC recusados com a mensagem nova; `NO_PROXY` vale para SOCKS5 | achado 07 item 3; `Socks5ProxyAgent` no undici 8.13.1 |
| `packages/coding-agent/test/shell-pid-proxy-sandbox.test.ts:92` | redação de credencial testada com `socks5://` | mesma redação testada com `socks4://`, que segue recusado; caso novo para SOCKS5 aceito | idem |
| `packages/coding-agent/test/model-fallback-diagnostic.test.ts:52`, `:104-105` | modelo ausente cai para outro modelo com aviso "Could not restore model" | sessão fica sem modelo e avisa "is no longer available; choose one with /model" | achado 07 item 2 |
| `packages/coding-agent/test/read-pdf-and-binary.test.ts` | saída UTF-16 sem nota | saída UTF-16 com `[decoded from UTF-16]` | achado 01 |

Nas PRs B: `doces-ou-travessuras` deu DOCE na `feat/kimi-b-k19`. Na `feat/kimi-b-k23` apontou
`extensions/todo/index.ts:562` (`case "list": return handleList()`): falso positivo, é o `switch` de ações que já
existia, movido para `runAction` sem mudança.

Na `feat/kimi-a3-contratos`: `core/cache-stats.ts:122-123` (`return { component: "tools" }`) é falso positivo, o nome
do componente que mudou é o resultado da função. `src/modes/rpc/` passa a ter 9 arquivos de código: a pasta é código
upstream, fora dos prefixos que o limite de 7 por pasta cobre (`AGENTS.md`, `scripts/ci/lint/structure_changed.py`).

## Adiados e gatilhos

| Item | Gatilho para voltar |
|---|---|
| 10 item 2 | merge do épico `epic/codebase-review-2026-12-01` (move `packages/tui/src/components/editor.ts`) |
| 17 itens 3-4 | merge do épico (divide `packages/agent/src/agent-loop.ts`); o item 2 foi rejeitado na medição |
| 12 item 2 | decisão do dono sobre a PR #500 (aviso de troca de modelo no mesmo trecho) |
| 24 | uma forma de medir em uso interativo (o bench aprova o plano sozinho) |

## Progresso

- [x] 1. Registro de revalidação dos 27 achados
- [x] 2. K02: fsync no fim de cada run, em `agent_end` (`cc672e7e2`; desvio de "por turno" nas decisões)
- [x] 3. K13 item 2 e nota UTF-16 do read (`35c17efdb`, `feecfca3f`; item 3 foi para a tarefa 18)
- [x] 4. K12: teto de contexto observado (`1978073d4`)
- [x] 5. K07: modelo aposentado e SOCKS5 (`5ee199e30`, `b1e6eccbc`)
- [x] 6. Gate, revisão e PR A1: [#503](https://github.com/marcioazam/nycode/pull/503) (`3f8e56e98`), aberta sem
  merge. O `./test.sh` falhava num teste do durable que já oscilava na `main` (prazo real de 300 ms; `docs/MEMORY.md`),
  corrigido no próprio teste (`3f8e56e98`)
- [x] 7. K03: aprovação por sessão e divulgação no trust (`7eb313079`, branch `feat/kimi-a2-permissoes`)
- [x] 8. K04: subagente com WIP do pai e veto de fuga (`f9e3fee50`, branch A2)
- [x] 9. K05: checkpoint de fim de turno (`bd592698f`, branch A2)
- [x] 10. K15: rollback na instalação npm (`a5d9abd0a`, branch A2; integridade do tarball já é do npm)
- [x] 11. Gate, revisão e PR A2: [#504](https://github.com/marcioazam/nycode/pull/504) (`14e1f0353`), aberta sem merge
- [x] 12. K11: causa da quebra de cache, timing e CJK (`be2f66114`, branch A3)
- [x] 13. K16 item 1: ping antes de declarar queda (`a5ebe3751`, branch A3)
- [x] 14. K14: skill em qualquer posição, aviso de override, saída do goal (`1e56eb9d5`, `7fe99c5be`, `b4c55bf89`,
  `b243e11db`, branch A3)
- [x] 15. K09: fixtures de protocolo e guarda de prefixo (`e0b61aec4`, `f9d2d64d1`, branch A3; 39 quebras
  intencionais marcadas com `allowPrefixBreak`, nenhuma quebra real achada)
- [x] 16. K08: RPC com promptId, wait e golden (`baa36b18a`, branch A3, ADR-0030)
- [x] 17. Gate, revisão e PR A3: [#505](https://github.com/marcioazam/nycode/pull/505) (`6957d90f2`), aberta sem merge
- [x] 18. Medir incidência dos achados B ([medicao.md](medicao.md): seguem 19 e 23 item 1; 24 adiado)
- [x] 19. PR própria para cada B aprovado: [#501](https://github.com/marcioazam/nycode/pull/501) (achado 19,
  `c5e36a7a2`) e [#502](https://github.com/marcioazam/nycode/pull/502) (achado 23 item 1, `76fe21249`), abertas sem
  merge. Desvio de ordem: abertas antes da PR A3; não há dependência de código, as branches saem da `main`.
  Cobertura das linhas novas (v8, `~/.local/share/nycode-audits/kimicode-vs-nycode/ts-diffcov.mjs`, o `run-static.sh` só mede Python): 94,4% e 100%.
  A CodeQL da #501 apontou ReDoS polinomial (`js/polynomial-redos`) na regex do ponteiro: `\n*` antes de `^` com a
  flag `m` voltava atrás em cada sequência de quebras de linha. Corrigido com teste antes (`90ec1c9aa`: 200 mil `\n`
  estouravam 5 s, agora passam).
- Estado remoto em 2026-12-02 (o merge de todas espera o dono): `bench-pr` PASS na #501 (`c5e36a7a2`, n=42) e na
  #502 (`76fe21249`, n=42). A #503 e a #504 têm todos os checks do CI verdes e nenhum alerta da CodeQL; na #505
  `test (coding-agent)` e `Analyze` ainda rodam. A rodada `bench-pr` da #501 (head novo `9e376b148`) e das #503 a
  #505 é do `bench-pr.timer`, ainda sem resultado.
- [x] 20. Rodadas dos B com aprovação do dono: `s10` (achado 19) e `s8` (achado 23 item 1), k=3, US$ 28,85. Nenhum
  ganho medido; #501 e #502 fechadas sem merge ([medicao.md](medicao.md), "Resultado das rodadas"). Os braços de
  bench das rodadas (`nycode-compaction-pointer`, `nycode-todo-hint`) ficaram só nas branches fechadas
- [x] 21. Revisão do plano inteiro (plan-reviewer): `incomplete` na primeira passada (7 lacunas de evidência e
  registro, nenhum defeito de código médio ou alto), `complete` na segunda
- [x] 22. Captura no IA-Brain: `Projects/nycode/Kimi-Audit-Execution-Lessons-2026-12-02.md` (cobertura TS fora do
  `run-static`, commit de dados do `bench-pr` e push recusado, ReDoS de `\n*^` com `/m`)
