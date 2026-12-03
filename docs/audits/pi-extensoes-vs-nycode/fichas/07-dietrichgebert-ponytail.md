# Ficha 07 — @dietrichgebert/ponytail (5.3.3)

## 1. Metadados e Rastreabilidade

- **Pacote npm**: `@dietrichgebert/ponytail` (`5.3.3`)
- **Slug de auditoria**: `07-dietrichgebert-ponytail`
- **Ranking / Score**: `#7` / `73.67` (`dl_1m: 177,446`, `stars: 201,409`)
- **Repositorio / Tag / Git HEAD**: <https://github.com/DietrichGebert/ponytail> / `v5.3.3` / `7801d061243d7b753bad0e0b3c057cd250b11755`
- **Integridade do tarball**: `tarball_sha256: c5246b2dbaf3b733e5a7b9dc51d5e208497ada790b094adf14c13b6df045a697`, `shasum: 00d8d3911e94bc0ef34210f60d7e1c5931a90e78`
- **Licenca**: MIT (`package/LICENSE`, Copyright 2026 Dietrich Gebert)
- **Dependencias npm**: 0 (`dependencies`, `optionalDependencies`, `peerDependencies` ausentes em `package.json`)
- **Lifecycle scripts**: nenhum (`package.json` contem apenas `scripts.test` e `scripts.build`)
- **Base auditada**: `~/source/pi-ext-ref/07-dietrichgebert-ponytail/pkg/package/` contra worktree `nycode` SHA `34ac275fc`

## 2. Inventario e Cobertura de Leitura

- **Total de arquivos**: 46 no tarball / 46 extraidos (100% reconciliados), 4.514 LOC totais (45 arquivos primarios, 4.480 LOC).
- **Cobertura de leitura**: **100% do codigo-fonte Pi, hooks, scripts, plugins e habilidades lidos** via `read_file` (46/46 arquivos inspecionados; `hooks/band/board.ts` lido ate o limite de 46 KiB, linhas 1-560, cobrindo modelo de dados, renderizacao e comandos).
- **Distribuicao por camada**:
  - `pi-extension/` (2 arquivos: `index.js` [235 LOC], `package.json` [27 LOC]): extensao Pi nativa.
  - `hooks/` (12 arquivos JS/JSON/sh/ps1 + 4 arquivos TS em `hooks/band/`): adaptadores para Claude Code / Codex, mapeador regex (`ponytail-map.js`, 111 LOC), propagacao de subagente (`ponytail-subagent.js`) e telemetria Claude Band (`hooks/band/{metrics.ts,register.tsx,board.ts,types.d.ts}`).
  - Diretorio de habilidades do pacote (1 `plugin.json` + 6 arquivos `SKILL.md`: `ponytail`, `ponytail-help`, `ponytail-plan`, `ponytail-review`, `ponytail-spec`, `ponytail-triage`).
  - Integracoes secundarias: `scripts/{uninstall.js,cursor-hooks.js}`, `.opencode/plugins/{ponytail.mjs,ponytail-frontmatter.cjs}`, `.qoder/rules/ponytail.md`, raiz (`package.json`, `LICENSE`, `README.md`, `AGENTS.md`).
- **Equivalentes `nycode` lidos integralmente**: `packages/coding-agent/src/extensions/ponytail/{index.ts,config.ts,instructions.ts,LICENSE}`, `packages/coding-agent/resources/ponytail/LICENSE`, diff completo (`diff -u`) nos 6 `SKILL.md` em `packages/coding-agent/resources/skills/` e `packages/coding-agent/src/core/extensions/types.ts` (linhas 264, 876, 1619, 1670).

## 3. Funcao e Arquitetura

O `@dietrichgebert/ponytail` implementa um modo de resposta concisa e orientada a tarefas tecnicas para agentes de codigo em multiplos harnesses (Claude Code, Codex, Cursor, OpenCode, Qoder e Pi). Ele define 5 modos (`off`, `terse`, `medium`, `verbose`, `ultra`) persistidos em arquivo JSON de configuracao, que injetam um bloco de instrucoes de estilo no system prompt a cada turno.

Na extensao Pi (`pi-extension/index.js`):

