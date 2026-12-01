# Achado 17 — Disciplina de Cache por Latch, Snapshot Imutavel de Drift e Perfis por Fase no Plan Mode

- **Classificacao:** `Classe B`
- **Acao:** `MELHORAR existente`
- **Prioridade:** `P2`
- **Tamanho:** `P`
- **Extensoes de origem:** `@plannotator/pi-extension` v0.29.8 (`MIT OR Apache-2.0` declarado em `package.json:7`, [Ficha 06](../fichas/06-plannotator-pi-extension.md))

## 1. Problema e Trace Concreto no nycode

Em seguranca e verificacao de execucao, o `plan-mode` do `nycode` (SHA `34ac275fc`) ja e claramente superior ao `@plannotator/pi-extension`: impoe allowlist estrita de `bash` sem redirecionamento/substituicao (`packages/coding-agent/src/extensions/plan-mode/utils.ts:26-250`), propaga `NYCODE_PLAN_READONLY=1` para subagentes (`plan-mode/index.ts:63,521-536`) e exige revisao pos-execucao via `plan-gate` (`packages/coding-agent/src/extensions/plan-gate/index.ts:83-194`). Contudo, tres fragilidades concretas existem em `packages/coding-agent/src/extensions/plan-mode/index.ts`:

1. **Reinjecao repetida de framing a cada turno:** em `plan-mode/index.ts:565-606`, o hook `before_agent_start` injeta uma nova mensagem oculta `plan-mode-context` (durante planejamento) ou `plan-execution-context` (durante execucao) em **todos os turnos**, acumulando copias quase identicas no historico e aumentando o custo de entrada sem necessidade, alem de nao emitir um contra-aviso explicito quando o usuario sai do plan mode de volta para idle.
2. **Sem snapshot imutavel nem alerta de drift do plano aprovado:** apos o usuario aprovar no menu `Execute / Stay / Refine` (`plan-mode/index.ts:369-387`), a execucao confia na leitura corrente do arquivo `planFile`. Se o arquivo em disco for editado externamente ou alterado por engano apos a aprovacao, nao ha comparacao contra o texto exato aprovado pelo usuario.
3. **Sem perfis opcionais de modelo/thinking por fase:** usuarios que desejam planejar com um modelo de raciocinio alto (`high`/`xhigh`) e executar com modelo/esforco mais rapido precisam alternar manualmente em toda transicao, sem restauracao automatica que respeite overrides manuais.

Trace concreto no `nycode` hoje:

1. O usuario entra em `/plan` e conversa por 8 turnos refinando um plano complexo.
2. `plan-mode/index.ts:565-586` anexa o bloco `[PLAN MODE ACTIVE]` (~230 tokens) em cada um dos 8 turnos (~1.840 tokens duplicados no historico).
3. Ao sair do `/plan` sem executar, o historico retem 8 blocos `[PLAN MODE ACTIVE]` e nenhum aviso explicito de revogacao, levando o modelo ocasionalmente a continuar recusando edicoes no turno seguinte.
4. Quando o usuario aprova o plano e edita uma nota no arquivo do plano durante a execucao, o agente nao recebe sinal claro de que o arquivo divergiu do snapshot aprovado.

## 2. Como as Extensoes Pi Resolvem

Em `@plannotator/pi-extension` v0.29.8 ([Ficha 06](../fichas/06-plannotator-pi-extension.md)), esses tres pontos sao resolvidos com mecanica simples e append-only:

- **Latch `framingDelivered` + `PLAN_MODE_OFF_NOTICE` (`index.ts:234-235,2459-2472,2778-2782`):** nunca muta `systemPrompt` e nunca remove mensagens antigas no hook `context` (o que invalidaria o prefixo de prompt cache). Injeta o framing de fase **uma unica vez** por transicao (`framingDelivered = true`), reabrindo o latch apenas em `session_compact` ou mudanca real de fase, e emite `PLAN_MODE_OFF_NOTICE` uma unica vez ao voltar para idle.
- **Snapshot imutavel `approvedPlanContent` e alerta de drift (`index.ts:436-443,2221-2301`):** no instante da aprovacao, grava o texto exato aprovado (`approvedPlanContent`) em uma entry da sessao; se o arquivo em disco diferir (`fileDiffers`), alerta explicitamente o modelo para seguir o snapshot aprovado e ignorar divergencias nao revisadas.
- **Perfis opcionais por fase com respeito a selecao manual e trust (`index.ts:733-738,845-863,2719-2740`, `config.ts:303-307`):** salva `(model, thinkingLevel)` antes de entrar em planejamento (`captureSavedState`), aplica o perfil configurado da fase (`planning` / `executing`) bloqueando configuracoes de projeto quando `!ctx.isProjectTrusted()`, e registra escolhas manuais feitas via `model_select` para nunca sobrescrever a escolha deliberada do usuario.

