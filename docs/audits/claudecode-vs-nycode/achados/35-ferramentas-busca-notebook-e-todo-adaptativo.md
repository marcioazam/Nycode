# Achado 35 — Enriquecer `grep`/`find`, Adicionar `notebook_edit` Sob Demanda e Tornar `todo` Adaptativo em Modelos 5+ (`−250` `o200k` tok)

## 1. Metadados

| Campo | Valor |
|---|---|
| **ID** | `35` |
| **Classe** | `B` (altera schemas/saídas de `grep` e `find`, adiciona ferramenta `notebook_edit` sob demanda/deferred e remove a ferramenta `todo` do prefixo interativo padrão em modelos de fronteira 5+) |
| **Prioridade** | `P2` |
| **Tamanho** | `M` |
| **Onda / PR proposto** | Onda 3 — PR 3.4 ([plano-execucao.md](../plano-execucao.md)) |
| **Ordem no Backlog** | 28 ([backlog.md](../backlog.md)) |
| **Dependências** | PR 1.1 (Achado 15 — enxugamento do prefixo ocioso), PR 1.2 (Achado 16 — `read` aprimorado) |
| **Exige ADR?** | Não (alinhamento incremental de ferramentas e otimização baseada em evidência medida no bench S8) |

---

## 2. O que o Claude Code faz (com evidência)

1. **`Grep` e `Glob` ricos quando habilitados (`https://code.claude.com/docs/en/tools-reference#grep-tool-behavior`, `#glob-tool-behavior`):**
   - `Grep` expõe `multiline` (`-U --multiline-dotall`), `output_mode` (`content` | `files_with_matches` | `count`), paginação (`offset` + `head_limit`), filtro por linguagem (`type` / `--type`), contexto assimétrico (`-A` / `-B` além de `-C`), e nunca varre `.git/`.
   - `Glob` ordena resultados por **`mtime` decrescente** (arquivos editados mais recentemente primeiro) e exclui `.git/`.
   - Em macOS/Linux/WSL, o Claude Code mantém `Glob` e `Grep` fora do toolset padrão (o modelo busca via `Bash`), ativando-os no Windows, via `--tools`/`--allowedTools` ou em subagentes read-only sem `Bash`.
2. **`NotebookEdit` dedicado para Jupyter (`.ipynb`) (`https://code.claude.com/docs/en/tools-reference#notebookedit-tool-behavior`):**
   - Edita células `.ipynb` estruturalmente (`replace` | `insert` | `delete`, `cell_id`, `cell_type: "code" | "markdown"`) garantindo JSON válido e preservando metadados/outputs das demais células; recusa `.ipynb` >100 MB ou células >256 KB.
3. **Omissão padrão de `Todo`/`Task*` em modelos de fronteira recentes (`CHANGELOG` `v2.1.233`; TS SDK `v0.3.268`; `tools-reference.md#task-tool-availability`):**
   - A partir de `v2.1.233` (e `v2.1.268+`), o Claude Code removeu `TaskCreate`, `TaskGet`, `TaskList`, `TaskUpdate` e `TodoWrite` do conjunto padrão em modelos de fronteira mais novos (Opus 4.8+, Sonnet 5+, Fable 5+, Mythos 5+) para economizar contexto, mantendo opt-in via `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`, `--tools` ou `--allowedTools`.
   - **Confirmação independente no benchmark do próprio `nycode` (`docs/bench/sota-2026-11-25.md:88-106`, especialmente `:100`):** no A/B da suíte difícil S8 (12 tarefas multi-módulo × 3 = 36 execuções em `nycode-todo-v1` + 36 em `nycode-todo-v2` = **72 execuções** com `claude-sonnet-5-5` e `todo` ligado), o agente chamou `todo` **0/72 vezes** (100% das chamadas foram `bash`).

---

## 3. Como o `nycode` faz (`arquivo:linha`)

