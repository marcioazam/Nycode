# Leitura integral: packages-session-ui

OpenCode `fc31a485`. 159/159 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (21)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/session-ui/src/actions.ts:37-52` | \[L\] Entradas pendentes do servidor com estados starting\|steering\|stranded\|queued\|sending; um steer pode virar fila ou ser removido, e só aparece como espera enquanto steering ou stranded. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/components/file-media-machine.ts:37-45` | \[L,U\] Leitura remota de imagem/áudio com timeout de 15 s (FILE\_MEDIA\_READ\_TIMEOUT\_MS); falha ou timeout mantém a mídia anterior do mesmo arquivo e só um novo erro troca o estado. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/components/line-comment-annotations.tsx:250-300` | \[P\] Comentário salvo e rascunho viram payload {comment, selection, send} enviado pelo driver; o send marca se o texto vai ao agente agora. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/components/line-comment-machine.ts:60-170` | \[P\] Comentário de linha com flag send no submit: texto de rascunho e edição é preservado ao trocar a seleção (holdsText), e só submit-draft/submit-edit levam o texto para envio. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/components/line-comment.tsx:150-260` | \[P\] Editor de comentário com lista de menções @arquivo (mention.load, timeout MENTION\_TIMEOUT\_MS) que insere o caminho no texto enviado ao modelo. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/components/markdown-cache.tsx:95-150` | \[S\] Allowlist DOMPurify de tags e atributos para markdown do modelo; links de app e arquivos locais são isolados, imagens locais ficam inertes, SVG paint restrito por regex. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/components/markdown-image-machine.ts:1-20` | \[L,U\] Leitura de imagem local com timeout de 15 s (IMAGE\_READ\_TIMEOUT\_MS), até 3 retries (IMAGE\_MAX\_RETRIES) e backoff 1 s dobrando (IMAGE\_RETRY\_BASE\_MS \* 2 \*\* falhas). | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/components/markdown-image.ts:1-40` | \[P\] Normaliza links e imagens locais (file:, file.ts:42, #L42-L58) antes de virar caminho de arquivo; esquemas não-locais ficam externos. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/components/markdown-inline-code-kind.ts:1-39` | \[S\] Decide por sintaxe se código inline é caminho (exige ., / ou nome conhecido; rejeita {}\<\>"';=\|&\*,) e barra \\host\share para não conectar a host de rede. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/components/markdown-worker-machine.ts:1-30` | \[L\] Worker de markdown com cooldown de falha que dobra (WORKER\_RETRY\_DELAY\_MS 2 s, teto 60 s), watchdog de 15 s sem progresso (WORKER\_HANG\_TIMEOUT\_MS) e 60 s no primeiro boot (WORKER\_BOOT\_TIMEOUT\_MS). | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/timeline/projection.ts:~1-1261` | \[T,L\] unwrapErrorMessage remove o prefixo Error: e desembrulha JSON aninhado (uma vez, se o conteúdo for string JSON) antes de mostrar type: message; usageLimit só aceita retryAfterMs finito entre 0 e 45 dias antes de virar resetAt. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/timeline/session-timeline-row.tsx:~1-1676` | \[M\] aviso de orçamento (provider.budget-limit ou model-budget-limit) mostra o instante de reset e oferece a ação de trocar para outro modelo (chooseModel). | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/timeline/turn-phase-machine.ts:~1-112` | \[L\] fases do turno: retrying com tentativa e próximo instante, failed com limite de uso (free-limit, go-limit, budget), interrupted detectado por substring abort ou interrupt no tipo do erro. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/tools/ansi.ts:1-8` | \[T\] remove sequências ANSI (CSI e OSC); a OSC para no primeiro terminador, para que ESC \] sem fim não reescaneie a entrada. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/tools/run-machine.ts:~1-185` | \[C,L\] shell já salvo (completed, exited, timeout, killed) não é lido de novo; a saída seguida é descartada quando o shell muda. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/tools/shell-output-machine.ts:~1-233` | \[L\] leitura de saída de shell com backoff exponencial de 1 s até 16 s (SHELL\_MAX\_BACKOFF\_MS) após falhas, timeout de leitura de 15 s, 3 retentativas para shell já encerrada e poll de 1 s enquanto roda. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/tools/shell-output.ts:~1-91` | \[P,L\] cache por shell (32 entradas) com cauda de 64 KiB e cursor, para retomar do ponto certo ao remontar; shell ausente é lembrada (512 entradas) e não é pedida de novo. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/tools/tool-renderer.tsx:~1600-1640` | \[T\] execute mostra só as últimas 10 chamadas (executeCallsShown) e revela 50 por vez (executeCallsRevealed); a saída passa por stripAnsi. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/tools/tool-renderer.tsx:~1990-2030` | \[T\] CurrentFileToolGroup: sem metadata.files, edit gera o patch com createTwoFilesPatch e conta linhas por diffLines, write conta as linhas do conteúdo. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/tools/tool-renderer.tsx:~50-80` | \[T\] optional/toolInput/toolMetadata decodificam cada campo sozinhos com catchDecoding; campo malformado vira ausente e entrada que não é objeto vira {}, sem derrubar a renderização. | C (R22, camada 2): UI de sessão |
| `packages/session-ui/src/v2/components/session-review-file-preview-v2.tsx:~1-266` | \[P\] comentário de linha envia preview com o trecho das linhas selecionadas (previewSelectedLines) junto ao texto do comentário. | C (R22, camada 2): UI de sessão |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/session-ui/playwright.components.config.ts` | 4 | `export default componentConfig(fileURLTo` | config do Playwright para componentes | U | N |
| `packages/session-ui/playwright.local.config.ts` | 2 | `export default { ...base, projects: base` | config local do Playwright usando Chrome | U | N |
| `packages/session-ui/src/actions.ts` | 54 | `}` | ações do usuário: comentários, anexos, fila de steer | L | S |
| `packages/session-ui/src/components/apply-patch-file.ts` | 122 | `}` | agrupa diffs de patch por arquivo | U | N |
| `packages/session-ui/src/components/basic-tool.tsx` | 258 | `}` | cabeçalho de ferramenta com argumentos de exibição | U | N |
| `packages/session-ui/src/components/copy-machine.ts` | 78 | `}` | estado do botão copiar | U | N |
| `packages/session-ui/src/components/copy.ts` | 85 | `}` | escreve na área de transferência com fallback | U | N |
| `packages/session-ui/src/components/diagram-preview.tsx` | 28 | `}` | abre prévia maximizada de diagrama | U | N |
| `packages/session-ui/src/components/disclosure-machine.ts` | 188 | `}` | estado de abrir/fechar bloco de ferramenta | U | N |
| `packages/session-ui/src/components/disclosure.ts` | 129 | `}` | estado de abrir e fechar corpo de bloco | U | N |
| `packages/session-ui/src/components/dock-prompt.tsx` | 29 | `}` | moldura de prompt de pergunta ou permissão | U | N |
| `packages/session-ui/src/components/file-comment-selection.tsx` | 146 | `}` | barra flutuante para comentar texto selecionado | U | N |
| `packages/session-ui/src/components/file-media-machine.ts` | 165 | `}` | máquina de leitura remota de mídia de arquivo | L,U | S |
| `packages/session-ui/src/components/file-media.tsx` | 323 | `}` | renderiza imagem, áudio e SVG de arquivos | U | N |
| `packages/session-ui/src/components/file-search.tsx` | 73 | `}` | barra de busca dentro do arquivo | U | N |
| `packages/session-ui/src/components/file.tsx` | 1300 | `}` | visualizador de arquivo e diff com Pierre | U | N |
| `packages/session-ui/src/components/image-preview.tsx` | 35 | `}` | abre imagem de markdown em diálogo | U | N |
| `packages/session-ui/src/components/line-comment-annotations.tsx` | 580 | `}` | anotações de comentário de linha no visualizador | P,U | S |
| `packages/session-ui/src/components/line-comment-machine.ts` | 262 | `}` | máquina de estados dos comentários de linha | P | S |
| `packages/session-ui/src/components/line-comment-styles.ts` | 293 | `}` | CSS injetado dos comentários de linha | U | N |
| `packages/session-ui/src/components/line-comment.tsx` | 448 | `}` | componentes de comentário e editor com menções | P,U | S |
| `packages/session-ui/src/components/link-segments.ts` | 20 | `}` | separa texto em trechos com links http(s) | U | N |
| `packages/session-ui/src/components/linked-text.tsx` | 21 | `}` | renderiza texto com links externos | U | N |
| `packages/session-ui/src/components/markdown-cache-machine.ts` | 257 | `}` | máquina de estados do cache de parse markdown | U | N |
| `packages/session-ui/src/components/markdown-cache.tsx` | 556 | `}` | sanitização DOMPurify e cache do markdown renderizado | S,U | S |
| `packages/session-ui/src/components/markdown-clipboard.ts` | 101 | `}` | HTML semântico ao copiar trecho de markdown | U | N |
| `packages/session-ui/src/components/markdown-code-machine.ts` | 200 | `}` | estado de decoração de bloco de código e Mermaid | U | N |
| `packages/session-ui/src/components/markdown-code-state.ts` | 22 | `}` | decide se tokens de código streamado são resetados | U | N |
| `packages/session-ui/src/components/markdown-fragment-links.ts` | 74 | `}` | links de âncora rolam dentro do documento | U | N |
| `packages/session-ui/src/components/markdown-image-machine.ts` | 170 | `}` | máquina de leitura de imagens locais com retry | L,U | S |
| `packages/session-ui/src/components/markdown-image.ts` | 156 | `}` | normaliza caminhos e links locais de markdown | P,U | S |
| `packages/session-ui/src/components/markdown-inline-code-kind.ts` | 39 | `}` | classifica código inline como caminho ou URL | S | S |
| `packages/session-ui/src/components/markdown-mermaid.ts` | 18 | `}` | renderiza Mermaid com import dinâmico | U | N |
| `packages/session-ui/src/components/markdown-phase-machine.ts` | 102 | `}` | fases de prontidão do markdown renderizado | U | N |
| `packages/session-ui/src/components/markdown-projection.ts` | 13 | `}` | projeção completa e reuso de bloco pendente | U | N |
| `packages/session-ui/src/components/markdown-session-links.ts` | 183 | `}` | links e referências de sessão no markdown | U | N |
| `packages/session-ui/src/components/markdown-solid.tsx` | 113 | `}` | renderiza nós markdown em DOM Solid | U | N |
| `packages/session-ui/src/components/markdown-stream.ts` | 95 | `}` | projeta texto streamado em blocos markdown | U | N |
| `packages/session-ui/src/components/markdown-worker-machine.ts` | 516 | `}` | máquina do worker de markdown com retry e watchdog | L,U | S |
| `packages/session-ui/src/components/markdown-worker-protocol.ts` | 73 | `}` | protocolo do worker e diff de blocos de projeção | U | N |
| `packages/session-ui/src/components/markdown-worker.ts` | 250 | `export const disposeStreamingCode = clie` | cliente do worker de markdown | U | N |
| `packages/session-ui/src/components/markdown.tsx` | 1613 | `}` | renderiza markdown com blocos, código, links e pré-visualizações | U | N |
| `packages/session-ui/src/components/markdown.worker.ts` | 189 | `}` | worker de markdown: projeta blocos e destaca código com tokens | U | N |
| `packages/session-ui/src/components/message-file.ts` | 103 | `}` | classifica anexo como anexado e nomeia tipo pelo sufixo | U | N |
| `packages/session-ui/src/components/message-nav.tsx` | 160 | `}` | navegação entre mensagens do usuário com barras de diff | U | N |
| `packages/session-ui/src/components/message-part.tsx` | 4 | `export { CurrentContextToolGroup, Sessio` | reexporta peças de mensagem e grupo de ferramenta | U | N |
| `packages/session-ui/src/components/review-focus-driver.ts` | 143 | `}` | revela comentário focado no DOM e confirma o pedido | U | N |
| `packages/session-ui/src/components/review-focus-machine.ts` | 96 | `}` | máquina de estados do foco de comentário na revisão | U | N |
| `packages/session-ui/src/components/session-diff.ts` | 359 | `}` | normaliza diffs em hunks, com contexto de 4 linhas e cache | U | N |
| `packages/session-ui/src/components/session-error.tsx` | 42 | `}` | cartão de erro da sessão com título separado por dois-pontos | U | N |
| `packages/session-ui/src/components/session-retry.tsx` | 93 | `}` | cartão de nova tentativa com contagem regressiva na tela | U | N |
| `packages/session-ui/src/components/session-review-machine.ts` | 242 | `}` | estado das revisões abertas e montagem de diffs na viewport | U | N |
| `packages/session-ui/src/components/session-review.tsx` | 734 | `}` | revisão de diffs por arquivo, com comentários e diffs grandes | U | N |
| `packages/session-ui/src/components/timeline-separator.tsx` | 70 | `}` | divisória com rótulo para avisos da linha do tempo | U | N |
| `packages/session-ui/src/components/tool-count-label.tsx` | 77 | `}` | rótulo de contagem animado com plural i18n | U | N |
| `packages/session-ui/src/components/tool-count-summary.tsx` | 45 | `}` | lista de contagens animadas de ferramentas | U | N |
| `packages/session-ui/src/components/tool-error-card.tsx` | 203 | `}` | cartão de erro de ferramenta com resumo e cópia | U | N |
| `packages/session-ui/src/components/tool-status-title-machine.ts` | 129 | `}` | máquina de estados da animação de título de status | U | N |
| `packages/session-ui/src/components/tool-status-title.tsx` | 164 | `}` | título de status de ferramenta com animação de troca | U | N |
| `packages/session-ui/src/context/data.tsx` | 108 | `})` | contexto de dados da sessão: agentes, provedores, status e diffs | U | N |
| `packages/session-ui/src/context/index.ts` | 2 | `export * from "./data"` | reexporta o contexto de dados | U | N |
| `packages/session-ui/src/context/markdown.tsx` | 129 | `export const MarkdownContext = context` | Contexto de markdown: handlers de link, imagem, sessão e blocos de código | U | N |
| `packages/session-ui/src/context/sources.tsx` | 35 | `export const useSources = () => useConte` | contexto de fontes do turno | U | N |
| `packages/session-ui/src/document.ts` | 9 | `}` | tipo do documento da sessão: mensagens, status e diffs | U | N |
| `packages/session-ui/src/file-presentation.ts` | 35 | `\| { type: "resource"; text: FilePartSour` | tipos de apresentação de diffs e arquivos | U | N |
| `packages/session-ui/src/message/action-machine.ts` | 73 | `}` | máquina de estados das ações de mensagem do usuário | U | N |
| `packages/session-ui/src/message/agent-label.ts` | 4 | `}` | capitaliza o nome do agente para a etiqueta | U | N |
| `packages/session-ui/src/message/attachment-card.tsx` | 41 | `}` | cartão de anexo com título e subtítulo | U | N |
| `packages/session-ui/src/message/attachment-media-machine.ts` | 214 | `}` | máquina de leitura de mídia de anexo com prazo de 15 s | U | N |
| `packages/session-ui/src/message/comment-card.tsx` | 156 | `}` | cartão de comentário, citação e alvo do comentário | U | N |
| `packages/session-ui/src/message/compaction-entrance-machine.ts` | 94 | `}` | entrada em fases da divisória de compactação (400 ms) | U | N |
| `packages/session-ui/src/message/current-message.tsx` | 158 | `}` | reexporta e monta mensagens do usuário e do assistente | U | N |
| `packages/session-ui/src/message/current-tool-state.ts` | 162 | `}` | lê entrada, saída, erro e chamadas de ferramenta para exibição | U | N |
| `packages/session-ui/src/message/message-content.tsx` | 1392 | `}` | texto, raciocínio e mensagem do usuário renderizados, com fold de 12/8 linhas | U | N |
| `packages/session-ui/src/message/paced-text-machine.ts` | 74 | `}` | revela texto em streaming em fatias de 512 caracteres, a cada 24 ms | U | N |
| `packages/session-ui/src/message/relative-time.ts` | 46 | `}` | rótulo de tempo relativo com relógio compartilhado de 30 s | U | N |
| `packages/session-ui/src/message/user-message-quote-parts.ts` | 17 | `}` | separa comentário em texto e menções @ e formata faixa de linhas | U | N |
| `packages/session-ui/src/message/user-message-quotes.tsx` | 136 | `}` | citações e referências de mensagem do usuário | U | N |
| `packages/session-ui/src/pierre/comment-hover-machine.ts` | 54 | `}` | máquina de estado do botão + de comentário na margem | U | N |
| `packages/session-ui/src/pierre/comment-hover.ts` | 132 | `}` | botão + de comentário na margem e rastreio do ponteiro | U | N |
| `packages/session-ui/src/pierre/comment-selection-machine.ts` | 258 | `}` | barra de comentar sobre seleção de texto em visualizador | U | N |
| `packages/session-ui/src/pierre/commented-lines.ts` | 107 | `}` | marca linhas comentadas no DOM do visualizador | U | N |
| `packages/session-ui/src/pierre/diff-selection.ts` | 92 | `}` | seleção de linhas em diffs: lado, índice e ordem | U | N |
| `packages/session-ui/src/pierre/file-find-machine.ts` | 324 | `}` | máquina de estados da busca Ctrl+F e registro de hosts | U | N |
| `packages/session-ui/src/pierre/file-find.ts` | 538 | `}` | busca Ctrl+F em visualizador de arquivo, com destaques e atalhos | U | N |
| `packages/session-ui/src/pierre/file-runtime.ts` | 43 | `}` | localiza o host do visualizador e espelha o esquema de cor | U | N |
| `packages/session-ui/src/pierre/file-selection.ts` | 141 | `}` | máquina de seleção de linhas por toque, arrasto e números | U | N |
| `packages/session-ui/src/pierre/index.ts` | 345 | `}` | estilos e opções do visualizador de diff Pierre | U | N |
| `packages/session-ui/src/pierre/media.ts` | 141 | `}` | detecta tipo de mídia e monta data URLs de imagem e áudio | U | N |
| `packages/session-ui/src/pierre/render-machine.ts` | 382 | `}` | máquina de estados do desenho do visualizador: pool, linhas e assentamento | U | N |
| `packages/session-ui/src/pierre/selection-bridge.ts` | 83 | `}` | lê a seleção de texto em números de linha do visualizador | U | N |
| `packages/session-ui/src/pierre/selection-machine.ts` | 199 | `}` | máquina de estados da seleção de linhas do visualizador | U | N |
| `packages/session-ui/src/pierre/virtualizer.ts` | 115 | `}` | virtualizador compartilhado por revisão ou log do visualizador | U | N |
| `packages/session-ui/src/pierre/worker.ts` | 47 | `}` | pool de workers de destaque de sintaxe para diffs | U | N |
| `packages/session-ui/src/sources/experiment.ts` | 60 | `export const sourcesExperiment = state` | ajustes do experimento de fontes (chip e painel) | U | N |
| `packages/session-ui/src/sources/site-icon.tsx` | 54 | `}` | letra ou favicon de site, com fallback | U | N |
| `packages/session-ui/src/sources/sources-chip.tsx` | 58 | `}` | chip "N fontes" sob a resposta, com animação | U | N |
| `packages/session-ui/src/sources/sources-expand-machine.ts` | 102 | `}` | máquina de estados de expandir e recolher resultados de busca | U | N |
| `packages/session-ui/src/sources/sources-panel.tsx` | 250 | `}` | painel de buscas e páginas abertas de um turno | U | N |
| `packages/session-ui/src/sources/sources-title.tsx` | 22 | `}` | título da aba Fontes com contagem | U | N |
| `packages/session-ui/src/sources/sources.ts` | 142 | `}` | extrai fontes de buscas e páginas abertas de um turno | U | N |
| `packages/session-ui/src/storybook/current-session-fixtures.ts` | 1493 | `}` | fixtures determinísticas de sessão para histórias de UI | U | N |
| `packages/session-ui/src/storybook/current-session-scenarios.ts` | 77 | `}` | constrói ferramentas e documentos de cenário para histórias | U | N |
| `packages/session-ui/src/storybook/current-session-story.tsx` | 155 | `}` | componente de história com provedores de dados da sessão | U | N |
| `packages/session-ui/src/storybook/index.ts` | 44 | `export { CurrentSessionProviders, Curren` | reexporta fixtures e histórias de sessão | U | N |
| `packages/session-ui/src/timeline-next/compaction.tsx` | 237 | `}` | divisória e resumo de compactação, com uso de tokens exibido | U | N |
| `packages/session-ui/src/timeline-next/errors.ts` | 102 | `}` | texto de erro e limites de uso ou orçamento para exibição | U | N |
| `packages/session-ui/src/timeline-next/event-row.tsx` | 169 | `}` | linha de shells e subagentes em segundo plano | U | N |
| `packages/session-ui/src/timeline-next/events.ts` | 104 | `}` | converte chamadas e avisos em eventos de trabalho em segundo plano | U | N |
| `packages/session-ui/src/timeline-next/index.ts` | 11 | `export { StatusLane } from "./status-lin` | reexporta as peças públicas da linha do tempo | U | N |
| `packages/session-ui/src/timeline-next/nested-rail.ts` | 126 | `}` | linha lateral de conteúdo aninhado, medida no DOM | U | N |
| `packages/session-ui/src/timeline-next/projection.ts` | 1029 | `}` | monta linhas da linha do tempo a partir das mensagens da sessão | U | N |
| `packages/session-ui/src/timeline-next/row.tsx` | 1729 | `}` | renderiza cada linha da linha do tempo next, com notas e erros | U | N |
| `packages/session-ui/src/timeline-next/rules.ts` | 90 | `}` | regras de exibição de chamadas: layout e pensamento aberto | U | N |
| `packages/session-ui/src/timeline-next/separator.tsx` | 74 | `}` | divisória com rótulo para avisos da sessão | U | N |
| `packages/session-ui/src/timeline-next/spacing.ts` | 128 | `}` | calcula espaçamento entre linhas por bloco de autoria | U | N |
| `packages/session-ui/src/timeline-next/status-line.tsx` | 42 | `}` | faixa de status abaixo de turno em andamento | U | N |
| `packages/session-ui/src/timeline-next/status.ts` | 34 | `}` | decide o rótulo de status: aguardando aprovação, resposta ou shell | U | N |
| `packages/session-ui/src/timeline-next/tools/activity-label.ts` | 167 | `}` | monta rótulos de grupo de atividade a partir dos fatos | U | N |
| `packages/session-ui/src/timeline-next/tools/assistant-content.tsx` | 85 | `}` | roteia cada parte da mensagem do assistente para texto, pensamento ou ferramenta | U | N |
| `packages/session-ui/src/timeline-next/tools/context-group.tsx` | 620 | `}` | agrupa atividades em linha colapsável com rótulos de leitura e busca | U | N |
| `packages/session-ui/src/timeline-next/tools/error-card.tsx` | 148 | `}` | cartão de chamada que falhou, aberto ou fechado | U | N |
| `packages/session-ui/src/timeline-next/tools/explore.tsx` | 120 | `}` | renderiza ferramentas de exploração (lista, glob, grep, web) | U | N |
| `packages/session-ui/src/timeline-next/tools/file-group.tsx` | 129 | `}` | agrupa alterações de arquivos e calcula diffs para exibição | U | N |
| `packages/session-ui/src/timeline-next/tools/patch.tsx` | 175 | `}` | exibe alterações de arquivo em acordeão de diffs | U | N |
| `packages/session-ui/src/timeline-next/tools/shell.tsx` | 187 | `}` | exibe chamada de shell, saída e motivo de término | U | N |
| `packages/session-ui/src/timeline-next/tools/thought.tsx` | 88 | `}` | linha de pensamento com duração e trechos em markdown | U | N |
| `packages/session-ui/src/timeline-next/tools/tool-display.tsx` | 120 | `}` | escolhe o renderizador de cada chamada, com cartão de erro | U | N |
| `packages/session-ui/src/timeline/commentary.ts` | 39 | `}` | separa texto de comentário entre chamadas de um turno | U | N |
| `packages/session-ui/src/timeline/detail.ts` | 112 | `}` | predefinições de exibição da linha do tempo e aviso de notas | U | N |
| `packages/session-ui/src/timeline/facts.ts` | 494 | `}` | fatos lidos das partes de mensagem para resumo e posicionamento | U | N |
| `packages/session-ui/src/timeline/group-label-fixtures.ts` | 97 | `} satisfies Record<string, GroupFixtureP` | Fixtures de rótulos de grupos da timeline para testes | U | N |
| `packages/session-ui/src/timeline/place.ts` | 281 | `}` | decide onde cada fato aparece: categoria, grupo e abertura | U | N |
| `packages/session-ui/src/timeline/placement-fixtures.ts` | 366 | `}` | fixtures de mensagens e configurações para testes de posicionamento | U | N |
| `packages/session-ui/src/timeline/placement-reactivity.ts` | 134 | `}` | conta reconstruções de linhas durante streaming e progresso | U | N |
| `packages/session-ui/src/timeline/projection.ts` | 1261 | `}` | Projeção das mensagens em linhas da timeline | U,T,L | S |
| `packages/session-ui/src/timeline/session-timeline-row.tsx` | 1676 | `}` | Renderização das linhas da timeline | U,M | S |
| `packages/session-ui/src/timeline/session-timeline.tsx` | 68 | `}` | Componente da timeline da sessão | U | N |
| `packages/session-ui/src/timeline/steer-arrival-machine.ts` | 134 | `}` | Máquina de chegada de mensagens de direção | U | N |
| `packages/session-ui/src/timeline/timeline-row.ts` | 238 | `}` | Tipos e chaves das linhas da timeline | U | N |
| `packages/session-ui/src/timeline/turn-phase-machine.ts` | 112 | `}` | Máquina de fases do turno | U,L | S |
| `packages/session-ui/src/timeline/user-runs.ts` | 87 | `}` | Agrupamento visual de mensagens do usuário | U | N |
| `packages/session-ui/src/tools/ansi.ts` | 8 | `}` | Remoção de sequências ANSI | U,T | S |
| `packages/session-ui/src/tools/context-group-label.ts` | 123 | `}` | Rótulos de grupos de contexto | U | N |
| `packages/session-ui/src/tools/file-runs.ts` | 35 | `}` | Agrupamento de arquivos por execução | U | N |
| `packages/session-ui/src/tools/project-path.ts` | 18 | `}` | Caminho relativo ao projeto | U | N |
| `packages/session-ui/src/tools/run-machine.ts` | 185 | `}` | Máquina de estado de shell e subagente | U,C,L | S |
| `packages/session-ui/src/tools/shell-output-machine.ts` | 233 | `}` | Máquina de estados do seguidor de saída de shell | U,L | S |
| `packages/session-ui/src/tools/shell-output.ts` | 91 | `}` | Cache e seguidor de saída de shell | U,P,L | S |
| `packages/session-ui/src/tools/tool-renderer.tsx` | 2877 | `})` | Renderização das ferramentas da sessão | U,T | S |
| `packages/session-ui/src/v2/components/line-comment-annotations-v2.tsx` | 215 | `}` | Anotações de comentário de linha v2 | U | N |
| `packages/session-ui/src/v2/components/session-file-panel-v2.tsx` | 149 | `}` | Painel de arquivos v2 e menu de lado da sidebar | U | N |
| `packages/session-ui/src/v2/components/session-progress-indicator-v2.tsx` | 16 | `}` | Indicador de progresso compartilhado | U | N |
| `packages/session-ui/src/v2/components/session-review-empty-changes-v2.tsx` | 17 | `}` | Estado vazio sem alterações | U | N |
| `packages/session-ui/src/v2/components/session-review-empty-no-git-v2.tsx` | 28 | `}` | Estado vazio sem git com ação de iniciar | U | N |
| `packages/session-ui/src/v2/components/session-review-file-preview-v2-virtualize.ts` | 5 | `}` | Limiar de virtualização do diff | U | N |
| `packages/session-ui/src/v2/components/session-review-file-preview-v2.tsx` | 266 | `}` | Prévia de arquivo com comentários de linha | U,P | S |
| `packages/session-ui/src/v2/components/session-review-v2.tsx` | 422 | `}` | Revisão de sessão v2: sidebar, navegação e modo de diff | U | N |
| `packages/session-ui/src/v2/components/sidebar-presence-machine.ts` | 69 | `export const selectSidebarMounted = (sta` | Máquina de estados da presença da sidebar | U | N |
