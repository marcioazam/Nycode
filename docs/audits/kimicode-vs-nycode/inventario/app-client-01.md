# Inventário: app-client-01

Raiz `packages/app-client` (app), 135 arquivos, 28926 linhas.

| Arquivo | Linhas | Papel | Dono no nycode | Status |
|---|---:|---|---|---|
| `packages/app-client/src/client/adminBatchToast.ts` | 30 | define tipo SessionAdminBatchDirection, interface AdminBatchToastPlan, planAdminBatchToast, undoBatchDirectionOf | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/attachmentsToContent.ts` | 57 | define promptAttachmentToTurnAttachment, attachmentsToContent | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/boot.ts` | 327 | define interface WorkspaceBootDeps, createWorkspaceBoot, tipo UseWorkspaceBoot | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/deps.ts` | 143 | define tipo SessionCreatedSource, interface KimiClientDeps, setKimiClientDeps, resetKimiClientDeps (+16) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/draftPromotion.ts` | 25 | define interface DraftPromotion, markDraftPromotion, consumeDraftPromotionOnSessionChange, getDraftPromotion (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/index.ts` | 24 | barrel: reexporta types, attachmentsToContent, sideChatDrafts, useTaskClock (+11) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/observationScope.ts` | 65 | define createObservationScope, sessionReadScope, workspaceReadScope, sessionObservationOptions (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/promptId.ts` | 14 | define newPromptId, isLocalPromptId | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/promptPrediction.ts` | 191 | define interface PromptPredictionSuggestion, createPromptPrediction | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/sendFailure.ts` | 48 | define interface SendFailureNotifierDeps, classe PromptFailedError, createSendFailureNotifier | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/sessionActions.ts` | 244 | define tipo CompactRequestResult, interface SessionActionsDeps, createSessionActions, tipo UseSessionActions | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/sessionOccupancy.ts` | 104 | define confirmSessionOccupied, retryWhileOccupied, notifySessionOccupied, notifySessionStale | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/sessionRoute.ts` | 100 | define routeLocation, interface SessionRouteDeps, createSessionRoute | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/sessionSelection.ts` | 163 | define interface SessionSelectionDeps, createSessionSelection, tipo UseSessionSelection | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/sideChatDrafts.ts` | 3 | define sideChatDrafts | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/submitRetry.ts` | 15 | define submitWithNetworkRetry | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/toast.ts` | 71 | define interface ToastEvent, nextToastKey, createKimiToast, onToast (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/turnFileHistory.ts` | 174 | define clearTurnFileHistorySession, turnFileChangesFetcher, turnFileContentFetcher | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/types.ts` | 102 | define tipo PromptAttachment, tipo PromptSkillActivation, interface SideChatTurnError, interface PromptEnvelope (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/useKimiWebClient.ts` | 3740 | define connectEventsIfNeeded, tipo EnsureChatReadyResult, useKimiWebClient | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/useModelProviderState.ts` | 610 | define interface PersistSessionProfilePatch, interface UseModelProviderStateDeps, useModelProviderState, tipo UseModelProviderState | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/usePromptPipeline.ts` | 928 | define interface PromptPipelineDeps, usePromptPipeline, tipo UsePromptPipeline | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/useSessionAdmin.ts` | 372 | define tipo SessionAdminStatusFilter, interface SessionAdminFilters, interface SessionAdminState, dayStartMs (+8) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/useSideChat.ts` | 678 | define interface SideChatTarget, interface SideChatOpenResult, interface UseSideChatDeps, useSideChat (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/useTaskClock.ts` | 42 | define interface UseTaskClock, useTaskClock | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/client/useTaskOutputStream.ts` | 84 | define tipo TaskOutputState, interface UseTaskOutputStream, useTaskOutputStream | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/chatMcpAuthorization.ts` | 53 | define chatMcpOpenBlocked, hasChatMcpDesktopOpener, openChatMcpAuthorization, createChatMcpAutoOpen | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/index.ts` | 43 | barrel: reexporta useIsMobile, chatMcpAuthorization, useViewportWidth, useResizable (+38) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useActivityRunFolding.ts` | 36 | define useActivityRunFolding | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useAppDialogs.ts` | 294 | define tipo PendingWorkspaceSubmit, tipo AppDialogsDeps, tipo SettingsHighlightKey, openAgentSettings (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useAttachmentUpload.ts` | 351 | define interface AttachmentUploadDeps, useAttachmentUpload | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useBrowserTabTitle.ts` | 67 | define useBrowserTabTitle | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useCanaryChannel.ts` | 70 | define interface CanaryInfo, tipo CanaryStableImportResult, interface CanaryTracker, createCanaryTracker (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useComposerAutoFocus.ts` | 52 | define interface ComposerFocusHandle, interface ComposerAutoFocusDeps, useComposerAutoFocus | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useComposerDraft.ts` | 146 | define interface ComposerDraftDeps, useComposerDraft | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useConfirmDialog.ts` | 103 | define tipo ConfirmVariant, tipo ConfirmOptions, tipo ConfirmCheckbox, tipo ConfirmCheckboxResult (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useConversations.ts` | 280 | define interface ConversationEntry, interface ConversationPoolListener, interface ConversationPool, createConversationPool | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useDocumentTitle.ts` | 59 | define interface DocumentTitleOptions, workspaceRootBasename, formatDocumentTitle, useDocumentTitle | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useEscInterrupt.ts` | 36 | define useEscInterrupt | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useFilePreview.ts` | 446 | define interface FilePreviewClient, interface UseFilePreviewOptions, useFilePreview | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useFontMetadata.ts` | 87 | define interface FontMetadataEntry, useFontMetadata | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useInputHistory.ts` | 196 | define interface InputHistoryDeps, forgetInputHistory, useInputHistory | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useIsMobile.ts` | 30 | define MOBILE_MAX_WIDTH, useIsMobile | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useMcpAuthorization.ts` | 493 | define interface McpAuthorizationTarget, tipo McpAuthorizationPhase, interface McpAuthorizationViewState, useMcpAuthorization (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useMentionMenu.ts` | 688 | define interface AttachmentMentionCandidate, interface BrowserMentionCandidate, tipo MentionItem, tipo MentionEntry (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useNotification.ts` | 83 | define shouldNotifyCompletion, interface NotifyBaseCtx, interface NotifyCompletionCtx, interface NotifyQuestionCtx (+5) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useOAuthLoginFlow.ts` | 287 | define tipo OAuthLoginStep, interface OAuthFlowData, tipo OAuthLoginStartResult, interface OAuthLoginStartError (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useOverlayScrollbar.ts` | 170 | define interface OverlayScrollbarThumb, overlayScrollbarThumb, interface UseOverlayScrollbar, dragOverlayScrollbarThumb (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/usePageTitle.ts` | 178 | define interface UsePageTitleOptions, interface FaviconKeyframe, FAVICON_KEYFRAMES, inDesktopShell (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/usePanelScroll.ts` | 186 | define interface PanelScrollOptions, interface PanelScroll, usePanelScroll | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/usePanelSlide.ts` | 87 | define usePanelSlide | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/usePanelTabDrag.ts` | 248 | define usePanelTabDrag | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/usePanelTabs.ts` | 1483 | define interface PanelTabPresentation, interface PanelTab, interface PanelTabsConversations, interface PanelTabsClient (+6) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/usePasteImageAutoMention.ts` | 38 | define usePasteImageAutoMention | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/usePlugins.ts` | 889 | define tipo PluginRowAction, CUSTOM_INSTALL_ROW_ID, interface PluginViewModel, interface PluginInstalledGroups (+7) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/usePointerDragSession.ts` | 147 | define interface PointerDragPoint, interface PointerDragStart, interface PointerDragSessionOptions, usePointerDragSession (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useResizable.ts` | 196 | define interface UseResizableOptions, interface UseResizable, useResizable | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useRunningSendMode.ts` | 73 | define tipo RunningSendMode, useRunningSendMode | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useSelectionQuoteBubble.ts` | 128 | define interface UseSelectionQuoteBubbleOptions, interface SelectionQuoteBubble, useSelectionQuoteBubble | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useSidebarLayout.ts` | 65 | define interface UseSidebarLayoutOptions, useSidebarLayout | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useSlashMenu.ts` | 120 | define interface SlashMenuDeps, slashMenuQuery, useSlashMenu | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useTerminalFonts.ts` | 56 | define interface TerminalFontOptions, useTerminalFonts | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useTranscriptScroll.ts` | 338 | define TRANSCRIPT_DOCK_FADE_PX, TRANSCRIPT_FOLLOW_THRESHOLD_PX, interface TranscriptScrollOptions, interface TranscriptScroll (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useTurnFolding.ts` | 36 | define useTurnFolding | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useUpdateStatus.ts` | 147 | define tipo UpdateState, interface UpdateStatus, tipo UpdateCheckResult, interface UpdateTracker (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useViewportWidth.ts` | 43 | define panelMaxWidth, clampPanelWidth, useViewportWidth | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useWorkspaceFolderPicker.ts` | 47 | define interface WorkspaceFolderPickerRequest, useWorkspaceFolderPicker | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useWorkspaceTrust.ts` | 111 | define useWorkspaceTrust | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/composables/useWrapReorderDrag.ts` | 140 | define useWrapReorderDrag | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/contracts.ts` | 153 | define LatestNotifyToolCallIdKey, NotifyUserEnabledKey, interface ProductTracker, noopProductTracker (+30) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/icons/icons.ts` | 1002 | define tipo IconName, tipo IconSize, SIZE_PX, interface IconEntry (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/index.ts` | 2 | barrel: reexporta composables, contracts | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/appViewportVars.ts` | 29 | define interface AppViewportVars, interface AppViewportVarsTarget, createAppViewportVarsWriter | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/browserReferenceSubmission.ts` | 124 | define browserReferenceText, buildPromptMetadata, composerDisplayText, buildPromptContent | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/browserScreenshotRecovery.ts` | 92 | define interface BrowserScreenshotAsset, browserScreenshotFile, interface BrowserScreenshotSources, classe BrowserScreenshotRecovery | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/chatGate.ts` | 70 | define tipo ChatGateVerdict, interface ChatGateInput, resolveChatModel, computeGateVerdict (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/commandPrompt.ts` | 25 | define commandPromptContent, commandArgumentText | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/composerAttachmentStore.ts` | 279 | define classe ComposerAttachmentStore, composerAttachmentStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/composerAttachments.ts` | 323 | define interface FileAttachmentPlan, tipo AttachmentInputSource, insertsAttachmentReference, attachmentKind (+14) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/composerDraftLifecycle.ts` | 76 | define interface ComposerDispatchResetEffects, interface ComposerDispatchResetPolicy, resetComposerAfterDispatch, persistComposerDraftSnapshot | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/composerMessageSnapshot.ts` | 88 | define composerSnapshotFromMetadata, mergePromptSnapshots, prepareMergedPromptSnapshots, rebindComposerSnapshotMedia | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/composerSubmit.ts` | 217 | define interface SubmitKindInput, interface SubmitDecisionInput, tipo SubmitDecision, tipo SubmitKind (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/dockMetrics.ts` | 28 | define dockHeightPx, publishDockHeightPx, interface DockMetricsSink, interface DockMetricsSource (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/dockPills.ts` | 69 | define tipo DockPillKey, interface DockPillMeasure, interface DockPillCollapsePlan, DOCK_PILL_EXPAND_MARGIN_PX (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/draftRestore.ts` | 55 | define interface RecoveredSendDraft, interface DraftRestoreComposer, interface DraftRestoreDeps, tipo DraftRestoreOutcome (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/imeComposition.ts` | 39 | define installImeCompositionLatch, isImeKeyEvent | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/index.ts` | 25 | barrel: reexporta composerAttachments, panelTabDrag, wrapReorder, composerAttachmentStore (+20) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/mediaPreview.ts` | 359 | define interface ImagePreviewLabels, interface ImagePreviewOptions, interface ImagePreviewHandle, dimsFromMedia (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/modeNotifications.ts` | 10 | define notifySwarmModeEnabled | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/modelQuickSwitch.ts` | 27 | define interface ModelProviderGroup, groupUnstarredModelsByProvider | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/oauthAuthWake.ts` | 43 | define interface OAuthAuthWakeDriver, createDesktopAuthWake, createWebAuthWake | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/oauthAutoOpen.ts` | 107 | define interface OAuthAutoOpenDriver, interface AutoOpenTab, isHttpUrl, createWebOAuthAutoOpen (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/openFileAttachment.ts` | 55 | define tipo OpenFileAttachmentResult, openFileAttachment | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/panelTabDrag.ts` | 57 | define interface PanelTabSlot, panelTabDropIndex, panelTabInsertLeft, reorderedPanelTabs (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/perfTracking.ts` | 106 | define interface SessionOpenBaseline, openSessionBusyWindow, closeSessionBusyWindow, startSessionOpenTiming | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/quoteSelection.ts` | 325 | define tipo SelectionActionKind, interface SelectionActionPayload, TRANSCRIPT_QUOTE_CONTAINER, PANEL_QUOTE_CONTAINER (+19) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/sessionConflictErrors.ts` | 19 | define sessionOccupiedMessage, sessionConflictErrorMessage | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/sessionExecutionReadiness.ts` | 56 | define interface SessionExecutionState, interface SessionExecutionReadinessSources, isSessionExecutionReady, isSessionExecutionSettled (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/sessionReferences.ts` | 80 | define interface SessionMentionCandidate, interface SessionMentionCandidatesInput, sessionMentionCandidates, interface SessionReference (+3) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/trace.ts` | 849 | define tipo TraceSource, interface TraceEntry, interface ExportTraceMetadata, isTraceEnabled (+28) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/videoThumbnail.ts` | 73 | define createVideoThumbnail | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/workspaceHooks.ts` | 27 | define configureWorkspaceHooks | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/workspaceModeActions.ts` | 21 | define workspaceModeActions | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/lib/wrapReorder.ts` | 104 | define interface WrapSlot, interface WrapFrame, wrapLayout, wrapDropIndex (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/panel/draftContextKey.ts` | 1 | define DRAFT_CONTEXT_KEY_PREFIX | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/panel/index.ts` | 5 | barrel: reexporta panelApi, panelRegistry, draftContextKey, panelCloseTargets (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/panel/panelApi.ts` | 30 | define interface PanelApi, panelApiKey | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/panel/panelCloseTargets.ts` | 10 | define tipo PanelCloseAction, panelCloseTargets | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/panel/panelPersistence.ts` | 228 | define interface StoredPanelTab, interface StoredPanelSnapshot, tipo PanelStorage, onPanelContextDestroyed (+10) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/panel/panelRegistry.ts` | 196 | define tipo PanelTabType, tipo PanelTabPolicy, interface PanelTabDef, tipo PanelLauncherType (+11) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/panel/sideChatCloseGuard.ts` | 43 | define interface ClosingPanelTabCandidate, createSideChatCloseGuard | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/agentStates.ts` | 86 | define useAgentStatesStore, agentStatesStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/approvals.ts` | 185 | define interface ApprovalsHooks, setApprovalsHooks, useApprovalsStore, approvalsStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/auth.ts` | 182 | define tipo AuthCheckResult, interface AuthHooks, setAuthHooks, useAuthStore (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/clientConfigLoader.ts` | 62 | define createClientConfigLoader | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/config.ts` | 189 | define interface ConfigHooks, setConfigHooks, useConfigStore, configStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/connection.ts` | 147 | define getEventConn, setEventConn, interface SessionWorkBaselineRun, useConnectionStore (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/effortSwitch.ts` | 70 | define interface EffortSwitchConfirmRequest, useEffortSwitchStore, effortSwitchStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/files.ts` | 564 | define interface FilesHooks, setFilesHooks, interface FileTreeWorkspaceScope, interface FileTreeSessionState (+2) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/goal.ts` | 243 | define goalErrorMessage, interface GoalHooks, setGoalHooks, useGoalStore (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/hosts.ts` | 313 | define tipo HostProviderCopy, tipo HostAccount, interface HostSnapshotDiff, interface HostsHooks (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/index.ts` | 32 | barrel: reexporta pinia, sessions, notifications, models (+22) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/mode.ts` | 298 | define interface ModeHooks, setModeHooks, useModeStore, modeStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/modelSwitchConfirm.ts` | 117 | define interface ModelSwitchConfirmRequest, tipo ModelSwitchCompactionOutcome, useModelSwitchConfirmStore, modelSwitchConfirmStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/models.ts` | 301 | define useModelsStore, modelsStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/notifications.ts` | 142 | define useNotificationsStore, notificationsStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/permissions.ts` | 353 | define interface PermissionsHooks, setPermissionsHooks, usePermissionsStore, permissionsStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/pinia.ts` | 3 | define clientPinia | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/pinnedOrder.ts` | 89 | define usePinnedOrderStore, pinnedOrderStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/prompt.ts` | 390 | define chainSteer, isCurrentSteerChain, usePromptStore, promptStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/sessionInfo.ts` | 331 | define tipo SessionFolderGitState, interface SessionFolderInfoRow, tipo SessionContextInfoState, useSessionInfoStore (+1) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/sessionList.ts` | 1243 | define SESSIONS_EXPAND_BATCH, FLAT_SESSIONS_PAGE_SIZE, interface SessionListHooks, setSessionListHooks (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/sessionRating.ts` | 279 | define SESSION_RATING_EVALUATION_DELAY_MS, SESSION_RATING_EVALUATION_TIMEOUT_MS, SESSION_RATING_UNDO_WINDOW_MS, SESSION_RATING_THANKS_VISIBLE_MS (+4) | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/sessionRuntime.ts` | 78 | define interface SessionRuntime, useSessionRuntimeStore, sessionRuntimeStore | `apps/p2` | fora de escopo: superfície de app |
| `packages/app-client/src/stores/sessionViews.ts` | 522 | define formatTime, useSessionViewsStore, sessionViewsStore | `apps/p2` | fora de escopo: superfície de app |
