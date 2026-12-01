# Achado 06 — Subagentes: `cacheRetention: "short"`, Anti-TOCTOU, Scratch por Sessao e Handoff

- **Classificacao:** Classe A (reducao direta de custo, seguranca anti-TOCTOU e robustez de runtime de subagentes; 0 tokens/turno)
- **Acao:** MELHORAR existente (`packages/coding-agent/src/extensions/subagent/` e `packages/coding-agent/src/core/permissions/gate.ts`)
- **Prioridade:** P1
- **Tamanho:** M
- **Extensoes de origem:** `@quintinshaw/pi-dynamic-workflows` (`3.15.3`, licenca `MIT`, [24-quintinshaw-pi-dynamic-workflows.md](../fichas/24-quintinshaw-pi-dynamic-workflows.md)), `gentle-pi` (`5.1.0`, licenca `MIT`, [16-gentle-pi.md](../fichas/16-gentle-pi.md)) e `pi-subagents` (`0.90.0`, licenca `MIT`, [01-pi-subagents.md](../fichas/01-pi-subagents.md))

## 1. Problema e Trace Concreto no nycode

O subsistema de subagentes do nycode (`packages/coding-agent/src/extensions/subagent/`) ja se destaca pelo isolamento real via subprocessos `nycode --mode json -p` (`subagent/core/child.ts:189-216`), worktrees (`core/worktree.ts:51-87`) e respawn em foreground (`subagent/respawn/index.ts:45-66`). Porem, seis lacunas concretas afetam custo, seguranca e resiliencia:

1. **Sobrepreco de cache write 1h em subagentes efemeros (`subagent/core/child.ts:189-216`):** `agentInvocationArgs()` nao define `cacheRetention: "short"` para filhos efemeros. Quando a sessao pai usa retencao longa (1h), cada subagente que vive 15-60 segundos paga tarifa 2x de escrita de cache 1h sem jamais reutilizar o cache alem de poucos minutos.
2. **Extensoes visuais carregadas em filhos e destrutivos renunciaveis em `NYCODE_SUBAGENT=1`:** `extensions/memory/index.ts:506-509` ja faz short-circuit em `NYCODE_SUBAGENT=1`, mas extensoes visuais/TUI (status, banners, widgets) ainda inicializam handlers/timers dentro de processos filhos headless (`--mode json -p`). Alem disso, se o pai ativou bypass de permissoes, filhos nao possuem bloqueio nao-renunciavel especifico para comandos destrutivos de workspace/sistema.
3. **Corrida TOCTOU de modo de permissao em `core/permissions/gate.ts:59-76`:**
   - Trace concreto: `gateToolCall()` chama `nativeOutcome()` (`gate.ts:69`) lendo `NYCODE_PERMISSION_MODE` e `isBypassOn()` (`gate.ts:39,42`), e quando o resultado e `"ask"`, faz `await ctx.ui.confirm(...)` (`gate.ts:72`). Se durante o `await` o modo de permissao ou estado de bypass mudar (ex.: usuario alterna modo restrito ou sessao muda contexto), o gate retorna `undefined` (permite a chamada) sem revalidar se a epoca de modo mudou.
4. **`TMPDIR` compartilhado sem isolamento nem sweep seguro por sessao:** comandos executados por filhos gravam temporarios no `/tmp` global sem diretorio de sessao dedicado nem limpeza segura validando PID + token de inicio contra reciclagem de PID.
5. **Planejador de `abort-recovery` limitado (`subagent/respawn/index.ts:48`):** `shouldRespawn()` retorna imediatamente `undefined` quando `i.wasAborted` e verdadeiro (`respawn/index.ts:48`), nao distinguindo um cancelamento explicito do usuario de um abort vazio de provedor/compactacao sem tool calls em aberto (e so atua no foreground).
6. **Perda de controle de runs background em `/reload`:** quando o usuario executa `/reload` ou troca de sessao, o registro em memoria dos runs em background nao e transferido por handoff em processo, dificultando acompanhamento e parada limpa.

## 2. Como as Extensoes Pi Resolvem

- **`@quintinshaw/pi-dynamic-workflows@3.15.3`:**
  - `src/child-cache-retention.ts:19-40`: forca `cacheRetention = "short"` (TTL 5 min) em subagentes efemeros via env/wrapper, eliminando o sobrepreco 2x de escrita de cache longo (1h).
  - `src/extension-reload.ts:75-164`: mantem handoff em memoria no processo pai para que runs em background sobrevivam a `/reload`, `/new` e `/fork` sem orfanar processos filhos.
