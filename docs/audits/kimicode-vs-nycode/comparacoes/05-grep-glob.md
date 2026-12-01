# 05. Grep e Glob: Kimi Code x nycode

Escopo: busca de conteúdo e de nomes de arquivo, binários usados, filtros de sensíveis, limites e falhas.

## Kimi Code

1. `Glob` e `Grep` usam `rg` (`packages/agent-core-v2/src/agent/tools/os/glob/globTool.ts:400`,
   `packages/agent-core-v2/src/agent/tools/os/grep/grepTool.ts:433`).
2. `Glob` ordena por mais recente (`--sortr=modified`, `globTool.ts:400`); `Grep` tem três modos
   (`files_with_matches` padrão, `content`, `count_matches`, `grepTool.ts:208`, `:375`) e paginação `head_limit`/`offset`
   (`:240`).
3. Timeout com resultado parcial e aviso (`globTool.ts:271`, `grepTool.ts:279`); em `EAGAIN` refaz com `-j 1`
   (`globTool.ts:399`, `grepTool.ts:433`).
4. Exclusão padrão de sensíveis (`.env`, chaves SSH, credenciais de nuvem) nos dois
   (`SENSITIVE_GLOBS_TO_EXCLUDE`, `globTool.ts:50`).
5. `rg` baixado com SHA-256 fixado e extraído em JS puro (`packages/agent-core-v2/src/os/backends/node-local/tools/rgLocator.ts`);
   se falha, mensagem de instalação por SO.

## nycode

1. `grep` usa `rg` (`packages/coding-agent/src/core/tools/grep.ts:22-37`, 242 tokens) com `pattern`, `path`, `glob`,
   `ignoreCase`, `literal`, `context`, `limit`; só modo conteúdo.
2. `find` usa `fd` (`packages/coding-agent/src/core/tools/find.ts`, 145 tokens), sem ordenação por data nem paginação.
3. `grep` exclui sensíveis com `GREP_DENY_GLOBS` (`grep.ts:8`, `:185`); `find` não filtra sensíveis (só lista nomes).
4. Sem timeout próprio com resultado parcial nem retry `EAGAIN`.
5. Download de `fd`/`rg` já é verificado por SHA-256 fixado (`PINNED_TOOL_SHA256`, `verifyArchiveSha256`,
   `packages/coding-agent/src/utils/tools-manager.ts:45`, `:70`). Correção da Fase 1: as notas de
   `inventario/agent-core-v2-09.md` e `app-kimi-code-06.md` diziam que faltava.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Modo padrão do grep | lista de arquivos | linhas com conteúdo | Kimi economiza tokens na primeira busca; nycode dá contexto direto |
| Ordem do glob | mais recentes primeiro | ordem do `fd` | Kimi: arquivos mexidos agora aparecem antes |
| Timeout | parcial com aviso | sem | Kimi em repositórios enormes |
| `EAGAIN` | retry `-j 1` | falha | Kimi em ambientes com poucos processos |
| Sensíveis | grep e glob | só grep | Kimi; risco baixo no nycode porque `find` só mostra nomes |
| Checksum de binário | SHA-256 | SHA-256 | empate |

## Impacto

- Tokens: modo `files_with_matches` como padrão reduziria saída inicial do grep; mudar o padrão muda o comportamento do
  modelo (eval).
- Latência: timeout parcial evita turnos travados.
- Manutenção: baixa.

## Candidatos a achado

1. **KB8. Timeout com resultado parcial e retry `EAGAIN` em `grep`/`find`** (A): devolver o que já saiu com aviso e
   refazer com uma thread em `EAGAIN`. Custo: P (`grep.ts`, `find.ts`). Novo.
2. **KB9. Modo `files_with_matches` e ordenação por data** (B): muda schema e padrão de saída. Custo: P-M. Novo.
3. **KB10. Download verificado de `rg`/`fd`** (C): já implementado.

## Veredito

Equivalentes; o nycode ganha robustez barata com timeout parcial e retry `EAGAIN`.
