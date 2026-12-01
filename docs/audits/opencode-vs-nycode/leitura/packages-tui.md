# Leitura integral: packages-tui

OpenCode `fc31a485`. 304/304 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (105)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/tui/src/app.tsx:~1480-1500` | \[L\] overlay de reconexão aparece após 1000 ms em reconnecting e 5000 ms na conexão inicial; timer limpo a cada mudança de status. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/app.tsx:~380-420` | \[L\] --continue abre a sessão mais recente do diretório (limit: 1) e --fork cria bifurcação antes de navegar. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/app.tsx:~560-580` | \[X\] envia session.environment com as variáveis do terminal a cada sessão conectada e não criada; erro vai para toast, sem repetir a chamada. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/app.tsx:~600-625` | \[X\] alerta MCP uma vez por transição de estado (failed ou needs\_auth) via mcpAlerted; re-alerta só se o estado mudar, e volta a zero ao ficar connected. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/clipboard.ts:20-40` | \[P\] leitura da área de transferência prefere image/png e depois text/plain; estouro de limite de leitura ou conversão de imagem vira erro explícito, texto vazio vira undefined; NUL removido antes da escrita. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/devtools-bar.tsx:~520-560` | \[C\] opção de depuração turn\_tokens mostra o uso de tokens por turno (modo verbose opcional), dando visibilidade de custo durante a sessão. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-config.tsx:~50-60` | \[P,S\] configurações de contexto: prompt.editor (seleção do editor entra no prompt), prompt.paste (compact resume colagens grandes, full envia inteiro) e session.permissions (prompt ou autoaccept). | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-error-details.tsx:50-62` | \[P\] investigate abre a home com o prompt preenchido por errorDetails(props).prompt: o texto do erro e o contexto entram no prompt por ação do usuário, sem colagem manual. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-go-upsell.tsx:186-215` | \[M,X\] finish escolhe o primeiro modelo opencode-go não depreciado após conectar e o define como modelo ativo; trackConnect serializa tarefas OAuth pendentes e onCleanup cancela a tentativa no servidor. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-integration.tsx:~80-1332` | \[X,M\] OAuth com polling de 500 ms e cancelamento da tentativa no cleanup; integrationOptions oculta opencode-go sem credencial salva; formAnswer/active avaliam campos condicionais (when) antes de perguntar. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-mcp.tsx:20-160` | \[X\] servidor MCP needs\_auth com integração abre o fluxo de integração (autoConnect) em vez de reconectar; estados mapeados para connected/failed/needs\_auth/disabled; erro mostrado em detalhe. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-model-free.tsx:20-60` | \[M\] lista só modelos gratuitos (isFreeModel), exclui velocidades (isSpeed), ordena favoritos e depois uso recente; busca fuzzy quando há consulta. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-model.tsx:35-75` | \[M\] modelos conectados filtrados por integração, velocidades (isSpeed) removidas da lista e opções montadas fora da consulta para não reconstruir a lista a cada tecla. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-open.tsx:60-100` | \[L,P\] sessões recentes limitadas (RECENT\_LIMIT = 8, lista com 50), abas abertas omitidas salvo com atenção, busca por ID ses\_ com 26 caracteres validado por regex. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-session-list.tsx:40-60` | \[L\] busca com debounce de 150 ms, consulta ao servidor com limit: 50 e fallback local em erro transitório. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-shell-output.tsx:20-115` | \[P,T\] saída de shell paginada em PAGE\_BYTES = 64 KiB, cauda preservada por TextBoundary.tail, stripAnsi antes de exibir, polling de 1 s quando parado e 0 ms enquanto houver página pendente. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-skill.tsx:20-45` | \[X\] lista de skills vem do servidor por localização; erro de carga isolado para não derrubar o diálogo. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-speed.tsx:15-35` | \[M\] velocidades ordenadas da mais lenta para a mais rápida, com standard no meio e multiplicador de preço exibido. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-stash.tsx:20-30` | \[P\] stash de prompt com prévia da primeira linha truncada em 50 caracteres e contagem de linhas. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/dialog-workspaces.tsx` | (~linhas 250-306, remove) \[S\] remover worktree com arquivos alterados pede confirmação listando as mudanças; só então repete com force: true; a remoção nunca é forçada de início, e o nome é confirmado com um segundo press. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/prompt/autocomplete.tsx` | (~linhas 330-385, createResource de arquivos; ~linhas 500-530, options) \[P,T\] @ busca até 20 arquivos pela API file.find, mostra no máximo 10 opções, ordenadas por fuzzysort multiplicado pela frecência de uso. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/prompt/index.tsx` | (~linhas 1160-1230, submitInner) \[L\] envio otimista: snapshot do compositor, limpeza antes do primeiro await, restaura o texto em falha se o usuário não digitou nada novo. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/prompt/local-attachment.ts` | (~linhas 4-7 e 178-193) \[P,T\] anexos locais limitados a 20 MiB (MAX\_LOCAL\_ATTACHMENT\_BYTES), até 32 caminhos por colagem, só image/\* e PDF; SVG vai como texto. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/component/usage.tsx` | (~linhas 255-290, useLimitNotice) \[M\] classifica o erro do provedor (provider.go-limit, provider.model-budget-limit, provider.budget-limit, HTTP 402) e mostra o próximo passo; outros erros não geram aviso. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/config/index.tsx` | (~linhas 178-184, schema de session, e ~linhas 255-262, resolve) \[S\] session.permissions aceita prompt ou autoaccept, padrão prompt; o modo é lido direto da config resolvida. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/context/args.tsx` | (~linhas 4-12) \[S\] flag auto da CLI, que força o modo de permissão para autoaccept sem passar pela config. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/context/client-mcp.tsx` | (~linhas 13-99) \[X\] serve ferramentas da TUI como servidor MCP cliente tui (open\_terminal, write\_terminal); só sessões abertas na TUI e do mesmo diretório, texto limitado a string. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/context/editor.ts` | (~linhas 160-170 e 340-375) \[P\] seleção do IDE marcada pending ou sent e preservada em nova sessão; at\_mentioned vira menção de arquivo com linhas. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/context/local.tsx` | (~linhas 600-612, speed.list) \[C\] mostra custo relativo da velocidade como input price / input price do padrão, só quando o catálogo tem preço. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/context/location.tsx` | (~linhas 33-47) \[L\] retry da sincronização de local só para na falha tipada LocationNotFoundError; demais erros são repetidos e não bloqueiam o compositor. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/context/permission.tsx:5-16` | \[S\] modo autoaccept quando args.auto, senão config.data.session.permissions; decisão de permissão concentrada num único getter. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/context/session-tabs.tsx:170-199` | \[L\] ack de visualização com backoff exponencial: VIEW\_RETRY\_DELAY 250 ms dobrando até VIEW\_RETRY\_MAX\_DELAY 5000 ms; a marca é desfeita para permitir nova tentativa. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/editor.ts:37-74` | \[X,S\] descobre conexão com IDE pelos arquivos ~/.claude/ide/\*.lock (porta, authToken, pasta de trabalho mais próxima); porta validada 1-65535. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/feature-plugins/prompt/btw.tsx:16-21` | \[P,X\] /btw envia pergunta lateral com instrução fixa “sem ferramentas, sem ações”, resposta só em diálogo, sem entrar na conversa. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/feature-plugins/prompt/goal.tsx:16-42` | \[L,X\] objetivo /goal buscado por RPC ao trocar de sessão ou reconectar e atualizado por evento changed; continuações ficam ocultas da timeline. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/feature-plugins/system/plugins.tsx:1-356` | \[X\] lista de plugins: o servidor só rechecka pacotes na inicialização e cacheia o resultado por um dia; "check for updates" força nova checagem e aplica as flags direto na lista. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/catalog.shared.ts:1-116` | \[X,M\] provider.list e model.list rodam em paralelo; referências com hidden=true saem da lista; custo padrão é o do tier sem faixa, ou 0 quando todos os tiers custam 0. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/entry.body.ts:1-244` | \[P\] raciocinio remove marcadores \[REDACTED\] antes de exibir; saída interrompida vira "assistant interrupted" em vez de texto final. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/footer.command.tsx:1-1205` | \[X\] menu de prompts pendentes: Enter alterna steer/queue, undo cancela o item e devolve o texto ao compositor; menu de subagentes só aparece com abas. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/footer.permission.tsx:1-562` | \[S\] permissão em três etapas: "always" exige confirmação; reject envia mensagem opcional na resposta; esc volta uma etapa. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/footer.prompt.tsx:1-1533` | \[P,L\] texto colado passa por resolvePastedAttachments e vira anexo quando reconhecido; imagem colada vira data:\<mime\>;base64; delivery "queue" recusa shell, /new, /compact, /settings e saída. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/footer.ts:1-1193` | \[L\] interrupção e saída em dois toques: a primeira pressionada arma timer de 5000 ms; a segunda dispara onInterrupt ou close. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/form.shared.ts:1-241` | \[T\] valida respostas antes do envio (formValidate/formAnswer) e recusa formulários com when ou pattern, com mensagem explícita e sem enviar. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/permission.shared.ts:1-199` | \[S\] "always" exige segunda etapa de confirmação (confirm/cancel); reject envia a mensagem aparada como motivo. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/prompt.editor.ts:1-74` | \[P\] realinha menções @arquivo/agente/skill por offsets de largura após edição do editor. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/prompt.shared.ts:1-192` | \[P\] histórico de prompts limitado a 200 itens, sem duplicatas consecutivas; append desloca ranges pelo offset medido. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/runtime.boot.ts:1-98` | \[P,M\] boot carrega provedores, variantes e histórico em paralelo; falha vira vazio; defaults mini: tools hide, shell\_output hide. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/runtime.queue.ts:1-320` | \[L\] prompts comuns durante turno ativo entram na fila durável do servidor; /new e /compact não entram; settle repete até a versão de admissão estabilizar. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/runtime.ts:1-1117` | \[P,L,C\] arquivos do CLI só vão no primeiro turno (includeFiles=false após turno, exceto shell e skill); resize com RESIZE\_DELAY 250 ms; LOCAL\_REPLAY\_ROW\_LIMIT 100 linhas locais. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/session.shared.ts:1-113` | \[P,M\] carrega até 200 mensagens (LIMIT) da sessão; prompts iguais consecutivos são removidos do histórico; variante herdada da última volta com o mesmo provedor e modelo. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/stream-v2.fragment.ts:1-83` | \[L\] reconcilia texto em replay: delta já coberto pelo prefixo projetado é descartado, sem duplicar saída após reconexão. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/stream-v2.image.ts:1-38` | \[P\] imagens de usuário e de tool viram data URI base64 após deduplicar imagens visíveis; só mime image/ entra. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/stream-v2.subagent.ts:1-1130` | \[X,L\] rastreia subagentes filhos com limites fixos: 80 mensagens e 80 frames por filho, 64 eventos bufferizados, 100 filhos no total, 8 descobertas concorrentes; retry de bloqueadores com backoff de 50 ms a 2 s. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/stream-v2.transport.ts:1-1917` | \[L,M,P\] reconexão do event stream a cada 250 ms, long poll session.wait com retry só em erro de Transport; hidratação com 200 mensagens projetadas; aguarda até 1500 ms (SHELL\_OUTPUT\_GRACE\_MS) a saída de shell; prompt enfileirado usa delivery padrão "steer"; interrupt com resume: true. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/tool.ts:1280-1292` | \[T\] structuredFallback: JSON de metadados de ferramenta sem regra; corta em 4.096 caracteres com "… \[truncated\]" (só exibição, mas mostra o limite de tamanho). | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/tool.ts:1307-1365` | \[T\] toolEntryBody: resultado final de subagente usa só o bloco \<task\_result\>; progresso de ferramenta sem output é descartado. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/tool.ts:178-182` | \[T\] toolOutputText: no shell, só o primeiro texto (saída visível) é mostrado; o status que só o modelo lê fica de fora. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/mini/variant.shared.ts:44-55` | \[M\] resolveVariant: prioridade flag CLI \> variante da sessão \> preferência salva; valor que o provedor não oferece é descartado. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/model-preference.ts:40-42` | \[M\] normalizeModelVariant: default salvo é mantido como valor que sobrescreve a variante do agente. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/model-preference.ts:82-90` | \[M\] cycleModelVariant: cicla variantes nomeadas; default vira não definido e, no fim da lista, volta ao padrão do provedor. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/plugin/api.tsx:296-310` | \[X\] slot: cada claim precisa de exatamente uma chave de posição (prepend, append, before, after, replace), validada em runtime. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/plugin/api.tsx:433-456` | \[X\] PluginBoundary: erro de render de um plugin vira um toast, desmonta só o slot ou o diálogo afetado e o resto da app segue. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/plugin/context.tsx:345-350` | \[X\] npmFailures: falha de resolução de pacote fica memorizada até a configuração mudar, para não repetir npm install a cada evento de arquivo. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/plugin/context.tsx:360-375` | \[X\] reconcile (resolve, compare, swap): fonte que falha ao importar mantém a versão anterior ativa; falha de setup reverte para a anterior. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/plugin/discovery.ts:6-20` | \[X,S\] localPluginDirectories: inclui .opencode/plugins do projeto e diretórios de config existentes; plugins locais entram sem revisão extra. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/prompt/attachment.ts:50-62` | \[P\] deduplicatePromptImages: imagens data: com mesmos metadados e mesma menção saem uma vez antes do envio. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/prompt/codec.ts:31-50` | \[P,S\] restoredPromptInput: lê refs media: de volta para data:; arquivo que o leitor não devolve é removido do rascunho. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/prompt/mention.ts:106-124` | \[P\] expandPromptInputPastedText: antes do envio, expande o texto colado e desloca os intervalos de @menções pela diferença em células. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/prompt/parse.ts:1-11` | \[P\] parseFileLineRange: @arquivo#10-20 vira lineRange {startLine, endLine}; fim menor ou igual ao início é descartado; sem #n o caminho fica inteiro. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/prompt/part.ts:18-33` | \[P\] expandTrackedPastedText: expande os intervalos colados da direita para a esquerda, para que os índices do texto original continuem válidos. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/prompt/part.ts:3-16` | \[P\] expandPastedTextPlaceholders: troca placeholders de texto colado pelo texto real, na ordem do source.start, pulando trechos não encontrados. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/prompt/restore.ts:14-37` | \[P,S\] usePromptRestore: lê as imagens do envio antes de desfazer; imagem ausente sai do rascunho com aviso (a menos que allowMissing: false); outra falha de leitura rejeita a operação. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/home.tsx:95-107` | \[L\] envio automático de --prompt: roda uma vez, só depois de modelo e agente prontos e com o texto do argumento igual ao do composer. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/composer/subagents-tab.tsx:176-185` | \[X,L\] comando composer.subagent.interrupt: se o subagente roda, chama session.interrupt; depois cancela cada job dele. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/dialog-fork.tsx:19-40` | \[S,P\] fork: restaura o prompt da mensagem com allowMissing: false (imagem ausente cancela o fork) e leva o prompt para a sessão nova. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/dialog-message.tsx:31-43` | \[S\] ação "Revert": restaura o prompt, faz revert.stage e só então altera o composer; falha não muda o rascunho. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/form.tsx:117-130` | \[T\] fields: campos com when (eq ou ne) só entram se a resposta anterior bater; só campos ativos seguem na resposta. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/form.tsx:455-470` | \[T,S\] submit: bloqueia o envio se um campo externo não foi reconhecido ou se alguma resposta falha em formValidateValue; envia só valores definidos. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/grouping/session.ts:84-92` | \[P\] instructionPaths: lê metadata.instruction.paths de mensagens sintéticas e agrupa as cargas de instrução (arquivos carregados) como "instructions". | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/history.ts:3-41` | \[L\] createHistoryPrepend: uma carga de histórico por vez; pedidos durante a carga são fundidos (scrollBy e continuation); sem mais páginas retorna false. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/index.tsx:1144-1165` | \[S,L\] comando session.undo: interrompe a sessão, espera o fim, registra revert.stage e devolve a mensagem ao prompt; mensagem pendente usa undoPending. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/index.tsx:1350-1385` | \[S\] comando session.export: markdown com thinking e ferramentas opcionais, ou JSON com sanitize enviado à API de exportação. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/index.tsx:1690-1760` | \[C\] TurnTokenUsage: por passo, cacheReuseDrop compara cache.read com o passo anterior e marca "likely cache bust"; ativo só com debug.turn\_tokens. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/index.tsx:1785-1815` | \[L\] BackgroundToolHint: após 3.000 ms de um shell em execução, sugere mover o trabalho para segundo plano. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/index.tsx:232-250` | \[S,T\] efeito autoaccept: com local.permission.mode === "autoaccept", responde once a cada requestID uma vez; em erro, libera o id e mostra toast. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/index.tsx:3002-3003` | \[T\] SHELL\_DISPLAY\_LIMIT = 1 MiB; saída de shell em segundo plano mantém a cauda com TextBoundary.tail e marca "\[earlier output omitted\]". | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/index.tsx:3908-3922` | \[T\] parseDiagnostics: só diagnósticos de severidade 1 (erro) do arquivo editado, no máximo 3. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/index.tsx:395-460` | \[M,L\] listener session.step.failed para provider.free-limit e provider.go-limit: restaura o último prompt recuperado no composer sem reenviar; oferta OpenCode Go no máximo uma vez a cada 86.400.000 ms. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/index.tsx:480-560` | \[L\] fila de prompts pendentes: steer, queue e cancel por inboxID; undo restaura o prompt antes de cancelar e falha de cancelamento não limpa o composer. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/location-missing.tsx:19-50` | \[S\] recuperação de sessão com diretório ausente: escolher outro diretório ou criar worktree e mover a sessão com session.move. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/permission.tsx:137-141` | \[S\] reply: envia once, always ou reject com mensagem opcional; erro vira toast. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/permission.tsx:210-235` | \[S,T\] onSelect: reject em sessão filha pede motivo antes de enviar; always mostra as regras salvas. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/rows.ts:24-41` | \[L\] completeGroupBoundary: carrega páginas antigas enquanto o topo for grupo parcial; para quando uma página não adiciona mensagens. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/rows.ts:300-402` | \[C,L\] reduceSessionRows: turn-usage por turno com cache.read do turno anterior; marcador idle fecha o turno; erro repetido de step não é reexibido. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/routes/session/rows.ts:405-418` | \[C\] cacheReuseDrop: queda de cache.read entre turnos com o mesmo modelo; tolerância de 1.024 a 2.048 tokens para OpenAI antes de alertar. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/ui/dialog-export-options.tsx:22-31` | \[S\] tipo de opções de exportação: sanitize (padrão false, só para JSON) remove dados sensíveis antes de gravar. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/util/collapse-tool-output.ts:4-24` | \[T\] collapseToolOutput corta a saída de ferramenta em maxLines e maxChars, com "…" no fim; collapseTail mantém o fim com o rótulo "(N earlier lines)". Hoje só para exibição no TUI; serviria para reduzir tokens se aplicado à entrada do modelo. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/util/error-details.ts:1-21` | \[P\] errorDetails monta o prompt enviado ao modelo com o erro e a instrução de não inferir a causa só pela referência e de não expor credenciais; é um gabarito de investigação reutilizável. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/util/form.ts:72-110` | \[T\] formValidateValue valida a resposta contra o esquema (minLength, pattern, format email/uri/date, minimum, minItems, opções) antes de devolvê-la; erro explícito em vez de resposta inválida. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/util/permission.ts:131-137` | \[L\] permissionPresentation mostra a permissão doom\_loop, "Continue after repeated failures": pede confirmação ao usuário antes de seguir após falhas repetidas, um freio contra loop de tentativas. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/util/persistence.ts:22-42` | \[S\] writeJsonAtomic grava em temporário com pid e UUID e depois renomeia; replace repete o rename até 20 vezes (10 ms) em EPERM/EACCES/EBUSY, evitando arquivo de estado corrompido. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/util/session.ts:46-61` | \[C\] contextUsage soma input, output, reasoning e cache read/write da última resposta do assistente e calcula o percentual do limite de contexto do modelo; base para decidir compactação. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/util/single-flight.ts:1-12` | \[L\] createSingleFlight descarta chamada concorrente com a mesma chave enquanto a primeira roda, sem fila nem retry. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/util/todo.ts:32-43` | \[T\] sessionTodos reconstrói a lista de tarefas do último todowrite concluído antes do ponto de reversão, derivada das mensagens e não de estado separado. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |
| `packages/tui/src/util/usage-limits.ts:65-71` | \[C\] usageLevel classifica o saldo do modelo: "out" quando não cobre uma requisição de contexto cheio (contexto/1M × preço de entrada) e "low" quando não cobre três; permite trocar de modelo ou avisar antes de estourar. | C (R13, R22, camada 2): TUI cliente; colagem e anexos voltam inteiros ao servidor |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/tui/src/app.tsx` | 1528 | `}` | App raiz do TUI: providers, atalhos, eventos | U,X,L | S |
| `packages/tui/src/attention-sounds.bun.ts` | 8 | `export { defaultSoundPath, questionSound` | Caminhos dos sons de atenção (Bun) | U | N |
| `packages/tui/src/attention-sounds.node.ts` | 16 | `export const subagentDoneSoundPath = res` | Caminhos dos sons de atenção (Node) | U | N |
| `packages/tui/src/attention.ts` | 189 | `}` | Notificação e som de atenção com foco | U | N |
| `packages/tui/src/audio.ts` | 49 | `}` | Carga e reprodução de sons | U | N |
| `packages/tui/src/clipboard.ts` | 68 | `}` | Leitura e escrita da área de transferência | U,P | S |
| `packages/tui/src/component/command-palette.tsx` | 74 | `}` | Paleta de comandos com sugestões | U | N |
| `packages/tui/src/component/devtools-bar.tsx` | 611 | `}` | Barra de ferramentas de depuração do TUI | U,C | S |
| `packages/tui/src/component/dialog-agent.tsx` | 33 | `}` | Seletor de agente | U | N |
| `packages/tui/src/component/dialog-config.tsx` | 493 | `}` | Diálogo de configurações do TUI | U,P,S | S |
| `packages/tui/src/component/dialog-debug.tsx` | 90 | `}` | Copiar informações de depuração | U | N |
| `packages/tui/src/component/dialog-error-details.tsx` | 130 | `}` | Detalhes de erro com copiar e investigar | U,P | S |
| `packages/tui/src/component/dialog-experiments.tsx` | 101 | `}` | Lista de flags experimentais booleanas | U | N |
| `packages/tui/src/component/dialog-go-upsell.tsx` | 448 | `}` | Upsell do plano Go e conexão OAuth | U,M,X | S |
| `packages/tui/src/component/dialog-highlights.tsx` | 88 | `}` | Diálogo de novidades da versão | U | N |
| `packages/tui/src/component/dialog-image-preview.tsx` | 85 | `}` | Visualizador de imagens do prompt | U | N |
| `packages/tui/src/component/dialog-integration.tsx` | 1332 | `}` | Conexão de integrações, credenciais e OAuth | U,X | S |
| `packages/tui/src/component/dialog-mcp.tsx` | 184 | `}` | Lista de servidores MCP e conexão | U,X | S |
| `packages/tui/src/component/dialog-model-free.tsx` | 79 | `}` | Seletor de modelos gratuitos com busca | U,M | S |
| `packages/tui/src/component/dialog-model.tsx` | 238 | `}` | Seletor de modelos conectados e favoritos | U,M | S |
| `packages/tui/src/component/dialog-open.tsx` | 509 | `}` | Abrir sessão, projeto ou worktree | U,L | S |
| `packages/tui/src/component/dialog-pair.tsx` | 123 | `}` | Pareamento com QR e links do servidor | U | N |
| `packages/tui/src/component/dialog-session-list.tsx` | 328 | `}` | Lista de sessões com busca e exclusão | U,L | S |
| `packages/tui/src/component/dialog-session-rename.tsx` | 37 | `dialog.replace(() => <DialogSessionRenam` | Diálogo para renomear sessão; trim e toast de erro | U | N |
| `packages/tui/src/component/dialog-shell-output.tsx` | 194 | `}` | Visualizador paginado da saída de shell | U,P,T | S |
| `packages/tui/src/component/dialog-skill.tsx` | 93 | `}` | Seletor de skills do servidor | U,X | S |
| `packages/tui/src/component/dialog-speed.tsx` | 48 | `}` | Seletor de velocidade do modelo | U,M | S |
| `packages/tui/src/component/dialog-stash.tsx` | 90 | `}` | Pilha de prompts guardados com prévia | U,P | S |
| `packages/tui/src/component/dialog-status.tsx` | 50 | `}` | Status de servidores MCP | U | N |
| `packages/tui/src/component/dialog-theme-list.tsx` | 55 | `}` | lista de temas com prévia ao mover | U | N |
| `packages/tui/src/component/dialog-update.tsx` | 144 | `}` | diálogo de verificação e instalação de atualização | U | N |
| `packages/tui/src/component/dialog-variant.tsx` | 43 | `}` | lista de variantes do modelo | U | N |
| `packages/tui/src/component/dialog-workspace-file-changes.tsx` | 187 | `}` | diálogo de arquivos alterados antes de mover ou apagar | U | N |
| `packages/tui/src/component/dialog-workspaces.tsx` | 413 | `}` | lista de worktrees, criação e remoção | S,U | S |
| `packages/tui/src/component/dialog-worktree-name.tsx` | 40 | `}` | pedido de nome de worktree com slug | U | N |
| `packages/tui/src/component/error-component.tsx` | 258 | `}` | tela de falha com relatório de erro limitado | U | N |
| `packages/tui/src/component/fade-in-text.tsx` | 113 | `}` | texto com transição de entrada | U | N |
| `packages/tui/src/component/go-upsell-art.ts` | 338 | `extend({ go_upsell_art: GoUpsellArtRende` | arte animada do upsell Go | U | N |
| `packages/tui/src/component/logo.tsx` | 79 | `}` | logo da TUI em três larguras | U | N |
| `packages/tui/src/component/masked-text.ts` | 59 | `}` | base de texto com máscara de cor | U | N |
| `packages/tui/src/component/media-source.ts` | 43 | `}` | carrega mídia media:\<hash\> só ao exibir | U | N |
| `packages/tui/src/component/migration-overlay.tsx` | 73 | `}` | progresso de migração de dados | U | N |
| `packages/tui/src/component/model-options.tsx` | 121 | `}` | ordenação, favoritos e detalhe de preço do modelo | U | N |
| `packages/tui/src/component/one-cell-spinner.tsx` | 75 | `}` | spinner de uma célula | U | N |
| `packages/tui/src/component/panel-host.tsx` | 64 | `}` | hospedagem do painel lateral de sessão | U | N |
| `packages/tui/src/component/patch-diff.tsx` | 211 | `}` | diff de patch com fatiamento para arquivos grandes | U | N |
| `packages/tui/src/component/plugin-route-missing.tsx` | 21 | `}` | aviso de rota de plugin inexistente | U | N |
| `packages/tui/src/component/prompt/autocomplete.tsx` | 1005 | `}` | menu de sugestões de arquivos, comandos, agentes e skills | P,T | S |
| `packages/tui/src/component/prompt/draft-stash.ts` | 47 | `}` | rascunho do compositor guardado por aba | U | N |
| `packages/tui/src/component/prompt/index.tsx` | 2081 | `}` | compositor do prompt: envio, colagem, anexos e atalhos | P,T,L | S |
| `packages/tui/src/component/prompt/local-attachment.ts` | 188 | `}` | leitura limitada de anexos colados e caminhos | P,T | S |
| `packages/tui/src/component/prompt/metadata.tsx` | 193 | `}` | linha de metadados do prompt (agente, modelo, limite) | U | N |
| `packages/tui/src/component/prompt/move.tsx` | 181 | `}` | fluxo de mudança de diretório e worktree do prompt | U | N |
| `packages/tui/src/component/reconnecting.tsx` | 40 | `}` | aviso de reconexão com o servidor | U | N |
| `packages/tui/src/component/retry-provider.tsx` | 202 | `}` | animação do nome do provedor em nova tentativa | U | N |
| `packages/tui/src/component/session-frame.tsx` | 408 | `}` | moldura da sessão com painel lateral e terminal | U | N |
| `packages/tui/src/component/session-tabs-rail.tsx` | 94 | `}` | controles visuais da barra lateral de abas | U | N |
| `packages/tui/src/component/session-tabs.tsx` | 1790 | `}` | barra de abas: layout, arrasto, fechamento e menu | U | N |
| `packages/tui/src/component/shimmer-text.tsx` | 64 | `}` | texto com brilho animado | U | N |
| `packages/tui/src/component/spinner-frames.ts` | 1 | `export const SPINNER_FRAMES = ["⠋", "⠙",` | quadros do spinner | U | N |
| `packages/tui/src/component/spinner-renderable.ts` | 126 | `extend({ spinner: SpinnerRenderable })` | renderable de spinner no clock compartilhado | U | N |
| `packages/tui/src/component/spinner.tsx` | 50 | `}` | spinner com rótulo e modo sem animação | U | N |
| `packages/tui/src/component/startup-loading.tsx` | 63 | `}` | aviso de carregamento na inicialização | U | N |
| `packages/tui/src/component/tab-pulse.tsx` | 819 | `}` | pulso e brilho visual das abas | U | N |
| `packages/tui/src/component/terminal-pane.tsx` | 377 | `}` | painel de terminal persistente da sessão | U | N |
| `packages/tui/src/component/theme-error-toast.tsx` | 20 | `}` | toast de falha ao carregar tema | U | N |
| `packages/tui/src/component/title-shimmer.tsx` | 272 | `}` | título com brilho e transição de renomeação | U | N |
| `packages/tui/src/component/todo-item.tsx` | 27 | `}` | item visual de todo | U | N |
| `packages/tui/src/component/usage.tsx` | 329 | `}` | diálogo de limites de uso e avisos de limite | M,U | S |
| `packages/tui/src/component/use-connected.tsx` | 16 | `}` | indica se há provedor conectado | U | N |
| `packages/tui/src/config/index.tsx` | 407 | `}` | schema e resolução da config da TUI | S | S |
| `packages/tui/src/config/keybind.ts` | 367 | `}` | definição e parse de atalhos da TUI | U | N |
| `packages/tui/src/config/new-session-location.ts` | 16 | `}` | local da nova sessão: lançamento ou herdado | U | N |
| `packages/tui/src/config/v1/index.tsx` | 149 | `}` | schema legado da config v1 da TUI | U | N |
| `packages/tui/src/config/v1/keybind.ts` | 463 | `}` | atalhos legados da config v1 | U | N |
| `packages/tui/src/context/args.tsx` | 31 | `})` | argumentos de CLI (modelo, agente, auto) | S | S |
| `packages/tui/src/context/attention.tsx` | 23 | `}` | provedor de notificações de atenção | U | N |
| `packages/tui/src/context/client-mcp.tsx` | 119 | `}` | servidor MCP cliente com ferramentas de terminal | X | S |
| `packages/tui/src/context/client.tsx` | 76 | `})` | cliente da API, eventos e conexão | U | N |
| `packages/tui/src/context/clipboard.tsx` | 19 | `}` | serviço de área de transferência | U | N |
| `packages/tui/src/context/data.tsx` | 69 | `})` | dados da API com omissão de capturas inline | U | N |
| `packages/tui/src/context/editor.ts` | 408 | `}` | conexão e seleção do IDE via WebSocket JSON-RPC | P,L | S |
| `packages/tui/src/context/epilogue.tsx` | 14 | `})` | mensagem final após fechar a TUI | U | N |
| `packages/tui/src/context/event.ts` | 32 | `}` | assinatura de eventos do servidor | U | N |
| `packages/tui/src/context/exit.tsx` | 8 | `})` | contexto de saída da TUI | U | N |
| `packages/tui/src/context/helper.tsx` | 26 | `}` | helper de contexto Solid | U | N |
| `packages/tui/src/context/interactivity.tsx` | 20 | `}` | habilita ou desabilita atalhos por subárvore | U | N |
| `packages/tui/src/context/keymap.tsx` | 515 | `}` | camada de atalhos e modos da TUI | U | N |
| `packages/tui/src/context/local.tsx` | 723 | `})` | agente, modelo, variante, velocidade e sessões fixadas | M,C | S |
| `packages/tui/src/context/location.tsx` | 80 | `}` | local atual da TUI e sincronização com retry | L | S |
| `packages/tui/src/context/log.tsx` | 24 | `}` | contexto de log da TUI | U | N |
| `packages/tui/src/context/panel.tsx` | 59 | `}` | estado do painel lateral da sessão | U | N |
| `packages/tui/src/context/path-format.tsx` | 12 | `}` | formatação de caminhos para exibição | U | N |
| `packages/tui/src/context/permission.tsx` | 18 | `})` | modo de permissão (prompt/autoaccept) a partir de args e config | S | S |
| `packages/tui/src/context/program-status.ts` | 94 | `}` | espelha estado de sessões pendentes em registros OSC 7501 | U | N |
| `packages/tui/src/context/prompt.tsx` | 18 | `})` | ref global do componente de prompt | U | N |
| `packages/tui/src/context/route.tsx` | 73 | `}` | rota atual da TUI (home, sessão, plugin) | U | N |
| `packages/tui/src/context/runtime.tsx` | 98 | `}` | contextos de runtime da TUI (paths, app, startup) | U | N |
| `packages/tui/src/context/session-tabs-model.ts` | 263 | `}` | modelo puro de abas de sessão, histórico e layout | U | N |
| `packages/tui/src/context/session-tabs.tsx` | 508 | `})` | estado de abas, ack de visualização, prefetch e status | L,U | S |
| `packages/tui/src/context/session-terminals.tsx` | 136 | `})` | terminais persistentes por sessão e buffer de escrita | U | N |
| `packages/tui/src/context/storage.tsx` | 150 | `}` | persistência JSON em arquivo com lock e reload | U | N |
| `packages/tui/src/context/theme.tsx` | 447 | `}` | tema, paleta e modo do terminal | U | N |
| `packages/tui/src/context/thinking.ts` | 20 | `}` | separa título de resumo de raciocínio para exibição | U | N |
| `packages/tui/src/context/update-notification.tsx` | 158 | `})` | aviso e instalação de atualização | U | N |
| `packages/tui/src/devtools/index.ts` | 41 | `}` | registro de grupos de diagnóstico | U | N |
| `packages/tui/src/editor-zed-sqlite.bun.ts` | 1 | `export { Database } from "bun:sqlite"` | reexporta Database do Bun | U | N |
| `packages/tui/src/editor-zed-sqlite.node.ts` | 21 | `}` | wrapper somente leitura de node:sqlite | U | N |
| `packages/tui/src/editor-zed.ts` | 277 | `}` | lê seleção do editor Zed a partir do banco SQLite | P | S |
| `packages/tui/src/editor.ts` | 86 | `}` | abre editor externo e descobre conexão com IDE | X | S |
| `packages/tui/src/feature-plugins/home/footer.tsx` | 116 | `})` | rodapé da home com status de MCP e plugins | U | N |
| `packages/tui/src/feature-plugins/prompt/btw.tsx` | 190 | `}` | comando /btw de pergunta lateral one-shot | P,X | S |
| `packages/tui/src/feature-plugins/prompt/footer.tsx` | 163 | `}` | rodapé do prompt com uso, custo e jobs | U | N |
| `packages/tui/src/feature-plugins/prompt/goal.tsx` | 211 | `}` | estado e diálogo do objetivo /goal | L,X | S |
| `packages/tui/src/feature-plugins/sidebar/context.tsx` | 52 | `})` | sidebar com tokens de contexto e custo | U | N |
| `packages/tui/src/feature-plugins/sidebar/footer.tsx` | 126 | `})` | sidebar com onboarding e local da sessão | U | N |
| `packages/tui/src/feature-plugins/sidebar/limit.tsx` | 47 | `})` | sidebar com saldo restante do limite de uso | U | N |
| `packages/tui/src/feature-plugins/sidebar/mcp.tsx` | 103 | `})` | sidebar com lista de servidores MCP | U | N |
| `packages/tui/src/feature-plugins/sidebar/todo.tsx` | 58 | `})` | sidebar com lista de todos da sessão | U | N |
| `packages/tui/src/feature-plugins/system/diff-viewer-file-menu.tsx` | 87 | `}` | menu de contexto marcar arquivo revisado | U | N |
| `packages/tui/src/feature-plugins/system/diff-viewer-file-tree-utils.ts` | 174 | `}` | árvore de arquivos do diff, funções puras | U | N |
| `packages/tui/src/feature-plugins/system/diff-viewer-file-tree.tsx` | 274 | `}` | renderização da árvore de arquivos do diff | U | N |
| `packages/tui/src/feature-plugins/system/diff-viewer-image.tsx` | 96 | `}` | pré-visualização de imagem no diff | U | N |
| `packages/tui/src/feature-plugins/system/diff-viewer.tsx` | 1381 | `})` | visualizador de diff com fontes e navegação | U | N |
| `packages/tui/src/feature-plugins/system/notifications.ts` | 102 | `})` | notificações de sessão, permissão e formulário | U | N |
| `packages/tui/src/feature-plugins/system/plugins.tsx` | 356 | `})` | diálogo de plugins com checagem de atualização | X,U | S |
| `packages/tui/src/feature-plugins/system/stats-data.ts` | 18 | `}` | métricas de estatísticas de uso | U | N |
| `packages/tui/src/feature-plugins/system/stats.tsx` | 217 | `})` | página de estatísticas de uso | U | N |
| `packages/tui/src/feature-plugins/system/storybook/footer.tsx` | 51 | `}` | rodapé das histórias do storybook | U | N |
| `packages/tui/src/feature-plugins/system/storybook/highlights.tsx` | 71 | `}` | história de destaques de release | U | N |
| `packages/tui/src/feature-plugins/system/storybook/index.tsx` | 153 | `})` | Plugin de storybook TUI com telas de fixture | U | N |
| `packages/tui/src/feature-plugins/system/storybook/link-clicks.tsx` | 125 | `}` | história de cliques em links | U | N |
| `packages/tui/src/feature-plugins/system/storybook/merman-layouts.tsx` | 200 | `}` | história de layouts Mermaid | U | N |
| `packages/tui/src/feature-plugins/system/storybook/one-cell-spinner.fixtures.ts` | 144 | `]` | fixtures de spinners de uma célula | U | N |
| `packages/tui/src/feature-plugins/system/storybook/one-cell-spinner.tsx` | 293 | `}` | história de spinners de uma célula | U | N |
| `packages/tui/src/feature-plugins/system/storybook/session-location-missing.tsx` | 80 | `}` | história de diretório de sessão ausente | U | N |
| `packages/tui/src/feature-plugins/system/storybook/session-tabs.tsx` | 571 | `}` | história de abas de sessão | U | N |
| `packages/tui/src/feature-plugins/system/storybook/subcell-spinner.fixtures.ts` | 115 | `)` | fixtures de spinners de subcélula | U | N |
| `packages/tui/src/feature-plugins/system/storybook/todo.tsx` | 166 | `}` | história de storybook da lista de todos | U | N |
| `packages/tui/src/index.tsx` | 2 | `export { LogProvider, useLog, type LogLe` | reexporta app e log da TUI | U | N |
| `packages/tui/src/logo.ts` | 9 | `}` | arte do logo em ASCII/bloco | U | N |
| `packages/tui/src/mini/catalog.shared.ts` | 116 | `}` | carrega agentes, comandos, referências e modelos | X,M | S |
| `packages/tui/src/mini/demo.ts` | 1086 | `}` | modo demo sem chamadas de modelo | U | N |
| `packages/tui/src/mini/entry.body.ts` | 244 | `}` | converte commits em corpo de entrada do scrollback | P | S |
| `packages/tui/src/mini/footer.command.tsx` | 1205 | `}` | painéis de comando, agente, modelo, settings e fila | X,U | S |
| `packages/tui/src/mini/footer.form.tsx` | 647 | `}` | corpo de formulário no rodapé | U | N |
| `packages/tui/src/mini/footer.menu.tsx` | 313 | `}` | menu de itens do rodapé | U | N |
| `packages/tui/src/mini/footer.permission.tsx` | 562 | `}` | corpo de permissão no rodapé | S | S |
| `packages/tui/src/mini/footer.prompt.tsx` | 1533 | `}` | compositor de prompt com menus @ e / e histórico | P,L | S |
| `packages/tui/src/mini/footer.subagent.tsx` | 268 | `}` | inspetor de subagente no rodapé | U | N |
| `packages/tui/src/mini/footer.ts` | 1193 | `}` | controlador RunFooter: escrita no scrollback e estado | L,U | S |
| `packages/tui/src/mini/footer.view.tsx` | 1022 | `}` | vista do rodapé: menus, status e painéis | U | N |
| `packages/tui/src/mini/footer.width.ts` | 118 | `}` | política de largura da barra de status | U | N |
| `packages/tui/src/mini/form.shared.ts` | 241 | `}` | estado e validação das respostas de formulário | T | S |
| `packages/tui/src/mini/index.ts` | 7 | `}` | ponto de entrada do frontend mini | U | N |
| `packages/tui/src/mini/mono.ts` | 277 | `}` | modo mono: troca glifos e texto de exibição | U | N |
| `packages/tui/src/mini/permission.shared.ts` | 199 | `}` | estado e respostas do bloco de permissão | S | S |
| `packages/tui/src/mini/prompt.editor.ts` | 74 | `}` | realinha partes de menção do prompt ao editar | P | S |
| `packages/tui/src/mini/prompt.shared.ts` | 192 | `}` | máquina de estado do histórico e texto do prompt | P | S |
| `packages/tui/src/mini/runtime.boot.ts` | 98 | `}` | resolve config, modelos e histórico antes do primeiro quadro | P,M | S |
| `packages/tui/src/mini/runtime.lifecycle.ts` | 393 | `}` | cria renderer, footer e encerramento do modo mini | U | N |
| `packages/tui/src/mini/runtime.queue.ts` | 320 | `}` | fila serial de prompts, admissão e turnos | L | S |
| `packages/tui/src/mini/runtime.ts` | 1117 | `}` | orquestra boot, renderer, transporte e fila | P,L,C | S |
| `packages/tui/src/mini/scrollback.shared.ts` | 82 | `}` | cor e look das entradas do scrollback | U | N |
| `packages/tui/src/mini/scrollback.surface.ts` | 548 | `}` | streaming de scrollback com superfícies retidas | U | N |
| `packages/tui/src/mini/scrollback.writer.tsx` | 380 | `}` | renderiza entradas estáticas no scrollback | U | N |
| `packages/tui/src/mini/session-data.ts` | 13 | `}` | escolhe a visão de bloqueio (permissão ou form) | U | N |
| `packages/tui/src/mini/session.shared.ts` | 113 | `}` | histórico e turnos da sessão para o boot | P,M | S |
| `packages/tui/src/mini/splash.ts` | 307 | `}` | banners de entrada e saída do modo mini | U | N |
| `packages/tui/src/mini/stream-v2.fragment.ts` | 83 | `export type FragmentReconciler = ReturnT` | reconcilia fragmentos de texto e raciocínio em replay | L | S |
| `packages/tui/src/mini/stream-v2.image.ts` | 38 | `}` | converte imagens de usuário e tool em data URI | P | S |
| `packages/tui/src/mini/stream-v2.subagent.ts` | 1130 | `}` | rastreia subagentes filhos e seus blocos ao vivo | X,L | S |
| `packages/tui/src/mini/stream-v2.transport.ts` | 1917 | `}` | transporte de sessão: eventos, hidratação, envio e interrupção | L,M,P | S |
| `packages/tui/src/mini/stream.ts` | 152 | `}` | ponte entre saída do transporte e a footer API | U | N |
| `packages/tui/src/mini/theme.ts` | 328 | `}` | mapeia temas para cores RGBA do terminal | U | N |
| `packages/tui/src/mini/tool.public.ts` | 3 | `export type { MiniToolPart } from "./typ` | reexporta helpers públicos de tool | U | N |
| `packages/tui/src/mini/tool.ts` | 1395 | `}` | regras de exibição de ferramentas do modo mini: texto, snapshot e truncamento | T,U,X | S |
| `packages/tui/src/mini/turn-summary.ts` | 21 | `}` | cria a linha de resumo do turno: agente, modelo e duração | U | N |
| `packages/tui/src/mini/types.ts` | 482 | `}` | vocabulário de tipos do modo mini: commits, rodapé, configurações | U | N |
| `packages/tui/src/mini/variant.shared.ts` | 58 | `}` | resolve e persiste a variante de raciocínio do modelo | M | S |
| `packages/tui/src/mini/verbosity.ts` | 84 | `}` | predefinições de verbosidade do modo mini | U | N |
| `packages/tui/src/model-preference.ts` | 206 | `}` | preferências do usuário por modelo: recentes, favoritos, variante e velocidade | M,U | S |
| `packages/tui/src/parsers-config.ts` | 386 | `}` | URLs de parsers e queries tree-sitter para realce de código | U | N |
| `packages/tui/src/plugin/api.tsx` | 486 | `}` | API de plugin da TUI: contexto, diálogos, slots e falhas contidas | X,U | S |
| `packages/tui/src/plugin/builtins.ts` | 35 | `]` | lista de plugins embutidos da TUI | X | N |
| `packages/tui/src/plugin/context.tsx` | 757 | `}` | provedor de plugins TUI: recarga, geração e slots | X,U | S |
| `packages/tui/src/plugin/discovery.ts` | 67 | `}` | encontra diretórios e alvos de plugins locais | X | S |
| `packages/tui/src/plugin/markdown.ts` | 18 | `}` | renderizador de blocos de código do Markdown, memoizado | U | N |
| `packages/tui/src/plugin/render.tsx` | 116 | `}` | renderiza rotas e slots de plugin dentro de boundary | X,U | N |
| `packages/tui/src/plugin/runtime-plugin-support.bun.ts` | 11 | `})` | configura o suporte a plugins em runtime sob Bun | X,U | N |
| `packages/tui/src/plugin/runtime-plugin-support.node.ts` | 1 | `// OpenTUI's runtime plugin transform us` | comentário: Node carrega plugins pré-compilados | U | N |
| `packages/tui/src/plugin/source.ts` | 1 | `export { createPluginSources } from "@op` | reexporta createPluginSources | X | N |
| `packages/tui/src/plugin/structure.ts` | 159 | `}` | resolve pontos de slot e reivindicações de plugins, sem I/O | X,U | N |
| `packages/tui/src/plugin/watch.ts` | 113 | `}` | observa fontes de plugins e avisa mudanças | X,U | N |
| `packages/tui/src/prompt/attachment.ts` | 97 | `}` | deduplica anexos de imagem e rotula \[Image N\] e \[PDF N\] | P | S |
| `packages/tui/src/prompt/codec.ts` | 61 | `}` | projeta prompt enviado para o composer; lê refs de mídia | P,S | S |
| `packages/tui/src/prompt/content.ts` | 22 | `}` | normaliza quebras de linha finais do conteúdo do prompt | U | N |
| `packages/tui/src/prompt/directory-completion.ts` | 97 | `}` | autocomplete de diretórios, ~/ e / no prompt | U | N |
| `packages/tui/src/prompt/directory-recents.ts` | 36 | `}` | diretórios recentes por projeto, até 10, no armazenamento | U | N |
| `packages/tui/src/prompt/display.ts` | 41 | `}` | índices de graphemes e gatilhos de @menção e /comando | U | N |
| `packages/tui/src/prompt/frecency.tsx` | 80 | `})` | ranking de arquivos por frequência com decaimento diário | U | N |
| `packages/tui/src/prompt/history.tsx` | 175 | `}` | histórico de prompts persistido, 50 entradas, sem duplicata seguida | U | N |
| `packages/tui/src/prompt/mention.ts` | 173 | `}` | realinha menções após colagem e converte intervalos para células | P,U | S |
| `packages/tui/src/prompt/parse.ts` | 25 | `}` | interpreta #linha de arquivo e cabeçalho de /comando | P,U | S |
| `packages/tui/src/prompt/part.ts` | 35 | `}` | expande placeholders de texto colado antes do envio | P | S |
| `packages/tui/src/prompt/restore.ts` | 39 | `}` | restaura prompt enviado para desfazer, sem imagens ausentes | P,S | S |
| `packages/tui/src/prompt/stash.tsx` | 93 | `})` | pilha de rascunhos de prompt, 50 entradas persistidas | U | N |
| `packages/tui/src/prompt/traits.ts` | 29 | `}` | traits do editor do prompt (captura, status de shell) | U | N |
| `packages/tui/src/routes/home.tsx` | 176 | `}` | tela inicial: envia --prompt uma vez, aviso de atualização | L,U | S |
| `packages/tui/src/routes/session/activity-summary.ts` | 101 | `}` | rótulo de resumo das atividades de um grupo | U | N |
| `packages/tui/src/routes/session/anchor-view.tsx` | 53 | `}` | registro de âncoras de rolagem para linhas da transcrição | U | N |
| `packages/tui/src/routes/session/anchors.ts` | 85 | `}` | identidade e posição de âncoras de rolagem na transcrição | U | N |
| `packages/tui/src/routes/session/composer/context.ts` | 24 | `}` | contexto e tipos das abas do composer | U | N |
| `packages/tui/src/routes/session/composer/index.tsx` | 143 | `}` | painel composer com abas de subagentes, shell, scripts e terminais | U | N |
| `packages/tui/src/routes/session/composer/scripts-tab.tsx` | 166 | `}` | aba de scripts em execução com cancelamento de job | X,U | N |
| `packages/tui/src/routes/session/composer/shell-tab.tsx` | 149 | `}` | aba de comandos de shell em execução, saída e kill | X,U | N |
| `packages/tui/src/routes/session/composer/subagents-tab.tsx` | 264 | `}` | aba de subagentes com filtro ativo/inativo, navegação e interrupção | X,L | S |
| `packages/tui/src/routes/session/composer/tabs.ts` | 91 | `}` | contagem de trabalho em execução e abas do composer | X,U | N |
| `packages/tui/src/routes/session/composer/terminals-tab.tsx` | 114 | `}` | aba de terminais da sessão | U | N |
| `packages/tui/src/routes/session/dialog-execute.tsx` | 276 | `}` | diálogo de detalhes do execute: código, saída e cópia | X,U | N |
| `packages/tui/src/routes/session/dialog-fork.tsx` | 87 | `}` | bifurca sessão antes de uma mensagem e leva o prompt junto | S,P | S |
| `packages/tui/src/routes/session/dialog-message.tsx` | 89 | `}` | ações da mensagem: revert, cópia e fork | S | S |
| `packages/tui/src/routes/session/dialog-timeline.tsx` | 43 | `}` | linha do tempo de mensagens do usuário para pular ou abrir ações | U | N |
| `packages/tui/src/routes/session/form.tsx` | 1177 | `}` | formulário de respostas do agente: campos condicionais, rascunhos e envio | T,S,U | S |
| `packages/tui/src/routes/session/group-view.tsx` | 407 | `}` | renderiza grupos de exploração, pensamento e instruções | U | N |
| `packages/tui/src/routes/session/grouping/session.ts` | 184 | `}` | projeção de entradas da sessão em grupos e partes pendentes | U,P | S |
| `packages/tui/src/routes/session/grouping/tree.ts` | 111 | `}` | árvore genérica de grupos com merge e split por folhas | U | N |
| `packages/tui/src/routes/session/history.ts` | 59 | `}` | paginação de histórico com uma carga por vez e scroll pendente | L,U | S |
| `packages/tui/src/routes/session/index.tsx` | 3922 | `}` | tela principal da sessão: transcrição, comandos, composer, prompts e exportação | U,L,S,C,T,M | S |
| `packages/tui/src/routes/session/location-missing.tsx` | 81 | `}` | recuperação de sessão cujo diretório sumiu, com mover a sessão | S | S |
| `packages/tui/src/routes/session/message-navigation.ts` | 48 | `}` | cálculo de navegação entre mensagens da transcrição | U | N |
| `packages/tui/src/routes/session/message-parts.tsx` | 322 | `}` | partes de mensagem: raciocínio, texto e linha de ferramenta | U | N |
| `packages/tui/src/routes/session/mount-budget.ts` | 38 | `}` | orçamento de montagem do transcript por entradas renderizadas | U | N |
| `packages/tui/src/routes/session/permission.tsx` | 622 | `}` | prompt de permissão: once, always, reject e motivo | S | S |
| `packages/tui/src/routes/session/render-context.tsx` | 44 | `}` | contexto Solid da sessão: largura, modos e ids de grupo | U | N |
| `packages/tui/src/routes/session/rows.ts` | 493 | `}` | reduz mensagens a linhas da transcrição, turnos e cache | L,C | S |
| `packages/tui/src/routes/session/sidebar.tsx` | 80 | `}` | barra lateral da sessão com título e slots | U | N |
| `packages/tui/src/routes/session/thinking-syntax.ts` | 8 | `}` | estilo de sintaxe do raciocínio | U | N |
| `packages/tui/src/runtime.tsx` | 1 | `export { abbreviateHome } from "./util/p` | reexporta abbreviateHome | U | N |
| `packages/tui/src/simulation/semantics.ts` | 12 | `export const SimulationSemantics = { bin` | liga definição semântica de simulação aos renderables | U | N |
| `packages/tui/src/theme/color.ts` | 48 | `}` | conversão ANSI para RGBA e mistura de cores | U | N |
| `packages/tui/src/theme/component.ts` | 51 | `export type ComponentTheme = ResolvedThe` | view de tema por componente com superfícies em cache | U | N |
| `packages/tui/src/theme/discovery.ts` | 21 | `}` | lê temas JSON de diretórios de configuração | U | N |
| `packages/tui/src/theme/index.ts` | 109 | `}` | registro de temas padrão, customizados e do sistema | U | N |
| `packages/tui/src/theme/resolve.ts` | 53 | `}` | resolve referências de cor de tema, com detecção de ciclo | U | N |
| `packages/tui/src/theme/system.ts` | 144 | `}` | gera tema a partir das cores do terminal | U | N |
| `packages/tui/src/theme/v1.ts` | 70 | `}` | lista dos temas padrão e tipos de tema v1 | U | N |
| `packages/tui/src/ui/animation.ts` | 235 | `}` | animação spring e tween num clock compartilhado do renderer | U | N |
| `packages/tui/src/ui/border.ts` | 21 | `}` | caracteres de borda de painéis | U | N |
| `packages/tui/src/ui/dialog-alert.tsx` | 51 | `}` | diálogo de alerta com confirmação | U | N |
| `packages/tui/src/ui/dialog-confirm.tsx` | 62 | `}` | diálogo de confirmação com botões | U | N |
| `packages/tui/src/ui/dialog-export-options.tsx` | 316 | `}` | opções de exportação: formato, raciocínio, ferramentas, sanitizar | S | S |
| `packages/tui/src/ui/dialog-export-result.tsx` | 84 | `})` | resultado de exportação com copiar caminho | U | N |
| `packages/tui/src/ui/dialog-help.tsx` | 40 | `}` | ajuda com atalho para a paleta de comandos | U | N |
| `packages/tui/src/ui/dialog-prompt.tsx` | 180 | `}` | prompt de texto com estado busy e ações | U | N |
| `packages/tui/src/ui/dialog-select.tsx` | 1006 | `}` | seletor de lista com busca, ações e atalhos | U | N |
| `packages/tui/src/ui/dialog.tsx` | 560 | `}` | Diálogos e rodapé de ações do TUI | U | N |
| `packages/tui/src/ui/file-path.tsx` | 112 | `}` | Caminho truncado no TUI | U | N |
| `packages/tui/src/ui/layout.ts` | 26 | `}` | Larguras da barra de sessão | U | N |
| `packages/tui/src/ui/link.tsx` | 51 | `}` | Link clicável no TUI | U | N |
| `packages/tui/src/ui/one-cell-motion.ts` | 111 | `export const SEED_MONO: OneCellMotion =` | Animações de uma célula para o spinner | U | N |
| `packages/tui/src/ui/pane-resize-handle.tsx` | 33 | `}` | Alça de redimensionar painel | U | N |
| `packages/tui/src/ui/pane-resize.ts` | 76 | `}` | Estado de redimensionar painel | U | N |
| `packages/tui/src/ui/select-controller.ts` | 45 | `}` | Seleção e janela de lista | U | N |
| `packages/tui/src/ui/session-link.ts` | 92 | `}` | Links de sessão no Markdown do TUI | U | N |
| `packages/tui/src/ui/spinner.ts` | 368 | `}` | Animação de scanner Knight Rider no TUI | U | N |
| `packages/tui/src/ui/subcell.ts` | 37 | `}` | Glifos de octante para animações | U | N |
| `packages/tui/src/ui/toast.tsx` | 222 | `}` | Notificações toast com fila | U | N |
| `packages/tui/src/ui/working-directory-actions.tsx` | 66 | `}` | Menu de ações do diretório de trabalho | U | N |
| `packages/tui/src/util/collapse-tool-output.ts` | 95 | `}` | Colapsa saída de ferramenta para exibição | T | S |
| `packages/tui/src/util/config-directories.ts` | 45 | `}` | Lista diretórios de config por ancestrais | X | N |
| `packages/tui/src/util/connected-provider.ts` | 15 | `}` | Detecta provedor conectado | M | N |
| `packages/tui/src/util/delayed-presence.ts` | 34 | `}` | Presença com atraso para evitar piscar | U | N |
| `packages/tui/src/util/diff.ts` | 84 | `}` | Divide patch em blocos para exibição | U | N |
| `packages/tui/src/util/error-details.ts` | 21 | `}` | Monta prompt para investigar falha de componente | P | S |
| `packages/tui/src/util/error.ts` | 141 | `}` | Mensagens de erro de CLI e configuração | U | N |
| `packages/tui/src/util/filetype.ts` | 135 | `}` | Mapa de extensão para linguagem | U | N |
| `packages/tui/src/util/form.ts` | 146 | `}` | Formulário de respostas com validação | T | S |
| `packages/tui/src/util/highlights.ts` | 51 | `}` | Decide exibir destaques da versão | U | N |
| `packages/tui/src/util/locale.ts` | 81 | `export * as Locale from "./locale"` | Formatação e truncamento de texto | U | N |
| `packages/tui/src/util/marquee.ts` | 51 | `}` | Texto rolante do TUI | U | N |
| `packages/tui/src/util/media.ts` | 43 | `}` | Cache de bytes de mídia lidos do servidor | U | N |
| `packages/tui/src/util/model.ts` | 33 | `}` | Converte e formata referência de modelo | M | N |
| `packages/tui/src/util/path-format.ts` | 37 | `}` | Formata caminho relativo ao diretório base | U | N |
| `packages/tui/src/util/path.ts` | 12 | `}` | Normaliza caminho no Windows | U | N |
| `packages/tui/src/util/permission.ts` | 188 | `}` | Apresenta pedido de permissão por ferramenta | T,L | S |
| `packages/tui/src/util/persistence.ts` | 42 | `}` | Leitura e escrita de JSON, com escrita atômica | S | S |
| `packages/tui/src/util/presentation.ts` | 42 | `}` | Cartão de logotipo ao fechar o TUI | U | N |
| `packages/tui/src/util/project.ts` | 7 | `}` | Nome de projeto para exibição | U | N |
| `packages/tui/src/util/record.ts` | 3 | `}` | Guarda de tipo registro | U | N |
| `packages/tui/src/util/renderer.ts` | 15 | `}` | Título do terminal sanitizado | U | N |
| `packages/tui/src/util/scroll.ts` | 29 | `}` | Aceleração de rolagem | U | N |
| `packages/tui/src/util/selection.ts` | 103 | `export * as Selection from "./selection"` | Copiar seleção e atalhos de seleção | U | N |
| `packages/tui/src/util/session.ts` | 103 | `}` | Árvore de sessões, uso de contexto e jobs | C | S |
| `packages/tui/src/util/signal.ts` | 49 | `}` | Debounce e fade de sinal | U | N |
| `packages/tui/src/util/single-flight.ts` | 12 | `}` | Evita chamada concorrente duplicada por chave | L | S |
| `packages/tui/src/util/string-width.bun.ts` | 1 | `export const stringWidth = Bun.stringWid` | Largura de texto via Bun | U | N |
| `packages/tui/src/util/string-width.node.ts` | 26 | `}` | Largura de texto em Node | U | N |
| `packages/tui/src/util/string-width.ts` | 1 | `export { stringWidth } from "#string-wid` | Reexporta largura de texto | U | N |
| `packages/tui/src/util/system.ts` | 23 | `}` | Descrição de SO e terminal | U | N |
| `packages/tui/src/util/todo.ts` | 43 | `}` | Lista de tarefas derivada de todowrite | T | S |
| `packages/tui/src/util/tool-display.ts` | 70 | `import { isRecord } from "./record"` | Nomes e resumos de ferramentas para exibição | U | N |
| `packages/tui/src/util/usage-limits.ts` | 152 | `}` | Limites de uso e nível de saldo do modelo | C | S |
| `packages/tui/src/util/watch.ts` | 24 | `}` | Observa arquivos sem derrubar o TUI | U | N |