Inspeção direta no snapshot `34ac275fc` + auditoria determinística `tiktoken`:

- **`core/tools/grep.ts:20-37,163-173`:**
  - Inativa por padrão (`DEFAULT_TOOL_NAMES = ["read", "bash", "edit", "write"]`, `packages/coding-agent/src/core/settings-manager.ts:93`), exatamente como o Claude Code faz em Unix.
  - Quando habilitada (`--tools +grep`, Windows ou subagentes sem `bash`), passa `["--no-config", "--json", "--line-number", "--color=never", "--hidden"]` (`:163`) **sem `--glob '!.git/'`** (podendo varrer arquivos dentro de `.git/`), e faltam `multiline`, `output_mode` (`content` | `files_with_matches` | `count`), `offset`, `type` (`--type`) e `beforeContext`/`afterContext` (`-B`/`-A`).
- **`core/tools/find.ts:26-33,187-249`:**
  - Também inativa por padrão (`settings-manager.ts:93`).
  - No caminho padrão `fd` (`:187`), passa `["--color=never", "--hidden"]` **sem `--exclude .git`** (enquanto o fallback `customOps?.glob` em `:129` exclui `**/.git/**`), e devolve resultados na ordem arbitrária de travessia do `fd` em vez de ordenar por `mtime` decrescente.
- **`notebook_edit` (`.ipynb`) ausente:**
  - Confirmado ausente em todo `packages/coding-agent/` (existem apenas referências de mapeamento de nome em `packages/ai/src/api/anthropic-messages.ts:126` e `extensions/hooks/internal/core-notes.ts:14,23,85`). Hoje editar um `.ipynb` exige manipular strings JSON escapadas via `edit` ou scripts Python ad hoc via `bash`.
- **`todo` sempre ativo no interativo para todos os modelos (`extensions/todo/index.ts:86-107,486-497`):**
  - Registrado incondicionalmente em toda sessão interativa (só cortado em `-p` por `headless-lean`).
  - Custo determinístico verificado (`tiktoken`): **`250` tokens `o200k_base` / `246` `cl100k_base`** (1.046 bytes) só no schema JSON wire da ferramenta, mais **`~115` tokens** em `<tools>` (`promptSnippet`, `:491`) e `<rules>` (3 `promptGuidelines`, `:492-496`), totalizando **~365 tokens** pagos em todo turno interativo mesmo em modelos 5+ que quase nunca a chamam (e até `+100` tokens por `stale-reminder` em `extensions/todo/stale-reminder.ts:43-49`).

---

## 4. Diferença concreta

| Item | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) | Proposta para o `nycode` |
|---|---|---|---|
| `grep` | `multiline`, `output_mode`, `offset`, `type`, `-A`/`-B`, exclui `.git/` | Só `pattern`, `path`, `glob`, `ignoreCase`, `literal`, `context`, `limit`; não exclui `.git/` (`grep.ts:163`) | Adicionar os 5 recursos + `--glob '!.git/'`, mantendo inativa no default Unix (`0` tok) |
| `find` | Ordena por `mtime` decrescente, exclui `.git/` | Ordem arbitrária do `fd`, sem `--exclude .git` (`find.ts:187`) | Adicionar `--exclude .git` + ordenação por `mtime` decrescente (`sortByMtime`, default `true`), mantendo inativa no default Unix (`0` tok) |
| `notebook_edit` | Built-in para `.ipynb` (recusa >100 MB / célula >256 KB) | Ausente | Nova ferramenta `notebook_edit` carregada **sob demanda / deferred** (`0` tok fora de projetos com `.ipynb`) |
| `todo` em modelos 5+ | Omitida por padrão em Opus 4.8+, Sonnet 5+, Fable 5+, Mythos 5+ (`v2.1.233`; opt-in `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`) | Sempre ativa no interativo (**250 tok** schema + ~115 tok guidelines), com `0/72` usos em S8 (`sota-2026-11-25.md:100`) | Desabilitar por padrão no interativo em modelos de fronteira 5+ (`todo.mode: "auto"`), mantendo ativa durante execução de plano (`plan-mode`) ou opt-in (`CLAUDE_CODE_ENABLE_TODO_TOOLS=1` / `todo.mode: "on"` / `--tools +todo`) |

