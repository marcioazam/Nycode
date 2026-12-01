# Ficha 26 — pi-prompt-template-model (0.12.3)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-prompt-template-model` (`0.12.3`)
- **Slug de auditoria**: `26-pi-prompt-template-model`
- **Ranking / Score (R2)**: `#26` / `54.02` (categoria `workflow`)
- **Repositório / Git HEAD**: `nicobailon/pi-prompt-template-model` / `6da205917e`
- **Integridade do tarball**: `tarball_sha256: ec1b953cbd5feb92d4883a4f03a0b7de2a26b2e9bcf15be6db407de62746d55b` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `24` arquivos no tarball / `24` extraídos (`17` arquivos TypeScript na raiz, `8.092` LOC; `4` docs: `README.md`, `CHANGELOG.md`, `examples/best-of-n.md`, `package/skills/prompt-template-authoring/SKILL.md`; `3` metadados/assets: `package.json`, `LICENSE`, `banner.png`).
- **Dependências npm**: `1` (`minimatch`)
- **Lifecycle scripts**: nenhum (`package.json:49-51`)
- **Base auditada**: `~/source/pi-ext-ref-r2/26-pi-prompt-template-model/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: lidos `package.json`, `README.md` (1-250), `index.ts` (1-300 + mapeamento de todos os `registerCommand`/execuções), `deterministic-step.ts` (1-309), `tool-manager.ts` (1-219) e `model-selection.ts` (1-142), além da reconciliação de todos os 17 arquivos `.ts` e `package/skills/prompt-template-authoring/SKILL.md`. Equivalentes lidos no `nycode`: `packages/coding-agent/src/core/prompt-templates.ts:1-415`, `packages/coding-agent/src/extensions/subagent/index.ts`, `packages/coding-agent/src/extensions/goal/index.ts` e PR #464 (`packages/coding-agent/src/extensions/plan-mode/latch/phase-profile.ts`, `packages/coding-agent/src/extensions/goal/{verify-command,caps}.ts`).

## 2. Função, Arquitetura e Superfície Pi

`pi-prompt-template-model` transforma arquivos Markdown de prompt templates em uma DSL completa de orquestração por frontmatter YAML: seleção e fallback de modelo com restauração pós-turno (`model`, `thinking`, `restore`), injeção de habilidades (`skill`), condicionais inline (`<if-model>`), encadeamento (`chain`, `chainContext`), loops (`loop`, `rotate`, `fresh`, `converge`, `boomerang`), execução determinística de comandos/scripts (`run`/`command`/`script` antes do turno do LLM), e delegação para subagentes/paralelismo/`bestOfN` acoplada ao pacote externo `pi-subagents` via barramento `pi.events`.

- **Entrypoint Pi**: `./index.ts` + habilidade empacotada `prompt-template-authoring` em `package/skills/prompt-template-authoring/` (`package.json:67-74`).
- **Tools registradas**: `run-prompt` (opt-in via `/prompt-tool on`, enfileira execução para após o fim do turno, `tool-manager.ts:57-111`; 7 referências `registerTool` contadas no inventário pelo re-registro ao alterar configuração).
- **Comandos registrados**: um comando dinâmico por template encontrado + `/chain-prompts` (`index.ts:2149`) e `/prompt-tool` (`tool-manager.ts:114`).
- **Hooks registrados**: `session_start`, `session_shutdown`, `session_before_compact`, `session_compact`, `session_before_tree`, `before_agent_start`, `agent_end`, `model_select`.

## 3. Trechos Técnicos Relevantes

Execução de passos determinísticos via `/bin/bash -lc` declarados em frontmatter de template (`deterministic-step.ts:219-236`):

```ts
const child = execution.kind === "run"
  ? spawnProcess("/bin/bash", ["-lc", execution.command], { cwd: resolvedCwd, env })
  : execution.kind === "command"
    ? spawnProcess(execution.command, execution.args, { cwd: resolvedCwd, shell: execution.shell, env })
    : spawnProcess(resolvedScriptPath!, execution.args, { cwd: resolvedCwd, env });
