# Auditoria Técnica: Ecossistema de Pacotes e Extensões do Pi vs `nycode`

Varredura multi-fonte do ecossistema de pacotes/extensões do Pi (`pi-package`, `pi-extension`, `pi.dev/packages`, `awesome-pi`, GitHub, HN e 11 servidores MCP), ranking reproduzível dos **100** principais candidatos e auditoria read-only com leitura direta de código, vetting `presente-de-grego`, medição de tokens `o200k_base` e comparação `arquivo:linha` dos **31** pacotes selecionados (`Top 30` + `1` vaga de categoria `edit`, cobrindo `14/14` categorias) contra o `nycode`.

> **Escopo 100% documental**: nenhuma linha de código, teste, configuração ou prompt do `nycode`, `pi` ou `ny-pi` foi modificada; nenhuma extensão foi instalada, compilada ou executada. Toda implementação futura depende de aprovação item a item do dono.

## 1. Data, Referências e Método Resumido

- **Data da coleta e auditoria**: `2026-11-29`.
- **Base `nycode` auditada**: worktree limpa `~/source/nycode-audit-pi-ext` (ramo `docs/pi-extensoes-vs-nycode`, `origin/main` SHA `34ac275fc223f573a27f8d7efafa2ffb53bbed1c`, `58` extensões embutidas, `9` grupos de `resources/` e camada pessoal `~/.nycode/agent` inventariada estruturalmente sem credenciais).
- **Índice `codegraph`**: sincronizado em `~/source/nycode` (`5.726` arquivos, `115.975` nós, `440.472` arestas) e consultado em `13` frentes via `codegraph explore` antes de `rg`.
- **Coleta multi-fonte (Fase 0)**: `2.711` pacotes npm únicos vistos, `600` na galeria `pi.dev/packages`, `145` repos GitHub e `2.492` refs npm nas listas `awesome-pi`, `216` enriquecidos com downloads `1m` (`2026-10-30:2026-11-28`) e `3m` anteriores (`2026-08-01:2026-10-29`, `87/87` scoped via API oficial), `427` repositórios via GitHub GraphQL (`commits_90d` desde `2026-08-31`), `238` ocorrências HN Algolia, mais todos os **11 MCPs** (`Perplexity` 1º — falhou por cookie expirado e foi documentado; `Brave`, `Exa`, `Keenable`, `Octen`, `Parallel`, `You.com`, `Nimble`, `Firecrawl`, `context7` e `package-version-check` responderam `OK`).
- **Ranking e normalização (Fase 1)**: `367` válidos → `315` após `1/família (autor/suíte)` (`52` colapsados, `72` excluídos/revisão CI-bot) → **Top 100** ranqueados por `0,25*D + 0,10*G + 0,25*S + 0,15*A + 0,10*P + 0,15*M`, validados sob `5` regimes de sensibilidade (`rho = 0,8261..0,9469`, sobreposição `22..27/30`).
- **Auditoria read-only e segurança (Fase 2)**: `31` pacotes baixados via `npm pack --ignore-scripts` em `~/source/pi-ext-ref/`, vetados com `presente-de-grego` (`grego.py --json`) **antes** da leitura de código, reconciliados `100%` com `tar -tzf` e auditados em [fichas/](fichas/).

## 2. Resumo Executivo e Contagens

### 2.1 Contagem nas 31 Extensões Auditadas (`Top 30` + Vaga `edit`)

| Por Ação (31 extensões) | Qtd. | Por Classe (31 extensões) | Qtd. |
|---|---:|---|---:|
| `ADOTAR ideia (clean-room)` | **13** | **Classe A** (`0` tok/turno, sem tocar prompt/schema/loop, sem dep nova) | **9** |
| `MELHORAR existente` | **13** | **Classe B** (toca prompt/schema/loop/tool_result ou dep nova; exige eval) | **18** |
| `ADICIONAR capacidade` | **2** | **Classe C** (pior, já coberto melhor, inseguro ou fora de escopo) | **4** |
| `APROVEITAR código` (cópia direta com licença) | **0** | | |
| `JÁ COBERTO MELHOR` | **1** | | |
| `REJEITAR` | **2** | | |
| **Total** | **31** | **Total** | **31** |

*Nota sobre `APROVEITAR código = 0`: nenhuma das 31 extensões justifica cópia literal de código — todos os ganhos são mais limpos, seguros e enxutos em implementação clean-room sobre os primitivos já existentes no `nycode` (e várias extensões populares possuem licenças não-OSI, cláusulas de atribuição não-padrão, ausência de `LICENSE` físico no tarball, binários pré-compilados sem proveniência ou falhas graves de segurança).*

### 2.2 Contagem nos Documentos Consolidados de Oportunidades e Rejeitados