---

## 5. Benefício

1. **Economia líquida de tokens no prefixo interativo (`−250` tokens de schema, até `−365` tokens totais com guidelines):** em sessões interativas com modelos de fronteira (Sonnet 5.5, Opus 5.5, Fable/Mythos 5.x, GPT-5.x), reduz o prefixo e elimina `stale-reminder` espúrios (`+100` tok cada), com respaldo direto da própria evidência `0/72` do `nycode` em S8 e da decisão do CC na `v2.1.233`.
2. **Buscas estruturadas muito mais econômicas quando `grep`/`find` estão ativas:** `output_mode: "files_with_matches"` ou `"count"` economiza milhares de tokens em buscas amplas em subagentes read-only ou no Windows; `--glob '!.git/'` e `--exclude .git` eliminam ruído de metadados git; `mtime` decrescente em `find` coloca os arquivos em edição no topo da lista.
3. **Edição confiável de notebooks `.ipynb` a custo zero fora de projetos Jupyter:** elimina corrupção de JSON em `.ipynb` sem pagar nenhum token de schema em repositórios que não contêm notebooks.

---

## 6. Custo (tokens/turno, latência, manutenção)

| Dimensão | Impacto estimado |
|---|---|
| **Tokens no perfil interativo (modelos 5+)** | **Economia líquida de `−250` tokens `o200k` no schema (`−365` tokens somando snippet e 3 guidelines)**; `0` tokens para `grep`/`find` (inativas por padrão) e `0` tokens para `notebook_edit` (deferred fora de projetos `.ipynb`) |
| **Tokens em projetos Jupyter (quando `notebook_edit` é carregada)** | `~185` tokens `o200k` apenas quando ativada via `tool_search`, presença de `.ipynb` ou `--tools +notebook_edit` |
| **Tokens no modo `-p` headless** | **`0` tokens** (`todo` já é cortada por `headless-lean`; `grep`/`find`/`notebook_edit` inativas/deferred) |
| **Latência** | Em `find`, `stat` paralelo para ordenar por `mtime` adiciona `<15 ms` para até 1.000 resultados (desativável se exceder `limit`). Em `grep` e `todo`, `0 ms` (ou leve ganho pela remoção do `stale-reminder`) |
| **Manutenção** | **Baixa/Média (`M`)**: mudanças autocontidas em `grep.ts`, `find.ts`, nova extensão/tool `notebook_edit` (~250 linhas) e regra de disponibilidade em `extensions/todo/index.ts` |

---

## 7. Riscos

1. **Quebra da sincronização `plan-mode` ↔ `todo` (`extensions/todo/plan-link.ts`):** quando o usuário aprova um plano no Plan Mode, as etapas do plano são espelhadas no widget de `todo`. **Mitigação obrigatória:** no modo `"auto"`, desabilitar apenas a exposição da **ferramenta `todo` para o modelo** em turnos comuns; manter o comando `/todos`, o widget de plano e a sincronização interna `plan-link.ts` 100% funcionais (ou reativar a ferramenta automaticamente durante execução de plano se `plan-mode` estiver executando).
2. **Usuários acostumados à lista automática de `todo` em sessões interativas longas:** alguns usuários gostam de ver o checklist sendo preenchido pelo modelo durante tarefas manuais. **Mitigação:** documentar opt-in imediato em 3 vias (`todo.mode: "on"` em `settings.json`, env `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` / `NYCODE_ENABLE_TODO=1`, ou `--tools +todo` e `/todos-widget`).
3. **Corrupção de `.ipynb` em escrita concorrente ou arquivos gigantes:** notebooks com outputs de imagem base64 podem ter dezenas de MB. **Mitigação:** serializar `notebook_edit` via `withFileMutationQueue`, usar escrita atômica (`atomicWriteFile`), recusar `.ipynb` >100 MB ou célula >256 KB, e preservar exatamente `nbformat`, `nbformat_minor`, metadados de kernel e `outputs` de células não alteradas.
4. **Latência de `stat` em `find` sobre diretórios muito grandes ou NFS:** ordenar por `mtime` exige `stat` nos caminhos retornados. **Mitigação:** aplicar `stat` apenas nos resultados dentro de `effectiveLimit` (máx. 1.000), com concorrência limitada (32) e fallback silencioso para ordem original se `stat` falhar ou se `sortByMtime: false`.

