# Ranking Multi-Fonte de Pacotes e Extensões do Pi (Top 100)

Data da coleta: `2026-11-29` | Base `nycode`: `origin/main` (`34ac275fc2`).

Todos os dados brutos que reproduzem este ranking estão versionados em [dados/](dados/).

## 1. Universo Coletado e Funil de Triagem

| Etapa / Fonte | Contagem | Artefato bruto |
|---|---:|---|
| Busca npm (`keywords:pi-package`, `pi-extension`, `pi-coding-agent` + 14 categorias) | 2.711 pacotes únicos vistos (`400` top salvos) | [2026-11-29-npm-search-raw.json](dados/2026-11-29-npm-search-raw.json) |
| Galeria oficial Pi (`pi.dev/packages` páginas 1..12 + buscas por categoria) | 600 pacotes únicos | [2026-11-29-pi-gallery.json](dados/2026-11-29-pi-gallery.json) |
| Listas comunitárias (`awesome-pi`) | 145 repos GitHub, 2.492 refs npm | [2026-11-29-awesome-pi.json](dados/2026-11-29-awesome-pi.json) |
| Enriquecimento npm (downloads 1m + 3m ant. + manifesto `latest`) | 216 pacotes (`87/87` scoped via API oficial, `0` fallbacks) | [2026-11-29-npm-downloads-manifest.csv](dados/2026-11-29-npm-downloads-manifest.csv) |
| Enriquecimento GitHub GraphQL (`stars`, `forks`, `open_issues`, `commits_90d`) | 427 repositórios únicos | [2026-11-29-github-metrics.csv](dados/2026-11-29-github-metrics.csv) |
| Pool unificado pré-triagem | 439 registros | — |
| Excluídos (`não-Pi` / `apenas habilidades` / `revisão pico CI/bot`) | 72 (`11` não-Pi, `9` apenas habilidades, `52` revisão CI/bot) | [2026-11-29-exclusoes-e-anomalias.csv](dados/2026-11-29-exclusoes-e-anomalias.csv) |
| Colapsados por normalização `1/família (autor/suíte)` | 52 pacotes-irmãos | [2026-11-29-familias-colapsadas.csv](dados/2026-11-29-familias-colapsadas.csv) |
| Universo válido normalizado | 315 famílias distintas | — |
| Ranking final ranqueado | **100** candidatos | [2026-11-29-ranking-100.csv](dados/2026-11-29-ranking-100.csv) |
| Conjunto auditado (100% código lido + vetting `presente-de-grego`) | **31** (`Top 30` + `1` vaga de categoria `edit`) | [fichas/](fichas/) |

## 2. Fórmula de Score e Regras de Normalização

Janelas fixas de medição:

- **Downloads 1m (`dl_1m`)**: `2026-10-30` a `2026-11-28` (`30` dias completos via `api.npmjs.org/downloads/point`).
- **Downloads 3m anteriores (`dl_3m_ant_mensal`)**: `2026-08-01` a `2026-10-29` (`90` dias ÷ `3`).
- **Commits recentes (`commits_90d`)**: histórico no branch padrão desde `2026-08-31T00:00:00Z` via GitHub GraphQL.
- **Menções independentes (`mencoes_indep`)**: contagem de raízes de origem (`origin_root`) externas únicas em HN Algolia e nos MCPs web (`Brave`, `Exa`, `Keenable`, `Octen`, `Parallel`, `You.com`, `Nimble`, `Firecrawl`), excluindo o repositório do autor, `npmjs.com`, `pi.dev`, espelhos e nomes genéricos (`pi-extensions`, `pi-packages`).

Componentes normalizados em `[0, 1]` por `min-max` sobre os 100 candidatos:

| Componente | Transformação bruta | Peso base |
|---|---|---:|
| `D` (downloads/mês) | `ln(1 + dl_1m_efetivo)`, com winsorizing suave se `dl_1m > max(50.000, stars * 10.000)` e `mencoes_indep < 2` | `0,25` |
| `G` (crescimento 3m) | `clamp(ln((100 + dl_1m) / (100 + dl_3m_ant_mensal)), -2,0, +3,0)` (`0,0` se idade < 30 dias sem base 3m) | `0,10` |
| `S` (stars GitHub) | `ln(1 + stars)` | `0,25` |
| `A` (atividade recente) | `0,6 * exp(-dias_desde_push / 60) + 0,4 * norm(ln(1 + commits_90d))` (`0` se arquivado) | `0,15` |
| `P` (dependentes npm) | `ln(1 + dependents)` | `0,10` |
| `M` (menções indep.) | `ln(1 + mencoes_indep + 0,5 * I[awesome_pi] + 0,5 * I[galeria_top200])` | `0,15` |

`Score = 100 * (0,25*D + 0,10*G + 0,25*S + 0,15*A + 0,10*P + 0,15*M)`.

Regras de normalização aplicadas:

1. **1/família (autor/suíte)**: pacotes do mesmo repositório/monorepo (`repo_full` igual), suítes explicitamente absorvidas (`pi-vcc` e `pi-observational-memory` -> `pi-blackhole`), ou pacotes do mesmo `(autor, categoria)` colapsam no líder de maior score preliminar. O regime `R5` da análise de sensibilidade testa adicionalmente o teto estrito de `1/autor global` em todo o Top 30.
2. **Remoção de não-Pi**: excluídos pacotes de Raspberry Pi (`\braspberry[\s-]*pi\b`, `\brpi\b`), repositórios core (`badlogic/pi-mono`, `earendil-works/pi`), listas `awesome-pi` e pacotes sem manifesto `pi` nem código de extensão Pi.
3. **Separação de pacotes apenas de habilidades Markdown**: pacotes com `pi.skills` sem `pi.extensions` (como `modern-web-guidance` com `1.118.131` dl/1m) ficam em tabela própria fora do ranking de extensões runtime.
4. **Revisão de anomalia CI/bot**: pacotes com `dl_1m >= 25.000`, `stars < 15`, `mencoes_indep == 0` e `dependents <= 1` vão para revisão explícita com motivo e não consomem vaga do Top 30.

