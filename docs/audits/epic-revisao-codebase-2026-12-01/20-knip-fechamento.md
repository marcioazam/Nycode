# Lane knip-fechamento (exceto coding-agent)

Baseline: knip 6.49.0 em a20f81a86 (~/.local/state/nycode-epic/knip/knip.json).
Escopo: packages/{chord,ai,durable,schema,tui,agent,codemode,env,mcp,evals} + scripts/ raiz.
Não edito knip.json nem package.json deps (só recomendo). Duplicates: ambos em coding-agent, fora do escopo.

## Diário

- 2026-12-05 início: inventário extraído do knip.json para /tmp/knip-scope.json; uso por símbolo em /tmp/knip-usage.json.

## Contagens baseline (escopo)

| pacote | files | exports | types | deps |
|---|---|---|---|---|
| agent | 0 | 4 | 1 | 0 |
| ai | 2 | 30 | 10 | 0 |
| chord | 7 | 125 | 42 | 1 optional peer (esbuild) |
| codemode | 0 | 1 | 2 | 0 |
| durable | 1 | 23 | 4 | 1 unlisted (fast-check) |
| env | 1 | 1 | 0 | 0 |
| evals | 0 | 0 | 7 | 0 |
| mcp | 0 | 2 | 1 | 0 |
| schema | 5 | 11 | 1 | 0 |
| tui | 6 | 6 | 14 | 0 |
| scripts | 1 | 0 | 0 | 0 |

## Decisões por item

(preencher)

## Kept-with-reason

(preencher)

## Ripples / recomendações de config e deps