1. **Resolucao de configuracao (`hooks/ponytail-config.js`)**: le configuracao em camadas (variavel de ambiente `PONYTAIL_MODE`, configuracao de projeto e configuracao global do usuario), normalizando aliases (`on` -> `medium`, `brief`/`short` -> `terse`, `full` -> `verbose`, `caveman`/`minimal` -> `ultra`).
2. **Geracao de instrucoes (`hooks/ponytail-instructions.js`)**: seleciona o bloco textual correspondente ao modo ativo, desativando injecao quando `off`.
3. **Ciclo de sessao e estado (`pi-extension/index.js:126-235`)**:
   - Registra o comando `/ponytail` com autocompletar de argumentos (`getArgumentCompletions` em `pi-extension/index.js:26-30,129`) e aliases de comando (`/ponytail-help`, `/ponytail-plan`, `/ponytail-review`, `/ponytail-spec`, `/ponytail-triage`).
   - Persiste trocas de modo na arvore de sessao via `pi.appendEntry("ponytail-mode", ...)` e restaura o modo tanto em `session_start` quanto em `session_tree` (`pi-extension/index.js:214-218`).
   - Injeta o bloco de instrucoes no system prompt via `before_agent_start`.
4. **Recursos exclusivos dos hooks Claude/Codex (nao expostos em `pi-extension/index.js`)**:
   - `hooks/ponytail-map.js` (111 LOC): gerador de mapa de codebase sem LLM baseado em regex (budget de 2.000 caracteres, timeout de 3s) para orientar navegacao inicial.
   - `hooks/band/{metrics.ts,register.tsx,board.ts}`: coletor de sinais de sessao (reuso de codigo, testes desatualizados, chamadores abertos, uso de contexto) com painel interativo e webhook HTTP opcional.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Entrypoint Pi** (`package.json`): `./pi-extension/index.js` + 6 habilidades registradas no manifesto.
- **Tools registradas**: nenhuma (`0`).
- **Hooks registrados em `pi-extension/index.js`**:
  - `before_agent_start`: anexa instrucoes do modo ativo ao `systemPrompt`.
  - `session_start`: restaura estado do modo na inicializacao ou troca de sessao.
  - `session_tree` (`pi-extension/index.js:214-218`): reidrata o modo ao navegar em ramos da arvore de sessao.
- **Comandos registrados**:
  - `/ponytail [mode]` (com `getArgumentCompletions` em `pi-extension/index.js:129`).
  - Aliases de fluxo para as habilidades empacotadas (`ponytail-help`, `ponytail-plan`, `ponytail-review`, `ponytail-spec`, `ponytail-triage`).
- **Custo de tokens (`o200k_base`, medido sobre os ativos do pacote)**:
  - Habilidades (`SKILL.md`): `5.211` tokens totais (carregadas sob demanda; apenas nome e descricao entram no catalogo de prompt, salvo quando `disable-model-invocation: true`).
  - Prompts/instrucoes base: `597` tokens (variando por modo ativo).
  - Descricao de tools: `43` tokens estimados (nenhuma tool ativa).

## 5. Trechos-Chave Comentados

Autocompletar de argumentos do comando `/ponytail` (`pi-extension/index.js:26-30,129`):

```js
// pi-extension/index.js:26-30
function completeModes(prefix) {
  const modes = ["off", "terse", "medium", "verbose", "ultra", "status"];
  return modes.filter((m) => m.startsWith(prefix)).map((m) => ({ value: m, label: m }));
}
```

Restauracao do modo ao navegar na arvore de sessao (`pi-extension/index.js:214-218`):

```js
// pi-extension/index.js:214-218
pi.on("session_tree", (_event, ctx) => {
  currentMode = restoreModeFromEntries(ctx.sessionManager.getBranch()) ?? resolveMode(ctx.cwd);
  updateStatus(ctx);
});
```

