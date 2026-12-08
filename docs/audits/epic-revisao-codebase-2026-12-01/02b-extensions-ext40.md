# Revisão de código — `EXT40` (`packages/coding-agent` `modes/interactive/components` parte A)

- **Lane**: `EXT40`
- **Prefixo de achados**: `U02-EXT40`
- **Worktree / HEAD base**: `~/source/nycode-epic-codebase-review` (`epic/codebase-review-2026-12-01`, `fe5e1035f`; `./test.sh` verde em `eecf17bb4`)
- **Escopo**:
  - `packages/coding-agent/src/modes/interactive/components/*` + `{easter-eggs,model-selectors,login,input-area,extension-dialogs,startup-dialogs,markdown,widgets}/**` (37 arquivos)
  - `packages/coding-agent/test/modes/interactive/components/*` + `{easter-eggs,model-selectors,login,input-area,extension-dialogs,startup-dialogs,markdown,widgets}/**` (19 arquivos iniciais)
- **Regra do dono (2026-12-02)**: nenhum comando de execução (testes, `tsc`, build, cobertura ou `structure.py`) rodado pela lane; apenas leitura integral, `rg`, `codegraph`, `git status`/`git diff` e formatação via `biome check --write` nos arquivos próprios modificados/criados.

## Inventário

| Arquivo (`packages/coding-agent/`) | Linhas iniciais | Linhas finais | Lido por inteiro | Achados |
| --- | ---: | ---: | :---: | --- |
| `src/modes/interactive/components/index.ts` | 45 | 45 | sim | — |
| `src/modes/interactive/components/easter-eggs/armin.ts` | 378 | 378 | sim | — |
| `src/modes/interactive/components/easter-eggs/earendil-announcement.ts` | 49 | 49 | sim | — |
| `src/modes/interactive/components/easter-eggs/easter-egg-3d.lazy.ts` | 16 | 16 | sim | — |
| `src/modes/interactive/components/easter-eggs/easter-egg-3d.ts` | 527 | 527 | sim | — |
| `src/modes/interactive/components/easter-eggs/value-at.ts` | 8 | 8 | sim | — |
| `src/modes/interactive/components/easter-eggs/easter-egg-3d/block-raster.ts` | 445 | 445 | sim | — |
| `src/modes/interactive/components/easter-eggs/easter-egg-3d/color.ts` | 19 | 19 | sim | — |
| `src/modes/interactive/components/easter-eggs/easter-egg-3d/hash.ts` | 10 | 10 | sim | — |
| `src/modes/interactive/components/easter-eggs/easter-egg-3d/model.ts` | 118 | 118 | sim | — |
| `src/modes/interactive/components/easter-eggs/easter-egg-3d/screen-cells.ts` | 131 | 131 | sim | — |
| `src/modes/interactive/components/easter-eggs/easter-egg-3d/timeline.ts` | 60 | 60 | sim | — |
| `src/modes/interactive/components/model-selectors/model-selector.ts` | 448 | 448 | sim | — |
| `src/modes/interactive/components/model-selectors/scoped-models-selector.ts` | 428 | 428 | sim | — |
| `src/modes/interactive/components/model-selectors/thinking-levels.ts` | 16 | 16 | sim | — |
| `src/modes/interactive/components/model-selectors/thinking-selector.ts` | 152 | 152 | sim | — |
| `src/modes/interactive/components/login/auth-url.ts` | 51 | 51 | sim | — |
| `src/modes/interactive/components/login/login-dialog.ts` | 339 | 339 | sim | — |
| `src/modes/interactive/components/login/oauth-selector.ts` | 279 | 279 | sim | — |
| `src/modes/interactive/components/login/provider-brand.ts` | 80 | 80 | sim | — |
| `src/modes/interactive/components/login/radius-login-selector.ts` | 83 | 83 | sim | — |
| `src/modes/interactive/components/input-area/custom-editor.ts` | 179 | 179 | sim | — |
| `src/modes/interactive/components/input-area/footer.ts` | 304 | 305 | sim | U02-EXT40-001 |
| `src/modes/interactive/components/input-area/status-indicator.ts` | 126 | 126 | sim | — |
| `src/modes/interactive/components/extension-dialogs/extension-editor.ts` | 143 | 143 | sim | — |
| `src/modes/interactive/components/extension-dialogs/extension-input.ts` | 97 | 97 | sim | — |
| `src/modes/interactive/components/extension-dialogs/extension-selector.ts` | 136 | 136 | sim | — |
| `src/modes/interactive/components/startup-dialogs/first-time-setup.ts` | 112 | 112 | sim | — |
| `src/modes/interactive/components/startup-dialogs/trust-selector.ts` | 137 | 137 | sim | — |
| `src/modes/interactive/components/markdown/markdown-transform.ts` | 44 | 44 | sim | — |
| `src/modes/interactive/components/markdown/mermaid.ts` | 109 | 109 | sim | — |
| `src/modes/interactive/components/widgets/bordered-loader.ts` | 55 | 55 | sim | — |
| `src/modes/interactive/components/widgets/countdown-timer.ts` | 39 | 39 | sim | — |
| `src/modes/interactive/components/widgets/dynamic-border.ts` | 25 | 25 | sim | — |
| `src/modes/interactive/components/widgets/keybinding-hints.ts` | 48 | 48 | sim | — |
| `src/modes/interactive/components/widgets/themed-text.ts` | 32 | 32 | sim | — |
| `test/modes/interactive/components/easter-eggs/armin.test.ts` | 56 | 56 | sim | — |
| `test/modes/interactive/components/easter-eggs/earendil-announcement.test.ts` | 30 | 30 | sim | — |
| `test/modes/interactive/components/easter-eggs/easter-egg-3d.lazy.test.ts` | 42 | 42 | sim | — |
| `test/modes/interactive/components/easter-eggs/easter-egg-3d.test.ts` | 50 | 50 | sim | — |
| `test/modes/interactive/components/model-selectors/model-selector.test.ts` | 321 | 321 | sim | — |
| `test/modes/interactive/components/model-selectors/scoped-models-selector.test.ts` | 225 | 225 | sim | — |
| `test/modes/interactive/components/model-selectors/thinking-selector.test.ts` | 67 | 67 | sim | — |
| `test/modes/interactive/components/login/auth-url-copy.test.ts` | 61 | 61 | sim | — |
| `test/modes/interactive/components/login/login-dialog-device-code.test.ts` | 222 | 222 | sim | — |
| `test/modes/interactive/components/login/login-display.test.ts` | 59 | 59 | sim | — |
| `test/modes/interactive/components/login/oauth-selector.test.ts` | 343 | 343 | sim | — |
| `test/modes/interactive/components/input-area/custom-editor-keybindings.test.ts` | 179 | 179 | sim | — |
| `test/modes/interactive/components/input-area/footer-width.test.ts` | 365 | 385 | sim | U02-EXT40-001 |
| `test/modes/interactive/components/input-area/status-indicator.test.ts` | 112 | 112 | sim | — |
| `test/modes/interactive/components/extension-dialogs/extension-input.test.ts` | 57 | 57 | sim | — |
| `test/modes/interactive/components/extension-dialogs/extension-selector.test.ts` | 82 | 82 | sim | — |
| `test/modes/interactive/components/startup-dialogs/trust-selector.test.ts` | 108 | 108 | sim | — |
| `test/modes/interactive/components/markdown/mermaid.test.ts` | 180 | 180 | sim | — |
| `test/modes/interactive/components/widgets/bordered-loader.test.ts` | 56 | 56 | sim | — |
| `test/modes/interactive/components/widgets/themed-text.test.ts` | 27 | 27 | sim | — |

