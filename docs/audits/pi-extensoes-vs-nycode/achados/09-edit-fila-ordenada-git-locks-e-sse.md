# Achado 09 — Fila Ordenada em Edicoes, `GIT_OPTIONAL_LOCKS=0` e Resiliencia WS/SSE

- **Classificacao:** Classe A (concorrencia deterministica, higiene de locks Git e resiliencia de transporte; 0 tokens/turno)
- **Acao:** MELHORAR existente (`packages/coding-agent/src/core/tools/`, extensoes com probes Git e `packages/ai/src/api/`)
- **Prioridade:** P2
- **Tamanho:** P
- **Extensoes de origem:** `@howaboua/pi-codex-conversion` (`5.1.3`, licenca `MIT`, [31-howaboua-pi-codex-conversion.md](../fichas/31-howaboua-pi-codex-conversion.md)), `@opengsd/gsd-core` (`1.24.0`, licenca `MIT`, [22-opengsd-gsd-core.md](../fichas/22-opengsd-gsd-core.md)) e `pi-antigravity` (`0.16.0`, licenca `MIT`, [28-pi-antigravity.md](../fichas/28-pi-antigravity.md))

## 1. Problema e Trace Concreto no nycode

Tres pequenas fragilidades operacionais de concorrencia e transporte foram identificadas na comparacao com as extensoes auditadas:

1. **Risco de deadlock multi-arquivo e relatorio opaco de falha parcial (`packages/coding-agent/src/core/tools/file-mutation-queue.ts:32-61`, `edit.ts:65-72`):**
   - `withFileMutationQueue(filePath, fn)` serializa mutacoes por um unico caminho real (`file-mutation-queue.ts:32-61`). Nao existe um primitivo `withOrderedFileMutationQueues(paths, fn)` que canonicalize, deduplica e ordene lexicograficamente multiplos caminhos antes de adquirir locks encadeados — qualquer operacao multi-arquivo concorrente (ex.: `A -> B` em paralelo com `B -> A`) pode entrar em deadlock (como o proprio comentario de `extensions/memory/index.ts:212-215` ja alerta para o caso de dois arquivos). Alem disso, falhas parciais em lotes nao carregam um payload estruturado `partial_failure` separando arquivos/hunks ja aplicados dos alvos que falharam para releitura cirurgica.
2. **Probes Git read-only disputando `.git/index.lock`:**
   - Extensoes que fazem consultas Git somente leitura — como `extensions/ui/diff.ts:70,91` (`git diff`, `git ls-files`, `git rev-parse`), `extensions/git-checkpoint/index.ts:159` e `extensions/subagent/core/worktree.ts:19` — executam `git` sem `GIT_OPTIONAL_LOCKS=0`. Quando o usuario ou um subagente roda `git status`/`git diff` concorrente com `git commit`/`git add`, o Git tenta atualizar o index stat cache e colide em `.git/index.lock`.
3. **Resiliencia de transporte WS/SSE (`packages/ai/src/api/openai-codex-responses.ts:59,140-165,1321-1338`):**
   - `getRetryAfterDelayMs` (`openai-codex-responses.ts:140-165`) devolve um `delayMs` relativo a `Date.now()` (sujeito a salto de relogio de parede e sem combinacao monotonica quando varios 429 chegam em sequencia).
   - `WEBSOCKET_MESSAGE_TOO_BIG_CLOSE_CODE = 1009` (`openai-codex-responses.ts:59,1328-1330`) e apenas formatado na mensagem de erro em `extractWebSocketCloseError` em vez de pre-checar o limite de bytes UTF-8 antes do envio e acionar fallback automatico para SSE quando `1009` ocorre antes do primeiro frame de texto.
   - Leitores de stream SSE em `packages/ai/src/api/` nao aplicam uniformemente um watchdog separado para timeout de headers versus inatividade (stall) entre chunks no corpo SSE, podendo deixar turnos pendurados indefinidamente em quedas silenciosas de rede.

## 2. Como as Extensoes Pi Resolvem

