# Ficha 16 — gentle-pi (5.1.0)

## 1. Metadados e Rastreabilidade

- **Pacote npm**: `gentle-pi` (`5.1.0`)
- **Slug de auditoria**: `16-gentle-pi`
- **Ranking / Score**: `#16` / `60.65` (`dl_1m: 54,152`, `stars: 3,073`)
- **Repositorio / Tag / Git HEAD**: <https://github.com/Gentleman-Programming/gentle-shell> / `v5.1.0` / `f8424d1315437883e9ab565e922cc603a1844f15`
- **Integridade do tarball**: `tarball_sha256: 001cbe1eaf89d95e8d862f8ab41d717c426c6469926681770dab47755758e10e`, `shasum: 452c734a8d29879c69de1c4daac33b54963174af`
- **Licenca**: MIT (`package/LICENSE`, Copyright 2025 Mario Zechner; inclui tambem `assets/sounds/LICENSE.md`)
- **Dependencias npm**: 1 (`@heyhuynhgiabuu/pi-pretty@0.6.27`)
- **Lifecycle scripts**: **`postinstall`: `node scripts/install-gentle-ai.mjs`** (executa automaticamente em `npm install` sem `--ignore-scripts`) e `prepack`
- **Base auditada**: `~/source/pi-ext-ref/16-gentle-pi/pkg/package/` contra worktree `nycode` SHA `34ac275fc`

## 2. Inventario e Cobertura de Leitura

- **Total de arquivos**: 1.642 no tarball / 1.642 extraidos (100% reconciliados): 1.528 arquivos de codigo/prompt (455.682 LOC), 14 bundled/minified e 100 gerados/binarios (primarios: 787 arquivos, 206.099 LOC).
- **Reconciliacao exata por diretorio (1.642 arquivos)**:
  - `extensions/`: **40 arquivos (34.185 LOC)** — camada de extensoes Pi (lida: 31 arquivos lidos integralmente + blocos de registro, hooks, politicas e tools de `gentle-ai.ts` [14.243 LOC], `gentle-agents.ts` [3.747 LOC], `gentle-shell.ts` [3.952 LOC], `history/index.ts` [1.424 LOC], `startup-banner.ts` [1.169 LOC], `skill-registry.ts` [1.041 LOC], `quiet-tools.ts` [907 LOC] e `gentle-desktop-feed.ts` [788 LOC]; mapeamento exaustivo de todas as 16 tools, 35 comandos e 32 hooks em `extensions/`).
  - `lib/`: **318 arquivos (84.488 LOC)** — bibliotecas internas (lidos os modulos arquiteturais e de seguranca centrais: `request-context-placement.ts` [53 LOC], `destructive-command-guard.ts` [374 LOC, linhas 1-180], `sensitive-paths.ts` [45 LOC], `bounded-writer-admission.ts` [436 LOC, linhas 1-200]; demais arquivos sao helpers de UI, bridges Desktop RPC e adaptadores de storage).
  - `scripts/`: **43 arquivos (15.404 LOC)** — lidos `install-gentle-ai.mjs`, `gentle-ai-installer.mjs` (1-250), `install-tui-mode-setting.mjs` e `bundled-install.mjs` (575-710, onde o scanner sinalizou `~/.npmrc`).
  - `tests/`: **755 arquivos (251.042 LOC)** — suite de testes do pacote (nao lida linha a linha; contabilizada na reconciliacao).
  - `herdr/`: **134 arquivos (14.159 LOC)** — integracao do terminal multiplexador Herdr (`RECIPE.md`, `keys.json`, `layouts/`, 128 arquivos em `mods/`, `themes/`, `preview.png`).
  - `contracts/`: **81 arquivos (9.112 LOC)** — 67 arquivos em `review-integration/`, 13 em `review-provider-contract-mirror/`, 1 em `telemetry/`.
  - Demais diretorios contabilizados: `web/` (78 arquivos, 4.702 LOC — app web Gentle Tower), `assets/` (69 arquivos, 18.082 LOC — sons e icones), `docs/` (58 arquivos, 47.359 LOC), `skills/` (29 arquivos, 2.025 LOC), `runtime/` (27 arquivos, 14.539 LOC), `bin/` (3 arquivos, 2.993 LOC), `themes/` (3 arquivos, 289 LOC), raiz (3 arquivos: `package.json`, `LICENSE`, `README.md`, 922 LOC — lidos), `prompts/` (1 arquivo, 11 LOC).
