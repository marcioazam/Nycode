# Leitura integral: packages-plugin

OpenCode `fc31a485`. 90/90 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (24)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/plugin/src/effect/aisdk.ts:~4-19` | (linha aproximada) \[M\] hooks sdk e language podem trocar sdk e modelo de linguagem antes da chamada ao modelo. | C (R11): SDK de plugins |
| `packages/plugin/src/effect/integration.ts:~` | (linha aproximada) \[S\] revoke remoto da credencial antes da remoção; falha é logada e a credencial ainda é removida. | C (R11): SDK de plugins |
| `packages/plugin/src/effect/permission.ts:~17-31` | (linhas aproximadas) \[S,X\] assert avalia regras e pede aprovação; deny ou rejeição com feedback falha com Tool.Error com motivo. | C (R11): SDK de plugins |
| `packages/plugin/src/effect/session.ts:~` | (linhas aproximadas; mesmo conteúdo do par Promise) \[P,L,M\] SessionRequest e hooks de request/retry: system e messages são enviados ao modelo; retry decide delay; idle lista background pendente. | C (R11): SDK de plugins |
| `packages/plugin/src/effect/shell.ts:~` | (linha aproximada) \[X,S\] create.before permite reescrever command, cwd, timeout, shell e env antes da execução. | C (R11): SDK de plugins |
| `packages/plugin/src/effect/tool.ts:~` | (linha aproximada) \[T\] ToolFailures: só execute.before pode falhar, e um Tool.Error rejeita a chamada antes da tool rodar. | C (R11): SDK de plugins |
| `packages/plugin/src/effect/vcs.ts:~` | (linha aproximada) \[T\] VcsDiffInput limita o diff com context, maxOutputBytes e untracked antes de ir ao modelo. | C (R11): SDK de plugins |
| `packages/plugin/src/gui/builtin.ts:~` | (linha aproximada) \[L\] BuiltinPromptGate: antes de cada prompt o host espera no máximo 1 s pelos gates em paralelo; gate que falha é ignorado e o envio segue. | C (R11): SDK de plugins |
| `packages/plugin/src/gui/host-apis.ts:~` | (linha aproximada; a saída do read não traz números) \[L\] ComposerDelivery: send com sessão ociosa; com sessão ocupada, steer entra no próximo passo do modelo e queue espera a sessão ficar ociosa; Composer.send(commentID) envia só uma parte anexada, sem o resto do rascunho. | C (R11): SDK de plugins |
| `packages/plugin/src/gui/registries.ts:~1000-1050` | (linhas aproximadas) \[X,S\] LinkHandler.exists omitido vira false, então texto nunca parece link que o handler abre; exists não pode ler conteúdo nem mostrar erro. | C (R11): SDK de plugins |
| `packages/plugin/src/gui/review.ts:~37-62` | (linhas aproximadas) \[L,C\] watch(screen, source) mantém mudanças carregadas só enquanto a view é renderizada; details carrega só com watch ativo. | C (R11): SDK de plugins |
| `packages/plugin/src/permission.ts:1-14` | \[S\] AssertInput valida sessionID, action, resources e metadata por schema antes de chegar ao permission. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/adapter.ts:110-150` | \[L\] adaptToolHook: execute.before pode rejeitar só a chamada da tool (toolError); execute.after só copia result ou error de volta. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/adapter.ts:520-545` | \[S,L\] adaptApiMethod rejeita chamada com signal já abortado antes de rodar o runner, porque o runner avalia de forma síncrona e uma mutação poderia começar. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/adapter.ts:700-735` | \[L\] executePromiseTool: signal aborta na interrupção ou quando o usuário para a chamada depois que a tool lê signal (cancel é observado por getter lazy). | C (R11): SDK de plugins |
| `packages/plugin/src/promise/adapter.ts:~430-470` | (linhas aproximadas) \[T,L\] executePromiseTool: signal aborta na interrupção e, só se a tool lê o sinal, na parada do usuário; execute.before pode rejeitar só aquela chamada. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/aisdk.ts:~4-19` | (linhas aproximadas) \[M\] hook sdk/language recebe model, package e options e pode trocar sdk e language antes da chamada ao modelo. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/integration.ts:~70-80` | (linhas aproximadas) \[S\] revoke remoto de credencial antes de remover; rejeição é logada e a credencial ainda é removida. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/permission.ts:~17-30` | (linhas aproximadas) \[S,X\] assert avalia regras da sessão e pede aprovação ao usuário; deny ou rejeição com feedback vira Tool.Error com motivo. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/session.ts:14-38` | \[P\] SessionRequest carrega system (partes de instrução) e messages; hook pode editar o texto, mas metadata.experimental.instructions não é atualizado. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/session.ts:147-187` | \[L\] SessionRetry decide retry com delay e SessionIdle lista background pendente; hook roda antes de ficar idle e pode manter a sessão viva. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/shell.ts:3-9` | \[X\] create.before permite reescrever command, cwd, timeout, shell e env antes da execução. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/tool.ts:1-89` | \[T,L\] ToolContext com signal de parada cooperativa (abort só se a tool lê o sinal); hooks execute.before/after alteram input e resultado. | C (R11): SDK de plugins |
| `packages/plugin/src/promise/vcs.ts:9-16` | \[T,P\] VcsDiffInput limita o diff com context (linhas) e maxOutputBytes antes de ir ao modelo. | C (R11): SDK de plugins |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/plugin/script/icon-name.ts` | 22 | `)` | Gera a lista de nomes de ícones do app | U | N |
| `packages/plugin/script/pack.ts` | 7 | `await pack(path.resolve(import.meta.dir,` | Empacota o SDK e exclui módulos internos | U | N |
| `packages/plugin/src/app.ts` | 5 | `}` | Tipo App do SDK (nome, versão, canal) | X | N |
| `packages/plugin/src/effect/PLAN.md` | 515 | `- Exact editors and runtime hooks not re` | Plano de design do sistema de plugins V2 | U | N |
| `packages/plugin/src/effect/agent.ts` | 17 | `}` | Editor de agentes em Effect | X | N |
| `packages/plugin/src/effect/aisdk.ts` | 22 | `}` | Hooks do AI SDK em Effect | M | S |
| `packages/plugin/src/effect/artifact.ts` | 51 | `}` | Provedor de artefatos em Effect | X | N |
| `packages/plugin/src/effect/command.ts` | 27 | `}` | Editor de comandos em Effect | X | N |
| `packages/plugin/src/effect/event.ts` | 10 | `}` | Assinatura tipada de eventos em Effect | X | N |
| `packages/plugin/src/effect/index.ts` | 21 | `export { Worktree } from "@opencode/sche` | Reexporta schemas públicos do plugin Effect | X | N |
| `packages/plugin/src/effect/integration.ts` | 122 | `}` | Métodos de integração em Effect, com revoke | X,S | S |
| `packages/plugin/src/effect/mcp.ts` | 17 | `}` | Editor de servidores MCP em Effect | X | N |
| `packages/plugin/src/effect/model.ts` | 28 | `}` | Editor de modelos e defaults em Effect | M | N |
| `packages/plugin/src/effect/permission.ts` | 33 | `}` | Hook de permissão e assert em Effect | S,X | S |
| `packages/plugin/src/effect/plugin.ts` | 71 | `}` | Contexto e define do plugin Effect | X | N |
| `packages/plugin/src/effect/provider.ts` | 33 | `}` | Registros e editor de provedores em Effect | M | N |
| `packages/plugin/src/effect/reference.ts` | 16 | `}` | Editor de referências em Effect | X | N |
| `packages/plugin/src/effect/registration.ts` | 27 | `export type Transform<Input> = (callback` | Tipos de registro, hooks e transform em Effect | X | N |
| `packages/plugin/src/effect/rpc.ts` | 29 | `}` | Tipos de RPC em Effect | X | N |
| `packages/plugin/src/effect/session.ts` | 245 | `}` | Hooks de sessão em Effect: prompt, contexto, retry, idle | P,L,M | S |
| `packages/plugin/src/effect/shell.ts` | 17 | `}` | Hook de criação de shell em Effect | X,S | S |
| `packages/plugin/src/effect/skill.ts` | 17 | `}` | Editor de skills em Effect | X | N |
| `packages/plugin/src/effect/storage.ts` | 9 | `}` | Interface de storage em Effect | U | N |
| `packages/plugin/src/effect/tool.ts` | 69 | `}` | Tipos de tool e hooks execute em Effect | T,X | S |
| `packages/plugin/src/effect/vcs.ts` | 49 | `}` | Definição de VCS em Effect, com diff limitado | T | S |
| `packages/plugin/src/effect/websearch.ts` | 23 | `}` | Definição de provedor de busca web em Effect | X | N |
| `packages/plugin/src/effect/worktree.ts` | 21 | `}` | Definição de worktree em Effect | X | N |
| `packages/plugin/src/gui/browser.ts` | 57 | `export const Browser = Contract.define<B` | Contrato do navegador: abas e abertura de arquivos | X | N |
| `packages/plugin/src/gui/builtin.ts` | 546 | `}` | Tipos reservados aos plugins embutidos (gates, stores, slots) | X,L | S |
| `packages/plugin/src/gui/context.ts` | 328 | `}` | Contexto completo da janela, com membros de host | U | N |
| `packages/plugin/src/gui/context.typecheck.ts` | 161 | `}` | Checagens de tipo dos contextos de setup | U | N |
| `packages/plugin/src/gui/core.ts` | 652 | `}` | Tipos base do SDK GUI: registries, contratos, Ipc, stores | U,X | N |
| `packages/plugin/src/gui/declarations.ts` | 50 | `}` | Declarações do plugin: stores, ícones, i18n, os | U | N |
| `packages/plugin/src/gui/file.ts` | 132 | `export const FileViewer = Registry.defin` | Contratos de árvore de arquivos e visualizadores | U | N |
| `packages/plugin/src/gui/host-apis.ts` | 2376 | `}` | Tipos das APIs do host: servidores, sessão, arquivos, composer, layout, UI | U,L | S |
| `packages/plugin/src/gui/host.ts` | 617 | `}` | Contrato interno do host: compose, bundle, bridge | X | N |
| `packages/plugin/src/gui/index.ts` | 13 | `export * as Plugin from "./plugin.js"` | Reexporta o SDK GUI | U | N |
| `packages/plugin/src/gui/internal.ts` | 59 | `}` | Contextos internos do host (plugin, painel, gaveta) | U | N |
| `packages/plugin/src/gui/main.ts` | 309 | `export const MenubarItem = Registry.defi` | Tipos do contexto main: janelas, embeds, storage e menubar | U | N |
| `packages/plugin/src/gui/modules.ts` | 35 | `export type PluginModule = (typeof plugi` | Lista de módulos compartilhados do gui-experimental | X | N |
| `packages/plugin/src/gui/plugin.ts` | 103 | `type WithSetup = { readonly setup: unkno` | Define o plugin GUI e seus tipos de setup | U | N |
| `packages/plugin/src/gui/plugin.typecheck.ts` | 56 | `})` | Checagens de tipo de Plugin.define | U | N |
| `packages/plugin/src/gui/reactive.ts` | 222 | `}` | createKeyed e createLatest: reatividade e descarte de respostas antigas | U,L | N |
| `packages/plugin/src/gui/registries.ts` | 1101 | `export const Theme = Registry.define<The` | Registros de UI: comandos, painéis, servidores, links | U,X | S |
| `packages/plugin/src/gui/registries.typecheck.ts` | 78 | `}` | Checagens de tipo dos registros | U | N |
| `packages/plugin/src/gui/review.ts` | 77 | `export const Changes = Contract.define<C` | Contrato de mudanças da revisão, carregadas sob demanda | U,C | S |
| `packages/plugin/src/gui/scope.ts` | 161 | `}` | Escopo de lifetime com finalizers e deadline | U | N |
| `packages/plugin/src/gui/solid.ts` | 136 | `}` | usePlugin, bindPlugin, usePanel e useDrawer | U | N |
| `packages/plugin/src/gui/updater.ts` | 44 | `})` | Ipc do atualizador do app: estados e métodos | U | N |
| `packages/plugin/src/gui/vite.ts` | 61 | `}` | Plugin Vite que monta o bundle gui-experimental | U | N |
| `packages/plugin/src/host.ts` | 92 | `}` | Resolve entrypoints server, tui, rpc e gui do plugin | X | N |
| `packages/plugin/src/options.ts` | 1 | `export type PluginOptions = Readonly<Rec` | Tipo das opções do plugin | X | N |
| `packages/plugin/src/permission.ts` | 14 | `export interface AssertInput extends Sch` | Schema de entrada de permission.assert | S | S |
| `packages/plugin/src/promise/adapter.ts` | 773 | `})` | Adapta plugin Promise para o runtime Effect: API, hooks, tools, eventos | X,T,L | S |
| `packages/plugin/src/promise/agent.ts` | 17 | `}` | Editor de agentes: list, get, default, update, remove | X | N |
| `packages/plugin/src/promise/aisdk.ts` | 22 | `}` | Hooks do AI SDK para sdk e modelo de linguagem | M | S |
| `packages/plugin/src/promise/artifact.ts` | 57 | `}` | Provedor de artefatos: criar, ler, atualizar, apagar | X | N |
| `packages/plugin/src/promise/command.ts` | 26 | `}` | Editor de comandos e execução de comando | X | N |
| `packages/plugin/src/promise/event.ts` | 10 | `}` | Assinatura tipada de eventos | X | N |
| `packages/plugin/src/promise/index.ts` | 21 | `export { Worktree } from "@opencode/sche` | Reexporta schemas públicos do plugin | X | N |
| `packages/plugin/src/promise/integration.ts` | 114 | `}` | Métodos de integração: OAuth, comando, chave, env | X,S | S |
| `packages/plugin/src/promise/mcp.ts` | 17 | `}` | Editor de servidores MCP | X | N |
| `packages/plugin/src/promise/model.ts` | 28 | `}` | Editor de modelos e defaults por provedor | M | N |
| `packages/plugin/src/promise/permission.ts` | 32 | `}` | Hook de avaliação de permissão e assert com prompt | S,X | S |
| `packages/plugin/src/promise/plugin.ts` | 73 | `}` | Contexto completo do plugin Promise e define | X | N |
| `packages/plugin/src/promise/provider.ts` | 33 | `}` | Registros e editor de provedores e modelos | M | N |
| `packages/plugin/src/promise/reference.ts` | 15 | `}` | Editor de referências locais e git | X | N |
| `packages/plugin/src/promise/registration.ts` | 21 | `export type Transform<Input> = (callback` | Tipos de registro e hooks do plugin Promise | X | N |
| `packages/plugin/src/promise/rpc.ts` | 31 | `}` | Tipos de handlers RPC e contexto de chamada com signal | X | N |
| `packages/plugin/src/promise/session.ts` | 245 | `}` | Tipos de hooks de sessão: prompt, contexto, retry, idle | P,L,M | S |
| `packages/plugin/src/promise/shell.ts` | 17 | `}` | Hook de criação de shell: comando, env, timeout | X,S | S |
| `packages/plugin/src/promise/skill.ts` | 17 | `}` | Editor de skills e recarga | X | N |
| `packages/plugin/src/promise/storage.ts` | 9 | `}` | Interface de storage get/set/scan | U | N |
| `packages/plugin/src/promise/tool.ts` | 89 | `}` | Tipos de tool, contexto e hooks execute before/after | T,X | S |
| `packages/plugin/src/promise/vcs.ts` | 47 | `}` | Definição de VCS: status e diff com limite de bytes | T | S |
| `packages/plugin/src/promise/websearch.ts` | 25 | `}` | Definição de provedor de busca web | X | N |
| `packages/plugin/src/promise/worktree.ts` | 23 | `}` | Definição de worktree: create, remove, list | X | N |
| `packages/plugin/src/rpc.ts` | 1 | `export { Rpc } from "@opencode/schema/rp` | Reexporta o schema Rpc | X | N |
| `packages/plugin/src/runtime-modules.ts` | 115 | `}` | Descoberta e carregamento de módulos runtime do host | X | N |
| `packages/plugin/src/runtime.ts` | 52 | `}` | Bloqueia import de pacotes estrangeiros em node\_modules de plugin | X,S | N |
| `packages/plugin/src/source.bun.ts` | 71 | `}` | Prepara fonte de plugin com rastreio de dependências (Bun) | X | N |
| `packages/plugin/src/source.node.ts` | 52 | `}` | Prepara fonte de plugin com hooks de resolução (Node) | X | N |
| `packages/plugin/src/source.package.ts` | 13 | `}` | Localiza alvo de pacote ausente para observar | X | N |
| `packages/plugin/src/source.ts` | 66 | `}` | Cache de fontes de plugin por digest e leitura local | L | N |
| `packages/plugin/src/storage.ts` | 17 | `}` | Tipos de entrada, scan e resultado de storage | U | N |
| `packages/plugin/src/tui/context.ts` | 565 | `}` | Contexto da TUI: dados, storage, UI, keymap e slots | U | N |
| `packages/plugin/src/tui/index.ts` | 2 | `export { PluginContextProvider, usePlugi` | Reexporta Plugin e provider de contexto Solid | U | N |
| `packages/plugin/src/tui/plugin.ts` | 14 | `}` | Define plugin TUI com setup e cleanup | U | N |
| `packages/plugin/src/tui/solid.ts` | 19 | `}` | Provider e hook de contexto do plugin Solid | U | N |
| `packages/plugin/src/worktree.ts` | 21 | `}` | Tipos de entrada, remoção e resultado de worktree | X | N |
