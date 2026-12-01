# 03. Esc retira a última mensagem quando o modelo ainda não respondeu

Classe: **A**. Prioridade: **P2**.

## Estado no main `025eaf3be` (2026-11-30)

**Aberto.** O abort continua devolvendo só a fila (`packages/coding-agent/src/modes/interactive/mode/resources.ts:240`,
`packages/coding-agent/src/modes/interactive/mode/extension-chrome.ts:56` e o novo `packages/coding-agent/src/modes/interactive/mode/input.ts:358`).

## O que o OpenCode faz

`CHANGELOG.md:11` (v2.4.2, PR #65505): "If the composer is empty, stopping a response with Esc before the model has
written anything or called a tool removes your message and puts it back in the composer, images included".
O mecanismo é do cliente, sobre a API de revert do core:

1. TUI, `packages/tui/src/component/prompt/index.tsx:393-422` (`interrupt`): só tenta retirar se o compositor está
   vazio e não há prompt pendente (`:397`); chama `session.interrupt({ resume: true })` e desiste se nada foi
   interrompido (segundo Esc, `:399-400`); espera a execução assentar (`experimental.session.wait`, `:401`); acha a
   última mensagem `user` e desiste se depois dela há `shell`, `compaction`, `synthetic` ou um `assistant` com tool ou
   texto não vazio (`:402-415`); devolve texto e imagens ao compositor (`usePromptRestore`,
   `packages/tui/src/prompt/restore.ts:16-22`) e faz `revert.stage({ files: false })` + `revert.commit` (`component/prompt/index.tsx:416-421`).
2. App web/desktop, mesma regra: `packages/app/src/session/composer/adapter.ts:57-70` (condição + interrupt),
   `packages/app/src/session/revert.ts:290-309` (`takeBack`, copia as mídias antes do commit porque o commit libera os
   blobs, `:301`) e `packages/app/src/session/session-domain.ts:11-27` (`selectUnansweredPrompt`).
3. Core: `packages/core/src/session/revert.ts:75-81` publica `RevertEvent.Committed`; o projetor apaga do banco as
   mensagens e a inbox com `seq` maior ou igual ao da mensagem retirada e rebobina o estado de instruções e os blobs
   (`packages/core/src/session/projector.ts:1150-1182`). Ou seja: no OC a retirada é exclusão física no SQLite.

## Como o nycode faz

`packages/coding-agent/src/modes/interactive/mode/resources.ts:240` e `mode/extension-chrome.ts:56`:
`restoreQueuedMessagesToEditor({ abort: true })` devolve ao editor só mensagens ainda na fila. A mensagem já enviada
fica no histórico com uma resposta abortada.

## Diferença

Após Esc sem saída do modelo, o nycode deixa no transcript `user` + `assistant` abortado; reenviar repete o texto. O
OC remove o par e devolve o texto ao compositor.

## Benefício

Menos contexto (o par abortado sai do histórico, ~tamanho do prompt) e UX de "editar e reenviar". Não muda o prompt
nem schemas.

## Custo

Tokens: negativo. Latência: 0. Manutenção: baixa (~60-100 linhas), mas mexe em persistência de sessão (JSONL
append-only): remover exige um ramo novo na árvore, não apagar linhas.

## Riscos

Sessão JSONL é append-only (`core/session-manager.ts`): implementar como navegação para o nó pai (mesmo mecanismo do
`/tree`), nunca reescrita do arquivo. Diferença deliberada do OC, que apaga as linhas do banco (`projector.ts:1161-1177`):
no nycode o par abortado fica num ramo morto da árvore, recuperável por `/tree`. Guardas a copiar do OC: segundo Esc não
retira (nada interrompido), esperar o assentamento antes de decidir, e tratar `shell`/compactação/mensagem sintética
como resposta.

## Licença

MIT; reimplementação.

## Proposta

1. `modes/interactive/mode/resources.ts`: no abort, se a última mensagem assistant não tem texto nem tool call e o
   editor está vazio, navegar a folha para o pai da mensagem do usuário e pôr o texto (e imagens) no editor.
2. Reutilizar a API de navegação de árvore do `SessionManager`.

## Testes

`packages/coding-agent/test/suite/` com provider faux: abort antes do primeiro token devolve o texto ao editor e a
próxima requisição não contém o par abortado; abort após texto parcial não muda nada.

## Plano de eval

Classe A: sem eval de modelo. Teste interativo em tmux conforme `.nycode/skills/interactive-testing.md`.

## Aceite

Testes verdes; o payload seguinte ao abort não contém a mensagem retirada.

## Rollback

Reverter o commit (comportamento isolado no handler de abort).
