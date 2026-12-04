# Inventário: app-composer

Raiz `packages/app-composer` (app), 98 arquivos, 14223 linhas.

| Arquivo | Linhas | Papel | Dono no Nycode | Status |
|---|---:|---|---|---|
| `packages/app-composer/src/features/attachment/adopt.ts` | 72 | define interface AttachmentAdoptionEditor, interface AdoptAttachmentInput, adoptAttachment | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/attachment/clipboard.ts` | 411 | define mergePastedEntries, COMPOSER_CLIPBOARD_MIME, interface ComposerClipboardPayload, parseComposerClipboardPayload (+12) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/attachment/entry.ts` | 278 | define interface AttachmentEntry, parseAttachmentThumbnailUrl, parseDraftAttachmentEntry, parseClipboardAttachmentEntry (+12) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/attachment/index.ts` | 7 | barrel: reexporta adopt, entry, inventory, registry (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/attachment/inventory.ts` | 301 | define interface AttachmentInventoryState, tipo AttachmentInventoryOperation, tipo AttachmentInventoryMeta, attachmentInventoryKey (+12) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/attachment/pill.ts` | 49 | define attachmentIconSvg, attachmentKindIconSvg, buildAttachmentPill | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/attachment/registry.ts` | 149 | define attachmentRegistryKey, orderedDocAttachments, countDocAttachments, tipo AttachmentRegistryCommand (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/attachment/target.ts` | 61 | define MEDIA_INDEX_PREFIX, attachmentTargetFor, interface AttachmentTargetAttrs, attachmentTargetAttrs | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/attachment/tooltipResolver.ts` | 35 | define interface AttachmentTooltipInfo, tipo AttachmentTooltipResolver, getAttachmentTooltipResolver, setAttachmentTooltipResolver | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/browser-reference/index.ts` | 4 | barrel: reexporta inventory, name, pill, time | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/browser-reference/inventory.ts` | 164 | define interface BrowserReferenceInventory, interface BrowserReferenceInitialState, browserReferenceKey, classe BrowserReferenceStep (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/browser-reference/name.ts` | 28 | define tipo BrowserTargetNameKind, browserTargetName | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/browser-reference/pill.ts` | 26 | define renderBrowserReferencePill | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/browser-reference/time.ts` | 5 | define browserCaptureTime | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/browser-reference/tooltip.ts` | 47 | define interface BrowserReferenceTooltipInfo, setBrowserReferenceTooltip, browserReferenceTooltip | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/mention/icons.ts` | 18 | define fileMentionIconSvg, mentionIconSvg | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/mention/index.ts` | 6 | barrel: reexporta icons, linkPath, match, pill (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/mention/linkPath.ts` | 7 | define mentionHrefToPath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/mention/match.ts` | 34 | define interface MentionMatchSpan, mentionMatchSpans | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/mention/pill.ts` | 42 | define MENTION_NAME_MAX, truncateMentionNameTo, truncateMentionName, buildMentionPill | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/mention/selectionSync.ts` | 38 | define startMentionSelectionSync | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/mention/skillActivation.ts` | 264 | define interface SkillActivationRef, skillActivationHasPill, skillActivationEditText, canUndoSkillActivation (+6) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/pasted-text/edit.ts` | 19 | define updatePastedTextPill | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/pasted-text/index.ts` | 2 | barrel: reexporta pill, edit | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/pasted-text/pill.ts` | 32 | define tipo PastedTextMeta, pastedTextIconSvg, buildPastedTextPill | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/quote/index.ts` | 1 | barrel: reexporta pill | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/features/quote/pill.ts` | 31 | define quoteIconSvg, buildQuotePill | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/icons.d.ts` | 4 | módulo sem exports nomeados (icons.d.ts) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/clipboard.ts` | 55 | define parseClipboardText, serializeClipboardSlice | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/commandText.ts` | 32 | define mayStartWithSlashCommand, docText, normalizedDocText | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/documentCodec.ts` | 39 | define textToDoc, docToText | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/graphemes.ts` | 14 | define splitGraphemes, truncateGraphemes | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/index.ts` | 10 | barrel: reexporta wireCodec, quoteBlocks, schema, inlineLinks (+6) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/inlineLinks.ts` | 490 | define interface MentionLinkMatch, interface AttachmentLinkMatch, interface QuoteLinkMatch, tipo AttachmentKindSource (+19) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/linkCodec.ts` | 74 | define encodeWireComponent, escapeLinkDest, escapeLinkText, unescapeLinkText (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/positionMapping.ts` | 125 | define inlineRunStartOffset, textOffsetToPos, posToTextOffset, interface SkillMentionRef (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/quoteBlocks.ts` | 146 | define SELECTION_QUOTE_ENABLED, setSelectionQuoteEnabledForTests, tipo ComposerTextBlock, encodeQuoteSourceHeader (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/schema.ts` | 120 | define composerSchema, mentionNode, attachmentNode, quoteNode (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/snapshot.ts` | 251 | define interface ComposerNodeJson, interface ComposerDocumentSnapshot, parseComposerSnapshot, createComposerSnapshot (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/transactions.ts` | 79 | define buildMentionInsertion, buildTextRangeReplacement, buildAttachmentInsertion, buildAttachmentWithTextInsertion (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/model/wireCodec.ts` | 239 | define tipo AttachmentKind, tipo MentionKind, interface MentionAttrs, SKILL_LINK_BASE (+35) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/public.ts` | 17 | barrel: reexporta runtime, transcript | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/runtime/composerPlaceholder.ts` | 73 | define interface ComposerPlaceholderRect, interface ComposerPlaceholderBox, interface ComposerPlaceholderLayout, composerPlaceholderAnchor (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/runtime/contracts.ts` | 86 | define interface ComposerEditorOptions, interface ComposerEditorApi | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/runtime/createEditor.ts` | 854 | define createComposerEditor | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/runtime/editorRegistry.ts` | 79 | define registerComposerEditorView, registerLiveComposerEditor, liveComposerEditorFor, notifyAttachmentEntryWatchers (+7) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/runtime/editorStateCache.ts` | 45 | define onStashedStateDropped, stashEditorState, takeEditorState, discardStashedEditorState (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/runtime/index.ts` | 9 | barrel: reexporta createEditor, editorRegistry, editorStateCache | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/runtime/plugins.ts` | 189 | define clipboardHasFiles, attachmentErrorDecorations, createLeadingSlashCommandDecorations, leadingSlashCommandDecorations (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/runtime/textField.ts` | 8 | define interface TextFieldLike | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/runtime/workModePill.ts` | 89 | define tipo WorkModeKind, interface WorkModePillSpec, tipo WorkModePillLane, interface WorkModePillRect (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/shared/icons.ts` | 49 | define iconSvg | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/transcript/ComposerText.vue` | 225 | componente Vue ComposerText | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/transcript/clipboardBridge.ts` | 52 | define takeComposerClipboardFlavor, copyTextWithFlavor | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/transcript/index.ts` | 4 | barrel: reexporta ComposerText.vue, clipboardBridge, mentionTooltip, selectionClipboard | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/transcript/mentionTooltip.ts` | 1219 | define interface MentionTooltipSkillInfo, interface AttachmentOpenTarget, interface MentionTooltipHost, buildMentionPathTooltip (+7) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/transcript/mentionTooltipUtils.ts` | 127 | define interface TooltipHoverRect, interface TooltipAttachmentPill, isPointInTooltipHoverRegion, isBubbleInternalScroll (+7) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/transcript/selectionClipboard.ts` | 118 | define renderedComposerSlice, copyComposerSlice, copyComposerSnapshot, composerSelectionRange | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/src/transcript/snapshotBlocks.ts` | 31 | define tipo ComposerRenderBlock, snapshotRenderBlocks | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/attachment/adopt.test.ts` | 116 | teste: adoptAttachment (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/attachment/clipboard.test.ts` | 792 | teste: serializeClipboardSlice — attachment branch; buildComposerClipboardCopy — the copy handler’s DOM-free pro (55 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/attachment/entry.test.ts` | 213 | teste: kindSourceFor; attachment entry boundaries (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/attachment/inventory.test.ts` | 340 | teste: attachment inventory reducer; attachment inventory history (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/attachment/link.test.ts` | 460 | teste: attachment link — serialize; attachment link — parse/serialize round-trip (51 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/attachment/registry.test.ts` | 459 | teste: newAttId; normalizeAttachmentPath (40 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/attachment/target.test.ts` | 108 | teste: attachmentTargetFor; attachmentTargetAttrs (the message-side pill’s data attribut (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/attachment/tooltip-resolver.test.ts` | 27 | teste: attachmentTooltipResolver (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/browser-reference/inventory.test.ts` | 160 | teste: browser reference editor inventory (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/mention/link-path.test.ts` | 36 | teste: mentionHrefToPath (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/mention/match.test.ts` | 44 | teste: mentionMatchSpans (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/mention/pill.test.ts` | 77 | teste: truncateMentionName; truncateMentionNameTo (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/mention/selection-sync.test.ts` | 74 | teste: startMentionSelectionSync (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/mention/skill-activation.test.ts` | 467 | teste: skillActivationHasPill; skillActivationEditText (52 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/quote/blocks.test.ts` | 230 | teste: splitQuoteBlocks — segmentation; splitQuoteBlocks — byte-reversible (the copy contract) (29 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/features/quote/link.test.ts` | 192 | teste: quote link — serialize/parse round-trip; quotePillLabel (21 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/model/composer-model.test.ts` | 863 | teste: composerTextDoc — text ↔ doc; composerTextDoc — char offset ↔ PM position (97 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/model/inline-links-scan.test.ts` | 138 | teste: inline link scanning guards; mayStartWithSlashCommand (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/model/link-codec.test.ts` | 40 | teste: composerLinkCodec (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/model/mention-matrix.test.ts` | 203 | teste: mention wire matrix — metacharacter coverage by position; mention wire matrix — structural path shapes (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/model/pasted-text.test.ts` | 110 | teste: isLongPastedText; pasted text pill label (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/model/snapshot.test.ts` | 158 | teste: composer document snapshots (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/runtime/composer-editor.test.ts` | 362 | teste: leading slash command decorations; attachmentErrorDecorations (26 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/runtime/composer-placeholder.test.ts` | 129 | teste: composer placeholder overlay (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/runtime/editor-state-cache.test.ts` | 56 | teste: editorStateCache (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/runtime/pasted-text-paste.test.ts` | 66 | teste: pasting long text; editing a pasted-text pill (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/runtime/slash-command-recognition.test.ts` | 88 | teste: slash command recognition in the live editor (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/runtime/work-mode-pill.test.ts` | 129 | teste: workModePillLayout; buildWorkModePill (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/shared/icons-smoke.test.ts` | 17 | teste: icons pipeline smoke (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/transcript/clipboard-bridge.test.ts` | 138 | teste: copyTextWithFlavor + takeComposerClipboardFlavor (in-process (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/transcript/composerTextAttachment.test.ts` | 64 | teste: keeps image and video preview metadata while preserving the interactio (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/transcript/composerTextFileLink.test.ts` | 126 | teste: opens a mentioned file through the host file link hook when one is pro (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/transcript/composerTextQuoteComment.test.ts` | 20 | teste: keeps the desktop summary and full mobile comment separate (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/transcript/mention-tooltip-pointer.test.ts` | 137 | teste: mention tooltip pointer tracking; URL-only media previews (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/transcript/mention-tooltip.test.ts` | 239 | teste: pillAttachment (data-attribute readback); isBubbleInternalScroll (20 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/transcript/pasted-text-tooltip.test.ts` | 85 | teste: pasted-text tooltip (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/transcript/selection-clipboard.test.ts` | 130 | teste: sent message selection clipboard (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/test/transcript/snapshot-blocks.test.ts` | 29 | teste: snapshot transcript rendering (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-composer/vitest.config.ts` | 18 | config de build/teste (vitest.config.ts) | `apps/p2` | fora de escopo: superfície de app |
