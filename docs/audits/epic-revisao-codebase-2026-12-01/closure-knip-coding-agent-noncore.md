# Fechamento knip — coding-agent fora de src/core

## Inventário

Escopo: `packages/coding-agent/**`, exceto `packages/coding-agent/src/core/**`. Baseline knip 6.49.0 em `a20f81a86`: 245 arquivos com achados no escopo; 5 arquivos não usados, 384 exports, 123 tipos e 2 exports duplicados. Dependências: 0.

| grupo | achados |
|---|---:|
| unused files | 5 |
| unused exports | 384 |
| unused types | 123 |
| duplicate exports | 2 |

## Diário

- 2026-12-05: brief e contrato lidos; baseline filtrado; `supervisor.mjs` e os quatro `test/manual-probes/*` identificados como carregados por caminho/documentados, candidatos a `entry` em `knip.json`, não remoção.
- 2026-12-05 (lane de fechamento, dona do `knip.json`): escopo alargado às sobras de todos os pacotes (`leftover-packages.txt`, 52 linhas). Re-medição final: **0 achados fora de `apps/`**.

## Achados

Resolvidos nesta lane:

- **Files (carregados por caminho/processo)**: todos viraram `entry` no `knip.json` com comentário nomeando o loader — manual-probes (4), export-html `scripts/*.js` (4, lidos como texto por `template-assets.ts`), `supervisor.mjs` (spawnado por `acp/process/process.ts`), `agent-bridge.ts` (env), `node-worker.ts` e `test-workers/worker.ts` (durable), `write-stored.ts`, `base-child.ts`, `rejection-order.ts`, conversation-view benchmark (chord), sondas live do ai (2), bench measurements do schema (5), bench/manual do tui (6). `revision-validator.ts` (chord): `ignore` com comentário apontando o README da layer delta. `vitest.stryker.config.ts`: `ignore` — é template copiado ao lado do vitest.config do coding-agent; no lugar de origem o import `./vitest.config.ts` não resolve (entry geraria unresolved import).
- **Seams de teste mortas** (zero uso em src/test/examples): deletadas `setMcpToolCaller` (metade de escrita da seam mcp-call — nada registra caller, ver risco abaixo), `hasAgentRunner`, `matcherCompileCount`+`resetMatcherCache` (+ contador `matcherCompiles`), `pendingScopedRuleCount` (+ estado write-only `pendingScopedRules` e suas 3 escritas), `setManagedClaudeMdPath` (+ override), `taskWithStartContext` (+ `TASK_ARGV_MAX_BYTES`); comentário em child.ts atualizado.
- **`EXTENSION_TIERS`** (duplicado): dono único `origin-and-policy.ts`, sem nenhum consumidor — re-export removido de `types.ts` e keyword `export` dropada (constante segue derivando o tipo `ExtensionTier`).
- **De-exportados** (uso só no próprio arquivo): `PrProvider` (pr-ref.ts), `ProviderChatModelConfig`/`ProviderImageModelConfig`/`ProviderClassifierModelConfig` (provider-model-layers.ts — os consumidores importam do barrel `core/extensions/types.ts`, que tem suas próprias cópias).
- **security-audit `.cjs`**: `shared-contract.cases.cjs` reescrito com destructuring estático (antes `module[name]` dinâmico, invisível ao knip) — mesmas asserções, 65 testes passam; removidos dos `module.exports` o que ficou sem uso: `collectFindingSemanticErrors` (validate-findings), `readFileWithinLimit`+`safeQuote` (validate-coverage-ledger, safeQuote era importado só para re-exportar).
- **`@public` intencionais**: `ToolArgs` (durable harness/types.ts → docs/suspendable/book.md), `Static`/`TSchema` (nycode-ai-extension-view.ts → docs/extensions.md), `CompatSchemasByApi` (ai compat-schema.ts — uso real cross-workspace via subpath `@nycode/ai/providers/compat-schema` em generate-references.ts, que o knip não resolve).
- **Deps**: `fast-check` 4.11.0 em devDependencies do durable; `esbuild` 0.28.2 (versão exata da raiz) em devDependencies do chord (peer opcional importado de fato em src/node/esbuild.ts); `npm install --package-lock-only --ignore-scripts` rodado. Deps do coding-agent não mudaram — sem regen do install-lock.
- `scanHere`/`buildHere` (chord) e o export default de `test-workers/worker.ts` (durable) resolveram sozinhos com os entries.
- Entrada obsoleta `scripts/preview-packages.mjs` (arquivo removido em bb78b403d) retirada do knip.json.

## Entradas necessárias em knip.json

Aplicadas nesta lane (ver diff do `knip.json`).

## O que não foi feito e por quê

- `apps/` (p2/p3/p4): fora do escopo — lane paralela de apps. Duplicate `BOARD_FACET`/`BOARD` (apps/p4) e o hint de `bench/compare/compare.ts` (apps/p4) ficam com ela.
- Risco/bug potencial reportado, não corrigido: **nada registra o caller da seam mcp-call** — `callMcpTool` (usado por claude-hooks/runners.ts para hooks `type: "mcp_tool"`) sempre rejeita com "no MCP server connected". Ou a extensão mcp nunca registrou, ou o registro foi perdido em refactor. Investigação fora do escopo knip.

## Verificação

- knip 6.49.0 re-medido: **0 findings fora de `apps/`** (unused files/exports/types/dependencies/unresolved duplicates — zero; restam apenas exports/types de apps/p2,p3,p4 e 1 hint de apps/p4).
- biome: limpo nos arquivos tocados (1 arquivo reformatado pelo --write: types.ts, value-export virou `export type` — todos os nomes restantes são tipos).
- tsc raiz: exit 0, 0 errors.
- vitest focado: coding-agent test/extensions/{claude-hooks,claude-rules,context-file-imports} 158/158; test/extensions/subagent + test/core/{extensions,providers,worktree} 828 pass + 1 skip; durable test/harness verde.
- `node --test` dos validators security-audit: 65 pass, 0 fail.