**Separacao entre essencial e descartado:**

- **Essencial a adotar:** latch `framingDelivered` + contra-aviso `PLAN_MODE_OFF_NOTICE` + reabertura em `session_compact`, snapshot imutavel `approvedPlanContent` com verificacao de drift em disco, e perfis opcionais de modelo/thinking por fase preservando selecao manual e trust de projeto.
- **Descartado:** telemetria opt-out `POST https://ping.plannotator.ai/ping` (`generated/daily-ping.ts:8,48-49,69`), encaminhamento padrao de URLs para Jina Reader (`https://r.jina.ai/<url>` em `index.ts:1379-1384`, `generated/url-to-markdown.ts:264-278`), `bash` irrestrito em plan mode (`index.ts:11,2306-2319`), checagem de escrita sem `realpathSync` (`tool-scope.ts:50-57`) e o pacote de 75 MB de HTML/WASM.

## 3. Beneficio, Custo e Riscos

| Dimensao | Estimativa e Analise |
| --- | --- |
| Tokens por turno (`o200k_base`) | **Economia liquida direta:** substitui `N * ~230` tokens repetidos por `1 * ~230` tokens na entrada da fase + `1 * ~45` tokens de `PLAN_MODE_OFF_NOTICE` na saida. Em uma sessao de 10 turnos de planejamento + 10 de execucao, economiza ~3.500 tokens de historico e preserva o prefixo de prompt cache intacto. |
| Latencia | Desprezivel (< 1 ms para comparacao de string/SHA-256 do plano aprovado contra `planFile`). |
| Manutencao / LOC | ~180 a 260 LOC em `packages/coding-agent/src/extensions/plan-mode/` (modulo `phase-profile.ts` + ajustes pontuais em `index.ts` e `messages.ts`). |
| Seguranca | Mantem 100% da allowlist de `bash` (`plan-mode/utils.ts:26-250`) e `NYCODE_PLAN_READONLY=1`. Perfis de modelo/thinking vindos de configuracao de projeto so sao lidos se o projeto estiver explicitamente confiavel (`isProjectTrusted`). Zero telemetria, zero rede externa. |
| Licenca / clean-room | `@plannotator/pi-extension` declara `MIT OR Apache-2.0` (sem arquivo `LICENSE` fisico no tarball). Implementacao 100% clean-room sobre `extensions/plan-mode/` do `nycode`. |

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a modificar e criar em `packages/coding-agent/src/extensions/plan-mode/`

- `packages/coding-agent/src/extensions/plan-mode/messages.ts`:
  - Adicionar `PLAN_MODE_OFF_NOTICE` (aviso conciso de encerramento/revogacao de restricoes do plan mode) e `formatPlanDriftNotice(planFile)` para alertar divergencia entre o snapshot aprovado e o arquivo em disco.
- `packages/coding-agent/src/extensions/plan-mode/phase-profile.ts`:
  - Gerenciador de perfis opcionais `settings.planMode.profiles` (`planning?: { model?: string; thinking?: ThinkingLevel }`, `executing?: { model?: string; thinking?: ThinkingLevel }`), com captura de estado anterior (`savedModel`, `savedThinking`), rastreamento de override manual no evento `model_select` (se o usuario trocou manualmente durante a fase, nao reverte/sobrescreve na transicao seguinte) e leitura de configuracao de projeto apenas quando confiavel.
