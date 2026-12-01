# Inventário: app-desktop-03

Raiz `apps/desktop` (app), 189 arquivos, 42095 linhas.

| Arquivo | Linhas | Papel | Dono no nycode | Status |
|---|---:|---|---|---|
| `apps/desktop/src/renderer/lib/browserTextHighlight.ts` | 326 | define interface BrowserTextRange, interface BrowserTextSegment, graphemeBrowserTextBoundary, foldBrowserText (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserUiCommandQueue.ts` | 19 | define createBrowserUiCommandQueue, createBrowserUiRequestTracker | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserViewportResize.ts` | 15 | define resizedBrowserViewport, browserViewportResizeRequest | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/composerKeymap.ts` | 26 | define desktopComposerKeymapResolver | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/desktopFailureToasts.ts` | 32 | define desktopFailureNotice, observeDesktopFailureToasts | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/dockIconChoice.ts` | 40 | define tipo DockIconChoice, canSetDockIconChoice, loadDockIconChoice, useDockIconChoice | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/embeddedServerAuth.ts` | 8 | define clearEmbeddedServerCredential | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/feedbackDiagnostics.ts` | 20 | define canCollectFeedbackDiagnostics, collectFeedbackDiagnostics | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/feedbackReceipt.ts` | 114 | define tipo FeedbackAttachment, showFeedbackError, showFeedbackReceipt | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/forcedUpgrade.ts` | 224 | define tipo ForcedUpgradePhase, tipo ForcedUpgradeErrorStage, isForcedUpgradeRequired, desktopMinimumVersion (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/keymap.ts` | 462 | define tipo ShortcutScope, interface ShortcutAction, SHORTCUT_ACTIONS, shortcutActionById (+24) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/localHtmlFiles.ts` | 154 | define interface LocalPagesCapability, createLocalPagesCapability, tipo LocalHtmlOpenResult, interface LocalHtmlOpener (+9) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/loginSource.ts` | 15 | define withDesktopLoginSource | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/menuAccess.ts` | 31 | define focusLeavesMenu, classe StandaloneAltTracker | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/nativeBrowser.ts` | 148 | define interface NativeBrowserBridge, interface NativeBrowserAutomationBridge, getNativeBrowserBridge, canUseNativeBrowser (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/nativeOpenIn.test.ts` | 112 | teste: canOpenInNative; listNativeOpenInApps (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/nativeOpenIn.ts` | 131 | define openInAppIcon, interface OpenInAppOption, canOpenInNative, listNativeOpenInApps (+6) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/nativeWorkspacePicker.test.ts` | 131 | teste: canPickWorkspaceDirectory; pickWorkspaceDirectory (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/nativeWorkspacePicker.ts` | 53 | define canPickWorkspaceDirectory, tipo PickDirectoryResult, pickWorkspaceDirectory, pickNativeFile (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/panelLauncher.ts` | 49 | define panelLauncherShortcutKeys, interface PanelLauncherItem, panelLauncherItems | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/panelTabContextMenu.ts` | 82 | define interface PanelTabContextItem, panelTabContextItems, panelTabCloseAction, usePanelTabContextMenu | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/remoteControlQr.ts` | 14 | define createRemoteControlQrDataUrl | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/resizeSteps.ts` | 11 | define resizeHandleStep | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/runtimeEnvironment.ts` | 37 | define interface RuntimeEnvironmentBridge, runtimeEnvironmentBridge, createRuntimeEnvironmentVersionTrigger | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/session-intent.ts` | 14 | define setSessionIntent, consumeSessionIntent | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/settingsTabs.ts` | 48 | define tipo SettingsTab, interface SettingsTabDef, SETTINGS_TABS, visibleSettingsTabs | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/shortcutSettings.ts` | 4 | define OpenShortcutSettingsKey | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/startupMilestones.ts` | 38 | define tipo StartupMilestone, reportStartupMilestone, watchStartupMilestones | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/terminalCloseGuard.ts` | 44 | define interface ClosingTerminalTab, createTerminalCloseGuard | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/terminalTabDropTarget.ts` | 61 | define interface TerminalTabDropTarget, rightPanelDropTargets, bottomPanelDropTargets, pointInsideElement (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/track.ts` | 20 | define track, productTracker | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/main.ts` | 131 | módulo sem exports nomeados (main.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/pin/PinnedScreenshot.vue` | 124 | componente Vue PinnedScreenshot | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/pin/main.ts` | 10 | módulo sem exports nomeados (main.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/public/boot.js` | 89 | módulo sem exports nomeados (boot.js) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/ScreenshotLoupe.vue` | 217 | componente Vue ScreenshotLoupe | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/ScreenshotOverlay.vue` | 1133 | componente Vue ScreenshotOverlay | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/editor.ts` | 778 | define tipo AnnotationSnapshot, classe ScreenshotEditor | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/export.ts` | 18 | define exportScreenshot | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/geometry.ts` | 140 | define MIN_SELECTION_SIZE, normalizeRect, clampRect, containsPoint (+10) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/latest-frame.ts` | 35 | define classe LatestFrameScheduler | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/loupe-pixels.ts` | 26 | define interface LoupeTile, createLoupeTile, readLoupeTile | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/loupe.ts` | 53 | define LOUPE_PIXELS, LOUPE_ZOOM, LOUPE_SIZE, LOUPE_PANEL_SIZE (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/main.ts` | 12 | módulo sem exports nomeados (main.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/screenshot/types.ts` | 100 | define tipo ScreenshotTool, tipo ScreenshotOutputAction, interface Point, interface Rect (+8) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/types.ts` | 1 | barrel: reexporta @moonshot-ai/app-core/client/types | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/web-stubs/EmptyComponent.vue` | 3 | componente Vue EmptyComponent | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/web-stubs/remoteControlQr.ts` | 4 | define createRemoteControlQrDataUrl | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/action-ids.ts` | 70 | define APP_ACTION_IDS, tipo AppActionId, SHORTCUT_ACTION_IDS, tipo ShortcutActionId (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-annotation-details.ts` | 23 | define ANNOTATION_DETAIL_LABELS, BrowserAnnotationDetailLabelsSchema, tipo BrowserAnnotationDetails, parseBrowserAnnotationDetails (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-annotation.ts` | 88 | define BrowserAnnotationPickOptionsSchema, tipo BrowserAnnotationPickOptions, tipo BrowserAnnotationContextRequest, interface BrowserAnnotationPickResult (+10) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-automation-ui.ts` | 57 | define tipo BrowserUiTab, tipo BrowserUiState, tipo BrowserUiCommand, tipo BrowserUiRequest (+6) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-automation.ts` | 549 | define BROWSER_AUTOMATION_PROTOCOL, BROWSER_DRAG_PATH_MAX_POINTS, tipo BrowserTextScope, tipo BrowserElementsScope (+28) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-autoplay.ts` | 26 | define BrowserAutoplaySchema, BrowserSiteAutoplaySchema, tipo BrowserAutoplay, tipo BrowserSiteAutoplay (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-control.ts` | 116 | define BrowserControlPresentationSchema, BROWSER_CONTROL_ACTIVITIES, tipo BrowserControlActivityKind, BrowserControlDialogLabelsSchema (+18) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-data-records.ts` | 75 | define BROWSER_DOWNLOAD_URL_CHAIN_MAX, BrowserDownloadResumeSchema, BrowserDownloadRecordSchema, tipo BrowserDownloadResume (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-data.ts` | 105 | define BROWSER_RECORD_URL_MAX, BROWSER_RECORD_TITLE_MAX, BROWSER_RECORD_FAVICON_MAX, BROWSER_RECORD_FILENAME_MAX (+33) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-device.ts` | 271 | define BROWSER_DEVICE_DIMENSION_MIN, BROWSER_DEVICE_DIMENSION_MAX, BROWSER_DEVICE_SCALE_OPTIONS, tipo BrowserDeviceProfileId (+20) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-dialogs.ts` | 76 | define BROWSER_PAGE_DIALOG_KINDS, BROWSER_PAGE_DIALOG_MESSAGE_MAX, BROWSER_PAGE_DIALOG_FILES_MAX, BROWSER_PAGE_DIALOG_TEXT_MAX (+18) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-download-status.ts` | 28 | define downloadTimeLeftMs, tipo DownloadTimeUnit, downloadTimeLeftParts, formatDownloadBytes | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-overlay.ts` | 281 | define BROWSER_OVERLAY_GUTTER, BrowserOverlayMenuRequestSchema, BrowserOverlayDialogRequestSchema, tipo BrowserOverlayPlacement (+38) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-panel-state.ts` | 49 | define BrowserPanelSessionsSchema, browserValidators, asBrowserPanelSessions | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-receipt.ts` | 26 | define tipo BrowserReceiptImage, browserValidators | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-run.ts` | 34 | define BrowserSubagentRunSchema, BrowserControllerSchema, tipo BrowserSubagentRun, tipo BrowserController (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-schema.ts` | 5 | define BrowserIdSchema, BrowserNonnegativeNumberSchema, BrowserRequestIdSchema | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-search.ts` | 37 | define BROWSER_SEARCH_ENGINES, BrowserSearchEngineSchema, tipo BrowserSearchEngine, isBrowserSearchEngine (+4) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-sites.ts` | 92 | define BROWSER_SITE_PERMISSIONS, BrowserSitePermissionSchema, BrowserSiteSettingSchema, BrowserSiteRecordSchema (+25) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-sound.ts` | 24 | define BrowserSoundSchema, BrowserSiteSoundSchema, tipo BrowserSound, tipo BrowserSiteSound (+4) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-user-agent.ts` | 410 | define BROWSER_USER_AGENT_MAX, BrowserCustomUserAgentSchema, isBrowserCustomUserAgent, BROWSER_USER_AGENT_PRESET_NAME_MAX (+23) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-validator.ts` | 26 | define browserValidatorSchema, defineBrowserValidator | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser-zoom.ts` | 13 | define BROWSER_ZOOM_STEPS, BrowserZoomFactorSchema, isBrowserZoomFactor, browserValidators | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/browser.ts` | 131 | define BrowserBoundsSchema, tipo BrowserBounds, tipo BrowserId, createBrowserId (+32) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/error-signature.ts` | 69 | define interface ErrorSignature, normalizeErrorMessage, topStackFrame, fnv1a (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/failure-feedback.ts` | 5 | define tipo DesktopFailureKind, isDesktopFailureKind | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/feedback-diagnostics.ts` | 4 | define interface FeedbackDiagnosticsArchive | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/global-shortcut.ts` | 19 | define tipo GlobalShortcutFailureReason, tipo GlobalShortcutResult, asGlobalShortcutResult | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/identity.ts` | 15 | define DESKTOP_PRODUCT_NAME, DESKTOP_MSH_PLATFORM, DESKTOP_UI_MODE, DESKTOP_WINDOWS_APP_ID (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/prevent-sleep.ts` | 12 | define tipo SleepPreventionMode, isSleepPreventionMode, interface PreventSleepState | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/quit-confirm.ts` | 46 | define tipo QuitBlockReason, tipo QuitConfirmPurpose, interface QuitConfirmDetails, interface UpdateRestartMessageCopy (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/runtime-environment.ts` | 62 | define RUNTIME_ENVIRONMENT_KEYS, tipo RuntimeEnvironmentKey, tipo RuntimeEnvironmentOverrides, tipo RuntimeEnvironmentGetResult (+4) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/screenshot-guidance.ts` | 21 | define interface ScreenshotGuidance, tipo ScreenshotGuidanceAction, interface ScreenshotGuidanceBridge | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/screenshot-pin.ts` | 32 | define PIN_RESIZE_EDGES, tipo PinResizeEdge, pinResizeEdgeAt, resizePinnedBounds | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/terminal-activity.ts` | 45 | define interface TerminalProcessInfo, interface TerminalActivity, interface NativeTerminalSshTarget, interface NativeTerminalCreateOptions (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/shared/track-events.ts` | 476 | define rendererTrackEventSchema, tipo RendererTrackEvent, tipo RendererEventName, tipo RendererEventPayloads (+35) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/test/e2e/environment/home-isolation.spec.ts` | 68 | teste: the desktop discovers skills only in its isolated user home (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/deep-link.test.ts` | 249 | teste: isKnownDeepLink; extractDeepLink (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/e2e-mode-env.test.ts` | 13 | teste: playwrightEnv (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/failure-dialog.test.ts` | 142 | teste: showFailureDialog; showFailureFeedback (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/launch-state.test.ts` | 164 | teste: evaluatePreviousLaunch; startLaunchTracking (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/lifecycle.test.ts` | 774 | teste: app second-instance routing; app startup telemetry (34 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/permissions.test.ts` | 78 | teste: isTrustedPermissionOrigin; installPermissionHandler (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/protocol-registration.test.ts` | 90 | teste: installer channel isolation (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/protocol.test.ts` | 257 | teste: registerAppSchemes; mimeFor (24 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/quit-confirm.test.ts` | 808 | teste: hasBusySession; remoteControlEnabled (62 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/screens.test.ts` | 97 | teste: startup failure screens; startup screen (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/ui-state.test.ts` | 447 | teste: ui-state persistence (34 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/app/uncaught-error-notice.test.ts` | 59 | teste: installUncaughtErrorNotice (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-activity.test.ts` | 34 | teste: describes what the agent is doing for every operation that touches a p (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-agent-downloads.test.ts` | 81 | teste: agent download location; agent download size limit (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-annotation-details.test.ts` | 23 | teste: passes annotation metadata through the dialog boundary with an indepen (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-annotations.test.ts` | 518 | teste: browser annotation captures (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-aot.test.ts` | 363 | teste: registers the download IPC validators for AOT generation (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-automation-protocol.test.ts` | 401 | teste: Browser automation protocol; model-facing operation contracts (15 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-automation.test.ts` | 1668 | teste: BrowserAutomationController; manual browser takeover (71 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-click-probe.test.ts` | 105 | teste: recognizes the button owning a hit child and returns image-pixel bound (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-control-surface.test.ts` | 497 | teste: native browser control surface; browser activity feedback (26 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-control.test.ts` | 162 | teste: browser control ownership; subagent run registry (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-crop.test.ts` | 48 | teste: crops the retained original pixels and returns an exact mapping withou (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-data.test.ts` | 1443 | teste: browser data; download files (60 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-dialog-reminder.test.ts` | 175 | teste: encodes page-controlled paths and URLs so they cannot add reminder lin (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-dialogs.test.ts` | 668 | teste: browser dialog broker; handled dialog history (45 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-download-status.test.ts` | 48 | teste: download time left; download sizes (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-elements-read.test.ts` | 86 | teste: returns bounded TOON records with round-trip-safe text and frozen pagi (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-favicon.test.ts` | 24 | teste: loads icons using the supplied browser-session fetcher and embeds thei (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-file-read-guard.test.ts` | 40 | teste: blocksFileRead; withoutFileWorkers (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-input-feedback.test.ts` | 33 | teste: validates the input target after asynchronous pointer feedback (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-input.test.ts` | 312 | teste: browser debugger ownership; browser CDP input (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-link-click-script.test.ts` | 113 | teste: browser link click tracking (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-local-file-probe.test.ts` | 69 | teste: local file pages in the browser partition on stock Electron (0 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-local-file.test.ts` | 55 | teste: resolveLocalHtmlFileUrl; localFileAddressUrl (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-mcp-registration.test.ts` | 831 | teste: loads the browser through upstream MCP selection and restores it with (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-mcp.test.ts` | 387 | teste: Desktop Browser MCP (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-overlay-preload.test.ts` | 217 | teste: browser overlay preload (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-overlay.test.ts` | 1257 | teste: browser overlay placement; browser overlay menu protocol (43 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-page-dialogs.test.ts` | 743 | teste: browser page dialogs; browserFileFilters (37 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-page.test.ts` | 1651 | teste: browser page automation; visual probe element references (81 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-receipt-image.test.ts` | 57 | teste: receipt crop from a full viewport screenshot (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-receipts.test.ts` | 409 | teste: browser action receipts (23 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-session-store.test.ts` | 125 | teste: restores session ownership, tab order, selected tab, blank tabs and fu (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-shared-schema.test.ts` | 108 | teste: shared browser schemas and normalization (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-sites.test.ts` | 300 | teste: browser site controls (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-system-permissions.test.ts` | 53 | teste: browser system permissions (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-text-read.test.ts` | 126 | teste: never reads text from a local file page (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-tool-output.test.ts` | 81 | teste: formatBrowserToolResult (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-tool-schema.test.ts` | 175 | teste: Advertised browser run tool schema (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-upload-policy.test.ts` | 68 | teste: fileUploadNeedsApproval (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-user-agent.test.ts` | 318 | teste: browser user agent validation; browser user agent saved presets (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-view.test.ts` | 4956 | teste: browser-view downloads directory; browser-view unload grants (209 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/browser-wait.test.ts` | 128 | teste: requires continuously satisfied conditions and returns bounded evidenc (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/downloads.test.ts` | 153 | teste: installDownloadHandler (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/browser/local-pages-policy.test.ts` | 145 | teste: fileProtocolPrivilegesDisabled; electronFuseBinary (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/collector.test.ts` | 284 | teste: environment helpers; bitmapStats (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/crash-reporter.test.ts` | 81 | teste: startCrashReporter (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/diagnostics-export.test.ts` | 268 | teste: collectDiagnosticsEntries; writeDiagnosticsZip (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/error-signature.test.ts` | 62 | teste: normalizeErrorMessage; topStackFrame (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/incidents.test.ts` | 99 | teste: writeIncident; incident helpers (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/log-retention.test.ts` | 192 | teste: selectExpiredFiles; rotatedLogIndex (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/log.test.ts` | 480 | teste: initMainLogging + log; repeated lines (30 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/renderer-log.test.ts` | 259 | teste: asRendererLogPayload; sanitizeRendererLogMessage (22 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/startup-milestones.test.ts` | 44 | teste: asRendererMilestone; recordRendererMilestone (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/system-metrics.test.ts` | 268 | teste: aggregateProcessMetrics; desktop system metrics collector (15 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/telemetry.test.ts` | 414 | teste: isTelemetryConsentEnabled; wireDesktopTelemetry (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/trace.test.ts` | 127 | teste: traceFileName; createTraceRecorder (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/diagnostics/track.test.ts` | 93 | teste: trackDesktopEvent; runtime locale (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/e2e-stub-model.test.ts` | 149 | teste: stub model holds; stub model aborts (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/favicon-primitive.test.ts` | 29 | teste: renders every site icon through the Favicon primitive (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/local-file-probe.cjs` | 44 | script executável (local-file-probe.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/local-file-probe/shared.js` | 1 | módulo sem exports nomeados (shared.js) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/local-file-probe/site/app.js` | 1 | módulo sem exports nomeados (app.js) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/local-file-probe/site/worker.js` | 19 | módulo sem exports nomeados (worker.js) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/receipt-png.ts` | 68 | define encodePng | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/screenshot-frame-decode.cjs` | 20 | script executável (screenshot-frame-decode.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/screenshot-macos-overlay-probe.mm` | 131 | código nativo mm (screenshot-macos-overlay-probe.mm) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/screenshot-macos-overlay.cjs` | 62 | script executável (screenshot-macos-overlay.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/screenshot-pin-window.cjs` | 85 | script executável (screenshot-pin-window.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/fixtures/screenshot-windows-native.cjs` | 55 | módulo sem exports nomeados (screenshot-windows-native.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/ipc/preload.test.ts` | 1265 | teste: kimiDesktop preload bridge (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/ipc/register.test.ts` | 1702 | teste: screenshot sender isolation; open-in catalog file path (57 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/release/canary-updater.test.ts` | 133 | teste: channel isolation (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/release/canary.test.ts` | 67 | teste: release-channel helpers; getCanaryInfo (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/release/electron-fuses.test.ts` | 14 | teste: packages the app with file:// pages limited to what Chrome allows, and (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/release/mac-usage-descriptions.test.ts` | 35 | teste: macOS usage descriptions (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/release/preview-release.test.ts` | 171 | teste: Preview distribution (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/release/stable-settings-import.test.ts` | 175 | teste: canImportStableSettings; isStableAppRunning (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/release/updater.test.ts` | 1000 | teste: startAutoUpdater; manual check (controller.check) (51 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/controller.test.ts` | 117 | teste: matchFramesToDisplays; cropRegionPixels (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-capture-stream.test.ts` | 256 | teste: screenshot capture stream manager; screenshotRgbaFrame (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-fake-frame.test.ts` | 35 | teste: gradientFramePng (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-frame.test.ts` | 71 | teste: screenshotBitmapFrame; encodeScreenshotBitmap (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-lifecycle.test.ts` | 1316 | teste: screenshot startup cancellation and output; screen recording permissions (47 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-native-build.test.ts` | 29 | teste: native screenshot build compatibility (0 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-native.test.ts` | 144 | teste: native screenshot overlay setup (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-output-failures.test.ts` | 66 | teste: pinned screenshot save failures (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-output.test.ts` | 375 | teste: pinned screenshots; screenshot clipboard (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-overlay-macos.test.ts` | 82 | teste: macOS screenshot overlay IME window level (0 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-preload.test.ts` | 127 | teste: screenshot overlay preload; pinned screenshot preload (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/screenshot/screenshot-windows.test.ts` | 157 | teste: screenshot window candidates (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/server/connect-failure-screen.test.ts` | 84 | teste: connect failure screen (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/server/connect-target.test.ts` | 64 | teste: resolveConnectTarget (7 casos) | `apps/p2` | fora de escopo: superfície de app |