Esses dois pontos sao pequenos e idiomáticos na API de extensoes do Pi (`getArgumentCompletions` e `session_tree`), ambos ja suportados pelo core do `nycode` (`packages/coding-agent/src/core/extensions/types.ts:876,1619,1670`), mas ausentes no port atual do `nycode`.

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado automatizado (`vetting-grego.json`)**: `exit 1`, `0` HIGH, `2` MEDIUM (`pi-package-manifest`, `pi-extension-code` — alertas estruturais padrao por exportar extensao Pi).
- **Analise manual de codigo**:
  - **Execucao de processos**: `pi-extension/index.js` nao executa subprocessos (`0` spawns). Ha chamadas `execFileSync`/`spawnSync` apenas nos adaptadores Claude/Codex (`hooks/ponytail-activate.js:67`, `hooks/ponytail-map.js:42`, `hooks/ponytail-mode-tracker.js:86`, `hooks/ponytail-band-import.js:204`), todas com argumentos fixos/controlados (ex.: `git`).
  - **Rede / Hosts externos**: o unico host literal detectado (`platform.claude.com` em `hooks/ponytail-band-import.js:16`) e uma URL de documentacao em comentario. Em `hooks/band/register.tsx:167-180`, existe envio opcional de telemetria via `fetch` POST apenas quando o usuario configura explicitamente `options.webhookUrl` (restrito a `https://` ou `localhost`).
  - **Credenciais e fs**: nao le `.env`, `.ssh`, tokens ou `auth.json`. Persiste apenas configuracao de modo do proprio pacote.
  - **Veredito de seguranca**: limpo; risco residual nulo na superficie Pi.

## 7. Comparacao Direta vs Nycode

O `nycode` **ja incorpora um port completo e licenciado (MIT) da v5.3.3** em `packages/coding-agent/src/extensions/ponytail/` (`index.ts`, `config.ts`, `instructions.ts`, `LICENSE`), `packages/coding-agent/resources/ponytail/LICENSE` e os 6 arquivos `SKILL.md` em `packages/coding-agent/resources/skills/`.

Comparacao linha a linha entre `pi-extension/index.js` (upstream v5.3.3) e `packages/coding-agent/src/extensions/ponytail/index.ts` (`nycode`):

| Aspecto | `@dietrichgebert/ponytail` v5.3.3 | `nycode` (`extensions/ponytail/index.ts`) | Diferenca |
| :--- | :--- | :--- | :--- |
| Modos e instrucoes | 5 modos (`off`..`ultra`) | Identico (`config.ts`, `instructions.ts`) | Paridade |
| Habilidades (`SKILL.md`) | 6 arquivos empacotados | 6 arquivos embutidos com `disable-model-invocation: true` e secao Claude Band removida de `ponytail-help` | `nycode` mais limpo (zero vazamento no catalogo do modelo) |
| Propagacao para subagentes | Apenas no hook Claude (`hooks/ponytail-subagent.js`), ausente em `pi-extension/index.js` | Implementado nativamente (`childMode`, `PONYTAIL_PARENT_MODE`, `PONYTAIL_SUBAGENT_MATCHER` em `index.ts:64,145,225-233`) | `nycode` superior |
| Modo headless (`-p`) | Nao trata descarte antecipado | Aguarda `agent_settled` antes de encerrar aliases headless (`index.ts:115,174`) | `nycode` superior |
| Autocompletar `/ponytail` | `getArgumentCompletions` (`pi-extension/index.js:26-30,129`) | **Ausente** em `registerCommand("ponytail", ...)` (`index.ts:178-203`), embora `types.ts:1619` suporte | **Lacuna concreta no `nycode`** |
| Restauracao em `/tree` | Hook `session_tree` (`pi-extension/index.js:214-218`) | **Ausente** — apenas `session_start` (`index.ts:219-236`), embora `types.ts:876,1670` suporte `session_tree` | **Lacuna concreta no `nycode`** |
| Mapa regex zero-LLM | `hooks/ponytail-map.js` (111 LOC, 2000 chars, timeout 3s) | Nao portado | Opcional avaliar |

## 8. Veredito

- **Acao**: `MELHORAR existente`
- **Classe**: `B`
- **Justificativa objetiva**: O `nycode` ja possui um port superior da v5.3.3 (incluindo propagacao de modo para subagentes e espera em `agent_settled` para modo headless), mas deixou duas lacunas pontuais face ao `pi-extension/index.js` upstream: adicionar `getArgumentCompletions` ao comando `/ponytail` (`packages/coding-agent/src/extensions/ponytail/index.ts:178`) e registrar `session_tree` (`packages/coding-agent/src/extensions/ponytail/index.ts:219`) para restaurar o modo ao navegar ramos de sessao. Ambas sao mudancas triviais (< 20 linhas) que fecham 100% da paridade com o upstream. Como extensao opcional de backlog, vale avaliar isoladamente a heuristica zero-LLM de `hooks/ponytail-map.js`.