| Conjunto consolidado | Contagem | Referência |
|---|---:|---|
| **Achados Classe A** (`01` a `09`, custo `0` tokens/turno) | **9** | [backlog.md](backlog.md) e `achados/01..09` |
| **Achados Classe B** (`10` a `20`, exigem eval pareado) | **11** | [backlog.md](backlog.md) e `achados/10..20` |
| **Rejeitados / Já Cobertos Melhor — Classe C** (`C-01` a `C-18`) | **18** | [rejeitados.md](rejeitados.md) |

### 2.3 Principais Vulnerabilidades Reais Encontradas na Leitura de Código (`presente-de-grego`)

A leitura linha a linha evitou copiar ou recomendar pacotes com altos downloads mas falhas críticas:

- `betterwright` (`C-02`): bypass automatizado de CAPTCHA/Turnstile, injeção de processo Chrome Windows (`rookie-cookies`), sensor CDP capturando senhas por padrão, `vault.key` em texto puro, OAuth spoofing e bind `0.0.0.0`.
- `pi-antigravity` (`C-04`): `CLIENT_ID`/`CLIENT_SECRET` desktop em `atob`, spoofing de `User-Agent`, ofuscação de prompt (`TOS_VIOLATION`), sobrescrita sem lock de `auth.json` e mutação de `~/.gemini/antigravity-cli/settings.json`.
- `pi-web-access` (`C-07`): DOM XSS no Curator (`curator-page.ts:1611-1624`), leitura arbitrária via symlink `README.md` (`github-extract.ts:770-784`), extrator de cookies/keychain/DPAPI (`chrome-cookies.ts:491-542`) e `proxy` sem SSRF check.
- `@tintinweb/pi-subagents` (`C-12`): escape de `node:vm` na thread principal em `renderCall` (`src/workflow/meta.ts:250-251`) e `sh -c` herdando `process.env`.
- `@howaboua/pi-codex-conversion` (`C-18`): `24` binários Rust pré-compilados (`58,47 MB`, `18` sem proveniência) e servidor LAN HTTPS em `0.0.0.0:43120` sem autenticação permitindo injeção de prompt via `POST /api/send`.
- `pi-lens` (`C-10`): auto-download de `28` binários `/releases/latest` sem verificação SHA-256 (`dist/chunk-4DQA2IHL.js:3008-3203`).

## 3. Top 10 Oportunidades Priorizadas para o `nycode`

1. **[Achado 03 (`Classe A`)](achados/03-guard-git-destrutivos-e-segredos-bash.md)** — Fechar lacunas no `guard/` (`git stash drop/clear`, `git restore`, `git switch -f`, `git worktree remove --force`, `git reflog delete`, `.git/`, `readDenied` em `Bash`, one-liners `python -c`/`node -e` e `ruleId`/`explain`). Origem: `cc-safety-net` + `@opengsd/gsd-core`.
2. **[Achado 06 (`Classe A`)](achados/06-subagente-cache-short-toctou-e-scratch.md)** — `cacheRetention: "short"` em subagentes efêmeros (`-50%` cache-write), short-circuit visual em `NYCODE_SUBAGENT=1`, rechecagem `modeEpoch` anti-TOCTOU no `gate.ts`, `session-scratch` por PID e `abort-recovery`. Origem: `pi-dynamic-workflows` + `gentle-pi` + `pi-subagents`.
3. **[Achado 04 (`Classe A`)](achados/04-memoria-scanner-escrita-e-standing.md)** — Scanner de escrita em `extensions/memory/` bloqueando Unicode invisível/BiDi, prompt injection e 20 padrões de segredos + `STANDING.md` somente-usuário. Origem: `pi-hermes-memory`.
4. **[Achado 05 (`Classe A`)](achados/05-mcp-ordenacao-cache-override-e-redacao.md)** — Ordenação determinística de slots MCP preservando `cache_control`, supressão fail-closed de override inválido, strip de credenciais em URL e redator pós-ANSI antes de gravar spills. Origem: `pi-mcp-extension` + `pi-mcp-adapter` + `pi-agent-browser-native`.
5. **[Achado 01 (`Classe A`)](achados/01-context-view-diagnostico-observacional.md)** — Evoluir `/context` (`context-usage/index.ts`) com mapa proporcional (`Window`/`Fit`) e `/context injections` observe-only com redação e `0` tokens no LLM. Origem: `pi-context-view`.
6. **[Achado 02 (`Classe A`)](achados/02-btw-streaming-overlay-e-handoff.md)** — Evoluir `/btw` (`extensions/ui/btw.ts`) com streaming, conversa contínua, largura total para cópia limpa (`Alt+w`), `Esc` em 2 estágios e `/btw:tangent|inject|summarize`. Origem: `pi-btw`.
7. **[Achado 14 (`Classe B`)](achados/14-goal-verify-command-e-auditor-isolado.md)** — Pré-verificação determinística trust-gated (`Verify command`, SHA-256 `0600`) antes do juiz LLM no `/goal`, caps `maxGoalMinutes`/`maxIdleTurns` e modo auditor read-only. Origem: `pi-goal-x`.
8. **[Achado 13 (`Classe B`)](achados/13-lsp-honestidade-budget-e-acoes.md)** — Contrato de honestidade `verdict` no `lsp/`, `HOOK_WALL_BUDGET_MS` com entrega tardia e ações `rename`/`codeAction`/`implementation`/`typeDefinition`/`callHierarchy`. Origem: `pi-lens`.
9. **[Achado 10 (`Classe B`)](achados/10-web-extracao-cache-e-busca-plugavel.md)** — Evolução clean-room do módulo `web` sobre o `httpFetch` DNS-pinned existente: Readability/Markdown, limpeza de `data:` URIs, cache `O_NOFOLLOW`/`0o600` paginado e busca plugável enxuta. Origem: `pi-web-access`.
10. **[Achado 11 (`Classe B`)](achados/11-context-mode-fts5-pos-tool-result.md)** — Indexação pós-`tool_result` grande em `node:sqlite` FTS5 duplo (`porter`+`trigram`+RRF) + bloco estruturado `<context_mode_state>` (<= 2 KB) pós-compactação. Origem: `context-mode` (clean-room).

