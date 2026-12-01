# Achado 15 — Endurecimento de Subagentes: Deadline Steer, Capability Ceiling, Outbox, Anti-Deadlock e Structured Output

- **Classificacao:** `Classe B`
- **Acao:** `MELHORAR existente`
- **Prioridade:** `P1`
- **Tamanho:** `G`
- **Extensoes de origem:**
  - `pi-subagents` v0.90.0 (`MIT`, [Ficha 01](../fichas/01-pi-subagents.md))
  - `@tintinweb/pi-subagents` v0.26.3 (`MIT`, [Ficha 13](../fichas/13-tintinweb-pi-subagents.md))
  - `gentle-pi` v5.1.0 (`MIT`, [Ficha 16](../fichas/16-gentle-pi.md))
  - `@quintinshaw/pi-dynamic-workflows` v3.15.3 (`MIT`, [Ficha 24](../fichas/24-quintinshaw-pi-dynamic-workflows.md))

## 1. Problema e Trace Concreto no nycode

O subsistema `packages/coding-agent/src/extensions/subagent/` do `nycode` (SHA `34ac275fc`, 49 arquivos / 10.428 LOC) ja supera as extensoes Pi em isolamento de processo (`spawnChild` em process group proprio em `core/run.ts:204-234`, `core/child.ts:189-216`), coordenacao `team` (`team/tasks.ts:69-163`), steering com acks (`fleet/inbox.ts:25-65`) e roteamento deterministico (`routing/route.ts:68-167`). Ainda assim, seis lacunas reais emergem em delegacoes paralelas e aninhadas:

1. **Sem `timeout_ms` nem checkpoint antes do corte:** `core/run.ts:161-188` controla apenas `maxTurns` (emitindo nota parcial ao fim), mas um subagente preso em operacao lenta nao tem teto de wall-time nem aviso previo para produzir um handoff util antes do encerramento forcado.
2. **Teto de capacidades nao composicional entre niveis aninhados:** `routing/capabilities.ts:26-80` aplica `narrowList`/`narrowSkills`, e `nesting/index.ts:68-97` impoe limites de profundidade/custo, mas nao existe um objeto imutavel de intersecao monotonica (`allowedTools`, `allowedAgents`, `denyExtensions`, teto de `thinking`) composto entre sessao pai, politica e filhos aninhados.
3. **Churn de turnos em entregas background e dreno headless:** multiplos subagentes background lancados no mesmo turno podem acordar o pai separadamente a cada conclusao, gerando turnos redundantes, sem `group-join` nem dreno deterministico em `agent_before_settle`.
4. **Risco de deadlock em concorrencia aninhada:** se filhos de `depth >= 1` entrarem em fila bloqueante no mesmo pool de concorrencia do pai, todos os slots podem ficar ocupados por pais aguardando filhos enfileirados.
5. **Ausencia de `structured_output` validado por schema:** `extensions/subagent/index.ts` devolve texto livre; consumidores programaticos precisam parsear prosa ou gastar turnos re-pedindo JSON valido.
6. **Ausencia de escopo declarativo de escrita e separacao `attested` vs `verified`:** em lotes paralelos de escritores, nao ha validacao previa de `## Allowed edit surfaces` com mascaramento de segredos nos diagnosticos de reparo, nem distincao explicita no resultado entre auto-declaracao do filho (`attested`) e verificacao independente do harness (`verified`).

Trace concreto no `nycode` hoje:

1. O pai despacha 4 subagentes em background para editar 4 modulos distintos.
2. Dois deles concluem com 300 ms de diferenca, disparando 2 turnos separados no pai; o terceiro edita acidentalmente um arquivo compartilhado fora do modulo pedido; o quarto trava em um loop de testes sem `timeout_ms` e precisa ser morto abruptamente sem entregar o resumo do que ja descobriu.

## 2. Como as Extensoes Pi Resolvem

As quatro extensoes de origem trazem primitivas complementares e cirurgicas:

