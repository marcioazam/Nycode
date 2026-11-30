# Ficha 29 — pi-dynamic-workflows (1.0.1)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-dynamic-workflows` (`1.0.1`) — pacote distinto do `@quintinshaw/pi-dynamic-workflows@3.15.3` auditado na Rodada 1 (Ficha 24).
- **Slug de auditoria**: `29-pi-dynamic-workflows`
- **Ranking / Score (R2)**: `#29` / `53.40` (categoria `workflow`)
- **Repositório / Git HEAD**: `Michaelliv/pi-dynamic-workflows` / `31b2aca0f1`
- **Integridade do tarball**: `tarball_sha256: c249b501f2201e91ce933752a2a1c5ddb1fce2bc03952cd95fe8e875eb28914c` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `10` arquivos no tarball / `10` extraídos (`7` arquivos TypeScript em `extensions/workflow.ts`, `src/*.ts`, `types/workflow.d.ts`, somando `1.121` LOC; `1` doc `README.md`; `2` metadados `package.json`/`LICENSE`).
- **Dependências npm**: `1` (`acorn`)
- **Lifecycle scripts**: nenhum (`package.json:24-32`)
- **Base auditada**: `~/source/pi-ext-ref-r2/29-pi-dynamic-workflows/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: leitura 100% integral de todos os arquivos do tarball: `package.json`, `README.md`, `extensions/workflow.ts`, `src/index.ts`, `src/workflow.ts` (1-455), `src/workflow-tool.ts` (1-209), `src/agent.ts` (1-131), `src/structured-output.ts` (1-47), `src/display.ts` (1-235) e `types/workflow.d.ts` (1-95). Equivalentes verificados no `nycode`: `packages/codemode/src/index.ts`, `packages/coding-agent/src/extensions/codemode/execute.ts`, `packages/durable/src/codemode/codemode.ts`, `packages/coding-agent/src/extensions/subagent/core/worktree.ts` e PR #464 (`packages/coding-agent/src/extensions/subagent/core/hardening/structured-output.ts:1-80`, Achados 15 e 16).

## 2. Função, Arquitetura e Superfície Pi

`pi-dynamic-workflows` é um protótipo inicial (reconhecido em `README.md:169`: *"This is a prototype... does not yet implement persisted or resumable runs"*) que registra uma única tool `workflow`:

- **Entrypoint Pi**: `extensions/workflow.ts` (`package.json:39-43`).
- **Tools registradas**: `workflow` (`src/workflow-tool.ts:46-190`), ativada automaticamente no `session_start` (`extensions/workflow.ts:8-13`).
- **Comandos registrados**: `0`.
- **Execução**: valida sintaticamente `export const meta = { ... }` e recusa chamadas literais a `Date.now()` / `Math.random()` / `new Date()` via `acorn` (`src/workflow.ts:228-350`), depois executa o script JS em `vm.createContext` (`src/workflow.ts:186-215`) expondo `agent()`, `parallel()`, `pipeline()`, `phase()`, `log()`, `args`, `cwd` e `budget`. Cada `agent()` cria uma `createAgentSession` in-memory com `createCodingTools` e, se `opts.schema` for fornecido, registra a tool terminadora `structured_output` (`terminate: true`, `src/structured-output.ts:22-47`).

## 3. Trechos Técnicos Relevantes

Opções declaradas na API pública (`model`, `isolation: "worktree"`, `agentType`) **não são implementadas** — apenas viram texto de instrução concatenado no prompt do subagente (`src/workflow.ts:444-451`):

```ts
function buildAgentInstructions(phase: string | undefined, options: AgentOptions): string | undefined {
  const lines = [];
  if (phase) lines.push(`Workflow phase: ${phase}`);
  if (options.agentType) lines.push(`Act as workflow subagent type: ${options.agentType}`);
  if (options.isolation) lines.push(`Requested isolation: ${options.isolation}`);
  if (options.model) lines.push(`Requested model: ${options.model}`);
  return lines.length ? lines.join("\n") : undefined;
}
```

Execução em `node:vm` sem fronteira de segurança (`src/workflow.ts:186-215`): passa `Object`, `Function` implícito via protótipo e `Math` real do host ao contexto VM — qualquer script escapa trivialmente via `this.constructor.constructor("return process")()`, além de burlar a checagem AST de `Math.random` por aliasing (`const m = Math; m.random()`).

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` HIGH, `2` MEDIUM (`pi-extension-code` em `package/extensions/workflow.ts`, `pi-package-manifest` em `package/package.json`), `0` LOW.
- **Inspeção manual**:
  - Uso de `node:vm` (`src/workflow.ts:1,186-215`) para executar JavaScript gerado pelo modelo não constitui sandbox de segurança no Node.js (escape trivial para `process` do host).
  - Subagentes criados em `src/agent.ts:61-68` herdam `createCodingTools(this.cwd)` completos (incluindo `bash`, `write`, `edit`) sem worktree real (mesmo quando `isolation: "worktree"` é pedido) e sem propagar guard de permissões isolado.
  - Sem rede própria, sem acesso direto a credenciais fora de `ctx.modelRegistry`.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `59` tokens no resumo do inventário (na prática, `workflowToolSchema` + 14 `promptGuidelines` em `src/workflow-tool.ts:50-71` somam ~650 tokens injetados sempre que `workflow` está ativo, pois `session_start` força ativação em todas as sessões).
- **Latência**: cria `createAgentSession` + `SettingsManager.create` por chamada `agent()` sem pool, sem `cacheRetention: "short"` e sem replay/retomada em caso de falha.
- **Manutenção**: protótipo incompleto sem persistência, sem retomada, sem worktrees reais e sem modelo por filho.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package.json:49`, `package/LICENSE` ausente mas campo MIT no manifesto).
- **Viabilidade**: sem valor técnico frente ao `nycode`.

## 7. Comparação Direta vs nycode (main + PR #464)

| Capacidade | `pi-dynamic-workflows` 1.0.1 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Sandbox de script JS | `node:vm` escapável (`src/workflow.ts:186-215`) | QuickJS WASM com limite de heap (`packages/codemode/`, `extensions/codemode/execute.ts:60`) | `nycode` ordens de grandeza superior |
| Persistência e retomada | Inexistente (`README.md:169`) | `packages/durable/src/codemode/codemode.ts` + PR #464 Achado 16 (`payloads`, preflight, sPTC, `replay-completed`) | `nycode` (main + PR #464) muito superior |
| Isolamento worktree e modelo por subagente | Apenas texto no prompt (`src/workflow.ts:448-449`) | Real em `packages/coding-agent/src/extensions/subagent/core/worktree.ts:48-82` e `core/child.ts` | `nycode` muito superior |
| Saída estruturada em subagentes | Tool `structured_output` sem linter nem loop de reparo (`src/structured-output.ts:22-47`) | PR #464 Achado 15 (`packages/coding-agent/src/extensions/subagent/core/hardening/structured-output.ts:1-80`: linter estático de insatisfatibilidade + validação + reparo limitado sem tools) | Já coberto melhor no `nycode` (PR #464) |

## 8. Veredito, Ação e Classe

- **Veredito**: `JÁ COBERTO MELHOR`.
- **Ação**: Nenhuma alteração no `nycode`. Trata-se de um protótipo inicial sobre `node:vm` inseguro, sem persistência/retomada e com `model`/`worktree` simulados apenas por texto; todas as ideias reais dessa categoria já foram cobertas muito melhor no `nycode` `main` (QuickJS WASM + Durable + Subagent worktrees) e nos Achados 06, 15 e 16 do PR #464.
- **Classe**: `C`.
