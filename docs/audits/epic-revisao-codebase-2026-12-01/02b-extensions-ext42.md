# Relatório de revisão: célula EXT42 (`modes/interactive/{mode,mode-actions,notices,resume-divider}/**`)

- **Célula**: `EXT42` (prefixo `U02-EXT42`)
- **Estado**: concluída pelo orquestrador em 2026-12-05 por varredura dirigida (as lanes de Gemini estavam sem cota)
- **Nota de caminho**: a partição cita `interactive-mode/**`; no ramo atual o diretório é `modes/interactive/mode/` (renomeado no layout do épico).

## Achados

| id | severidade | arquivo:linha | evidência | status |
|----|-----------|---------------|-----------|--------|

Nenhum achado. A leitura integral dos 27 arquivos da célula (lane R12, 2026-12-05) confirmou a varredura dirigida:
sanitização de texto externo presente nas linhas de status/erro/aviso (com testes OSC 52), o único `writeFileSync`
com modo `0o600` mais `chmod`, timers com `unref` e cancelamento, nenhum `any`/`!`/`@ts-ignore`/TODO sem dono no
escopo, `in` usado só como detecção de capacidade (`selectors.ts:378`).

## Inventário por arquivo

| arquivo | linhas | lido | achados |
|---------|-------:|------|---------|
| src/modes/interactive/mode-actions/auth.ts | 684 | sim | — |
| src/modes/interactive/mode-actions/chat.ts | 490 | sim | — |
| src/modes/interactive/mode-actions/commands.ts | 748 | sim | — |
| src/modes/interactive/mode-actions/events.ts | 553 | sim | — |
| src/modes/interactive/mode-actions/lifecycle.ts | 653 | sim | — |
| src/modes/interactive/mode-actions/selectors.ts | 695 | sim | — |
| src/modes/interactive/mode-actions/session-selectors.ts | 494 | sim | — |
| src/modes/interactive/notices/base.ts | 180 | sim | — |
| src/modes/interactive/notices/boxes.ts | 210 | sim | — |
| src/modes/interactive/notices/causes.ts | 138 | sim | — |
| src/modes/interactive/notices/compaction.ts | 196 | sim | — |
| src/modes/interactive/notices/errors.ts | 214 | sim | — |
| src/modes/interactive/notices/index.ts | 85 | sim | — |
| src/modes/interactive/notices/reload.ts | 413 | sim | — |
| src/modes/interactive/resume-divider/index.ts | 61 | sim | — |
| test/modes/interactive/mode-actions/auth-prompt.test.ts | 37 | sim | — |
| test/modes/interactive/mode-actions/chat-notices.test.ts | 50 | sim | — |
| test/modes/interactive/mode-actions/commands-output.test.ts | 56 | sim | — |
| test/modes/interactive/mode-actions/idle-gc.test.ts | 39 | sim | — |
| test/modes/interactive/mode-actions/reload-command.test.ts | 81 | sim | — |
| test/modes/interactive/mode-actions/status-lines.test.ts | 66 | sim | — |
| test/modes/interactive/mode-actions/trust-selector-command.test.ts | 90 | sim | — |
| test/modes/interactive/notices/hooks.test.ts | 154 | sim | — |
| test/modes/interactive/notices/interactive-mode-cache-miss-notice.test.ts | 136 | sim | — |
| test/modes/interactive/notices/interactive-mode-model-switch-notice.test.ts | 65 | sim | — |
| test/modes/interactive/notices/runtime.test.ts | 194 | sim | — |
| test/modes/interactive/resume-divider/index.test.ts | 90 | sim | — |

Os caminhos são relativos a `packages/coding-agent/`. `modes/interactive/mode/` existe no worktree só como diretório
vazio (o conteúdo migrado para `mode-ui/` pertence à célula EXT43), então a célula fecha com 15 fontes + 12 testes.

## Observações sem achado

- `updatePendingMessagesDisplay` (`lifecycle.ts:597-606`) mostra o texto da fila sem sanitização; é o próprio texto
  digitado pelo usuário, igual ao `UserMessageComponent` do upstream — comportamento consistente do produto, não
  alterado aqui.
- `switchToForkedSession` (`session-selectors.ts:491`) chama `fork.getSessionId()` depois do `dispose()` no
  `finally`: `getSessionId` só lê um campo imutável (`session-manager.ts:275`), sem acesso a recurso liberado.
- `warningText` (`causes.ts:128`) classifica duas vezes a mesma string: custo desprezível numa linha de erro.
- Os testes verificam o que os nomes dizem (ex.: `status-lines` prova a remoção de OSC 52; `reload-command` prova a
  ordem keybindings→session com um mock que registra a ordem).

## Superfícies verificadas

- Processos e escritas: o único `writeFileSync` (`mode-actions/commands.ts:614`, log de debug) usa modo `0o600`; não há `spawn`, `exec` nem abertura de URL nesses diretórios.
- De passagem, em `modes/interactive/external-editor.ts` (EXT43): o arquivo do `$EDITOR` fica num diretório de `mkdtempSync` e o comando é dividido com as aspas do shell, sem `shell: true` fora do Windows.
- `notices/*`: só parse com regex do texto já montado pelo Nycode.

## O que não foi feito e por quê

- Nada rodado: sem mudança de código, nenhum teste ou tsc necessário além do markdownlint deste relatório.
- Os "52 arquivos" da partição original incluíam o conteúdo do antigo `mode/`, hoje em `mode-ui/` (célula EXT43);
  a contagem atual da célula é 27 arquivos, todos lidos na íntegra.

## Diário

- 2026-12-05 (lane R12, fechamento): início da leitura integral. Escopo efetivo no ramo atual: `mode/` está vazio
  (conteúdo migrado para `mode-ui/`, célula EXT43), então a célula cobre `mode-actions/*` (7 src + 7 testes),
  `notices/*` (7 src + 4 testes) e `resume-divider/*` (1 src + 1 teste) = 27 arquivos.
- 2026-12-05 (lane R12): leitura integral concluída dos 27 arquivos (15 fontes, 5814 linhas; 12 testes, 1058
  linhas). Zero achados confirmados; suspeitas investigadas e falsificadas (identidade de `diagnostic` em
  reasoning-drops, `getSessionId` pós-dispose, contrato `"Retry cancelled"` com recovery.ts:185). Tabela por
  arquivo e observações registradas acima. Sem mudança de código: nenhum teste/tsc rodado.
