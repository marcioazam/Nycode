# Seleção Reprodutível dos +50 Pacotes Inéditos do Ecossistema Pi (Onda 2)

Data da coleta: `2026-11-30` | Base `nycode`: `origin/main` (`a58854f91`) + PR #464 (`d16d45b01`, 20 achados da Onda 1).

Os conjuntos derivados que reproduzem esta seleção estão em [dados/](dados/); as coletas brutas (MCPs, APIs npm, inventário, vetting) ficam fora do repositório, sem publicar dados pessoais de terceiros, com SHA-256 em [fontes.md §3.1](fontes.md).

## 1. Funil de Triagem e Exclusões da Onda 1

| Etapa / Fonte | Contagem | Artefato bruto |
|---|---:|---|
| Exclusões da Onda 1 (auditados `01..31` + repositórios + irmãos colapsados) | 31 pacotes, 31 repos, 11 irmãos | PR #463 (`2026-11-29-ranking-100.json`, `2026-11-29-familias-colapsadas.csv`) |
| Cauda ranqueada da Onda 1 reaproveitada (`#31..#100`, menos `#59`) | 69 candidatos | PR #463 (`2026-11-29-ranking-100.json`) |
| Busca incremental npm nichos (`12` queries `pi-package`/`pi-extension`) | 165 pacotes únicos | `2026-11-30-niche-apis-raw.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| Galeria `pi.dev/packages` (`18` nichos) | 59 pacotes únicos | `2026-11-30-niche-apis-raw.json` (fora do repositório; SHA-256 em [fontes.md §3.1](fontes.md)) |
| Descoberta web nos 10 MCPs (`8` buscadores + `context7` + `perplexity`) | 279 raízes web, 74 pistas npm | [2026-11-30-mcp-summary.json](dados/2026-11-30-mcp-summary.json) |
| Excluídos na Onda 2 (não-Pi, apenas habilidades Markdown, arquivados, anomalia CI/bot, repo Onda 1) | 12 registros | [2026-11-30-exclusoes-r2.csv](dados/2026-11-30-exclusoes-r2.csv) |
| Colapsados por normalização `1/família (autor/suíte)` | 46 pacotes-irmãos | [2026-11-30-familias-colapsadas-r2.csv](dados/2026-11-30-familias-colapsadas-r2.csv) |
| Universo válido normalizado de inéditos | **151** famílias | [2026-11-30-selecao-50.json](dados/2026-11-30-selecao-50.json) |
| Conjunto selecionado e auditado (`100%` código-fonte lido + `presente-de-grego`) | **50** pacotes inéditos | [fichas/](fichas/) |

## 2. Fórmula de Score e Regras de Seleção

Mesma fórmula determinística da Onda 1 sobre os candidatos normalizados (`min-max` em `[0, 1]`):

```text
Score = 100 * (0.25*D + 0.10*G + 0.25*S + 0.15*A + 0.10*P + 0.15*M)
```

- `D`: `ln(1 + dl_1m_efetivo)` (`2026-10-30:2026-11-28`, winsorizing suave se `dl_1m > max(50.000, stars * 10.000)` e `mencoes_indep < 2`).
- `G`: `clamp(ln((100 + dl_1m) / (100 + dl_3m_mensal)), -2.0, +3.0)` (`2026-08-01:2026-10-29`).
- `S`: `ln(1 + stars)` via GitHub GraphQL.
- `A`: `0.6 * exp(-dias_desde_push / 60) + 0.4 * norm(ln(1 + commits_90d))` (`0` se arquivado).
- `P`: `ln(1 + dependents)`.
- `M`: `ln(1 + mencoes_indep + 0.5*I[awesome_pi] + 0.5*I[pi_dev])`.
- **Vagas de nicho**: Top 40 por score puro + vagas garantidas para nichos sub-representados (`sandbox-permissoes`, `edit-ast`, `lsp-ast`, `observabilidade-telemetria`, `test-debug`, `git-pr-review`, `sql-dados`, `multimodal`, `remoto-integracoes`, `hooks`, `contexto-compactacao`, `memoria`, `subagentes-orquestracao`, `browser-web-ui`) + preenchimento por score até 50.

## 3. Tabela Completa dos 50 Pacotes Inéditos Selecionados

| # | Pacote / Repo | Versão | Nicho | DL 1m | DL 3m/mês | Stars | Commits 90d | Menç. | Score | Origem | Ficha |
|---:|---|---|---|---:|---:|---:|---:|---:|---:|---|---|
| 01 | `@gotgenes/pi-permission-system` | `46.1.0` | `sandbox-permissoes` | 57.250 | 52.282 | 284 | 2.357 | 3 | **65.16** | `r1_rank_31` | [ficha](fichas/01-gotgenes-pi-permission-system.md) |
| 02 | `@sting8k/pi-vcc` | `0.12.1` | `contexto-compactacao` | 17.894 | 9.523 | 620 | 133 | 3 | **62.53** | `r1_rank_41` | [ficha](fichas/02-sting8k-pi-vcc.md) |
| 03 | `@cortexkit/pi-magic-context` | `0.49.93` | `contexto-compactacao` | 22.016 | 11.856 | 2.571 | 5.993 | 0 | **62.29** | `r1_rank_40` | [ficha](fichas/03-cortexkit-pi-magic-context.md) |
| 04 | `@xynogen/pix-runtime` | `0.24.0` | `workflow` | 23.009 | 9.298 | 88 | 732 | 0 | **62.11** | `r1_rank_42` | [ficha](fichas/04-xynogen-pix-runtime.md) |
| 05 | `pi-cursor-sdk` | `0.5.48` | `provedores-auth` | 22.194 | 0 | 356 | 308 | 0 | **61.30** | `r1_rank_32` | [ficha](fichas/05-pi-cursor-sdk.md) |
| 06 | `pi-simplify` | `0.2.3` | `edit-ast` | 99.769 | 0 | 162 | 0 | 7 | **61.11** | `r1_rank_35` | [ficha](fichas/06-pi-simplify.md) |
| 07 | `pi-memory` | `0.4.2` | `memoria` | 83.846 | 0 | 232 | 11 | 0 | **60.78** | `r1_rank_34` | [ficha](fichas/07-pi-memory.md) |
| 08 | `pi-background-tasks` | `2.6.10` | `subagentes-orquestracao` | 35.151 | 0 | 49 | 78 | 3 | **60.77** | `r1_rank_36` | [ficha](fichas/08-pi-background-tasks.md) |
| 09 | `pi-web-ui` | `0.122.0` | `browser-web-ui` | 15.039 | 0 | 409 | 1.859 | 0 | **60.23** | `r1_rank_33` | [ficha](fichas/09-pi-web-ui.md) |
| 10 | `pi-markdown-preview` | `0.28.0` | `git-pr-review` | 11.764 | 0 | 129 | 142 | 1 | **59.92** | `r1_rank_37` | [ficha](fichas/10-pi-markdown-preview.md) |
| 11 | `@cotal-ai/pi` | `0.187.0` | `subagentes-orquestracao` | 63.022 | 15.692 | 414 | 11.899 | 0 | **59.68** | `r1_rank_47` | [ficha](fichas/11-cotal-ai-pi.md) |
| 12 | `pi-web-search` | `1.7.0` | `web` | 60.265 | 0 | 58 | 48 | 2 | **59.61** | `r1_rank_38` | [ficha](fichas/12-pi-web-search.md) |
| 13 | `confluence-cli` | `2.31.3` | `memoria` | 62.008 | 0 | 332 | 87 | 0 | **59.32** | `r1_rank_45` | [ficha](fichas/13-confluence-cli.md) |
| 14 | `pi-cc-extensions` | `1.0.24` | `ui-tui` | 20.303 | 0 | 164 | 356 | 1 | **59.09** | `r1_rank_39` | [ficha](fichas/14-pi-cc-extensions.md) |
| 15 | `pi-extensible-workflows` | `6.4.0` | `edit-ast` | 15.996 | 0 | 254 | 240 | 0 | **58.91** | `r1_rank_43` | [ficha](fichas/15-pi-extensible-workflows.md) |
| 16 | `@gotgenes/pi-anthropic-auth` | `3.7.0` | `provedores-auth` | 43.052 | 17.646 | 449 | 276 | 0 | **58.50** | `r1_rank_51` | [ficha](fichas/16-gotgenes-pi-anthropic-auth.md) |
| 17 | `pi-advisor-flow` | `0.18.0` | `subagentes-orquestracao` | 99.551 | 0 | 72 | 244 | 0 | **57.78** | `r1_rank_44` | [ficha](fichas/17-pi-advisor-flow.md) |
| 18 | `dsh-chat-import` | `0.26.9` | `sql-dados` | 21.683 | 0 | 335 | 627 | 0 | **57.42** | `r1_rank_49` | [ficha](fichas/18-dsh-chat-import.md) |
| 19 | `pi-open-tui` | `0.4.7` | `ui-tui` | 28.161 | 0 | 155 | 76 | 0 | **56.81** | `r1_rank_46` | [ficha](fichas/19-pi-open-tui.md) |
| 20 | `@remnic/plugin-pi` | `9.69.56` | `memoria` | 30.967 | 18.961 | 235 | 742 | 0 | **56.26** | `r1_rank_53` | [ficha](fichas/20-remnic-plugin-pi.md) |
| 21 | `@spences10/pi-context` | `0.3.2` | `contexto-compactacao` | 4.000 | 0 | 141 | 510 | 1 | **55.78** | `r2_niche_sweep` | [ficha](fichas/21-spences10-pi-context.md) |
| 22 | `pi-provider-litellm` | `4.9.0` | `provedores-auth` | 26.136 | 0 | 61 | 494 | 0 | **55.47** | `r1_rank_50` | [ficha](fichas/22-pi-provider-litellm.md) |
| 23 | `@agimon-ai/doompi-telemetry` | `0.0.1-alpha.106` | `observabilidade-telemetria` | 1.726 | 0 | 50 | 646 | 0 | **55.26** | `r1_rank_48` | [ficha](fichas/23-agimon-ai-doompi-telemetry.md) |
| 24 | `pi-agent-ide` | `1.1.0` | `lsp-ast` | 5.883 | 0 | 17 | 2.355 | 2 | **54.97** | `r1_rank_52` | [ficha](fichas/24-pi-agent-ide.md) |
| 25 | `@heyhuynhgiabuu/pi-pretty` | `0.10.3` | `ui-tui` | 41.227 | 17.235 | 70 | 60 | 1 | **54.25** | `r1_rank_64` | [ficha](fichas/25-heyhuynhgiabuu-pi-pretty.md) |
| 26 | `pi-prompt-template-model` | `0.12.3` | `workflow` | 25.175 | 0 | 323 | 2 | 0 | **54.02** | `r1_rank_56` | [ficha](fichas/26-pi-prompt-template-model.md) |
| 27 | `@postman/postman-plugin` | `0.10.0` | `workflow` | 312.635 | 158.179 | 47 | 157 | 0 | **53.93** | `r1_rank_61` | [ficha](fichas/27-postman-postman-plugin.md) |
| 28 | `pi-better-harness` | `0.63.3` | `subagentes-orquestracao` | 13.922 | 0 | 18 | 1.588 | 1 | **53.63** | `r1_rank_55` | [ficha](fichas/28-pi-better-harness.md) |
| 29 | `pi-dynamic-workflows` | `1.0.1` | `workflow` | 4.141 | 0 | 1.245 | 0 | 7 | **53.40** | `r1_rank_62` | [ficha](fichas/29-pi-dynamic-workflows.md) |
| 30 | `@mrclrchtr/supi-code-intelligence` | `16.0.0` | `lsp-ast` | 4.669 | 3.066 | 106 | 821 | 1 | **53.33** | `r1_rank_71` | [ficha](fichas/30-mrclrchtr-supi-code-intelligence.md) |
| 31 | `@cortexkit/pi-antigravity-auth` | `3.2.5` | `provedores-auth` | 13.888 | 2.013 | 83 | 1.078 | 0 | **53.28** | `r1_rank_58` | [ficha](fichas/31-cortexkit-pi-antigravity-auth.md) |
| 32 | `pi-gauntlet` | `9.2.0` | `test-debug` | 21.560 | 0 | 22 | 456 | 0 | **52.34** | `r1_rank_54` | [ficha](fichas/32-pi-gauntlet.md) |
| 33 | `pi-token-speed` | `0.13.1` | `observabilidade-telemetria` | 27.198 | 0 | 47 | 67 | 0 | **52.23** | `r1_rank_57` | [ficha](fichas/33-pi-token-speed.md) |
| 34 | `@nicknisi/pi-subagents` | `0.8.4` | `subagentes-orquestracao` | 1.479 | 0 | 56 | 126 | 4 | **52.12** | `r2_niche_sweep` | [ficha](fichas/34-nicknisi-pi-subagents.md) |
| 35 | `pi-rtk-optimizer` | `0.9.0` | `contexto-compactacao` | 60.120 | 0 | 293 | 0 | 2 | **52.03** | `r1_rank_65` | [ficha](fichas/35-pi-rtk-optimizer.md) |
| 36 | `@akagilnc/pi-workflow-roles` | `0.1.6252` | `git-pr-review` | 15.667 | 0 | 7 | 3.377 | 1 | **51.81** | `r1_rank_60` | [ficha](fichas/36-akagilnc-pi-workflow-roles.md) |
| 37 | `agegr/pi-web` | `v0.20.0` | `browser-web-ui` | 0 | 0 | 8.483 | 791 | 20 | **51.78** | `r1_rank_69` | [ficha](fichas/37-agegr-pi-web.md) |
| 38 | `pi-webapp` | `0.1.58` | `browser-web-ui` | 15.935 | 0 | 9 | 431 | 1 | **51.14** | `r2_niche_sweep` | [ficha](fichas/38-pi-webapp.md) |
| 39 | `pi-hashline-edit-pro` | `7.2.1` | `edit-ast` | 7.580 | 21.845 | 125 | 379 | 4 | **51.11** | `r2_niche_sweep` | [ficha](fichas/39-pi-hashline-edit-pro.md) |
| 40 | `@amaster.ai/pi-image-gen` | `0.1.44` | `multimodal` | 19.710 | 13.562 | 97 | 422 | 0 | **50.73** | `r1_rank_70` | [ficha](fichas/40-amaster.ai-pi-image-gen.md) |
| 41 | `pi-browser-harness` | `0.19.2` | `subagentes-orquestracao` | 20.462 | 0 | 35 | 91 | 0 | **50.41** | `r1_rank_63` | [ficha](fichas/41-pi-browser-harness.md) |
| 42 | `pi-anthropic-oauth` | `0.3.11` | `provedores-auth` | 2.284 | 0 | 123 | 29 | 0 | **49.54** | `r1_rank_66` | [ficha](fichas/42-pi-anthropic-oauth.md) |
| 43 | `@onkernel/browser-loop` | `0.12.1` | `browser-web-ui` | 169.455 * | 32.477 | 14 | 17 | 0 | **49.47** | `r2_niche_sweep` | [ficha](fichas/43-onkernel-browser-loop.md) |
| 44 | `pi-otel` | `0.3.0` | `observabilidade-telemetria` | 28.213 | 0 | 19 | 15 | 5 | **49.04** | `r1_rank_76` | [ficha](fichas/44-pi-otel.md) |
| 45 | `@bacnh85/pi-selfskills` | `0.4.0` | `edit-ast` | 4.874 | 0 | 44 | 189 | 0 | **48.97** | `r2_niche_sweep` | [ficha](fichas/45-bacnh85-pi-selfskills.md) |
| 46 | `pi-better-edit` | `2.21.2` | `edit-ast` | 4.961 | 0 | 9 | 254 | 1 | **48.22** | `r1_rank_75` | [ficha](fichas/46-pi-better-edit.md) |
| 47 | `pi-hashline-readmap` | `0.25.0` | `edit-ast` | 2.576 | 1.776 | 104 | 399 | 1 | **47.89** | `r2_niche_sweep` | [ficha](fichas/47-pi-hashline-readmap.md) |
| 48 | `pi-intercom` | `0.19.0` | `remoto-integracoes` | 45.881 | 0 | 0 | 0 | 2 | **47.37** | `r1_rank_98` | [ficha](fichas/48-pi-intercom.md) |
| 49 | `@langchain/langsmith-pi-extension` | `0.2.1` | `observabilidade-telemetria` | 135.145 | 69.063 | 6 | 18 | 3 | **47.25** | `r1_rank_82` | [ficha](fichas/49-langchain-langsmith-pi-extension.md) |
| 50 | `agent-ste` | `0.5.4` | `git-pr-review` | 19.837 | 0 | 14 | 7 | 0 | **47.24** | `r1_rank_73` | [ficha](fichas/50-agent-ste.md) |

## 4. Análise de Sensibilidade (5 Regimes de Peso sobre o Top 80 Normalizado)

| Regime | Spearman `rho` | Sobreposição Top 50 |
|---|---:|---:|
| `R1_downloads_heavy` | `0.8597` | `44/50` |
| `R2_no_winsorize` | `0.9958` | `49/50` |
| `R3_stars_mentions_heavy` | `0.6648` | `42/50` |
| `R4_activity_heavy` | `0.7941` | `40/50` |
| `R5_equal_weights` | `0.8909` | `45/50` |

## 5. Distribuição por Nicho (50 Pacotes)

| Nicho | Qtd. |
|---|---:|
| `edit-ast` | 6 |
| `subagentes-orquestracao` | 6 |
| `provedores-auth` | 5 |
| `browser-web-ui` | 4 |
| `contexto-compactacao` | 4 |
| `observabilidade-telemetria` | 4 |
| `workflow` | 4 |
| `git-pr-review` | 3 |
| `memoria` | 3 |
| `ui-tui` | 3 |
| `lsp-ast` | 2 |
| `multimodal` | 1 |
| `remoto-integracoes` | 1 |
| `sandbox-permissoes` | 1 |
| `sql-dados` | 1 |
| `test-debug` | 1 |
| `web` | 1 |

## 6. Exclusões e Famílias Colapsadas (Resumo)

- **Exclusões diretas (`12`)**: registradas em [2026-11-30-exclusoes-r2.csv](dados/2026-11-30-exclusoes-r2.csv) (pacotes apenas de habilidades Markdown sem runtime, repositórios arquivados, não-Pi, anomalias CI/bot sem estrelas/commits/menções e pacotes do mesmo repositório já auditado na Onda 1).
- **Famílias colapsadas (`46`)**: registradas em [2026-11-30-familias-colapsadas-r2.csv](dados/2026-11-30-familias-colapsadas-r2.csv) pela regra `1/família (repositório ou autor+categoria)`.