- **Equivalentes `nycode` lidos**: `packages/coding-agent/src/extensions/todo/{index.ts,stale-reminder.ts}`, `packages/coding-agent/src/core/permissions/gate.ts`, `packages/coding-agent/src/core/permissions/guard/` (inventario completo), `packages/coding-agent/src/extensions/subagent/core/{child.ts,worktree.ts}`, `packages/coding-agent/src/extensions/git-checkpoint/index.ts`, `packages/coding-agent/src/extensions/skills-compat/index.ts` e `packages/coding-agent/src/extensions/hooks/index.ts`.

## 3. Funcao e Arquitetura

O `gentle-pi` e um meta-harness completo ("Gentle Shell" / "el Gentleman") que empacota 40 extensoes Pi interligadas formando um ambiente opinativo inteiro sobre o Pi: shell visual customizado (`gentle-shell.ts`), metodologia ODD (*Organic Driven Development*) e RDD (*Receipt-Driven Development*) apoiada por um binario Go externo (`gentle-ai`, baixado no `postinstall`), sistema proprio de subagentes e coordenacao entre sessoes (`gentle-agents.ts`), ferramentas de UX (`ask_user_choice`, `ask_user_question`, `gentle-todo.ts`, `gentle-design.ts`, `gentle-guide.ts`), servidor web local (`gentle-tower.ts`), feed/RPC para app desktop Herdr (`gentle-desktop-rpc.ts`, `gentle-desktop-feed.ts`, `gentle-herdr-*.ts`), historico multi-concorrente (`history/`), musica (`gentle-music.ts`) e ditado local (`gentle-voice.ts`).

Apesar do monólito ser pesado demais para adocao direta, o codigo contem **seis solucoes de engenharia de harness de alta qualidade** que merecem destaque individual:

1. **Reposicionamento *append-only* de mensagens ocultas para preservar prompt cache (`lib/request-context-placement.ts:1-53`, `extensions/gentle-todo.ts:414-449`)**:
   - Quando um hook injeta uma mensagem oculta de estado (ex.: lembrete de todo) durante streaming e a persiste com `pi.sendMessage(..., { triggerTurn: false })`, o Pi anexa a copia persistida apenas no fim do turno (depois da resposta e dos tool results), o que mudaria a ordem no turno seguinte e quebraria o cache de prefixo do provedor.
   - `placePersistedMessages` grava `{ after, at }` na mensagem persistida e a recoloca exatamente na posicao original em requisicoes futuras, mantendo o prefixo byte-a-byte identico.
2. **Despojamento de contexto e seguranca inegociavel em subagentes filhos (`extensions/child-context.ts`, `extensions/child-safety.ts`, `extensions/gentle-ai.ts:13586-13589`)**:
   - Filhos (`GENTLE_PI_AGENTS_CHILD=1`) tem blocos exclusivos de orquestrador e catalogos de habilidades removidos do prompt, e extensoes visuais (`pi-pretty.ts:68`, `gentle-tps.ts:13`, `gentle-guide.ts:59`, `gentle-agent-status.ts:24`) retornam imediatamente sem alocar indexadores nem timers.
   - Comandos destrutivos reconhecidos em filhos sao bloqueados de forma nao renunciavel independentemente das permissoes da sessao pai (`lib/destructive-command-guard.ts`).
3. **Admissao limitada de escritores por `## Allowed edit surfaces` com mascaramento de segredos (`lib/bounded-writer-admission.ts:1-200`, `extensions/gentle-ai.ts:13538-13562`)**:
   - Antes de despachar subagentes de escrita, valida que a tarefa declara caminhos/globs relativos ao repositorio sob `## Allowed edit surfaces`, rejeitando caminhos absolutos, `..`, `.` inteiro ou globs na raiz, e devolvendo diagnosticos cirurgicos de reparo com mascaramento linear de segredos (`maskSecrets` em `bounded-writer-admission.ts:110-137`) para o modelo corrigir apenas a secao sem resumir a tarefa toda.
