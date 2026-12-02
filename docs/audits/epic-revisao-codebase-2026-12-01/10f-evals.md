# Unidade 10F: `packages/evals` (lane L06)

Prefixo dos achados: `U10F`. Relatório vivo: é o checkpoint de uma retomada.

## Inventário

Contagem inicial (`wc -l`), antes de qualquer edição.

| Arquivo | Linhas | Lido | Achados |
| --- | --- | --- | --- |
| `docker/Dockerfile` | 44 | não | |
| `docker/Dockerfile.dockerignore` | 7 | não | |
| `docker/entrypoint.ts` | 171 | não | |
| `docker/install-runtime.mjs` | 70 | não | |
| `evals/acme-server.ts` | 154 | não | |
| `evals/compaction-algorithmic-fallback.eval.ts` | 110 | não | |
| `evals/configured-runtime.ts` | 110 | não | |
| `evals/custom-provider.docs.eval.ts` | 72 | não | |
| `evals/documentation-audit.eval.ts` | 80 | não | |
| `evals/edit-format.eval.ts` | 136 | não | |
| `evals/extensions.docs.eval.ts` | 58 | não | |
| `evals/models.docs.eval.ts` | 40 | não | |
| `evals/openai-provider.docs.eval.ts` | 62 | não | |
| `evals/prompt-templates.docs.eval.ts` | 79 | não | |
| `evals/smoke.eval.ts` | 18 | não | |
| `evals/tui.docs.eval.ts` | 277 | não | |
| `.gitignore` | 1 | não | |
| `package.json` | 24 | não | |
| `README.md` | 135 | não | |
| `src/cli.ts` | 194 | não | |
| `src/docker.ts` | 177 | não | |
| `src/edit-format-cases.ts` | 126 | não | |
| `src/harness.ts` | 540 | não | |
| `src/hashline-lite.ts` | 48 | não | |
| `src/plan.ts` | 59 | não | |
| `src/report.ts` | 484 | não | |
| `test/acme-server.test.ts` | 128 | não | |
| `test/audit-class-b-evals.test.ts` | 112 | não | |
| `test/comparison.test.ts` | 127 | não | |
| `test/configured-runtime.test.ts` | 206 | não | |
| `test/edit-format/cases.test.ts` | 46 | não | |
| `test/entrypoint.test.ts` | 28 | não | |
| `test/harness.test.ts` | 119 | não | |
| `test/hashline-lite.test.ts` | 57 | não | |
| `test/plan.test.ts` | 42 | não | |
| `test/report.test.ts` | 212 | não | |
| `tsconfig.json` | 10 | não | |
| `vitest.evals.config.ts` | 67 | não | |
| `vitest.test.config.ts` | 14 | não | |

## Achados

Status provisório até o Diário registrar a correção (checkpoint da retomada de 2026-12-01).

