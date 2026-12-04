# Relatório da célula EXT33 — `extensions/subagent` (`core`, `routing`, `team`, `registry`, `transcript`, `env`, `checkpoint`)

- **Unidade:** `U02-EXT33`
- **Escopo:** `packages/coding-agent/{src,test}/extensions/subagent/{core,routing,team,registry,transcript,env,checkpoint}/**`
- **Base:** `5a86ddd7f` (testes verdes em `a0883ea11`)
- **Status:** em andamento

## Diário

- `2026-12-04T20:09-03:00` — Checkpoint inicial criado com inventário completo (58 arquivos, 12182 linhas). Próximo passo: ler documentos de referência (`TF-EXT-B.md`, `L-006`, `ADR-0034..0039`, `01b-coding-agent-core-rest-a.md`, `plano-remediacao-2026-11-27.md`) e iniciar leitura integral dos arquivos próprios por subsistema.

- `2026-12-04T20:14-03:00` — Grupo 1 (`env`, `checkpoint`, `transcript`: 15 arquivos) lido integralmente; revisado H-043 (TF-EXT-B); identificados achados em `checkpoint/runs-checkpoint.ts` (quebra de delimitador `</subagents>` e bytes de controle + ausência de testes em `checkpoint/`), `transcript/result.ts` (`last.args` não-objeto com cast `as Record`, identificador PT-BR `sanitizarTextoPlano`, `exactOptionalPropertyTypes` em `elapsedMs` e `Entry.step`), `transcript/format.ts` (`readArg` com `NaN`/`Infinity`, `Math.max(...stamps)`/cast em `resultStats`, comentário `../render.ts` obsoleto), `transcript/index.ts` e `transcript/layout.ts` (`noUncheckedIndexedAccess` e `cap <= 0`). Próximo: Grupo 2 (`registry`).

- `2026-12-04T20:19-03:00` — Grupo 2 (`registry`: 9 arquivos) lido integralmente; identificados achados em `agents.ts` (`parsePermissionsField` aceitando chaves desconhecidas fail-open, `readConfined` sem `O_NONBLOCK`/limite de tamanho/verificação `isFile`, `withPreloadedSkills` sem `escapeXmlAttr` / `</skill>`, `bodyAfterFrontmatter` com `indexOf === -1`, `warnOnce` sem sanitização de terminal, `disallowedTools === null` silencioso, 15 campos opcionais sob `exactOptionalPropertyTypes`) e `registry-text.ts` (`sanitizarTextoPlano` em PT-BR). Próximo: Grupo 3 (`routing` + `L-006`).

## Inventário

| arquivo | linhas | lido | achados |
|---|---:|---|---|
| `packages/coding-agent/src/extensions/subagent/core/child.ts` | 417 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/core/concurrency.ts` | 381 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/core/modes.ts` | 796 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/core/params.ts` | 228 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/core/run.ts` | 797 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/core/types.ts` | 41 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/core/worktree.ts` | 57 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/routing/apply.ts` | 150 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/routing/capabilities.ts` | 165 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/routing/command.ts` | 100 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/routing/policy.ts` | 117 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/routing/route.ts` | 167 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/routing/setup-ui.ts` | 471 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/routing/text.ts` | 16 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/team/feed.ts` | 38 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/team/index.ts` | 264 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/team/route.ts` | 89 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/team/store.ts` | 69 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/team/tasks.ts` | 419 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/team/types.ts` | 84 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/team/ui.ts` | 37 | pendente | - |
| `packages/coding-agent/src/extensions/subagent/registry/agents.ts` | 677 | sim | - |
| `packages/coding-agent/src/extensions/subagent/registry/registry-text.ts` | 262 | sim | - |
| `packages/coding-agent/src/extensions/subagent/transcript/call.ts` | 41 | sim | - |
| `packages/coding-agent/src/extensions/subagent/transcript/format.ts` | 172 | sim | - |
| `packages/coding-agent/src/extensions/subagent/transcript/index.ts` | 120 | sim | - |
| `packages/coding-agent/src/extensions/subagent/transcript/layout.ts` | 63 | sim | - |
| `packages/coding-agent/src/extensions/subagent/transcript/result.ts` | 223 | sim | - |
| `packages/coding-agent/src/extensions/subagent/env/child-env.ts` | 67 | sim | - |
| `packages/coding-agent/src/extensions/subagent/checkpoint/active-runs.ts` | 24 | sim | - |
| `packages/coding-agent/src/extensions/subagent/checkpoint/runs-checkpoint.ts` | 24 | sim | - |
| `packages/coding-agent/test/extensions/subagent/core/parallel-lane-isolation.test.ts` | 126 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/core/partial-output.test.ts` | 282 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/core/prefix-stagger.test.ts` | 206 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/core/run-limits.test.ts` | 174 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/routing/integration.test.ts` | 520 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/routing/policy-persistence-and-inheritance.test.ts` | 147 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/routing/root-routing.test.ts` | 401 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/routing/route.test.ts` | 219 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/routing/setup-ui.test.ts` | 186 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/team/claim-race.test.ts` | 117 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/team/team-faults.test.ts` | 154 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/team/team.test.ts` | 642 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/team/worktree-team-hardening.test.ts` | 241 | pendente | - |
| `packages/coding-agent/test/extensions/subagent/registry/agent-discovery-safety.test.ts` | 110 | sim | - |
| `packages/coding-agent/test/extensions/subagent/registry/builtin-agents.test.ts` | 138 | sim | - |
| `packages/coding-agent/test/extensions/subagent/registry/mcp-exact-tool-patterns.test.ts` | 75 | sim | - |
| `packages/coding-agent/test/extensions/subagent/registry/project-agent-gate.test.ts` | 91 | sim | - |
| `packages/coding-agent/test/extensions/subagent/registry/registry-sanitize.test.ts` | 49 | sim | - |
| `packages/coding-agent/test/extensions/subagent/registry/roster-budget.test.ts` | 43 | sim | - |
| `packages/coding-agent/test/extensions/subagent/registry/security-hardening.test.ts` | 239 | sim | - |
| `packages/coding-agent/test/extensions/subagent/transcript/model-effort-render.test.ts` | 229 | sim | - |
| `packages/coding-agent/test/extensions/subagent/transcript/render.test.ts` | 593 | sim | - |
| `packages/coding-agent/test/extensions/subagent/transcript/sanitize.test.ts` | 231 | sim | - |
| `packages/coding-agent/test/extensions/subagent/transcript/shorten-path.test.ts` | 19 | sim | - |
| `packages/coding-agent/test/extensions/subagent/env/agent-permissions.test.ts` | 93 | sim | - |
| `packages/coding-agent/test/extensions/subagent/env/cache-affinity.test.ts` | 61 | sim | - |
| `packages/coding-agent/test/extensions/subagent/env/max-turns-summary.test.ts` | 220 | sim | - |
