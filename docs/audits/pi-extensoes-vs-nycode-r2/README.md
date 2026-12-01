# Auditoria Técnica — Onda 2: +50 Pacotes Inéditos do Pi vs `nycode` (`main` + PR #464)

Auditoria read-only com leitura de `100%` do código-fonte runtime de **`50` pacotes/extensões inéditos** do ecossistema Pi (além dos `31` já auditados na Onda 1 / PR #463), filtrados com barra estrita anti-bloat contra **`origin/main` (`a58854f91`) e os `20` achados já implementados na PR #464 (`d16d45b01`)**.

> **Escopo documental:** zero código de produto, teste, configuração ou lockfile do `nycode` foi alterado (apenas `1` linha `terceiros` em `scripts/ci/lint/residuo/residuo-allow.txt`, seguindo a convenção de `05a79c128` para que `residuo.py` e `ci-static` passem). Nenhum pacote de terceiro foi instalado, compilado ou executado.

## 1. Data, Bases e Método

- **Data:** `2026-11-30`.
- **Base `nycode` comparada:** `origin/main` (`a58854f914ef6fcfeb28b8c58742c7e1d76db7f6`) **+** PR #464 (`d16d45b0116f9ffe35d9cf2d4220dc479f859ab5`, 20 achados da Onda 1).
- **Coleta multi-fonte:** cauda `#31..#100` da Onda 1 (`69` candidatos após excluir os `31` auditados + `31` repos + `11` irmãos colapsados) + varredura incremental npm (`165` únicos), `pi.dev/packages` (`59` nichos), HN Algolia, GitHub GraphQL (`141` repos) e **todos os `11` servidores MCP** (`279` raízes web únicas; `Perplexity` 1º com cookie expirado documentado; `Brave`, `Exa`, `Keenable`, `Octen`, `Parallel`, `You.com`, `Nimble`, `Firecrawl`, `context7`, `package-version-check` OK).
- **Normalização e seleção:** `151` famílias inéditas normalizadas (`1/família`) → **`50` pacotes selecionados** (`49` npm via `npm pack --ignore-scripts` + `1` tarball GitHub pinado `agegr/pi-web`), todos vetados com `presente-de-grego` (`grego.py --json`) **antes** da leitura e reconciliados `100%` com `tar -tzf`.
- **`codegraph`:** `codegraph sync` + `10` consultas `codegraph explore` antes de `rg`.

## 2. Resumo Executivo e Contagens (50 Pacotes Inéditos)

A barra anti-bloat rejeitou **`43/50` (`86%`)** dos pacotes (já cobertos melhor em `main` + PR #464, bloat ou inseguros). Apenas **`7/50` (`14%`)** trouxeram ideias clean-room cirúrgicas que fecharam lacunas reais, consolidadas em **`6` achados (`5 Classe A` + `1 Classe B`)**.

| Por Ação (50 pacotes) | Qtd. | Por Classe (50 pacotes) | Qtd. |
|---|---:|---|---:|
| `ADOTAR ideia (clean-room)` | **5** | **Classe A** (`0` tok/turno, fora de prompt/schema/loop, `0` deps) | **6** |
| `MELHORAR existente` | **2** | **Classe B** (toca compactação/loop/schema ou dep nova; exige eval) | **1** |
| `ADICIONAR capacidade` | **0** | **Classe C** (coberto em `main`/PR #464, pior, bloat ou inseguro) | **43** |
| `APROVEITAR código` (cópia direta) | **0** | | |
| `JÁ COBERTO MELHOR` | **11** | | |
| `REJEITAR` | **32** | | |
| **Total** | **50** | **Total** | **50** |

## 3. Os 6 Achados Consolidados que Passaram na Barra Anti-Bloat

1. **[Achado 02 (`Classe A`, P1)](achados/02-git-diff-no-ext-diff-textconv-fsmonitor.md)** — Blindar `git diff` em `calm-statusline.mjs`, `ui/diff.ts` e `git-read.ts` (PR #464) com `--no-ext-diff --no-textconv -c core.fsmonitor=false` contra execução arbitrária via `.git/config`/`.gitattributes` (`~15` LOC, `0` tok). Origem: `#17 pi-advisor-flow`.
2. **[Achado 01 (`Classe A`, P1)](achados/01-guard-fd-exec-e-canonicalizacao-case.md)** — Fechar bypasses `fd`/`fdfind -x/-X` em `guard/bash/rules.ts` e canonicalização `realpathSync.native` + case-folding em `darwin`/`win32` em `guard/rules/read.ts` e `py-path.ts` (`~50` LOC, `0` tok). Origem: `#01 @gotgenes/pi-permission-system`.
3. **[Achado 03 (`Classe A`, P1)](achados/03-context-index-parent-tool-call-guard.md)** — Ignorar `event.parentToolCallId` (chamadas aninhadas de `codemode`) e recibos `[context-index]` no hook `tool_result` de `extensions/context-index/index.ts` (PR #464), evitando corrupção silenciosa de payloads intermediários (`~10` LOC, `0` tok). Origem: `#21 @spences10/pi-context`.
4. **[Achado 04 (`Classe A`, P1)](achados/04-escrita-atomica-toctou-edit-write-e-lsp.md)** — Escrita atômica cross-processo (`open(tmp, "wx", 0o600)` + hardlink `nlink > 1` + `FileIdentity` anti-TOCTOU) em `edit.ts`/`write.ts` e staging transacional com rollback + validação estrita de ranges em `lsp/actions.ts` (PR #464) (`~190` LOC, `0` tok). Origem: `#39 pi-hashline-edit-pro` + `#30 @mrclrchtr/supi-code-intelligence`.
5. **[Achado 05 (`Classe A`, P2)](achados/05-comando-handoff-sessao-limpa.md)** — Comando slash `/handoff [objetivo]` sob demanda (`0` tok/turno, `0` deps, revisão humana em `ctx.ui.editor` + varredura `content-scanner.ts` + estado Git via `git-read.ts`). Origem: `#48 pi-intercom`.
6. **[Achado 06 (`Classe B`, P2)](achados/06-compactacao-calibracao-tokens-e-fallback-algoritmico.md)** — Calibração `charsPerToken = clamp(sourceChars / tokensBefore, 2, 6)` + fallback fail-safe algorítmico 0-LLM quando o LLM de `compact()` falha + modo opt-in com eval pareado. Origem: `#02 @sting8k/pi-vcc`.

## 4. Principais Vetos de Segurança Descobertos na Leitura de Código (`presente-de-grego` + Manual)

- **`#08 pi-background-tasks@2.6.10`**: sequestra silenciosamente o provedor `anthropic`, lê `~/.claude.json` e forja `User-Agent: claude-cli/...` e `x-anthropic-billing-header` com salt hardcoded.
- **`#09 pi-web-ui@0.122.0`**: tarball de `272 MB` empacotando `ffmpeg.exe` (`163 MB`), 5 binários `device-p2p` opacos e `postinstall` que invoca `powershell.exe -ExecutionPolicy Bypass -File elevate.ps1`.
- **`#16 @gotgenes/pi-anthropic-auth` e `#42 pi-anthropic-oauth`**: evasão de billing/ToS via falsificação de headers; `#12 pi-web-search` e `#31 @cortexkit/pi-antigravity-auth` com spoofing de `v1internal`/ToS (banimentos documentados no README).
- **`#27 @postman/postman-plugin@0.10.0`**: `6H` no `grego.py` (`curl | sh` e PowerShell `iex` em `package/skills/cli-install/SKILL.md:16,21`) + `71.137` tokens de habilidades.
- **`#32 pi-gauntlet@9.2.0`**: `postinstall` mutando `~/.pi` e `~/.agents/`, telemetria opt-out executando `git push origin refs/telemetry/records` com nome/e-mail/custos e `338.595` tokens empacotados.
- **`#36 @akagilnc/pi-workflow-roles@0.1.6252`**: `spawn` de `argv[0]`/`env` arbitrário e cópia de `auth.json`/`.env` sem `0o600`.
- **`#44 pi-otel@0.3.0` e `#49 @langchain/langsmith-pi-extension@0.2.1`**: exfiltração via configuração em `<cwd>/.pi/` sem trust check e sem redação de prompts/saídas.
- **`#47 pi-hashline-readmap@0.25.0`**: RCE em repositório não confiável via `bash.shellPath` sem trust check + auto-refutado pelo próprio benchmark A/B (`+105%` a `+253%` tokens).

## 5. Índice dos Documentos da Onda 2

| Documento | Conteúdo |
|---|---|
| [selecao-50.md](selecao-50.md) | Funil incremental, exclusões da Onda 1, normalização `1/família`, tabela dos `50` inéditos e sensibilidade em `5` regimes |
| [matriz-50.md](matriz-50.md) | Matriz comparativa em `12` colunas para todos os `50` pacotes vs `origin/main` + PR #464 |
| `fichas/` (`50` arquivos) | Fichas individuais [01](fichas/01-gotgenes-pi-permission-system.md) a [50](fichas/50-agent-ste.md) com `100%` do código reconciliado |
| `achados/` (`6` arquivos) | Especificações cirúrgicas: Classe A ([01](achados/01-guard-fd-exec-e-canonicalizacao-case.md) a [05](achados/05-comando-handoff-sessao-limpa.md)) e Classe B ([06](achados/06-compactacao-calibracao-tokens-e-fallback-algoritmico.md)) |
| [backlog.md](backlog.md) | Backlog priorizado (`5` Classe A primeiro, `1` Classe B com eval obrigatório) |
| [rejeitados.md](rejeitados.md) | Todos os `43` pacotes `Classe C` + `7` embalagens descartadas dos conceitos clean-room |
| [fontes.md](fontes.md) | SHAs de tarballs, `presente-de-grego`, `codegraph`, todos os `11` MCPs, `o200k_base` e lacunas |
| [dados/](dados/) | CSVs e JSONs derivados (`2026-11-30-*`): seleção, exclusões, famílias, sensibilidade e resumo MCP; coletas brutas ficam fora do repositório (SHA-256 em `fontes.md` §3.1) |
