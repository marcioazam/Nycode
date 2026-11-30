# Achado 33 — Isolamento Opcional de Extensões por Tiers (`prepend`/`user`) e Instalador Seguro de Marketplaces Claude

## 1. Metadados

| Campo | Valor |
|---|---|
| **ID** | `33` |
| **Classe** | `B` (reestrutura o modelo de carregamento/execução de extensões de terceiros, introduz tiers em `ExtensionRunner`, `unregister*`, governança de mods e instalador remoto de marketplaces) |
| **Prioridade** | `P3` |
| **Tamanho** | `GG` |
| **Onda / PR proposto** | Onda 4 — PR 4.5 ([plano-execucao.md](../plano-execucao.md)) |
| **Ordem no Backlog** | 35 ([backlog.md](../backlog.md)) |
| **Dependências** | PR 0.1 (Achado 03 — `--ignore-scripts` em `package-manager` e env pinning), PR 2.2 (Achado 19 — OS Sandbox Fase 1) |
| **Exige ADR?** | **Sim (obrigatório)** — decisão arquitetural em `docs/ADR.md` afetando `ExtensionAPI`, `ExtensionLoader` (`jiti`), modelo de isolamento worker/VM e instalação de plugins externos |

---

## 2. O que o Claude Code faz (com evidência)

### 2.1 Arquitetura isolada de Function Hooks (`mods/`) e `sec-default` (`mods/types/claude-code.d.ts`, `mods/README.md`, `mods/sec-default/hooks/register.ts`)

- **Runtime sem acesso direto a Node/FS/env (`mods/types/claude-code.d.ts:18-32`; `mods/tsconfig.json:5,12-14`):** mods exportam `register(on, options)` e executam sem tipos Node/DOM, sem `require` e sem `import()` dinâmico; todas as operações de efeito colateral passam pelos 24 nouns da API `$` (`$.fs`, `$.process`, `$.env`, `$.http`, `$.vcs`, etc.), cujas 84 operações (`OpEventOf`, `:9532-10086`) trafegam pela mesma cadeia interceptável de eventos.
- **5 Tiers de autoridade (`mods/types/claude-code.d.ts:19415-19424`):** `["prepend", "user", "append", "builtin", "core"]` em middleware cebola `(engine $, event e, next)` com `.catch(...)` fail-closed (`:5513-5519`).
- **Primitivas anti-burla em `next` (`mods/types/claude-code.d.ts:9157-9302`):**
  - `next.to(e, targetTier)` (`L9174`): permite que um guardião em `prepend` pule inteiramente o tier `user` saltando para `'append'`, `'builtin'` ou `'core'`.
  - `next.origin` (`L9210, L9269-9302`): carimbado pelo host via identidade de `MessagePort` (não falsificável pelo plugin), expondo `plugin`, `tier`, `hookOwner`, `isOrganizations`, `provenance` e `isOfficial`.
  - `next.trace` (`L9219`) e `next.budget` (`L9231`): permitem auditar se um hook `user` tentou afrouxar um `deny`/`ask` e impõem teto de execução.
- **Guardião `mods/sec-default` (`mods/sec-default/hooks/register.ts:44-723`):**
  - `allowManagedModsOnly` (`L54, L609-626`): no evento `plugin.register`, remove `provides.modules` de plugins de usuário mantendo apenas componentes declarativos.
  - `forceHotReloadPrompt` (`L44, L660-682`): antes de carregar um mod recém-escrito, pergunta ao usuário com **`"Não agora"` (`HotReloadPrompt.NOT_NOW`) como primeira opção** (`L664-665`) para evitar aprovação acidental com Enter (crítico em modos `bypass`/`auto`).
  - `allowModsToOverrideDenyRules` (default `false`, `L354-489`): reexecuta `tool.check`/`tool.judge` via `next.to(e, 'append')` se o tier `user` tentar afrouxar `deny`/`ask`.
  - Proteção anti-early-run (`L214-350`): impede um mod `user` de antecipar execução de uma chamada do modelo antes de `tool.run` usando `$.fs.write` ou `$.process.run`.
  - `claude plugin validate` (`mods/admin.md`; `CHANGELOG` `v2.1.323`): análise estática obrigatória imprimindo `hooks:` e `calls:` e recusando código ofuscado.

