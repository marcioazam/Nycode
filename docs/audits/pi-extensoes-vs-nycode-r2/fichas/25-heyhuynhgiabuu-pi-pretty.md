# Ficha 25 — @heyhuynhgiabuu/pi-pretty (0.10.3)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@heyhuynhgiabuu/pi-pretty` (`0.10.3`)
- **Slug de auditoria**: `25-heyhuynhgiabuu-pi-pretty`
- **Ranking / Score (R2)**: `#25` / `54.25` (categoria `ui-tui`)
- **Repositório / Git HEAD**: `heyhuynhgiabuu/pi-pretty` / `78506670d7`
- **Integridade do tarball**: `tarball_sha256: e671f30d92be7c85872f86e3643e144cae6cfc561095fdf2a8e4404136344687` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `119` arquivos no tarball / `119` extraídos (`23` arquivos TypeScript em `src/`, `5.962` LOC; `2` docs `README.md`/`CHANGELOG.md`; `94` artefatos compilados `dist/**/*.{js,d.ts,map}` + `LICENSE`/`package.json`).
- **Dependências npm**: `3` (`@ff-labs/fff-node`, `@shikijs/cli`, `shiki`)
- **Lifecycle scripts**: nenhum (`package.json:30-37`)
- **Base auditada**: `~/source/pi-ext-ref-r2/25-heyhuynhgiabuu-pi-pretty/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: lidos `package.json`, `README.md`, `src/index.ts` (1-604), `src/config.ts` (1-511), `src/render.ts` (1-180), `src/claude-style.ts` (1-160), `src/working-indicator.ts` (1-160) e `src/fff.ts` (1-160), além da reconciliação de todos os 23 arquivos de `src/`. Equivalentes verificados no `nycode`: `packages/coding-agent/src/core/tools/renderers/{read,bash,ls,find,grep,write,edit}.ts`, `packages/coding-agent/src/modes/interactive/components/status-indicator.ts`, `packages/tui/src/terminal-image.ts` e PR #464 (`packages/coding-agent/src/core/tools/{search-format.ts,grep.ts,find.ts}`).

## 2. Função, Arquitetura e Superfície Pi

`@heyhuynhgiabuu/pi-pretty` é uma extensão cosmética de TUI que sobrescreve os renderizadores das ferramentas nativas (`read`, `bash`, `ls`, `find`, `grep`), aplica destaque de sintaxe via `shiki`, ícones Nerd Font, barra lateral de mensagens de usuário, animações *shimmer* a 30 fps para "Working..." e "Thinking...", agrupamento visual estilo Claude Code, e embute o indexador nativo Rust `@ff-labs/fff-node` para `find`/`grep` e autocomplete `@`.

- **Entrypoint Pi**: `./src/index.ts` (`package.json:57-61`)
- **Tools sobrescritas (`src/index.ts:588-603`)**: `read`, `bash`, `find`, `grep` (e `ls` opt-in).
- **Comandos registrados (`src/index.ts:152-210`)**: `/fff-health`, `/fff-rescan`.
- **Flags CLI registradas (`src/index.ts:102-113`)**: `--pretty-no-fff`, `--pretty-fff-home-scan`, `--pretty-fff-root-scan`.
- **Hooks registrados (`src/index.ts:316-562`)**: `session_start`, `session_info_changed`, `agent_start`, `agent_end`, `agent_settled`, `message_update`, `message_end`, `session_shutdown`.

## 3. Trechos Técnicos Relevantes

Monkey-patching de protótipos internos não-públicos do host TUI (`src/index.ts:317-333`, `README.md:234-242,265`):

```ts
setClaudeStyleTheme(ctx.ui.theme);
installClaudeChatGrouping(claudeStyle);
installClaudeExternalToolRenderers(hostSdk.ToolExecutionComponent, claudeStyle);
installPromptEditor(ctx);
setUserRail(loadConfig().userRail);
installUserRail((hostSdk as unknown as { UserMessageComponent?: unknown }).UserMessageComponent);
perRowLabels = thinkingSettings.enabled
  ? installPerRowThinkingLabels(
      deps?.assistantMessageComponent ??
        (hostSdk as { AssistantMessageComponent?: unknown }).AssistantMessageComponent,
    )
  : undefined;
