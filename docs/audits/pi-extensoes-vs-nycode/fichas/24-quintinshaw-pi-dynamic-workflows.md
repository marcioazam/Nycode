# Ficha 24 — @quintinshaw/pi-dynamic-workflows (3.15.3)

## 1. Metadados e Rastreabilidade

- **Pacote npm**: `@quintinshaw/pi-dynamic-workflows` (`3.15.3`)
- **Slug de auditoria**: `24-quintinshaw-pi-dynamic-workflows`
- **Ranking / Score**: `#24` / `56.91` (`dl_1m: 84,881`, `stars: 606`)
- **Repositorio / Tag / Git HEAD**: <https://github.com/QuintinShaw/pi-dynamic-workflows> / `v3.15.3` / `4df9c3d25b28eb0bc995ac2e265dafb3190a00ff`
- **Integridade do tarball**: `tarball_sha256: 00a5617dd3328d5420a2bb6497b4bd5ec2cac391c55aee97cd18813a51813808`, `shasum: b1a70213cc5dc589a64cc445ea8ca0735a381e85`
- **Licenca**: MIT (`package/LICENSE`)
- **Dependencias npm**: 1 (`acorn` para validacao/parse de AST do codigo de workflow)
- **Lifecycle scripts**: nenhum (`package.json`)
- **Base auditada**: `~/source/pi-ext-ref/24-quintinshaw-pi-dynamic-workflows/pkg/package/` contra worktree `nycode` SHA `34ac275fc`

## 2. Inventario e Cobertura de Leitura

- **Total de arquivos**: 210 no tarball / 210 extraidos (100% reconciliados): 204 arquivos de codigo/prompt (54.804 LOC — `src/`: 57 arquivos `.ts`, `extensions/workflow.ts`: 1, habilidades empacotadas: 29, `dist/`: 114 compilados espelho de `src/`, raiz: 3) e 6 arquivos binarios (`assets/readme/`). Primarios (sem `dist/`): 78 arquivos, 27.632 LOC.
- **Cobertura de leitura**:
  - Lidos integralmente ou em seus blocos centrais via `read_file`: `package.json`, `LICENSE`, `README.md` (1-400), `extensions/workflow.ts`, `src/pi-extension.ts`, `src/workflow-tool.ts`, `src/workflow-control-tool.ts`, `src/worktree.ts`, `src/web-tools.ts`, `src/child-cache-retention.ts`, `src/workflow-commands.ts`, `src/builtin-commands.ts`, `src/agent.ts` (1-600), `src/workflow.ts` (1-600 e 2150-2600), `src/workflow-editor.ts`, `src/usage-limit-scheduler.ts`, `src/model-routing.ts`, `src/pre-spawn-model.ts`, `src/effort-command.ts`, `src/extension-reload.ts`, `src/run-persistence.ts` (1-250), mais os dois `SKILL.md` principais (`workflow-authoring/SKILL.md` e `workflow-patterns/SKILL.md`).
  - Mapeamento exaustivo de todos os `registerCommand`, `registerTool` e `pi.on` em `src/`.
  - `dist/` (114 arquivos) corresponde a compilacao TypeScript de `src/` e nao foi relido em duplicidade.
- **Equivalentes `nycode` lidos**: `packages/coding-agent/src/extensions/codemode/{index.ts,tool.ts}` (1-300), `packages/coding-agent/src/extensions/subagent/{README.md,index.ts}` (1-250), `packages/coding-agent/src/extensions/subagent/core/{child.ts,worktree.ts}`, `packages/coding-agent/src/extensions/auto-resume/index.ts` (1-250) e `packages/durable/src/codemode/codemode.ts` (1-140).

## 3. Funcao e Arquitetura

O `@quintinshaw/pi-dynamic-workflows` oferece uma engine programatica para o agente orquestrar grafos dinamicos de subagentes em JavaScript (validado com `acorn` e executado em um `vm.createContext` de determinismo em `src/workflow.ts:2189`) com replay posicional baseado em journal, worktrees git, combinadores de qualidade e persistencia de execucao em segundo plano.

Os pilares arquiteturais verificados sao:

1. **Replay posicional com edicao e retomada (`src/workflow.ts:76-111,279-308`, `src/workflow-tool.ts:129-143,277-306`)**:
   - Cada etapa do workflow (chamadas de subagente, gates, checkpoints) grava entradas ordenadas em disco (`src/run-persistence.ts`).
   - Ao falhar no passo N, o agente pode corrigir o script do workflow e reexecutar com `resumeFromRunId`: os passos 1..N-1 cujos insumos nao mudaram sao reproduzidos instantaneamente do journal sem gastar novos tokens.
   - Em *fan-out* paralelo (`Promise.all`), a politica `replay-completed` permite reutilizar os filhos que ja terminaram e reexecutar somente os que falharam ou faltaram, sem re-rodar o lote inteiro.