- **`@howaboua/pi-codex-conversion@5.1.3`:**
  - `src/tools/apply-patch/tool.ts:135-146`: `withTouchedFileMutationQueues` coleta, resolve e ordena lexicograficamente todos os caminhos tocados antes de aninhar `withFileMutationQueue`, eliminando deadlocks por ordem invertida.
  - `src/tools/apply-patch/tool.ts:189-197,328-355,399-410`: retorna `status: "partial_failure"` listando explicitamente caminhos alterados e alvos falhos + dica de recuperacao para reler apenas o que falhou, convertendo em `isError: true`.
  - `UPSTREAM_SYNC.md:28-36,132-135`: pre-checagem de tamanho UTF-8 do frame WS antes de enviar, fallback imediato para SSE em fechamento `1009` antes do primeiro texto, e `Retry-After` convertido em deadline monotonico (`performance.now()`).
- **`@opengsd/gsd-core@1.24.0`:**
  - `hooks/gsd-worktree-path-guard.js`: define `GIT_OPTIONAL_LOCKS=0` em todos os probes Git somente leitura para nunca criar nem bloquear em `.git/index.lock`.
- **`pi-antigravity@0.16.0`:**
  - `src/stream/stream.ts:1540-1649`: separa `fetchWithHeaderDeadline` (prazo para receber cabecalhos HTTP) de `guardResponseBody` (watchdog reiniciado a cada chunk recebido do corpo SSE), encerrando streams zumbis com erro retryable claro.

### Essencial vs. Descartado

- **Essencial (adotar em clean-room):** `withOrderedFileMutationQueues` em `file-mutation-queue.ts`, contrato `partial_failure` estruturado para operacoes em lote, `GIT_OPTIONAL_LOCKS=0` em probes Git read-only das extensoes, e trio de resiliencia de transporte (`Retry-After` monotonico com `performance.now()`, pre-checagem UTF-8 + fallback `1009` -> SSE antes do primeiro texto em `openai-codex-responses.ts`, e watchdog de stall SSE em `packages/ai`).
- **Descartado:** os 24 binarios Rust (58,5 MB) e o servidor LAN sem auth de `pi-codex-conversion`, os `spawnSync` de `gsd-core`, e toda a camada de APIs `v1internal:*` / OAuth de `pi-antigravity`.

## 3. Beneficio, Custo e Riscos

| Dimensao | Impacto estimado |
| :--- | :--- |
| Tokens por turno (`o200k_base`) | **0 tokens** (melhorias puras de runtime, concorrencia e transporte) |
| Latencia no caminho critico | Nula em caminhos felizes; elimina travamentos indefinidos de streams SSE zumbis e reduz falhas espurias de `.git/index.lock` |
| Manutencao / LOC | ~250-350 LOC distribuidos em `file-mutation-queue.ts`, probes Git, e `packages/ai/src/api/` |
| Seguranca | Nenhuma superficie nova; previne corrupcao concorrente de arquivos e evita reaplicacao cega de edicoes parcialmente gravadas |
| Licenca / atribuicao | Implementacao clean-room inspirada em `@howaboua/pi-codex-conversion@5.1.3` (`MIT`), `@opengsd/gsd-core@1.24.0` (`MIT`) e `pi-antigravity@0.16.0` (`MIT`) |

Riscos operacionais: (1) watchdog de stall SSE curto demais abortar modelos com `thinking` demorado antes do primeiro chunk — mitigar configurando prazo generoso (ex.: 90-120 s de inatividade real sem nenhum evento/keepalive SSE, configuravel via `StreamOptions`) e tratando como erro recuperavel quando nenhum texto foi emitido; (2) aplicar `GIT_OPTIONAL_LOCKS=0` em comandos Git de escrita — mitigar aplicando exclusivamente no helper de probes read-only (`diff`, `status`, `rev-parse`, `ls-files`, `log`, `show`).

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a alterar ou criar