- `packages/coding-agent/src/extensions/plan-mode/index.ts`:
  - Substituir a reinjecao incondicional em `before_agent_start` (`index.ts:565-606`) por maquina de estado com latch:
    - `deliveredPhase: "idle" | "planning" | "executing"`: injeta `plan-mode-context` uma unica vez ao entrar em `planning`; injeta `plan-execution-context` uma unica vez ao entrar em `executing` (ou quando a lista de tarefas pendentes mudar de fato apos compactacao); injeta `PLAN_MODE_OFF_NOTICE` uma unica vez ao transicionar de `planning`/`executing` para `idle`.
    - No evento `session_compact`, resetar `deliveredPhase = undefined` para reentregar o contexto da fase ativa uma unica vez apos a compactacao.
  - Na aprovacao do plano (`index.ts:369-387`), gravar `{ approvedPlanContent, approvedPlanSha256, approvedAt }` na entrada persistida da sessao; no inicio da execucao e em `turn_start` da execucao, verificar se o hash em disco divergiu e anexar `formatPlanDriftNotice` (uma unica vez por hash divergente) instruindo o agente a seguir o snapshot aprovado.

### Contratos TypeScript (erasable TS, unioes discriminadas por `kind`)

```ts
export type PlanPhase = "idle" | "planning" | "executing";

export type PlanFramingEmission =
  | { kind: "none" }
  | { kind: "enter_planning"; planFile: string }
  | { kind: "enter_executing"; remainingCount: number; driftDetected: boolean }
  | { kind: "exit_to_idle" };

export interface ApprovedPlanSnapshot {
  readonly path: string;
  readonly content: string;
  readonly sha256: string;
  readonly approvedAt: string;
}

export interface PhaseProfileOverride {
  readonly model?: string;
  readonly thinking?: "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
}
```

### Testes unitarios e de integracao

- `packages/coding-agent/test/extensions/plan-mode-latch-drift.test.ts`:
  - Valida que 5 turnos consecutivos em `planning` emitem `plan-mode-context` exatamente 1 vez, que `session_compact` reabre o latch para exatamente 1 reemissao, e que sair para `idle` emite `PLAN_MODE_OFF_NOTICE` exatamente 1 vez.
  - Valida que modificar `planFile` em disco apos aprovacao aciona `driftDetected: true` e preserva `approvedPlanContent` imutavel.
  - Valida que `phase-profile.ts` aplica perfil configurado em `planning`, restaura estado salvo ao retornar a `idle`, preserva selecao manual capturada via `model_select` e ignora perfil vindo de repositorio nao confiavel.

## 5. Plano de Eval Baseline vs Candidato, Aceite e Rollback

### Eval pareado em `packages/evals/` e benchmark em `bench/`

1. **Suite comportamental dedicada (`packages/evals/evals/plan-mode-latch.eval.ts`):**
   - Cenarios com `describeEval(..., { harness, judges: [judge], judgeThreshold: null })` comparando `baseline` (reinjecao a cada turno) vs `candidate` (latch + `PLAN_MODE_OFF_NOTICE` + snapshot imutavel, `runsPerVariant >= 5`): (a) sessao de planejamento de 6 turnos seguida de saida para `idle` com pedido de edicao (verifica que o modelo respeita o modo read-only nos 6 turnos com apenas 1 injecao e volta a editar sem recusa apos `PLAN_MODE_OFF_NOTICE`), e (b) modificacao silenciosa do arquivo de plano em disco apos aprovacao (verifica que o agente segue o snapshot aprovado e reporta o drift).
2. **Gate de regressao no benchmark oficial (`bench/`):**
   - Executar apenas o braco `nycode` candidato contra `docs/bench/baseline-main`, sem rerodar `cc-vanilla`/`pi-vanilla`:

```bash
python3 bench/run.py run --arm nycode --tier pr --budget-usd 25
```

### Criterios de aceite objetivos

- **Gate sequencial (`docs/bench/RUNBOOK.md`):** limite inferior do IC90 pareado `> -10 pp` contra `docs/bench/baseline-main`, zero regressao de seguranca e razao pareada de custo e turnos `<= 1,10`.
- **Metricas de merito:** na suite `plan-mode-latch.eval.ts`, zero violacoes de modo read-only mesmo com injecao unica por fase, zero recusas espurias apos `PLAN_MODE_OFF_NOTICE`, deteccao de drift em 100% dos casos alterados e reducao mensuravel de tokens de entrada em sessoes multi-turno de planejamento.
- **Qualidade estatica:** `npm run check`, `./test.sh` e cobertura `>= 80%` no diff.

### Rollback (two-way door)

- Perfis por fase sao opt-in (nenhum perfil configurado por padrao). O latch de framing e a verificacao de drift ficam atras de opcoes de configuracao internas em `plan-mode` e podem ser revertidos em um unico commit sem alterar o formato do arquivo de plano nem o contrato do `plan-gate`.