2. **Controle fino de retencao de prompt-cache em filhos (`src/child-cache-retention.ts:19-40`)**:
   - Envolve a `streamFunction` de cada subagente filho quando `PI_WORKFLOW_AGENT_CACHE_RETENTION=short` (padrao recomendado para filhos efemeros), reduzindo o TTL de cache do filho para 5 minutos em vez de herdar o TTL longo (1h) da sessao pai — evitando pagar o sobrepreco de escrita de cache longo em subagentes que vivem poucos segundos.
3. **Saida estruturada garantida por schema com loop de reparo limitado (`src/agent.ts:177-219`)**:
   - Quando um passo exige `structured_output` (JSON Schema), o runner valida a resposta final do filho; se invalida, executa um loop limitado de reparo com ferramentas restritas ate convergir ou estourar o limite de tentativas.
4. **Combinadores componiveis de qualidade (`src/workflow.ts`, `workflow-patterns/SKILL.md`)**:
   - Primitivas de alto nivel prontas para o modelo compor: `verify()` (implementar + verificar + corrigir), `judgePanel()` (multiplos avaliadores independentes com sintese), `loopUntilDry()` (iterar ate convergir sem achados), `completenessCheck()`, `gate()` (aprovacao humana ou condicional) e `checkpoint()`.
5. **Sobrevivencia de execucoes em segundo plano entre trocas de sessao (`src/extension-reload.ts:75-164`)**:
   - Mantem um *handoff* em memoria no processo para que workflows em background sobrevivam a `/reload`, `/new`, `/resume` e `/fork` sem orfanar processos filhos ou perder o controle via `workflow_control`.
6. **Exposicao diferida de tools (`src/pi-extension.ts:188-215`)**:
   - Em versoes do Pi com `tool_search` (`exposure: "deferred"`), mantem `workflow` e `workflow_control` fora do prompt inicial, ativando `workflow_control` automaticamente no momento em que um workflow e iniciado.
7. **Comandos prontos e agendador de limite de uso (`src/builtin-commands.ts:29-50,173-233`, `src/usage-limit-scheduler.ts:104-219`)**:
   - Auto-escopo de revisao de codigo excluindo artefatos gerados (lockfiles, snapshots, dist) antes de montar o diff.
   - Agendador de retomada automatica com *jitter* ao atingir limite de uso do provedor.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Entrypoint Pi** (`package.json`): `./extensions/workflow.ts` (reexporta `src/pi-extension.ts`).
- **Tools registradas** (`src/pi-extension.ts`):
  - `workflow` (`src/workflow-tool.ts`): executa ou retoma (`resumeFromRunId`) scripts de orquestracao JS com subagentes, worktrees e combinadores.
  - `workflow_control` (`src/workflow-control-tool.ts`): inspeciona status, cancela, pausa ou responde gates de workflows ativos em segundo plano (com suporte a `exposure: "deferred"` e auto-ativacao ao iniciar run em `src/pi-extension.ts:188-215`).
- **Comandos registrados** (`src/workflow-commands.ts`, `src/builtin-commands.ts`, `src/effort-command.ts`): comandos de gestao de runs, editor de workflow, configuracao de modelo/esforco por papel e fluxos prontos (`/deep-research`, revisao de codigo com auto-escopo).
- **Hooks registrados**: `session_start`, `session_shutdown`, `before_agent_start`, `session_switch` / `session_fork` (coordenados via `src/extension-reload.ts`).
- **Custo de tokens (`o200k_base`)**:
  - Habilidades empacotadas: `13.712` tokens totais (29 arquivos, liderados por `workflow-authoring` e `workflow-patterns`, carregados sob demanda).
  - Prompts fixos: `0` tokens.
  - Descricao de tools: `2.838` tokens estimados (reduzivel para ~0 no turno inicial quando `exposure: "deferred"` esta ativo).

## 5. Trechos-Chave Comentados

Override de `cacheRetention` por subagente filho (`src/child-cache-retention.ts:19-40`):

```ts
// src/child-cache-retention.ts:19-40 (mecanismo verificado)
// Quando PI_WORKFLOW_AGENT_CACHE_RETENTION=short, envolve streamFunction do filho
// para forcar options.cacheRetention = "short" (TTL 5m), evitando sobrepreco 2x
// de cache write 1h em subagentes efemeros.
```

Exposicao diferida e auto-ativacao sob demanda de `workflow_control` (`src/pi-extension.ts:188-215`):

```ts
// src/pi-extension.ts:188-215
// Registra tools com exposure: "deferred" quando tool_search esta disponivel;
// ao iniciar uma execucao em background, promove workflow_control para ativa
// sem cobrar seus tokens de schema em sessoes que nunca usam workflows.
```