- `packages/coding-agent/src/core/tools/file-mutation-queue.ts` — adicionar `withOrderedFileMutationQueues<T>(filePaths, fn)` que resolve cada caminho via `getMutationQueueKey`, deduplica e ordena lexicograficamente (`a.localeCompare(b)` ou comparacao binaria `<`/`>` deterministica por code unit) antes de adquirir as filas em cadeia.
- `packages/coding-agent/src/core/tools/edit.ts` (e utilitario de lote se houver operacao multi-arquivo) — padronizar estrutura `PartialFailureDetails` para reportar `applied` vs `failed` com instrucao de releitura apenas dos alvos que falharam.
- `packages/coding-agent/src/extensions/_shared/project/git-read.ts` (ou helper compartilhado) + `extensions/ui/diff.ts:70,91`, `extensions/git-checkpoint/index.ts:159`, `extensions/subagent/core/worktree.ts:19` — passar `env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" }` em probes Git read-only.
- `packages/ai/src/utils/stream-watchdog.ts` — `guardSseStream(stream, { idleTimeoutMs, signal })` reiniciando timer a cada chunk lido e abortando com `StreamStallError` em silencio prolongado, mais `computeMonotonicRetryDeadline(headers, nowMonoMs, maxDelayMs)`.
- `packages/ai/src/api/openai-codex-responses.ts` — adotar deadline monotonico para `Retry-After`, checar `Buffer.byteLength(payloadJson, "utf-8") <= maxWsFrameBytes` antes do envio WS (roteando direto para SSE se exceder), cair automaticamente para SSE em fechamento `1009` ocorrido antes do primeiro frame de texto/tool, e acoplar `guardSseStream`.

### Contratos TypeScript (erasable TS, sem `any`, unioes tipadas por `kind`)

```ts
export type BatchEditOutcome =
  | { readonly kind: "ok"; readonly modifiedPaths: readonly string[] }
  | {
      readonly kind: "partial_failure";
      readonly modifiedPaths: readonly string[];
      readonly failedTargets: readonly { readonly path: string; readonly error: string }[];
      readonly recoveryHint: string;
    };

export type WsPreflightResult =
  | { readonly kind: "use-ws"; readonly utf8Bytes: number }
  | { readonly kind: "fallback-sse"; readonly reason: "payload-too-large" | "close-1009-before-output" };

export interface RetryDeadline {
  readonly monotonicMs: number;
  readonly delayMs: number;
}
```

### Testes

- `packages/coding-agent/test/core/tools/file-mutation-queue-ordered.test.ts` — duas corrotinas concorrentes adquirindo `[a, b]` e `[b, a]` concluem sem deadlock; caminhos duplicados/symlinks para o mesmo alvo sao deduplicados sem auto-deadlock.
- `packages/coding-agent/test/extensions/git-optional-locks.test.ts` — confirma `GIT_OPTIONAL_LOCKS=0` no ambiente de `collectChanges`/`loadDiff` e probes read-only.
- `packages/ai/test/stream-watchdog-and-codex-ws.test.ts` — `Retry-After` monotonico imune a ajuste retroativo de `Date.now()`, pre-checagem UTF-8 roteando direto para SSE, fallback de `1009` antes do primeiro texto (e nao apos texto ja emitido), e `guardSseStream` encerrando stream travado enquanto permite streams lentos com chunks periodicos.

## 5. Plano de Eval, Aceite e Rollback

- **Por que e Classe A (invariante de modelo):** correcoes puras de concorrencia, locks de filesystem e confiabilidade de rede/streaming; 0 tokens no prompt e comportamento identico para o LLM em execucoes nominais.
- **Verificacao deterministica:**
  1. `npm run check` limpo.
  2. Testes unitarios em `packages/ai` e `packages/coding-agent` via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/stream-watchdog-and-codex-ws.test.ts` e `test/core/tools/file-mutation-queue-ordered.test.ts`.
  3. `./test.sh` e `python3 bench/contract/speed.py`.
- **Criterios de aceite:**
  1. Teste de concorrencia cruzada `[a, b]` vs `[b, a]` (e symlink duplicado) em `withOrderedFileMutationQueues` passa 100% sem timeout.
  2. Probes Git read-only propagam `GIT_OPTIONAL_LOCKS=0`.
  3. Frame WS acima do teto UTF-8 ou close `1009` pre-output cai automaticamente para SSE; `Retry-After` usa relogio monotonico; stream SSE travado dispara `StreamStallError` no prazo configurado.
- **Rollback (two-way door):** alteracoes localizadas em helpers de fila, `env` de leitura Git e camada de transporte em `packages/ai`; reversao limpa sem impacto em formato de sessao ou ferramentas.
