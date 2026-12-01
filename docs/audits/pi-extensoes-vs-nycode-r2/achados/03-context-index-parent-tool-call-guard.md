# Achado 03 (`Classe A`): Guarda `parentToolCallId` e Anti-Reindexação no `context-index`

## 1. Origem e Motivação

- **Pacote de origem:** `#21 @spences10/pi-context@0.3.2` ([ficha 21](../fichas/21-spences10-pi-context.md)), licença `MIT`.
- **Ação:** `ADOTAR ideia (clean-room)` (correção cirúrgica sobre o PR #464).
- **Classe:** `Classe A` (`0` tokens/turno, fora de prompt/schema/loop, `0` dependências npm novas).
- **Por que o pacote em si foi descartado:** `@spences10/pi-context` adiciona 6 ferramentas sempre carregadas (`1.060` tokens/turno), 5 dependências externas e um banco SQLite global compartilhado entre projetos; o PR #464 (Achado 11) já implementou `extensions/context-index/` em `node:sqlite` opt-in isolado por sessão. Porém, a auditoria revelou um bug latente na integração entre `context-index` e chamadas aninhadas de `codemode`.

## 2. Benefício e Problema Concreto

- Em `packages/coding-agent/src/core/nested-tool-calls.ts:158-306`, chamadas de ferramentas feitas de dentro de scripts `codemode` disparam o hook `tool_result` com `event.parentToolCallId` preenchido (essas saídas intermediárias vão para o script QuickJS, nunca entram diretamente no transcript do LLM).
- Em `PR #464 (packages/coding-agent/src/extensions/context-index/index.ts:200-237)` e `PR #464 (packages/coding-agent/src/extensions/context-index/post-replace.ts:104-135)`, o hook `tool_result` de `context-index` não verifica `event.parentToolCallId` nem evita reprocessar recibos já formatados com `[context-index]`.
- Consequência com `NYCODE_CONTEXT_INDEX=1`: se um script `codemode` lê um arquivo > 8 KiB ou executa um comando grande para processar dados em JS, `context-index` substitui o conteúdo por um resumo/recibo e descarta `structuredContent`, corrompendo silenciosamente o valor retornado ao script.

## 3. Custo (Tokens, Latência e Manutenção)

- **Tokens/turno:** `0` (`o200k_base`).
- **Latência:** reduz latência e I/O em `codemode` (evita indexação SQLite FTS5 inútil de payloads intermediários).
- **Manutenção:** `~10` LOC em 1 arquivo (`extensions/context-index/index.ts`).

## 4. Riscos e Mitigações

- **Risco:** nenhum impacto em chamadas top-level do agente (`parentToolCallId === undefined`).
- **Mitigação:** manter a indexação ativa apenas para resultados top-level (`!event.parentToolCallId`) e ignorar qualquer bloco de texto cujo prefixo já comece com `[context-index]`.

## 5. Especificação Técnica (Arquivos e Mudanças)

- `PR #464 (packages/coding-agent/src/extensions/context-index/index.ts:200-237)`:
  - No início do handler `tool_result`: adicionar `if (event.parentToolCallId) return undefined;`.
  - Antes de indexar, verificar se o texto consolidado já inicia com `[context-index]` (marcador de recibo já indexado) e retornar `undefined` para evitar reindexação em cascata.

## 6. Plano de Testes e Eval

- **Classe A — sem eval pago obrigatório:** adicionar testes unitários em `packages/coding-agent/test/extensions/context-index.test.ts` cobrindo:
  1. Evento `tool_result` com `parentToolCallId: "codemode-call-1"` e payload > 16 KiB retorna `undefined` (intacto, sem tocar no SQLite).
  2. Evento `tool_result` contendo recibo `[context-index]` não é reindexado nem duplica entradas na tabela FTS5.

## 7. Critérios de Aceite, Rollback, Prioridade e Tamanho

- **Aceite:** `context-index.test.ts` e suíte `codemode` verdes com `NYCODE_CONTEXT_INDEX=1`; zero regressão em chamadas top-level.
- **Rollback:** `git revert` atômico de 1 commit (`~10` LOC).
- **Prioridade:** `P1` (corrupção silenciosa de dados em `codemode` quando `NYCODE_CONTEXT_INDEX=1`).
- **Tamanho:** `PP` (`~10` LOC + testes).
