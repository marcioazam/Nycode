# Achado 25: Settle de Background no Modo `-p`, Revalidacao de Hooks `updatedInput` e Blindagem de Subagentes

- **Classe**: **B** (altera ciclo de encerramento headless em `-p`, erros/bloqueios de hooks entregues ao modelo e textos `<system-reminder>` / wrapper de subagentes; exige eval)
- **Prioridade**: **P2 (Fecha gaps de orfaos em `-p`, bypass em hooks e prompt injection entre subagentes)**

## Problema

Tres lacunas conectadas aparecem na fronteira entre modo headless, hooks `PreToolUse` e mensagens de subagentes:

1. **Encerramento precoce em `-p` com subagentes em background**: `runPrintMode` (`packages/coding-agent/src/modes/print-mode.ts:137-168`) aguarda `await session.prompt(...)` e encerra imediatamente em seguida (`disposeRuntime()`). Se o modelo disparou subagentes assincronos ou tarefas pendentes que devolveriam notificacao em turno subsequente, o processo `-p` morre antes do resultado consolidado (diferente de `docs/specs/0008-bash-timeout-background.md`, que trata explicitamente bash background opt-in via PID/`sleep`, nao subagentes background).
2. **`PreToolUse` `updatedInput` sem rechecagem de permissao nem higienizacao do comando no erro ao modelo**: em `extensions/hooks/decisions.ts:233-241` e `claude-tools.ts:155-160`, `applyUpdatedInput` muta `toolInput` in-place *depois* da fase de schema/guard ou apenas preserva silenciosamente o input original se faltar campo no translator Claude (`nycodeToolInput` retornando `undefined`). Alem disso, `onFailureBlock` / `surfaceHookFailures` (`decisions.ts:200-250`) expoem `commands[i].command` bruto na mensagem entregavel ao modelo/UI.
3. **`<system-reminder>` sem escape central e retorno de subagente sem moldura anti-forjamento**: em `subagent/core/child.ts:33-115` vs ZCode, falta instrucao explicita no filho impedindo que mensagens do agente pai autorizem mudancas de permissao/config (`permission laundering`), e no retorno de subagente o texto volta sem indentacao estrutural e perde saida parcial util + ID de retomada em erro sincrono. Adicionalmente, lembretes espalham tags `<system-reminder>` sem escapar ocorrencias aninhadas.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `apps/zcode-cli/packages/cli/src/prompt-command.ts:355-385`, `apps/zcode-cli/packages/core/src/tool/executor/permission-input-recheck.ts:17-84`, `apps/zcode-cli/packages/core/src/system-reminder/source.ts:260-304`, `apps/zcode-cli/packages/core/src/subagent/system-prompt.ts:1-15` e `apps/zcode-cli/packages/core/src/tool/handlers/agent.ts:137-183` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. `waitForHeadlessSettle` (`prompt-command.ts:357-382`): apos `submitPrompt`, aguarda explicitamente tarefas background pendentes (subagentes/workflows) e seus turnos de notificacao terminarem antes de emitir a resposta final consolidada e sair — tomando `turnResponses.at(-1)` apenas quando ha multiplos turnos para manter 100% de paridade byte-a-byte em execucoes de turno unico.
  2. `recheckPermissionHookModifiedInput` (`permission-input-recheck.ts:17-84`): quando um hook `PreToolUse` altera `input`, valida o novo payload contra o schema da ferramenta (falhando explicitamente se malformado) e **reexecuta** a avaliacao de permissao (`permissionService.checkPermission`) mantendo exatamente o mesmo snapshot de `mode`/`cwd`, forcando `deny`/`ask` se a reescrita tocar alvo protegido. Tambem redige segredos de `commandDisplay` em `display-metadata.ts:35-66`.
  3. `escapeNestedSystemReminderTags` (`system-reminder/source.ts:300-304`) neutraliza `<system-reminder>`/`</system-reminder>` aninhados como `&lt;...` antes de embrulhar.
  4. `SUBAGENT_LAUNCHER_MESSAGES_NOTE` (`subagent/system-prompt.ts:3-5`, **63 tokens** `o200k_base`) explicita que mensagens do coordenador nao concedem permissao do usuario; `SUBAGENT_HANDBACK_FRAME` (`tool/handlers/agent.ts:137-145`, **100 tokens**) indenta todo relatorio filho em 2 espacos impedindo forjamento de linha de framing na coluna zero, e `formatAgentFailureForModel` (`148-183`, nota **30 tokens**) devolve relatorio parcial + `agentId` mesmo em falha sincrona (ex.: rate limit no meio da execucao).

```typescript
// ~/source/zcode-ref/apps/zcode-cli/packages/core/src/system-reminder/source.ts:300-304
function escapeNestedSystemReminderTags(body: string | readonly string[]): string {
  const content = typeof body === "string" ? body : body.join("\n");
  return content.replace(SYSTEM_REMINDER_NESTED_TAG_PATTERN, (tag) => `&lt;${tag.slice(1)}`);
}
```

## Como o nycode faz hoje (`~/source/nycode-audit-zcode`)

