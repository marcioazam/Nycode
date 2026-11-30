# 19 — `pi-open-tui` (`19-pi-open-tui`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `pi-open-tui@0.4.7`
- **Repositório / commit:** `OldSuns/pi-open-tui@61a0a9e22e`
- **Categoria / score de triagem:** `ui-tui` (score `56.81`)
- **Licença declarada:** `MIT` (`package/package.json`)
- **SHA-256 do tarball:** `97afa2f3fa50feb4e9d76efc15c156e1b5f078e83c65a15005ac64c2f46d830a`
- **Reconciliação de arquivos:** `29/29` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `19` arquivos de código (`6.054` LOC), `6` docs, `4` pulados.
- **Prova de leitura:** Lidos 100% dos 19 arquivos `.ts` em `package/extensions/open-tui/` (`index.ts`, `chrome.ts`, `copy-buttons.ts`, `diff-view.ts`, `footer.ts`, `git.ts`, `header.ts`, `icons.ts`, `peek.ts`, `runtime.ts`, `session-lifecycle.ts`, `settings-command.ts`, `state.ts`, `telemetry.ts`, `tool-preview.ts`, `tool-view.ts`, `utils.ts`, entre outros), além de `package/package.json` e `package/README.md`.

## 2. Função, Arquitetura e Superfície Pi

Tema/skin visual para a TUI do Pi inspirada no OpenCode: substitui cabeçalho, rodapé, visualização de ferramentas e mensagens de usuário, adiciona dashboard de telemetria (TTFT, tokens/s, stalls, `$/M`), prévia de 1–2 linhas dentro do rótulo de thinking colapsado (`peek.ts`), botões `[Copy]` em modo fullscreen (`copy-buttons.ts`) e painel de configuração `/open-tui`.

- **Manifesto `pi`:** `{"extensions": ["./extensions/open-tui/index.ts"]}`.
- **Ferramentas registradas:** `0`.
- **Comandos slash (1):** `/open-tui`.
- **Hooks registrados (16):** `session_start`, `session_tree`, `session_compact`, `session_shutdown`, `agent_start`, `agent_end`, `agent_settled`, `turn_start`, `turn_end`, `message_start`, `message_update`, `message_end`, `model_select`, `thinking_level_select`, `tool_execution_start`, `tool_execution_end`.
- **Dependências runtime npm (1):** `diff`.

## 3. Trechos Técnicos Relevantes

- **Monkey-patching de protótipos e streams do processo (`package/extensions/open-tui/`):** altera diretamente `Markdown.prototype`, `UserMessageComponent.prototype`, `TuiAltScreen.prototype`, `container.addChild` e intercepta `process.stderr.write` em runtime para redesenhar componentes internos do Pi.
- **Sondagem de 50+ binários locais (`package/extensions/open-tui/runtime.ts:125`):** invoca `execFile` sobre uma lista extensa de runtimes (`node`, `python3`, `rustc`, `go`, etc.) para exibir versões detectadas no header/dashboard.
- **Sondagem git sem proteção contra lock (`package/extensions/open-tui/git.ts:45`):** executa `git` sem `GIT_OPTIONAL_LOCKS=0` nem `--no-optional-locks`, podendo disputar `.git/index.lock` durante operações concorrentes.
- **Telemetria de streaming e peek de thinking (`telemetry.ts`, `peek.ts`, `copy-buttons.ts`):** recursos puramente visuais de custo `0` tok, porém que adicionam churn de redraw durante streaming e poluem o rodapé em desacordo com o design calmo do nycode.

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `0H / 22M / 0L` (`19` `pi-extension-code`, `1` `pi-package-manifest`, `2` `spawns-process` em `package/extensions/open-tui/git.ts:1` e `package/extensions/open-tui/runtime.ts:1`).
- **Auditoria manual:** sem chamadas de rede externa, sem `eval`/`vm`, sem leitura de credenciais. Os riscos são estabilidade e higiene operacional: monkey-patching invasivo de protótipos + `process.stderr.write`, sondagem de 50+ binários no PATH (`runtime.ts:125`) e `git` sem `--no-optional-locks` (`git.ts:45`).
- **Classificação de segurança:** `OK COM RESTRIÇÕES` (sem malícia, mas frágil e invasivo).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo estimado de prompt/schemas:** `7` tokens (`o200k_base`) — praticamente zero custo de contexto.
- **Latência:** overhead no startup (sondagem de runtimes via `execFile`) e redraws frequentes durante streaming por 16 hooks + interceptação de renderização.
- **Manutenção:** alta fragilidade (`6.054` LOC acoplados a protótipos privados da TUI e `process.stderr.write`).

## 6. Licença e Viabilidade Jurídica

- **Licença:** `MIT` (OSI-aprovada).
- **Viabilidade:** sem restrição jurídica, mas sem justificativa técnica para adoção ou replicação.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `pi-open-tui` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Rodapé e linha de status | Dashboard denso (TTFT/TPS/stalls/`$/M`) via monkey-patch | Rodapé calmo e modular em `packages/coding-agent/src/extensions/footer/index.ts:1-153`, `footer/stats.ts:1-30`, `status-line/index.ts:1-682` e `resources/statusline/calm-statusline.mjs` |
| Thinking colapsado | `peek.ts` com monkey-patch de render | Clique para alternar visibilidade nativo em `packages/coding-agent/src/modes/interactive/components/assistant-message.ts:190-230` (sem churn extra no streaming) |
| Cópia de trechos e diff | `copy-buttons.ts` + dep `diff` | `/copy` (`packages/coding-agent/src/extensions/claude-compat/commands/session/copy.ts`), `code-blocks/` e `/diff` (`packages/coding-agent/src/extensions/ui/diff.ts:1-395`) |
| Sondagem git | `git.ts:45` sem `GIT_OPTIONAL_LOCKS=0` | `--no-optional-locks` + `GIT_OPTIONAL_LOCKS=0` em `footer-data-provider.ts:52-66` e `PR #464 (packages/coding-agent/src/extensions/_shared/project/git-read.ts:1-28)` |

## 8. Veredito, Ação e Classe

- **Veredito:** `JÁ COBERTO MELHOR` — skin TUI cosmética com monkey-patches frágeis de protótipos e `process.stderr.write`, `execFile` em dezenas de binários e `git` sem `--no-optional-locks`; o nycode já entrega footer/status-line calmos, thinking colapsável, `/copy` e `/diff` via arquitetura limpa e nativa.
- **Ação:** `JÁ COBERTO MELHOR`
- **Classe:** `Classe C` (`quem_faz_melhor`: `nycode`)