Nota critica sobre `vm.createContext` (`src/workflow.ts:2189`): o proprio codigo trata `node:vm` como realm de determinismo/isolamento de globais, **nao** como sandbox de seguranca (diferente do QuickJS WASM usado pelo `nycode`).

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado automatizado (`vetting-grego.json`)**: `exit 1`, `0` HIGH, `2` MEDIUM (`pi-extension-code`, `pi-package-manifest`).
- **Analise manual de codigo**:
  - **Execucao de processos**: spawns restritos a `git` e `gh` com `execFile` em `src/worktree.ts:7,13` e `src/builtin-commands.ts:13,90`.
  - **Rede / Hosts externos**: `src/web-tools.ts:106` realiza busca HTTP via scraping de HTML em `www.bing.com` como fallback do fluxo `/deep-research` (somente quando invocado). Nenhuma telemetria oculta.
  - **Credenciais**: os `cred_hits` apontados em `src/agent.ts:412,444,452` sao chamadas/comentarios da API oficial `ModelRuntime.create()` do SDK Pi para inicializar sessoes filhas.
  - **Isolamento de VM**: uso de `node:vm` (`src/workflow.ts:2189`) nao oferece fronteira de seguranca contra escape no processo Node; no `nycode`, qualquer adocao dessas ideias deve rodar sobre a sandbox QuickJS WASM existente (`packages/codemode/`) e `packages/durable/`.

## 7. Comparacao Direta vs nycode

O `nycode` ja cobre grande parte do dominio com tres blocos nativos: `packages/coding-agent/src/extensions/codemode/` (QuickJS WASM seguro), `packages/coding-agent/src/extensions/subagent/` (single/parallel/chain/background, ate 8 tasks / 4 concorrentes, isolamento por worktree em `core/worktree.ts:51-87`, fleet/team), `packages/durable/src/codemode/codemode.ts` (journal `nycode.codemode.journal`) e `packages/coding-agent/src/extensions/auto-resume/index.ts` (retomada com *jitter* em `index.ts:239` para erros transitorios e 429 de limite de conta em `index.ts:69-90,158-194`).

Mesmo assim, `@quintinshaw/pi-dynamic-workflows` traz cinco ideias de engenharia de alto valor que faltam no `nycode`:

| Capacidade | `pi-dynamic-workflows` v3.15.3 | `nycode` atual | Avaliacao |
| :--- | :--- | :--- | :--- |
| Sandbox de script | `node:vm` (nao e sandbox de seguranca, `src/workflow.ts:2189`) | QuickJS WASM (`packages/codemode/`) | `nycode` muito superior |
| Auto-resume de limite de uso | `src/usage-limit-scheduler.ts:104-219` | `extensions/auto-resume/index.ts:69-90,158-239` (429 headers + HUD cache + ±20% jitter) | Ja coberto no `nycode` |
| Isolamento por git worktree | `src/worktree.ts` | `extensions/subagent/core/worktree.ts:51-87` | Ja coberto no `nycode` |
| **Cache retention curto para filhos** | `src/child-cache-retention.ts:19-40` (`short` TTL em filhos efemeros) | **Ausente** em `extensions/subagent/core/child.ts` | **Economia direta de custo em subagentes** |
| **Edit-and-resume posicional + `replay-completed`** | `src/workflow.ts:76-111,279-308`, `src/workflow-tool.ts:129-143,277-306` | `packages/durable/src/codemode/codemode.ts` faz replay identico, mas sem `resumeFromRunId` com edicao nem politica de lacuna em fan-out | **Alto impacto em confiabilidade de pipelines longos** |
| **`structured_output` com reparo limitado** | `src/agent.ts:177-219` (schema JSON + retry com tools restritas) | **Ausente** na tool `subagent` (`extensions/subagent/index.ts`) | **Alto valor para orquestracao confiavel** |
| **Handoff de runs background entre `/reload`/`/fork`** | `src/extension-reload.ts:75-164` | Runs de subagente nao sobrevivem a substituicao de sessao com o mesmo handoff | **Robustez operacional** |
| **Auto-exclusao de artefatos gerados em review** | `src/builtin-commands.ts:29-50,173-233` | Nao centralizado em diffs de review | Melhoria util e barata |

## 8. Veredito

- **Acao**: `ADOTAR ideia (clean-room)`
- **Classe**: `A`
- **Justificativa objetiva**: O `nycode` ja possui fundacoes superiores de sandbox (QuickJS WASM) e auto-resume (429 + jitter), logo nao deve adotar o runtime `node:vm` deste pacote. Porem, quatro ideias especificas sao altamente cirurgicas e valem adocao *clean-room* prioritaria no `nycode`: (1) **override `cacheRetention: "short"` para subagentes efemeros** (`packages/coding-agent/src/extensions/subagent/`), reduzindo custo real de cache write 1h sem impacto funcional; (2) **`structured_output` com schema + loop de reparo limitado sem tools** no runner de subagentes; (3) **retomada com edicao (`resumeFromRunId`) e politica `replay-completed` para fan-outs** em `packages/durable/src/codemode/`; e (4) **handoff em processo de runs em background** atraves de `/reload` e troca de sessao.