---

## 8. Nota de clean-room

`anthropics/claude-code` (`v2.1.332`) e `@anthropic-ai/claude-agent-sdk` (`v0.3.332`) são software proprietário (`© Anthropic PBC. All rights reserved.`, `LICENSE.md:1`). Nenhum código ou schema literal proprietário é copiado. As extensões de `grep.ts` (flags padrão do `ripgrep`), `find.ts` (`fd` + ordenação `mtime`), o editor estruturado de JSON Jupyter (`nbformat` padrão aberto) e a desativação adaptativa de `todo` em modelos 5+ (confirmada pela evidência do próprio `nycode` em `docs/bench/sota-2026-11-25.md:100`) são implementados em regime 100% clean-room.

---

## 9. Spec de execução

### 9.1 Arquivos a tocar

- `packages/coding-agent/src/core/tools/grep.ts`:
  - Adicionar parâmetros opcionais `multiline?: boolean` (`-U --multiline-dotall`), `output_mode?: "content" | "files_with_matches" | "count"` (default `"content"`), `offset?: number`, `type?: string` (`--type`), `beforeContext?: number` (`-B`), `afterContext?: number` (`-A`).
  - Adicionar `"--glob", "!.git/"` ao `args` base (`:163`).
  - Implementar paginação `offset` + `limit` e modos `files_with_matches` (`--files-with-matches`) e `count` (`--count`).
- `packages/coding-agent/src/core/tools/find.ts`:
  - Adicionar `"--exclude", ".git"` em `args` (`:187`).
  - Adicionar parâmetro opcional `sortByMtime?: boolean` (default `true`): executar `fsStat` em lote (concorrência 32) nos resultados coletados e ordenar por `mtimeMs` decrescente antes de truncar/retornar.
- `packages/coding-agent/src/core/tools/notebook-edit.ts` (novo) + registro em `core/tools/index.ts` e ativação deferred em `extensions/notebook-edit/index.ts` (ou `exposure: "deferred"`):
  - Parâmetros: `path`, `edit_mode?: "replace" | "insert" | "delete"` (default `"replace"`), `cell_id?: string`, `cell_index?: number`, `cell_type?: "code" | "markdown"`, `new_source: string`.
  - Guardas: `.ipynb` obrigatório, tamanho ≤ 100 MiB, célula ≤ 256 KiB, `withFileMutationQueue`, `atomicWriteFile`, preservação de formatação JSON (indent 1 ou original detectado) e de `outputs`/`execution_count` (limpa `outputs`/`execution_count` ao substituir código, preserva em markdown).
  - Carregamento sob demanda (`exposure: "deferred"`): `0` tokens quando o projeto não usa `.ipynb`; descoberto automaticamente via `tool_search`, `--tools +notebook_edit`, ou ativado quando o agente lê um arquivo `.ipynb`.
