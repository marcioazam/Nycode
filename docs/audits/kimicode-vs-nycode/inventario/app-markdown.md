# Inventário: app-markdown

Raiz `packages/app-markdown` (app), 61 arquivos, 11565 linhas.

| Arquivo | Linhas | Papel | Dono no Nycode | Status |
|---|---:|---|---|---|
| `packages/app-markdown/src/Frontmatter.test.ts` | 37 | teste: Frontmatter (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/Frontmatter.vue` | 77 | componente Vue Frontmatter | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/Markdown.test.ts` | 39 | teste: registers the kimi-markdown custom components once, not once per mount (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/Markdown.vue` | 1795 | componente Vue Markdown | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/MarkdownAsyncHeight.test.ts` | 118 | teste: keeps the code block structure when a large answer finishes streaming (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/MarkdownCodeHeight.test.ts` | 56 | teste: caps every code block form at the shared code max height (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/MarkdownCodeWrap.test.ts` | 244 | teste: Markdown code block word-wrap cascade (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/MarkdownFilePathLinks.test.ts` | 336 | teste: Markdown file path links with resolveFilePath (21 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/MarkdownImage.test.ts` | 16 | teste: uses explicit titles for captions and leaves alt-only images unobscure (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/MarkdownImage.vue` | 78 | componente Vue MarkdownImage | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/MarkdownImagePreview.test.ts` | 63 | teste: opens the clicked image through the injected opener (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/MarkdownLinkStyles.test.ts` | 37 | teste: uses Markdown tokens for both text and file link geometry (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/MarkdownLocalHtmlLinks.test.ts` | 128 | teste: opens a file URL HTML link through the desktop browser instead of navi (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/index.ts` | 4 | barrel: reexporta Markdown.vue, lib/tableSelection, lib/historyImages | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/clipboard.test.ts` | 70 | teste: copyCodeBlockFallback (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/clipboard.ts` | 47 | define copyTextToClipboard, copyCodeBlockFallback | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codeFences.ts` | 49 | define interface CodeFence, codeFences, tipo MarkdownSegment, splitDiffFences | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codePreview.test.ts` | 46 | teste: markdownFenceSources; isMarkdownCodeHeader (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codePreview.ts` | 13 | define markdownFenceSources, isMarkdownCodeHeader | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codeScrollbars.test.ts` | 191 | teste: table scroll edge fades; extra scroll viewports (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codeScrollbars.ts` | 299 | define interface CodeScrollbarOptions, createCodeScrollbars | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codeSelection.test.ts` | 100 | teste: code selection tokens (WCAG 1.4.3 + product visibility floor (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codeTheme.ts` | 32 | define MARKDOWN_CODE_THEME, MARKDOWN_CODE_THEME_DARK, MARKDOWN_CODE_THEME_DEFINITION | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codeTooltip.ts` | 173 | define CODE_TIP_ATTR, hideCodeTooltipIfAnchorGone, hideCodeTooltipIfAnchorWithin, ensureCodeTooltip | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codeWrap.test.ts` | 969 | teste: ensureCodeBlockToggles; toggleCodeWrap (42 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/codeWrap.ts` | 280 | define CODE_WRAP_CLASS, CODE_WRAP_TOGGLE_CLASS, CODE_NUMS_CLASS, CODE_NUMS_TOGGLE_CLASS (+10) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/filePathLinks.ts` | 213 | define interface FilePathLink, interface FilePathLinkMatch, interface FindFilePathLinksOptions, interface FilePathResolution (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/frontmatter.test.ts` | 117 | teste: splitFrontmatter (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/frontmatter.ts` | 31 | define interface FrontmatterSplit, splitFrontmatter | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/frontmatterMetadata.test.ts` | 45 | teste: frontmatterMetadata (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/frontmatterMetadata.ts` | 34 | define interface FrontmatterEntry, frontmatterMetadata | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/historyImages.test.ts` | 68 | teste: history image reuse (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/historyImages.ts` | 41 | define createHistoryImageCache, HistoryImageCacheKey | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/imageSizes.test.ts` | 21 | teste: keys sizes by the original source for pending and resolved display sou (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/imageSizes.ts` | 49 | define IMAGE_PLACEHOLDER, tipo ImageSize, interface ImageSizeInfo, interface MarkdownImageSizes (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/imageSources.ts` | 97 | define interface ImageSource, imageSources, rewriteImageSources | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/inlineMath.test.ts` | 1203 | teste: matchInlineMath; pandoc parity (tex_math_dollars, in AI-output contexts) (163 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/inlineMath.ts` | 637 | define interface InlineMathMatch, tipo InlineMathMatcher, createInlineMathMatcher, matchInlineMath (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/linkTooltip.test.ts` | 812 | teste: linkTooltip singleton (ensureLinkTooltip) (39 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/linkTooltip.ts` | 449 | define interface LinkTooltipHost, linkTooltipAnchorOf, syncLinkTooltipWithAnchor, hideLinkTooltipIfAnchorWithin (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/linkUrl.test.ts` | 122 | teste: registeredDomain; linkUrlParts (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/linkUrl.ts` | 60 | define registeredDomain, interface LinkUrlParts, linkUrlParts | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/listMarkerWidth.test.ts` | 13 | teste: reserves room when a list crosses into double or triple digits (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/listMarkerWidth.ts` | 10 | define listMarkerWidth | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/localHtmlLinks.test.ts` | 27 | teste: recognises file URLs that point at HTML pages (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/localHtmlLinks.ts` | 16 | define localHtmlFileUrl, localFilePreviewPath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/markdownPerformance.ts` | 36 | define interface MarkdownRenderPlan, markdownRenderPlan | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/markdownWorkers.test.ts` | 55 | teste: ensureMarkdownWorkers (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/markdownWorkers.ts` | 29 | define ensureMarkdownWorkers | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/streamingLinkGuard.test.ts` | 110 | teste: streamingLinkAction; in-page anchors (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/streamingLinkGuard.ts` | 25 | define tipo StreamingLinkAction, streamingLinkAction | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/tableSelection.test.ts` | 329 | teste: table selection interactions; table selection serialization (23 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/tableSelection.ts` | 452 | define TABLE_CELL_SELECTED_CLASS, tipo TableCopyFormat, interface TableSelectionLabels, serializeTableSelection (+6) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/tableSource.test.ts` | 36 | teste: markdownTableSources (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/tableSource.ts` | 12 | define markdownTableSources | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/tableWide.test.ts` | 649 | teste: isTableWideHost; ensureTableWideToggle (24 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/tableWide.ts` | 250 | define TABLE_WIDE_CLASS, TABLE_TOGGLE_CLASS, TABLE_COPY_CLASS, TABLE_ACTIONS_CLASS (+11) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/taskListSpacing.test.ts` | 29 | teste: task list spacing (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/taskListSpacing.ts` | 15 | define configureTaskListSpacing | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/src/lib/textScanning.test.ts` | 158 | teste: bounded text scanning; findFilePathLinks (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-markdown/vitest.config.ts` | 18 | config de build/teste (vitest.config.ts) | `apps/p2` | fora de escopo: superfície de app |
