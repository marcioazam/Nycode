# Inventário: app-client-02

Raiz `packages/app-client` (app), 135 arquivos, 48468 linhas.

| Arquivo | Linhas | Papel | Dono no nycode | Status |
|---|---:|---|---|---|
| `packages/app-client/src/stores/sessions.ts` | 93 | define useSessionsStore, sessionsStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/tasks.ts` | 137 | define interface TasksHooks, setTasksHooks, useTasksStore, tasksStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/warnings.ts` | 226 | define warningKey, warningDetail, operationFailureNotice, useWarningsStore (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/workspaces.ts` | 1060 | define SESSIONS_INITIAL_PAGE_SIZE, interface WorkspaceTrustError, tipo WorkspaceTrustResult, workspaceErrorMessage (+6) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/testing/index.ts` | 1 | barrel: reexporta workspaceRig | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/testing/workspaceRig.ts` | 205 | define interface WorkspaceRigDeps, createWorkspaceRig, tipo WorkspaceRig | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/actionToastDismiss.test.ts` | 85 | teste: action toast dismissal (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/active-session-unread-hidden.test.ts` | 189 | teste: active session unread on turn end (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/agentFrames.ts` | 7 | define agentState | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/agentStateFrames.test.ts` | 478 | teste: agent state frames (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/app-dialogs.test.ts` | 181 | teste: cancels a pending workspace submission and preserves its text in the o (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/app-viewport-vars.test.ts` | 36 | teste: createAppViewportVarsWriter (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/apply-event-slices.test.ts` | 278 | teste: useKimiWebClient (applyEvent slice isolation) (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/approvals-identity.test.ts` | 101 | teste: approvals store list identity (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/attachment-upload-hidden-drop.test.ts` | 115 | teste: window drop while the composer is hidden (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/attachment-upload-pill-seam.test.ts` | 403 | teste: insertFileAttachment seam; chip-era draft adoption (17 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/attachment-upload.test.ts` | 313 | teste: useAttachmentUpload (the pill-intake router); attachment_added tracking (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/attachments-to-content.test.ts` | 100 | teste: prompt attachment mapping (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/auth-store.test.ts` | 519 | teste: kimi.auth — checkAuth snapshot; kimi.auth — membership derivation (28 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/browser-reference-submission.test.ts` | 223 | teste: browser reference model content (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/browser-screenshot-recovery.test.ts` | 176 | teste: durable browser screenshot recovery (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/chat-gate-facade.test.ts` | 1210 | teste: ensureChatReady — the §2.3 decision flow; remote chat isolation (55 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/chatGate.test.ts` | 204 | teste: resolveChatModel; modelsStore.resolveSendModel — the shared send-facing resolv (30 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/composer-draft-attachments.test.ts` | 213 | teste: useComposerDraft attachment sidecar (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/composer-draft.test.ts` | 276 | teste: useComposerDraft (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/composer-keymap.test.ts` | 53 | teste: default composer keymap; setComposerKeymapResolver (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/composer-message-snapshot.test.ts` | 76 | teste: composer message snapshot metadata (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/composerAttachmentStore.test.ts` | 215 | teste: ComposerAttachmentStore; draft restoration (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/composerAttachments.test.ts` | 687 | teste: attachmentKind; insertsAttachmentReference (59 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/composerDraftLifecycle.test.ts` | 151 | teste: resetComposerAfterDispatch; persistComposerDraftSnapshot (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/composerSubmit.test.ts` | 575 | teste: decideComposerSubmit — the gate; decideComposerSubmit — plain submit (43 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/connection-store.test.ts` | 236 | teste: eventConn accessor; session event count (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/conversation-events.test.ts` | 886 | teste: conversation events in the client; model turn error notices (24 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/daemonErrors.ts` | 18 | define networkError, promptIdConflict | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/dock-height-ref.test.ts` | 12 | teste: dockHeightPx (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/dock-metrics.test.ts` | 20 | teste: createDockMetricsPublisher (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/dock-pills.test.ts` | 134 | teste: dockTasksPillPriority; planDockPillCollapse (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/draft-promotion.test.ts` | 47 | teste: draftPromotion record (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/draft-restore.test.ts` | 92 | teste: restoreSendDraftAtOrigin (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/exportToastFacade.test.ts` | 127 | teste: exportSessionWithToast (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/favicon.test.ts` | 181 | teste: Favicon (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/files-store.test.ts` | 714 | teste: filesStore loadGitStatus; filesStore loadFileDiff (47 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/foldSwitches.test.ts` | 92 | teste: useTurnFolding; useActivityRunFolding (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/goal-store.test.ts` | 306 | teste: goalStore applyGoalFrame; goalStore applyGoalDiff (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/hosts-store.test.ts` | 319 | teste: hosts store; feedback support (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/icon-button.test.ts` | 18 | teste: icon button toggle state (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/icons.test.ts` | 121 | teste: ICONS registry; getIcon (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/imeComposition.test.ts` | 95 | teste: installImeCompositionLatch / isImeKeyEvent (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/input-history.test.ts` | 467 | teste: useInputHistory — push; useInputHistory — recall (32 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/mediaPreview.test.ts` | 243 | teste: previewPadding; dimsFromMedia (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/mediaPreviewOpening.test.ts` | 179 | teste: does not rebuild the opening picture during the zoom or when it is alr (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/mention-menu.test.ts` | 206 | teste: useMentionMenu — close; useMentionMenu — the default highlight is the top row of the (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/mode-store.test.ts` | 279 | teste: mode store persistence; mode store setPlanMode (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/modelQuickSwitch.test.ts` | 42 | teste: groupUnstarredModelsByProvider (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/modelSwitchConfirm.test.ts` | 266 | teste: refresh; requestConfirm / settle (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/modelSwitchConfirmGate.test.ts` | 663 | teste: model switch confirm gate; effort switch confirm gate (26 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/modelThinking.test.ts` | 1174 | teste: modelThinking; modelThinkingAvailability (85 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/notification-logic.test.ts` | 265 | teste: useNotification preferences; notification copy (24 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/oauthAutoOpen.test.ts` | 226 | teste: createWebOAuthAutoOpen; createDesktopOAuthAutoOpen (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/observationScope.test.ts` | 191 | teste: observation scopes (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/open-file-attachment.test.ts` | 104 | teste: openFileAttachment (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/overlay-scrollbar.test.ts` | 114 | teste: overlayScrollbarThumb; useOverlayScrollbar (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/panel-persistence.test.ts` | 118 | teste: bounded panel snapshots (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/panel-registry.test.ts` | 129 | teste: panel registry (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/panel-slide.test.ts` | 85 | teste: reports moving geometry throughout the slide and once after it finishe (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/panel-tab-drag.test.ts` | 355 | teste: panel tab drag preview; dragging a tab onto another panel (17 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/panel-tabs-agent.test.ts` | 514 | teste: usePanelTabs agent conversation state; usePanelTabs agentPanelMemberOf prompt resolution (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/panel-tabs.test.ts` | 2068 | teste: usePanelTabs open policies; usePanelTabs close / hide (109 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/pasteImageAutoMention.test.ts` | 73 | teste: usePasteImageAutoMention (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/perf-tracking.test.ts` | 212 | teste: perfTracking; session busy windows (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/permissionMode.test.ts` | 66 | teste: permissionModeFromConfig; per-session map persistence (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/permissionsStore.test.ts` | 321 | teste: resolution chain; new-session default recency (sticky vs Settings default) (27 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/planMode.test.ts` | 45 | teste: planMode pending marks (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/pointer-drag-session.test.ts` | 100 | teste: pointer drag session (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/prompt-store.test.ts` | 325 | teste: queue actions; compact flush hold (24 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/quote-selection-boundary.test.ts` | 173 | teste: paragraph selection boundaries; triple click before an unselectable header (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/quote-selection.test.ts` | 635 | teste: quoteSelection; rewriteQuoteLinks (submit wire equivalence) (61 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/runningSendMode.test.ts` | 114 | teste: useRunningSendMode (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/send-failure.test.ts` | 244 | teste: session occupancy notices; submitWithNetworkRetry (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/session-actions.test.ts` | 386 | teste: sessionActions undo; sessionActions compact (24 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/session-deleted-teardown.test.ts` | 198 | teste: useKimiWebClient — remote sessionDeleted teardown (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/session-info.test.ts` | 311 | teste: sessionInfoStore (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/session-list-store.test.ts` | 526 | teste: sessionListStore pagination state; sessionListStore tombstones (27 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/session-observation-integration.test.ts` | 1335 | teste: shows the model catalog of the selected host without reloading local s (34 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/session-references.test.ts` | 170 | teste: sessionMentionCandidates; session mentions lab switch (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/session-runtime.test.ts` | 81 | teste: runtimeFor / peekRuntime; dispose (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/session-views.test.ts` | 821 | teste: isMainTurnActive; sessionsForView (40 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/session-work-reconnect.test.ts` | 1330 | teste: useKimiWebClient session work reconnect baseline (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/sessionDeleteFacade.test.ts` | 280 | teste: session deletion hook; deleteSessionWithToast (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/sessionExecutionReadiness.test.ts` | 127 | teste: waitForSessionExecution (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/sessionListDelete.test.ts` | 217 | teste: sessionList.deleteSession (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/sessionRating-store.test.ts` | 254 | teste: session rating evaluation; local session rating interaction (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/sessionRowRefresh.test.ts` | 246 | teste: sessionRowRefresh on activity moments (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/sessionSelectionPrefetch.test.ts` | 172 | teste: session selection transcript prefetch (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/sessionSelectionSource.test.ts` | 207 | teste: session selection source (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/sessions-store.test.ts` | 169 | teste: sessionsStore (mutation funnel); sessionsStore (pins) (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/side-chat.test.ts` | 1257 | teste: useSideChat — sendSideChatPromptOn; useSideChat — transcript rendering (55 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/skillsLoading.test.ts` | 214 | teste: models store — skills loading (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/slash-menu.test.ts` | 266 | teste: useSlashMenu — update; useSlashMenu — dismiss (Esc) (23 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/startSessionAndActivateSkill.test.ts` | 546 | teste: startSessionAndActivateSkill (17 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/swarmMode.test.ts` | 45 | teste: swarmMode pending marks (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/task-clock.test.ts` | 150 | teste: useTaskClock; useTaskClock explicit disposal without a Vue scope (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/tasks-store.test.ts` | 73 | teste: tasksStore task table; tasksStore forgetSessionTasks / resetTasks (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/toast.test.ts` | 26 | teste: toast channel (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/towerMode.test.ts` | 45 | teste: towerMode pending marks (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/turnFileHistory.test.ts` | 259 | teste: turnFileChangesFetcher; turnFileContentFetcher (15 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useBrowserTabTitle.test.ts` | 112 | teste: parseBrowserTabTitleSegments & formatBrowserTabTitleMode; useBrowserTabTitle (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useCanaryChannel.test.ts` | 55 | teste: createCanaryTracker (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useDocumentTitle.test.ts` | 146 | teste: workspaceRootBasename; formatDocumentTitle (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useEscInterrupt.test.ts` | 90 | teste: Esc interrupt confirmation (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useFilePreview.test.ts` | 305 | teste: useFilePreview not-found errors; useFilePreview streamed media (17 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useFontMetadata.test.ts` | 78 | teste: font metadata queue (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useMcpAuthorization.test.ts` | 669 | teste: useMcpAuthorization (26 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useMentionMenu.test.ts` | 1385 | teste: useMentionMenu — update; useMentionMenu — select (86 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useOAuthLoginFlow.test.ts` | 736 | teste: useOAuthLoginFlow; autoOpen driver (42 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/usePageTitle.test.ts` | 170 | teste: usePageTitle (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/usePanelScroll.test.ts` | 265 | teste: usePanelScroll (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/usePanelSlide.test.ts` | 44 | teste: slides when the panel is toggled within the same session (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/usePlugins.test.ts` | 2040 | teste: usePlugins; pluginRowShowsInstall (89 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useResizable.test.ts` | 423 | teste: useResizable (24 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useTerminalFonts.test.ts` | 60 | teste: useTerminalFonts (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/useUpdateStatus.test.ts` | 295 | teste: createUpdateTracker; manual check (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/warnings-store.test.ts` | 211 | teste: warningsStore refreshSessionWarnings; warningsStore list operations (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspace-boot-observation.test.ts` | 193 | teste: restarts same-session and same-workspace observations after boot (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspace-boot.test.ts` | 579 | teste: workspace boot foreground and follow-up reads; workspace boot cancellation (17 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspace-state.test.ts` | 5950 | teste: useWorkspaceState — abortCurrentPrompt; useWorkspaceState — exportSession (223 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspace-trust.test.ts` | 181 | teste: useWorkspaceTrust (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspaceStateArchiveBackfill.test.ts` | 800 | teste: archiveSession — backfill and cursor re-anchoring; applyRemoteSessionArchived — event.session.archived reconcil (27 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspaceStateCancelTask.test.ts` | 73 | teste: cancelTask (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspaceStateDetachTask.test.ts` | 99 | teste: detachTask; task list replacement (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspaceStateFlatPaging.test.ts` | 289 | teste: flat list — remote-archive tombstones; loadMoreFlatSessions — paging loop (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspaceStateGitStatus.test.ts` | 120 | teste: loadGitStatus — pullRequest mirror into the sessions pool (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/workspaces-store.test.ts` | 1191 | teste: workspacesView ordering; ordering actions (69 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/test/wrap-reorder.test.ts` | 182 | teste: wrap reorder layout; wrap reorder drag (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/vitest.config.ts` | 16 | config de build/teste (vitest.config.ts) | `apps/p2` | fora de escopo: superfície de app |