| Id | Sev. | Arquivo:linha | Evidência | Correção | Status |
| --- | --- | --- | --- | --- | --- |
| `U10F-001` | high | `docker/entrypoint.ts:43` | O laço sobre `/repo/node_modules/@nycode` pula `packageName === "nycode-coding-agent"`, mas o diretório do pacote `@nycode/coding-agent` é `coding-agent` (`scripts/coding-agent-smoke.mjs:6`). Na variante `with_docs` o coding-agent traz `docs/`, `examples/`, `README.md`, `CHANGELOG.md` (`packages/coding-agent/package.json` `files`), então `assertWorkspace` sempre lança "Internal dependency documentation is model-visible: coding-agent/...": todo braço `with_docs` vira `errored` e todo par fica bloqueado; a comparação de documentação nunca publica lift. | Pular pelo caminho (`packageDirectory === codingAgentDir`); verificação extraída para função exportada e testada. | pendente |
| `U10F-002` | high | `evals/tui.docs.eval.ts:39` | `RecordingTerminal` não implementa `setProgramStatus` (tsc -p do pacote: TS2741). `InteractiveMode.init` chama `programStatus.report()` (`interactive-mode.ts:385`) que chama `terminal.setProgramStatus` (`program-status-reporter.ts:100`): TypeError no oráculo, os dois braços sempre `errored`. O check raiz não vê o erro porque `tsconfig.json` raiz não inclui `packages/evals/evals` nem `docker` (ripple R2). | Método no-op `setProgramStatus()`. | pendente |
| `U10F-003` | high | `evals/compaction-algorithmic-fallback.eval.ts:67` | O juiz espera só `{ variant }` com `allowExtras: true`; `output` sempre ecoa `variant`, então o score é 1 em toda execução que termina, independente do comportamento: baseline e candidate têm score constante e idêntico (métrica silenciosamente sem informação). | Juiz passa a exigir `preservedTargetSymbol`, `preservedErrorCode`, `preservedFileAnchor` = true. | pendente |
| `U10F-004` | medium | `src/harness.ts:309` | Com `NYCODE_EVAL_SANDBOX_UID/GID` definidos fora do contêiner, `runNycodeCodingAgent` faz `rm(authPath)` em `<agentDir real>/auth.json` antes de `enterToolSandbox` recusar (não root): apaga a credencial real do usuário. | `resolveSandboxIdentity` recusa identidade fora de `NYCODE_EVAL_CONTAINER=1`, antes de qualquer efeito. TDD em `test/harness.test.ts`. | pendente |
| `U10F-005` | low | `src/report.ts` `comparisonFlags` | A chave de "flaky" é `[caseId, variant]` sem `model`: dois modelos com resultados estáveis e diferentes marcam `flaky` (a função pareia por modelo, `pairKey`). | Chave inclui `model`. TDD em `test/report/comparison.test.ts`. | pendente |
| `U10F-006` | low | `src/harness.ts:398` | `"output" in options` distingue membros de união tipada (regra do AGENTS.md). | `output?: undefined` no tipo base; teste por valor. | pendente |
| `U10F-007` | low | `src/harness.ts:355`, `src/report.ts:261-262` | `session!` e `![0] as ...` sem prova pelo tipo. | Estreitamento real. | pendente |
| `U10F-008` | low | `src/*`, `test/*` | 34 erros sob as flags estritas (lista na seção Tipagem estrita). | Correção por tipo, sem cast. | pendente |
| `U10F-009` | low | `src/cli.ts:96` | `containerPath` usa `startsWith("..")`: recusa um arquivo do pacote chamado `..x.docs.eval.ts` e não trata caminho absoluto de outro volume; `seedWorkspace` já tem a regra correta. | Mesma regra de `seedWorkspace` (`..`, `..${sep}`, `isAbsolute`). | pendente |
| `U10F-010` | low | `evals/edit-format.eval.ts:19-52` | `EditCase`/`EDIT_CASES` e `range()` duplicam `pad()` e os tipos de `src/edit-format-cases.ts` (dois donos para os casos da mesma eval). | Mover para `src/edit-format-cases.ts`, reutilizar `pad`. | pendente |
| `U10F-011` | low | `README.md`, `test/harness.test.ts:43`, `test/audit-class-b-evals.test.ts:18` | README: "same three bug fixes through edit and hashline-lite" (há 3 braços, casos multi-arquivo e miss hint), lista de `src/` incompleta. `describe("isolateProcessEnvironment")` nomeia função inexistente; `PI_AUDIT_EVAL_SPECS` traz codinome upstream. | Texto e nomes corrigidos. | pendente |
| `U10F-012` | low | `evals/tui.docs.eval.ts:74` | Suspeita: espera fixa de 30 ms em `takeRenders` seria não determinística. | Falsificado: `requestRender` agenda via `process.nextTick` um `setTimeout` de no máximo `MIN_RENDER_INTERVAL_MS` = 16 ms (`packages/tui/src/tui/tui.ts:638,1192,1236`), registrado antes do timer de 30 ms e com expiração menor; timers do Node disparam por expiração. | falsificado |

## TDD

Testes rodados com uma config temporária (`packages/evals/vitest.u10f-tmp.config.ts`, alias de
`@nycode/telemetry/render`, `@nycode/schema`, `@nycode/schema/formats` para a fonte). O orquestrador pôs esses alias em
`vitest.base.ts` em 2026-12-02 e apagou a config temporária: use `--config vitest.test.config.ts`.

