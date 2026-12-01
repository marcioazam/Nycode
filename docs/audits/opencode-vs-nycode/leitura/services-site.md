# Leitura integral: services-site

OpenCode `fc31a485`. 442/442 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (40)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `services/site/src/client/overlays/markdown.tsx:25-53` | \[P\] alterna a página para o .md alternativo servido pelo Worker, em vez do HTML; a escolha persiste em sessionStorage e o texto vai inteiro ao componente, sem truncamento. | C (R22): site, update, dados, arquivos |
| `services/site/src/component/site/history.ts:39-69` | \[S\] Desfazer/refazer de ajustes de sessão: cada passo guarda valor antes e depois por chave, pilha limitada a 100 passos (limit), mudanças do mesmo grupo em até 500 ms (merge) ou com ponteiro pressionado viram um passo, nova gravação limpa a pilha de refazer. | C (R22): site, update, dados, arquivos |
| `services/site/src/component/site/search-index.ts:1-444` | \[U,P\] Truncamento fixo antes de exibir: corpo de changelog cortado em 800 caracteres, trecho de snippet em 120, no máximo 60 resultados (30 na tela); changelog buscado uma vez e tentado de novo a cada abertura até carregar. O read não mostra números de linha, então o intervalo é o arquivo inteiro. | C (R22): site, update, dados, arquivos |
| `services/site/src/component/site/search-palette.tsx:1-638` | \[S\] Telemetria da busca envia só a contagem de resultados e o tamanho da consulta (query\_len), nunca o texto digitado; o evento de escolha grava o ranking e um alvo normalizado sem idioma. O read não mostra números de linha, então o intervalo é o arquivo inteiro. | C (R22): site, update, dados, arquivos |
| `services/site/src/component/site/settings-transfer.tsx:1-162` | \[S\] Importação de JSON vindo de fora valida antes de aplicar (parseTransfer); importação inválida não altera nada (importSiteSettings devolve falso) e configurações e copy desfazem como um passo único (historyGroup). O read não mostra números de linha, então o intervalo é o arquivo inteiro. | C (R22): site, update, dados, arquivos |
| `services/site/src/component/site/settings.ts:1-1696` | \[S\] Esquema zod com .catch(default) por campo: uma configuração salva inválida cai só no seu default, sem resetar tudo; migrateSettings migra formatos antigos uma vez, gravando a revisão (\*Revision) para não repetir. O read não mostra números de linha, então o intervalo é o arquivo inteiro. | C (R22): site, update, dados, arquivos |
| `services/site/src/component/site/voice/voice-mode.tsx:~1-1154` | (faixas aproximadas; arquivo sem contagem exata) \[M,L\] Cadeia de fallback da escuta: SpeechRecognition, depois MediaRecorder com /api/voice/transcribe, depois roteiro de dev; reinício com espera de 250 ms x 2^(n-1) até 4000 ms; 5 erros de rede viram service; watchdog de 5 s para o reconhecedor que não inicia. A resposta tenta WebM (Opus), MP3, /api/voice/speech, depois speechSynthesis, com 500 m | C (R22): site, update, dados, arquivos |
| `services/site/src/component/video-editor/editor.tsx:~250-300` | \[S\] Cada edição passa por update(), que empilha checkpoint() no undo com limite de 200 snapshots (past.slice(-199)), zera o redo e autosalva com debounce de 500 ms; undo/redo trocam snapshots JSON (faixas aproximadas, arquivo sem contagem exata). | C (R22): site, update, dados, arquivos |
| `services/site/src/component/video-editor/server.ts:1-351` | \[S\] Edição salva por .tmp + rename (troca atômica); restore copia os arquivos atuais para backup/editor-\<timestamp\>-before-restore antes de sobrescrever e renomeia o backup usado para -restored. | C (R22): site, update, dados, arquivos |
| `services/site/src/docs/lib/llms.ts:1-36` | \[P\] renderLlmsTxt gera llms.txt com lista de links Markdown de todas as páginas de cada seção (sem páginas de outro set), para agentes lerem o índice. | C (R22): site, update, dados, arquivos |
| `services/site/src/docs/lib/navigation.ts:≈183-195` | \[P\] docsMarkdownHref monta a URL-twin .md de cada página (index.md para a intro) e docsHref remove a barra final, exceto em api. | C (R22): site, update, dados, arquivos |
| `services/site/src/docs/middleware.ts:1-83` | \[P,C\] docs respondem Markdown com Accept: text/markdown (Vary: Accept), cache public, max-age=300, stale-while-revalidate=3600; /llms.txt e /sitemap.xml são gerados na hora no dev. | C (R22): site, update, dados, arquivos |
| `services/site/src/docs/render.tsx:≈45-52` | \[P\] renderDocsMarkdown acrescenta em toda página Markdown de V1 uma nota (docs.v1.markdownNote, no idioma da página) apontando para a versão atual das docs. | C (R22): site, update, dados, arquivos |
| `services/site/src/docs/route.ts:≈14-37` | \[P\] docsRoute responde a página ou o twin .md conforme accept contenha text/markdown ou text/x-markdown; /intro.md vira /docs/index.md; página ausente de V2 vai para V1 com 302. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/brand-content.ts:≈545-591` | \[P\] brandAgentStyle é anexado ao /brand.md e ao "Rules for agent": escala de cinza de 11 passos com função fixa, contraste mínimo 4,5:1 (texto) e 3:1 (controles), tipografia e formas; é um guia de estilo para agentes que geram páginas. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/changelog-markdown.ts:≈9-40` | \[P\] changelogMarkdown e changelogEntryPageMarkdown geram a página de changelog como Markdown (uma página de 10 entradas, filtro por área, links de paginação), para leitura por agentes. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/changelog-releases.ts:≈1-208` | \[C,L\] releases do GitHub em cache por 15 min (staleValue), espera máxima de 300 ms por página, fallback para cache de disco e depois snapshot marcado como stale; busca no máximo 3 páginas de 100 e para na primeira página curta ou com falha. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/content-negotiation.ts:1-13` | \[P,T\] prefersMarkdown responde Markdown só quando text/markdown (ou text/x-markdown) tem q ≥ o q de text/html no header Accept; padrão é HTML. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/dom-markdown.ts:≈1-174` | \[P\] domMarkdown converte a página renderizada em Markdown pulando scripts, SVG, mídia, botões, aria-hidden, hidden, display:none, sr-only e tablists; sem versão escrita à mão, a página vira Markdown. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/edge-cache.ts:≈41-121` | \[C,L\] staleValue serve valor de memória, depois cache de borda por semana, espera no máximo wait ms pela origem, cai no fallback marcado como stand-in e revalida em segundo plano após freshFor; falha re-tenta só após 60 s. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/github-api.ts:≈6-14` | \[L\] githubFetch chama a API do GitHub sem token com timeout fixo de 8000 ms (AbortSignal.timeout) e devolve undefined em erro; githubJson só parseia resposta ok. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/github-snapshot.ts:≈1-25` | \[C,L\] snapshot de releases gerado no build (import.meta.glob), carregado só quando o caminho de fallback é usado, retornando {} em falha. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/home-markdown.ts:1-62` | \[P\] homeMarkdown gera a home inteira como Markdown (produtos, recursos, Get started, links) para /index.md e para a visualização Markdown da página. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/html-cache.ts:≈20-137` | \[C\] cache de HTML na borda: página pública fresca por 5 min, servida stale por até 24 h, render com stand-in do GitHub só por 30 s; ETag SHA-1 com 304 quando inalterado; erro 5xx com no-store e Retry-After: 60; respostas com cookie ou status diferente de 200 nunca são guardadas. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/legal.ts:~50-120` | \[P\] legalMarkdown gera a versão Markdown que agentes leem: começa com resumo de 5 pontos (legalSummaries) e omite nós marcados data-review (rascunhos de revisão jurídica nunca chegam ao leitor nem ao Markdown); links relativos viram absolutos (linhas aproximadas). | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/legal/privacy-policy.ts:1-1485` | \[S\] Sessões de agentes hospedados são apagadas 30 dias após a última atividade; e-mails completos em 90 dias; dados de Connected Services não treinam modelos (linhas aproximadas, seção Integrations). | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/legal/terms-of-service.ts:1-409` | \[M,S\] Conteúdo enviado a modelos de terceiros segue a retenção do provedor; limites de uso e créditos ficam a critério da OpenCode (linhas aproximadas). | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/llms.ts:1-110` | \[P,X\] llms.txt e llms-full.txt saem de páginas: llmsFullText junta todas as páginas exceto /legal e rascunhos, e demote() soma um nível (#) a cabeçalhos de 1 a 5 níveis fora de cercas de código. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/markdown.ts:1-85` | \[P\] Documento Markdown por página para agentes: nota fixa no topo com a URL canônica, linha de feedback no fim, cabeçalho max-age=3600, stale-while-revalidate=86400. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/meta.ts:19-47` | \[S\] Documento de metadados do client OAuth: client\_id igual à URL do próprio documento, redirect loopback sem porta (RFC 8252 §7.3), token\_endpoint\_auth\_method none; cache 300 s. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/page-markdown.ts:1-154` | \[P,L\] Dados de changelog só são carregados quando a página declara changelog ou releases (markdownContext); páginas de produto mostram 3 entradas e o feed 30. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/product-markdown.ts:1-167` | \[P\] Página de produto em Markdown: até 3 clipes (o 4º só com vídeo pronto), 3 entradas de changelog e 4 notas por entrada (limit: 4). | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/status.ts:1-40` | \[L,C\] Status de serviço com cache de 60 s (freshFor), espera máxima de 300 ms na renderização com barras de fallback, atualização em segundo plano e timeout de 8 s no fetch. | C (R22): site, update, dados, arquivos |
| `services/site/src/lib/voice-answers.ts:1-307` | \[C,P\] Resposta curada: pontua palavras-chave (peso 0,6 por palavra) e similaridade de trigramas (peso 2); só responde se a nota for ≥ 0,75, senão cai em fallbackAnswer, sem chamada de modelo. | C (R22): site, update, dados, arquivos |
| `services/site/src/middleware.ts:1-189` | \[P\] Serve Markdown pela URL .md ou quando o Accept ranqueia text/markdown acima de text/html (valores q, empate vai para HTML), com Vary e Link rel=canonical. | C (R22): site, update, dados, arquivos |
| `services/site/src/routes/api/voice/answer.ts:1-84` | \[P,C,M\] Com OPENCODE\_API\_KEY, modelo (qwen3.8-flash por padrão) responde com /llms.txt, /index.md e a página atual, cortados em 12000 caracteres e em cache de memória; timeout de 12 s, max\_tokens 400, JSON validado por zod, links só relativos ou https. | C (R22): site, update, dados, arquivos |
| `services/site/src/routes/index.tsx:~1380-1400` | \[P\] agentPrompt: prompt fixo copiado para agente de código (instalar pelo Download de opencode.ai/terminal.md, depois opencode --version); o instalador copia texto, sem limite de tamanho. | C (R22): site, update, dados, arquivos |
| `services/site/src/routes/llms-full.txt.ts:1-10` | \[P\] rota /llms-full.txt devolve llmsFullText(locale) (versão completa) com markdownHeaders, idioma pelo request. | C (R22): site, update, dados, arquivos |
| `services/site/src/routes/llms.txt.ts:1-10` | \[P\] rota /llms.txt devolve llmsText(locale) como text/plain com markdownHeaders, idioma pelo request. | C (R22): site, update, dados, arquivos |
| `services/site/textjs/src/lite.tsx:~7-29` | \[S,U\] start() do OpenCode Lite (opencode.try): modo sandbox, backend de demo em memória com agente roteirizado, nada executa nem instala; teclas só chegam depois de o visitante clicar na página. | C (R22): site, update, dados, arquivos |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `services/site/cloudflare.config.ts` | 56 | `})` | config de deploy do site (Worker, assets) | U | N |
| `services/site/script/assets/stub-model.ts` | 125 | `}` | modelo OpenAI scriptado para capturas do site | U | N |
| `services/site/script/build-stamp.ts` | 20 | `console.log('build stamp: v${stamp.versi` | grava build-stamp.json com versao, commit e build id | U | N |
| `services/site/script/build.ts` | 104 | `}` | build do site em Build Output para deploy prebuilt | U | N |
| `services/site/script/capture-assets.ts` | 345 | `}` | captura screenshots do produto com stub model e VHS | U | N |
| `services/site/script/check-assets.ts` | 61 | `}` | checa frescor das capturas contra releases do GitHub | U | N |
| `services/site/script/check-client-bundle.ts` | 104 | `)` | falha se ferramentas de dev ou codigo de servidor vazarem ao bundle cliente | U | N |
| `services/site/script/check-css-output.ts` | 43 | `console.log("Production CSS keeps light-` | falha se light-dark() for rebaixado ou CSS passar do orcamento | U | N |
| `services/site/script/check-feature-lines.ts` | 81 | `console.log("Every feature description i` | Playwright checa quebra de linhas das descricoes | U | N |
| `services/site/script/check-locale-switch.ts` | 157 | `console.log("Every checked value follows` | Playwright checa troca de idioma e rotulos | U | N |
| `services/site/script/check-server-bundle.ts` | 63 | `}` | falha se three.js ou ciclos de import entrarem no bundle do servidor | U | N |
| `services/site/script/check-worker-start.ts` | 183 | `)` | sobe o Worker em workerd e checa paginas e headers | U | N |
| `services/site/script/contributor-faces.ts` | 53 | `console.log('${people.length} avatars →` | folha de avatares para revisao manual de rostos | U | N |
| `services/site/script/css-variants-plugin.ts` | 249 | `}` | remove do CSS de producao seletores de variantes de settings | U | N |
| `services/site/script/css-variants.ts` | 18 | `)` | grava css-variants.json com valores padrao | U | N |
| `services/site/script/docs-file-icons.ts` | 74 | `console.log('${icons.length} icons: ${ic` | gera icones de tipo de arquivo do sprite para as docs | U | N |
| `services/site/script/fold-settings.ts` | 705 | `}` | dobra settings e Design mode em build de producao via Babel | U | N |
| `services/site/script/github-snapshot.ts` | 57 | `console.log('github snapshot: ${snapshot` | grava snapshot de repo e releases do GitHub no build | U | N |
| `services/site/script/i18n-plugin.ts` | 108 | `}` | Vite plugin que divide strings i18n em fatias por pagina | U | N |
| `services/site/script/i18n-slices.ts` | 224 | `}` | calcula fatias de traducao por pagina e por boundary | U | N |
| `services/site/script/legal-history.ts` | 218 | `}` | gera o histórico de versões dos documentos legais a partir do git | U | N |
| `services/site/script/legal-search.ts` | 9 | `console.log('legal-search.json: ${legalS` | gera o JSON da busca de documentos legais | U | N |
| `services/site/script/local-mono-fonts.ts` | 81 | `}` | lista fontes mono instaladas no Mac para Settings | U | N |
| `services/site/script/measure-logos.ts` | 55 | `console.log('Wrote ${folders.flat().leng` | mede logos com logo-soup e grava métricas | U | N |
| `services/site/script/og-stills.ts` | 50 | `console.log("og-stills: terminal dialog` | captura stills para os cards de pré-visualização | U | N |
| `services/site/script/og.ts` | 512 | `}` | renderiza os cards OG 1200x630 e o manifesto | U | N |
| `services/site/script/opentui-mono.py` | 87 | `(out / "opentui-mono.json").write_text(j` | gera subconjuntos WOFF2 da fonte OpenTUI Mono | U | N |
| `services/site/script/press-media.sh` | 84 | `echo "Wrote $out and public/opencode-pre` | gera mídia da imprensa a partir dos vídeos | U | N |
| `services/site/script/retain-assets.ts` | 99 | `}` | mantém assets de builds anteriores para páginas abertas | U | N |
| `services/site/script/settings-defaults.ts` | 11 | `console.log('settings-defaults.json: ${O` | grava os padrões de configuração do site | U | N |
| `services/site/script/static-client.ts` | 97 | `}` | compila o script das páginas estáticas | U | N |
| `services/site/script/stylesheet-groups.ts` | 68 | `}` | agrupa folhas de estilo por grupo de páginas | U | N |
| `services/site/script/upload-media.ts` | 65 | `console.log('${run ? "uploaded" : "dry r` | envia mídia pesada ao bucket de arquivos (dry run por padrão) | U | N |
| `services/site/src/app.tsx` | 110 | `}` | raiz do app: providers, meta tags e rolagem | U | N |
| `services/site/src/asset/fonts/OpenTUIMono-OFL.txt` | 99 | `OTHER DEALINGS IN THE FONT SOFTWARE.` | licença SIL OFL da fonte OpenTUI Mono | U | N |
| `services/site/src/client/copy.ts` | 27 | `}` | copia texto e URL com feedback visual | U | N |
| `services/site/src/client/dom.ts` | 29 | `}` | helpers de DOM e textos do script estático | U | N |
| `services/site/src/client/entry.ts` | 132 | `}` | script único das páginas estáticas: atalhos e carregamento sob demanda | U | N |
| `services/site/src/client/faq.ts` | 40 | `}` | abre e fecha linhas de perguntas e respostas | U | N |
| `services/site/src/client/footer.ts` | 26 | `}` | moldura do rodapé: navegação e ícone do GitHub | U | N |
| `services/site/src/client/islands.ts` | 79 | `}` | carrega ilhas por proximidade ou ociosidade | U | N |
| `services/site/src/client/islands/agent-rules.ts` | 13 | `}` | botão que copia o Markdown da marca para agentes | P | N |
| `services/site/src/client/islands/arcade.tsx` | 33 | `}` | monta o arcade 404 sobre a cópia do servidor | U | N |
| `services/site/src/client/islands/brand.ts` | 158 | `}` | botões de cópia e badges da página de marca | U | N |
| `services/site/src/client/islands/card-morph.ts` | 86 | `}` | transição de página entre card e hero do produto | U | N |
| `services/site/src/client/islands/card-video.ts` | 42 | `}` | estado de vídeo dos cards de produto | U | N |
| `services/site/src/client/islands/changelog.ts` | 212 | `}` | changelog: filtros, linha do tempo, mídia e cópia de links | U | N |
| `services/site/src/client/islands/download-list.ts` | 73 | `}` | botões de copiar comando e download de produto | U | N |
| `services/site/src/client/islands/font.tsx` | 38 | `}` | monta placas da fonte no navegador por id | U | N |
| `services/site/src/client/islands/home.ts` | 134 | `}` | movimento da home: números, avatares, logos e carrossel | U | N |
| `services/site/src/client/islands/legal-print.tsx` | 66 | `}` | capa e colofão de impressão de documentos legais | U | N |
| `services/site/src/client/islands/legal.ts` | 165 | `}` | abas, copiar Markdown, PDF e controle de analytics legal | U | N |
| `services/site/src/client/islands/press-lightbox.tsx` | 38 | `}` | lightbox da galeria de imprensa | U | N |
| `services/site/src/client/islands/press.ts` | 62 | `}` | página de imprensa: acordeão, cópia e galeria | U | N |
| `services/site/src/client/islands/product-action.ts` | 46 | `}` | botão de download e comandos de instalação do produto | U | N |
| `services/site/src/client/islands/product-hero.ts` | 46 | `}` | vídeo e esquema de cor do hero do produto | U | N |
| `services/site/src/client/islands/wordmark.ts` | 81 | `}` | anima a wordmark do rodapé e a barra de letras | U | N |
| `services/site/src/client/menus.ts` | 203 | `}` | menus do site em páginas estáticas: fone, idioma, dropdowns | U | N |
| `services/site/src/client/overlays/hex-panel.tsx` | 14 | `}` | ponte que monta o painel Hex sobre o orbe | U | N |
| `services/site/src/client/overlays/markdown.tsx` | 74 | `}` | visualização Markdown da página, para agentes | P | S |
| `services/site/src/client/overlays/orb.ts` | 15 | `}` | monta o orbe de promo Hex no canto da página | U | N |
| `services/site/src/client/overlays/search.tsx` | 45 | `}` | monta a paleta de busca ao primeiro uso | U | N |
| `services/site/src/client/solid.tsx` | 42 | `}` | monta componentes Solid sob demanda em páginas estáticas | U | N |
| `services/site/src/client/strings.ts` | 35 | `] as const satisfies readonly Key[]` | lista de strings do cliente, no idioma da página | U | N |
| `services/site/src/client/theme.ts` | 34 | `}` | tema claro/escuro e cor da barra do navegador | U | N |
| `services/site/src/component/dropdown.tsx` | 103 | `}` | dropdown genérico com fecha por clique fora e Escape | U | N |
| `services/site/src/component/faq.tsx` | 82 | `}` | linha de pergunta e resposta com altura animada | U | N |
| `services/site/src/component/font-film/film.tsx` | 1800 | `}` | filme do alfabeto como função do tempo, em SVG | U | N |
| `services/site/src/component/font-film/motion.ts` | 19 | `}` | curva de explosão dos módulos do filme | U | N |
| `services/site/src/component/font-film/section.tsx` | 96 | `}` | seção do filme com vídeo, legendas e controle | U | N |
| `services/site/src/component/font-film/timeline.ts` | 156 | `}` | cortes e legendas do filme a partir da narração | U | N |
| `services/site/src/component/font-share/scripts.ts` | 599 | `}` | roteiros de compartilhamento com ponteiro virtual | U | N |
| `services/site/src/component/font-share/timeline.ts` | 192 | `}` | linha do tempo determinística do ponteiro virtual | U | N |
| `services/site/src/component/font/analysis.tsx` | 524 | `}` | gráficos de análise da fonte, calculados dos contornos | U | N |
| `services/site/src/component/font/construction.tsx` | 397 | `}` | construção animada de glifos e linha do tempo SVG | U | N |
| `services/site/src/component/font/cover-title.tsx` | 454 | `}` | título de capa plotado em canvas | U | N |
| `services/site/src/component/font/display.tsx` | 640 | `}` | placas da especificação: capa, pôster, anagramas, testador | U | N |
| `services/site/src/component/font/download.ts` | 32 | `}` | download do arquivo OTF gerado no navegador | U | N |
| `services/site/src/component/font/exploded.tsx` | 312 | `}` | vista isométrica explodida de módulos do glifo | U | N |
| `services/site/src/component/font/field.tsx` | 271 | `}` | campo de letras em canvas com ondulações do ponteiro | U | N |
| `services/site/src/component/font/glyph.tsx` | 109 | `}` | layout e SVG de glifos e palavras da fonte | U | N |
| `services/site/src/component/font/loupe.tsx` | 194 | `}` | lupa de micro-quadrados sobre a palavra | U | N |
| `services/site/src/component/font/mapping.ts` | 28 | `}` | mapa aleatório de caracteres para letras, em memória | U | N |
| `services/site/src/component/font/passports.tsx` | 155 | `}` | passaportes por letra com pontos do contorno | U | N |
| `services/site/src/component/font/plate.tsx` | 121 | `export const span = (time: number, start` | base de placas, relógio e funções de easing | U | N |
| `services/site/src/component/font/specimen.tsx` | 36 | `}` | ordem das placas da especificação | U | N |
| `services/site/src/component/font/typewriter.tsx` | 586 | `}` | hero digitador com exportação de GIF e fonte | U | N |
| `services/site/src/component/font/universe.tsx` | 383 | `}` | história do número 6^3591 em palco de rolagem | U | N |
| `services/site/src/component/go-models.ts` | 208 | `})` | catálogo de modelos Go, limites e preços por plano | U | N |
| `services/site/src/component/go-plan-chart.tsx` | 207 | `}` | gráfico de limites de planos Go (tabela e barras) | U | N |
| `services/site/src/component/head-meta.tsx` | 134 | `}` | agrupa tags meta do servidor em seções comentadas | U | N |
| `services/site/src/component/header.tsx` | 289 | `}` | cabeçalho do site, menus e cópia de logos | U | N |
| `services/site/src/component/icon.tsx` | 343 | `}` | ícones SVG de marcas e interface | U | N |
| `services/site/src/component/language-picker.tsx` | 125 | `}` | seletor de idioma em dropdown com pré-carregamento | U | N |
| `services/site/src/component/language-sheet.tsx` | 84 | `}` | seletor de idioma em bottom sheet mobile | U | N |
| `services/site/src/component/legal.tsx` | 60 | `}` | rodapé legal e status do sistema | U | N |
| `services/site/src/component/limits-graph.tsx` | 170 | `}` | gráfico de limites da página Go, escala log | U | N |
| `services/site/src/component/locale-links.tsx` | 46 | `}` | links canônicos e hreflang por idioma | U | N |
| `services/site/src/component/share-meta.tsx` | 86 | `} satisfies Record<Locale, string>` | tags Open Graph e X de pré-visualização | U | N |
| `services/site/src/component/site/agent-rules-button.tsx` | 53 | `}` | botão que copia regras da marca em Markdown | U | N |
| `services/site/src/component/site/analytics-choice.ts` | 63 | `}` | controle de opt-out de analytics no navegador | U | N |
| `services/site/src/component/site/announcement.ts` | 18 | `export const announcementCopy = (item: (` | textos de anúncios da home | U | N |
| `services/site/src/component/site/arcade/anomaly-mark.ts` | 6 | `"M5118 6390 c-42 -45 -117 -129 -165 -188` | caminho SVG do monograma A para moeda | U | N |
| `services/site/src/component/site/arcade/arcade.tsx` | 1313 | `}` | cena 404 do arcade: moeda, câmera e fases de tela | U | N |
| `services/site/src/component/site/arcade/boot.ts` | 52 | `}` | log de boot animado do arcade | U | N |
| `services/site/src/component/site/arcade/camera.ts` | 86 | `}` | câmera com mola amortecida sobre o mundo 2D | U | N |
| `services/site/src/component/site/arcade/chrome.tsx` | 242 | `}` | casca da página 404 do arcade: nav, busca e menu | U | N |
| `services/site/src/component/site/arcade/coin-settings.tsx` | 69 | `}` | ajustes da moeda nas configurações do arcade | U | N |
| `services/site/src/component/site/arcade/coin-tuning.ts` | 177 | `}` | poses e tempos da moeda, valores salvos localmente | U | N |
| `services/site/src/component/site/arcade/coin3d.ts` | 357 | `}` | moeda 3D em three.js para o 404 híbrido | U | N |
| `services/site/src/component/site/arcade/flow.ts` | 29 | `export const powerDownDuration = 420` | Fluxo de estado do arcade 404 e ação de Escape | U | N |
| `services/site/src/component/site/arcade/game-frame.tsx` | 83 | `}` | iframe de jogo com estados de carregamento e foco | U | N |
| `services/site/src/component/site/arcade/games.ts` | 135 | `}` | Catálogo de jogos do arcade e helpers de input sintético | U | N |
| `services/site/src/component/site/arcade/geometry.ts` | 118 | `.join(", ")})'` | sistema de coordenadas e enquadramentos do arcade 404 | U | N |
| `services/site/src/component/site/arcade/homography.ts` | 86 | `}` | matriz CSS que leva um quadro a um quadrilátero em perspectiva | U | N |
| `services/site/src/component/site/arcade/index.ts` | 45 | `export { drawPixelText, pixelCells, pixe` | reexportações do módulo arcade 404 | U | N |
| `services/site/src/component/site/arcade/layers-gl.ts` | 261 | `}` | desenho WebGL2 do feixe de luz e poeira | U | N |
| `services/site/src/component/site/arcade/layers-settings.tsx` | 50 | `}` | ajustes das camadas no painel de configurações | U | N |
| `services/site/src/component/site/arcade/layers-tuning.ts` | 112 | `}` | valores padrão e salvos das camadas de luz | U | N |
| `services/site/src/component/site/arcade/layers.tsx` | 154 | `}` | sala em camadas: imagens, poster e luz WebGL | U | N |
| `services/site/src/component/site/arcade/panel.tsx` | 150 | `}` | painel de controle touch que envia teclas ao jogo | U | N |
| `services/site/src/component/site/arcade/phone.ts` | 11 | `}` | detecção de celular para a versão 404 | U | N |
| `services/site/src/component/site/arcade/pixel-font.ts` | 71 | `}` | fonte bitmap 5x7 do CRT e desenho em canvas | U | N |
| `services/site/src/component/site/arcade/pixel-logo.tsx` | 80 | `}` | logotipo rasterizado em grade de células | U | N |
| `services/site/src/component/site/arcade/pixel-text.tsx` | 22 | `}` | texto em fonte pixel como SVG | U | N |
| `services/site/src/component/site/arcade/screen-canvas.ts` | 266 | `}` | desenho da tela CRT em canvas 2D | U | N |
| `services/site/src/component/site/arcade/screen.tsx` | 338 | `}` | tela CRT no DOM: menu, boot e jogo | U | N |
| `services/site/src/component/site/arcade/settings.tsx` | 174 | `}` | ajustes do arcade 404 no painel de configurações | U | N |
| `services/site/src/component/site/arcade/sound-toggle.tsx` | 59 | `}` | botão de som do arcade | U | N |
| `services/site/src/component/site/arcade/sound.ts` | 354 | `}` | sons do arcade: manifesto, Web Audio e sintetizados | U | N |
| `services/site/src/component/site/arcade/tone.ts` | 25 | `export const toneScript = '(()=>{let s=3` | grade de cor do arcade: entradas e script antes do primeiro paint | U | N |
| `services/site/src/component/site/arcade3d/arcade3d.tsx` | 426 | `}` | página 404 em three.js: estágios, fallback e perfil de qualidade | U | N |
| `services/site/src/component/site/arcade3d/cabinet-glb.ts` | 259 | `}` | carrega o modelo GLB do gabinete (KTX2/WebP, Draco) | U | N |
| `services/site/src/component/site/arcade3d/cabinet.ts` | 715 | `}` | geometria e materiais procedurais do gabinete 3D | U | N |
| `services/site/src/component/site/arcade3d/coin.ts` | 285 | `}` | moeda 3D: geometria, brilho e sombra de contato | U | N |
| `services/site/src/component/site/arcade3d/crt.ts` | 318 | `}` | passe de CRT (fósforo, liga/desliga, curvatura) em shaders | U | N |
| `services/site/src/component/site/arcade3d/light.ts` | 427 | `}` | luz da lua: feixe volumétrico, poça e poeira em shaders | U | N |
| `services/site/src/component/site/arcade3d/not-found-page.tsx` | 55 | `}` | página 404: escolhe o modo de arcade e metadados | U | N |
| `services/site/src/component/site/arcade3d/settings-rows.tsx` | 97 | `}` | linhas de ajustes do arcade 3D no painel de configurações | U | N |
| `services/site/src/component/site/arcade3d/stage.ts` | 1270 | `}` | cena 3D do arcade: câmera, luz, moeda e tela | U | N |
| `services/site/src/component/site/arcade3d/tuning.ts` | 204 | `.join(" ")})'` | ajustes ao vivo do arcade 3D nas configurações | U | N |
| `services/site/src/component/site/brand-drawings.ts` | 91 | `}` | ajuste dos desenhos da página de marca | U | N |
| `services/site/src/component/site/byos-options.tsx` | 176 | `}` | três estilos de exibição de provedores (assinaturas) | U | N |
| `services/site/src/component/site/card-morph.ts` | 154 | `}` | transição de card para página de produto (View Transitions) | U | N |
| `services/site/src/component/site/card-video.ts` | 271 | `}` | vídeo de card: loop de repouso, hover, toque e economia de dados | U | N |
| `services/site/src/component/site/carousel-arrows.tsx` | 47 | `}` | setas prev/next de carrossel | U | N |
| `services/site/src/component/site/carousel-nav.ts` | 47 | `}` | navegação do carrossel de produtos por scroll | U | N |
| `services/site/src/component/site/changelog-entry.tsx` | 814 | `}` | renderização de entradas do changelog | U | N |
| `services/site/src/component/site/changelog-motion.ts` | 204 | `}` | rail da timeline e arraste de carrossel | U | N |
| `services/site/src/component/site/code-frame.tsx` | 173 | `}` | moldura de bloco de código com botão copiar | U | N |
| `services/site/src/component/site/companions.tsx` | 54 | `}` | linha de apps parceiros na página de produto | U | N |
| `services/site/src/component/site/console-dots.ts` | 90 | `}` | desenho de pontos de fundo do Console (máscara canvas) | U | N |
| `services/site/src/component/site/console-field.tsx` | 19 | `}` | wrapper Solid do campo de pontos do Console | U | N |
| `services/site/src/component/site/console-widget.tsx` | 58 | `}` | cartão fixo do Console no canto inferior | U | N |
| `services/site/src/component/site/contents-spy.ts` | 122 | `}` | marcação da seção lida no sumário | U | N |
| `services/site/src/component/site/copy-feedback.ts` | 58 | `}` | feedback visual de cópia em botões e links | U | N |
| `services/site/src/component/site/css-variants.ts` | 38 | `}` | atributos de configuração de tema para o site | U | N |
| `services/site/src/component/site/design-copy.ts` | 27 | `}` | escolha de versão de texto no modo de design (dev) | U | N |
| `services/site/src/component/site/design-mode.tsx` | 524 | `}` | modo de design em dev: opções de copy e configuração | U | N |
| `services/site/src/component/site/design-overlay.tsx` | 907 | `}` | Sobreposição do Design mode com controles de opção | U | N |
| `services/site/src/component/site/device-preview-panel.tsx` | 669 | `}` | Painel de pré-visualização em dispositivos | U | N |
| `services/site/src/component/site/device-preview.tsx` | 59 | `}` | Carregamento preguiçoso do painel de dispositivos | U | N |
| `services/site/src/component/site/docs-code-gallery.tsx` | 689 | `})'` | Galeria de tipos de bloco de código da docs | U | N |
| `services/site/src/component/site/docs-lockup.tsx` | 77 | `}` | Marca e seções de links da docs | U | N |
| `services/site/src/component/site/docs-samples.tsx` | 754 | `})'` | Amostras de componentes da docs para revisão | U | N |
| `services/site/src/component/site/docs-version-notice.tsx` | 52 | `}` | Aviso da versão V1 das docs | U | N |
| `services/site/src/component/site/download-sections.tsx` | 427 | `}` | Seções de download e comandos de instalação | U | N |
| `services/site/src/component/site/entrance.ts` | 19 | `}` | Quando as animações de entrada tocam (limiar de tela) | U | N |
| `services/site/src/component/site/extension-data.ts` | 111 | `]` | Dados das páginas de extensão (Browse) | U | N |
| `services/site/src/component/site/extension-page.tsx` | 170 | `}` | Página de produto de extensão com setas entre páginas | U | N |
| `services/site/src/component/site/fan-motion.ts` | 25 | `export const fanMotion = { start, rest, s` | Constantes de movimento do leque de logos | U | N |
| `services/site/src/component/site/file-type-icon.tsx` | 52 | `}` | Ícone de arquivo e árvore de arquivos inline | U | N |
| `services/site/src/component/site/github-link.tsx` | 25 | `}` | Link do repositório com ícone GitHub | U | N |
| `services/site/src/component/site/hero-title.ts` | 26 | `}` | Largura do título do hero em células monoespaçadas | U | N |
| `services/site/src/component/site/hero-video.ts` | 62 | `}` | Reprodução do vídeo do hero (carrega só quando visível) | U | N |
| `services/site/src/component/site/history.ts` | 184 | `}` | Desfazer e refazer de configurações da sessão | U,S | S |
| `services/site/src/component/site/home-order.tsx` | 426 | `}` | Ordem das seções da home (Design mode) | U | N |
| `services/site/src/component/site/icon-paths.ts` | 4 | `export const checkPath = "M4 10.5L8 14.5` | Caminhos do ícone de copiar e de check | U | N |
| `services/site/src/component/site/icons.tsx` | 250 | `}` | Conjunto de ícones do site | U | N |
| `services/site/src/component/site/inter-fonts.ts` | 28 | `.join("\n")` | Faces @font-face da fonte Inter | U | N |
| `services/site/src/component/site/legal-print.tsx` | 701 | `}` | Versão impressa dos documentos legais | U | N |
| `services/site/src/component/site/legal-tabs.ts` | 33 | `}` | Abas Documento/Histórico dos documentos legais | U | N |
| `services/site/src/component/site/legal.tsx` | 892 | `}` | Páginas dos documentos legais e histórico | U | N |
| `services/site/src/component/site/links.ts` | 161 | `}` | Links da navegação e rodapé | U | N |
| `services/site/src/component/site/logo-settings.tsx` | 257 | `}` | Controles de animação dos logos (Design mode) | U | N |
| `services/site/src/component/site/logo-variants.ts` | 23 | `}` | Arquivos SVG de logo por estilo e tom | U | N |
| `services/site/src/component/site/logo-wall-motion.ts` | 199 | `}` | Movimento da faixa de logos (sem framework) | U | N |
| `services/site/src/component/site/logo-wall.tsx` | 168 | `}` | Faixa de logos da home | U | N |
| `services/site/src/component/site/markdown-key.ts` | 36 | `}` | Atalho m+d para a visão Markdown da página | U | N |
| `services/site/src/component/site/markdown-pages.ts` | 23 | `export type MarkdownPages = typeof markd` | Mapa do chunk de Markdown da view (lazy) | U | N |
| `services/site/src/component/site/markdown-view.tsx` | 206 | `}` | Visão Markdown da página, com botão copiar | U | N |
| `services/site/src/component/site/marked.tsx` | 18 | `}` | Renderiza copy com marcas nomeadas em spans | U | N |
| `services/site/src/component/site/marks.tsx` | 210 | `}` | Wordmark SVG e logos | U | N |
| `services/site/src/component/site/media.tsx` | 159 | `}` | Fontes de mídia otimizada (AV1/HEVC/AVIF/WebP) do site | U | N |
| `services/site/src/component/site/menu-closers.ts` | 15 | `}` | Registro global de fechamento de menus | U | N |
| `services/site/src/component/site/menu-hold.ts` | 23 | `}` | Trava de scroll de menus abertos no telefone | U | N |
| `services/site/src/component/site/menu-open.ts` | 62 | `}` | Fechamento de menus ao escolher link | U | N |
| `services/site/src/component/site/menu-watch.ts` | 78 | `}` | Detecta menus abertos na página para o orb | U | N |
| `services/site/src/component/site/mono-font-options.ts` | 74 | `}` | Lista de fontes mono instaladas e leitura Local Font Access | U | N |
| `services/site/src/component/site/mono-fonts.ts` | 86 | `}` | Faces @font-face da fonte mono do site | U | N |
| `services/site/src/component/site/nav-config.ts` | 95 | `).nav.map((item) => ({ id: item.id, comp` | Regras de ordem e visibilidade da nav (pré-pintura) | U | N |
| `services/site/src/component/site/nav-intent.ts` | 59 | `}` | Carrega menu da logo no primeiro sinal de uso | U | N |
| `services/site/src/component/site/nav-order.tsx` | 441 | `}` | Editor de ordem da nav em Design mode | U | N |
| `services/site/src/component/site/nav-versions.tsx` | 274 | `}` | Controle de versões da nav em Design mode | U | N |
| `services/site/src/component/site/on-this-page.tsx` | 234 | `}` | Sumário da página e menu de seções | U | N |
| `services/site/src/component/site/open-source-fork.tsx` | 129 | `}` | Bloco de fork com transcrição de terminal | U | N |
| `services/site/src/component/site/open-source-proof.tsx` | 252 | `}` | Parede de avatares e links de licença/estrelas | U | N |
| `services/site/src/component/site/page-settings.tsx` | 735 | `}` | Painéis de configuração visual do site | U | N |
| `services/site/src/component/site/pair-panel.tsx` | 120 | `}` | Painel de pareamento do celular (passos, comando) | U | N |
| `services/site/src/component/site/pair-qr.ts` | 25 | `▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀'` | QR de exemplo para o pareamento (texto) | U | N |
| `services/site/src/component/site/phone-features.tsx` | 159 | `}` | Lista de features para telefone (accordion, deck) | U | N |
| `services/site/src/component/site/phone-menu.tsx` | 53 | `}` | Botão e folha do menu do celular | U | N |
| `services/site/src/component/site/place-menu.ts` | 70 | `}` | Posiciona menu dropdown sem sair da tela | U | N |
| `services/site/src/component/site/popstate.ts` | 20 | `}` | Ganho de popstate para páginas que seguram voltar | U | N |
| `services/site/src/component/site/preload-settings.ts` | 286 | `}` | Script pré-pintura que aplica configurações salvas no HTML | U | N |
| `services/site/src/component/site/press-icons.ts` | 72 | `export type PressIconName = keyof typeof` | Ícones SVG do item Press do menu da logo | U | N |
| `services/site/src/component/site/product-data.ts` | 169 | `}` | Ordem, nomes e links dos produtos do site | U | N |
| `services/site/src/component/site/product-details.ts` | 204 | `}` | Textos, vitrines e recursos das páginas de produto | U | N |
| `services/site/src/component/site/product-hero.tsx` | 298 | `}` | Hero de produto com pôster, vídeo e tema | U | N |
| `services/site/src/component/site/product-list.tsx` | 122 | `}` | Lista de produtos com ícone, nome e botão | U | N |
| `services/site/src/component/site/product-page.tsx` | 312 | `}` | Página de produto: hero, vitrine, changelog | U | N |
| `services/site/src/component/site/products-arrows.tsx` | 28 | `}` | Setas do carrossel de produtos para mouse | U | N |
| `services/site/src/component/site/products-order.tsx` | 271 | `}` | Ordem da grade /product no modo Design, com arrasto | U | N |
| `services/site/src/component/site/products.tsx` | 1439 | `}` | Carrossel e grade de produtos, menus e transições de card | U | N |
| `services/site/src/component/site/provider-logos.tsx` | 95 | `}` | Logos dos provedores de modelo em quatro estilos | U | N |
| `services/site/src/component/site/release.tsx` | 77 | `}` | Renderiza itens de notas de versão em markdown simples | U | N |
| `services/site/src/component/site/reveal.ts` | 211 | `}` | Revelação de logos e avatares em onda, com estilos | U | N |
| `services/site/src/component/site/rich-text.tsx` | 19 | `}` | Renderiza texto, código e links de conteúdo | U | N |
| `services/site/src/component/site/rolling.tsx` | 87 | `}` | Títulos e estatísticas com rolling-number | U | N |
| `services/site/src/component/site/search-index.ts` | 444 | `}` | Índice e ranqueamento da busca ⌘K | U,P | S |
| `services/site/src/component/site/search-key.ts` | 11 | `}` | Atalho de teclado da busca (⌘K, Ctrl+K, /) | U | N |
| `services/site/src/component/site/search-palette.tsx` | 638 | `}` | Diálogo ⌘K: resultados, teclado, telemetria | U,S | S |
| `services/site/src/component/site/search-reveal.ts` | 90 | `}` | Leva o usuário ao trecho do resultado escolhido | U | N |
| `services/site/src/component/site/search.tsx` | 111 | `}` | Casca da busca: atalho e carregamento sob demanda | U | N |
| `services/site/src/component/site/settings-panel.tsx` | 838 | `}` | Painel de Settings com seções, navegação e versões | U | N |
| `services/site/src/component/site/settings-transfer.tsx` | 162 | `}` | Exporta e importa configurações como JSON | U,S | S |
| `services/site/src/component/site/settings.ts` | 1696 | `}` | Esquema e estado das configurações do site, com undo | U,S | S |
| `services/site/src/component/site/sheet-motion.ts` | 295 | `}` | Movimento de bottom sheet: arrasto, detents e foco | U | N |
| `services/site/src/component/site/sheet.tsx` | 67 | `}` | Componente Sheet, popover de bottom sheet | U | N |
| `services/site/src/component/site/site-banner-script.ts` | 49 | `export const bannerThemeColorScript = '(` | Estado e scripts pré-pintura do banner de anúncio | U | N |
| `services/site/src/component/site/site-banner.tsx` | 121 | `}` | Componente do banner de anúncio | U | N |
| `services/site/src/component/site/site-controls.tsx` | 85 | `}` | Botão de tema, ícones e ícone do agente | U | N |
| `services/site/src/component/site/site-frame.ts` | 76 | `}` | Helpers de moldura: nav, alinhamento a pixel, scroll | U | N |
| `services/site/src/component/site/site-menu.tsx` | 132 | `}` | Dropdown do site com menu e sheet no celular | U | N |
| `services/site/src/component/site/site.tsx` | 1728 | `}` | Layout das páginas: menus, rodapé, configurações, Markdown | U | N |
| `services/site/src/component/site/slot-stat.ts` | 39 | `}` | Anima um dígito de estatística como carretel | U | N |
| `services/site/src/component/site/sticky-title.tsx` | 124 | `}` | Título fixo da página, animado por scroll | U | N |
| `services/site/src/component/site/still-sizes.ts` | 6 | `}` | Tamanhos sizes das imagens de cartão e hero | U | N |
| `services/site/src/component/site/surface.ts` | 98 | `}` | Marcas fixas trocam de cor conforme o fundo | U | N |
| `services/site/src/component/site/theme-switch.ts` | 52 | `}` | Troca de tema nas páginas que não hidratam | U | N |
| `services/site/src/component/site/tooltip.tsx` | 10 | `}` | Componente do tooltip único do site | U | N |
| `services/site/src/component/site/tooltips.ts` | 77 | `}` | Tooltip único para elementos com data-tip | U | N |
| `services/site/src/component/site/transfer.ts` | 35 | `}` | Exporta e importa ajustes em JSON validado | U | N |
| `services/site/src/component/site/under-header.ts` | 70 | `}` | Corta menus de topo sob a barra fixa ao rolar | U | N |
| `services/site/src/component/site/use-markdown.ts` | 60 | `}` | Carrega a visão Markdown da página sob demanda | U | N |
| `services/site/src/component/site/use-wash.ts` | 64 | `}` | Entrada escalonada de grades ao entrar na tela | U | N |
| `services/site/src/component/site/versions.ts` | 107 | `}` | Versões nomeadas de uma configuração, com desfazer | U | N |
| `services/site/src/component/site/videos.ts` | 222 | `}` | Escolha de vídeos de produto por conjunto e cenário | U | N |
| `services/site/src/component/site/visible.ts` | 24 | `}` | Sinal de visível e aba ativa para pausar loops | U | N |
| `services/site/src/component/site/voice/dot-scope.ts` | 603 | `}` | Simulação de osciloscopio do indicador de voz | U | N |
| `services/site/src/component/site/voice/flag.ts` | 4 | `export const voiceMode = false` | Chave que desliga o modo voz no lançamento | U | N |
| `services/site/src/component/site/voice/hex-orb.ts` | 35 | `}` | Botão do orbe que carrega o painel sob demanda | U | N |
| `services/site/src/component/site/voice/hex-panel.tsx` | 127 | `}` | Painel Hex: popover ou folha inferior ao lado do orbe | U | N |
| `services/site/src/component/site/voice/hex-promo.tsx` | 34 | `}` | Orbe de lançamento; carrega o painel Hex sob demanda | U | N |
| `services/site/src/component/site/voice/host.ts` | 36 | `}` | Host do orbe fora das páginas; mantém a sessão na navegação | U | N |
| `services/site/src/component/site/voice/state.ts` | 18 | `export const voiceLevel = { value: 0 }` | Estado compartilhado da voz; restaura sessão pausada | U | N |
| `services/site/src/component/site/voice/voice-mode.tsx` | 1154 | `}` | Modo voz: escuta, transcrição, resposta e fala | M,L | S |
| `services/site/src/component/site/voice/wisp-orb.ts` | 837 | `}` | Simulação e desenho do orbe de voz em canvas | U | N |
| `services/site/src/component/site/wordmark.ts` | 481 | `}` | Marca animada do rodapé, com reordenação por arrasto | U | N |
| `services/site/src/component/social-meta.tsx` | 23 | `}` | Metadados Open Graph e Twitter por página | U | N |
| `services/site/src/component/structured-data.tsx` | 94 | `}` | JSON-LD schema.org para buscadores | U | N |
| `services/site/src/component/video-editor/crops.ts` | 49 | `}` | Recortes 4:5, 16:10 e 16:9 dos vídeos de produto | U | N |
| `services/site/src/component/video-editor/edit.ts` | 208 | `edit.aspect === "landscape" ? ((edit.s` | Formato da lista de cenas e operações puras de edição | U | N |
| `services/site/src/component/video-editor/editor.tsx` | 1650 | `}` | Editor de vídeo: timeline, câmera, undo, render, preview | U,S | S |
| `services/site/src/component/video-editor/server.ts` | 351 | `}` | API de dev do editor: arquivos, render, proxy de frames | S,U | S |
| `services/site/src/config.ts` | 32 | `} as const` | Constantes do site: URL, GitHub, redes, estatísticas | U | N |
| `services/site/src/context/i18n-context.ts` | 22 | `}` | Contexto i18n isolado para o hot reload do Vite | U | N |
| `services/site/src/context/i18n.tsx` | 19 | `export { useI18n } from "~/context/i18n-` | Provider de i18n sobre o idioma atual | U | N |
| `services/site/src/context/language.tsx` | 95 | `})` | Idioma: detecção, cookie, troca por rota | U | N |
| `services/site/src/docs/AGENTS.md` | 47 | `- Check desktop and mobile layouts, ligh` | Guia da pasta de docs: estrutura, escrita, validação | U | N |
| `services/site/src/docs/client.ts` | 424 | `}` | Script único das páginas de docs: abas, busca, funnel | U | N |
| `services/site/src/docs/components/Callout.tsx` | 20 | `}` | Bloco de aviso da documentação | U | N |
| `services/site/src/docs/components/Card.tsx` | 12 | `}` | Cartão de link da documentação | U | N |
| `services/site/src/docs/components/CardGroup.tsx` | 10 | `}` | Grade de cartões da documentação | U | N |
| `services/site/src/docs/components/CodeBlock.tsx` | 12 | `}` | Bloco de código passado como prop | U | N |
| `services/site/src/docs/components/CodeTabs.tsx` | 51 | `}` | Abas de código com botão copiar | U | N |
| `services/site/src/docs/components/DocsFooter.tsx` | 125 | `}` | Rodapé das docs: links, status, tema, idioma | U | N |
| `services/site/src/docs/components/DocsSearchDialog.tsx` | 63 | `}` | Diálogo de busca das docs (Pagefind) | U | N |
| `services/site/src/docs/components/DocsSidebar.tsx` | 48 | `}` | Lista lateral da seção de docs | U | N |
| `services/site/src/docs/components/OpenApiReference.tsx` | 286 | `}` | Referência da API HTTP a partir do OpenAPI | U | N |
| `services/site/src/docs/components/PlanTabs.tsx` | 48 | `}` | Abas de planos (Go, Go Plus, Go Teams) | U | N |
| `services/site/src/docs/components/Slot.tsx` | 15 | `}` | Slots nomeados para componentes MDX | U | N |
| `services/site/src/docs/components/Tabs.tsx` | 55 | `}` | Abas do V1 (código ou planos) | U | N |
| `services/site/src/docs/config.ts` | 59 | `export const docsSets = [latestDocs, v1Do` | Conjuntos de docs: caminho, arquivos, idiomas | U | N |
| `services/site/src/docs/content.ts` | 36 | `)` | Mapas de páginas de docs por conjunto e slug | U | N |
| `services/site/src/docs/document.tsx` | 121 | `}` | Documento HTML completo de uma página de docs | U | N |
| `services/site/src/docs/frontmatter.ts` | 19 | `export type Frontmatter = z.infer<typeof` | Schema zod do frontmatter das páginas | U | N |
| `services/site/src/docs/layouts/DocsLayout.tsx` | 335 | `}` | Layout HTML das páginas de docs | U | N |
| `services/site/src/docs/lib/llms.ts` | 36 | `}` | Gera o llms.txt com a lista de páginas | P | S |
| `services/site/src/docs/lib/navigation.ts` | 214 | `}` | Seções e URLs das páginas de docs | P | S |
| `services/site/src/docs/lib/openapi.ts` | 67 | `}` | Tipos e rótulos de schema OpenAPI | U | N |
| `services/site/src/docs/lib/sitemap.ts` | 17 | `}` | Gera o sitemap das docs | U | N |
| `services/site/src/docs/lib/v1-navigation.ts` | 126 | `}` | Navegação e idiomas da documentação V1 | U | N |
| `services/site/src/docs/middleware.ts` | 83 | `}` | Entrega página ou Markdown de docs conforme Accept | P,C | S |
| `services/site/src/docs/recma-solid.ts` | 18 | `}` | Troca componentes MDX por tags HTML para Solid | U | N |
| `services/site/src/docs/rehype-headings.ts` | 48 | `}` | Gera ids e lista de headings das docs | U | N |
| `services/site/src/docs/rehype-shiki.ts` | 232 | `}` | Destaque de código e moldura de bloco | U | N |
| `services/site/src/docs/rehype-table-scroll.ts` | 41 | `}` | Envolve tabelas para rolagem | U | N |
| `services/site/src/docs/remark-links.ts` | 18 | `}` | Prefixa links internos com a base das docs | U | N |
| `services/site/src/docs/remark-slots.ts` | 32 | `}` | Slots nomeados em componentes MDX | U | N |
| `services/site/src/docs/remark-starlight.ts` | 139 | `}` | Converte sintaxe Starlight da V1 em componentes | U | N |
| `services/site/src/docs/render.tsx` | 103 | `}` | Renderiza páginas e Markdown das docs | P | S |
| `services/site/src/docs/route.ts` | 95 | `}` | Roteia página, Markdown e redirecionamentos das docs | P | S |
| `services/site/src/docs/script/build.ts` | 210 | `}` | Build das docs, orçamento de JS e CSS, llms.txt e pagefind | U | N |
| `services/site/src/docs/script/validate-links.ts` | 75 | `process.exit(1)` | Valida links internos das páginas geradas | U | N |
| `services/site/src/docs/vite.ts` | 136 | `}` | Compila MDX das docs e gera o Markdown twin | U | N |
| `services/site/src/entry-client.tsx` | 14 | `.then(() => mount(() => <StartClient />,` | Monta o cliente e inicia o funil | U | N |
| `services/site/src/entry-server.tsx` | 45 | `)` | Documento HTML do servidor com idioma e freeze | U | N |
| `services/site/src/lib/brand-content.ts` | 591 | `- Write short, plain sentences.'` | Conteúdo da página de marca e guia para agentes | P | S |
| `services/site/src/lib/byos-options.ts` | 57 | `} as const` | Opções de assinaturas (exploração) | U | N |
| `services/site/src/lib/byos.ts` | 44 | `} as const` | Texto da seção Bring your own subscription | U | N |
| `services/site/src/lib/changelog-markdown.ts` | 137 | `}` | Changelog como Markdown para agentes | P | S |
| `services/site/src/lib/changelog-notes.ts` | 562 | `}` | Parse e agrupamento das notas de release | U | N |
| `services/site/src/lib/changelog-releases.ts` | 208 | `}` | Busca e cache de releases do GitHub com fallback | C,L | S |
| `services/site/src/lib/changelog.ts` | 67 | `}, "product-changelog")` | Tipos e queries server-side do changelog | U | N |
| `services/site/src/lib/clipboard.ts` | 33 | `}` | Cópia de texto com fallback para navegadores sem Clipboard API | U | N |
| `services/site/src/lib/console-api.ts` | 354 | `}` | API window.opencode do console do navegador | U | N |
| `services/site/src/lib/console-stub.ts` | 62 | `}` | Stub que carrega a API do console no primeiro uso | U | N |
| `services/site/src/lib/contact.ts` | 2 | `export const pressEmail = "press@anoma.l` | Endereço de e-mail de imprensa | U | N |
| `services/site/src/lib/content-negotiation.ts` | 13 | `}` | Escolhe Markdown ou HTML pelo header Accept | P,T | S |
| `services/site/src/lib/contributor-faces.ts` | 135 | `]` | Lista curada de contribuidores com avatar de rosto | U | N |
| `services/site/src/lib/desktop-build.ts` | 106 | `}` | Detecta o build desktop do computador (client hints, WebGL) | U | N |
| `services/site/src/lib/direction.ts` | 29 | `}` | Helpers de direção RTL para teclas e scroll | U | N |
| `services/site/src/lib/docs-content.ts` | 253 | `export const docsLlms = "/docs/llms.txt"` | Conteúdo mock da documentação e Markdown do Intro | U | N |
| `services/site/src/lib/docs.ts` | 12 | `}` | URLs de docs V1 e V2 | U | N |
| `services/site/src/lib/dom-markdown.ts` | 174 | `}` | Renderiza DOM da página como Markdown | P | S |
| `services/site/src/lib/download-content.ts` | 204 | `}` | Textos e listas da seção de download | U | N |
| `services/site/src/lib/download.ts` | 52 | `export { desktopInstall } from "~/lib/in` | Reexporta helpers de download desktop | U | N |
| `services/site/src/lib/edge-cache.ts` | 121 | `}` | Cache de valores de fonte externa com fallback e revalidação | C,L | S |
| `services/site/src/lib/faq-content.ts` | 68 | `}` | FAQ da seção de download dos produtos | U | N |
| `services/site/src/lib/font-content.ts` | 377 | `}` | Textos e construção da página da fonte | U | N |
| `services/site/src/lib/freeze.ts` | 58 | `}` | Congela atualizações do Vite no preview de desenvolvimento | U | N |
| `services/site/src/lib/funnel-config.ts` | 99 | `(navigator as Navigator & { userAgentDat` | Config de funil de analytics por página e download | U | N |
| `services/site/src/lib/funnel.ts` | 67 | `}` | Carrega o tracker de funil no primeiro input ou ocioso | U | N |
| `services/site/src/lib/get-started.ts` | 57 | `}` | Textos e links da seção Get started, modelos gratuitos | U | N |
| `services/site/src/lib/github-api.ts` | 49 | `}` | Chamadas à API do GitHub com timeout de 8 s | L | S |
| `services/site/src/lib/github-snapshot.ts` | 25 | `}` | Snapshot de releases do GitHub gerado no build | C | S |
| `services/site/src/lib/github.ts` | 62 | `}, "repo-stats")` | Stats do GitHub e ordem do mural de contribuidores | U | N |
| `services/site/src/lib/head-links.ts` | 27 | `}` | Header Link de preload de CSS em produção | U | N |
| `services/site/src/lib/home-content.ts` | 172 | `}` | Textos e links da home, compartilhados com o Markdown | U | N |
| `services/site/src/lib/home-markdown.ts` | 62 | `}` | Home como Markdown para agentes | P | S |
| `services/site/src/lib/html-cache.ts` | 137 | `}` | Cache de HTML público na borda com ETag e stale | C | S |
| `services/site/src/lib/humans.txt` | 80 | `###` | Arte texto da equipe e contribuidores | U | N |
| `services/site/src/lib/install-commands.ts` | 43 | `export const desktopInstall = { id: "cas` | Comandos de instalação exibidos no site | U | N |
| `services/site/src/lib/language.ts` | 267 | `}` | Locales, detecção por Accept-Language e cookie | U | N |
| `services/site/src/lib/legacy.ts` | 98 | `}` | Redirects de URLs antigas do site | U | N |
| `services/site/src/lib/legal-documents.ts` | 70 | `}` | Lista e feed dos documentos legais | U | N |
| `services/site/src/lib/legal.ts` | 190 | `}` | Tipos e helpers de documentos legais; Markdown e seções | P,U | S |
| `services/site/src/lib/legal/architect.ts` | 586 | `}` | CSS de impressão do layout arquitetônico (A4/Letter, margens, rodapé) | U | N |
| `services/site/src/lib/legal/cover-pattern.ts` | 79 | `}` | Escolhe padrões da capa e a versão Letter | U | N |
| `services/site/src/lib/legal/pattern.ts` | 1430 | `}` | Gerador SVG determinístico dos padrões da capa | U | N |
| `services/site/src/lib/legal/privacy-policy.ts` | 1485 | `}` | Política de privacidade do site e dos serviços hospedados | S | S |
| `services/site/src/lib/legal/refund-policy.ts` | 99 | `}` | Regras de reembolso de Go e créditos de modelos | U | N |
| `services/site/src/lib/legal/security.txt` | 37 | `# --------------------------------------` | Contatos de segurança e política de relatos (RFC 9116) | S | N |
| `services/site/src/lib/legal/summaries.ts` | 52 | `}` | Resumos em linguagem simples dos documentos legais | U | N |
| `services/site/src/lib/legal/terms-of-service.ts` | 409 | `}` | Termos de uso: contas, pagamentos, uso aceitável, arbitragem | M,S | S |
| `services/site/src/lib/llms.ts` | 110 | `}` | Gera llms.txt e llms-full.txt do site | P,X | S |
| `services/site/src/lib/logo-walls.ts` | 51 | `}` | Dados de logos de empresas e provedores | U | N |
| `services/site/src/lib/markdown.ts` | 85 | `}` | Documento Markdown por página para agentes | P | S |
| `services/site/src/lib/media.ts` | 27 | `export const brandAssets = mediaUrl("/op` | Roteia mídia pesada para o bucket de arquivos | U | N |
| `services/site/src/lib/meta.ts` | 67 | `})` | Documentos OAuth client metadata e apple-app-site-association | S | S |
| `services/site/src/lib/noindex.ts` | 24 | `}` | Cabeçalho X-Robots-Tag no ambiente dev | U | N |
| `services/site/src/lib/og.ts` | 20 | `}` | Escolhe o cartão de prévia por página | U | N |
| `services/site/src/lib/page-data.ts` | 24 | `}` | Dados assíncronos de página em duas passadas SSR | U | N |
| `services/site/src/lib/page-markdown.ts` | 154 | `}` | Registro de páginas Markdown e carga sob demanda | P | S |
| `services/site/src/lib/platform.ts` | 66 | `}` | Plataforma do visitante para copy por SO | U | N |
| `services/site/src/lib/press-content.ts` | 407 | `}` | Conteúdo do kit de imprensa e sua versão Markdown | U | N |
| `services/site/src/lib/product-markdown.ts` | 167 | `}` | Página de produto em Markdown com changelog limitado | P | S |
| `services/site/src/lib/providers.ts` | 50 | `export const providerLogo = (id: string)` | Lista de provedores de modelo da home | U | N |
| `services/site/src/lib/resource.cloudflare.ts` | 28 | `}` | Bindings do Worker; erro explícito se segredo faltar | S | N |
| `services/site/src/lib/resource.node.ts` | 23 | `}` | Equivalente de dev dos bindings via env | S | N |
| `services/site/src/lib/robots-txt.ts` | 190 | `}` | robots.txt com mensagem e matriz para agentes | U | N |
| `services/site/src/lib/security-headers.ts` | 22 | `}` | Cabeçalhos de segurança do site | S | N |
| `services/site/src/lib/server-action.ts` | 21 | `}` | Ajusta o referer de server action para a origem | S | N |
| `services/site/src/lib/sitemap.ts` | 132 | `}` | Sitemap e índice gerados por rota | U | N |
| `services/site/src/lib/source-logo-nav.ts` | 78 | `}` | Linhas FOR HUMANS do comentário de código-fonte | U | N |
| `services/site/src/lib/source-logo.ts` | 72 | `-->'` | Comentário-logo com ponteiros para pessoas e agentes | U | N |
| `services/site/src/lib/static-render.ts` | 6 | `}` | Detecta renderização estática | U | N |
| `services/site/src/lib/status.ts` | 40 | `}` | Status de serviço com cache e espera máxima | L | S |
| `services/site/src/lib/user-agent.ts` | 29 | `}` | Plataforma a partir do user agent | U | N |
| `services/site/src/lib/viewport.ts` | 31 | `}` | Viewport cover por componente montado | U | N |
| `services/site/src/lib/voice-answers.ts` | 307 | `}` | Respostas curadas do assistente de voz e casamento por palavras | P | S |
| `services/site/src/middleware.ts` | 189 | `}` | Middleware: cabeçalhos, idioma, Markdown e rotas | P | S |
| `services/site/src/routes/[...404].tsx` | 7 | `}` | Página 404 | U | N |
| `services/site/src/routes/api/voice/answer.ts` | 84 | `}` | Resposta do assistente de voz com modelo ou curada | P | S |
| `services/site/src/routes/api/voice/capabilities.ts` | 13 | `}` | Informa quais recursos de voz estão ativos | U | N |
| `services/site/src/routes/api/voice/speech.ts` | 27 | `}` | Síntese de fala via ElevenLabs em stream | U | N |
| `services/site/src/routes/api/voice/transcribe.ts` | 24 | `}` | Transcrição de áudio com limite de 4 MB | U | N |
| `services/site/src/routes/brand/index.tsx` | 1850 | `}` | Página de marca: logos, badges, cores e cópia de assets | U | N |
| `services/site/src/routes/changelog.json.ts` | 36 | `}` | Feed JSON do changelog com cache e CORS | U | N |
| `services/site/src/routes/changelog.xml.ts` | 105 | `}` | Feed RSS do changelog com escape XML | U | N |
| `services/site/src/routes/changelog/[tag].tsx` | 169 | `}` | Página de uma release com meta e navegação | U | N |
| `services/site/src/routes/changelog/index.tsx` | 105 | `}` | Página de lista do changelog | U | N |
| `services/site/src/routes/desktop-feedback.ts` | 5 | `}` | Redirect de feedback do desktop | U | N |
| `services/site/src/routes/desktop.tsx` | 10 | `}` | Página de produto desktop com preload | U | N |
| `services/site/src/routes/devices.tsx` | 142 | `}` | Ferramenta de preview de dispositivos (dev) | U | N |
| `services/site/src/routes/discord.ts` | 5 | `}` | Redirect para o Discord | U | N |
| `services/site/src/routes/download/types.ts` | 4 | `\| 'linux-${"x64" \| "aarch64"}-${"deb" \|` | Tipos de plataforma de download | U | N |
| `services/site/src/routes/extensions/lane.ts` | 8 | `}` | Redirect da extensão Lane para /product | U | N |
| `services/site/src/routes/extensions/ssh.ts` | 8 | `}` | Redirect da extensão SSH para /product | U | N |
| `services/site/src/routes/extensions/wsl.ts` | 8 | `}` | Redirect da extensão WSL para /product | U | N |
| `services/site/src/routes/feishu.ts` | 7 | `}` | Redirect para o link do Feishu | U | N |
| `services/site/src/routes/font/index.tsx` | 42 | `}` | Página de fonte com specimen e typewriter | U | N |
| `services/site/src/routes/index.tsx` | 1438 | `const cardTopScript = '(()=>{const r=doc` | home: hero, instalação, seções, console, prompt para agente | U,P | S |
| `services/site/src/routes/legal/feed.xml.ts` | 44 | `}` | feed RSS das mudanças dos documentos legais | U | N |
| `services/site/src/routes/legal/index.tsx` | 8 | `}` | página índice dos documentos legais | U | N |
| `services/site/src/routes/legal/privacy-policy/index.tsx` | 8 | `}` | página da Política de Privacidade | U | N |
| `services/site/src/routes/legal/refund-policy/index.tsx` | 7 | `}` | página da política de reembolso | U | N |
| `services/site/src/routes/legal/terms-of-service/index.tsx` | 7 | `}` | página dos Termos de Serviço | U | N |
| `services/site/src/routes/llms-full.txt.ts` | 10 | `}` | rota llms-full.txt com texto completo por idioma | P | S |
| `services/site/src/routes/llms.txt.ts` | 10 | `}` | rota llms.txt com texto resumido por idioma | P | S |
| `services/site/src/routes/mini.tsx` | 5 | `}` | página do produto mini | U | N |
| `services/site/src/routes/mobile.tsx` | 10 | `}` | página do produto mobile com preload do changelog | U | N |
| `services/site/src/routes/press/index.tsx` | 717 | `}` | página de imprensa: boilerplates, mídia, contatos, Settings | U | N |
| `services/site/src/routes/press/media-gallery.tsx` | 641 | `}` | galeria de mídia de imprensa com lightbox e layouts | U | N |
| `services/site/src/routes/product-videos.json.ts` | 6 | `}` | JSON com conjuntos de vídeos de produto | U | N |
| `services/site/src/routes/product/browse.tsx` | 5 | `}` | página da extensão Browse | U | N |
| `services/site/src/routes/product/index.tsx` | 128 | `}` | página de produtos com grade e listas | U | N |
| `services/site/src/routes/sdk.tsx` | 10 | `}` | página do produto SDK com preload do changelog | U | N |
| `services/site/src/routes/sitemap-pages.xml.ts` | 21 | `}` | sitemap de páginas com cache por disponibilidade do changelog | U | N |
| `services/site/src/routes/sitemap.xml.ts` | 12 | `}` | sitemap-index público com cache de 1 h | U | N |
| `services/site/src/routes/status.json.ts` | 13 | `}` | JSON das barras de status do rodapé, cache de 60 s | U | N |
| `services/site/src/routes/stylesheet/[file].ts` | 43 | `}` | junta CSS por nome com cache imutável de 1 ano | U | N |
| `services/site/src/routes/terminal.tsx` | 10 | `}` | página do produto terminal com preload do changelog | U | N |
| `services/site/src/routes/video-editor/api/[...path].ts` | 13 | `export const PUT = handle` | Rota de API do editor de vídeo, só em desenvolvimento | U | N |
| `services/site/src/routes/video-editor/index.tsx` | 16 | `}` | página do editor de vídeo, só em desenvolvimento | U | N |
| `services/site/src/static/render.tsx` | 164 | `}` | renderiza páginas estáticas (HTML sem hidratação) e 404/405 | U | N |
| `services/site/src/static/routes.ts` | 37 | `}` | lista de rotas estáticas e casamento de caminhos | U | N |
| `services/site/textjs/script/build.ts` | 104 | `}` | build dos apps Text.js; baixa commit fixado, falha tolerada | U | N |
| `services/site/textjs/src/lite.tsx` | 38 | `}` | inicia OpenCode Lite em modo sandbox (demo em memória) | U,S | S |
| `services/site/textjs/src/picker.tsx` | 47 | `}` | lista de comandos de instalação no console | U | N |
| `services/site/vite.config.ts` | 113 | `})` | config Vite/Nitro do site: plugins, proxies de dev, build CSS | U | N |
