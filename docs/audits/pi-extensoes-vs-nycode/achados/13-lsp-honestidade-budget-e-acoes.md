# Achado 13 — Contrato de Honestidade, Orcamento de Hook e Novas Acoes no LSP

- **Classificacao:** `Classe B`
- **Acao:** `MELHORAR existente`
- **Prioridade:** `P1`
- **Tamanho:** `M`
- **Extensoes de origem:** `pi-lens` v4.5.3 (`MIT`, regras CodeRabbit `Apache-2.0`, [Ficha 08](../fichas/08-pi-lens.md))

## 1. Problema e Trace Concreto no nycode

A integracao LSP nativa do `nycode` em `packages/coding-agent/src/extensions/lsp/index.ts` (764 linhas) e `packages/coding-agent/src/extensions/lsp/post-edit.ts` (29 linhas), complementada por `packages/coding-agent/src/extensions/syntax-check/index.ts` (153 linhas), e enxuta e segura (usa trust SHA-256 fail-closed em `packages/coding-agent/src/extensions/lsp/_shared/config/trust.ts:1-106`), mas apresenta cinco lacunas concretas observadas no codigo:

1. **Falso sinal de "limpo" quando o servidor esta frio, ausente ou estourou espera:** `diagnosticsForPath()` em `packages/coding-agent/src/extensions/lsp/index.ts:620-628` devolve `no diagnostics recorded for <file>` sempre que `entries.length === 0`, sem distinguir se o servidor nunca abriu o arquivo, ainda esta indexando, nao existe para aquela extensao ou falhou. No `tool_result` pos-edicao (`index.ts:588-592`), apos aguardar `DEFAULT_DIAGNOSTICS_WAIT_MS`, se nenhuma notificacao chegou, `formatPostEdit` (`post-edit.ts:17-23`) retorna string vazia — indistinguivel de codigo sem erros.
2. **Ausencia de teto rigido de wall-time no hook `tool_result`:** `updateDiagnosticsForFile()` (`index.ts:583-604`, chamado em `index.ts:656-673`) aguarda startup do servidor + `openOrChange` + `didSave` + `delay` sequencialmente para cada servidor correspondente, sem um `HOOK_WALL_BUDGET_MS` global nem fila de aviso tardio caso o LSP demore a aquecer.
3. **Lacunas de navegacao e refatoracao LSP:** `packages/coding-agent/src/extensions/lsp/index.ts:679-764` expoe apenas 5 ferramentas (`lsp_diagnostics`, `lsp_hover`, `lsp_definition`, `lsp_references`, `lsp_symbols`). Faltam `rename`, `codeAction`, `implementation`, `typeDefinition` e `callHierarchy`.
4. **Sem cascata de arquivos dependentes:** editar a assinatura de uma funcao exportada em `a.ts` mostra diagnosticos apenas de `a.ts` (`index.ts:663-664`), deixando erros de tipo em `b.ts` (que importa `a.ts`) invisiveis ate o agente rodar `npm run check`.
5. **Ausencia de contrato de proveniencia SHA-256 para gramaticas WASM:** caso `syntax-check` passe a baixar gramaticas sob demanda no futuro, nao existe manifest lock + verificacao de digest com sidecar.

Trace concreto no `nycode` hoje:

1. O agente edita `src/types.ts` alterando um campo obrigatorio de uma interface.
2. `tool_result` (`lsp/index.ts:656-673`) consulta o LSP em arranque frio; apos `DEFAULT_DIAGNOSTICS_WAIT_MS`, o `tsserver` ainda nao publicou diagnosticos e `formatPostEdit` retorna `""`.
3. O agente chama `lsp_diagnostics({ path: "src/types.ts" })`; `index.ts:623` responde `no diagnostics recorded`. O modelo assume que o codigo esta limpo e encerra sem ver 4 erros em arquivos importadores.

## 2. Como as Extensoes Pi Resolvem

Em `pi-lens` v4.5.3 ([Ficha 08](../fichas/08-pi-lens.md)), esses cinco problemas sao tratados com primitivas bem definidas:

- **Contrato de honestidade (`docs/agent-guide.md:96-100`):** toda resposta de diagnostico carrega um `verdict` explicito distinguindo `clean` (servidor quente confirmou 0 erros para a versao atual do documento) de `cold`, `partial`, `stale`, `degraded` ou `unchecked`. Zero achados de um servidor frio nunca e reportado como limpo.
- **Orcamento rigido por hook e entrega tardia (`dist/chunk-ERFG4EMH.js:140-163`, `dist/index.js:165475-165496`):** define `HOOK_WALL_BUDGET_MS` (`tool_result_edit: 10_000`, `tool_result_read_only: 500`, `turn_end: 3_000`, `agent_end: 1_000`, `session_start: 5_000`). Quando o tempo estoura durante `tool_result`, o hook libera o loop imediatamente e entrega eventuais erros recebidos depois como `late_advisory` no proximo turno.
- **Acoes LSP ampliadas em formato compacto (`pi-lens-lsp-navigation/SKILL.md:39-63`):** inclui `rename` (com preview/dry-run), `codeAction`, `implementation`, `typeDefinition` e `prepareCallHierarchy`/`incomingCalls`/`outgoingCalls` com saida compacta `path:line:col`.
- **Cascata de dependentes limitada (`dist/index.js:165835-165859`):** consulta diagnosticos de arquivos que importam o arquivo modificado com teto de arquivos e orcamento de tempo no fim do turno.
- **Proveniencia SHA-256 de gramaticas (`scripts/download-grammars.js:155-251`, `scripts/grammars.lock.json:50-63`):** valida cada `.wasm` contra lockfile SHA-256 antes de gravar, emite sidecar `.wasm.json` (`npmPackage`, `version`, `sha256`) e usa timeout por estagnacao de stream (`GRAMMAR_STALL_MS = 15_000`).

