# Leitura integral: packages-server

OpenCode `fc31a485`. 68/68 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (35)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/server/src/auth.ts:20-50` | \[S\] Sessão assinada com HMAC-SHA256 chaveado pela senha do servidor, TTL de 30 dias (SESSION\_TTL\_SECONDS), verificação com timingSafeEqual; trocar a senha revoga todas as sessões. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/content-headers.ts:1-32` | \[S\] Arquivos baixados sempre attachment, com CSP default-src 'none'; sandbox e nosniff; HTML, JS e XML viram text/plain; nome RFC 6266 com filename\* UTF-8. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/cors.ts:5-25` | \[S\] Allowlist de origem CORS: localhost e 127.0.0.1 com porta, tauri://, \*.opencode.ai por https e lista configurada; mesma origem sempre passa. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/event-feed.ts:20-60` | \[L\] Fila por assinante com capacidade 4096 (SubscriberCapacity) e dropping; estouro falha só aquele assinante com SubscriberOverflowError, e erro de codificação derruba todos. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/fetch.ts:37-60` | \[L\] Handler sem porta: ao montar o layer, resumeSuspendedSessions roda em fork; turnos órfãos por despejo são reexecutados no próximo boot. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/artifact.ts:175-195` | \[S\] Visualização de artefato responde com content-security-policy: sandbox allow-scripts, nosniff e cache-control: private, no-cache; a rota exige experimental.artifacts na Location resolvida. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/automation.ts:9-14` | \[S\] Criação de automação por HTTP roda com Permission.Unattended vazio: pedidos interativos são respondidos sem UI, e bloqueio ou correção vira 403. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/credential.ts:62-72` | \[S\] Remoção de credencial passa por Integration.connection.remove, para o método de login revogar a credencial remotamente antes; o listing marca a credencial ativa por integração. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/fs.ts:150-168` | \[S\] Leitura de arquivo revalida sempre (no-cache, no-transform, ETag fraco por tamanho e mtime, 304), e fs.watch exige que o arquivo exista dentro da Location. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/generate.ts:91-115` | \[S\] Erros de geração viram tipos fixos; erro de provedor repassa status e retryAfterMs; decisões recusam nomes de pergunta repetidos. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/integration.ts:14-30` | \[S\] Política gerenciada nega conexão: requireConnectable retorna 400 integration\_policy quando integration.connect é deny; integrações negadas somem da listagem; logins OAuth de MCP ficam fora dessa checagem. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/machine.ts:14-40` | \[S\] Link de máquina com limites: 32 handshakes simultâneos (MAX\_HANDSHAKES), quadro entre 16 e 65535 bytes (MIN\_FRAME/MAX\_FRAME), espera de 60 s para envio (STALL), ping a cada 30 s (PING) e fechamento 1008 sem motivo. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/mcp.ts:60-75` | \[S\] Cliente MCP por WebSocket: ticket de uso único e header customizado (força preflight CORS) antes de emitir ticket; origem checada na checagem isAllowedRequestOrigin. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/media.ts:8-30` | \[S\] Blob de mídia servido só se ainda referenciado; inline apenas para png/jpeg/gif/webp, demais como application/octet-stream; nosniff e CSP; ETag com 304. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/permission.ts:20-32` | \[S\] Resposta a permissão exige que o request pertenca à sessão da URL (requireOwnedRequest), senão 404. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/persistent-pty.ts:55-75` | \[S\] Conexão PTY exige header de token, origem permitida e ticket consumido; input\_protocol=1 separa controle (tipo 0) de entrada (tipo 1) com cols/rows. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/pty-socket.ts:22-46` | \[L\] holdLocation mantém Location retida enquanto o socket estiver aberto; shutdown envia close 1012 para liberar o borrow. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/pty.ts:60-75` | \[S\] pty.connectToken exige header customizado (força preflight CORS) e origem permitida antes de emitir ticket; o ticket é consumido em pty.connect com diretório e workspace. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/rpc.ts:8-27` | \[S\] Erros de RPC e defeitos viram RpcInternalError com mensagem fixa ("RPC call failed"); o defeito é logado, nunca ecoado ao cliente. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/server.ts:24-45` | \[S\] Pareamento: código de uso único (pairing.consume) gera sessão; navegador recebe cookie httpOnly, sameSite=lax e maxAge de SESSION\_TTL\_SECONDS; cliente de API recebe o token em JSON. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/session-error.ts:19-45` | \[S\] Erros de decodificação e snapshot viram UnknownError com mensagem genérica e ref aleatório (8 hex); o detalhe fica só no log. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/handlers/session.ts:58-63` | \[L,S\] Rotas de entrada de pessoa (prompt, command, skill, shell) desarquivam a sessão; automações, plugins e subagentes não. Entrada pendente aceita steer ou queue (steerInbox/queueInbox) com conflito 409 se já entregue. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/media-uri.ts:1-13` | \[P\] Cliente opta por referências media: pelo header x-opencode-capabilities: experimental-media-uri, o que muda se a resposta traz referência ou bytes. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/middleware/authorization.ts:25-95` | \[S\] Basic auth ou cookie de sessão só de mesma origem; rotas com ticket (PTY, MCP) e pareamento passam sem senha porque o handler valida o ticket; link de máquina só passa como upgrade WebSocket; WWW-Authenticate só para clientes não-navegador. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/middleware/defect-response.ts:9-30` | \[S\] 500 sem corpo ganha corpo UnknownError com ref aleatório; o motivo só vai ao cliente quando é falha de armazenamento (StorageFailure.message). | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/middleware/form-location.ts:22-30` | \[C\] Listar formulários não sobe a Location quando a sessão não tem instância viva (instances.live), evitando custo de boot em polling. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/middleware/schema-error.ts:1-49` | \[S\] Motivo de rejeição de schema truncado em 1024 caracteres (REASON\_LIMIT); falha de codificação da resposta vira 500 genérico com ref, sem vazar o motivo. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/pairing.ts:6-24` | \[S\] Código de pareamento de 16 bytes aleatórios, uso único (consume invalida), TTL de 5 min e capacidade 1000. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/process.ts:185-215` | \[S\] Portas de autorização antes da API: /api/info só sem serviço pronto; antes de pronto, 503 com retry-after: 1; tickets PTY/MCP e link de máquina passam sem senha quando o flag está ligado. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/process.ts:255-275` | \[L\] Continuidade de reinicio: no boot, SessionRestart.resumeSuspendedSessions retoma sessões cuja claim de execução nunca foi liberada, cobrindo reinício limpo e morte abrupta. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/request-site.ts:1-36` | \[S\] Rejeita 403 chamadas /api com Sec-Fetch-Site cross-site/same-site quando Sec-Fetch-Mode é navigate ou a Origin não está na allowlist CORS; clientes sem headers Sec-Fetch passam. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/request-site.ts:12-34` | \[S\] Rejeita 403 requisições /api cross-site ou same-site com Sec-Fetch-Mode navigate, ou com Origin fora do CORS; clientes sem Sec-Fetch passam; artifact view isento. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/routes.ts:120-140` | \[S,X\] O fetch do Code Mode opencode:// vai direto ao router interno e adiciona authorization do servidor depois que o script entregou a requisição, para o script nunca ver a credencial. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/workerd.ts:60-80` | \[L,S\] Perfil workerd: events.persist ligado para que um turno órfão por despejo seja retomado no boot pelo histórico durável; keepWarm: 0 e pollInterval: null deixam o isolate hibernar. | C (R12): handlers HTTP; rotas triadas em censo.md |
| `packages/server/src/workerd.ts:97-140` | \[X,L,S\] Perfil workerd: keepWarm 0, pollInterval null, events persist true para recuperar turno órfão; Vcs e Snapshot viram no-op; Npm e Pty falham com erro tipado. | C (R12): handlers HTTP; rotas triadas em censo.md |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/server/script/build.ts` | 28 | `if (!result.success) throw new Aggregate` | build do servidor | U | N |
| `packages/server/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir,` | empacota o servidor | U | N |
| `packages/server/script/workerd-probe.ts` | 59 | `}` | sonda de bundle do perfil workerd | U | N |
| `packages/server/src/api.ts` | 12 | `})` | define a API com middlewares de Location | S | N |
| `packages/server/src/auth.ts` | 66 | `}` | senha, sessão assinada e cookie | S | S |
| `packages/server/src/content-headers.ts` | 32 | `}` | cabeçalhos de download seguros | S | S |
| `packages/server/src/cors.ts` | 34 | `}` | origens CORS permitidas | S | S |
| `packages/server/src/event-feed.ts` | 93 | `)` | feed de eventos por assinante | L | S |
| `packages/server/src/fetch.ts` | 67 | `})` | handler fetch sem porta | L,S | S |
| `packages/server/src/handlers.ts` | 69 | `)` | junta os handlers HTTP | U | N |
| `packages/server/src/handlers/agent.ts` | 23 | `)` | lista e busca agentes | U | N |
| `packages/server/src/handlers/artifact.ts` | 242 | `}` | rotas de artefatos e visualização isolada | S | S |
| `packages/server/src/handlers/automation.ts` | 63 | `}` | rotas de automação sem permissão interativa | S | S |
| `packages/server/src/handlers/blob.ts` | 55 | `})` | serve blobs com Range e 304 | U | N |
| `packages/server/src/handlers/command.ts` | 8 | `)` | lista comandos | U | N |
| `packages/server/src/handlers/config.ts` | 26 | `)` | lê e atualiza configuração | U | N |
| `packages/server/src/handlers/credential.ts` | 87 | `}` | rotas de credenciais | S | S |
| `packages/server/src/handlers/debug.ts` | 57 | `)` | diagnóstico de heap e Locations | U | N |
| `packages/server/src/handlers/event.ts` | 38 | `)` | stream SSE de eventos com batimento | U | N |
| `packages/server/src/handlers/form.ts` | 15 | `)` | lista formulários | U | N |
| `packages/server/src/handlers/fs.ts` | 180 | `}` | leitura, listagem e escrita de arquivos | S | S |
| `packages/server/src/handlers/generate.ts` | 117 | `}` | rotas de geração de texto, imagem e vídeo | M,S | S |
| `packages/server/src/handlers/integration.ts` | 310 | `)` | rotas de integração, conexão e política | S | S |
| `packages/server/src/handlers/job.ts` | 29 | `})` | lista e cancela jobs | L | N |
| `packages/server/src/handlers/location.ts` | 33 | `)` | Location atual e recarga | U | N |
| `packages/server/src/handlers/machine.ts` | 336 | `})` | link WebSocket e rotas de máquina | S | S |
| `packages/server/src/handlers/mcp.ts` | 160 | `)` | rotas MCP e cliente MCP por WebSocket | S | S |
| `packages/server/src/handlers/media.ts` | 44 | `}` | serve blobs de mídia referenciados | S | S |
| `packages/server/src/handlers/message.ts` | 82 | `)` | lista mensagens paginadas por cursor | U | N |
| `packages/server/src/handlers/migration.ts` | 13 | `)` | status da migração v1 | U | N |
| `packages/server/src/handlers/model.ts` | 25 | `)` | lista modelos e modelo padrão | U | N |
| `packages/server/src/handlers/permission.ts` | 131 | `)` | pedidos e respostas de permissão | S | S |
| `packages/server/src/handlers/persistent-pty.ts` | 285 | `new ServiceUnavailableError({ message:` | rotas de PTY persistente e de máquina/push/artefato | S | S |
| `packages/server/src/handlers/plugin.ts` | 97 | `)` | lista, inspeciona e atualiza plugins | X | N |
| `packages/server/src/handlers/project.ts` | 23 | `)` | atualiza projeto | U | N |
| `packages/server/src/handlers/provider.ts` | 32 | `)` | lista e busca provedores | M | N |
| `packages/server/src/handlers/pty-socket.ts` | 47 | `})` | Socket PTY: fila de saída única e retenção da Location | L | S |
| `packages/server/src/handlers/pty.ts` | 181 | `)` | rotas de terminal e conexão por ticket | S | S |
| `packages/server/src/handlers/push.ts` | 67 | `})` | rotas de notificação push por dispositivo | U | N |
| `packages/server/src/handlers/reference.ts` | 8 | `)` | lista referências | U | N |
| `packages/server/src/handlers/rpc.ts` | 31 | `)` | chamada RPC com erros internos ocultos | S | S |
| `packages/server/src/handlers/server.ts` | 58 | `)` | info do servidor e pareamento | S | S |
| `packages/server/src/handlers/session-error.ts` | 47 | `}` | erros de sessão com referência de log | S | S |
| `packages/server/src/handlers/session.ts` | 722 | `)` | rotas de sessão, prompt, inbox e formulários | L,S | S |
| `packages/server/src/handlers/shell.ts` | 72 | `)` | rotas de comandos de shell | U | N |
| `packages/server/src/handlers/skill.ts` | 34 | `)` | lista skills e lê arquivo de skill | X | N |
| `packages/server/src/handlers/usage.ts` | 23 | `)` | limites de uso do provedor | C | N |
| `packages/server/src/handlers/vcs.ts` | 104 | `)` | rotas de VCS com limite de 100 ramos | U | N |
| `packages/server/src/handlers/voice.ts` | 50 | `)` | sessão e modelos de voz | U | N |
| `packages/server/src/handlers/websearch.ts` | 50 | `)` | busca web com erros tipados | X | N |
| `packages/server/src/handlers/worktree.ts` | 60 | `}` | rotas de worktree com erros | U | N |
| `packages/server/src/location.ts` | 86 | `)` | resolve Location da requisião | S | N |
| `packages/server/src/media-uri.ts` | 13 | `) ?? false` | detecta capacidade de referência de mídia | P | S |
| `packages/server/src/middleware/authorization.ts` | 111 | `)` | autoriza requisições por senha, cookie ou ticket | S | S |
| `packages/server/src/middleware/defect-response.ts` | 39 | `)` | corpo de erro 500 sem vazar detalhes | S | S |
| `packages/server/src/middleware/form-location.ts` | 44 | `)` | Location por sessão para formulários | C,S | S |
| `packages/server/src/middleware/schema-error.ts` | 49 | `)` | resposta de erro de schema | S | S |
| `packages/server/src/middleware/session-location.ts` | 30 | `)` | Location por sessão | U | N |
| `packages/server/src/options.ts` | 61 | `export type ServerOptions = typeof Serve` | esquema das opções do servidor | U | N |
| `packages/server/src/pairing.ts` | 36 | `export const node = makeGlobalNode({ ser` | códigos de pareamento de uso único | S | S |
| `packages/server/src/process.ts` | 274 | `})` | sobe o servidor HTTP e roteia autorização | L,S | S |
| `packages/server/src/range.ts` | 16 | `}` | interpreta o header Range de bytes | N | N |
| `packages/server/src/request-site.ts` | 36 | `)` | Middleware que bloqueia requisições cross-site à API | S | S |
| `packages/server/src/request-tracing.ts` | 9 | `)` | Remove ParentSpan do contexto de um efeito | U | N |
| `packages/server/src/routes.ts` | 261 | `}` | monta o roteador e o grafo de serviços do servidor | S,X | S |
| `packages/server/src/server-info.ts` | 41 | `export * as ServerInfo from "./server-in` | informa URLs de conexão do servidor | U | N |
| `packages/server/src/service-status.ts` | 30 | `})` | estado starting/ready/stopping/failed do serviço | U | N |
| `packages/server/src/workerd.ts` | 184 | `)` | Perfil workerd do servidor: serviços locais substituídos | X,L,S | S |