## Achados

| ID | Severidade | Arquivo:linha | Evidência | Status |
| --- | --- | --- | --- | --- |
| `U02-EXT40-001` | medium | `src/modes/interactive/components/input-area/footer.ts:225` | o footer desenhava `model.id`, `model.provider` e `routed.model.id` sem `sanitizeDisplayLine`, ao contrário dos seletores irmãos (`model-selector.ts:336-341`, que comenta "Ids, names and providers come from catalogs"): uma sequência OSC 52 num id de catálogo remoto ou de provedor customizado chegava crua ao terminal | corrigido (`footer-width.test.ts` "drops terminal sequences from the model id, provider and routed model id") |

Varredura dirigida anterior (orquestrador, 2026-12-05) confirmada pela leitura integral: `login` (URL por `webUrl`, código do device flow, erros e instruções saneados), `input-area/footer.ts` (cwd, branch, nome da sessão, status de extensões), `startup-dialogs/trust-selector.ts` (cwd e caminhos salvos) — tudo passa por `sanitizeDisplayLine`. O gap era exatamente o trio id/provedor do modelo, coberto pelo achado acima.

Notas da leitura integral sem achado:

- `easter-eggs/easter-egg-3d.lazy.ts:15` usa `import()` dinâmico, contra a regra de importações no topo: é o propósito declarado do arquivo (carregar o easter egg 3D só no primeiro uso) e `easter-egg-3d.lazy.test.ts` depende disso; mantido como desvio intencional.
- `login-dialog.ts:166` passa a URL de display como alvo do hyperlink e a linha 169 usa `verificationUri`: `displayUrl`/`webUrl` normalizam (codificam caracteres de controle) sem remover credenciais, então os dois alvos são equivalentes e seguros; sem defeito.
- `widgets/countdown-timer.ts` não chama `unref()` no intervalo, ao contrário dos temporizadores de animação: o processo é uma TUI interativa que já fica viva por conta própria, então o timer não prolonga nada; sem defeito.