**Separacao entre essencial e descartado:**

- **Essencial a adotar:** contrato `verdict` explicito, `HOOK_WALL_BUDGET_MS` com `late_advisory`, novas acoes LSP (`rename`, `codeAction`, `implementation`, `typeDefinition`, `callHierarchy`), cascata limitada de dependentes e esquema de proveniencia SHA-256 para gramaticas.
- **Descartado:** monolito de ~344k LOC e ~34k tokens potenciais (`o200k_skill_tokens: 9.906` + `o200k_prompt_tokens: 23.401`), lifecycle script `prepare` que baixa da internet e instala git hooks (`package.json:20`), auto-download de 28 binarios do GitHub `/releases/latest` sem SHA-256 (`dist/chunk-4DQA2IHL.js:3026-3065, 4668-4697`), 983 regras YAML `ast-grep`, auto-formatacao automatica no loop e `read-guard`/`git-guard` acoplados.

## 3. Beneficio, Custo e Riscos

| Dimensao | Estimativa e Analise |
| --- | --- |
| Tokens por turno (`o200k_base`) | Consolidando as novas acoes em 1 tool agrupada `lsp_navigate` (ou mantendo as 5 existentes + 2 tools focadas `lsp_refactor` e `lsp_type_hierarchy` com `exposure: "deferred"`): **+120 a +220 tokens/turno** (vs ~34k tokens do `pi-lens`). Mensagens de `verdict` adicionam ~15 tokens apenas quando ha diagnostico ou degradacao. |
| Latencia | `HOOK_WALL_BUDGET_MS` (`tool_result_edit = 4000 ms` default no `nycode`, configuravel) **reduz** a latencia p95/p99 de edicoes quando o LSP aquece; cascata de dependentes fica limitada a no maximo 8 arquivos e `turn_end <= 2000 ms`. |
| Manutencao / LOC | ~450 a 650 LOC divididas nos arquivos existentes + 2 modulos novos (`budget.ts`, `cascade.ts`, `actions.ts`) sob `packages/coding-agent/src/extensions/lsp/` (mantendo todos os arquivos < 800 linhas e <= 7 arquivos/diretorio). |
| Seguranca | Preserva integralmente o trust gate SHA-256 fail-closed em `_shared/config/trust.ts:1-106`. Zero auto-download de binarios de servidores LSP. `lsp_rename` e `codeAction` (apply) respeitam o gate de permissoes/plan-mode e gravam via `withFileMutationQueue`, com modo `dryRun: true` disponivel. |
| Licenca / clean-room | `pi-lens` e `MIT` (apenas o diretorio `coderabbit/` e `Apache-2.0`, que nao e adotado). Implementacao 100% clean-room sobre `vscode-languageserver-protocol` ja presente no `nycode`. |

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a modificar e criar no `nycode`

- `packages/coding-agent/src/extensions/lsp/budget.ts`: constantes `LSP_HOOK_WALL_BUDGET_MS` (`tool_result_edit: 4000`, `turn_end: 2000`, `session_shutdown: 500`), helper `withWallBudget(promise, budgetMs, signal)` e fila `LateAdvisoryQueue` (deduplicada por arquivo+versao, drenada no proximo `before_agent_start` ou `tool_result` com aviso compacto).
- `packages/coding-agent/src/extensions/lsp/post-edit.ts`: evoluir `formatPostEdit` para emitir cabecalho honesto com `verdict` quando o status nao for `clean` (ex.: `[LSP verdict=cold: server warming up; diagnostics pending]` ou `[LSP verdict=degraded: timed out after 4000ms]`), mantendo silencio apenas quando `verdict === "clean"` e 0 erros.
- `packages/coding-agent/src/extensions/lsp/cascade.ts`: dado um arquivo editado e um grafo leve de importadores abertos ou detectados via `references`/imports locais (teto `MAX_CASCADE_FILES = 8`), solicita diagnosticos de dependentes dentro do budget de `turn_end`.
- `packages/coding-agent/src/extensions/lsp/actions.ts` e `packages/coding-agent/src/extensions/lsp/index.ts`:
  - Atualizar `diagnosticsForPath()` (`index.ts:620-628`) para retornar o `DiagnosticVerdict` explicito em vez de `no diagnostics recorded`.
  - Adicionar suporte no cliente LSP e expor as operacoes `rename` (retornando diff em `dryRun` ou aplicando WorkspaceEdit validado contra `cwd`), `codeAction` (listar/aplicar por indice), `implementation`, `typeDefinition` e `callHierarchy` (`prepare` + `incoming`/`outgoing`), com saida compacta `relpath:line:col`.
