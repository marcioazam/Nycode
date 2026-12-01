# Leitura integral: packages-gui-plugins

OpenCode `fc31a485`. 395/395 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (220)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/gui-plugins/src/browser/activation-delay.ts:5-134` | \[S\] Proteção contra clique/janela enganosa: controles de prompts exigem press trusted ≥500 ms após aparecer; held bloqueia todo clique/submit/Escape enquanto a aba é trazida à frente — análogo a aprovação/anti-confusão em harness. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/agent-rendering.ts:4-61` | \[L,U\] Gerencia quando a página fica "acordada" para comandos do agente: painting methods seguram frame, idle de 30 s re-liga throttling; mecanismo de economia de recursos por sessão de agente. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/analysis.ts:45-260` | \[T,P\] Limita e recorta saída de ferramentas de análise de browser para o modelo: nomes de eventos/funções cortados em 2048 chars, URLs em 100000, resultados com limit=100 e mensagens de erro que instruem o modelo a usar fileID/object id corretos em vez de re-capturar. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/artifact-link.ts:9-68` | \[S\] Validação estrita de origem e caminho para converter links de artefato em grants oc-preview://: compara path como escrito (sem normalização de URL que apagaria ..), rejeita userinfo/query/fragment e só aceita o route exato do servidor — previne que página injetada escolha seletor de API. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/capture.ts:4-158` | \[T\] Impõe limites de tamanho e prazo em capturas de tela do browser: 16 MP / 16384 px por aresta, deadlines de 2500 ms (viewport) e 15000 ms (página inteira), e mensagens ao modelo explicando causa e não repetir captura. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/cdp.ts:71-97` | \[T,L\] Erros de cancelamento/timeout das operações CDP são mensagens acionáveis ao modelo ("não repita sem inspecionar a aba"; timeout com instrução de verificar navegação) e waitFor corre cada check contra o deadline restante. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/chromium.ts:104-107,2586-2615,2617-2638,2640-2700` | \[T\] Validação/reparo de input no renderer: fill detecta o tipo de campo e instrui o formato correto para date/time; select valida valores contra option.value; key rejeita modificadores/chaves desconhecidos com lista de suportadas. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/chromium.ts:1661-1676` | \[T\] Comandos carregam target/generation: se o documento ou o alvo mudou enquanto a permissão pendia, a ação não executa e o erro diz ao modelo para tirar snapshot novo — guard TOCTOU para refs de elementos. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/chromium.ts:1694-1703` | \[T\] Todo resultado de tool do browser passa por result(): valor é serializado como JSON e rejeitado acima de 512000 caracteres com mensagem instruindo a reduzir escopo ("repeating the same request will not reduce its output"). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/chromium.ts:2164-2174` | \[T\] Ref inválida ou de outra aba gera staleRef com instrução concreta ("Call browser.snapshot({tabID}) and use a ref from the current document") — erro orienta o retry correto do agente. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/chromium.ts:219-238` | \[T\] runStopError produz mensagens por motivo de parada (diálogo aberto, cancelado, aba fechada) cada uma com a próxima ação que o modelo deve tomar (inspecionar browser.dialog, browser.tabs.list). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/chromium.ts:2384-2461` | \[T,P\] Screenshot redimensiona para maxWidth (default 2000px), limita a 16 megapixels, escolhe jpeg quality 80 por padrão e reusa o frame se couber em Browser.MAX\_FILE\_BYTES — reduz tokens de imagem enviados ao modelo. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/chromium.ts:2702-2752` | \[T\] browser.snapshot usa a árvore AX (Accessibility.getFullAXTree) com depth, maxLines, maxChars e interactive para truncar a árvore antes de enviar; campos sensíveis (senhas) têm valor omitido via readableField fail-closed; geração do documento checada antes/depois. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/chromium.ts:295-310,851-854,1615-1636,2222-2227` | \[S\] Segurança: todo comando do agente passa por execute()/perform() que recusa páginas/frames de extensões (agentRefusal, extensionFrameRefusal), impõe passkey gating (restrictPasskeys, guardWebAuthn) e valida input por hit-test do compositor antes de despachar eventos. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/chromium.ts:76-84,133-192` | \[S\] Leitura de cookies Chromium: filtro WELL\_FORMED por tipos SQLite, query keep(host) que só descriptografa hosts escolhidos, e contagem separada de protected (app-bound v20), failed e skipped (CHIPS) — minimiza exposição de segredos e dá visibilidade do que não importa. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/comment.ts:28-98` | \[P\] commentNote/pageNote/subject constroem a nota do composer que vira contexto do modelo: strings vindas da página são JSON.stringifyadas e texto cortado em 80 chars para "read as data, not as part of the user's request" (mitigação de injeção); selector \>2000 vira vazio. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/diagnostics-machine.ts:495-522` | \[T,S\] trimHeaders limita headers a 100 entradas, nomes a 2048 chars, valores a 2000 chars e total a 16000 chars, marcando truncated; headers cookie, set-cookie, authorization, proxy-authorization são substituídos por \<redacted\> — redige segredos antes de exibir ao modelo. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/diagnostics-machine.ts:8-14` | \[T\] Constantes de retenção: MAX\_RETAINED\_REQUESTS=500, MAX\_STASHED\_CHAINS=128, MAX\_WIRE\_QUEUE=16; postData cortado em 20\_000 chars (linha 372), url em 16\_384 (linhas 106,125), failure em 2\_048 (linha 447). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/diagnostics.ts:103-147` | \[T\] Filtra eventos de console/exceções vindos de extensões do browser (extensionSource) para não poluir o diagnóstico do agente. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/diagnostics.ts:240-258` | \[T\] console e network.list aplicam bounded() que limita a 100 itens e ao teto Browser.MAX\_TEXT de JSON serializado, reportando truncated/dropped. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/diagnostics.ts:33-53` | \[T\] add corta texto de console em 2\_000 chars e reescreve URLs oc-preview:// antes de entregar ao agente; buffer de mensagens limitado a 500 com droppedMessages. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/dialog-machine.ts:114-160` | \[L\] Diálogo JS aberto interrompe todos os runs do agente exceto dialog (abort salvo navigate), recusa novos runs com dialog-open, e a primeira resposta (usuário ou agente) vence por revision — impede que a página trave o loop do agente. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/dialog-machine.ts:122-124,256-264` | \[S\] REPEAT\_DIALOG\_MS=1000 marca diálogos repetidos e suppressed faz o gate dispensar sozinho diálogos alert/confirm/prompt de um documento — proteção contra loop de diálogos da página. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/disk/contained-file.ts:9-38` | \[S\] openContained rejeita path absoluto, .., segmentos vazios, device names Windows, exige realpath dentro do root e abre com O\_NOFOLLOW; verifica nome físico via fd antes de autorizar leitura. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/disk/preview-scope.ts:48-90` | \[S\] previewRoot gera id opaco (sha256 de path+dev+ino+birthtime) e openPreviewFile revalida o grant antes e depois de abrir o arquivo, retornando denied se o root mudou. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/disk/preview-scope.ts:9-45` | \[S\] previewAllowed bloqueia traversal (.., .), drive letters, chars de controle, diretórios home (Desktop/Documents/Downloads/AppData/Library), arquivos ocultos e extensões de chave/segredo (.pem, .key, id\_rsa, credentials, secrets.\*). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/errors.ts:138-170` | \[T\] browserFailure sanitiza detalhe do erro (máx. 400 chars, mensagem final 2048), oculta URLs oc-preview: e adiciona hints por ERR\_\* (ex.: não contornar certificado TLS); códigos staleRef/documentChanged orientam refresh de refs. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/errors.ts:99-136` | \[T\] protocolError classifica falhas CDP por tipo (file-input, function, detached, changed, unsupported) e devolve mensagem de recuperação específica orientando browser.snapshot/browser.frames — erro vira instrução acionável ao agente. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/field-value.ts:34-59` | \[S\] readableField decide se o snapshot pode imprimir o valor de um campo: mascara password/file, maxLength==1 (OTP), autocomplete current-password/one-time-code/cc-\* e regex de palavras secretas em labels/toggles — evita vazar segredos ao contexto do modelo. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/file-choosers.ts:9-17` | \[S\] Quando o dono da atividade é o agente, Page.setInterceptFileChooserDialog({enabled, cancel:true}) bloqueia o seletor nativo de arquivos e redireciona para browser.files.upload — impede diálogo modal que travaria o agente. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/files.ts:26-68` | \[S\] Diretório de capturas em tmpdir com mode 0o700 e arquivos 0o600; save rejeita dados \> Browser.MAX\_FILE\_BYTES (5 MiB) com mensagem orientando reduzir captura. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/files.ts:80-117` | \[T,S\] get/transfer validam estado do arquivo e checam que todos os resources do capture ainda constam em authorized antes de exportar bytes — revalidação de permissão na hora do envio ao servidor. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/history/ipc.ts:6-44` | \[S\] Limites de entrada do histórico: url até 16384, título até 2048, query até 2048, limit inteiro de 1 a 20. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/ipc.ts:109-168` | \[S\] modelo tipado de prompt pendente por aba: dialog/leave/permission/auth/system, com remember kept\|session\|none e credenciais de sign-in enviadas só ao Chromium; dismiss aplica o default da página. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/ipc.ts:63-76` | \[S\] RefusalNotice distingue recusa de passkey em aba do agente (browser.passkey.agent) de aba do usuário, e limita textos de destino a 2048/16384 chars. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/ipc.ts:91-95` | \[S\] limites fixos para texto vindo da página (PROMPT\_TEXT\_MAX=2000, SIGN\_IN\_TEXT\_MAX=1024) e para campos de formulário, impedindo prompts com payload ilimitado. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/jobs-machine.ts:113-131` | \[S\] job destrutivo (clear) passa por confirm antes de rodar; respostas de attempts antigos são descartadas por token de attempt. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/jobs-machine.ts:85-94` | \[L\] tabela de timeout por tipo de job (import-browser 300s, install-store 120s, clear 60s etc.) com abort do attempt e outcome error/timed-out. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/keys.ts:11-20` | \[S\] agentKeyRefusal bloqueia chords de clipboard/menu de contexto vindos de input sintético do agente, com mensagem corretiva apontando fill/type/evaluate. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/keys.ts:6-8` | \[S\] hardwareInput só encaminha atalho de página se \_modifiers vier do Blink (bit kFromDebugger ausente); proveniência faltante nunca repassa atalho ao app. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/lighthouse.ts:62-71` | \[T\] snapshot do Lighthouse restrito a accessibility/seo/best-practices, formFactor desktop, storage reset desligado e sem screenshot full-page — saída enxuta para o modelo. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/lighthouse.ts:73-87` | \[T\] falhas filtradas por score \< 1 e truncadas em 100 itens; erro orienta o agente a não repetir a auditoria inalterada. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/machine.ts:136-137` | \[L\] prompts da pessoa rastreados por inbox id com delivery steer\|queue; só prompt queued reabre pane "dismissed" e zera shown. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/machine.ts:139-143` | \[S\] aba revelada pelo agente tem guarda de input: página oculta e sem foco até reveal.drawn→reveal.elapsed, impedindo que tecla já em trânsito caia na página errada. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/machine.ts:146-155` | \[S\] show request do agente fica "held" no máximo HELD\_REQUEST\_TTL\_MS=5s esperando strip+inventário, depois é descartado; request novo substitui o anterior. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/machine.ts:3-14` | \[L\] constantes de retry: REGISTER\_TIMEOUT\_MS=20s, backoff exponencial 1s→30s, PENDING\_RETRIES=4 antes de declarar sessão indisponível. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/media-gate.ts:30-131` | \[S\] Wrapper de getUserMedia via CDP binding segura a chamada até o pane decidir por origem/frame/kinds; contexto desconhecido é recusado (fail-closed). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/model.ts:805-835` | \[L,X\] ready() garante que o attachment do browser está concluído antes do prompt sair, para que o primeiro passo da sessão já liste as browser tools; espera limitada pelo signal do host. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/native-page-menu.ts:106-148` | \[S\] Menu de contexto valida file: URLs com workspaceFile+fileRoots antes de abrir, e "save image" só grava bytes já carregados pelo frame via CDP — sem fetch privilegiado de endereço arbitrário. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/navigation-deadline.ts:1-20` | \[T,L\] Comandos de navegação do browser abortam após NAVIGATION\_DEADLINE\_MS=15s com erro orientado ao agente ("Reload the tab and inspect it before retrying"), sem retry automático. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/network.ts:74-140` | \[S\] fetchIcon busca favicon com credentials:"omit", sem cookies de sessão, timeout 5s e teto MAX\_ICON\_BYTES=256KB; URL vem da página, então fetch é limitado e não credenciado. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/notice-actions.ts:4-52` | \[S\] Avisos de recusa usam token UUID de uso único e expiram em 60s, degradando ação "open" externa para "copy"; destino validado por externalTarget antes de abrir app. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/overlay-machine.ts:82-107` | \[P,X\] Efeitos attach-comment/attach-note enviam comentário do usuário sobre elemento ou página ao session, com flag send (Mod+Enter envia já); mecanismo de injetar anotação do usuário no contexto do agente a partir do browser. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/page-log.ts:54-96` | \[S\] logOrigin reduz qualquer URL a scheme+host+port ou categoria (file/preview/artifact), nunca path/query/credenciais — higiene para logs que viram bug reports. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/page-menu.ts:6-19` | \[S\] menuAddress impede que links file: crus ganhem grant de preview: só documentos do próprio binding oferecem seus arquivos, via display address. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/page-prompts.ts:316-322` | \[T,S\] Chave de prompt separa pedidos do agente (\nagent) dos do usuário e remember é forçado a "none" para agente: resposta do agente nunca é persistida nem agrupada com a decisão do usuário. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/page-prompts.ts:38-39` | \[L\] AGENT\_PROMPT\_WAIT\_MS = 20\_000: pedido de permissão vindo de comando do agente ganha deadline próprio; expirado, a página recebe "não" em vez de travar o script. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/page-prompts.ts:503-509` | \[S\] Um "allow" do usuário com item.agent não grava decisão (decisionLife/sites.keep ignorados): permissão concedida durante comando do agente vale só para aquele pedido. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/page-prompts.ts:561-577` | \[S\] leave() prova beforeunload carregando about:blank com corrida de 3s (LEAVE\_PROBE\_MS) e estado quiet; handler que trava é abandonado e a aba fecha. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/page-prompts.ts:582-590` | \[L,S\] agentWait/interruptAgent: um prompt de autenticação ou sistema aparecendo durante comando do agente rejeita o comando em andamento com erro signInRequired que instrui o agente a pedir login ao usuário. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/pane-machine.ts:325-348` | \[L,S\] Fechamento da binding aborta todos os requests do agente (abort-requests), libera páginas e publica estado final antes do teardown — nada fica pendurado. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/pane-machine.ts:641-643` | \[T,S\] selectInventory(state, "agent") reporta agentTabID como aba focada em vez da focusedTabID do usuário: o inventário visto pelo agente difere do da janela. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/pane.ts:1103-1137` | \[T,S\] execute centraliza comandos do agente: rollback desfaz aba criada quando o primeiro load falha de forma que não a mantém, e stillLoading devolve erro com tabID reutilizável e instrução explícita de não reabrir o endereço. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/pane.ts:1155-1158,1273-1278` | \[T\] Erros devolvidos ao agente são instruções acionáveis: comando cancelado pede para não repetir ação mutante sem inspecionar; tabID inválido manda chamar browser.tabs.list e usar ID existente. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/pane.ts:333-340` | \[L\] reply com fallback invalidReply quando o servidor rejeita resultado válido por rpc.invalid\_input/SchemaError: o request é encerrado, nunca reexecutado. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/pane.ts:346-359` | \[L\] sendState retenta o envio do inventário com Schedule.exponential("250 millis") até spaced("10 seconds"), exceto unavailable/invalid\_input, garantindo que o servidor conheça todo tabID antes dos resultados. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/pane.ts:438-457` | \[L\] No attach, se o Location ainda carrega plugins, repete plugin.list a cada 100ms por até 10s e só então tenta o attach de novo; evita falhar numa janela de cold start. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/pane.ts:906-912,1150` | \[S\] waitForFilters/restrictPasskeys: página espera content filters (perfil) ou cópia de sign-ins (partição remota) antes de carregar; todo acesso do agente a uma aba restringe passkeys do grupo dela. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/panel.tsx:393-407` | \[S\] revealGuard: quando um pedido do agente revela uma aba, a página fica oculta e as barras/dialogs não aceitam clique ou tecla até o guard terminar, impedindo que input do usuário seja desviado para o agente durante a transição. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/panel.tsx:511-540,1586-1588,1656-1658` | \[X,P\] Comentários e notas da página anexam ao composer do agente um ComposerNote com ref/selector/label/role/name/text do elemento ou título+URL da página, com send opcional — anotação de elemento vira contexto estruturado para o modelo; o editor oferece busca de arquivos por @. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/passkey-groups.ts:8-33` | \[S\] Grupos de abas por window.opener: uma vez que o agente dirige uma aba, todo o grupo (incluindo pop-ups futuros) recusa passkeys no processo do browser — contenção de credenciais contra páginas scriptáveis entre si. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/picker-machine.ts:61-63,122-142` | \[X\] PickedElement (ref, selector, label, role, name, text, rect) é o payload que alimenta a anotação de elemento do composer; máquina de estados com números de tentativa e timeouts (arming 2s, describing 5s, flashing 1.5s) descarta respostas stale. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/plugin-tabs.ts:5-25` | \[S\] Grants de abas de plugin mantidos em main, fora do inventário público: um handle só resolve depois de settled() (ready) e com owner+id corretos, e input durante o load remove o grant permanentemente. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/policy.ts:119-177` | \[S\] agentDriven/recordPageInput/createdActivity/downloadOwner rastreiam proveniência agente-vs-pessoa por aba (incluindo pop-ups via childActivity): permissões, passkeys, diálogos nativos e downloads de extensões ficam restritos enquanto o agente dirige a aba, e restrições sobrevivem a takeover humano. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/policy.ts:69-82,187-202,216-222,303-336` | \[S\] Política central do browser embutido: fileURLWithin limita file:// às raízes do workspace, agentRefusal/agentFrames/agentFrame recusam leitura e input do agente em páginas e frames de extensão (privilégios da extensão), e inputDocument só aceita documentos web/preview/file seguros — modelo de allowlist fail-closed para ferramentas do agente. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/preview.ts:6-40` | \[S\] Endereços file: nunca viram origem nativa do Chromium: são reescritos para o scheme oc-preview:// somente dentro das raízes permitidas, e previewResource só aceita recursos cujo initiator é a própria origem preview (inclusive workers). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/api.ts:100-106` | \[S\] allowed() barra chamada e subscrição por versão de manifest e permissões declaradas — trust check central antes de todo método de extensão. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/api.ts:51-66` | \[T,X\] apiReply devolve erros como dado {ok,message} sem vazar canal IPC; method() decodifica argumentos por Schema na borda — rejeita input inválido antes do handler. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/cookies.ts:57-66` | \[S\] canSeeCookie exige host permission cobrindo domínio+path do cookie (http e https), e reachable/cookies.set/cookies.remove recusam URL e cookie fora do escopo — fecha o bypass de domínio pai do Chrome. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/event-page.ts:34-68` | \[S\] Probe de wake usa WebContentsView sandboxed (sandbox, contextIsolation, sem node/devtools, navegação e popups negados) executando queries fixas na origem da extensão. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/host.ts:133-167` | \[S\] frameContext/watch só respondem frames cuja URL é página da extensão e cujo sender pertence à sessão do perfil; workers só por scope chrome-extension://. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/host.ts:82-101` | \[S\] Toda chamada IPC passa por call(): contexto só existe para chrome-extension:// da sessão, e o nome do método precisa estar em methods e passar em allowed(). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/match-pattern.ts:72-98` | \[S\] globMatch implementa \* com backtracking linear (um passe, retorno só ao último \*), sem explosão exponencial para padrões vindos de extensão. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/permissions.ts:12-20` | \[S\] chrome.permissions só concede o que o manifest já declara; request responde true apenas para o já detido e remove não remove nada — sem escalada de privilégio. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/popup.ts:170-180` | \[S\] will-navigate/setWindowOpenHandler mantêm o popup confinado a páginas da própria extensão; qualquer outra URL vira aba da pane. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/popup.ts:82-92` | \[S\] Popup de extensão abre em WebContentsView com sandbox, contextIsolation, sem nodeIntegration/devtools/webviewTag. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/preload.js:103-162` | \[X\] clean() faz marshal de argumentos (ImageData→plano, sem funções/undefined) e callbacks recebem runtime.lastError sintético com log de lastError não lido. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/preload.js:19-46` | \[X\] Eventos têm token de deduplicação com ack (browser-extension:received:\<token\>) e retry de invoke até 200 tentativas enquanto handlers do worker sobem. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/resource.ts:10-35` | \[S\] extensionResource é ACL de web\_accessible\_resources: rejeita credenciais/porta, path com %/\/:/~/segmentos vazios ou sufixo ./espaço, e exige matches+resources do manifest. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/storage-sync.ts:50-72` | \[S\] Quotas e rate limit fiéis ao Chrome (QUOTA\_BYTES 102400, por item 8192, MAX\_ITEMS 512, 120/min e 1800/h de writes), com exceção para writes que só encolhem. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/styles.ts:103-150` | \[S\] Cada frame reautoriza na hora do runAt via ipc.handleOnce (senderFrame===frame, abort, tab ainda registrado); leitura de CSS é contida no pacote, limitada a 4 MiB com releitura limitada. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/styles.ts:26-34` | \[S\] canStyle só autoriza CSS em http(s) fora da origem do app, coberto por host permission ou por grant activeTab do mesmo origin do topo. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/tabs.ts:98-147` | \[S\] tabInfo/reveals/answerQuery escondem URL e título de abas sem permissão tabs/host match e de URLs file:/oc-preview:/blob: — inclusive em respostas de query. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extension-api/worker-events.ts:~1-35` | \[X\] workerQueue enfileira até 256 eventos por instalação em FIFO; cada tentativa tem 5 000 ms e a segunda usa fresh=true para reiniciar o worker. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extensions.ts:~1-40` | \[S\] extensionFiles só busca storage.sync em até 64 scripts de conteúdo, com 2 MiB por arquivo e 8 MiB no total. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extensions.ts:~150-175` | \[S\] within recusa caminho que sai da raiz do pacote, incluindo .., caminho absoluto e outro drive. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extensions.ts:~210-215` | \[T\] readIcon só lê ícone de até 65 536 bytes dentro do pacote. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extensions.ts:~300-320` | \[S\] parseCrx valida o cabeçalho CRX3 com até 1 MiB, confere a assinatura RSA ou EC P-256 e o id derivado da chave. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/extensions.ts:~380-420` | \[S\] entryPath recusa nomes de zip inseguros (.., drive, :, nome reservado do Windows); readZip limita a 10 000 entradas, 64 MiB por entrada e 256 MiB no total, e recusa symlink e entrada criptografada. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/filter-startup.ts:~1-50` | \[L\] createFilterGate tem orçamento único de 5 000 ms; a checagem começa em 50 ms, dobra até 500 ms e substitui a tentativa anterior do mesmo id. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/filter-startup.ts:~110-150` | \[L\] backgroundReady dá 500 ms ao probe JS do background e trata listener ausente como não aplicável, para não esperar contrato privado. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/firefox.ts:~20-45` | \[S\] readFirefoxCookies lê valores só dos hosts escolhidos, em lotes de 500 parâmetros SQL; a listagem de sites não lê valor. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/history.ts:~100-140` | \[T\] collect ordena por visitas e recência com pesos 100, 70, 50, 30 e 10 (4, 14, 31 e 90 dias), limita a MAX\_PAGES e aceita só http(s) de até MAX\_URL\_LENGTH. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/history.ts:~60-95` | \[T\] Valor de tipo errado vira zero ou vazio, e contagem acima de 10 000 000 é cortada, para que uma linha danificada não derrube a leitura. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/index.ts:~140-160` | \[S\] Perfil em persist:opencode-browser; cópias de bases de cookies vão a um diretório próprio e são varridas no início. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/index.ts:~290-330` | \[S\] load recusa extensão gerenciada cujo diretório não é o esperado ou cujo digest difere; apaga \_metadata antes de carregar, para não usar cache de regras em disco. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/index.ts:~400-440` | \[S\] approve confere o digest da cópia revisada antes de instalar; a revisão pendente é única e expira ao instalar outra ou remover. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/index.ts:~520-545` | \[S\] importFile recusa arquivo de cookies acima de 32 MiB antes de ler. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/install.ts:~12-40` | \[S\] download pede loja pelo session do perfil com redirect: manual, credentials: omit, 90 s e 128 MiB; cada redirect passa por storeRedirect. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/install.ts:~60-75` | \[S\] storeRedirect aceita redirect só para hosts de loja conhecidos, em https, sem usuário, senha ou porta. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/install.ts:~95-130` | \[S\] stageExtension e swapIn instalam em diretório de staging e guardam a cópia anterior como backup até o caller decidir; clearStaging limpa restos de uma parada. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/integrity.ts:~1-55` | \[S\] extensionDigest hashea o conteúdo (não mtime), com limite de 10 000 entradas, profundidade 64, 64 MiB por arquivo e 256 MiB no total; qualquer falha vira undefined. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/ipc.ts:~128-150` | \[T\] ImportResult separa skipped, protected e failed; failed com storage informa cookie que não persiste, para o usuário não achar que importou. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/ipc.ts:~50-75` | \[T\] Schemas de IPC com limites: textos de 64, 255 e 4096 caracteres, contagens inteiras não negativas e lista sites de até 100 000 entradas na importação. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/link-machine.ts:~60-100` | \[L\] reconcileCookie compara o estado das duas lojas com a base comum, sem prever eventos; eco de escrita e cookie de valor igual não geram leitura (settledChange). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/link.ts:~20-40` | \[C\] WRITE\_BATCH = 16 chaves ou escritas por vez, com turn() entre lotes, para não travar o processo principal na cópia inicial. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/link.ts:~200-215` | \[S\] read pede a loja só pelo endereço do site da chave (cookieScope) e nunca lista todos os cookies na sincronização. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/previews.ts:~1-60` | \[S\] Cada anexo de prévia ganha host aleatório, revogado com o anexo; falha de arquivo recusa a requisição sem jogar exceção no Electron. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/probe.ts:~1-40` | \[S\] cookiesPersist grava um cookie de prova de 600 s, faz flush e lê o SQLite para detectar que a chave de criptografia recusou; sem checagem, responde que persiste. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/range.ts:~1-14` | \[T\] previewRange aceita só bytes= simples, responde 416 fora do arquivo e 206 com Content-Range exato. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/review.ts:~10-45` | \[S\] reviewAccess lista permissões e sites separados; added traz só o que a revisão anterior não tinha. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/safari.ts:~1-70` | \[T\] Parser de binarycookies confere contagens e offsets contra o tamanho do arquivo e conta registro falho em vez de parar a leitura. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/serve.ts:~30-60` | \[S\] Artefato servido com CSP em sandbox, Connection-Allowlist, no-store, nosniff e Referrer-Policy no-referrer; sem repassar headers do servidor remoto. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/serve.ts:~75-90` | \[S\] Resposta remota é recusada se status, Content-Length ou Content-Range não baterem com o pedido de faixa. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/sites.ts:~1-35` | \[S\] cookieSite agrupa por domínio registrável com sufixos privados; a lista de sites lê só hosts, nunca nome nem valor, e siteFilter importa só os sites escolhidos. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/sources.ts:~380-420` | \[S\] readSourceHosts lê só hosts de cookies sem pedir chave nem descriptografar valores; readSource pede a chave só quando há leitura de valores. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/sources.ts:~430-470` | \[S\] chromiumKey no macOS usa /usr/bin/security com a conta e o serviço do Keychain; no Linux, v10 usa senha fixa e v11 usa o keyring. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profile/sources.ts:~540-585` | \[S\] run() executa helpers só por caminho absoluto, sem shell, com cwd no diretório do binário, stdin para entrada e timeout de 60 s. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profiling-machine.ts:1-60` | \[L\] Máquina de estados com um único dono de trace entre abas, tentativas numeradas e descarte de resultados obsoletos. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profiling.ts:~175-200` | \[T\] captureHeap descarta chunks acima de 128 MiB e falha com aviso em vez de devolver snapshot parcial. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profiling.ts:~230-260` | \[T\] json() descomprime gzip com maxOutputLength de 128 MiB e rejeita arquivo que não seja JSON, orientando a escolher o fileID certo. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profiling.ts:~40-55` | \[T\] Mensagens de recusa dizem ao agente qual chamada usar a seguir e proíbem repetir a mesma captura sem mudança. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/profiling.ts:~60-100` | \[S\] exportTrace restringe o trace ao pid do renderer e aplica o limite de 64 MiB, com a exportação marcada como incompleta quando há perda de dados. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/prompt-gate.ts:~1-40` | \[X\] attachesUnopened só faz a sessão esperar anexação do desktop quando a sessão está em execução e nenhum desktop segura o navegador. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/prompt-keys.ts:~40-110` | \[S\] promptKeyOwner classifica cada tecla durante um prompt modal como prompt, campo, janela, saída, bloqueada ou app, com tratamento de AltGr e IME. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/prompt-machine.ts:~225-242` | \[S\] promptText remove controles de bidi e de controle C0/C1 e corta o texto da página em max caracteres. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/prompt-machine.ts:~60-110` | \[L\] transitionPrompts deduplica pedidos com a mesma chave e encerra itens por navegação; a intenção do usuário vale por INTENT\_MS = 10 000 ms. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/prompts.tsx:~330-345` | \[S\] Formulário de login HTTP mantém usuário e senha só no estado do formulário e os limpa ao enviar; limite SIGN\_IN\_TEXT\_MAX. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/refs.ts:~17-40` | \[T\] documentRefs limita a 10 000 refs e remove as mais antigas, mantendo os mapas inversos coerentes. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/refusal-notice.ts:~1-10` | \[S\] Listas de esquemas: 19 apps permitidos, 5 de editores só na página e 18 negados (http, file, javascript, data etc.). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/refusal-notice.ts:~12-35` | \[S\] externalTarget recusa valor com mais de 2048 caracteres, controles, codificação de controle, credenciais e espaços nas pontas; abre só se o alvo tiver até 200 caracteres ASCII imprimíveis. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/refusal-notice.ts:~50-70` | \[S\] navigationNotice força copy para agente e para editor sem gesto do usuário. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/remote-preview.ts:~10-45` | \[S\] Leitura remota sem repassar headers da página, com redirect: "error", accept-encoding: identity, timeout de 15 s e abort ao revogar o anexo. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/renderer.tsx:~150-175` | \[X\] Carga preguiçosa do modelo com BROWSER\_MODEL\_LOAD\_TIMEOUT\_MS; o gate de prompt espera o modelo só quando a sessão pode anexar. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/restore.ts:~10-22` | \[S\] restoredActivity mantém abas dirigidas pelo agente como do agente após reinício, até o usuário assumir o controle. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/session-guard.ts:n/d-n/d` | \[S\] política da sessão: permissões negadas por padrão, certificado de cliente sempre recusado, navegação file: negada em todo frame, pop-up negado por setWindowOpenHandler. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/settings-view.ts:n/d-n/d` | \[S\] extensão carregada de pasta local recebe aviso de fonte não revisada; trecho de acesso mais amplo (todos os sites) é dito primeiro. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/site-auth.ts:n/d-n/d` | \[S\] desafio HTTP de autenticação só pede senha para a origem do topo ou da navegação pendente; no máximo 3 pedidos por site e esquema por visita (MAX\_SIGN\_IN\_ATTEMPTS); site recusado não pergunta de novo; proxy vai ao seu handler. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/site-machine.ts:n/d-n/d` | \[L\] leitura de cookies do site com timeout de 5000 ms; limpeza com timeout de 35000 ms (espera a página recarregar); resultado de tentativa antiga é descartado. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/site-permissions.ts:n/d-n/d` | \[S\] só 5 recursos de página (câmera, microfone, localização, notificações, leitura da área de transferência); aba dirigida pelo agente nunca usa a permissão que o usuário deu ao site; origem opaca ou embutida de outra origem é bloqueada. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/snapshot.ts:n/d-n/d` | \[P,T\] snapshot de acessibilidade com teto de 20000 caracteres (maxChars) e de linhas; títulos e texto ocupam até 1/4 do orçamento; nós omitidos viram rodapé com contagem e 'use find'; valor de campo só sai se legível. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/system-media.ts:n/d-n/d` | \[S\] câmera e microfone só chegam ao sistema depois de clique do usuário em Permitir; decisão por passo (recusar, bloquear, perguntar, conceder) a partir do acesso do sistema e da decisão do site. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/webauthn-gate.ts:n/d-n/d` | \[S\] recusa passkey/WebAuthn: wrapper na página responde NotAllowedError de imediato e, no processo, WebAuthn.enable com enableUI false sem autenticador; mensagem de recusa dita ao agente. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/window-open.ts:n/d-n/d` | \[S\] pop-up sem gesto do usuário é bloqueado; agente nunca herda o gesto do usuário; link de artefato vira aviso; aba sem documento fecha só se aberta pela página e do usuário. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/wire.ts:n/d-n/d` | \[S\] saída validada por Schema antes de ir ao modelo; erro de codificação não ecoa diagnóstico (pode ter texto de página). Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/workspace-file.ts:n/d-n/d` | \[S\] arquivo do workspace é reaberto com realpath e caminho contido em cada fronteira; falha vira 'sem grant'. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/browser/workspace-pages.ts:n/d-n/d` | \[S\] grant de preview por documento e host; recarga substitui o grant anterior; diretório local fixado por identidade; dispose libera todos. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/btw/machine.ts:n/d-n/d` | \[L\] pergunta lateral com timeout de 300000 ms; resposta sem texto vira falha reenviável, não resposta vazia; resultado de tentativa antiga é descartado. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/btw/model.ts:n/d-n/d` | \[P,T,L\] a pergunta lateral envia instruções fixas (sem ferramentas, sem ações) antes da pergunta; agente e modelo herdados da última mensagem; pedido em voo continua até fechar a aba ou sessão. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/context/catalog-machine.ts:n/d-n/d` | \[L,M\] carga de catálogos de provedor e modelo com timeout de 15000 ms; só HTTP 503 tenta de novo, até 11 vezes, com espera 1000 ms dobrando até 5000 ms; vista desselecionada não recarrega. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/context/catalog.ts:n/d-n/d` | \[M\] busca de modelo no catálogo exige provedor e modelo carregados e pula modelos deprecated. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/context/export.ts:n/d-n/d` | \[L\] exporta a sessão em páginas de 200 mensagens por cursor, com timeout de 60000 ms por requisição. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/context/indicator.tsx:n/d-n/d` | \[C\] uso de contexto = soma de tokens (input, output, reasoning, cache read e write) dividida pelo limite de contexto do modelo, em %; custo oculto para o provedor opencode-go. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/context/machine.ts:n/d-n/d` | \[L\] exportação: um pedido por sessão por vez (cliques extras ignorados), cancelada ao fechar a aba. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/details/config-action-machine.ts:n/d-n/d` | \[L\] ação de configuração roda uma vez por vez, com timeout de 15000 ms; resultado de tentativa antiga é descartado; marca de copiado some em 2000 ms. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/details/config-file.ts:n/d-n/d` | \[X\] arquivo de configuração de um serviço: o último documento que lista o serviço, senão o último que o define, senão o primeiro; entrada vazia de projeto não esconde a global. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/details/mcp-machine.ts:n/d-n/d` | \[X,L\] MCP: um toggle por servidor por vez, timeout de 60000 ms; o diálogo de erro fecha quando o servidor volta a conectado e troca o erro quando a falha muda. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/details/server-panel.tsx:n/d-n/d` | \[X\] listas MCP, plugins e skills carregam com timeout de 15000 ms (SERVICE\_LOAD\_TIMEOUT\_MS), uma carga por vez; após conectar, status failed do MCP é checado mesmo com resposta HTTP de sucesso. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/details/service-load-machine.ts:n/d-n/d` | \[X,L\] carga de lista com timeout de 15000 ms; mudança anunciada durante a carga gera uma nova carga em fila; resultado de tentativa antiga é descartado. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/details/workspace-move-machine.ts:n/d-n/d` | \[L,S\] timeouts: criar worktree 300000 ms, mover 30000 ms, remover forçado 120000 ms; sessão em execução bloqueia o move (move.blocked) e cai em diálogo de recuperação. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/apps.ts:3-24` | \[S\] Lista fechada de apps abertos (OPEN\_APPS, 15 valores) validada por Schema.Literals; app fora da lista é rejeitado. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/arrival-guard-machine.ts:n/d-n/d` | \[S\] aba selecionada por agente ignora clique e tecla por ARRIVAL\_GUARD\_MS = 500 ms depois de visível, contra cliques destinados ao conteúdo anterior. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/artifact-view.tsx:n/d-n/d` | \[S\] ArtifactFrame: HTML roda em iframe com sandbox "allow-scripts allow-popups allow-forms allow-modals" (sem allow-same-origin, origem opaca, sem storage nem cookies) e referrerPolicy no-referrer; PDF fica sem sandbox. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/artifact.ts:n/d-n/d` | \[S\] resolveArtifactPath: link relativo que sobe além da raiz retorna undefined; caminho começando com / é rejeitado. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/browser.tsx:n/d-n/d` | \[S\] busca de arquivos no servidor com limit 200 e timeout; a tentativa anterior é abortada por AbortController e respostas de tentativas antigas são descartadas. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/find.tsx:n/d-n/d` | \[S\] mensagens do iframe HTML são validadas por Schema e aceitas só de contentWindow do próprio frame; script de busca é injetado antes da página. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/link-exists-machine.ts:n/d-n/d` | \[S\] cache de existência de caminhos: positivo vale 60000 ms, negativo 5000 ms, checagem expira em 15000 ms e o cache guarda no máximo 512 entradas (LRU); resposta de tentativa antiga é descartada. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/link-open-machine.ts:n/d-n/d` | \[S\] clique em link tem timeout de 30000 ms, resultado de tentativa antiga é descartado e a troca de sessão ou raiz cancela a abertura. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/open-in-app-machine.ts:n/d-n/d` | \[S\] uma única abertura por vez (demais controles desabilitados), timeout de 10000 ms para checagem de app e 10000 ms para lançamento; resultado tardio após timeout é ignorado. Linhas não numeradas pelo read. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/renderer.tsx:1-1030` | \[C,L\] Existência de caminho citado em mensagens: cache por sessão, raiz e link, cada checagem com timeout; falha, abort ou troca de sessão não viram negativo em cache e a checagem é refeita. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/file/resolve-link.ts:1-152` | \[S\] Caminho de rede (//host/share) não é checado, para o servidor não conectar ao host; ~ só é resolvido depois que o servidor informa o diretório pessoal. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/goal/machine.ts:1-364` | \[L\] Busca do snapshot do /goal com 3 novas tentativas (espera 1 s, 2 s e 4 s) e timeout de 15 s; sem resposta vira failed mantendo a assinatura; pause, resume ou clear repetido é ignorado enquanto um estiver em voo. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/goal/renderer.tsx:1-287` | \[L\] Assinatura do /goal é refeita ao trocar de sessão ou reconectar; cada pedido tem timeout (GOAL\_COMMAND\_TIMEOUT\_MS e GOAL\_SNAPSHOT\_TIMEOUT\_MS) e resposta de tentativa abortada é descartada. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/document.worker.ts:1-360` | \[C,P\] Páginas ficam construídas só em torno da última pintada (keptAround = 10, até 21 páginas); imagens são resolvidas por token (mediaTokens) e decodificadas só ao pintar. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/fonts.ts:1-75` | \[S\] Fontes vêm só dos arquivos do app (loadBundledFontBytes), sem requisição externa; fallback de script só para faces enviadas. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/links.ts:1-22` | \[S\] externalUrl aceita só http:, https: e mailto:; file:, javascript: e tel: ficam como texto. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/presentation.tsx:1-303` | \[P\] SVG é rasterizado no tamanho desenhado, até 2560 px, e só é pedido de novo quando o tamanho exigido muda. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/presentation.worker.ts:1-373` | \[P,C\] Imagens decodificadas são limitadas a 2560 px no maior lado; cache de imagens com orçamento de 134217728 bytes (LRU); sombras limitadas a 16 px por pixel do bitmap, depois o slide pinta sem sombras. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/renderer.tsx:1-57` | \[S\] Bytes sem assinatura ZIP são recusados antes de carregar o motor, com mensagem própria para arquivos CFB. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/sheet-frame-machine.ts:1-286` | \[C,L\] Durante a rolagem, quadro com margem serve enquanto cobre a área necessária; pedido novo substitui o que espera (chave 'frame'); liquidação após 150 ms repinta só a tela; timeout de 30 s. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/slide-protocol.ts:1-50` | \[P\] maxImageSide = 2560: imagem decodificada mantém no máximo 2560 px no lado maior. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/slide-text.ts:1-334` | \[P\] withoutMedia reescreve o pacote ZIP sem as entradas ppt/media/\* antes da inspeção, para os bytes das imagens não entrarem na memória do motor; entradas mantêm os bytes comprimidos. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/spreadsheet.worker.ts:1-259` | \[T\] open usa exportStructured com maxCells: 1 para ler só metadados (faixa usada, mesclagens, ocultos), sem células. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/word-images.ts:1-105` | \[P\] Cache de imagens decodificadas com orçamento de 268435456 bytes (LRU; fecha bitmaps além do limite); URL remota nunca é buscada; mídia ausente vira caixa cinza. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/microsoft-office/word-layout-machine.ts:1-219` | \[L\] Layout em passos com orçamento de 24 ms, custo médio por bloco com peso 0,7/0,3 e até 8192 blocos por passo; passo sem timeout; falha só reinicia por pedido do usuário. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/pairing/machine.ts:1-869` | \[L\] Leitura do ajuste remoto com REMOTE\_READ\_RETRIES=3 e espera 1 s, 2 s, 4 s (teto 30 s), timeout de 15 s; troca com timeout de 180 s; túnel consultado até 180 vezes a 1 s; código renovado quando expira. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/pairing/main.ts:1-130` | \[L\] Leitura do serviço cancela só o próprio waiter via AbortSignal; mudança de acesso remoto segue até o fim; comandos com timeout de execFile. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/pairing/page.tsx:1-486` | \[L\] Cada pedido tem AbortController e timeout (10 s info, 15 s código); contador de 1 s substitui código expirado sozinho. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/review/detail-machine.ts:1-250` | \[T,L\] Patch completo pede primeiro o diretório do arquivo e depois contexto 3 linhas; retry com 1 s e 2 s, até 2 tentativas. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/review/folder-machine.ts:1-404` | \[L\] Pastas não-rastreadas recarregam com backoff até 3 retries; pasta fechada descarta falha; filhos some quando a pasta sai da lista. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/review/machine.ts:1-274` | \[L\] Máquina do diff: timeout fixo de 30000 ms, refresh com 'stale' coalescido e descarte de respostas de tentativas antigas. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/review/model.ts:1-1123` | \[T\] Patch sem hunks é recarregado com contexto limitado (context 3) antes de ser mostrado; cache por chave de query. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/review/panel.tsx:1-516` | \[L\] Patch completo recarregado com backoff antes do deadline de REVIEW\_DIFF\_TIMEOUT\_MS; descarte por número de tentativa. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/review/renderer.tsx:1-403` | \[X,C\] Diffs e pastas só carregam quando há demanda (aba, árvore ou painel); pastas não-rastreadas listadas um nível por vez. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/ssh/askpass.ts:1-94` | \[S\] Auxiliar SSH\_ASKPASS em socket 127.0.0.1 porta 0 com token UUID; pedido limitado a 16384 caracteres e 5 minutos de timeout; credenciais não são logadas. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/ssh/command.ts:1-243` | \[T\] runSsh guarda só a cauda de stdout (1048576 caracteres) e de stderr (16384), com timeout de 600000 ms; saída de falha sem o bloco de registro. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/ssh/controller.ts:~118-147` | \[S\] o socket de controle SSH fica num diretório temporário criado por makeTempDirectoryScoped, o helper askpass recebe modo 0o700, e a finalização fecha só o master local (-O exit), não o serviço remoto (linhas estimadas). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/ssh/main-machine.ts:3-6` | \[L\] SSH\_RETRY\_LIMIT = 5 falhas seguidas e SSH\_RETRY\_DELAY\_MS = 3 000 ms; falhas de chave de host, cliente ausente, entrada inválida ou Permission denied não reconectam sozinhas, e a reconexão automática só vale para servidor já salvo (linhas estimadas no trecho de failed). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/ssh/remote-cli.ts:15-24` | \[S\] quote() escapa aspas simples antes de montar comando shell, e requireVersion() aceita só local ou versão com regex ^\[0-9\]\[a-zA-Z0-9.+-\]\*$, senão lança RemoteCliFailure com código version. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/terminal/hover-label.ts:11-20` | \[S\] terminalLinkLabel lê os glifos visíveis da faixa inclusiva do link (OSC 8), não o URI; se a faixa cruza linhas ou não existe, devolve undefined, e terminal.tsx então exige confirmação antes de abrir. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/terminal/quote-machine.ts:9-10` | \[P\] TERMINAL\_QUOTE\_MAX\_LENGTH = 20 000 caracteres (igual ao limite da timeline); seleção acima disso marca truncated e desabilita o botão Citar, limitando o texto que entra no composer (linhas estimadas: o read não numera linhas). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/terminal/terminal-key-event.ts:33-50` | \[S\] terminalLinkTarget só abre link com Ctrl, Cmd ou Shift; bloqueia texto acima de 4096 caracteres, espaços nas pontas, caracteres de controle e credenciais na URL; file: só sem .. e sem %2f/%5c; nunca executa comando do sistema (linhas estimadas: o read não numera linhas). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/terminal/terminal.tsx:~205-232` | \[S\] handleLinkClick pede confirmação ao usuário (dialogs.confirm) quando o texto do link difere do rótulo, e só então abre no app ou no sistema; arquivo só vai ao viewer do app, dentro do workspace (linhas estimadas). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/updater/machine.ts:~452-470` | \[L\] checkRequested: um pedido de checagem enquanto outra checagem ou download roda entra como mais um waiter, sem disparar nova checagem na plataforma; cada tentativa tem attempt e resultados de tentativas antigas são descartados (linhas aproximadas: o read não numera linhas, então a faixa é estimada). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/updater/whats-new.tsx:17-31` | \[T\] changelog externo (fetch) é lido de forma tolerante: campo inválido vira ausente e item malformado vira undefined sem derrubar a lista; só entradas de desktop entram, com no máximo 5 destaques sem repetição (linhas estimadas: o read não numera linhas). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/wsl/contract.ts:84-104` | \[T\] contrato IPC Wsl valida entradas por Schema (nomes e ids NonEmptyString, lista de distros) antes do main agir; estados são schemas, não tipos soltos (linhas estimadas: o read não numera linhas). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/wsl/probe-machine.ts:64-107` | \[L\] transitionWslProbes roda uma sonda por vez; a chave que falhou não repete até o usuário pedir (reset), e cada sonda tem teto de 60 000 ms (WSL\_PROBE\_TIMEOUT\_MS). Evita sondas repetidas em wsl.exe. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/wsl/remote-cli.ts:4-12` | \[S\] quote() escapa aspas simples e requireVersion() aceita só local ou versão com regex ^\[0-9\]\[a-zA-Z0-9.+-\]\*$ antes de interpolar no script shell. | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/wsl/runtime.ts:43-52` | \[S\] wsl.exe tem teto de 20 s (DEFAULT\_WSL\_TIMEOUT\_MS) e a instalação de 15 min; o processo é morto ao estourar. wslArgs põe --exec antes dos argumentos, então o shell da distro não expande $VAR nem $(...). | C (R22, R25, camada 2): plugins de GUI |
| `packages/gui-plugins/src/wsl/sidecar.ts:11-60` | \[S\] cada início gera senha UUID (randomUUID) exigida em Basic auth; a porta é livre e alocada antes do spawn, a saúde é sondada a cada 100 ms com teto de 30 s, e falha antes de saudável mata o processo. | C (R22, R25, camada 2): plugins de GUI |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/gui-plugins/happydom.ts` | 77 | `}` | Mock de canvas 2D para testes happy-dom | U | N |
| `packages/gui-plugins/src/browser/activation-delay.ts` | 134 | `}` | Guarda anti-clique prematuro em prompts do browser | S | S |
| `packages/gui-plugins/src/browser/address-machine.ts` | 468 | `}` | Máquina de estados da barra de endereço | U | N |
| `packages/gui-plugins/src/browser/address.ts` | 111 | `}` | Resolução de endereço/busca e classificação de conexão | U | N |
| `packages/gui-plugins/src/browser/agent-rendering.ts` | 61 | `}` | Throttle de frames para comandos do agente | L,U | S |
| `packages/gui-plugins/src/browser/analysis.ts` | 260 | `}` | Análise de trace/CPU/heap com limites de saída | T | S |
| `packages/gui-plugins/src/browser/artifact-link.ts` | 69 | `}` | Validação de links/rotas de artefatos | S | S |
| `packages/gui-plugins/src/browser/artifact-links.ts` | 55 | `}` | Intercepta links externos em previews oc-preview | S,U | N |
| `packages/gui-plugins/src/browser/artifact-preview.ts` | 61 | `}` | Grants oc-preview por aba para artefatos | S | N |
| `packages/gui-plugins/src/browser/capture.ts` | 158 | `}` | Limites de tamanho/prazo de screenshots | T | S |
| `packages/gui-plugins/src/browser/cdp.ts` | 97 | `}` | Wrapper CDP com erros acionáveis e waitFor | T,L | S |
| `packages/gui-plugins/src/browser/child-targets.ts` | 30 | `}` | Auto-attach CDP de iframes/workers | U | N |
| `packages/gui-plugins/src/browser/choices.tsx` | 42 | `}` | Componente Solid de escolha de perfil de browser | U | N |
| `packages/gui-plugins/src/browser/chromium.ts` | 3018 | `}` | Página Chromium/WebContentsView do browser do agente: navegação, input, snapshot, screenshot, diálogos, downloads | T,X,S | S |
| `packages/gui-plugins/src/browser/comment.ts` | 98 | `}` | Converte comentário em elemento/página em ComposerNote para o prompt | P,X | S |
| `packages/gui-plugins/src/browser/connection.ts` | 122 | `}` | Binding IPC sessão↔pane do browser com callbacks de comandos | U,X | N |
| `packages/gui-plugins/src/browser/default-browser.ts` | 59 | `}` | Resolve e abre URL no navegador padrão do sistema | U | N |
| `packages/gui-plugins/src/browser/diagnostics-machine.ts` | 522 | `}` | Máquina de estado de requests CDP com bounds e redação | T | S |
| `packages/gui-plugins/src/browser/diagnostics.ts` | 317 | `}` | Consolida console/network do navegador para a tool | T | S |
| `packages/gui-plugins/src/browser/dialog-machine.ts` | 268 | `}` | Gate de diálogos JS que interrompe comandos do agente | T,L | S |
| `packages/gui-plugins/src/browser/disk/contained-file.ts` | 43 | `}` | Abre arquivo contido no root com O\_NOFOLLOW | S | S |
| `packages/gui-plugins/src/browser/disk/handle-path.ts` | 122 | `}` | Resolve path físico do fd via /proc e ffi | S | S |
| `packages/gui-plugins/src/browser/disk/index.ts` | 5 | `export { openPreviewFile, previewAllowed, prev` | Reexporta utilitários de escopo de preview | U | N |
| `packages/gui-plugins/src/browser/disk/preview-scope.ts` | 90 | `}` | Política de paths permitidos e identidade do root | S | S |
| `packages/gui-plugins/src/browser/electron-main.ts` | 85 | `}` | Fixture de main entry do plugin browser p/ teste | U | N |
| `packages/gui-plugins/src/browser/electron-run.ts` | 184 | `}` | Roda fixtures Electron com lock e retry ETXTBSY | U | N |
| `packages/gui-plugins/src/browser/errors.ts` | 175 | `}` | Erros codificados e hints de recuperação p/ o agente | T | S |
| `packages/gui-plugins/src/browser/failure-view.tsx` | 92 | `}` | Componentes Solid de página/notice de falha | U | N |
| `packages/gui-plugins/src/browser/failure.ts` | 174 | `}` | Mapeia códigos Chromium a textos de falha p/ usuário | U | N |
| `packages/gui-plugins/src/browser/field-value.ts` | 60 | `}` | Detecta campos secretos p/ ocultar no snapshot | S | S |
| `packages/gui-plugins/src/browser/file-choosers.ts` | 42 | `}` | Intercepta file choosers nativos quando dono é agente | S,T | S |
| `packages/gui-plugins/src/browser/file-verification.ts` | 18 | `}` | Erro tipado quando verificação de arquivo indisponível | U | N |
| `packages/gui-plugins/src/browser/files.ts` | 134 | `}` | Gerencia arquivos capturados com limite de 5 MiB | T,S | S |
| `packages/gui-plugins/src/browser/find-bar.tsx` | 80 | `}` | Barra de busca-em-página do pane do browser | U | N |
| `packages/gui-plugins/src/browser/find-machine.ts` | 43 | `}` | Máquina de estados da busca na página | U | N |
| `packages/gui-plugins/src/browser/history/earlier.ts` | 23 | `}` | Migra lista antiga de histórico para o novo store | U | N |
| `packages/gui-plugins/src/browser/history/index.ts` | 5 | `export { MAX_PAGES, MAX_URL_LENGTH, webPage, ty` | Reexporta store e utilitários de página | U | N |
| `packages/gui-plugins/src/browser/history/ipc.ts` | 44 | `})` | Contrato IPC do histórico de navegação, com limites de entrada | S | S |
| `packages/gui-plugins/src/browser/history/match.ts` | 196 | `}` | Matching/frecency de busca do histórico | U | N |
| `packages/gui-plugins/src/browser/history/page.ts` | 86 | `}` | Normalização de URLs/títulos do histórico | U | N |
| `packages/gui-plugins/src/browser/history/search.ts` | 209 | `}` | Índice em memória e ranking de páginas do histórico | U | N |
| `packages/gui-plugins/src/browser/history/store.ts` | 272 | `}` | Store SQLite do histórico com prune e secure\_delete | U | N |
| `packages/gui-plugins/src/browser/history/suggest.ts` | 51 | `}` | Mescla sugestões de main e janela p/ address bar | U | N |
| `packages/gui-plugins/src/browser/history/visits.ts` | 59 | `}` | Lista limitada de visitas recentes e ícones | U | N |
| `packages/gui-plugins/src/browser/host-display.ts` | 32 | `}` | Formata host canônico p/ exibição na UI | U | N |
| `packages/gui-plugins/src/browser/icon-image.ts` | 110 | `}` | Decodifica ICO/BMP e converte ícone p/ PNG | U | N |
| `packages/gui-plugins/src/browser/icon-samples.ts` | 110 | `export const svgSample = '<svg xmlns="ht` | Gera ícones PNG, ICO e SVG para testes de ícone de página | U | N |
| `packages/gui-plugins/src/browser/icon.ts` | 72 | `}` | Busca e redimensiona favicon p/ data URL ≤32px | U | N |
| `packages/gui-plugins/src/browser/import-prompt.tsx` | 265 | `}` | UI SolidJS da oferta de importar sign-ins do navegador | U | N |
| `packages/gui-plugins/src/browser/index.ts` | 97 | `})` | Plugin define stores globais, preferências e catálogo i18n | U | N |
| `packages/gui-plugins/src/browser/ipc.ts` | 304 | `})` | Schemas Effect do IPC do painel: prompts, recusas, comandos | S | S |
| `packages/gui-plugins/src/browser/jobs-machine.ts` | 181 | `}` | Máquina de estados dos jobs de perfil: timeouts, confirmação, attempts | L,S | S |
| `packages/gui-plugins/src/browser/jobs.ts` | 373 | `}` | Driver SolidJS que executa jobs via IPC com abort e timeouts | U | N |
| `packages/gui-plugins/src/browser/keys.ts` | 109 | `}` | Classifica teclas da página e bloqueia atalhos de clipboard para o agente | T,S | S |
| `packages/gui-plugins/src/browser/lighthouse.ts` | 103 | `}` | Roda auditoria Lighthouse via CDP e devolve scores/falhas ao agente | T | S |
| `packages/gui-plugins/src/browser/link.ts` | 19 | `}` | Helpers de file:// e reuso de aba para arquivos do workspace | U | N |
| `packages/gui-plugins/src/browser/machine.ts` | 1522 | `}` | Máquina de estados dos bindings do painel: retry, backoff, reveal, prompts | L,S | S |
| `packages/gui-plugins/src/browser/main-machine.ts` | 99 | `}` | Máquina do processo principal: carrega e dispõe o painel uma vez | U | N |
| `packages/gui-plugins/src/browser/main.ts` | 394 | `export default setup` | Setup do plugin browser: profile, histórico, IPCs e cleanup | U,X | N |
| `packages/gui-plugins/src/browser/media-gate.ts` | 131 | `}` | Gate de getUserMedia via CDP binding até decisão do pane | S | S |
| `packages/gui-plugins/src/browser/mobile-emulation.ts` | 121 | `}` | Emulação de dispositivos: UA, touch e métricas via CDP | U,M | N |
| `packages/gui-plugins/src/browser/model-machine.ts` | 93 | `}` | State machine de carga lazy do model do browser (timeout 15s) | U,L | N |
| `packages/gui-plugins/src/browser/model.ts` | 1173 | `}` | Model Solid do browser: attachments, comandos, histórico, prompts | L,P,X | S |
| `packages/gui-plugins/src/browser/native-page-menu.ts` | 189 | `}` | Menu de contexto nativo com validação de links e ações | S,U | S |
| `packages/gui-plugins/src/browser/navigation-deadline.ts` | 20 | `}` | Deadline de 15s para navegações com erro orientado | T,L | S |
| `packages/gui-plugins/src/browser/navigation-turn.ts` | 118 | `}` | Posse e cancelamento de navegações pendentes por aba | L,U | N |
| `packages/gui-plugins/src/browser/network.ts` | 140 | `const MAX_ICON_BYTES = 256 * 1024` | Proxy tunnel do browser e fetch limitado de ícones | S,U | S |
| `packages/gui-plugins/src/browser/notice-actions.ts` | 52 | `}` | Avisos de recusa com token de uso único e expiração | S | S |
| `packages/gui-plugins/src/browser/overlay-machine.ts` | 330 | `}` | State machine de picker/comentário/nota sobre a página | P,X,U | S |
| `packages/gui-plugins/src/browser/page-find.ts` | 71 | `}` | Busca na página com debounce de 120ms | U | N |
| `packages/gui-plugins/src/browser/page-icon.tsx` | 27 | `}` | Ícone de página com fallback para globo | U | N |
| `packages/gui-plugins/src/browser/page-log.ts` | 276 | `}` | Log sanitizado de fim/travamento de páginas do browser | S,U | S |
| `packages/gui-plugins/src/browser/page-machine.ts` | 329 | `}` | State machine do documento: navegação, título, ícone, falhas | U,T | N |
| `packages/gui-plugins/src/browser/page-menu.ts` | 158 | `}` | Monta template do menu de contexto conforme política | S,U | S |
| `packages/gui-plugins/src/browser/page-prompts.ts` | 753 | `}` | Prompts de página (diálogos, permissões, auth) com gate do usuário | T,S,L | S |
| `packages/gui-plugins/src/browser/pane-machine.ts` | 664 | `}` | Máquina de estados de bindings/abas do browser pane | T,S,L | S |
| `packages/gui-plugins/src/browser/pane.ts` | 1335 | `}` | Orquestração do pane: attach RPC, execução de comandos, ciclo de páginas | T,S,X,L | S |
| `packages/gui-plugins/src/browser/panel.tsx` | 2029 | `}` | Painel SolidJS do browser embutido: barra de endereço, menus, prompts, comentários | U,X,S | S |
| `packages/gui-plugins/src/browser/passkey-groups.ts` | 34 | `}` | Agrupa abas por opener para recusar passkeys quando agente dirige | S | S |
| `packages/gui-plugins/src/browser/picker-machine.ts` | 214 | `}` | Máquina de estados do seletor de elementos e highlights | X,U | S |
| `packages/gui-plugins/src/browser/plugin-tabs.ts` | 26 | `}` | Grants de abas de plugin com owner e prontidão em main | X,S | S |
| `packages/gui-plugins/src/browser/policy.ts` | 439 | `}` | Política de URLs, frames e proveniência agente/pessoa do browser | S,T | S |
| `packages/gui-plugins/src/browser/preview.ts` | 40 | `}` | Mapeamento seguro de endereços file:/remote para scheme preview | S | S |
| `packages/gui-plugins/src/browser/profile/chromium.ts` | 198 | `}` | Descriptografia e leitura de cookies de perfis Chromium | S | S |
| `packages/gui-plugins/src/browser/profile/compatibility.ts` | 177 | `}` | Classifica compatibilidade de extensões Chrome no Electron | X,U | N |
| `packages/gui-plugins/src/browser/profile/cookie.ts` | 215 | `}` | Normaliza cookies importados e ajusta user-agent do browser | S,X | S |
| `packages/gui-plugins/src/browser/profile/database.ts` | 116 | `}` | Cópia privada e varredura de snapshots de bancos SQLite | S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/action.ts` | 276 | `}` | Estado e métodos de chrome.action/browserAction/pageAction | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/api.ts` | 112 | `export const none = Schema.Array(Schema.U` | Contrato de namespaces chrome.\*, decode Schema, checagem de permissão | X | S |
| `packages/gui-plugins/src/browser/profile/extension-api/app-badge.js` | 19 | `}` | Preload que anula navigator.setAppBadge/clearAppBadge | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/context-menus.ts` | 327 | `}` | Menus de contexto de extensões: CRUD, persistência, template nativo | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/cookies.ts` | 192 | `}` | chrome.cookies com checagem de host permission por cookie | S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/event-page.ts` | 73 | `}` | Wake de event pages MV2 via WebContentsView sandboxed | S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/frame-styles.js` | 46 | `}` | Receiver de CSS injetado em preload isolado de documentos | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/host.ts` | 291 | `}` | Ponte IPC extensão↔módulos, preload, subscribers, trust check | X,S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/index.ts` | 119 | `}` | Compõe os módulos chrome.\* e o host das APIs de extensão | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/label.ts` | 4 | `}` | Sanitiza texto de extensão: 128 chars, sem controles/bidi | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/manifest.ts` | 76 | `}` | Decodifica e cacheia ApiManifest por extensão e versão | X | N |
| `packages/gui-plugins/src/browser/profile/extension-api/match-pattern.ts` | 98 | `}` | Match patterns Chrome e glob linear sem backtracking | S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/notifications.ts` | 100 | `}` | chrome.notifications exibidas como notificações do sistema | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/permissions.ts` | 51 | `}` | chrome.permissions respondido apenas a partir do manifest | S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/popup.ts` | 200 | `}` | Popup de extensão em WebContentsView sandboxed com limites | U,S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/preload.js` | 203 | `}` | Preload que instala namespaces chrome.\* e ponte de eventos | X | S |
| `packages/gui-plugins/src/browser/profile/extension-api/resource.ts` | 36 | `}` | ACL de web\_accessible\_resources com validação de path/origem | S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/storage-sync.ts` | 167 | `}` | chrome.storage.sync local com quotas e rate limit do Chrome | S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/stubs.ts` | 152 | `}` | Namespaces chrome.\* sem backend respondem vazio ou erro honesto | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/styles.ts` | 230 | `}` | Autorização e injeção de CSS em frames com rechecagem por frame | S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/tab-activity.ts` | 23 | `}` | Avisa listeners quando a aba ativa de uma janela muda | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/tabs.ts` | 545 | `}` | chrome.tabs/windows com revelação de URL/título por permissão | X,S | S |
| `packages/gui-plugins/src/browser/profile/extension-api/web-navigation.ts` | 172 | `}` | Eventos webNavigation dos tabs, filtrando URLs privadas | U | N |
| `packages/gui-plugins/src/browser/profile/extension-api/worker-events.ts` | 114 | `}` | Fila FIFO e entrega de eventos ao worker da extensão | X | S |
| `packages/gui-plugins/src/browser/profile/extensions.ts` | 491 | `}` | Manifesto, ícones, CRX3 e unzip de extensões | S,T | S |
| `packages/gui-plugins/src/browser/profile/filter-startup.ts` | 178 | `}` | Portão de prontidão dos filtros de extensão no início | L | S |
| `packages/gui-plugins/src/browser/profile/firefox.ts` | 119 | `}` | Lê cookies, hosts e perfis de Firefox | S | S |
| `packages/gui-plugins/src/browser/profile/history.ts` | 146 | `}` | Lê histórico de Chromium, Firefox e Safari | T | S |
| `packages/gui-plugins/src/browser/profile/import.ts` | 37 | `}` | Grava cookies importados na sessão | S | N |
| `packages/gui-plugins/src/browser/profile/index.ts` | 694 | `}` | Perfil do navegador: extensões, cookies, importação | S,L | S |
| `packages/gui-plugins/src/browser/profile/install.ts` | 131 | `}` | Baixa loja, redirecionamentos e staging de instalação | S | S |
| `packages/gui-plugins/src/browser/profile/integrity.ts` | 56 | `}` | Digest de conteúdo de pacote de extensão | S | S |
| `packages/gui-plugins/src/browser/profile/ipc.ts` | 306 | `})` | Contratos IPC da janela do perfil do navegador | T | S |
| `packages/gui-plugins/src/browser/profile/link-machine.ts` | 183 | `}` | Reconcilia cookies entre o perfil e partição remota | L | S |
| `packages/gui-plugins/src/browser/profile/link.ts` | 335 | `}` | Espelho de cookies entre perfil e servidores remotos | C,S | S |
| `packages/gui-plugins/src/browser/profile/previews.ts` | 70 | `}` | Protocolo de prévias de arquivo com grants por anexo | S | S |
| `packages/gui-plugins/src/browser/profile/probe.ts` | 43 | `}` | Checa se cookies do perfil chegam ao disco | S | S |
| `packages/gui-plugins/src/browser/profile/range.ts` | 14 | `}` | Interpreta cabeçalho Range de prévias | T | S |
| `packages/gui-plugins/src/browser/profile/review.ts` | 38 | `}` | Resume acessos e sites pedidos por uma extensão | S | S |
| `packages/gui-plugins/src/browser/profile/safari.ts` | 77 | `}` | Lê o formato binarycookies do Safari | T | S |
| `packages/gui-plugins/src/browser/profile/serve.ts` | 117 | `}` | Serve prévias de arquivo e artefatos com cabeçalhos | S | S |
| `packages/gui-plugins/src/browser/profile/sites.ts` | 74 | `}` | Agrupa cookies importados por site registrável | S | S |
| `packages/gui-plugins/src/browser/profile/sources.ts` | 682 | `}` | Lista e lê cookies e histórico dos navegadores locais | S | S |
| `packages/gui-plugins/src/browser/profiling-machine.ts` | 554 | `}` | Máquina de estados de trace, CPU e heap por aba | L | S |
| `packages/gui-plugins/src/browser/profiling.ts` | 404 | `}` | Efeitos CDP de trace, CPU e heap, com limites e recusas | T | S |
| `packages/gui-plugins/src/browser/prompt-gate.ts` | 41 | `}` | Decide se o prompt espera o desktop anexar à sessão | X | S |
| `packages/gui-plugins/src/browser/prompt-keys.ts` | 120 | `}` | Classifica teclas de um prompt modal do navegador | S | S |
| `packages/gui-plugins/src/browser/prompt-machine.ts` | 242 | `}` | Fila de prompts, visitas e intenção de navegação | L,S | S |
| `packages/gui-plugins/src/browser/prompts.tsx` | 594 | `}` | Diálogos e barra de prompts do navegador | S,U | S |
| `packages/gui-plugins/src/browser/refs.ts` | 65 | `}` | Refs de elementos por documento, com limite de 10 mil | T | S |
| `packages/gui-plugins/src/browser/refusal-bar.tsx` | 163 | `}` | Barra de navegação recusada com guarda de clique | U | N |
| `packages/gui-plugins/src/browser/refusal-notice.ts` | 60 | `}` | Valida URL externa e decide entre abrir ou copiar | S | S |
| `packages/gui-plugins/src/browser/remote-address.ts` | 1 | `export { remotePath, workspacePrefix } f` | Reexporta helpers de caminho remoto | U | N |
| `packages/gui-plugins/src/browser/remote-preview.ts` | 56 | `}` | Leitura de arquivos de workspace em servidor remoto | S | S |
| `packages/gui-plugins/src/browser/renderer.tsx` | 683 | `}` | Painel do navegador: carga do modelo, comandos e links | X | S |
| `packages/gui-plugins/src/browser/restore.ts` | 77 | `}` | Persiste abas restauradas e o controle do agente | S | S |
| `packages/gui-plugins/src/browser/saved-tabs.ts` | 135 | `}` | Guarda abas salvas por sessão com limite de 50 sessões | U | N |
| `packages/gui-plugins/src/browser/scheme.ts` | 1 | `export const previewScheme = "oc-preview` | Esquema de URL de prévia do navegador | U | N |
| `packages/gui-plugins/src/browser/session-guard.ts` | 94 | `}` | Política de permissões e arquivos da sessão do navegador | S | S |
| `packages/gui-plugins/src/browser/settings-view.ts` | 49 | `}` | Textos de decisão das configurações do navegador | S | S |
| `packages/gui-plugins/src/browser/settings.tsx` | 1036 | `}` | Tela de configurações do navegador: importação e extensões | U | N |
| `packages/gui-plugins/src/browser/site-auth.ts` | 58 | `}` | Limita pedidos de senha HTTP por site e visita | S | S |
| `packages/gui-plugins/src/browser/site-chooser.tsx` | 778 | `}` | Diálogo para escolher sites a importar do navegador | U | N |
| `packages/gui-plugins/src/browser/site-keys.ts` | 35 | `}` | Teclado da lista de sites: setas e digitar para achar | U | N |
| `packages/gui-plugins/src/browser/site-machine.ts` | 134 | `}` | Leitura e limpeza de cookies do site com timeout | L | S |
| `packages/gui-plugins/src/browser/site-permissions.ts` | 239 | `}` | Permissões de página por site e decisões guardadas | S | S |
| `packages/gui-plugins/src/browser/site-search.ts` | 26 | `}` | Busca de sites importados por nome ou host | U | N |
| `packages/gui-plugins/src/browser/snapshot.ts` | 440 | `}` | Snapshot de acessibilidade da página com orçamento de texto | P,T | S |
| `packages/gui-plugins/src/browser/system-media.ts` | 80 | `}` | Acesso de câmera e microfone do sistema, só após permissão | S | S |
| `packages/gui-plugins/src/browser/tab-openers.ts` | 65 | `}` | Quem abriu cada aba, para posicionar a nova aba | U | N |
| `packages/gui-plugins/src/browser/viewport-controls-machine.ts` | 134 | `}` | Máquina dos controles de tamanho de viewport | U | N |
| `packages/gui-plugins/src/browser/viewport-controls.tsx` | 170 | `}` | Controles de viewport: campos, escala e rotação | U | N |
| `packages/gui-plugins/src/browser/viewport-handles.tsx` | 119 | `}` | Alças de arrastar para redimensionar o viewport | U | N |
| `packages/gui-plugins/src/browser/viewport-layout.ts` | 24 | `}` | Cálculo de escala e tamanho do viewport em pixels nativos | U | N |
| `packages/gui-plugins/src/browser/viewport-native.ts` | 99 | `}` | Escritor único de métricas do viewport; falha volta ao automático | U | N |
| `packages/gui-plugins/src/browser/viewport-preset-menu.tsx` | 69 | `}` | Menu de predefinições de viewport do navegador | U | N |
| `packages/gui-plugins/src/browser/viewport-presets.ts` | 28 | `export const previewScales = [0.5, 0.75,` | Lista de dispositivos e escalas de prévia | U | N |
| `packages/gui-plugins/src/browser/viewport-toolbar-machine.ts` | 94 | `}` | Máquina da barra de viewport: abrir, fechar e aviso | U | N |
| `packages/gui-plugins/src/browser/webauthn-gate.ts` | 222 | `}` | Recusa passkeys no navegador com NotAllowedError e CDP | S | S |
| `packages/gui-plugins/src/browser/window-open.ts` | 143 | `}` | Decide pop-ups e novas abas pelo gesto do usuário | S | S |
| `packages/gui-plugins/src/browser/wire.ts` | 20 | `}` | Codifica resultado do navegador para o modelo sem ecoar erro | S | S |
| `packages/gui-plugins/src/browser/workspace-file.ts` | 126 | `}` | Abre arquivo do workspace com caminho contido e realpath | S | S |
| `packages/gui-plugins/src/browser/workspace-pages.ts` | 156 | `}` | Concede preview de páginas do workspace por documento | S | S |
| `packages/gui-plugins/src/btw/index.ts` | 31 | `})` | Registro do plugin btw: store de chats e i18n | U | N |
| `packages/gui-plugins/src/btw/machine.ts` | 341 | `}` | Máquina de perguntas laterais: pedido, falha e resposta | L | S |
| `packages/gui-plugins/src/btw/model.ts` | 222 | `export type BtwModel = ReturnType<typeof` | Modelo das perguntas laterais: pedido ao modelo e persistência | P,T,L | S |
| `packages/gui-plugins/src/btw/panel.tsx` | 229 | `}` | Painel de resposta da pergunta lateral | U | N |
| `packages/gui-plugins/src/btw/renderer.tsx` | 125 | `export default setup` | Registra aba, comando e painel da pergunta lateral | U | N |
| `packages/gui-plugins/src/context/catalog-machine.ts` | 153 | `}` | Máquina de carga do catálogo de provedores e modelos | L,M | S |
| `packages/gui-plugins/src/context/catalog.ts` | 123 | `}` | Sincroniza catálogo de modelos e busca entradas por modelo | M | S |
| `packages/gui-plugins/src/context/export.ts` | 57 | `}` | Exporta sessão em JSON, paginada por cursor | L | S |
| `packages/gui-plugins/src/context/format.ts` | 32 | `}` | Formata números, percentuais e datas do contexto | U | N |
| `packages/gui-plugins/src/context/index.ts` | 71 | `})` | Registro do plugin de contexto e i18n | U | N |
| `packages/gui-plugins/src/context/indicator.tsx` | 199 | `}` | Indicador de uso de contexto e custo no cabeçalho | C | S |
| `packages/gui-plugins/src/context/machine.ts` | 271 | `}` | Máquina de exportação e de posição de rolagem | L | S |
| `packages/gui-plugins/src/context/renderer.tsx` | 72 | `export default setup` | Registra a aba de contexto e o indicador | U | N |
| `packages/gui-plugins/src/context/tab.tsx` | 439 | `}` | Aba de contexto: estatísticas, mensagens brutas e exportação | U | N |
| `packages/gui-plugins/src/debug/bar.tsx` | 409 | `}` | Barra de depuração: sessão, duração, tokens por segundo | U | N |
| `packages/gui-plugins/src/debug/contract.ts` | 45 | `})` | Contratos de snapshot de heap e diagnóstico de memória | U | N |
| `packages/gui-plugins/src/debug/focus-machine.ts` | 84 | `}` | Máquina do botão FOCUS da barra de depuração | U | N |
| `packages/gui-plugins/src/debug/heap-machine.ts` | 229 | `}` | Fila de snapshots de heap com uma captura por vez | U | N |
| `packages/gui-plugins/src/debug/index.ts` | 79 | `})` | Registro do plugin de debug: store da barra e i18n | U | N |
| `packages/gui-plugins/src/debug/main.ts` | 417 | `export default setup` | Processo principal: snapshots de heap e diagnóstico de memória | U | N |
| `packages/gui-plugins/src/debug/memory-infra.ts` | 159 | `}` | Resume o trace memory-infra do Chromium por processo | U | N |
| `packages/gui-plugins/src/debug/memory-log.ts` | 65 | `}` | Coleta amostra de memória e caminho do log JSONL | U | N |
| `packages/gui-plugins/src/debug/memory-machine.ts` | 151 | `}` | Máquina de estado do diagnóstico de memória e da barra | U | N |
| `packages/gui-plugins/src/debug/memory-record.ts` | 36 | `}` | Monta o registro de memória por processo e renderer | U | N |
| `packages/gui-plugins/src/debug/motion-machine.ts` | 229 | `}` | Máquina de estado do painel Motion de ajustes visuais | U | N |
| `packages/gui-plugins/src/debug/motion.tsx` | 697 | `}` | Painel Motion: ajustes de animação e contornos de destaque | U | N |
| `packages/gui-plugins/src/debug/options.ts` | 15 | `}` | Opções de diagnóstico de memória e intervalo do log | U | N |
| `packages/gui-plugins/src/debug/renderer.tsx` | 185 | `export default setup` | Registra barra de depuração, Motion e captura de heap | U | N |
| `packages/gui-plugins/src/debug/server-heap.ts` | 63 | `}` | Pede snapshot de heap ao servidor do desktop | U | N |
| `packages/gui-plugins/src/debug/signal.ts` | 13 | `}` | Pasta e sinal SIGUSR2 para snapshot de heap | U | N |
| `packages/gui-plugins/src/details/config-action-machine.ts` | 107 | `}` | Máquina de ação de configuração: abrir, copiar ou criar | L | S |
| `packages/gui-plugins/src/details/config-file.ts` | 43 | `}` | Escolhe o arquivo de configuração de cada serviço | X | S |
| `packages/gui-plugins/src/details/flyout-machine.ts` | 252 | `}` | Máquina do submenu de Extensões ao lado da linha | U | N |
| `packages/gui-plugins/src/details/flyout-motion.ts` | 26 | `}` | Animação do submenu de Extensões, por knob | U | N |
| `packages/gui-plugins/src/details/index.ts` | 71 | `})` | Registro do plugin de detalhes e i18n | U | N |
| `packages/gui-plugins/src/details/location-menu.tsx` | 82 | `}` | Item de menu com mudanças do projeto e nova tentativa | U | N |
| `packages/gui-plugins/src/details/location-workspace.tsx` | 39 | `}` | Item de menu de workspace da sessão | U | N |
| `packages/gui-plugins/src/details/mcp-machine.ts` | 278 | `}` | Máquina dos MCPs: ligar, desligar e erro por servidor | X,L | S |
| `packages/gui-plugins/src/details/panel.tsx` | 27 | `}` | Painel de detalhes da sessão, desktop e celular | U | N |
| `packages/gui-plugins/src/details/paths.ts` | 17 | `}` | Diretórios de workspace de um projeto | U | N |
| `packages/gui-plugins/src/details/popover-machine.ts` | 97 | `}` | Máquina do popover de detalhes: abrir e foco | U | N |
| `packages/gui-plugins/src/details/popover.tsx` | 179 | `}` | Popover de detalhes do cabeçalho da sessão | U | N |
| `packages/gui-plugins/src/details/renderer.tsx` | 99 | `export default setup` | Registra slots, painel e menus de detalhes da sessão | U | N |
| `packages/gui-plugins/src/details/server-panel.tsx` | 1633 | `}` | Painel do servidor: listas MCP, plugins e skills com ações | X,U | S |
| `packages/gui-plugins/src/details/service-load-machine.ts` | 246 | `}` | Máquina de carga das listas de serviços com timeout | X,L | S |
| `packages/gui-plugins/src/details/workspace-menu.tsx` | 490 | `}` | Menu de workspaces: mover sessão para worktree existente ou nova | U | N |
| `packages/gui-plugins/src/details/workspace-move-machine.ts` | 643 | `}` | Máquina de mover sessão entre worktrees com recuperação | L,S | S |
| `packages/gui-plugins/src/file/apps.ts` | 25 | `})` | Esquema de preferência de app para abrir arquivos | S | S |
| `packages/gui-plugins/src/file/arrival-guard-machine.ts` | 59 | `}` | Guarda de 500 ms contra entrada logo após aba aberta por agente | S | S |
| `packages/gui-plugins/src/file/artifact-toolbar.tsx` | 161 | `}` | Barra de ferramentas do artefato: modo, cópia e menus | U | N |
| `packages/gui-plugins/src/file/artifact-view-machine.ts` | 396 | `}` | Máquina de estado do visualizador de artefatos | U | N |
| `packages/gui-plugins/src/file/artifact-view.tsx` | 1031 | `}` | Visualizador de arquivos: imagem, vídeo, áudio, PDF/HTML, tabela, markdown | U,S | S |
| `packages/gui-plugins/src/file/artifact.ts` | 225 | `}` | Utilitários de conteúdo, CSV, blob URL, frontmatter e caminhos | S,U | S |
| `packages/gui-plugins/src/file/browser.tsx` | 502 | `}` | Aba de navegação de arquivos com busca no servidor | U,X | S |
| `packages/gui-plugins/src/file/context.ts` | 67 | `}` | Tipos do estado compartilhado da view de arquivos | U | N |
| `packages/gui-plugins/src/file/contract.ts` | 10 | `}, "file.source">("file.source")` | Contrato para abrir arquivo como fonte | U | N |
| `packages/gui-plugins/src/file/drag.ts` | 35 | `}` | Dados de arrastar arquivo e imagem de arrasto | U | N |
| `packages/gui-plugins/src/file/find.tsx` | 376 | `}` | Busca em previews e script de busca no HTML sandbox | S,U | S |
| `packages/gui-plugins/src/file/index.ts` | 76 | `})` | Registro do plugin: store de app e i18n sob demanda | U | N |
| `packages/gui-plugins/src/file/label.tsx` | 22 | `}` | Conteúdo visual do rótulo de aba de arquivo | U | N |
| `packages/gui-plugins/src/file/link-exists-machine.ts` | 137 | `}` | Cache de existência de caminhos de link com TTL e tentativas | C,L | S |
| `packages/gui-plugins/src/file/link-open-machine.ts` | 249 | `}` | Máquina de estados para abrir link clicado com timeout | L | S |
| `packages/gui-plugins/src/file/list.tsx` | 224 | `}` | Lista virtualizada de resultados de busca de arquivos | U | N |
| `packages/gui-plugins/src/file/mobile.tsx` | 116 | `}` | Painel de arquivos do celular com abas e navegação | U | N |
| `packages/gui-plugins/src/file/open-in-app-machine.ts` | 185 | `}` | Máquina de estados de abrir no app: checagem e lançamento | L | S |
| `packages/gui-plugins/src/file/open-in-app.tsx` | 395 | `}` | Controles e menus de abrir no app e copiar caminho | U | N |
| `packages/gui-plugins/src/file/path.ts` | 43 | `}` | Conversão de caminhos para URL e para abrir no app | U | N |
| `packages/gui-plugins/src/file/picker-machine.ts` | 190 | `}` | Filtros por sessão e foco pendente do campo "Abrir arquivo" | U | N |
| `packages/gui-plugins/src/file/pierre-tree-machine.ts` | 679 | `}` | máquina da árvore de arquivos: sincronia, rolagem e git status | U | N |
| `packages/gui-plugins/src/file/pierre-tree.tsx` | 503 | `}` | árvore de arquivos Pierre: montagem, eventos e arrastar | U | N |
| `packages/gui-plugins/src/file/renderer.tsx` | 1030 | `export default setup` | plugin de arquivos: abas, links, existência e abertura | C,L | S |
| `packages/gui-plugins/src/file/resolve-link.ts` | 152 | `}` | interpreta links de arquivo e procura por nome | S | S |
| `packages/gui-plugins/src/file/scroll-machine.ts` | 272 | `}` | restaura a rolagem do arquivo e a grava após interação | U | N |
| `packages/gui-plugins/src/file/search-machine.ts` | 202 | `}` | busca de arquivos com timeout de 10 s e resultado antigo esmaecido | L | N |
| `packages/gui-plugins/src/file/styles.ts` | 5 | `export default [tree, artifact, mobile].` | CSS do arquivo, carregado sob demanda | U | N |
| `packages/gui-plugins/src/file/tree-model.ts` | 239 | `}` | modelo das listas de arquivos e de mudanças | U | N |
| `packages/gui-plugins/src/file/view.tsx` | 572 | `}` | visualização do arquivo: rolagem, comentários e busca | U | N |
| `packages/gui-plugins/src/goal/index.ts` | 9 | `export default Plugin.define({ icons: {` | ícones e textos do /goal | U | N |
| `packages/gui-plugins/src/goal/machine.ts` | 364 | `}` | estado do /goal: busca com retries, comandos únicos e cache | L | S |
| `packages/gui-plugins/src/goal/renderer.tsx` | 287 | `export default setup` | UI do /goal acima do compositor: pílula, painel e comandos | L | S |
| `packages/gui-plugins/src/icon-name.typecheck.ts` | 9 | `export const iconNamesMatch: Same<AppIco` | verificação de tipos dos nomes de ícones | U | N |
| `packages/gui-plugins/src/main.ts` | 35 | `})` | lista os plug-ins integrados no processo principal | X | N |
| `packages/gui-plugins/src/microsoft-office/document.tsx` | 436 | `}` | visualizador do Word: páginas, camada de texto e pintura | U | N |
| `packages/gui-plugins/src/microsoft-office/document.worker.ts` | 360 | `}` | motor do Word no worker: abre, layout em passos, páginas sob demanda | C,P | S |
| `packages/gui-plugins/src/microsoft-office/fonts-cjk.ts` | 3 | `export const CJK_FONT_ASSET_URLS = undef` | desativa o pacote CJK de cerca de 33 MB | U | N |
| `packages/gui-plugins/src/microsoft-office/fonts.ts` | 75 | `}` | fontes locais do Office, sem requisição externa | S | S |
| `packages/gui-plugins/src/microsoft-office/index.ts` | 7 | `})` | registra o plug-in de visualização do Office | U | N |
| `packages/gui-plugins/src/microsoft-office/links.ts` | 22 | `}` | links do Office: só web e e-mail são abertos | S | S |
| `packages/gui-plugins/src/microsoft-office/office-worker.ts` | 124 | `}` | ciclo do worker de cada abertura, timeout e encerramento | L | N |
| `packages/gui-plugins/src/microsoft-office/pages-machine.ts` | 356 | `}` | estado das páginas: zoom, fatias de linhas e rolagem | U | N |
| `packages/gui-plugins/src/microsoft-office/pages.tsx` | 387 | `}` | coluna de páginas: só as perto da tela têm bitmap | C | N |
| `packages/gui-plugins/src/microsoft-office/paper.ts` | 2 | `export const paper = "#ffffff"` | cor de papel fixa das páginas | U | N |
| `packages/gui-plugins/src/microsoft-office/presentation.tsx` | 303 | `}` | visualizador de slides: pintura por escala e SVG | P | S |
| `packages/gui-plugins/src/microsoft-office/presentation.worker.ts` | 373 | `}` | worker de slides: imagens limitadas e orçamento de sombras | P,C | S |
| `packages/gui-plugins/src/microsoft-office/renderer.tsx` | 57 | `export default setup` | escolhe o visualizador pelos bytes antes do motor | S | S |
| `packages/gui-plugins/src/microsoft-office/sheet-activate.ts` | 35 | `}` | ativa uma folha e restaura a anterior se falhar | L | N |
| `packages/gui-plugins/src/microsoft-office/sheet-cells.ts` | 188 | `}` | células, faixas, mesclagens e intervalos da planilha | U | N |
| `packages/gui-plugins/src/microsoft-office/sheet-frame-machine.ts` | 286 | `}` | quadros da planilha: reuso durante rolagem, liquidação em 150 ms | C,L | S |
| `packages/gui-plugins/src/microsoft-office/sheet-frame.ts` | 158 | `}` | desenha quadros de células, com ladrilhos se o motor recusar | T | N |
| `packages/gui-plugins/src/microsoft-office/sheet-paint.ts` | 357 | `}` | pinta células, cabeçalhos e seleção | U | N |
| `packages/gui-plugins/src/microsoft-office/sheet-pick-machine.ts` | 138 | `}` | troca de folhas: só a escolha mais recente vale | L | N |
| `packages/gui-plugins/src/microsoft-office/sheet-pointer-machine.ts` | 169 | `}` | gesto de ponteiro da grade: arrastar, selecionar, seguir link | U | N |
| `packages/gui-plugins/src/microsoft-office/sheet-protocol.ts` | 88 | `}` | tipos do protocolo entre janela e worker da planilha | U | N |
| `packages/gui-plugins/src/microsoft-office/slide-fonts-machine.ts` | 290 | `}` | máquina de fontes do deck: cargas, lotes e ordem de registro | U | N |
| `packages/gui-plugins/src/microsoft-office/slide-fonts.ts` | 157 | `}` | carrega e registra fontes do deck no motor e no navegador | U | N |
| `packages/gui-plugins/src/microsoft-office/slide-paint-machine.ts` | 322 | `}` | pintura dos slides por escala, com vetores e timeout de 30 s | U | N |
| `packages/gui-plugins/src/microsoft-office/slide-protocol.ts` | 50 | `}` | limite de 2560 px por imagem decodificada e tipos de pintura | P,T | S |
| `packages/gui-plugins/src/microsoft-office/slide-text.ts` | 334 | `}` | lê fontes e scripts do deck; remove mídia do pacote antes | P | S |
| `packages/gui-plugins/src/microsoft-office/spreadsheet.tsx` | 1165 | `}` | grade de planilha: quadros, seleção e cópia limitada a 200000 células | U | N |
| `packages/gui-plugins/src/microsoft-office/spreadsheet.worker.ts` | 259 | `}` | worker da planilha: abre, pinta quadros e lê células | T | S |
| `packages/gui-plugins/src/microsoft-office/word-images.ts` | 105 | `}` | decodifica imagens do Word com orçamento e LRU | P | S |
| `packages/gui-plugins/src/microsoft-office/word-layout-machine.ts` | 219 | `}` | layout do Word em passos de 24 ms, com custo médio | L | S |
| `packages/gui-plugins/src/microsoft-office/word-paint-machine.ts` | 174 | `}` | pintura das páginas do Word com timeout de 30 s | L | N |
| `packages/gui-plugins/src/microsoft-office/word-protocol.ts` | 78 | `}` | tipos do protocolo entre janela e worker do Word | U | N |
| `packages/gui-plugins/src/microsoft-office/word-text.ts` | 260 | `}` | camada de texto invisível das páginas do Word | U | N |
| `packages/gui-plugins/src/microsoft-office/worker-machine.ts` | 111 | `}` | estado de abertura do worker do Office, timeout de 60 s | L | N |
| `packages/gui-plugins/src/microsoft-office/worker-rpc-machine.ts` | 336 | `}` | máquinas puras do protocolo RPC do worker Office | X | N |
| `packages/gui-plugins/src/microsoft-office/worker-rpc.ts` | 292 | `}` | drivers RPC: cancelamento, substituição por chave, transferíveis | L | N |
| `packages/gui-plugins/src/pairing/contract.ts` | 24 | `})` | contrato IPC do pareamento | X | N |
| `packages/gui-plugins/src/pairing/copy-machine.ts` | 107 | `}` | botão de copiar link com timeout de 5 s e feedback de 2 s | U | N |
| `packages/gui-plugins/src/pairing/dispatch.ts` | 42 | `}` | laço que aplica um evento por vez e roda efeitos | U | N |
| `packages/gui-plugins/src/pairing/index.ts` | 5 | `export default Plugin.define({ icons: {` | registra ícone e textos do pareamento | U | N |
| `packages/gui-plugins/src/pairing/machine.ts` | 869 | `}` | pareamento: leitura remota com retry e backoff, código e QR | L | S |
| `packages/gui-plugins/src/pairing/main-machine.ts` | 239 | `}` | fila serial dos comandos opencode service no processo principal | L | N |
| `packages/gui-plugins/src/pairing/main.ts` | 130 | `export default setup` | comandos do serviço opencode e cafeína da tela no processo principal | L | S |
| `packages/gui-plugins/src/pairing/page.tsx` | 486 | `}` | página de pareamento: estado remoto, diálogo, QR e cópia | L | S |
| `packages/gui-plugins/src/pairing/remote.ts` | 7 | `}` | extrai a origem HTTPS do túnel de acesso remoto | X | N |
| `packages/gui-plugins/src/pairing/renderer.tsx` | 66 | `export default setup` | registra a configuração e o comando de pareamento | X | N |
| `packages/gui-plugins/src/renderer.ts` | 55 | `})` | lista de plugins integrados da janela | X | N |
| `packages/gui-plugins/src/review/contract.ts` | 31 | `export const ReviewDetails = Contract.de` | contrato de detalhes de revisão da sessão | X | N |
| `packages/gui-plugins/src/review/detail-machine.ts` | 250 | `}` | patch completo de um arquivo: escopo, contexto limitado, retry | T,L | S |
| `packages/gui-plugins/src/review/folder-machine.ts` | 404 | `}` | entradas de pastas não-rastreadas: carga, retry e descarte | L | S |
| `packages/gui-plugins/src/review/index.ts` | 138 | `})` | registra stores de diff, painel e sessão e i18n por idioma | U | N |
| `packages/gui-plugins/src/review/init-git-machine.ts` | 152 | `}` | cria repositório Git por sessão, com timeout de 30 s | L | N |
| `packages/gui-plugins/src/review/kinds.ts` | 191 | `}` | caminhos, tipos de mudança e ordem da árvore | U | N |
| `packages/gui-plugins/src/review/machine.ts` | 274 | `}` | máquina de estado do diff: timeout, refresh, cache | L | S |
| `packages/gui-plugins/src/review/mobile.tsx` | 91 | `}` | lista de revisão em tela estreita | U | N |
| `packages/gui-plugins/src/review/model.ts` | 1123 | `}` | modelo da revisão: diffs, modo, comentários, detalhe | T | S |
| `packages/gui-plugins/src/review/panel.tsx` | 516 | `}` | painel de revisão desktop e carregamento do patch | L,U | S |
| `packages/gui-plugins/src/review/parts.tsx` | 141 | `}` | textos de estado vazio e falha da revisão | U | N |
| `packages/gui-plugins/src/review/render-machine.ts` | 74 | `}` | adia a renderização um frame após trocar de sessão | U | N |
| `packages/gui-plugins/src/review/renderer.tsx` | 403 | `}` | registra painel, aba e provedores de mudanças | X,C | S |
| `packages/gui-plugins/src/review/screen-machine.ts` | 199 | `}` | ciclo de vida do modelo por tela, com demanda | U | N |
| `packages/gui-plugins/src/review/scroll-machine.ts` | 265 | `}` | restaura e rola a lista estreita por quadros, até 60 quadros | U | N |
| `packages/gui-plugins/src/review/settings.tsx` | 28 | `}` | linha de configuração de quebra de linha | U | N |
| `packages/gui-plugins/src/schemes.ts` | 9 | `]` | esquema customizado do preview, privilégios de scheme | S | N |
| `packages/gui-plugins/src/sources/index.ts` | 4 | `export default Plugin.define({ i18n: { e` | exporta o plugin de fontes com i18n | U | N |
| `packages/gui-plugins/src/sources/panel.tsx` | 36 | `}` | aba de fontes do turno com abertura de links | U | N |
| `packages/gui-plugins/src/sources/renderer.tsx` | 95 | `export default setup` | abas transitórias de fontes por turno | U | N |
| `packages/gui-plugins/src/ssh/add-machine.ts` | 63 | `}` | máquina de estado do diálogo de adicionar SSH | U | N |
| `packages/gui-plugins/src/ssh/askpass.ts` | 94 | `}` | auxiliar de senha SSH por socket com token | S | S |
| `packages/gui-plugins/src/ssh/bootstrap.ts` | 160 | `})` | instala e inicia a CLI remota por SSH, com versão fixada | X | N |
| `packages/gui-plugins/src/ssh/command.ts` | 243 | `}` | executa ssh com argumentos validados e cauda de saída limitada | T | S |
| `packages/gui-plugins/src/ssh/contract.ts` | 89 | `})` | esquemas IPC das conexões SSH | X | N |
| `packages/gui-plugins/src/ssh/controller.ts` | 345 | `})` | Executa os efeitos SSH: túnel, askpass e controle | S | S |
| `packages/gui-plugins/src/ssh/cover.tsx` | 66 | `}` | Capa de conexão SSH com botão de reconectar | U | N |
| `packages/gui-plugins/src/ssh/dialog-machine.ts` | 249 | `}` | Máquina do diálogo SSH: prompts e envio | U | N |
| `packages/gui-plugins/src/ssh/dialog.tsx` | 236 | `}` | Diálogo SSH para adicionar e conectar servidores | U | N |
| `packages/gui-plugins/src/ssh/index.ts` | 71 | `})` | Registra o plugin SSH e os idiomas | U | N |
| `packages/gui-plugins/src/ssh/main-machine.ts` | 532 | `}` | Máquina SSH: tentativas, reconexão e prompts por janela | L | S |
| `packages/gui-plugins/src/ssh/main.ts` | 75 | `export default setup` | Plugin SSH principal: armazenamento e provedor | U | N |
| `packages/gui-plugins/src/ssh/name.ts` | 28 | `}` | Nome de exibição e hostname de um alvo SSH | U | N |
| `packages/gui-plugins/src/ssh/remote-cli.ts` | 137 | `})` | Scripts shell do CLI remoto: aspas, versão e instalação | S | S |
| `packages/gui-plugins/src/ssh/renderer.tsx` | 254 | `export default setup` | Registra o SSH: lista de servidores, menus e diálogos | U | N |
| `packages/gui-plugins/src/ssh/row.tsx` | 97 | `}` | Linha de servidor SSH com autenticar e menu | U | N |
| `packages/gui-plugins/src/ssh/state.ts` | 217 | `}` | Estado SSH por janela e estados de servidor | U | N |
| `packages/gui-plugins/src/ssh/window-machine.ts` | 533 | `}` | Tentativas SSH por janela: prompts, cancelar e restaurar | L | N |
| `packages/gui-plugins/src/terminal/connection-machine.ts` | 285 | `}` | Conexão WebSocket de um PTY: restaurar, reproduzir, controlar | L | N |
| `packages/gui-plugins/src/terminal/connection.ts` | 112 | `}` | Liga o socket do terminal ao escritor e ao emulador | U | N |
| `packages/gui-plugins/src/terminal/dispatch.ts` | 44 | `}` | Laço de despacho das máquinas de terminal | U | N |
| `packages/gui-plugins/src/terminal/focus-machine.ts` | 112 | `}` | Pedido único de foco de terminal: alvo, overlay e cancelamento | U | N |
| `packages/gui-plugins/src/terminal/focus.ts` | 23 | `}` | Move o foco para o textarea do terminal | U | N |
| `packages/gui-plugins/src/terminal/hover-label.ts` | 20 | `}` | Rótulo visível de um link OSC 8 para confirmar | S | S |
| `packages/gui-plugins/src/terminal/index.ts` | 74 | `})` | Registra o plugin de terminal e os idiomas | U | N |
| `packages/gui-plugins/src/terminal/inline-rename.ts` | 93 | `}` | Renomear inline de aba de terminal | U | N |
| `packages/gui-plugins/src/terminal/label.tsx` | 71 | `}` | Rótulo de aba de terminal com renomear e fechar | U | N |
| `packages/gui-plugins/src/terminal/machine.ts` | 767 | `}` | Máquina das listas de terminais por sessão e servidor | L | N |
| `packages/gui-plugins/src/terminal/model.ts` | 661 | `}` | Espelha os terminais de cada sessão a partir do servidor | L | N |
| `packages/gui-plugins/src/terminal/pane-machine.ts` | 260 | `}` | Máquina de um painel de terminal: carregar, conectar, falhar | L | N |
| `packages/gui-plugins/src/terminal/panel.tsx` | 280 | `}` | Painel de terminais da sessão, com abas e superfícies | U | N |
| `packages/gui-plugins/src/terminal/props.ts` | 16 | `}` | Props de um terminal: ptyID, servidor e citação | U | N |
| `packages/gui-plugins/src/terminal/quote-machine.ts` | 381 | `}` | Máquina da barra Citar sobre a seleção do terminal | P | S |
| `packages/gui-plugins/src/terminal/quote.tsx` | 218 | `}` | Barra flutuante para citar a seleção do terminal | U | N |
| `packages/gui-plugins/src/terminal/rename-machine.ts` | 98 | `}` | Renomear aba de terminal: armar, editar e salvar | U | N |
| `packages/gui-plugins/src/terminal/renderer.tsx` | 298 | `export default setup` | Registra o terminal: comandos, painel e menus | U | N |
| `packages/gui-plugins/src/terminal/runtime-adapters.ts` | 34 | `}` | Adaptadores seguros para dispose, opções e link do ghostty-web | U | N |
| `packages/gui-plugins/src/terminal/surface-machine.ts` | 186 | `}` | Quais terminais ficam montados no painel da sessão | L | N |
| `packages/gui-plugins/src/terminal/tab.tsx` | 112 | `}` | Aba de terminal na visão estreita, com renomear | U | N |
| `packages/gui-plugins/src/terminal/terminal-key-event.ts` | 58 | `}` | Teclas e links de terminal: quais abrem e quais são bloqueados | S | S |
| `packages/gui-plugins/src/terminal/terminal.tsx` | 652 | `}` | Um terminal: emulador, socket, links e tamanho | S | S |
| `packages/gui-plugins/src/terminal/title.ts` | 41 | `}` | Títulos padrão de terminal e rótulo da aba | U | N |
| `packages/gui-plugins/src/terminal/writer.ts` | 87 | `}` | Fila de escrita do terminal que espera confirmação de cada bloco | L | N |
| `packages/gui-plugins/src/updater/action.ts` | 37 | `}` | Escolhe a ação de atualização mostrada ao usuário | U | N |
| `packages/gui-plugins/src/updater/actions.tsx` | 110 | `}` | Ações de checagem e instalação com diálogo de download | U | N |
| `packages/gui-plugins/src/updater/index.ts` | 94 | `})` | Registra o plugin de atualização, stores e idiomas | U | N |
| `packages/gui-plugins/src/updater/log.ts` | 41 | `}` | Converte logs do Effect para o log do desktop | U | N |
| `packages/gui-plugins/src/updater/machine.ts` | 919 | `}` | Máquina de atualização: checagens, downloads e reinício | L | S |
| `packages/gui-plugins/src/updater/main.ts` | 138 | `export default setup` | Plugin principal: menu, diálogos e ciclo de reinício | U | N |
| `packages/gui-plugins/src/updater/platform.ts` | 160 | `)` | Adaptador do electron-updater: checagem, download e reinício | U | N |
| `packages/gui-plugins/src/updater/renderer.tsx` | 203 | `export default setup` | Renderiza atualizações no menu, na barra e nas configurações | U | N |
| `packages/gui-plugins/src/updater/section.tsx` | 65 | `}` | Seção de atualização nas configurações | U | N |
| `packages/gui-plugins/src/updater/web-driver.ts` | 200 | `}` | Executa a máquina web com service worker e recarga | U | N |
| `packages/gui-plugins/src/updater/web-machine.ts` | 222 | `}` | Máquina do app web: checagem, pronto e recarga | L | N |
| `packages/gui-plugins/src/updater/web.tsx` | 103 | `}` | Atualização do app web com toast e configurações | U | N |
| `packages/gui-plugins/src/updater/whats-new-machine.ts` | 97 | `}` | Decide o What's New após atualização e carrega destaques | U | N |
| `packages/gui-plugins/src/updater/whats-new.tsx` | 304 | `}` | Carrega o changelog externo e mostra o diálogo de destaques | T | S |
| `packages/gui-plugins/src/updater/window-machine.ts` | 73 | `}` | Ação de checagem ou instalação da janela sem repetir pedidos | L | N |
| `packages/gui-plugins/src/wsl/add-machine.ts` | 56 | `}` | Carrega o diálogo de adição WSL sob demanda, com tentativa | L | N |
| `packages/gui-plugins/src/wsl/contract.ts` | 104 | `})` | Esquemas e contrato IPC do WSL | T | S |
| `packages/gui-plugins/src/wsl/dialog-machine.ts` | 322 | `}` | Máquina de estado do diálogo de adição WSL | L | N |
| `packages/gui-plugins/src/wsl/dialog.tsx` | 492 | `}` | Diálogo para adicionar servidores WSL | U | N |
| `packages/gui-plugins/src/wsl/index.ts` | 72 | `})` | Registra o plugin WSL para Windows e idiomas | U | N |
| `packages/gui-plugins/src/wsl/local.ts` | 41 | `}` | Compila o CLI Linux local, só em desenvolvimento | U | N |
| `packages/gui-plugins/src/wsl/machine.ts` | 652 | `}` | Máquina de estado dos jobs WSL com fence por attempt | U | N |
| `packages/gui-plugins/src/wsl/main.ts` | 95 | `export default setup` | Registra o plugin WSL e o controlador de servidores | U | N |
| `packages/gui-plugins/src/wsl/model.ts` | 369 | `}` | Modelo de linhas e botões do diálogo de adição WSL | U | N |
| `packages/gui-plugins/src/wsl/probe-machine.ts` | 143 | `}` | Máquina de sondas WSL: uma por vez, timeout e falhas | L | S |
| `packages/gui-plugins/src/wsl/probes.ts` | 107 | `}` | Hook Solid que executa as sondas e aplica a máquina | U | N |
| `packages/gui-plugins/src/wsl/remote-cli.ts` | 49 | `}` | Scripts shell de descoberta, versão e instalação do CLI | S | S |
| `packages/gui-plugins/src/wsl/renderer.tsx` | 164 | `export default setup` | Renderiza a linha WSL e registra menus e diálogo lazy | U | N |
| `packages/gui-plugins/src/wsl/row-view.ts` | 25 | `}` | Visão da linha WSL: versão e ação do botão | U | N |
| `packages/gui-plugins/src/wsl/row.tsx` | 76 | `}` | Linha de configuração WSL com botão e menu | U | N |
| `packages/gui-plugins/src/wsl/runtime.ts` | 441 | `}` | Executa wsl.exe e PowerShell com timeout e decodificação | S | S |
| `packages/gui-plugins/src/wsl/servers.ts` | 330 | `}` | Controlador que executa efeitos da máquina WSL e sidecars | L | N |
| `packages/gui-plugins/src/wsl/sidecar.ts` | 186 | `}` | Inicia o servidor OpenCode na distro com senha e saúde | S | S |
