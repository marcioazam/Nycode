# Leitura integral: packages-schema

OpenCode `fc31a485`. 112/112 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (52)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/schema/src/agent.ts:~29-37` | \[P\] campo instructions: string ou { selected, unselected }, anexado ao prompt padrão só enquanto o agente está selecionado; unselected é enviado uma vez ao trocar de agente. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/agent.ts:~55-59` | \[S\] permissões padrão do agente: read em \*.env e \*.env.\* com ask; \*.env.example com allow. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/automation.ts:~70-80` | \[L,S\] Code Mode sem modelo e sem fetch, com ferramentas autorizadas estaticamente na criação; saída limitada a 32 KB; no máximo um send por execução; send rejeitado não grava estado nem done. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config.ts:~95-100` | \[C\] warming mantém sessões recentes quentes com requisições transitórias ao modelo (padrão false). | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/agent.ts:~14-22` | \[L\] campo steps (inteiro positivo) limita passos por agente; disabled e permissions por agente. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/command.ts:~5-13` | \[X\] comando com agent, model e subagent próprios. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/compaction.ts:~8-26` | \[L,C\] compactação automática: buffer como percentual da janela (1%-99%), keep.tokens, resumo em segundo plano por padrão. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/experimental.ts:~36-48` | \[L,X\] subagent\_depth padrão 1; location\_idle\_timeout padrão 60 min para descarregar serviços ociosos (sessões em execução e jobs mantêm carregado). | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/flag.ts:~1-40` | \[L,X\] compaction\_jobs lista subagentes e jobs em segundo plano nos checkpoints de compactação; flags opt-in (todo, opencode\_api) nunca ligam em release. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/mcp.ts:~1-22` | \[X\] configuração MCP com timeout e servers tipados (local, remoto, OAuth). | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/media.ts:~6-13` | \[P\] redimensionamento de imagem: auto\_resize, max\_width, max\_height, max\_base64\_bytes (todos inteiros positivos). | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/model.ts:~6-35` | \[M\] seleção de modelo por string curta provider/model#variant ou objeto explicito, normalizada na decodificação. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/plugin.ts:~5-14` | \[X\] plugins como string ou { package, options }, lista ordenada. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/policy.ts:~19-37` | \[X,S\] políticas ordenadas allow/deny por ação (provider.use, tool.use com recurso shell:git \*, integration.\*, mcp.use, skill.use, plugin.use, websearch.use). | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/provider.ts:~45-112` | \[M,C\] custo por modelo com faixa por contexto (tier.size), preços de cache leitura/escrita; reasoning (toggle, esforço, orçamento); variantes não alteram o cache de prompt. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/reference.ts:~5-20` | \[X\] referências externas (pasta local ou repositório Git) como contexto nomeado. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/tool-output.ts:~6-8` | \[P\] limites de saída de ferramenta: max\_lines e max\_bytes (inteiros positivos) para truncar antes de enviar. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/warming.ts:~5-20` | \[C\] keep-alive: intervalo auto = 90% do cache.ttl do modelo (ou 4 min sem TTL); janela de 30 min após a última requisição ativa. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/config/websearch.ts:~5-14` | \[M\] provedor random reutiliza um provedor até rate limit e depois troca. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/credential.ts:~11-57` | \[S\] credenciais por tipo (oauth, key, external); external referencia segredos gerenciados fora do armazenamento; Switched troca a credencial ativa. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/event-log.ts:~5-19` | \[L\] marcador log.synced: fronteira replay-para-ao-vivo com seq do watermark capturado. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/event.ts:~116-175` | \[L\] eventos duráveis carregam seq e version por agregado; durableMap rejeita duplicata de tipo.versão; latest escolhe a maior versão. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/filesystem.ts:~24-27` | \[T\] busca de arquivos com limit inteiro positivo opcional (resultado limitado). | C (R36): esquemas de config e mensagens |
| `packages/schema/src/form.ts:~70-98` | \[T\] perguntas com when (AND, eq/neq) só ativas quando as respostas anteriores batem; campos ocultos não pedem resposta interativa. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/generate.ts:~200-292` | \[L,C\] decisão em lote: uma chamada devolve probabilidades por pergunta (predicado, escolha, escala); erro em uma pergunta não derruba as outras; nomes de pergunta únicos. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/goal.ts:~1-30` | \[L\] objetivo com rounds e maxRounds (rede de segurança) e stalls: rodadas seguidas sem progresso (sem chamadas de ferramenta ou mesmo motivo) contam para parar. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/instruction-entry.ts:~24-27` | \[T\] valor de instrução via API limitado a 256 KiB (MaxValueBytes); excesso responde 413 com bytes reais e máximo. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/instruction.ts:~1-25` | \[P,C\] instruções identificadas por hash SHA-256 (64 hex); Delta envia só chaves alteradas, com removed para as retiradas. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/integration.ts:~18-70` | \[S\] métodos de login tipados (oauth, command, key, external, env); tentativa auto aceita a URL de redirecionamento colada; estados pending/complete/failed/expired. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/job.ts:~5-70` | \[L\] jobs em segundo plano tipados (shell, subagent, image, video, codemode) com status e tempos. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/mcp-event.ts:~40-58` | \[X,L\] eventos de assinatura MCP com entrega ao menos uma vez (deduplicar por id e eventId), cursor para replay e truncated quando o servidor pulou eventos. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/mcp.ts:6-60` | \[X,M\] Servidor MCP com timeout separado para startup, catalog e execution, protocolo auto\|legacy\|2026-07-28 e pool (uma conexão por configuração idêntica); codemode decide se as ferramentas entram no Code Mode (padrão true). | C (R36): esquemas de config e mensagens |
| `packages/schema/src/model-compatibility.ts:6-44` | \[M,C\] Compatibilidade por endpoint: requireFinishReason (padrão true), streamUsage (padrão true), cacheFormat anthropic\|alibaba, supportsPromptCacheKey, maxTokensField e reasoningField; o provedor herda tudo menos as flags de versão do modelo. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/model.ts:61-116` | \[C\] Variantes não mudam o cache (VariantSettings omite cache); custo com tier por tamanho de contexto (tier.type: context); capacidades tools, input, output, temperature. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/permission-saved.ts:1-25` | \[S\] Permissão salva por projeto (ação e recurso), persistida com created e updated. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/permission.ts:1-67` | \[S\] Pedido de permissão com ação e recursos; regras allow\|deny\|ask por ação e recurso formam o Ruleset; resposta once\|always\|reject. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/prompt-input.ts:6-22` | \[P\] Anexo de arquivo aceita file:, data: ou media: de até 20 MB; é o que entra no prompt. Menção @agente só envia o nome no texto, sem trocar o agente da sessão. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/prompt.ts:20-75` | \[P,S\] Base64 validado em tempo linear (o padrão canônico com backtracking só dá metadado); media: + SHA-256 hex de 64 caracteres; MediaFileAttachment deixa os bytes no servidor para clientes com a capacidade experimental experimental-media-uri. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/provider.ts:60-110` | \[P,C,M\] Configurações de provedor: timeout, headerTimeout, chunkTimeout; cache com ttl (ex.: 5m, 1h) e warming com intervalo auto = 90% do TTL; encoding zstd/gzip só em endpoint conhecido; transport websocket cai para HTTP; compactação summary ou native. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/question.ts:4-12` | \[T\] Pergunta ao usuário com limites no schema que orientam o modelo: rótulo de 1 a 5 palavras, cabeçalho de até 30 caracteres, opções com descrição e multiple opcional. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/rpc.ts:52-75` | \[X\] Erros de RPC com nomes rpc.\* reservados (lança no define), falhas de sistema fixas (unavailable, method\_not\_found, invalid\_input, invalid\_output, internal) e entrada/saída validadas por Standard Schema. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/session-error.ts:1-14` | \[L,M\] Erro estruturado de sessão com status entre 100 e 599 e retryAfterMs contado a partir da falha registrada, para o cliente esperar antes de repetir. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/session-event.ts:240-300` | \[L\] Eventos de sessão com Execution.Interrupted (user\|shutdown\|superseded\|inactivity), Step.FirstToken e Tool.Success com conteúdo não vazio; InstructionsUpdated guarda o texto congelado mostrado ao modelo. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/session-inbox.ts:6-12` | \[L\] Entrada pendente com steer (entrega antes da próxima chamada ao modelo, mesmo no meio do trabalho) ou queue (espera o agente terminar e entrega um item por vez); itens user\|synthetic\|compaction\|move. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/session-message.ts:200-225` | \[L\] Marcador idle fecha o turno: todos os passos desde o marcador anterior, incluindo prompts steer enviados enquanto ocupado, pertencem a um turno; desligamento não grava marcador. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/session.ts:40-60` | \[L\] Estado de execução: outcome só vale após terminar; busy novo indica execução atual enquanto idle ainda guarda o fim anterior; retomada após reinício inicia nova execução. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/shell.ts:60-90` | \[T\] Saída de comando paginada por cursor em bytes; limit padrão 65536 bytes; truncated e size dizem ao consumidor quanto falta ler, e cursor vai a size quando alcançado. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/skill.ts:24-45` | \[P\] Skill com autoinvoke opcional e corpo content vazio quando o texto carrega sob demanda (skill MCP); fontes directory, url ou embedded com chave de identidade. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/tool.ts:10-32` | \[T\] Formato livre opcional para o campo obrigatório da ferramenta (text, regex ou lark), codificado numa primeira linha opcional; a execução continua recebendo o objeto. cancel dá ao tool a chance de parar com o que tem. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/usage-limits.ts:8-45` | \[C,M\] Limites da Console: janelas rolling, weekly, monthly com percent e limited (recusa até resetar); orçamentos por modelo, por vendor ou preço mínimo de entrada, com scope each\|combined e shared que pausa o uso de modelo para todos. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/v1/permission.ts:9-18` | \[S\] Regra de permissão v1 por permission e pattern com ação allow\|deny\|ask; aprovação por projeto com padrões. | C (R36): esquemas de config e mensagens |
| `packages/schema/src/v1/session.ts:40-75` | \[L,T\] Erros tipados de mensagem (APIError com isRetryable, ContextOverflowError, ContentFilterError, StructuredOutputError com retries) e formato json\_schema com retryCount padrão 2 (withDecodingDefault). | C (R36): esquemas de config e mensagens |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/schema/script/build.ts` | 9 | `await $'bun tsc -p tsconfig.build.json'` | build do pacote schema | U | N |
| `packages/schema/script/config-schema.ts` | 86 | `}` | gera JSON Schema público de config (V1+V2) | U | N |
| `packages/schema/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir,` | empacotamento do pacote schema | U | N |
| `packages/schema/src/agent.ts` | 68 | `}` | schema do agente (prompt, modelo, permissões) | P,S | S |
| `packages/schema/src/artifact.ts` | 81 | `export const Event = { Updated, Definiti` | schema de artefatos (sites/apps) | U | N |
| `packages/schema/src/automation.ts` | 224 | `export interface CreateInput extends Sch` | schema de automações (gatilhos, ações prompt/code/shell) | L,X | S |
| `packages/schema/src/blob-store.ts` | 25 | `}).annotate({ identifier: "Blob.Info" })` | schema de blobs armazenados | U | N |
| `packages/schema/src/command.ts` | 18 | `}` | schema de comando de barra | X | N |
| `packages/schema/src/config.ts` | 149 | `export const Event = { Updated, Definiti` | schema raiz da configuração | P,C,M,X | S |
| `packages/schema/src/config/agent.ts` | 26 | `}) {}` | configuração de agente (modelo, passos, permissões) | L,X | S |
| `packages/schema/src/config/command.ts` | 14 | `}) {}` | configuração de comando (template, agente, modelo) | X | S |
| `packages/schema/src/config/compaction.ts` | 27 | `}) {}` | configuração de compactação de contexto | L,C | S |
| `packages/schema/src/config/experimental.ts` | 72 | `}) {}` | flags experimentais e limites de subagente | L,X | S |
| `packages/schema/src/config/flag.ts` | 39 | `export const localOnly: ReadonlySet<Key>` | registro de feature flags e quais são opt-in | X | S |
| `packages/schema/src/config/formatter.ts` | 13 | `export const Info = Schema.Union([Schema` | configuração de formatadores | U | N |
| `packages/schema/src/config/lsp.ts` | 19 | `export const Info = Schema.Union([Schema` | configuração de servidores LSP | X | N |
| `packages/schema/src/config/mcp.ts` | 22 | `}) {}` | configuração de servidores MCP | X | S |
| `packages/schema/src/config/media.ts` | 15 | `}) {}` | configuração de redimensionamento de imagem | P | S |
| `packages/schema/src/config/model.ts` | 37 | `}` | seleção de modelo (provider/model#variant) | M | S |
| `packages/schema/src/config/plugin.ts` | 14 | `export const Plugins = Plugin.pipe(Schema.Array)` | configuração de plugins | X | S |
| `packages/schema/src/config/policy.ts` | 57 | `export type Info = typeof Info.Type` | políticas de acesso a provedores, ferramentas e integrações | S,X | S |
| `packages/schema/src/config/provider.ts` | 122 | `}) {}` | configuração de provedores e modelos (custos, limites, cache) | M,C | S |
| `packages/schema/src/config/reference.ts` | 23 | `export type Info = typeof Info.Type` | referências locais e Git como contexto | X | S |
| `packages/schema/src/config/shell.ts` | 10 | `export interface Option extends Schema.S` | opção de shell detectada | U | N |
| `packages/schema/src/config/tool-output.ts` | 9 | `}) {}` | limites de truncamento da saída de ferramentas | P,T | S |
| `packages/schema/src/config/warming.ts` | 21 | `export const Warming = Schema.Union([Sch` | keep-alive de sessões recentes | C | S |
| `packages/schema/src/config/watcher.ts` | 8 | `}) {}` | ignores do watcher de arquivos | U | N |
| `packages/schema/src/config/websearch.ts` | 17 | `export type Selection = typeof Selection` | seleção de provedor de busca web | M | S |
| `packages/schema/src/config/worktree.ts` | 10 | `export interface Info extends Schema.Sch` | diretório pai de worktrees novos | U | N |
| `packages/schema/src/connection.ts` | 38 | `export type Info = typeof Info.Type` | status de conexão de integração (needs\_auth) | X | N |
| `packages/schema/src/credential-legacy.ts` | 29 | `export const Entry = Schema.Struct({ ...` | decodificação de credenciais antigas | S | N |
| `packages/schema/src/credential.ts` | 78 | `}).annotate({ identifier: "Credential.Cr` | schema de credenciais (oauth, key, external) | S | S |
| `packages/schema/src/durable-event-manifest.ts` | 7 | `export const Durable = Event.durableMap(` | manifesto de eventos duráveis de sessão | L | N |
| `packages/schema/src/event-log.ts` | 21 | `export interface Synced extends Schema.S` | marcador de fim de replay do log | L | S |
| `packages/schema/src/event-manifest.ts` | 108 | `export { Durable }` | manifesto central de eventos do servidor | L | N |
| `packages/schema/src/event.ts` | 205 | `}` | envelope, versionamento e registro de eventos | L | S |
| `packages/schema/src/file-diff.ts` | 25 | `export interface LegacyInfo extends Sche` | diff de arquivo para snapshots e sessão | S | N |
| `packages/schema/src/filesystem-v1.ts` | 1 | `export * from "./v1/filesystem.js"` | reexporta filesystem v1 | U | N |
| `packages/schema/src/filesystem.ts` | 48 | `}).annotate({ identifier: "FileSystem.Wr` | schema de busca e eventos de arquivo | T | S |
| `packages/schema/src/form.ts` | 177 | `export const Event = { Created, Replied,` | schema de formulários de pergunta ao usuário | T | S |
| `packages/schema/src/generate.ts` | 292 | `}).annotate({ identifier: "Generate.Deci` | schema de geração de imagem, vídeo e decisões | C,M,T | S |
| `packages/schema/src/goal.ts` | 46 | `})` | schema e RPC do objetivo /goal | L | S |
| `packages/schema/src/identifier.ts` | 32 | `}` | geração de ids ordenados | U | N |
| `packages/schema/src/index.ts` | 51 | `export * from "./schema.js"` | reexportação pública do schema | U | N |
| `packages/schema/src/installation-event.ts` | 20 | `export const Definitions = Event.invento` | eventos de atualização da instalação | U | N |
| `packages/schema/src/instruction-entry.ts` | 40 | `) {}` | entradas de instrução geridas pela API | P | S |
| `packages/schema/src/instruction.ts` | 25 | `export type Delta = typeof Delta.Type` | delta de instruções por hash | P,C | S |
| `packages/schema/src/integration-id.ts` | 13 | `export type IntegrationMethodID = typeof` | ids de integração e de método | X | N |
| `packages/schema/src/integration.ts` | 129 | `export type CommandAttemptStatus = typeo` | schema de integrações, métodos e tentativas de login | X,S | S |
| `packages/schema/src/job.ts` | 79 | `export const Event = { Updated, Definiti` | schema de jobs em segundo plano | L,X | S |
| `packages/schema/src/legacy-event.ts` | 1 | `export * from "./v1/legacy-event.js"` | reexporta eventos legados v1 | U | N |
| `packages/schema/src/llm.ts` | 6 | `export type FinishReason = typeof Finish` | motivos de término do LLM | M | N |
| `packages/schema/src/location-event.ts` | 8 | `export const Definitions = inventory(Shutdown)` | evento de desligamento dos serviços do location | L | N |
| `packages/schema/src/location.ts` | 36 | `}` | referência e informações do location (diretório, projeto) | U | N |
| `packages/schema/src/lsp-event.ts` | 7 | `export const Definitions = Event.invento` | evento de atualização LSP | U | N |
| `packages/schema/src/mcp-event.ts` | 63 | `)` | eventos de status, ferramentas e assinaturas MCP | X | S |
| `packages/schema/src/mcp.ts` | 171 | `}).annotate({ identifier: "Mcp.ResourceC` | esquema de servidores MCP, status e recursos | X,M | S |
| `packages/schema/src/model-compatibility.ts` | 55 | `).annotate({ identifier: "Provider.Compa` | flags de compatibilidade de requisição por modelo | M,C | S |
| `packages/schema/src/model.ts` | 176 | `)` | esquema de modelos, variantes, custo e capacidades | C,M | S |
| `packages/schema/src/models-dev.ts` | 9 | `export const Event = { Refreshed, Defini` | evento de atualização do catálogo models.dev | U | N |
| `packages/schema/src/money.ts` | 18 | `export type USDPerMillionTokens = typeof` | tipos monetários | U | N |
| `packages/schema/src/permission-saved.ts` | 25 | `export interface Info extends Schema.Sch` | permissão salva por projeto | S | S |
| `packages/schema/src/permission-v1.ts` | 1 | `export * from "./v1/permission.js"` | reexporta permissão v1 | S | N |
| `packages/schema/src/permission.ts` | 67 | `export type Ruleset = typeof Ruleset.Typ` | pedidos, regras e respostas de permissão | S | S |
| `packages/schema/src/persistent-pty.ts` | 73 | `export const Event = { Added, Removed, U` | esquema de terminal persistente | U | N |
| `packages/schema/src/plugin.ts` | 62 | `export const Event = { Updated, Definiti` | esquema de plugins e bundles de GUI | X | N |
| `packages/schema/src/project-id.ts` | 9 | `)` | identificador de projeto | U | N |
| `packages/schema/src/project.ts` | 62 | `export const Event = { Updated, Definiti` | esquema de projeto e atualização | U | N |
| `packages/schema/src/prompt-input.ts` | 33 | `}).annotate({ identifier: "PromptInput"` | entrada de prompt com anexos | P | S |
| `packages/schema/src/prompt.ts` | 117 | `)` | anexos, menções e mídia do prompt | P,S | S |
| `packages/schema/src/provider.ts` | 136 | `)` | esquema de provedores, cache e timeouts | P,C,M | S |
| `packages/schema/src/pty-ticket.ts` | 10 | `export interface ConnectToken extends Sc` | ticket de conexão ao terminal | S | N |
| `packages/schema/src/pty.ts` | 61 | `export interface UpdateInput extends Sch` | esquema de terminal | U | N |
| `packages/schema/src/push.ts` | 86 | `export const Event = { Updated, Definiti` | esquema de notificações push | U | N |
| `packages/schema/src/question.ts` | 22 | `export type Answer = typeof Answer.Type` | esquema de pergunta com opções | T | S |
| `packages/schema/src/reference.ts` | 40 | `export interface Info extends Schema.Sch` | esquema de referências locais e git | U | N |
| `packages/schema/src/rpc.ts` | 167 | `}[Name]` | definição de RPC com erros tipados | X | S |
| `packages/schema/src/schema.ts` | 41 | `)` | utilitários de schema e data | U | N |
| `packages/schema/src/server-event.ts` | 8 | `export const Definitions = Event.invento` | eventos do servidor | U | N |
| `packages/schema/src/session-error.ts` | 14 | `}).annotate({ identifier: "Session.Struc` | erro estruturado de sessão | L,M | S |
| `packages/schema/src/session-event.ts` | 739 | `export type Type = Event["type"]` | eventos durable e efêmero da sessão | L,P | S |
| `packages/schema/src/session-fork.ts` | 10 | `export type Boundary = typeof Boundary.T` | fronteira de fork da sessão | L | N |
| `packages/schema/src/session-id.ts` | 12 | `)` | identificador de sessão | U | N |
| `packages/schema/src/session-inbox.ts` | 102 | `export type MediaInfo = typeof MediaInfo` | fila de entrada com steer ou queue | L | S |
| `packages/schema/src/session-legacy.ts` | 117 | `}` | compatibilidade de dados antigos de sessão | U | N |
| `packages/schema/src/session-message.ts` | 352 | `export type MediaInfo = Exclude<Info, Us` | mensagens da sessão, turnos e compactação | L,P | S |
| `packages/schema/src/session-metadata.ts` | 11 | `export type SessionMetadata = typeof Ses` | metadados de sessão | U | N |
| `packages/schema/src/session-revert.ts` | 86 | `)` | estado de reversão da sessão | S | N |
| `packages/schema/src/session-stats.ts` | 68 | `export type Info = typeof Info.Type` | estatísticas de sessões, ferramentas e modelos | U | N |
| `packages/schema/src/session-status-event.ts` | 53 | `export const Definitions = Event.invento` | status da sessão: ocioso, retry e ocupado | L | N |
| `packages/schema/src/session-transfer.ts` | 11 | `}).annotate({ identifier: "SessionTransf` | dados de importação e exportação de sessão | U | N |
| `packages/schema/src/session-v1.ts` | 1 | `export * from "./v1/session.js"` | reexporta sessão v1 | U | N |
| `packages/schema/src/session.ts` | 147 | `export type ListCursor = typeof ListCurs` | informação da sessão e cursor de listagem | L,U | S |
| `packages/schema/src/shell.ts` | 90 | `export interface Output extends Schema.S` | comando de shell e saída paginada | T | S |
| `packages/schema/src/skill.ts` | 68 | `)` | skills e fontes de skill | P | S |
| `packages/schema/src/snapshot.ts` | 6 | `export type ID = typeof ID.Type` | identificador de snapshot | U | N |
| `packages/schema/src/token-usage.ts` | 18 | `}` | contagem de tokens de entrada, saída e cache | C | N |
| `packages/schema/src/tool.ts` | 143 | `}` | contrato de ferramenta, contexto e conteúdo | T | S |
| `packages/schema/src/tui-event.ts` | 59 | `export const Definitions = Event.invento` | eventos de interface do terminal | U | N |
| `packages/schema/src/usage-limits.ts` | 76 | `}).annotate({ identifier: "UsageLimits.I` | limites de uso e orçamento | C,M | S |
| `packages/schema/src/v1/filesystem.ts` | 11 | `export const Event = { Edited, Definitio` | evento legado de arquivo editado | U | N |
| `packages/schema/src/v1/legacy-event.ts` | 18 | `export const Definitions = inventory(Com` | evento legado de comando executado | U | N |
| `packages/schema/src/v1/permission.ts` | 66 | `export const Event = { Asked, Replied, D` | permissão v1 com regras e aprovação | S | S |
| `packages/schema/src/v1/session.ts` | 667 | `}` | schema legado de sessão, mensagens e eventos | L,T | S |
| `packages/schema/src/vcs-event.ts` | 14 | `export const Definitions = Event.invento` | evento de mudança de branch | U | N |
| `packages/schema/src/vcs.ts` | 41 | `export interface FileStatus extends Sche` | schemas de VCS (branch, modo, status) | U | N |
| `packages/schema/src/websearch.ts` | 44 | `export const Event = { Updated, Definiti` | schemas de busca web | X | N |
| `packages/schema/src/workspace-event.ts` | 32 | `export const Definitions = Event.invento` | eventos de workspace | U | N |
| `packages/schema/src/workspace-id.ts` | 19 | `export type WorkspaceID = typeof Workspa` | identificador de workspace | U | N |
| `packages/schema/src/workspace.ts` | 20 | `export const Event = WorkspaceEvent` | schema de workspace e resultado de destruir | U | N |
| `packages/schema/src/worktree-event.ts` | 22 | `export const Definitions = Event.invento` | eventos de worktree | U | N |
| `packages/schema/src/worktree.ts` | 109 | `}` | schema de worktree e adoção de sessão | U | N |
