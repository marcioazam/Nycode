# 34 — `@nicknisi/pi-subagents` (`34-nicknisi-pi-subagents`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@nicknisi/pi-subagents@0.8.4` (`nicknisi/pi-extensions`, commit `81c37ec851`)
- **SHA-256 (tarball)**: `1fd6abd615ed86e5817d64f010d45a28a7e3144a1caed51c9ad630dc18db3fe5`
- **Score de ranking**: `52.12`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `42` arquivos totais (`8` arquivos TypeScript fonte totalizando `2.829` LOC, `2` docs `README.md`/`LICENSE`, `32` artefatos compilados em `package/dist/`).
- **Superfície Pi declarada**: `2` ferramentas (`dispatch`, `fleet` em modo diferido), `3` comandos (`/fleet`, `/patches`, `/again`), `1` atalho de teclado hardcoded (`alt+ctrl+f`), `3` hooks (`input`, `session_start`, `session_shutdown`).
- **Dependências**: `@nicknisi/pi-shared@0.12.0` (runtime externo não empacotado no tarball).
- **Prova de leitura**: leitura integral de todos os `8` arquivos TypeScript em `package/src/` (`index.ts`, `patch-staging.ts`, `fleet-*.ts`, `types.ts`), `package/package.json` e `package/LICENSE` (`1-21`).

## 2. Função, Arquitetura e Superfície Pi

Orquestrador de subagentes para o Pi com foco em isolamento por worktree temporário e captura de alterações em arquivos `.patch`:

1. **Despacho e frota** (`dispatch`, `fleet`, `/fleet`, `/again`): cria subagentes paralelos via `pi.exec('git', ...)` em worktrees temporários e coleta resultados no painel `/fleet`.
2. **Staging de patches em disco** (`package/src/patch-staging.ts:55-60`): ao concluir um subagente, gera um arquivo `.patch` via `git diff` e o salva com escrita atômica (arquivo temporário + `rename`), permitindo revisão e aplicação posterior via `/patches`.
3. **Controles de UI e encerramento** (`package/src/index.ts:108,600-611,1050-1094`): registra atalho hardcoded `alt+ctrl+f` e teclas literais (`c`, `e`, `d`, `n`, `p`, `s`) na TUI; sanitiza rótulos de terminal (`sanitizeTerminalLabel`) e faz drenagem ordenada `HOST_EXIT` no `session_shutdown`.

## 3. Trechos Técnicos Relevantes

**1) Captura de trabalho por arquivo `.patch` em vez de branches Git reais** (`package/src/patch-staging.ts:55-60`):

```ts
// package/src/patch-staging.ts:55-60
// Salva diff textual em disco usando arquivo temporário + rename atômico.
// Limitação estrutural: arquivos .patch perdem histórico de commits, metadados
// de renomeação complexa e alterações binárias que branches de worktree preservam.
```

**2) Teclas e atalhos hardcoded fora de um registro configurável** (`package/src/index.ts:108,600-611,1050-1094`): vincula diretamente `alt+ctrl+f` e teclas individuais (`c`, `e`, `d`, `n`, `p`, `s`) sem delegar a um mapa configurável de keybindings.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` High, `2` Medium (`pi-extension-code`, `pi-package-manifest`), `0` Low.
- **Avaliação de segurança**: código limpo e defensivo — invoca `git` apenas via `pi.exec('git', [...])` com argv explícito (sem shell), usa escrita atômica temp+rename em `patch-staging.ts:55-60`, sanitiza rótulos de terminal (`sanitizeTerminalLabel`) e não contém `postinstall`, rede externa ou `eval`.
- **Observação de supply chain**: depende do pacote externo `@nicknisi/pi-shared@0.12.0` fora do tarball.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `377` tokens estimados no inventário para schemas de `dispatch`/`fleet` e instruções de uso.
- **Latência**: criação de worktrees e serialização de patches por subagente via `git`.
- **Manutenção**: dependência externa `@nicknisi/pi-shared@0.12.0`, atalhos de teclado hardcoded (violaria a política de `KEYBINDINGS` configuráveis do nycode) e fragilidade inerente à reaplicação de `.patch` quando o worktree principal avança.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE:1-21`). Permissiva, sem restrições jurídicas.

## 7. Comparação Direta vs nycode (main + PR #464)

O ecossistema nativo de subagentes do nycode supera integralmente `@nicknisi/pi-subagents`:

- **Worktrees reais com branches Git dedicadas (`origin/main`)**:
  - `packages/coding-agent/src/extensions/subagent/core/worktree.ts:57-87` cria branches reais `agent/<name>-<suffix>`, preservando commits, renomeações e binários sem a perda inerente a `.patch` em disco.
  - `packages/coding-agent/src/extensions/subagent/index.ts:1-675`, `packages/coding-agent/src/extensions/subagent/fleet/background.ts:1-576`, `packages/coding-agent/src/extensions/subagent/fleet/tracker.ts:1-379` e `packages/coding-agent/src/extensions/subagent/fleet-ui/index.ts:1-239` cobrem despacho, frota em background e interface de inspeção.
  - `packages/coding-agent/src/extensions/ui/diff.ts:1-395` provê visualização nativa de diffs integrada à TUI.
- **Hardening avançado em `PR #464` (Achados 06, 09 e 15)**:
  - `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/deadline.ts:1-102)`, `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/structured-output.ts:1-398)`, `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/edit-surfaces.ts:1-233)`, `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/acceptance.ts:1-105)` e `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/scratch.ts:1-234)`.
  - `PR #464 (packages/coding-agent/src/extensions/subagent/routing/ceiling/ceiling.ts:1-191)` e `PR #464 (packages/coding-agent/src/extensions/subagent/nesting/pool.ts:1-176)` controlam teto de roteamento e aninhamento.
  - `PR #464 (packages/coding-agent/src/extensions/subagent/fleet/outbox/outbox.ts:1-263)` e `PR #464 (packages/coding-agent/src/extensions/subagent/fleet/outbox/reload-handoff.ts:1-85)` garantem entrega confiável e handoff em reload, com `GIT_OPTIONAL_LOCKS=0`.

## 8. Veredito, Ação e Classe

- **Veredito**: **JÁ COBERTO MELHOR** — apesar do código limpo, o subsistema nativo `extensions/subagent` do nycode (`origin/main` + PR #464 Achados 06/09/15) oferece worktrees com branches Git reais (superiores a `.patch`), hardening de deadline/schema/outbox/edit-surfaces e zero dependência externa.
- **Ação**: `JÁ COBERTO MELHOR`
- **Classe**: `Classe C`