### 2.2 Marketplaces e instalador de plugins (`.claude-plugin/marketplace.json`, `cli-help/plugin.txt:1-61`, `CHANGELOG` `v2.1.69`→`v2.1.331`)

- Catálogo `.claude-plugin/marketplace.json` com fontes `git-subdir` (`v2.1.69`), `archive` `.zip` com verificação **SHA-256** (`v2.1.224`), tabela `renames`, `engines`, `dependencies` / `optionalDependencies`, `userConfig` tipado (segredos no credential store expostos só como `CLAUDE_PLUGIN_OPTION_<KEY>`), governança por `strictKnownMarketplaces`/`blockedMarketplaces`/`extraKnownMarketplaces`, e 16 subcomandos em `claude plugin` (`install`, `uninstall`, `update`, `validate`, `list`, `details`, `configure`, `prune`, `test`, `eval`, etc.).

---

## 3. Como o `nycode` faz (`arquivo:linha`)

Inspeção direta no snapshot `34ac275fc`:

- **Extensões 100% in-process sem isolamento nem tiers:**
  - `packages/coding-agent/src/core/extensions/loader.ts:1-120` carrega extensões TypeScript via `jiti` diretamente no processo principal do Node, com acesso irrestrito a `node:fs`, `node:child_process`, `process.env`, `globalThis` e `require`.
  - `packages/coding-agent/src/core/extensions/runner.ts` despacha eventos em ordem linear de carregamento, sem conceito de tiers (`prepend`/`user`/`append`/`builtin`/`core`), sem `next.to(...)`, sem `next.origin` carimbado pelo host e sem `next.budget`. Embora `core/permissions/gate.ts:59-81` rode antes dos hooks de extensão em `AgentSession._beforeToolCall` (`core/agent-session.ts:749-751`), uma extensão de terceiros pode importar `node:fs`/`child_process` diretamente ou monkey-patchar globais, contornando toda a política gerenciada.
- **Ausência de `unregister*` em `ExtensionAPI`:**
  - `packages/coding-agent/src/core/extensions/types.ts:1716-1750` oferece `registerTool`, `registerCommand`, `registerShortcut` e `registerFlag`, mas **não existe** `unregisterTool`, `unregisterCommand`, `unregisterShortcut` nem `unregisterFlag` — causando vazamento de comandos/tools entre sessões em RPC e impedindo descarregamento dinâmico limpo de plugins ou MCP prompts.
- **Plugins Claude somente leitura, sem instalador de marketplace:**
  - `packages/coding-agent/src/extensions/_shared/settings/plugins.ts` e `packages/coding-agent/src/extensions/skills-compat/plugins-command.ts` (`/claude-plugins`) apenas leem `~/.nycode/agent/plugins/cache/` e `installed_plugins.json` já populados externamente; `extensions/claude-compat/commands/plugins/plugin.ts:44-63` recusa explicitamente `add`/`install`. Não há resolução de `git-subdir`, `archive` SHA-256, tabela `renames`, `strictKnownMarketplaces`, `allowManagedModsOnly`, `forceHotReloadPrompt` nem `nycode plugin validate`.

---

## 4. Diferença concreta

