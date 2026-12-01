# Ficha 28 — pi-better-harness (0.63.3)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-better-harness` (`0.63.3`)
- **Slug de auditoria**: `28-pi-better-harness`
- **Ranking / Score (R2)**: `#28` / `53.63` (categoria `subagentes-orquestracao`)
- **Repositório / Git HEAD**: `1aboveio/pi-better-harness` / `38ed031164`
- **Integridade do tarball**: `tarball_sha256: 356c48ddb613af1ee4907b17be05315592094a91d66dc69d7973264924809d71` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `496` arquivos no tarball / `496` extraídos (`438` arquivos de código, `124.845` LOC; `32` docs; `26` artefatos auxiliares). Distribuição por pasta: `node_modules/` (`388` arquivos de 5 pacotes bundlados: `pi-better-subagents`: 209, `pi-better-background-tasks`: 107, `pi-better-sandbox`: 33, `pi-better-goal`: 30, `pi-better-ssh`: 9), `extensions/` (`64` arquivos em 15 sub-extensões: `task-context`: 21, `harness-instructions`: 9, `settings`: 6, `supervisor`: 5, `minimal-output`: 4, `tool-call-guard`: 2, `native-compaction`: 2, `recap`: 2, `server`: 2, `project-context`: 1, `background-tasks`: 1, `sandbox`: 1, `subagents`: 1, `ssh`: 1, `goal`: 1), `lib/` (`37` arquivos incluindo UIs HTML/CSS/SVG/PNG), raiz (`4`), `bin/` (`3`).
- **Dependências npm**: `15` (`@xterm/xterm`, `marked`, `openai`, `proper-lockfile`, `shell-quote`, `smol-toml`, `tsx`, `ws`, `yaml`, `pi-better-server` + 5 `bundledDependencies` `pi-better-*`).
- **Lifecycle scripts**: `prepack` em `package.json:69` (`node ../../scripts/generate-harness-changelog.mjs && node ../../scripts/sync-shared-log-utils.mjs && node ../../scripts/stage-harness-dependencies.mjs`).
- **Base auditada**: `~/source/pi-ext-ref-r2/28-pi-better-harness/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: lidos `package.json`, `README.md` (1-220), `extensions/tool-call-guard/{index.ts,waits.ts}`, `extensions/supervisor/{index.ts,evidence.ts}`, `extensions/recap/index.ts`, `extensions/native-compaction/{index.ts,provider.ts}`, `extensions/execution-policy.ts`, `extensions/worktree-context.ts`, `extensions/project-context/index.ts`, `extensions/sandbox/index.ts`, `extensions/server/remote.ts`, `node_modules/pi-better-sandbox/index.ts` (1-120) e `node_modules/pi-better-goal/src/shared-stall-detector.ts` (1-69), além de reconciliação completa dos 496 arquivos e inspeção dos achados `grego.py`. Equivalentes lidos no `nycode`: `packages/coding-agent/src/core/resource-loader.ts:245-315`, `packages/coding-agent/src/extensions/run/{index.ts,detect.ts}`, `packages/coding-agent/src/extensions/subagent/`, `packages/coding-agent/src/extensions/goal/`, `packages/coding-agent/src/core/permissions/guard/decide.ts` e PR #464 (`compaction/layered-fold.ts`, `goal/{verify-command,caps}.ts`, `subagent/core/hardening/`, `plan-mode/latch/`).

## 2. Função, Arquitetura e Superfície Pi

`pi-better-harness` é um meta-pacote monolítico que empacota **15 extensões Pi** tentando reconstruir um harness completo em volta do Pi:

- **Entrypoints Pi (`package.json:19-36`)**: `sandbox`, `subagents`, `background-tasks`, `ssh`, `server/detach`, `server/remote`, `goal`, `task-context` (Goal & Todo + ledger), `project-context` (filtro de `AGENTS.md` em worktrees), `minimal-output` (TUI compacto), `tool-call-guard` (bloqueio de comandos bash de espera), `recap` (resumo via LLM quando ocioso), `supervisor` (revisão de escopo/stall via LLM), `settings`, `harness-instructions` (mais `native-compaction` para OpenAI `/responses/compact`).
- **Tools e Comandos**: `47` chamadas `registerTool` e `19` chamadas `registerCommand` registradas no bundle.
- **Hooks**: `34` tipos de eventos/streams interceptados, incluindo `before_agent_start`, `before_provider_request`, `context`, `tool_call`, `tool_result`, `session_before_compact`, `agent_end`, `agent_settled`, `user_bash`.

## 3. Trechos Técnicos Relevantes

Bloqueio de comandos de espera em foreground via regex simples (`extensions/tool-call-guard/waits.ts:18-48`):

```ts
const RULES: readonly { rule: RegExp; waitsOn: string }[] = [
  { rule: /\bgh\s+pr\s+checks\b[^\n]*--watch\b/, waitsOn: "a pull request's checks" },
  { rule: /\btail\s+-[a-zA-Z]*[fF]/, waitsOn: "a growing file" },
  { rule: /\bdocker\s+(?:logs|events)\b[^\n]*\s-f\b/, waitsOn: "a container's log stream" },
  { rule: /\bkubectl\b[^\n]*(?:--watch\b|\s-w\b)/, waitsOn: "cluster state" },
  { rule: /\b(?:until|while)\b[^\n]*\b(?:sleep|curl|gh\s|docker\s|kubectl\s|pg_isready)\b/, waitsOn: "a repeated external check" },
];
const SLEEP = /(?:^|[;&|(]\s*|\bsudo\s+)sleep\s+(\d+(?:\.\d+)?)/;
```

Por não usar lexer de shell, `RegExp.test(command)` gera falsos positivos triviais em strings entre aspas (ex.: `rg "tail -f" src/` ou `git commit -m "fix tail -f"`) e em `sleep > 3` legítimos de scripts de integração.

Compactação nativa proprietária OpenAI (`extensions/native-compaction/provider.ts:9-89`): chama `POST /responses/compact` via SDK `openai` (ou fallback `compaction_trigger` em `/responses`), produzindo blobs `encrypted_content` opacos restritos a uma única rota OpenAI e exigindo re-expansão manual (`archivedPrefix`) ao trocar de provedor ou modelo.

Deduplicação de contexto em linked worktrees (`extensions/worktree-context.ts:144-157`): já existe de forma nativa e mais abrangente no `nycode` `origin/main` (`packages/coding-agent/src/core/resource-loader.ts:254-314`, `findShadowedContextFile`).

## 4. Vetting de Segurança

- **Resultado `grego.py`**: **`1` HIGH** (`npm-lifecycle-script`: `prepack` em `package.json:69` invocando `../../scripts/*.mjs` fora da raiz do pacote), `57` MEDIUM (`56 pi-extension-code` + `1 pi-package-manifest`), `1` LOW (`network-hosts`: `api.openai.com` em `extensions/native-compaction/provider.ts:47`, claim JWT `https://api.openai.com/auth`).
- **Inspeção manual**:
  - O `prepack` referencia scripts do monorepo ausentes no tarball (inofensivo na instalação por tarball npm, mas viola higiene de pacote e quebra `git:` installs).
  - O sandbox embutido (`node_modules/pi-better-sandbox/`) declara explicitamente no `README.md:154` que leituras e rede são irrestritas e que confinamento é apenas parcial por superfície.
  - `extensions/supervisor/index.ts:98-102` e `extensions/recap/index.ts:167` disparam chamadas extras de LLM em background usando credenciais ativas da sessão.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: **`43.024` tokens estimados** somando schemas das 47 tools e instruções de harness (`extensions/harness-instructions/` + `EXECUTION_POLICY_TEXT` injetado em `before_agent_start`) — custo severo por sessão/turno.
- **Latência**: alta (15 extensões carregadas, daemon `pi-better-server` compartilhado, chamadas LLM extras em `supervisor` e `recap`, WebSocket/xterm para servidor remoto).
- **Manutenção**: extrema (`124.845` LOC, 15 dependências incluindo `openai`, `@xterm/xterm`, `ws`, `tsx`, `proper-lockfile`, mais 5 pacotes internos bundlados).

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE`, `package.json:5`).
- **Viabilidade**: juridicamente livre, mas totalmente redundante com o core do `nycode`.

## 7. Comparação Direta vs nycode (main + PR #464)

| Capacidade | `pi-better-harness` 0.63.3 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Contexto em linked worktree | `extensions/worktree-context.ts:144-157` | Nativo em `packages/coding-agent/src/core/resource-loader.ts:245-314` (`findShadowedContextFile`) | Já coberto melhor no `nycode` |
| Subagentes | `node_modules/pi-better-subagents/` (209 arquivos) | `packages/coding-agent/src/extensions/subagent/` + PR #464 Achados 06 e 15 (cache short, anti-TOCTOU, deadline, ceiling, outbox, structured output) | Já coberto melhor no `nycode` |
| Tarefas em background | `node_modules/pi-better-background-tasks/` (107 arquivos) | `packages/coding-agent/src/extensions/run/{index.ts,detect.ts}` (tool `run` + detecção autenticada por nonce de `&`/`nohup`) | Já coberto melhor no `nycode` |
| Goals, Todo e Plan | `node_modules/pi-better-goal/` + `extensions/task-context/` | `extensions/goal/` + `extensions/todo/` + `extensions/plan-mode/` + PR #464 Achados 14 e 17 | Já coberto melhor no `nycode` |
| Compactação | `extensions/native-compaction/` (proprietário OpenAI, opaco, exige SDK `openai`) | PR #464 Achado 12 (`core/compaction/{layered-fold.ts,archive-store.ts}`: agnóstico de provedor, arquivo NDJSON imutável) | `nycode` (PR #464) superior e portável |
| Guard de comandos / sandbox | `pi-better-sandbox` (escrita parcial) + `tool-call-guard/waits.ts` (regex sem lexer, falsos positivos) | `core/permissions/guard/` (lexer próprio + PR #464 Achado 03) + `apps/p2/` sandboxes + timeout nativo no `bash` | Já coberto melhor no `nycode` |

## 8. Veredito, Ação e Classe

- **Veredito**: `JÁ COBERTO MELHOR`.
- **Ação**: Nenhuma alteração no `nycode`. `pi-better-harness` é um bundle monolítico de `124.845` LOC, `47` tools e `43.024` tokens cujo objetivo inteiro é reproduzir em extensões o que o `nycode` já oferece nativamente de forma mais enxuta, portável e endurecida (`resource-loader.ts` worktrees, `extensions/run/`, `extensions/subagent/`, `extensions/goal/`, `core/permissions/guard/`, e os 20 achados do PR #464).
- **Classe**: `C`.
