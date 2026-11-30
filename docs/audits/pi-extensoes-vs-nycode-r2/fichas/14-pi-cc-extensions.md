# 14 — `pi-cc-extensions` (`14-pi-cc-extensions`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `pi-cc-extensions@1.0.24`
- **Repositório / commit:** `minuque/pi-cc-extensions@cbe1470693`
- **Categoria / score de triagem:** `ui-tui` (score `59.09`)
- **Licença declarada:** `MIT` (`package/package.json`)
- **SHA-256 do tarball:** `beeb7ae0619ce80644001a23c8367b90abc9d307f50157af590724473117a64f`
- **Reconciliação de arquivos:** `85/85` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `74` arquivos de código (`25.040` LOC), `4` docs, `7` pulados (4 temas JSON, `package.json`, assets/configs).
- **Prova de leitura:** Lidos `package/package.json`, `package/README.md`, `package/extensions/index.ts`, `package/extensions/feature/shell/git-stats.ts`, `package/extensions/feature/reference/{index,session,subagent}.ts`, `package/extensions/feature/agent-summary/index.ts`, `package/extensions/feature/compact-thinking.ts`, `package/extensions/feature/context.ts`, `package/extensions/renderer/mouse/sticky-prompt.ts`, `package/extensions/renderer/table-copy.ts`, `package/extensions/renderer/markdown-enhance.ts`, `package/extensions/renderer/tool/diff/{index,shiki-highlight}.ts`, além de varredura automatizada sobre todos os 74 arquivos `.ts` (25.040 LOC) para hooks, patches de protótipo, subprocessos e rede.

## 2. Função, Arquitetura e Superfície Pi

Pacote monolítico de skin/UX que tenta replicar a aparência e atalhos do Claude Code sobre a TUI do Pi: barra de contexto (`/context`), thinking compacto, prompt fixo no topo ao rolar (`sticky-prompt`), diff colorido com Shiki, renderização Mermaid, cópia de tabelas, comandos `/clear`/`/exit`/`/ccstyle`, estatísticas git e expansão de referências `@session:`/`@subagent:`.

- **Manifesto `pi`:** `{"extensions": ["./extensions/index.ts"], "themes": ["./themes/cc-dark.json", "./themes/cc-light.json", "./themes/cc-dark-hc.json", "./themes/cc-light-hc.json"]}`.
- **Ferramentas registradas (1):** sobrescreve a ferramenta built-in `write` (`package/extensions/renderer/tool/diff/index.ts:141`) apenas para customizar renderização de diff.
- **Comandos slash (4):** `/ccstyle`, `/context`, `/clear`, `/exit`.
- **Hooks registrados (18):** `agent_start`, `agent_end`, `before_agent_start`, `turn_start`, `turn_end`, `message_start`, `message_update`, `message_end`, `model_select`, `thinking_level_select`, `tool_execution_start`, `tool_execution_end`, `session_start`, `session_before_switch`, `session_compact`, `session_tree`, `session_shutdown`, `resources_discover`.
- **Dependências runtime npm (3):** `@shikijs/cli`, `grok-mermaid`, `jiti`.

## 3. Trechos Técnicos Relevantes

