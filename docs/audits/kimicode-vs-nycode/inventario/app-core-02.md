# Inventário: app-core-02

Raiz `packages/app-core` (app), 127 arquivos, 21346 linhas.

| Arquivo | Linhas | Papel | Dono no Nycode | Status |
|---|---:|---|---|---|
| `packages/app-core/src/lib/sessionSearchShortcut.ts` | 29 | define interface SessionSearchKeyEventLike, isSessionSearchKeyEvent | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/shellDanger.ts` | 26 | define detectShellDanger | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/shortcutKeys.ts` | 86 | define tipo ShortcutKeys, interface ShortcutKeyCap, isApplePlatform, bindingKeyNames (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/slashCommands.ts` | 474 | define interface SlashCommand, SLASH_COMMANDS, MODE_COMMANDS, tipo SlashModeCommand (+20) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/snapshotSync.ts` | 35 | define interface CoalescedAsyncRunner, createCoalescedAsyncRunner | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/sourceMappedText.ts` | 59 | define interface TextReplacement, interface SourceMappedText, replaceWithSourceMap, trimSpans (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/stepTiming.ts` | 24 | define requestInputTotal, requestCacheHitRate, requestTps, formatStepMs | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/storage.ts` | 444 | define STORAGE_KEYS, NEW_SESSION_SCOPE, composerSessionScope, draftStorageKey (+57) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/stripSurroundingQuotes.ts` | 9 | define stripSurroundingQuotes | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/submenuPlacement.ts` | 21 | define interface SubmenuPlacement, resolveSubmenuPlacement | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/swarmMode.ts` | 33 | define markSwarmPending, ackSwarmPending, foldDaemonSwarmMode | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/taskOutput.ts` | 34 | define TASK_OUTPUT_STREAM_MAX_CHARS, interface TaskOutputBuffer, utf8ByteLength, applyTaskOutputChunk | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/textElements.ts` | 26 | define textAttributes, firstDelimitedText | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/toolText.ts` | 543 | define toolLabel, interface ToolChipInput, parsePartialArg, interface ToolArgField (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/towerMode.ts` | 37 | define TOWER_STATUS_PROMPT, TOWER_TEARDOWN_PROMPT, markTowerPending, ackTowerPending (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/transcriptScroll/anchor.ts` | 136 | define interface AnchorPath, interface AnchorCandidate, interface PickOptions, interface DomAnchors (+6) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/transcriptScroll/heights.ts` | 46 | define classe HistoryHeights | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/transcriptScroll/index.ts` | 5 | barrel: reexporta anchor, heights, intent, layoutModel (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/transcriptScroll/intent.ts` | 71 | define USER_SCROLL_TOLERANCE, SCROLLBAR_FALLBACK_HIT_WIDTH, tipo ScrollInputSource, tipo ScrollIntent (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/transcriptScroll/layoutModel.ts` | 310 | define tipo RowRevision, interface RowMeasurement, interface RowRecord, interface LayoutRow (+10) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/transcriptScroll/scrollController.ts` | 756 | define FOLLOW_THRESHOLD, SCROLL_ANIMATION_MS, HOLD_MS, tipo ScrollAlign (+18) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/transcriptSearch.ts` | 353 | define interface FindKeyEventLike, interface ApplePlatformLike, isFindKeyEvent, interface TextMatch (+14) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/transcriptSelectAll.ts` | 45 | define interface SelectAllKeyEventLike, isSelectAllKeyEvent, isEditableTarget, closestRegion (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/transcriptStability.ts` | 335 | define tipo StabilityEvent, interface StabilityReport, interface StabilityScheduler, interface StabilityProbeOptions (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/upgrade.ts` | 77 | define setUpgradeRegion, resolveUpgradeRegion, setUpgradeRegionProbe, getUpgradeUrl (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/workspaceOrder.ts` | 114 | define reconcileWorkspaceOrder, sortByWorkspaceOrder, tipo DropPosition, moveInOrder (+6) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/workspacePathInput.ts` | 91 | define tipo WorkspacePathSeparator, interface ParsedWorkspacePathInput, isWorkspacePathInput, isWindowsPath (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/lib/workspacePicker.ts` | 14 | define filterWorkspaces | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/src/nativeMenu.ts` | 37 | define tipo NativeMenuItem | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/activitySummary.test.ts` | 261 | teste: summarizeActivity; summarizeLive (27 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/api.test.ts` | 716 | teste: DaemonHttpClient injection; DaemonEventSocket injection (24 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/applyRecordDiff.test.ts` | 49 | teste: applyRecordDiff (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/browser-reference.test.ts` | 57 | teste: browser capture contract (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/browserApproval.test.ts` | 33 | teste: preserves browser operation arguments for localized approval rendering (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/browserToolMedia.test.ts` | 110 | teste: browser tool screenshots; browser tool result text (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/capabilityClient.test.ts` | 112 | teste: DaemonKimiWebApi capabilities (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/clipboard.test.ts` | 100 | teste: copyTextToClipboard (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/collectTurnImages.test.ts` | 51 | teste: collectTurnImages; collectTurnAttachmentImages (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/configClient.test.ts` | 198 | teste: DaemonKimiWebApi.getConfig secondary_model; DaemonKimiWebApi.setConfig secondaryModel (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/connectIssue.test.ts` | 40 | teste: classifyConnectIssue (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/conversation.test.ts` | 752 | teste: chat MCP authorization; conversation reducer (32 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/cronSchedule.test.ts` | 66 | teste: humanizeCronSchedule; cronScheduleText (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/daemon-client.test.ts` | 1657 | teste: DaemonKimiWebApi lists across hosts; DaemonKimiWebApi.sessionRating (68 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/defaultFontFamilies.test.ts` | 56 | teste: fontFamilyKind; parseFontFamilyList (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/diffFullTexts.test.ts` | 109 | teste: reconstructOldText; buildFullDiffTexts (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/emojiData.test.ts` | 64 | teste: searchEmojis; pushRecentEmoji (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/eventReducer.test.ts` | 267 | teste: reduceAppEvent interactions; reduceAppEvent session work state (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/followScroll.test.ts` | 132 | teste: nextJumpPillVisible; scrollKeyDirection (15 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/fontMetadata.test.ts` | 111 | teste: font metadata (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/formatTokens.test.ts` | 55 | teste: formatTokens; formatTokenEstimate (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/formatZonedDateTime.test.ts` | 29 | teste: formatZonedDateTime (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/hostRouting.test.ts` | 520 | teste: HostRouter (27 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/loadBundledFonts.test.ts` | 22 | teste: loadBundledFont (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/log.test.ts` | 79 | teste: lib/log (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/mappers.test.ts` | 254 | teste: toAppFsEntry symlink directories; toWireMessageContent media sources (15 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/mergeWorkspaces.test.ts` | 242 | teste: mergeWorkspaces — bucket identity; mergeWorkspaces — empty implicit workspaces (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/modelDisplay.test.ts` | 72 | teste: modelDisplayName; subagentEffortSuffix (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/modelSwitchConfirm.test.ts` | 297 | teste: parseModelSwitchConfirmConfig; matchModelSwitchRule (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/nativeWorkspaceDrop.test.ts` | 295 | teste: canDropWorkspaceFolders; looksLikeFolderDrag (28 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/noticeFormat.test.ts` | 39 | teste: formatProviderErrorMessage (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/notifyUser.test.ts` | 43 | teste: isNotifyUserTool; parseNotifyUserArgs (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/oauthLoginCards.test.ts` | 33 | teste: resolveOAuthLoginCards (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/oauthRegionClient.test.ts` | 110 | teste: DaemonKimiWebApi.startOAuthLogin region; DaemonKimiWebApi.getOAuthRegion (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/openGroups.test.ts` | 38 | teste: visibleOpenGroups (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/parseAgentToolResult.test.ts` | 67 | teste: agentResultBody (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/parseCronToolResult.test.ts` | 71 | teste: parseCronCreateResult; parseCronListResult (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/parseTaskToolResult.test.ts` | 63 | teste: parseTaskListResult; parseTaskOutputResult (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/parseWaitForResult.test.ts` | 287 | teste: parseWaitForResult; parseWaitForResult adversarial preview (20 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/pathBasename.test.ts` | 26 | teste: basename (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/pathDirname.test.ts` | 29 | teste: pathDirname (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/pinnedSectionLayout.test.ts` | 237 | teste: pinnedSectionResizable; pinned section drag bounds (32 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/pinnedSessions.test.ts` | 83 | teste: pinned entry order helpers (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/placeholderHtml.test.ts` | 54 | teste: placeholderHtml; placeholderText (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/planUsage.test.ts` | 184 | teste: quotaUsageRows; monthlyBreakdown (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/pluginClient.test.ts` | 336 | teste: DaemonKimiWebApi plugins; DaemonKimiWebApi MCP OAuth (15 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/providerClient.test.ts` | 452 | teste: DaemonKimiWebApi.getProvider; DaemonKimiWebApi.addProvider (23 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/providerForm.test.ts` | 257 | teste: PROVIDER_TYPES; validateProviderForm (17 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/providerModelsFetch.test.ts` | 366 | teste: buildModelsUrlCandidates; buildModelsRequestHeaders (35 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/providerPresets.test.ts` | 198 | teste: PROVIDER_PRESETS; matchProviderPreset (21 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/rcDevices.test.ts` | 96 | teste: readDeviceIdFromLocation; stripRcDevicePrefix (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/rcDevicesApi.test.ts` | 75 | teste: fetchRcDevices; rc device mutations (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/reconnect/server-restart.test.ts` | 78 | teste: an open client reconnects by itself when the server is killed and rest (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/replay/first-turn.test.ts` | 84 | teste: [L0:app-core.replay-recording] replays the captured server frames offl (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/resolveRelativePath.test.ts` | 45 | teste: resolveRelativePath (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/riveInputs.test.ts` | 68 | teste: findInput; fireTrigger (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/rivePlayback.test.ts` | 136 | teste: bindRivePlayback (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/rowMemo.test.ts` | 78 | teste: createRowMemo (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/searchHighlight.test.ts` | 81 | teste: escapeHtml; escapeRegExp (17 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/session-tasks.test.ts` | 129 | teste: sessionTasksToAppTasks; subagentDisplayName (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/sessionDisplayStatus.test.ts` | 136 | teste: sessionDisplayStatus — attention pills; sessionDisplayStatus — running (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/sessionEmoji.test.ts` | 109 | teste: splitSessionEmoji; applySessionEmoji (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/sessionList.test.ts` | 343 | teste: toAppSession; DaemonKimiWebApi.listSessions (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/sessionRecency.test.ts` | 60 | teste: insertSessionByRecency (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/sessionSearchShortcut.test.ts` | 59 | teste: isSessionSearchKeyEvent (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/shellDanger.test.ts` | 46 | teste: detectShellDanger (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/shortcutKeySources.test.ts` | 49 | teste: shortcut key sources (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/shortcutKeys.test.ts` | 108 | teste: isApplePlatform; bindingKeyNames (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/slashCommands.test.ts` | 436 | teste: analyzeLeadingSlashCommand; filterCommands (60 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/sliceEquality.test.ts` | 93 | teste: shallowEqualRecord / shallowEqualArray; reduceAppEvent slice-content stability (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/sourceMappedText.test.ts` | 45 | teste: replaceWithSourceMap (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/stepTiming.test.ts` | 36 | teste: request debug figures; formatStepMs (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/submenuPlacement.test.ts` | 50 | teste: resolveSubmenuPlacement (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/swarm-card-rows.test.ts` | 203 | teste: swarmMemberActivity; buildSwarmCardRows (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/swarm-groups.test.ts` | 155 | teste: buildSwarmGroups; countSwarmMembers (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/task-agent-identity.test.ts` | 55 | teste: task state mapping (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/taskNotification.test.ts` | 265 | teste: notificationStatus / notificationVariant; parseStockNotificationBody (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/taskOutput.test.ts` | 34 | teste: applyTaskOutputChunk (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/text-scanning.test.ts` | 33 | teste: linear metadata and tool text scanning (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/toolLabel.test.ts` | 97 | teste: toolLabel; toolLabel computer use tools (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/toolSummary.test.ts` | 152 | teste: toolSummary web fetch; toolSummary cron tools (15 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/transcriptScroll/anchor.test.ts` | 91 | teste: createDomAnchors.pick; createDomAnchors.resolve (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/transcriptScroll/heights.test.ts` | 59 | teste: HistoryHeights (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/transcriptScroll/intent.test.ts` | 103 | teste: readScrollIntent; isScrollbarPointer (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/transcriptScroll/layoutModel.test.ts` | 183 | teste: LayoutModel measurements; LayoutModel cache (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/transcriptScroll/layoutSim.ts` | 531 | define interface SimBlock, interface SimRow, interface SimOptions, DOCK_GAP (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/transcriptScroll/scrollController.test.ts` | 1001 | teste: follow mode; anchored mode (65 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/transcriptSearch.test.ts` | 247 | teste: isFindKeyEvent; findOccurrences (27 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/transcriptSelectAll.test.ts` | 90 | teste: isSelectAllKeyEvent; isEditableTarget (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/transcriptStability.test.ts` | 187 | teste: createStabilityProbe (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/upgrade.test.ts` | 112 | teste: resolveUpgradeRegion (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/upload-file.test.ts` | 201 | teste: uploadFile transport; bounded media previews (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/useFontPrefs.test.ts` | 197 | teste: modes; sanitizeFontPrefs (21 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/useLocalFonts.test.ts` | 111 | teste: useLocalFonts; ensureLocalFontsIfPermitted (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/userInfoClient.test.ts` | 84 | teste: DaemonKimiWebApi.getUserInfo (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/workspaceFolders.test.ts` | 39 | teste: workspaceFolders; session info panel preference (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/workspacePicker.test.ts` | 37 | teste: filterWorkspaces (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-core/test/ws-lifecycle.test.ts` | 590 | teste: DaemonEventSocket reconnect + staleness; DaemonEventSocket subscribe retry (22 casos) | `apps/p2` | fora de escopo: superfície de app |