(preencher)
- mcp/codemode/env/agent/evals/schema exports+types: de-exportados (uso só interno no próprio arquivo; nenhum re-exportado pelo entry point público). agent: createCalculateToolWithUsage morto deletado (+import Usage). schema character-classes: tabela upstream TypeBox mantida íntegra, só de-export.
- files: env/test/fixtures/agent-bridge.ts carregado por path string (agent-shared.ts:17 resolve+spawn) -> knip entry, não deletar. scripts/ci/stryker/vitest.stryker.config.ts copiado por run-static.sh:275 -> knip entry. schema test/bench/measurements/*.ts (5) executados por path em test/bench/all.ts:32 -> knip entries.
- tui: 6 files (test/bench 2, test/manual 4) são ferramentas manuais rodadas por path (`node test/manual/...`, README:959-989) -> knip entries. Barrel pruning: calculateImageCellSize/ImageCellSize/ImageLineExtent/KittyImageMetadata/KittyImagePlacement removidos do barrel terminal-image.ts (não re-exportados por index.ts, zero uso); isPunctuationChar removido do barrel ansi-text e função morta deletada de character-classes.ts; demais exports/types de-exportados (uso interno).
- durable: node-worker.ts carregado por `new URL` em node.ts:29 -> knip entry. worker.ts default export = entry workerd (wrangler.jsonc main) -> keep-with-reason/ignore. ToolArgs documentado em docs/suspendable/book.md -> keep-with-reason. Demais de-exportados; re-export morto validateSqliteSchemaPrefix removido de storage/sqlite/schema/schema.ts.
- deps: durable precisa declarar fast-check 4.11.0 em devDependencies (test/storage/sqlite/storage/persistence-and-recovery.test.ts:8). chord: esbuild é optional peer real importado em src/node/esbuild.ts — adicionar a devDependencies ou ignore no knip.json.
- ai: 2 files sondas live manuais intencionais (documentadas em 06b-ai-test-layout.md) -> knip entries. Schemas de compat-schema.ts e model-schema.ts de-exportados (uso interno); MODEL_PROMPT_CACHE_RETENTIONS morto deletado; isCollected morto deletado; barrel reasoning-details sem type OpenAIEncryptedReasoningDetail. CompatSchemasByApi MANTIDO: uso real em coding-agent/scripts/generate-references.ts:6 via subpath @nycode/ai/providers/compat-schema (knip nao viu — investigar resolucao ou ignore).
- chord files: write-stored.ts (gerador de fixture, comentario de run), base-child.ts (spawnado por path em base-process.ts:86), rejection-order.ts (spawnado em attempt test:292), conversation-view benchmark 3 arquivos (bench manual) -> knip entries. revision-validator.ts: documentado no README da layer delta mas sem nenhum import -> keep-with-reason, orquestrador decide (deletar ou ignorar).
- chord: scanHere/buildHere MANTIDOS — importados por base-child.ts (entry); cascata resolve com o entry no knip.json. Demais: de-export em massa dos uso-interno; barrels internal.ts (contracts/documents/host/jobs/link) limpos dos nomes mortos; writeWhenRead/untilRead/readerWaits e MATCH_PLAYS mortos deletados.

## Resultado (knip 6.49.0 re-medido no tree final)

| pacote | exports antes/depois | types antes/depois | files antes/depois |
|---|---|---|---|
| agent | 4 -> 0 | 1 -> 0 | 0 |
| ai | 30 -> 1* | 10 -> 0 | 2 -> 2 (entries) |
| chord | 125 -> 2* | 42 -> 0 | 7 -> 7 (6 entries + 1 a decidir) |
| codemode | 1 -> 0 | 2 -> 0 | 0 |
| durable | 23 -> 1* | 4 -> 1* | 1 -> 1 (entry) |
| env | 1 -> 0 | 0 | 1 -> 1 (entry) |
| evals | 0 | 7 -> 0 | 0 |
| mcp | 2 -> 0 | 1 -> 0 | 0 |
| schema | 11 -> 0 | 1 -> 0 | 5 -> 5 (entries) |
| tui | 6 -> 0 | 14 -> 0 | 6 -> 6 (entries) |
| scripts | 0 | 0 | 1 -> 1 (entry) |

Deletados (mortos mesmo no proprio arquivo): createCalculateToolWithUsage (agent), isCollected (ai gc-measurement),
MODEL_PROMPT_CACHE_RETENTIONS (ai), isPunctuationChar (tui character-classes), writeWhenRead/untilRead/readerWaits
(chord pipes.ts), MATCH_PLAYS (chord test-contracts). Re-exports mortos removidos de barrels: tui terminal-image.ts
(5 nomes) e ansi-text.ts, ai reasoning-details.ts (1 tipo), durable sqlite schema.ts (validateSqliteSchemaPrefix),
chord barrels internal.ts x5. Todo o resto: drop da keyword export (de-export), simbolo segue usado no proprio modulo.

## Kept-with-reason (precisam de decisao/entrada no knip.json)

1. ENTRIES a adicionar no knip.json (arquivos vivos carregados por path/processo):
   - packages/env/test/fixtures/agent-bridge.ts (spawn: agent-shared.ts:17)
   - scripts/ci/stryker/vitest.stryker.config.ts (copiado por scripts/ci/run-static.sh:275)
   - packages/schema/test/bench/measurements/*.ts (5, executados por path em test/bench/all.ts:32)
   - packages/tui/test/manual/*.ts (4) e packages/tui/test/bench/*.ts (2) — ferramentas manuais, README:959-989
   - packages/ai/test/models/models-api-live-demo.ts e test/api/openai-codex/codex-websocket-cached-probe.ts (sondas live, 06b-ai-test-layout.md)
   - packages/chord/test/schema/write-stored.ts (gerador de fixture), src/node/surfaces/base-child.ts (spawn producao, base-process.ts:86), test/host/fixtures/spawned/rejection-order.ts (spawn attempt test:292), test/delta/benchmark/conversation-view/*.ts (3, bench manual)
   - packages/durable/src/images/node/node-worker.ts (worker thread, new URL em node.ts:29) e test-workers/worker.ts (main do wrangler.jsonc; plugin wrangler do knip cobriria)
2. scanHere/buildHere (chord): importados por base-child.ts — resolvem sozinhos quando base-child virar entry.
3. CompatSchemasByApi (ai): uso REAL em packages/coding-agent/scripts/generate-references.ts:6 via subpath wildcard
   @nycode/ai/providers/compat-schema — falso positivo de resolucao do knip; investigar ou ignore.
4. worker.ts default (durable): entry object do workerd — ignore ou cobertura via entry do wrangler main.
5. ToolArgs (durable harness/types.ts): documentado em docs/suspendable/book.md como parte da superficie de tools — orquestrador decide ignore vs de-export.
6. revision-validator.ts (chord): listado no README da layer delta mas sem nenhum import no repo — orquestrador decide deletar ou ignorar (possivel carry-over de slice futura).
7. esbuild (chord optional peer): importado de fato em src/node/esbuild.ts. react e ws (peers irmaos) estao em devDependencies e esbuild nao — recomendo adicionar "esbuild" (versao exata, pinnada) em packages/chord devDependencies + npm install --package-lock-only --ignore-scripts.
8. fast-check (durable unlisted): adicionar "fast-check": "4.11.0" em packages/durable devDependencies (mesmo valor dos irmaos) + lockfile refresh.

## Nao feito / riscos

- tsc/vitest nao rodados (regra do owner: orquestrador roda no final). biome limpo em todos os arquivos tocados.
- knip.json e apps/p2/src/web/anchor.ts aparecem modificados no porcelain mas NAO sao meus (outras lanes).