```

Loop de animação `setInterval` a 30 fps durante `thinking` (`src/index.ts:475-500`) e carregamento do módulo nativo LMDB/Rust `@ff-labs/fff-node` mantido vivo em `globalThis` através de `session_shutdown` (`src/index.ts:557-561`, `src/fff.ts:87-114`).

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` HIGH, `2` MEDIUM (`pi-package-manifest` em `package/package.json`, `pi-extension-code` em `package/src/index.ts`), `0` LOW.
- **Inspeção manual**:
  - Sem rede outbound, sem spawns de shell, sem `eval`/`vm`, sem leitura de credenciais.
  - Embute binário nativo `@ff-labs/fff-node` (Rust + LMDB persistido em `~/.pi/agent/pi-pretty/fff/`) que mantém file-watcher em background (embora bloqueie scan em `$HOME` e `/` por padrão em `src/fff.ts:35-49`).
  - Passa `require("node:fs")` inline em `src/render.ts:78` e altera protótipos internos de componentes do host, criando acoplamento frágil.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `63` tokens estimados (impacto quase zero no prompt, pois sobrescreve tools existentes).
- **Latência e CPU**: custo mensurável de CPU/render em TUI devido a tickers de 30 fps (`intervalMs = 33`), destaque assíncrono via Shiki (pacote pesado de gramáticas TextMate) e indexação inicial + consumo de centenas de MB de RAM do FFF em diretórios grandes (reconhecido em `README.md:177`).
- **Manutenção**: alta — depende de 3 pacotes pesados (`@ff-labs/fff-node`, `shiki`, `@shikijs/cli`) e monkey-patches de internos privados do TUI que quebram a cada refatoração do host.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE`, `package.json:18`).
- **Viabilidade**: compatível juridicamente, mas sem justificativa técnica.

## 7. Comparação Direta vs nycode (main + PR #464)

| Capacidade | `@heyhuynhgiabuu/pi-pretty` 0.10.3 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Renderização de tools e sintaxe | Sobrescreve `read`/`bash`/`ls`/`find`/`grep` com Shiki + Nerd Fonts + monkey-patch de `ToolExecutionComponent` | Renderizadores nativos (`packages/coding-agent/src/core/tools/renderers/{read,bash,ls,find,grep,write,edit}.ts`) + `highlightCode` nativo + `packages/tui/src/terminal-image.ts` | `nycode` mais limpo e sem dependências Shiki/Nerd Fonts |
| Busca `find`/`grep` | Binário nativo `@ff-labs/fff-node` (mesma base rejeitada na Ficha 27 da Rodada 1) | `core/tools/{grep.ts,find.ts}` + PR #464 Achado 18 (`core/tools/search-format.ts`: guarda wildcard, git-grouping, smart-case, paginação por cursor) | Já coberto melhor no `nycode` (PR #464) sem binário nativo |
| Indicador de progresso / thinking | Shimmer 30 fps via `setInterval` e patch em `AssistantMessageComponent.prototype` | `modes/interactive/components/status-indicator.ts` + PR #464 Achado 08 (primitivos TUI seguros) | Cosmético com custo de CPU e acoplamento frágil |

## 8. Veredito, Ação e Classe

- **Veredito**: `REJEITAR`.
- **Ação**: Nenhuma alteração no `nycode`. O pacote combina estética cosmética via monkey-patching de internos privados do TUI, animação 30 fps, dependência pesada de `shiki` e o binário nativo `@ff-labs/fff-node` cujas ideias úteis de ergonomia em `find`/`grep` já foram implementadas sem dependências novas em PR #464 (Achado 18).
- **Classe**: `C`.
