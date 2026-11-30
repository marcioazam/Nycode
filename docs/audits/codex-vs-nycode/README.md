# Auditoria Técnica: Codex CLI (`rust-v0.172.0`) vs `nycode`

Comparação estrita baseada em leitura direta de código, citações `arquivo:linha` e medições determinísticas (`o200k_base`) entre o OpenAI Codex CLI (`openai/codex`, Apache-2.0, Rust em `codex-rs/`) e o `nycode` (TypeScript). Escopo **100% documental** em worktree dedicada — zero alterações em código, testes, prompts ou configurações do `nycode` e zero compilação ou execução de código do Codex.

## 1. Referências e Versões Analisadas

| Repositório | Caminho local | Ref / Tag | Commit SHA | Licença |
|---|---|---|---|---|
| `openai/codex` | `~/source/codex-ref` (clone raso read-only) | `rust-v0.172.0` (`fc3036dba44468096953f0e832f3fecd3adc0228`) | `3d86e43b075adeba2193ec5c22ac92f55afd82e6` | Apache-2.0 (`LICENSE:1-201`, `NOTICE:1-6`) |
| `nycode` | `~/source/nycode-audit-codex` (ramo `docs/codex-vs-nycode-100pct`) | `origin/main` (base pós-PR #453) | `a3a962ff509982ee99dc10d86055d7becbb98a4d` | Conforme raiz do repositório |

## 2. Resumo Executivo e Contagem `A / B / C`

- **Universo inventariado e lido 100% linha a linha**: **6,596** arquivos de código/prompt/teste inventariados em `codex-rs/`, `sdk/` e `codex-cli/` (`4,002` código, `72` prompt, `2,522` teste; `2,459,901` LOC), reconciliados 100% com os **10,473** arquivos rastreados em `git ls-files`. Na auditoria integral linha a linha ([prova-leitura-100pct.md](prova-leitura-100pct.md)), foram lidas sem truncamento **2,271** páginas do Codex (**4,252** arquivos válidos = `4,002` código + `72` prompt + `178` manifestos não-teste, `1,306,332` LOC) e **712** páginas do `nycode` (**1,768** arquivos válidos de produção e recursos sob `packages/`, `361,326` LOC), com `0` leituras parciais não recuperadas e `0` execuções shell nos auditores.
- **Total de frentes técnicas avaliadas**: **63** frentes concretas (`39` achados `A/B` + `24` rejeitados `C`):
  - **Classe A (`10` achados)** — ganho operacional/segurança/latência/disco imediato com **0 tokens extras**, sem alterar comportamento do modelo, prompts ou esquemas, e sem dependência nativa:
    1. `BoundOutput` (`-o`) e `exit(1)` em `--mode json` quando o turno falha ([01](achados/01-exec-bound-output-e-exit-json.md))
    2. Redação regex de segredos em texto livre para `crash-log.ts` e `bug-report.ts` ([02](achados/02-redacao-segredos-em-artefatos-locais.md))
    3. Sticky routing `x-codex-turn-state` + ordenação de campos JSON antes de `input` ([03](achados/03-sticky-routing-turn-state-e-ordenacao-json.md))
    4. Lock cross-processo de escritor + `.jsonl.zst` transparente em `node:zlib` ([04](achados/04-writer-lock-e-zstd-rollout.md))
    5. Cache do índice BM25 entre chamadas em `tool_search` ([05](achados/05-cache-indice-bm25-tool-search.md))
    6. Decodificação JWT Base64URL/UTF-8 (`atob()`) + escrita atômica `temp + fsync + rename` e lock `realpath` em `auth.json` e `settings.json` ([23](achados/23-jwt-base64url-e-escrita-atomica-auth-settings.md))
    7. Fechamento de 6 bypasses no guard/hooks (`updatedInput` pós-gate, `trap`, `powershell`, APFS case-insensitive + `.agents`/`.codex`/`.aws`, `continue: false` em `UserPromptSubmit` e `TOOL_NAMES` aliases) ([24](achados/24-fechamento-bypasses-guard-hooks-trap-powershell.md))
    8. Blindagem de subprocessos internos Git (`GIT_*` strip, `safe.bareRepository=explicit`, `hooksPath=/dev/null`, `fsmonitor=false`) e `cwd`/`PATH` no self-update ([25](achados/25-blindagem-git-interno-e-self-update.md))
    9. Resiliência RPC (`"null"` crash, `detachInput` antecipado, fila de sessão), `SIGINT` em `print-mode` e CAS atômico de turno ([26](achados/26-resiliencia-rpc-sigint-headless-e-cas-turno.md))
    10. Higiene TUI (`!` oculto em `[paste #N]`, cooldown/`drainInput` pré-confirmação, máscara `*` em segredos, OSC 8/0 contra escapes/bidi, `this.pastes`, clipboard WSL e DCS tmux) ([27](achados/27-higiene-tui-paste-wsl-tmux-osc-e-mascara.md))
  - **Classe B (`29` achados)** — mexem em segurança/sandbox OS, loop, compactação, transporte HTTP/WS/MCP, esquemas, hooks, SQLite, TUI rendering ou prompts; todos exigem eval pareada (`packages/evals/` ou `bench/` conforme [docs/bench/RUNBOOK.md](../../bench/RUNBOOK.md)) ou suíte de contrato antes da adoção:
    - **P1 (`9`)**: limpeza de ambiente `process.env` + `tree-sitter-bash` ([11](achados/11-parser-shell-treesitter-e-env-secrets.md)), sandbox OS `bwrap`+seccomp/Seatbelt ([06](achados/06-sandbox-os-bwrap-seccomp-seatbelt.md)), escalonamento in-turn `ToolOrchestrator` ([08](achados/08-escalonamento-in-tool-orchestrator.md)), poda + compactação em downshift de modelo ([10](achados/10-compactacao-podas-e-model-downshift.md)), capping 4-pass de schemas MCP + hash SHA de hooks ([19](achados/19-mcp-schema-capping-e-hook-trust.md)), gate `isProjectTrusted()` em `AGENTS.md` + `SettingsManager` fail-closed + `managed-settings` ([28](achados/28-trust-gate-agents-md-e-sanitizacao-settings.md)), remoção de `toolResult` órfãos + pré-checagem/pixel-bomb em imagens ([29](achados/29-limpeza-tool-result-orfaos-e-guardrails-imagem.md)), orçamento `2,500` tok/`HookOutputSpiller` + `Stop` agregado ([31](achados/31-orcamento-hooks-spill-concorrencia-e-stop-agregado.md)), segurança HTTP/OAuth/redirects + `.mcp.json` + visibilidade MCP ([32](achados/32-seguranca-mcp-oauth-plugins-e-limites-catalogo.md)).
    - **P2 (`15`)**: orçamento `<skills>`/`32 KiB` `AGENTS.md` ([16](achados/16-orcamento-skills-e-agents-md-markers.md)), `RwLock` + dispatch paralelo ([09](achados/09-execucao-hibrida-rwlock-e-streaming.md)), resiliência HTTP/WS, 401 `Reload -> Refresh`, `!cmd` assíncrono com TTL, CAs e identidade `ModelsStore` ([30](achados/30-resiliencia-http-ws-oauth-e-identidade-catalogo.md)), subagentes in-process/`fork_turns`/schema enxuto ([15](achados/15-subagentes-in-process-fork-turns-e-schema.md)), guardrails `skills` YAML/ciclos + paginação `memory`/`readBoard` ([33](achados/33-skills-reparo-yaml-limites-e-paginacao-memory-team.md)), regras declarativas de prefixo + `BANNED_PREFIX_SUGGESTIONS` ([34](achados/34-regras-prefixo-exec-e-banned-prefix-suggestions.md)), `--output-schema` em `-p` ([12](achados/12-exec-output-schema.md)), `token_budget` descendente no `/goal` ([18](achados/18-goal-token-budget-descendente.md)), política formal de retry + OTEL ([22](achados/22-otel-nativo-e-retry-policy-estruturada.md)), `nycode doctor` + `<stdin>`/UTF-16 ([35](achados/35-subcomando-doctor-passivo-e-enquadramento-stdin.md)), prewarm WS + busca fuzzy em memória ([21](achados/21-file-search-nucleo-prewarm-ws-e-retry-after.md)), memória automática opt-in em 2 fases ([17](achados/17-memoria-background-duas-fases.md)), resiliência SQLite `chord`/`durable` + staging de pacotes + logs `apps/p3` ([36](achados/36-resiliencia-sqlite-chord-durable-e-staging-pacotes.md)), `ReverseJsonlScanner`/`rg` + startup `Promise.all` + cache TTL updates ([37](achados/37-busca-cross-session-e-inicializacao-paralela.md)), guardrails TUI highlight/reflow/Kitty/tmux ([38](achados/38-guardrails-render-tui-highlight-reflow-e-kitty.md)).
    - **P3 (`5`)**: proxy de egresso + credential broker ([13](achados/13-proxy-egresso-e-credential-broker.md)), auto-revisor Guardian read-only ([14](achados/14-guardian-auto-reviewer.md)), pool PTY persistente `exec_command`/`write_stdin` ([20](achados/20-unified-exec-pty-persistente.md)), `apply_patch` Lark condicional a OpenAI ([07](achados/07-apply-patch-lark-freeform.md)), ergonomia `"Clear context"` no `plan-mode`, notificação em gate, sleep inhibitor e `x-codex-*` na status line ([39](achados/39-ergonomia-plan-clear-context-notificacao-sleep-e-rate-limits.md)).
  - **Classe C (`24` rejeitados)** — já cobertos melhor no `nycode` (`/rewind` vs `GhostCommit` retirado no Codex; `/btw`, `/recap` 0-token, `/diff`, `/code-review`, `/advisor`; QuickJS WASM `codemode`; hooks `Prompt`/`Agent`/`Http`/`UserBash`; juiz externo `Haiku` no `/goal`; JSONL único em árvore), proibitivos em tokens (prompts `4,365–5,070` tok), descontinuados (`SpawnCsv`), redundantes/UI cosmética (`C-17..C-23`), ou proprietários da nuvem/desktop/RPC remoto (`C-05`, `C-06`, `C-24`) ([rejeitados.md](rejeitados.md)).

## 3. Comparativo Medido de Tokens (`o200k_base`)

Medições exatas via `tiktoken` (`o200k_base`):

| Superfície | Codex (`rust-v0.172.0`) | `nycode` (`a3a962ff`) | Razão Codex / `nycode` |
|---|---|---|---|
| System prompt base completo | `4,365` tok (`default.md`) / `4,564` tok (`gpt_5_2_prompt.md`) / `5,070` tok (`gpt_5_1_prompt.md`) / `1,624` tok (`gpt-5.2-codex_prompt.md`) | `785` tok (interativo com `contract.md`) / `498` tok (sem contrato) / **`614` tok** (`headless-lean` em `-p`) | **`5.6×` a `7.4×` menor no `nycode`** |
| Bundle padrão de ferramentas | **`990` tok** (`exec_command` `334` + `write_stdin` `167` + `apply_patch` `252` + `update_plan` `160` + `view_image` `75`) | **`619` tok** (`read` `152` + `bash` `144` + `edit` `237` + `write` `84`) | **`1.6×` menor no `nycode`** |
| Edição (`apply_patch` vs `edit+write`) | **`252` tok** (`apply_patch.lark` = `173` tok) | `321` tok (`edit` `237` + `write` `84`) | Codex `-69` tok em schema |
| Subagentes (schema individual `subagent`) | Namespace separado por operação | **`680` tok** (`3,162` bytes; omitido em `-p` topo por `headless-lean`) | Ponto claro de enxugamento (`Achado 15`) |
| Tool search | `151` tok | **`95` tok** | `1.59×` menor no `nycode` |
| Templates auxiliares Codex | Guardian (`1,994` + `1,565`/`1,876` tok), `/goal` continuation (`1,223` tok), Code Mode preâmbulo+exec+wait (`~1,378` tok) | `/recap` (`0` tok), `/goal` avaliador externo compacto, `codemode` sob demanda | Custos evitados pelo `nycode` |

## 4. Índice dos Documentos da Auditoria

- [prova-leitura-100pct.md](prova-leitura-100pct.md) — prova mecânica auditável via transcrições reais + selos `SEAL_END` comprovando leitura integral sem truncamento de `100%` dos arquivos válidos (`4,252` Codex + `1,768` `nycode`), e índice completo das **15** tabelas arquivo-a-arquivo em `comparacao-codigo/`.
- [inventario.md](inventario.md) — resumo quantitativo, reconciliação `10,473 == git ls-files`, tabela por crate e links para as **13** partições em `inventario/*.md`.
- [censo.md](censo.md) e [censo-flags.md](censo-flags.md) — extração mecânica completa de `226` `FeatureSpec`, `31` subcomandos CLI, `68` slash commands TUI, `14` eventos de hook, `328` env vars `CODEX_*`/`OPENAI_*` e `281` métodos JSON-RPC do App Server.
- [matriz.md](matriz.md) — matriz comparativa completa em 9 colunas para todas as áreas estruturais auditadas.
- [backlog.md](backlog.md) — backlog priorizado (`10` Classe A primeiro, depois `29` Classe B por Benefício/Custo).
- [rejeitados.md](rejeitados.md) — os `24` itens Classe C descartados com `arquivo:linha` e justificativa objetiva.
- [fontes.md](fontes.md) — SHAs, vetting `presente-de-grego`, stats do `codegraph`, buscas web, URLs HTTP 200, metodologia `o200k_base` e lacunas.
- [STATUS.md](STATUS.md) — o que foi implementado nesta branch (`epic/codex-audit-improvements`) por achado, com evidência `arquivo:linha`, o que entrou pela metade e o que segue pendente.
- Achados individuais em `achados/` (`39` documentos):
  - **Classe A (`10`)**: [01](achados/01-exec-bound-output-e-exit-json.md), [02](achados/02-redacao-segredos-em-artefatos-locais.md), [03](achados/03-sticky-routing-turn-state-e-ordenacao-json.md), [04](achados/04-writer-lock-e-zstd-rollout.md), [05](achados/05-cache-indice-bm25-tool-search.md), [23](achados/23-jwt-base64url-e-escrita-atomica-auth-settings.md), [24](achados/24-fechamento-bypasses-guard-hooks-trap-powershell.md), [25](achados/25-blindagem-git-interno-e-self-update.md), [26](achados/26-resiliencia-rpc-sigint-headless-e-cas-turno.md), [27](achados/27-higiene-tui-paste-wsl-tmux-osc-e-mascara.md)
  - **Classe B (`29`)**: [06](achados/06-sandbox-os-bwrap-seccomp-seatbelt.md), [07](achados/07-apply-patch-lark-freeform.md), [08](achados/08-escalonamento-in-tool-orchestrator.md), [09](achados/09-execucao-hibrida-rwlock-e-streaming.md), [10](achados/10-compactacao-podas-e-model-downshift.md), [11](achados/11-parser-shell-treesitter-e-env-secrets.md), [12](achados/12-exec-output-schema.md), [13](achados/13-proxy-egresso-e-credential-broker.md), [14](achados/14-guardian-auto-reviewer.md), [15](achados/15-subagentes-in-process-fork-turns-e-schema.md), [16](achados/16-orcamento-skills-e-agents-md-markers.md), [17](achados/17-memoria-background-duas-fases.md), [18](achados/18-goal-token-budget-descendente.md), [19](achados/19-mcp-schema-capping-e-hook-trust.md), [20](achados/20-unified-exec-pty-persistente.md), [21](achados/21-file-search-nucleo-prewarm-ws-e-retry-after.md), [22](achados/22-otel-nativo-e-retry-policy-estruturada.md), [28](achados/28-trust-gate-agents-md-e-sanitizacao-settings.md), [29](achados/29-limpeza-tool-result-orfaos-e-guardrails-imagem.md), [30](achados/30-resiliencia-http-ws-oauth-e-identidade-catalogo.md), [31](achados/31-orcamento-hooks-spill-concorrencia-e-stop-agregado.md), [32](achados/32-seguranca-mcp-oauth-plugins-e-limites-catalogo.md), [33](achados/33-skills-reparo-yaml-limites-e-paginacao-memory-team.md), [34](achados/34-regras-prefixo-exec-e-banned-prefix-suggestions.md), [35](achados/35-subcomando-doctor-passivo-e-enquadramento-stdin.md), [36](achados/36-resiliencia-sqlite-chord-durable-e-staging-pacotes.md), [37](achados/37-busca-cross-session-e-inicializacao-paralela.md), [38](achados/38-guardrails-render-tui-highlight-reflow-e-kitty.md), [39](achados/39-ergonomia-plan-clear-context-notificacao-sleep-e-rate-limits.md)

## 5. O Que Não Foi Lido e Lacunas

1. **Excluídos explicitamente por regra e reconciliados**: `third_party/` (`94` arquivos), `codex-rs/vendor/` (`51` arquivos de empacotamento `bubblewrap`), schemas gerados (`1,161` arquivos), snapshots `.snap`/JSON/MD não-prompt (`2,240`), scripts/CI/docs fora do escopo (`331`), além de arquivos de teste puros sob `tests/` / `*.test.*` (catalogados no inventário e excluídos da leitura linha a linha conforme critério de código válido).
2. **Leitura 100% integral comprovada no restante**: todos os **4,252** arquivos válidos de código, prompt e manifestos de build do Codex (`1,306,332` LOC em `2,271` páginas) e todos os **1,768** arquivos válidos de produção e recursos do `nycode` sob `packages/` (`361,326` LOC em `712` páginas) foram lidos da linha 1 até a última linha sem truncamento e comparados arquivo a arquivo ([prova-leitura-100pct.md](prova-leitura-100pct.md)).
3. **Execução e runtime**: nenhum binário Rust do Codex foi compilado ou rodado, nem houve execução de provedores pagos no `nycode` ([fontes.md](fontes.md)).

## 6. Comandos de Verificação

```bash
cat docs/audits/codex-vs-nycode/inventario/*.md | grep -c '^| `'
python3 scripts/check-refs.py
python3 scripts/ci/lint/residuo/residuo.py --root .
python3 scripts/ci/lint/criterio2/criterio2.py --root .
bash scripts/check-leaks.sh --tree
git diff --stat origin/main -- . ':!docs/audits/codex-vs-nycode'
```