## 4. Índice Completo dos Documentos

| Documento | Conteúdo |
|---|---|
| [ranking.md](ranking.md) | Top 100 candidatos, fórmula e pesos, normalização `1/família`, `52` colapsados, `72` exclusões/anomalias CI-bot, vaga `edit` e análise de sensibilidade em `5` regimes |
| [categorias.md](categorias.md) | Mapa das `14` categorias: extensões Pi → cobertura atual no `nycode` (`arq:linha`) → diagnóstico |
| [matriz.md](matriz.md) | Matriz comparativa completa em `12` colunas para todas as `31` extensões auditadas |
| [backlog.md](backlog.md) | Backlog priorizado (`9` Classe A primeiro, depois `11` Classe B por Benefício/Custo) |
| [plano-execucao.md](plano-execucao.md) | Ondas de execução futura, diagrama Mermaid de dependências e fatiamento em `17` PRs atômicos |
| [rejeitados.md](rejeitados.md) | Todos os `18` itens Classe C (`4` extensões integrais + `14` sub-arquiteturas descartadas) com `arq:linha` |
| [fontes.md](fontes.md) | SHAs, `codegraph`, resumo `presente-de-grego`, todos os `11` MCPs (queries, URLs, exclusivos e falhas), `o200k_base` e lacunas |
| `fichas/` (`31` arquivos) | Fichas técnicas individuais [01](fichas/01-pi-subagents.md) a [31](fichas/31-howaboua-pi-codex-conversion.md) com prova de leitura, trechos, vetting e veredito |
| `achados/` (`20` arquivos) | Especificações completas + planos de eval: Classe A ([01](achados/01-context-view-diagnostico-observacional.md) a [09](achados/09-edit-fila-ordenada-git-locks-e-sse.md)) e Classe B ([10](achados/10-web-extracao-cache-e-busca-plugavel.md) a [20](achados/20-modo-servidor-acp-e-ponte-cli-externo.md)) |
| [dados/](dados/) | Conjuntos derivados datados (`2026-11-29-*`): ranking, sensibilidade, vetting, famílias, exclusões, métricas GitHub/npm e resumo MCP; os dumps brutos ficaram fora do repositório (SHA-256 em [fontes.md](fontes.md)) |

## 5. Lacunas e O Que Não Foi Lido

- **Perplexity MCP offline** (sessão/cookie expirado nos 3 testes) e **Reddit `search.json` bloqueado sem OAuth**: mitigados pelos 8 demais MCPs web + `context7` + `package-version-check` + HN Algolia + APIs oficiais ([fontes.md](fontes.md)).
- **`69` pacotes do ranking (`#31..#100`, exceto `#59` vaga `edit`)**: ranqueados por metadados/manifesto/API sem download de tarball.
- **Dentro dos `31` tarballs**: excluídos da leitura linha a linha apenas cópias compiladas redundantes em `dist/` quando `src/` TS está presente, `.d.ts`, binários/imagens/`.wasm`/`.map`, lockfiles, suites de teste de terceiros, `991` YAML de regras em `pi-lens`, `261` gerados em `plannotator`, `694` templates Markdown em `@opengsd/gsd-core` e bundles JS minificados auxiliares (todos reconciliados em 2026-11-29-inventario-extensoes.json e detalhados em cada ficha).
- **Runtime/Evals**: zero instalação, compilação ou execução de extensões; zero chamadas pagas de eval.

## 6. Comandos de Verificação

```bash
python3 scripts/check-refs.py
python3 scripts/ci/lint/criterio2/criterio2.py --root .
python3 scripts/ci/lint/core_scope.py
bash scripts/check-leaks.sh --tree
python3 bench/run.py affects --base origin/main --head HEAD
git diff --stat origin/main...HEAD -- . ':!docs/audits/pi-extensoes-vs-nycode'
```