| Dimensão | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) | Evolução proposta para o `nycode` |
|---|---|---|---|
| Isolamento de extensões de terceiros | Runtime sem Node/DOM/`require`; operações via `$` interceptável | In-process Node via `jiti` com acesso total a FS/env/shell (`loader.ts`) | **Isolamento opcional progressivo**: embutidas (`58`) e locais opt-in ficam in-process; terceiros (marketplace/projeto) rodam em `worker_threads` com proxy RPC `MessagePort` sem FS/env/child_process direto |
| Tiers e anti-burla | 5 tiers (`prepend > user > append > builtin > core`), `next.to`, `next.origin`, `next.trace` | Ordem linear de carga sem tiers nem identidade `origin` | Tiers no `ExtensionRunner` com `next.origin` carimbado pelo loader/worker e `next.to(event, tier)` para guardiões `prepend` |
| Desregistro dinâmico | Ciclo completo de carga/descarga de plugins (`/reload-plugins`) | Sem `unregisterTool`/`unregisterCommand`/`unregisterShortcut`/`unregisterFlag` (`types.ts:1716-1750`) | Retorno `() => void` (dispose) + métodos explícitos `unregister*` em `ExtensionAPI` |
| Governança corporativa de extensões | `allowManagedModsOnly`, `forceHotReloadPrompt` (1ª opção `"Não agora"`), `plugin validate` estático | Apenas `allowManagedHooksOnly` (`hooks/index.ts:468`) | Adicionar `allowManagedModsOnly`, `forceHotReloadPrompt` (default `"Não agora"`) e `nycode plugin validate` estático |
| Instalador de marketplaces | `claude plugin install` (`git-subdir`, `archive` SHA-256, `renames`, `strictKnownMarketplaces`) | Somente leitura de cache local (`_shared/settings/plugins.ts`) | Instalador seguro `nycode plugin` (`install`, `uninstall`, `update`, `validate`, `list`, `details`, `prune`) com SHA-256 obrigatório e `--ignore-scripts` |

---

## 5. Benefício

1. **Fronteira real contra extensões maliciosas de repositório/terceiros:** hoje aceitar um repositório confiável com `.nycode/extensions/` concede execução arbitrária no processo do `nycode` (acesso a `auth.json`, tokens OAuth em RAM, override de `fetch`). O modo worker isolado + tiers `prepend` contém extensões de terceiros a capacidades explícitas auditáveis.
2. **Hot-reload seguro e higiene de ciclo de vida:** `unregister*` corrige vazamentos de comandos/ferramentas em RPC e recargas de sessão; `forceHotReloadPrompt` com `"Não agora"` em 1º lugar impede que um Enter distraído carregue código recém-escrito pelo próprio agente.
3. **Ecossistema compatível de plugins sem risco de supply-chain:** usuários e empresas podem instalar plugins de marketplaces padrão (`.claude-plugin/marketplace.json`) com verificação SHA-256, `git-subdir` seguro, análise estática pré-instalação e governança via `strictKnownMarketplaces`/`blockedMarketplaces`.

---

## 6. Custo (tokens/turno, latência, manutenção)

| Dimensão | Impacto estimado |
|---|---|
| **Tokens de prefixo / turno** | **`0` tokens** no runtime base (custo só se o usuário instalar plugins que registram novas tools/skills; `nycode plugin details` exibe projeção de tokens `o200k` antes de habilitar) |
| **Latência** | **`0 ms`** para as 58 extensões embutidas (permanecem in-process em `builtin`/`core` com fast-path). Para extensões de terceiros em `worker_threads`, overhead de serialização `MessagePort` de `~0,2–1,0 ms` por evento despachado e `~30–60 ms` no startup do worker |
| **Manutenção** | **Muito alta (`GG`)**: exige manter dois modos de carregamento (in-process para embutidas/legacy vs worker RPC para terceiros), contrato estável de capacidades no worker, analisador estático AST em `plugin validate` e cliente completo de marketplaces |

---

## 7. Riscos

