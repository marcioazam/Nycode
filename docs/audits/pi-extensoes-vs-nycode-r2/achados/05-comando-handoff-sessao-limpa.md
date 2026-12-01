# Achado 05 (`Classe A`): Comando Slash `/handoff [objetivo]` para Transferência Limpa entre Sessões

## 1. Origem e Motivação

- **Pacote de origem:** `#48 pi-intercom@0.19.0` ([ficha 48](../fichas/48-pi-intercom.md)), licença `MIT`.
- **Ação:** `ADOTAR ideia (clean-room)`.
- **Classe:** `Classe A` (`0` tokens/turno no loop normal, `0` ferramentas novas no schema, `0` dependências npm novas).
- **Por que o pacote em si foi descartado:** `95%` de `pi-intercom` (`12.035` LOC) é um broker Unix socket + tools `intercom`/`contact_supervisor` (`2.057` tokens) + relay SSH + integração Herdr — tudo já coberto melhor em `packages/coding-agent/src/extensions/subagent/`, `PR #464 (fleet/outbox/)`, `apps/p2/` e `packages/chord/`. O único item que preenche uma lacuna real de UX é o fluxo enxuto de `/handoff` (`package/handover.ts:1-116`).

## 2. Benefício e Problema Concreto

Ao encerrar uma sessão longa e iniciar uma nova sessão focada no próximo objetivo, o `nycode` (`origin/main` + PR #464) hoje oferece apenas:

- `/recap` (`packages/coding-agent/src/extensions/claude-compat/commands/session/insights.ts:53-69`), que despeja os últimos 5 prompts sem síntese estruturada.
- `/clone-as` (`packages/coding-agent/src/extensions/claude-compat/commands/session/branch.ts:20-44`), que clona a árvore inteira já saturada de contexto.
- `PR #464 (/btw:summarize)` (`PR #464 (packages/coding-agent/src/extensions/ui/btw/commands.ts:94-119)`), restrito à thread lateral `/btw` na mesma sessão.

Falta um comando interativo `/handoff [objetivo]` sob demanda que destile a sessão atual em um brief estruturado (Objetivo, Estado Atual, Decisões/Restrições, Arquivos Chave, Próximos Passos), exija revisão humana em `ctx.ui.editor` e abra uma nova sessão limpa já pré-preenchida.

## 3. Custo (Tokens, Latência e Manutenção)

- **Tokens/turno:** `0` (`o200k_base`) no loop normal (comando slash puro, nunca registrado como tool do modelo).
- **Latência:** sob demanda apenas quando o usuário digita `/handoff` (1 chamada `streamSimple`/`complete` com `cacheRetention: "none"`, cancelável via `AbortSignal`).
- **Manutenção:** `~150–200` LOC em `packages/coding-agent/src/extensions/ui/handoff.ts`, `0` dependências novas.

## 4. Riscos e Mitigações

- **Risco:** vazamento acidental de segredos ou propagação de instruções/alucinações da sessão antiga para a nova.
- **Mitigação:** instrução explícita para omitir segredos, varredura determinística do rascunho via `PR #464 (packages/coding-agent/src/extensions/memory/content-scanner.ts)` bloqueando/sinalizando segredos e Unicode invisível, anexação de estado Git somente leitura via `PR #464 (packages/coding-agent/src/extensions/_shared/project/git-read.ts)` (`GIT_OPTIONAL_LOCKS=0`), e revisão obrigatória em `ctx.ui.editor` antes de abrir a sessão nova.

## 5. Especificação Técnica (Arquivos e Mudanças)

- `packages/coding-agent/src/extensions/ui/handoff.ts` (novo):
  - Registrar comando slash `/handoff [objetivo]` (apenas quando `ctx.hasUI` estiver ativo).
  - Serializar o ramo ativo (`ctx.sessionManager.getBranch()`), gerar resumo estruturado em 5 seções via `complete`/`streamSimple` com `cacheRetention: "none"`, anexar branch/HEAD via `git-read.ts` (sem falhar fora de repo Git) e caminho read-only da sessão de origem.
  - Validar rascunho com `content-scanner.ts`, abrir `ctx.ui.editor` para revisão/edição humana (cancelamento limpo se o usuário abortar) e criar nova sessão limpa com o prompt aprovado.
- `packages/coding-agent/src/extensions/ui/index.ts`: registrar o módulo `handoff`.

## 6. Plano de Testes e Eval

- **Classe A — sem eval pago obrigatório:** testes unitários determinísticos com faux provider em `packages/coding-agent/test/extensions/ui-handoff.test.ts` validando:
  1. Serialização do ramo ativo + chamada com `cacheRetention: "none"` e respeito a `AbortSignal`.
  2. Anexação de estado Git via `git-read.ts` e fallback limpo fora de repositório Git.
  3. Detecção/bloqueio pelo `content-scanner.ts` quando o rascunho contém padrão de segredo ou Unicode invisível.
  4. Cancelamento limpo quando `ctx.ui.editor` retorna `undefined`.
  5. Zero impacto em `instruction_budget.py` e `0` tokens adicionados ao prompt padrão.

## 7. Critérios de Aceite, Rollback, Prioridade e Tamanho

- **Aceite:** suíte `ui-handoff.test.ts` verde, `npm run check`, `./test.sh` e `instruction_budget.py check` inalterados.
- **Rollback:** `git revert` atômico de 1 commit (remover registro em `extensions/ui/index.ts`).
- **Prioridade:** `P2` (ergonomia de sessões longas com custo zero de tokens).
- **Tamanho:** `P` (`~180` LOC + testes).