## 3. Top 100 Candidatos Ranqueados

| # | Pacote / Repo | Versão | Categoria | DL 1m | DL 3m ant./mês | Cresc. (ln) | Stars | Commits 90d | Dep. | Menç. | Score | Seleção |
|---:|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | `pi-subagents` | `0.90.0` | `subagentes` | 853.025 | 0 | +3.00 | 4.288 | 978 | 57 | 50 | **85.98** | [Top 30 (#01)](fichas/01-pi-subagents.md) |
| 2 | `pi-mcp-adapter` | `7.0.1` | `mcp` | 2.275.005 | 0 | +3.00 | 1.670 | 311 | 38 | 29 | **81.26** | [Top 30 (#02)](fichas/02-pi-mcp-adapter.md) |
| 3 | `context-mode` | `2.2.4` | `contexto-compactacao` | 264.324 | 0 | +3.00 | 34.601 | 2.623 | 4 | 17 | **79.99** | [Top 30 (#03)](fichas/03-context-mode.md) |
| 4 | `pi-web-access` | `0.48.0` | `web` | 1.097.289 | 0 | +3.00 | 1.860 | 254 | 49 | 17 | **79.68** | [Top 30 (#04)](fichas/04-pi-web-access.md) |
| 5 | `billion-context` | `0.1.218` | `contexto-compactacao` | 3.726.262 | 0 | +3.00 | 8.723 | 9.311 | 6 | 5 | **79.62** | [Top 30 (#05)](fichas/05-billion-context.md) |
| 6 | `@plannotator/pi-extension` | `0.29.8` | `plan-goal` | 91.970 | 95.404 | -0.04 | 15.685 | 12.720 | 6 | 58 | **73.83** | [Top 30 (#06)](fichas/06-plannotator-pi-extension.md) |
| 7 | `@dietrichgebert/ponytail` | `5.3.3` | `workflow` | 177.446 | 92.642 | +0.65 | 201.409 | 162 | 8 | 12 | **73.67** | [Top 30 (#07)](fichas/07-dietrichgebert-ponytail.md) |
| 8 | `pi-lens` | `4.5.3` | `lsp` | 117.562 | 0 | +3.00 | 545 | 11.454 | 3 | 12 | **69.52** | [Top 30 (#08)](fichas/08-pi-lens.md) |
| 9 | `pi-acp` | `0.0.35` | `provedores-auth` | 1.342.815 | 0 | +3.00 | 799 | 14 | 13 | 4 | **68.57** | [Top 30 (#09)](fichas/09-pi-acp.md) |
| 10 | `openwiki` | `0.9.0` | `memoria` | 328.797 | 0 | +3.00 | 18.168 | 175 | 1 | 1 | **68.13** | [Top 30 (#10)](fichas/10-openwiki.md) |
| 11 | `@narumitw/pi-tui-kit` | `0.75.0` | `ui-tui` | 150.348 | 152.087 | -0.01 | 815 | 2.270 | 80 | 7 | **66.30** | [Top 30 (#11)](fichas/11-narumitw-pi-tui-kit.md) |
| 12 | `cc-safety-net` | `2.9.0` | `permissoes-seguranca` | 201.975 | 0 | +3.00 | 2.122 | 903 | 3 | 1 | **66.19** | [Top 30 (#12)](fichas/12-cc-safety-net.md) |
| 13 | `@tintinweb/pi-subagents` | `0.26.3` | `subagentes` | 130.392 | 45.846 | +1.04 | 1.509 | 105 | 8 | 14 | **65.43** | [Top 30 (#13)](fichas/13-tintinweb-pi-subagents.md) |
| 14 | `pi-claude-bridge` | `0.13.1` | `provedores-auth` | 175.046 | 0 | +3.00 | 862 | 247 | 3 | 1 | **63.14** | [Top 30 (#14)](fichas/14-pi-claude-bridge.md) |
| 15 | `@juicesharp/rpiv-ask-user-question` | `2.16.0` | `plan-goal` | 186.520 | 216.487 | -0.15 | 978 | 182 | 19 | 8 | **61.99** | [Top 30 (#15)](fichas/15-juicesharp-rpiv-ask-user-question.md) |
| 16 | `gentle-pi` | `5.1.0` | `subagentes` | 54.152 | 0 | +3.00 | 3.073 | 2.955 | 0 | 0 | **60.65** | [Top 30 (#16)](fichas/16-gentle-pi.md) |
| 17 | `pi-agent-browser-native` | `0.9.47` | `browser` | 51.704 | 0 | +3.00 | 262 | 520 | 1 | 5 | **60.41** | [Top 30 (#17)](fichas/17-pi-agent-browser-native.md) |
| 18 | `gentle-engram` | `0.8.0` | `memoria` | 25.338 | 0 | +3.00 | 8.350 | 819 | 0 | 0 | **60.21** | [Top 30 (#18)](fichas/18-gentle-engram.md) |
| 19 | `pi-mcp-extension` | `1.16.8` | `mcp` | 601.624 | 0 | +3.00 | 12 | 274 | 3 | 5 | **59.77** | [Top 30 (#19)](fichas/19-pi-mcp-extension.md) |
| 20 | `pi-hermes-memory` | `0.11.0` | `memoria` | 29.991 | 0 | +3.00 | 541 | 53 | 3 | 2 | **59.46** | [Top 30 (#20)](fichas/20-pi-hermes-memory.md) |
| 21 | `betterwright` | `2.9.1` | `browser` | 35.375 | 0 | +3.00 | 357 | 91 | 2 | 3 | **59.05** | [Top 30 (#21)](fichas/21-betterwright.md) |
| 22 | `@opengsd/gsd-core` | `1.24.0` | `plan-goal` | 96.473 | 52.086 | +0.62 | 11.932 | 1.337 | 1 | 0 | **59.00** | [Top 30 (#22)](fichas/22-opengsd-gsd-core.md) |
| 23 | `pi-fabric` | `0.140.2` | `workflow` | 39.635 | 0 | +3.00 | 345 | 1.119 | 0 | 2 | **57.48** | [Top 30 (#23)](fichas/23-pi-fabric.md) |
| 24 | `@quintinshaw/pi-dynamic-workflows` | `3.15.3` | `workflow` | 84.881 | 36.142 | +0.85 | 606 | 66 | 3 | 6 | **56.91** | [Top 30 (#24)](fichas/24-quintinshaw-pi-dynamic-workflows.md) |
| 25 | `pi-context-view` | `0.9.0` | `observabilidade` | 28.710 | 0 | +3.00 | 137 | 305 | 4 | 1 | **56.89** | [Top 30 (#25)](fichas/25-pi-context-view.md) |
| 26 | `pi-powerline-footer` | `0.22.0` | `ui-tui` | 21.714 | 0 | +3.00 | 485 | 58 | 4 | 3 | **56.42** | [Top 30 (#26)](fichas/26-pi-powerline-footer.md) |
| 27 | `@ff-labs/pi-fff` | `0.11.0` | `workflow` | 21.996 | 37.578 | -0.53 | 11.287 | 97 | 4 | 3 | **56.25** | [Top 30 (#27)](fichas/27-ff-labs-pi-fff.md) |
| 28 | `pi-antigravity` | `0.16.0` | `provedores-auth` | 23.239 | 0 | +3.00 | 313 | 52 | 2 | 1 | **56.25** | [Top 30 (#28)](fichas/28-pi-antigravity.md) |
| 29 | `pi-btw` | `0.8.1` | `ui-tui` | 36.527 | 0 | +3.00 | 228 | 50 | 5 | 2 | **55.74** | [Top 30 (#29)](fichas/29-pi-btw.md) |
| 30 | `pi-goal-x` | `0.35.4` | `plan-goal` | 33.850 | 0 | +3.00 | 139 | 300 | 3 | 0 | **55.55** | [Top 30 (#30)](fichas/30-pi-goal-x.md) |
| 31 | `@gotgenes/pi-permission-system` | `46.1.0` | `permissoes-seguranca` | 57.250 | 52.282 | +0.09 | 283 | 2.357 | 6 | 3 | **55.42** |  |
| 32 | `pi-cursor-sdk` | `0.5.48` | `provedores-auth` | 22.194 | 0 | +3.00 | 356 | 308 | 1 | 0 | **55.21** |  |
| 33 | `pi-web-ui` | `0.122.0` | `browser` | 15.039 | 0 | +3.00 | 409 | 1.859 | 0 | 0 | **54.41** |  |
| 34 | `pi-memory` | `0.4.2` | `memoria` | 83.846 | 0 | +3.00 | 232 | 11 | 5 | 0 | **54.21** |  |
| 35 | `pi-simplify` | `0.2.3` | `workflow` | 99.769 | 0 | +3.00 | 162 | 0 | 2 | 7 | **54.11** |  |
| 36 | `pi-background-tasks` | `2.6.10` | `subagentes` | 35.151 | 0 | +3.00 | 49 | 78 | 4 | 2 | **54.09** |  |
| 37 | `pi-markdown-preview` | `0.28.0` | `browser` | 11.764 | 0 | +3.00 | 129 | 142 | 3 | 1 | **53.53** |  |
| 38 | `pi-web-search` | `1.7.0` | `web` | 60.265 | 0 | +3.00 | 57 | 48 | 3 | 2 | **53.53** |  |
| 39 | `pi-cc-extensions` | `1.0.24` | `ui-tui` | 20.303 | 0 | +3.00 | 164 | 356 | 0 | 1 | **53.42** |  |
| 40 | `@cortexkit/pi-magic-context` | `0.49.93` | `memoria` | 22.016 | 11.856 | +0.61 | 2.571 | 5.993 | 1 | 0 | **53.37** |  |
| 41 | `@sting8k/pi-vcc` | `0.12.1` | `contexto-compactacao` | 17.894 | 9.523 | +0.63 | 619 | 133 | 4 | 3 | **53.31** |  |
| 42 | `@xynogen/pix-runtime` | `0.24.0` | `workflow` | 23.009 | 9.298 | +0.90 | 88 | 732 | 45 | 0 | **53.16** |  |
| 43 | `pi-extensible-workflows` | `6.4.0` | `workflow` | 15.996 | 0 | +3.00 | 254 | 240 | 2 | 0 | **52.99** |  |
| 44 | `pi-advisor-flow` | `0.18.0` | `workflow` | 99.551 | 0 | +3.00 | 72 | 244 | 0 | 0 | **52.42** |  |
| 45 | `confluence-cli` | `2.31.3` | `memoria` | 62.008 | 0 | +3.00 | 332 | 87 | 0 | 0 | **52.26** |  |
| 46 | `pi-open-tui` | `0.4.7` | `ui-tui` | 28.161 | 0 | +3.00 | 155 | 76 | 0 | 0 | **51.45** |  |
| 47 | `@cotal-ai/pi` | `0.186.0` | `subagentes` | 63.022 | 15.692 | +1.39 | 414 | 11.860 | 0 | 0 | **50.99** |  |
| 48 | `@agimon-ai/doompi-telemetry` | `0.0.1-alpha.106` | `observabilidade` | 1.726 | 0 | +2.90 | 50 | 646 | 21 | 0 | **50.80** |  |
| 49 | `dsh-chat-import` | `0.26.9` | `workflow` | 21.683 | 0 | +3.00 | 335 | 627 | 0 | 0 | **50.64** |  |
| 50 | `pi-provider-litellm` | `4.9.0` | `provedores-auth` | 26.136 | 0 | +3.00 | 61 | 494 | 0 | 0 | **50.62** |  |
| 51 | `@gotgenes/pi-anthropic-auth` | `3.7.0` | `provedores-auth` | 43.052 | 17.646 | +0.89 | 449 | 276 | 1 | 0 | **50.30** |  |
| 52 | `pi-agent-ide` | `1.1.0` | `lsp` | 5.883 | 0 | +3.00 | 17 | 2.355 | 1 | 2 | **50.15** |  |
| 53 | `@remnic/plugin-pi` | `9.69.56` | `memoria` | 30.967 | 18.961 | +0.49 | 235 | 742 | 1 | 0 | **48.36** |  |
| 54 | `pi-gauntlet` | `9.2.0` | `subagentes` | 21.560 | 0 | +3.00 | 22 | 456 | 0 | 0 | **48.22** |  |
| 55 | `pi-better-harness` | `0.63.2` | `subagentes` | 13.922 | 0 | +3.00 | 18 | 1.587 | 0 | 0 | **47.90** |  |
| 56 | `pi-prompt-template-model` | `0.12.3` | `workflow` | 25.175 | 0 | +3.00 | 323 | 2 | 3 | 0 | **47.71** |  |
| 57 | `pi-token-speed` | `0.13.1` | `workflow` | 27.198 | 0 | +3.00 | 47 | 67 | 0 | 0 | **47.65** |  |
| 58 | `@cortexkit/pi-antigravity-auth` | `3.2.5` | `provedores-auth` | 13.888 | 2.013 | +1.89 | 83 | 1.078 | 0 | 0 | **47.55** |  |
| 59 | `@howaboua/pi-codex-conversion` | `5.1.3` | `edit` | 26.217 | 20.441 | +0.25 | 425 | 791 | 0 | 0 | **47.08** | [Vaga `edit` (#31)](fichas/31-howaboua-pi-codex-conversion.md) |
| 60 | `@akagilnc/pi-workflow-roles` | `0.1.6252` | `workflow` | 15.667 | 0 | +3.00 | 7 | 3.377 | 0 | 0 | **46.65** |  |
| 61 | `@postman/postman-plugin` | `0.10.0` | `workflow` | 312.635 | 158.179 | +0.68 | 47 | 157 | 0 | 0 | **46.61** |  |
| 62 | `pi-dynamic-workflows` | `1.0.1` | `workflow` | 4.141 | 0 | +3.00 | 1.245 | 0 | 0 | 7 | **46.28** |  |
| 63 | `pi-browser-harness` | `0.19.2` | `browser` | 20.462 | 0 | +3.00 | 35 | 91 | 0 | 0 | **46.04** |  |
| 64 | `@heyhuynhgiabuu/pi-pretty` | `0.10.3` | `ui-tui` | 41.227 | 17.235 | +0.87 | 70 | 60 | 1 | 0 | **45.43** |  |
| 65 | `pi-rtk-optimizer` | `0.9.0` | `contexto-compactacao` | 60.120 | 0 | +3.00 | 293 | 0 | 0 | 2 | **45.42** |  |
| 66 | `pi-anthropic-oauth` | `0.3.11` | `provedores-auth` | 2.284 | 0 | +3.00 | 123 | 29 | 1 | 0 | **45.29** |  |
| 67 | `@agimon-ai/po-web-components` | `0.0.0-alpha.211` | `ui-tui` | 75.988 * | 11.797 | +1.86 | 0 | 0 | 54 | 0 | **45.18** |  |
| 68 | `thoth-agents` | `0.18.0` | `provedores-auth` | 19.882 | 0 | +3.00 | 2 | 1.116 | 0 | 0 | **44.34** |  |
| 69 | `agegr/pi-web` | `v0.20.0` | `workflow` | 0 | 0 | +0.00 | 8.482 | 791 | 0 | 20 | **43.86** |  |
| 70 | `@amaster.ai/pi-image-gen` | `0.1.44` | `provedores-auth` | 19.710 | 13.562 | +0.37 | 97 | 422 | 0 | 0 | **43.55** |  |
| 71 | `@mrclrchtr/supi-code-intelligence` | `16.0.0` | `lsp` | 4.669 | 3.066 | +0.41 | 106 | 820 | 2 | 0 | **43.37** |  |
| 72 | `@workit-dev/pi` | `2.27.10` | `workflow` | 21.959 | 0 | +3.00 | 1 | 606 | 0 | 0 | **42.99** |  |
| 73 | `agent-ste` | `0.5.4` | `workflow` | 19.837 | 0 | +3.00 | 14 | 7 | 0 | 0 | **42.38** |  |
| 74 | `@agimon-ai/po-logsink` | `0.0.1-alpha.193` | `observabilidade` | 86.582 * | 10.207 | +2.13 | 0 | 0 | 10 | 0 | **42.30** |  |
| 75 | `pi-better-edit` | `2.21.2` | `edit` | 4.961 | 0 | +3.00 | 9 | 254 | 0 | 0 | **42.27** |  |
| 76 | `pi-otel` | `0.3.0` | `observabilidade` | 28.213 | 0 | +3.00 | 19 | 15 | 0 | 2 | **42.17** |  |
| 77 | `pi-coralbricks-provider` | `1.0.43` | `provedores-auth` | 15.314 | 0 | +3.00 | 1 | 124 | 0 | 0 | **41.68** |  |
| 78 | `pi-browser-use` | `0.12.24` | `browser` | 5.674 | 0 | +3.00 | 5 | 148 | 0 | 0 | **41.55** |  |
| 79 | `tmustier/pi-extensions` | `pi-extensions/v0.1.77` | `workflow` | 0 | 0 | +0.00 | 506 | 95 | 0 | 70 | **40.79** |  |
| 80 | `@emiliosp/pi-maestro` | `0.24.0` | `subagentes` | 5.077 | 1.904 | +0.95 | 55 | 338 | 0 | 0 | **40.21** |  |
| 81 | `@d3ara1n/pi-context-include` | `3.0.0` | `workflow` | 20.776 | 11.697 | +0.57 | 19 | 371 | 0 | 0 | **40.15** |  |
| 82 | `@langchain/langsmith-pi-extension` | `0.2.1` | `observabilidade` | 135.145 | 69.063 | +0.67 | 6 | 18 | 0 | 2 | **39.98** |  |
| 83 | `@daytona/pi` | `1.0.0` | `permissoes-seguranca` | 3.370 | 1.983 | +0.51 | 7 | 88 | 0 | 8 | **39.93** |  |
| 84 | `@gtrabanco/pi-agentic-workflow` | `4.10.0` | `workflow` | 6.146 | 3.812 | +0.47 | 25 | 6.197 | 0 | 0 | **39.88** |  |
| 85 | `jmfederico/pi-web` | `v1.202611.6` | `browser` | 0 | 0 | +0.00 | 968 | 1.068 | 0 | 20 | **39.76** |  |
| 86 | `pi-meta-oauth` | `0.7.7` | `provedores-auth` | 1.347 | 0 | +2.67 | 15 | 35 | 0 | 0 | **39.20** |  |
| 87 | `@agntn/web` | `0.9.1` | `web` | 19.828 | 6.469 | +1.11 | 5 | 213 | 0 | 0 | **38.92** |  |
| 88 | `@getpipher/vision` | `0.5.3` | `subagentes` | 88.809 | 11.763 | +2.01 | 16 | 2 | 1 | 0 | **38.65** |  |
| 89 | `@braintrust/pi-extension` | `2.3.1` | `observabilidade` | 39.186 | 32.531 | +0.19 | 3 | 284 | 0 | 1 | **38.49** |  |
| 90 | `@bopstack/pi-codegraph` | `0.2.0` | `lsp` | 22.764 | 1.306 | +2.79 | 0 | 7 | 0 | 0 | **38.15** |  |
| 91 | `@alasano/pi-linear` | `0.5.0` | `workflow` | 7.444 | 0 | +3.00 | 19 | 2 | 0 | 0 | **37.84** |  |
| 92 | `pi-fireworks-quota` | `0.1.4` | `workflow` | 22.866 | 0 | +3.00 | 2 | 4 | 0 | 0 | **37.74** |  |
| 93 | `ogulcancelik/pi-extensions` | `89cc61bcc2` | `workflow` | 0 | 0 | +0.00 | 578 | 27 | 0 | 71 | **37.58** |  |
| 94 | `@explyt/ai-agent` | `0.7.0` | `workflow` | 38.741 | 8.158 | +1.55 | 0 | 0 | 1 | 1 | **36.84** |  |
| 95 | `pi-lsp-extension` | `1.4.0` | `lsp` | 1.789 | 0 | +2.94 | 42 | 18 | 0 | 0 | **36.24** |  |
| 96 | `carderne/pi-sandbox` | `v0.9.0` | `permissoes-seguranca` | 0 | 0 | +0.00 | 312 | 51 | 0 | 26 | **36.09** |  |
| 97 | `Gang-of-Beads/pi-web` | `v2.202611.15` | `browser` | 0 | 0 | +0.00 | 123 | 1.727 | 0 | 20 | **35.77** |  |
| 98 | `pi-intercom` | `0.19.0` | `workflow` | 45.881 | 0 | +0.00 | 0 | 0 | 3 | 2 | **35.53** |  |
| 99 | `TianZuo555/pi-extensions` | `@tian.zuo/pi-rex@0.5.0` | `workflow` | 0 | 0 | +0.00 | 21 | 206 | 0 | 71 | **35.05** |  |
| 100 | `michael-denyer/pstack-claude` | `v0.9.160` | `subagentes` | 0 | 0 | +0.00 | 5.006 | 390 | 0 | 0 | **33.01** |  |

*Nota: `*` na coluna `DL 1m` indica aplicação de winsorizing suave (`dl_1m_efetivo = max(50.000, stars * 10.000)`) no score base por razão extrema `dl/stars` com `< 2` menções independentes; o regime `R2` da sensibilidade avalia sem winsorizing.*

## 4. Vagas de Categoria Adicionadas ao Top 30

Entre as 14 categorias obrigatórias (`subagentes`, `mcp`, `web`, `memoria`, `contexto-compactacao`, `edit`, `lsp`, `permissoes-seguranca`, `plan-goal`, `ui-tui`, `observabilidade`, `provedores-auth`, `browser`, `workflow`), 13 já estavam representadas no Top 30. Apenas `edit` não possuía representante entre `#1..#30`, recebendo a vaga #31:

- **Vaga `edit` (`#31`)**: `@howaboua/pi-codex-conversion` (rank `#59`, score `47,08`, `26.217` dl/1m, `425` stars, `IgorWarzocha/howaboua-agent-stuff`, adapta `apply_patch` estilo Codex para o Pi) -> [Ficha 31](fichas/31-howaboua-pi-codex-conversion.md).

## 5. Revisão de Anomalias: Pico de Download sem Stars/Menções (CI/Bot)

Total retido em revisão por anomalia CI/bot: **52** pacotes (`dl_1m >= 25.000`, `stars < 15`, `mencoes_indep == 0`, `dependents <= 1`).

| Pacote | Repo | DL 1m | Stars | Menç. | Motivo |
|---|---|---:|---:|---:|---|
| `pi-deltabox` | `—` | 249.794 | 0 | 0 | Anomalia CI/bot: 249794 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `pi-sleep-agent` | `aydinnyunus/sleep` | 208.456 | 11 | 0 | Anomalia CI/bot: 208456 dl/1m vs 11 stars, 0 mencoes independentes e 0 dependentes |
| `@onkernel/browser-loop` | `kernel/browser-loop` | 169.455 | 14 | 0 | Anomalia CI/bot: 169455 dl/1m vs 14 stars, 0 mencoes independentes e 0 dependentes |
| `@datadog/pi-plugin` | `datadog-labs/pi-plugin` | 87.026 | 8 | 0 | Anomalia CI/bot: 87026 dl/1m vs 8 stars, 0 mencoes independentes e 0 dependentes |
| `@mutmutco/pi-plugin` | `mutmutco/MMI-Hub` | 51.906 | 0 | 0 | Pico de 51906 dl/1m com 0 stars, 0 mencoes indep., <=1 dep e apenas skills (sem extensao TS) |
| `pi-farm` | `HardyDou/pi-plus` | 43.596 | 0 | 0 | Anomalia CI/bot: 43596 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@cratis/pi` | `Cratis/AI` | 38.627 | 4 | 0 | Anomalia CI/bot: 38627 dl/1m vs 4 stars, 0 mencoes independentes e 0 dependentes |
| `pi-harness-runtime` | `ManotLuijiu/pi-harness-runtime` | 38.413 | 3 | 0 | Anomalia CI/bot: 38413 dl/1m vs 3 stars, 0 mencoes independentes e 0 dependentes |
| `pi-straw-boss` | `wayne930242/pi-straw-boss` | 34.507 | 4 | 0 | Anomalia CI/bot: 34507 dl/1m vs 4 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-sandbox` | `AgiFlow/po` | 33.668 | 0 | 0 | Anomalia CI/bot: 33668 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agentskit/doc-bridge` | `AgentsKit-io/doc-bridge` | 32.114 | 10 | 0 | Pico de 32114 dl/1m com 10 stars, 0 mencoes indep., <=1 dep e apenas skills (sem extensao TS) |
| `@agimon-ai/po` | `AgiFlow/po` | 31.924 | 0 | 0 | Anomalia CI/bot: 31924 dl/1m vs 0 stars, 0 mencoes independentes e 1 dependentes |
| `@agimon-ai/po-skill` | `AgiFlow/po` | 31.888 | 0 | 0 | Anomalia CI/bot: 31888 dl/1m vs 0 stars, 0 mencoes independentes e 1 dependentes |
| `@agimon-ai/po-mcp` | `AgiFlow/po` | 31.796 | 0 | 0 | Anomalia CI/bot: 31796 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `pi-coding-agent-test` | `alexshpunt/pi-coding-agent-test` | 31.174 | 2 | 0 | Pico de 31174 dl/1m com 2 stars, 0 mencoes indep., <=1 dep e apenas skills (sem extensao TS) |
| `@agimon-ai/po-network` | `AgiFlow/po` | 30.933 | 0 | 0 | Anomalia CI/bot: 30933 dl/1m vs 0 stars, 0 mencoes independentes e 1 dependentes |
| `@agimon-ai/po-runner` | `AgiFlow/po` | 30.634 | 0 | 0 | Anomalia CI/bot: 30634 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-web-search` | `AgiFlow/po` | 30.501 | 0 | 0 | Anomalia CI/bot: 30501 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-voice` | `AgiFlow/po` | 30.295 | 0 | 0 | Anomalia CI/bot: 30295 dl/1m vs 0 stars, 0 mencoes independentes e 1 dependentes |
| `@agimon-ai/po-runner-rmux-linux-x64` | `AgiFlow/po` | 30.248 | 0 | 0 | Anomalia CI/bot: 30248 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-team` | `AgiFlow/po` | 30.082 | 0 | 0 | Anomalia CI/bot: 30082 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-workflow` | `AgiFlow/po` | 30.069 | 0 | 0 | Anomalia CI/bot: 30069 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-image-gen` | `AgiFlow/po` | 30.026 | 0 | 0 | Anomalia CI/bot: 30026 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-task` | `AgiFlow/po` | 29.969 | 0 | 0 | Anomalia CI/bot: 29969 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-plan` | `AgiFlow/po` | 29.892 | 0 | 0 | Anomalia CI/bot: 29892 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-model-guidance` | `AgiFlow/po` | 29.855 | 0 | 0 | Anomalia CI/bot: 29855 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-computer-use` | `AgiFlow/po` | 29.835 | 0 | 0 | Anomalia CI/bot: 29835 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-git` | `AgiFlow/po` | 29.813 | 0 | 0 | Anomalia CI/bot: 29813 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-grep` | `AgiFlow/po` | 29.786 | 0 | 0 | Anomalia CI/bot: 29786 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-runner-rtk-linux-x64` | `AgiFlow/po` | 29.783 | 0 | 0 | Anomalia CI/bot: 29783 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-prompt` | `AgiFlow/po` | 29.716 | 0 | 0 | Anomalia CI/bot: 29716 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-help` | `AgiFlow/po` | 29.614 | 0 | 0 | Anomalia CI/bot: 29614 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-log` | `AgiFlow/po` | 29.613 | 0 | 0 | Anomalia CI/bot: 29613 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-goal` | `AgiFlow/po` | 29.609 | 0 | 0 | Anomalia CI/bot: 29609 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-file-edit` | `AgiFlow/po` | 29.471 | 0 | 0 | Anomalia CI/bot: 29471 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-edit` | `AgiFlow/po` | 29.399 | 0 | 0 | Anomalia CI/bot: 29399 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-runner-rmux-linux-arm64` | `AgiFlow/po` | 29.392 | 0 | 0 | Anomalia CI/bot: 29392 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-runner-rmux-darwin-x64` | `AgiFlow/po` | 29.366 | 0 | 0 | Anomalia CI/bot: 29366 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-style-system` | `AgiFlow/po` | 29.284 | 0 | 0 | Anomalia CI/bot: 29284 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-user-feedback` | `AgiFlow/po` | 29.201 | 0 | 0 | Anomalia CI/bot: 29201 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-web` | `AgiFlow/po` | 29.002 | 0 | 0 | Anomalia CI/bot: 29002 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-runner-rtk-linux-arm64` | `AgiFlow/po` | 28.993 | 0 | 0 | Anomalia CI/bot: 28993 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-read` | `AgiFlow/po` | 28.936 | 0 | 0 | Anomalia CI/bot: 28936 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-autocompact` | `AgiFlow/po` | 28.887 | 0 | 0 | Anomalia CI/bot: 28887 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-calendar` | `AgiFlow/po` | 28.701 | 0 | 0 | Anomalia CI/bot: 28701 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-runner-rtk-darwin-arm64` | `AgiFlow/po` | 28.694 | 0 | 0 | Anomalia CI/bot: 28694 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-browse` | `AgiFlow/po` | 28.681 | 0 | 0 | Anomalia CI/bot: 28681 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-runner-rmux-darwin-arm64` | `AgiFlow/po` | 28.542 | 0 | 0 | Anomalia CI/bot: 28542 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-runner-rtk-darwin-x64` | `AgiFlow/po` | 28.343 | 0 | 0 | Anomalia CI/bot: 28343 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-codemode` | `AgiFlow/po` | 28.065 | 0 | 0 | Anomalia CI/bot: 28065 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `@agimon-ai/po-ios` | `AgiFlow/po` | 27.933 | 0 | 0 | Anomalia CI/bot: 27933 dl/1m vs 0 stars, 0 mencoes independentes e 0 dependentes |
| `pi-deferred-context-engine` | `AdityaVG13/pi-stack` | 27.929 | 9 | 0 | Anomalia CI/bot: 27929 dl/1m vs 9 stars, 0 mencoes independentes e 0 dependentes |

## 6. Exclusões Documentadas (Não-Pi e Apenas Habilidades Markdown)

- **Apenas habilidades Markdown (`EXCLUIDO_APENAS_SKILLS`)**: `9` pacotes (declaram `pi.skills` sem `pi.extensions`; sem runtime de extensão TS para comparar com o harness embutido do `nycode`).
- **Não-Pi (`EXCLUIDO_NAO_PI`)**: `11` pacotes/repositórios (Raspberry Pi, sem manifesto Pi/galeria ou repositórios core/awesome).

| Pacote / Repo | Status | DL 1m | Stars | Motivo |
|---|---|---:|---:|---|
| `modern-web-guidance` | `EXCLUIDO_APENAS_SKILLS` | 1.118.131 | 11.753 | Pacote declara apenas pi.skills (Markdown/prompts) sem codigo de extensao Pi (pi.extensions ausente) |
| `glimpseui` | `EXCLUIDO_APENAS_SKILLS` | 181.940 | 993 | Pacote declara apenas pi.skills (Markdown/prompts) sem codigo de extensao Pi (pi.extensions ausente) |
| `latchkey` | `EXCLUIDO_APENAS_SKILLS` | 26.522 | 134 | Pacote declara apenas pi.skills (Markdown/prompts) sem codigo de extensao Pi (pi.extensions ausente) |
| `@undefineds.co/models` | `EXCLUIDO_APENAS_SKILLS` | 25.991 | 0 | Pacote declara apenas pi.skills (Markdown/prompts) sem codigo de extensao Pi (pi.extensions ausente) |
| `projectops` | `EXCLUIDO_APENAS_SKILLS` | 19.205 | 5 | Pacote declara apenas pi.skills (Markdown/prompts) sem codigo de extensao Pi (pi.extensions ausente) |
| `@1aboveio/app-dev-skills` | `EXCLUIDO_APENAS_SKILLS` | 6.888 | 0 | Pacote declara apenas pi.skills (Markdown/prompts) sem codigo de extensao Pi (pi.extensions ausente) |
| `@aibyzero/cm-workflow` | `EXCLUIDO_APENAS_SKILLS` | 4.432 | 95 | Pacote declara apenas pi.skills (Markdown/prompts) sem codigo de extensao Pi (pi.extensions ausente) |
| `pi-playwright` | `EXCLUIDO_APENAS_SKILLS` | 3.296 | 9 | Pacote declara apenas pi.skills (Markdown/prompts) sem codigo de extensao Pi (pi.extensions ausente) |
| `@neon/skills` | `EXCLUIDO_APENAS_SKILLS` | 0 | 121 | Pacote declara apenas pi.skills (Markdown/prompts) sem codigo de extensao Pi (pi.extensions ausente) |
| `vastsa/PI-Desktop` | `EXCLUIDO_NAO_PI` | 0 | 8.343 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `TannerMidd/pi-pocket` | `EXCLUIDO_NAO_PI` | 0 | 918 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `opensec-git/Pi-Bolt` | `EXCLUIDO_NAO_PI` | 0 | 880 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `jkaluya907-collab/pi-roblox-native-docs` | `EXCLUIDO_NAO_PI` | 0 | 68 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `thryvaan-hub/pi-roblox-bridge` | `EXCLUIDO_NAO_PI` | 0 | 68 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `harshil1712/pi-on-cf` | `EXCLUIDO_NAO_PI` | 0 | 49 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `daya0576/pi-imessage` | `EXCLUIDO_NAO_PI` | 0 | 46 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `kiroguzitto/pi-zig` | `EXCLUIDO_NAO_PI` | 0 | 7 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `j-koester/pi-durable-postgres` | `EXCLUIDO_NAO_PI` | 0 | 6 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `GhabiX/spine-plugin` | `EXCLUIDO_NAO_PI` | 0 | 3 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |
| `mojomanyana/pi-daddy` | `EXCLUIDO_NAO_PI` | 0 | 1 | Sem manifesto Pi, sem extensao Pi e fora da galeria pi.dev |

## 7. Normalização `1/família (autor/suíte)`: Pacotes-Irmãos Colapsados

Total de pacotes-irmãos colapsados: **52** (arquivo completo em [2026-11-29-familias-colapsadas.csv](dados/2026-11-29-familias-colapsadas.csv)). Principais agrupamentos:

| Pacote colapsado | Representante mantido | Regra | DL 1m | Stars |
|---|---|---|---:|---:|
| `@agimon-ai/po-core` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 88.531 | 0 |
| `@juicesharp/rpiv-i18n` | `@juicesharp/rpiv-ask-user-question` | `mesmo_repositorio_ou_suite` | 88.502 | 978 |
| `@agimon-ai/po-web-security` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 83.990 | 0 |
| `@juicesharp/rpiv-todo` | `@juicesharp/rpiv-ask-user-question` | `mesmo_repositorio_ou_suite` | 80.873 | 978 |
| `@agimon-ai/po-config` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 57.558 | 0 |
| `@narumitw/pi-plan-mode` | `@narumitw/pi-tui-kit` | `mesmo_repositorio_ou_suite` | 47.647 | 815 |
| `@agimon-ai/po-hashline` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 42.794 | 0 |
| `@agimon-ai/po-ui` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 40.980 | 0 |
| `@narumitw/pi-goal` | `@narumitw/pi-tui-kit` | `mesmo_repositorio_ou_suite` | 39.083 | 815 |
| `@agimon-ai/po-session` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 36.179 | 0 |
| `@agimon-ai/po-artifact` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 35.697 | 0 |
| `@agimon-ai/po-minor-mode` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 34.560 | 0 |
| `@agimon-ai/po-autostop` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 34.277 | 0 |
| `@agimon-ai/po-notification` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 34.204 | 0 |
| `@agimon-ai/po-cache` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 33.941 | 0 |
| `@agimon-ai/po-web-dashboard` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 33.909 | 0 |
| `@agimon-ai/po-profile` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 33.499 | 0 |
| `@agimon-ai/po-domain` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 33.329 | 0 |
| `@agimon-ai/po-build` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 32.665 | 0 |
| `@agimon-ai/po-template-advanced` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 31.245 | 0 |
| `@agimon-ai/po-template-elegant` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 30.512 | 0 |
| `@agimon-ai/po-author` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 30.471 | 0 |
| `@agimon-ai/po-identity` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 29.815 | 0 |
| `@narumitw/pi-usage` | `@narumitw/pi-tui-kit` | `mesmo_repositorio_ou_suite` | 24.055 | 815 |
| `@narumitw/pi-btw` | `@narumitw/pi-tui-kit` | `mesmo_repositorio_ou_suite` | 22.547 | 815 |
| `@agimon-ai/po-major-mode` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 22.136 | 0 |
| `@gotgenes/pi-subagents` | `@gotgenes/pi-permission-system` | `mesmo_repositorio_ou_suite` | 21.693 | 283 |
| `@agimon-ai/po-vibe-lint` | `@agimon-ai/po-web-components` | `mesmo_repositorio_ou_suite` | 20.047 | 0 |
| `@cortexkit/pi-openai-auth` | `@cortexkit/pi-antigravity-auth` | `mesmo_autor_e_categoria` | 14.667 | 12 |
| `@cortexkit/pi-anthropic-auth` | `@cortexkit/pi-antigravity-auth` | `mesmo_autor_e_categoria` | 13.088 | 50 |

## 8. Análise de Sensibilidade (5 Regimes de Pesos e Trava Global por Autor)

Recomputação determinística sobre o mesmo conjunto de 100 candidatos variando pesos (`D, G, S, A, P, M`), desativando winsorizing (`R2`) e aplicando trava estrita de `1/autor global` (`R5`). Dados completos em [2026-11-29-sensibilidade.json](dados/2026-11-29-sensibilidade.json).

| Regime | Pesos `(D, G, S, A, P, M)` | Winsorizing | Trava 1/autor global | Spearman `rho` vs Base | Sobreposição Top 30 | Entradas no Top 30 (amostra) |
|---|---|---|---|---:|---:|---|
| `R1_base_equilibrada` | `(0.25, 0.10, 0.25, 0.15, 0.10, 0.15)` | sim | não | **1.0000** | **30/30** | — |
| `R2_npm_heavy` | `(0.40, 0.15, 0.15, 0.10, 0.10, 0.10)` | não | não | **0.9469** | **27/30** | `pi-memory` (#34->#22), `pi-simplify` (#35->#24), `pi-web-search` (#38->#29) |
| `R3_github_comunidade` | `(0.15, 0.05, 0.35, 0.15, 0.05, 0.25)` | sim | não | **0.8261** | **25/30** | `agegr/pi-web` (#69->#17), `tmustier/pi-extensions` (#79->#23), `@gotgenes/pi-permission-system` (#31->#27), `@sting8k/pi-vcc` (#41->#28) |
| `R4_momento_atividade` | `(0.15, 0.25, 0.20, 0.25, 0.05, 0.10)` | sim | não | **0.8640** | **22/30** | `pi-web-ui` (#33->#18), `pi-cursor-sdk` (#32->#20), `pi-cc-extensions` (#39->#25), `pi-markdown-preview` (#37->#26) |
| `R5_1_por_autor_global` | `(0.25, 0.10, 0.25, 0.15, 0.10, 0.15)` | sim | sim | **1.0000** | **26/30** | `@gotgenes/pi-permission-system` (#31->#31), `pi-web-ui` (#33->#33), `pi-memory` (#34->#34), `pi-simplify` (#35->#35) |

Conclusão da sensibilidade:

- O núcleo do Top 30 é altamente estável: `22` a `27` de `30` pacotes permanecem no Top 30 em todos os regimes (`rho` entre `0,8261` e `0,9469`).
- Sob a trava global `R5` (`1/autor`), `nicobailon` mantém apenas seu líder `#1 pi-subagents` (deslocando `#2 pi-mcp-adapter`, `#4 pi-web-access` e `#26 pi-powerline-footer`) e `Gentleman-Programming` mantém `#16 gentle-pi` (deslocando `#18 gentle-engram`), promovendo `#31 pi-goal-x`/`#32 pi-cursor-sdk`/`#33 pi-web-ui`/`#34 pi-memory`. Manter a normalização por `(repositório/suíte, autor+categoria)` no ranking base evita perder referências dominantes de categorias inteiras (`pi-mcp-adapter` com `2,27M` dl/mês em MCP e `pi-web-access` com `1,10M` dl/mês em Web).