- `packages/ai/catalog/families/anthropic.ts` (e helper `isFrontierGen5PlusModel(model)` em `packages/coding-agent/src/extensions/todo/model-gate.ts`): detectar modelos de fronteira geração 5+ (Claude Opus 4.8+, Sonnet/Opus/Haiku/Fable/Mythos 5+, GPT-5+, Gemini 3+) de forma limpa sem acoplar strings soltas.
- `packages/coding-agent/src/extensions/todo/index.ts` e `stale-reminder.ts`:
  - Ler configuração `todo.mode: "auto" | "on" | "off"` (default `"auto"`, sobresscrito por `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` / `NYCODE_ENABLE_TODO=1` ou `--tools +todo`).
  - Em `"auto"`, quando o modelo ativo for fronteira 5+ e não houver plano ativo executando, omitir a ferramenta `todo` do conjunto ativo e suprimir suas `promptGuidelines` e `stale-reminder` (economizando **−250 tokens de schema / −365 tokens no prefixo**). Manter `/todos`, `/todos-widget` e a sincronização `plan-link.ts` intactos.
  - Em troca de modelo mid-session (`model_select`), reavaliar ativação via `setActiveTools` (em modelos com `inline-tools-2026-09-15`, sem quebrar cache!).
- `packages/coding-agent/src/core/settings-nycode-schema.ts` e `settings-defaults.ts`: adicionar `todo.mode?: "auto" | "on" | "off"`.

### 9.2 Contrato

```ts
// Extensão do schema de grep (core/tools/grep.ts)
export type GrepOutputMode = "content" | "files_with_matches" | "count";
// Novos campos opcionais em grepSchema:
// multiline?: boolean
// output_mode?: GrepOutputMode (default: "content")
// offset?: number (base 0, default: 0)
// type?: string (ex.: "ts", "py", "rust" -> rg --type)
// beforeContext?: number (-B)
// afterContext?: number (-A)

// Schema de notebook_edit (core/tools/notebook-edit.ts)
export interface NotebookEditInput {
   path: string;
   edit_mode?: "replace" | "insert" | "delete";
   cell_id?: string;
   cell_index?: number;
   cell_type?: "code" | "markdown";
   new_source?: string;
}

// Política adaptativa de todo (extensions/todo/model-gate.ts)
export type TodoToolMode = "auto" | "on" | "off";
export function shouldExposeTodoTool(options: {
   mode: TodoToolMode;
   modelId: string | undefined;
   planExecuting: boolean;
   explicitlyRequested: boolean; // --tools +todo ou env CLAUDE_CODE_ENABLE_TODO_TOOLS=1
}): boolean;
```

### 9.3 Passos de implementação

1. Enriquecer `core/tools/grep.ts` (`--glob '!.git/'`, `multiline`, `output_mode`, `offset`, `type`, `beforeContext`/`afterContext`) e `core/tools/find.ts` (`--exclude .git`, ordenação por `mtime`).
2. Implementar `core/tools/notebook-edit.ts` com escrita atômica, fila de mutação, validação de limites (100 MB / 256 KB) e exposição `deferred` (ativável automaticamente após leitura de `.ipynb` ou via `tool_search`).
3. Implementar `extensions/todo/model-gate.ts` e atualizar `extensions/todo/index.ts` + `stale-reminder.ts` para `todo.mode: "auto"` (desabilitando a ferramenta em modelos 5+ fora de execução de plano, com opt-in completo).
4. Atualizar teste de contagem de tokens do prefixo interativo confirmando economia real de **≥ 250 tokens `o200k`**.

### 9.4 Testes unitários e de integração