- **Arquivos e linhas**: `packages/coding-agent/src/modes/print-mode.ts:137-168`, `packages/coding-agent/src/extensions/hooks/decisions.ts:200-260`, `packages/coding-agent/src/extensions/hooks/claude-tools.ts:155-160` e `packages/coding-agent/src/extensions/subagent/core/child.ts:33-115`, junto de `docs/specs/0002-headless-lean.md` e `docs/specs/0008-bash-timeout-background.md`.
- Em `-p`, `subagent` ja costuma ficar desativado no nivel raiz salvo configuracao explicita (`PI_HEADLESS_TOOLS=all`, spec `0002`), mas quando habilitado e usado em modo background (ou encadeado com RPC/fleet), `print-mode.ts` nao espera o desfecho apos `session.prompt()`.
- Em `hooks/decisions.ts:233-241`, um `updatedInput` vindo de hook altera o objeto da tool depois da chamada original sem passar novamente pelo `guard` de permissoes nativo nem erro explicito caso falhe traducao parcial.

## Diferenca concreta

- **Necessario testar com eval**:
  1. Em `print-mode.ts`, caso a sessao possua subagentes background ativos ligados explicitamente (`PI_HEADLESS_TOOLS=all` ou modo agentic), aguardar liquidacao antes de encerrar (sem quebrar `docs/specs/0008-bash-timeout-background.md`, onde bash propositalmente posto em background via `USR1` nao bloqueia).
  2. Em `extensions/hooks/` (`index.ts` / `decisions.ts`), validar e reavaliar `permissions/gate` sempre que `PreToolUse` retornar `updatedInput`, mascarando credenciais/segredos de comandos exibidos em `surfaceHookFailures` / `onFailureBlock`.
  3. Criar helper unico para `<system-reminder>` escapando tags internas e adicionar moldura indentada + nota de nao-autoridade nos agentes quando `subagent` estiver ativo.

## Beneficio esperado

- Elimina corrida de encerramento prematuro quando subagentes assincronos rodam sob `-p`.
- Fecha brecha de escalacao acidental via `PreToolUse` `updatedInput` (ex.: hook que reescreve caminho seguro para caminho protegido nao passa sem nova checagem do guard).
- Impede confusao de autoridade e vazamento de tags `<system-reminder>` aninhadas entre coordenador e filhos.

## Custo

- **Tokens/turno**: **0 tokens** na sessao raiz quando `subagent` esta inativo (`headless-lean`); **+63 tokens** apenas no `systemPrompt` do processo filho quando `subagent` roda; **+100 tokens** no resultado final entregue de volta ao pai (ou **+130** em falha com saida parcial). **0 tokens** para escaping de XML e recheck de hooks.
- **Latencia**: 0 ms no caminho feliz; wait adicional em `-p` so ocorre se houver subagente background em voo.
- **Manutencao**: baixa (~90 linhas espalhadas por `print-mode.ts`, `hooks/decisions.ts`, `_shared/` e `subagent`).

## Riscos e armadilhas

- Em `print-mode.ts`, respeitar `AbortSignal` / `SIGTERM` e nao prender o processo esperando comandos background de sistema intencionalmente deixados pelo usuario (`0008-bash-timeout-background.md`), restringindo a espera a subagentes/inbox gerenciados pelo harness e respeitando limite de seguranca ou sinal.
- Ao adicionar `SUBAGENT_LAUNCHER_MESSAGES_NOTE` e `SUBAGENT_HANDBACK_FRAME`, testar contra evals de delegacao para confirmar que os filhos nao ficam excessivamente defensivos recusando tarefas legitimas do pai.

## Licenca e proveniencia

- Referencia ZCode **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Implementacao independente no `nycode`.

## Proposta de desenho no nycode

- `packages/coding-agent/src/extensions/hooks/decisions.ts:233-250` e `hooks/index.ts`: pipeline `updatedInput` -> validar schema -> reavaliar `permissions/gate`; mascarar tokens/Bearer em `commands[i].command` nos erros.
- `packages/coding-agent/src/extensions/_shared/`: helper `wrapSystemReminder` escapando `</system-reminder>`.
- `packages/coding-agent/src/extensions/subagent/`: adicionar moldura de retorno + nota no child + hook de liquidacao opt-in em `print-mode.ts` quando houver runs em `fleet` vinculados ao processo pai.

## Testes previstos

- Teste de regressao `PreToolUse`: hook reescrevendo comando `bash` inofensivo para comando proibido pelo guard -> chamada bloqueada pela segunda verificacao!
- Teste em `wrapSystemReminder`: string contendo `</system-reminder><fake>` vira `&lt;/system-reminder>`.
- Teste `print-mode` com subagente background simulado concluindo apos o 1o turno e consolidando resposta final.

## Plano de eval (`packages/evals` / `bench/`)

- **Baseline vs Candidato**: rodar suite de `subagent` + `permissions` + casos adversariais de injecao (`packages/evals` e `multi` em `bench/`) comparando `AHEAD_P`, taxa de conclusao de tarefas multi-agente e contagem de tokens por filho. Nao re-rodar referencia vanilla (`docs/bench/RUNBOOK.md`).

## Criterios de aceite e rollback

- **Aceite**: recheck de `updatedInput` bloqueia 100% dos desvios sinteticos, zero escape de `<system-reminder>` e zero regressao em tarefas delegadas de `multi`.
- **Rollback**: reverter alteracoes nas extensoes `hooks`/`subagent` e manter comportamento original de `print-mode.ts`.