1. **Quebra das 58 extensões embutidas ou extensões customizadas existentes:** alterar `ExtensionAPI` de forma incompatível quebraria todo o ecossistema atual do `nycode`. **Mitigação obrigatória:** preservação integral de compatibilidade para extensões `builtin`/`core` e locais de usuário confiáveis (`extensions.isolation` padrão `"in-process"` para `~/.nycode/agent/extensions/` inicialmente, e `"worker"` obrigatório para plugins remotos/marketplace e `.nycode/extensions/` quando `extensions.sandboxThirdParty: true`), com `unregister*` e tiers sendo puramente aditivos.
2. **Escape de isolamento em `worker_threads` / `node:vm`:** `node:vm` sozinho **não** é fronteira de segurança no Node.js (conhecido por escapes de protótipo). **Mitigação:** nunca usar `node:vm` nu como sandbox de segurança; usar `node:worker_threads` isolado com `--permission` (Node 22+/26, sem `--allow-fs-read`/`--allow-fs-write`/`--allow-child-process`) OU runtime QuickJS-WASM (reaproveitando `packages/codemode`) para extensões puramente declarativas/hook-only, expondo apenas proxy RPC tipado via `MessagePort` onde toda chamada `$.fs`/`$.process`/`$.env` passa pelo tier `prepend` no processo pai.
3. **Ataques de supply-chain na instalação de marketplaces (`git-subdir`, `archive`):** hooks `.git`, zip-slip (`../../`), symlink dentro de `.zip` ou scripts npm. **Mitigação:** `git clone` sempre com `-c core.hooksPath=/dev/null -c protocol.ext.allow=never --depth 1 --sparse`, verificação obrigatória de SHA-256 em `archive`, extração de `.zip` com bloqueio de path traversal e symlinks fora do destino, `npm install --ignore-scripts` (Achado 03) e análise estática obrigatória em `validate` antes de habilitar.
4. **Complexidade de UI em extensões isoladas:** extensões embutidas usam instâncias de componentes `@nycode/tui` (classes JS não serializáveis por `MessagePort`). **Mitigação:** extensões em worker têm acesso apenas a primitivas de UI serializáveis (`ctx.ui.notify`, `select`, `confirm`, `input`, `setStatus`, `setWidget` de texto), deixando componentes TUI ricos exclusivamente para extensões embutidas/locais in-process.

---

## 8. Nota de clean-room

`anthropics/claude-code` (`v2.1.332`) — incluindo toda a árvore `mods/`, `mods/types/claude-code.d.ts` e `mods/sec-default/` — é software proprietário (`© Anthropic PBC. All rights reserved.`, `LICENSE.md:1`). **Nenhum arquivo, tipo ou implementação de `mods/` é portado ou copiado.** Os conceitos arquiteturais (tiers de autoridade `prepend > user > append > builtin > core`, `next.to`/`next.origin`, isolamento de terceiros via worker + `MessagePort`, `allowManagedModsOnly`, `forceHotReloadPrompt` com `"Não agora"` em 1º lugar e instalador seguro de marketplaces com SHA-256 e validação estática) são projetados e implementados em clean-room absoluto sobre `core/extensions/` e `extensions/_shared/settings/plugins.ts` do `nycode`.

---

## 9. Spec de execução

### 9.1 Arquivos a tocar

- `docs/ADR.md`: registrar ADR arquitetural de isolamento de extensões, tiers e instalador de marketplaces.
- `packages/coding-agent/src/core/extensions/types.ts`:
  - Adicionar `ExtensionTier = "prepend" | "user" | "append" | "builtin" | "core"`.
  - Adicionar `ExtensionOrigin` (carimbado pelo loader, não fornecido pela extensão) e `ExtensionNext<E, R>` com `to(event, targetTier)`, `origin` e `budgetMs`.
  - Adicionar `unregisterTool(name)`, `unregisterCommand(name)`, `unregisterShortcut(key)`, `unregisterFlag(name)` (além de retornar `() => void` nas funções `register*`).