- **Deadline checkpoint steer (`pi-subagents`, `src/runs/background/subagent-runner.js:3277-3299`, [Ficha 01](../fichas/01-pi-subagents.md)):** dispara um steer automatico `checkpointBeforeDeadlineMs` antes do prazo final para que o subagente conclua a operacao atual e escreva handoff util antes do SIGTERM/SIGKILL.
- **Intersecao monotonica de capacidades (`pi-subagents`, `src/runs/shared/capability-ceiling.js:109-128`, [Ficha 01](../fichas/01-pi-subagents.md)):** `intersectSubagentCapabilityCeilings` faz intersecao estrita de `allowedTools` e `allowedAgents` e OR logico de `denyExtensions`, garantindo que nenhum filho amplie privilegios do pai.
- **Separacao `attested` vs `verified` e `abort-recovery` (`pi-subagents`, `src/runs/shared/acceptance.js`, `abort-recovery.js:68-100`, [Ficha 01](../fichas/01-pi-subagents.md)):** separa auto-relato do modelo de evidencia verificada pelo runtime (rejeitando categoricamente o `shell: true` com `process.env` de `acceptance.js:1417-1423`).
- **Outbox com `group-join`, dreno em `agent_before_settle` e pool nested sem fila (`@tintinweb/pi-subagents`, `src/completion-outbox.ts`, `src/group-join.ts`, `src/index.ts:1485,1518-1565`, `src/agent-manager.ts`, `src/workflow/json-schema.ts`, [Ficha 13](../fichas/13-tintinweb-pi-subagents.md)):** agrupa conclusoes do mesmo turno (janela de 200 ms / 30 s + straggler 15 s), drena pendentes em modo headless via `agent_before_settle`, recusa imediatamente spawns aninhados quando o pool `nested` lota (eliminando deadlock), e aplica linter estatico de insatisfatibilidade de JSON Schema antes de chamar o modelo.
- **`## Allowed edit surfaces` com `maskSecrets` (`gentle-pi`, `lib/bounded-writer-admission.ts:1-200,110-137`, `extensions/gentle-ai.ts:13538-13562`, [Ficha 16](../fichas/16-gentle-pi.md)):** valida caminhos/globs relativos antes do despacho de escritores, rejeitando caminhos absolutos, `..` e `.` inteiro, e mascarando eventuais segredos nas mensagens de erro de admissao.
- **`structured_output` com loop de reparo limitado sem tools e `cacheRetention: "short"` (`@quintinshaw/pi-dynamic-workflows`, `src/agent.ts:177-219`, `src/child-cache-retention.ts:19-40`, [Ficha 24](../fichas/24-quintinshaw-pi-dynamic-workflows.md)):** valida a resposta final contra JSON Schema e, se invalida, executa ate 2 tentativas curtas de reparo sem ferramentas; aplica TTL curto de prompt cache em filhos efemeros.

**Separacao entre essencial e descartado:**

- **Essencial a adotar:** as seis primitivas acima em implementacao clean-room sobre os subprocessos isolados do `nycode`.
- **Descartado:** execucao in-process mutando `process.env` ou `AgentSession.prototype.compact` (`pi-subagents`, `child-session.js:137-163`), `node:vm` vulneravel (`@tintinweb/pi-subagents`, `meta.ts:250-251` e `worker-source.ts:950-953`), `shell: true` em `acceptance.js:1417`, upload para Gist (`subagent-runner.js:302-312`), `postinstall` Go de `gentle-pi`, e superficies gigantes de tools (36,8k a 73,9k tokens).

## 3. Beneficio, Custo e Riscos

