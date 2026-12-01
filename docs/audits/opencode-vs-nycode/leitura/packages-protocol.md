# Leitura integral: packages-protocol

OpenCode `fc31a485`. 51/51 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (31)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/protocol/src/api.ts:~100-125` | \[S\] Authorization e SchemaErrorMiddleware aplicados a todo o HttpApi; grupos com locationMiddleware herdam a checagem de location. | C (R12): esquemas da API |
| `packages/protocol/src/errors.ts:~260-275` | \[M,L\] ProviderRequestError tipa a causa (authentication, rate\_limit, content\_filter, invalid\_request, overloaded, provider) e carrega status e retryAfterMs opcionais, para o cliente decidir espera e repetição. | C (R12): esquemas da API |
| `packages/protocol/src/groups/artifact.ts:~62-70` | \[S\] artifacts.view serve HTML e arquivos estáticos do provedor local a partir de um ID; exige experimental.artifacts na config da location. | C (R12): esquemas da API |
| `packages/protocol/src/groups/automation.ts:~17-75` | \[L,S\] automações com gatilhos at/every/cron/evento; criação de watch MCP exige ferramenta automation\_create em sessão local (ID de sessão via HTTP não autoriza); resume de at perdido roda uma vez. | C (R12): esquemas da API |
| `packages/protocol/src/groups/blob.ts:~6-19` | \[P\] blob armazenado (ex.: vídeo gerado) é apagado uma semana depois de guardado; leitura com Range de um intervalo e ETag. | C (R12): esquemas da API |
| `packages/protocol/src/groups/credential.ts:~6-14` | \[S\] credential.list devolve todos os segredos armazenados (valor incluso); credential.create falha com conflito se o ID existe e com requisição inválida quando a política integration.connect nega. | C (R12): esquemas da API |
| `packages/protocol/src/groups/event.ts:~52-56` | \[L\] stream SSE volátil: consumidor lento estoura e falha o stream; eventos durante desconexão são perdidos; filtro types opcional. | C (R12): esquemas da API |
| `packages/protocol/src/groups/fs.ts:~19-120` | \[S,L\] leitura confinada ao location com ETag, Last-Modified e Range de um intervalo (206/416/304; multi-range cai para 200); fs.write não é confinado; fs.watch expira em 24 h; fs.find com limit opcional. | C (R12): esquemas da API |
| `packages/protocol/src/groups/generate.ts:~24-120` | \[M,C\] geração stateless de texto, imagem, vídeo (job com polling no servidor) e decisões por probabilidade; generate.textLegacy mantido como alias. | C (R12): esquemas da API |
| `packages/protocol/src/groups/integration.ts:~140-175` | \[S,X\] fluxo de login OAuth por tentativa (auto com colagem da URL de redirecionamento ou code), comando com status e cancelamento que encerra o processo. | C (R12): esquemas da API |
| `packages/protocol/src/groups/job.ts:~9-57` | \[L,X\] lista de jobs em segundo plano filtrável por sessão, descendentes, tipo e status; cancelar job já encerrado é no-op. | C (R12): esquemas da API |
| `packages/protocol/src/groups/location.ts:~38-62` | \[L\] location.reload cancela permissões e formulários pendentes; sessões em execução continuam com serviços novos no próximo limite de passo. | C (R12): esquemas da API |
| `packages/protocol/src/groups/machine.ts:~45-75` | \[S\] link WebSocket de máquina com mensagens binárias de até 65.535 bytes; a casa do caminho usa a URL crua (sem normalização .. ou //host); conexão só com chave pareada ou join string válida, fechando sem explicar. | C (R12): esquemas da API |
| `packages/protocol/src/groups/mcp.ts:~133-163` | \[S,X\] cliente MCP via WebSocket com ticket de uso único e curta duração, exigindo header de token e checagem de origem antes de carregar o location. | C (R12): esquemas da API |
| `packages/protocol/src/groups/media.ts:~9-22` | \[S,P\] blobs de mídia endereçados por SHA-256 (64 hex); servidos só se alguma mensagem ou item de inbox ainda referencia; cache imutável e 304. | C (R12): esquemas da API |
| `packages/protocol/src/groups/message.ts:~37-120` | \[L,P\] paginação por cursor opaco com limit entre 1 e 200, filtro por tipo antes da paginação; itens ainda na inbox ficam de fora. | C (R12): esquemas da API |
| `packages/protocol/src/groups/model.ts:~10-50` | \[M\] lista de modelos ordenada por data de lançamento dentro de cada tipo; padrão só chat. | C (R12): esquemas da API |
| `packages/protocol/src/groups/permission.ts:~17-150` | \[S\] pedidos de permissão avaliados na criação e respondidos por allow/deny com mensagem; permissões salvas por projeto com conflito se a dupla ação/recurso repete. | C (R12): esquemas da API |
| `packages/protocol/src/groups/persistent-pty.ts:~20-45` | \[P\] leitura de terminal sem tomar controle: lines até 65535 linhas; cursor de replay; ticket de conexão de uso único. | C (R12): esquemas da API |
| `packages/protocol/src/groups/plugin.ts:~50-75` | \[X\] plugin.update atualiza pacotes em paralelo e falha se qualquer uma falhar; plugin.gui só para plugin ativo. | C (R12): esquemas da API |
| `packages/protocol/src/groups/pty.ts:~108-150` | \[S\] conexão PTY por ticket de uso único e curta duração, exigindo header x-opencode-ticket = 1; cursor -1 começa no fim. | C (R12): esquemas da API |
| `packages/protocol/src/groups/push.ts:~5-94` | \[S\] notificação push por telefone (pausa, nível, sino por sessão); GET nunca devolve URLs de callback nem chaves. | C (R12): esquemas da API |
| `packages/protocol/src/groups/server.ts:~22-68` | \[S\] código de pareamento de uso único e curta duração; resgate devolve cookie de sessão (navegador) ou token (JSON). | C (R12): esquemas da API |
| `packages/protocol/src/groups/session.ts:~150-200` | \[L,P\] session.create com id idempotente (repetir devolve a sessão existente); filhos reportam a última resposta ao pai e o acordam; session.prompt com resume: false só enfileira; session.compact com steer por padrão; export com sanitize; listagem padrão 50. | C (R12): esquemas da API |
| `packages/protocol/src/groups/session.ts:~560-600` | \[L,C\] session.interrupt com resume (continua steer, compactação e movimentos, mensagens em fila esperam); session.generate conta tokens e custo nos totais; instruções por entrada anunciadas no próximo limite de passo. | C (R12): esquemas da API |
| `packages/protocol/src/groups/shell.ts:~50-70` | \[T,L\] saída de comando capturada em arquivo e paginada por cursor de bytes absoluto. | C (R12): esquemas da API |
| `packages/protocol/src/groups/skill.ts:~27-43` | \[P\] arquivo de skill carregado sob demanda; SKILL.md devolvido sem frontmatter. | C (R12): esquemas da API |
| `packages/protocol/src/groups/vcs.ts:~60-131` | \[P,S\] diff com modos working, branch, committed e base inferida do histórico de branches; base ambígua no Git exige base explicita. | C (R12): esquemas da API |
| `packages/protocol/src/groups/voice.ts:~44-96` | \[S\] sessão de voz brokerada pelo servidor: credencial do provedor fica no servidor, cliente recebe SDP ou token efêmero. | C (R12): esquemas da API |
| `packages/protocol/src/groups/websearch.ts:~24-46` | \[M\] busca web com provedor escolhido por requisição, sobrescrevendo o padrão configurado. | C (R12): esquemas da API |
| `packages/protocol/src/simulation.ts:~1-~400` | \[T,S\] nomes de tool validados como provider-safe (^\[A-Za-z\]\[A-Za-z0-9\_-\]{0,63}$) e namespaces por segmento; nomes expostos únicos; execute reservado quando não há namespace. Ver ToolAttachParams. | C (R12): esquemas da API |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/protocol/script/build.ts` | 9 | `await $'bun tsc -p tsconfig.build.json'` | build do pacote protocol | U | N |
| `packages/protocol/script/generate-openapi.ts` | 25 | `await Bun.write(target, document)` | gera o openapi.json do protocolo | U | N |
| `packages/protocol/script/openapi-parameters.ts` | 30 | `}` | move descrições de parâmetros para o nível do parâmetro | U | N |
| `packages/protocol/script/openapi-stabilize.ts` | 102 | `}` | estabiliza nomes e hashes de componentes OpenAPI | U | N |
| `packages/protocol/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir,` | empacotamento do protocolo | U | N |
| `packages/protocol/src/api.ts` | 264 | `)` | monta o HttpApi com middlewares de autorização | X,S | S |
| `packages/protocol/src/client.ts` | 127 | `])` | cliente tipado, nomes de grupos e rotas depreciadas | X | N |
| `packages/protocol/src/errors.ts` | 398 | `) {}` | erros tipados com status HTTP e causa de provedor | M,L | S |
| `packages/protocol/src/groups/agent.ts` | 39 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de listagem e consulta de agentes | X | N |
| `packages/protocol/src/groups/artifact.ts` | 103 | `] as const` | rotas de artefatos experimentais | S | S |
| `packages/protocol/src/groups/automation.ts` | 75 | `] as const` | rotas de automações | L,S | S |
| `packages/protocol/src/groups/blob.ts` | 20 | `)` | rota de leitura de blob | P | S |
| `packages/protocol/src/groups/command.ts` | 27 | `)` | rotas de comandos | X | N |
| `packages/protocol/src/groups/config.ts` | 46 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de configuração e atualização | X | N |
| `packages/protocol/src/groups/credential.ts` | 72 | `)` | rotas HTTP de credenciais | S | S |
| `packages/protocol/src/groups/debug.ts` | 68 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de depuração (heap dump, locations) | U | N |
| `packages/protocol/src/groups/event.ts` | 86 | `event.type === "server.connected" \|\| Eve` | rota SSE de eventos do servidor | L | S |
| `packages/protocol/src/groups/experimental.ts` | 19 | `)` | agrupa rotas experimentais | U | N |
| `packages/protocol/src/groups/form.ts` | 26 | `.annotateMerge(OpenApi.annotations({ tit` | rota de formulários pendentes | T | N |
| `packages/protocol/src/groups/fs.ts` | 136 | `)` | rotas de arquivos por location | S,T | S |
| `packages/protocol/src/groups/generate.ts` | 120 | `)` | rotas de geração stateless (texto, imagem, vídeo, decisões) | M,C | S |
| `packages/protocol/src/groups/integration.ts` | 230 | `)` | rotas de integrações e login | X,S | S |
| `packages/protocol/src/groups/job.ts` | 57 | `] as const` | rotas de jobs em segundo plano | L | S |
| `packages/protocol/src/groups/location.ts` | 66 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de location (get, reload) | L | S |
| `packages/protocol/src/groups/machine.ts` | 120 | `] as const` | rotas de máquinas e link WebSocket | S | S |
| `packages/protocol/src/groups/mcp.ts` | 167 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de servidores MCP e cliente MCP | S,X | S |
| `packages/protocol/src/groups/media.ts` | 23 | `)` | rota de leitura de blob de mídia | S,P | S |
| `packages/protocol/src/groups/message.ts` | 124 | `)` | rotas de mensagens de sessão paginadas | L,P | S |
| `packages/protocol/src/groups/migration.ts` | 28 | `.annotateMerge(OpenApi.annotations({ tit` | status da migração V1 para V2 | U | N |
| `packages/protocol/src/groups/model.ts` | 52 | `)` | rotas de listagem de modelos | M | S |
| `packages/protocol/src/groups/permission.ts` | 164 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de pedidos e permissões salvas | S | S |
| `packages/protocol/src/groups/persistent-pty.ts` | 153 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de terminal persistente (protótipo) | P,S | S |
| `packages/protocol/src/groups/plugin.ts` | 80 | `)` | rotas de plugins | X | S |
| `packages/protocol/src/groups/project.ts` | 51 | `)` | rotas de projeto | U | N |
| `packages/protocol/src/groups/provider.ts` | 45 | `)` | rotas de provedores | M | N |
| `packages/protocol/src/groups/pty.ts` | 153 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de PTY por location | S | S |
| `packages/protocol/src/groups/push.ts` | 94 | `] as const` | rotas de notificação push | S | S |
| `packages/protocol/src/groups/reference.ts` | 42 | `)` | rotas de referências do location | X | N |
| `packages/protocol/src/groups/rpc.ts` | 30 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de RPC de plugin | X | N |
| `packages/protocol/src/groups/server.ts` | 80 | `.annotateMerge(OpenApi.annotations({ tit` | rotas de informação e pareamento do servidor | S | S |
| `packages/protocol/src/groups/session.ts` | 918 | `)` | rotas de sessão, mensagens, fila e revert | L,P,C | S |
| `packages/protocol/src/groups/shell.ts` | 88 | `)` | rotas de comandos shell por location | T,L | S |
| `packages/protocol/src/groups/skill.ts` | 46 | `)` | rotas de skills e arquivos de skill | P | S |
| `packages/protocol/src/groups/usage.ts` | 30 | `)` | rota de limites de uso | C | N |
| `packages/protocol/src/groups/vcs.ts` | 131 | `)` | rotas de controle de versão (status, diff, branch) | P,S | S |
| `packages/protocol/src/groups/voice.ts` | 96 | `)` | rotas de sessão de voz | S | S |
| `packages/protocol/src/groups/websearch.ts` | 46 | `)` | rotas de busca web | M | S |
| `packages/protocol/src/groups/worktree.ts` | 78 | `.annotateMerge(OpenApi.annotations({ tit` | rotas HTTP de gerenciamento de worktree | U | N |
| `packages/protocol/src/middleware/authorization.ts` | 6 | `}) {}` | middleware de autorização HTTP | X | N |
| `packages/protocol/src/middleware/schema-error.ts` | 7 | `) {}` | middleware de erro de schema HTTP | U | N |
| `packages/protocol/src/simulation.ts` | 691 | `)` | protocolo JSON-RPC da simulação UI/backend | T,X | S |