- `packages/coding-agent/src/extensions/syntax-check/provenance.ts`: contrato de verificacao SHA-256 + sidecar `.wasm.json` pronto para qualquer carga de gramatica externa em `syntax-check/` (validando digest antes de instanciar `web-tree-sitter`, falhando fechado em divergencia).

### Contratos TypeScript (erasable TS, unioes discriminadas por `kind`)

```ts
export type DiagnosticVerdict =
  | { kind: "clean"; serverId: string; documentVersion: number }
  | { kind: "issues"; serverId: string; errorCount: number; warningCount: number; truncated: boolean }
  | { kind: "cold"; serverId: string; reason: "warming_up" | "not_published_yet" }
  | { kind: "partial"; serverId: string; budgetMs: number; lateQueued: boolean }
  | { kind: "stale"; serverId: string; diagnosticVersion: number; documentVersion: number }
  | { kind: "degraded"; serverId: string; errorMessage: string }
  | { kind: "unchecked"; reason: "no_matching_server" | "untrusted_project" };

export type LspActionRequest =
  | { kind: "rename"; path: string; line: number; character: number; newName: string; dryRun?: boolean }
  | { kind: "code_action"; path: string; line: number; character: number; applyIndex?: number }
  | { kind: "implementation"; path: string; line: number; character: number }
  | { kind: "type_definition"; path: string; line: number; character: number }
  | { kind: "call_hierarchy"; path: string; line: number; character: number; direction: "incoming" | "outgoing" };
```

### Testes unitarios e de integracao

- `packages/coding-agent/test/extensions/lsp-honesty-budget.test.ts`: usando servidor LSP mock/faux, testa todos os 7 ramos de `DiagnosticVerdict`, estouro de `LSP_HOOK_WALL_BUDGET_MS` com enfileiramento e entrega unica de `late_advisory`, e verificacao de que um servidor frio nunca produz `verdict.kind === "clean"`.
- `packages/coding-agent/test/extensions/lsp-actions-cascade.test.ts`: testa `rename` (`dryRun: true` e aplicacao atomica bloqueando caminhos fora do workspace), `codeAction`, `implementation`, `typeDefinition`, `callHierarchy` e cascata limitada a 8 dependentes dentro do budget.
- `packages/coding-agent/test/extensions/syntax-check-provenance.test.ts`: testa aceitacao de `.wasm` com SHA-256 valido no sidecar e recusa fail-closed em mismatch ou sidecar ausente.

## 5. Plano de Eval Baseline vs Candidato, Aceite e Rollback

### Eval pareado em `packages/evals/` e benchmark em `bench/`

1. **Suite comportamental dedicada (`packages/evals/evals/lsp-honesty-actions.eval.ts`):**
   - Definir cenarios com `describeEval(..., { harness, judges: [judge], judgeThreshold: null })` comparando `baseline` (extensao LSP atual) vs `candidate` (contrato `verdict` + budget + novas acoes + cascata, `runsPerVariant >= 5`): (a) refatoracao de assinatura de tipo com 4 arquivos dependentes em TypeScript (mede turnos ate zero erros de tipo), (b) renomeacao de simbolo compartilhado usando `lsp_rename` vs `edit` manual repetido, e (c) edicao durante aquecimento lento de LSP simulado (verifica que o modelo nao declara "limpo" sob `verdict=cold` e captura o `late_advisory`).
2. **Gate de regressao no benchmark oficial (`bench/`):**
   - Rodar apenas o braco `nycode` contra `docs/bench/baseline-main`, sem rerodar referencias guardadas `cc-vanilla`/`pi-vanilla`:

```bash
python3 bench/run.py run --arm nycode --tier pr --budget-usd 25
```

### Criterios de aceite objetivos

- **Gate sequencial (`docs/bench/RUNBOOK.md`):** limite inferior do IC90 pareado `> -10 pp` contra `docs/bench/baseline-main`, zero regressao de seguranca e razao pareada de custo e turnos `<= 1,10`.
- **Metricas de merito:** na suite `lsp-honesty-actions.eval.ts`, zero falsos positivos de "codigo limpo" sob servidor frio, latencia p95 de `tool_result` em edicoes `<= 4.200 ms` e reducao de turnos em refatoracao multi-arquivo.
- **Qualidade estatica:** `npm run check`, `./test.sh` e cobertura `>= 80%` no diff.

### Rollback (two-way door)

- A cascata de dependentes e as novas acoes ficam controladas por configuracao (`lsp.cascadeEnabled`, `lsp.extendedActions`, `lsp.hookWallBudgetMs`). Desligar as opcoes reverte o runtime ao conjunto original de 5 tools sem alterar configuracoes de servidores LSP do usuario nem o trust store `_shared/config/trust.ts`.