- **Monkey-patching massivo de internals da TUI (83+ pontos):** substitui métodos em protótipos e instâncias internas em `default-mode.ts:35`, `grouping.ts:15`, `renderer/mouse/sticky-prompt.ts:6`, `feature/compact-thinking.ts:5`, `renderer/table-copy.ts`, `startup-header.ts`, `flush-docked-bash.ts`, `message-display.ts` e `subagent-notification.ts`.
- **Override da ferramenta `write` (`package/extensions/renderer/tool/diff/index.ts:141`):** substitui a ferramenta de escrita nativa para injetar highlight via `@shikijs/cli`, acoplando operação crítica de filesystem a lógica cosmética de renderização.
- **Estatísticas git (`package/extensions/feature/shell/git-stats.ts:1`):** usa `git --no-optional-locks` (boa prática para não disputar `.git/index.lock`).
- **Dependências pesadas para renderização (`@shikijs/cli`, `grok-mermaid`, `jiti`):** arrasta CLI externo de syntax highlight, renderer Mermaid de terceiros e loader `jiti` em runtime.

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `0H / 76M / 1L` (`74` `pi-extension-code`, `1` `pi-package-manifest`, `1` `spawns-process` em `package/extensions/feature/shell/git-stats.ts:1`, `1` `network-hosts` por URL em comentário em `package/extensions/feature/compact-thinking.ts:1`).
- **Auditoria manual:** sem exfiltração de rede, sem `eval`/`vm`, sem leitura de credenciais. O risco principal é **estabilidade e superfície de ataque de dependências**: 83+ monkey-patches frágeis sobre protótipos da TUI, override da tool `write` e 3 dependências npm adicionais (incluindo `@shikijs/cli`).
- **Classificação de segurança:** `OK COM RESTRIÇÕES` (risco de quebra operacional e bloat de dependências, sem malícia).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo estimado de prompt/schemas:** `313` tokens (`o200k_base`) em função do override de `write` e prompts/templates auxiliares.
- **Latência:** carga de `jiti`, `@shikijs/cli` e `grok-mermaid` + overhead de 18 hooks disparados em cada `message_update`/`tool_execution_*`.
- **Manutenção:** altíssima (25.040 LOC acoplados a internals privados da TUI via monkey-patching).

## 6. Licença e Viabilidade Jurídica

- **Licença:** `MIT` (OSI-aprovada).
- **Viabilidade:** livre juridicamente, mas sem utilidade prática para o nycode porque cada capacidade legítima já existe nativamente via APIs públicas.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `pi-cc-extensions` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Prompt fixo no topo (sticky prompt) | Monkey-patch em `renderer/mouse/sticky-prompt.ts:6` | Nativo via API pública `@nycode/tui` (`getPrimaryScrollSnapshot`, `showOverlay`) em `packages/coding-agent/src/extensions/sticky-prompt/index.ts:1-129` |
| Breakdown de contexto (`/context`) | `feature/context.ts` | `PR #464 (packages/coding-agent/src/extensions/context-usage/breakdown.ts:1-387)` com barras Window/Fit, 0 tok |
| Diagramas Mermaid no terminal | Dep externa `grok-mermaid` | Renderer pure-TS zero-dep em `PR #464 (packages/coding-agent/src/extensions/code-blocks/mermaid.ts:1-686)` |
| Syntax highlight e `/diff` | Override de `write` + `@shikijs/cli` | `packages/coding-agent/src/extensions/code-blocks/syntax.ts` + `/diff` interativo com comentários por linha em `packages/coding-agent/src/extensions/ui/diff.ts:1-395` |
| UX estilo Claude Code e thinking colapsável | 83+ patches de protótipo | `packages/coding-agent/src/extensions/claude-compat/` + clique para alternar thinking em `packages/coding-agent/src/modes/interactive/components/assistant-message.ts:190-230` |
| Git sem contention de lock | `git --no-optional-locks` em `git-stats.ts` | `packages/coding-agent/src/core/footer-data-provider.ts:52-66` + `PR #464 (packages/coding-agent/src/extensions/_shared/project/git-read.ts:1-28)` |

## 8. Veredito, Ação e Classe

- **Veredito:** `JÁ COBERTO MELHOR` — todas as capacidades relevantes (sticky prompt, `/context`, Mermaid, syntax highlight, `/diff`, compatibilidade Claude Code, thinking colapsável e `git --no-optional-locks`) já estão implementadas nativamente no nycode (`origin/main` + PR #464), com zero dependências extras e sem monkey-patching de protótipos.
- **Ação:** `JÁ COBERTO MELHOR`
- **Classe:** `Classe C` (`quem_faz_melhor`: `nycode`)
