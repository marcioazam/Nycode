# 13. Busca com timeout parcial e retry `EAGAIN`, teto central de resultado e retry estrutural

- Classe: **A** · Prioridade: P2 · Tamanho: P-M · Candidatos: KB8, KA10, KA11
- Áreas: [05. Grep e Glob](../comparacoes/05-grep-glob.md), [02. Modelo de mensagens](../comparacoes/02-modelo-de-mensagens.md)

## O que o Kimi Code faz

1. `Glob` e `Grep` devolvem resultado parcial com aviso no timeout (`packages/agent-core-v2/src/agent/tools/os/glob/globTool.ts:271`,
   `packages/agent-core-v2/src/agent/tools/os/grep/grepTool.ts:279`) e refazem com `-j 1` quando o `rg` falha com `EAGAIN`
   (`globTool.ts:399`, `grepTool.ts:433`).
2. `ToolResultTruncationService` corta qualquer resultado acima de 50.000 caracteres, inclusive de tools externas, com spill
   em arquivo (`packages/agent-core-v2/src/agent/toolResultTruncation/toolResultTruncationService.ts:37`).
3. Se o provedor rejeita a estrutura da conversa (`request_structure`), refaz a projeção em modo estrito: descarta prefixo que
   não começa no usuário, funde assistentes consecutivos e remove ids duplicados
   (`packages/agent-core-v2/src/agent/loop/projection.ts:65`, `projectionPolicy.ts:42`).

## Como o Nycode faz

`grep` e `find` não têm timeout próprio nem retry `EAGAIN` (`packages/coding-agent/src/core/tools/grep.ts`, `find.ts`). O teto
de resultado é por ferramenta (`truncateHead`, `packages/coding-agent/src/core/tools/truncate.ts:82`); uma tool de extensão
sem teto pode mandar megabytes ao modelo. `transformMessages` (`packages/ai/src/api/transform-messages.ts:91`) já trata órfãos,
mas não tem segunda passada após 400 estrutural.

## Benefício

Busca em monorepo grande devolve algo útil em vez de travar o turno; uma extensão mal escrita não estoura a janela; um 400
estrutural raro não mata a sessão.

## Custo e riscos

Baixo. O teto central não pode duplicar o truncamento de quem já trunca: aplicar só acima do teto e só a tools sem
`truncated` já marcado. Zero tokens no caso normal.

## Spec de execução

1. `grep.ts`/`find.ts`: timeout (padrão 20 s) com `AbortController`; no timeout devolver o acumulado + `[partial: timed out
   after 20 s]`; em `EAGAIN`/`os error 11` refazer uma vez com `-j 1` (`rg`) ou `--threads 1` (`fd`).
2. `agent-loop.ts` ou `agent-session.ts`: após a execução, resultado de texto acima de 50.000 caracteres sem marca de
   truncamento é salvo em arquivo temporário da sessão e substituído por cabeça + cauda + caminho.
3. `agent-session.ts`: em 400 classificado como estrutura de troca de tools, refazer uma vez com `transformMessages` em modo
   estrito; registrar no diagnóstico.
4. Testes: `rg` falso que devolve `EAGAIN` na primeira chamada; tool de extensão que devolve 1 MB; faux que devolve 400
   estrutural na primeira tentativa.

## Aceite

Os três testes; nenhum resultado de tool embutida muda (snapshot).

## Rollback

Reverter por item.
