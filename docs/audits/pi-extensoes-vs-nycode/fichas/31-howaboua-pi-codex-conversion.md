# Ficha 31 — @howaboua/pi-codex-conversion (v5.1.3)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
|---|---|
| Slug / Posicao no lote | `31-howaboua-pi-codex-conversion` (audit `#31`, Lote 4, categoria `edit`) |
| Pacote npm / Versao | `@howaboua/pi-codex-conversion` `5.1.3` |
| Ranking / Motivo de selecao | Rank `#59`, score `47.08`, motivo `vaga_categoria:edit` |
| Autor / Repositorio | Igor Warzocha (`igorwarzocha`), [IgorWarzocha/howaboua-pi-stuff](https://github.com/IgorWarzocha/howaboua-pi-stuff) (`packages/pi-codex-conversion`) |
| Licenca | MIT (`LICENSE:1-21`, `package.json:24`) + licencas de terceiros em `code-mode/LICENSE`, `src/voice/rust/vendor/openai-codex/LICENSE` (Apache-2.0), `vendor/js-tiktoken/LICENSE`, `vendor/tree-sitter-bash/LICENSE` |
| Popularidade (snapshot 2026-11-29) | 26.217 downloads/mes, 425 stars, 46 forks, 791 commits/90d, ultimo push `2026-11-29T21:46:14Z` |
| Tarball npm / SHA-1 | <https://registry.npmjs.org/@howaboua/pi-codex-conversion/-/pi-codex-conversion-5.1.3.tgz> (`fb2d28a50fb4c0e89d318fc0f216edb7cb1ed4f6`) |
| Git HEAD / Tag | `2b3d95ca9d5c55ac7be779b31161ffdc6f1a8009` (`@howaboua/pi-stuff@0.0.122`) |
| Manifesto Pi (`package.json:67-71`) | `extensions: ["./dist/index.js"]` |
| Dependencias runtime (`package.json:140-152`) | `@earendil-works/pi-schema` `1.7.0`, `@howaboua/pi-browser` `0.0.17`, `acorn` `8.19.0`, `https-proxy-agent` `9.1.0`, `openai` `7.62.0`, `proxy-from-env` `2.1.0`, `selfsigned` `5.5.0`, `smol-toml` `1.9.1`, `undici` `8.13.1`, `web-tree-sitter` `0.27.2`, `ws` `8.23.0` |
| Peer dependencies (`package.json:124-128`) | `@earendil-works/pi-ai`, `@earendil-works/pi-coding-agent`, `@earendil-works/pi-tui` (`>=1.7.0`) |
| Lifecycle scripts (`package.json:106-107`) | `prepare: "node ../../scripts/prepare-codex-package.mjs"`, `prepack: "bun run check"` |
| Origem local inspecionada (read-only) | `~/source/pi-ext-ref/31-howaboua-pi-codex-conversion/pkg/package/` |
| Baseline Nycode comparado | `nycode` SHA `34ac275fc` (`packages/coding-agent/src/core/tools/{edit,edit-diff,read,write}.ts`, `packages/coding-agent/src/extensions/codemode/`, `packages/ai/src/api/openai-codex-responses.ts`) |

## 2. Inventario e Cobertura de Leitura

O tarball contem **1.401 arquivos** (~65 MB descomprimidos), dos quais **58,47 MB** correspondem a **24 binarios Rust pre-compilados** distribuidos dentro de `src/` para 6 plataformas (`linux-x64`, `linux-arm64`, `darwin-x64`, `darwin-arm64`, `win32-x64`, `win32-arm64`).

| Camada | Arquivos | Volume | Cobertura e reconciliacao |
|---|---:|---:|---|
| Raiz e docs (`package.json`, `LICENSE`, `README.md`, `UPSTREAM_SYNC.md`, `CHANGELOG.md`) | 5 | 170 KB | 100% de `package.json` (156L), `LICENSE` (21L), `README.md` (324L), `UPSTREAM_SYNC.md` (316L) |
| `src/**/*.ts` (codigo-fonte TypeScript) | 425 | 71.847 LOC / 2,20 MB | Mapeamento 100% dos 425 `.ts` (superficie Pi, spawns, evals, downloads) + leitura integral via `read_file` dos entrypoints (`index.ts`, `extension/{register,tools,events}.ts`, `host-settings.ts`), 100% do subsistema `edit`/`apply_patch` (`patch/{parser,paths}.ts`, `tools/apply-patch/*.ts`, `tools/native/{binary,runner}.ts`, `tools/tool-sampling.ts`), `tools/code-mode/{public-tools,content-output,host-process,host-assets,custom-tool-runner}.ts`, `tools/ts-mode/{live-evaluator,worker,notebook-tool,runtime-package,npm-cache}.ts`, `tools/vm-mode/kernel.ts`, `voice/lan/{server,server-runtime,http-handler}.ts`, `providers/{openai-codex-custom-provider,code-mode-proxy-provider}.ts`, `adapter/local-version-warning.ts` |
| `src/` texto nao-TS (prompts, licencas, sidecars JSON) | 33 | 53,9 KB | Lidos `src/tools/apply-patch/bin/linux-x64/apply_patch.provenance.json`, `src/tools/code-mode/CUSTOM-TOOLS.md`, `src/voice/REALTIME-SYSTEM-PROMPT.md` |
| `src/` binarios pre-compilados + icones PNG | 27 | 58,47 MB | Inspecionados apenas metadados/tamanhos (read-only, sem execucao): `apply_patch` (6x, ~5,3 MB, unico com `.provenance.json`), `exec_bridge` (6x, ~6,7 MB), `view_image` (6x, ~8,5 MB), `pi-codex-voice` (6x, ~37,9 MB), 3 PNGs |
| `dist/` (reconciliacao vs `src/`) | 850 | 53.736 LOC JS / 2,68 MB | **Reconciliacao exata 1:1**: 425 `.ts` -> 425 `.js` + 425 `.d.ts` (0 faltando, 0 extras). Verificacao automatizada em todos os 425 pares: 424 sao transpilacoes `tsc` diretas sem tokens extras (`eval`, `new Function`, `child_process`, `http(s)://`); apenas `dist/host-settings.js` (3.377L vs `src/host-settings.ts` 78L) e um bundle gerado por `bun build` (`package.json:117`) |
| `examples/`, `vendor/`, `code-mode/`, `scripts/`, `types/` | 61 | ~3,5 MB | Inventariados (inclui `vendor/js-tiktoken`, `vendor/tree-sitter-bash`, exemplos de custom tools e `examples/code-mode-extension`) |

## 3. Funcao e Arquitetura

Apesar de ocupar a vaga da categoria `edit`, o pacote e um **adaptador completo de ecossistema OpenAI Codex** (71.847 LOC de TypeScript + 4 familias de binarios Rust) que substitui o conjunto de ferramentas, o transporte HTTP/WebSocket, a compactacao e a interface de voz do Pi quando modelos Codex/GPT estao ativos:

1. **Edicao via `apply_patch` com binario Rust (`src/tools/apply-patch/tool.ts`, `executor.ts`, `src/patch/parser.ts`)**: em vez de editar arquivos em TypeScript, a ferramenta valida a gramatica `*** Begin Patch` / `*** End Patch` (`Add`/`Update`/`Delete`/`Move to`), adquire locks ordenados via `withFileMutationQueue` sobre todos os caminhos tocados (`src/tools/apply-patch/tool.ts:116-146`), rejeita secoes duplicadas apontando para o mesmo arquivo (`assertUniqueResolvedSourcePaths`, `executor.ts:154-167`) e delega a aplicacao real via `spawn` para o binario pre-compilado `src/tools/apply-patch/bin/<platform>-<arch>/apply_patch` (`executor.ts:180-195`) com `PI_APPLY_PATCH_JSON=1`. Trata explicitamente falhas parciais (`partial_failure`, `tool.ts:328-355, 399-410`), gerando mensagens de recuperacao orientando releitura apenas dos alvos que falharam (`addContextRecovery`, `tool.ts:189-197`).
2. **Execucao de shell e visao (`src/tools/exec/*`, `src/tools/view-image/*`)**: registra `exec_command`, `write_stdin` e `view_image` (`src/extension/tools.ts:48-76`), apoiados pelos binarios nativos `exec_bridge` e `view_image`, mantendo sessoes PTY interativas/background que sobrevivem a compactacao.
3. **Tres modos de execucao programatica de ferramentas (`src/tools/code-mode/`, `vm-mode/`, `ts-mode/`)**:
   - **Code** (binario oficial `codex-code-mode-host` `rust-v0.167.0` baixado sob demanda do GitHub com verificacao SHA-256 em `src/tools/code-mode/host-assets.ts:1-50`).
   - **VM Code** (padrao): worker Node (`node:worker_threads` com `--experimental-vm-modules` e `maxOldGenerationSizeMb`, `src/tools/vm-mode/kernel.ts:190-222`) ou processo Bun com limite de memoria. O proprio `README.md:196` declara que VM Code **nao e fronteira de isolamento para codigo nao confiavel**.
   - **TS Notebook**: kernel persistente sobre `node:repl` (`LiveEvaluator`, `src/tools/ts-mode/live-evaluator.ts:9-85`), `eval` e `AsyncFunction` (`src/tools/ts-mode/worker.ts:165, 392-396`), com cache sob demanda de pacotes npm usando `npm install --ignore-scripts --save-exact` (`src/tools/ts-mode/npm-cache.ts:111-127`) e ferramenta `notebook` (`src/tools/ts-mode/notebook-tool.ts:94-172`).
4. **Provedor Codex customizado e proxy Responses (`src/providers/openai-codex-custom-provider.ts`, `code-mode-proxy-provider.ts`)**: reescreve requests/headers via `before_provider_request` e `before_provider_headers` (`src/extension/events.ts:179-191`), implementa protocolo Responses Lite (`x-openai-internal-codex-responses-lite: true`), namespaces de tools, prewarm/continuacao WebSocket com checagem de tamanho UTF-8 e fallback `1009` para SSE (`UPSTREAM_SYNC.md:28-36`), compactacao criptografada `remote_compaction_v2` e controle de reserva/cota (`src/codex-usage/`).
5. **Voz realtime, ditado e servidor LAN HTTPS (`src/voice/`, `src/voice/lan/`)**: integra binario `pi-codex-voice`, atalhos de teclado e um servidor HTTPS/WebSocket local em `0.0.0.0:43120` com certificado auto-assinado (`selfsigned`) e automacao CDP via `@howaboua/pi-browser` (`src/voice/lan/server.ts:37, 196-285`, `server-runtime.ts:35`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

| Superficie | Quantidade | Detalhes verificados (`arquivo:linha`) |
|---|---:|---|
| Provedores (`pi.registerProvider`) | 2 (+restore) | `openai-codex` customizado (`src/providers/openai-codex-custom-provider.ts:278`) e proxy Responses para Code Mode (`src/providers/code-mode-proxy-provider.ts:310, 369`) |
| Tools (`pi.registerTool`) | 8 distintas (10 chamadas) | `apply_patch`, `exec_command`, `write_stdin`, `view_image` (`src/extension/tools.ts:48-76`, todas `defaultActive: false`), tool de auto-reasoning (`src/extension/tools.ts:31`), `exec` e `wait` (`src/tools/code-mode/public-tools.ts:89-90, 109, 116`, `exposure: "model-only"`), `notebook` (`src/tools/ts-mode/notebook-tool.ts:99`, `exposure: "model-only"`) |
| Comandos (`pi.registerCommand`) | 1 (multi-subcomando) | `/codex` (`src/ui/settings/command.ts:362`: abas `tools`, `openai`, `voice`, `usage`, `usage analyse`, `voice server [ensure / status / connect]`, `voice stop`) |
| Atalhos (`pi.registerShortcut`) | 8 | Voz/ditado/mute/servidor LAN (`Ctrl+Alt+Space`, `Ctrl+Alt+M`, `Ctrl+Alt+D`, `Ctrl+Alt+G`, `src/voice/shortcuts.ts:69-94`) + painel de shells em background (`alt+w`, `alt+q`, `alt+e`, `alt+r`, `src/ui/background-bash-widget.ts:145-190`) |
| Hooks (`pi.on`) | 49 inscricoes (23 eventos distintos) | `session_start`, `session_shutdown`, `session_tree`, `session_before_switch`, `session_info_changed`, `session_before_compact`, `session_compact`, `session_compact_failed`, `model_select`, `thinking_level_select`, `input`, `before_agent_start`, `agent_start`, `agent_settled`, `agent_end`, `turn_start`, `turn_end`, `message_start`, `message_update`, `message_end`, `tool_execution_start`, `tool_execution_end`, `tool_result`, `ui_prompt_start`, `ui_prompt_end`, `before_provider_request`, `before_provider_headers`, `cache_warming_decision`, `context_with_system` (`src/extension/events.ts:113-206`, `src/tools/apply-patch/display-broker.ts:131-188`, `src/tools/apply-patch/tool.ts:400`, `src/voice/handoff.ts:202-242`, `src/voice/shortcuts.ts:99-132`, `src/ui/settings/command.ts:82-83`) |

**Custo de tokens (`o200k_base`, extraido do inventario):**

- `o200k_skill_tokens`: `0`
- `o200k_prompt_tokens`: `2.324` (prompt de voz `src/voice/REALTIME-SYSTEM-PROMPT.md` + guias/templates)
- `o200k_tool_desc_tokens_est`: `1.803` (em runtime, `defaultActive: false` e Code Mode compactam o conjunto exposto para `exec`/`wait` + `notebook` ou o loadout Codex)

## 5. Trechos-Chave Comentados

### 5.1 Lock ordenado multi-arquivo e delegacao a binario Rust em `apply_patch` (`src/tools/apply-patch/tool.ts:135-146`, `executor.ts:180-195`)

```ts
async function withTouchedFileMutationQueues<T>(
  cwd: string,
  patchText: string,
  fn: () => Promise<T>,
): Promise<T> {
  const paths = touchedPatchPaths(cwd, patchText);
  const run = (index: number): Promise<T> =>
    index >= paths.length
      ? fn()
      : withFileMutationQueue(paths[index]!, () => run(index + 1));
  return run(0);
}
```

Ordenar lexicograficamente todos os caminhos (`action.path` e `action.movePath`) antes de aninhar `withFileMutationQueue` evita deadlocks quando duas operacoes multi-arquivo concorrem pelos mesmos arquivos em ordens invertidas. Em seguida, `executePatchWithRust` (`src/tools/apply-patch/executor.ts:180-195`) valida ausencia de caminhos-fonte duplicados e executa o binario Rust via `stdin` recebendo JSON estruturado em `stdout`.

### 5.2 Tratamento de falha parcial com recuperacao direcionada (`src/tools/apply-patch/tool.ts:328-355, 399-410`)

Quando um patch multi-arquivo aplica parte das secoes e falha numa secao posterior, `apply_patch` retorna os caminhos ja alterados e os alvos que falharam em `details: { status: "partial_failure", result, failedTargets }`, injeta instrucao de recuperacao pedindo releitura apenas do alvo que falhou (`addContextRecovery`, `tool.ts:189-197`), e um hook `tool_result` converte o status em `isError: true` (`tool.ts:399-410`). Isso evita que o agente reaplique cegamente hunks ja gravados.

### 5.3 Servidor LAN HTTPS sem autenticacao em `0.0.0.0:43120` (`src/voice/lan/server-runtime.ts:35`, `src/voice/lan/http-handler.ts:118-159`)

```ts
// src/voice/lan/server-runtime.ts:35
server.listen(port, "0.0.0.0");

// src/voice/lan/http-handler.ts:155-159
if (path === "/api/send") {
  await handlers.draft.send(clientId, body["text"], body["revision"]);
  sendJson(response, 200, { ok: true });
  return;
}
```

Quando ativado (`/codex voice server` ou `Ctrl+Alt+G`), o servidor escuta em todas as interfaces de rede (`0.0.0.0`) sem token, senha ou mTLS — confiando apenas na validacao de header `Origin` para navegadores (`isLanVoiceOriginAllowed`, trivialmente omitivel por qualquer cliente HTTP na mesma LAN). Qualquer host na rede local pode enviar prompts diretamente a sessao ativa do agente via `POST /api/send`, alterar configuracoes via `POST /api/settings` ou abrir stream de audio/eventos.

### 5.4 `npm-cache.ts` com `--ignore-scripts` e `host-assets.ts` com SHA-256 pinado (`src/tools/ts-mode/npm-cache.ts:119-125`, `src/tools/code-mode/host-assets.ts:3-28`)

Como ponto positivo de higiene: o instalador sob demanda do TS Notebook executa `npm install --ignore-scripts --no-audit --no-fund --save-exact` sob lock de diretorio, e o download do binario `codex-code-mode-host` (`rust-v0.167.0`) fixa SHA-256 por plataforma/arquitetura.

## 6. Vetting de Seguranca (presente-de-grego)

Resultado do scanner (`dados/2026-11-29-vetting-grego.json`): `exit_code=1`, `2 high` (`prepare` e `prepack` em `package.json`), `4 medium` (`dist/index.js`, `examples/code-mode-extension/index.ts` e 2 `pi-package-manifest`), `8 eval_hits`, `10+ spawn_hits`, `0 cred_hits`, `10+ telem_hits`.

Verificacao manual detalhada:

| Vetor | Evidencia (`arquivo:linha`) | Classificacao e impacto |
|---|---|---|
| 24 binarios nativos opacos (58,47 MB) em `src/` | `src/tools/{apply-patch,exec,view-image}/bin/*`, `src/voice/bin/*`, `src/tools/native/binary.ts:29-38` | **Alto (supply-chain / auditabilidade)**: 58,47 MB de executaveis pre-compilados no tarball npm; apenas os 6 de `apply_patch` trazem `.provenance.json`; os 18 de `exec_bridge`, `view_image` e `pi-codex-voice` (53,1 MB) nao tem sidecar de proveniencia/hash. |
| Servidor LAN sem autenticacao em `0.0.0.0` | `README.md:262`, `src/voice/lan/server-runtime.ts:35`, `src/voice/lan/http-handler.ts:118-159` | **Alto (quando ligado)**: expoe injecao de prompt (`POST /api/send`), configuracao (`/api/settings`) e controle de voz/RPC na rede local sem autenticacao. |
| Lifecycle scripts de monorepo no tarball | `package.json:106-107` (`prepare: "node ../../scripts/prepare-codex-package.mjs"`, `prepack: "bun run check"`) | **Alto (higiene de empacotamento)**: script `prepare` aponta para fora do tarball (`../../scripts/`), quebrando qualquer instalacao sem `--ignore-scripts` que tente rodar `prepare`. |
| `eval` / `new Function` / VM nao isolada | `src/tools/code-mode/content-output.ts:50`, `src/tools/ts-mode/live-evaluator.ts:64`, `src/tools/ts-mode/worker.ts:165, 392`, `README.md:196` | **Medio (esperado para notebook/VM)**: `content-output.ts:50` compila string literal fixa; `ts-mode` usa `node:repl` + `eval`/`AsyncFunction` com acesso pleno ao Node; `vm-mode` documenta explicitamente nao ser sandbox de seguranca. |
| Rede externa e checagem de versao | `src/adapter/local-version-warning.ts:7-8, 65-71` (`registry.npmjs.org`), `src/tools/code-mode/host-assets.ts:49` (`github.com/openai/codex/releases`), `src/providers/openai-codex/*` (`chatgpt.com`, `api.openai.com`) | **Baixo / benigno**: `local-version-warning.ts` so consulta `registry.npmjs.org` em checkout local fora de `node_modules` (`L20-22`); downloads de runtime usam SHA-256 pinado ou `--ignore-scripts`. Nenhuma exfiltracao de credenciais encontrada (`0 cred_hits`). |

## 7. Comparacao Direta vs Nycode

| Dimensao | `@howaboua/pi-codex-conversion` v5.1.3 | `nycode` (SHA `34ac275fc`) | Avaliacao |
|---|---|---|---|
| Ferramenta de edicao (`edit` / `apply_patch`) | `apply_patch` multi-arquivo (`Add`/`Update`/`Delete`/`Move to`), locks ordenados `withFileMutationQueue`, `partial_failure` explicito com recuperacao, mas exige binario Rust pre-compilado (~900 KB x 6 plataformas) (`src/tools/apply-patch/{tool,executor}.ts`) | `packages/coding-agent/src/core/tools/edit.ts` (221L) + `edit-diff.ts` (745L): TypeScript puro, zero binarios nativos, batch `edits[]` por arquivo, `withFileMutationQueue`, preservacao BOM/CRLF, fuzzy match NFKC/smart-quotes/dashes/espacos com widening de linha, diff com janela (`DIFF_WINDOW_MARGIN_LINES = 32`), `constrainedSampling` | `nycode` e mais limpo, portavel e auditavel; `apply_patch` traz bons padroes de falha parcial e lock multi-arquivo ordenado |
| Execucao programatica (`codemode`) | 3 runtimes (Code binario Rust, VM Code sem isolamento real, TS Notebook via `node:repl`/`eval`), 71,8k LOC no pacote todo | `packages/coding-agent/src/extensions/codemode/` (sandbox QuickJS/WASM leve, isolado e dedicado, `index.ts` 49L + `tool.ts`) | `nycode` tem fronteira de isolamento e complexidade muito superiores |
| Transporte `openai-codex` | WebSocket cached continuation com checagem de tamanho UTF-8, fallback `1009` antes do primeiro texto, `Retry-After` monotonico, Responses Lite, `remote_compaction_v2` (`src/providers/openai-codex/*`, `UPSTREAM_SYNC.md`) | `packages/ai/src/api/openai-codex-responses.ts` (zstd, WS/SSE, `chatgpt.com/backend-api`) + `packages/ai/src/auth/oauth/openai-codex.ts` (browser + device code) | `nycode` ja cobre bem o provedor; alguns refinamentos de protocolo WS (`1009` + limite UTF-8 + `Retry-After` monotonico) sao referencias uteis |
| Escopo e superficie de ataque | 65 MB (58,5 MB de binarios), 49 hooks, voz LAN sem auth em `0.0.0.0`, 11 deps incl. `@howaboua/pi-browser` e `selfsigned` | Ferramentas modulares, sem binarios nativos opacos, sem listeners LAN sem autenticacao | `nycode` e muito mais seguro e coeso |

## 8. Veredito

- **Acao:** `ADOTAR ideia (clean-room)`
- **Classe:** `B`

**Justificativa objetiva:** O pacote em si nao deve ser adotado nem aproveitado diretamente: carrega 58,47 MB de binarios Rust pre-compilados (18 sem proveniencia), script `prepare` apontando para fora do tarball, escopo inflado (voz LAN sem autenticacao em `0.0.0.0`, 3 runtimes de notebook/VM, automacao CDP) e 49 inscricoes de hooks. No dominio de `edit` (`packages/coding-agent/src/core/tools/edit.ts`), o `nycode` ja tem implementacao TypeScript pura mais segura e portavel. Ainda assim, tres padroes concretos valem adocao clean-room:

1. **Lock multi-arquivo ordenado (`withTouchedFileMutationQueues`, `src/tools/apply-patch/tool.ts:135-146`)** e **relatorio estruturado de falha parcial (`partial_failure` + recuperacao direcionada, `tool.ts:148-197, 328-370`)** caso o `nycode` venha a suportar edicoes atomicas/multi-arquivo ou uma variante `apply_patch` em TypeScript puro.
2. **Protecoes de transporte WebSocket Codex (`UPSTREAM_SYNC.md:28-36, 132-135`)**: pre-verificacao de tamanho UTF-8 contra o limite anunciado pelo servidor, fallback imediato para SSE em fechamento `1009` antes do primeiro frame de texto e `Retry-After` convertido em deadline monotonico em `packages/ai/src/api/openai-codex-responses.ts`.
3. **Padrao `npm install --ignore-scripts --save-exact` sob lock de diretorio** (`src/tools/ts-mode/npm-cache.ts:111-127`) e **pin SHA-256 por plataforma** (`src/tools/code-mode/host-assets.ts:3-28`) como referencia positiva de supply-chain.
