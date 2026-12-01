# Leitura integral: packages-cli-rs

OpenCode `fc31a485`. 1184/1184 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (370)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/cli-rs/crates/acp/src/agent.rs:61-69` | \[L\] session/prompt e a extensão \_session/steering implementam steering mid-turn e cancelamento por turno; content\_blocks (linhas 230-253) valida cada bloco do prompt (text, image, audio, resource\_link, resource) antes de enviar — útil para harness com steering e validação de entrada. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/capabilities.rs:3-21` | \[L\] Detecta capacidades opcionais do cliente (child-session-updates via \_meta, elicitation.form, session.compaction) e as expõe como flags para adaptar comportamento do agente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/catalog.rs:25-35,239-288` | \[M,X\] Carrega catálogo por diretório de modelos, agentes (modos) e comandos, filtra subagentes/ocultos, resolve modelo padrão com variante "default", e define comando builtin compact (compactação de sessão) — mecanismos de seleção de modelo e compactação. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/compaction.rs:52-148` | \[L\] Rastreia o ciclo de vida da compactação (started/ended/failed) por sessão, emite chunks do resumo e um marcador opencode/compaction para clientes sem suporte; falha sem started abre um started sintético e abandon encerra compactações deixadas abertas por turno cancelado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/config_option.rs:36-138` | \[M\] Opções de config ACP expõem select de modelo e select "effort" (variantes do modelo, categoria thought\_level); resolve\_change valida modelo/esforço/modo e preserva variante compatível ao trocar de modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/connection.rs:20-30,196-217,298-349,422-466` | \[L\] Transporte JSON-RPC: limite de 32 MiB por mensagem, rejeição de batch, $/cancel\_request com CancellationToken por request, drain de 500 ms no EOF e buffers de linha reaproveitados. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/content.rs:24-162` | \[P\] Converte blocos de prompt (text/image/resource/resource\_link) em partes e de volta em chunks ACP; recurso file: com texto vira referência inline \[path:linha\]\ncorpo; anotações audience marcam texto sintético (assistant) e ignorado (só user). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/directories.rs:15-30,40-47,60-105` | \[S\] Diretórios adicionais validados (absolutos, sem glob), deduplicados e gravados no metadata opencode.acp.additionalDirectories; viram regras external\_directory allow nas duas grafias (lexical e canônica), com regras ACP primeiro para manter precedência. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/elicitation.rs:18-28,49-114,352-369` | \[X,S\] Só elicita forms sem credenciais (question, websearch.provider); regex bloqueia campos cujo key/title/description/opções casam com password\|token\|api\_key\|secret\|credential; pergunta não exibida recebe UNSHOWN\_QUESTION\_MESSAGE mandando o modelo continuar com suposições declaradas; cancel cai para session\_interrupt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/error.rs:191-209` | \[S\] Defects chegam ao cliente só como "Internal service failure" com o nome do erro; o detalhe fica em log do servidor (from\_unknown descarta detail). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/permission.rs:42-88,111-165,169-244` | \[S,T\] Pedido de permissão envia toolCall com previews de diff (patch unificado aplicado ao conteúdo em disco, reconstruído de hunks do patch-tool com conferência de ranges) e opções once/always/reject; outcome inesperado vira reject; execute não gera diff. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/prompt.rs:32-84,87-117` | \[P,L\] Valida blocos image (exige data ou uri), degrada file:// ilegível para referência em texto, junta texto visível filtrando partes sintéticas/ignoradas, detecta /comando inicial mapeando para builtin (compactação) ou StartKind::Input. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/service.rs:71-91` | \[X\] Declara promptCapabilities embeddedContext/image e steering; filtra MCP servers por tipo (314-327); recarrega catálogo e tenta de novo ao trocar modelo/modo/effort inválido (288-296); verifica diretório da sessão antes de attach (304-311). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/sessions.rs:208-231` | \[X,M\] Publica available\_commands\_update e config\_option\_update ao cliente quando catálogo ou seleção muda; registra MCP servers por sessão com dedup de config (233-277); aplica a troca de seleção localmente antes da chamada de API (331-343). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/tools.rs:155-249` | \[T\] Mapeia tool\_name para kind ACP e extrai locations por tipo de tool (patch incluído); injeta cwd no raw\_input de shell quando ausente (214-224); converte data:image URIs de tool results em imagem ACP e lê texto de read via read\_display\_text (230-249). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/tools/patch.rs:29-310` | \[T,S\] Parser e aplicador do formato patch \*\*\* Begin/End Patch com busca fuzzy de 4 níveis de comparação, normalização unicode e tolerância a heredoc — melhora assertividade de edição. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/translate.rs:64-106,640-656` | \[C,L\] Agrega tokens por turno (input/output/reasoning/cache read/write) e mapeia finish/erro para stopReason do ACP (end\_turn/max\_tokens/refusal/cancelled); expõe retry agendado via \_meta opencode/retry (454-463). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/acp/src/turn.rs:35-36,343-460,545-564` | \[L,P,C\] Steering com resume:false que não inicia turno novo; contexto embutido vira mensagem synthetic 'ACP embedded context'; cancel drena eventos por até 5 s antes de abortar; usage\_update reporta used/size de contexto e custo USD ao cliente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api-types/src/tool.rs:253-268` | \[P,T\] read\_display\_text desembrulha o envelope JSON de página do tool Read (content/encoding utf8 ou entries) e devolve só o texto humano, evitando mandar envelope ao modelo/UI. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api-types/src/tool.rs:51-58` | \[T,S\] canonical\_tool\_name mapeia aliases legados (bash→shell, task→subagent, apply\_patch→patch) antes de classificar a tool, mantendo nomes de permissão estáveis entre versões. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/client.rs:116-131` | \[S\] Client::url recusa path que resolve para outra origem antes de anexar credenciais, impedindo vazamento de auth para host externo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/client.rs:16-39` | \[S,M\] Credenciais viajam em header authorization: Basic ou, quando o canal não leva headers, em ?auth\_token=; Debug redige a senha. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/client_mcp.rs:147-173` | \[L\] Reconexão do socket MCP com backoff exponencial 500ms→10s; backoff só reseta após notifications/initialized, então attach falho continua crescendo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/client_mcp.rs:16-45` | \[X\] Tools MCP expostas ao servidor OpenCode: schema JSON sempre com type: "object", descrição opcional, session ID do chamador via \_meta\["ai.opencode/sessionID"\]; argumentos não validados. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/events.rs:162-170` | \[L\] Connection::resync força troca imediata do stream sem delay de reconexão (ex.: rede restaurada), só quando conectado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/events.rs:305-371` | \[L,C\] Loop SSE: idle timeout com grace de 1s para eventos bufferizados, merge de deltas adjacentes no flush, fila cheia derruba o stream e reconecta em vez de perder deltas silenciosamente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/events.rs:76-96` | \[L\] Opções do loop de eventos: flush 10ms, idle 45s, connect 2s, reconnect 1s, fila limitada de 256 batches. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/sse.rs:12-13` | \[S\] MAX\_EVENT\_UNITS = 16 MiB em unidades UTF-16 limita cada evento SSE em buffer; proteção contra evento gigante que um cliente de eventos pode adotar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/transport.rs:215-262` | \[S\] fetch reimplementa redirects do Bun: máx. 126 saltos, remove authorization/cookie/proxy-authorization ao mudar de origem, converte 301/302 POST e 303 em GET sem corpo. Um harness pode adotar a mesma regra ao seguir redirects com credenciais. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/api/src/ws.rs:25-27` | \[S\] QUEUE = 256 limita as filas de mensagens do socket em ambas as direções; sockets autenticam por ticket na query ou authorization no handshake. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/args.rs:278-284` | \[S\] Flags de permissão --auto, --yolo e --dangerously-skip-permissions (ocultas) viram auto(); --no-plugins desliga plugins externos — controle direto de assertividade/segurança do agente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/args.rs:303-527` | \[X\] Tabela ROOT/Spec define toda a gramática: subcomandos mcp add/auth/logout, plugin, pair, serve, machine — superfície de extensão do CLI. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/args.rs:419-456` | \[P,L,M\] mini/run: --replay-limit (default 200 mensagens no replay), --fork, --model provider/model\[#variant\], --agent, --file (até 100 anexos), --prompt, --archived para runs em CI — knobs de histórico, modelo e anexos. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/askpass.rs:8-86` | \[S\] Askpass SSH via TCP localhost com token (OPENCODE\_SSH\_ASKPASS\_TOKEN), timeout de 5 min e parse de porta compatível com JS — prompt de credencial fora do terminal com autenticação por token. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/acp.rs:8-27` | \[X\] acp define OPENCODE\_CLIENT=acp antes do logger e delega a opencode\_acp::run — entrada do servidor Agent Client Protocol. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/auth.rs:182-185` | \[S\] export avisa "the output contains secrets" quando stdout é terminal antes de imprimir credenciais; chave de API lida via prompt::password (linha 785) para não ecoar no terminal. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/auth.rs:~100-110` | \[L\] Attempt cancela a tentativa OAuth ou de comando no Drop, com teto de 5 s no cancelamento; sinal de shutdown dispara o mesmo cancelamento. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/auth.rs:~470-500` | \[S\] import valida o export contra schema estrito antes de qualquer criacao no servidor; erro aponta o caminho (ex.: \[0\]\["value"\]); configuration do legado funde em metadata com precedencia da resposta do formulario. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/auth.rs:~560-600` | \[T\] answer\_form: respostas por --answer so para campos ativos (when); campo nao ativo informado e erro; validacao de opcoes e min/max antes do envio. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/client.rs:104-116` | \[X\] wait\_for\_plugins: comandos one-shot fazem polling em plugin\_list a cada 25 ms por até 5 s até a lista encher, pois o servidor responde antes dos plugins carregarem; um harness poderia esperar MCP/skills prontos antes de montar o catálogo de tools. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/debug.rs:53-87` | \[S\] redact(): mascara valores cuja chave casa com regex de segredo (api.?key\|secret\|password\|token$\|authorization$\|cookie$\|credential\|private.?key), todos os valores sob headers, e URLs com userinfo ou query param secreto antes de imprimir a config. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/default.rs:90-101` | \[S\] wiring de args.permissions.auto() (modo de aprovação), no\_plugins e session\_environment para serviço gerenciado ao lançar a TUI — seleção de política de permissão/autonomia do agente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/mcp.rs:107-118` | \[X\] mcp add edita opencode.json(c) via jsonc::modify preservando comentários/formatação; re-auth OAuth remove credenciais antigas só depois que a nova é gravada (linhas 188-197), mantendo fallback em falha. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/mini.rs:27-35` | \[L\] --fork exige --continue ou --session; stdin::merge\_input combina stdin piped com --prompt como input inicial da sessão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/pair.rs:145-169` | \[S\] consentimento antes de expor o servidor: --remote pede confirmação interativa (ou --yes) na primeira vez, grava remote\_accepted, e aborta com 130/1 sem terminal; QR exclui URLs loopback. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/plugin.rs:47-60` | \[X\] detecta plugin TUI recém-instalado que o binário não carregará (build sem feature ts ou OPENCODE\_PLUGIN\_JS desligado) e avisa explicitamente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/run.rs:163-198` | \[P,L\] read\_stdin\_if\_ready distingue FIFO/arquivo de socket via poll com grace; merge\_input concatena mensagem+stdin; SIGINT/SIGTERM abortam a sessão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/run.rs:84-98` | \[P\] stdin piped vira contexto extra do prompt; com mensagem por argumento, stdin só é lido se tiver dados em até PIPED\_INPUT\_GRACE (1s), evitando travar em stdin aberto. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/commands/stats.rs:629-648` | \[U\] teste garante que nomes de modelo/tool não injetam sequências de escape no terminal (terminal\_text sanitiza) — sanitização de saída para segurança de terminal. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/main.rs:84-89` | \[S\] logged\_args censura valores de service set \<key\> \<value\> e service set env \<name\> \<value\> como \<redacted\> nos logs, preservando flags. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/panic.rs:8-27` | \[X\] hook de panic: panics em workers vão ao log; panic na thread de UI restaura terminal e sai 101; panic capturado pelo plugin host não derruba o app. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/prompt/mod.rs:57-61` | \[S\] clean remove sequências de escape ANSI de texto não confiável antes de estilizar/exibir, impedindo injeção de escapes no terminal. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/prompt/select.rs:19-24` | \[S\] Choice::new/hint aplicam clean a labels e hints; teste (linhas 344-348) prova que payload OSC52 de clipboard é removido. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/prompt/text.rs:136-191` | \[S\] prompt de senha mascara cada caractere digitado (mantendo quebras de linha) para não ecoar segredo no terminal. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/run/files.rs:10-57` | \[P,T\] run -f anexa arquivos ao prompt: teto de 10 MiB, rejeita diretório/arquivo especial/FIFO (O\_NONBLOCK), classifica texto vs binário (NUL ou \>30% de bytes de controle) e decide inline em \<file name="..."\> ou data URL base64 por MIME. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/run/prompt.rs:28-30` | \[L,S\] Em run não interativo, permissão negada vira feedback ao modelo ("rejected... continue without this action") e pergunta cancelada vira feedback ("cancelled... make reasonable assumptions"), mantendo o agente em vez de travar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/run/prompt.rs:282-310` | \[P,L\] O prompt é admitido com delivery: Steer e texto juntando mensagem + arquivos inline com \n\n; anexos binários vão como files attachment. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/run/prompt.rs:355-362` | \[L,S\] Na cancelamento, jobs de image/video/codemode não canceláveis via API não bloqueiam o exit — o run retorna sem esperar por eles. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/run/prompt.rs:543-602` | \[S\] --auto aprova permissões uma vez; sem ele, auto-rejeita; formulários globais só são cancelados quando a location bate com o diretório do run (segurança em servidor compartilhado). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/cli/src/signals.rs:9-10` | \[L\] Teardown em sinal tem deadline de 10 s; segundo sinal ou timeout reporta os passos pendentes e força exit com código 1. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/drive/src/capture.rs:8-44` | \[T\] Serializa o frame renderizado em JSON compacto de spans (texto+fg/bg/atributos agrupados) e responde ui.matches por substring no texto da tela. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/drive/src/lib.rs:40-78` | \[X\] Servidor WebSocket headless (OPENCODE\_DRIVE) aceita requests JSON-RPC por socket, executa na thread de UI e alimenta eventos de input reais ao app. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/drive/src/protocol.rs:8-23` | \[X\] Handshake simulation.handshake com negociação de papel, versão e capabilities (ui.type, ui.capture, ui.matches etc.) antes de aceitar requests. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/local/src/cli_config.rs:170` | PromptPaste { Compact, Full } e :178 Permissions { Prompt, Autoaccept }: config do TUI controla se texto colado vai compactado ou integral ao prompt e se ações pedem aprovação ou autoaceitam — mecanismos de P (quanto vai ao modelo) e S (aprovação) adotáveis por um harness. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/local/src/jsonl.rs:15-17` | tetos MAX\_HISTORY\_ENTRIES=50, MAX\_STASH\_ENTRIES=50, MAX\_FRECENCY\_ENTRIES=1000 e dedup de entrada consecutiva idêntica (append, linhas 131-138): limita o histórico de prompts e o stash com trim só no load e append atômico sob lock — controle de custo/contexto e concorrência multi-cliente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/local/src/migrate.rs:387-396` | \[P\] Migração v1→v2 mapeia paste\_summary\_enabled (kv.json) para prompt.paste "compact"\|"full": colar texto grande pode ser resumido/truncado antes de ir ao modelo, escolha persistida por config. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/local/src/model_pref.rs:130-142` | \[M\] cycle\_speed ordena velocidades lentas→standard→rápidas com wrap e persiste por modelo; resolve\_variant/save\_variant guardam variante (ex.: "default" sobrescreve a configurada do agente) — seleção de velocidade/variante afeta custo e parâmetros do modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/local/src/registration.rs:27-38` | \[S\] Debug de Registration redige password como \<redacted\> e arquivo de registro exige modo 0600 — padrão de não vazar segredos em logs. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/local/src/service_config.rs:43-56` | \[S\] Debug de Info redige password e remote.route; get sem chave omite senha e esvazia o objeto remote; senha gerada com 32 bytes aleatórios base64url e escrita 0600 atômica. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/footers/form.rs:213-236` | \[T\] unsupported() bloqueia formulários que o Mini não renderiza (campos desconhecidos, condicionais when, pattern em string) e invalid()/commit() validam respostas antes de submeter; o pedido permanece pendente em vez de ser respondido errado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/footers/mod.rs:1571-1599` | \[S\] send\_permission: resposta de permissão vai ao servidor com decision e message opcional de rejeição, que retroalimenta o agente; falha de envio reabilita o estado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/footers/mod.rs:1861-1870` | \[S\] open\_url: URL de formulário externo só abre se web\_url validar esquema web; stdin/stdout/stderr nulos e falha silenciosa impedem execução de programa local. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/footers/mod.rs:890-956` | \[L,S\] sync/show: pedidos de permissão e formulários de sessão e de filhos substituem o composer; fila de prompts pendentes com Delivery::Queue vs Delivery::Steer decide quando texto do usuário entra no turno. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/footers/permission.rs:84-134` | \[S\] Máquina de estágios da permissão: "Always allow" exige confirmação em segundo estágio (Stage::Always), rejeição coleta message enviada no PermissionReply, e choices omite Always quando o request não tem save. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/api.rs:118-130` | \[L,P\] history busca as 200 mensagens mais recentes da sessão e filtra só User, alimentando o recall de prompts do composer. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/api.rs:134-171` | \[L,X\] admit envia session.prompt ou session.command com arrays files/agents/skills e delivery (steer/queue); skills retornadas pelo inbox são mescladas. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/api.rs:183-213` | \[L\] compact, queued\_action (cancel/update entre queue e steer) e select (switch agent/model antes de prompt comum; comandos mantêm seleção). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/complete.rs:117-194` | \[P,X\] Menções @agente (subagentes não-primary visíveis), @referência (vira part File com mime application/x-directory) e @arquivo#linha-fim com range ?start=&end= na URL. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/complete.rs:83-115` | \[X,P\] Slash completion mescla comandos do servidor com built-ins (/editor, /settings, /new, /compact, /exit,/quit,/q), marcando :mcp e escondendo built-ins de mesmo nome. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/images.rs:12-32` | \[P\] images deduplica partes File data:image/ por chave (filename, description, mention.text, url), evitando enviar a mesma imagem colada duas vezes. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/mod.rs:1027-1114` | \[L,X\] submit\_prompt: resolve slash command do catálogo, trata /new /compact /settings e exit localmente, entrega via hook submit, e restaura o draft se rejeitado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/mod.rs:1268-1338` | \[P\] Paste: clipboard lê image/png+text/plain; attach::resolve converte colagem grande em arquivos anexos (data URI) em vez de texto inline, quando may\_attach permite. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/mod.rs:1405-1570` | \[U\] Keymap em camadas: ! entra em shell mode, Escape sai/interrompe sessão, prompt.queue, history, autocomplete — afeta o que vira prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/parts.rs:262-280` | \[L\] Palavras locais :q, /exit, /quit, /q, /new, /compact, /settings reconhecidas sem ir ao servidor. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/parts.rs:86-201` | \[P,L\] RunPrompt: partes File/Agent/Skill com mention (start/end/text), inline\_files serializa data URIs base64, files/agents/skills montam o payload do prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/prompt/queue.rs:57-143` | \[L\] Fila serializada: prompt durante turno ativo vira follow-up admitido um a um (com message\_id próprio e delivery queue/steer); /new e /compact nunca são follow-ups; take\_admissions faz o turno liquidar mais uma vez. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/shell.rs:1011-1062` | \[L\] Fila de prompts do mini: submit enfileira ou admite conforme sessão pronta; Work::Run/Compact/New drenados um por vez por pump. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/shell.rs:1105-1211` | \[L,M\] send: delivery padrão Delivery::Steer para prompts admitidos à sessão; troca de agente/modelo via prompt::api::select antes de admitir; /compact chama session.compact. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/shell.rs:1216-1253,1417-1453` | \[L\] settle\_admissions/settle: turnos esperam o settle da sessão e re-settle se prompts foram admitidos durante o turno (await admissions). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/shell.rs:1278-1332` | \[L\] admit\_next: prompts submetidos durante um turno vão ao inbox um por vez, em ordem, via input.admit com delivery steer/queue. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/shell.rs:1497-1537` | \[L\] Dois Esc em 5s interrompem o turno (session.interrupt); turno de shell ! aborta a requisição local em vez de interromper a sessão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/shell.rs:464-595,2002-2010` | \[M\] Resolução de modelo/variante: --model vence, variante da sessão retomada só vale para o mesmo modelo, variante salva por preferência; catálogo recarrega em eventos \*.updated. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/shell.rs:953-961` | \[C\] contextLimit: percentual de uso do contexto calculado como tokens / context\_limit do modelo, exibido como % ctx no status. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/stdin.rs:34-42` | \[P\] merge\_input combina stdin piped e --prompt numa única mensagem inicial, cada um em linha própria; ambos vazios retornam None — mecanismo simples de montagem do prompt inicial. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/subagents.rs:20-28` | \[X,L\] limites duros do rastreador de subagentes: CHILD\_MESSAGE\_LIMIT=80 mensagens por filho, FAMILY\_LIMIT=100 filhos, EVENT\_BUFFER\_LIMIT=64 eventos em buffer durante descoberta/hidratação, DISCOVERY\_CONCURRENCY=8. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/subagents.rs:538-567` | \[X\] eventos de sessões desconhecidas são bufferizados (pending, teto 64) enquanto a linhagem é descoberta, e reexecutados em ordem via admit — padrão de replay ordenado para filhos descobertos tardiamente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/subagents.rs:699-702` | \[L\] retry de bloqueios com backoff exponencial: RETRY\_INITIAL\_MS=50 dobrando por tentativa (\<\< attempt.min(30)), teto RETRY\_MAX\_MS=2000, com epoch invalidando retries obsoletos. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/tools.rs:488-500` | \[T\] task\_result extrai o conteúdo dentro de \<task\_result\>...\</task\_result\> da saída de subagente e remove linhas task\_id: — parsing de envelope de resultado de subagente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/tools.rs:502-518` | \[T\] structured\_fallback serializa metadata de tool desconhecida como JSON pretty e trunca em STRUCTURED\_FALLBACK\_LENGTH=4096 chars com sufixo … \[truncated\] — cap de saída de ferramenta. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/mini/src/variants.rs:99-116` | \[M\] resolve\_variant: precedência flag CLI \> variante da sessão \> variante salva, cada uma normalizada e só aceita se o modelo a oferece — resolução de parâmetro de modelo (esforço/variante). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/canvas.rs:35-45` | \[X,S\] check() lê a display list inteira antes de o host guardá-la e impõe limites MAX\_BYTES=1MiB, MAX\_OPS=65536 (célula conta 1), MAX\_TEXT\_BYTES=65536, MAX\_CLIPS=32; lista malformada é recusada e acima do limite vira placeholder — padrão de payload limitado e validado antes de aceitar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/claim.rs:136-150` | \[X\] METADATA\_BYTES=4096: metadata JSON de um ToolPart é cortada em 4096 bytes e a saída da tool vira Source::PartOutput (PartRef por session+part) que o host lê sob demanda, sem o plugin copiar — limita o payload por chamada de tool entregue a uma view. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs:1247-1369,1583-1882` | \[X\] Enum Request/HostRequest é o contrato host↔plugin completo: renders, eventos, replies, fetch, dialogs, timers, owner — modelo de IPC por mensagens JSON com tag="type" e resultados por variante. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs:1510-1568,2809-2816,3262-3268` | \[P,S\] image\_size/ImageBounds: o plugin lê só o header de PNG/GIF/JPEG/WebP para saber dimensões sem decodificar; host com image-bounds declara bytes e side máximos e o SDK responde None localmente para bytes acima dos limites, sem enviar ao host. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs:1715-1722,3011-3018,3372-3378,3954-3974` | \[S\] HostRequest::Checkpoint/Rollback: o SDK marca efeitos pedidos por um callback e os desfaz (incluindo storage) se o callback de dispose panicar — rollback de efeitos de plugin por marca. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs:1884-1894` | \[P\] Composer.text é o texto como o composer mostra: "a compact paste is its label, such as \[Pasted ~3 lines\]" — colar texto grande vira um rótulo curto no contexto visível. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs:2137-2163` | \[T,S\] Fetch via proxy do host: recusa path que sai da origin do servidor antes de anexar credenciais, e erros de status devolvem body "trimmed and cut at 200 characters"; só 2xx responde JSON, bytes:true devolve base64. Modelo de chamada server-side com guarda de credencial e truncamento de erro. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs:2973-2976` | \[S\] Host::scroll documenta restrição: verbos de scroll do transcript só vêm de input do usuário (tecla, clique, paleta), "never from a view, layout, a wake, a reply, a command the plugin dispatched or the report of its own step" — separação de autoridade entre causas. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs:3466-3501,3633-3641,3954-3988` | \[X,S\] Waker revogável por clone com espera de wakes em andamento; dispose/abandon revogam waker e link de threads antes dos callbacks; plugin que falhou tem disposers descartados sem rodar — ciclo de vida com revogação segura. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs:3654-3661,3770-3778` | \[L,X\] on\_event nunca entrega deltas de streaming (session.text.delta, session.reasoning.delta, session.tool.input.delta, session.compaction.delta); backlog de eventos acima de 1024 pula os mais antigos; on\_deltas entrega deltas separados, no máximo uma vez por frame, e o host guarda no máximo 4096 entre chamadas, descartando os mais antigos. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs:75-79,2933-2948` | \[L\] MIN\_TIMER = 20ms e MAX\_TIMERS = 32 limitam timers de plugin; timer\_ms arredonda para cima em milissegundos inteiros — limites de recursos por plugin. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/mail.rs:17-160` | \[L,X\] mailbox limitado a BOUND=256 mensagens pendentes por plugin, nunca bloqueia, e replace(key) coalesce mensagens com a mesma chave não vazia: mecanismo de orçamento de fila e dedup que um harness pode usar para conter floods de feedback de subagentes/threads. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/mail.rs:17-18` | \[L,S\] BOUND = 256 mensagens pendentes por plugin; send acima disso devolve Full sem guardar; replace coalesce a ultima mensagem por chave. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/schema/wire.rs:785-823` | \[T\] claim\_tool() reduz o tool call que uma view de plugin recebe: content de chamadas completed vira array vazio (maxItems: 0, o output real é lido via fonte part-output sob demanda) e metadata acima de 4096 bytes de JSON é esvaziada — padrão de "tool output sob demanda" para economizar contexto. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/schema/wire.rs:826-856` | \[T,U\] draw\_list() declara o formato binário do draw com limites explícitos (x-limits: bytes, operações, text-bytes, clips) e registros auto-descritivos que leitores desconhecidos pulam — versionamento/extensibilidade de protocolo binário. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/task.rs:561-686` | \[L,X\] cada task guarda o owner da call que a iniciou e é pollada sob esse owner (set\_owner), com fila de wakers deduplicada (queued atômico) e cancelamento CANCELLED quando o mount fecha — rastreamento de ownership/cancelamento reutilizável em harness de subagentes. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/task.rs:689-739` | \[L,X\] abandon()/dispose dropam todas as tasks sob catch\_unwind individual, limpam replies/answers e marcam disposed para nenhum poll futuro — teardown seguro de trabalho assíncrono pendente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin-abi/src/task.rs:79-129` | \[L,X\] tetos duros de concorrência do plugin: MAX\_TASKS=256, MAX\_THREADS=4 para Cx::blocking, ANSWERS=64 slots de diálogo; spawn além do teto falha a call. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/activation.rs:231-246` | \[X,L\] timers de plugin limitados a abi::MAX\_TIMERS com recusa imediata e cancelamento no dispose; harness pode adotar teto de timers por extensão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/activation.rs:292-326` | \[L,X\] step() drena o mailbox uma mensagem por update sob orçamento de frame; mensagens e relatórios de pânico têm prioridade sobre wakes, com primeira causa preservada. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/activation.rs:379-530` | \[X,L\] Wake coalescing atômico (PENDING/HINTED/POSTED): rajada de wakes vira um Woken por vez e fila cheia segura só uma thread por ativação. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/contain/mod.rs:34-66` | \[X\] Contenção de pânico de plugins: catch envolve cada chamada e filter\_panics substitui o hook de pânico para que pânico de plugin seja logado e desfeito sem derrubar o app. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/contain/mod.rs:69-123` | \[X\] Orçamento de chamadas de plugin configurável por OPENCODE\_PLUGIN\_LIMITS: frame=1ms por plugin, all=4ms total, overrun=100ms por CPU, janela de 120 frames e regra de lentidão (\>12 frames acima do orçamento); Limits::parse valida name=value com unidades us/ms/s e contagens. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/contain/mod.rs:737-779` | \[U\] Leitura de tempo de fila de execução via /proc/thread-self/schedstat e CPU de thread via CLOCK\_THREAD\_CPUTIME\_ID, para cobrar do plugin só o tempo em que rodou de fato. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/image.rs:17-60,146-215` | \[X\] Decodificação de imagens de plugins fora da thread de UI: 2 workers fixos (WORKERS=2), Reservation que reserva bytes por plugin e devolve via limits::release, e validação de tamanho do header antes do decode (decode\_as rejeita pixels de tamanho divergente). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/interact.rs:110-127,968-1062` | \[X\] Hold de input limitado: HOLD\_LIMIT=256 eventos enfileirados com timer input::HOLD; ao liberar, eventos são re-roteados só se o foco não mudou, senão descartados. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/interact.rs:20-21,426-452,464-475,1513-1527` | \[X\] Guardas de input de plugins: comandos reservados plugins.list/plugins.toggle não podem ser tomados por binds; binds de teclas imprimíveis em escopo global não disparam enquanto o composer/editor tem foco; escape não pode ser bindado por superfície de diálogo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/interact.rs:939-956` | \[X\] Acorde reservado (Ctrl+C): encerra modos de plugins, descarta holds e foco pendente, e suspende camadas de plugins até o foco se mover. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/lib.rs:1185-1215,1840-1865` | \[S\] Falha de plugin (panic ou overrun acima de contain::Limits) isola: revoga keymap/subscriptions, invalida claims, descarta activation, toasta "Run /plugins"; built-in overrun é logado como host bug, plugin externo falha de verdade. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/lib.rs:1221-1250,1800-1834` | \[S\] Chamada de plugin isolada: panique não executa efeitos enfileirados e restaura escritas de storage via Undo; checkpoint()/rollback() desfaz efeitos e writes parciais por marca de efeitos+writes (mark/marked). Mecanismo de rollback transacional de efeitos de plugin. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/lib.rs:129-137,2407-2410` | \[S\] Plugin de projeto não carrega sem aprovação: Status::Pending mostra toast "This project wants to run a plugin inside opencode. Run /plugins to approve or decline it"; Declined nunca mais pergunta. Aprovação por alvo de build. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/lib.rs:1587-1600,1670-1720` | \[M\] Plugin pode trocar modelo/variant do próximo prompt (set\_model/set\_variant) e validar contra lista do host; Staged faz chamadas do mesmo call verem seleções anteriores; tab\_allowed e theme\_file\_name validam efeitos. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/lib.rs:1879-2047` | \[L,X\] Fila de efeitos de plugins com limites duros: CHAIN=64 para dispatch recursivo, QUEUE=1\<\<16 efeitos pendentes, FRAME\_EFFECTS=1024 por frame pintado; exceder descarta/recusa com log e has\_room reserva espaço antes de dar RequestId. Harness pode adotar bound similar para efeitos/effects de extensões. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/lib.rs:1988-2095` | \[L,X\] flush() ordena efeitos por fila FIFO por thread, roda dentro de plugin callback e reentra com DEPTH para limitar aninhamento; budget por frame com FRAME\_SLOT=16ms e fechamento de frames lentos (close\_at\_paint/close\_idle). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/lib.rs:2520-2554,2729-2737,3380-3399` | \[X\] Diretivas plugins na config habilitam/desabilitam por seletor (\*, prefix.\*, -id), idempotente e reconciliável via set\_targets; padrões de ativação por config que um harness de extensões pode copiar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/limits.rs:149-179` | \[X,S\] bounds, room, charge, recharge e release reservam ou recusam recurso antes do host montar widgets, evitando esgotamento por plugin. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/limits.rs:6-59` | \[X,S\] Limits::default fixa tetos por plugin e globais para nós, linhas por frame, texto, hunks, bytes/lado de imagem e conteúdo decodificado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/approval.rs:30-94` | \[X,S\] Artifact::tree canonicaliza o diretório, fingerprinta metadados e hasheia arquivos mais package.json/lock do npm; stage copia para \<root\>/\<sha256\> e aborta se o hash copiado divergir. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/approval.rs:355-526` | \[X,S\] decisões persistem só em diretório absoluto fora do projeto, privado e gravável só pelo usuário; arquivo é regular, O\_NOFOLLOW, até 16 MiB, com lock de 3 s e replace atômico mode 600. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/mod.rs:218-222` | \[X,S\] without\_plugins (--no-plugins) lista todo alvo como skipped e não carrega nenhum plugin. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/mod.rs:320-348` | \[X,S\] vouched exige que a configuração global do usuário nomeie e habilite a parte de servidor; configuração de projeto pede mas não aprova, e -selector desabilita. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/mod.rs:714-747` | \[X,S\] plugin TypeScript de projeto só vai ao JS host após aprovação; árvore aprovada roda de cópia staged, e pacote npm do cache é aprovado por arquivos+manifests e roda in-place. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/mod.rs:796-837` | \[X,S\] plugin Luau de projeto usa o mesmo gate: artefato aprovado, staging por hash e build somente depois da decisão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/mod.rs:872-898` | \[X,S\] falha de novo build marca o target como failed, mas a versão anterior continua ativa e o erro ganha "(previous version still active)". | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/npm.rs:24-39` | \[X,S\] resolve não instala nada: aceita só spec registry/git válido, valida o nome como pacote npm e exige realpath dentro de \<cache\>/npm, recusando symlink para fora. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/npm.rs:555-575` | \[X,S\] o cache escolhe a maior geração numérica e, quando o spec git não traz nome, usa a primeira dependência do package.json da geração. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/requests.rs:104-151` | \[X,S\] Chaves de storage só valem se declaradas (storage\_key), escritas têm tamanho limitado (storage::bounded) e são registradas para undo; render/view (read\_only) não pode pedir efeito (113-115). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/loader/requests.rs:560-667` | \[X\] Teto de MOUNT\_REQUESTS=1024 requisições em voo por instância de mounts; cancel\_closed cancela na hora as requisições de um mount que fechou, espalhando cancels por frames. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/bind.rs:153-184` | \[X\] drop\_later manda valores JSON com mais de DROP\_HERE=64 partes para uma thread de drop, tirando custo de GC da thread de UI. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/bind.rs:196-211` | \[X,S\] plugin.json.decode recusa texto acima de limits.plugin\_content e valores com mais de VALUES\_A\_NODE\*nodes partes antes de construir tabelas Luau. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/bind.rs:542-553` | \[X\] Timer de plugin: ms NaN/≤0 vira zero, duração acima do representável vira Duration::MAX (nunca dispara), e erro do host volta como nil, why. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/bind.rs:597-611` | \[X\] read/host usam \_\_index preguiçoso: bindings só são materializados quando o plugin usa, economizando memória da VM. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/bind.rs:67-131` | \[X\] Cada plugin Luau roda em VM própria com limite de tempo e memória (Vm::new(compiled, limit, memory)); uma falha descarta a VM e o plugin nunca mais é chamado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/client.rs:80-126` | \[X,S\] plugin.client valida input contra a tabela de operações: campo desconhecido ou obrigatório ausente falham; SSE, headers e body binário são recusados por fetch de plugin. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/current.rs:17-129` | \[X,S\] Current/Enter limitam o que cada chamada alcança: fora da chamada o host é inalcançável, e render/view (Read/View) não pode pedir efeitos — capacidade por escopo de chamada. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/decode.rs:217-241,312-368` | \[X,S\] Decoder com orçamento de trabalho: limites de partes (VALUES\_A\_NODE\*nodes), bytes (plugin\_content), slots de tabela (SLOTS\_A\_NODE\*nodes, mínimo 1\<\<20, +32 por walk) e profundidade (2\*MAX\_DEPTH) recusam valores hostis antes de alocar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/decode.rs:552-599,1166-1197` | \[X\] Caminho rápido de decodificação de nós (box/text) com fallback para serde; chaves ordenadas por bytes para erro determinístico e recusa de chaves duplicadas que colidiriam em JSON. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/inputs.rs:69-211` | \[X,S\] Tabelas de input ao plugin são read-only e reutilizadas por ativação: campos nulos viram nil, listas só mudam os slots que diferem (fill\_list com diff por item) e o palette é cacheado por igualdade — isola o host e evita alocação por chamada. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/json.rs:26-34,93-136,194-201` | \[X\] Conversão JSON↔Luau com marcadores de metatable que preservam array/objeto em tabelas vazias, cache de 32 chaves de objeto por conversão e parts() que conta o custo de um valor para limites do host. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/mod.rs:38-67,87-169,255-387` | \[X,S\] Plugins Luau têm fontes limitadas a 1 MiB e 8 níveis, links para fora do diretório recusados, artefato de aprovação com prefixo luau: separado do host JS, e compilação em thread com re-leitura conferida por light-hash duplo para não compilar bytes diferentes dos aprovados. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/plugin.luau:54-64,111-149,191-220,336-358,605-617` | \[X\] SDK do plugin em Luau: no máximo 256 tasks estacionadas, erro de task \>64 KiB falha por latch em vez de estourar heap, 64 slots de resposta de diálogo, plugin.sleep limitado a 20ms e no máximo 32 timers, e json.encode determinístico com chaves em ordem de bytes. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/luau/vm.rs:16-45,121-191,353-400,540-573,575-683` | \[X,S\] VM sandboxed por ativação: heap cap 32 MiB, orçamento de CPU por interrupt que rearma a cada safepoint mesmo após pcall, GC ritmado acima de 8 MiB, print truncado a 4 KiB com controles escapados, loadstring removido e require restrito aos módulos do plugin, erros reportados com no máximo 10 frames .luau e texto sanitizado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/mailbox.rs:28-29,105-140,142-156,214-226` | \[X,L\] Fila limitada plugin→UI: orçamento de bytes (plugin\_content) e contagem (abi::BOUND), replace por chave em lugar, relatório de panic truncado a 4096 bytes e ordenação que entrega mensagens anteriores ao panic antes dele. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/node.rs:530-599` | \[X,S\] Limites de saída de plugins: fits, admits e admits\_lines medem profundidade (MAX\_DEPTH), nós, linhas e bytes de texto de um abi::Node/Line; conteúdo acima do limite vira placeholder ⋯ \<motivo\> em vez de derrubar o TUI, e títulos de borda são cortados em OT\_BUFFER\_TEXT\_BYTES\_MAX. Padrão de saída limitada com placeholder para conteúdo de extensão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/node.rs:738-815` | \[X\] Fences mantém chave estável por fence de plugin: a chave migra para o widget que substitui o bloco (streaming) e on\_fence\_gone é chamado uma única vez quando a saída some ou cai no code view; Fenced::Keep reutiliza o widget anterior. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/child.rs:37-73` | \[X,S\] Limits do processo JS host: fila de saída 1 MiB, 512 mensagens ordenadas e 8 MiB de inbox, 8 árvores não lidas (backpressure no pipe do filho), ack 1s, setup 10s, RSS 512 MiB com poll de 500ms; estouro de fila/inbox encerra o stream culpando o plugin dono da maioria dos bytes/mensagens. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/child.rs:428-464` | \[X,S\] Contenção do processo filho: grupo de processo próprio, PR\_SET\_PDEATHSIG+PR\_SET\_CHILD\_SUBREAPER no Linux (morre com o pai, adota descendentes órfãos), job KillOnClose no Windows, kill do grupo inteiro ao encerrar; stdout/stderr do filho são logados com limites (16 linhas de 4 KiB, 10 registros/s, 64 KiB total, 200 bytes exibidos) para não poluir nem quebrar o protocolo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/child.rs:509-557` | \[X,S\] deliver conta mensagens/bytes por plugin (owner), identifica o culpado de um flood (maioria \> 50% do total) e encerra o JS host com Event::Gone; evento único de fim impede mais entregas. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/child.rs:975-1037` | \[X,S\] Watchdog watch: evento não reconhecido dentro de ack (ou setup durante handshake/setup) gera Event::Hung; RSS acima do orçamento gera Event::Memory; atraso da thread de watch por stall da máquina é creditado em progress para não culpar o host; cada silêncio é nomeado uma vez. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/compat/paths.ts:26-33` | \[S\] inside(root, child): verificação de contenção de caminho por path.relative após stripVerbatim/real (realpath), rejeitando escapes ..; base para checagem de escopo de arquivos de plugins. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/compat/v2.ts:1812-1826` | \[M\] ui.model.variant expõe list/set: plugins trocam a variante do modelo corrente (parâmetro de reasoning/effort), validando contra a lista conhecida e reportando set-variant ao host — abstração nomeada de parâmetros de modelo que um harness pode adotar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:1017-1025` | \[X,L\] Comparação stateless de comandos evita reload de registro quando só muda estado enabled. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:1214-1238` | \[X,L\] Revisões de árvore fora de ordem/época velha são descartadas e o JS host é avisado (Refused) para reconstruir inteiro. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:1402-1409` | \[X,L\] Memo table do plugin limitada por contagem de nós keyed; exceder falha o plugin. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:1470-1475` | \[X,S\] CLAIMS=256 e FENCE\_BYTES=256 KiB: fence maior que isso mantém a visão de código do host e encerra o mount. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:1592-1613` | \[C,X\] Partes de claim adiadas quando a fila está cheia (backed\_up) e reenviadas após drenagem, evitando flood. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:1691-1708` | \[C,X\] Digest SHA-256 do part serializado evita reenviar árvore idêntica ao JS host. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:26-30` | \[X,L\] Limites WATCHES=128 leituras por plugin e RECT\_ROUNDS (STALLED) que congela pushes de rect quando o layout não assenta. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:59-61` | \[X,L\] EFFECTS=256: chamada que pede mais efeitos que isso falha o plugin inteiro. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:802-830` | \[X,L\] Detecção de layout em loop: pushes de rect param após N frames seguidos sem outra causa. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:834-913` | \[C,X\] Watch de leituras com orçamento de conteúdo (limits::Kind::Content), push só quando o hash muda, e leitura acima do limite vira erro em vez de snapshot. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs:929-934` | \[C,X\] Rota só é serializada na chamada quando o plugin não a observa via watch (evita duplicar snapshot). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:1000-1054` | \[X,T\] Chamada agrupa efeitos por mount; throw descarta todos; declined (false / não-consume) devolve a tecla ao host. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:1271-1278` | \[L,X\] ping/pong informa se há views sujas/em voo e se há comandos em retirada, para o host decidir. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:132-188` | \[S,L\] Watchdog: worker órfão mata o processo e todos os descendentes se o pai morrer ou o plugin travar (killAll via /proc). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:18-19` | \[U,X\] CONTROL\_CAP=256 KiB fragmenta frames de controle; TREE\_CAP=8 MiB recusa árvore grande (falha o plugin). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:27-64` | \[S,X\] Sandbox de imports: onResolve confina plugins a real-path aprovado, bloqueia módulos fora e serve módulos de runtime virtuais. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:396-488` | \[C,X\] Memoização de views: nó "keep" reutiliza subárvore, texto JSON idêntico não reenvia árvore, conteúdo via handles. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:494-532` | \[C,X\] Claims coalescem revisões em voo; hash Bun.hash do texto evita reenvio de árvore igual. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:638-655` | \[X,L\] uncommand atrasa 250 ms (UNCOMMAND) a remoção de comando para handover de mount pegar o nome. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:827-873` | \[X,L\] Setup async: efeitos e watches pedidos durante setup são enfileirados e enviados só quando o setup assenta. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:918-946` | \[X,S\] Cada geração de plugin apaga require.cache do seu diretório e importa com ?generation=seq; erro de pacote ausente vira mensagem acionável (sem auto-install). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts:972-997` | \[X,L\] deactivate rejeita todos os efeitos/fetches pendentes da ativação encerrada. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/mod.rs:1291-1533` | \[L\] Política de tamanho da fila do pipe: mensagens acima do frame viram partes base64 (split/admit/admits só se couberem no overflow), recusadas viram Skipped/Answered reduzido, e o que "settles" o trabalho do JS host tem reserva 2x do inbox (settle); estouro do reserve encerra o host em vez de deixar promessa pendurada. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/mod.rs:2035-2166` | \[L,X\] Supervisão do JS host: limite de ends (3) dentro de window (60s) encerra tudo; chamadas recebidas mas não iniciadas são reenviadas (at-least-once), as iniciadas e não concluídas nunca são reexecutadas (at-most-once); o load que rodou quando o host morreu falha sem tentar de novo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/mod.rs:2234-2495` | \[L\] Hold de input com deadline: comando de plugin que "holds" segura teclas/pastes por config.hold (50ms default); ao estourar, a tecla volta como declined e modo stalled deixa teclas passarem sem esperar JS host travado; HELD=64 entradas e acorde reservado (escape) cancelam o hold. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/mod.rs:241-269` | \[S\] find\_in/found\_in/outside recusam bun/opencode dentro do diretório do projeto (a menos que seja o HOME): um bun malicioso no repo nunca roda como host de plugins. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/mod.rs:2627-2650` | \[P\] Leitura vigiada de storage devolve o JSON parseado em vez do texto JSON re-escapado, evitando dupla codificação que podia dobrar o tamanho além do que o host aceita. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/mod.rs:280-355` | \[S\] O processo JS host roda com env\_clear + allowlist de variáveis (inherited), --no-env-file, --no-install, bunfig próprio com install.auto="disable" e diretório privado fora do projeto: impede que .env, bunfig.toml ou preload do projeto injetem código, e que plugin importe pacote do npm. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/mod.rs:435,1909-1970` | \[X,S\] Limite de mensagens "early" antes do registro: EARLY=256 mensagens e inbox bytes; quem excede "spilled" falha como um todo e seus efeitos são recusados (spill\_load/refuse\_spilled) — bound contra flood de um plugin ainda não registrado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/mod.rs:437-449,1993-2018` | \[X,S\] Anti-churn de plugins: no máximo RELOADS=64 mudanças de registro por plugin em RELOAD\_WINDOW=5s; reloads de ativações/versões obsoletas são Stale e não contam. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/proto.rs:217-233` | \[X\] seed avalia leituras do host (route, info, session) antes do setup do plugin e as envia no Down::Load, pois watch feita dentro do setup só responderia depois de retornar — padrão de "seed" para leituras síncronas. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/proto.rs:85-87` | \[X\] Resultados grandes de handlers são divididos em partes base64 ordenadas (Down::Part, Down::SnapshotPart, Down::AnsweredPart) e remontadas pelo lado JS, com flag parted marcando reassembla, evitando frames gigantes no pipe. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/tree.rs:255-280` | \[S,X\] Aprovação de plugin de projeto por SHA-256 da árvore inteira; stamp por metadados marca entradas "racy" (mudança \< 2s) como git, forçando re-hash — verificação de integridade antes de rodar bytes aprovados. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/pipe/wire.rs:15-18` | \[X,S\] Caps por tipo de frame (control/piece 256 KiB, tree 8 MiB) verificados antes de alocar payload; frame truncado/desconhecido/oversize quebra o stream inteiro (fail-closed). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/reconcile.rs:1071-1118` | \[X\] Admissão limitada de nós de UI de plugin: limites de texto, hunks, conteúdo e imagem por nó; estouro vira placeholder, imagem é admitida pelo header antes do decode. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/reconcile.rs:1251-1321` | \[X\] Modelo de custo por tipo de nó (ROW\_BYTES=1024, HUNK\_ROWS=30, CODE\_ROWS=2, CHUNKED\_ROWS para diff \>3000 linhas) mede texto só até o limite antes de contar linhas/hunks. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/reconcile.rs:423-486` | \[X\] Reconciliação por ids com Keep que reutiliza subárvores sem reconstruir widgets, com modo full que recusa keeps após uma árvore inválida. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/schedule.rs:108-170` | \[X\] Drenagem round-robin de plugins sob orçamento por frame (limits.frame) e global (limits.all), com rotação do servido primeiro e rearm do próximo frame. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/storage.rs:7-8` | \[X\] Limites de storage por plugin: KEYS = 128 chaves declaradas e VALUE\_BYTES = 256 \<\< 10 por valor; bounded\_merge recusa merge que exceda o teto e declare recusa a 129ª chave. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/surface.rs:1527-1542` | \[X\] admit\_content ordena o conteúdo dado por handle e admite só o que cabe no orçamento limits::Kind::Content do plugin; o excedente vai para dropped/over e vira placeholder, com ledger por plugin (content, content\_bytes). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/plugin/src/surface.rs:438-482` | \[X\] Admissão de imagem com orçamento: bytes ≤ limits.image\_bytes, maior lado ≤ limits.image\_side e width\*height\*4 bytes decodificados cobrados por plugin via limits::charge; acima disso vira Picture::Over (placeholder) sem decodificar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/service/src/follow.rs:55-145` | \[L,S\] O transporte do serviço gerenciado reroteia só requisições da mesma origem, troca o Basic auth e, em falha ou 401, redescobre o serviço sem repetir a requisição que falhou (o stream /api/event é excluído), evitando escrita duplicada. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/service/src/handoff.rs:24-153` | \[L,S\] Antes do restart busca o handoff de PTYs persistentes, valida expiração e formato, publica o sidecar atomicamente com modo 0600 e só exporta OPENCODE\_PTY\_HANDOFF quando o registro está atual e confere. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/service/src/probe.rs:11-166` | \[L,S\] A sonda de /api/info tem timeout de 2s, exige version string e pid inteiro não negativo, e decide só faz handoff de terminais quando o serviço está Ready; protocolo incompatível falha em vez de reutilizar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/service/src/spawn.rs:8-97` | \[T,L\] O contendor guarda só a cauda de stderr limitada a STDERR\_LIMIT de 8 KiB, drena o pipe em thread separada, aplica env add/remove e destaca o processo em grupo próprio. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/service/src/standalone.rs:40-128` | \[L,S\] O servidor privado sobe com OPENCODE\_PASSWORD aleatório de 32 bytes, concessão por stdin (EOF encerra), stdout drenado após ready line e parada SIGTERM→SIGKILL em 3s (taskkill /T /F no Windows). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/service/src/stop.rs:47-163` | \[L,S\] Antes de sinalizar, confirma que o PID ainda é o registrado via tempo de início em /proc ou sonda; depois SIGTERM, poll de 50ms×100, SIGKILL e remove o registro só se ele não mudou, evitando matar PID reutilizado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/connection.rs:17-135` | \[L\] Com o dono ocupado, segura até HELD = 65.536 eventos, funde deltas adjacentes, coalesce transições online e descarta ciclos down-up-down; ao ficar offline invalida leituras em vez de segurar estado obsoleto. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/core.rs:391-413` | \[L\] Em server.connected, a primeira conexão invalida só catálogos (o servidor não repete o que antecedeu a assinatura), enquanto reconexão sela âncoras e invalidate\_all, forçando releitura de tudo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/core.rs:463-471` | \[C,M\] SessionStepFailed com erro provider.budget-limit ou provider.model-budget-limit dispara refresh do catálogo UsageLimits, mantendo a noção de cota atualizada após recusa de budget. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/driver/mod.rs:563-726` | \[L\] A mailbox do dono é limitada por semáforo MAILBOX = 4096, com wake coalescido e retentativa em backoff de 1ms até 50ms quando o dono está ocupado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/driver/mod.rs:752-836` | \[L\] Os deltas de streaming ficam num ring por cursor de listener, limitado a DELTAS = 4096, podado pelo mínimo cursor, para não reter deltas já consumidos. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/driver/requests.rs:373-399` | \[P,T\] set\_omit\_tool\_file\_data/restore\_files: descarta payloads de arquivos de tool (ex.: screenshots) das mensagens guardadas e re-lê sob demanda quando o cliente passa a exibi-los, economizando dados na thread. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/driver/requests.rs:509-559` | \[L\] load\_pages pagina o histórico antigo por cursor com cancelamento e republica do cursor novo se um refresh o mover, evitando lacunas na transcrição. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/environment.rs:7-19` | \[S\] session\_environment/filter remove OPENCODE\_PASSWORD e OPENCODE\_SERVER\_PASSWORD do ambiente enviado ao servidor para shells/tools. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/forms.rs:9-12,62-107` | \[X\] elicitations globais de MCP guardam location própria e remoção filtra por location, já que o owner "global" não carrega sessão real. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/inbox.rs:447-560` | \[L\] admissão otimista de prompt/compactação com ID mintado pelo cliente, rollback só do que o servidor não confirmou, e coalescing de compactions (gesto duplicado retorna a mesma requisição). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/inbox.rs:81-100` | \[L\] pending\_status classifica cada prompt pendente como Starting/Steering/Queued/Stranded a partir do último idle e das mensagens entregues, definindo quando entra no turno do modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/jobs.rs:50-62,192-216` | \[X\] job de subagente é o busy period do child session e end\_subagent\_jobs/owned\_jobs o atribuem à árvore pelo parent, cobrindo servidores sem evento de fim de job. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/messages.rs:1018-1028` | \[S\] revert\_messages trunca o transcript no limite do session.revert.committed, sustentando undo/revert de conversa. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/messages.rs:271-323` | \[P\] omit\_file\_data esvazia payloads data: base64 de arquivos em resultados de tools antes de guardar, mantendo data:\<mime\>;base64, como marcador; economiza memória/tráfego de conteúdo grande. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/permissions.rs:62-102` | \[S\] Overlay de pedidos de permissão durante leitura em voo: asks/replies que chegam no meio são aplicados sobre o snapshot e overflow (\>1024) força releitura, mantendo estado de aprovação consistente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/sessions.rs:421-429` | \[C\] cost() soma o custo de toda a família (subagentes) no root, agregando custo por árvore de sessão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/sessions.rs:621-659` | \[P\] Seleção de agente/modelo vira linha no transcript (AgentSwitched/ModelSwitched), registrando troca de modelo no histórico. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/state.rs:19-34` | \[P,T\] MESSAGE\_PAGE=20 limita a primeira página do transcript e omit\_tool\_file\_data é opção para dropar dados data: de arquivos de tools. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/target.rs:278-299` | \[M\] parse\_model aceita provider/model e provider/model#variant, validando provider, id e variant não vazios. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/target.rs:85-164` | \[L\] Resolve sessão para --session/--continue/--fork: pagina session.list (50/página, desc, sem arquivadas) até achar a sessão top-level do diretório exato, e session.fork quando --fork. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/store/src/target.rs:~45-55` | \[L\] latest\_session pagina de 50 em 50 ate achar a sessao do diretorio exato; erro de mutacao (create, fork, upload) nao deve ser repetido porque o servidor pode ter aplicado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/app.rs:470-476` | \[P\] Data::new recebe omit\_tool\_file\_data: !image\_preview(config): flag que suprime dados de arquivo de tools quando preview de imagem está desligado, reduzindo payload ao modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/app.rs:803-818` | \[L\] Comandos slash da paleta esperam interrupts pendentes da sessão (prompt.after\_interrupts) antes de despachar, evitando prompt durante cancelamento. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/client_mcp/mod.rs:128-171` | \[X\] Socket MCP do cliente expõe tools open\_terminal e write\_terminal ao agente (experimento client-mcp), com schemas JSON e handlers que abrem/escrevem em PTY da sessão sem roubar foco. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/error_details.rs:165-179` | \[P\] details() monta prompt de investigação ("Investigate why this OpenCode component failed…", inclui diagnostic\_ref e proíbe expor credenciais) injetado no composer pela ação "investigate". | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/experiments.rs:16-20` | \[X\] Flag de experimento client-mcp ("TUI tools") persiste experimental.client-mcp na config, habilitando as tools de terminal para o agente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/fork.rs:14-90` | \[L\] Fork de sessão antes de prompt selecionado, restaurando rascunho projetado com arquivos, agentes e skills; preserva contexto e permite continuar de ponto anterior. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/free_models.rs:63-98` | \[M\] Filtra modelos gratuitos não depreciados e variantes de velocidade, depois ranqueia favoritos e uso recente para seleção estável. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/go_upsell.rs:568-617` | \[M,L\] Após OAuth, recarrega catálogos e escolhe o primeiro modelo opencode-go não depreciado, retomando o prompt se o contexto continuar válido. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/integration/mod.rs:1319-1349` | \[X,M\] Após conectar, recarrega catálogos de integração, modelos e provedores e abre o seletor de modelos filtrado pelo provedor conectado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/integration/mod.rs:263-287` | \[X\] Auto-connect de integração solicitada pelo diálogo MCP assim que ela aparece no catálogo, sem novo comando do usuário. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/mcp.rs:195-241` | \[X\] Toggle connect/disconnect de servidor MCP sob demanda via experimental\_mcp\_connect/disconnect; needs\_auth dispara fluxo de integração/sign-in e volta à lista. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/message.rs:37-68` | \[S\] Revert de mensagem: chama session\_revert\_stage e restaura o texto do usuário (incluindo files/agents/skills projetados) no composer, desfazendo mensagens e mudanças de arquivo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/model.rs:15-17,490-519` | \[C,M\] is\_free marca modelo grátis quando todo cost.input == 0.0; usage\_alerts dispara toast uma vez por modelo ao atingir nível low/reached de uso, com ação "Switch model"/"View usage". | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/model.rs:379-392,523-532` | \[M\] Ao escolher modelo, oferece seletor de variantes (thinking/effort) se a atual não vale; prompt\_selection envia agent+model+variant como metadados do prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/open.rs:662-745` | \[S\] Criação de worktree (worktree\_create) seguida de navigate\_home troca o diretório de trabalho da sessão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/pending_steer.rs:6-25` | \[L\] Pending steer pode voltar à fila (Action::Queue) ou ser deletado (Action::Cancel) antes de entrar no loop. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/queued.rs:79-103` | \[L\] Prompts enfileirados podem ser steerados (Action::Steer), deletados (Action::Cancel) ou desfeitos (view.undo) — controle da fila de entrada do modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/settings.rs:243-252,347-364` | \[P,S\] Configs que mudam o que vai ao modelo/segurança: session.permissions prompt vs autoaccept, prompt.editor inclui seleção do editor nos prompts, prompt.paste compact (resume) vs full para colagens grandes. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/skill.rs:100-115` | \[X\] Monta opções do seletor de skills a partir do catálogo: nome alinhado e descrição com whitespace colapsado; a seleção insere a skill no prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/speed.rs:14-34` | \[M\] Ordena velocidades do modelo (mais lentas → Standard → mais rápidas) e mostra multiplicador de preço no rodapé; set\_speed envia Some(id) ou None para Standard. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/stash.rs:10-52` | \[L\] Stash de prompts: restaurar remove a entrada e devolve o texto ao prompt; apagar exige dois toques (confirmação visual). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/usage.rs:47-97` | \[C\] model\_usage calcula saldo restante por modelo a partir de UsageLimitsInfo; level marca Out/Low/Reached comparando o saldo com o custo estimado de uma requisição (context/1M × input price), Low quando \< 3×. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/variant.rs:9-25` | \[M\] Seletor de variante do modelo com opção "Default"; set\_variant envia o id ou None. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/dialogs/worktrees.rs:683-694` | \[S\] move\_session envia SessionMoveInput para realocar a sessão a outro worktree/diretório, mudando o cwd do trabalho do agente; remoção de worktree exige confirmação com force após listar mudanças de arquivo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/features/clear.rs:18-33` | \[L\] /clear inicia sessão nova preservando modelo e agente atuais (set\_agent/set restaurados após navegar), resetando o contexto sem perder a escolha de modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/features/links.rs:63-90` | \[S\] open\_url/open só abrem http/https via web\_url e rejeitam host não-ASCII exigindo punycode; spawn detached com stdin/out/err nulos e wait em thread evita zumbi. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/features/location.rs:115-183` | \[L,S\] Sync de location com até 3 tentativas e backoff exponencial (500ms × 2^n), aborta em LocationNotFound; upload\_environment envia variáveis de ambiente do terminal uma única vez por sessão e conexão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/features/startup.rs:10-27` | \[M,X\] Args de startup: --model parseado como provider/model, --agent, --session, --fork, --no-plugins (desliga plugins externos) e mapa de environment enviado à sessão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/features/system_commands.rs:48-59,90-112` | \[P,T\] Toggle prompt.paste alterna "full"/"compact" (resumo de colagem antes de ir ao modelo); image\_preview liga/desliga retenção de payloads de screenshot e chama set\_omit\_tool\_file\_data/restore\_files no store. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/local.rs:448-466` | \[C\] Rótulo de limite de uso ("$x left", "Limit reached") calculado por modelo a partir de usage\_limits do Console; carrega limites só quando o provider é servido pelo Console. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/local.rs:611-644` | \[M\] Fallback de modelo em ordem: startup\_model validado, config, recent, primeiro do catálogo; nova sessão combina escolha por agente+location com config e fallback. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/local.rs:646-680` | \[M,C\] Variante e "speed" (modelo mais rápido/barato) lembradas por modelo; variant validada contra info.variants, speed gravada em model.json. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/approve.rs:9-72` | \[S\] Aprovação de plugin de projeto amarrada ao artefato (diretório real + SHA-256 dos arquivos); decisão só vale se o build não mudou, senão avisa "plugin changed". | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/btw.rs:21-23` | \[P\] Prompt fixo para pergunta lateral: responde direto, sem chamar tools; session.generate não roda loop de tools, então tool call viraria resposta vazia. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/fetch.rs:29-41` | \[X\] Plugins só chamam métodos GET/POST/PUT/PATCH/DELETE com path começando em /; headers e body em bytes não cruzam a fronteira (teste garante que a auth não vaza). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/goal.rs:104-217` | \[X\] Comandos ocultos do goal (prompt.goal.show/pause/resume/clear) via RPC opencode.goal e session.command; leituras antigas são invalidadas por contador de turnos antes de atualizar o painel. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:103-117` | \[S,X\] storage\_merge valida o tamanho do valor fundido sob o lock do storage, porque outro cliente pode ter aumentado o valor. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:1067-1089` | \[X\] set\_setting só aceita nomes da allowlist abi::SETTINGS e valida o valor por round-trip de decode/encode antes de gravar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:1091-1093` | \[S,X\] entry() omite texto de erro nas entradas visíveis a plugins porque pode conter segredos de outro plugin. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:1154-1161` | \[S,X\] guarded bloqueia navegação/dialog de plugin enquanto o diálogo de aprovação do host está aberto, impedindo plugins de interagir com a decisão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:1394-1403` | \[S,X\] Paths de filesystem vindos do servidor só são confiáveis para servidor local/localhost/loopback. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:1585-1631` | \[S,X\] Antes de aplicar a decisão de aprovação, o artefato no disco é reidentificado (loader.found/identify) para não aprovar um build que mudou desde a leitura. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:1647-1688` | \[X\] Watches de diretórios de plugins são rearmados por identidade de inode, para reobservar diretório recriado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:1721-1727` | \[S,X\] install\_theme só aceita nome de arquivo simples (theme\_file\_name) e tema no formato esperado; escrita atômica por tmp+rename. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:209-223` | \[S,X\] Plugin de projeto que quer executar código TS/Luau só roda após aprovação do usuário em /plugins; sem aprovação, só um toast pendente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:330-341` | \[L,X\] edit\_composer permite a plugins editar o composer e submeter com SessionInboxDelivery::Steer (fila de steering), só se o prompt estiver visível e submittable. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/host.rs:555-620` | \[X\] watch/changed agregam mudanças do store em abi::Changed por sessão/mensagem/localização, avisando superfícies só do que mudou. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/manager.rs:384-394` | \[X,S\] Builds de plugins em estado Pending/Declined ficam "held": só o usuário aprova via Toggle::Ask, e o toggle é recusado para o próprio caller e para o gerenciador (linhas 549-558). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/panel.rs:190-194` | \[T\] bounded trunca textos de plugin (valor/descrição de prompt) no limite opencode\_plugin::limits::get().text, e imagens de preview só passam se decodificarem dentro dos bounds do host (82-96). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/panel.rs:677-691` | \[X,S\] usable\_key rejeita bindings de plugin que colidam com Escape ou o chord reservado, para o plugin não prender o usuário num diálogo; toggled (540-559) impede auto-toggle e toggle de plugins Configured. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/plugins/sidebar_context.rs:166-201` | \[C\] usage calcula tokens de contexto (input+output+reasoning+cache.read+cache.write) da última resposta após a última compactação, contra model.limit.context, para exibir % usado — mecanismo reutilizável de contabilidade de tokens para gatilhos de compactação. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/autocomplete/cd.rs:35-91` | \[L\] /cd muda diretório da sessão (session\_move) ou do próximo prompt (location\_get), alterando o contexto que o modelo vê; expande ~ e resolve caminho relativo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/autocomplete/mod.rs:1022-1049` | \[P\] Ranking fuzzy: prefixo pontua em dobro (bonus = 2.0), descrições só contam para comandos / (evita itens irrelevantes em @), frecency multiplica score, limite ROWS = 10. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/autocomplete/mod.rs:1228-1264` | \[P\] Menção de arquivo aceita range de linhas: URI vira file://...?start=N&end=M e o display mostra path#start-end, direcionando o modelo a um trecho. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/autocomplete/mod.rs:677-694` | \[P\] file\_find com limit: Some(20) limita resultados de menção @arquivo; geração com contador descarta respostas antigas (stale-guard). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/autocomplete/parts.rs:176-251` | \[P\] sync reconcilia extmarks com partes: marca removida guarda Dropped para undo/redo restaurar chip; arquivos sem mention são preservados (preserveMentionlessPromptAttachments). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/autocomplete/parts.rs:82-110` | \[P\] insert de menção deduplica skill por id e arquivo por uri, atualizando mention em vez de duplicar; serializa partes em files/agents/skills/pasted no payload do prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/editor.rs:1027-1164` | \[X\] Camadas de keymap do prompt registram comandos de paleta/slash (/editor, /skills, /cd, paste, stash, histórico), dirigindo o que pode ser anexado/enviado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/editor.rs:104-215` | \[L,S\] Duplo Esc interrompe sessão; se o modelo ainda não respondeu (sem texto nem tool call, unanswered\_prompt), faz session\_revert\_stage + session\_revert\_commit e devolve o prompt ao composer. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/editor.rs:1049-1069` | \[L\] Submit usa SessionInboxDelivery::Steer; prompt.queue usa Queue, completando antes comando de servidor selecionável no autocomplete. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/editor.rs:606-617` | \[P\] clear envia prompt longo (\>=20 chars) ou rico (pasted/files/agents) para o histórico antes de resetar, preservando trabalho. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/editor_context.rs:167-193` | \[P\] Selection::reminder() gera uma mensagem sintética \<system-update\> com o texto selecionado no IDE (ou só o arquivo aberto) e a ressalva "may or may not be relevant"; vira item oculto de inbox antes do prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/move.rs:187-195,305-364` | \[L,S\] Worktree novo é criado antes do submit (create\_staged); o submit espera a criação, restaura o rascunho e submete no diretório novo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/paste.rs:20` | \[L\] Fila de pastes limitada a MAX\_QUEUED = 16; excedente é descartado com log::warn. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/paste.rs:209-234` | \[P,T\] Colagem com ≥3 linhas ou \>150 unidades UTF-16 vira label \[Pasted ~N lines\] com extmark; o texto integral só é expandido por expanded\_text na hora do submit, e colar o mesmo texto de novo expande em vez de duplicar. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/submit.rs:19-28` | \[L\] Flag submitting impede que um segundo Enter durante o submit envie o prompt já limpo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/submit.rs:262-279` | \[P,L\] O contexto do editor é admitido primeiro como SessionSyntheticInput com resume: Some(false) dentro de um Gate, antes do SessionPromptInput real — contexto extra vai ao modelo sem poluir a mensagem visível. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/submit.rs:288-304` | \[L,S\] Um revert pendente é commitado (session\_revert\_commit) antes de admitir o prompt, pois o evento committed descartaria as inbox rows do novo prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/prompt/submit.rs:411-428` | \[L\] Enter vazio numa sessão com fila faz "steer" do primeiro prompt delivery == Queue via queued::Action::Steer. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/actions.rs:168-230` | \[L,S\] session.undo: cancela prompt pendente no inbox ou interrompe+espera a sessão e chama session\_revert\_stage, devolvendo o texto completo do prompt (texto + menções de arquivos/agentes/skills com bytes em base64) ao composer. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/actions.rs:271-339` | \[U\] export/transcript sanitizado opcional (sanitize) e markdown com flags thinking/tools — controla o que sai da sessão, não o que vai ao modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/actions.rs:466-515` | \[P\] projected reconstrói o prompt enviado a partir da mensagem persistida (texto, attachments de arquivo como data URI, menções com ranges), base para restaurar contexto completo ao desfazer. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/form.rs:694-732` | \[S\] Forms exigem ack de ação externa (abrir URL + confirmar) antes de aceitar resposta; submit valida todos os campos e bloqueia envio sem acknowledgement — gate de aprovação estruturado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/grouping.rs:128-201` | \[U\] Agrupa tool calls em grupos recolhíveis por kind (Exploration/Reasoning/Activity/Instructions) com verbosity Low/Medium/High controlando o que aparece no transcript. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/messages/errors.rs:366-455` | \[L\] LimitWatch detecta stops por limite de uso ao vivo e restaura automaticamente o texto do prompt que parou no textarea quando ele está vazio, além de oferecer upsell no primeiro free-limit do dia. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/messages/footer.rs:98-109,327-338` | \[C\] cache\_reuse\_drop compara cache.read entre steps do mesmo modelo e sinaliza "likely cache bust" quando cai, com tolerância de 1024–2048 tokens para buckets OpenAI — detector de bust de prompt cache. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/messages/skill.rs:208-218` | \[M\] Modelos "mais rápidos/lentos" são variantes de modelo próprias (campo experimental.speed com base/id); o TUI detecta troca de velocidade e rotula "Switched speed to fast/flex/standard" — conceito de speed-tier por modelo que um harness poderia usar para escolha de modelo barato. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/permission.rs:148-177` | \[S\] Config permissions == Autoaccept responde automaticamente PermissionReply::Once a todos os pedidos de permissão da família da sessão, escondendo o prompt — modo de aprovação automática configurável. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/permission.rs:231-247` | \[S\] auto\_approve envia reply Once por request com dedup via approved: HashSet\<PermissionID\> (remove o ID se o reply falhar); "Always" só existe quando request.save não é vazio (linhas 613-618) e rejeitar sessão filha exige mensagem (399-407). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/tui/src/routes/session/queued.rs:13-94` | \[L\] Inbox da sessão com modos de entrega Steer/Queue/Cancel via session\_inbox\_update/session\_inbox\_cancel, single-flight por inbox ID — mecanismo de steering/fila de prompts que decide quando mensagens vão ao modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/form.rs:148-246` | \[X\] validate rejeita respostas de formulário do agente com mensagens concretas (required, min/max length em UTF-16, regex, formatos email/URI/date, opção conhecida), garantindo que o que volta ao modelo é bem formado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/form.rs:336-379` | \[X\] active/visible\_fields avaliam condições when sobre respostas anteriores e escondem campos, reduzindo o que o formulário pergunta e o que retorna ao modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/lib.rs:68-84` | \[S\] terminal\_text remove sequências ANSI e controles C0/C1 de texto não confiável antes de escrevê-lo fora do renderer; sanitização reutilizável para exibir saída de ferramentas/modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/permission.rs:19-174` | \[S,L\] presentation monta o pedido de permissão por tipo de tool (Edit, Shell, Subagent, WebFetch etc.) com diff/patch e always\_lines lista padrões de "sempre permitir"; mecanismo de aprovação informada por tool. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/prompt_input/attach.rs:126-186` | \[P,T\] label numera \[Image N\]/\[PDF N\] reutilizando rótulo de URI+metadados idênticos; images deduplica imagem colada duas vezes sob um rótulo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/prompt_input/attach.rs:38-85` | \[P\] resolve converte imagem/PDF colado em data: URI base64, SVG como texto \[SVG: name\]; recusa URLs web e respeita MIME por extensão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/prompt_input/attach.rs:8-10` | \[P,T\] limites MAX\_PASTED\_FILEPATHS=32 e MAX\_LOCAL\_ATTACHMENT\_BYTES=20MB; orçamento de bytes compartilhado entre vários arquivos colados. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/prompt_input/attach.rs:96-122` | \[P\] files\_for\_server envia bytes capturados sempre e adiciona source URI file:// só quando o servidor é local. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/prompt_input/editor.rs:123-215` | \[P\] realign\_mentions realinha menções @arquivo após edição externa: textos mais longos (em UTF-16) reivindicam ocorrências primeiro, pareamento por distância mínima aos offsets antigos via DP bottom-up. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/prompt_input/editor.rs:14-50` | \[S,P\] editor externo escreve rascunho (que pode conter segredo colado) em arquivo temporário create\_new modo 0o600, executa editor e lê de volta; falha se editor sair com erro. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/prompt_input/parse.rs:14-67` | \[P\] Dispara menções @ e comandos / e extrai ranges #12-20 de queries de arquivo, alimentando anexos no prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/prompt_input/paste.rs:16-37` | \[P\] Normaliza clipboard em texto ou imagem PNG base64 e aplica limites de leitura/conversão antes de virar entrada do prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/ui/src/tool_info.rs:169-191` | \[T\] tool\_output\_text separa saída visível ao usuário de status só-modelo: para shell usa só o primeiro item de texto (o conteúdo V2 anexa status model-only depois), e para read passa por read\_display\_text. Um harness pode adotar o mesmo padrão para não expor ao usuário metadados internos que o modelo vê. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/util/src/page.rs:54-73` | \[S\] private\_file cria arquivo de IPC com create\_new, O\_NOFOLLOW, modo 0600 e unlink imediato no Unix (no Windows FILE\_FLAG\_DELETE\_ON\_CLOSE sem compartilhamento), com posix\_fallocate para falhar cedo em disco cheio. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/util/src/page.rs:54-94` | \[S\] arquivo privado criado com create\_new, modo 0600, O\_NOFOLLOW e unlink imediato (Unix); alocação prévia para falhar cedo com disco cheio. Mecanismo de IPC de plugins, não de agente. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/util/src/text_boundary.rs:1-13` | \[T\] tail(text, limit) devolve o maior sufixo dentro de um orçamento de unidades UTF-16, sem deixar par substituto órfão — pronto para truncar saída de tool por orçamento de tokens. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/crates/util/src/win.rs:384-480` | \[S\] duplex() cria named pipe com nome aleatório, SDDL owner-only D:P(A;;GA;;;OW), PIPE\_REJECT\_REMOTE\_CLIENTS, uma instância e cliente conectado antes de entregar o handle — IPC local inacessível a outros usuários/processos. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/component/E.16-models.tsx:43-67` | \[C,M\] Modelo carrega cost por token (input/output/cache) e limit.context/limit.output por modelo, e o fixture cobre variantes, speeds faster/slower e budgets de uso — dados de custo e contexto que um harness pode usar para escolha de modelo e orçamento. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/component/U.3-select.tsx:8-22` | \[C\] Opções do seletor de modelo carregam footer com custo ("Free", "$0.25"), category por provedor e searchText alternativo — metadado de preço por modelo visível na escolha. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/lib/app.ts:22-34` | \[C,M\] Fixture model define cost por token com cache read/write e limit.context/limit.output — modelo conectado com preço e contexto para cenários que dependem de custo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.10b/queue.sim.ts:1-68` | \[L\] Cenário exercita fila de prompts e steering: prompts digitados durante turno ficam na inbox (session\_inbox), \<leader\>enter enfileira, steer é entregue primeiro e cada prompt enfileirado vira seu próprio turno — mecanismo de sessão adotável por harness. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.13b/child-permission.app.ts:1-36` | \[X,S\] Subagente filho (parentID) tem sessão própria e pode emitir permission request próprio (action: "shell", resources), respondida por /api/session/:id/permission/:id/reply — aprovação granular por sessão filha, não só no pai. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.13b/scripts.app.ts:1-80` | \[X,L\] Jobs Code Mode (kind: "codemode") rodam em background com sessionID, status, time.started; UI conta "N scripts · M subagents", Ctrl+D cancela via POST /api/experimental/job/:id/cancel — execução assíncrona de tool com cancelamento adotável. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.14/btw.app.ts:1-39` | \[P,L\] /btw envia pergunta lateral a POST /api/session/:id/generate com instruções próprias, fora do histórico da sessão, e exibe a resposta (com tokens/custo) em diálogo — consulta lateral ao modelo sem poluir o contexto principal. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.16/speed-prompt.app.ts:1-13` | \[M\] velocidades de serviço do modelo tratadas como modelos próprios (experimental.speed), listadas da mais lenta com preço; marginal, só vale se o harness expuser tiers de serviço. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.16/speed-prompt.app.ts:1-43` | \[M,C\] /speed lista tiers de serviço do modelo (flex 1.5×, fast 6× preço) como modelos model-\<id\> com experimental.speed {base,id,faster}, ordenados do mais lento ao mais rápido, e troca o modelo ativo — escolha de modelo barato/rápido por preço. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.2/interrupt-undo.app.ts:1-58` | \[L,S\] Duplo Esc interrompe turno que ainda não produziu texto/tool: POST /interrupt, wait, revert/stage (files:false) e revert/commit devolvem o prompt ao composer — abort com undo de prompt adotável. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.20/toggles.app.ts:1-46` | \[P,C\] Toggles app.toggle.file\_context e app.toggle.paste\_summary (mais animations, diffwrap, terminal.title) gravam cli.json — existem controles que ligam/desligam contexto de arquivo do editor e resumo de colagens grandes antes de ir ao modelo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.4/paste.app.ts:14-24` | \[P\] Colapso de colagem: paste de 3+ linhas vira \[Pasted ~N lines\], repisar o mesmo texto expande no lugar, ANSI é removido de colagens curtas. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.5/ide.app.ts:17-31` | \[P,X\] Contexto do editor via MCP: selection\_changed mostra arquivo+linhas no rodapé do prompt e at\_mentioned insere menção @arquivo#L-L. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.5/zed.app.ts:10-27` | \[P\] Sem servidor IDE, lê seleção do editor ativo do banco SQLite do Zed e injeta path#linhas no prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.6b/messages.app.ts:46-56` | \[L,S\] Exibe compaction com summary, retry com backoff (retry.attempt/at) e banner de revert com patch por arquivo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.6b/messages.sim.ts:27-42` | \[L,S\] Dirige /compact real (summary com headings do template), erro de provider e /undo com banner de reversão. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/E.7a/shell-stopped.app.ts:5-6,29-33` | \[T\] Saída de shell longa é clipada e salva em arquivo (\[full output saved to ...\]); interrupção mostra notice separada como erro. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/H.5/permission-reply.sim.ts:7,36-38` | \[S\] Permissões por ação/recurso com efeito ask: tool call de shell dispara dock "Permission required" e "Allow once" libera a execução. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.1/stdin.pty.ts:8,35` | \[P\] stdin em pipe e --prompt concatenam com \n formando o primeiro prompt ("piped text\nfrom flag"). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.2/attach.pty.ts:21-28` | \[P\] Colar um path de imagem no prompt cria parte atômica \[Image N\]; backspace remove a parte inteira e Enter a envia como arquivo. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.2/interrupt.pty.ts:1-2,18,34-35` | \[L\] Esc duas vezes chama session.interrupt com resume como query, retomando input enfileirado (steer) parado atrás do turno. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.2/mention.pty.ts:1-2,14-21` | \[P\] @ lista subagentes e resultados de /api/fs/find; Tab fixa menção atômica enviada nos campos agents/files do prompt. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.2/queue.pty.ts:1-2,29-37` | \[L\] Com turno rodando, Enter faz steer para a inbox e prompt.queue (Ctrl+X Enter) enfileira; Enter em composer vazio consome a fila; comando ! não pode ser enfileirado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.2/shell-interrupt.pty.ts:1-2,15,27-32` | \[L\] Turno ! shell não tem drain no servidor: Esc×2 aborta a request session.shell diretamente e o composer fica idle na hora. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.3/fixture.ts:10-26,89-105` | \[S\] Permissão carrega save com padrões (ex.: "ls \*") que habilitam "Always allow"; forms têm campos tipados com reply/cancel via eventos. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.3/pending.pty.ts:1-3,34-39` | \[L\] Painel de prompts pendentes: queued\_prompt.delete cancela, queued\_prompt.undo devolve ao composer, Enter faz steer do enfileirado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.3/permission.pty.ts:1-3,15-23` | \[S\] Footer de permissão navega opções com setas: "Always allow" (quando save existe) e "Reject" com mensagem livre. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.3/prequeued.pty.ts:8-15,30-37` | \[L\] Item de inbox com delivery: "queue" sobrevive ao attach; ao ser entregue, imprime no transcript como prompt enviado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.4/cold-catalog.pty.ts:1-3,11-17,40-43` | \[X\] Location frio responde catálogos vazios até plugins carregarem; eventos \*.updated (provider/model/agent/command) preenchem a UI sem restart. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.4/permission-diff.pty.ts:1-2,7-13,25` | \[S\] Permissão de edit carrega metadata.diff e o footer desenha o diff com números de linha antes do "Allow once". | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/M.5/report.pty.ts:1-5` | \[X,L\] Subagentes rodam sempre em background; quando o filho fica idle, um relatório \<subagent\> é entregue ao pai e inicia um novo turno sem prompt do usuário (issue #63209). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/scenarios/layout-parity-2/permission-edit.sim.ts:10-36` | \[S\] Chamada real da tool patch com regra de permissão {action:"edit", resource:"\*", effect:"ask"}: o dock mostra o diff do servidor e a aprovação decide a execução. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/parity/sim/run.ts:432-455` | \[S,M\] Config do servidor simulado: snapshots:false, experimental.full\_codemode:false (senão modelo GPT recebe só execute), permissões allow-all + regras do cenário, e limites de contexto/output do modelo simulado. | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |
| `packages/cli-rs/script/gen/mime.ts:1-19` | \[P\] Gera a tabela extensão→MIME usada nos anexos de run -f: o tipo MIME correto por extensão é o que decide como o arquivo vai ao modelo (texto vs binário/base64). | C (R22, camada 2): cliente Rust; só chega ao modelo por `session.prompt` |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/cli-rs/assets/queries/agda/highlights.scm` | 87 | `"=" @operator` | queries de highlight do Agda | U | N |
| `packages/cli-rs/assets/queries/bash/highlights.scm` | 261 | `(#match? @keyword.directive "^#!/"))` | Query tree-sitter de highlights para bash | U | N |
| `packages/cli-rs/assets/queries/c/highlights.scm` | 341 | `] @attribute` | Query tree-sitter de highlights para C | U | N |
| `packages/cli-rs/assets/queries/clojure/highlights.scm` | 347 | `(sym_lit) @module)` | Query tree-sitter de highlights para Clojure | U | N |
| `packages/cli-rs/assets/queries/cpp/highlights.scm` | 268 | `(literal_suffix) @operator` | queries de highlight do C++ | U | N |
| `packages/cli-rs/assets/queries/csharp/highlights.scm` | 577 | `] @keyword.return` | Query tree-sitter de highlights C# | U | N |
| `packages/cli-rs/assets/queries/css/highlights.scm` | 109 | `] @punctuation.bracket` | Query tree-sitter de highlights CSS | U | N |
| `packages/cli-rs/assets/queries/diff/highlights.scm` | 49 | `"%" @number)` | queries de highlight de diff | U | N |
| `packages/cli-rs/assets/queries/elixir/highlights.scm` | 217 | `] @comment.documentation))) @comment.doc` | Query tree-sitter de highlights Elixir | U | N |
| `packages/cli-rs/assets/queries/go/highlights.scm` | 254 | `]))` | queries de highlight do Go | U | N |
| `packages/cli-rs/assets/queries/haskell/highlights.scm` | 467 | `(comment) @spell` | Query tree-sitter de highlights Haskell | U | N |
| `packages/cli-rs/assets/queries/hcl/highlights.scm` | 118 | `(identifier) @variable.member))` | Query tree-sitter de highlights HCL | U | N |
| `packages/cli-rs/assets/queries/html/highlights.scm` | 13 | `] @punctuation.bracket` | Query tree-sitter de highlights HTML | U | N |
| `packages/cli-rs/assets/queries/java/highlights.scm` | 330 | `(#match? @comment.documentation "^///$"))` | Query tree-sitter de highlights Java | U | N |
| `packages/cli-rs/assets/queries/javascript/highlights.scm` | 205 | `] @keyword` | Query tree-sitter de highlights JavaScript | U | N |
| `packages/cli-rs/assets/queries/json/highlights.scm` | 38 | `(#set! conceal """))` | Query tree-sitter de highlights JSON | U | N |
| `packages/cli-rs/assets/queries/julia/highlights.scm` | 372 | `] @comment @spell` | Query tree-sitter de highlights Julia | U | N |
| `packages/cli-rs/assets/queries/lua/highlights.scm` | 204 | `(escape_sequence) @string.escape` | Query tree-sitter de highlights Lua | U | N |
| `packages/cli-rs/assets/queries/make/highlights.scm` | 170 | `] @function.builtin)` | Query tree-sitter de highlights Makefile | U | N |
| `packages/cli-rs/assets/queries/markdown/highlights.scm` | 150 | `(inline) @spell` | Query tree-sitter de highlights Markdown | U | N |
| `packages/cli-rs/assets/queries/markdown_inline/highlights.scm` | 115 | `(#set! conceal " "))` | Query inline Markdown de highlights | U | N |
| `packages/cli-rs/assets/queries/nix/highlights.scm` | 210 | `(#any-of? @keyword.exception "abort" "throw"))` | Query tree-sitter de highlights Nix | U | N |
| `packages/cli-rs/assets/queries/php/highlights.scm` | 203 | `"$" @operator` | Query tree-sitter de highlights PHP | U | N |
| `packages/cli-rs/assets/queries/python/highlights.scm` | 137 | `] @keyword` | Query tree-sitter de highlights Python | U | N |
| `packages/cli-rs/assets/queries/r/highlights.scm` | 148 | `] @constant.builtin` | Query tree-sitter de highlights R | U | N |
| `packages/cli-rs/assets/queries/ruby/highlights.scm` | 309 | `"}" @punctuation.special)` | Query tree-sitter de highlights Ruby | U | N |
| `packages/cli-rs/assets/queries/rust/highlights.scm` | 531 | `(string_content) @string.regexp))))` | Query tree-sitter de highlights Rust | U | N |
| `packages/cli-rs/assets/queries/scala/highlights.scm` | 311 | `(using_directive_value) @string` | Query tree-sitter de highlights Scala | U | N |
| `packages/cli-rs/assets/queries/toml/highlights.scm` | 39 | `] @punctuation.bracket` | Query tree-sitter de highlights TOML | U | N |
| `packages/cli-rs/assets/queries/typescript/highlights.scm` | 604 | `]))` | Query tree-sitter de highlights TypeScript | U | N |
| `packages/cli-rs/assets/queries/typescriptreact/highlights.scm` | 758 | `(#any-of? @_attr "href" "src"))` | Query TSX de highlights (ecma+tsx+jsx) | U | N |
| `packages/cli-rs/assets/queries/vim/highlights.scm` | 354 | `(#any-of? @_option "tagfunc" "tfu" "completefunc" "cfu"` | Query tree-sitter de highlights Vimscript | U | N |
| `packages/cli-rs/assets/queries/vue/highlights.scm` | 159 | `(directive_modifier) @function.method` | Query tree-sitter de highlights Vue SFC | U | N |
| `packages/cli-rs/assets/queries/xml/highlights.scm` | 199 | `(Comment) @comment @spell` | Query tree-sitter de highlights XML | U | N |
| `packages/cli-rs/assets/queries/yaml/highlights.scm` | 99 | `(#any-of? @boolean "TRUE" "FALSE" "True" "False"` | Query tree-sitter de highlights YAML | U | N |
| `packages/cli-rs/assets/queries/zig/highlights.scm` | 284 | `(#match? @comment.documentation "^//!"))` | Query tree-sitter de highlights Zig | U | N |
| `packages/cli-rs/crates/acp/src/agent.rs` | 253 | `}` | Handler JSON-RPC ACP: sessões, prompt, steering, MCP | L,X | S |
| `packages/cli-rs/crates/acp/src/capabilities.rs` | 21 | `}` | Parsing de capacidades do cliente ACP | L,X | S |
| `packages/cli-rs/crates/acp/src/catalog.rs` | 288 | `}` | Catálogo por diretório: modelos, modos, comandos | M,X | S |
| `packages/cli-rs/crates/acp/src/child.rs` | 104 | `}` | Serializa sessões-filhas e prefixa tool calls para o pai | X | N |
| `packages/cli-rs/crates/acp/src/client.rs` | 62 | `}` | Classifica erros do cliente HTTP em erros ACP | U | N |
| `packages/cli-rs/crates/acp/src/compaction.rs` | 163 | `}` | Traduz eventos de compactação em updates ACP | L | S |
| `packages/cli-rs/crates/acp/src/config_option.rs` | 222 | `}` | Monta e resolve opções de config (modelo, esforço, modo) | M | S |
| `packages/cli-rs/crates/acp/src/connection.rs` | 603 | `}` | Transporte JSON-RPC stdio com limites, cancel e drain | L | S |
| `packages/cli-rs/crates/acp/src/content.rs` | 325 | `}` | Converte conteúdo de prompt e replay entre ACP e partes | P | S |
| `packages/cli-rs/crates/acp/src/directories.rs` | 105 | `}` | Valida e concede diretórios adicionais como permissões | S | S |
| `packages/cli-rs/crates/acp/src/elicitation.rs` | 369 | `}` | Converte forms do core em elicitation ACP sem segredos | X,S | S |
| `packages/cli-rs/crates/acp/src/error.rs` | 215 | `}` | Tipos de erro JSON-RPC e mapeamento Failure para RPC | S | S |
| `packages/cli-rs/crates/acp/src/lib.rs` | 158 | `}` | Entry point: serve ACP stdio com servidor privado | U | N |
| `packages/cli-rs/crates/acp/src/paths.rs` | 59 | `}` | Resolve caminhos no estilo Node path do ACP | U | N |
| `packages/cli-rs/crates/acp/src/perf.rs` | 212 | `}` | Cenário de performance medindo stream ACP | U | N |
| `packages/cli-rs/crates/acp/src/permission.rs` | 290 | `}` | Pede permissão ao cliente e monta previews de diff | S,T | S |
| `packages/cli-rs/crates/acp/src/permission/unified.rs` | 648 | `}` | Diff unificado (parse/apply/reverse/Myers) para previews | U | N |
| `packages/cli-rs/crates/acp/src/prompt.rs` | 117 | `}` | Prepara prompt ACP: partes, slash command, arquivos | P,L | S |
| `packages/cli-rs/crates/acp/src/replay.rs` | 173 | `}` | Rejoga mensagens armazenadas como updates no session/load | U | N |
| `packages/cli-rs/crates/acp/src/service.rs` | 342 | `}` | Serviço ACP: init, sessões new/load/list/fork/close, prompt | X,L,S | S |
| `packages/cli-rs/crates/acp/src/sessions.rs` | 372 | `}` | Sessões attachadas, seleção modelo/modo, comandos e MCP | X,M | S |
| `packages/cli-rs/crates/acp/src/tools.rs` | 287 | `}` | Converte tool calls do servidor em updates ACP (kind, locations, raw\_input, imagens) | T | S |
| `packages/cli-rs/crates/acp/src/tools/patch.rs` | 367 | `}` | Parser/aplicador do formato patch com fuzzy match e heredoc | T,S | S |
| `packages/cli-rs/crates/acp/src/translate.rs` | 656 | `end_turn` | Fold dos eventos do servidor em updates ACP, uso de tokens, retry, filhos | L,C | S |
| `packages/cli-rs/crates/acp/src/turn.rs` | 748 | `}` | Ciclo de vida do turno ACP: submit, steer, cancel, asks, background | L,P,C | S |
| `packages/cli-rs/crates/acp/src/update.rs` | 175 | `}` | Serialização wire dos session/update ACP | U | N |
| `packages/cli-rs/crates/api-types/src/call.rs` | 193 | `}` | Builder de requests HTTP: query bracket, path params, decode da resposta | U | N |
| `packages/cli-rs/crates/api-types/src/de.rs` | 445 | `}` | Helpers serde: JSON malformado/surrogates, unions lazy, scan de campo | U | N |
| `packages/cli-rs/crates/api-types/src/js.rs` | 461 | `}` | Semântica JavaScript: localeCompare, Number, URL, truthiness | U | N |
| `packages/cli-rs/crates/api-types/src/kinds.rs` | 50 | `}` | Conjunto de tipos de evento por bits u128 | U | N |
| `packages/cli-rs/crates/api-types/src/lib.rs` | 20 | `}` | Reexporta tipos gerados e trait TaggedError | U | N |
| `packages/cli-rs/crates/api-types/src/ser.rs` | 20 | `}` | Serializa f64 como JSON.stringify para paridade TS | U | N |
| `packages/cli-rs/crates/api-types/src/tool.rs` | 268 | `}` | Classifica tools por nome e lê input tipado | T,S | S |
| `packages/cli-rs/crates/api-types/src/type_macros.rs` | 119 | `}` | Macros de codegen para tipos string, tags, enums | U | N |
| `packages/cli-rs/crates/api/src/client.rs` | 438 | `}` | Cliente HTTP: auth, headers, guarda de origem, JSON/SSE | S,M | S |
| `packages/cli-rs/crates/api/src/client_mcp.rs` | 605 | `}` | Serve tools MCP ao servidor via WebSocket JSON-RPC | X,L | S |
| `packages/cli-rs/crates/api/src/error.rs` | 133 | `}` | Taxonomia de erros de transporte e declarados | U | N |
| `packages/cli-rs/crates/api/src/events.rs` | 780 | `}` | Loop de reconexão do stream de eventos SSE | L | S |
| `packages/cli-rs/crates/api/src/id.rs` | 97 | `}` | Gera IDs ordenáveis por tempo com prefixo | U | N |
| `packages/cli-rs/crates/api/src/lib.rs` | 16 | `pub use opencode_api_types::{de, js, kin` | reexport de tipos da API HTTP | U | N |
| `packages/cli-rs/crates/api/src/memory.rs` | 251 | `}` | Transport HTTP em memória para testes | U | N |
| `packages/cli-rs/crates/api/src/pty.rs` | 430 | `}` | Protocolo WebSocket de PTY persistente | U | N |
| `packages/cli-rs/crates/api/src/query.rs` | 4 | `pub use opencode_api_types::js::js_strin` | Reexporta helpers de query e js\_string | U | N |
| `packages/cli-rs/crates/api/src/sse.rs` | 297 | `}` | Decoder SSE com limite de 16 MiB por evento e decodificação JSON | U,S | S |
| `packages/cli-rs/crates/api/src/transport.rs` | 589 | `}` | Trait Transport, cliente reqwest, redirects e TLS rustls | S,U | S |
| `packages/cli-rs/crates/api/src/ws.rs` | 230 | `}` | Sockets WebSocket com filas limitadas, ticket auth e close gracioso | S,U | S |
| `packages/cli-rs/crates/cli/build.rs` | 11 | `}` | Define stack de 8 MiB para binário no Windows | U | N |
| `packages/cli-rs/crates/cli/src/args.rs` | 1176 | `}` | Gramática completa do CLI e structs de argumentos tipados | P,L,M,S,X | S |
| `packages/cli-rs/crates/cli/src/askpass.rs` | 176 | `}` | Helper askpass SSH via TCP localhost com token e timeout | S | S |
| `packages/cli-rs/crates/cli/src/commands/acp.rs` | 31 | `}` | Comando acp: define OPENCODE\_CLIENT e roda servidor ACP | X | S |
| `packages/cli-rs/crates/cli/src/commands/api.rs` | 191 | `}` | Comando api: resolve operationId do OpenAPI e envia request HTTP | U | N |
| `packages/cli-rs/crates/cli/src/commands/auth.rs` | 1703 | `}` | login, logout, export e import de credenciais | S,L,T | S |
| `packages/cli-rs/crates/cli/src/commands/client.rs` | 264 | `}` | Conexão ao servidor, runtime e helpers de ordenação e espera de plugins | U,X | S |
| `packages/cli-rs/crates/cli/src/commands/debug.rs` | 344 | `}` | Comandos debug: agents, config com redação de segredos, heap dump, paths | U,S | S |
| `packages/cli-rs/crates/cli/src/commands/default.rs` | 167 | `}` | Comando raiz: resolve diretório, conexão e lança a TUI | U,S | S |
| `packages/cli-rs/crates/cli/src/commands/machine.rs` | 416 | `}` | Gerencia máquinas remotas: add, list, remove via API experimental | U,X | N |
| `packages/cli-rs/crates/cli/src/commands/mcp.rs` | 306 | `}` | Comandos MCP: list, add ao config JSONC, auth OAuth, logout | U,X | S |
| `packages/cli-rs/crates/cli/src/commands/mini.rs` | 95 | `}` | Lança a mini TUI com stdin mesclado, replay e fork | U,L | S |
| `packages/cli-rs/crates/cli/src/commands/mod.rs` | 55 | `}` | Declara módulos de comandos e despacha o comando selecionado | U | N |
| `packages/cli-rs/crates/cli/src/commands/models.rs` | 37 | `}` | Lista modelos disponíveis como provider/model, ordenados | U,M | N |
| `packages/cli-rs/crates/cli/src/commands/pair.rs` | 222 | `}` | gera links de pareamento com QR e habilita túnel remoto | S | S |
| `packages/cli-rs/crates/cli/src/commands/plugin.rs` | 73 | `}` | delega plugin add ao TS e avisa plugin TUI não carregável | X,U | S |
| `packages/cli-rs/crates/cli/src/commands/reload.rs` | 11 | `}` | chama location\_reload no servidor | U | N |
| `packages/cli-rs/crates/cli/src/commands/run.rs` | 226 | `}` | comando run: stdin, arquivos, target, execução e abort | P,L,M | S |
| `packages/cli-rs/crates/cli/src/commands/serve.rs` | 11 | `}` | delega serve ao binário TypeScript | U | N |
| `packages/cli-rs/crates/cli/src/commands/service.rs` | 123 | `}` | gerencia serviço background: start/stop/restart/config | S | N |
| `packages/cli-rs/crates/cli/src/commands/session.rs` | 370 | `}` | lista, deleta, exporta e importa sessões | S,U | N |
| `packages/cli-rs/crates/cli/src/commands/stats.rs` | 720 | `}` | renderiza estatísticas de uso, custo e tokens | C,U | N |
| `packages/cli-rs/crates/cli/src/commands/uninstall.rs` | 11 | `}` | delega uninstall ao binário TypeScript | U | N |
| `packages/cli-rs/crates/cli/src/commands/upgrade.rs` | 70 | `}` | imprime instruções de atualização por tipo de instalação | U | N |
| `packages/cli-rs/crates/cli/src/completions.rs` | 714 | `}` | gera scripts de completion bash/zsh/fish/powershell | U | N |
| `packages/cli-rs/crates/cli/src/completions/bash.sh` | 113 | `}` | helpers bash de completion (choices e paths) | U | N |
| `packages/cli-rs/crates/cli/src/completions/powershell.ps1` | 190 | `return $results` | scriptblock PowerShell de completion | U | N |
| `packages/cli-rs/crates/cli/src/env.rs` | 57 | `}` | mescla NO\_PROXY com loopback e define OPENCODE\_CLIENT | M,U | N |
| `packages/cli-rs/crates/cli/src/help.rs` | 273 | `}` | renderiza help, versão, erros e cores | U | N |
| `packages/cli-rs/crates/cli/src/main.rs` | 105 | `}` | entrypoint: parse, telemetria, sinais, dispatch | S,U | S |
| `packages/cli-rs/crates/cli/src/output.rs` | 35 | `}` | escrita em stdout e códigos de saída de erro | U | N |
| `packages/cli-rs/crates/cli/src/panic.rs` | 68 | `}` | hook de panic: log em workers, exit 101 na UI | X | S |
| `packages/cli-rs/crates/cli/src/parse.rs` | 866 | `}` | Parser de argv em invocações, flags, validação e sugestões | U | N |
| `packages/cli-rs/crates/cli/src/prompt/autocomplete.rs` | 274 | `}` | Prompt de escolha única com filtro e render customizável | U | N |
| `packages/cli-rs/crates/cli/src/prompt/confirm.rs` | 98 | `}` | Prompt sim/não com teclas Y/N e setas | U | N |
| `packages/cli-rs/crates/cli/src/prompt/core.rs` | 274 | `}` | Loop de prompt: teclas, validação, render com diff | U | N |
| `packages/cli-rs/crates/cli/src/prompt/demo.rs` | 117 | `}` | Driver de exemplos dos prompts para comparação | U | N |
| `packages/cli-rs/crates/cli/src/prompt/line.rs` | 226 | `}` | Edição de linha estilo readline com cursor e atalhos | U | N |
| `packages/cli-rs/crates/cli/src/prompt/mod.rs` | 186 | `}` | Módulo de prompts: exports, log, intro/outro, clean | U,S | S |
| `packages/cli-rs/crates/cli/src/prompt/select.rs` | 365 | `}` | Prompts select/multiselect com janela de opções | U,S | S |
| `packages/cli-rs/crates/cli/src/prompt/spinner.rs` | 170 | `}` | Spinner animado; Ctrl+C/Esc imprime cancel e sai 0 | U | N |
| `packages/cli-rs/crates/cli/src/prompt/style.rs` | 129 | `}` | Detecção de cor e símbolos unicode/ascii | U | N |
| `packages/cli-rs/crates/cli/src/prompt/term/mod.rs` | 473 | `}` | Decodificação de teclas estilo emitKeypressEvents e buffer | U | N |
| `packages/cli-rs/crates/cli/src/prompt/term/piped.rs` | 105 | `}` | Leitor de stdin por pipe em thread com chunks sob demanda | U | N |
| `packages/cli-rs/crates/cli/src/prompt/term/stub.rs` | 51 | `}` | Backend de terminal inexistente: nunca interativo | U | N |
| `packages/cli-rs/crates/cli/src/prompt/term/unix.rs` | 178 | `}` | Raw mode termios, poll/read em stdin, restore | U | N |
| `packages/cli-rs/crates/cli/src/prompt/term/windows.rs` | 172 | `}` | Console Windows: modos raw, VT output, stdin piped | U | N |
| `packages/cli-rs/crates/cli/src/prompt/text.rs` | 228 | `}` | Prompts de texto e senha com validação e máscara | U,S | S |
| `packages/cli-rs/crates/cli/src/prompt/wrap.rs` | 206 | `}` | Reimplementa wrap-ansi 8 hard-mode para wrap de texto na UI | U | N |
| `packages/cli-rs/crates/cli/src/run/files.rs` | 197 | `}` | Prepara anexos -f: inline texto ou data URL, limites e MIME | P,T | S |
| `packages/cli-rs/crates/cli/src/run/prompt.rs` | 1188 | `}` | Executa prompt não interativo: admissão, permissões, cancelamento, render | L,P,S | S |
| `packages/cli-rs/crates/cli/src/run/ui.rs` | 28 | `}` | Helpers de saída stderr: cores ANSI, linha em branco única, erro | U | N |
| `packages/cli-rs/crates/cli/src/signals.rs` | 417 | `}` | Handlers SIGINT/SIGTERM/SIGHUP, teardown ordenado com deadline | L | S |
| `packages/cli-rs/crates/cli/src/telemetry.rs` | 833 | `}` | Logger de arquivo com trim e exportador OTLP em lote | U | N |
| `packages/cli-rs/crates/cli/src/wizard.rs` | 366 | `}` | Wizard interativo que monta linha de comando e reexecuta o binário | U | N |
| `packages/cli-rs/crates/cli/src/wizard/prompt.rs` | 714 | `}` | Prompts interativos do wizard: select, confirm, toggle, int, texto | U | N |
| `packages/cli-rs/crates/drive/src/capture.rs` | 62 | `}` | Converte células renderizadas em spans JSON e testa texto na tela | U,T | S |
| `packages/cli-rs/crates/drive/src/keys.rs` | 282 | `}` | Codifica teclas e mouse simulados como bytes Kitty/SGR de terminal | U | N |
| `packages/cli-rs/crates/drive/src/lib.rs` | 388 | `}` | Servidor WebSocket headless que dirige a app de UI e captura frames | U,X | S |
| `packages/cli-rs/crates/drive/src/manifest.rs` | 204 | `}` | Resolve manifesto OPENCODE\_DRIVE: endpoints loopback, viewport, gravação | U | N |
| `packages/cli-rs/crates/drive/src/protocol.rs` | 213 | `}` | Handshake JSON-RPC e requests tipados de simulação de UI | U,X | S |
| `packages/cli-rs/crates/drive/src/recording.rs` | 166 | `}` | Grava frames headless como timeline JSONL de repaints base64 | U | N |
| `packages/cli-rs/crates/latex/src/inline.rs` | 169 | `}` | Lineariza matemática inline LaTeX para uma única linha | U | N |
| `packages/cli-rs/crates/latex/src/layout.rs` | 773 | `const FRAKTUR: &[(char, char)] = &[('C',` | Layout de fórmulas TeX em células de terminal com orçamento | U | N |
| `packages/cli-rs/crates/latex/src/lib.rs` | 189 | `}` | Plugin que renderiza LaTeX e math inline como células Unicode | U | N |
| `packages/cli-rs/crates/latex/src/parse.rs` | 1002 | `}` | Parser TeX para árvore de layout com modo permissivo/incompleto | U | N |
| `packages/cli-rs/crates/latex/src/symbols.rs` | 303 | `];` | Tabelas de comandos TeX, glifos e espaçamentos | U | N |
| `packages/cli-rs/crates/local/examples/cli_config.rs` | 59 | `}` | Exemplo read-only de cli.json com edição em diretório temporário | U | N |
| `packages/cli-rs/crates/local/examples/registration.rs` | 22 | `}` | Exemplo que imprime caminhos, canal e registro de serviço | U | N |
| `packages/cli-rs/crates/local/src/channel.rs` | 123 | `}` | Canal OPENCODE\_CHANNEL escolhe arquivo de registro, config e porta | U | N |
| `packages/cli-rs/crates/local/src/cli_config.rs` | 713 | `}` | Leitura/edição tipada de cli.json com JSONC, merge, lock e watch | P,S,U | S |
| `packages/cli-rs/crates/local/src/id.rs` | 24 | `}` | Geração de UUID v4 aleatório | U | N |
| `packages/cli-rs/crates/local/src/jsonc.rs` | 1115 | `}` | Parser JSONC com scanner, árvore, stringify e edição preservando formato | U | N |
| `packages/cli-rs/crates/local/src/jsonl.rs` | 590 | `}` | Histórico/stash/frecency JSONL com append atômico e locks multi-cliente | P,U | S |
| `packages/cli-rs/crates/local/src/lib.rs` | 30 | `}` | Módulos do crate e leitura de arquivo compatível com Node/Effect | U | N |
| `packages/cli-rs/crates/local/src/lock.rs` | 367 | `}` | Lock de diretório cross-process com heartbeat e breaker | U | N |
| `packages/cli-rs/crates/local/src/migrate.rs` | 417 | `}` | Migra keybinds e configs v1 preservando comentários JSONC | P,U | S |
| `packages/cli-rs/crates/local/src/model_pref.rs` | 293 | `}` | Preferências de modelo: recentes, favoritos, variantes, velocidades | M | S |
| `packages/cli-rs/crates/local/src/paths.rs` | 264 | `}` | Resolve diretórios XDG/OPENCODE\_\* e cwd canônico | U | N |
| `packages/cli-rs/crates/local/src/pins.rs` | 102 | `}` | Pins de sessão em session.json sob lock, escrita atômica | U,S | N |
| `packages/cli-rs/crates/local/src/registration.rs` | 193 | `}` | Lê/migra registro de serviço com senha privada 0600 | S | S |
| `packages/cli-rs/crates/local/src/serial.rs` | 60 | `}` | Fila serial de jobs bloqueantes fora da thread de UI | U | N |
| `packages/cli-rs/crates/local/src/service_config.rs` | 555 | `}` | Lê/edita config de serviço por canal com segredos protegidos | S,U | S |
| `packages/cli-rs/crates/local/src/storage.rs` | 280 | `}` | Storage TUI por canal sob lock, escrita atômica com limite de bytes | U,S | N |
| `packages/cli-rs/crates/local/src/watch.rs` | 275 | `}` | Watch de diretório com debounce, rearm e inotify/notify | U | N |
| `packages/cli-rs/crates/mermaid/src/core/canvas.rs` | 203 | `}` | Canvas de células com estilo, merge e limite MAX\_CELLS | U | N |
| `packages/cli-rs/crates/mermaid/src/core/color.rs` | 26 | `}` | Blend/rampa de cores RGBA para renderização mermaid | U | N |
| `packages/cli-rs/crates/mermaid/src/core/drawing.rs` | 385 | `}` | Glifos de borda, setas e desenho de caminhos ortogonais | U | N |
| `packages/cli-rs/crates/mermaid/src/core/geometry.rs` | 377 | `}` | Geometria: pontos, bounds, lanes, spans, caminhos ortogonais | U | N |
| `packages/cli-rs/crates/mermaid/src/core/mod.rs` | 28 | `}` | Módulo core do mermaid; detecta aninhamento cíclico de grupos | U | N |
| `packages/cli-rs/crates/mermaid/src/core/spatial.rs` | 306 | `}` | Índice espacial de células e checagem de colisão de claims | U | N |
| `packages/cli-rs/crates/mermaid/src/core/text.rs` | 320 | `}` | Medição de largura de texto e parsing de labels HTML | U | N |
| `packages/cli-rs/crates/mermaid/src/core/wide.rs` | 206 | `}` | Tabela de codepoints largos/emoji para largura de terminal | U | N |
| `packages/cli-rs/crates/mermaid/src/flowchart/drawing.rs` | 297 | `}` | Desenho de nós, arestas e labels num canvas de caracteres | U | N |
| `packages/cli-rs/crates/mermaid/src/flowchart/labels.rs` | 132 | `}` | Posicionamento de labels de arestas com clearances | U | N |
| `packages/cli-rs/crates/mermaid/src/flowchart/layout.rs` | 1570 | `}` | Layout de ranks, crossing reduction e separação de subgrafos | U | N |
| `packages/cli-rs/crates/mermaid/src/flowchart/mod.rs` | 6 | `pub mod types;` | Declaração dos módulos do crate flowchart | U | N |
| `packages/cli-rs/crates/mermaid/src/flowchart/parser.rs` | 496 | `}` | Parser de diagramas flowchart Mermaid para o modelo interno | U | N |
| `packages/cli-rs/crates/mermaid/src/flowchart/routing.rs` | 1424 | `}` | roteamento ortogonal de arestas de flowchart | U | N |
| `packages/cli-rs/crates/mermaid/src/flowchart/types.rs` | 149 | `}` | tipos do diagrama flowchart | U | N |
| `packages/cli-rs/crates/mermaid/src/gantt.rs` | 370 | `}` | parser e desenho de diagrama gantt | U | N |
| `packages/cli-rs/crates/mermaid/src/gitgraph.rs` | 545 | `}` | parser e desenho de gitgraph | U | N |
| `packages/cli-rs/crates/mermaid/src/lib.rs` | 90 | `}` | detecção de tipo e API pública do crate mermaid | U | N |
| `packages/cli-rs/crates/mermaid/src/palette.rs` | 91 | `}` | paleta de cores derivada do tema | U | N |
| `packages/cli-rs/crates/mermaid/src/plugin.rs` | 112 | `}` | plugin de fence mermaid no terminal | U,X | N |
| `packages/cli-rs/crates/mermaid/src/render.rs` | 238 | `}` | dispatcher de render por tipo de diagrama | U | N |
| `packages/cli-rs/crates/mermaid/src/sequence/drawing.rs` | 221 | `}` | desenho em grade do diagrama sequence | U | N |
| `packages/cli-rs/crates/mermaid/src/sequence/mod.rs` | 86 | `}` | tipos do diagrama sequence | U | N |
| `packages/cli-rs/crates/mermaid/src/sequence/parser.rs` | 286 | `}` | parser do diagrama sequence | U | N |
| `packages/cli-rs/crates/mermaid/src/sequence/placement.rs` | 650 | `}` | Posiciona participantes, mensagens, notas e fragmentos de diagrama de sequência | U | N |
| `packages/cli-rs/crates/mermaid/src/state/drawing.rs` | 322 | `}` | Desenha grid de diagrama de estados com estilos e desenho de arestas | U | N |
| `packages/cli-rs/crates/mermaid/src/state/layout.rs` | 1027 | `Err(format!("State {} has no exterior note corridor", note.target))` | Calcula bounds de estados, compósitos e posicionamento de notas | U | N |
| `packages/cli-rs/crates/mermaid/src/state/mod.rs` | 281 | `}` | Tipos, colapso de marcadores ocultos e busca Manhattan de caminhos | U | N |
| `packages/cli-rs/crates/mermaid/src/state/parser.rs` | 197 | `}` | Parser de diagrama de estados com notas, compósitos e direção | U | N |
| `packages/cli-rs/crates/mermaid/src/state/routing.rs` | 1584 | `}` | Roteamento e reparo de arestas de diagramas statechart Mermaid | U | N |
| `packages/cli-rs/crates/mermaid/src/timeline.rs` | 227 | `}` | Parser e render ASCII de diagramas timeline Mermaid | U | N |
| `packages/cli-rs/crates/mini/src/footers/form.rs` | 685 | `}` | Estado, validação e pintura de formulários no rodapé do Mini TUI | U,T | S |
| `packages/cli-rs/crates/mini/src/footers/menu.rs` | 230 | `}` | Pintura de menus agrupados do rodapé com janela de scroll | U | N |
| `packages/cli-rs/crates/mini/src/footers/mod.rs` | 2390 | `}` | Footer TUI: permissões, formulários, painéis e inspetor de subagentes | L,S,U,X | S |
| `packages/cli-rs/crates/mini/src/footers/panel.rs` | 338 | `}` | Painel genérico de menu com busca fuzzy e layout por altura | U | N |
| `packages/cli-rs/crates/mini/src/footers/permission.rs` | 473 | `}` | UI de pedido de permissão: estágios, escolhas e corpo com diff/patch | S,U | S |
| `packages/cli-rs/crates/mini/src/footers/scroll.rs` | 68 | `}` | Caixa de rolagem com scrollbar para corpos de pedidos | U | N |
| `packages/cli-rs/crates/mini/src/footers/subagent.rs` | 284 | `}` | Inspetor do transcript de sessão filha com scroll e spinner | U,X | N |
| `packages/cli-rs/crates/mini/src/lib.rs` | 71 | `}` | Raiz do crate mini e struct Input com flags de sessão/replay | U | N |
| `packages/cli-rs/crates/mini/src/perf.rs` | 56 | `}` | Teste de performance #\[ignore\] do replay da sessão longa | U | N |
| `packages/cli-rs/crates/mini/src/prelude.rs` | 16 | `pub use crate::theme::{FooterTheme, RunT` | Reexports comuns do crate mini | U | N |
| `packages/cli-rs/crates/mini/src/prompt/api.rs` | 245 | `}` | Chamadas de sessão: catálogo, histórico, admit, inbox, compact, seleção | L,X,M | S |
| `packages/cli-rs/crates/mini/src/prompt/complete.rs` | 220 | `}` | Autocomplete de slash commands e menções @agente/@ref/@arquivo | P,X | S |
| `packages/cli-rs/crates/mini/src/prompt/history.rs` | 91 | `}` | Recall de prompts enviados (limite 200, sem repetidas adjacentes) | U | N |
| `packages/cli-rs/crates/mini/src/prompt/images.rs` | 86 | `}` | Dedup de imagens coladas e prévias (3 visíveis, "+N more") | P,U | S |
| `packages/cli-rs/crates/mini/src/prompt/menu.rs` | 200 | `}` | Menu de completion rolável com seleção e truncamento por largura | U | N |
| `packages/cli-rs/crates/mini/src/prompt/mod.rs` | 1690 | `}` | Composer do prompt: submit, paste/attach, menções, histórico, keymap | P,L,X,U | S |
| `packages/cli-rs/crates/mini/src/prompt/parts.rs` | 324 | `}` | Modelo RunPrompt: partes file/agent/skill, menções, delivery, comandos | P,L | S |
| `packages/cli-rs/crates/mini/src/prompt/queue.rs` | 446 | `}` | Fila de prompts: follow-ups durante turno, steer/queue, comandos locais | L | S |
| `packages/cli-rs/crates/mini/src/prompt/status.rs` | 218 | `}` | Statusline do footer: grupos que cabem, uso de contexto e custo formatados | C,U | N |
| `packages/cli-rs/crates/mini/src/replay.rs` | 2528 | `}` | Reconstrói scrollback do transcript e segue eventos ao vivo | U,C | N |
| `packages/cli-rs/crates/mini/src/scrollback.rs` | 1031 | `}` | Renderiza commits do transcript no scrollback com streaming | U | N |
| `packages/cli-rs/crates/mini/src/settings.rs` | 200 | `}` | Preferências do mini e presets de verbosidade (visibilidade) | U | N |
| `packages/cli-rs/crates/mini/src/shell.rs` | 2132 | `}` | Shell do mini: sessão, fila de prompts, steer, interrupt, modelos | L,M,U | S |
| `packages/cli-rs/crates/mini/src/signals.rs` | 129 | `}` | Trace JSONL, SIGUSR2 para reload de tema, flag TTFD | U | N |
| `packages/cli-rs/crates/mini/src/splash.rs` | 143 | `}` | Splash de entrada/saída, truncamento de título e layout | U | N |
| `packages/cli-rs/crates/mini/src/stderr.rs` | 266 | `}` | Captura stderr para scrollback enquanto o rodapé TUI detém o terminal | U | N |
| `packages/cli-rs/crates/mini/src/stdin.rs` | 58 | `}` | Lê stdin piped como prompt inicial e o funde com --prompt | P | S |
| `packages/cli-rs/crates/mini/src/subagents.rs` | 1261 | `}` | Rastreia sessões-filhas de subagentes via eventos, histórico e bloqueios | X,L | S |
| `packages/cli-rs/crates/mini/src/theme.rs` | 508 | `}` | Resolve tema/cores, quantiza para paleta e gera fallback ASCII mono | U | N |
| `packages/cli-rs/crates/mini/src/tools.rs` | 883 | `}` | Renderiza commits de tools em corpos estruturados e snapshots no scrollback | T,U | S |
| `packages/cli-rs/crates/mini/src/variants.rs` | 143 | `}` | Carrega catálogo de providers/modelos e resolve variante por sessão | M | S |
| `packages/cli-rs/crates/parity/src/app.rs` | 559 | `}` | Compara gravações de paridade TS x Rust: checkpoints, requests e máscaras | U | N |
| `packages/cli-rs/crates/parity/src/fixture.rs` | 183 | `}` | Fixture de células TUI: parse e serialização JSON do formato P-COMP | U | N |
| `packages/cli-rs/crates/parity/src/lib.rs` | 199 | `}` | Comparação célula a célula de fixtures e relatório legível de diferenças | U | N |
| `packages/cli-rs/crates/plugin-abi/examples/schema.rs` | 5 | `}` | Exemplo que imprime o JSON Schema do contrato de plugin 2.0 | U | N |
| `packages/cli-rs/crates/plugin-abi/src/build.rs` | 663 | `}` | Construtores e setters builder dos tipos do contrato de plugin | X | N |
| `packages/cli-rs/crates/plugin-abi/src/call.rs` | 105 | `}` | Chamadas tipadas plugin→host via Fetch; decode e offload de respostas grandes | X | N |
| `packages/cli-rs/crates/plugin-abi/src/canvas.rs` | 706 | `}` | Display list binária de canvas de plugin com limites e validação integral | X,S | S |
| `packages/cli-rs/crates/plugin-abi/src/claim.rs` | 178 | `}` | Claims de renderer para tool calls e fences; cap de metadata e memo incremental | X | S |
| `packages/cli-rs/crates/plugin-abi/src/interact.rs` | 348 | `}` | Eventos de input, camadas de teclas, painéis e overlays de plugins | U,X | N |
| `packages/cli-rs/crates/plugin-abi/src/lib.rs` | 4261 | `}` | Contrato ABI host↔plugin e SDK Rust: tipos de wire, traits Read/Host, Setup, timers, fetch, checkpoint | U,X,P,S,L,T | S |
| `packages/cli-rs/crates/plugin-abi/src/mail.rs` | 238 | `}` | caixa de mensagens de plugin com limite de 256 | L,X | S |
| `packages/cli-rs/crates/plugin-abi/src/schema.rs` | 777 | `}` | gera JSON Schema do ABI de plugin e valida conformidade em testes | X | N |
| `packages/cli-rs/crates/plugin-abi/src/schema/wire.rs` | 883 | `}` | schemas wire de manifest, requests, replies e draw list binária | X,T | S |
| `packages/cli-rs/crates/plugin-abi/src/task.rs` | 1324 | `}` | sistema de tasks async de plugins com tetos, owner e cancelamento | X,L | S |
| `packages/cli-rs/crates/plugin-abi/src/v2.rs` | 1252 | `}` | árvore de nós de superfície do plugin ABI v2 e memoização | X,U | N |
| `packages/cli-rs/crates/plugin-abi/src/v2/geometry.rs` | 324 | `}` | verbos de scroll e geometria para superfícies de plugin | X,U | N |
| `packages/cli-rs/crates/plugin/build.rs` | 9 | `}` | build script que liga cfg luau pela feature | U | N |
| `packages/cli-rs/crates/plugin/examples/luau/counter/init.luau` | 45 | `end)` | plugin Luau de exemplo: comandos, storage, slot e toast | X | N |
| `packages/cli-rs/crates/plugin/examples/luau/counter/shout.luau` | 11 | `end` | renderer de fence shout em Luau | X | N |
| `packages/cli-rs/crates/plugin/examples/luau/hello/init.luau` | 15 | `end)` | plugin Luau mínimo: comando e slot no footer | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/dyn/tui.ts` | 16 | `}` | plugin TS que registra comandos lidos de arquivo | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/effectprobe/tui.ts` | 13 | `})` | probe de diagnóstico do loader com import inexistente | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/fences/tui.ts` | 54 | `})` | testes de renderers de code block markdown via plugin | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/hello/tui.tsx` | 31 | `})` | plugin TSX de exemplo: comando e slot JSX | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/kept.rs` | 66 | `}` | exemplo Rust de keep de árvore e eventos de mount | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/kept/tui.ts` | 46 | `}` | contraparte TS do kept: keep de subárvore e mounts | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/keys/tui.ts` | 88 | `}` | probe de camadas de teclas, modos e overlays | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/lab/tui.ts` | 85 | `}` | exercício de reads, effects, storage e snapshots | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/printer/loud.ts` | 8 | `}` | módulo auxiliar que imprime ao carregar e chamar | U | N |
| `packages/cli-rs/crates/plugin/examples/pipe/printer/tui.ts` | 42 | `}` | probe de atribuição de stdout de plugins | X,U | N |
| `packages/cli-rs/crates/plugin/examples/pipe/probe/tui.ts` | 121 | `}` | plugin de stress que sonda comportamento do host | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/reloader/label.ts` | 4 | `}` | helper editável para testar cache de módulos no reload | U | N |
| `packages/cli-rs/crates/plugin/examples/pipe/reloader/tui.ts` | 11 | `}` | plugin que testa invalidação de cache de import | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/spawner/tui.ts` | 18 | `}` | spawna processos para testar limpeza de descendentes | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/twin.rs` | 48 | `}` | exemplo Rust de cards memoizados com content handles | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/twin/tui.ts` | 51 | `}` | contraparte TS do twin: memo e diff content | X | N |
| `packages/cli-rs/crates/plugin/examples/pipe/v2probe/tui.tsx` | 399 | `})` | probe extenso do contexto V2: keymaps, dialogs, rotas, slots | X | N |
| `packages/cli-rs/crates/plugin/src/activation.rs` | 530 | `}` | ciclo de vida da ativação de plugin: mailbox, wakes, timers, monitor | X,L | S |
| `packages/cli-rs/crates/plugin/src/behave.rs` | 1573 | `}` | Scroll, sticky, anchors e splits das superfícies de plugins | U,X | N |
| `packages/cli-rs/crates/plugin/src/canvas.rs` | 767 | `}` | Canvas de plugins: limites de bytes, custo de render e replay | U,X | N |
| `packages/cli-rs/crates/plugin/src/claim.rs` | 996 | `}` | Partes do transcript reivindicadas por plugins (tool/fence) | X,U | N |
| `packages/cli-rs/crates/plugin/src/contain/mod.rs` | 782 | `mod tests;` | Orçamento de tempo e contenção de pânico para chamadas de plugins | X,U | S |
| `packages/cli-rs/crates/plugin/src/facts.rs` | 133 | `}` | Fatos do host para plugins: locale, offset UTC, medida de texto | U,X | N |
| `packages/cli-rs/crates/plugin/src/image.rs` | 370 | `}` | Decode de imagens de plugins com limites de memória e workers | X,U | S |
| `packages/cli-rs/crates/plugin/src/interact.rs` | 1705 | `}` | Roteamento de input (teclas, pastas, ponteiro, overlays) para plugins | X,U | S |
| `packages/cli-rs/crates/plugin/src/lib.rs` | 3402 | `mod tests;` | Registro de plugins: ativação, claims de slot, efeitos com fila limitada | X,S,L,M | S |
| `packages/cli-rs/crates/plugin/src/limits.rs` | 250 | `}` | Limita recursos de UI, texto e imagem de plugins | X,S | S |
| `packages/cli-rs/crates/plugin/src/list.rs` | 842 | `}` | Virtualiza widgets de listas com janela, spacers e rascunhos | X,U | N |
| `packages/cli-rs/crates/plugin/src/loader/approval.rs` | 526 | `}` | Aprova plugins por artefato hasheado e estado privado | X,S | S |
| `packages/cli-rs/crates/plugin/src/loader/mod.rs` | 1153 | `pub(crate) mod tests;` | Descobre, aprova, carrega e reconcilia plugins externos | X,S | S |
| `packages/cli-rs/crates/plugin/src/loader/npm.rs` | 677 | `}` | Resolve plugins npm no cache sem instalar | X,S | S |
| `packages/cli-rs/crates/plugin/src/loader/requests.rs` | 780 | `mod tests;` | Despacha HostRequest de plugins Luau para efeitos e leituras do host. | X,S | S |
| `packages/cli-rs/crates/plugin/src/luau/bind.rs` | 718 | `}` | Liga plugins Luau ao SDK: setup, objetos read/host, bindings preguiçosos. | X,S | S |
| `packages/cli-rs/crates/plugin/src/luau/client.rs` | 131 | `}` | Constrói fetches de plugin a partir da tabela de operações gerada. | X,S | S |
| `packages/cli-rs/crates/plugin/src/luau/current.rs` | 129 | `}` | Escopo da chamada Luau em curso: o que read/host alcançam. | X,S | S |
| `packages/cli-rs/crates/plugin/src/luau/decode.rs` | 1598 | `}` | Decodifica valores Luau para nós do contrato com limites de trabalho. | X,S | S |
| `packages/cli-rs/crates/plugin/src/luau/inputs.rs` | 285 | `}` | Reutiliza tabelas de input read-only por ativação de plugin Luau | X | S |
| `packages/cli-rs/crates/plugin/src/luau/json.rs` | 201 | `}` | Converte valores JSON em tabelas Luau com marcadores e cache de chaves | X | S |
| `packages/cli-rs/crates/plugin/src/luau/mod.rs` | 404 | `Ok(vm.memory())` | Carrega, compila e define plugins Luau em VMs sandboxed | X,S | S |
| `packages/cli-rs/crates/plugin/src/luau/plugin.luau` | 749 | `return table.freeze(plugin)` | SDK em Luau: tasks, diálogos, client tipado, json e nós de UI | X | S |
| `packages/cli-rs/crates/plugin/src/luau/vm.rs` | 683 | `}` | VM Luau sandboxed com limites de heap, CPU e require restrito | X,S | S |
| `packages/cli-rs/crates/plugin/src/mailbox.rs` | 383 | `}` | Fila limitada e ordenada de mensagens de plugins para a UI | X,L | S |
| `packages/cli-rs/crates/plugin/src/node.rs` | 1163 | `}` | Renderiza nós/slots/fences de plugins em widgets OpenTUI | U,X,S | S |
| `packages/cli-rs/crates/plugin/src/pipe/child.rs` | 1655 | `}` | Supervisiona processo JS host: filas limitadas, watchdog, kill | X,S,L | S |
| `packages/cli-rs/crates/plugin/src/pipe/compat/core.ts` | 195 | `}` | Shims de cor/atributos/texto para plugins V2 | U,X | N |
| `packages/cli-rs/crates/plugin/src/pipe/compat/index.ts` | 124 | `export { inside, real } from "./paths"` | Tabela de módulos virtuais servidos a plugins pelo host Bun | X | N |
| `packages/cli-rs/crates/plugin/src/pipe/compat/inert.ts` | 58 | `}` | Stubs inertes via Proxy que avisam no primeiro uso real | X,U | N |
| `packages/cli-rs/crates/plugin/src/pipe/compat/jsx.ts` | 28 | `}` | Runtime JSX compatível para plugins sem pragma | X,U | N |
| `packages/cli-rs/crates/plugin/src/pipe/compat/paths.ts` | 33 | `}` | realpath, stripVerbatim e checagem de contenção de caminhos | S,X | S |
| `packages/cli-rs/crates/plugin/src/pipe/compat/render.ts` | 921 | `}` | Serializa VNode Solid em árvore JSON para o host nativo | U | N |
| `packages/cli-rs/crates/plugin/src/pipe/compat/renderables.ts` | 60 | `}` | Construtores de renderables viram VNodes virtuais | U | N |
| `packages/cli-rs/crates/plugin/src/pipe/compat/v2.ts` | 1849 | `}` | Contexto de plugin V2: mounts, dados, keymap, dialogs, storage | X,M,U | S |
| `packages/cli-rs/crates/plugin/src/pipe/guest.rs` | 1767 | `}` | Lado Rust do host de plugins JS: guests, watches, mounts, claims | X,S,C,L | S |
| `packages/cli-rs/crates/plugin/src/pipe/host.ts` | 1344 | `killAll(process.pid)` | Processo Bun que hospeda plugins TUI TypeScript via pipe stdio | X,S,C,L | S |
| `packages/cli-rs/crates/plugin/src/pipe/mod.rs` | 3592 | `}` | Pipe do host JS (Bun): protocolo, filas, holds, supervisão | X,S,L | S |
| `packages/cli-rs/crates/plugin/src/pipe/proto.rs` | 405 | `}` | Mensagens do pipe host↔JS host: sequências, snapshots, partes | X,U | S |
| `packages/cli-rs/crates/plugin/src/pipe/tree.rs` | 452 | `}` | Hash/stamp assíncrono de plugins e stage de cópia aprovada | X,S,U | S |
| `packages/cli-rs/crates/plugin/src/pipe/wire.rs` | 157 | `}` | Frames length+kind com caps por tipo e validação pré-alocação | U | S |
| `packages/cli-rs/crates/plugin/src/reconcile.rs` | 2779 | `}` | Reconcilia árvores de widgets de plugins com limites e placeholders. | X | S |
| `packages/cli-rs/crates/plugin/src/route.rs` | 141 | `}` | Renderiza rotas de plugin e registra suas camadas de keymap. | X,U | N |
| `packages/cli-rs/crates/plugin/src/schedule.rs` | 170 | `}` | Drena atualizações de plugins em round-robin sob orçamento de frame. | X | S |
| `packages/cli-rs/crates/plugin/src/slot.rs` | 301 | `}` | Resolve claims de slots de plugin: ordem, substituição e degradação. | X | N |
| `packages/cli-rs/crates/plugin/src/storage.rs` | 89 | `}` | limites e nomes do storage chave-valor de plugins | X | S |
| `packages/cli-rs/crates/plugin/src/surface.rs` | 1542 | `(admitted, over)` | mounts de superfície TUI: views, imagens, conteúdo, ledger | U,X | S |
| `packages/cli-rs/crates/service/examples/connect.rs` | 33 | `}` | exemplo de conexão ao serviço e /api/info | U | N |
| `packages/cli-rs/crates/service/src/connect.rs` | 611 | `}` | resolve servidor: --server, standalone ou serviço registrado | U,S | N |
| `packages/cli-rs/crates/service/src/contender.rs` | 262 | `}` | pool de até 2 tentativas de start com backoff | U | N |
| `packages/cli-rs/crates/service/src/delegate.rs` | 178 | `}` | delega comandos ao binário TS; valida identidade do túnel | U,S | N |
| `packages/cli-rs/crates/service/src/discover.rs` | 458 | `}` | descobre serviço por canal com probe, preferência e fallback | U | N |
| `packages/cli-rs/crates/service/src/ensure.rs` | 277 | `}` | garante serviço pronto: probe, contenders, deadline de 120s | U | N |
| `packages/cli-rs/crates/service/src/follow.rs` | 334 | `}` | Reroteia requisições da API do serviço e redescobre após falhas. | L,S | S |
| `packages/cli-rs/crates/service/src/handoff.rs` | 254 | `}` | Publica sidecar de handoff de terminais persistentes entre reinícios. | L,S | S |
| `packages/cli-rs/crates/service/src/lib.rs` | 17 | `mod testing;` | Declara os módulos públicos do crate de serviço. | U | N |
| `packages/cli-rs/crates/service/src/probe.rs` | 268 | `}` | Sonda saúde do serviço registrado e decide reuso ou substituição. | L,S | S |
| `packages/cli-rs/crates/service/src/spawn.rs` | 186 | `}` | Inicia serviço destacado com captura limitada de stderr. | L,T | S |
| `packages/cli-rs/crates/service/src/standalone.rs` | 185 | `}` | Executa servidor stdio privado sob concessão de stdin. | L,S | S |
| `packages/cli-rs/crates/service/src/stop.rs` | 182 | `}` | Para serviço registrado com verificação contra reúso de PID. | L,S | S |
| `packages/cli-rs/crates/service/src/testing.rs` | 67 | `}` | Transporte falso que registra requisições para testes. | U | N |
| `packages/cli-rs/crates/service/src/ts_command.rs` | 261 | `}` | Resolve o binário TypeScript do servidor e monta comandos serve. | U | N |
| `packages/cli-rs/crates/store/src/changes.rs` | 398 | `}` | Registra sessões, mensagens e locais alterados para consumidores. | U | N |
| `packages/cli-rs/crates/store/src/connection.rs` | 179 | `}` | Encaminha lotes de eventos à loja com retenção limitada. | L | S |
| `packages/cli-rs/crates/store/src/core.rs` | 527 | `}` | Aplica eventos e conclusões do servidor ao estado da loja. | L,C | S |
| `packages/cli-rs/crates/store/src/driver/mod.rs` | 855 | `}` | Dono da loja: estado, mailbox, tarefas e deltas limitados. | L | S |
| `packages/cli-rs/crates/store/src/driver/requests.rs` | 1005 | `}` | Solicitações da loja: syncs, paginação, prompts, compactação, catálogos | L,P,T | S |
| `packages/cli-rs/crates/store/src/environment.rs` | 42 | `}` | Filtra variáveis de ambiente antes de enviar ao servidor | S | S |
| `packages/cli-rs/crates/store/src/forms.rs` | 196 | `}` | Formulários pendentes por sessão ou globais (elicitações MCP) | X | S |
| `packages/cli-rs/crates/store/src/inbox.rs` | 596 | `}` | Inbox de prompts: admissão otimista, steering, fila e compactação | L | S |
| `packages/cli-rs/crates/store/src/jobs.rs` | 216 | `}` | Jobs em execução por árvore de sessão, incl. subagentes | X,U | S |
| `packages/cli-rs/crates/store/src/lib.rs` | 32 | `pub use state::{Error, Options, SessionS` | reexports do store de dados do cliente | U | N |
| `packages/cli-rs/crates/store/src/location.rs` | 389 | `}` | Catálogos por location, sync por invalidação, settle de eventos | U | N |
| `packages/cli-rs/crates/store/src/messages.rs` | 1382 | `}` | Store do transcript: páginas, deltas, compaction, revert | L,S | S |
| `packages/cli-rs/crates/store/src/payload.rs` | 233 | `}` | Decode de eventos SSE com views emprestadas e join de deltas | U | N |
| `packages/cli-rs/crates/store/src/permissions.rs` | 103 | `}` | Pedidos de permissão pendentes com overlay de leituras | S | S |
| `packages/cli-rs/crates/store/src/projects.rs` | 156 | `}` | Adoção de sessões em projeto por worktree e normalização de path | U | N |
| `packages/cli-rs/crates/store/src/reads.rs` | 270 | `}` | Leituras chaveadas com invalidação, fases stale e join | U | N |
| `packages/cli-rs/crates/store/src/sessions.rs` | 984 | `}` | Registros de sessão: família, custo, criação otimista, evicção, eventos | L,C,S | S |
| `packages/cli-rs/crates/store/src/shells.rs` | 148 | `}` | Shells em execução por location com overlay de leituras | L | N |
| `packages/cli-rs/crates/store/src/state.rs` | 241 | `}` | Estado central: opções, overlay limitado, limites de deleção | L,S,U | S |
| `packages/cli-rs/crates/store/src/target.rs` | 299 | `}` | resolve sessao, modelo e worktree para abrir | L | S |
| `packages/cli-rs/crates/tui/build.rs` | 9 | `}` | cfg luau para feature de plugins Luau | U | N |
| `packages/cli-rs/crates/tui/src/app.rs` | 1148 | `}` | Shell do TUI: rotas, keymap, tema, store, eventos | U,L,P | S |
| `packages/cli-rs/crates/tui/src/bin/plugin-launch-witness.rs` | 10 | `}` | Binário de teste que registra seu próprio lançamento | U | N |
| `packages/cli-rs/crates/tui/src/client_mcp/mod.rs` | 232 | `}` | Socket MCP do TUI expondo tools de terminal ao agente | X | S |
| `packages/cli-rs/crates/tui/src/composer/mod.rs` | 539 | `[' ', ' ', ' ', ' ', ' ', '┃', ' ', ' ', ' ',` | Painel composer com abas subagents/shell/scripts/terminals | U | N |
| `packages/cli-rs/crates/tui/src/composer/scripts.rs` | 190 | `}` | Aba Scripts: jobs code-mode em background, labels e cancel | U | N |
| `packages/cli-rs/crates/tui/src/composer/shell.rs` | 146 | `}` | Aba Shell: comandos shell rodando e diálogo de output | U | N |
| `packages/cli-rs/crates/tui/src/composer/subagents.rs` | 314 | `}` | Aba Subagents: árvore da família de sessões e interrupt | U,L | N |
| `packages/cli-rs/crates/tui/src/composer/terminals.rs` | 124 | `}` | Aba Terminals: seletor de PTYs persistentes da sessão | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/agent.rs` | 33 | `}` | Seletor de agente com busca e descrição | M,U | N |
| `packages/cli-rs/crates/tui/src/dialogs/debug.rs` | 178 | `}` | Diálogo Debug: versão/SO/sessão/modelo copiáveis | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/error_details.rs` | 180 | `}` | Detalhes de erro com ações copiar e investigar | P,U | S |
| `packages/cli-rs/crates/tui/src/dialogs/execute.rs` | 353 | `}` | Diálogo code-mode execute: código, output e cópia | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/experiments.rs` | 90 | `}` | Toggle de experimentos (client-mcp) nas settings | X,U | S |
| `packages/cli-rs/crates/tui/src/dialogs/export.rs` | 260 | `}` | Diálogo de opções para exportar sessão | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/file_changes.rs` | 151 | `}` | Diálogo de confirmação para mudanças de worktree | U,S | N |
| `packages/cli-rs/crates/tui/src/dialogs/fork.rs` | 106 | `}` | Diálogo para bifurcar sessão antes de prompt | L | S |
| `packages/cli-rs/crates/tui/src/dialogs/free_models.rs` | 99 | `}` | Seletor de modelos gratuitos com favoritos e busca | M | S |
| `packages/cli-rs/crates/tui/src/dialogs/go_upsell.rs` | 662 | `}` | Oferta de assinatura Go e conexão OAuth | U,X,M | S |
| `packages/cli-rs/crates/tui/src/dialogs/go_upsell_art.rs` | 233 | `}` | Animação do logotipo Go no diálogo | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/highlights.rs` | 110 | `}` | Diálogo rolável de novidades da versão | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/image_preview.rs` | 159 | `}` | Visualizador de imagens anexadas com navegação | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/integration/form.rs` | 693 | `}` | Formulário sequencial de credenciais e campos condicionais | X,U | N |
| `packages/cli-rs/crates/tui/src/dialogs/integration/mod.rs` | 1391 | `}` | Gerencia integrações e fluxos de autenticação | X,M,S | S |
| `packages/cli-rs/crates/tui/src/dialogs/mcp.rs` | 325 | `}` | Lista status de servidores MCP com conectar/desconectar e login | X,U | S |
| `packages/cli-rs/crates/tui/src/dialogs/message.rs` | 110 | `}` | Menu de ações por mensagem: jump, revert, copy, fork | S | S |
| `packages/cli-rs/crates/tui/src/dialogs/mod.rs` | 50 | `}` | Declara módulos de diálogos e config de scroll | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/model.rs` | 532 | `}` | Seletor de modelo: favoritos, recentes, variantes, alertas de uso | M,C | S |
| `packages/cli-rs/crates/tui/src/dialogs/open.rs` | 932 | `}` | Diálogo de abrir sessão/projeto/worktree recentes | U,S | S |
| `packages/cli-rs/crates/tui/src/dialogs/pair.rs` | 169 | `}` | Dialog de pareamento de dispositivo com links e QR | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/pending_steer.rs` | 26 | `}` | Move pending steer de volta à fila ou apaga | L | S |
| `packages/cli-rs/crates/tui/src/dialogs/queued.rs` | 104 | `}` | Inspeciona e gerencia prompts na fila: steer, undo, delete | L | S |
| `packages/cli-rs/crates/tui/src/dialogs/rename.rs` | 55 | `}` | Renomeia sessão via session\_update | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/session_list.rs` | 728 | `}` | Busca e gerencia sessões com debounce, pins e escopo por projeto | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/settings.rs` | 867 | `}` | Catálogo de settings com escrita serial, watch e aplicação ao vivo | P,S | S |
| `packages/cli-rs/crates/tui/src/dialogs/shell_output.rs` | 353 | `}` | Dialog de saída de shell com paging, follow e cópia | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/skill.rs` | 115 | `}` | Dialog para escolher skill e inserir no prompt | X | S |
| `packages/cli-rs/crates/tui/src/dialogs/speed.rs` | 40 | `}` | Dialog de seleção de velocidade do modelo com preço | M | S |
| `packages/cli-rs/crates/tui/src/dialogs/stash.rs` | 146 | `}` | Dialog para restaurar/apagar prompts em stash | L | S |
| `packages/cli-rs/crates/tui/src/dialogs/status.rs` | 106 | `}` | Dialog de status dos servidores MCP | X,U | N |
| `packages/cli-rs/crates/tui/src/dialogs/theme_list.rs` | 135 | `}` | Dialog de seleção/preview de tema | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/timeline.rs` | 57 | `}` | Dialog de linha do tempo de prompts do usuário | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/update.rs` | 197 | `}` | Dialog de verificação/instalação de atualização | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/usage.rs` | 338 | `}` | Limites de uso por modelo e status da conta | C | S |
| `packages/cli-rs/crates/tui/src/dialogs/usage_model.rs` | 58 | `}` | Detalhe dos limites de um modelo | C,U | N |
| `packages/cli-rs/crates/tui/src/dialogs/variant.rs` | 31 | `}` | Dialog de seleção da variante do modelo | M | S |
| `packages/cli-rs/crates/tui/src/dialogs/working_directory.rs` | 62 | `}` | Ações do diretório de trabalho (copiar, abrir) | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/worktree_name.rs` | 99 | `}` | Prompt de nome/geração de nome para worktree | U | N |
| `packages/cli-rs/crates/tui/src/dialogs/worktrees.rs` | 756 | `}` | Dialog de seleção/criação/remoção de worktrees | S,U | S |
| `packages/cli-rs/crates/tui/src/features/attention/focus.rs` | 47 | `}` | Estado de foco do terminal para gating de notificações | U | N |
| `packages/cli-rs/crates/tui/src/features/attention/mod.rs` | 4 | `pub mod sound;` | Declara submódulos de attention | U | N |
| `packages/cli-rs/crates/tui/src/features/attention/notify.rs` | 269 | `}` | Notificações/sons desktop com regras de foco e sanitização | U | N |
| `packages/cli-rs/crates/tui/src/features/attention/program_status.rs` | 303 | `}` | Publica status OSC 7501 por sessão pendente | U | N |
| `packages/cli-rs/crates/tui/src/features/attention/sound.rs` | 200 | `}` | Player de sons de atenção com fallback bundled | U | N |
| `packages/cli-rs/crates/tui/src/features/clear.rs` | 60 | `}` | /clear reinicia sessão mantendo modelo e agente | L | S |
| `packages/cli-rs/crates/tui/src/features/console_copy.rs` | 18 | `}` | Ctrl+Y copia seleção do console | U | N |
| `packages/cli-rs/crates/tui/src/features/devtools.rs` | 870 | `}` | Barra de devtools do TUI: amostras de CPU/memória/latência | U | N |
| `packages/cli-rs/crates/tui/src/features/drive.rs` | 40 | `}` | Endpoint headless de simulação do TUI | U | N |
| `packages/cli-rs/crates/tui/src/features/epilogue.rs` | 173 | `}` | Texto de saída com resumo e comando de continuação | U | N |
| `packages/cli-rs/crates/tui/src/features/events.rs` | 299 | `}` | Despacho de sinais e deltas do store para a TUI | L,U | N |
| `packages/cli-rs/crates/tui/src/features/foreground.rs` | 133 | `}` | Libera terminal para editor/programas em foreground | U | N |
| `packages/cli-rs/crates/tui/src/features/highlights.rs` | 172 | `}` | Highlights de release exibidos uma vez por versão | U | N |
| `packages/cli-rs/crates/tui/src/features/home_forms.rs` | 54 | `}` | Mostra formulários globais sobre a tela home | U | N |
| `packages/cli-rs/crates/tui/src/features/links.rs` | 171 | `}` | Abre links http/https e caminhos com clique simples | U,S | S |
| `packages/cli-rs/crates/tui/src/features/location.rs` | 183 | `}` | Rastreia location atual, sync, retry e upload de ambiente | L,S | S |
| `packages/cli-rs/crates/tui/src/features/mod.rs` | 24 | `pub mod update_notification;` | Módulo das features do TUI | U | N |
| `packages/cli-rs/crates/tui/src/features/overlays.rs` | 183 | `}` | Overlays de reconexão e migração de dados | U,L | N |
| `packages/cli-rs/crates/tui/src/features/quick_switch.rs` | 41 | `}` | Troca rápida de sessões pinadas por dígito | U | N |
| `packages/cli-rs/crates/tui/src/features/release.rs` | 63 | `}` | Libera memória do heap após drops de linhas | U | N |
| `packages/cli-rs/crates/tui/src/features/route_missing.rs` | 37 | `}` | Tela para rota de plugin inexistente ou falha | U | N |
| `packages/cli-rs/crates/tui/src/features/selection.rs` | 104 | `}` | Seleção de texto e cópia para clipboard | U | N |
| `packages/cli-rs/crates/tui/src/features/session_links.rs` | 320 | `}` | Linka IDs de sessão no markdown do transcript | U | N |
| `packages/cli-rs/crates/tui/src/features/startup.rs` | 197 | `}` | Resolve rota, modelo, agente e prompt iniciais | M,L | S |
| `packages/cli-rs/crates/tui/src/features/system_commands.rs` | 161 | `}` | Comandos de sistema e toggles de configuração | P,T,U | S |
| `packages/cli-rs/crates/tui/src/features/title.rs` | 110 | `}` | Título do terminal por rota e sessão | U | N |
| `packages/cli-rs/crates/tui/src/features/update_notification.rs` | 403 | `}` | Notificações e instalação de atualizações | U | N |
| `packages/cli-rs/crates/tui/src/frame/layout.rs` | 23 | `}` | larguras e breakpoints do painel de sessao | U | N |
| `packages/cli-rs/crates/tui/src/frame/mod.rs` | 597 | `tui.keymap.install("pane", [KeymapLayer` | Layout/foco do frame principal, abas, painéis e terminais | U | N |
| `packages/cli-rs/crates/tui/src/frame/resize.rs` | 191 | `}` | Arrastar/redimensionar painéis com regras e persistência | U | N |
| `packages/cli-rs/crates/tui/src/lib.rs` | 20 | `pub use routes::Route;` | Declara módulos e reexporta API pública do TUI | U | N |
| `packages/cli-rs/crates/tui/src/local.rs` | 1218 | `}` | Seleções locais de modelo/agente, speeds, variantes, preferências e limites | M,C,U | S |
| `packages/cli-rs/crates/tui/src/panel/mod.rs` | 117 | `}` | Painéis de plugin da sessão: alvo, apresentação e host | X,U | N |
| `packages/cli-rs/crates/tui/src/plugins/approve.rs` | 116 | `}` | Aprovação de plugin de projeto vinculada ao hash do artefato | S,X | S |
| `packages/cli-rs/crates/tui/src/plugins/btw.rs` | 162 | `}` | Comando /btw: pergunta lateral com contexto, sem loop de tools | P,X | S |
| `packages/cli-rs/crates/tui/src/plugins/diffs/base_branch.rs` | 129 | `}` | Seletor de branch base para diff, com busca debounced | U | N |
| `packages/cli-rs/crates/tui/src/plugins/diffs/file_menu.rs` | 64 | `}` | Menu de contexto de arquivo para marcar revisão | U | N |
| `packages/cli-rs/crates/tui/src/plugins/diffs/help.rs` | 87 | `}` | Diálogo de ajuda com atalhos do viewer de diff | U | N |
| `packages/cli-rs/crates/tui/src/plugins/diffs/keys.rs` | 84 | `}` | Comandos e camadas de keybind do viewer de diff | U | N |
| `packages/cli-rs/crates/tui/src/plugins/diffs/load.rs` | 212 | `}` | Carrega diffs (turno/VCS), base e previews de imagem | U,X | N |
| `packages/cli-rs/crates/tui/src/plugins/diffs/mod.rs` | 296 | `}` | Plugin built-in do viewer de diff: superfícies, comandos, eventos | X,U | N |
| `packages/cli-rs/crates/tui/src/plugins/diffs/sources.rs` | 28 | `}` | Diálogo de escolha da fonte do diff | U | N |
| `packages/cli-rs/crates/tui/src/plugins/diffs/tree.rs` | 373 | `}` | Árvore de arquivos do diff com memoização de linhas | U | N |
| `packages/cli-rs/crates/tui/src/plugins/diffs/view.rs` | 494 | `}` | Renderiza cards de diff como lista virtual memoizada | U | N |
| `packages/cli-rs/crates/tui/src/plugins/diffs/viewer.rs` | 691 | `}` | Estado do viewer de diff (modos, seleção, revisão, scroll) | U | N |
| `packages/cli-rs/crates/tui/src/plugins/fallback.rs` | 156 | `}` | Lista /plugins de fallback quando o gerenciador falha | U | N |
| `packages/cli-rs/crates/tui/src/plugins/fetch.rs` | 76 | `}` | Roteia fetches de plugins pela API com validação de método/path | X | S |
| `packages/cli-rs/crates/tui/src/plugins/goal.rs` | 288 | `}` | Status/comandos do goal da sessão via RPC e painel | X | S |
| `packages/cli-rs/crates/tui/src/plugins/home_footer.rs` | 72 | `}` | Slot de rodapé da home com status de MCP/plugins | U | N |
| `packages/cli-rs/crates/tui/src/plugins/host.rs` | 1772 | `}` | Implementa Host do TUI para o ABI de plugins | X,S | S |
| `packages/cli-rs/crates/tui/src/plugins/keep.rs` | 13 | `}` | Helpers de nós Keep/ocultos para superfícies de slot | U | N |
| `packages/cli-rs/crates/tui/src/plugins/manager.rs` | 533 | `if hash { version[..7].to_owned() } else` | Gerenciador de diálogo de plugins TUI e servidor, com aprovação | X,S | S |
| `packages/cli-rs/crates/tui/src/plugins/mod.rs` | 22 | `pub(crate) use keep::{hidden, kept};` | Declara módulos de plugins built-in do TUI | U | N |
| `packages/cli-rs/crates/tui/src/plugins/notifications.rs` | 392 | `}` | Sons e notificações de fim/erro de sessão e pedidos pendentes | U | N |
| `packages/cli-rs/crates/tui/src/plugins/panel.rs` | 1403 | `}` | Host de diálogos/painéis de plugins com controles de segurança | X,S,T,U | S |
| `packages/cli-rs/crates/tui/src/plugins/prompt_footer.rs` | 237 | `}` | Rodapé do prompt: uso de contexto, custo e atalhos | U | N |
| `packages/cli-rs/crates/tui/src/plugins/sidebar_context.rs` | 311 | `}` | Sidebar com uso de contexto e custo da família da sessão | U,C | S |
| `packages/cli-rs/crates/tui/src/plugins/sidebar_footer.rs` | 94 | `}` | Rodapé da sidebar: local, branch e cartão getting-started | U | N |
| `packages/cli-rs/crates/tui/src/plugins/sidebar_limit.rs` | 46 | `}` | Aviso de saldo restante do modelo selecionado na sidebar | U | N |
| `packages/cli-rs/crates/tui/src/plugins/sidebar_mcp.rs` | 122 | `}` | Lista dobrável de status de servidores MCP na sidebar | U | N |
| `packages/cli-rs/crates/tui/src/plugins/sidebar_todo.rs` | 146 | `}` | Mostra último todo list do tool todowrite antes do revert | U | N |
| `packages/cli-rs/crates/tui/src/plugins/stats.rs` | 344 | `}` | Página /stats com estatísticas anuais de uso de tokens | U | N |
| `packages/cli-rs/crates/tui/src/prelude.rs` | 21 | `pub use crate::routes::Route;` | Re-exports comuns dos módulos TUI | U | N |
| `packages/cli-rs/crates/tui/src/prompt/attach.rs` | 146 | `}` | Prévia de imagens anexadas no prompt com cache por fingerprint | P,U | N |
| `packages/cli-rs/crates/tui/src/prompt/autocomplete/cd.rs` | 91 | `}` | Comando /cd muda diretório da sessão ou da próxima sessão | L | S |
| `packages/cli-rs/crates/tui/src/prompt/autocomplete/mod.rs` | 1358 | `}` | Autocomplete de slash, menções @arquivo/agente/skill e diretórios | P,X | S |
| `packages/cli-rs/crates/tui/src/prompt/autocomplete/parts.rs` | 280 | `}` | Extmarks atômicos para menções e anexos serializados no prompt | P | S |
| `packages/cli-rs/crates/tui/src/prompt/draft.rs` | 22 | `}` | Rascunho de prompt preservado por sessão e na home | L | N |
| `packages/cli-rs/crates/tui/src/prompt/editor.rs` | 1248 | `}` | Editor do prompt: submit, fila, interrupt, histórico, keymaps | L,P,X | S |
| `packages/cli-rs/crates/tui/src/prompt/editor_context.rs` | 1171 | `}` | Seleção do IDE vira lembrete \<system-update\> no prompt; lê IDE via WS/SQLite. | P,X | S |
| `packages/cli-rs/crates/tui/src/prompt/external_editor.rs` | 154 | `}` | Edita o prompt no $VISUAL/$EDITOR realinhando menções e expandindo colagens. | P | N |
| `packages/cli-rs/crates/tui/src/prompt/history.rs` | 152 | `}` | Histórico de prompts persistido em prompt-history.jsonl com navegação. | L | N |
| `packages/cli-rs/crates/tui/src/prompt/metadata.rs` | 369 | `}` | Catálogo de agentes/modelos e linha de metadados sob o prompt. | M,U | N |
| `packages/cli-rs/crates/tui/src/prompt/mod.rs` | 13 | `pub mod submit;` | Declara os módulos do prompt. | U | N |
| `packages/cli-rs/crates/tui/src/prompt/move.rs` | 368 | `}` | Move a sessão ou cria worktree antes de submeter o prompt. | L,S | S |
| `packages/cli-rs/crates/tui/src/prompt/paste.rs` | 446 | `}` | Cola clipboard/texto, colapsa pastes grandes e anexa arquivos/imagens. | P,T | S |
| `packages/cli-rs/crates/tui/src/prompt/shell.rs` | 35 | `}` | Keybindings do modo shell ! do prompt. | L | N |
| `packages/cli-rs/crates/tui/src/prompt/stash.rs` | 158 | `}` | Stash persistente de prompts entre sessões (prompt-stash.jsonl). | L | N |
| `packages/cli-rs/crates/tui/src/prompt/submit.rs` | 452 | `}` | Submete/enfileira/steer prompts e injeta contexto do editor antes. | P,L,S | S |
| `packages/cli-rs/crates/tui/src/routes/home.rs` | 173 | `}` | Rota home: logo ASCII, prompt e slot de plugin no footer. | U,X | N |
| `packages/cli-rs/crates/tui/src/routes/location_missing.rs` | 218 | `}` | Oferece mover a sessão quando o diretório de trabalho sumiu. | L,U | N |
| `packages/cli-rs/crates/tui/src/routes/mod.rs` | 39 | `}` | Enum Route e montagem das views de rota. | U | N |
| `packages/cli-rs/crates/tui/src/routes/plugin.rs` | 42 | `}` | View de rota fornecida por plugin, com sync/restyle. | X,U | N |
| `packages/cli-rs/crates/tui/src/routes/session/actions.rs` | 618 | `}` | Comandos de sessão: rename, fork, compact, undo/redo, export | L,S | S |
| `packages/cli-rs/crates/tui/src/routes/session/form.rs` | 1484 | `}` | Formulários interativos de resposta a requests com validação e rascunhos | U,S | S |
| `packages/cli-rs/crates/tui/src/routes/session/grouping.rs` | 1181 | `}` | Agrupa mensagens do transcript em grupos recolhíveis por tipo | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/assistant.rs` | 76 | `}` | Renderiza texto do assistente em Markdown com streaming | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/background.rs` | 130 | `}` | Sugere mover shell em execução para background após 3s | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/compaction.rs` | 210 | `}` | Linhas de transcript de compactação com uso de tokens | U,C | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/errors.rs` | 498 | `}` | Exibição de erros, avisos de limite e retry no rodapé | L,U | S |
| `packages/cli-rs/crates/tui/src/routes/session/messages/footer.rs` | 468 | `}` | Rodapé do assistente, uso de tokens e throughput | C,U | S |
| `packages/cli-rs/crates/tui/src/routes/session/messages/images.rs` | 213 | `}` | Prévia de imagens de mensagens e resultados de tools | P,U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/list.rs` | 2440 | `}` | Janela do transcript com render incremental e paginação | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/mod.rs` | 14 | `pub mod user;` | modulos das linhas do transcript | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/reasoning.rs` | 240 | `}` | bloco expansivel de raciocinio do assistente | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/revert.rs` | 177 | `}` | banner de revert com arquivos alterados | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/shell.rs` | 518 | `}` | Saída de shell na TUI: tail de 1 MiB e colapso | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/skill.rs` | 283 | `}` | Avisos inline de skill, agente, modelo e sessão | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/messages/user.rs` | 164 | `}` | Mensagens do usuário, anexos e chips na TUI | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/mod.rs` | 280 | `}` | Monta a rota de sessão: transcript, composer, permissões, sidebar | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/navigation.rs` | 184 | `}` | Navega entre mensagens do transcript carregando histórico | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/permission.rs` | 762 | `}` | Prompt de permissões: auto-accept, allow/always/reject, rejeição com motivo | S | S |
| `packages/cli-rs/crates/tui/src/routes/session/queued.rs` | 275 | `}` | Dock de prompts enfileirados: steer, queue, cancel, undo | L | S |
| `packages/cli-rs/crates/tui/src/routes/session/scroll.rs` | 552 | `}` | Comandos de scroll, restauração de posição, hint jump-to-latest | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/sidebar.rs` | 295 | `}` | Sidebar docked/overlay com slots de plugin de conteúdo e footer | U,X | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/diagnostics.rs` | 94 | `}` | Parseia diagnósticos LSP de metadados de escrita/edição | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/dispatch.rs` | 778 | `}` | Despacha tool calls por nome para views inline ou em bloco | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/edit.rs` | 98 | `}` | Renderiza diff de edição com diagnostics no transcript | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/execute.rs` | 311 | `}` | Renderiza chamadas aninhadas e mudanças de script do code mode | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/generic.rs` | 108 | `}` | View genérica expansível para tools sem view própria | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/inline.rs` | 78 | `}` | Linhas inline para Glob, Grep, WebFetch, WebSearch, Skill | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/mod.rs` | 15 | `pub mod write;` | Declara os módulos de views de tools da sessão | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/patch.rs` | 395 | `}` | Renderiza metadata de patch por arquivo com diff e contagens | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/question.rs` | 122 | `}` | Mostra perguntas pendentes e respostas no transcript | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/read.rs` | 68 | `}` | Mostra status de leitura de arquivo e caminhos carregados | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/shell.rs` | 348 | `}` | View de shell com saída paginada e polling de shells nomeados | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/subagent.rs` | 105 | `}` | Status e navegação de subagente com label de modelo | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/todo.rs` | 84 | `}` | Renderiza resumo e checklist da tool todo | U | N |
| `packages/cli-rs/crates/tui/src/routes/session/tools/write.rs` | 78 | `}` | Renderiza write completado com conteúdo destacado e numerado | U | N |
| `packages/cli-rs/crates/tui/src/tabs/marquee.rs` | 250 | `}` | Marquee de título de aba que rola uma vez ao passar o mouse | U | N |
| `packages/cli-rs/crates/tui/src/tabs/mod.rs` | 844 | `}` | Estado, persistência, prefetch e navegação de abas de sessão | U | N |
| `packages/cli-rs/crates/tui/src/tabs/model.rs` | 506 | `}` | Modelo de abas: abrir, fechar, reordenar, histórico e layout | U | N |
| `packages/cli-rs/crates/tui/src/tabs/pulse.rs` | 479 | `}` | Animações de pulso/glow das abas, 20 fps, cores blend | U | N |
| `packages/cli-rs/crates/tui/src/tabs/rail.rs` | 744 | `}` | Trilho vertical de abas: paint, hit-tests, drag, marquee | U | N |
| `packages/cli-rs/crates/tui/src/tabs/strip.rs` | 773 | `}` | Faixa horizontal de abas: indicadores, fades, mouse | U | N |
| `packages/cli-rs/crates/tui/src/terminal/mod.rs` | 415 | `}` | Seleção e persistência de terminais PTY por sessão | U | N |
| `packages/cli-rs/crates/tui/src/terminal/palette.rs` | 79 | `}` | Paleta ANSI OSC derivada do tema da sessão | U | N |
| `packages/cli-rs/crates/tui/src/terminal/pane.rs` | 449 | `}` | Painel de terminal embutido: snapshot, checkpoint, socket | U | N |
| `packages/cli-rs/crates/ui/src/activity_calendar.rs` | 165 | `}` | Calendário de atividade semanal para stats, paridade TS | U | N |
| `packages/cli-rs/crates/ui/src/alert.rs` | 44 | `}` | Diálogo de alerta simples com ação ok/Enter | U | N |
| `packages/cli-rs/crates/ui/src/bind.rs` | 69 | `}` | Macro bind! de captura fraca para callbacks | U | N |
| `packages/cli-rs/crates/ui/src/code.rs` | 183 | `}` | Views de código com highlight e cache de SyntaxTheme | U | N |
| `packages/cli-rs/crates/ui/src/confirm.rs` | 72 | `}` | Diálogo modal de confirmação com botões e teclas | U | N |
| `packages/cli-rs/crates/ui/src/dialog.rs` | 916 | `}` | Stack de diálogos: backdrop, modo modal, keymap, foco | U | N |
| `packages/cli-rs/crates/ui/src/diff.rs` | 552 | `}` | Render de patches em diff unificado/dividido, com virtualização | U | N |
| `packages/cli-rs/crates/ui/src/form.rs` | 379 | `}` | Validação e montagem de respostas de formulários do agente | X | S |
| `packages/cli-rs/crates/ui/src/fuzzy.rs` | 674 | `}` | Matching fuzzy e ranqueamento para diálogo de seleção | U | N |
| `packages/cli-rs/crates/ui/src/grammars/mod.rs` | 243 | `}` | Registro lazy e prewarm de gramáticas tree-sitter | U | N |
| `packages/cli-rs/crates/ui/src/help.rs` | 41 | `}` | Diálogo de ajuda que nomeia o atalho da paleta | U | N |
| `packages/cli-rs/crates/ui/src/keymap/config.rs` | 152 | `}` | Resolve overrides de keybinds sobre os defaults gerados | U | N |
| `packages/cli-rs/crates/ui/src/keymap/mod.rs` | 893 | `}` | Keymap TUI: camadas, comandos, modos, leader, slash e atalhos | U,X | N |
| `packages/cli-rs/crates/ui/src/lib.rs` | 127 | `}` | Utilitários de título de terminal e sanitização de texto | U,S | S |
| `packages/cli-rs/crates/ui/src/locale.rs` | 48 | `}` | Formatação de duração e arredondamento toFixed | U | N |
| `packages/cli-rs/crates/ui/src/markdown.rs` | 180 | `}` | Widget Markdown com temas, tabelas, math e renderers de plugin | U,X | N |
| `packages/cli-rs/crates/ui/src/motion/curve.rs` | 31 | `}` | Curvas de easing (smootherstep, coast, intensidade) | U | N |
| `packages/cli-rs/crates/ui/src/motion/mod.rs` | 191 | `}` | Motor de animações da TUI (ticks e cores) | U | N |
| `packages/cli-rs/crates/ui/src/motion/one_cell.rs` | 249 | `}` | Indicadores animados de uma célula (spinners de trabalho) | U | N |
| `packages/cli-rs/crates/ui/src/motion/scanner.rs` | 163 | `}` | Scanner bidirecional animado para resposta em streaming | U | N |
| `packages/cli-rs/crates/ui/src/motion/spinner.rs` | 303 | `}` | Widget Spinner com frames, cores por glifo e shimmer | U | N |
| `packages/cli-rs/crates/ui/src/motion/text.rs` | 229 | `}` | Pintura de shimmer e fade-in via máscara de cor por célula | U | N |
| `packages/cli-rs/crates/ui/src/open.rs` | 115 | `}` | Lançador de URLs/caminhos com quoting seguro no PowerShell | U,S | N |
| `packages/cli-rs/crates/ui/src/palette.rs` | 84 | `}` | Paleta de comandos alcançáveis, busca e comandos sugeridos | U | N |
| `packages/cli-rs/crates/ui/src/path.rs` | 73 | `}` | Abreviação de caminhos (~ e relativos) para exibição | U | N |
| `packages/cli-rs/crates/ui/src/permission.rs` | 193 | `}` | Apresentação de pedidos de permissão por tipo de tool | S,L | S |
| `packages/cli-rs/crates/ui/src/prompt.rs` | 256 | `}` | Diálogo de prompt com busy, ações e camadas de tecla | U,L | N |
| `packages/cli-rs/crates/ui/src/prompt_input/attach.rs` | 392 | `}` | Converte colados/arquivos em anexos de prompt (imagens, PDF, SVG) | P,T | S |
| `packages/cli-rs/crates/ui/src/prompt_input/editor.rs` | 287 | `}` | Editor externo para rascunho e realinhamento de menções | P,S | S |
| `packages/cli-rs/crates/ui/src/prompt_input/mod.rs` | 42 | `}` | Helpers de offset cursor/texto e edição do textarea | U | N |
| `packages/cli-rs/crates/ui/src/prompt_input/parse.rs` | 253 | `}` | Parseia triggers de menção/comando, ranges de linha e busca de diretório | P | S |
| `packages/cli-rs/crates/ui/src/prompt_input/paste.rs` | 71 | `}` | Lê clipboard como texto ou imagem base64 com limites | P | S |
| `packages/cli-rs/crates/ui/src/qr.rs` | 392 | `}` | Codificador QR byte-mode nível L e render unicode compacto | U | N |
| `packages/cli-rs/crates/ui/src/root.rs` | 43 | `}` | Mantém nó-filho por último na ordem de layout do root | U | N |
| `packages/cli-rs/crates/ui/src/scroll.rs` | 74 | `}` | Velocidade/aceleração de scroll configurável por sessão | U | N |
| `packages/cli-rs/crates/ui/src/select.rs` | 1664 | `}` | Diálogo de seleção filtrável com fuzzy search e navegação | U | N |
| `packages/cli-rs/crates/ui/src/theme/catalog.rs` | 160 | `}` | Descobre, migra e carrega temas embutidos/custom | U | N |
| `packages/cli-rs/crates/ui/src/theme/color.rs` | 159 | `}` | Conversões de cor: hex, ANSI, OKLCH, contraste, tint | U | N |
| `packages/cli-rs/crates/ui/src/theme/discovery.rs` | 95 | `}` | Localiza e lê themes/\*.json em diretórios de config | U | N |
| `packages/cli-rs/crates/ui/src/theme/document.rs` | 289 | `}` | Valida e expande documentos de tema V2 por modo | U | N |
| `packages/cli-rs/crates/ui/src/theme/mod.rs` | 300 | `}` | Resolve temas para tokens semânticos e superfícies | U | N |
| `packages/cli-rs/crates/ui/src/theme/resolve.rs` | 311 | `}` | Resolve escalas de hue e tokens por superfície do tema | U | N |
| `packages/cli-rs/crates/ui/src/theme/state.rs` | 537 | `}` | Gerencia tema ativo, modo travado e paleta do terminal | U | N |
| `packages/cli-rs/crates/ui/src/theme/system.rs` | 183 | `}` | Gera tema system a partir da paleta reportada pelo terminal | U | N |
| `packages/cli-rs/crates/ui/src/theme/tokens.rs` | 345 | `}` | Define tokens semânticos de cor por estado para superfícies da UI | U | N |
| `packages/cli-rs/crates/ui/src/theme/v1.rs` | 578 | `}` | Lê, resolve e migra temas legados V1 para definições V2 | U | N |
| `packages/cli-rs/crates/ui/src/theme/v1_new.rs` | 294 | `}` | Migra cores V1 para steps de hue do tema opencode com contraste | U | N |
| `packages/cli-rs/crates/ui/src/toast.rs` | 379 | `}` | Fila, temporização e renderização de toasts na TUI | U | N |
| `packages/cli-rs/crates/ui/src/tool_info.rs` | 468 | `}` | Resumos de uma linha de chamadas de tool para run e TUI | U,T | S |
| `packages/cli-rs/crates/util/src/bundle.rs` | 53 | `}` | Localiza o servidor TS empacotado ao lado do executável | U | N |
| `packages/cli-rs/crates/util/src/busy.rs` | 172 | `}` | Retry de escrita atômica em arquivos ocupados no Windows | U | N |
| `packages/cli-rs/crates/util/src/dl.rs` | 179 | `}` | Wrapper dlopen/dlsym/dlclose para bibliotecas em runtime | U | N |
| `packages/cli-rs/crates/util/src/error.rs` | 276 | `}` | Tipo Error com contexto e cadeia de causas estilo anyhow | U | N |
| `packages/cli-rs/crates/util/src/hash.rs` | 22 | `}` | SHA-256 em hex via ring | U | N |
| `packages/cli-rs/crates/util/src/job.rs` | 117 | `}` | Executa programa no foreground do terminal com controle de sinais | U | N |
| `packages/cli-rs/crates/util/src/lib.rs` | 82 | `}` | Raiz do crate util: módulos e macro json\_object! | U | N |
| `packages/cli-rs/crates/util/src/memory.rs` | 17 | `}` | malloc\_trim para devolver memória livre ao sistema | U | N |
| `packages/cli-rs/crates/util/src/page.rs` | 230 | `}` | Mapeamento de arquivo compartilhado para plugins | S | S |
| `packages/cli-rs/crates/util/src/path.rs` | 520 | `}` | reimplementação de path.posix/path.win32 do Node em Rust | U | N |
| `packages/cli-rs/crates/util/src/rng.rs` | 14 | `}` | PRNG SplitMix64 para testes | U | N |
| `packages/cli-rs/crates/util/src/temp.rs` | 106 | `}` | diretórios temporários com remoção automática | U | N |
| `packages/cli-rs/crates/util/src/text_boundary.rs` | 34 | `}` | corte de texto no limite de orçamento UTF-16 | T | S |
| `packages/cli-rs/crates/util/src/time.rs` | 674 | `}` | datas, fusos e parsing RFC3339/strftime equivalentes a chrono | U | N |
| `packages/cli-rs/crates/util/src/win.rs` | 939 | `}` | operações Windows: processos, console, pipes, ICU, jobs | U,S | S |
| `packages/cli-rs/parity/acp/background-turn.preload.ts` | 55 | `}` | preload de teste que fixa o timing de turno em background | U | N |
| `packages/cli-rs/parity/acp/record.sh` | 18 | `exec $ACP_RECORD_TARGET "$@" <"$dir/in" >` | gravador de stdin/stdout do agente ACP para paridade | U | N |
| `packages/cli-rs/parity/acp/run.ts` | 164 | `}` | runner de paridade ACP comparando transcripts TS x Rust | U | N |
| `packages/cli-rs/parity/cli/client.ts` | 128 | `export const parityRoot = path.join(rs,` | sandbox e normalizadores para cenários de paridade CLI | U | N |
| `packages/cli-rs/parity/cli/diff.ts` | 28 | `}` | relatório legível de diferenças entre records de paridade | U | N |
| `packages/cli-rs/parity/cli/run.ts` | 194 | `}` | runner P-CLI comparando clientes TS e Rust | U | N |
| `packages/cli-rs/parity/component/E.10a-actions.tsx` | 149 | `)` | Fixtures de paridade para diálogos de sessão | U | N |
| `packages/cli-rs/parity/component/E.11a-sessions.tsx` | 195 | `})` | Fixtures de paridade para lista de sessões | U | N |
| `packages/cli-rs/parity/component/E.16-models.tsx` | 318 | `})` | Fixtures de paridade para diálogos de modelo e uso | U | N |
| `packages/cli-rs/parity/component/E.17a-integrations.tsx` | 250 | `await render("E.17a/oauth-paste", (frame) => listed(frame) \|\| frame.i` | Fixture TS de diálogo de conectar integrações OAuth | U,X | N |
| `packages/cli-rs/parity/component/E.17b-mcp.tsx` | 136 | `await render("E.17b/skills-empty", skill, (frame) => listed(frame)` | Fixture TS de diálogos MCP servers e skills | U,X | N |
| `packages/cli-rs/parity/component/E.18a-settings.tsx` | 51 | `act: (setup) => setup.mockInput.pressArrow("down"),\n})` | Fixture TS dos diálogos de settings e experimentos | U | N |
| `packages/cli-rs/parity/component/E.18b-system.tsx` | 286 | `})` | Fixtures de paridade para diálogos de sistema e plugins | U | N |
| `packages/cli-rs/parity/component/E.9b-form.tsx` | 109 | `element: () => <FormPrompt form={form([question("first"), ...["sec` | Fixture TS do prompt de formulário com tipos de campo | U,P | N |
| `packages/cli-rs/parity/component/H.1-alert.tsx` | 12 | `ready: (frame) => frame.includes("compacted"),\n})` | Fixture TS do DialogAlert genérico | U | N |
| `packages/cli-rs/parity/component/H.1-box.tsx` | 27 | `ready: (frame) => frame.includes("Hello"),\n})` | Fixture TS de box OpenTUI com cores e CJK | U | N |
| `packages/cli-rs/parity/component/P.2-latex.tsx` | 81 | `}` | Fixtures de paridade para renderização LaTeX no markdown | U | N |
| `packages/cli-rs/parity/component/P.3-markdown.tsx` | 45 | `ready: (frame) => frame.includes("After the diagrams."),\n})` | Fixture TS de markdown com diagramas mermaid | U | N |
| `packages/cli-rs/parity/component/U.3-alert.tsx` | 12 | `ready: (frame) => frame.includes("compacted"),\n})` | Fixture TS do DialogAlert | U | N |
| `packages/cli-rs/parity/component/U.3-confirm.tsx` | 20 | `act: (setup) => setup.mockInput.pressArrow("left"),\n})` | Fixtures TS do DialogConfirm com label de confirmação | U | N |
| `packages/cli-rs/parity/component/U.3-palette.tsx` | 67 | `ready: (frame) => frame.includes("Press"),\n})` | Fixtures TS da paleta de comandos e help | U | N |
| `packages/cli-rs/parity/component/U.3-prompt.tsx` | 34 | `ready: (frame) => frame.includes("Checking…"),\n})` | Fixtures TS do DialogPrompt | U | N |
| `packages/cli-rs/parity/component/U.3-select-scroll.tsx` | 58 | `})` | Fixtures de paridade para rolagem do DialogSelect | U | N |
| `packages/cli-rs/parity/component/U.3-select.tsx` | 45 | `await renderComponent({ ...base, fixture: "U.3/select-empty", act: (s` | Fixtures TS do DialogSelect com opções de modelo e preços | U,M | S |
| `packages/cli-rs/parity/component/U.3-toast.tsx` | 40 | `ready: (frame) => frame.includes("Copied"),\n})` | Fixtures TS de toasts de erro e sucesso | U | N |
| `packages/cli-rs/parity/component/U.4a-code.tsx` | 67 | `})` | Fixtures de paridade para código realçado e diff | U | N |
| `packages/cli-rs/parity/component/U.4a-markdown.tsx` | 45 | `}` | Fixtures de paridade para markdown do assistente | U | N |
| `packages/cli-rs/parity/component/U.4b-grammars.tsx` | 85 | `}` | Fixtures de paridade para gramáticas de realce | U | N |
| `packages/cli-rs/parity/component/U.4c-markdown.tsx` | 49 | `}` | Fixtures de paridade para tabela e regras de markdown | U | N |
| `packages/cli-rs/parity/component/U.6-motion.tsx` | 142 | `return { width: frames[0]!.width, height: frames.length, rows:` | Oracle de filmstrip de animações sob relógio manual | U | N |
| `packages/cli-rs/parity/fixtures.ts` | 37 | `if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1)\n}` | Runner que regenera todos os fixtures de paridade | U | N |
| `packages/cli-rs/parity/lib/app.ts` | 230 | `}` | Helpers e tipos dos cenários P-APP | U | N |
| `packages/cli-rs/parity/lib/cells.ts` | 86 | `}` | Formato de fixture de células P-COMP | U | N |
| `packages/cli-rs/parity/lib/component.tsx` | 124 | `throw new Error('component: no settled ready frame within 3s; la` | Harness renderComponent para fixtures P-COMP | U | N |
| `packages/cli-rs/parity/lib/fake-server.ts` | 213 | `}` | Servidor HTTP falso dos cenários de paridade | U | N |
| `packages/cli-rs/parity/lib/provider.ts` | 67 | `}` | Provider de arquivos de estado para testes de prompt | U | N |
| `packages/cli-rs/parity/lib/pty-socket.ts` | 136 | `}` | Socket PTY falso dos cenários de paridade | U | N |
| `packages/cli-rs/parity/lib/records.ts` | 62 | `}` | Layout JSON por registro dos fixtures | U | N |
| `packages/cli-rs/parity/oracle/C.3-stats.ts` | 288 | `return { stats: Object.fromEntries(inputs.map((input) => [input.stats` | Oracle de calendário de atividade e renderStats de tokens/custo | U,C | N |
| `packages/cli-rs/parity/oracle/C.p-prompts.ts` | 111 | `await run()` | Scripts de prompt @clack para paridade | U | N |
| `packages/cli-rs/parity/oracle/E.12-tabs.ts` | 32 | `}` | Oracle de abas e largura no storage da TUI | U | N |
| `packages/cli-rs/parity/oracle/E.16-model-json.ts` | 13 | `console.log(JSON.stringify(await repository.load()))\n}` | Helper P-FILE de model.json (preferências de modelo) | U,M | N |
| `packages/cli-rs/parity/oracle/E.18a-settings.ts` | 30 | `)` | Extrai a tabela de configurações da TUI para paridade | U | N |
| `packages/cli-rs/parity/oracle/E.2-history.ts` | 63 | `console.log(JSON.stringify(output))` | Oráculo de paridade do histórico de prompts do TUI | U | N |
| `packages/cli-rs/parity/oracle/E.3-frecency.ts` | 45 | `)` | Oracle de frecência de arquivos e suas escritas | U | N |
| `packages/cli-rs/parity/oracle/E.3-fuzzy.ts` | 46 | `console.log('oracle: E.3/fuzzy ${cases.length} cases')` | Gera fixture de ranking fuzzy do autocomplete | U | N |
| `packages/cli-rs/parity/oracle/E.4-stash.ts` | 54 | `console.log(JSON.stringify(output))` | Oráculo de paridade do stash de prompts | U | N |
| `packages/cli-rs/parity/oracle/F.2-requests.ts` | 115 | `)` | Oracle das requisições do cliente gerado | U | N |
| `packages/cli-rs/parity/oracle/F.3-identifier.ts` | 27 | `console.log('identifier: ${cases.length} cases')` | Gera fixture de IDs com timestamp e contador | U | N |
| `packages/cli-rs/parity/oracle/F.4-local.ts` | 110 | `console.log(JSON.stringify(result))` | Oráculo de locks, service config e config de serviço | U | N |
| `packages/cli-rs/parity/oracle/F.5-config.ts` | 205 | `console.log(JSON.stringify(output))` | Oráculo de config JSONC, decode, migração e storage do TUI | U | N |
| `packages/cli-rs/parity/oracle/F.7-folds.ts` | 462 | `console.log('folds: ${variants.length} variants, ${results.length} cases')` | Oráculo do fold de eventos V2 no store do cliente | U | N |
| `packages/cli-rs/parity/oracle/F.8-session-target.ts` | 363 | `console.log('session-target: ${targetResults.length} targets, ${worktreeResults.length} worktrees, ${models.length} models')` | Oráculo de resolução de sessão alvo, fork e modelo | U | N |
| `packages/cli-rs/parity/oracle/MS1-files.ts` | 82 | `console.log(JSON.stringify(await read()))` | Escritor/lector oráculo de arquivos de estado compartilhados | U | N |
| `packages/cli-rs/parity/oracle/P.2-latex.ts` | 564 | `console.log('P.2: ${layouts.length} layouts')` | Gera fixture de layouts LaTeX para paridade Rust | U | N |
| `packages/cli-rs/parity/oracle/P.3-mermaid.ts` | 92 | `console.log('oracle: P.3 ${cases.length} cases from ${sources.size} sources')` | Gera fixture de render Mermaid para paridade Rust | U | N |
| `packages/cli-rs/parity/oracle/U.1-themes.ts` | 176 | `)` | Oráculo de resolução de temas TUI para paridade Rust | U | N |
| `packages/cli-rs/parity/oracle/U.2-keymap.ts` | 11 | `if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1)` | Lança harness do keymap com preload Solid do TUI | U | N |
| `packages/cli-rs/parity/oracle/U.2-keymap/harness.ts` | 332 | `}` | Dirige sequências de teclas pelo keymap real e grava comandos | U | N |
| `packages/cli-rs/parity/oracle/U.3-fuzzy.ts` | 57 | `console.log('oracle: U.3/fuzzy ${cases.length} cases')` | Gera fixture de fuzzy de diálogo para paridade Rust | U | N |
| `packages/cli-rs/parity/oracle/U.3-path.ts` | 65 | `console.log('oracle: U.3/path ${cases.length} cases')` | Gera fixture de formatPath/abbreviateHome para paridade | U | N |
| `packages/cli-rs/parity/oracle/U.4a-syntax.ts` | 47 | `console.log('oracle: U.4a/syntax ${result.length} views')` | Gera fixture de estilos de sintaxe por tema | U | N |
| `packages/cli-rs/parity/oracle/U.5-tool-info.ts` | 222 | `console.log('U.5: wrote ${parts.length} parts to ${output}')` | Gera fixture de toolInlineInfo e helpers de display de tools | U | N |
| `packages/cli-rs/parity/oracle/U.6-motion.ts` | 51 | `console.log('oracle: U.6 ${motions.length} motions x ${instants.length} instants')` | Gera fixture de animações de spinner para paridade Rust | U | N |
| `packages/cli-rs/parity/plugins/app/tui.tsx` | 18 | `}` | Plugin de teste TS: linha no slot app | X | N |
| `packages/cli-rs/parity/plugins/fence-margin/tui.tsx` | 16 | `}` | Plugin de teste TS: code-block renderer sem margem | X | N |
| `packages/cli-rs/parity/plugins/fence/tui.tsx` | 20 | `}` | Plugin de teste TS: code-block renderer parity | X | N |
| `packages/cli-rs/parity/plugins/life/init.luau` | 65 | `end)` | Plugin de teste Luau: comandos, storage e slot footer | X | N |
| `packages/cli-rs/parity/plugins/life/tui.tsx` | 106 | `}` | Plugin de teste TS: comandos, storage e slot footer | X | N |
| `packages/cli-rs/parity/plugins/luau-hello/tui.tsx` | 27 | `}` | Plugin de teste TS: comando /hello e linha no footer | X | N |
| `packages/cli-rs/parity/plugins/other/init.luau` | 10 | `end)` | Plugin distrator Luau cujo setup pode falhar | X | N |
| `packages/cli-rs/parity/plugins/other/tui.tsx` | 10 | `},` | Plugin distrator TS cujo setup pode falhar | X | N |
| `packages/cli-rs/parity/plugins/p0a/tui.tsx` | 85 | `}` | Plugin de teste TS: diálogos, editor e slot footer | X | N |
| `packages/cli-rs/parity/plugins/p0b/tui.tsx` | 36 | `}` | Plugin de teste TS: slot app com leituras do ABI | X | N |
| `packages/cli-rs/parity/plugins/slot/tui.tsx` | 27 | `}` | Plugin de teste TS: linhas em home.footer e composer.top | X | N |
| `packages/cli-rs/parity/plugins/title/init.luau` | 38 | `end)` | Plugin de teste Luau: título de terminal e comandos sh | X | N |
| `packages/cli-rs/parity/plugins/title/tui.ts` | 23 | `}` | Plugin de teste TS: comando que define título do terminal | X | N |
| `packages/cli-rs/parity/plugins/v2search/tui.ts` | 49 | `}` | Plugin V2 de paridade: /find abre select com busca sobre descrições | U | N |
| `packages/cli-rs/parity/pty/run.ts` | 540 | `}` | Runner PTY de paridade TS/Rust com emulador OpenTUI e checkpoints | U | N |
| `packages/cli-rs/parity/scenarios/C.0/completions-bash.cli.ts` | 4 | `export default defineCli({ args: ["--com` | Cenário de paridade: completions bash | U | N |
| `packages/cli-rs/parity/scenarios/C.0/completions-fish.cli.ts` | 4 | `export default defineCli({ args: ["--com` | Cenário de paridade: completions fish | U | N |
| `packages/cli-rs/parity/scenarios/C.0/completions-powershell.cli.ts` | 4 | `export default defineCli({ args: ["--com` | Cenário de paridade: completions powershell | U | N |
| `packages/cli-rs/parity/scenarios/C.0/completions-zsh.cli.ts` | 4 | `export default defineCli({ args: ["--com` | Cenário de paridade: completions zsh | U | N |
| `packages/cli-rs/parity/scenarios/C.0/own-flags.ts` | 9 | `]` | Máscaras de saída para flags próprias do CLI Rust | U | N |
| `packages/cli-rs/parity/scenarios/C.1/debug-agents.cli.ts` | 22 | `})` | Cenário de paridade: debug agents com servidor falso | U | N |
| `packages/cli-rs/parity/scenarios/C.1/debug-config.cli.ts` | 43 | `})` | Cenário de paridade: debug config com redação de segredos | U | N |
| `packages/cli-rs/parity/scenarios/C.1/debug-heap-dump-unauthorized.cli.ts` | 17 | `})` | Cenário de paridade: heap-dump com erro 401 declarado | U | N |
| `packages/cli-rs/parity/scenarios/C.1/debug-heap-dump-unsupported.cli.ts` | 7 | `})` | Cenário de paridade: heap-dump sem rota no servidor | U | N |
| `packages/cli-rs/parity/scenarios/C.1/debug-heap-dump.cli.ts` | 20 | `})` | Cenário de paridade: heap-dump com diretório relativo | U | N |
| `packages/cli-rs/parity/scenarios/C.1/debug-paths-db.cli.ts` | 7 | `})` | Cenário de paridade: debug paths db com OPENCODE\_DB relativo | U | N |
| `packages/cli-rs/parity/scenarios/C.1/debug-paths.cli.ts` | 9 | `})` | Cenário de paridade: debug paths com canais de DB desligados | U | N |
| `packages/cli-rs/parity/scenarios/C.1/models-empty.cli.ts` | 7 | `})` | Cenário de paridade: models sem modelos imprime nada | U | N |
| `packages/cli-rs/parity/scenarios/C.1/models.cli.ts` | 28 | `})` | Cenário de paridade: models ordenados por localeCompare | U | N |
| `packages/cli-rs/parity/scenarios/C.1/reload.cli.ts` | 7 | `})` | Cenário de paridade: reload faz POST sem location | U | N |
| `packages/cli-rs/parity/scenarios/C.10/agent-declared-json.cli.ts` | 19 | `})` | Cenário de paridade: run --agent inexistente em JSON | U | N |
| `packages/cli-rs/parity/scenarios/C.10/agent-declared.cli.ts` | 18 | `})` | Cenário de paridade: run --agent inexistente em texto | U | N |
| `packages/cli-rs/parity/scenarios/C.10/background-json.cli.ts` | 14 | `})` | Cenário de paridade: job em background com formato JSON | U | N |
| `packages/cli-rs/parity/scenarios/C.10/background-subagent.cli.ts` | 38 | `})` | Cenário de paridade: subagente sempre em background acorda pai | U | N |
| `packages/cli-rs/parity/scenarios/C.10/background.cli.ts` | 44 | `})` | Cenário de paridade: job em background segura o run | U | N |
| `packages/cli-rs/parity/scenarios/C.10/bad-model.cli.ts` | 5 | `export default defineCli({ args: ["run",` | Cenário CLI com modelo inválido | U | N |
| `packages/cli-rs/parity/scenarios/C.10/continue.cli.ts` | 26 | `})` | Cenário de paridade: run -c retoma sessão e troca agente/modelo | U | N |
| `packages/cli-rs/parity/scenarios/C.10/dashdash.cli.ts` | 8 | `})` | Cenário de paridade: palavras após -- são mensagem | U | N |
| `packages/cli-rs/parity/scenarios/C.10/file-directory.cli.ts` | 9 | `})` | Cenário de paridade: diretório não pode ser anexado | U | N |
| `packages/cli-rs/parity/scenarios/C.10/file-large.cli.ts` | 9 | `})` | Cenário de paridade: arquivo acima de 10 MiB rejeitado | U | N |
| `packages/cli-rs/parity/scenarios/C.10/file-missing.cli.ts` | 9 | `})` | Cenário de paridade: arquivo ausente falha antes de criar | U | N |
| `packages/cli-rs/parity/scenarios/C.10/files.cli.ts` | 16 | `})` | Cenário de paridade: -f anexa texto inline e binários como data URL | U | N |
| `packages/cli-rs/parity/scenarios/C.10/fixture.ts` | 171 | `export const nowMask = { pattern: /"time` | Fixture de servidor falso para cenários de run | U | N |
| `packages/cli-rs/parity/scenarios/C.10/fork-alone.cli.ts` | 5 | `export default defineCli({ args: ["run",` | Cenário de paridade: --fork exige -c ou -s | U | N |
| `packages/cli-rs/parity/scenarios/C.10/fork.cli.ts` | 25 | `})` | Cenário de paridade: -s --fork cria fork e arquiva | U | N |
| `packages/cli-rs/parity/scenarios/C.10/form.cli.ts` | 21 | `})` | Cenário de paridade: form não-permissão é cancelado | U | N |
| `packages/cli-rs/parity/scenarios/C.10/interrupted.cli.ts` | 13 | `})` | Cenário de paridade: interrupção não pedida é erro | U | N |
| `packages/cli-rs/parity/scenarios/C.10/json.cli.ts` | 18 | `})` | Cenário de paridade: run --format json --thinking | U | N |
| `packages/cli-rs/parity/scenarios/C.10/no-message.cli.ts` | 5 | `export default defineCli({ args: ["run",` | Cenário de paridade: só espaço/BOM é erro sem criar | U | N |
| `packages/cli-rs/parity/scenarios/C.10/not-promoted.cli.ts` | 8 | `})` | Cenário de paridade: prompt não promovido é erro | U | N |
| `packages/cli-rs/parity/scenarios/C.10/permission-auto.cli.ts` | 12 | `})` | Cenário de paridade: --auto aprova permissão uma vez | U | N |
| `packages/cli-rs/parity/scenarios/C.10/permission-pending.cli.ts` | 18 | `})` | Cenário de paridade: --yolo aprova permissões pendentes | U | N |
| `packages/cli-rs/parity/scenarios/C.10/permission.cli.ts` | 13 | `})` | Cenário de paridade: permissão é rejeitada com feedback | U | N |
| `packages/cli-rs/parity/scenarios/C.10/pre-promotion-error.cli.ts` | 13 | `})` | Cenário de paridade: falha antes da promoção reporta erro | U | N |
| `packages/cli-rs/parity/scenarios/C.10/question.cli.ts` | 18 | `})` | Cenário de paridade: form de pergunta é cancelado e segue | U | N |
| `packages/cli-rs/parity/scenarios/C.10/reconcile-json.cli.ts` | 9 | `})` | Cenário de paridade: reconciliação via lista em JSON | U | N |
| `packages/cli-rs/parity/scenarios/C.10/reconcile.cli.ts` | 26 | `})` | Cenário de paridade: stream só com promoção, resto da lista | U | N |
| `packages/cli-rs/parity/scenarios/C.10/retry-json.cli.ts` | 9 | `})` | Cenário de paridade: evento retry em formato JSON | U | N |
| `packages/cli-rs/parity/scenarios/C.10/retry.cli.ts` | 19 | `})` | Cenário de paridade: retry agendado imprime aviso | U | N |
| `packages/cli-rs/parity/scenarios/C.10/server-down.cli.ts` | 10 | `})` | Cenário de paridade: servidor inalcançável dá erro JSON | U | N |
| `packages/cli-rs/parity/scenarios/C.10/session-new.cli.ts` | 12 | `})` | Cenário de paridade: -s desconhecido cria sessão com ID | U | N |
| `packages/cli-rs/parity/scenarios/C.10/sigint-background.cli.ts` | 25 | `})` | Cenário de paridade: SIGINT remove job de shell e sai 130 | U | N |
| `packages/cli-rs/parity/scenarios/C.10/sigint-video.cli.ts` | 26 | `})` | Cenário de paridade: SIGINT com job de vídeo sai 130 | U | N |
| `packages/cli-rs/parity/scenarios/C.10/sigint.cli.ts` | 25 | `})` | Cenário de paridade: SIGINT interrompe sessão e sai 130 | U | N |
| `packages/cli-rs/parity/scenarios/C.10/sigterm.cli.ts` | 10 | `})` | Cenário de paridade: SIGTERM interrompe e sai 143 | U | N |
| `packages/cli-rs/parity/scenarios/C.10/stdin-only.cli.ts` | 9 | `})` | Cenário de paridade: sem palavras, stdin é a mensagem | U | N |
| `packages/cli-rs/parity/scenarios/C.10/stdin.cli.ts` | 9 | `})` | Cenário de paridade: stdin entra após as palavras | U | N |
| `packages/cli-rs/parity/scenarios/C.10/step-failed-json.cli.ts` | 14 | `})` | Cenário de paridade: step falho em formato JSON | U | N |
| `packages/cli-rs/parity/scenarios/C.10/step-failed.cli.ts` | 24 | `})` | Cenário de paridade: step falho imprime erro e sai 1 | U | N |
| `packages/cli-rs/parity/scenarios/C.10/text.cli.ts` | 34 | `})` | Cenário de paridade: run com texto e tool read | U | N |
| `packages/cli-rs/parity/scenarios/C.10/thinking-text.cli.ts` | 13 | `})` | Cenário de paridade: --thinking imprime linha Thinking: | U | N |
| `packages/cli-rs/parity/scenarios/C.10/tool-failed.cli.ts` | 35 | `})` | Cenário de paridade: tool bash falha com saída | U | N |
| `packages/cli-rs/parity/scenarios/C.10/worktree-continue.cli.ts` | 5 | `export default defineCli({ args: ["run",` | Cenário de paridade: -w não combina com -c | U | N |
| `packages/cli-rs/parity/scenarios/C.10/worktree.cli.ts` | 22 | `})` | Cenário de paridade: -w cria worktree e sessão arquivada | U | N |
| `packages/cli-rs/parity/scenarios/C.12/login.pty.ts` | 38 | `})` | Cenário PTY: acp --login abre picker de integração | U | N |
| `packages/cli-rs/parity/scenarios/C.13/auto.app.ts` | 15 | `})` | Cenário app: --auto mostra auto na linha de metadados | U | N |
| `packages/cli-rs/parity/scenarios/C.13/catalog.ts` | 46 | `}` | Catálogo falso de agente/provider/modelo para prompts | U | N |
| `packages/cli-rs/parity/scenarios/C.13/command-defect.app.ts` | 34 | `})` | Cenário app: comando com erro 500 de handler | U | N |
| `packages/cli-rs/parity/scenarios/C.13/old-service.ts` | 30 | `setTimeout(() => process.exit(0), 60_00` | Serviço falso antigo para teste de restart | U | N |
| `packages/cli-rs/parity/scenarios/C.13/prompt-continue.app.ts` | 21 | `})` | Cenário app: --continue --prompt vai à sessão continuada | U | N |
| `packages/cli-rs/parity/scenarios/C.13/prompt-new.app.ts` | 17 | `})` | Cenário app: --prompt --session cria sessão com ID dado | U | N |
| `packages/cli-rs/parity/scenarios/C.13/prompt-session.app.ts` | 16 | `})` | Cenário app: --session --prompt envia texto na sessão | U | N |
| `packages/cli-rs/parity/scenarios/C.13/service-restart.cli.ts` | 28 | `})` | Cenário de paridade: restart por versão divergente do serviço | U | N |
| `packages/cli-rs/parity/scenarios/C.13/service-start.cli.ts` | 13 | `})` | Cenário de paridade: início de serviço em background | U | N |
| `packages/cli-rs/parity/scenarios/C.13/session-invalid-id.cli.ts` | 16 | `})` | Cenário de paridade: -s com ID inválido dá erro 400 | U | N |
| `packages/cli-rs/parity/scenarios/C.13/session-lookup-fails.cli.ts` | 8 | `})` | Cenário de paridade: lookup de sessão falho antes da TUI | U | N |
| `packages/cli-rs/parity/scenarios/C.15/api.pty.ts` | 26 | `})` | Cenário PTY: api --wizard com flags e posicional variádico | U | N |
| `packages/cli-rs/parity/scenarios/C.15/cancel.pty.ts` | 16 | `})` | Cenário PTY: Ctrl+C cancela wizard de import | U | N |
| `packages/cli-rs/parity/scenarios/C.15/decline.pty.ts` | 27 | `})` | Cenário PTY: mcp add --wizard com No na confirmação | U | N |
| `packages/cli-rs/parity/scenarios/C.15/enum.pty.ts` | 21 | `})` | Cenário PTY: session list --wizard com flags int e escolha | U | N |
| `packages/cli-rs/parity/scenarios/C.15/escape.pty.ts` | 15 | `})` | Cenário PTY: Escape cancela wizard da raiz | U | N |
| `packages/cli-rs/parity/scenarios/C.15/group.pty.ts` | 17 | `})` | Cenário PTY: debug --wizard escolhe subcomando | U | N |
| `packages/cli-rs/parity/scenarios/C.15/invalid.pty.ts` | 20 | `})` | Cenário PTY: valor de flag inválido falha o wizard | U | N |
| `packages/cli-rs/parity/scenarios/C.15/piped-empty.cli.ts` | 5 | `export default defineCli({ args: ["debug` | Cenário de paridade: stdin vazio cancela wizard | U | N |
| `packages/cli-rs/parity/scenarios/C.15/piped.cli.ts` | 6 | `export default defineCli({ args: ["debug` | Cenário de paridade: stdin em pipe perde resto do chunk | U | N |
| `packages/cli-rs/parity/scenarios/C.2/delete-missing.cli.ts` | 16 | `})` | Cenário de paridade: delete de sessão inexistente | U | N |
| `packages/cli-rs/parity/scenarios/C.2/delete.cli.ts` | 7 | `})` | Cenário de paridade: session delete faz um DELETE | U | N |
| `packages/cli-rs/parity/scenarios/C.2/export-cancel.pty.ts` | 17 | `})` | Cenário PTY: Escape cancela picker de export | U | N |
| `packages/cli-rs/parity/scenarios/C.2/export-empty.pty.ts` | 14 | `})` | Cenário PTY: picker de export sem sessões | U | N |
| `packages/cli-rs/parity/scenarios/C.2/export-no-tty.cli.ts` | 5 | `export default defineCli({ args: ["sessi` | Cenário CLI de export sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.2/export-picker.pty.ts` | 20 | `})` | Cenário PTY: picker de export filtra e exporta | U | N |
| `packages/cli-rs/parity/scenarios/C.2/export-redirect-term.pty.ts` | 31 | `})` | Cenário PTY: export redirecionado e SIGTERM no picker | U | N |
| `packages/cli-rs/parity/scenarios/C.2/export-unsanitized.cli.ts` | 5 | `export default defineCli({ args: ["sessi` | Cenário de paridade: export sem --sanitize | U | N |
| `packages/cli-rs/parity/scenarios/C.2/export.cli.ts` | 8 | `})` | Cenário de paridade: export --sanitize formata JSON | U | N |
| `packages/cli-rs/parity/scenarios/C.2/fixture.ts` | 45 | `export const importFile = path.join(impo` | Fixture compartilhada de sessões e rotas C.2 | U | N |
| `packages/cli-rs/parity/scenarios/C.2/import-declared.cli.ts` | 20 | `})` | Cenário de paridade: import com erro 400 declarado | U | N |
| `packages/cli-rs/parity/scenarios/C.2/import-exists.cli.ts` | 13 | `})` | Cenário de paridade: import com conflito 409 | U | N |
| `packages/cli-rs/parity/scenarios/C.2/import-failed.cli.ts` | 12 | `})` | Cenário de paridade: import com erro 500 | U | N |
| `packages/cli-rs/parity/scenarios/C.2/import-missing.cli.ts` | 10 | `})` | Cenário de paridade: import de arquivo inexistente | U | N |
| `packages/cli-rs/parity/scenarios/C.2/import.cli.ts` | 18 | `})` | Cenário de paridade: import substitui location no arquivo | U | N |
| `packages/cli-rs/parity/scenarios/C.2/list-empty-json.cli.ts` | 5 | `export default defineCli({ args: ["sessi` | Cenário de paridade: list vazio em JSON | U | N |
| `packages/cli-rs/parity/scenarios/C.2/list-empty.cli.ts` | 5 | `export default defineCli({ args: ["sessi` | Cenário de paridade: list vazio sem saída | U | N |
| `packages/cli-rs/parity/scenarios/C.2/list-error.cli.ts` | 10 | `})` | Cenário de paridade: list com erro 400 declarado | U | N |
| `packages/cli-rs/parity/scenarios/C.2/list-json.cli.ts` | 8 | `})` | Cenário de paridade: list -n 2 em JSON | U | N |
| `packages/cli-rs/parity/scenarios/C.2/list-pager-interrupt.pty.ts` | 29 | `})` | Cenário PTY: Ctrl+C no pager less sai 130 | U | N |
| `packages/cli-rs/parity/scenarios/C.2/list-pager.pty.ts` | 26 | `})` | Cenário PTY: session list pagina via less -R -S | U | N |
| `packages/cli-rs/parity/scenarios/C.2/list.cli.ts` | 6 | `export default defineCli({ args: ["sessi` | Cenário de paridade: session list em pipe sem pager | U | N |
| `packages/cli-rs/parity/scenarios/C.3/combined.cli.ts` | 7 | `})` | Cenário de paridade: stats --days com --all rejeitado | U | N |
| `packages/cli-rs/parity/scenarios/C.3/days.cli.ts` | 16 | `})` | Cenário de paridade: stats --days 7 com range mascarado | U | N |
| `packages/cli-rs/parity/scenarios/C.3/declared-error.cli.ts` | 11 | `})` | Cenário de paridade: stats com erro 400 declarado | U | N |
| `packages/cli-rs/parity/scenarios/C.3/dst.cli.ts` | 13 | `})` | Cenário de paridade: stats --year 2024 em fuso com DST | U | N |
| `packages/cli-rs/parity/scenarios/C.3/empty.cli.ts` | 28 | `})` | Cenário de paridade: stats --all sem atividade | U | N |
| `packages/cli-rs/parity/scenarios/C.3/fixture.ts` | 67 | `export const year2020 = stats(Date.UTC(2` | Fixture de rotas e dados de stats para C.3 | U | N |
| `packages/cli-rs/parity/scenarios/C.3/full-current-project.cli.ts` | 10 | `})` | Cenário de paridade: stats --full do projeto atual | U | N |
| `packages/cli-rs/parity/scenarios/C.3/json.cli.ts` | 9 | `})` | Cenário de paridade: stats --year --json | U | N |
| `packages/cli-rs/parity/scenarios/C.3/models-cost.cli.ts` | 10 | `})` | Cenário de paridade: stats --models --cost --limit | U | N |
| `packages/cli-rs/parity/scenarios/C.3/narrow-full.pty.ts` | 16 | `})` | Cenário PTY: stats --full em terminal estreito | U | N |
| `packages/cli-rs/parity/scenarios/C.3/narrow.pty.ts` | 16 | `})` | Cenário PTY: stats --year em 50 colunas | U | N |
| `packages/cli-rs/parity/scenarios/C.3/tools-unavailable.cli.ts` | 9 | `})` | Cenário de paridade: stats --tools sem detalhes | U | N |
| `packages/cli-rs/parity/scenarios/C.3/unexpected-status.cli.ts` | 9 | `})` | Cenário de paridade: stats com erro 500 não declarado | U | N |
| `packages/cli-rs/parity/scenarios/C.3/wide-full.pty.ts` | 15 | `})` | Cenário PTY: stats --full em 120 colunas | U | N |
| `packages/cli-rs/parity/scenarios/C.3/year.cli.ts` | 10 | `})` | Cenário de paridade: stats --year 2020 | U | N |
| `packages/cli-rs/parity/scenarios/C.4/bad-header.cli.ts` | 8 | `})` | Cenário de paridade: header -H sem nome falha | U | N |
| `packages/cli-rs/parity/scenarios/C.4/delete.cli.ts` | 8 | `})` | Cenário de paridade: api session.remove com --param | U | N |
| `packages/cli-rs/parity/scenarios/C.4/fixture.ts` | 15 | `}` | Fixture OpenAPI mínima para cenários api | U | N |
| `packages/cli-rs/parity/scenarios/C.4/http-error.cli.ts` | 7 | `})` | Cenário de paridade: api get com erro HTTP 404 | U | N |
| `packages/cli-rs/parity/scenarios/C.4/missing-param.cli.ts` | 10 | `})` | Cenário de paridade: api sem parâmetro obrigatório | U | N |
| `packages/cli-rs/parity/scenarios/C.4/not-found.cli.ts` | 10 | `})` | Cenário de paridade: api com operação inexistente | U | N |
| `packages/cli-rs/parity/scenarios/C.4/openapi-error.cli.ts` | 9 | `})` | Cenário de paridade: openapi.json com erro 500 | U | N |
| `packages/cli-rs/parity/scenarios/C.4/operation.cli.ts` | 21 | `})` | Cenário de paridade: api operation com params codificados | U | N |
| `packages/cli-rs/parity/scenarios/C.4/raw-post.cli.ts` | 8 | `})` | Cenário de paridade: api POST cru com body e header | U | N |
| `packages/cli-rs/parity/scenarios/C.4/raw-text-body.cli.ts` | 8 | `})` | Cenário de paridade: api PUT com content-type texto | U | N |
| `packages/cli-rs/parity/scenarios/C.4/two-words.cli.ts` | 8 | `})` | Cenário de paridade: api com dois argumentos inválidos | U | N |
| `packages/cli-rs/parity/scenarios/C.5/export-target.cli.ts` | 9 | `})` | Cenário de paridade: auth export de uma integração | U | N |
| `packages/cli-rs/parity/scenarios/C.5/export-unknown.cli.ts` | 9 | `})` | Cenário de paridade: auth export de integração desconhecida | U | N |
| `packages/cli-rs/parity/scenarios/C.5/export.cli.ts` | 9 | `})` | Cenário de paridade: auth export de todas as credenciais | U | N |
| `packages/cli-rs/parity/scenarios/C.5/fixture.ts` | 190 | `export const exportFile = path.join(impo` | Fixture de integrações, credenciais e rotas auth | U | N |
| `packages/cli-rs/parity/scenarios/C.5/import-conflict.cli.ts` | 19 | `})` | Cenário de paridade: auth import com conflito 409 | U | N |
| `packages/cli-rs/parity/scenarios/C.5/import-invalid.cli.ts` | 11 | `})` | Cenário de paridade: auth import com JSON inválido | U | N |
| `packages/cli-rs/parity/scenarios/C.5/import-missing.cli.ts` | 9 | `})` | Cenário de paridade: auth import de arquivo ausente | U | N |
| `packages/cli-rs/parity/scenarios/C.5/import-stdin.cli.ts` | 11 | `})` | Cenário de paridade: auth import lê stdin | U | N |
| `packages/cli-rs/parity/scenarios/C.5/import.cli.ts` | 14 | `})` | Cenário de paridade: auth import mescla credenciais | U | N |
| `packages/cli-rs/parity/scenarios/C.5/keys.ts` | 18 | `}` | Teclas e helper de passos para cenários PTY C.5/C.6 | U | N |
| `packages/cli-rs/parity/scenarios/C.5/list-empty.cli.ts` | 9 | `})` | Cenário de paridade: auth list sem conexões | U | N |
| `packages/cli-rs/parity/scenarios/C.5/list-error.cli.ts` | 17 | `})` | Cenário de paridade: auth list com erro 503 | U | N |
| `packages/cli-rs/parity/scenarios/C.5/list-json.cli.ts` | 9 | `})` | Cenário de paridade: auth list --format json | U | N |
| `packages/cli-rs/parity/scenarios/C.5/list.cli.ts` | 9 | `})` | Cenário de paridade: auth list com linhas por conexão | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-answer-format.cli.ts` | 9 | `})` | Cenário de paridade: login --answer sem chave | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-answer-future-type-text.cli.ts` | 10 | `})` | Cenário de paridade: --answer de tipo futuro inválido | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-answer-future-type.cli.ts` | 11 | `})` | Cenário de paridade: --answer de tipo de campo desconhecido | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-answer-inactive.cli.ts` | 9 | `})` | Cenário de paridade: login para no primeiro campo sem resposta | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-answer-invalid.cli.ts` | 23 | `})` | Cenário de paridade: --answer fora das opções | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-answer-json.cli.ts` | 9 | `})` | Cenário de paridade: login não parseia resposta posterior | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-answer-unknown.cli.ts` | 9 | `})` | Cenário de paridade: --answer de campo inexistente | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-code.pty.ts` | 14 | `})` | Cenário PTY: OAuth com código colado | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-command.cli.ts` | 9 | `})` | Cenário de paridade: login com método command | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-external-missing.cli.ts` | 9 | `})` | Cenário de paridade: login com campo sem resposta sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-external.cli.ts` | 27 | `})` | Cenário de paridade: login com todos os --answer | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-future-type-hidden-text.cli.ts` | 10 | `})` | Cenário de paridade: campo oculto de tipo futuro inválido | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-future-type-hidden.cli.ts` | 9 | `})` | Cenário de paridade: campo oculto de tipo futuro envia default | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-future-type-no-tty.cli.ts` | 10 | `})` | Cenário de paridade: tipo futuro pede terminal | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-future-type-required.pty.ts` | 15 | `})` | Cenário PTY: campo futuro obrigatório recusa vazio | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-future-type.pty.ts` | 15 | `})` | Cenário PTY: tipo de campo desconhecido vira prompt texto | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-interrupt.pty.ts` | 20 | `})` | Cenário PTY: Ctrl+C cancela tentativa OAuth pendente | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-key-no-tty.cli.ts` | 9 | `})` | Cenário de paridade: login com API key sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-key.pty.ts` | 21 | `})` | Cenário PTY: login com API key mascarada | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-method-missing.cli.ts` | 9 | `})` | Cenário de paridade: --method desconhecido lista métodos | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-method-no-tty.cli.ts` | 9 | `})` | Cenário de paridade: vários métodos sem TTY exigem --method | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-method.pty.ts` | 19 | `})` | Cenário PTY: select de método de login | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-no-methods.cli.ts` | 16 | `})` | Cenário de paridade: integração só com env vars | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-no-tty.cli.ts` | 9 | `})` | Cenário de paridade: auth login sem alvo sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-oauth-code.cli.ts` | 9 | `})` | Cenário de paridade: OAuth com código sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-oauth.cli.ts` | 9 | `})` | Cenário de paridade: OAuth automático sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-paste.pty.ts` | 42 | `})` | Cenário PTY: OAuth aceita URL de redirect colada | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-picker-go.pty.ts` | 23 | `})` | Cenário PTY: picker com OpenCode Go conectado | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-picker-narrow.pty.ts` | 23 | `})` | Cenário PTY: picker estreito com busca vazia | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-picker.pty.ts` | 32 | `})` | Cenário PTY: picker de integração e formulário Acme | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-shortcut-help.cli.ts` | 4 | `export default defineCli({ args: ["login` | Cenário de paridade: help do atalho login | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-shortcut.cli.ts` | 9 | `})` | Cenário de paridade: atalho login roda auth login | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-wellknown-failed.cli.ts` | 19 | `})` | Cenário de paridade: login por URL com descoberta falha | U | N |
| `packages/cli-rs/parity/scenarios/C.5/login-wellknown.cli.ts` | 23 | `})` | Cenário de paridade: login por URL descobre provedor | U | N |
| `packages/cli-rs/parity/scenarios/C.5/logout-env.cli.ts` | 9 | `})` | Cenário de paridade: logout de conexão por env | U | N |
| `packages/cli-rs/parity/scenarios/C.5/logout-failed.cli.ts` | 19 | `})` | Cenário de paridade: logout com DELETE recusado | U | N |
| `packages/cli-rs/parity/scenarios/C.5/logout-no-credential-tty.cli.ts` | 9 | `})` | Cenário de paridade: logout sem credencial sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.5/logout-no-tty.cli.ts` | 9 | `})` | Cenário de paridade: logout sem alvo sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.5/logout-picker.pty.ts` | 19 | `})` | Cenário PTY: pickers de logout de integração e conta | U | N |
| `packages/cli-rs/parity/scenarios/C.5/logout-unknown.cli.ts` | 9 | `})` | Cenário de paridade: logout de integração desconhecida | U | N |
| `packages/cli-rs/parity/scenarios/C.5/logout.cli.ts` | 9 | `})` | Cenário de paridade: logout por nome e rótulo | U | N |
| `packages/cli-rs/parity/scenarios/C.5/switch-missing.cli.ts` | 9 | `})` | Cenário de paridade: switch para credencial desconhecida | U | N |
| `packages/cli-rs/parity/scenarios/C.5/switch-none.cli.ts` | 9 | `})` | Cenário de paridade: switch sem credenciais | U | N |
| `packages/cli-rs/parity/scenarios/C.5/switch-picker.pty.ts` | 19 | `})` | Cenário PTY: pickers de switch de integração e conta | U | N |
| `packages/cli-rs/parity/scenarios/C.5/switch.cli.ts` | 9 | `})` | Cenário de paridade: switch por nome e ID | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-bad-url.cli.ts` | 9 | `})` | Cenário de paridade: mcp add com URL inválida | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-both.cli.ts` | 9 | `})` | Cenário de paridade: mcp add com URL e comando | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-env-remote.cli.ts` | 8 | `})` | Cenário de paridade: --env rejeitado em servidor remoto | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-global-clean.cli.ts` | 8 | `})` | Cenário de paridade: mcp add --global cria config | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-global.cli.ts` | 8 | `})` | Cenário de paridade: mcp add --global grava config global | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-header-local.cli.ts` | 8 | `})` | Cenário de paridade: --header rejeitado em servidor local | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-local.cli.ts` | 21 | `})` | Cenário de paridade: mcp add local com --env e comando | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-neither.cli.ts` | 9 | `})` | Cenário de paridade: mcp add sem URL nem comando | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-remote.cli.ts` | 19 | `})` | Cenário de paridade: mcp add remoto edita jsonc comentado | U | N |
| `packages/cli-rs/parity/scenarios/C.6/add-replace.cli.ts` | 9 | `})` | Cenário de paridade: mcp add substitui servidor existente | U | N |
| `packages/cli-rs/parity/scenarios/C.6/auth-decline.pty.ts` | 15 | `})` | Cenário PTY: mcp auth recusa re-autenticação | U | N |
| `packages/cli-rs/parity/scenarios/C.6/auth-no-tty.cli.ts` | 9 | `})` | Cenário de paridade: mcp auth sem nome sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.6/auth-none.pty.ts` | 15 | `})` | Cenário PTY: mcp auth sem servidores OAuth | U | N |
| `packages/cli-rs/parity/scenarios/C.6/auth-not-oauth.cli.ts` | 9 | `})` | Cenário de paridade: mcp auth de servidor sem OAuth | U | N |
| `packages/cli-rs/parity/scenarios/C.6/auth-picker.pty.ts` | 15 | `})` | Cenário PTY: picker de servidor MCP para auth | U | N |
| `packages/cli-rs/parity/scenarios/C.6/auth-reauth.cli.ts` | 10 | `})` | Cenário de paridade: mcp auth re-autentica sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.6/auth-unknown.cli.ts` | 9 | `})` | Cenário de paridade: mcp auth de servidor desconhecido | U | N |
| `packages/cli-rs/parity/scenarios/C.6/auth.cli.ts` | 10 | `})` | Cenário de paridade: mcp auth OAuth sem navegador | U | N |
| `packages/cli-rs/parity/scenarios/C.6/fixture.ts` | 30 | `'` | Rotas e config de MCP compartilhadas (C.6) | U | N |
| `packages/cli-rs/parity/scenarios/C.6/list-empty.cli.ts` | 8 | `})` | defineCli mcp list sem servidores | U | N |
| `packages/cli-rs/parity/scenarios/C.6/list.cli.ts` | 8 | `})` | defineCli mcp list com servidores | U | N |
| `packages/cli-rs/parity/scenarios/C.6/logout-no-credentials.cli.ts` | 9 | `})` | defineCli mcp logout sem credenciais | U | N |
| `packages/cli-rs/parity/scenarios/C.6/logout-none.cli.ts` | 8 | `})` | defineCli mcp logout servidor sem integração | U | N |
| `packages/cli-rs/parity/scenarios/C.6/logout-unknown.cli.ts` | 10 | `})` | defineCli mcp logout servidor desconhecido | U | N |
| `packages/cli-rs/parity/scenarios/C.6/logout.cli.ts` | 15 | `})` | defineCli mcp logout remove credenciais | U | N |
| `packages/cli-rs/parity/scenarios/C.8/fixture.ts` | 83 | `}` | fixture service/pair compartilhado C.8-C.9 | U | N |
| `packages/cli-rs/parity/scenarios/C.8/get-all.cli.ts` | 20 | `})` | defineCli service get sem chave | U | N |
| `packages/cli-rs/parity/scenarios/C.8/get-keys.cli.ts` | 23 | `})` | defineCli service get por chave e erros | U | N |
| `packages/cli-rs/parity/scenarios/C.8/get-password-new.cli.ts` | 14 | `})` | defineCli service get password novo | U | N |
| `packages/cli-rs/parity/scenarios/C.8/set-invalid.cli.ts` | 25 | `})` | defineCli service set/unset erros de validação | U | N |
| `packages/cli-rs/parity/scenarios/C.8/set-unset.cli.ts` | 27 | `})` | defineCli service set/unset edições no arquivo | U | N |
| `packages/cli-rs/parity/scenarios/C.8/start-running.cli.ts` | 11 | `})` | defineCli service start com serviço registrado | U | N |
| `packages/cli-rs/parity/scenarios/C.8/status-running.cli.ts` | 11 | `})` | defineCli service status serviço ativo | U | N |
| `packages/cli-rs/parity/scenarios/C.8/status-stopped.cli.ts` | 9 | `})` | defineCli service status/stop sem serviço | U | N |
| `packages/cli-rs/parity/scenarios/C.9/consent-cancel.pty.ts` | 25 | `})` | PTY pair --remote consentimento Escape | U | N |
| `packages/cli-rs/parity/scenarios/C.9/consent-decline.pty.ts` | 26 | `})` | PTY pair --remote consentimento recusa | U | N |
| `packages/cli-rs/parity/scenarios/C.9/machine-disabled.cli.ts` | 13 | `})` | defineCli machine com serviço desabilitado | U | N |
| `packages/cli-rs/parity/scenarios/C.9/machine-empty.cli.ts` | 26 | `})` | defineCli machine list/remove vazios | U | N |
| `packages/cli-rs/parity/scenarios/C.9/machine-invalid.cli.ts` | 29 | `})` | defineCli machine add nomes inválidos | U | N |
| `packages/cli-rs/parity/scenarios/C.9/machine-refused.cli.ts` | 30 | `})` | defineCli machine recusas 403/409 | U | N |
| `packages/cli-rs/parity/scenarios/C.9/machine-server.cli.ts` | 42 | `})` | defineCli machine com --server explícito | U | N |
| `packages/cli-rs/parity/scenarios/C.9/machine.cli.ts` | 56 | `})` | defineCli machine add/list/remove completo | U | N |
| `packages/cli-rs/parity/scenarios/C.9/pair-errors.cli.ts` | 14 | `})` | defineCli pair erros de uso | U | N |
| `packages/cli-rs/parity/scenarios/C.9/pair-loopback.cli.ts` | 17 | `})` | defineCli pair loopback sem QR | U | N |
| `packages/cli-rs/parity/scenarios/C.9/pair-remote-no-tty.cli.ts` | 10 | `})` | defineCli pair --remote sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.9/pair-remote.cli.ts` | 19 | `})` | defineCli pair --remote túnel | U | N |
| `packages/cli-rs/parity/scenarios/C.9/pair-url.cli.ts` | 11 | `})` | defineCli pair --url externo | U | N |
| `packages/cli-rs/parity/scenarios/C.9/pair.cli.ts` | 12 | `})` | defineCli pair contra serviço registrado | U | N |
| `packages/cli-rs/parity/scenarios/C.p/autocomplete-empty.pty.ts` | 16 | `})` | PTY autocomplete sem correspondência | U | N |
| `packages/cli-rs/parity/scenarios/C.p/autocomplete-piped.cli.ts` | 4 | `export default defineCli({ args: [], com` | Cenário CLI de autocomplete piped | U | N |
| `packages/cli-rs/parity/scenarios/C.p/autocomplete.pty.ts` | 19 | `})` | PTY autocomplete filtragem/navegação | U | N |
| `packages/cli-rs/parity/scenarios/C.p/confirm-escape.pty.ts` | 12 | `})` | PTY confirm Escape cancela | U | N |
| `packages/cli-rs/parity/scenarios/C.p/confirm.pty.ts` | 18 | `})` | PTY confirm setas/Enter/Y | U | N |
| `packages/cli-rs/parity/scenarios/C.p/demo.ts` | 19 | `}` | Helpers de prompt C.p (comando e teclas) | U | N |
| `packages/cli-rs/parity/scenarios/C.p/messages.cli.ts` | 5 | `export default defineCli({ args: [], com` | Cenário CLI de mensagens sem TTY | U | N |
| `packages/cli-rs/parity/scenarios/C.p/messages.pty.ts` | 12 | `})` | PTY messages log levels/outro | U | N |
| `packages/cli-rs/parity/scenarios/C.p/multiselect.pty.ts` | 24 | `})` | PTY multiselect toggles/validação | U | N |
| `packages/cli-rs/parity/scenarios/C.p/password-piped.cli.ts` | 4 | `export default defineCli({ args: [], com` | Cenário CLI de senha via pipe | U | N |
| `packages/cli-rs/parity/scenarios/C.p/password.pty.ts` | 18 | `})` | PTY password mascarado/cursor | U | N |
| `packages/cli-rs/parity/scenarios/C.p/select-long.pty.ts` | 17 | `})` | PTY select lista longa janela | U | N |
| `packages/cli-rs/parity/scenarios/C.p/select-narrow.pty.ts` | 17 | `})` | PTY select terminal estreito | U | N |
| `packages/cli-rs/parity/scenarios/C.p/select-piped.cli.ts` | 4 | `export default defineCli({ args: [], com` | Cenário CLI de seleção via pipe | U | N |
| `packages/cli-rs/parity/scenarios/C.p/select-short.pty.ts` | 16 | `})` | PTY select terminal baixo | U | N |
| `packages/cli-rs/parity/scenarios/C.p/select.pty.ts` | 18 | `})` | PTY select setas/j/k/wrap | U | N |
| `packages/cli-rs/parity/scenarios/C.p/spinner-cancel.pty.ts` | 15 | `})` | PTY spinner Ctrl+C cancela | U | N |
| `packages/cli-rs/parity/scenarios/C.p/spinner.pty.ts` | 12 | `})` | PTY spinner sucesso/cancel | U | N |
| `packages/cli-rs/parity/scenarios/C.p/text-cancel.pty.ts` | 16 | `})` | PTY text Ctrl+C cancela | U | N |
| `packages/cli-rs/parity/scenarios/C.p/text-piped.cli.ts` | 6 | `export default defineCli({ args: [], com` | Cenário CLI de texto via pipe | U | N |
| `packages/cli-rs/parity/scenarios/C.p/text-validate.pty.ts` | 20 | `})` | PTY text validação/default | U | N |
| `packages/cli-rs/parity/scenarios/C.p/text.pty.ts` | 19 | `})` | PTY text edição de linha | U | N |
| `packages/cli-rs/parity/scenarios/D.1/plugin-list.cli.ts` | 28 | `})` | defineCli plugin list --builtin | X,U | N |
| `packages/cli-rs/parity/scenarios/D.1/plugin-remove-missing.cli.ts` | 5 | `export default defineCli({ args: ["plugi` | Cenário de plugin remove sem config | U | N |
| `packages/cli-rs/parity/scenarios/D.1/serve-conflict.cli.ts` | 5 | `export default defineCli({ args: ["serve` | Cenário de conflito serve e stdio | U | N |
| `packages/cli-rs/parity/scenarios/D.1/ts.ts` | 11 | `}` | Ambiente dos cenários D.1 (TS e preloads) | U | N |
| `packages/cli-rs/parity/scenarios/D.1/uninstall-dry-run.cli.ts` | 5 | `export default defineCli({ args: ["unins` | Cenário de uninstall em dry-run | U | N |
| `packages/cli-rs/parity/scenarios/D.1/upgrade-bad-method.cli.ts` | 6 | `export default defineCli({ args: ["upgra` | Cenário de upgrade com método inválido | U | N |
| `packages/cli-rs/parity/scenarios/D131/designs.pty.ts` | 38 | `})` | PTY designs novos palette/debug | U | N |
| `packages/cli-rs/parity/scenarios/D131/early-typing.pty.ts` | 27 | `})` | PTY digitação antes de modelo carregar | U | N |
| `packages/cli-rs/parity/scenarios/D131/palette.pty.ts` | 38 | `})` | PTY command palette ordem/teclas | U | N |
| `packages/cli-rs/parity/scenarios/D131/plugins.pty.ts` | 6 | `export default definePty(plugins({ exper` | Cenário PTY de /plugins com new designs | U | N |
| `packages/cli-rs/parity/scenarios/D131/plugins.ts` | 42 | `}` | Fixture de plugins com lista longa | U | N |
| `packages/cli-rs/parity/scenarios/D131/session.ts` | 65 | `})` | fixture sessão D131 títulos | U | N |
| `packages/cli-rs/parity/scenarios/D131/title-long.pty.ts` | 19 | `})` | PTY título longo trunca 37 | U | N |
| `packages/cli-rs/parity/scenarios/D131/title-renamed.pty.ts` | 24 | `})` | PTY session.renamed título | U | N |
| `packages/cli-rs/parity/scenarios/D131/title-untitled.pty.ts` | 33 | `})` | PTY sessão sem título | U | N |
| `packages/cli-rs/parity/scenarios/E.1/cold.app.ts` | 16 | `})` | app catálogo vazio plugins frios | U | N |
| `packages/cli-rs/parity/scenarios/E.1/continue.app.ts` | 25 | `})` | app --continue sessão recente | L,U | N |
| `packages/cli-rs/parity/scenarios/E.1/epilogue.pty.ts` | 35 | `})` | PTY epílogo de saída com título | U | N |
| `packages/cli-rs/parity/scenarios/E.1/events.app.ts` | 62 | `})` | app eventos toast/select/delete | X,U | N |
| `packages/cli-rs/parity/scenarios/E.1/home-narrow.app.ts` | 22 | `})` | app home estreita 40 colunas | U | N |
| `packages/cli-rs/parity/scenarios/E.1/home.app.ts` | 12 | `})` | app home ampla | U | N |
| `packages/cli-rs/parity/scenarios/E.1/mcp-toast.app.ts` | 15 | `})` | app toast MCP server falhou | X,U | N |
| `packages/cli-rs/parity/scenarios/E.1/model-invalid.app.ts` | 10 | `})` | app --model formato inválido | M,U | N |
| `packages/cli-rs/parity/scenarios/E.1/route-missing.app.ts` | 15 | `})` | app rota de plugin inexistente | X,U | N |
| `packages/cli-rs/parity/scenarios/E.1/startup.app.ts` | 25 | `})` | app --session --fork | L,U | N |
| `packages/cli-rs/parity/scenarios/E.10a/export-location.app.ts` | 34 | `})` | app diálogo exportar sessão | U | N |
| `packages/cli-rs/parity/scenarios/E.10b/queue.sim.ts` | 68 | `})` | sim fila/steer de prompts | L,U | S |
| `packages/cli-rs/parity/scenarios/E.11a/session-list-current.app.ts` | 34 | `})` | app lista de sessões | U | N |
| `packages/cli-rs/parity/scenarios/E.11a/session-list.sim.ts` | 26 | `})` | sim lista/apagar sessões | U | N |
| `packages/cli-rs/parity/scenarios/E.11b/worktree-delete.app.ts` | 48 | `})` | app deletar worktree com mudanças | S,U | N |
| `packages/cli-rs/parity/scenarios/E.11b/worktrees.app.ts` | 34 | `})` | app diálogo worktrees | S,U | N |
| `packages/cli-rs/parity/scenarios/E.12/compact-spinner.pty.ts` | 93 | `})` | PTY spinner tab compacta | U | N |
| `packages/cli-rs/parity/scenarios/E.12/rail-resize.app.ts` | 38 | `})` | app redimensionar rail de tabs | U | N |
| `packages/cli-rs/parity/scenarios/E.12/tab-marquee.pty.ts` | 55 | `})` | PTY marquee de título em tab | U | N |
| `packages/cli-rs/parity/scenarios/E.12/tab-strip.app.ts` | 46 | `})` | app strip de tabs horizontal | U | N |
| `packages/cli-rs/parity/scenarios/E.13a/terminal.app.ts` | 65 | `})` | app terminal PTY persistente | U | N |
| `packages/cli-rs/parity/scenarios/E.13b/child-permission.app.ts` | 36 | `})` | app permissão de sessão filha | X,S | S |
| `packages/cli-rs/parity/scenarios/E.13b/composer.app.ts` | 88 | `})` | app composer subagentes/shell | X,U | N |
| `packages/cli-rs/parity/scenarios/E.13b/scripts.app.ts` | 80 | `})` | app jobs Code Mode em background | X,L | S |
| `packages/cli-rs/parity/scenarios/E.13b/shell-cut.app.ts` | 50 | `})` | app saída shell trunca 64KiB | T,U | N |
| `packages/cli-rs/parity/scenarios/E.13b/shell-pages.app.ts` | 63 | `})` | app paginação saída shell UTF-8 | T,U | N |
| `packages/cli-rs/parity/scenarios/E.13b/tab-click.app.ts` | 41 | `})` | app cliques composer tabs | U | N |
| `packages/cli-rs/parity/scenarios/E.14/btw.app.ts` | 39 | `})` | app /btw pergunta lateral | P,L | S |
| `packages/cli-rs/parity/scenarios/E.14/goal-scroll.app.ts` | 41 | `})` | app dialog goal scroll | U | N |
| `packages/cli-rs/parity/scenarios/E.14/goal.sim.ts` | 32 | `})` | sim goal plugin pause | L,X | N |
| `packages/cli-rs/parity/scenarios/E.14/home-footer.app.ts` | 20 | `})` | app footer contagem MCP | X,U | N |
| `packages/cli-rs/parity/scenarios/E.14/overlay.app.ts` | 23 | `})` | app sidebar overlay estreita | U | N |
| `packages/cli-rs/parity/scenarios/E.14/sidebar.app.ts` | 65 | `})` | app sidebar sessão contexto/custo | C,U | N |
| `packages/cli-rs/parity/scenarios/E.14/stats.app.ts` | 50 | `})` | Cenário de /stats com rota gravada | U | N |
| `packages/cli-rs/parity/scenarios/E.14/stats.sim.ts` | 26 | `})` | sim /stats servidor simulado | C,U | N |
| `packages/cli-rs/parity/scenarios/E.15a/committed.app.ts` | 19 | `})` | app diff committed sem base | S,U | N |
| `packages/cli-rs/parity/scenarios/E.15a/ctrl-c.pty.ts` | 48 | `})` | PTY Ctrl+C no diff viewer | U | N |
| `packages/cli-rs/parity/scenarios/E.15a/failed.app.ts` | 28 | `})` | app diff falhou/estreito | S,U | N |
| `packages/cli-rs/parity/scenarios/E.15a/image.app.ts` | 46 | `})` | app imagem no diff viewer | P,U | N |
| `packages/cli-rs/parity/scenarios/E.15a/repo.ts` | 80 | `}` | Repositório temporário para diff de paridade | U | N |
| `packages/cli-rs/parity/scenarios/E.15a/route.app.ts` | 81 | `})` | app diff viewer rota cheia | S,U | N |
| `packages/cli-rs/parity/scenarios/E.15a/route.pty.ts` | 53 | `})` | PTY diff viewer terminal real | S,U | N |
| `packages/cli-rs/parity/scenarios/E.15a/viewer.app.ts` | 67 | `})` | app diff viewer docked | S,U | N |
| `packages/cli-rs/parity/scenarios/E.15b/base.app.ts` | 51 | `})` | app diálogo branch base do diff | S,U | N |
| `packages/cli-rs/parity/scenarios/E.15b/menu.app.ts` | 62 | `})` | app atalhos e menu de arquivo diff | S,U | N |
| `packages/cli-rs/parity/scenarios/E.15b/turn.app.ts` | 68 | `})` | app diff do último turno | S,U | N |
| `packages/cli-rs/parity/scenarios/E.16/speed-prompt.app.ts` | 43 | `})` | Cenário de velocidades de modelo no /speed | M | S |
| `packages/cli-rs/parity/scenarios/E.18a/channel-local.pty.ts` | 11 | `})` | PTY canal local DevTools | U | N |
| `packages/cli-rs/parity/scenarios/E.18a/channel.pty.ts` | 33 | `})` | PTY DevTools só canal local | U | N |
| `packages/cli-rs/parity/scenarios/E.19a/attention.pty.ts` | 90 | `})` | PTY atenção/notify/OSC status | U,S | N |
| `packages/cli-rs/parity/scenarios/E.19a/failed-toast-other.app.ts` | 23 | `})` | app toast falha outra sessão | U | N |
| `packages/cli-rs/parity/scenarios/E.19a/failed-toast.app.ts` | 27 | `})` | app toast sessão falhou | U | N |
| `packages/cli-rs/parity/scenarios/E.2/interrupt-undo.app.ts` | 58 | `})` | app interrupt desfaz prompt | L,S | S |
| `packages/cli-rs/parity/scenarios/E.2/prompt-typing.app.ts` | 33 | `})` | app prompt sessão digitação | P,U | N |
| `packages/cli-rs/parity/scenarios/E.2/running-reply-low.app.ts` | 11 | `}` | Cenário de resposta com verbosidade baixa | U | N |
| `packages/cli-rs/parity/scenarios/E.2/running-reply.app.ts` | 58 | `})` | app reply streaming reasoning/tool | P,U | N |
| `packages/cli-rs/parity/scenarios/E.2/running-reply.sim.ts` | 46 | `})` | sim reply streaming modelo simulado | P,L | N |
| `packages/cli-rs/parity/scenarios/E.20/copy.pty.ts` | 43 | `})` | PTY copiar seleção OSC 52 | U | N |
| `packages/cli-rs/parity/scenarios/E.20/reload.app.ts` | 22 | `})` | app reload configuração F5 | U | N |
| `packages/cli-rs/parity/scenarios/E.20/toggles.app.ts` | 46 | `})` | app toggles config incl. paste\_summary | P,C | S |
| `packages/cli-rs/parity/scenarios/E.20/working-directory.app.ts` | 23 | `})` | app diálogo diretório de trabalho | U | N |
| `packages/cli-rs/parity/scenarios/E.3/complete.app.ts` | 44 | `})` | Cenário app: autocompletar comando /rev e menção @gen | U | N |
| `packages/cli-rs/parity/scenarios/E.3/shell-mode.app.ts` | 17 | `})` | Cenário app: modo shell ! no prompt | U | N |
| `packages/cli-rs/parity/scenarios/E.4/paste-click.pty.ts` | 24 | `})` | Cenário PTY: clique expande rótulo \[Pasted ~N lines\] | U | N |
| `packages/cli-rs/parity/scenarios/E.4/paste.app.ts` | 25 | `})` | Cenário app: colapso/expansão de paste e strip ANSI | P | S |
| `packages/cli-rs/parity/scenarios/E.5/editor.pty.ts` | 36 | `})` | Cenário PTY: editor externo $EDITOR edita o prompt | U | N |
| `packages/cli-rs/parity/scenarios/E.5/fake-editor.sh` | 10 | `mv "$1.tmp" "$1"` | Editor falso que reescreve arquivo do prompt | U | N |
| `packages/cli-rs/parity/scenarios/E.5/ide.app.ts` | 33 | `})` | Cenário app: contexto de seleção/menção via IDE MCP | P,X | S |
| `packages/cli-rs/parity/scenarios/E.5/leader-timeout-config.pty.ts` | 35 | `})` | Cenário PTY: leader.timeout configurado em 1000ms | U | N |
| `packages/cli-rs/parity/scenarios/E.5/leader-timeout.pty.ts` | 32 | `})` | Cenário PTY: expiração padrão do leader (2000ms) | U | N |
| `packages/cli-rs/parity/scenarios/E.5/zed.app.ts` | 28 | `})` | Cenário app: contexto de editor lido do banco do Zed | P | S |
| `packages/cli-rs/parity/scenarios/E.6a/history-failed.app.ts` | 30 | `})` | Cenário app: falha na leitura do transcript mostra toast | U | N |
| `packages/cli-rs/parity/scenarios/E.6a/reasoning-open.app.ts` | 47 | `})` | Cenário app: bloco de reasoning abre e renderiza Markdown | U | N |
| `packages/cli-rs/parity/scenarios/E.6a/session-links.app.ts` | 65 | `})` | Cenário app: IDs de sessão viram links @título clicáveis | U | N |
| `packages/cli-rs/parity/scenarios/E.6a/transcript.app.ts` | 54 | `})` | Cenário app: transcript de turno com tokens e usage | U | N |
| `packages/cli-rs/parity/scenarios/E.6b/fence-wrap.sim.ts` | 27 | `})` | Simulação: fence de código quebra linha por palavra | U | N |
| `packages/cli-rs/parity/scenarios/E.6b/message-actions.app.ts` | 33 | `})` | Cenário app: dialog de ações de mensagem com filtro | U | N |
| `packages/cli-rs/parity/scenarios/E.6b/messages.app.ts` | 68 | `})` | Cenário app: compaction, retry, erro e banner de revert | L,S | S |
| `packages/cli-rs/parity/scenarios/E.6b/messages.sim.ts` | 44 | `})` | Simulação: /compact, erro de provider e /undo reais | L,S | S |
| `packages/cli-rs/parity/scenarios/E.6b/right-padding.app.ts` | 84 | `})` | Cenário app: padding direito em mensagens e tool blocks | U | N |
| `packages/cli-rs/parity/scenarios/E.6b/theme-switch.sim.ts` | 46 | `})` | Simulação: troca de tema durante e após stream de fence | U | N |
| `packages/cli-rs/parity/scenarios/E.7a/shell-stopped.app.ts` | 51 | `})` | Cenário app: shell interrompido com output salvo e notice | T | S |
| `packages/cli-rs/parity/scenarios/E.7a/tools-low.app.ts` | 9 | `}` | Cenário de ferramentas com verbosidade baixa | U | N |
| `packages/cli-rs/parity/scenarios/E.7a/tools.app.ts` | 86 | `})` | Cenário app: linhas de tools shell/read/edit com diff | U | N |
| `packages/cli-rs/parity/scenarios/E.7a/tools.sim.ts` | 72 | `})` | Simulação: tool calls reais shell/read/patch do runtime | U | N |
| `packages/cli-rs/parity/scenarios/E.7b/blocks.app.ts` | 118 | `})` | Cenário app: linhas de todowrite/question/patch/execute | U | N |
| `packages/cli-rs/parity/scenarios/E.7b/blocks.sim.ts` | 53 | `})` | Simulação: patch/execute/glob/grep reais do runtime | U | N |
| `packages/cli-rs/parity/scenarios/E.7b/inline.app.ts` | 97 | `})` | Cenário app: linhas inline de webfetch/websearch/skill/task/execute | T,X | N |
| `packages/cli-rs/parity/scenarios/E.7b/notices.app.ts` | 36 | `})` | Cenário app: avisos de término de shell/subagente/code mode | X | N |
| `packages/cli-rs/parity/scenarios/E.8/navigate.sim.ts` | 43 | `})` | Simulação: scroll e navegação sobre 8 turnos | U | N |
| `packages/cli-rs/parity/scenarios/E.8/tab-anchor.app.ts` | 47 | `})` | Cenário app: âncora de scroll por aba de sessão | U | N |
| `packages/cli-rs/parity/scenarios/F16/ts-plugin-loads.pty.ts` | 41 | `})` | Cenário PTY: plugin TUI TypeScript carrega e lista em /plugins | X | N |
| `packages/cli-rs/parity/scenarios/F16/ts-plugins-skipped.pty.ts` | 68 | `})` | Cenário PTY: OPENCODE\_PLUGIN\_JS=0 pula plugins TS com aviso | X | N |
| `packages/cli-rs/parity/scenarios/H.2/home-sessions.app.ts` | 40 | `})` | Cenário app: home com sessões e abertura pela lista | U | N |
| `packages/cli-rs/parity/scenarios/H.2/session-open.app.ts` | 36 | `})` | Cenário app: abre sessão e recebe session.text.delta | U | N |
| `packages/cli-rs/parity/scenarios/H.2/session-open.sim.ts` | 33 | `})` | Simulação: -s abre sessão e segundo prompt faz stream | U | N |
| `packages/cli-rs/parity/scenarios/H.3/title.pty.ts` | 19 | `})` | Cenário PTY: título OSC "OpenCode" no home | U | N |
| `packages/cli-rs/parity/scenarios/H.3/version.cli.ts` | 5 | `export default defineCli({ args: ["--version"] })` | Cenário CLI: --version imprime nome e versão | U | N |
| `packages/cli-rs/parity/scenarios/H.3/version.pty.ts` | 10 | `})` | Cenário PTY: --version no terminal sem OSC | U | N |
| `packages/cli-rs/parity/scenarios/H.4/drive.ts` | 245 | `}` | Driver de paridade via endpoint OPENCODE\_DRIVE | U | N |
| `packages/cli-rs/parity/scenarios/H.5/permission-reply.sim.ts` | 50 | `})` | Simulação: permissão ask em shell, allow por clique | S | S |
| `packages/cli-rs/parity/scenarios/M.1/fence-wrap.pty.ts` | 38 | `})` | Cenário PTY: mini rejoga fence com wrap por palavra | U | N |
| `packages/cli-rs/parity/scenarios/M.1/fixture.ts` | 174 | `}` | Fixture de servidor falso para cenários mini | U | N |
| `packages/cli-rs/parity/scenarios/M.1/flags.pty.ts` | 11 | `})` | Cenário PTY: erro de flag --fork sem sessão | U | N |
| `packages/cli-rs/parity/scenarios/M.1/mono.pty.ts` | 18 | `})` | Cenário PTY: mini.mono renderiza transcript em ASCII | U | N |
| `packages/cli-rs/parity/scenarios/M.1/no-replay.pty.ts` | 19 | `})` | Cenário PTY: --no-replay limpa terminal sem rejogar | U | N |
| `packages/cli-rs/parity/scenarios/M.1/no-tty.cli.ts` | 7 | `})` | Cenário CLI: mini sem TTY falha antes de conectar | U | N |
| `packages/cli-rs/parity/scenarios/M.1/replay-limit-zero.pty.ts` | 11 | `})` | Cenário PTY: --replay-limit 0 é rejeitado | U | N |
| `packages/cli-rs/parity/scenarios/M.1/replay-limit.pty.ts` | 18 | `})` | Cenário PTY: --replay-limit 2 rejoga só 2 mensagens | U | N |
| `packages/cli-rs/parity/scenarios/M.1/resize.pty.ts` | 20 | `})` | Cenário PTY: resize rejoga transcript na nova largura | U | N |
| `packages/cli-rs/parity/scenarios/M.1/resume.pty.ts` | 19 | `})` | Cenário PTY: -s rejoga histórico no scrollback | U | N |
| `packages/cli-rs/parity/scenarios/M.1/stdin.pty.ts` | 50 | `})` | Cenário PTY: pipe stdin + --prompt viram primeiro prompt | P | S |
| `packages/cli-rs/parity/scenarios/M.1/table-gap.pty.ts` | 34 | `})` | Cenário PTY: mini rejoga replies com tabela e gaps | U | N |
| `packages/cli-rs/parity/scenarios/M.1/ttfd.pty.ts` | 19 | `})` | Cenário PTY: OPENCODE\_SHOW\_TTFD mede 1º frame | U | N |
| `packages/cli-rs/parity/scenarios/M.2/attach.pty.ts` | 34 | `})` | Cenário PTY: colar path de imagem vira parte \[Image 1\] | P | S |
| `packages/cli-rs/parity/scenarios/M.2/editor.pty.ts` | 39 | `})` | Cenário PTY: /editor e Ctrl+X E compõem em $EDITOR | U | N |
| `packages/cli-rs/parity/scenarios/M.2/failed.pty.ts` | 38 | `})` | Cenário PTY: falha/interrupção de turno imprime erro | U | N |
| `packages/cli-rs/parity/scenarios/M.2/fixture.ts` | 114 | `export const opened = { until: { screen:` | Fixture de servidor falso do teste de paridade do mini | U | N |
| `packages/cli-rs/parity/scenarios/M.2/history.pty.ts` | 25 | `})` | Cenário PTY: ↑/↓ percorrem prompts e restauram draft | U | N |
| `packages/cli-rs/parity/scenarios/M.2/interrupt.pty.ts` | 40 | `})` | Cenário PTY: Esc×2 envia session.interrupt com resume | L | S |
| `packages/cli-rs/parity/scenarios/M.2/mention.pty.ts` | 27 | `})` | Cenário PTY: @ lista agents/arquivos e vira menção atômica | P | S |
| `packages/cli-rs/parity/scenarios/M.2/preview.pty.ts` | 31 | `})` | Cenário PTY: prompt.image\_preview mostra preview da imagem | U | N |
| `packages/cli-rs/parity/scenarios/M.2/queue.pty.ts` | 49 | `})` | Cenário PTY: steer na inbox, queue com Ctrl+X Enter | L | S |
| `packages/cli-rs/parity/scenarios/M.2/shell-interrupt.pty.ts` | 37 | `})` | Cenário PTY: Esc×2 aborta session.shell sem interrupt | L | S |
| `packages/cli-rs/parity/scenarios/M.2/shell-output.pty.ts` | 78 | `})` | Cenário PTY: turno shell espera session.shell.ended | U | N |
| `packages/cli-rs/parity/scenarios/M.2/shell.pty.ts` | 26 | `})` | Cenário PTY: ! entra/sai do modo shell e roda comando | U | N |
| `packages/cli-rs/parity/scenarios/M.2/slash.pty.ts` | 30 | `})` | Cenário PTY: / lista built-ins/comandos; /compact não enfileira | X | N |
| `packages/cli-rs/parity/scenarios/M.2/system-theme-no-defaults.pty.ts` | 32 | `})` | Cenário PTY: tema system sem cores default do terminal | U | N |
| `packages/cli-rs/parity/scenarios/M.2/system-theme.pty.ts` | 57 | `})` | Cenário PTY: tema system com paleta Tokyo Night | U | N |
| `packages/cli-rs/parity/scenarios/M.2/typing.pty.ts` | 30 | `})` | Cenário PTY: footer cresce por linha até 6 com Shift+Enter | U | N |
| `packages/cli-rs/parity/scenarios/M.3/compact.pty.ts` | 26 | `})` | Cenário PTY: layouts compactos de permissão e form | U | N |
| `packages/cli-rs/parity/scenarios/M.3/fixture.ts` | 131 | `}` | Fixture M.3: permissões com save, forms e inbox | S | S |
| `packages/cli-rs/parity/scenarios/M.3/form.pty.ts` | 27 | `})` | Cenário PTY: dois forms pendentes respondidos em sequência | U | N |
| `packages/cli-rs/parity/scenarios/M.3/menu-backgrounds.pty.ts` | 25 | `})` | Cenário PTY: fundos do menu de comandos no tema system | U | N |
| `packages/cli-rs/parity/scenarios/M.3/menu.pty.ts` | 34 | `})` | Cenário PTY: palette Ctrl+P troca agente do próximo prompt | X | N |
| `packages/cli-rs/parity/scenarios/M.3/palette-caret.pty.ts` | 23 | `})` | Cenário PTY: caret do draft preservado ao fechar palette | U | N |
| `packages/cli-rs/parity/scenarios/M.3/pending.pty.ts` | 44 | `})` | Cenário PTY: painel de prompts pendentes delete/undo/steer | L | S |
| `packages/cli-rs/parity/scenarios/M.3/permission.pty.ts` | 28 | `})` | Cenário PTY: Always allow e reject com mensagem em permissões | S | S |
| `packages/cli-rs/parity/scenarios/M.3/prequeued.pty.ts` | 46 | `})` | Cenário PTY: prompt enfileirado antes do attach é entregue | L | S |
| `packages/cli-rs/parity/scenarios/M.3/reconnect.pty.ts` | 34 | `})` | Cenário PTY: reconnect relista permissões após drop do stream | U | N |
| `packages/cli-rs/parity/scenarios/M.4/cold-catalog.pty.ts` | 65 | `})` | Cenário PTY: catálogos vazios até plugins carregarem | X | S |
| `packages/cli-rs/parity/scenarios/M.4/default-variant.pty.ts` | 29 | `})` | Cenário PTY: modelo default da location e ciclo de variantes | M | N |
| `packages/cli-rs/parity/scenarios/M.4/fixture.ts` | 138 | `]` | Servidor falso com chamadas de ferramenta e modelos | U | N |
| `packages/cli-rs/parity/scenarios/M.4/images.pty.ts` | 34 | `})` | Cenário PTY: caption de imagem deduplica \[Image N\] repetido | P | N |
| `packages/cli-rs/parity/scenarios/M.4/models.pty.ts` | 32 | `})` | Cenário PTY: Switch model, variantes e Verbosity em /settings | M | N |
| `packages/cli-rs/parity/scenarios/M.4/mono-keyboard.pty.ts` | 40 | `})` | Cenário PTY: mono desliga Kitty keyboard em runtime | U | N |
| `packages/cli-rs/parity/scenarios/M.4/permission-diff.pty.ts` | 30 | `})` | Cenário PTY: permissão de edit mostra diff antes de aprovar | S | S |
| `packages/cli-rs/parity/scenarios/M.4/splash.pty.ts` | 25 | `})` | Cenário PTY: splash show com banner de saída e resume | U | N |
| `packages/cli-rs/parity/scenarios/M.4/tools.pty.ts` | 40 | `})` | Cenário PTY: mini.tools show desenha calls e diff ao vivo | U | N |
| `packages/cli-rs/parity/scenarios/M.5/fixture.ts` | 118 | `export const opened = { until: { screen:` | fixture de servidor falso com sessões filhas de subagentes | U,X | N |
| `packages/cli-rs/parity/scenarios/M.5/report.pty.ts` | 62 | `})` | cenário PTY: relatório de subagente acorda turno do pai | U,X,L | S |
| `packages/cli-rs/parity/scenarios/M.5/requests.pty.ts` | 55 | `})` | cenário PTY: permissão de filho e form global na abertura | U,S | N |
| `packages/cli-rs/parity/scenarios/M.5/subagents.pty.ts` | 32 | `})` | cenário PTY: painel de subagentes, inspeção e interrupt | U,X | N |
| `packages/cli-rs/parity/scenarios/OT/brackets-escapes.sim.ts` | 25 | `})` | cenário sim: escapes e colchetes em markdown renderizado | U | N |
| `packages/cli-rs/parity/scenarios/OT/extmark-chips.pty.ts` | 45 | `})` | cenário PTY: cursor sobre labels \[Image 1\] colados | U | N |
| `packages/cli-rs/parity/scenarios/OT/extmark-mouse.pty.ts` | 45 | `})` | cenário PTY: mouse sobre label de imagem no prompt | U | N |
| `packages/cli-rs/parity/scenarios/OT/extmark-step.pty.ts` | 22 | `})` | cenário PTY: cursor após caractere CJK e label de paste | U | N |
| `packages/cli-rs/parity/scenarios/OT/extmark-wheel.pty.ts` | 32 | `})` | cenário PTY: roda do mouse até label \[Image 1\] | U | N |
| `packages/cli-rs/parity/scenarios/OT/extmark-wrapped-up.pty.ts` | 29 | `})` | cenário PTY: seta cima sobre menção @arquivo longa | U | N |
| `packages/cli-rs/parity/scenarios/OT/held-fence.sim.ts` | 35 | `})` | cenário sim: fence LaTeX retido durante streaming | U | N |
| `packages/cli-rs/parity/scenarios/OT/home.ts` | 23 | `export const wheelUp = (x: number, y: nu` | helpers compartilhados: config home, máscaras, mouse SGR | U | N |
| `packages/cli-rs/parity/scenarios/OT/kitty-preview.pty.ts` | 81 | `}` | cenário PTY: preview de imagem via Kitty graphics | U | N |
| `packages/cli-rs/parity/scenarios/OT/late-width.pty.ts` | 32 | `})` | cenário PTY: reply DECRPM tardio muda medição de largura | U | N |
| `packages/cli-rs/parity/scenarios/OT/line-end.pty.ts` | 20 | `})` | cenário PTY: Alt+E vai ao fim do texto no palette | U | N |
| `packages/cli-rs/parity/scenarios/OT/link-definitions.sim.ts` | 37 | `})` | cenário sim: links de referência e definições ocultas | U | N |
| `packages/cli-rs/parity/scenarios/OT/lost-release.pty.ts` | 25 | `})` | cenário PTY: release de mouse perdido e nova seleção | U | N |
| `packages/cli-rs/parity/scenarios/OT/shift-f3.pty.ts` | 31 | `})` | cenário PTY: Shift+F3 em formas legada e Kitty | U | N |
| `packages/cli-rs/parity/scenarios/OT/split-paste.pty.ts` | 19 | `})` | cenário PTY: marcador de bracketed paste dividido em leituras | U | N |
| `packages/cli-rs/parity/scenarios/OT/strikethrough-mini.pty.ts` | 37 | `})` | cenário PTY mini: strikethrough em resposta e raciocínio | U | N |
| `packages/cli-rs/parity/scenarios/OT/strikethrough.sim.ts` | 16 | `})` | cenário sim: texto ~~riscado~~ renderizado | U | N |
| `packages/cli-rs/parity/scenarios/OT/tab-end.pty.ts` | 19 | `})` | cenário PTY: tab como duas células no editor | U | N |
| `packages/cli-rs/parity/scenarios/OT/table-align-mini.pty.ts` | 29 | `})` | cenário PTY mini: tabela com alinhamento por coluna | U | N |
| `packages/cli-rs/parity/scenarios/OT/table-align.sim.ts` | 28 | `})` | cenário sim: tabela com colunas alinhadas | U | N |
| `packages/cli-rs/parity/scenarios/OT/text-sizing-mini.pty.ts` | 21 | `})` | cenário PTY mini: text sizing sob saída de shell | U | N |
| `packages/cli-rs/parity/scenarios/OT/text-sizing-tui.pty.ts` | 20 | `})` | cenário PTY: restauração do terminal após text sizing | U | N |
| `packages/cli-rs/parity/scenarios/OT/wheel-wrapped.pty.ts` | 23 | `})` | cenário PTY: roda do mouse sobre parágrafo longo | U | N |
| `packages/cli-rs/parity/scenarios/P.0b/fixture.ts` | 38 | `export const leave: PtyStep[] = [{ keys:` | fixture: instala plugin TS/Luau e helpers de passos | U,X | N |
| `packages/cli-rs/parity/scenarios/P.0b/foreground-signals.pty.ts` | 30 | `})` | cenário PTY: sinais de terminal para programa em foreground | U | N |
| `packages/cli-rs/parity/scenarios/P.0b/foreground-streams.pty.ts` | 25 | `})` | cenário PTY: stdin/stdout/stderr do programa foreground | U | N |
| `packages/cli-rs/parity/scenarios/P.0b/foreground-title.pty.ts` | 24 | `})` | cenário PTY: título do terminal com programa em foreground | U | N |
| `packages/cli-rs/parity/scenarios/P.0b/foreground-twice.pty.ts` | 24 | `})` | cenário PTY: segundo programa foreground é recusado | U | N |
| `packages/cli-rs/parity/scenarios/P.0b/reads.app.ts` | 16 | `})` | cenário app: leituras do plugin ABI 1.6 no slot app | U,X | N |
| `packages/cli-rs/parity/scenarios/P.0b/title-long.pty.ts` | 23 | `})` | cenário PTY: título longo truncado em limite de bytes | U | N |
| `packages/cli-rs/parity/scenarios/P.0b/title-off-exit.pty.ts` | 22 | `})` | cenário PTY: título desligado e limpeza na saída | U | N |
| `packages/cli-rs/parity/scenarios/P.1/app-home.app.ts` | 15 | `})` | cenário app: linha do plugin no slot app na home | U,X | N |
| `packages/cli-rs/parity/scenarios/P.1/app-session.app.ts` | 22 | `})` | cenário app: slot app dentro de uma sessão | U,X | N |
| `packages/cli-rs/parity/scenarios/P.1/composer-top.app.ts` | 44 | `})` | cenário app: slot session.composer.top acima do prompt | U,X | N |
| `packages/cli-rs/parity/scenarios/P.1/p0a-composer.app.ts` | 27 | `})` | cenário app: plugin edita texto do composer | U,X | N |
| `packages/cli-rs/parity/scenarios/P.1/p0a-dialogs.app.ts` | 30 | `})` | cenário app: confirm/alert/toast de plugin | U,X | N |
| `packages/cli-rs/parity/scenarios/P.1/slot.app.ts` | 15 | `})` | cenário app: plugin adiciona linha em home.footer | U,X | N |
| `packages/cli-rs/parity/scenarios/P.2/fence-margin.app.ts` | 39 | `})` | cenário app: margens ao redor de fences LaTeX/Mermaid | U | N |
| `packages/cli-rs/parity/scenarios/P.2/inline-math.app.ts` | 35 | `})` | cenário app: matemática inline e display em markdown | U | N |
| `packages/cli-rs/parity/scenarios/P.2/latex-opens.app.ts` | 26 | `})` | cenário app: fórmula abrindo a mensagem | U | N |
| `packages/cli-rs/parity/scenarios/P.2/mermaid-opens.app.ts` | 29 | `})` | cenário app: diagrama Mermaid abrindo a mensagem | U | N |
| `packages/cli-rs/parity/scenarios/P.2/plugin-fence-margin.app.ts` | 32 | `})` | cenário app: fences de plugin com margem do Markdown | U,X | N |
| `packages/cli-rs/parity/scenarios/P.8/host-keys.app.ts` | 6 | `export default defineApp(keysApp)` | cenário app: chaves do host sem plugin | U | N |
| `packages/cli-rs/parity/scenarios/P.8/keys.ts` | 70 | `}` | fixture de sessão para cenário de teclas do host | U,M | N |
| `packages/cli-rs/parity/scenarios/P.8/select-search.app.ts` | 32 | `})` | cenário app: select de plugin com busca própria | U,X | N |
| `packages/cli-rs/parity/scenarios/P.luau/hello.luau-pty.ts` | 37 | `})` | cenário PTY: plugin Luau quick-start com gêmeo TS | U,X | N |
| `packages/cli-rs/parity/scenarios/Pr/fence.app.ts` | 27 | `})` | cenário app: fence desenhada por renderer de plugin | U,X | N |
| `packages/cli-rs/parity/scenarios/layout-parity-2/permission-edit.sim.ts` | 47 | `})` | cenário sim: permissão ask em tool patch com diff | U,S,T | S |
| `packages/cli-rs/parity/scenarios/rs-theme-colors/cursor-dark-events.app.ts` | 4 | `export default themed(base, "cursor", "dar` | reexecuta cenário E.1 no tema cursor dark | U | N |
| `packages/cli-rs/parity/scenarios/rs-theme-colors/cursor-dark-tools.app.ts` | 4 | `export default themed(base, "cursor", "dar` | reexecuta cenário E.7a no tema cursor dark | U | N |
| `packages/cli-rs/parity/scenarios/rs-theme-colors/themed.ts` | 11 | `}` | helper: clona cenário com tema fixo | U | N |
| `packages/cli-rs/parity/scenarios/rs-theme-colors/tokyonight-light-events.app.ts` | 4 | `export default themed(base, "tokyonight"` | reexecuta E.1 no tema tokyonight light | U | N |
| `packages/cli-rs/parity/scenarios/rs-theme-colors/tokyonight-light-sidebar.app.ts` | 11 | `}` | reexecuta E.14 no tema tokyonight light | U | N |
| `packages/cli-rs/parity/scenarios/rs-theme-colors/tokyonight-light-tools.app.ts` | 4 | `export default themed(base, "tokyonight"` | reexecuta E.7a no tema tokyonight light | U | N |
| `packages/cli-rs/parity/sim/backend.ts` | 76 | `}` | driver WebSocket: responde chamadas llm.\* do provider simulado | U,M | N |
| `packages/cli-rs/parity/sim/clock.ts` | 14 | `}` | relógio fixo via OPENCODE\_DRIVE\_NOW para datas estáveis | U | N |
| `packages/cli-rs/parity/sim/compare.ts` | 210 | `}` | compara fixtures célula a célula e requests gravados | U | N |
| `packages/cli-rs/parity/sim/drive.ts` | 48 | `}` | cliente JSON-RPC do endpoint ui.\* de drive | U | N |
| `packages/cli-rs/parity/sim/proxy.ts` | 50 | `}` | proxy HTTP que grava requests para comparação P-REQ | U | N |
| `packages/cli-rs/parity/sim/run.ts` | 508 | `}` | runner P-TUI: sobe server simulado, backend e cliente por lado | U,S,M | S |
| `packages/cli-rs/parity/sim/scenario.ts` | 63 | `}` | tipos do cenário sim: passos, permissões, arquivos, modelo | U,S | N |
| `packages/cli-rs/script/check-luau-types.ts` | 165 | `}` | type-check de plugins Luau com luau-analyze fixado por sha256 | U | N |
| `packages/cli-rs/script/check-target.sh` | 104 | `printf 'PASS: compile checks (%s)\n' "$t` | clippy de outro target via Zig sem linkar | U | N |
| `packages/cli-rs/script/check-windows.sh` | 17 | `exec sh "$(dirname -- "$0")/check-target` | wrapper de check-target.sh para Windows x64/arm64 | U | N |
| `packages/cli-rs/script/drift.ts` | 85 | `}` | falha se arquivos gerados/fixtures divergem do TypeScript | U | N |
| `packages/cli-rs/script/gen/accents.ts` | 27 | `console.log('accents: ${entries.length} c` | gera tabela de folding de acentos para fuzzy search | U | N |
| `packages/cli-rs/script/gen/api.ts` | 276 | `}` | gera tipos/endpoints Rust a partir do ClientApi Effect | U | N |
| `packages/cli-rs/script/gen/cli-output.ts` | 153 | `console.log('cli-output: wrote ${paths.le` | Grava fixtures de help/erros do CLI TS para testes Rust | U | N |
| `packages/cli-rs/script/gen/commands.ts` | 118 | `console.log('commands: wrote ${output}')` | Grava árvore de comandos/flags do CLI em JSON | U | N |
| `packages/cli-rs/script/gen/config.ts` | 34 | `)` | Gera config.rs com nomes de keybinds e mapa V1 | U | N |
| `packages/cli-rs/script/gen/entities.ts` | 104 | `console.log('entities: ${names.length} n` | Gera tabela de entidades HTML decodificadas em Rust | U | N |
| `packages/cli-rs/script/gen/grammars.ts` | 75 | `}` | Gera as queries de realce de código da TUI | U | N |
| `packages/cli-rs/script/gen/js-host.ts` | 115 | `}` | Gera a camada de compatibilidade JS dos plugins | X | N |
| `packages/cli-rs/script/gen/keybinds.ts` | 29 | `console.log('keybinds: ${entries.length}` | Gera keymap Rust a partir dos keybinds do TUI | U | N |
| `packages/cli-rs/script/gen/mime.ts` | 19 | `console.log('mime: ${entries.length} ext` | Gera tabela extensão→MIME para anexos do run -f | P,U | S |
| `packages/cli-rs/script/gen/plugin-schema.ts` | 13 | `console.log('plugin-schema: ${Object.k` | Gera schema do contrato de plugin a partir dos tipos Rust | X,U | N |
| `packages/cli-rs/script/gen/plugin-types-luau.ts` | 587 | `console.log('plugin-types-luau: ${Object` | Gera stub de tipos Luau do módulo de plugin a partir do schema | X,U | N |
| `packages/cli-rs/script/gen/structured-patch.ts` | 83 | `console.log('structured-patch: ${cases.l` | Grava casos de hunks de diff para testes ACP | U | N |
| `packages/cli-rs/script/gen/themes.ts` | 22 | `console.log('themes: wrote ${themes.leng` | Gera temas JSON resolvidos para o resolver Rust | U | N |
| `packages/cli-rs/script/gen/time.ts` | 244 | `}` | Gera fixture de tempo e fuso para testes | U | N |
| `packages/cli-rs/script/generate.ts` | 10 | `if (scripts.length === 0) console.log("g` | Roda todos os geradores de script/gen em ordem | U | N |
| `packages/cli-rs/script/lint-windows.sh` | 89 | `printf 'PASS: Windows lint\n'` | Lint shell de portabilidade Windows para código Rust | U | N |
| `packages/cli-rs/script/live.sh` | 15 | `exec "$rs/target/debug/opencode-native"` | Roda CLI nativo contra o serviço opencode local | U | N |
| `packages/cli-rs/script/luau-expect/client-typo.luau` | 10 | `end` | Fixture: erro de digitação em campo do plugin.client | X,U | N |
| `packages/cli-rs/script/luau-expect/message-typo.luau` | 15 | `end` | Fixture: campo inexistente em tipo de mensagem do servidor | X,U | N |
| `packages/cli-rs/script/opentui-native.ts` | 174 | `}` | Instala biblioteca nativa OpenTUI verificada por sha256 | U | N |
| `packages/cli-rs/script/perf.ts` | 287 | `}` | Roda cenários de performance e compara regressões | U | N |
| `packages/cli-rs/script/rust/example.ts` | 120 | `}` | Gera valor de exemplo por schema e tipo Luau | X,U | N |
| `packages/cli-rs/script/rust/methods.ts` | 197 | `}` | Emite cliente tipado Rust e tabela de operações Luau | X,U | N |
| `packages/cli-rs/script/rust/types.ts` | 898 | `}` | Codegen de tipos Rust a partir de schemas Effect | U | N |
| `packages/cli-rs/script/zip.ts` | 30 | `}` | Descompacta zip flat pela central directory | U | N |