4. **Guarda de caminhos sensiveis unificada entre ferramentas de arquivo e shell (`lib/sensitive-paths.ts:1-45`, `extensions/gentle-ai.ts:2589-2680,13527-13533`)**:
   - Compartilha uma lista canonica unica (`.ssh`, `.env*`, `.aws/credentials`, `.config/gh/hosts.yml`, `auth.json`, `*.pem/*.key/*.p12/*.pfx`) entre tool guard de `read`/`write`/`edit`, analisador lexico de `bash` (distinguindo comandos que expoem conteudo como `cat`/`curl` de flags legitimas como `docker compose --env-file .env`) e preparacao de scratch de verificacao.
   - Complementado por `dataArgumentRanges` (`lib/destructive-command-guard.ts:87-176`), que reconhece comandos puramente de dados (`grep`, `rg`, `echo`, `cat`, `git status/log/diff`) para evitar falsos positivos quando texto sobre comandos perigosos aparece em argumentos de busca/impressao.
5. **Isolamento de `TMPDIR` por sessao e livro-razao de clones/worktrees (`extensions/session-scratch.ts`)**:
   - Isola `TMPDIR` por sessao, registra clones/worktrees temporarios criados e limpa sessoes encerradas abruptamente validando PID + *start token* do processo antes de apagar artefatos.
6. **Modelo de permissao assimetrico e epoca de modo contra corrida TOCTOU (`extensions/gentle-ai.ts:13590-13617`, `extensions/gentle-tower.ts`)**:
   - Em `tool_call`, captura `modeEpoch = yolo.epoch()` antes de qualquer `await` de confirmacao/preflight e revalida ao final: se o modo de permissao mudou durante o `await`, bloqueia com pedido de retry seguro. Na UI web local (`127.0.0.1`), baixar privilegios e imediato, mas elevar privilegios exige confirmacao no terminal.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Entrypoints Pi** (`package.json`): 40 arquivos sob `extensions/` (carregados como pacote Pi), mais habilidades em `skills/` e temas em `themes/`.
- **Tools registradas (16 mapeadas em `extensions/`)**:
  - Interacao: `ask_user_choice` (`extensions/ask-user-choice.ts:229`), `ask_user_question` (`extensions/ask-user-question.ts:275`).
  - Planejamento/UX: `todo` (`extensions/gentle-todo.ts`), `gentle_guide` (`extensions/gentle-guide.ts:133`), `gentle_design` e `gentle_design_comments` (`extensions/gentle-design.ts:180,192`).
  - Subagentes e coordenacao entre sessoes (`extensions/gentle-agents.ts:3123-3550`): `orchestrator_session_id`, `orchestrator_consult`, `orchestrator_list`, `orchestrator_send_message`, `subagent_list_agents`, `subagent_run`, `subagent_status`, `subagent_result`, `subagent_list_tasks`, `subagent_reply`, `subagent_cancel`, `subagent_send_message`, `subagent_continue` (com ocultacao seletiva via `prepareLoadout: hideBehindCodemode(...)` quando codemode esta ativo).
  - Revisao nativa RDD (`gentle_review_*` em `extensions/gentle-ai.ts`, bloqueadas contra chamada aninhada dentro de codemode em `gentle-ai.ts:13515`).
- **Comandos registrados (35 mapeados)**: familia `/gentle:*` (`/gentle:status`, `/gentle:doctor`, `/gentle:profiles`, `/gentle:persona`, `/gentle:rdd`, `/gentle:review-mode`, `/gentle:review-session-permission`, `/gentle:background-subagents`, `/gentle:telemetry`, `/gentle:dev-binary`, `/gentle:stats`, `/gentle:guide`, `/gentle:design`, `/gentle:voice`, `/gentle:music`, `/gentle:tower`, `/gentle:changes`, `/gentle:jobs`, `/gentle:agents`, entre outros) e comando interno de Desktop RPC (`extensions/gentle-desktop-rpc.ts:284`).
- **Hooks registrados (32 pontos em `extensions/`)**: cobertura total de `session_start`, `session_shutdown`, `session_tree`, `session_compact`, `session_before_compact`, `session_before_tree`, `before_agent_start`, `agent_start`, `agent_end`, `agent_before_settle`, `agent_settled`, `turn_start`, `turn_end`, `before_provider_request`, `message_end`, `model_select`, `tool_call`, `tool_execution_end`, `context_with_system`.
- **Custo de tokens (`o200k_base`)**:
  - Habilidades (`skills/`): `30.419` tokens.
  - Prompts/instrucoes: `37.421` tokens.
  - Descricao de tools: `6.054` tokens estimados.
  - **Total combinado**: `~73.894` tokens de ativos de texto/schema — peso extremo, mesmo com `hideBehindCodemode` amortizando parte das tools.