- `packages/coding-agent/src/core/extensions/runner.ts`: implementar despacho em cadeia ordenada por tiers (`prepend -> user -> append -> builtin -> core`), suporte a `next.to(...)` (permitido apenas para tiers `prepend`/`builtin`/`core`), fast-path zero-overhead quando nenhum listener `user` existe no evento, e guardião `prepend` embutido protegendo decisões `deny`/`ask` do `core/permissions/gate.ts` e variáveis pinadas.
- `packages/coding-agent/src/core/extensions/worker-host.ts` e `worker-sandbox.ts` (novos): host `node:worker_threads` com `--permission` (zero acesso direto a FS/child_process/env) + ponte RPC `MessagePort` expondo subset seguro de `ExtensionAPI` e capacidades mediadas por eventos `op:*` interceptáveis em `prepend`.
- `packages/coding-agent/src/core/extensions/loader.ts`: suportar políticas gerenciadas `allowManagedModsOnly` (descarta módulos executáveis de plugins de usuário, preservando skills, comandos e agentes declarativos) e `forceHotReloadPrompt` (prompt `ctx.ui.select` com `"Não agora"` como 1ª opção antes de recarregar módulo alterado em disco).
- `packages/coding-agent/src/core/plugins/` (novo diretório, ≤ 6 arquivos):
  - `marketplace.ts`: resolução de `.claude-plugin/marketplace.json`, fontes `git-subdir` e `archive` (com verificação SHA-256 obrigatória), tabela `renames`, enforcement de `strictKnownMarketplaces` e `blockedMarketplaces`.
  - `installer.ts`: extração anti-zip-slip, `git` hardened (`protocol.ext.allow=never`, `core.hooksPath=/dev/null`), cache em `~/.nycode/agent/plugins/cache/`, `userConfig` com segredos em store `0600` (`CLAUDE_PLUGIN_OPTION_*`).
  - `validator.ts`: análise estática via AST (TypeScript/OXC/Biome) listando `hooks`, `tools`, `capabilities` usadas e rejeitando `eval`, `new Function`, `import()` dinâmico ou código minificado/ofuscado em plugins marcados para isolamento.
  - `cli.ts`: subcomando `nycode plugin install|uninstall|update|validate|list|details|prune|configure` (e atualização de `/plugin` in-session).

### 9.2 Contrato

```ts
// Tiers ordenados do mais externo (maior autoridade) ao mais interno
export const EXTENSION_TIERS = ["prepend", "user", "append", "builtin", "core"] as const;
export type ExtensionTier = (typeof EXTENSION_TIERS)[number];

export interface ExtensionOrigin {
   readonly extensionId: string;
   readonly tier: ExtensionTier;
   readonly source: "builtin" | "managed" | "user" | "project" | "marketplace";
   readonly isolated: boolean;
}

export interface ExtensionMiddlewareControl<TEvent, TResult> {
   (event?: TEvent): Promise<TResult>;
   /** Salta diretamente para targetTier (permitido apenas para tiers prepend/builtin/core). */
   to(targetTier: ExtensionTier, event?: TEvent): Promise<TResult>;
   readonly origin: ExtensionOrigin;
   readonly budgetMs: number;
}

// Governança em managed-settings.json
export interface ManagedExtensionPolicy {
   allowManagedModsOnly?: boolean;
   forceHotReloadPrompt?: boolean;
   strictKnownMarketplaces?: MarketplaceMatcher[];
   blockedMarketplaces?: MarketplaceMatcher[];
   extensionsIsolation?: "worker" | "in-process"; // default: "worker" para terceiros/marketplace
}
```

### 9.3 Passos de implementação

1. **Fase 1 (Fundação sem quebra):** adicionar `unregisterTool`/`unregisterCommand`/`unregisterShortcut`/`unregisterFlag` e tiers (`prepend > user > append > builtin > core`) com `next.origin`/`next.to` no `ExtensionRunner`, migrando o guardião de política (`core/permissions/gate.ts` + env pinning) para o tier `prepend` e mantendo todas as 58 extensões embutidas in-process no tier `builtin`.
2. **Fase 2 (Isolamento opcional de terceiros):** implementar `worker-host.ts` / `worker-sandbox.ts` sobre `node:worker_threads` + `--permission` + `MessagePort`, aplicar `allowManagedModsOnly` e `forceHotReloadPrompt` (com `"Não agora"` como 1ª opção) no `loader.ts`.
3. **Fase 3 (Instalador de marketplaces + `validate`):** implementar `core/plugins/` (`marketplace.ts`, `installer.ts`, `validator.ts`, `cli.ts`) com `git-subdir`, `archive` SHA-256, `renames`, `userConfig` seguro e análise estática pré-instalação.

### 9.4 Testes unitários e de integração