- `U10F-001` (`test/entrypoint.test.ts`): vermelho `× lets the with_docs coding-agent keep its documentation` com
  `"Error: Internal dependency documentation is model-visible: coding-agent/README.md"`; verde `✓ test/entrypoint.test.ts (5 tests)`.

## Estrutura

Antes (medido pelo orquestrador): 2 achados (diretórios com mais de 7 arquivos de código).

## Mapa de renomeações

(a preencher)

## Tipagem estrita

Antes (medido pelo orquestrador): 34 erros (25 em `src`, 9 em `test`).

## Testes

(a preencher)

## Achados herdados

| Id | Marca no plano | Veredito | Evidência |
| --- | --- | --- | --- |
| `S03R1-1` | FIXED `49b11cf02` | a revalidar | |

## Ripples fora do escopo

(nenhum até agora)

## Candidatos a teste de propriedade

(a preencher)

## O que não foi feito e por quê

(a preencher)

## Diário

- 2026-12-01 início: contrato de lane e AGENTS.md lidos; inventário criado; nada editado ainda. Próximo: linhas de
  base (testes, tsc, estrutura) e leitura de `src/`.
- 2026-12-01 linhas de base medidas. Estrutura: `over-7-code-files:packages/evals/evals:12` e
  `over-7-code-files:packages/evals/test:9`. tsc simples: 0 erros; tsc estrito: 34 (25 src, 9 test). Testes
  (`--config vitest.test.config.ts`, o pacote não tem `vitest.config.ts` padrão): 6 arquivos passam (40 testes), 4
  arquivos não carregam (`Cannot find package '@nycode/telemetry/render'` vindo de `packages/ai/src/index.ts:35`;
  `vitest.base.ts` não tem alias para esse subcaminho e não há `dist/` nesta worktree: falha de ambiente anterior a
  qualquer edição minha).
- 2026-12-01 lidos por inteiro: `src/*` (7), `docker/*` (4), `evals/*` (12), `test/acme-server`, `audit-class-b-evals`,
  `comparison`, `configured-runtime`, `edit-format/cases`, `entrypoint`, `package.json`, `tsconfig.json`, os dois
  configs do vitest, `.gitignore`. Falta ler: `test/harness`, `hashline-lite`, `plan`, `report`, `README.md`. Nada
  editado ainda.
- 2026-12-01 retomada: `git status --porcelain packages/evals` vazio (nada editado pela execução anterior). Releitura
  completa de todos os arquivos com os eixos (inclusive os que faltavam: `test/harness`, `hashline-lite`, `plan`,
  `report`, `README.md`). Achados U10F-001..012 registrados (provisórios). Achado extra: o tsc raiz não cobre
  `evals/` e `docker/`; `tsc -p packages/evals/tsconfig.json` mostra o TS2741 de U10F-002. Próximo: config vitest
  temporária com alias de `@nycode/telemetry/render` para rodar os 10 arquivos, depois TDD de 001/004/005.
- 2026-12-01 movimentos feitos (git mv, imports ajustados): `evals/*.docs.eval.ts` -> `evals/docs/`, `acme-server.ts` e
  `configured-runtime.ts` -> `evals/docs/oracles/`; `test/report.test.ts` -> `test/report/observation.test.ts`,
  `test/comparison.test.ts` -> `test/report/`, `test/hashline-lite.test.ts` -> `test/edit-format/`,
  `test/acme-server.test.ts` e `test/configured-runtime.test.ts` -> `test/oracles/`. U10F-001 corrigido (TDD). Próximo:
  U10F-004 (TDD harness), 005 (TDD flaky), depois 002/003/006-011, tipagem estrita, README.
- 2026-12-01 corrigidos no código: U10F-001 (TDD), 002, 003, 004 (TDD), 005 (TDD), 006, 007, 009 (TDD, com extração de
  `src/cli-options.ts` + `test/cli-options.test.ts`), 010 (`EDIT_CASES` em `src/edit-format/cases.ts`), parte de 011
  (`AUDIT_EVAL_SPECS`, describe `applyIsolatedEnvironment`). Movidos: `src/edit-format-cases.ts` ->
  `src/edit-format/cases.ts`, `src/hashline-lite.ts` -> `src/edit-format/hashline-lite.ts`. Próximo: tsc estrito, biome,
  testes completos, README, relatório final.