Execução via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run <arquivo>`:
- `packages/coding-agent/test/tools/grep-extended.test.ts`: testa `multiline`, `output_mode` (`content`, `files_with_matches`, `count`), `offset` + `limit`, `type: "ts"`, `-A`/`-B` assimétricos, e prova que arquivos em `.git/` nunca são retornados.
- `packages/coding-agent/test/tools/find-mtime-git.test.ts`: testa exclusão de `.git/` no caminho `fd` e ordenação estrita por `mtime` decrescente (tocando arquivos com timestamps distintos via `utimes`).
- `packages/coding-agent/test/tools/notebook-edit.test.ts`: `replace`/`insert`/`delete` por `cell_id` e por `cell_index`, preservação de JSON válido e metadados, erro limpo em `.ipynb` inválido, recusa >100 MB / célula >256 KB, e prova de `0` tokens no prefixo padrão fora de projetos Jupyter.
- `packages/coding-agent/test/harness/extensions/todo/adaptive-mode.test.ts`: valida `shouldExposeTodoTool` para Sonnet 5.5 / Opus 5.5 / Opus 4.8 (desligado em `"auto"`), Sonnet 4.6 / Haiku 4.5 (ligado em `"auto"`), override por `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` / `todo.mode: "on"` / `--tools +todo`, e preservação da integração `plan-link.ts` durante execução de plano.

### 9.5 Plano de eval (baseline vs candidato)

Seguindo `docs/bench/RUNBOOK.md`:
1. **Eval de notebooks `.ipynb` (`packages/evals/evals/notebook-edit.eval.ts`, faux provider):** valida edição multi-célula preservando integridade JSON e ativação sob demanda (`0` tokens em projeto não-Jupyter).
2. **Eval de busca com `grep`/`find` habilitadas (`packages/evals/evals/search-tools.eval.ts`):** valida redução de tokens de resposta usando `output_mode: "files_with_matches"` / `"count"` e precisão de `multiline`.
3. **Verificação de tokens determinística (`tiktoken o200k_base`):** confirmar redução de **−250 tokens** no bloco de schemas (e **~−365 tokens** no prefixo interativo total com `claude-sonnet-5-5`) e **0 tokens** de acréscimo de `notebook_edit`/`grep`/`find`.
4. **Gate de PR (`bench-pr`, fila única) + A/B opcional em S8:** executar `bench/tools/bench-pr.sh --pr <N>` contra `docs/bench/baseline-main` (`claude-sonnet-5-5`, sem rerodar `cc-vanilla`).
   - Meta quantitativa: `PASS` no gate sequencial (IC90 > −10 pp, custo ≤ 1,00× no interativo e ≤ 1,05× no `-p`, turnos ≤ 1,05×). Em S8, já temos a evidência gravada `docs/bench/sota-2026-11-25.md:88-104` de `0/72` chamadas a `todo` no `claude-sonnet-5-5`, sustentando a desativação padrão sem perda de acerto.

---

## 10. Critério de aceite

- `grep.ts` suporta `multiline`, `output_mode` (`content`|`files_with_matches`|`count`), `offset`, `type`, `beforeContext`/`afterContext` e sempre passa `--glob '!.git/'`.
- `find.ts` exclui `.git` no caminho `fd` e ordena resultados por `mtime` decrescente por padrão.
- `notebook_edit` edita `.ipynb` de forma atômica e segura (teto 100 MB / 256 KB por célula), custando **`0` tokens** fora de projetos Jupyter (`exposure: "deferred"`).
- `todo` fica desabilitada por padrão no interativo em modelos de fronteira 5+ (`todo.mode: "auto"`), comprovando economia de **≥ 250 tokens `o200k`**, mantendo opt-in via `todo.mode: "on"`, `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`, `--tools +todo`, e preservando `/todos` e `plan-mode`.
- `npm run check` limpo, `./test.sh` verde, cobertura ≥ 80% no diff (`scripts/ci/run-static.sh`) e `bench-pr` em `success`.

---

## 11. Rollback

- **Chaves de rollback imediato:** `todo.mode: "on"` (ou `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`) reativa `todo` em todos os modelos; `NYCODE_DISABLE_NOTEBOOK_EDIT=1` desativa o registro deferred de `notebook_edit`; `sortByMtime: false` desativa ordenação por mtime em `find`.
- **Reversão de código:** revert limpo dos commits do Achado 35 restaura o comportamento anterior de `grep.ts`, `find.ts` e `extensions/todo/` sem impacto em sessões persistidas (`nycode:todo` permanece compatível).