- **`gentle-pi@5.1.0`:**
  - `extensions/pi-pretty.ts:68`, `extensions/child-context.ts`, `extensions/child-safety.ts`: retorno imediato em extensoes visuais quando rodando como filho + bloqueio nao-renunciavel de comandos destrutivos em filhos.
  - `extensions/gentle-ai.ts:13590-13599`: captura `modeEpoch` antes de qualquer `await` na admissao de ferramenta e bloqueia com pedido de retry seguro se `modeEpoch !== currentEpoch()` apos o `await`.
  - `extensions/session-scratch.ts`: cria `TMPDIR` isolado por sessao e faz sweep de sessoes mortas validando PID + start token do processo antes de remover artefatos.
- **`pi-subagents@0.90.0`:**
  - `src/runs/shared/abort-recovery.js:68-100` (108 LOC): planejador puro de 1 unica tentativa de retomada para aborts vazios de provider/compaction, recusando retomada se houver tool calls pendentes, cancelamento explicito ou budget esgotado.

### Essencial vs. Descartado

- **Essencial (adotar em clean-room):** `cacheRetention: "short"` em subagentes efemeros, short-circuit em extensoes visuais para `NYCODE_SUBAGENT=1` + politica nao-renunciavel para filhos, rechecagem `modeEpoch` pos-`await` em `core/permissions/gate.ts`, `TMPDIR` por sessao com sweep seguro por PID/start-time, planejador puro `abort-recovery` (1 tentativa) e handoff in-process de background runs em `/reload`.
- **Descartado:** runtime `node:vm`, monkey-patching de `AgentSession.prototype.compact` ou mutacao global de `process.env` para rodar filhos in-process (`pi-subagents`), e o binario Go / `postinstall` de `gentle-pi`.

## 3. Beneficio, Custo e Riscos

| Dimensao | Impacto estimado |
| :--- | :--- |
| Tokens por turno (`o200k_base`) | **0 tokens** extras — e **reducao real de custo em USD** nos subagentes (evita tarifa 2x de cache write 1h em filhos efemeros) |
| Latencia no caminho critico | Reducao de boot de filhos (extensoes visuais fazem early-return); checagem de `modeEpoch` e O(1) (inteiro em memoria) |
| Manutencao / LOC | ~450-650 LOC em modulos pequenos e isolados (`gate.ts`, `child.ts`, `respawn/abort-recovery.ts`, `scratch.ts`, `reload-handoff.ts`) |
| Seguranca | Fecha corrida TOCTOU em `gateToolCall`, impede filhos de contornar bloqueios destrutivos e previne remocao acidental de diretorios por reciclagem de PID |
| Licenca / atribuicao | Implementacao clean-room inspirada em `@quintinshaw/pi-dynamic-workflows@3.15.3` (`MIT`), `gentle-pi@5.1.0` (`MIT`) e `pi-subagents@0.90.0` (`MIT`) |

Riscos operacionais: (1) filhos de longa duracao (> 15 min) podem preferir cache longo — mitigar permitindo override explicito por env/flag (`NYCODE_SUBAGENT_CACHE_RETENTION=long`, padrao `"short"`); (2) sweep de `TMPDIR` em sistemas nao-Linux onde `/proc/<pid>/stat` nao existe — mitigar validando `ps -p <pid> -o lstart=` (e falhando fechado: nunca apagar se o start time nao puder ser comprovado como distinto ou processo morto com `ESRCH`).

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a alterar ou criar

