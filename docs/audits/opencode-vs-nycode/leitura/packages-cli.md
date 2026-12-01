# Leitura integral: packages-cli

OpenCode `fc31a485`. 144/144 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (47)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/cli/src/acp/agent.ts:68-127` | \[L,X\] Protocolo ACP completo (session/new, load, fork, prompt, cancel) mais extensão \_session/steering para steering no meio do turno até o ACP ter suporte nativo. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/capabilities.ts:7-14` | \[X\] Negocia capacidades do cliente ACP (elicitation de formulário, session.compaction, child-session-updates) para adaptar o formato dos updates. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/catalog.ts:9-11,130-169` | \[M,X\] Catálogo por diretório: modelos enabled, modelo default, agentes não-subagent/não-hidden como modos e comandos; comando builtin compact dispara compactação. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/child.ts:39-66` | \[X\] Projeta updates de sessões filhas (subagentes) no stream do pai com meta opencode/child-session, toolCallId prefixado e título prefixado. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/compaction.ts:39-99` | \[L\] Traduz eventos de compactação (started/ended/failed) em session updates ACP; emite chunks de resumo e escolhe formato padrão vs \_meta conforme capacidade do cliente. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/config-option.ts:22-67` | \[M\] Expõe modelo/esforço/modo como SessionConfigOption; parseModelSelection preserva variant ao trocar de modelo e valida contra catálogo. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/content.ts:16-67` | \[P\] Blocos ACP com audience "assistant" viram texto synthetic e "user" viram ignored (não reenviados); resources de texto são inline \[path:linha\]\nconteúdo. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/directories.ts:41-77` | \[S\] additionalDirectories viram regras Permission external\_directory allow em ambas as grafias do path, guardadas em metadata da sessão; regras ACP têm precedência. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/elicitation.ts:19-23,50-65,111-117` | \[P,S\] Formulários ACP só para kinds question/websearch.provider e regex Credential bloqueia campos com cara de segredo; pergunta não exibível vira mensagem ao modelo para continuar com suposições (UnshownQuestionMessage). | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/error.ts:119-137` | \[S\] Erros internos viram safeMessage genérico + errorName, sem vazar detalhes internos ao cliente ACP. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/permission.ts:39-74` | \[S\] requestPermission oferece opções once/always/reject e anexa previews de diff reconstruídos do patch/hunks antes de perguntar ao usuário. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/prompt.ts:21-51` | \[P,L\] Prompt ACP validado (imagem sem data/uri falha); arquivo file:// ilegível degrada para link markdown; /comando inicial vira start compaction ou input. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/replay.ts:15-41` | \[P,L\] Histórico reenviado paginado (limit 200, asc) como sessionUpdates, com diffs de tool\_call completados enriquecidos. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/service.ts:81-86,106-117,234-243` | \[L,X\] withReload refaz catalog.get ao receber modelo/modo/esforço inválido; sessões ACP nunca usadas são removidas no close; fork herda grants substituídos pelos do request. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/sessions.ts:75-112` | \[X,M\] Mudanças de catálogo empurram config\_option\_update/available\_commands só quando diferem; registro de MCP deduplica por config igual. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/translate.ts:167-184,292-302,517-526` | \[C,L,M\] usage\_update agrega tokens input/output/reasoning/cache read/write e custo; retry agendado exposto via \_meta\["opencode/retry"\]; stopReason mapeia finish length→max\_tokens, content-filter→refusal. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/acp/turn.ts:46-49,250-263,366-387,433-451` | \[L,C,X\] CancelDrainTimeout 5s após interrupt; contexto embedded vira session.synthetic com delivery "steer"; usage\_update reporta used/size do contexto e custo USD; steer injeta prompt no turno ativo com resume:false (não inicia turno ocioso); shells em background mantêm sessão acordável. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/commands.ts:48-58,405-408,503-507` | \[U,S,L\] Flags --auto/--yolo/--dangerously-skip-permissions controlam aprovação; --replay-limit (default 200) limita replay de histórico; session export --sanitize redacta dados sensíveis do transcript. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/acp.ts:35-52` | \[X,S\] Servidor ACP sobre stdio ndJSON; MessageTooLargeError vira mensagem de limite MiB no stderr e exit 1. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/auth/export.ts:18-22` | \[S\] aviso em stderr quando stdout é TTY antes de imprimir credenciais em JSON, orientando redirecionar para arquivo ou auth import. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/debug/config.ts:10-18` | \[S\] opencode debug config sempre passa a config por redactConfig antes de imprimir, evitando vazar segredos em output de diagnóstico. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/debug/redact.ts:1-20` | \[S\] redactConfig mascara recursivamente valores de chaves que casam /api.?key\|secret\|password\|token$\|authorization$\|cookie$\|credential\|private.?key/i, todos os valores string sob chave "headers", e URLs com userinfo ou query params secretos. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/mcp/add.ts:59-68` | \[X\] escrita de config via jsonc-parser modify/applyEdits preserva comentários e formatação do opencode.json ao inserir servidor MCP. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/mcp/auth.ts:64-73` | \[S\] re-autenticação OAuth só remove as credenciais antigas depois que a nova é armazenada, preservando-as em caso de falha. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/pair.ts:91-117` | \[S\] remoteConsent exige confirmação interativa (ou --yes) na primeira vez que remote é habilitado, com aviso de exposição à internet e possibilidade de cancelar. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/plugin/add.ts:66-74` | \[S\] escrita atômica de config: applyEdits em JSONC, grava em arquivo temporário com mode 0o600 e rename, evitando config corrompida ou legível por outros. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/plugin/remove.ts:50-64` | \[X\] mesma escrita atômica do add: jsonc-parser modify/applyEdits + arquivo temporário mode 0o600 + rename ao remover plugin do config global. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/run.ts:17-41` | \[L\] run não interativo usa AbortController ligado a SIGINT/SIGTERM; a interrupção espera o cancelamento da sessão e dos jobs antes do shutdown. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/session/export.ts:70-74` | \[S\] export de sessão aceita flag sanitize repassada ao endpoint experimental, permitindo exportar transcript sem dados sensíveis. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/commands/handlers/uninstall.ts:23-56` | \[S\] desinstalação com --dry-run de preview, confirmação interativa (ou --force), preserva data/config/state e só remove cache após parar serviços. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/config/migrate.ts:229-238` | \[P\] migração expõe knobs prompt.paste ("compact"/"full") e prompt.editor a partir de paste\_summary\_enabled/file\_context\_enabled legados — resumo de colagem como opção de config. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/env.ts:15-22` | \[S\] Env.session() devolve o env do processo sem OPENCODE\_PASSWORD/OPENCODE\_SERVER\_PASSWORD antes de repassar a sessões/subprocessos. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/index.ts:44-49` | \[S\] argumentos de service set/service set env (senha, provider key) são substituídos por \<redacted\> nos logs, detectando o par em qualquer posição. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/mini.ts:160-183` | \[L\] resolveMiniTarget retenta reconexão em ClientError Transport com espera fixa de 250 ms até o signal abortar. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/node/plugin-runtime.effect.ts:15-28` | \[X\] API de plugins exposta ao runtime via Symbol.for("opencode.plugin.v2.effect") em globalThis (par promise em plugin-runtime.promise.ts), incluindo namespaces Agent/Command/Skill/Tool. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/photon-worker.ts:1-3` | \[P\] segundo entrypoint de build dedicado ao worker WASM Photon usado por Image.Photon — pipeline de processamento/redimensionamento de imagem fora do bundle principal. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/run/noninteractive.ts:54-58` | \[L\] constantes QUESTION\_CANCELLED\_FEEDBACK/PERMISSION\_REJECTED\_FEEDBACK injetadas ao modelo em run não-interativo: pergunta é cancelada com instrução de continuar sem resposta; permissão rejeitada com instrução de continuar sem a ação. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/run/noninteractive.ts:97-140` | \[L\] em modo não-interativo, permissões são auto-rejeitadas (ou once com --auto) e forms/MCP elicitations de sessões da árvore do run são cancelados, com ownership resolvido via session.parentID. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/run/run.ts:51-52` | \[P,T\] anexo de arquivos ao prompt: limite ATTACH\_FILE\_MAX\_BYTES = 10 MiB, texto vai inline como \<file name="..."\>, binário vira data: URI base64; isBinaryContent decide por NUL/razão de bytes de controle \> 0,3. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/run/run.ts:66-73` | \[P\] stdin piped é mesclado à mensagem (com graça de 1000 ms via readStdinIfReady quando há argumento), virando contexto extra do prompt. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/server-process.ts:122-140` | \[P\] flags OPENCODE\_DISABLE\_CLAUDE\_CODE\[\_PROMPT\|\_SKILLS\] e OPENCODE\_DISABLE\_PROJECT\_CONFIG controlam se CLAUDE.md, skills e config de projeto entram no contexto do servidor. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/server-process.ts:86-90` | \[S\] no modo stdio, OPENCODE\_PASSWORD/OPENCODE\_SERVER\_PASSWORD são deletados do env para não vazar a credencial de lease a ferramentas. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/services/service-config.ts:137-141` | \[S\] processEnv remove XDG\_STATE\_HOME do env injetado no serviço para não mover o arquivo de registro. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/services/service-config.ts:214-219` | \[S\] service get sem chave omite password e substitui remote por {} no JSON — a rota é tratada como segredo. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/services/standalone.ts:17-33` | \[S\] servidor standalone recebe credencial de lease efêmera via OPENCODE\_PASSWORD (env explícito vence herança) e o EOF do stdin funciona como lease de posse. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/session-target.ts:106-131` | \[L,S\] --fork bifurca a sessão explícita ou a mais recente e --continue retoma a última sessão não arquivada do diretório; SESSION\_PAGE\_LIMIT = 50 pagina a busca. | C (R12, R22, camada 2): CLI cliente e ACP |
| `packages/cli/src/shutdown-deadline.ts:14-39` | \[L\] após SIGTERM/SIGINT o teardown tem deadline de 10s (DEADLINE), segundo sinal sai na hora e pendências são reportadas em stderr antes de process.exit(1). | C (R12, R22, camada 2): CLI cliente e ACP |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/cli/bin/opencode.cjs` | 135 | `run(resolved)` | Launcher Node que resolve e executa binário nativo | U | N |
| `packages/cli/bin/opencode2.cjs` | 3 | `require("./opencode.cjs")` | Alias que delega ao launcher principal | U | N |
| `packages/cli/dev/entry.ts` | 17 | `await host.mount?.(run)` | Entrada dev com hot reload e overlay de erro | U | N |
| `packages/cli/dev/error-overlay.tsx` | 56 | `}` | Diálogo modal que exibe erro de hot reload | U | N |
| `packages/cli/dev/host.js` | 2 | `export const host = {}` | Estado de host fora do cache do Vite | U | N |
| `packages/cli/dev/refresh.ts` | 66 | `}` | Wrapper solid-refresh com ErrorBoundary e overlay | U | N |
| `packages/cli/dev/route.tsx` | 43 | `}` | Rota persistente entre reloads, remove prompt da rota | U | N |
| `packages/cli/dev/tui.ts` | 187 | `}, Effect.scoped)` | Servidor Vite dev que monta a TUI com recuperação | U | N |
| `packages/cli/dev/vite.ts` | 15 | `await import("../src/index")` | Entrypoint Bun que instala plugin Vite dev | U | N |
| `packages/cli/script/app-assets.ts` | 42 | `}` | Builda app web e comprime assets em brotli | U | N |
| `packages/cli/script/build-node.ts` | 249 | `}` | Compila binários Node SEA por plataforma | U | N |
| `packages/cli/script/build.ts` | 361 | `}` | Compila executáveis Bun do CLI por alvo | U | N |
| `packages/cli/script/catalog-smoke.ts` | 47 | `}` | Smoke test comparando catálogo de modelos embutido | U | N |
| `packages/cli/script/files.ts` | 13 | `}` | Coleta recursivamente lista de arquivos | U | N |
| `packages/cli/script/node-assets.ts` | 84 | `}` | Coleta e hasheia assets nativos para SEA | U | N |
| `packages/cli/script/opencode-pty.ts` | 49 | `}` | Resolve binário opencode-pty por plataforma com sha256 | U | N |
| `packages/cli/script/pack.ts` | 130 | `}` | Empacota CLI em tarballs npm e arquivos standalone | U | N |
| `packages/cli/script/postinstall.mjs` | 193 | `}` | Postinstall que escolhe e instala binário nativo correto | U | N |
| `packages/cli/script/schema.ts` | 27 | `await Bun.write(target, content)` | Gera JSON Schema do config do CLI | U | N |
| `packages/cli/script/service-smoke.ts` | 211 | `}` | Smoke test do serviço: auth, plugins, eleição de owner | U | N |
| `packages/cli/script/verify-artifact.ts` | 65 | `}` | Verifica artefato não contém payloads de simulação | U | N |
| `packages/cli/src/acp/agent.ts` | 150 | `export * as ACP from "./agent"` | Conecta handlers ACP (session/prompt, fork, steering) ao serviço | L,X | S |
| `packages/cli/src/acp/capabilities.ts` | 17 | `export * as ACPCapabilities from "./capabilities"` | Parse de capacidades do cliente ACP | X | S |
| `packages/cli/src/acp/catalog.ts` | 172 | `export * as ACPCatalog from "./catalog"` | Catálogo de modelos, modos e comandos por diretório | M,X | S |
| `packages/cli/src/acp/child.ts` | 68 | `export * as ACPChild from "./child"` | Projeta updates de sessões filhas no stream pai | X | S |
| `packages/cli/src/acp/client.ts` | 32 | `export * as ACPClient from "./client"` | Classifica erros do servidor em erros ACP | U | N |
| `packages/cli/src/acp/compaction.ts` | 144 | `export * as ACPCompaction from "./compaction"` | Traduz ciclo de vida da compactação em updates ACP | L | S |
| `packages/cli/src/acp/config-option.ts` | 143 | `}` | Opções de config ACP (modelo, esforço, modo) e comandos | M,X | S |
| `packages/cli/src/acp/connection.ts` | 78 | `export * as ACPConnection from "./conne` | Transporte JSON-RPC ACP com requests client→agent | X | N |
| `packages/cli/src/acp/content.ts` | 171 | `}` | Converte blocos ACP em partes de prompt e vice-versa | P,X | S |
| `packages/cli/src/acp/directories.ts` | 79 | `export * as ACPDirectories from "./dec` | Valida diretórios extras e concede permissões external\_directory | S,X | S |
| `packages/cli/src/acp/elicitation.ts` | 217 | `export * as ACPElicitation from "./elic` | Formulários ACP com filtro anti-segredo e mensagens ao modelo | P,X,S | S |
| `packages/cli/src/acp/error.ts` | 139 | `export * as ACPError from "./error"` | Erros ACP mapeados para RequestError JSON-RPC | X,S | S |
| `packages/cli/src/acp/permission.ts` | 202 | `export * as ACPPermission from "./permis` | Aprovação ACP com diffs de preview e opções once/always/reject | S,X,T | S |
| `packages/cli/src/acp/prompt.ts` | 61 | `export * as ACPPrompt from "./prompt"` | Prepara prompt ACP: conteúdo, slash commands, arquivos | P,X,L | S |
| `packages/cli/src/acp/replay.ts` | 138 | `export * as ACPReplay from "./replay"` | Rejoga histórico da sessão como sessionUpdates ACP | P,X,L | S |
| `packages/cli/src/acp/service.ts` | 278 | `export * as ACPService from "./service"` | Implementa interface ACP: sessão, prompt, fork, config | X,L,M | S |
| `packages/cli/src/acp/sessions.ts` | 211 | `export * as ACPSessions from "./sessions` | Gerencia sessões ACP: attach, MCP, seleção, eventos | X,M,L | S |
| `packages/cli/src/acp/tool.ts` | 210 | `}` | Mapeia tools OpenCode para kind/locais/títulos ACP | T,X | N |
| `packages/cli/src/acp/translate.ts` | 528 | `export * as ACPTranslate from "./transla` | Fold de eventos OpenCode em updates ACP: uso, retry, stop | C,L,M,X | S |
| `packages/cli/src/acp/turn.ts` | 475 | `export * as ACPTurn from "./turn"` | Ciclo de turno ACP: prompt, steer, cancel, background | L,C,X | S |
| `packages/cli/src/app-archive.ts` | 38 | `export * as AppArchive from "./app-archi` | Codifica/decodifica arquivo binário de assets web embutidos | U | N |
| `packages/cli/src/app-assets.ts` | 60 | `}` | Carrega assets da web UI (brotli embutido ou disco em dev) | U | N |
| `packages/cli/src/claude-folder-worker.ts` | 3 | `import "../../core/src/plugin/provider/c` | Entry de compilação do worker claude-folder | U | N |
| `packages/cli/src/commands/commands.ts` | 629 | `export const Commands = Root` | Especificação CLI: comandos, flags, parâmetros | U,S,L | S |
| `packages/cli/src/commands/handlers/acp.ts` | 59 | `)` | Handler do comando acp: sobe servidor stdio ndJSON | X,S | S |
| `packages/cli/src/commands/handlers/api.ts` | 88 | `}` | Comando CLI api: resolve operação OpenAPI e envia requisição | U | N |
| `packages/cli/src/commands/handlers/auth/account.ts` | 74 | `})` | Seleção interativa de integração e credencial para auth | U | N |
| `packages/cli/src/commands/handlers/auth/export.ts` | 31 | `)` | Exporta credenciais em JSON com aviso de segredos no TTY | S | S |
| `packages/cli/src/commands/handlers/auth/form.ts` | 196 | `}` | Formulário interativo de autenticação com validação de campos | U | N |
| `packages/cli/src/commands/handlers/auth/import.ts` | 60 | `)` | Importa credenciais JSON, pulando IDs já existentes | U | N |
| `packages/cli/src/commands/handlers/auth/list.ts` | 51 | `})` | Lista integrações autenticadas em texto ou JSON | U | N |
| `packages/cli/src/commands/handlers/auth/login.ts` | 333 | `}` | Fluxos de login OAuth/key/comando com polling e cancelamento | U | N |
| `packages/cli/src/commands/handlers/auth/logout.ts` | 39 | `})` | Remove credencial armazenada de uma integração | U | N |
| `packages/cli/src/commands/handlers/auth/shared.ts` | 66 | `})` | Helpers de cliente, resolução de integração e método de auth | U | N |
| `packages/cli/src/commands/handlers/auth/switch.ts` | 39 | `})` | Ativa credencial alternativa de uma integração | U | N |
| `packages/cli/src/commands/handlers/debug/agents.ts` | 25 | `)` | Lista agentes configurados do servidor em JSON | U | N |
| `packages/cli/src/commands/handlers/debug/config.ts` | 18 | `)` | Imprime config resolvida do servidor já redigida | S | S |
| `packages/cli/src/commands/handlers/debug/heap-dump.ts` | 64 | `})` | Captura heap dump do servidor em execução, sem iniciá-lo | U | N |
| `packages/cli/src/commands/handlers/debug/paths.ts` | 23 | `)` | Imprime caminhos globais e do banco de dados | U | N |
| `packages/cli/src/commands/handlers/debug/redact.ts` | 20 | `}` | Redação recursiva de segredos em config para debug | S | S |
| `packages/cli/src/commands/handlers/default.ts` | 174 | `)` | Bootstrap do TUI: servidor, updater, sessão e flags de permissão | U | N |
| `packages/cli/src/commands/handlers/machine/add.ts` | 39 | `)` | Convida máquina remota gerando join string e endereços de reach | U | N |
| `packages/cli/src/commands/handlers/machine/common.ts` | 134 | `}` | Helpers de máquinas: cliente, formatação, reach e erros | U | N |
| `packages/cli/src/commands/handlers/machine/list.ts` | 18 | `)` | Lista máquinas pareadas com status online/offline | U | N |
| `packages/cli/src/commands/handlers/machine/remove.ts` | 20 | `)` | Remove máquina pelo nome | U | N |
| `packages/cli/src/commands/handlers/mcp/add.ts` | 68 | `}` | Adiciona servidor MCP (remote/local) ao opencode.json preservando formato | X | S |
| `packages/cli/src/commands/handlers/mcp/auth.ts` | 111 | `}` | Re-autentica OAuth de servidor MCP mantendo credenciais antigas até sucesso | X,S | S |
| `packages/cli/src/commands/handlers/mcp/list.ts` | 50 | `}` | Lista servidores MCP configurados com status | X | N |
| `packages/cli/src/commands/handlers/mcp/logout.ts` | 37 | `)` | Remove credenciais OAuth de um servidor MCP | X | N |
| `packages/cli/src/commands/handlers/mcp/resolve.ts` | 18 | `})` | Resolve integração de um servidor MCP via integrationID próprio | X | N |
| `packages/cli/src/commands/handlers/mini.ts` | 45 | `)` | Launcher da TUI mini com flags de sessão, modelo e replay | U | N |
| `packages/cli/src/commands/handlers/models.ts` | 25 | `)` | Lista modelos provider/id disponíveis no servidor | M | N |
| `packages/cli/src/commands/handlers/pair.ts` | 153 | `})` | Pareamento por código/QR com consentimento antes de expor servidor | S | S |
| `packages/cli/src/commands/handlers/plugin/add.ts` | 82 | `}` | Instala plugin npm e registra no config global de forma atômica | X,S | S |
| `packages/cli/src/commands/handlers/plugin/check.ts` | 14 | `)` | Verifica plugins instalados e sinaliza erros | X | N |
| `packages/cli/src/commands/handlers/plugin/inventory.ts` | 101 | `}` | Inventaria plugins server/TUI com versão e estado de erro | X | N |
| `packages/cli/src/commands/handlers/plugin/list.ts` | 99 | `}` | Lista plugins com ID, versão e origem em tabela | X | N |
| `packages/cli/src/commands/handlers/plugin/remove.ts` | 73 | `}` | Remove plugin do config global e do config TUI de forma atômica | X,S | S |
| `packages/cli/src/commands/handlers/plugin/update.ts` | 47 | `)` | Atualiza plugins desatualizados em server e TUI | X | N |
| `packages/cli/src/commands/handlers/reload.ts` | 20 | `)` | Dispara reload da configuração no servidor | U | N |
| `packages/cli/src/commands/handlers/run.ts` | 44 | `)` | Executa prompt não interativo com modelo, agente e flags de permissão | L,M,S | S |
| `packages/cli/src/commands/handlers/serve.ts` | 17 | `)` | Sobe o servidor OpenCode em modo service, stdio ou default | U | N |
| `packages/cli/src/commands/handlers/service/get.ts` | 14 | `)` | Lê valor de configuração do serviço | U | N |
| `packages/cli/src/commands/handlers/service/restart.ts` | 17 | `)` | Reinicia o serviço em background e imprime a URL | U | N |
| `packages/cli/src/commands/handlers/service/set.ts` | 11 | `)` | Define valor de configuração do serviço | U | N |
| `packages/cli/src/commands/handlers/service/start.ts` | 14 | `)` | Garante serviço em background e imprime URL | U | N |
| `packages/cli/src/commands/handlers/service/status.ts` | 15 | `)` | Mostra URL do serviço ou "stopped" | U | N |
| `packages/cli/src/commands/handlers/service/stop.ts` | 14 | `)` | Para o serviço em background | U | N |
| `packages/cli/src/commands/handlers/service/unset.ts` | 11 | `)` | Remove valor de configuração do serviço | U | N |
| `packages/cli/src/commands/handlers/session/delete.ts` | 31 | `)` | Remove sessão pelo ID | U | N |
| `packages/cli/src/commands/handlers/session/export.ts` | 84 | `)` | Exporta sessão em JSON com flag sanitize e seleção interativa | P,S | S |
| `packages/cli/src/commands/handlers/session/import.ts` | 59 | `)` | Importa transcript de sessão de arquivo ou URL com validação | P,L | N |
| `packages/cli/src/commands/handlers/session/list.ts` | 106 | `}` | Comando CLI session list com pager | U | N |
| `packages/cli/src/commands/handlers/stats.ts` | 340 | `}` | Renderiza estatísticas de sessões: tokens, custo, cache, ferramentas | C,U | N |
| `packages/cli/src/commands/handlers/uninstall.ts` | 161 | `}` | Desinstalação segura com dry-run, confirmação e limpeza de PATH | S | S |
| `packages/cli/src/commands/handlers/upgrade.ts` | 82 | `}` | Atualiza OpenCode pelo método de instalação detectado | U | N |
| `packages/cli/src/config/config.ts` | 168 | `}` | serviço de cli.json com lock, merge de env e edição JSONC | U | N |
| `packages/cli/src/config/index.ts` | 1 | `export * as Config from "./config"` | reexporta o módulo Config | U | N |
| `packages/cli/src/config/migrate.ts` | 268 | `})` | Migra config legada de TUI e kv para cli.json | U | N |
| `packages/cli/src/config/schema.ts` | 18 | `}` | schema Effect do cli.json herdando campos de config TUI | U | N |
| `packages/cli/src/cpu-profile.ts` | 71 | `}` | captura CPU profile via SIGPROF em .cpuprofile | U | N |
| `packages/cli/src/database-path.ts` | 13 | `}` | resolve caminho do SQLite por canal e override | U | N |
| `packages/cli/src/env.ts` | 24 | `export * as Env from "./env"` | env vars tipadas; senha redigida e filtrada do env de sessão | S | S |
| `packages/cli/src/framework/flag.ts` | 14 | `export * as CliFlag from "./flag"` | flag CLI com valor opcional estilo --nome=valor | U | N |
| `packages/cli/src/framework/runtime.ts` | 115 | `export * as Runtime from "./runtime"` | runtime Effect de comandos CLI com handlers lazy | U | N |
| `packages/cli/src/framework/spec.ts` | 68 | `export * as Spec from "./spec"` | DSL de specs de comandos com aliases, flags e hidden | U | N |
| `packages/cli/src/heap.ts` | 28 | `export * as Heap from "./heap"` | heap snapshot disparado por SIGUSR1 no log dir | U | N |
| `packages/cli/src/index.ts` | 196 | `)` | entrypoint CLI: no\_proxy, redação de args, handlers e layers | U,S | S |
| `packages/cli/src/mini-host.ts` | 172 | `}` | host capabilities do mini TUI: stdin, trace, preferências | U | N |
| `packages/cli/src/mini.ts` | 229 | `}` | comando mini: conecta TUI ao servidor, resolve sessão/modelo | L,M | S |
| `packages/cli/src/node/index.ts` | 9 | `await import("../index")` | entrypoint node: registra runtimes de plugin e importa index | X,U | N |
| `packages/cli/src/node/plugin-runtime.effect.ts` | 28 | `}` | expõe API Effect de plugins via Symbol.for em globalThis | X | S |
| `packages/cli/src/node/plugin-runtime.promise.ts` | 26 | `}` | expõe API promise de plugins via Symbol.for em globalThis | X | S |
| `packages/cli/src/node/target.ts` | 42 | `] as const` | resolve pacotes/assets nativos por plataforma-arquitetura | U | N |
| `packages/cli/src/photon-worker.ts` | 3 | `// the executable, where Image.Photon r` | entrypoint de build do worker WASM Photon de imagem | P | S |
| `packages/cli/src/run/noninteractive.ts` | 667 | `}` | loop de run não-interativo: eventos, permissões, forms, jobs | L,T,U | S |
| `packages/cli/src/run/run.ts` | 250 | `}` | comando run: prepara mensagem/arquivos, resolve target, executa | P,T,L | S |
| `packages/cli/src/run/ui.ts` | 27 | `export * as UI from "./ui"` | helpers de estilo e escrita em stderr para o run | U | N |
| `packages/cli/src/server-process.ts` | 252 | `}` | sobe processo serve com config, senha e túnel remoto | P,S,U | S |
| `packages/cli/src/services/plugin-startup.ts` | 13 | `)` | espera plugins carregarem antes de leitura one-shot | X,L | N |
| `packages/cli/src/services/port-owner.ts` | 48 | `}` | identifica processo dono da porta via lsof/ps | U | N |
| `packages/cli/src/services/remote-tunnel.ts` | 73 | `})` | Túnel OpenTunnel para acesso remoto ao serviço, com retry | U | N |
| `packages/cli/src/services/retained-image.ts` | 73 | `)` | Mantém link do binário em execução (Windows) | U | N |
| `packages/cli/src/services/server-connection.ts` | 118 | `export * as ServerConnection from "./se` | resolve conexão com servidor gerenciado/standalone e auth | U,S | N |
| `packages/cli/src/services/service-config.ts` | 363 | `export * as ServiceConfig from "./servic` | config do serviço background: porta, senha, remote, env | U,S | S |
| `packages/cli/src/services/service-registration.ts` | 79 | `})` | Registro do serviço em arquivo, com verificação | U | N |
| `packages/cli/src/services/service-urls.ts` | 22 | `}` | parse/valida URL de servidor e lista URLs do serviço | U | N |
| `packages/cli/src/services/standalone.ts` | 65 | `export * as Standalone from "./standalon` | sobe servidor standalone via stdio com senha lease efêmera | U,S | S |
| `packages/cli/src/services/update-preflight.tsx` | 473 | `export * as UpdatePreflight from "./update-preflig` | rodapé animado de atualização de versão no TUI | U | N |
| `packages/cli/src/services/updater-action.ts` | 48 | `}` | política de update e parser semver estrito | U | N |
| `packages/cli/src/services/updater.ts` | 713 | `export { action, type Action, type Policy } from "` | serviço de auto-update multi-gerenciador | U | N |
| `packages/cli/src/services/web-ui.ts` | 96 | `export * as WebUi from "./web-ui"` | serve assets web com CSP e brotli | U | N |
| `packages/cli/src/session-target.ts` | 199 | `}` | resolve sessão/modelo/agente, fork e continue | L,M,S | S |
| `packages/cli/src/shutdown-deadline.ts` | 71 | `export * as ShutdownDeadline from "./shutdown-de` | deadline de 10s no teardown com relatório | L | S |
| `packages/cli/src/ssh-askpass.ts` | 37 | `)` | askpass SSH via socket local com token | S,U | N |
| `packages/cli/src/ui/integration-picker.ts` | 67 | `}` | seletor autocomplete de integrações MCP no CLI | U | N |
| `packages/cli/src/ui/prompt.ts` | 43 | `}` | helpers de prompt clack, cancel e erros | U | N |
| `packages/cli/src/ui/timeline.tsx` | 243 | `}` | host de timeline com spinner e cancelamento | U,L | N |
| `packages/cli/src/util/error.ts` | 7 | `}` | extrai mensagem de erro desconhecido | U | N |
| `packages/cli/src/util/io.ts` | 24 | `}` | lê stdin de pipe/arquivo com grace | U | N |
| `packages/cli/src/util/process.ts` | 28 | `}` | reconstrói comando self do CLI com flags node | U | N |
| `packages/cli/src/version.ts` | 28 | `export const OPENCODE_LOCAL = channel === "local"` | constantes de versão/canal/artifact injetadas | U | N |
| `packages/cli/vite.node.config.ts` | 306 | `})` | config vite do build Node/SEA com prelude e plugins | U | N |