Execução via `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run <arquivo>`:
- `packages/coding-agent/test/core/extensions/tiers-and-unregister.test.ts`: testa precedência `prepend > user > append > builtin > core`, salto `next.to("append")` impedindo extensão `user` de afrouxar `deny`, impossibilidade de falsificar `next.origin`, e limpeza completa após `unregister*`.
- `packages/coding-agent/test/core/extensions/worker-isolation.test.ts`: extensão maliciosa em worker tentando ler `~/.ssh/id_rsa` via `node:fs`, executar `child_process.execSync` ou ler `process.env.ANTHROPIC_API_KEY` → 100% bloqueada pela permissão do worker; chamadas válidas via proxy `MessagePort` funcionando e interceptadas por `prepend`.
- `packages/coding-agent/test/core/extensions/managed-policy.test.ts`: `allowManagedModsOnly` removendo módulos executáveis de plugin de usuário mantendo skills declarativas; `forceHotReloadPrompt` apresentando `"Não agora"` como índice 0 do `select`.
- `packages/coding-agent/test/core/plugins/marketplace-installer.test.ts`: instalação de fixture local `git-subdir` e `archive` `.zip` com SHA-256 válido/inválido, rejeição de zip-slip (`../evil`), `strictKnownMarketplaces`/`blockedMarketplaces`, `renames`, e `validate` recusando `eval`/ofuscação.

### 9.5 Plano de eval (baseline vs candidato)

Seguindo `docs/bench/RUNBOOK.md`:
1. **Benchmark local de sobrecarga (sem modelo):** rodar `python3 bench/contract/speed.py --arms nycode --reps 7 --cold` comparando baseline vs candidato com as 58 extensões embutidas (confirmando **≤ +3%** de variação no startup e latência de loop graças ao fast-path in-process).
2. **Suíte de compatibilidade e segurança (`packages/evals/evals/extensions-isolation.eval.ts`):** valida carregamento das 58 extensões embutidas + 1 extensão de terceiros em worker + 1 plugin de marketplace sem regressão de tokens nem de comportamento.
3. **Gate de PR (`bench-pr`, fila única):** executar `bench/tools/bench-pr.sh --pr <N>` contra `docs/bench/baseline-main` (`claude-sonnet-5-5`, sem rerodar `cc-vanilla`).
   - Meta quantitativa: `PASS` no gate sequencial (IC90 > −10 pp, custo ≤ 1,05×, turnos ≤ 1,05×, segurança 100%, `first_request_tokens` ±0).

---

## 10. Critério de aceite

- ADR arquitetural aprovado e gravado em `docs/ADR.md`.
- Todas as 58 extensões embutidas passam `./test.sh` sem regressão e sem perda de performance (fast-path in-process).
- `unregisterTool`/`unregisterCommand`/`unregisterShortcut`/`unregisterFlag` funcionam sem vazamento entre sessões.
- Tiers `prepend > user > append > builtin > core`, `next.to` e `next.origin` garantem que extensões `user` nunca afrouxam políticas `prepend`/managed.
- Extensões de terceiros em modo worker são comprovadamente impedidas de acessar `node:fs`, `child_process` e `process.env` diretamente.
- `allowManagedModsOnly`, `forceHotReloadPrompt` (`"Não agora"` em 1º lugar) e instalador de marketplaces (`git-subdir`, `archive` SHA-256, `validate` estático, `strictKnownMarketplaces`) verdes em testes automatizados.
- `npm run check` limpo, `./test.sh` verde, cobertura ≥ 80% no diff (`scripts/ci/run-static.sh`) e `bench-pr` em `success`.

---

## 11. Rollback

- **Chaves de rollback:** `NYCODE_EXTENSIONS_ISOLATION=in-process` desativa o host de worker mantendo o carregador `jiti` atual; `NYCODE_DISABLE_MARKETPLACE_INSTALL=1` desativa instalação remota de marketplaces mantendo leitura somente do cache local.
- **Reversão de código:** como o Achado 33 é dividido em 3 fases entregues de forma aditiva, cada fase pode ser revertida isoladamente (Fase 3 `core/plugins/` independente; Fase 2 `worker-host.ts` independente; Fase 1 `tiers` + `unregister*` retrocompatível).