## TDD

- `U02-EXT40-001`: teste `drops terminal sequences from the model id, provider and routed model id` em `test/modes/interactive/components/input-area/footer-width.test.ts`, escrito antes da correção. Sem a correção a asserção `expect(statsLine).not.toContain("\x1b]52")` falha, porque o id `mod` + OSC 52 chegaria cru à linha de stats. (Regra do dono: o vermelho e o verde são observados pelo orquestrador na verificação final.)

## Estrutura

Sem mudança; nenhum arquivo acima de 800 linhas (maior: `easter-eggs/easter-egg-3d.ts`, 527).

## Mapa de renomeações

Nenhuma.

## Tipagem estrita (ADR-0037)

Nenhum `any`, `as never` ou `!` nos caminhos da célula (contagem por `rg`).

## Testes

Nada rodado: sem mudança de código.

## Achados herdados

| ID | Origem | Arquivo | Reavaliação | Evidência |
| --- | --- | --- | --- | --- |
| `S06R1-8` | `docs/audits/plano-remediacao-2026-11-27.md:613` (`[FIXED f5cdf8387]`) | `src/modes/interactive/components/model-selectors/scoped-models-selector.ts` | confirmado | `scoped-models-selector.ts:232` limita o índice com `Math.max(0, Math.min(...))` |
| `S06R2-3` | `docs/audits/plano-remediacao-2026-11-27.md:615` (`[FIXED 4836b205a]`) | `src/modes/interactive/components/login/login-dialog.ts` | confirmado | `login-dialog.ts:158` reatribui `userCode` já saneado antes do desenho da linha 171 |
| `S06R2-1` | `docs/audits/plano-remediacao-2026-11-27.md:786` (`[FIXED 1a5feb4f5]`) | `src/modes/interactive/components/easter-eggs/armin.ts` | confirmado | sem regressão observada (correção `1a5feb4f5` e o teste dela seguem no ramo) |
| `S06R2-4` | `docs/audits/plano-remediacao-2026-11-27.md:787` (`[FIXED 1a5feb4f5]`) | `src/modes/interactive/components/login/login-dialog.ts` | confirmado | `webLink` (`login-dialog.ts:23`) só cria OSC 8 quando `webUrl` aceita a URL |
| `S06R2-5` | `docs/audits/plano-remediacao-2026-11-27.md:788` (`[FIXED 1a5feb4f5]`) | `src/modes/interactive/components/input-area/footer.ts` | confirmado | `footer.ts:203` mostra `?` quando o uso de contexto é desconhecido |
| `S06R3-001` | `docs/audits/plano-remediacao-2026-11-27.md:791` (`[FIXED 1a5feb4f5]`) | `src/modes/interactive/components/model-selectors/thinking-selector.ts` | confirmado | `thinking-selector.ts:135` usa `kb.matches(keyData, "tui.select.confirm")` |
| `S06R3-002` | `docs/audits/plano-remediacao-2026-11-27.md:792` (`[FIXED 1a5feb4f5]`) | `src/modes/interactive/components/easter-eggs/earendil-announcement.ts` | confirmado | o componente mostra só o wordmark e a imagem embutida, sem a afirmação nem o link |

## Ripples fora do escopo

Nenhum.

## Candidatos a teste de propriedade

Nenhum.

## O que não foi feito e por quê

- Nada pendente: os 56 arquivos foram lidos linha a linha (lane R11, 2026-12-05). Nenhuma suíte rodada pela lane (regra do dono); `biome check` limpo nos dois arquivos modificados.

## Diário

- 2026-12-04: Leitura integral do brief `extensions-review.md`, `contrato-de-lane.md`, `AGENTS.md`, ADRs `0034..0039`, `01b-coding-agent-core-rest-a.md`, `progresso.md` e `.nycode/skills/terminal-design.md`. Inventário dos 56 arquivos da célula `EXT40` levantado (36 `src` + 20 `test` = 56 arquivos, 7910 linhas; `git status` limpo nos caminhos da célula). Relatório inicial criado. Próximo passo: sincronizar `codegraph`, verificar `docs/MEMORY.md` e `plano-remediacao-2026-11-27.md` linhas 1-514, e ler o Lote 1 (`index.ts`, `widgets/**`, `markdown/**`, `startup-dialogs/**`, `extension-dialogs/**`).
- 2026-12-05: orquestrador fechou a célula por varredura dirigida e reavaliou os 7 achados herdados (todos confirmados).
- 2026-12-05 (R11): leitura integral dos 56 arquivos (36 src + 20 test). Um achado: `U02-EXT40-001` (footer sem sanitização de id/provedor do modelo), corrigido com teste TDD em `footer-width.test.ts` e entrada no CHANGELOG do coding-agent. `biome check` limpo nos arquivos tocados. Tabela de inventário atualizada para `sim` em todas as linhas.