## 5. Trechos-Chave Comentados

Reposicionamento *append-only* de mensagens persistidas para manter prompt cache (`lib/request-context-placement.ts:38-53`):

```ts
// lib/request-context-placement.ts:38-53
export function placePersistedMessages<T>(messages: readonly T[], types: ReadonlySet<string>): T[] | undefined {
  let list: T[] | undefined;
  const current = () => list ?? messages;
  for (let index = 0; index < current().length; index++) {
    const message = current()[index] as Placed;
    const where = placement(message, types);
    if (where === undefined) continue;
    let target = index - 1;
    while (target >= 0 && requestMessagePosition(current()[target] as Placed) !== where.after) target--;
    if (target < 0 || (target === index - 1 && message.timestamp === where.at)) continue;
    list ??= [...messages];
    list.splice(index, 1);
    list.splice(target + 1, 0, { ...message, timestamp: where.at } as T);
  }
  return list;
}
```

Rechecagem de epoca de permissao contra corrida entre `await` e mudanca de modo (`extensions/gentle-ai.ts:13590-13617`):

```ts
// extensions/gentle-ai.ts:13590-13599
const modeEpoch = yolo.epoch();
const permissionMode = primaryToolCall ? await yolo.mode(ctx) : "normal";
if (primaryToolCall && modeEpoch !== yolo.epoch()) {
  return { block: true, reason: "Permission mode changed during tool admission. This action was not run; retry under the current mode." };
}
```

Atalho de retorno imediato para filhos em extensoes visuais (`extensions/pi-pretty.ts:68`):

```ts
// extensions/pi-pretty.ts:68
// Evita que cada subagente filho inicialize prettifier e indexador FFF proprio.
if (env.GENTLE_PI_AGENTS_CHILD === "1") return undefined;
```

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado automatizado (`vetting-grego.json`)**: `exit 1`, **59 achados**: `2` HIGH (`postinstall`, `prepack`), `56` MEDIUM (`40` `pi-extension-code`, `7` `spawns-process`, `7` `credential-path`, `1` `pi-package-manifest`, `1` `hidden-comment`), `1` LOW (`network-hosts`).
- **Analise manual de cada achado critico**:
  - **HIGH — `postinstall: node scripts/install-gentle-ai.mjs`**: comportamento intrusivo para um pacote npm de extensao Pi. Durante a instalacao, baixa um binario Go externo (`gentle-ai`) do GitHub Releases (com verificacao SHA-256 em Linux/macOS ou `go install` via Go SumDB no Windows) **e muta o arquivo global `settings.json` do Pi** (`scripts/install-tui-mode-setting.mjs`) para definir `tuiMode: "fullscreen"` quando instalado sob gerenciamento Pi. Incompativel com a politica de instalacao segura (`--ignore-scripts`) e nao-mutacao do `nycode`.
  - **MEDIUM — `credential-path` (`~/.npmrc`, `.ssh`)**: verificados em `scripts/bundled-install.mjs:590,647-691` e `extensions/gentle-ai.ts:2610` / `lib/sensitive-paths.ts:12-25`. Sao mecanismos **defensivos**: `bundled-install.mjs` filtra `~/.npmrc` para manter apenas chaves de registry/auth/proxy em um arquivo isolado com modo `0600` (e nao envia dados para terceiros), e `sensitive-paths.ts` **bloqueia** acesso do agente a `.ssh`/`.env`.
  - **MEDIUM — Telemetria e `gh` star prompt**: `extensions/runtime-metrics.ts` delega eventos de metricas ao binario `gentle-ai` (controlavel via `/gentle:telemetry` em `gentle-ai.ts:14136-14180`), e `extensions/gentle-star-prompt.ts` executa `gh` apos 5 prompts para verificar/sugerir estrela no repositorio (opt-in por atalho Ctrl+G).
  - **LOW — `network-hosts`**: `extensions/gentle-music.ts` acessa streams de radio/musica sob comando explicito do usuario.
  - **Conclusao de seguranca**: nao ha codigo malicioso nem exfiltracao oculta, mas a combinacao de `postinstall` baixando binario externo + mutacao de `settings.json` global + telemetria em binario Go + dependencia `@heyhuynhgiabuu/pi-pretty` torna a **instalacao direta do pacote inaceitavel** para o `nycode`.

