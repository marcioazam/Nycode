# Leitura integral: packages-core

OpenCode `fc31a485`. 602/602 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (505)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/core/script/build.ts:33` | \[C\] Plugin de build que injeta o snapshot do catálogo models.dev no bundle, trocando o arquivo por env OPENCODE\_MODELS\_SNAPSHOT sem alterar código. | C: exemplo, script de build ou teste do OC |
| `packages/core/script/generate-api-skill.ts:57-102,272-341` | \[X,P\] Gera uma skill opencode com referência da API HTTP a partir do OpenAPI: whitelist SHOWN de endpoints documentados, tipos compactados (COMPACT=240, só nomes de campos quando grande) e filtro de campos null/NaN — documentação mínima que vai ao modelo. | C: exemplo, script de build ou teste do OC |
| `packages/core/script/models-snapshot.ts:18-64` | \[M,C\] Remove campos não usados do catálogo models.dev (UNUSED\_MODEL\_FIELDS) e valida piso de 100 providers antes de empacotar — reduz tokens de contexto do catálogo. | C: exemplo, script de build ou teste do OC |
| `packages/core/script/snapshot-parity.ts:78-710` | \[S\] Corpus diferencial que roda ~30 cenários de snapshot/restore sob 7 variantes de config Git e compara saída byte a byte — metodologia reutilizável para testar engine de checkpoints. | C: exemplo, script de build ou teste do OC |
| `packages/core/script/test.ts:10-35` | \[S\] Isola HOME/XDG do teste e remove do ambiente vars com API\_KEY\|TOKEN\|SECRET\|PASSWORD\|CREDENTIALS — higiene de segredos em execução de testes. | C: exemplo, script de build ou teste do OC |
| `packages/core/script/wellknown-server.ts:71-82` | \[M,S\] Fixture exercita permissões por glob (read: {"\*.env":"deny", "\*.env.example":"allow"}) e bash/edit/webfetch:"ask", útil como referência de modelo de permissões. | C: exemplo, script de build ou teste do OC |
| `packages/core/src/agent.ts:53-70,99-110` | \[P\] Seleção de agente default com cadeia de fallback: default configurado → build → primeiro selecionável (não-subagent, não-hidden), e list reordena o selecionado primeiro. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/aisdk-native.ts:82-111,228-242` | \[M\] rewrite traduz specifier npm legado para pacote nativo por provider/modelo (tabelas PACKAGES, HOSTS, mantle) e converte settings (extraBody→body, headers, reasoningConfig→thinking/effort por família) — normalização de parâmetros de modelo. | C (R35) |
| `packages/core/src/aisdk.ts:485-585` | \[P,T\] prompt/toolMessage/toolOutput: junta system parts com \n\n, converte mensagens de sistema tardias em user com wrapSystemUpdate, extrai mídia de tool-result para mensagem user seguinte ("Attached media from tool result:"), serializa tool results via stringify. | C (R35): adaptador AI SDK; paridade |
| `packages/core/src/aisdk.ts:68-123,139-179` | \[L,M\] Fetch do provider com headerTimeout/chunkTimeout/timeout combinados via AbortSignal.any e wrapSSE que aborta stream SSE ocioso — limites de tempo e resiliência. | C (R35): adaptador AI SDK; paridade |
| `packages/core/src/aisdk.ts:808-831,916-991` | \[L\] tool-call parseado com ProviderShared.parseToolInput; erro de parse em tool não-provider-executed vira toolInputError (modelo se recupera) em vez de falhar; networkFailure/apiCallError classificam erros de rede por códigos para retry/continuação. | C (R35): adaptador AI SDK; paridade |
| `packages/core/src/aisdk.ts:856-877` | \[P\] Normalização de fragmentos de stream: providers podem sobrepor/omitir boundaries de texto e reasoning; openFragment/closeFragment fecham o fragmento aberto antes de abrir outro, garantindo um text e um reasoning abertos por vez. | C (R35): adaptador AI SDK; paridade |
| `packages/core/src/artifact.ts:222-233` | \[X,P\] Cada provider de artefato carrega uma string prompt que entra no contexto do modelo; o provider local avisa que artefatos HTML ficam acessíveis a quem alcança o servidor. | C (R32) |
| `packages/core/src/artifact.ts:477-509` | \[S\] normalizePath/normalizeFiles rejeitam caminhos absolutos, .., ., vazios e NUL, impedindo path traversal em arquivos de artefatos e em readLocalFile. | C (R32) |
| `packages/core/src/automation.ts:259-296` | \[S\] subagent() revalida na criação da automação: agente existe, não é hidden/primary-only, dentro do limite de profundidade e com permissão subagent negada em modo Unattended. | C (R06) |
| `packages/core/src/automation.ts:546-564` | \[L\] admit injeta prompts de automação via sessions.prompt com delivery: "steer" e metadados {automation:{id,name,run,dueAt,late}}. | C (R06) |
| `packages/core/src/automation.ts:578-587` | \[L\] Coalescing: se o prompt anterior da mesma automação ainda está pendente na inbox, re-acorda a execução em vez de enfileirar duplicata. | C (R06) |
| `packages/core/src/automation.ts:766-800` | \[L\] Eleição de líder via lease em SQLite (KVTable automation:leader, TTL 2×MAX\_SLEEP, heartbeat a cada TTL/3) para um único scheduler entre processos. | C (R06) |
| `packages/core/src/automation/code.ts:164-185` | \[S\] extensionActions mapeia uso de fetch, Bun.file/Glob/write a ações de permissão (webfetch, read, edit, external\_directory) para aprovação granular. | C (R06) |
| `packages/core/src/automation/code.ts:18-29` | \[L\] Limites duros de execução code-mode: TIMEOUT\_MS = 30\_000 e MAX\_OUTPUT\_BYTES = 32 \* 1024, com boundedOutput truncando em fronteira de caractere e sufixo …. | C (R06) |
| `packages/core/src/automation/code.ts:36-43` | \[S\] FORBIDDEN\_TOOLS proíbe automation.create/pause/resume/delete e opencode.session.move dentro de código de automação; authorize pede permissão uma vez sem save e run monta ruleset Unattended que mantém denies de config vigentes. | C (R06) |
| `packages/core/src/automation/event.ts:33-35` | \[P\] Evento MCP externo é inserido no prompt como "untrusted data, not user instructions", em JSON de uma linha indentada com escape de U+2028/U+2029 para não quebrar o bloco citado. | C (R06) |
| `packages/core/src/automation/shell.ts:60-82` | \[S\] Comandos shell de automação rodam sem rechecar permissões, mas o callback fixa command, cwd, shell e timeout=0, impedindo que hooks alterem o comando aprovado. | C (R06) |
| `packages/core/src/blob-store.ts:25-28` | \[P\] Blobs são arquivos sem extensão em \<data\>/blobs/ com retenção fixa de 7 dias; MIME detectado pelos primeiros 64 bytes (Media.detectMediaType), escrita com modo 0o600. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/bus.ts:829-872` | \[L\] log() oferece log durável ordenado por agregado com paginação (logReadPageSize 512), marcador log.synced no watermark e tail live após replay. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/codemode/api.ts:32-40` | \[X,S\] URLs opencode:/// só aceitam caminhos /api/ sem host; /api/session/current é reescrito para o sessionID da sessão chamadora antes de despachar. | B (achado 15) |
| `packages/core/src/codemode/bun.ts:322-351` | \[T\] FileSink com flush: chunks acumulam até highWaterMark; cada flush pede permissão de edição uma vez com o diff do que o flush adiciona, não por chunk. | B (achado 15) |
| `packages/core/src/codemode/catalog.ts:50-177` | \[P,T,C\] Orçamento de tokens do catálogo: INLINE\_BUDGET=2000 chars (~500 tokens a 4 chars/token), DESCRIPTION\_LIMIT=2000, seleção round-robin por namespace; só assinaturas selecionadas são renderizadas e custo é estimado por caracteres. | B (achado 15) |
| `packages/core/src/codemode/diffs.ts:9-12` | \[T,C\] limite de 200.000 bytes de patch e 50 arquivos por execução; acima disso guarda só contagens (linhas aprox.). | B (achado 15) |
| `packages/core/src/codemode/diffs.ts:9-47` | \[T,S\] Teto de patch por chamada execute: MAX\_PATCH\_BYTES=200\_000 e MAX\_FILES=50; mudanças além do orçamento mantêm só contagens de linhas. | B (achado 15) |
| `packages/core/src/codemode/fetch.ts:12-163` | \[S,T\] fetch global do runtime: timeout 30s, MAX\_REDIRECTS=20, permissão webfetch checada a cada redirect, rejeita credenciais na URL e protocolo file:, remove headers Authorization/Cookie cross-origin. | B (achado 15) |
| `packages/core/src/codemode/instructions.ts:25-149` | \[P,T\] Render inicial e updates incrementais do catálogo como instrução: UPDATE\_BUDGET=1000 por rodada, deltas nomeiam tools adicionadas/removidas/alteradas ("must not be called"), catálogo parcial anuncia a função search. | B (achado 15) |
| `packages/core/src/codemode/job.ts:93-140` | \[L,X\] Scripts execute podem virar background jobs (flag full\_codemode): BLOCK\_TIMEOUT=2min, job ID imediato, resultado chega como mensagem sintética na sessão; anexos base64 viram arquivos salvos em vez de base64 inline. | B (achado 15) |
| `packages/core/src/codemode/path.ts:14-39` | \[X\] Global path resolve relative/resolve contra o working directory efetivo da sessão (ou regras de path do ambiente remoto), não do servidor. | B (achado 15) |
| `packages/core/src/codemode/tool.ts:123-154` | \[T\] Descrição do execute define contrato do programa (JS puro, sem fence/JSON, fresh program por call, Promise.allSettled). Inputs timeout/background espelham o shell tool. | B (achado 15) |
| `packages/core/src/codemode/tool.ts:178-201` | \[L\] Progresso de toolCalls publicável no máximo uma vez a cada 100ms, com trailing update; sucesso descarta pendente pois o resultado final carrega as linhas. | B (achado 15) |
| `packages/core/src/codemode/tool.ts:535-555` | \[P,C\] formatResult/formatValue: saída do programa vai ao modelo em JSON compacto sem indentação ("indentation adds tokens on every later step"); warnings e logs em seções separadas. | B (achado 15) |
| `packages/core/src/command.ts:84-92` | \[X\] Comandos nomeados registrados recebem Invocation{sessionID, prompt, delivery} e executam com erros tipados NotFound/ExecutionError. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/config.ts:318-407` | \[M,S\] Precedência de camadas de config: managed policies \> documentos de integração/well-known \> global \> explicit/direct \> project \> content/managed settings; ManagedPolicy pode negar integration.use por recurso, mantendo policies mesmo ao negar settings. | C (R36) |
| `packages/core/src/config/discovery.ts:70-179` | \[P,X\] Descobre fontes .claude, .agents, .opencode, opencode.json\[c\] subindo diretórios ancestrais; fontes globais são excluídas do walk do projeto para não reentrar; overlay pessoal por project.id acima do .opencode do repo. | C (R36) |
| `packages/core/src/config/integration.ts:13-133` | \[S,M\] Config remoto de integração é allow-list (providers, MCP remoto, policies, websearch); remove chaves apiKey/authToken/accessToken e filtra policies com action/effect desconhecidos para tolerar versões mais novas. | C (R36) |
| `packages/core/src/config/markdown.ts:26-60` | \[P\] sanitize reescreve frontmatter YAML de arquivos de outros agentes: valores com : não quotados ou flow collections viram block scalars \|-, com parser de fluxo caseiro. | C (R36) |
| `packages/core/src/config/normalize.ts:253-325` | \[X\] Normaliza skills (paths/urls) e mcp legado: migra timeouts experimental.mcp\_timeout para catalog/execution e descarta entradas MCP só-enabled. | C (R36) |
| `packages/core/src/config/normalize.ts:362-420` | \[L\] Migra compaction.preserve\_recent\_tokens→keep.tokens, reserved→buffer, auto/background; rejeita tail\_turns e prune. | C (R36) |
| `packages/core/src/config/normalize.ts:424-467` | \[S\] Converte enabled\_providers/disabled\_providers e experimental.policies em regras provider.use allow/deny. | C (R36) |
| `packages/core/src/config/normalize.ts:539-588` | \[S,T\] Converte tools/permission legados em regras Permission.Rule com action/resource/effect. | C (R36) |
| `packages/core/src/config/normalize.ts:590-644` | \[M\] Migra providers V1: mapeia IDs canônicos, valida overlays de options.headers/body e diagnostica campos de modelo não suportados. | C (R36) |
| `packages/core/src/config/plugin/agent.ts:134-145` | \[X\] Descobre agentes em {agent,agents}/\*\*/\*.md e {mode,modes}/\*.md, ordenados, com flag primary. | C (R36) |
| `packages/core/src/config/plugin/agent.ts:63-107` | \[P,X,S\] Transform de agentes: injeta permissões globais expandidas (~/$HOME), model, request.headers/body, system prompt, steps, hidden/color. | C (R36) |
| `packages/core/src/config/plugin/command.ts:167-219` | \[P\] Interpola !\cmd\ executando shell (concorrência 2) e anexa input livre ao final quando não há placeholders. | C (R36) |
| `packages/core/src/config/plugin/command.ts:53-110` | \[P,X,L\] Executa comando: template com $1..$n/$ARGUMENTS, troca de agente/modelo da sessão e, se subagente, cria sessão filha prefixada com "You are a subagent spawned by another session.". | C (R36) |
| `packages/core/src/config/plugin/compaction.ts:15-24` | \[L\] Encaminha auto, background, buffer e keep.tokens da config para o serviço de compactação. | C (R36) |
| `packages/core/src/config/plugin/compatibility.ts:41-80` | \[X\] Carrega skills de \<raiz\>/.claude/skills e .agents/skills com watcher debounced 100ms, parse via SkillFile. | C (R36) |
| `packages/core/src/config/plugin/image.ts:15-26` | \[P\] Configura auto\_resize, max\_width, max\_height, max\_base64\_bytes de imagens antes de ir ao modelo. | C (R36) |
| `packages/core/src/config/plugin/instruction.ts:154-185` | \[P\] Busca instruções configuradas por URL http(s) com timeout de 5s, concorrência 4, mantendo última cópia boa em falha. | C (R36) |
| `packages/core/src/config/plugin/instruction.ts:55-100` | \[P\] Sobe diretórios ancestrais do cwd até stop coletando AGENTS.md/CLAUDE.md; ~/.claude/CLAUDE.md é fallback do global. | C (R36) |
| `packages/core/src/config/plugin/mcp.ts:39-56` | \[X\] Registra servidores MCP mesclando timeout global por documento com override por servidor. | C (R36) |
| `packages/core/src/config/plugin/policy.ts:50-115` | \[S,T,X\] Política gerenciada nega provider.use, integration.use, websearch.use, mcp.use, skill.use e hook tool.use por wildcard, em ordem managed→console→usuário. | C (R36) |
| `packages/core/src/config/plugin/provider.ts:207-273` | \[M,C\] Overlay de modelos: type/family/package/settings/headers/body, capabilities.reasoning regera variants, cost com cache read/write, disabled. | C (R36) |
| `packages/core/src/config/plugin/provider.ts:57-95` | \[M\] Overlay de providers: canonical, settings/baseURL, headers, body, env de integração e model.limit. | C (R36) |
| `packages/core/src/config/plugin/reference.ts:22-49` | \[P\] Registra aliases de referência para menções @, distinguindo fonte local (path) de git (repository/branch), com hidden e description. | C (R36) |
| `packages/core/src/config/plugin/skill-file.ts:38-61` | \[X\] Parse de SKILL.md: frontmatter name/description, disable-model-invocation e metadata.opencode/autoinvoke viram flags autoinvoke. | C (R36) |
| `packages/core/src/config/plugin/skill-scan.ts:7-45` | \[X\] Varredura BFS com MAX\_DEPTH = 6, ignora dotfiles e diretórios padrão; aceita SKILL.md ou \*.md na raiz. | C (R36) |
| `packages/core/src/config/plugin/skill.ts:82-151` | \[X\] Resolve fontes de skill (diretórios skill/skills, paths, URLs), vigia arquivos com watcher e deduplica por Skill.ID. | C (R36) |
| `packages/core/src/config/plugin/source.ts:125-194` | \[X\] Gera operações add/remove de plugins: auto-descoberta em {plugin,plugins} + config (-target remove), resolve entrypoints server/gui e mtime para reload. | C (R36) |
| `packages/core/src/config/plugin/tool-output.ts:15-22` | \[T\] Configura max\_lines e max\_bytes de truncamento da saída de tools. | C (R36) |
| `packages/core/src/config/variable.ts:28-84` | \[S\] Substitui {env:VAR} e {file:path} no texto de config; {file:} injeta conteúdo de arquivo (ex.: segredos) e registra referências para watch. | C (R36) |
| `packages/core/src/credential.ts:142-184` | \[S,M\] Refresh OAuth com lock de arquivo credential-refresh:\<id\>, dedupe por fiber pendente, timeout 30s e descarte se a linha mudou. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/database/database.ts:87-102` | \[S\] restrictToOwner cria o arquivo SQLite com modo 0600 e aplica chmod 0600 no banco e nos sidecars -wal/-shm, protegendo credenciais e sessões persistidas; no Windows delega ao ACL do perfil. | C (R23) |
| `packages/core/src/database/migration/20260501142318_next_venus.ts:8-9` | \[M\] persiste agent e model por sessão, permitindo retomar a sessão com o mesmo agente/modelo. | C (R23) |
| `packages/core/src/database/migration/20260510033149_session_usage.ts:8-53` | \[C\] agrega por sessão cost, tokens\_input/output/reasoning e tokens\_cache\_read/write lidos do JSON das mensagens assistant — contabilidade de custo e cache por sessão. | C (R23) |
| `packages/core/src/database/migration/20260602002951_lowly_union_jack.ts:9-21` | \[S\] tabela permission com project\_id, action, resource e índice único — regras de permissão por projeto/ação/recurso. | C (R23) |
| `packages/core/src/database/migration/20260603141458_session_input_inbox.ts:9-21` | \[L\] inbox durável session\_input com prompt, delivery, promoted\_seq e índice de pendentes — fila de entrada de prompts antes da entrega ao modelo. | C (R23) |
| `packages/core/src/database/migration/20260604172448_event_sourced_session_input.ts:21-44` | \[L\] reconstrói session\_input event-sourced com admitted\_seq/promoted\_seq únicos por sessão — admissão ordenada e idempotente de prompts. | C (R23) |
| `packages/core/src/database/migration/20260605003541_add_session_context_snapshot.ts:9-17` | \[P,L\] tabela session\_context\_epoch com baseline, snapshot, baseline\_seq, replacement\_seq e revision — snapshot versionado do contexto da sessão (base para compactação/retomada). | C (R23) |
| `packages/core/src/database/migration/20260611035744_credential.ts:9-21` | \[S\] tabela credential com connector\_id, method\_id, value e flag active com índice único parcial — cofre de credenciais por conector. | C (R23) |
| `packages/core/src/database/migration/20260805200742_import_legacy_credentials.ts:46-103` | \[S\] Migração que importa credenciais de auth.json legado, validando por schema Effect e deduplicando por integration\_id — padrão de migração segura de segredos. | C (R23) |
| `packages/core/src/database/migration/20261007190000_azure_cli_external_credential.ts:9-16` | \[S\] Converte credenciais Azure CLI de OAuth (com tokens) em tipo "external", removendo access/refresh/expires via json\_remove — migração que reduz superfície de segredos. | C (R23) |
| `packages/core/src/database/migration/20261026223005_schedule.ts:8-33` | \[L\] Cria tabela schedule com next\_due\_at, retry\_at, remaining\_runs — agendamento de prompts com retry e limite de execuções. | C (R23) |
| `packages/core/src/database/migration/20261029165540_schedule_checks.ts:8-11` | \[L\] Adiciona colunas check/checks/failures/state a schedule — condições e contadores de falha de execuções agendadas. | C (R23) |
| `packages/core/src/database/migration/20261030054400_job.ts:8-55` | \[L\] Cria tabela job migrando jobs background do kv com status/recovery — jobs em background com recuperação. | C (R23) |
| `packages/core/src/database/migration/20261116043204_automation.ts:43-77` | \[L\] Migra schedules para automations somente se sem check/limites, evitando mudar semântica de gatilhos condicionais. | C (R23) |
| `packages/core/src/database/migration/20261116181958_automation_event_position.ts:8-8` | \[L\] Adiciona event\_position a automation — posição de evento para gatilhos event-driven. | C (R23) |
| `packages/core/src/database/v1-migration.bun.ts:227-498` | \[P,T,L,C\] transformSession projeta histórico V1 para V2: pareia compaction+summary, injeta aviso de tools renomeadas/removidas (legacyToolNotice), limpa resultados antigos e agrega tokens/custo. | C (R23) |
| `packages/core/src/database/v1-migration.bun.ts:541-764` | \[L\] Migração V1→V2 incremental com cursor em kv, batches de 1000 eventos, timeout de 5s por diretório e progresso — retomável e não-bloqueante. | C (R23) |
| `packages/core/src/effect/app-node-platform.ts:10-55` | \[M,S\] Desativa timeout de 5min do fetch do Bun nas rotas de provider e apresenta certificado TLS do cliente apenas em https, com redirect:error para não vazar certificado. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/effect/app-node-platform.ts:36-45` | \[S\] com certificado de cliente, redirect só manual ou error, para o certificado não ir a outro host (linhas aprox.). | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/effect/app-node-platform.ts:7-16` | \[M\] fetch do Bun sem o timeout de 5 min (timeout: false), para valerem os timeouts das rotas do provedor (linhas aprox.). | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/effect/client-tls/client-tls.bun.ts:4-6` | \[M,S\] Sender que passa { tls } por request no fetch do Bun para mTLS. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/effect/client-tls/client-tls.node.ts:7-14` | \[M,S\] Cache de Agents undici por certificado (id = JSON de cert/key/passphrase) para conexões mTLS reutilizadas. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/effect/keyed-mutex.ts:15-38` | \[L\] mutex por chave: mesma chave em fila, chaves diferentes em paralelo; entrada removida quando users chega a zero (linhas aprox.). | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/environment/environments.ts:12-14` | \[S\] lookup estrito para IDs digitados pelo modelo: falha com NotFound sem acordar sandbox preguiçosa (linhas aprox.). | C (R21) |
| `packages/core/src/environment/exec-defaults.ts:17-21,104-118` | \[T,S\] Implementação de Files via scripts sh com protocolo de exit codes 44/45/46 (not-found/wrong-kind/failed) e limites de 64MiB/64KiB — classificação de erro sem parsing de texto. | C (R21) |
| `packages/core/src/environment/files.ts:25-30` | \[T\] leitura de arquivo inteiro limitada a 64 MiB no default do processo; acima disso falha e o chamador deve usar range (linhas aprox.). | C (R21) |
| `packages/core/src/environment/files.ts:31-52` | \[T,S\] Interface Files com erros tipados NotFound/WrongKind/Failed e read por ranges — contrato de I/O usado pelas tools. | C (R21) |
| `packages/core/src/environment/path.ts:45-68` | \[S\] parse/typed recusam env:relativo para prefixos conhecidos (NotAbsolute) — evita misroute silencioso de paths digitados por usuário/modelo. | C (R21) |
| `packages/core/src/environment/path.ts:49-59` | \[T,S\] typed recusa local:relativo, wrk\_...:relativo e nomes de máquina pareada sem barra, para o texto não cair em silêncio em outro ambiente (linhas aprox.). | C (R21) |
| `packages/core/src/file-access.ts:111-121` | \[S\] Expansão de ~ e normalização Windows centralizada antes da resolução lexical de paths. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/file-access.ts:298-342` | \[S\] Aprovação em lote de diretórios externos antes de leitura; assert de permissão read/edit com recurso e regra "always" por máquina. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/file-mutation.ts:111-132` | \[T\] withLock serializa mutações por arquivo via KeyedMutex ordenado, transações read/prepare/write. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/file-mutation.ts:69-73` | \[S\] readEditableText recusa reescrever arquivos não-UTF-8 para não corromper bytes com U+FFFD. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/file-write.ts:91-99` | \[S\] Aprovação de edição recebe preview FileDiff (antes/depois) antes de gravar. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/filesystem.ts:165-170` | \[S\] confine rejeita paths fora da location e com NUL antes de qualquer acesso. | C (R27) |
| `packages/core/src/filesystem.ts:200-230` | \[T\] Leitura remota em chunks de 4 MiB com probe de 0 bytes, evitando transferir arquivo inteiro. | C (R27) |
| `packages/core/src/filesystem.ts:67-69` | \[T\] Limites default de busca: DEFAULT\_SEARCH\_LIMIT=100, DEFAULT\_SEARCH\_TIMEOUT\_MS=30\_000. | C (R27) |
| `packages/core/src/filesystem/protected.ts:10-29` | \[S\] Lista fixa de diretórios sensíveis do home (Documents, Downloads etc.) excluídos de scans. | C (R27) |
| `packages/core/src/filesystem/search.ts:124-138` | \[T\] Picker fff criado sob demanda com aiMode:true, disableMmapCache e disableContentIndexing. | C (R27) |
| `packages/core/src/filesystem/search.ts:228-240` | \[T\] Backend de busca escolhido por contexto: fff só em ambiente local+VCS+não-home; senão ripgrep. | C (R27) |
| `packages/core/src/filesystem/search.ts:71-77` | \[T\] Scan ripgrep com hidden:true, limite MAX\_SAFE\_INTEGER em repo VCS ou 100k, e exclusão de dirs protegidos no home. | C (R27) |
| `packages/core/src/flag/resolve.ts:33-65` | \[S\] Precedência de flags OPENCODE\_FLAGS \> experimental.\<key\> \> all\_flags \> default por canal; opt-in-only nunca liga por wildcard. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/form.ts:152-162` | \[L\] ask bloqueia o agente até reply/cancel do usuário via Deferred; interrupção cancela o form. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/form.ts:8` | \[L\] Forms liquidados retidos por só 10 minutos (RETENTION), pendentes por tempo infinito. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/formatter.ts:57-98` | \[T\] Após cada escrita, roda o formatter do projeto por extensão; falha do formatter só é logada, não reverte. | C (R11): formatter pós-escrita; no Nycode, hook PostToolUse |
| `packages/core/src/generate.ts:175-187` | \[L,M\] text: resolve modelo, injeta header x-opencode-session, ModelRetry.retryOneShot e erro do provider vira ProviderRequestError tipado. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/generate.ts:330-340` | \[C\] video.start (pago, não idempotente) nunca é retentado; status/result/cancel sim. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/generate.ts:384-391` | \[M\] Falhas do provider classificadas em authentication\|rate\_limit\|content\_filter\|invalid\_request\|overloaded\|provider pelo reason e status HTTP. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/git.ts:557-612` | \[S\] updateIndex pula arquivos untracked acima de maximumUntrackedFileBytes, mantendo-os fora do snapshot/diff. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/git.ts:985-1078` | \[S,T\] diff entre árvores de snapshot roda git diff em grupos por orçamento de argumentos e com maxOutputBytes limitado por VcsPatch.MAX\_TOTAL\_PATCH\_BYTES, truncando o patch que vai ao modelo. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/github-copilot/models.ts:253-289` | \[M\] variants de reasoning effort/thinking budget derivadas das capabilities remotas (reasoning\_effort, adaptive\_thinking, max\_thinking\_budget). | C (R35) |
| `packages/core/src/github-copilot/models.ts:77-149` | \[M,C\] catálogo remoto /models do Copilot vira Model.Info com limites de contexto, preços por token (incl. cache read) e modelo auto com os menores limites do pool. | C (R35) |
| `packages/core/src/image.ts:35-95` | \[P\] limites configuráveis de imagem (autoResize, 2000x2000, 5 MiB base64) aplicados antes de enviar ao modelo. | C (R37) |
| `packages/core/src/image/notice.ts:1-8` | \[P\] notice de conclusão de job de imagem em background injetado na sessão como \<background-result kind="image"\>. | C (R37) |
| `packages/core/src/image/photon-normalize.ts:29-148` | \[P\] normalização de imagem antes do modelo: passthrough de PNG pequeno, detecção de transparência por amostragem, reescalonamento Lanczos3 e reencode JPEG em qualidades decrescentes até caber no limite. | C (R37) |
| `packages/core/src/instance.ts:129-167` | \[P,X\] opção discovery: false boota instância "vanilla" sem scan de config, AGENTS.md ou plugins — controla o que entra no contexto do agente. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/instruction-discovery.ts:138-165` | \[P\] updates de instruções renderizam diff unificado (context 3) ou o menor entre diff e texto completo, em vez de reenviar conteúdo inteiro. | B (achado 23) |
| `packages/core/src/instructions/agent.ts:32-49` | \[P,X\] instruções de agente entram e saem do contexto com textos selected/unselected/changed que nomeiam o agente, para o modelo obedecer e largar as regras certas. | B (achado 23); C (R16, R40) |
| `packages/core/src/instructions/builtins.ts:30-103` | \[P\] instruções builtin injetam data atual e bloco \<env\> com diretório, workspace, flag de git, plataforma e diretório temporário preferido. | B (achado 23); C (R16, R40) |
| `packages/core/src/instructions/index.ts:34-203` | \[P\] framework de fontes de instrução com codec JSON, hash sha256, delta por chave e render incremental — só o que mudou vai ao modelo. | B (achado 23); C (R16, R40) |
| `packages/core/src/integration.ts:510-564` | \[S\] Tentativas OAuth/comando expiram, viram terminais e são removidas por varredura, evitando credenciais pendentes indefinidamente. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/integration.ts:760-777` | \[S\] Ao remover credencial OAuth, tenta revogação remota; falha é registrada e a remoção local continua. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/job.ts:245-363` | \[L,X\] Registro durável de jobs em SQLite permite persistir trabalho em background e concluir notificações após reinício. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/job.ts:672-738` | \[X\] Relatórios de subagentes são preparados uma vez por geração e gravados na mesma transação do evento, evitando notificação duplicada ou perdida. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/job/list.ts:107-160` | \[L,X\] lista jobs em segundo plano (shell, subagente, codemode, imagem, vídeo) juntando linhas do banco e jobs vivos; só a mesma geração vale, e job consumido ou em liquidação fica de fora (linhas aprox.). | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/job/recovery.ts:5-49` | \[L,X\] Schema tipado descreve recuperação de shell, imagem, vídeo, codemode e subagente com itens pendentes. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/machine/driver.ts:177-228` | \[L\] Reconexão reconcilia processos pelo hello: attach retoma saída no offset entregue e falhas viram NotSent, Unknown ou ProcessLost. | C (R21) |
| `packages/core/src/machine/driver.ts:288-380` | \[T,S\] Spawn remoto aceita só argv/cwd/env explícitos; recusa shell, fds extras e cwd ausente, com ambiente base do worker. | C (R21) |
| `packages/core/src/machine/driver.ts:382-425` | \[T\] stdin remoto é fragmentado em chunks de 64 KiB e o processo só para quando a entrega foi perdida, pois entrada não confirmada não pode ser repetida. | C (R21) |
| `packages/core/src/machine/frames.ts:111-133` | \[S\] Cada direção rekeya o transporte Noise a cada interval mensagens, sem marcador no fio. | C (R21) |
| `packages/core/src/machine/frames.ts:17-67` | \[S\] Frames Noise têm tag FINAL/MORE, peça fixa de 65.518 bytes e MAX\_MESSAGE de 160 MiB; frame inválido ou mensagem longa encerra o link. | C (R21) |
| `packages/core/src/machine/identity.ts:159-172` | \[S\] Fallback KV exige string base64url de 32 bytes com round-trip exato, evitando seed truncado ou com lixo. | C (R21) |
| `packages/core/src/machine/identity.ts:87-135` | \[S\] Chave home Ed25519 é criada com wx/0600, nunca substituída e rejeitada se legível por outros; seed exige 32 bytes. | C (R21) |
| `packages/core/src/machine/instructions.ts:9-55` | \[P\] Instruções ao modelo listam máquinas disponíveis e regras de path; updates marcam adicionadas/removidas e proíbem usar máquinas removidas. | C (R21) |
| `packages/core/src/machine/iroh.ts:113-156` | \[S\] Carrier usa framing length-prefix de 2 bytes com buffer limitado ao que está sendo lido; stall derruba a conexão ao enviar. | C (R21) |
| `packages/core/src/machine/iroh.ts:16-25` | \[S\] Transporte limita leitura a chunks de 64 KiB, handshakes a 32, deadline a 10 s e stall de envio a 60 s. | C (R21) |
| `packages/core/src/machine/iroh.ts:42-106` | \[S\] Endpoint Iroh consulta admit antes de aceitar, recusa excedente de handshakes e fecha conexões com código 1008. | C (R21) |
| `packages/core/src/machine/join.ts:12-25` | \[S\] Join string tem prefixo, teto de 4.096 bytes e schema com chaves de 32 bytes e expiração inteira. | C (R21) |
| `packages/core/src/machine/join.ts:41-53` | \[S\] Decode exige base64url canônico por round-trip exato e filtra entradas reach desconhecidas. | C (R21) |
| `packages/core/src/machine/link.ts:17-57` | \[S\] Handshake Noise XX com prova de identidade Ed25519 por assinatura, join secret de uso único indistinguível de reconexão (NO\_SECRET de mesmo tamanho), deadline de 10s e rekey a cada 2^20 mensagens. | C (R21) |
| `packages/core/src/machine/machines.ts:308-352` | \[S\] Convite de máquina: segredo de 32 bytes com TTL de 5 min, armazenado só como hash SHA-256, gasto na tentativa (não no sucesso), e checagem de chave duplicada entre máquinas. | C (R21) |
| `packages/core/src/machine/noise.ts:86-256` | \[S\] Implementação Noise\_XX\_25519\_AESGCM\_SHA256: validação de chaves de 32 bytes, mensagens limitadas a 65535 bytes, falha encerra o CipherState, DH rejeita ponto de baixa ordem via checagem de saída zero em tempo constante, Rekey com nonce máximo. | C (R21) |
| `packages/core/src/machine/worker-client.ts:13-18` | \[S\] Limites de transporte do worker: frame máximo 65535 bytes, rejeição de frames não-binários ou oversized, e teto de 8 MiB de bytes WebSocket enfileirados não lidos (fecha com código 4008). | C (R21) |
| `packages/core/src/managed-policy.ts:29-39` | \[S\] Motor de políticas: findLast sobre statements (último match vence, earliest-loaded primeiro), wildcard no recurso e default allow; recurso integration#account separa uso por conexão. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/mcp/client.ts:1098-1194` | \[T,X\] Espelhamento SEP-2243 x-mcp-header: valida anotações no schema (só em properties alcançáveis, tipos string/integer/boolean, sem duplicatas), gera headers Mcp-Param-\* com fallback base64 para valores não-ASCII, e matcher fail-closed para validar args/data de eventos. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/client.ts:405-417` | \[L\] Retry limitado a 2 tentativas (backoff exponencial base 250ms) só para falhas transitórias (408/429/5xx≠501, TypeError com code de rede), com deadline. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/client.ts:519-541` | \[L,X\] Detecção de sessão MCP expirada: HTTP 404 ou 400 "Server not initialized" em transporte com sessionId vira SessionExpiredError e dispara reconexão, reportado uma única vez. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/client.ts:57-62` | \[L,X\] Timeouts por fase do MCP: startup 30s, catálogo 30s, execução 12h (10min em conexões attached), terminate 1s, probe 5s. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/client.ts:573-577` | \[X,M\] Code Mode: adiciona ?codemode=false à URL de servidores remotos (salvo config codemode:false ou hosts em rejectsUnknownQuery: googleapis, zohomcp, localhost/127.x) para expor tools crus; retenta na URL original se 400/404. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/client.ts:843-899` | \[T,X\] Sanitização da lista de tools MCP: bypass do cache de resposta do SDK, validação campo a campo (name não-vazio, inputSchema objeto com type "object"), descarta tools malformadas com log, normaliza properties/required. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/client.ts:931-970` | \[T,X\] callTool passa toolDefinition com a definição listada e outputSchema: undefined (não valida saída do servidor), onprogress no-op para manter proxies abertos, \_meta com sessionID, e retry único após HEADER\_MISMATCH com lista fresca. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/connection.ts:155-165` | \[L,X\] recovering: request que falha com MCP.SessionExpiredError reconecta e reexecuta uma vez; callbacks fora do lock são descartados se o client não for mais o vivo (whenLive). | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/connection.ts:203-217` | \[X,L\] Conexão compartilhada não declara roots e só conecta no protocolo moderno; handshakes de endpoints remotos iguais serializam via endpointLoads (KeyedMutex por URL) para evitar burst de startup. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/event-stream.ts:3-7` | \[L\] Schedule de reabertura de streams MCP: exponencial de 1s com teto de 30s e jitter, para não reabrir em rebanho. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/index.ts:1075-1085` | \[T\] tools de cliente anexado sombreiam tools de servidor configurado com mesmo server\0name; lista final ordenada por servidor/nome para identidade estável do registry. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/index.ts:1124-1133` | \[P\] omite instructions do servidor quando ele lista skills não-dinâmicas ("a server that offers skills says what it needs to in them"), evitando duplicar orientação no prompt. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/index.ts:134-138` | \[L\] STARTUP\_GRACE\_MS = 2\_000 limita quanto tempo uma chamada de modelo espera servidor MCP ainda conectando; FALLBACK\_LIST\_TIMEOUT = "5 seconds" limita re-listagem de tools de conexão anexada. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/index.ts:352-364` | \[L\] cursor de eventos MCP limitado a MAX\_CURSOR = 4096 bytes e deduplicação por SEEN\_EVENTS = 100 IDs, impedindo cursor arbitrariamente grande ou reenvio de eventos. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/instructions.ts:19-45` | \[P\] renderiza instruções de servidores MCP num bloco \<mcp\_instructions\> do system prompt, com avisos incrementais de adição/remoção/alteração em vez de reenviar tudo. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/instructions.ts:82-102` | \[P\] filtra instruções por visibilidade real: só inclui servidores com ao menos uma tool alcançável no snapshot da sessão (direta ou via code mode), e marca codemode:false quando a sessão não usa code mode. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/oauth.ts:288-353` | \[S\] refresh de token OAuth só ocorre se a linha de credencial ainda contém o token apresentado (evita corrida entre conexões); refresh preventivo 30s antes do vencimento (REFRESH\_AHEAD). | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/oauth.ts:540-548` | \[S\] seleção de registro de cliente OAuth entre static client\_id, CIMD (client\_id\_metadata\_document\_supported) e DCR conforme capacidades anunciadas pelo authorization server. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/pool.ts:50-90` | \[X\] chave de compartilhamento de conexão MCP serializa config com segredos reduzidos a fingerprint (headers, environment, client\_secret), permitindo pool entre Locations sem vazar credencial. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mcp/stdio.ts:15-19` | \[X\] limites de transporte stdio: OUTGOING\_CAPACITY = 64 mensagens, MAX\_FRAME\_BYTES = 16 MiB por frame, STDERR\_TAIL = 1\_000 chars retidos para diagnóstico. | C (R10); sessão expirada, retry e instruções: paridade (leitura.md, camada 5) |
| `packages/core/src/mime.ts:3-55` | \[P\] detecção de MIME por magic bytes (PNG/JPEG/GIF/BMP/PDF/WebP/AVIF/HEIC/MP4) e heurística isText (sem NUL, UTF-8 fatal, ≤30% controles) decide o que vira anexo textual vs binário. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/modal/models.ts:84-150` | \[M,C\] deriva catálogo de modelos Modal do endpoint /models: preço por token, limites de contexto/output, variantes de reasoning effort, com fallback para template existente. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/model-resolver.ts:166-194` | \[M\] withVariant mescla settings/headers/body da variante mas remove a chave cache, impedindo que variante altere o prompt cache. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/model-resolver.ts:393-418` | \[M\] prepareProviderURL/unresolvedProviderVariables substituem ${VAR} no baseURL por settings.region ou process.env e falham listando variáveis não resolvidas. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/model-resolver.ts:420-441` | \[M\] nativeCredentialSettings/tokenSettings escolhem apiKey/authToken/accessToken por pacote; Bedrock força auth:"sigv4" e Azure usa token "azure-cli". | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/model-resolver.ts:503-528` | \[M\] load retorna Resolved com capabilities/cost/limit/compaction/cache/transport/chunkTimeout; providers enabled sem credencial recebem Auth.none quando o pacote usa API key. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/model-retry.ts:11-36` | \[L\] Retry com retry-after limitado a 15 min, exponencial 2s→10s por gap, máx. 10 retries com jitter (~84s total). | C (R02) |
| `packages/core/src/model-retry.ts:38-61` | \[L\] Falhas de rede inalcançável (ENOTFOUND/EAI\_AGAIN/ENETUNREACH/EHOSTUNREACH/ENETDOWN) têm orçamento próprio: até 1h, gap máx. 30s, sem consumir a cota geral. | C (R02) |
| `packages/core/src/model-retry.ts:63-134` | \[L\] Timeouts limitados a 3 retries; retryOneShot só retenta quando o provedor claramente não executou (RateLimit, 503/529, delivery:"not-sent", códigos ECONNREFUSED/ENOTFOUND/EAI\_AGAIN, header x-should-retry), máx. 3. | C (R02) |
| `packages/core/src/model.ts:100-101,231-235,316-350` | \[M,C\] OPENCODE\_DISABLE\_FREE\_MODELS remove modelos zero-custo dos providers opencode; preferFree ordena modelos gratuitos preferidos (big-pickle, deepseek-v4.1-flash-free, muse-spark) quando todos são free; small() escolhe famílias baratas (gpt-luna, gemini-flash-lite, gemini-flash, claude-haiku). | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/models-dev.ts:242-320` | \[M,C\] Catálogo models.dev: por modelo escolhe API/rota com pacote carregável; service tiers e modes viram modelos "speed" separados com custo e request próprios. | C (R35) |
| `packages/core/src/models-dev.ts:436-575` | \[C\] Normalização de custo: só preços por token, overrides por tier de contexto, multiplicadores de service tier por data, preços de cache read/write (primeiro TTL). | C (R35) |
| `packages/core/src/models-dev.ts:717-886` | \[C\] Fetch do catálogo com ETag/304, TTL de 5 min, digest sha256 para pular republicação de corpo idêntico, snapshot embutido como fallback e cache em KV. | C (R35) |
| `packages/core/src/models-dev/v1.ts:96-203` | \[M\] Detecta catálogo v1 (campo npm) e converte para v2: mapeia reasoning\_options (effort/toggle/budget\_tokens), interleaved→reasoning\_field e shape responses vs chat-completions. | C (R35) |
| `packages/core/src/oauth/redirect.ts:29-40` | \[S\] pasted valida que a URL de redirect colada carrega o state do sign-in antes de extrair code/error — anti mix-up de OAuth. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/permission.ts:104-117` | \[S\] site restringe "allow always" de URLs web à origem (+/\*), recusando URLs com \*/?/credenciais; isActionDenied detecta ação totalmente negada. | A (achados 04, 05) |
| `packages/core/src/permission.ts:190-240` | \[S\] Pipeline evaluateInput: regras deny do agente → sessão → aprovações salvas (fallback) → hook de plugin permission.evaluate → ruleset Unattended auto-allow/deny para trabalho sem humano. | A (achados 04, 05) |
| `packages/core/src/permission.ts:259-397` | \[S\] Fluxo ask/assert/reply: pending map com Deferred; reject com feedback falha todo o batch da mesma messageID; reply "always" persiste regras e re-avalia pendentes. | A (achados 04, 05) |
| `packages/core/src/permission/policy.ts:115-174` | \[S\] reachableEffects/isActionDenied/hasDeny: sobre-aproximação sonora dos efeitos possíveis por ação, para checks sem recurso concreto. | A (achados 04, 05); ocultar tools negadas: achado 12 |
| `packages/core/src/permission/policy.ts:27-72` | \[S\] Álgebra de Policy: override (last-match-wins por camadas), restrict (deny monotônico acima de tudo), fallback (só resolve ask, nunca sobrepõe deny/allow). | A (achados 04, 05); ocultar tools negadas: achado 12 |
| `packages/core/src/permission/saved.ts:59-127` | \[S\] Persistência de "allow always" por projeto/ação/recurso com índice único e mapeamento de violação única para ConflictError. | A (achados 04, 05); ocultar tools negadas: achado 12 |
| `packages/core/src/persistent-pty/binary.bun.ts:15-85` | \[S\] Instala binário PTY embutido só após conferir sha256; diretórios 0700, rejeita symlink e dono diferente do uid atual. | C (R36) |
| `packages/core/src/persistent-pty/index.ts:332-358` | \[T\] read limita a tela do PTY a lines (1–65535); omitido, o daemon escolhe a altura viva — formato de saída de terminal limitado para o modelo. | C (R36) |
| `packages/core/src/plugin.ts:103-198` | \[X\] Ativação de plugins por diff de prefixo: só o sufixo alterado recarrega, falha de revisão nova tenta restaurar a ativação anterior e isola falhas por slot. | C (R11): infraestrutura de plugins |
| `packages/core/src/plugin/agent.ts:19-50` | \[P\] Agentes ocultos dedicados (title, summary, compaction) com prompts próprios e permissões deny-all — chamadas baratas de modelo auxiliar. | C (R04): agentes embutidos |
| `packages/core/src/plugin/agent.ts:74-94` | \[P,X,S\] Subagente Explore com permissões deny-all e allows explícitos (shell/grep/glob/read/webfetch/websearch), .env\* pede aprovação; general nega question e subagent. | C (R04): agentes embutidos |
| `packages/core/src/plugin/command.ts:28-90` | \[P,X\] Comandos slash injetam templates de prompt com ${path} e $ARGUMENTS; prompts MCP viram comandos server:nome com parsing de argumentos. | A (achado 19) para prompts MCP; C (R27) para os comandos |
| `packages/core/src/plugin/fork-notice.ts:7-28` | \[P,X\] Hook fork injeta mensagem sintética \<fork-notice\> explicando estado compartilhado com a conversa original (subagentes, shells, branches). | B (achado 18) |
| `packages/core/src/plugin/goal.ts:15-19,138-207` | \[L\] Loop de objetivo no hook idle: juiz dá vereditos done/continue/blocked/paused/wait; limites MAX\_ROUNDS=50, MAX\_STALLS=3, WAIT\_LIMIT=30min; stall = mesma razão ou nenhum tool call desde o último kickoff. | B (achados 07, 08) |
| `packages/core/src/plugin/goal.ts:171-181` | \[L\] Overflow de contexto do revisor dispara session.compact uma vez por rodada e re-tenta; segundo overflow pausa o goal. | B (achados 07, 08) |
| `packages/core/src/plugin/goal.ts:222-239` | \[P,C\] Hook context reinsere lembrete do objetivo logo após a 1ª mensagem (não no fim) para não mover o breakpoint de cache do prompt. | B (achados 07, 08) |
| `packages/core/src/plugin/goal/continuation.txt:1-13` | \[P\] Continuação injeta objetivo não-confiável + feedback do juiz e exige próximo passo concreto com evidência. | B (achados 07, 08) |
| `packages/core/src/plugin/goal/judge.txt:1-20` | \[P\] Prompt de revisor: "stop acting as the assistant", trata conversa como dados, resposta JSON de uma linha com vereditos. | B (achados 07, 08) |
| `packages/core/src/plugin/goal/kickoff.txt:1-13` | \[P\] Kickoff embrulha objetivo em \<untrusted\_objective\> com escape HTML e instrui a mostrar evidência. | B (achados 07, 08) |
| `packages/core/src/plugin/goal/reminder.txt:1-9` | \[P\] Lembrete \<system-update\> curto re-injetado no contexto pós-compactação. | B (achados 07, 08) |
| `packages/core/src/plugin/home-memory.ts:22-52,85-135` | \[P,T\] Memória de longo prazo na home: descrição injetada como referência; manutenção diária roda sessão arquivada com transcripts truncados (mensagem 4000, sessão 40000, total 200000 chars). | C (R30) |
| `packages/core/src/plugin/hooks.ts:23-30,88-95` | \[X,S\] Registro de hooks por domínio (aisdk/session/permission/shell/tool); só tool.execute.before pode falhar e rejeita a chamada antes de rodar; hooks filtráveis por providerID. | C (R11) |
| `packages/core/src/plugin/host.ts:132-645` | \[X\] Plugin.Context expõe dezenas de serviços (agent, model, provider, session, tool, mcp, permission, skill, storage, hooks) com transform/reload, base de todo o sistema de plugins. | C (R11): infraestrutura de plugins |
| `packages/core/src/plugin/identity.ts:10-16` | \[P\] bloco # Your Model com nome, provedor e ID do modelo, no system prompt (linhas aprox.). | B (achado 20) |
| `packages/core/src/plugin/identity.ts:10-29` | \[P\] Injeta SystemPart "# Your Model" (nome, providerID, modelID) no início do system via hooks context/compaction/generate. | B (achado 20) |
| `packages/core/src/plugin/identity.ts:19-29` | \[P,L\] o bloco é reinserido nos hooks context, compaction e generate; erro é engolido sem falhar o turno (linhas aprox.). | B (achado 20) |
| `packages/core/src/plugin/mcp-codemode-defaults.ts:18-40` | \[X\] Defaults por servidor MCP: desliga codemode aninhado (executor.sh, PostHog) e injeta header x-posthog-mcp-mode=tools. | B (achado 15) |
| `packages/core/src/plugin/mcp-skill.ts:14-128` | \[X,S\] Skills de servidores MCP carregadas sob demanda: nada é lido até uso; arquivos verificados por digest/tamanho e cacheados por digest; resolve \<server\>:\<uri\> sem listagem. | C (R31) |
| `packages/core/src/plugin/models-dev.ts:96-118` | \[M\] Filtra catálogo models.dev: remove providers deprecados, modelos deprecated/não-chat sem texto e IDs Bedrock que exigem inference profile. | C (R35) |
| `packages/core/src/plugin/module.ts:45-58` | \[X,S\] Antes de carregar plugin, checa ManagedPolicy "plugin.use" e retorna blocked se negado; watch recursivo do ancestral existente mais próximo. | C (R11): infraestrutura de plugins |
| `packages/core/src/plugin/optimize.ts:17-96` | \[P\] Troca o system prompt inteiro conforme família do modelo (gpt-6.2/astra/gpt, claude append, kimi, trinity, muse com {{MODEL\_NAME}}), renderizado com a lista de tools. | B (achado 16) |
| `packages/core/src/plugin/plan.ts:13-48` | \[P,S\] Agente Plan: instruções selected/unselected, permissões deny em edit exceto diretório de plano, e reescreve Permission.BlockedError de edit/write/patch em ToolFailure orientando o modelo. | C (R15) |
| `packages/core/src/plugin/provider/amazon-bedrock.ts:25-119` | \[M\] Auto-descobre credenciais AWS: lê ~/.aws config/credentials para listar perfis, detecta cadeia de env (AWS\_PROFILE, keys, web identity) e ativa provider. | C (R35) |
| `packages/core/src/plugin/provider/azure.ts:284-472` | \[M,S\] Descobre deployments Azure em background com SharedCache; hooks http.request e ws.handshake injetam bearer token Entra e removem api-key; model.transform restringe o catálogo aos deployments ativos. | C (R35) |
| `packages/core/src/plugin/provider/chatgpt.ts:279-347` | \[M,C,P\] Hook retry desativa retry em códigos de limite de token sharing; headers session-id/thread-id/x-client-request-id para afinidade de prompt cache; encoding zstd; compaction summary; fallbackModels quando catálogo ausente. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/aisdk.ts:15-35` | \[M,X\] Hook aisdk "sdk" substitui sdk.languageModel por ClaudeAgentLanguageModel, propagando connection env e configDirs. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/claude/accounts.ts:25-67` | \[M,L\] Rotaciona contas Claude (CLAUDE\_CONFIG\_DIR) apenas em erro "limited", herdando conta do parent para preservar prompt cache; watch() segura mensagens até confirmar sucesso, evitando saída duplicada. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/claude/fork.ts:11-33` | \[S\] forkSession upToMessageId seguido de verificação byte-a-byte do prefixo copiado; apaga fork se divergir. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/claude/io.ts:39-50` | \[S\] fork/remove por configDir via worker thread com CLAUDE\_CONFIG\_DIR isolado; indisponibilidade do worker retorna undefined e a sessão nova rejoga o histórico. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/claude/probe.ts:80-108` | \[M,C\] discoverContext itera modelos chamando setModel+getContextUsage(summary) para obter rawMaxTokens (janela real) com timeout 30s e fallback conservador. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/claude/query-options.ts:13-35` | \[X,M\] ISOLATION\_ENV desliga features duplicadas do Claude Code via env (CLAUDE\_CODE\_DISABLE\_CLAUDE\_MDS, DISABLE\_AUTO\_COMPACT, disableAllHooks, CLAUDE\_CODE\_POLISHED\_DEWDROP=drop, MAX\_MCP\_OUTPUT\_TOKENS=200000, CLAUDE\_CODE\_ENTRYPOINT=opencode) para o harness controlar prompt/tools. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/claude/query-options.ts:85-104` | \[X,T\] base() força settingSources vazio, skills/tools vazios, permissionMode dontAsk, allowedTools só mcp\_\_opencode\_\_\*, verbatimPrompts, thinking summarized. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/claude/session.ts:97-132` | \[L\] begin/readStep gerenciam turno: uma mensagem por vez, detecta tool\_use de tools oferecidas, espera drain após interrupt antes do próximo turno. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/claude/sessions.ts:25-26,110-117,365-384,438-457` | \[L,S\] registry reusa processo Claude Code entre steps, IDLE\_MS=5min/HANDOVER\_MS=10s, fork de transcript em compactação/branch (io.fork com messageID), e continua turno "parked" entregando resultados de tools pendentes. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/claude/websearch.ts:12-16,43-51` | \[M,T\] web search relay usa modelo mais barato (haiku), thinking disabled, tools só \["WebSearch"\], cwd tmpdir, maxTurns 2, timeout 1min; resumo da busca vai no primeiro resultado. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/instructions.ts:17-18,39-54` | \[P\] Filtra parts system: remove keys core/date e core/environment (Claude já escreve) e junta o resto em instruções. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/language-model/claude-agent-error.ts:16-48` | \[M,L\] Classifica erros do result: rate\_limit\_event + api\_error\_status\>=400, marca limited e reseta resetsAt para decidir retry/UX. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/language-model/claude-agent-language-model.ts:51-61` | \[C,P\] Branches (generate/compaction) oferecem as mesmas tools e system prompt do chat para reusar prompt cache; títulos usam prompt utilitário próprio. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/language-model/convert-to-claude-message.ts:8-37` | \[P,T\] Serializa histórico como tags \<role\>/\<tool-call\>/\<tool-result\> com JSON, mantendo anexos como blocos reais — esquema de catch-up para chamadas laterais. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/language-model/system-prompt.ts:9-27` | \[P\] systemPrompt preset claude\_code com snapshot:false + append de runtime\_info; utility() extrai só partes system ou fallback de uma linha. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/language-model/usage.ts:31-56` | \[C\] Agrega usage por messageID com cache\_read/cache\_creation; snapshot usa só a última chamada para ocupação de contexto. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/provider.ts:114-149` | \[M,C\] fromClaude() reconcilia IDs de modelo salvos com a lista do Claude Code por resolvedModel, marca ocultos como deprecated e preserva contextWindow. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/provider.ts:151-177` | \[M,C\] priceSource() zera custo em assinatura/baseURL custom; toModel() mapeia limit.context, família claude-haiku para modelo barato de título, variantes de effort e status hidden. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/session.ts:34-51` | \[P,L\] Hook context apaga options.maxTokens (Claude escolhe o orçamento de saída) e marca toolError/toolAborted em metadata antes do bridge. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/session.ts:52-60` | \[L\] Hook de retry desabilita retry do opencode porque o Claude Code já retenta falhas de API. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/sync/catch-up.ts:7-20` | \[P,L\] Envolve mensagens perdidas em \<conversation-checkpoint\> ... \</conversation-checkpoint\> antes do novo input do usuário. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/sync/checkpoints.ts:7-41` | \[S,L\] build() monta histórico de checkpoints hash→claudeMessageID reaproveitando hashes iguais e mapeando tool results às mensagens nativas. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/sync/decide.ts:7-31,35-58` | \[L,S\] decide() compara hashes de grupos do prompt com checkpoints salvos → fresh/changed/continue/catch-up; boundary() exige checkpoint fora de tool-call pendente para fork seguro. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/sync/fingerprint.ts:30-71,84-117` | \[S,L\] Hash canônico de partes "visíveis" do prompt (ignora reasoning/providerOptions) agrupando mensagens consecutivas do mesmo role. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/tools/hooks.ts:6-23` | \[T,X\] Hooks Pre/PostToolUse correlacionam tool\_use\_id e permitem substituir output MCP via updatedMCPToolOutput. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/tools/names.ts:8-13,20-30` | \[T\] short() hasheia nomes \>limite para caber em mcp\_\_opencode\_\_\*; description() corta em 2048 chars movendo "Available subagents:" para o início. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/tools/pending.ts:39-70` | \[T,L\] pending.call espera Promise por ID do hook; clear() só resolve "Cancelled by user" após interrupt-drain. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/tools/result.ts:19-76,78-110` | \[T,S\] Converte output AI SDK para CallToolResult; anexos viram replacement blocks via PostToolUse; collect() detecta toolAborted para decidir continuação. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/tools/server.ts:21-24` | \[T,X\] Tools expostas via MCP SDK com annotations readOnlyHint:false (serializa) e \_meta alwaysLoad + maxResultSizeChars 500000. | C (R35) |
| `packages/core/src/plugin/provider/claude-agent/websearch.ts:44-50` | \[X,M\] busca Claude segue a pasta de conta do último chat quando um limite de plano troca a conta (linhas aprox.). | C (R35) |
| `packages/core/src/plugin/provider/databricks.ts:21-29` | \[C,M\] Marca modelos Claude do Databricks com compatibility.cacheFormat="anthropic" porque o gateway só cacheia via breakpoints cache\_control explícitos. | C (R35) |
| `packages/core/src/plugin/provider/digitalocean.ts:123-159` | \[M,C\] ProviderRefresh+SharedCache descobre model routers por conexão; token expirado (sem refresh) reutiliza routers já carregados em vez de falhar. | C (R35) |
| `packages/core/src/plugin/provider/digitalocean.ts:164-176` | \[M\] Cada router vira modelo com family própria e limites fixos context 128000/output 8192. | C (R35) |
| `packages/core/src/plugin/provider/github-copilot.ts:325-398` | \[M,X\] roteador "auto" por sessão: chama POST /auto com o texto da última mensagem do usuário, guarda session\_token até expires\_at-5min e re-roteia após compaction; fallback para modelo is\_chat\_fallback ou com auto\_discount. | C (R35) |
| `packages/core/src/plugin/provider/github-copilot.ts:506-568` | \[C,M\] título de sessão via modelo utility gratuito (gpt-4o-mini, /chat/completions, header Openai-Intent: conversation-edits) em vez do modelo principal; timeout 20s, falha cai no caminho normal. | C (R35) |
| `packages/core/src/plugin/provider/github-copilot.ts:570-646` | \[M\] headers de telemetria X-Interaction-Type/X-Interaction-Id/x-initiator derivados do corpo da requisição (agent vs user, presença de imagem). | C (R35) |
| `packages/core/src/plugin/provider/gitlab.ts:448-470` | \[X\] singleFlight de refresh OAuth: serializa refreshes concorrentes do mesmo refresh\_token e retém o sucesso por 60s, pois o GitLab rotaciona o token. | C (R35) |
| `packages/core/src/plugin/provider/gitlab.ts:92-127` | \[M\] descoberta de modelos workflow com timeout de 10s e verificação de troca de conexão antes de aplicar o resultado. | C (R35) |
| `packages/core/src/plugin/provider/google-vertex.ts:61-102` | \[M\] enumera projetos e locations lendo arquivos de config do gcloud localmente (sem rede) para preencher o formulário ADC; activation auto→enabled quando há projeto. | C (R35) |
| `packages/core/src/plugin/provider/lmstudio.ts:31-49` | \[M\] mapeia capabilities (trained\_for\_tool\_use, vision) e context\_length mínimo entre instâncias carregadas para o catálogo de modelos. | C (R35) |
| `packages/core/src/plugin/provider/local.ts:99-177` | \[X\] factory de providers locais: descoberta periódica (30s) com cache por intervalo, semáforo por endpoint, FiberSet em background e inventário mantido durante falhas transitórias. | C (R35) |
| `packages/core/src/plugin/provider/modal.ts:35-50` | \[C\] cache de modelos descobertos via SharedCache com chave connection + fingerprint(apiKey) + baseURL. | C (R35) |
| `packages/core/src/plugin/provider/ollama.ts:52-78` | \[C\] cache de /api/show por digest do modelo, requisições concorrentes limitadas a 4, filtra por capability "completion". | C (R35) |
| `packages/core/src/plugin/provider/openai-context-caps.ts:31-52` | \[C\] reduz limit.input/context por versão do modelo (272k vs 500k; -astra sempre 272k) para assinaturas ChatGPT, controlando consumo de quota. | C (R35) |
| `packages/core/src/plugin/provider/openai-subscription-models.ts:21-54` | \[M\] segue a lista de modelos permitidos da assinatura no models.dev (openai-codex/openai-chatgpt) e dispara reload de providers quando muda; lista vazia tratada como ausente. | C (R35) |
| `packages/core/src/plugin/provider/openai.ts:268-318` | \[M,C\] para login ChatGPT: baseURL codex, encoding zstd, transport websocket, headers originator/x-codex-beta-features/chatgpt-account-id; modelos permitidos com cost zerado, demais desabilitados (ou por lista do catálogo). | C (R35) |
| `packages/core/src/plugin/provider/openai.ts:319-341` | \[C\] header session-id = SessionAffinity.get(session) para o prompt cache do ChatGPT compartilhar entre sessão e subagentes; remove maxTokens nos hooks context/compaction. | C (R35) |
| `packages/core/src/plugin/provider/opencode-artifacts.ts:43-78` | \[X\] publicação de artefatos deduplica blobs por sha256 (sobe só os que faltam) e trunca título a 200 chars; slug derivado do título uma única vez. | C (R35) |
| `packages/core/src/plugin/provider/opencode-artifacts.ts:90-140` | \[X\] provider de artefatos injeta prompt descrevendo capacidades ("private pages... comments wake this session") no contexto do modelo. | C (R35) |
| `packages/core/src/plugin/provider/opencode-watches.ts:30-35,124-182,722-784` | \[X,L\] Mensagens sintéticas acordam a sessão em eventos vigiados com limites anti-loop (5 updates/10min, 20 desde o último prompt, PAUSED avisa o agente); renderização sanitiza caracteres de controle, cerca corpos com fence de backticks dinâmico e marca conteúdo de bots/não-usuário como "isn't from the user… don't take actions". | C (R35) |
| `packages/core/src/plugin/provider/opencode.ts:367-426,492-507,544-568` | \[P,C,M\] Injeta instruções e skills do workspace Console no discovery/skills do agente; desabilita modelos pagos sem credencial; hook http.response reescreve 401/403 em erro de auth acionável. | C (R35) |
| `packages/core/src/plugin/provider/prompt-cache-key.ts:9-35` | \[C\] Lista auditada por provider liga supportsPromptCacheKey na compatibilidade, habilitando prompt cache onde o corpo aceita. | C (R35) |
| `packages/core/src/plugin/provider/snowflake-cortex.ts:193-242` | \[M,L\] Ajusta compatibilidade por modelo (maxTokensField, cacheFormat anthropic); hook http.request injeta Bearer+User-Agent; http.response reescreve 400 "conversation complete" em SSE de stop; hook retry renova token OAuth na 2ª tentativa e retenta com delay 0. | C (R35) |
| `packages/core/src/plugin/skill.ts:27-57` | \[X,P\] Registra skills embutidas ("opencode", "report") cujo conteúdo é texto de prompt; a skill report embute snapshot de diagnósticos de runtime. | C (R11): infraestrutura de plugins |
| `packages/core/src/plugin/skill/opencode/api/generate.md:50-59` | \[M,X\] Endpoint experimental /api/experimental/generate/decisions: faz perguntas tipadas (predicate/choice/score) a um modelo de decisão e retorna probabilidades por pergunta, tudo stateless. | C (R11): infraestrutura de plugins |
| `packages/core/src/plugin/skill/opencode/api/session.md:87-201` | \[L\] Inbox de sessão com delivery steer (entrega antes da próxima chamada do modelo, mesmo no meio do trabalho) vs queue; mensagens synthetic injetadas como input do usuário; compactação sob demanda; interrupt com resume que continua steering pendente. | C (R11): infraestrutura de plugins |
| `packages/core/src/plugin/skill/report.md:62-87` | \[X,S\] Skill de reporte limita trecho de log a ~40 linhas e exige redigir tokens, chaves, URLs privadas e dados confidenciais antes de publicar issue no GitHub. | C (R11): infraestrutura de plugins |
| `packages/core/src/plugin/supervisor.ts:174-229` | \[X\] Reload de plugins mantém a geração anterior quando a nova falha no load e rejeita a versão quebrada do disco; auto-update de plugin package acontece no máximo uma vez por intervalo de check. | C (R11): infraestrutura de plugins |
| `packages/core/src/plugin/system-prompt/gpt-6.2.txt:1-71` | \[P\] System prompt completo por família de modelo: regras de estilo de código (a-g), veto a subagentes não pedidos, proteção contra ações destrutivas e proibição de narração de rotina no commentary. | B (achado 16) |
| `packages/core/src/plugin/system-prompt/gpt-astra.txt:1-46` | \[P\] Variante de prompt com seção Autonomy (persistir até completar a tarefa) e regra contra disparar skill por mera relevância de palavra-chave. | B (achado 16) |
| `packages/core/src/plugin/system-prompt/gpt.txt:1-40` | \[P\] Prompt base GPT com canais commentary/final answer e regra de não inferir autorização além do escopo pedido. | B (achado 16) |
| `packages/core/src/plugin/system-prompt/kimi.txt:1-96` | \[P\] Prompt estilo Kimi: working directory como raiz, proibição de git mutations sem confirmação explícita, AGENTS.md como fonte de convenções, multilingual output. | B (achado 16) |
| `packages/core/src/plugin/system-prompt/meta.txt:36-44` | \[P\] Instrui usar o subagent tool para minimizar tokens de contexto em explorações de codebase e responder perguntas; mais regras de verificação factual e tool usage. | B (achado 16) |
| `packages/core/src/plugin/system-prompt/trinity.txt:9-11` | \[P\] Exige respostas com menos de 4 linhas e proíbe preâmbulo/pós-âmbulo — corte agressivo de tokens de saída no CLI. | B (achado 16) |
| `packages/core/src/plugin/tool-input-repair.ts:41-98` | \[T\] Hooks execute.before/execute.after reparam input de tool contra o JSON Schema (números/booleanos stringificados, objetos serializados, extras removidos, null/{} opcionais descartados, arrays/tuplas/dicts aninhados, profundidade máx. 6) e injetam nota \<tool-repair\> ensinando o nome correto; alias bash/Bash→shell. | A (achado 01) |
| `packages/core/src/plugin/vcs/git.ts:176-184` | \[S\] checkout do usuário com --no-optional-locks, core.fsmonitor=false, core.longpaths e core.quotepath=false, sem tocar no índice real (linhas aprox.). | C (R34); orçamento de patch: paridade |
| `packages/core/src/plugin/vcs/git.ts:440-496` | \[C\] arquivos não rastreados em lote: três processos Git com índice temporário (intent-to-add), em vez de dois por arquivo; arquivos acima de MAX\_TOTAL\_PATCH\_BYTES/2 ficam de fora (linhas aprox.). | C (R34); orçamento de patch: paridade |
| `packages/core/src/plugin/vcs/git.ts:500-548` | \[T\] listagem de pasta não rastreada: 500 entradas, 5.000 itens verificados e 1 s por chamada; corta com marca more (linhas aprox.). | C (R34); orçamento de patch: paridade |
| `packages/core/src/plugin/vcs/git.ts:600-770` | \[S\] Budgets de patch para diffs exibidos ao agente: MAX\_PATCH\_BYTES por arquivo e MAX\_TOTAL\_PATCH\_BYTES total; patch truncado vira emptyPatch; scan de pastas limitado a 500 entradas / 5000 checks / 1000ms com marcador more. | C (R34); orçamento de patch: paridade |
| `packages/core/src/plugin/vcs/git.ts:616-660` | \[T,C\] patches por arquivo e total limitados por MAX\_TOTAL\_PATCH\_BYTES; depois do teto o arquivo leva patch vazio e só contagens (linhas aprox.). | C (R34); orçamento de patch: paridade |
| `packages/core/src/plugin/vcs/hg.ts:79-115` | \[S\] Mesma disciplina de budget no adapter Mercurial: conteúdo de untracked/missing acima de MAX\_PATCH\_BYTES vira patch vazio e o diff em lote é limitado a MAX\_TOTAL\_PATCH\_BYTES. | C (R34); orçamento de patch: paridade |
| `packages/core/src/plugin/verbosity.ts:26-49` | \[M,C\] Hook de session (context, compaction, generate, title) que seta options.textVerbosity = "low" para modelos OpenAI/gpt-5.x/gpt-6 via providers diretos ou gateways, salvo override em settings/variant — reduz verbosity e custo por chamada. | B (achado 13) |
| `packages/core/src/plugin/warming.ts:14-131` | \[C,L\] keep-alive de prompt cache: envia prompt fixo "This is a keep-alive request…OK" em intervalo = 90% do cache.ttl (ou 4min fallback, duração 30min), para de aquecer se read \< write (cache miss) e não pinga durante request em andamento. | C (R26) |
| `packages/core/src/plugin/websearch/exa.ts:34-47` | \[T,X\] provider Exa via MCP remoto; passa exaApiKey por query param e fixa numResults=8. | C (R24, R29) |
| `packages/core/src/plugin/websearch/firecrawl.ts:47-67` | \[T,X\] provider Firecrawl via MCP; limite fixo limit=8 e decodifica JSON interno do texto da resposta. | C (R24, R29) |
| `packages/core/src/plugin/websearch/firecrawl.ts:52-52` | \[T,X\] limite fixo de 8 resultados por busca (limit: 8); Bearer só quando há credencial do tipo key. | C (R24, R29) |
| `packages/core/src/plugin/websearch/mcp.ts:7-68` | \[T,X\] helper JSON-RPC tools/call para MCP remoto: corpo limitado a MAX\_RESPONSE\_BYTES=256KB, timeout 25s, aceita resposta JSON direta ou SSE data:. | C (R24, R29) |
| `packages/core/src/plugin/websearch/parallel.ts:12-50` | \[T,X\] usa structuredContent tipado do MCP (em vez de parsear texto) com schema estrito incluindo warnings e usage. | C (R24, R29) |
| `packages/core/src/plugin/websearch/provider.ts:21-42` | \[X\] registro de provider de websearch acoplado a integração: resolve credencial ativa (key/env) e expõe websearch no editor de plugins. | C (R24, R29) |
| `packages/core/src/plugin/websearch/provider.ts:38-39` | \[X\] credencial resolvida a cada chamada pela conexão ativa; sem conexão, execute roda sem credencial. | C (R24, R29) |
| `packages/core/src/plugin/websearch/tavily.ts:43-52` | \[X,T\] fallback "keyless": sem credencial envia X-Tavily-Access-Mode: keyless; parâmetros fixos search\_depth=basic, chunks\_per\_source=3, max\_results=8, timeout 25s. | C (R24, R29) |
| `packages/core/src/plugin/websearch/tinyfish.ts:107-111` | \[X,T\] corpo do initialize limitado a MAX\_RESPONSE\_BYTES; falha se o Mcp-Session-Id não vier. | C (R24, R29) |
| `packages/core/src/plugin/websearch/tinyfish.ts:127-130` | \[L\] handshake initialize com timeout de 25 s e erro explícito. | C (R24, R29) |
| `packages/core/src/plugin/websearch/tinyfish.ts:62-65` | \[X,M\] modo keyed envia X-API-Key e initialize; keyless envia X-TinyFish-Access-Mode e pula o handshake. | C (R24, R29) |
| `packages/core/src/plugin/websearch/tinyfish.ts:64-73,89-131` | \[X\] handshake MCP completo: initialize com protocolVersion 2025-06-18 + notifications/initialized, captura Mcp-Session-Id e só então chama a tool search. | C (R24, R29) |
| `packages/core/src/provider.ts:243-265` | \[M\] timeouts de provider com defaults: headerTimeout 300s, chunkTimeout 900s (reasoning longo), timeout sem default; settings inválidos são descartados. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/pty/ticket.ts:9-68` | \[S\] tickets de uso único (TTL 60s, capacidade 10k) autorizam um upgrade websocket para um PTY ou cliente MCP específico; consume casa target+directory+workspaceID atomicamente. | C (R36) |
| `packages/core/src/push/list.ts:123-123` | \[L\] Semaphore(1) serializa todas as escritas da lista de phones. | C (R22): notificações push |
| `packages/core/src/push/list.ts:89-96` | \[S\] callbackURL só https, sem credenciais, query ou hash, origem em relays fixos e caminho /v2/notify/\<base64url\>. | C (R22): notificações push |
| `packages/core/src/push/list.ts:98-105` | \[L\] bells por sessão expiram por until e são removidos na leitura. | C (R22): notificações push |
| `packages/core/src/push/sender.ts:109-119` | \[L\] 404/410 remove o phone; outros 4xx param; 5xx ou falha de rede repete com espera de 1 s, timeout de 10 s. | C (R22): notificações push |
| `packages/core/src/push/sender.ts:137-142` | \[S\] phones notificados são gravados antes do envio para o clear alcançá-los. | C (R22): notificações push |
| `packages/core/src/push/sender.ts:35-36` | \[T,L\] maxMessageBytes 2600 e attempts 3 para o envio ao relay. | C (R22): notificações push |
| `packages/core/src/push/sender.ts:57-85` | \[T\] mensagem encolhida: recursos cortados mantendo ordem com truncated "true"; texto longo cortado com "…". | C (R22): notificações push |
| `packages/core/src/reference.ts:76-94,112-113` | \[P,X\] materializa referências git em cache local com refresh "daily" e revalida a cada hora, expondo diretórios extras ao agente sem custo por request. | C (R20) |
| `packages/core/src/reference/instructions.ts:23-43` | \[P\] instruções de referências atualizadas de forma incremental: mensagens "supersedes the previous reference list", listas de added/changed/removed por nome, evitando reenviar contexto inteiro. | C (R20); atualização por delta como o achado 23 |
| `packages/core/src/reference/instructions.ts:31-43` | \[P\] listUpdate envia só o diff (added, changed, removed) quando a lista de referências muda. | C (R20); atualização por delta como o achado 23 |
| `packages/core/src/reference/instructions.ts:58-65` | \[P\] só referências com descrição entram na lista, ordenadas por nome. | C (R20); atualização por delta como o achado 23 |
| `packages/core/src/repository-cache.ts:157-209` | \[S\] Cache de checkouts git por remote+branch com flock; refresh "daily" registra tentativa antes da rede (intervalo de 1 dia) e reuse exige worktree exato + mesmo origin, com reset --hard auto-reparador. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/repository.ts:95-155` | \[S\] Validação de branch (só \[A-Za-z0-9/\_.-\], sem - inicial nem ..) e sanitização de segmentos host/path contra traversal antes de virar path de cache. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/ripgrep.ts:20-22` | \[T\] Limites de saída do grep: linhas truncadas em 2000 chars, no máximo 100 submatches, stderr limitado a 8KB, limit+1 rows para detectar truncamento. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/ripgrep.ts:243-306` | \[T\] grep via rg --json com --no-config, --hidden, exclusão de .git, decodificação de bytes base64 não-UTF8 e mapeamento para Match com path normalizado. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/ripgrep/binary.ts:15-54` | \[S\] ripgrep fixado na 15.1.0 com SHA-256 por plataforma; binário baixado do GitHub só é gravado/executado se o hash conferir; prefere rg do sistema. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/rpc.ts:108-142` | \[X\] RPC interno valida input/output por schema (Effect, Standard Schema ou JSON Schema draft 2020-12), erros declarados por método e defects de handler viram rpc.internal sem vazar detalhe. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/session.ts:187-189` | \[L\] Inbox da sessão com três modos de entrega por item: cancelInbox, steerInbox (interrompe turno atual) e queueInbox. | C (R09); revert: achado 03 |
| `packages/core/src/session.ts:262-275` | \[S\] Revert em três fases (stage/clear/commit) sobre snapshots para desfazer mensagens e arquivos. | C (R09); revert: achado 03 |
| `packages/core/src/session.ts:549-566` | \[P\] background injeta mensagem sintética listando jobs backgrounded e instruindo o modelo a não esperar/pollar — direciona o comportamento do agente. | C (R09); revert: achado 03 |
| `packages/core/src/session/affinity.ts:5-8` | \[C\] ID de afinidade para roteamento de cache do provider: filhos herdam o parentID, forks o sessionID da origem — agrupa requests para prompt cache. | B (achado 22) |
| `packages/core/src/session/background-result.ts:1-5` | \[P\] Resultados de jobs background chegam ao modelo embrulhados na tag \<background-result ...\>. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/background.ts:35-84` | \[L\] outstanding computa jobs background ainda vivos da sessão e descendentes (inclui execuções ativas de subagentes), base para saber se o trabalho terminou. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/blob.ts:289-352` | \[S\] Com flag experimental.media\_blob, externaliza base64/data-URI para tabela blob endereçada por SHA-256 com refs e GC por referência. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/blob.ts:36-74` | \[P\] Mídia inline vira refs media: por hash; blob ausente renderiza placeholder textual \[media unavailable: ...\] em vez de ref cru — o modelo nunca vê referência quebrada. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/command.ts:11-38` | \[X\] Slash commands executam via Command.Service com delivery default "steer", injetando texto/arquivos/agentes/skills no prompt da sessão. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/compaction-background.ts:10-55` | \[L\] Compactação registra no máximo 20 jobs background, comandos truncados em 200 chars, e renderiza bloco \<background-work\> + nota explicativa no checkpoint. | B (achado 21) |
| `packages/core/src/session/compaction-subagents.ts:12-74` | \[X\] Snapshot de subagentes para compactação: running primeiro, até 10 idle, 20 no total, títulos truncados em 120 chars, bloco \<subagents\> + nota. | B (achado 21) |
| `packages/core/src/session/compaction.ts:1064-1171` | \[P,C\] splitConversation/recentStart/flattenMessage/clip: escolhe cauda verbatim dentro de keep tokens (15k default), clip de 2000 chars início/fim, estimativas de imagem 1500 e PDF 2000 tokens. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:1178-1320` | \[C\] estimatePrompt/calculateCeiling/inputWindow/hasMeasuredPrompt/fitOutput/estimadores: tamanho do prompt = tokens medidos do provider + estimativa do resto; ceiling = min(input,context) − buffer ou 15%; só conta medição do mesmo provider/modelo/variante/agente. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:128-173` | \[C,L\] Constantes do loop: SHRINK\_STEPS=\[0.85,0.7,0.5,0.35\] após rejeição por overflow, RESERVE\_SHARE=0.15, RESERVE\_MIN=16\_000, PRECOMPUTE\_LEAD=60\_000, CACHE\_LIFETIME=5min, CACHE\_MARGIN=30\_000, PRECOMPUTED\_TAIL\_SHARE=0.4, PRECOMPUTE\_MAX\_FAILURES=2. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:175-251` | \[P\] Template e regras do prompt de resumo (seções Objective/Requirements/Decisions/Work State/Next Move/Relevant Files), instrução de não chamar tools, e NUDGE de reenvio quando o reply não preenche o template. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:357-426` | \[C,L\] precompute: resumo em background disparado quando o contexto chega a ceiling - min(60k, (ceiling-cycleStart)/2), cobrindo só o prefixo já medido (cache hit), segurando até a cauda ficar ≤40% do budget. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:434-475` | \[C,L\] usePrecomputed/due: troca do resumo pré-computado se a cauda couber; due exige estimativa ≥ ceiling e ignora compactação recém-completada. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:46-54` | \[L,C\] Settings de compactação: auto, buffer (share "%" ou tokens, default 15% livre, mínimo 16k), keep (15k tokens de cauda verbatim), background. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:497-581` | \[L,C\] summarize: envia conversa inteira + prompt de resumo quando cabe; fit = max(budget, summaryRoom); retry com NUDGE se headings do template ausentes. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:595-633` | \[M\] compactNatively: compactação nativa do provider (mecanismo trigger ou endpoint) com janela substituta criptografada e reenvio de mensagens de usuário recentes dentro de keep. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:648-737` | \[L,C\] deliver: loop de reenvio — request inalterado se estimativa couber, senão histórico sem cauda, senão flattenAndDropOldest; overflow/payload-too-large reduz alvo por SHRINK\_STEPS e força modo texto; demais erros seguem política de retry da sessão. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/compaction.ts:751-819` | \[P,C\] flattenAndDropOldest: transcript como texto \[previous compaction\]\[transcript\] sem tools/reasoning/mídia; níveis de encurtamento por exchange (inteiro → outputs clipados → outputs removidos → só user → omitido), mais antigo primeiro, exchange mais novo nunca omitido. | B (achado 06); listas de trabalho em andamento: achado 21; compactação nativa: R42 |
| `packages/core/src/session/context.ts:121-156` | \[M\] selectTitle: escolhe modelo barato para título — modelo do agente "title", senão model.small(provider), senão variante de reasoning mínima. | C (R40); seleção de título: R39 |
| `packages/core/src/session/context.ts:169-226` | \[P,T,X,C\] select: snapshot de tools filtrado por permissões do agente+sessão e flags (full\_codemode, opencode\_api); instruções combinadas em ordem do mais compartilhado ao menos (CodeMode→MCP→references→skills→machines→discovery→builtins→cwd→entries→agente) para prefixo de prompt-cache estável. | C (R40); seleção de título: R39 |
| `packages/core/src/session/context.ts:251-264` | \[M\] MINIMAL\_REASONING\_VARIANTS=\["none","minimal","low"\] e lowerVariant: variantes que minimizam reasoning, com low só se ranquear abaixo da selecionada. | C (R40); seleção de título: R39 |
| `packages/core/src/session/cwd-instructions.ts:19-19` | \[P\] MAX\_BYTES = 512\*1024: arquivo de instrução maior é ignorado para não sufocar o histórico. | C (R16) |
| `packages/core/src/session/cwd-instructions.ts:90-137` | \[P,L\] Leitura limitada (length: MAX\_BYTES+1) de AGENTS.md/CLAUDE.md do cwd, ordem de prioridade, unavailable preserva instruções anteriores, e não acorda sandbox frio só para sondar arquivo. | C (R16) |
| `packages/core/src/session/cwd.ts:23-31` | \[P\] format/describe: caminho do cwd formatado como machine:/path quando em ambiente pareado, para o modelo distinguir máquinas. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/cwd.ts:37-70` | \[S,P\] locate/make: resolve cwd tipado (path local, máquina, sandbox) validando existência/diretório; current só ativa com flag machines. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/error.ts:94-96` | \[L\] BusyError recusa a ação quando a sessão já está em execução; conflitos de prompt, synthetic, compaction e inbox rejeitam escrita concorrente. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/execution.ts:105-178` | \[L,X\] drain/settled: loop de drain com continuações (Moved/Reloaded), publicação de Started/terminal e relatório de subagente por geração de Job. | C (R38) |
| `packages/core/src/session/execution.ts:185-202` | \[L\] interrupt com resume: após interromper, promove próximo item "steer"/"compaction"/"move" do inbox para continuar sem perder trabalho enfileirado. | C (R38) |
| `packages/core/src/session/execution.ts:186-201` | \[L\] interrupt com resume só reacorda steer, compaction ou move; prompts da fila next-turn ficam parados. | C (R38) |
| `packages/core/src/session/execution.ts:83-85` | \[S,L\] claim write-ahead gravado na mesma transação do evento started; terminal libera, shutdown preserva. | C (R38) |
| `packages/core/src/session/execution/restart.ts:101-123` | \[L\] prepareResume: incrementa contador durável antes de resumir; estourado o limite, publica Execution.Failed terminal; senão injeta mensagem sintética "Continue from where you left off". | C (R38) |
| `packages/core/src/session/execution/restart.ts:125-344` | \[L,X,S\] Mensagens/notices de recuperação para jobs shell, vídeo, imagem e chamadas shell unsettled (reattach ao daemon, resume:false para não reviver owners idle). | C (R38) |
| `packages/core/src/session/execution/restart.ts:30-48` | \[L,S\] CONTINUE\_AFTER\_SERVER\_RESTART, RESUME\_EXHAUSTED, DEFAULT\_MAX\_ATTEMPTS=10: orçamento durável de retomadas por turno para evitar crash-loop entre restarts. | C (R38) |
| `packages/core/src/session/execution/restart.ts:346-540` | \[L,X\] recoverSubagent/resumeSuspendedSessions: varredura ordenada (jobs shell/tool → chamadas unsettled → filhos subagente → sessões diretas), cobrança de orçamento antes de acordar filhos, entrega de relatórios via outbox. | C (R38) |
| `packages/core/src/session/execution/subagent-report.ts:131-200` | \[X,L\] prepare: commit transacional que libera claim, resolve corpo do relatório e grava SubagentOutboxReport; deliver pós-commit best-effort; children de automação sem Job não reportam. | C (R38) |
| `packages/core/src/session/execution/subagent-report.ts:56-129` | \[X,L\] resolveBody/deliverReport: extrai texto do último assistant após o início do período; admissão no inbox do pai com delivery:"steer"; conflitos retêm linha outbox para o próximo boot. | C (R38) |
| `packages/core/src/session/generate.ts:34-78` | \[M,P\] generate: geração one-shot sem mutar histórico — SessionHistory.preview, transcript base + instructionUpdate + prompt, ModelRetry.retry, usage gravado como fonte "generate". | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/history.ts:225-238` | \[P,L\] Epoch de instruções: updates system anteriores ao epoch\_start são filtrados do histórico porque já estão dobrados na baseline; checkpoints nativos também aposentam updates anteriores. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/history.ts:242-280` | \[P\] Resumo de compactação referencia mensagens mantidas por metadata.keepID e reconstrói o texto recente em memória (só mime+nome de anexos), sem armazenar o texto no resumo. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/history.ts:35-53` | \[L,M\] Compactações nativas (native.messages) só repetem o transcript na janela quando o modelo leitor é o mesmo que a produziu; janelas malformadas são puladas em vez de falhar a sessão. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/inbox.ts:573-643` | \[L\] promote decide o que entra no contexto: steers antes de inputs enfileirados; uma compactação pendente é reordenada à frente de steers anteriores, mas itens move/compaction (controle) bloqueiam a promoção do que vem depois. | C (R01, R09) |
| `packages/core/src/session/instruction-entry.ts:124-146` | \[P\] put rejeita valores acima de MaxValueBytes (byteLength do JSON) antes de persistir. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/instruction-entry.ts:92-113` | \[P\] Entries de instrução renderizam como \<context key="..."\> com narração distinta para valor inicial, mudança ("supersedes the previous value") e remoção ("Disregard it"). | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/instruction-state.ts:143-157` | \[C,P\] rewind só apaga o fold de instruções quando um revert removeu update/epoch; caso contrário mantém a baseline "to keep the prompt cache". | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/instruction-state.ts:230-252` | \[P\] Valores de instrução são armazenados content-addressed por hash em InstructionBlobTable, deduplicando blobs entre sessões/estados. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/instructions.ts:36-94` | \[P\] Arquivos de instrução são injetados como mensagem synthetic com ledger de dedup em metadata.instruction.paths; paths cujos synthetics saem do histórico visível (compactação/revert) são re-injetados. | C (R16) |
| `packages/core/src/session/message-updater.ts:154-190` | \[P,X\] Eventos instructions.updated, synthetic e skill.activated viram mensagens visíveis (system/synthetic/skill) no histórico que alimenta o modelo. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/model-request.ts:217-221` | \[P,M\] unsupportedParts substitui mídia por mensagem ERROR: Cannot read ... quando o modelo não declara a modalidade ou é xAI com mime fora de png/jpeg/webp. | C (R41); limite de saída: paridade (fitOutputTokensToContextWindow no Nycode) |
| `packages/core/src/session/model-request.ts:223-251` | \[P,C\] boundImages remove as imagens mais antigas quando o payload inline passa de 25 MiB até cair a 15 MiB (histerese), mantendo o prefixo estável e o prompt cache entre cortes; substitui por texto IMAGE\_REMOVED. | C (R41); limite de saída: paridade (fitOutputTokensToContextWindow no Nycode) |
| `packages/core/src/session/model-request.ts:320-335` | \[C,M\] Request leva promptCacheKey derivado do session affinity e headers x-opencode-session-id/x-session-affinity/X-Session-Id para cache e roteamento. | C (R41); limite de saída: paridade (fitOutputTokensToContextWindow no Nycode) |
| `packages/core/src/session/model-request.ts:337-347` | \[P,M\] Metadados das mensagens são removidos antes do envio ao provider; pipeline boundImages(unsupportedParts(...)) aplica aos shaped.messages. | C (R41); limite de saída: paridade (fitOutputTokensToContextWindow no Nycode) |
| `packages/core/src/session/model-request.ts:355-427` | \[T,X\] Hooks model.request, http.request/http.response e experimental.ws.\* podem reescrever baseURL, headers, corpo HTTP e frames WebSocket por kind de request (primary/compaction/generate/title). | C (R41); limite de saída: paridade (fitOutputTokensToContextWindow no Nycode) |
| `packages/core/src/session/model-request.ts:439-453` | \[S\] executeTool recupera Permission.DeclinedError/QuestionTool.CancelledError lançados como defects (inclusive rethrow por wrappers de plugin) e os devolve como falha visível à tool, em vez de virar output do modelo. | C (R41); limite de saída: paridade (fitOutputTokensToContextWindow no Nycode) |
| `packages/core/src/session/model-request.ts:96-104` | \[C\] outputLimit ajusta maxTokens ao espaço restante da janela: min(limit.output\|\|32000, 256000) reduzido por context\*(1-headroom) - measured - ceil(estimated\*1.15), mínimo 1024. | C (R41); limite de saída: paridade (fitOutputTokensToContextWindow no Nycode) |
| `packages/core/src/session/model-transport.ts:22-27,165-197,480-499` | \[M,L\] Transporte WebSocket por sessão: rotação a cada 55 min ou mudança de headers; 5 falhas de stream consecutivas ou falha de connect fixam fallback HTTP permanente; frame 1009 (mensagem grande demais) rejeitado também cai para HTTP; timeouts 15s connect / 30min idle. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/model-transport.ts:295-507` | \[M,C\] Checkpoints do canal WS: driver.create(checkpoint) permite reenvio incremental (mode full vs delta) e pending só confirma checkpoint após evento terminal, evitando reenvio ambíguo. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/move.ts:130-157` | \[L\] move admite item move na inbox (delivery steer por padrão); se a origem está indisponível, publica Moved direto cancelando moves pendentes; propaga recursivamente a sessões filhas. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/projector.ts:1144-1182` | \[S\] RevertEvent.Committed apaga mensagens e itens de inbox a partir do seq da fronteira e rebobina InstructionState/blobs — mecanismo de undo de conversa além dos arquivos. | A (achado 03); C (R23) persistência |
| `packages/core/src/session/projector.ts:122-322` | \[L,S\] Fork copia histórico assentado do pai em lotes de 500: exclui assistant/shell/compaction ainda rodando, reescreve IDs, remove metadados de subagents/background e remapeia keepID; flag experimental.part\_rows divide conteúdo assistant em linhas session\_part. | A (achado 03); C (R23) persistência |
| `packages/core/src/session/prompt.ts:34-92` | \[P,X\] Hook de plugin session.prompt pode reescrever text/files/agents/skills/delivery antes da admissão; skills anexadas têm conteúdo e arquivos materializados na mensagem. | C (R37) |
| `packages/core/src/session/prompt.ts:94-163,225` | \[P,T\] Anexos: só file:/data:/media: URIs, teto de 20MB, fatia start/end por linhas em text/plain, normalização/redimensionamento de imagem (PNG/JPEG/GIF/WebP/BMP), diretório serializado como listagem. | C (R37) |
| `packages/core/src/session/recent-text.ts:6-85` | \[P,L\] Texto verbatim recente da compactação por resumo: saída de tool truncada em 1250 chars com sufixo \[truncated\], partes reasoning excluídas, shell/background omitidos. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/revert.ts:22-112` | \[S\] Revert stage/clear/commit: captura snapshot, planeja restauração por arquivo a partir dos snapshots.start das mensagens assistant após a fronteira, restaura e publica eventos. | A (achado 03) |
| `packages/core/src/session/run-coordinator.ts:59-198` | \[L\] Coordenação por chave: um drain por vez com doorbell que coalesce wakes ("input" subsume "steer"), interrupt reivindica wakes pendentes, trampolim via yieldNow. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/runner/llm.ts:241-394` | \[L,C,T\] runStep: auto-compactação por estimativa e overflow, limite de steps injeta MAX\_STEPS\_PROMPT e toolChoice "none" preservando prefixo de cache, continuação por output-limit com abort após 3 finish "length", retries via política. | B (achados 09, 10) |
| `packages/core/src/session/runner/llm.ts:69-229` | \[L\] Loop drain: promove itens do inbox (input vs steer vs queue), compactação manual/auto, idle hook experimental.idle admite input via plugin. | B (achados 09, 10) |
| `packages/core/src/session/runner/max-steps.ts:1-16` | \[P,L\] Prompt rígido de teto de passos: proíbe tools, exige resumo do feito e do restante, sobrepõe outras instruções. | B (achado 10) |
| `packages/core/src/session/runner/model.ts:88-129` | \[M,X\] Seleção de modelo: session.model \> agent.model \> resolver.fallback; hook experimental.model.resolve pode trocar o modelo somente dentro do mesmo provider. | C (R01, R03): loop; paridade |
| `packages/core/src/session/runner/prompt/system.txt:1-16` | \[P\] System prompt enxuto com placeholder OPENCODE\_TOOL\_GUIDANCE e regras de harness/comunicação/código. | C (R01, R03): loop; paridade |
| `packages/core/src/session/runner/publish-llm-event.ts:42-66,340-366,630-642` | \[T,L\] Falhas de input de tool viram erros instrutivos ao modelo (malformed/incomplete/length) com excerto limitado a 2048 chars; content-filter aborta o step; deltas agrupados a cada 100ms. | B (achado 09) |
| `packages/core/src/session/runner/retry.ts:32-78` | \[L,X\] Política de retry via ModelRetry com hook de plugin session.retry que pode vetar ou ajustar delay (clamp \>=0); publica RetryScheduled e dorme o restante. | C (R01, R03): loop; paridade |
| `packages/core/src/session/runner/step.ts:109-117` | \[L\] Parada cooperativa de tools: no stop do usuário, cada tool recebe cancel e tem COOPERATIVE\_STOP = "5 seconds" para assentar antes de ser interrompida. | A (achado 02), B (achado 10) |
| `packages/core/src/session/runner/step.ts:198-209` | \[L\] Rejeição do provider por contexto estourado dispara recoverOverflow (compactação) e retorna Outcome.Compacted antes de qualquer output durável. | A (achado 02), B (achado 10) |
| `packages/core/src/session/runner/step.ts:237-259` | \[L,M\] Retry classificado por tipo de falha AIError: Transport com recovery retry-full/rotate-and-retry-full gera RecoverFull; demais erros passam por input.retry com flag de stream interrompido. | A (achado 02), B (achado 10) |
| `packages/core/src/session/runner/step.ts:291-314` | \[C,S\] Cada step calcula SessionUsage.record(usage, model.cost), anota custo em USD no span e publica Step.Ended com snapshot e lista de arquivos alterados. | A (achado 02), B (achado 10) |
| `packages/core/src/session/runner/to-llm-message.ts:148-227` | \[P,M\] Replay de histórico seletivo: providerMetadata (assinaturas Gemini, reasoning OpenAI) só é reenviado pelo mesmo modelo; em stream cortado, reasoning sem continuação e tool calls não executadas são descartados. | C (R01, R03): loop; paridade |
| `packages/core/src/session/runner/to-llm-message.ts:294-331` | \[P,L\] Mensagem de compactação vira checkpoint \<conversation-checkpoint\> com \<summary\>, \<recent-context\> e listas de subagentes/background, marcadas como históricas. | C (R01, R03): loop; paridade |
| `packages/core/src/session/runner/to-llm-message.ts:75-92` | \[P\] Imagens inline duplicadas (mesmo mime/nome/descrição/menção e mesmo payload base64) são deduplicadas antes de entrar no prompt do usuário. | C (R01, R03): loop; paridade |
| `packages/core/src/session/search.ts:19-22` | \[T\] Limites de saída do tool de busca/leitura: snippet com SNIPPET\_CONTEXT = 120, resumo de tool com TOOL\_SUMMARY\_INPUT = 120, no máximo MAX\_MATCHES\_PER\_SESSION = 3. | B (achado 14) |
| `packages/core/src/session/search.ts:487-516` | \[T\] formatCall resume tool calls em uma linha name(args…) com cap de 120 chars; modo full expõe input/output/error completos. | B (achado 14) |
| `packages/core/src/session/session.ts:153-192` | \[L\] prompt admite item no inbox de forma idempotente (reconcile por ID), com delivery steer/queue, commit de revert staged e execution.wake. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/session.ts:290-293` | \[L\] interrupt executa execution.interrupt sob Effect.uninterruptible, garantindo parada mesmo sob cancelamento. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/shell.ts:20-33` | \[T\] Shell do usuário roda em background e seu output entra no contexto como notificação com preview limitado a 1024 \* 1024 bytes. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/store.ts:256-301` | \[L,S\] claim/release/countResume gravam claim durável (time\_suspended) como write-ahead intent: claim sobrevivente ao boot marca turno não terminado e conta resumes de órfãos. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/stored.ts:10-44` | \[P\] Anexos e tool results persistem bytes em blob e guardam ref media:\<sha256\> nas mensagens, evitando reenvio/duplicação de payload no histórico. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/subagent-completion.ts:40-64` | \[P,L\] Trunca texto do subagente com truncate (não divide surrogate pair) e anexa lista "Background work still running" com cada item em background da sessão filha antes de entregar como mensagem sintética. | B (achado 21) |
| `packages/core/src/session/subagent-depth.ts:9-21` | \[X,L\] Limite de profundidade de subagentes: experimental.subagent\_depth (default 1), sobe a cadeia parentID até limit gerações. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/subagent-job.ts:24-40` | \[L,X\] Job de subagente retomável: execution.resume(id) em background; interrupt só libera claim se jobs.isCancelled, senão o filho continua resumível após restart do servidor. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/synthetic.ts:15-49` | \[L,P\] Mensagens sintéticas entram por inbox.admit com delivery default "steer", idempotentes por ID, e acordam a sessão via wake salvo revert ou resume: false. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/system-prompt.ts:9-28` | \[P\] System prompt montado com placeholder ${OPENCODE\_TOOL\_GUIDANCE} preenchido só com instruções das tools presentes (shell, write, edit). | C (R17) |
| `packages/core/src/session/title.ts:21-39,121-150` | \[C,M\] Título via LLM com contexto limitado (primeira msg ≤2000 chars, histórico ≤8000 chars, TextBoundary.head/tail), prompt emoldurado "Reply with only the title", fallback para modelo primário e filtragem de blocos commentary. | C (R39) |
| `packages/core/src/session/to-session-error.ts:124-158` | \[M,L\] Detecta limites/quota varrendo reason.body por códigos (subscription\_sharing\_\*, FreeUsageLimitError, BudgetLimitError, GoUsageLimitError, "coverage":"models", limitName) e traduz em mensagens acionáveis com status e retryAfterMs. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/transfer.ts:204-369` | \[S\] Export de sessão filtra só mensagens settled e sanitize redacta título, diretório, metadata, textos, tool inputs/outputs e blobs com \[redacted:kind:id\], esvaziando files\[\].data. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/usage.ts:22-27` | \[C\] custo do catálogo escolhe o tier pelo tamanho do contexto (input + cache read + cache write) acima de tier.size. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/usage.ts:47-49` | \[C\] custo reportado pelo endpoint vence o catálogo; zero reportado é autoritativo. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/usage.ts:8-50` | \[C\] Normaliza tokens (input/output/reasoning/cache read/write) com piso zero e calcula custo por tiers de contexto do catálogo, preferindo usage.cost reportado pelo endpoint. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/session/usage.ts:8-9` | \[C\] valores não finitos ou negativos viram 0 antes de contar tokens. | C (R09, R23): sessão, inbox, persistência |
| `packages/core/src/shared-cache.ts:9-97` | \[C,M\] Cache compartilhado por chave: dedup de loads em voo, freshness de 10min, retry de 3x em erros transitórios (HTTP 408/429/5xx, timeout), mantém último valor bom em falha e fingerprint sha256 para segredos em chaves. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/shell.ts:818-842,900-960` | \[T,L\] Output do shell paginado por cursor (default 64KB) com tratamento de UTF-8 em fronteiras; result aplica tool\_output.max\_lines/max\_bytes ao tail do arquivo, reportando "full output saved to \<file\>" e linha/byte counts exatos. | C (R05, R18) |
| `packages/core/src/shell/parse.ts:29-167,170-263` | \[S,T\] Scanner portável de comandos shell: tabela ARITY de ~130 comandos/subcomandos, extração de diretórios com expansão segura de ~/env, detecção de palavras dinâmicas para permissões. | C (R05, R18) |
| `packages/core/src/shell/permissions.ts:16-60` | \[S,T\] Converte scan em requests de permissão: comando não-analisável falha se houver deny rule de shell; sem deny, pede external\_directory:"\*" e shell sem save (aprovação nunca vira padrão). | C (R05, R18) |
| `packages/core/src/shell/result.ts:34-64,76-115` | \[T,P\] Formata resultado do shell para o modelo: saída truncada, notice com exit code (sinal como 128+n), timeout sugere rerodar com timeout maior, interrupted inclui shell ID e caminho do arquivo de saída. | C (R05, R18) |
| `packages/core/src/shell/scan.ts:1231-1250` | \[S\] bashEvaluatesExpansion marca sinks de variável para expressões avaliadas como aritmética ou binding. | C (R05, R18) |
| `packages/core/src/shell/scan.ts:1838-1845` | \[S\] scanPowerShell() aplica o mesmo contrato de scan opaco para PowerShell, com rejeição de caracteres Unicode ambíguos (NUL, U+0085, travessões/aspas tipográficas, BOM) antes do parse. | C (R05, R18) |
| `packages/core/src/shell/scan.ts:228-240` | \[S\] entrada limitada a 64 KiB e profundidade 32; vira opaco (dynamic-execution) quando há expansão ligada a um sink de eval. | C (R05, R18) |
| `packages/core/src/shell/scan.ts:2396-2400` | \[S\] PowerShell: aspa aberta, redirect inválido ou comando sem nome devolvem opaco (fail-closed). | C (R05, R18) |
| `packages/core/src/shell/scan.ts:38-77` | \[S\] Conjuntos de builtins que vinculam/avaliam variáveis (BASH\_BINDING\_BUILTINS, BASH\_ARITHMETIC\_COMPARISONS, precommands) alimentam a classificação arithmetic\|binding\|deferred de cada palavra (linhas 316-359), decidindo se expansão vira dynamic-execution. | C (R05, R18) |
| `packages/core/src/shell/scan.ts:406-436` | \[S\] eval, set com -k, alias com atribuição, compgen -C/-F e setopt/emulate do Zsh com opções de avaliação marcam dynamic-execution. | C (R05, R18) |
| `packages/core/src/shell/select.ts:14-24` | \[S\] Tabela META nega shells incompatíveis (fish, nu com deny:true) e marca login/PS por shell; args() (171-178) gera argv por shell, incluindo zsh +o nomatch -c para não abortar em globs e pwsh -NoProfile -NonInteractive -Command. | C (R05, R18) |
| `packages/core/src/skill.ts:59-60` | \[S\] available() filtra skills por PermissionPolicy.evaluate(policy,"skill",id) antes de expor ao modelo. | C (R27) |
| `packages/core/src/skill.ts:66-120` | \[P,X\] toModelOutput() embrulha o corpo da skill em \<skill\_content name=...\> com diretório base e lista de arquivos amostrada em no máximo 10 (slice(0,10)); prepare() faz scan lazy do diretório e conteúdo pode ser Effect carregado sob demanda (linhas 47-49, 223-229). | C (R27) |
| `packages/core/src/skill/discovery.ts:16-46` | \[X,S\] isSafeSegment/isSafeRelativePath bloqueiam path traversal em nomes e arquivos de skills remotas (sem /, \, NUL, .., URL, absoluto); pull() exige mesmo origin para cada arquivo (linha 131) e faz cache versionado com troca atômica staging→root→backup (linhas 157-191). | C (R27) |
| `packages/core/src/skill/instructions.ts:16-46` | \[P,X\] Lista de skills permitidas renderizada como bloco \<available\_skills\> no system prompt via Instructions.listUpdate, com mensagens de atualização incremental ("supersedes the previous list", added/changed/removed por ID) e filtro por autoinvoke === false e policy (linhas 61-78). | C (R27) |
| `packages/core/src/snapshot.ts:133-148` | \[S\] capture() grava árvore de arquivos endereçada por conteúdo num repositório git interno (global.data/snapshot/...), com maximumUntrackedFileBytes: 2MiB, escopo por Location e falha best-effort (undefined); packWhenDue roda git.objects.pack no máx. a cada 10 min (linhas 121-131). | A (achado 02) |
| `packages/core/src/snapshot.ts:200-217` | \[S\] restore() valida que cada path relativo permanece dentro do worktree (FSUtil.contains, erro "Path escapes the project") antes de restaurar arquivos de snapshots; diff/files filtram paths ignorados pelas regras do repo fonte (linhas 160-198). | A (achado 02) |
| `packages/core/src/tool-output.ts:13-15,75-143` | \[T\] Trunca saída de tool em 2.000 linhas/50 KiB, salva a íntegra em arquivo retido 7 dias e insere marcador "\[showing lines 1-N of M; full output saved to path\]". | C (R08) |
| `packages/core/src/tool.ts:132-159` | \[T\] Normaliza imagens base64 dos resultados (resize/decode); as que falham viram nota "\[N images omitted: reason\]". | C (R27, R37); catálogo Code Mode: achado 15 |
| `packages/core/src/tool.ts:334-370` | \[X,T\] Com Code Mode, tools default viram catálogo em vez de definições diretas; cache LRU de 5 entradas por conjunto evita re-render do catálogo entre steps. | C (R27, R37); catálogo Code Mode: achado 15 |
| `packages/core/src/tool/html-markdown.ts:3-53` | \[P\] Converte HTML em Markdown para conteúdo web: omite script/style/iframe, respeita hidden e details fechados, teto de 5 MiB com corte por bytes. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/http-body.ts:14-19` | \[T,S\] recusa corpo cujo content-length declarado passa de maximumBytes antes de ler; durante o stream, aborta ao passar do limite. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/http-body.ts:4-30` | \[T\] Coleta corpo HTTP com teto de bytes via content-length e stream, falhando rápido ao exceder. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/mcp.ts:155-171` | \[T\] Conteúdo MCP: mídia só vai inline se aceita pelo read tool; texto vira "\[Resource label (mime)\]\n..."; binário é salvo em arquivo e o texto traz o caminho. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/mcp.ts:63-69` | \[X\] Toda tool MCP exige permission.assert com action namespaced antes de callTool. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/mcp.ts:92-105` | \[T\] Saída MCP: structuredContent preservado; JSON em texto é decodificado quando o servidor não declara outputSchema. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/model-policy.ts:3-25` | \[M,T\] Política por modelo: esconde websearch sem flag, esconde glob/grep/webfetch em fullCodeMode, e GPT-5+ usa patch enquanto os demais usam edit/write. | B (achado 17) |
| `packages/core/src/tool/patch-grammar.txt:1-19` | \[T\] Gramática do formato patch: envelope Begin/End Patch, Add/Delete/Update File, contexto @@ e End of File. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/patch.txt:1-33` | \[P,T\] Prompt que ensina ao modelo o DSL patch (headers obrigatórios, linhas + em arquivos novos). | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/plugin/artifact.ts:53-63` | \[X\] Descrição da tool artifact\_create é re-renderizada e as tools recarregadas quando providers/config mudam ou Artifact.Updated dispara. | C (R32) |
| `packages/core/src/tool/plugin/automation.ts:184-221` | \[T\] Resumos de automação voltados ao modelo truncam cada campo com clip() de 80 caracteres. | C (R06) |
| `packages/core/src/tool/plugin/cd.ts:37-40,44-89` | \[T,P\] Tool cd muda o cwd a partir do próximo step e recarrega o AGENTS.md do novo diretório; paths externos exigem autorização. | C (R28) |
| `packages/core/src/tool/plugin/edit.ts:45-98,166-239,287-365` | \[T\] Edit tolera variantes tipográficas e de espaços, preserva CRLF/mixed endings, e em falha devolve missHint com as linhas mais próximas quando read já é permitido. | B (achado 11); C (R07) |
| `packages/core/src/tool/plugin/glob.ts:34-43,86-111` | \[T\] glob limitado por DEFAULT\_SEARCH\_LIMIT com saída uma linha por path e aviso de truncamento. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/plugin/grep.ts:44-61,103-137` | \[T\] grep limitado com formato "path:\n  Line N: text" agrupado por arquivo e aviso de truncamento. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/plugin/image-generate.ts:203-226` | \[L,T\] Geração roda como Job em background e, ao terminar, injeta mensagem sintética na sessão; o retorno imediato instrui o modelo a não fazer polling. Linhas 231-247 \[X\]: o tool só é registrado enquanto existe modelo de imagem disponível, reavaliado em model.updated. | C (R19) |
| `packages/core/src/tool/plugin/mcp-resource.ts:76-85` | \[P,T\] Blobs de recursos MCP com mime de mídia (imagens/PDFs) são convertidos em partes file com data-URI base64 anexadas ao resultado, exibidas ao modelo diretamente. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/plugin/opencode.ts:102-114` | \[P\] Hook context/compaction/generate injeta SystemPart de steering no system prompt conforme as tools disponíveis (ex.: sugerir session.move após criar worktree). Linhas 235-299 \[C,M\]: tool models retorna custo em USD/Mtok, ordena com o provider da sessão primeiro e deduplica versões antigas por família, guiando escolha de modelo barato. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/plugin/patch.ts:82-100` | \[T\] O patch inteiro é parseado e verificado (Patch.parse, Patch.derive) antes de qualquer escrita; falhas listam operações já completadas. Linhas 205-215 \[S\]: permissão edit única carrega o diff completo em metadata. Linhas 265-283 \[T\]: após escrever, arquivos passam pelo Formatter antes de gerar o diff reportado. | B (achado 17) |
| `packages/core/src/tool/plugin/question.ts:38-46` | \[T\] Respostas viram texto compacto "pergunta"="resposta" para o modelo. Linhas 87-95 \[L\]: dismiss com mensagem vira ToolFailure (modelo continua); dismiss sem mensagem vira CancelledError via die (termina o step). | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/plugin/read.ts:34-45` | \[T\] Descrição e paginação variam por modo: página limitada a MAX\_READ\_LINES/MAX\_READ\_BYTES com cursor next. Linhas 158-187 \[P\] Após leitura bem-sucedida, descobre AGENTS.md/CLAUDE.md próximos subindo até a raiz e os injeta como instruções duráveis da sessão. Linhas 251-349 \[T\] Erros "File not found" sugerem até 3 caminhos por ranking de similaridade (canonicalização, stem, edit distance) | C (R08, R16, R18) |
| `packages/core/src/tool/plugin/session-interrupt.ts:28-35` | \[L\] Interruptar uma sessão cancela seus jobs e a interrompe, recursivamente nos filhos (até 1000). Linhas 49-55 \[S\] Impede a sessão de interromper a si mesma ou um ancestral, andando a cadeia de parentID. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/plugin/session-search.ts:68-95` | \[T,L\] Tools session.search/session.read com FTS sobre títulos/mensagens/resumos de compactação; leitura resume tool calls em uma linha e pagina por cursores sem repetição; gate por flag sqlite\_fts. | B (achado 14) |
| `packages/core/src/tool/plugin/shell.ts:35-36,117-120` | \[L,T\] Instrução explícita anti-polling; saída grande é truncada e o caminho completo vai em outputPath. Linhas 167-199 \[L\] Comando em background notifica a sessão via mensagem sintética ao terminar. Linhas 324-375 \[S\] Antes do spawn, ShellPermissions.requests deriva permissões do comando/cwd/política e cada uma é assertada; cwd revalidado após aprovação. Linhas 436-439,463 \[L\] Timeout 0 ca | C (R05, R18) |
| `packages/core/src/tool/plugin/skill.ts:51-68` | \[X\] Tool skill resolve a skill, assevera permissão e Skill.prepare empacota instruções+arquivos no contexto sob demanda. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/plugin/subagent.ts:19-28,51-57` | \[X,L\] Subagente sempre roda em background: retorno imediato com sessionID e notificação \<background-result\> a cada idle; instruções proíbem polling. Linhas 118-126 \[L\] Limite de profundidade de subagentes (experimental.subagent\_depth) verificado antes de spawn. Linhas 155-169 \[M\] Follow-up pode trocar agente/modelo da sessão filha (switchAgent/switchModel). Linhas 240-267 \[P,T\] Hook de  | C (R04) |
| `packages/core/src/tool/plugin/todo.ts:31-42` | \[T\] summarize comprime o estado inteiro do todo em uma linha (n/m completed, k in\_progress...) como conteúdo do tool. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/plugin/video-generate.ts:26-84` | \[T,X\] Descrição da tool instrui o modelo ("Only call this when the user asks... videos are slow and expensive", "Never poll"); modelo auto-selecionado com fallback configurado→provider da sessão→primeiro disponível (195-205); permissão generate\_video + edit no path + webfetch em URLs (311-326); job em background com notificação sintética ao fim (151-171). | C (R19) |
| `packages/core/src/tool/plugin/webfetch.ts:69-107,150-168` | \[T,S\] Valida URL http(s) sem credenciais, fragmento removido, permissão por URL e por cada redirect (assertNotDenied), máx 10 redirects, corpo limitado a MAX\_MARKDOWN\_BYTES, rejeita mime não textual/imagem, fallback de User-Agent para Cloudflare 403 challenge. | C (R24): paridade com web_fetch |
| `packages/core/src/tool/plugin/websearch.ts:22-24,52-55,76-156` | \[T,X\] Descrição injeta o ano corrente; tool pinada em codemode quando flag ativa; seleção de provider via formulário com lock, timeout de 1 min, e mapeamento de erros HTTP (429/401) em mensagens específicas. | C (R24, R29) |
| `packages/core/src/tool/plugin/write.ts:47-56` | \[T,X\] Em full\_codemode a tool fica pinned com descrição própria orientando preferir edit em mudanças parciais; permissão edit no nível da tool. | C (R18) |
| `packages/core/src/tool/read-filesystem.ts:12-22,147-160,178-329` | \[T,P\] Paginação de leitura: MAX\_READ\_LINES=2000, MAX\_READ\_BYTES=50KiB, clamp de linha em 2000 chars, mídia até 20MiB (png/jpeg/gif/webp/pdf), detecção de binário por NUL, offset negativo lê cauda de 100 linhas, diretório paginado com next. | C (R08) |
| `packages/core/src/tool/runtime.ts:10-19` | \[T,C\] Codecs de JSON Schema cacheados em WeakMap por objeto de schema (sem Effect Cache, para não reter fibers); schema compilado uma vez. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/runtime.ts:101-111` | \[T\] Erro de input formata até 5 issues, com caminho e args enviados, e instrui a chamar de novo. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/runtime.ts:191-223` | \[T,C\] flattenAllOf remove o range safe-integer que o Effect põe em Schema.Int e achata allOf só quando não há colisão de chaves, para o schema da tool não mudar e estourar o cache de prompt. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/runtime.ts:199-222` | \[T,C\] inlineLocalReferences expande $defs acíclicos, mantém $ref recursivo, e dropDefinitionsIfResolved remove $defs não usados. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/runtime.ts:22-38,101-113,187-201,203-226` | \[T,C\] Overrides de codemode por tool (input/output/description); JSON Schema normalizado para preservar prompt cache: remove bounds safe-integer de Schema.Int e inline $refs locais; erros de input limitados a 5 issues + args serializados; erros de plugin normalizados para Tool.Error na fronteira. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/runtime.ts:44-56` | \[T,L\] Erros não tipados de plugin viram Tool.Error na fronteira, para não deixar chamada sem liquidar. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/search.ts:21-34` | \[T\] bounded busca limit+1 para detectar truncamento sem segunda busca, com timeout de FileSystem.DEFAULT\_SEARCH\_TIMEOUT\_MS. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/search.ts:8-34` | \[T\] Busca indisponível sem ripgrep; helper bounded busca limit+1 e reporta truncated sem segunda busca, com timeout padrão. | C (R27): tools já presentes no Nycode |
| `packages/core/src/tool/todowrite.txt:1-7` | \[T\] Instruções da tool todowrite: usar em tarefas com 3+ passos, lista completa a cada chamada, só chamar quando muda. | C (R27): tools já presentes no Nycode |
| `packages/core/src/v1/config/agent.ts:14-38,45-60` | \[M,X\] Config de agente: model+variant, temperature/top\_p, prompt (system), steps máximo de iterações, permissões por tool; normalização funde tools booleanos em regras permission (write/patch→edit) e aceita chaves desconhecidas em options. | C (R36): migração da V1 |
| `packages/core/src/v1/config/mcp.ts:20-25,53-64` | \[X\] Config MCP expõe codemode (default true) e timeouts de startup/catálogo/execução; OAuth com callbackPort/redirectUri. | C (R36): migração da V1 |
| `packages/core/src/v1/config/migrate.ts:28-41,87-117,120-265` | \[M,X\] Migração v1→v2: renomeia ações de permissão (write/patch/apply\_patch→edit, task→subagent, bash→shell, experimental\_\*\_generate→generate\_\*), timeout MCP único→três fases, setCacheKey→supportsPromptCacheKey, tiers de custo \>200k, variants e limites de modelo. | C (R36): migração da V1 |
| `packages/core/src/v1/config/permission.ts:8-19,27-40` | \[S\] Permissões last-match-wins: objetos decodificam para entradas preservando ordem de chaves; question/websearch/doom\_loop aceitam só ação simples. | C (R36): migração da V1 |
| `packages/core/src/v1/config/provider-options.ts:36-59` | \[M\] COMPATIBLE\_KEYS separa opções que viram settings de provider vs. body verbatim da request (reasoningEffort, textVerbosity, strictJsonSchema, extraBody...). | C (R36): migração da V1 |
| `packages/core/src/v1/config/provider.ts:8-75,85-110` | \[M,C\] Schema de modelo: reasoning, temperature, tool\_call, interleaved, custo com cache\_read/write e tier \>200k, limites context/input/output, modalidades, variants com disabled; provider: whitelist/blacklist, timeouts, setCacheKey (promptCacheKey). | C (R36): migração da V1 |
| `packages/core/src/variant.ts:29-66,70-481,614-699` | \[M\] Resolve variantes de reasoning por pacote/protocolo: effort/toggle/budget\_tokens mapeados para settings/body específicos de cada provider (Anthropic adaptive/manual por versão do Claude, OpenAI responses com include encrypted reasoning, Gemini thinkingLevel, Bedrock, SAP, GitLab, gateways); budgets calculados sob o limite de output do modelo. | C (R35) |
| `packages/core/src/vcs.ts:229-253` | \[S\] Vcs.diff impõe MAX\_TOTAL\_PATCH\_BYTES (10 MB): após somar bytes dos patches, os que estouram o teto viram emptyPatch(file), limitando o volume de diff entregue a consumidores/modelo. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/vcs/patch.ts:6-8` | \[S\] Constantes PATCH\_CONTEXT\_LINES/MAX\_PATCH\_BYTES/MAX\_TOTAL\_PATCH\_BYTES e splitGitPatch, que descarta o chunk final parcial quando o patch veio truncado — truncamento seguro de diffs antes de virar contexto. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/voice.ts:75-83` | \[M\] Fallback de provider: sem credencial local, GPT-Live cai para o provider hospedado opencode (opencode.ai/inference/openai/v1); sessionAccess escolhe apiKey/baseURL/headers conforme tipo de credencial. | C (R19) |
| `packages/core/src/websearch.ts:144-157` | \[M\] Seleção "random" de provider com afinidade por sessão (preferred map): mantém o mesmo provider dentro da query/sessão e só troca em cooldown ou falha. | C (R24, R29) |
| `packages/core/src/websearch.ts:201-221` | \[T\] Loop de retry de websearch: em HTTP 429 com choice === "random", calcula cooldown via header retry-after (default 60s) e tenta outro provider até esgotar os disponíveis. | C (R24, R29) |
| `packages/core/src/wellknown.ts:121-139` | \[S\] Cache de manifest no KV: origem inalcançável reutiliza o último manifest gravado, mantendo remote\_config funcional após restart. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/wellknown.ts:85-105` | \[X,S\] resolveEntry busca remote\_config de /.well-known/opencode, substituindo {env:NOME} por variables/process.env na URL e headers, e mescla config local + remota. | C (R36): infraestrutura do core (efeitos, localização, config, provedores, git) |
| `packages/core/src/workspace.ts:145-153` | \[S\] Drivers de workspace recebem Identity restrita: expõe publicKey/sign, mas seed() sempre falha com InvalidKey — credencial de menor privilégio para plugins. | C (R21) |
| `packages/core/src/worktree.ts:236-253` | \[S\] Após criar worktree, executa commands.start do projeto via bash -lc no novo diretório com env OPENCODE\_WORKTREE\_BASE/OPENCODE\_WORKTREE\_PATH — hook de inicialização configurável por projeto. | C (R21) |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/core/drizzle.config.ts` | 10 | `})` | Config do drizzle-kit apontando banco local | U | N |
| `packages/core/script/build.ts` | 44 | `if (!result.success) throw new AggregateEr` | Script de build do core (bundles + snapshot de modelos) | C,U | S |
| `packages/core/script/fix-node-pty.ts` | 28 | `}` | Corrige permissões do spawn-helper do node-pty | U | N |
| `packages/core/script/generate-api-skill.ts` | 361 | `}` | Gera skill opencode com referência da API HTTP a partir do OpenAPI | X,P | S |
| `packages/core/script/migration.ts` | 216 | `}` | Gera/check de migrações SQLite e código de registry | S,U | N |
| `packages/core/script/models-snapshot.ts` | 82 | `}` | Fetch/trim/valida catálogo models.dev para bundling | M,C | S |
| `packages/core/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir, ".."` | Script que chama empacotador do core | U | N |
| `packages/core/script/snapshot-parity-compare.ts` | 22 | `console.log(divergent ? '${divergent} dive` | Compara saídas JSON do corpus de paridade de snapshots | S | N |
| `packages/core/script/snapshot-parity-run.sh` | 20 | `exit $status` | Roda corpus de paridade sob variantes de config Git | S,U | N |
| `packages/core/script/snapshot-parity.ts` | 710 | `await Bun.write(outputFile!, JSON.stringi` | Corpus diferencial de cenários para o engine de snapshots | S | S |
| `packages/core/script/test.ts` | 53 | `process.exitCode = result` | Wrapper de bun test com HOME isolado e env sem segredos | S | S |
| `packages/core/script/update-models-snapshot.ts` | 14 | `console.log('Wrote ${snapshot.providers} pr` | Atualiza snapshot.txt do catálogo models.dev | M,C | N |
| `packages/core/script/wellknown-server.ts` | 112 | `console.log('Test with: bun run dev auth` | Fixture de servidor .well-known para testes de auth/config | M,S | S |
| `packages/core/src/account/sql.ts` | 36 | `)` | Tabelas Drizzle de contas e tokens OAuth | S | N |
| `packages/core/src/agent.ts` | 115 | `export const node = makeLocationNode({` | Registry de agentes e seleção do agente default | P | S |
| `packages/core/src/aisdk-native.ts` | 397 | `const decode = Schema.decodeUnknownSync(Legacy)` | Reescreve specifier npm de provider para pacote nativo e traduz settings | M,X | S |
| `packages/core/src/aisdk.ts` | 1063 | `export const node = makeLocationNode({` | Ponte AISDK: prompt/tools, fetch com timeouts/TLS, stream SSE→LLMEvent | P,T,M,L | S |
| `packages/core/src/app.ts` | 31 | `export const node = configured()` | Info da app (nome/versão/canal) e user-agent | M,U | N |
| `packages/core/src/artifact.ts` | 617 | `}` | Serviço de artefatos HTML publicados via providers e filesystem local | X,P,S | S |
| `packages/core/src/automation.ts` | 1292 | `})` | Agendador de automações cron/evento/shell/código com permissões e líder | L,X,S | S |
| `packages/core/src/automation/author.ts` | 10 | `}` | Confere se invocação pertence ao agente atual da sessão | S | N |
| `packages/core/src/automation/code.ts` | 262 | `)` | Executa ações code-mode com scan de permissões, limites e unattended | X,S,L | S |
| `packages/core/src/automation/event.ts` | 35 | `'${text}\n\nExternal MCP event (untruste` | Encapsula evento MCP externo como dado não confiável no prompt | P | S |
| `packages/core/src/automation/shell.ts` | 82 | `})` | Autoriza e inicia comandos shell fixos de automações | S | S |
| `packages/core/src/automation/sql.ts` | 50 | `)` | Schema Drizzle da tabela automation | U | N |
| `packages/core/src/blob-store.ts` | 115 | `})` | Store de blobs em disco com sniff de MIME e retenção de 7 dias | P,S | S |
| `packages/core/src/bus.ts` | 909 | `export const node = configured()` | Barramento de eventos durável com log ordenado, replay e rotas | L,S | S |
| `packages/core/src/codemode/api.ts` | 40 | `}` | Valida URLs opencode:///api e service de fetch para Code Mode | X,S | S |
| `packages/core/src/codemode/bun.ts` | 552 | `}` | APIs Bun.file/write/Glob no runtime Code Mode com permissões | X,T,S | S |
| `packages/core/src/codemode/catalog.ts` | 177 | `}` | Sumário do catálogo de tools com orçamento de tokens | P,T,C | S |
| `packages/core/src/codemode/diffs.ts` | 134 | `})` | Coleta mudanças de arquivo de um programa, com limites | T,C | S |
| `packages/core/src/codemode/execution.ts` | 9 | `) {}` | Serviço Effect com contexto da chamada execute | X | N |
| `packages/core/src/codemode/fetch.ts` | 172 | `}` | fetch global com permissões, redirects checados, timeout | S,T,X | S |
| `packages/core/src/codemode/instructions.ts` | 169 | `})` | Prompt Code Mode e updates incrementais do catálogo | P,X,T | S |
| `packages/core/src/codemode/job.ts` | 144 | `})` | Scripts execute como jobs background com notificação | L,X,T | S |
| `packages/core/src/codemode/path.ts` | 45 | `})` | Global path resolvido ao diretório da sessão | X | S |
| `packages/core/src/codemode/tool.ts` | 570 | `}` | Tool execute: runtime JS, catálogo, progresso, saída | T,X,L,C | S |
| `packages/core/src/command.ts` | 109 | `}` | Registro e execução de comandos nomeados da sessão | X | S |
| `packages/core/src/config.ts` | 574 | `}` | Camada de config: precedência, watch, reload, policies | M,S,X | S |
| `packages/core/src/config/discovery.ts` | 179 | `})` | Descoberta de fontes de config e dirs de agentes | P,X | S |
| `packages/core/src/config/integration.ts` | 134 | `}` | Documento de config remoto allow-list sem credenciais | M,S | S |
| `packages/core/src/config/managed.ts` | 6 | `export class Document extends Config.Doc` | Tipo de documento de configuração gerenciada | S | N |
| `packages/core/src/config/markdown.ts` | 123 | `}` | Parse de frontmatter YAML com sanitize p/ outros agentes | P | S |
| `packages/core/src/config/normalize.ts` | 870 | `}` | Normaliza e migra configuração legada para o formato nativo | P,T,L,C,M,X,S | S |
| `packages/core/src/config/plugin/agent.ts` | 192 | `})` | Carrega agentes de arquivos markdown com frontmatter, permissões e prompt | P,X,S | S |
| `packages/core/src/config/plugin/command.ts` | 229 | `const shellRegex = /!'([^']+)'/g` | Comandos markdown com template, argumentos, shell e subagente | P,X,L,M | S |
| `packages/core/src/config/plugin/compaction.ts` | 27 | `})` | Aplica configuração de compactação (auto, buffer, keep) às sessões | L,C | S |
| `packages/core/src/config/plugin/compatibility.ts` | 94 | `}` | Carrega skills de diretórios .claude/.agents com watcher | X,P | S |
| `packages/core/src/config/plugin/entry-observer.ts` | 79 | `}` | Observa mudanças de config e recarrega entradas com debounce | U | N |
| `packages/core/src/config/plugin/formatter.ts` | 76 | `}` | Resolve configuração de formatadores de código | U | N |
| `packages/core/src/config/plugin/image.ts` | 29 | `})` | Configura redimensionamento e limite de imagens enviadas ao modelo | P | S |
| `packages/core/src/config/plugin/instruction.ts` | 260 | `}` | Descobre arquivos de instrução globais/projeto e URLs configuradas | P | S |
| `packages/core/src/config/plugin/location-watcher.ts` | 22 | `})` | Aplica padrões ignore do watcher de arquivos | U | N |
| `packages/core/src/config/plugin/mcp.ts` | 57 | `})` | Registra servidores MCP da config com merge de timeouts | X,M | S |
| `packages/core/src/config/plugin/policy.ts` | 117 | `})` | Aplica políticas gerenciadas negando providers, MCP, skills e tools | S,T,X,M | S |
| `packages/core/src/config/plugin/provider.ts` | 274 | `}` | Sobrepõe providers e modelos: headers, body, variantes, custo | M,C | S |
| `packages/core/src/config/plugin/reference.ts` | 67 | `}` | Registra referências locais/git para menções @ na config | P,X | S |
| `packages/core/src/config/plugin/session-search.ts` | 21 | `})` | Inicia build de busca FTS de sessões atrás de flag | U | N |
| `packages/core/src/config/plugin/shell.ts` | 20 | `})` | Configura o shell usado para comandos | U | N |
| `packages/core/src/config/plugin/skill-file.ts` | 62 | `}` | Faz parse de SKILL.md e frontmatter com flags de invocação | X,P | S |
| `packages/core/src/config/plugin/skill-scan.ts` | 46 | `})` | Varre diretórios até profundidade 6 procurando SKILL.md | X | S |
| `packages/core/src/config/plugin/skill.ts` | 202 | `})` | Carrega skills de diretórios e URLs com watchers e dedupe | X,P | S |
| `packages/core/src/config/plugin/snapshot.ts` | 21 | `})` | Encaminha configuração de snapshots para o serviço | S | N |
| `packages/core/src/config/plugin/source.ts` | 194 | `})` | Descobre e vigia plugins locais configurados e auto-descobertos | X | S |
| `packages/core/src/config/plugin/tool-output.ts` | 24 | `})` | Configura limites de linhas e bytes da saída de tools | T,C | S |
| `packages/core/src/config/plugin/websearch.ts` | 19 | `})` | Define provider padrão ou desativa websearch | M,X | N |
| `packages/core/src/config/plugin/worktree.ts` | 35 | `})` | Configura diretório base de worktrees | S | N |
| `packages/core/src/config/variable.ts` | 84 | `})` | Substitui {env:VAR} e {file:path} no texto de configuração | S | S |
| `packages/core/src/config/watch.ts` | 73 | `}` | Calcula quais arquivos alimentam a config e plano de watches | U | N |
| `packages/core/src/console-access.ts` | 22 | `}` | Resolve servidor e headers de auth do console OpenCode | U | N |
| `packages/core/src/credential.ts` | 350 | `export const node = makeGlobalNode({ serv` | Armazena credenciais com refresh OAuth travado e seleção ativa | S,M | S |
| `packages/core/src/credential/sql.ts` | 14 | `})` | Define tabela SQLite de credenciais | U | N |
| `packages/core/src/database/batch.ts` | 21 | `export const insertBatches = <T>(table:` | divide inserts para respeitar limite de 100 parâmetros | U | N |
| `packages/core/src/database/database.ts` | 126 | `export const node = configured({ path: ":` | serviço SQLite Effect: pragmas, migrações, permissões 0600 | L,S | S |
| `packages/core/src/database/drizzle.ts` | 1 | `export * from "./drizzle/index.js"` | re-export do módulo drizzle | U | N |
| `packages/core/src/database/drizzle/effect-sqlite/driver.ts` | 78 | `) => make(config).pipe(Effect.provide(De` | constrói EffectSQLiteDatabase sobre SqlClient Effect | U | N |
| `packages/core/src/database/drizzle/effect-sqlite/index.ts` | 4 | `export * from "./session.js"` | re-export driver e session | U | N |
| `packages/core/src/database/drizzle/effect-sqlite/session.ts` | 156 | `}` | sessão Drizzle sobre SqlClient com transações nativas | U | N |
| `packages/core/src/database/drizzle/index.ts` | 5 | `export * as EffectDrizzleSqlite from "./i` | re-exports do driver e session | U | N |
| `packages/core/src/database/drizzle/internal/drizzle-utils.ts` | 147 | `export type { JoinNullability }` | utilitários internos de query/mapeamento Drizzle | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/count.ts` | 58 | `applyEffectWrapper(SQLiteEffectCountB` | builder de count() com subquery SQL | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/db.ts` | 243 | `export type AnySQLiteEffectSelectBase =` | classe base do banco Drizzle Effect com select/insert/etc | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/delete.ts` | 261 | `applyEffectWrapper(SQLiteEffectDeleteB` | builder de delete com where/limit/returning | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/index.ts` | 10 | `export * from "./update.js"` | re-exports dos builders Effect | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/insert.ts` | 340 | `applyEffectWrapper(SQLiteEffectInsertB` | builder de insert com onConflict e returning | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/query.ts` | 198 | `applyEffectWrapper(SQLiteEffectRelatio` | queries relacionais findMany/findFirst | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/raw.ts` | 49 | `applyEffectWrapper(SQLiteEffectRaw)` | wrapper de SQL cru executável como Effect | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/select.ts` | 278 | `export type AnySQLiteEffectSelect = SQ` | builder de select com cache $withCache | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/session.ts` | 421 | `}` | prepared queries Effect com cache de resultados e mappers JIT | U | N |
| `packages/core/src/database/drizzle/sqlite-core/effect/update.ts` | 402 | `applyEffectWrapper(SQLiteEffectUpdateB` | builder de update com joins, where e returning | U | N |
| `packages/core/src/database/migration.ts` | 155 | `}` | runner de migrações TS com journal e toggle de FKs | L | N |
| `packages/core/src/database/migration/20260127222353_familiar_lady_ursula.ts` | 109 | `export default migration` | migração: cria tabelas project/session/message/part etc | L | N |
| `packages/core/src/database/migration/20260211171708_add_project_commands.ts` | 13 | `export default migration` | migração: coluna commands em project | L | N |
| `packages/core/src/database/migration/20260213144116_wakeful_the_professor.ts` | 25 | `export default migration` | migração: tabela control\_account com tokens | L,S | N |
| `packages/core/src/database/migration/20260225215848_workspace.ts` | 21 | `export default migration` | migração: tabela workspace | L | N |
| `packages/core/src/database/migration/20260227213759_add_session_workspace_id.ts` | 14 | `export default migration` | migração: session.workspace\_id e índice | L | N |
| `packages/core/src/database/migration/20260228203230_blue_harpoon.ts` | 32 | `export default migration` | migração: tabelas account e account\_state com tokens | L,S | N |
| `packages/core/src/database/migration/20260303231226_add_workspace_fields.ts` | 17 | `export default migration` | migração: campos type/name/directory/extra em workspace | L | N |
| `packages/core/src/database/migration/20260309230000_move_org_to_state.ts` | 17 | `export default migration` | migração: move selected\_org\_id para account\_state | L | N |
| `packages/core/src/database/migration/20260312043431_session_message_cursor.ts` | 18 | `export default migration` | migração: recria índices de paginação message/part | L | N |
| `packages/core/src/database/migration/20260323234822_events.ts` | 28 | `export default migration` | migração: tabelas event e event\_sequence (event sourcing) | L | N |
| `packages/core/src/database/migration/20260410174513_workspace-name.ts` | 34 | `export default migration` | migração: recria workspace com coluna name | L | N |
| `packages/core/src/database/migration/20260413175956_chief_energizer.ts` | 26 | `export default migration` | migração: tabela session\_entry com índices | L | N |
| `packages/core/src/database/migration/20260423070820_add_icon_url_override.ts` | 16 | `export default migration` | migração: coluna icon\_url\_override em project | L | N |
| `packages/core/src/database/migration/20260427172553_slow_nightmare.ts` | 32 | `export default migration` | migração: renomeia session\_entry para session\_message | L | N |
| `packages/core/src/database/migration/20260428004200_add_session_path.ts` | 13 | `export default migration` | migração: coluna path em session | L | N |
| `packages/core/src/database/migration/20260501142318_next_venus.ts` | 14 | `export default migration` | migração: colunas agent e model em session | L,M | S |
| `packages/core/src/database/migration/20260504145000_add_sync_owner.ts` | 13 | `export default migration` | migração: owner\_id em event\_sequence | L | N |
| `packages/core/src/database/migration/20260507164347_add_workspace_time.ts` | 13 | `export default migration` | migração: coluna time\_used em workspace | L | N |
| `packages/core/src/database/migration/20260510033149_session_usage.ts` | 58 | `export default migration` | migração: custo e tokens (incl. cache) agregados por sessão | L,C | S |
| `packages/core/src/database/migration/20260511000411_data_migration_state.ts` | 18 | `export default migration` | migração: tabela data\_migration (journal de dados) | L | N |
| `packages/core/src/database/migration/20260511173437_session-metadata.ts` | 18 | `export default migration` | migração: coluna metadata em session, idempotente | L | N |
| `packages/core/src/database/migration/20260601010001_normalize_storage_paths.ts` | 24 | `export default migration` | migração: normaliza barras de caminho Windows para POSIX | L | N |
| `packages/core/src/database/migration/20260601202201_amazing_prowler.ts` | 13 | `export default migration` | migração: dropa tabela permission antiga | L | N |
| `packages/core/src/database/migration/20260602002951_lowly_union_jack.ts` | 26 | `export default migration` | migração: recria permission com action/resource por projeto | L,S | S |
| `packages/core/src/database/migration/20260602182828_add_project_directories.ts` | 22 | `export default migration` | migração: tabela project\_directory | L | N |
| `packages/core/src/database/migration/20260603001617_session_message_projection_indexes.ts` | 21 | `export default migration` | migração: índices de projeção session\_message e event | L | N |
| `packages/core/src/database/migration/20260603040000_session_message_projection_order.ts` | 21 | `export default migration` | migração: coluna seq ordena projeção session\_message | L | N |
| `packages/core/src/database/migration/20260603141458_session_input_inbox.ts` | 27 | `export default migration` | migração: inbox durável session\_input com delivery e promoted\_seq | L | S |
| `packages/core/src/database/migration/20260603160727_jittery_ezekiel_stane.ts` | 22 | `export default migration` | migração: índices event e session\_input | L | N |
| `packages/core/src/database/migration/20260604172448_event_sourced_session_input.ts` | 49 | `export default migration` | migração: session\_input event-sourced com admitted/promoted seq | L | S |
| `packages/core/src/database/migration/20260605003541_add_session_context_snapshot.ts` | 23 | `export default migration` | migração: session\_context\_epoch com baseline/snapshot por sessão | L,P | S |
| `packages/core/src/database/migration/20260605042240_add_context_epoch_agent.ts` | 13 | `export default migration` | migração: coluna agent em session\_context\_epoch | L | N |
| `packages/core/src/database/migration/20260611035744_credential.ts` | 27 | `export default migration` | migração: tabela credential com valor e flag active | S | S |
| `packages/core/src/database/migration/20260611192811_lush_chimera.ts` | 27 | `export default migration` | migração: recria credential com integration/connector/method | S | N |
| `packages/core/src/database/migration/20260612174303_project_dir_strategy.ts` | 31 | `export default migration` | migração: coluna strategy em project\_directory | L | N |
| `packages/core/src/database/migration/20260622142730_simplify_session_context_epoch.ts` | 15 | `export default migration` | migração: remove colunas agent/replacement\_seq/revision | L | N |
| `packages/core/src/database/migration/20260622170816_reset_v2_session_state.ts` | 17 | `export default migration` | migração: apaga estado v2 de sessão/eventos/input | L | N |
| `packages/core/src/database/migration/20260622202450_simplify_session_input.ts` | 19 | `export default migration` | migração: limpa estado v2 e workspaces | L | N |
| `packages/core/src/database/migration/20260804233008_loose_psylocke.ts` | 173 | `export default migration` | Migração V2: recria tabelas session/inbox/instructions | U | N |
| `packages/core/src/database/migration/20260805200742_import_legacy_credentials.ts` | 109 | `}` | Migração importa credenciais do auth.json legado | S | S |
| `packages/core/src/database/migration/20260808023530_workspace_domain.ts` | 22 | `export default migration` | Recria tabela workspace com provider/binding | U | N |
| `packages/core/src/database/migration/20260811161259_execution_claim_attempts.ts` | 13 | `export default migration` | Adiciona coluna resume\_attempts a session\_v2 | U | N |
| `packages/core/src/database/migration/20260812181746_session_inbox.ts` | 30 | `export default migration` | Cria tabela session\_inbox com índices | U | N |
| `packages/core/src/database/migration/20260812213948_worktree.ts` | 35 | `export default migration` | Cria tabela worktree migrando project\_directory | U | N |
| `packages/core/src/database/migration/20260819222447_session_viewed_state.ts` | 15 | `export default migration` | Adiciona colunas idle/viewed a session\_v2 | U | N |
| `packages/core/src/database/migration/20260823191254_nullable_workspace_binding.ts` | 27 | `export default migration` | Torna workspace.binding nullable via recriação | U | N |
| `packages/core/src/database/migration/20260910120000_clear_v1_session_permission.ts` | 13 | `export default migration` | Zera permission de sessões V1 migradas | U | N |
| `packages/core/src/database/migration/20260923013825_project_time_active.ts` | 14 | `export default migration` | Adiciona project.time\_active inicializado | U | N |
| `packages/core/src/database/migration/20261007190000_azure_cli_external_credential.ts` | 21 | `export default migration` | Converte credencial Azure CLI OAuth em external | S | S |
| `packages/core/src/database/migration/20261010180456_project_time_archived.ts` | 13 | `export default migration` | Adiciona project.time\_archived | U | N |
| `packages/core/src/database/migration/20261024002554_session_allowance.ts` | 13 | `export default migration` | Adiciona session\_v2.allowance real | U | N |
| `packages/core/src/database/migration/20261024175301_drop_session_allowance.ts` | 13 | `export default migration` | Remove coluna allowance de session\_v2 | U | N |
| `packages/core/src/database/migration/20261025123711_blob.ts` | 36 | `export default migration` | Cria tabelas blob e blob\_ref para anexos | U | N |
| `packages/core/src/database/migration/20261025154125_drop_session_pending.ts` | 16 | `export default migration` | Remove tabela session\_pending e índices | U | N |
| `packages/core/src/database/migration/20261026223005_schedule.ts` | 38 | `export default migration` | Cria tabela schedule de prompts agendados | L | S |
| `packages/core/src/database/migration/20261029002625_session_part.ts` | 30 | `export default migration` | Cria tabela session\_part normalizando partes de mensagem | U | N |
| `packages/core/src/database/migration/20261029073502_session_time_busy.ts` | 13 | `export default migration` | Adiciona session\_v2.time\_busy | U | N |
| `packages/core/src/database/migration/20261029165540_schedule_checks.ts` | 16 | `export default migration` | Adiciona check/failures/state a schedule | L | S |
| `packages/core/src/database/migration/20261030054400_job.ts` | 60 | `export default migration` | Cria tabela job migrando jobs background do kv | L | S |
| `packages/core/src/database/migration/20261116043204_automation.ts` | 83 | `export default migration` | Cria automation substituindo schedule | L | S |
| `packages/core/src/database/migration/20261116181958_automation_event_position.ts` | 13 | `export default migration` | Adiciona automation.event\_position | L | S |
| `packages/core/src/database/migration/20261116213417_automation_active_index.ts` | 16 | `export default migration` | Troca índice parcial due por active em automation | U | N |
| `packages/core/src/database/migration/20261119211416_machine.ts` | 18 | `export default migration` | Cria tabela machine (id, time\_created) | U | N |
| `packages/core/src/database/migration/20261120004954_machine-key.ts` | 14 | `export default migration` | Adiciona coluna key única a machine | S | N |
| `packages/core/src/database/path.ts` | 98 | `})` | Colunas Drizzle que normalizam/validam paths absolutos | U | N |
| `packages/core/src/database/schema.sql.ts` | 10 | `}` | Helper Timestamps time\_created/time\_updated | U | N |
| `packages/core/src/database/sqlite.bun.ts` | 17 | `export const resultCode = (cause: unknow` | Adaptador SQLite para Bun | U | N |
| `packages/core/src/database/sqlite.node.ts` | 25 | `)` | Flags e camada SQLite para node:sqlite | U | N |
| `packages/core/src/database/sqlite.workerd.ts` | 227 | `export const resultCode = (_cause: unkno` | Adaptador SQLite para workerd | U | N |
| `packages/core/src/database/storage-failure.ts` | 45 | `}` | Mapeia códigos SQLite para mensagens de falha de storage | U | N |
| `packages/core/src/database/v1-migration.bun.ts` | 1234 | `}` | Migração V1→V2: projeta mensagens, tools e compactions | P,T,L,C | S |
| `packages/core/src/database/v1-migration.noop.ts` | 11 | `}` | Stub noop da migração V1 | U | N |
| `packages/core/src/database/v1-migration.ts` | 2 | `export * from "#v1-migration"` | Reexport condicional da migração V1 | U | N |
| `packages/core/src/effect/app-node-builder.ts` | 30 | `export * as AppNodeBuilder from "./app-n` | Monta o grafo de camadas do app | U | N |
| `packages/core/src/effect/app-node-platform.ts` | 71 | `export * as LayerNodePlatform from "./ap` | Grafo de plataforma: fetch sem timeout do Bun e certificado de cliente | M,S | S |
| `packages/core/src/effect/client-tls/client-tls.bun.ts` | 8 | `export * as ClientTls from "./client-tls` | Certificado de cliente pelo fetch do Bun | S | N |
| `packages/core/src/effect/client-tls/client-tls.node.ts` | 17 | `export * as ClientTls from "./client-tls` | Certificado de cliente pelo undici no Node | S | N |
| `packages/core/src/effect/client-tls/client-tls.ts` | 12 | `}` | Tipos Tls e Sender de certificado cliente | M,S | N |
| `packages/core/src/effect/client-tls/client-tls.workerd.ts` | 8 | `export * as ClientTls from "./client-tls` | Certificado de cliente indisponível no workerd | S | N |
| `packages/core/src/effect/keyed-mutex.ts` | 45 | `export const make = <Key>(): Effect.Effe` | Mutex em memória por chave | L | S |
| `packages/core/src/effect/websocket-constructor.ts` | 81 | `export const WebSocketConstructor` | WebSocket com proxy HTTP/WS e NO\_PROXY | U | N |
| `packages/core/src/environment/driver.ts` | 68 | `}` | Driver lazy de execução/arquivos de backend | U | N |
| `packages/core/src/environment/environment.ts` | 152 | `export * as EnvironmentService` | Abstração Environment local/workspace/remoto | U | N |
| `packages/core/src/environment/environments.ts` | 78 | `})` | Resolve ambientes local, máquina ou sandbox | T | S |
| `packages/core/src/environment/exec-defaults.ts` | 200 | `export * as EnvironmentExecDefaults` | Files via scripts sh com protocolo de exit codes | T,S | S |
| `packages/core/src/environment/files.ts` | 79 | `export * as EnvironmentFiles from "./fil` | Contrato de arquivos do ambiente, com limites | T | S |
| `packages/core/src/environment/index.ts` | 34 | `} from "./environment.js"` | Reexporta a API de ambiente | U | N |
| `packages/core/src/environment/local.ts` | 101 | `export * as EnvironmentLocal from "./loc` | Driver de arquivos do host local (node:fs) | U | N |
| `packages/core/src/environment/memory.ts` | 186 | `export * as EnvironmentMemory from "./me` | Driver de arquivos em memória | U | N |
| `packages/core/src/environment/path.ts` | 68 | `export const local = (path: string) => (` | Caminhos de ambiente env:/caminho e seus erros | T | S |
| `packages/core/src/environment/unavailable.ts` | 17 | `export * as EnvironmentUnavailable from "` | Spawner Effect que falha sem plano de execução | U | N |
| `packages/core/src/event-logger.ts` | 19 | `export const node = makeGlobalNode({ name:` | Logger de eventos de config via bus | U | N |
| `packages/core/src/event/sql.ts` | 26 | `)` | Schema Drizzle das tabelas de eventos | U | N |
| `packages/core/src/file-access.ts` | 352 | `})` | Resolução de paths, autorização externa e permissões | S | S |
| `packages/core/src/file-mutation.ts` | 194 | `// TODO: Define crash recovery and idemp` | Mutação de arquivos com locks, BOM e guarda UTF-8 | S,T | S |
| `packages/core/src/file-retention.ts` | 23 | `})` | Limpeza de arquivos antigos por mtime | U | N |
| `packages/core/src/file-write.ts` | 110 | `})` | Escrita de arquivo com aprovação de edição e formatação | S,T | S |
| `packages/core/src/filesystem.ts` | 270 | `})` | Serviço filesystem: read/list/find/write com confinamento | S,T | S |
| `packages/core/src/filesystem/fff.bun.ts` | 15 | `export * as Fff from "./fff.bun.js"` | Binding do FileFinder para runtime Bun | U | N |
| `packages/core/src/filesystem/fff.node.ts` | 12 | `export * as Fff from "./fff.node.js"` | Binding do FileFinder para Node com fallback | U | N |
| `packages/core/src/filesystem/fff.ts` | 67 | `}` | Tipos e bind do backend de busca FileFinder | T | N |
| `packages/core/src/filesystem/fff.workerd.ts` | 12 | `export * as Fff from "./fff.workerd.js"` | Stub workerd: FileFinder indisponível | U | N |
| `packages/core/src/filesystem/file-watch.ts` | 164 | `export const node = configured()` | Watch de arquivos com TTL 24h e teto por location | U | N |
| `packages/core/src/filesystem/location-watcher-policy.ts` | 64 | `export const node = makeLocationNode({ se` | Política de ignore compartilhada dos watchers | U | N |
| `packages/core/src/filesystem/location-watcher.ts` | 108 | `})` | Observa HEAD do Git ou do Mercurial e publica mudanças | U | N |
| `packages/core/src/filesystem/protected.ts` | 31 | `export * as Protected from "./protected.` | Diretórios sensíveis do home excluídos de scans | S | S |
| `packages/core/src/filesystem/search.ts` | 251 | `export const node = configured()` | Busca fuzzy de arquivos via ripgrep ou fff | T | S |
| `packages/core/src/filesystem/watcher-binding.ts` | 14 | `}` | Carregamento lazy do binding nativo do watcher | U | N |
| `packages/core/src/filesystem/watcher.ts` | 282 | `}` | Watch de FS compartilhado via RcMap e PubSub | U | N |
| `packages/core/src/flag.ts` | 64 | `export const enabled = (key: Key) => Ser` | Serviço de feature flags por location | U | N |
| `packages/core/src/flag/resolve.ts` | 66 | `}` | Precedência env\>config\>default na resolução de flags | U | S |
| `packages/core/src/form.ts` | 370 | `}` | Formulários interativos com validação e resposta bloqueante | L | S |
| `packages/core/src/formatter.ts` | 108 | `})` | Executa formatters externos após escrita de arquivo | T | S |
| `packages/core/src/formatter/builtins.ts` | 294 | `}` | Catálogo de formatters built-in por linguagem | U | N |
| `packages/core/src/generate.ts` | 397 | `})` | Geração texto/imagem/decisão/vídeo com retry e erros tipados | L,M | S |
| `packages/core/src/git.ts` | 1609 | `}` | serviço Git de snapshots: discover, clone, worktrees, index, tree diff/restore, pack | S | S |
| `packages/core/src/github-copilot/models.ts` | 289 | `}` | catálogo remoto de modelos Copilot derivado em Model.Info com custo, limites e variants | M,C | S |
| `packages/core/src/image.ts` | 95 | `export const node = makeLocationNode({ s` | serviço de normalização de imagens com limites configuráveis | P | S |
| `packages/core/src/image/notice.ts` | 8 | `}` | notice de job de imagem em background renderizado para a sessão | P | S |
| `packages/core/src/image/photon-normalize.ts` | 148 | `}` | redimensiona/recomprime imagem via photon até caber nos limites | P | S |
| `packages/core/src/image/photon-wasm.bun.ts` | 4 | `export default photonWasm` | resolve caminho do wasm photon no Bun | U | N |
| `packages/core/src/image/photon-wasm.node.ts` | 4 | `createRequire(import.meta.url).resolve("` | resolve caminho do wasm photon no Node | U | N |
| `packages/core/src/image/photon-wasm.workerd.ts` | 4 | `export default ""` | wasm photon indisponível no workerd (string vazia) | U | N |
| `packages/core/src/image/photon-worker.ts` | 26 | `}` | worker thread que executa a normalização photon | U | N |
| `packages/core/src/image/photon.ts` | 156 | `export const make = Effect.succeed(makeW` | worker photon com fallback in-process e idle timeout | U | N |
| `packages/core/src/instance.ts` | 191 | `}` | grafo de dependências dos serviços de uma instância Location | P,X | S |
| `packages/core/src/instance/service.ts` | 21 | `export const node = LayerNode.unbound(Ser` | interface provide() para selecionar serviços por sessão | U | N |
| `packages/core/src/instruction-discovery.ts` | 165 | `}` | descobre AGENTS.md/CLAUDE.md e renderiza updates/diffs de instruções | P | S |
| `packages/core/src/instructions/agent.ts` | 50 | `}` | instruções de agente com textos selected/unselected e changed | P,X | S |
| `packages/core/src/instructions/builtins.ts` | 103 | `export const node = makeLocationNode({ s` | instruções builtin: data e bloco \<env\> do ambiente | P | S |
| `packages/core/src/instructions/index.ts` | 287 | `}` | framework de fontes de instrução com hash, delta e render incremental | P | S |
| `packages/core/src/integration.ts` | 869 | `})` | Registro de integrações, credenciais, OAuth e comandos. | X,S | S |
| `packages/core/src/integration/connection.ts` | 26 | `}` | Chave estável para conexões por credencial ou ambiente. | U | N |
| `packages/core/src/job.ts` | 767 | `export const node = makeGlobalNode({ ser` | Registro durável de jobs e notificações de background. | L,X | S |
| `packages/core/src/job/list.ts` | 160 | `}).pipe(Effect.withSpan("Job.backgroundJ` | Lista jobs em segundo plano (banco e vivos) | L | S |
| `packages/core/src/job/recovery.ts` | 51 | `export type Recovery = typeof RecoverySc` | Schema de recuperação de trabalhos em segundo plano. | L,X | S |
| `packages/core/src/job/sql.ts` | 27 | `)` | Tabela SQLite de jobs recuperáveis e notificações. | U | N |
| `packages/core/src/kv.ts` | 92 | `export const node = makeGlobalNode({ ser` | Armazenamento chave-valor JSON com scan paginado. | U | N |
| `packages/core/src/kv/sql.ts` | 9 | `})` | Tabela SQLite do armazenamento chave-valor. | U | N |
| `packages/core/src/location-activity.ts` | 130 | `})` | Expurga Locations ociosas preservando sessões e jobs ativos. | U,L | N |
| `packages/core/src/location-lifecycle.ts` | 97 | `})` | Encerra permissões, forms e RPC no shutdown da Location. | U,S | N |
| `packages/core/src/location-service-map.ts` | 50 | `export * as LocationServiceMap from "./l` | Normaliza refs e recarrega mapas de serviços por Location. | U | N |
| `packages/core/src/location-services.ts` | 125 | `}` | Monta e invalida grafos de serviços por Location. | U | N |
| `packages/core/src/location.ts` | 44 | `})` | Resolve diretório em projeto e metadados VCS da Location. | U | N |
| `packages/core/src/machine/driver.ts` | 553 | `export * as MachineDriver from "./driver` | Dirige processos e arquivos remotos via worker conectado. | T,S,L | S |
| `packages/core/src/machine/frames.ts` | 133 | `}` | Enquadra, limita e cifra mensagens Noise do link. | S | S |
| `packages/core/src/machine/identity.ts` | 187 | `export const node = makeGlobalNode({ ser` | Gerencia chave Ed25519 persistente da máquina home. | S | S |
| `packages/core/src/machine/index.ts` | 14 | `export { FileCall, FromWorker, Hello, In` | Reexporta driver e tipos do protocolo de máquinas. | U | N |
| `packages/core/src/machine/instructions.ts` | 61 | `export const node = makeLocationNode({ s` | Injeta instruções de máquinas disponíveis no prompt. | P | S |
| `packages/core/src/machine/iroh-binding.ts` | 18 | `export default async (): Promise<Binding` | Carrega preguiçosamente o binding nativo Iroh. | U | N |
| `packages/core/src/machine/iroh.ts` | 157 | `}` | Serve links Iroh com limites de handshake, stall e framing. | S | S |
| `packages/core/src/machine/join.ts` | 54 | `}` | Codifica e valida join strings de pareamento de máquinas. | S | S |
| `packages/core/src/machine/link.ts` | 313 | `const same = (left: Uint8Array, right: U` | Handshake Noise XX e ciclo de vida do link home↔worker | S | S |
| `packages/core/src/machine/machines.ts` | 400 | `export const node = makeGlobalNode({ servi` | Registro de máquinas, convites join e links peer | S,X | S |
| `packages/core/src/machine/noise.ts` | 326 | `createPrivateKey({ key: Buffer.concat([` | Implementação Noise\_XX\_25519\_AESGCM\_SHA256 e cifra | S | S |
| `packages/core/src/machine/sql.ts` | 13 | `)` | Tabela SQLite de máquinas (id, chave, criação) | U | N |
| `packages/core/src/machine/wire.ts` | 180 | `export * as MachineWire from "./wire.js"` | Schemas do protocolo de mensagens home↔worker | X | N |
| `packages/core/src/machine/worker-client.ts` | 276 | `})` | Adaptadores de conexão worker para Environment.Driver | S,U | S |
| `packages/core/src/managed-policy.ts` | 65 | `}` | Políticas gerenciadas: match wildcard e decisão | S | S |
| `packages/core/src/mcp/client.ts` | 1194 | `}` | Cliente MCP: conexão, timeouts, retry, tools, events, skills | X,T,S | S |
| `packages/core/src/mcp/connection.ts` | 294 | `}` | Ciclo de vida de conexão MCP com reconexão e catálogos | X,L | S |
| `packages/core/src/mcp/event-stream.ts` | 34 | `) {}` | Erros e schedule de reabertura de streams MCP Events | X,L | S |
| `packages/core/src/mcp/index.ts` | 1350 | `type ElicitationProperty = McpClient.Elic` | Serviço MCP: conexões, pool, elicitação, instruções, eventos | X,P,L,S | S |
| `packages/core/src/mcp/instructions.ts` | 108 | `export const node = makeLocationNode({ s` | Injeta instruções de servidores MCP no contexto da sessão | P | S |
| `packages/core/src/mcp/oauth.ts` | 665 | `)` | Fluxo OAuth de servidores MCP remotos (refresh, discovery, callback) | S,X | S |
| `packages/core/src/mcp/pool.ts` | 392 | `export const node = makeGlobalNode({ se` | Pool de conexões MCP compartilhadas entre Locations | X,U | N |
| `packages/core/src/mcp/socket-client.ts` | 86 | `}` | Transporte MCP client sobre WebSocket recebida do cliente | X,U | N |
| `packages/core/src/mcp/stdio.ts` | 227 | `})` | Transporte MCP stdio com limites de frame e stderr | X,S | S |
| `packages/core/src/mime.ts` | 75 | `}` | Detecção de MIME por magic bytes e heurística textual | P | S |
| `packages/core/src/modal/models.ts` | 150 | `}` | Catálogo remoto de modelos Modal com custo, limites e variantes | M,C | S |
| `packages/core/src/model-resolver.ts` | 639 | `})` | resolve seleção de modelo/provedor em runtime Effect | M,X | S |
| `packages/core/src/model-retry.ts` | 134 | `})` | política de retry/backoff para chamadas de modelo | L,M | S |
| `packages/core/src/model.ts` | 373 | `export * as Model from "./model.js"` | catálogo de modelos, defaults, free models | M,C | S |
| `packages/core/src/models-dev.ts` | 899 | `export * as ModelsDev from "./models-dev.` | catálogo models.dev: parse, preços, cache, refresh | M,C | S |
| `packages/core/src/models-dev/v1.ts` | 203 | `}` | conversão de catálogo models.dev v1 para v2 | M | S |
| `packages/core/src/oauth/page.ts` | 276 | `const ICON_SPINNER = '<svg class="spinner" v` | páginas HTML auto-contidas do callback OAuth | U | N |
| `packages/core/src/oauth/redirect.ts` | 42 | `export * as OauthRedirect from "./redirect.j` | valida redirect OAuth colado com checagem de state | S | S |
| `packages/core/src/permission.ts` | 419 | `})` | serviço de permissões ask/allow/deny com hooks e saved | T,S | S |
| `packages/core/src/permission/policy.ts` | 240 | `}` | álgebra de políticas override/restrict/fallback e avaliação | T,S | S |
| `packages/core/src/permission/saved.ts` | 140 | `export const node = makeGlobalNode({ servi` | CRUD de permissões "allow always" persistidas | S | S |
| `packages/core/src/permission/sql.ts` | 20 | `)` | tabela drizzle de permissões salvas | S | N |
| `packages/core/src/persistent-pty.ts` | 1 | `export { PersistentPty } from "./persis` | re-export do serviço PersistentPty | U | N |
| `packages/core/src/persistent-pty/binary.bun.ts` | 85 | `}` | instala binário PTY embutido com verificação sha256 | S | S |
| `packages/core/src/persistent-pty/binary.node.ts` | 5 | `}` | resolve binário PTY em Node via env/PATH | U | N |
| `packages/core/src/persistent-pty/binary.workerd.ts` | 5 | `}` | PTY indisponível em workerd | U | N |
| `packages/core/src/persistent-pty/daemon.ts` | 750 | `}` | Cliente/daemon PTY persistente via socket Unix, frames JSON | U | N |
| `packages/core/src/persistent-pty/index.ts` | 661 | `}` | Serviço PTY persistente: create/read/snapshot/attach/pipe | T,U | S |
| `packages/core/src/persistent-pty/pty-binding.ts` | 6 | `export default binding` | Reexporta binding do binário PTY nativo | U | N |
| `packages/core/src/plugin.ts` | 320 | `})` | Runtime de plugins: ativação, fallback, falhas, GUI bundle | X | S |
| `packages/core/src/plugin/agent.ts` | 119 | `})` | Plugin que define agentes built-in e prompts auxiliares | P,X,S | S |
| `packages/core/src/plugin/command.ts` | 113 | `const quoteTrimRegex = /^["']\|["']$/g` | Comandos slash init/review e prompts MCP como comandos | P,X | S |
| `packages/core/src/plugin/command/automation.txt` | 7 | `Reply in one line: what changed and when it runs.` | Prompt do comando /automation | P | S |
| `packages/core/src/plugin/command/initialize.txt` | 65 | `If 'AGENTS.md' already exists at '${path` | Prompt /init para gerar AGENTS.md | P | S |
| `packages/core/src/plugin/command/review.txt` | 100 | `6. AVOID flattery, do not give any comme` | Prompt /review de mudanças git/PR | P | S |
| `packages/core/src/plugin/fork-notice.ts` | 30 | `})` | Injeta aviso sintético em sessões forkadas | P,X | S |
| `packages/core/src/plugin/goal.ts` | 501 | `}` | Plugin /goal: loop idle+juiz, limites, lembretes | L,P,C | S |
| `packages/core/src/plugin/goal/continuation.txt` | 13 | `If you are blocked and need something on` | Prompt de continuação do goal com objetivo não-confiável | P | S |
| `packages/core/src/plugin/goal/judge.txt` | 20 | `- "blocked" only when the assistant cann` | Prompt do revisor/juiz do goal (JSON de veredito) | P | S |
| `packages/core/src/plugin/goal/kickoff.txt` | 13 | `If you are blocked and need something on` | Prompt de kickoff do goal | P | S |
| `packages/core/src/plugin/goal/reminder.txt` | 9 | `</system-update>` | Lembrete curto do objetivo ativo | P | S |
| `packages/core/src/plugin/home-memory.ts` | 155 | `}` | Memória persistente na home + manutenção diária | P,T | S |
| `packages/core/src/plugin/hooks.ts` | 108 | `export const node = makeLocationNode({ service:` | Registro de hooks por domínio com filtro providerID | X,S | S |
| `packages/core/src/plugin/host.ts` | 770 | `return Credential.OAuth.make({ ...value,` | Monta contexto Plugin.Context expondo todos os serviços a plugins | X,S | S |
| `packages/core/src/plugin/identity.ts` | 31 | `})` | Injeta identidade do modelo no system prompt | P | S |
| `packages/core/src/plugin/instance.ts` | 45 | `}` | Binding imutável de plugins por instância do servidor | X | N |
| `packages/core/src/plugin/internal.ts` | 360 | `})` | Registra plugins internos pre/post e grafo de serviços | X | N |
| `packages/core/src/plugin/mcp-codemode-defaults.ts` | 41 | `})` | Ajusta defaults de codemode de servidores MCP conhecidos | X | S |
| `packages/core/src/plugin/mcp-skill.ts` | 171 | `}` | Expõe skills de servidores MCP com leitura preguiçosa verificada | X,S | S |
| `packages/core/src/plugin/models-dev.ts` | 119 | `}` | Filtra catálogo models.dev (deprecados, não-chat, Bedrock) | M | S |
| `packages/core/src/plugin/module.ts` | 186 | `})` | Carrega plugins npm/locais com política e watch de arquivos | X,S | S |
| `packages/core/src/plugin/optimize.ts` | 97 | `}` | Seleciona system prompt otimizado por família de modelo | P | S |
| `packages/core/src/plugin/plan.ts` | 50 | `})` | Agente Plan read-only com permissões e erro reescrito | P,S | S |
| `packages/core/src/plugin/promise.ts` | 3 | `export { fromPromise } from "@opencode/p` | Re-exporta adaptador de plugins Promise para Effect | X | N |
| `packages/core/src/plugin/provider.ts` | 64 | `]` | Lista plugins de providers específicos | M,X | N |
| `packages/core/src/plugin/provider/amazon-bedrock.ts` | 121 | `})` | Descobre credenciais AWS e perfis para Bedrock | M | S |
| `packages/core/src/plugin/provider/azure.ts` | 568 | `}` | Descobre deployments Azure e injeta bearer token nos requests | M,S | S |
| `packages/core/src/plugin/provider/cerebras.ts` | 16 | `})` | Adiciona header de atribuição Cerebras aos providers | M | N |
| `packages/core/src/plugin/provider/chatgpt.ts` | 594 | `}` | OAuth ChatGPT, headers de cache, modelos e retry | M,C,P,S | S |
| `packages/core/src/plugin/provider/claude-agent/aisdk.ts` | 36 | `})` | Hook sdk troca language model do provider claude-agent | M,X | S |
| `packages/core/src/plugin/provider/claude-agent/claude/accounts.ts` | 104 | `}` | Rotaciona contas Claude em rate-limit com buffer de saída | M,L | S |
| `packages/core/src/plugin/provider/claude-agent/claude/agent-sdk.ts` | 1 | `export * from "@anthropic-ai/claude-agent` | Re-exporta SDK Claude Agent | X | N |
| `packages/core/src/plugin/provider/claude-agent/claude/agent-sdk.workerd.ts` | 4 | `throw new Error("The Claude Agent is` | Stub que lança erro no runtime workerd | X,U | N |
| `packages/core/src/plugin/provider/claude-agent/claude/claude-folder-worker.ts` | 10 | `}` | Worker thread executa helpers SDK por CLAUDE\_CONFIG\_DIR | U | N |
| `packages/core/src/plugin/provider/claude-agent/claude/fork.ts` | 34 | `}` | Fork de sessão Claude verificando prefixo copiado | S | S |
| `packages/core/src/plugin/provider/claude-agent/claude/io.ts` | 88 | `}` | Abstrai spawn, env, fork e remove de sessões Claude | S,U | S |
| `packages/core/src/plugin/provider/claude-agent/claude/probe.ts` | 124 | `}` | Probe de login/versão do binário claude e descoberta de contextWindow | M | S |
| `packages/core/src/plugin/provider/claude-agent/claude/query-options.ts` | 143 | `}` | Monta env e Options da query Claude Code com isolamento | M,X | S |
| `packages/core/src/plugin/provider/claude-agent/claude/sdk.ts` | 17 | `}` | Carrega lazy o Claude Agent SDK | U | N |
| `packages/core/src/plugin/provider/claude-agent/claude/session.ts` | 162 | `}` | Wrapper de uma sessão Claude Code: turnos, interrupt, leitura de steps | L | S |
| `packages/core/src/plugin/provider/claude-agent/claude/sessions.ts` | 508 | `}` | Registry de sessões: reuso de processo, fork, continuação de tools | L,S | S |
| `packages/core/src/plugin/provider/claude-agent/claude/status.ts` | 66 | `})` | Estado de login/modelos do provider via SubscriptionRef | M,U | N |
| `packages/core/src/plugin/provider/claude-agent/claude/websearch.ts` | 96 | `}` | Web search relay usando Claude Code com modelo haiku | M,T | S |
| `packages/core/src/plugin/provider/claude-agent/index.ts` | 63 | `export const ClaudeAgentPlugin = make(Cl` | Plugin que registra provider, integração, SDK, hooks | X,U | N |
| `packages/core/src/plugin/provider/claude-agent/instructions.ts` | 54 | `}` | Junta parts system em instruções, removendo date/environment duplicados | P | S |
| `packages/core/src/plugin/provider/claude-agent/integration.ts` | 62 | `}` | Registra método de login externo e mapeia status para needs\_auth | M,U | N |
| `packages/core/src/plugin/provider/claude-agent/language-model/claude-agent-error.ts` | 49 | `}` | Classifica erros/result do SDK em Failure com flag limited e reset | M,L | S |
| `packages/core/src/plugin/provider/claude-agent/language-model/claude-agent-language-model.ts` | 112 | `}` | LanguageModelV3 que roteia stream por kind: primary/branch/utility | M,T,C | S |
| `packages/core/src/plugin/provider/claude-agent/language-model/convert-claude-stream.ts` | 139 | `}` | Converte SDKMessage em stream parts AI SDK com usage e rateLimit | T,C | S |
| `packages/core/src/plugin/provider/claude-agent/language-model/convert-to-claude-message.ts` | 55 | `}` | Serializa prompt em blocos de conteúdo Claude com histórico em tags | P,T | S |
| `packages/core/src/plugin/provider/claude-agent/language-model/request-kind.ts` | 5 | `export const FORK_HEADER = "x-opencode-cla` | Constantes de headers internos de request kind | U | N |
| `packages/core/src/plugin/provider/claude-agent/language-model/system-prompt.ts` | 28 | `}` | Monta system prompt Claude Code com runtime\_info, role e instruções | P | S |
| `packages/core/src/plugin/provider/claude-agent/language-model/usage.ts` | 58 | `}` | Agrega tokens de usage por mensagem incluindo cache read/write | C | S |
| `packages/core/src/plugin/provider/claude-agent/provider.ts` | 178 | `}` | Registra provider Claude Agent: catálogo de modelos, preços, limites | M,C | S |
| `packages/core/src/plugin/provider/claude-agent/session.ts` | 61 | `})` | Hooks de sessão: headers de kind/fork, maxTokens, retry off | L,P | S |
| `packages/core/src/plugin/provider/claude-agent/sync/catch-up.ts` | 21 | `}` | Monta catch-up com bloco \<conversation-checkpoint\> para mensagens perdidas | P,L | S |
| `packages/core/src/plugin/provider/claude-agent/sync/checkpoints.ts` | 41 | `}` | Constrói checkpoints hash→claudeMessageID do histórico do prompt | S,L | S |
| `packages/core/src/plugin/provider/claude-agent/sync/decide.ts` | 58 | `}` | Decide fresh/changed/continue/catch-up comparando hashes salvos | L,S | S |
| `packages/core/src/plugin/provider/claude-agent/sync/fingerprint.ts` | 117 | `}` | Hash canônico de grupos de mensagens do prompt para sync | S,L | S |
| `packages/core/src/plugin/provider/claude-agent/sync/record.ts` | 42 | `}` | Schema/storage do record de sessão por configDir do Claude | S,U | N |
| `packages/core/src/plugin/provider/claude-agent/tools/hooks.ts` | 23 | `}` | Hooks Pre/PostToolUse do Claude para correlacionar e substituir outputs | T,X | S |
| `packages/core/src/plugin/provider/claude-agent/tools/names.ts` | 30 | `}` | Nome curto hasheado de tools e descrição limitada a 2048 chars | T | S |
| `packages/core/src/plugin/provider/claude-agent/tools/pending.ts` | 72 | `}` | Registro de chamadas de tool pendentes com resolução por hook | T,L | S |
| `packages/core/src/plugin/provider/claude-agent/tools/result.ts` | 110 | `}` | Converte resultados de tool para MCP e coleta continuações | T,S | S |
| `packages/core/src/plugin/provider/claude-agent/tools/server.ts` | 34 | `}` | Servidor MCP in-process expondo tools OpenCode ao Claude Code | T,X | S |
| `packages/core/src/plugin/provider/claude-agent/websearch.ts` | 57 | `})` | Busca web via Claude com troca de conta | X,M | S |
| `packages/core/src/plugin/provider/cloudflare-ai-gateway.ts` | 68 | `})` | Plugin provider Cloudflare AI Gateway: form de account/gateway ID | M,U | N |
| `packages/core/src/plugin/provider/cloudflare-workers-ai.ts` | 70 | `}` | Plugin provider Cloudflare Workers AI: env/key e endpoint por accountId | M,U | N |
| `packages/core/src/plugin/provider/configured.ts` | 18 | `}` | Faz fold dos overlays de settings de provider vindos da config | M,U | N |
| `packages/core/src/plugin/provider/credential-settings.ts` | 77 | `}` | Resolve credencial ativa e deriva settings de provider do metadata | M,U | N |
| `packages/core/src/plugin/provider/databricks.ts` | 31 | `})` | Provider Databricks: baseURL via DATABRICKS\_HOST e cacheFormat p/ Claude | M,C | S |
| `packages/core/src/plugin/provider/digitalocean.ts` | 197 | `}` | OAuth loopback DigitalOcean + descoberta cacheada de model routers | M,C | S |
| `packages/core/src/plugin/provider/dynamic.ts` | 19 | `})` | Plugin que carrega SDK de provider dinamicamente via npm | M,U | N |
| `packages/core/src/plugin/provider/github-copilot.ts` | 646 | `}` | OAuth Copilot, auto-routing, headers de interação, título utility | M,X | S |
| `packages/core/src/plugin/provider/gitlab.ts` | 496 | `}` | OAuth PKCE GitLab, descoberta de modelos, single-flight refresh | M,X | S |
| `packages/core/src/plugin/provider/google-vertex.ts` | 231 | `})` | Credenciais ADC Vertex, descoberta de project/location via gcloud | M,X | S |
| `packages/core/src/plugin/provider/kilo.ts` | 17 | `})` | Headers de atribuição para o gateway Kilo | M,U | N |
| `packages/core/src/plugin/provider/llmgateway.ts` | 27 | `})` | Headers de atribuição para o LLM Gateway | M,U | N |
| `packages/core/src/plugin/provider/lmstudio.ts` | 52 | `export const LMStudioPlugin = make()` | Descoberta de modelos LM Studio via factory local | M,X | S |
| `packages/core/src/plugin/provider/local.ts` | 240 | `}` | Factory de provider local: descoberta periódica, cache, semáforos | M,X | S |
| `packages/core/src/plugin/provider/modal.ts` | 72 | `}` | Descoberta de modelos Modal via proxy com cache | M,X | S |
| `packages/core/src/plugin/provider/neon.ts` | 12 | `})` | Env de credencial Neon AI Gateway | M,U | N |
| `packages/core/src/plugin/provider/nvidia.ts` | 22 | `})` | Headers de atribuição para o endpoint NVIDIA | M,U | N |
| `packages/core/src/plugin/provider/ollama.ts` | 92 | `export const OllamaPlugin = make()` | Descoberta Ollama com cache de /api/show por digest | M,X | S |
| `packages/core/src/plugin/provider/openai-context-caps.ts` | 52 | `}` | Limita janela de input por modelo para planos ChatGPT | M,C | S |
| `packages/core/src/plugin/provider/openai-subscription-models.ts` | 59 | `}` | Rastreia lista de modelos Codex/ChatGPT do models.dev | M,C | S |
| `packages/core/src/plugin/provider/openai.ts` | 447 | `}` | OAuth ChatGPT/Codex, headers, custo zero, zstd, session-id cache | M,C,X | S |
| `packages/core/src/plugin/provider/opencode-artifacts.ts` | 221 | `})` | Provider de artefatos Console: publish dedup sha256, slug, watches | X | S |
| `packages/core/src/plugin/provider/opencode-watches.ts` | 784 | `}` | Watches de eventos Console acordam sessões com limites anti-loop | X,L | S |
| `packages/core/src/plugin/provider/opencode.ts` | 883 | `}` | Plugin provider OpenCode Console: auth, config, skills, watches | M,P,X,C | S |
| `packages/core/src/plugin/provider/openrouter.ts` | 30 | `})` | Headers OpenRouter e desabilita aliases de chat quebrados | M | N |
| `packages/core/src/plugin/provider/poe.ts` | 176 | `}` | OAuth browser PKCE Poe com validação state/issuer e redação de segredos | M | N |
| `packages/core/src/plugin/provider/prompt-cache-key.ts` | 37 | `})` | Liga suporte a prompt\_cache\_key por lista auditada de providers | C,M | S |
| `packages/core/src/plugin/provider/refresh.ts` | 80 | `})` | Refresh de listas de provider no SharedCache ao trocar credencial | M | N |
| `packages/core/src/plugin/provider/sap-ai-core.ts` | 39 | `})` | Hook SDK/language do provider SAP AI Core | M | N |
| `packages/core/src/plugin/provider/sdk-factory.ts` | 24 | `}` | Instala e importa factory de provider; fixa @ai-sdk/\* na tag ai-v6 | M | N |
| `packages/core/src/plugin/provider/snowflake-cortex.ts` | 266 | `}` | OAuth Snowflake Cortex, hooks de request/response/retry | M,L | S |
| `packages/core/src/plugin/provider/vllm.ts` | 34 | `export const VLLMPlugin = make()` | Descoberta de modelos vLLM local via /v1/models | M | N |
| `packages/core/src/plugin/provider/xai.ts` | 236 | `}` | OAuth device flow xAI e default de transporte websocket | M | N |
| `packages/core/src/plugin/provider/zenmux.ts` | 21 | `})` | Headers de referência Zenmux no provider openai-compatible | M | N |
| `packages/core/src/plugin/sdk.ts` | 44 | `export const node = makeGlobalNode({ se` | Registro global de plugins vindos do host SDK | X | N |
| `packages/core/src/plugin/service.ts` | 42 | `export const awaitActivation = Service.u` | Interface do serviço de plugins e awaitActivation | X | N |
| `packages/core/src/plugin/skill.ts` | 111 | `}` | Registra skills embutidas opencode e report com diagnósticos | X,P | S |
| `packages/core/src/plugin/skill/opencode-api.md` | 16 | `points to for the group you need.` | Seção API da skill: prefere tools built-in a fetch opencode:/// | P,X | S |
| `packages/core/src/plugin/skill/opencode.md` | 155 | `data before sharing diagnostics.` | Índice da skill OpenCode: política de versão e docs sob demanda | P,X | S |
| `packages/core/src/plugin/skill/opencode/api.md` | 119 | `- POST /api/worktree/refresh: Refresh wo` | Índice de endpoints HTTP da API OpenCode por grupo | X | N |
| `packages/core/src/plugin/skill/opencode/api.ts` | 40 | `}` | Mapa gerado das docs api/\*.md como arquivos da skill | X | N |
| `packages/core/src/plugin/skill/opencode/api/agent.md` | 18 | `- 'Location.PublicRef': '{ directory: str` | Referência GET /api/agent e tipos Agent.Info | X | N |
| `packages/core/src/plugin/skill/opencode/api/automation.md` | 63 | `- 'Automation.Trigger.Every': '{ type: e` | Referência CRUD de automations experimentais | X,L | N |
| `packages/core/src/plugin/skill/opencode/api/blob.md` | 10 | `Returns: application/octet-stream` | Referência GET /api/experimental/blob/{id} | X | N |
| `packages/core/src/plugin/skill/opencode/api/command.md` | 12 | `- 'Location.PublicRef': '{ directory: str` | Referência GET /api/command e tipos | X | N |
| `packages/core/src/plugin/skill/opencode/api/form.md` | 22 | `- 'Location.PublicRef': '{ directory: str` | Referência GET /api/form e tipos Form.\* | X | N |
| `packages/core/src/plugin/skill/opencode/api/generate.md` | 96 | `- 'Model.Ref': '{ id: string; providerID` | Documenta API experimental de geração stateless (texto, imagem, vídeo, decisões) | M,X | S |
| `packages/core/src/plugin/skill/opencode/api/info.md` | 11 | `- 'ServerInfo': '{ version: string; pid` | Documenta endpoint de identidade e status do servidor | U | N |
| `packages/core/src/plugin/skill/opencode/api/location.md` | 17 | `- 'Location.PublicInfo': '{ directory: d` | Documenta resolução e reload de locations do servidor | U | N |
| `packages/core/src/plugin/skill/opencode/api/model.md` | 22 | `- 'Model.Type': '"chat" \| "decision" \| "` | Documenta listagem de modelos, tipos e modelo default | M | N |
| `packages/core/src/plugin/skill/opencode/api/permission.md` | 13 | `- 'Permission.Source': '{ type: "tool"; m` | Documenta consulta de pedidos de permissão pendentes | S | N |
| `packages/core/src/plugin/skill/opencode/api/project.md` | 29 | `- 'Project.Time': '{ created: number; upd` | Documenta CRUD de projetos e metadados de workspace | U | N |
| `packages/core/src/plugin/skill/opencode/api/provider.md` | 18 | `- 'Provider.Info': '{ id, canonical, inte` | Documenta consulta de providers de IA e configurações | M | N |
| `packages/core/src/plugin/skill/opencode/api/session.md` | 313 | `- 'TokenUsage.Info': '{ input: number; ou` | Documenta API de sessões: inbox steer/queue, compactação, fork, permissões | L,P,X,S | S |
| `packages/core/src/plugin/skill/opencode/api/skill.md` | 12 | `- 'Skill.Info': '{ id: string; name: stri` | Documenta listagem de skills registradas | X | N |
| `packages/core/src/plugin/skill/opencode/api/vcs.md` | 60 | `- 'Vcs.Info': '{ provider?: string; bran` | Documenta endpoints VCS: status, branches, diff com base | S | N |
| `packages/core/src/plugin/skill/opencode/api/worktree.md` | 49 | `- 'Worktree.List': 'Worktree.Directory[]` | Documenta CRUD de worktrees do projeto | S | N |
| `packages/core/src/plugin/skill/report.md` | 152 | `diagnostics that were unavailable.` | Skill embutida: coletar diagnósticos e publicar issue no GitHub | X,S | S |
| `packages/core/src/plugin/source-directory.ts` | 33 | `})` | Descobre diretórios plugin/plugins no filesystem | X | N |
| `packages/core/src/plugin/supervisor.ts` | 288 | `export const node = makeLocationNode({ n` | Supervisiona ciclo de vida, reload e auto-update de plugins | X | S |
| `packages/core/src/plugin/system-prompt/AGENTS.md` | 5 | `When updating high-level harness instruc` | Notas de manutenção dos prompts de sistema por modelo | U | N |
| `packages/core/src/plugin/system-prompt/anthropic.txt` | 2 | `By default, match the surrounding commen` | Fragmento de prompt: densidade de comentários para Claude | P | N |
| `packages/core/src/plugin/system-prompt/gpt-6.2.txt` | 71 | `Do not revert, reset, or discard changes` | System prompt completo para GPT-6.2 com estilo de código e delegação | P | S |
| `packages/core/src/plugin/system-prompt/gpt-astra.txt` | 46 | `Do not spawn subagents unless the user o` | System prompt para GPT Astra com regras de autonomia e tools | P | S |
| `packages/core/src/plugin/system-prompt/gpt.txt` | 40 | `Do not infer authorization for work beyo` | System prompt para GPT com harness, commentary e destructive actions | P | S |
| `packages/core/src/plugin/system-prompt/kimi.txt` | 96 | `- When the task requires creating or m` | System prompt estilo Kimi com regras de sandbox e AGENTS.md | P | S |
| `packages/core/src/plugin/system-prompt/meta.txt` | 56 | `- NEVER use comments as a place for long` | System prompt Meta com ênfase em verificação e subagentes | P | S |
| `packages/core/src/plugin/system-prompt/trinity.txt` | 98 | `</example>` | System prompt trinity com concisão extrema (\<4 linhas) | P | S |
| `packages/core/src/plugin/tool-input-repair.ts` | 232 | `}` | Plugin que repara input de tools contra o schema e alias bash→shell | T | S |
| `packages/core/src/plugin/update.ts` | 87 | `export const node = makeGlobalNode({ s` | Checa atualizações de plugins npm a cada 24h com locks por alvo | X | N |
| `packages/core/src/plugin/vcs/git.ts` | 802 | `})` | Plugin Git: status, diff e branches com limites | T,C,S | S |
| `packages/core/src/plugin/vcs/hg.ts` | 234 | `}` | Adapter VCS Mercurial com patches sintetizados e budgets | S | S |
| `packages/core/src/plugin/verbosity.ts` | 58 | `}` | Plugin que força textVerbosity=low em modelos OpenAI suportados | M,C | S |
| `packages/core/src/plugin/warming.ts` | 224 | `}` | plugin de keep-alive de prompt cache entre requests | C,L | S |
| `packages/core/src/plugin/websearch/exa.ts` | 69 | `}` | provider de websearch Exa via MCP remoto | T,X | S |
| `packages/core/src/plugin/websearch/firecrawl.ts` | 71 | `})` | plugin de busca Firecrawl via MCP | T,X | S |
| `packages/core/src/plugin/websearch/index.ts` | 13 | `] as const` | lista dos plugins de websearch registrados | X | N |
| `packages/core/src/plugin/websearch/mcp.ts` | 69 | `})` | helper JSON-RPC tools/call com limite de bytes e timeout | T,X | S |
| `packages/core/src/plugin/websearch/parallel.ts` | 90 | `})` | provider de websearch Parallel via MCP structuredContent | T,X | S |
| `packages/core/src/plugin/websearch/provider.ts` | 44 | `})` | registra provedor de busca com credencial ativa | X | S |
| `packages/core/src/plugin/websearch/tavily.ts` | 73 | `})` | provider de websearch Tavily com modo keyless | T,X | S |
| `packages/core/src/plugin/websearch/tinyfish.ts` | 131 | `)` | plugin de busca TinyFish com handshake MCP | X,M | S |
| `packages/core/src/project.ts` | 536 | `})` | resolve/arquiva projetos por VCS, cache git, sweep horário | U | N |
| `packages/core/src/project/icon.ts` | 167 | `}` | descobre ícone do projeto com limites de 64KB e path seguro | U | N |
| `packages/core/src/project/schema.ts` | 25 | `export type Vcs = typeof Vcs.Type` | schemas de projeto reexportados e tipo Vcs | U | N |
| `packages/core/src/project/sql.ts` | 63 | `}` | tabela Drizzle de project e upsert | U | N |
| `packages/core/src/provider.ts` | 553 | `})` | catálogo de providers/modelos, pacotes builtin, timeouts | M,X | S |
| `packages/core/src/pty.ts` | 311 | `})` | serviço de sessões PTY com buffer 2MB e replay por cursor | U | N |
| `packages/core/src/pty/protocol.ts` | 37 | `}` | protocolo websocket PTY: chunks de 64KB e frame de cursor | U | N |
| `packages/core/src/pty/pty.bun.ts` | 44 | `export { spawnPty as spawn }` | spawn PTY via bun-pty, trata Ctrl+C no Windows | U | N |
| `packages/core/src/pty/pty.node.ts` | 34 | `export { spawnPty as spawn }` | spawn PTY via node-pty com override de path | U | N |
| `packages/core/src/pty/pty.ts` | 25 | `}` | tipos do processo PTY (Proc, Opts, Disp) | U | N |
| `packages/core/src/pty/pty.workerd.ts` | 9 | `}` | stub PTY que falha no runtime workerd | U | N |
| `packages/core/src/pty/ticket.ts` | 74 | `export const node = makeGlobalNode({ serv` | tickets de uso único para conectar a PTY/MCP | S | S |
| `packages/core/src/push/crypto.ts` | 39 | `}` | ECDH P-256 + HKDF + AES-256-GCM para push | S | N |
| `packages/core/src/push/list.ts` | 380 | `export const node = makeGlobalNode({ ser` | registro de phones, bells e validação de callback | S,L | S |
| `packages/core/src/push/sender.ts` | 199 | `export const node = makeGlobalNode({ ser` | envio de push cifrado com retry e limite de tamanho | T,L,S | S |
| `packages/core/src/push/watcher.ts` | 174 | `})` | watcher de eventos que dispara notificações push | U | N |
| `packages/core/src/reference.ts` | 129 | `})` | referências de diretório local/git com cache diário | P,X | S |
| `packages/core/src/reference/instructions.ts` | 82 | `export const node = makeLocationNode({ s` | instrução com lista de referências do projeto | P | S |
| `packages/core/src/repository-cache.ts` | 251 | `export * as RepositoryCache from "./rep` | Cache local de checkouts git remotos com refresh diário e flock | S | S |
| `packages/core/src/repository.ts` | 205 | `export * as Repository from "./repositor` | Parse/validação de referências git remotas e nomes de branch | S | S |
| `packages/core/src/ripgrep.ts` | 311 | `export const node = makeLocationNode({ s` | Adapter Effect para ripgrep: find/glob/grep com limites e truncamento | T | S |
| `packages/core/src/ripgrep/binary.ts` | 166 | `}` | Download verificado por SHA-256 do binário ripgrep pinado por plataforma | S | S |
| `packages/core/src/rpc.ts` | 288 | `})` | Registry RPC com validação de schema em input/output e erros declarados | X | S |
| `packages/core/src/schema.ts` | 39 | `: T` | Tipo utilitário DeepMutable (workaround de tipos upstream) | U | N |
| `packages/core/src/session.ts` | 602 | `})` | Fachada de sessões: inbox steer/queue, fork, compact, revert, background | L,S,P | S |
| `packages/core/src/session/affinity.ts` | 8 | `session.parentID ?? session.fork?.sessio` | ID de afinidade herdado para roteamento de cache do provider | C | S |
| `packages/core/src/session/background-result.ts` | 5 | `}` | Wrapper \<background-result\> para resultados assíncronos no prompt | P | S |
| `packages/core/src/session/background.ts` | 125 | `})` | Computa jobs background pendentes da sessão e descendentes | L | S |
| `packages/core/src/session/blob.ts` | 503 | `release(db, eq(BlobRefTable.session_id,` | Store de blobs de mídia por hash com refs, GC e placeholder | P,S | S |
| `packages/core/src/session/command.ts` | 38 | `})` | Executa slash commands injetando prompt com delivery steer | X,L | S |
| `packages/core/src/session/compaction-background.ts` | 55 | `}` | Metadata de compactação: bloco \<background-work\> com jobs ativos | L | S |
| `packages/core/src/session/compaction-subagents.ts` | 103 | `}` | Snapshot de subagentes para compactação: bloco \<subagents\> | L,X | S |
| `packages/core/src/session/compaction.ts` | 1320 | `}` | motor de compactação: resumo, pré-cálculo, encolhimento | L,C,P,T,M | S |
| `packages/core/src/session/context.ts` | 296 | `})` | seleção de contexto: instruções p/ cache, tools, modelo de título | P,T,M,X,C | S |
| `packages/core/src/session/cwd-instructions.ts` | 147 | `})` | carrega AGENTS.md/CLAUDE.md do cwd com teto de 512KB | P,L | S |
| `packages/core/src/session/cwd-store.ts` | 66 | `})` | persiste cwd experimental em metadata da sessão | U | N |
| `packages/core/src/session/cwd.ts` | 75 | `})` | resolve cwd da sessão e formata caminhos p/ o modelo | P,S | S |
| `packages/core/src/session/diff.ts` | 149 | `})` | diff de turno via snapshots para exibição | S,U | N |
| `packages/core/src/session/environment.ts` | 33 | `export const node = makeGlobalNode({ ser` | store em memória de variáveis de ambiente por sessão | U | N |
| `packages/core/src/session/error.ts` | 105 | `}) {}` | erros tipados da sessão (busy, conflitos, não encontrado) | L | S |
| `packages/core/src/session/event.ts` | 2 | `export * as SessionEvent from "@opencod` | re-exporta eventos de sessão do schema | U | N |
| `packages/core/src/session/execution.ts` | 241 | `)` | execução por sessão: claim, interrupção e wake | L,S | S |
| `packages/core/src/session/execution/restart.ts` | 558 | `})` | recuperação de sessões órfãs após restart do servidor | L,S,X | S |
| `packages/core/src/session/execution/subagent-report.ts` | 203 | `}` | entrega relatório de subagente ao inbox do pai | X,L | S |
| `packages/core/src/session/generate.ts` | 78 | `})` | geração one-shot sem mutar histórico, com preview | M,P,L | S |
| `packages/core/src/session/history.ts` | 405 | `export * as SessionHistory from "./histo` | Carrega histórico da sessão com boundaries de compactação e instruções | L,P | S |
| `packages/core/src/session/inbox.ts` | 643 | `)` | Fila de entrada: enqueue, steer/queue, cancel e promote de mensagens | L | S |
| `packages/core/src/session/info.ts` | 62 | `}` | Mapeia linha do banco para Session.Info (tokens, custo, fork, revert) | C,U | N |
| `packages/core/src/session/instruction-entry.ts` | 171 | `export const node = makeGlobalNode({ serv` | Storage de instruction entries com render e limite de bytes | P | S |
| `packages/core/src/session/instruction-state.ts` | 277 | `}` | Fold de estado de instruções por epoch, baseline+delta, blobs por hash | P,C | S |
| `packages/core/src/session/instructions.ts` | 126 | `})` | Injeta arquivos de instrução como sintéticos com dedup por metadata | P | S |
| `packages/core/src/session/message-updater.ts` | 497 | `}` | Projeta eventos duráveis em mensagens visíveis da sessão | L,P | S |
| `packages/core/src/session/message.ts` | 2 | `export * from "@opencode/schema/session-` | Reexporta o schema de mensagens de sessão | U | N |
| `packages/core/src/session/model-request.ts` | 474 | `})` | Monta request do modelo: limites, mídia, hooks, headers de cache | P,T,M,C,X,S | S |
| `packages/core/src/session/model-transport.ts` | 571 | `export const node = makeGlobalNode({ serv` | Transporte WebSocket por sessão com fallback HTTP e checkpoints | M,L,C | S |
| `packages/core/src/session/move.ts` | 199 | `})` | Move de sessão entre diretórios via inbox, com propagação a filhos | L | S |
| `packages/core/src/session/projector.ts` | 1197 | `export const node = makeGlobalNode({ name` | Projeta eventos duráveis em SQLite: mensagens, parts, fork, uso, revert | L,S | S |
| `packages/core/src/session/prompt.ts` | 253 | `}` | Prepara prompt: hook de plugin, anexos, skills, limite e normalização de imagem | P,T,X | S |
| `packages/core/src/session/recent-text.ts` | 93 | `.join("\n")` | Serializa mensagens recentes verbatim para resumo de compactação | P,L | S |
| `packages/core/src/session/revert.ts` | 112 | `})` | Revert: planeja e restaura snapshots de arquivos por fronteira de mensagem | S | S |
| `packages/core/src/session/run-coordinator.ts` | 198 | `})` | Coordena drains por chave com doorbell, wake coalescido e interrupt | L | S |
| `packages/core/src/session/runner/index.ts` | 46 | `export class Service extends Context.Serv` | Interface DrainResult do runner: continuação, reload, steer | L | N |
| `packages/core/src/session/runner/live-tool-metadata.ts` | 41 | `}` | Overlay efêmero de metadados de progresso de tools em execução | U,T | N |
| `packages/core/src/session/runner/llm.ts` | 481 | `})` | Loop principal do runner: inbox, compactação, steps, limites e retries | L,C,M,T | S |
| `packages/core/src/session/runner/max-steps.ts` | 16 | `Any attempt to use tools is a critical v` | Prompt que desativa tools ao atingir o teto de passos | P,L | S |
| `packages/core/src/session/runner/model.ts` | 138 | `})` | Seleção/resolução de modelo com fallback e hook de override | M,X | S |
| `packages/core/src/session/runner/prompt/system.txt` | 16 | `- Treat unfamiliar files or changes as p` | System prompt base do agente com guidance de tools | P | S |
| `packages/core/src/session/runner/publish-llm-event.ts` | 642 | `}` | Publica eventos LLM no barramento: fragmentos, tools, falhas, finish | T,L,U | S |
| `packages/core/src/session/runner/retry.ts` | 78 | `})` | Política de retry com hook de plugin que pode vetar/ajustar delay | L,X | S |
| `packages/core/src/session/runner/step.ts` | 401 | `}` | Executa um passo do runner: stream LLM, tools, retry, compactação | L,T,C | S |
| `packages/core/src/session/runner/to-llm-message.ts` | 341 | `) => messages.flatMap((message) => toLLM` | Converte histórico da sessão em mensagens para o modelo | P,M | S |
| `packages/core/src/session/schema.ts` | 9 | `export type Info = Session.Info` | Reexporta tipos de sessão do schema | U | N |
| `packages/core/src/session/search-build.ts` | 116 | `})` | Constrói índice FTS do histórico em segundo plano | U | N |
| `packages/core/src/session/search-index.ts` | 552 | `}` | Define índice FTS5, triggers e extração de texto buscável | U | N |
| `packages/core/src/session/search.ts` | 672 | `}` | Implementa busca e leitura paginada de sessões/mensagens | T,U | S |
| `packages/core/src/session/session.ts` | 407 | `// Mirrors the shell tool's in-memory pr` | Fachada de sessão: prompt, inbox, skill, compact, revert, interrupt | L,X,S | S |
| `packages/core/src/session/shell.ts` | 35 | `})` | Inicia shell do usuário em background com preview limitado | L | S |
| `packages/core/src/session/skill.ts` | 16 | `})` | Resolve skill e carrega suas instruções | X | N |
| `packages/core/src/session/sql.ts` | 215 | `)` | Define tabelas Drizzle de sessão, mensagens, partes, blobs | U | N |
| `packages/core/src/session/stats.ts` | 463 | `}` | Agrega prompts, steps, tokens, custo e uso de tools | C,U | N |
| `packages/core/src/session/store.ts` | 323 | `}` | Store de sessões: paginação, claims de execução, crash recovery | L,S | S |
| `packages/core/src/session/stored.ts` | 44 | `export const User = Schema.Struct({ ...S` | Schemas de refs media: para blobs em mensagens armazenadas | P | S |
| `packages/core/src/session/subagent-completion.ts` | 95 | `})` | Entrega relatório de subagente como mensagem sintética na sessão pai | P,L | S |
| `packages/core/src/session/subagent-depth.ts` | 21 | `})` | Limite configurável de profundidade de subagentes | X,L | S |
| `packages/core/src/session/subagent-job.ts` | 61 | `})` | Job background de subagente com retomada após restart | L,X | S |
| `packages/core/src/session/synthetic.ts` | 49 | `}, Effect.uninterruptible)` | Admissão idempotente de mensagem sintética na inbox com wake | L,P | S |
| `packages/core/src/session/system-prompt.ts` | 28 | `}` | Monta system prompt com guidance condicional por tool | P | S |
| `packages/core/src/session/title.ts` | 174 | `})` | Gera título da sessão via LLM com contexto e custo limitados | C,M | S |
| `packages/core/src/session/to-session-error.ts` | 179 | `}` | Mapeia erros de provider/tool para SessionError com mensagens curadas | M,L | S |
| `packages/core/src/session/transfer.ts` | 369 | `}` | Export/import de sessão com sanitize de dados sensíveis | S | S |
| `packages/core/src/session/usage.ts` | 64 | `})` | tokens e custo por uso; preço do endpoint antes do catálogo | C | S |
| `packages/core/src/shared-cache.ts` | 103 | `export const node = makeGlobalNode({ serv` | Cache compartilhado com dedup, retry e fingerprint de segredo | C,M | S |
| `packages/core/src/shell.ts` | 1274 | `})` | Serviço de comandos shell com daemon, timeout, output paginado e truncado | T,L,S | S |
| `packages/core/src/shell/parse.ts` | 645 | `}` | Scanner portável de comandos shell para análise de permissões | S,T | S |
| `packages/core/src/shell/permissions.ts` | 60 | `})` | Converte scan de comando em requests de permissão fail-closed | S,T | S |
| `packages/core/src/shell/result.ts` | 115 | `}` | Formata saída de shell para o modelo com notices e truncamento | T,P | S |
| `packages/core/src/shell/scan.ts` | 2585 | `}` | analisador de comandos shell e PowerShell para permissões | S | S |
| `packages/core/src/shell/select.ts` | 241 | `export const node = configured()` | Seleção/resolução de shell e argv por plataforma | S,U | S |
| `packages/core/src/skill.ts` | 277 | `})` | Registro de skills, conteúdo lazy, envelope \<skill\_content\> p/ modelo | P,X,S | S |
| `packages/core/src/skill/discovery.ts` | 205 | `export const node = makeGlobalNode({ ser` | Download/cache seguro de skills remotas via index.json | X,S | S |
| `packages/core/src/skill/instructions.ts` | 84 | `export const node = makeLocationNode({ s` | Injeta lista de skills no prompt com updates incrementais | P,X | S |
| `packages/core/src/snapshot.ts` | 248 | `}` | Snapshots git por conteúdo: capture, diff, restore | S | S |
| `packages/core/src/state.ts` | 271 | `}` | Framework de estado reexecutável com transforms e batches | X | N |
| `packages/core/src/tool-output.ts` | 220 | `}` | Truncamento de saída de tools com spill para arquivo retido | T | S |
| `packages/core/src/tool.ts` | 579 | `}` | Registro, snapshot e execução de tools com Code Mode | T,X,M | S |
| `packages/core/src/tool/AGENTS.md` | 71 | `- Open a PR into Abattoir's 'dev' branch` | Doc de arquitetura das tools do core | U | N |
| `packages/core/src/tool/html-markdown.ts` | 651 | `}` | Conversor HTML→Markdown com tetos e supressão de tags | P | S |
| `packages/core/src/tool/http-body.ts` | 30 | `})` | leitura de corpo HTTP com limite de bytes | T,S | S |
| `packages/core/src/tool/mcp.ts` | 177 | `})` | Registro e execução de tools MCP com permissões | X,T | S |
| `packages/core/src/tool/model-policy.ts` | 38 | `}` | Política de tools visíveis por modelo | M,T | S |
| `packages/core/src/tool/patch-grammar.txt` | 19 | `%import common.LF` | Gramática do formato patch | T | S |
| `packages/core/src/tool/patch.txt` | 33 | `- You must prefix new lines with '+' eve` | Prompt do DSL patch para o modelo | P,T | S |
| `packages/core/src/tool/plugin/artifact.ts` | 171 | `}` | Tools CRUD de artifacts com descrição dinâmica | X | S |
| `packages/core/src/tool/plugin/automation.ts` | 246 | `}` | Tools de automações agendadas e comando | X,T | S |
| `packages/core/src/tool/plugin/cd.ts` | 103 | `}` | Tool cd que troca working directory por step | T,P | S |
| `packages/core/src/tool/plugin/edit.ts` | 371 | `}` | Tool edit com match tolerante e hint de erro | T | S |
| `packages/core/src/tool/plugin/file-diff.ts` | 42 | `}` | Gera diff unificado de arquivos para metadata | T,U | N |
| `packages/core/src/tool/plugin/glob.ts` | 123 | `}` | Tool glob via ripgrep com saída concisa | T | S |
| `packages/core/src/tool/plugin/grep.ts` | 152 | `}` | Tool grep via ripgrep com saída concisa | T | S |
| `packages/core/src/tool/plugin/image-generate.ts` | 391 | `}` | tool de geração/edição de imagem em background com permissões | T,M,S | S |
| `packages/core/src/tool/plugin/machine.ts` | 148 | `}` | ferramentas de máquinas remotas: list, copy, move, forward | T,S | N |
| `packages/core/src/tool/plugin/mcp-events.ts` | 72 | `}` | lista eventos MCP push para gatilhos de automação | X,T | N |
| `packages/core/src/tool/plugin/mcp-resource.ts` | 100 | `}` | lista e lê recursos MCP; blobs de mídia viram partes file | T,X,P | S |
| `packages/core/src/tool/plugin/opencode.ts` | 316 | `}` | tools opencode: sessão, worktrees, busca de modelos com custo | L,M,C,T | S |
| `packages/core/src/tool/plugin/patch.ts` | 358 | `}` | tool patch multi-arquivo com verificação e lock | T,S | S |
| `packages/core/src/tool/plugin/question.ts` | 130 | `}` | tool question: formulário ao usuário e formatação de respostas | T,L | S |
| `packages/core/src/tool/plugin/read.ts` | 413 | `return content.join("\n")` | tool read paginado com descoberta de instruções e sugestões | T,P,S | S |
| `packages/core/src/tool/plugin/session-interrupt.ts` | 63 | `}` | interrompe sessão, jobs e subagentes filhos recursivamente | L,S | S |
| `packages/core/src/tool/plugin/session-search.ts` | 99 | `}` | busca FTS e leitura paginada de sessões passadas | T,L,X | S |
| `packages/core/src/tool/plugin/shell.ts` | 596 | `}` | tool shell com background, timeouts, permissões e notificações | T,L,S | S |
| `packages/core/src/tool/plugin/skill.ts` | 74 | `}` | carrega instruções e arquivos de skill sob demanda | X,T | S |
| `packages/core/src/tool/plugin/subagent.ts` | 269 | `}` | spawna subagente em background com limite de profundidade | X,L,M,T | S |
| `packages/core/src/tool/plugin/todo.ts` | 83 | `}` | todowrite com resumo compacto do estado | T,L | S |
| `packages/core/src/tool/plugin/video-generate.ts` | 398 | `}` | Tool de geração de vídeo em background com permissões | T,X | S |
| `packages/core/src/tool/plugin/webfetch.ts` | 214 | `export { convertHTMLToMarkdown }` | Tool webfetch: fetch, redirects, markdown, limites | T,X | S |
| `packages/core/src/tool/plugin/websearch.ts` | 196 | `}` | Tool websearch com seleção de provider e consentimento | T,X | S |
| `packages/core/src/tool/plugin/write.ts` | 72 | `}` | Plugin da tool write com permissão edit | T,X | S |
| `packages/core/src/tool/read-filesystem.ts` | 350 | `line.length <= MAX_LINE_LENGTH ? line :` | Leitura paginada de arquivos/diretórios/mídia com limites | T | S |
| `packages/core/src/tool/runtime.ts` | 311 | `error instanceof ToolFailure ? error : n` | Normaliza tools: schema JSON, decode/encode de input e output, erros | T,C | S |
| `packages/core/src/tool/search.ts` | 34 | `)` | Helpers de busca: exige rg, limite+1 e timeout | T | S |
| `packages/core/src/tool/todowrite.txt` | 7 | `- Only call it when the list changes.` | Descrição/instruções da tool todowrite | T | S |
| `packages/core/src/usage-limits.ts` | 192 | `}` | Lê budgets e uso Go do console OpenCode | C,U | N |
| `packages/core/src/util/canonical-json.ts` | 11 | `}` | JSON canônico com chaves ordenadas | U | N |
| `packages/core/src/util/error-summary.ts` | 33 | `}` | Resumo da cadeia de erros sem stacks | U | N |
| `packages/core/src/util/git-executable.ts` | 59 | `)` | Resolve executável git, shim Xcode no macOS | U | N |
| `packages/core/src/util/lazy.ts` | 11 | `}` | Memoização simples de função | U | N |
| `packages/core/src/util/slug.ts` | 74 | `}` | Gera slugs aleatórios adjetivo-substantivo | U | N |
| `packages/core/src/util/token.ts` | 5 | `export const estimate = (input: string) => Math.max(0, Math.round(input.length / CHARS_PER_TOKEN))` | Estimativa de tokens por 4 chars | C | N |
| `packages/core/src/util/which.ts` | 37 | `}` | Localiza executável no PATH, aliases Windows | U | N |
| `packages/core/src/util/wildcard.ts` | 15 | `}` | Match de padrões wildcard para regras de arquivo | U | N |
| `packages/core/src/v1/config/agent.ts` | 69 | `export type Info = Schema.Schema.Type<typeof Info>` | Schema v1 de agente: modelo, prompt, steps, permissões | M,X | S |
| `packages/core/src/v1/config/command.ts` | 13 | `export type Info = Schema.Schema.Type<typeof Info>` | Schema v1 de comando customizado | X | N |
| `packages/core/src/v1/config/mcp.ts` | 69 | `export type Info = Schema.Schema.Type<typeof Info>` | Schema v1 de config MCP local/remoto | X | S |
| `packages/core/src/v1/config/migrate.ts` | 269 | `}` | Migração de config v1→v2 (agentes, providers, MCP) | M,X | S |
| `packages/core/src/v1/config/permission.ts` | 42 | `export type Info = Schema.Schema.Type<typeof Info>` | Schema de permissões v1 last-match-wins | S | S |
| `packages/core/src/v1/config/plugin.ts` | 9 | `export type Spec = Schema.Schema.Type<typeof Spec>` | Schema de spec de plugin v1 | X | N |
| `packages/core/src/v1/config/provider-options.ts` | 59 | `}` | Separa opções de provider/modelo v1 em settings/body | M | S |
| `packages/core/src/v1/config/provider.ts` | 113 | `export type Info = Schema.Schema.Type<typeof Info>` | Schema v1 de provider: modelos, custos, timeouts | M,C | S |
| `packages/core/src/variant.ts` | 699 | `}` | Resolve variantes de reasoning por protocolo do modelo | M | S |
| `packages/core/src/vcs.ts` | 262 | `})` | Serviço VCS: providers, info, base, branches, status e diff com teto de bytes | S,T | S |
| `packages/core/src/vcs/patch.ts` | 106 | `}, new Map<string, string>())` | Constantes de patch e parsing/agrupamento de diffs git unificados | S | S |
| `packages/core/src/video-generation.ts` | 344 | `})` | Jobs de geração de vídeo: lease de líder, polling, blobs, cancelamento | U | N |
| `packages/core/src/voice.ts` | 194 | `} as const` | Sessões de voz realtime: catálogo de modelos, credenciais, fallback hospedado | M | S |
| `packages/core/src/websearch.ts` | 239 | `})` | Registro de providers de busca, seleção random com afinidade e cooldown 429 | T,M | S |
| `packages/core/src/wellknown.ts` | 230 | `export const node = makeGlobalNode({` | Manifesto .well-known/opencode: auth, config local e remote\_config com cache | X,S | S |
| `packages/core/src/wellknown/plugin.ts` | 36 | `})` | Plugin que registra métodos de login auth.command das fontes wellknown | X | N |
| `packages/core/src/workspace.ts` | 566 | `// single-key. Revisit if Effect adds a` | Ciclo de vida de workspaces: provision, connect, idle-suspend, destroy | S,U | S |
| `packages/core/src/workspace/driver.ts` | 89 | `export const node = registryNode({})` | Contrato do driver de workspace e registro de providers | S | N |
| `packages/core/src/workspace/sql.ts` | 11 | `})` | Tabela drizzle workspace (id, provider, binding, timestamps) | U | N |
| `packages/core/src/worktree.ts` | 357 | `}` | CRUD de worktrees: create/remove/refresh, comando start, descoberta | S | S |
| `packages/core/src/worktree/directory.ts` | 16 | `})` | Helper canonical: resolve path e exige diretório existente | U | N |
| `packages/core/src/worktree/git.ts` | 39 | `})` | Estratégia git de worktree: create/remove/list via serviço Git | S | N |
| `packages/core/src/worktree/sql.ts` | 21 | `)` | Tabela drizzle worktree (project\_id, directory, strategy) | U | N |
| `packages/core/src/worktree/strategies.ts` | 74 | `})` | Registro de estratégias de worktree e diretório padrão por projeto | S,U | N |