```

Troca e restauração de modelo na sessão principal (`index.ts:104-107,157-160`, `model-selection.ts:118-138`): muda o modelo ativo da sessão para executar o template e volta ao modelo original ao finalizar. Em provedores com prompt caching por prefixo (Anthropic/OpenAI), alternar modelos no meio da sessão e restaurar imediatamente invalida o cache do prefixo nas duas transições.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` HIGH, `2` MEDIUM (`pi-extension-code` em `package/index.ts`, `pi-package-manifest` em `package/package.json`), `0` LOW.
- **Inspeção manual**:
  - `deterministic-step.ts:210-236` faz `spawn("/bin/bash", ["-lc", execution.command])` (e `shell: execution.shell`) sem passar pelo guard de permissões de bash. Mitigação parcial: `index.ts:265` condiciona carregamento de prompts do projeto a `ctx.isProjectTrusted()`.
  - `tool-manager.ts:59-110` permite que o modelo chame `/run-prompt` quando habilitado pelo usuário (`/prompt-tool on`), o que pode acionar templates com `deterministic-step`.
  - Sem rede outbound nem acesso a credenciais fora da API `ctx.modelRegistry`.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `1.445` tokens estimados (habilidade empacotada `prompt-template-authoring` + schema de `run-prompt` quando ativo). Além disso, trocar de modelo por template quebra o prompt cache da conversa principal.
- **Latência**: overhead de varredura de diretórios/settings em `prompt-loader.ts` (2.126 LOC) + espera por idle/compactação (`index.ts:205-262`).
- **Manutenção**: alta (`8.092` LOC de parser YAML customizado, condicionais XML, protocolos de eventos acoplados a `pi-subagents` e gerenciamento manual de collapse/boomerang na árvore de sessão).

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE`, `package.json:7`).
- **Viabilidade**: juridicamente livre, mas arquiteturalmente redundante e custosa.

## 7. Comparação Direta vs nycode (main + PR #464)

| Capacidade | `pi-prompt-template-model` 0.12.3 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Templates de prompt e argumentos | `$1`, `$@`, `${@:N:L}` (`args.ts`, 576 LOC) | Nativo em `packages/coding-agent/src/core/prompt-templates.ts:25-198` (`$1`, `$@`, `$ARGUMENTS`, `${N:-default}`, `${@:N:L}`) | Já coberto no `nycode` |
| Modelo e thinking por tarefa | Troca inline na sessão principal (quebra cache) ou delega via evento para `pi-subagents` | Subagentes com `model`/`thinking` próprio por definição (`extensions/subagent/`) + PR #464 Achado 17 (`plan-mode/latch/phase-profile.ts` cache-aware) | `nycode` (main + PR #464) superior e preserva cache |
| Pipelines, paralelismo e worktree | DSL YAML (`chain`, `parallel`, `bestOfN`, `worktree`) dependente de `pi-subagents` | Nativo em `extensions/subagent/` (single/parallel/chain/worktree) + `extensions/codemode/` (QuickJS WASM) + PR #464 Achados 15 e 16 | `nycode` muito superior |
| Loops iterativos com verificação | `--loop`, `--converge`, `deterministic-step` (`/bin/bash -lc` fora do guard) | `extensions/goal/` + PR #464 Achado 14 (`verify-command.ts` trust-gated, `caps.ts`, auditor isolado) | `nycode` (PR #464) mais seguro e nativo |

## 8. Veredito, Ação e Classe

- **Veredito**: `REJEITAR`.
- **Ação**: Nenhuma alteração no `nycode`. São `8.092` LOC construindo uma DSL de orquestração sobre frontmatter Markdown acoplada a `pi-subagents`, com execução `/bin/bash -lc` fora do guard e troca inline de modelo que penaliza prompt cache; todas as capacidades legítimas (templates com argumentos, modelos por subagente, perfis por fase, paralelismo em worktree e loops com verificação) já existem de forma nativa e superior no `nycode` `main` + PR #464.
- **Classe**: `C`.