## 7. Comparacao Direta vs Nycode

O `nycode` ja possui equivalentes mais enxutos, modulares e sem binario externo para a maioria dos blocos do `gentle-pi`:

| Dominio | `gentle-pi` v5.1.0 | `nycode` atual | Comparacao |
| :--- | :--- | :--- | :--- |
| Guard de permissoes e shell | `lib/destructive-command-guard.ts` + `lib/sensitive-paths.ts` + `extensions/gentle-ai.ts:13512-13618` | `packages/coding-agent/src/core/permissions/gate.ts` + `guard/{bash,lex,modes,rules}/*` (18 arquivos TS nativos, *fail-closed*) | `nycode` ja tem lexer + regras nativas; faltam **rechecagem de `modeEpoch` pos-`await`** e **unificacao de `.env`/`.ssh` com `dataArgumentRanges` no bash** |
| Todo + cache de prefixo | `extensions/gentle-todo.ts` + `lib/request-context-placement.ts:38-53` | `packages/coding-agent/src/extensions/todo/{index.ts,stale-reminder.ts:8-11,91-110}` (injeta lembrete no fim de `tool_result` para nao quebrar cache) | `nycode` ja protege cache nos lembretes de todo; porem **`placePersistedMessages`** resolve o caso geral de qualquer `sendMessage` oculta durante streaming |
| Subagentes e isolamento | `extensions/gentle-agents.ts` + `child-context.ts` + `child-safety.ts` + `lib/bounded-writer-admission.ts` | `packages/coding-agent/src/extensions/subagent/` (`core/child.ts`, `core/worktree.ts`) | `nycode` ja isola worktree e memoria por agente; valem adotar **early-return em extensoes visuais para `NYCODE_SUBAGENT=1`**, **guarda nao-renunciavel para filhos** e **admissao de superficies de edicao (`## Allowed edit surfaces`)** para workers paralelos |
| Descoberta de habilidades | `extensions/skill-registry.ts:89-145` (varre 22 caminhos de usuario + 16 de projeto e grava `.atl/skill-registry.md`) | `packages/coding-agent/src/extensions/skills-compat/index.ts:51-81` (com *trust gate* para diretorios de projeto nao aprovados) | `nycode` mais seguro (nao injeta habilidades de repositorios nao confiaveis) |
| Checkpoints e scratch | `extensions/session-scratch.ts` (TMPDIR por sessao + sweep por PID/start token) | `packages/coding-agent/src/extensions/git-checkpoint/index.ts:96-135` (shadow bare repo por sessao + retencao) | Complementares: `session-scratch` cobre `TMPDIR` e worktrees/clones criados via bash |
| Footprint e acoplamento | 1.642 arquivos, 73,9k tokens em ativos, `postinstall` com binario Go | Modular por extensao, sem `postinstall`, zero binarios proprietarios | `nycode` muito mais enxuto e auditavel |

## 8. Veredito

- **Acao**: `ADOTAR ideia (clean-room)`
- **Classe**: `B`
- **Justificativa objetiva**: O pacote `gentle-pi` como um todo deve ser rejeitado para uso direto devido ao `postinstall` que baixa binario Go e altera `settings.json`, ao acoplamento com Herdr/Gentle Shell e ao peso de ~74k tokens em ativos. Porem, cinco padroes de harness altamente concretos merecem reimplementacao *clean-room* seletiva no `nycode`: (1) **rechecagem de epoca de permissao (`modeEpoch`)** em `packages/coding-agent/src/core/permissions/gate.ts` apos `ctx.ui.confirm` para eliminar corridas TOCTOU; (2) **reposicionamento *append-only* (`placePersistedMessages`)** caso qualquer extensao futura persista mensagens ocultas no meio do turno sem invalidar prompt cache; (3) **short-circuit explicito de extensoes visuais/indexadores quando `NYCODE_SUBAGENT=1`** somado a politica nao-renunciavel de comandos destrutivos em filhos; (4) **escopo declarativo de escrita (`## Allowed edit surfaces`)** para lotes paralelos de subagentes escritores; e (5) **isolamento de `TMPDIR` por sessao com sweep seguro por PID + start token**.
