# Inventário: app-core-01

Raiz `packages/app-core` (app), 127 arquivos, 16873 linhas.

| Arquivo | Linhas | Papel | Dono no nycode | Status |
|---|---:|---|---|---|
| `packages/app-core/src/api/config.ts` | 10 | define buildRestUrl, buildWsUrl | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/createKimiWebApi.ts` | 25 | define interface CreateKimiWebApiDeps, createKimiWebApi | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/daemon/backgroundRequests.ts` | 64 | define classe BackgroundRequestQueue | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/daemon/client.ts` | 2258 | define interface DaemonKimiWebApiOptions, classe DaemonKimiWebApi | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/daemon/eventReducer.ts` | 244 | define interface ReduceContext, interface CompactionStatus, interface KimiClientState, createInitialState (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/daemon/http.ts` | 899 | define FORK_TIMEOUT_MS, SERVER_AUTH_UNAUTHORIZED_CODE, KIMI_AUTH_REQUIRED_CODE, KIMI_AUTH_REJECTED_CODE (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/daemon/mappers.ts` | 743 | define isPlaceholderSessionUsage, toAppSession, toAppWorkspace, toWireMessageContent (+25) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/daemon/sliceEquality.ts` | 20 | define shallowEqualRecord, shallowEqualArray | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/daemon/wire.ts` | 778 | define interface WireEnvelope, interface WirePage, interface WireSessionsPage, interface WireSessionIdsPage (+82) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/daemon/ws.ts` | 571 | define interface DaemonEventSocketHandlers, interface DaemonEventSocketOptions, classe DaemonEventSocket | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/errors.ts` | 172 | define classe DaemonApiError, classe DaemonNetworkError, classe FileTooLargeError, isDaemonApiError (+18) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/hostRouting.ts` | 666 | define interface HostRoutingControls, classe HostRouter | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/index.ts` | 49 | barrel: reexporta daemon/client, createKimiWebApi, daemon/http, daemon/ws (+6) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/api/types.ts` | 1385 | define interface AgentRef, interface Page, interface PageRequest, tipo AppNoticeSeverity (+146) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/browserReference.ts` | 153 | define interface BrowserReference, interface BrowserCaptureRect, tipo BrowserCaptureTarget, interface BrowserCapture (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/applyRecordDiff.ts` | 13 | define applyRecordDiff | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/browserPanelState.ts` | 6 | define interface BrowserPanelSession | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/collectTurnImages.ts` | 39 | define collectTurnImages, turnAttachmentToMedia, collectTurnAttachmentImages | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/conversationToTurns.ts` | 631 | define interface ConversationProjectionOptions, interface ConversationProjector, createConversationProjector, conversationToTurns (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/diffFullTexts.ts` | 64 | define interface DiffFullTexts, MAX_FULL_DIFF_LINES, MAX_HIGHLIGHT_CHARS, reconstructOldText (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/diffLines.ts` | 156 | define MAX_TURN_DIFF_CHARS, tipo WholeFileDiffUnavailable, splitLines, buildWholeFileDiffLines (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/index.ts` | 18 | barrel: reexporta types, applyRecordDiff, collectTurnImages, conversationToTurns (+14) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/mcpAuthCard.ts` | 37 | define isMcpAuthorizationUrl, mcpAuthCardOf | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/noticeFormat.ts` | 46 | define formatDetailValue, formatProviderErrorMessage, errorInfo, errorStack (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/parseDiff.ts` | 71 | define parseDiff | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/rowMemo.ts` | 58 | define tipo RowMemo, createRowMemo, createSessionRowMemo, createWorkspaceGroupMemo | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/sessionTasks.ts` | 62 | define sessionTasksToAppTasks, subagentDisplayName | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/swarmCardRows.ts` | 91 | define interface SwarmCardRow, swarmMemberActivity, swarmMemberDetail, buildSwarmCardRows | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/swarmGroups.ts` | 122 | define interface SwarmMember, interface SwarmGroup, phaseForTask, buildSwarmGroups (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/taskNotification.ts` | 147 | define tipo NotificationStatus, notificationStatus, tipo NotificationVariant, notificationVariant (+8) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/toolCalls.ts` | 449 | define normalizeToolMedia, withReadMediaDetails, toolResultText, normalizeToolOutput (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/toolDiff.ts` | 88 | define buildEditDiffLines, interface WriteContent, buildWriteContent, toolFilePath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/types.ts` | 350 | define interface FileData, FILE_PREVIEW_MAX_BYTES, interface FileItem, interface Session (+33) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/userMessageText.ts` | 78 | define inlineReferencedIndexes | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/client/workspaceFolders.ts` | 15 | define interface WorkspaceFolder, workspaceFolders | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/defaultFontFamilies.ts` | 73 | define tipo FontFamilyKind, tipo FontScript, fontFamilyKind, parseFontFamilyList (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/index.ts` | 9 | barrel: reexporta useAppearance, useContextInspector, defaultFontFamilies, loadBundledFonts (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/loadBundledFonts.ts` | 37 | define loadBundledFont, loadBundledFonts | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/useAppearance.ts` | 118 | define tipo ColorScheme, tipo FontScale, useAppearance | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/useContextInspector.ts` | 16 | define useContextInspector | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/useFontPrefs.ts` | 230 | define tipo FontTarget, tipo FontMode, interface FontPrefs, tipo FontPrefsMap (+17) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/useIsDark.ts` | 32 | define useIsDark | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/useLocalFonts.ts` | 98 | define tipo LocalFontsState, filterFontFamilies, interface LocalFontFace, getLocalFontFace (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/useSessionMentions.ts` | 16 | define useSessionMentions | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/composables/useSidebarTabs.ts` | 36 | define useSidebarTabs | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/contracts.ts` | 148 | define HistoryStateKey, tipo TranscriptRefreshSource, interface TranscriptListHandle, interface TranscriptScrollHost (+28) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/conversation/index.ts` | 2 | barrel: reexporta types, reducer | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/conversation/reducer.ts` | 163 | define interface ConversationView, EMPTY_CONVERSATION, applyConversationFrame, mergeLatestPage (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/conversation/types.ts` | 305 | define tipo ConversationItemStatus, tipo ConversationOutcome, tipo ConversationEndReason, tipo ConversationContinuation (+31) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/index.ts` | 4 | barrel: reexporta api, client, composables, contracts | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/activitySummary.ts` | 208 | define interface ActivitySummaryTool, tipo ActivitySummaryItem, tipo SummaryTone, interface SummaryFragment (+6) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/bootStage.ts` | 3 | define BOOT_STAGES, tipo BootStage | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/browserToolName.ts` | 1 | define BROWSER_TOOL_NAME | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/bundledFonts.ts` | 40 | define tipo BundledFontKind, BUNDLED_FONTS, getBundledFont, bundledFontsOfKind | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/clipboard.ts` | 56 | define copyTextToClipboard | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/codeLanguage.ts` | 82 | define codeLanguageFromPath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/computerUseToolName.ts` | 5 | define computerUseToolName | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/connectIssue.ts` | 16 | define tipo ConnectIssueKind, interface ConnectIssue, classifyConnectIssue | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/cronHumanize.ts` | 11 | define collapsePrompt | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/cronSchedule.ts` | 75 | define cronScheduleText, humanizeCronSchedule | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/desktopFlag.ts` | 62 | define hasDesktopBridge, isDesktop, isMacosDesktop, isWindowsDesktop (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/effortSwitch.ts` | 69 | define EFFORT_SWITCH_CONFIG_NAME, tipo EffortSwitchRule, tipo EffortSwitchAction, interface EffortSwitchConfig (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/emojiData.ts` | 478 | define tipo EmojiGroup, EMOJI_GROUPS, interface EmojiEntry, EMOJI_ENTRIES (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/faviconInk.test.ts` | 82 | teste: classifyFaviconPixels (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/faviconInk.ts` | 98 | define tipo FaviconInk, classifyFaviconPixels, knownFaviconInk, readFaviconInk | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/fileTypeIcon.ts` | 159 | define fileTypeIcon | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/fileUrlPath.test.ts` | 15 | teste: maps file URLs back to a local path (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/fileUrlPath.ts` | 11 | define fileUrlPath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/followScroll.ts` | 46 | define JUMP_PILL_HIDE_DISTANCE, nextJumpPillVisible, interface ScrollKeyEventLike, scrollKeyDirection (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/fontMetadata.ts` | 126 | define interface FontNameRecord, interface FontMetadata, parseFontNames, fontMetadataText (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/formatDuration.ts` | 14 | define formatDuration | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/formatMessageTime.ts` | 36 | define formatMessageTime | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/formatTokens.ts` | 22 | define formatTokens, formatTokenEstimate, formatTokenShare | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/formatZonedDateTime.ts` | 15 | define formatZonedDateTime | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/hostDisplay.ts` | 25 | define tipo HostDisplayState, hostDisplayState, isHostBlocked, hostDisplayName | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/index.ts` | 92 | barrel: reexporta activitySummary, bootStage, browserToolName, computerUseToolName (+88) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/isAbsoluteLocalPath.ts` | 4 | define isAbsoluteLocalPath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/log.ts` | 32 | define logInfo, logWarn, logError | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/mediaMime.test.ts` | 14 | teste: isModelSupportedImageMime (0 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/mediaMime.ts` | 11 | define isModelSupportedImageMime | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/mergeWorkspaces.ts` | 76 | define interface MergeWorkspacesInput, mergeWorkspaces | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/modelDisplay.ts` | 28 | define modelDisplayName, subagentEffortSuffix, providerDisplayName | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/modelSwitchConfirm.ts` | 120 | define MODEL_SWITCH_CONFIRM_CONFIG_NAME, interface ModelSwitchLocalizedString, tipo ModelSwitchSessionType, interface ModelSwitchRule (+8) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/modelThinking.ts` | 142 | define tipo ThinkingAvailability, tipo ModelThinkingInfo, modelThinkingAvailability, defaultThinkingLevelFor (+12) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/nativeWorkspaceDrop.ts` | 118 | define canDropWorkspaceFolders, resolveFilePath, looksLikeFolderDrag, tipo DroppedItem (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/normalizeRelativePath.ts` | 13 | define normalizeRelativePath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/normalizeToolName.ts` | 42 | define normalizeToolName | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/notifyUser.ts` | 38 | define interface NotifyUserUpdate, isNotifyUserTool, parseNotifyUserArgs | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/oauthLoginCards.ts` | 30 | define tipo OAuthRegionSupport, interface OAuthLoginCard, interface OAuthLoginCardSpec, resolveOAuthLoginCards | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/openGroups.ts` | 16 | define interface OpenGroupLike, visibleOpenGroups | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/parseAgentToolResult.ts` | 39 | define agentResultBody | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/parseCronToolResult.ts` | 68 | define interface CronJobFields, interface CronListResult, parseCronCreateResult, parseCronDeleteResult (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/parseSwarmResult.ts` | 115 | define interface SwarmResultSubagent, interface SwarmResult, isSwarmRejection, parseSwarmResult | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/parseTaskToolResult.ts` | 76 | define tipo TaskFields, interface TaskListResult, interface TaskOutputResult, parseTaskFields (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/parseWaitForResult.ts` | 153 | define tipo WaitForStatus, interface WaitForResult, parseWaitForResult | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/pathBasename.ts` | 7 | define basename | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/pathDirname.ts` | 7 | define pathDirname | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/pathRelativeTo.ts` | 17 | define pathRelativeTo | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/permissionMode.ts` | 55 | define permissionModeFromConfig, loadStickyPermission, saveStickyPermission, loadStickyPermissionAt (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/pinnedSectionLayout.ts` | 115 | define PINNED_ROW_HEIGHT, PINNED_HANDLE_ROW_THRESHOLD, PINNED_ROWS_MIN_HEIGHT, pinnedRowsMinHeight (+10) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/pinnedSessions.ts` | 142 | define SESSION_ROW_DRAG_MIME, WORKSPACE_DRAG_MIME, interface PinnedInsertTarget, interface ParsedPinnedEntryKey (+9) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/placeholderHtml.ts` | 19 | define placeholderHtml, placeholderText | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/planMode.ts` | 33 | define markPlanPending, ackPlanPending, foldDaemonPlanMode | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/planUsage.ts` | 113 | define tipo UsageTranslator, tipo QuotaUsageKey, interface QuotaUsageRow, quotaUsageRows (+12) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/pointerMovement.test.ts` | 99 | teste: pointerMovement tracker (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/pointerMovement.ts` | 40 | define ensurePointerTracking, isSyntheticPointerMove, lastPointerPosition | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/providerForm.ts` | 169 | define PROVIDER_TYPES, interface ModelRow, interface ProviderFormState, emptyModelRow (+9) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/providerModelsFetch.ts` | 214 | define interface FetchedProviderModel, tipo FetchModelsErrorKind, tipo FetchProviderModelsResult, tipo ModelsFetchImpl (+7) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/providerPresets.ts` | 202 | define interface ProviderPreset, PROVIDER_PRESETS, interface ProviderPresetMatch, kimiCodingProviderFor (+7) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/purePreview.test.ts` | 32 | teste: isOfficeDocumentPath; isPurePreviewFile (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/purePreview.ts` | 9 | define isPurePreviewFile, isOfficeDocumentPath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/rcDevices.ts` | 66 | define isRcLocation, readDeviceIdFromLocation, stripRcDevicePrefix, deviceUrl (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/rcDevicesApi.ts` | 64 | define interface RcDevice, interface RcDeviceList, classe RcDevicesFetchError, fetchRcDevices (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/readOutput.ts` | 21 | define interface ReadOutput, parseReadOutput | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/resolveLocalPath.ts` | 9 | define resolveLocalPath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/resolveRelativePath.ts` | 32 | define resolveRelativePath | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/riveInputs.ts` | 37 | define interface RiveInputLike, interface RiveLike, findInput, fireTrigger (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/rivePlayback.ts` | 69 | define interface RivePlaybackLike, interface RivePlaybackSinks, bindRivePlayback | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/rootKey.ts` | 9 | define workspaceRootKey | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/searchHighlight.ts` | 44 | define escapeHtml, escapeRegExp, snippet, highlightHtml | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/secondaryModel.test.ts` | 52 | teste: buildSecondaryModelPatch (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/secondaryModel.ts` | 15 | define tipo SecondaryModelConfig, buildSecondaryModelPatch | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/serverAuth.ts` | 209 | define initServerAuth, getCredential, setCredential, clearCredential (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/sessionDisplayStatus.ts` | 46 | define tipo SessionDisplayStatus, interface SessionDisplayStatusInput, sessionDisplayStatus, tipo OpenTabAttention (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/sessionEmoji.ts` | 38 | define interface SessionEmojiSplit, splitSessionEmoji, applySessionEmoji | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/sessionRecency.ts` | 13 | define insertSessionByRecency | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/sessionRoute.ts` | 29 | define tipo SessionUrlMode, SESSION_ADMIN_PATH, isSessionAdminLocation, readSessionIdFromLocation (+1) | `apps/p2` | fora de escopo: superfície de app |