- `packages/coding-agent/src/extensions/subagent/core/child.ts` — propagar `NYCODE_CACHE_RETENTION=short` (salvo override explicito) no ambiente dos filhos efemeros e sinalizar modo filho para policy nao-renunciavel.
- `packages/coding-agent/src/core/permissions/bypass-state.ts` e `packages/coding-agent/src/core/permissions/gate.ts` — manter contador monotonico `permissionModeEpoch()` incrementado a cada mudanca de bypass/modo; em `gateToolCall()` (`gate.ts:59-76`), capturar `const epoch = permissionModeEpoch()` antes de `await ctx.ui.confirm(...)` e, se `epoch !== permissionModeEpoch()` apos o `await`, retornar `{ block: true, reason: "Permission mode changed during confirmation; retry under the current mode." }`. Em `NYCODE_SUBAGENT=1`, negar comandos destrutivos classificados como `child-non-waivable` mesmo com `bypass: true`.
- Extensoes puramente visuais em `packages/coding-agent/src/extensions/` (status/widgets/banners) — adicionar guarda inicial `if (process.env.NYCODE_SUBAGENT === "1") return;` no entrypoint.
- `packages/coding-agent/src/extensions/subagent/core/scratch.ts` — criar `TMPDIR` por sessao (`0700`) com manifesto `{ pid, startedAt, bootId? }` e executar sweep de diretorios orfaos validando PID morto (`ESRCH`) ou divergencia comprovada de start token.
- `packages/coding-agent/src/extensions/subagent/respawn/abort-recovery.ts` — planejador puro `planAbortRecovery(input)` concedendo no maximo 1 retomada para abort vazio de provider/compaction sem tool calls em aberto e sem stop explicito do usuario.
- `packages/coding-agent/src/extensions/subagent/fleet/reload-handoff.ts` — registro em `globalThis` via `Symbol.for("nycode.subagent.backgroundHandoff")` preservando handles de runs background atraves de `session_shutdown` (`reason === "reload"`) e reanexando em `session_start`.

### Contratos TypeScript (erasable TS, sem `any`, unioes tipadas por `kind`)

```ts
export type ChildCacheRetention = "short" | "long" | "none";

export interface AbortRecoveryInput {
  readonly abortSource: "user" | "provider-or-compaction" | "timeout";
  readonly hasOpenToolCalls: boolean;
  readonly hasAssistantText: boolean;
  readonly recoveryAttempts: number;
  readonly budgetExhausted: boolean;
}

export type AbortRecoveryPlan =
  | { readonly kind: "recover"; readonly reason: string }
  | { readonly kind: "skip"; readonly reason: string };

export interface ScratchLease {
  readonly dir: string;
  readonly pid: number;
  readonly processStartToken: string;
}
```

### Testes

- `packages/coding-agent/test/core/permissions/gate-toctou.test.ts` — altera modo/bypass enquanto `ctx.ui.confirm` esta pendente e verifica bloqueio anti-TOCTOU; testa bloqueio nao-renunciavel de destrutivo sob `NYCODE_SUBAGENT=1` + `bypass: true`.
- `packages/coding-agent/test/extensions/subagent-hardening.test.ts` — propagacao de `cacheRetention: "short"` em filhos efemeros, `planAbortRecovery` (todas as combinacoes de `abortSource`, tool calls abertas, 2a tentativa negada, budget esgotado), criacao/sweep seguro de `TMPDIR` por PID/start token e sobrevivencia de handle background em `/reload`.

## 5. Plano de Eval, Aceite e Rollback

- **Por que e Classe A (invariante de modelo):** altera apenas TTL de cache de filhos, seguranca deterministica de admissao, higiene de `TMPDIR` e ciclo de vida de processo; 0 tokens adicionados e sem mudanca de comportamento em tarefas bem-sucedidas.
- **Verificacao deterministica:**
  1. `npm run check` limpo.
  2. `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/core/permissions/gate-toctou.test.ts test/extensions/subagent-hardening.test.ts`.
  3. `./test.sh` e `python3 bench/contract/speed.py` verificando reducao de tempo de boot em filhos e zero regressao.
- **Criterios de aceite:**
  1. Subagentes efemeros recebem `cacheRetention: "short"` por padrao; override explicito continua funcionando.
  2. Mudanca de modo/bypass durante `await ctx.ui.confirm()` bloqueia a chamada em `gateToolCall()`.
  3. Extensoes visuais nao registram timers/widgets em `NYCODE_SUBAGENT=1` e filhos nao renunciam bloqueios destrutivos.
  4. `TMPDIR` por sessao e limpo apenas quando a identidade do processo dono esta comprovadamente encerrada; `planAbortRecovery` limita retomadas a 1 tentativa segura; runs background continuam controlaveis apos `/reload`.
- **Rollback (two-way door):** cada mecanismo e independente e controlado por modulos dedicados; reverter o commit nao afeta sessoes persistidas nem contratos de ferramentas.