| Dimensao | Estimativa e Analise |
| --- | --- |
| Tokens por turno (`o200k_base`) | **+90 a +140 tokens** no schema da tool `subagent` existente (`timeout_ms`, `structured_output`, `allowed_edit_surfaces`). Zero tools novas obrigatorias no pai. Economia de turnos inteiros via `group-join` (menos acordadas fragmentadas) e economia de `cacheWrite` via `cacheRetention: "short"` nos filhos efemeros. |
| Latencia | `group-join` adiciona no maximo 200 ms de coalescencia no `turn_end` (ou ate o fechamento do grupo) em troca de reduzir N turnos do pai para 1; `timeout_ms` + deadline steer evita esperas indefinidas; linter de JSON Schema e validacao de superficies rodam em < 2 ms. |
| Manutencao / LOC | ~950 a 1.300 LOC distribuidas em 6 modulos coesos (< 250 LOC cada) dentro de `packages/coding-agent/src/extensions/subagent/` (respeitando limite de 800 linhas/arquivo e <= 7 arquivos por subdiretorio). |
| Seguranca | Eleva fortemente a postura de seguranca: `capability-ceiling` impede escalacao em arvores aninhadas; `allowed_edit_surfaces` bloqueia travessia `..`, caminhos absolutos e raiz inteira `.`, mascarando segredos via `maskSecrets`; verificacao `verified` nunca usa `shell: true` e passa pelo gate de permissoes nativo; pool `nested` elimina deadlocks de recursos. |
| Licenca / clean-room | Todas as quatro extensoes de origem sao `MIT`. Implementacao 100% clean-room adaptada ao modelo de subprocesso JSON (`nycode --mode json -p`) e `fleet/inbox.ts` do `nycode`. |

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a criar e modificar em `packages/coding-agent/src/extensions/subagent/`

- `core/deadline.ts`: agenda `checkpointAt = timeoutMs - Math.min(30_000, Math.floor(timeoutMs * 0.2))` enviando steer via `fleet/inbox.ts:25-65` solicitando handoff imediato antes de disparar abort/kill do process group em `core/run.ts:204-234`.
- `routing/ceiling.ts`: `intersectCapabilityCeilings(...ceilings)` compondo `allowedTools`, `allowedAgents`, `denyExtensions` (OR) e `maxThinkingLevel` (minimo ordinal), serializado via env/arg para filhos em `core/child.ts:189-216` e aplicado antes de qualquer execucao em `routing/capabilities.ts:26-80`.
- `fleet/outbox.ts`: `CompletionOutbox` + `TurnGroupJoin` (agrupa spawns disparados no mesmo `turnId`, flush no `turn_end` ou debounce de 200 ms, timeout de grupo configuravel + janela de straggler) e gancho em `agent_before_settle` drenando conclusoes pendentes em modo headless (`-p` / `--mode json`).
- `nesting/pool.ts`: separa capacidade `foreground`, `background` (enfileiravel) e `nested` (`depth >= 1`: recusa imediata com erro estruturado `nested_pool_exhausted` quando cheio, nunca bloqueia em fila).
- `core/structured-output.ts`: linter estatico de insatisfatibilidade de JSON Schema (rejeita `required` fora de `properties` com `additionalProperties: false`, `minimum > maximum`, `minLength > maxLength`, profundidade excessiva) + validacao do resultado final do filho + ate 2 turnos curtos de reparo sem ferramentas (`--no-tools`).
- `core/edit-surfaces.ts` e `core/acceptance.ts`:
  - Validador de `## Allowed edit surfaces` (ou parametro `allowed_edit_surfaces`) rejeitando absolutos, `..`, `.` e globs na raiz, com diagnosticos filtrados por `maskSecrets()` (linear, sem regex catastrofica) e enforcement de `tool_call` no filho via env de escopo.
  - Campo explicito `acceptance: AcceptanceStatus` no resultado do subagente separando `none`, `attested` (modelo declarou conclusao) e `verified` (evidencia checada independentemente pelo harness sem `shell: true`).

### Contratos TypeScript (erasable TS, unioes discriminadas por `kind`)

