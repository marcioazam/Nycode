# 15 — `pi-extensible-workflows` (`15-pi-extensible-workflows`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `pi-extensible-workflows@6.4.0`
- **Repositório / commit:** `vekexasia/pi-extensible-workflows@a8c3e73840`
- **Categoria / score de triagem:** `edit-ast` (score `58.91`)
- **Licença declarada:** `MIT` (`package/package.json`)
- **SHA-256 do tarball:** `194a0045f05815a381fed40d95e305518413e84b1f6077ca142c461ab60df53f`
- **Reconciliação de arquivos:** `246/246` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `74` arquivos de código (`22.681` LOC), `18` docs, `154` pulados (`.d.ts`, mapas, assets, configs).
- **Prova de leitura:** Lidos `package/package.json`, `package/README.md`, `package/src/execution.ts`, `package/src/validation.ts`, `package/subagents/src/index.ts`, `package/skills/pi-extensible-workflows/SKILL.md`, `package/trajectory/src/export.ts`, `package/trajectory/src/server.ts`, inspecionados os dois pontos `vm.Script` sinalizados pelo `grego.py` em `package/dist/src/index.js:4048` e `package/dist/subagents/index.js:3021`, além de varredura completa de segurança sobre os 74 arquivos de código.

## 2. Função, Arquitetura e Superfície Pi

Suite de 4 extensões combinadas: (1) executor de workflows JavaScript escritos pelo LLM em processo filho com `node:vm`, (2) pacote starter de prompts/ferramentas, (3) orquestrador paralelo de subagentes com worktrees git (`subagents_*`) e (4) visualizador web de trajetórias com servidor HTTP/WebSocket local em modo detached e exportação para GitHub Gist (`gh gist create`).

- **Manifesto `pi`:** `{"extensions": ["./dist/src/index.js", "./dist/starter/index.js", "./dist/subagents/index.js", "./dist/trajectory/index.js"], "prompts": ["./starter/prompts"]}`.
- **Ferramentas registradas:** `4` pontos de registro `registerTool` expondo executor de workflows e `5` ferramentas `subagents_*` (spawn, status, wait, cancel, list).
- **Comandos slash:** `3`.
- **Hooks registrados (14):** `session_start`, `session_shutdown`, `resources_discover`, `tool_execution_start`, `tool_execution_end`, `tool_result`, mais eventos de processo/HTTP/WS (`close`, `data`, `drain`, `end`, `error`, `exit`, `message`, `upgrade`).
- **Dependências runtime npm (2):** `acorn`, `minimatch`.

## 3. Trechos Técnicos Relevantes

- **Sandbox frágil via `node:vm` (`package/dist/src/index.js:4048`, `package/dist/subagents/index.js:3021`, origem `package/src/execution.ts`):** executa código JavaScript gerado pelo modelo dentro de `vm.Script` em um worker filho Node, passando objetos do host (`Promise`, `JSON`, `args`) no contexto. A própria documentação do Node.js alerta que `node:vm` não é uma fronteira de segurança V8 contra fuga de sandbox via cadeia de protótipos (`constructor.constructor`).
- **Proxy para esquecimento de `await` (`package/src/execution.ts:67-72,151-155`):** `guardedResult` envolve Promises retornadas por tools para avisar se o script acessar propriedades sem `await`. Embora didático, envolver `Promise` em `Proxy` quebra slots internos (`[[PromiseState]]`) em chamadas como `Promise.prototype.then.call(promise, ...)` (exatamente o padrão usado em `packages/codemode/src/runtime/prelude-source.ts:142,494` do nycode).
- **Servidor HTTP/WS local em processo detached (`package/trajectory/src/server.ts:607`):** sobe servidor HTTP/WS localhost para visualizar sessões.
- **Exportação externa via GitHub CLI (`package/trajectory/src/export.ts:78`):** invoca `gh gist create` e constrói URL para viewer externo em `vekexasia.github.io`.

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `4H / 8M / 1L`:
  - `2H dynamic-code`: `vm.Script` em `package/dist/src/index.js:4048` e `package/dist/subagents/index.js:3021`.
  - `2H npm-lifecycle-script`: `prepack` e `postpack` em `package/package.json:1` chamando `../../scripts/stage-core-changelog.mjs` (scripts de empacotamento/publicação, não de instalação, embora sinalizados como HIGH pelo scanner).
  - `3M spawns-process`: `child_process` em `dist/src/index.js:772`, `dist/subagents/index.js:460` e `dist/trajectory/index.js:2`.
  - `4M pi-extension-code` + `1M pi-package-manifest` + `1L network-hosts` (`cli.github.com`, `vekexasia.github.io`).
- **Auditoria manual:** confirma execução de JS gerado por LLM em `node:vm` (sem isolamento WASM real), spawn de subprocessos/worktrees/servidor HTTP detached e exportação para Gist/viewer externo.
- **Classificação de segurança:** `BLOQUEAR` para adoção (`node:vm` sobre código gerado por modelo é regressão de segurança frente ao QuickJS WASM do nycode).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo estimado de prompt/schemas:** `8.543` tokens (`o200k_base`) entre tools de workflow, 5 tools `subagents_*`, starter prompts e documentação da habilidade `pi-extensible-workflows`.
- **Latência:** fork de processo Node + parse AST (`acorn`) + `vm.Script` por execução, além de subprocessos extras para worktrees e trajectory server.
- **Manutenção:** altíssima (22.681 LOC, 4 extensões acopladas, 2 deps extras).

## 6. Licença e Viabilidade Jurídica

- **Licença:** `MIT` (OSI-aprovada).
- **Viabilidade:** livre juridicamente, mas tecnicamente inferior e redundante em todos os subsistemas frente ao nycode.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `pi-extensible-workflows` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Sandbox para código gerado por LLM | `node:vm` (`vm.Script`) em processo Node — não é boundary de segurança V8 | `packages/codemode/src/runtime/vm.ts` + `prelude-source.ts:58-139,511-522` em **QuickJS WASM** com lockdown de intrínsecos, budget de interrupção e detecção de deadlock (`stalled()`) |
| Execução de tools via código (PTC) | Workflow JS com 8.543 tok de schema/docs | `packages/coding-agent/src/extensions/codemode/index.ts:1-49` (`defaultActive: false`) + especulação PTC em `PR #464 (packages/coding-agent/src/extensions/codemode/index.ts:39-95)` + `packages/durable/` |
| Subagentes, worktrees e orquestração | 5 ferramentas `subagents_*` duplicadas | `packages/coding-agent/src/extensions/subagent/index.ts:1-675`, `core/worktree.ts:1-87`, `team/`, `fleet/` + `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/*, fleet/outbox/outbox.ts)` |
| UI web / inspeção de sessões | Servidor detached local + `gh gist create` + `vekexasia.github.io` | `apps/p2` (arquitetura dedicada fora do loop do agente) |

## 8. Veredito, Ação e Classe

- **Veredito:** `REJEITAR` — já coberto com arquitetura muito mais segura e enxuta pelo nycode (QuickJS WASM em `packages/codemode`, `packages/durable`, `extensions/subagent` + PR #464), enquanto o pacote introduz `node:vm` sobre código de LLM (4H no `grego.py`), servidor detached e 8.543 tokens de overhead.
- **Ação:** `REJEITAR`
- **Classe:** `Classe C` (`quem_faz_melhor`: `nycode`)