```ts
export interface SubagentCapabilityCeiling {
  readonly allowedTools?: readonly string[];
  readonly allowedAgents?: readonly string[];
  readonly denyExtensions: boolean;
  readonly maxThinkingLevel?: "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
  readonly sources: readonly string[];
}

export type PoolAdmissionResult =
  | { kind: "admitted"; slotId: string; pool: "foreground" | "background" | "nested" }
  | { kind: "queued"; position: number; pool: "foreground" | "background" }
  | { kind: "rejected_anti_deadlock"; depth: number; activeNested: number; maxNested: number };

export type AcceptanceStatus =
  | { kind: "none" }
  | { kind: "attested"; claim: string }
  | { kind: "verified"; checkedFiles: readonly string[]; checksPassed: number };

export type StructuredOutputResult =
  | { kind: "valid"; value: unknown; repairAttempts: number }
  | { kind: "schema_unsatisfiable"; diagnostics: readonly string[] }
  | { kind: "validation_failed"; errors: readonly string[]; repairAttempts: number };
```

### Testes unitarios e de integracao

- `packages/coding-agent/test/extensions/subagent-deadline-ceiling.test.ts`: testa disparo do checkpoint steer antes do kill por `timeout_ms` e composicao monotonica de `intersectCapabilityCeilings` em cadeias de 3 niveis (impedindo escalacao de tools, agentes ou thinking).
- `packages/coding-agent/test/extensions/subagent-outbox-pool.test.ts`: testa coalescencia de `TurnGroupJoin`, dreno em `agent_before_settle` no modo headless e recusa imediata `rejected_anti_deadlock` sob saturacao do pool `nested`.
- `packages/coding-agent/test/extensions/subagent-structured-surfaces.test.ts`: testa linter de JSON Schema insatisfativel, loop de reparo limitado sem tools, bloqueio de superficies invalidas com `maskSecrets` em tokens sinteticos e diferenciacao `attested` vs `verified`.

## 5. Plano de Eval Baseline vs Candidato, Aceite e Rollback

### Eval pareado em `packages/evals/` e benchmark em `bench/`

1. **Suite comportamental dedicada (`packages/evals/evals/subagent-hardening.eval.ts`):**
   - Definir cenarios com `describeEval(..., { harness, judges: [judge], judgeThreshold: null })` comparando `baseline` (subagente atual) vs `candidate` (6 primitivas ativas, `runsPerVariant >= 5`): (a) fan-out de 3 subagentes paralelos com `allowed_edit_surfaces` disjuntas (verifica zero colisao de arquivos e coalescencia em 1 entrega de `group-join`), (b) subagente com `structured_output` obrigatorio em esquema estrito (mede taxa de conformidade JSON sem erro de parsing), e (c) subagente limitado por `timeout_ms` curto produzindo handoff acionavel no checkpoint steer.
2. **Gate de regressao no benchmark oficial (`bench/`):**
   - Executar apenas o braco `nycode` candidato contra `docs/bench/baseline-main`, sem rerodar `cc-vanilla`/`pi-vanilla`:

```bash
python3 bench/run.py run --arm nycode --tier pr --budget-usd 25
python3 bench/run.py run --arm nycode --tier hard --budget-usd 50
```

### Criterios de aceite objetivos

- **Gate sequencial (`docs/bench/RUNBOOK.md`):** limite inferior do IC90 pareado `> -10 pp` contra `docs/bench/baseline-main`, zero regressao de seguranca e razao pareada de custo e turnos `<= 1,10`.
- **Metricas de merito:** na suite `subagent-hardening.eval.ts`, >= 95% de conformidade de `structured_output`, reducao de turnos de coordenacao no pai em fan-out paralelo e 0 violacoes de `allowed_edit_surfaces` ou escalacoes de `capability-ceiling`.
- **Qualidade estatica:** `npm run check`, `./test.sh` e cobertura `>= 80%` no diff.

### Rollback (two-way door)

- Os novos parametros (`timeout_ms`, `structured_output`, `allowed_edit_surfaces`) sao opcionais na tool `subagent`; `group-join` e `cacheRetention: "short"` ficam sob flags de configuracao em `subagent` settings. Desativar as flags restaura o despacho atual sem alterar formato de sessoes ou protocolos `fleet`/`team`.
