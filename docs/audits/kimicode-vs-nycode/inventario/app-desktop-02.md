# Inventário: app-desktop-02

Raiz `apps/desktop` (app), 189 arquivos, 45618 linhas.

| Arquivo | Linhas | Papel | Dono no Nycode | Status |
|---|---:|---|---|---|
| `apps/desktop/src/main/diagnostics/renderer-log.ts` | 162 | define tipo RendererLogLevel, interface RendererLogPayload, asRendererLogPayload, sanitizeRendererLogMessage (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/startup-milestones.ts` | 35 | define tipo RendererMilestone, asRendererMilestone, recordRendererMilestone | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/system-metrics.ts` | 249 | define interface ChromiumProcessMetrics, aggregateProcessMetrics, interface DesktopSystemMetricsOptions, startDesktopSystemMetrics (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/telemetry-events.ts` | 320 | define interface EmbeddedRendererLoadResultEvent, interface AppLaunchedEvent, interface StartupTimingEvent, interface RendererCrashedEvent (+23) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/telemetry.ts` | 173 | define interface DesktopTelemetryHandle, interface DesktopTelemetryIdentity, daysSince, resetDaysSinceInstallCacheForTests (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/trace.ts` | 115 | define tipo TraceToggleResult, interface TraceRecorderDeps, traceFileName, interface TraceRecorder (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/track.ts` | 58 | define setDesktopTrackImpl, trackDesktopEvent, trySendDesktopEvent, setRuntimeLocale (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/env.d.ts` | 6 | módulo sem exports nomeados (env.d.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/ipc/ipc-channels.ts` | 226 | define IPC, tipo ColorScheme, tipo WindowsMenuId, interface WindowsMenuPopupRequest (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/ipc/preload.ts` | 1341 | define tipo DialogOptions, tipo OpenInApp, tipo OpenInResult, tipo UpdateStatus (+12) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/ipc/register.ts` | 1054 | define registerIpcHandlers | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/release/canary.ts` | 18 | define interface CanaryInfo, getCanaryInfo | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/release/release-channel.ts` | 41 | define windowsAppId, isCanaryVersion, isPreviewVersion, tipo ReleaseChannelName (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/release/stable-settings-import.ts` | 120 | define STABLE_USERDATA_NAME, tipo StableImportPrecheck, interface StableImportMarker, interface StableImportOutcome (+8) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/release/update-rollout.ts` | 63 | define UNCOVERED_ROLLOUT_DELAY_SECONDS, interface RolloutBatch, interface UpdateRolloutInfo, rolloutBucket (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/release/updater.ts` | 507 | define tipo UpdateState, interface ReleaseNotes, interface UpdateStatus, tipo UpdateCheckResult (+16) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/controller.ts` | 902 | define tipo ScreenshotCaptureResult, interface DisplayLike, interface FrameSourceLike, interface RegionRect (+8) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-capture-stream.ts` | 175 | define interface StreamFrame, warmCaptureStreams, grabStreamFrames, shutdownCaptureStreams (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-diagnostics.ts` | 196 | define runScreenshotDiagnostics | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-fake-frame.ts` | 69 | define gradientFramePng | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-frame.ts` | 104 | define screenshotBitmapFrame, screenshotRgbaFrame, encodeScreenshotBitmap | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-native.ts` | 63 | define captureNativeScreenshotFrames, configureScreenshotOverlay, configurePinnedScreenshot | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-output.ts` | 314 | define saveScreenshot, copyScreenshot, pinMenu, createPinnedScreenshot (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-overlay-preload.ts` | 95 | módulo sem exports nomeados (screenshot-overlay-preload.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-pin-preload.ts` | 29 | módulo sem exports nomeados (screenshot-pin-preload.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-source.ts` | 11 | define interface DisplaySourceLike, findSingleDisplaySourceFallback | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/screenshot/screenshot-windows.ts` | 134 | define interface ScreenshotWindowCandidate, candidatesByDisplay, fakeCandidatesByDisplay, listScreenshotWindows | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/server/connect-target.ts` | 22 | define tipo ConnectTarget, resolveConnectTarget | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/server/connect.ts` | 286 | define rendererDistRoot, embeddedServerOrigin, readServerToken, closeServerHandle (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/server/embedded-server.ts` | 112 | define interface DesktopServerHandle, interface StartDesktopServerOptions, startDesktopServer | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/server/region.ts` | 136 | define tipo ServerRegion, SERVER_REGION_PROFILES, getServerRegion, serverRegionProfile (+6) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/server/remote-control-restore.ts` | 46 | define shouldRestoreRemoteControl, restoreRemoteControlOnStartup | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/server/server-auth.ts` | 121 | define desktopServerSecret, createDesktopAuthTokenService, setEmbeddedServerOrigin, registerAppWebContents (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/server/server-log.ts` | 67 | define interface ServerLogPayload, serverLogPayload, createServerLogStream, createDesktopServerLogger | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/server/session-continue.ts` | 134 | define interface BusySession, listBusySessions, prepareSessionContinue, continueSessionsAfterRestart | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/shell/context-menu.ts` | 263 | define effectiveContextMenuLocale, setContextMenuLocale, selectionPreview, interface EditableContextInfo (+7) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/shell/dock-icon.ts` | 50 | define interface DockIconEnv, dockIconPath, tipo DockIconChoice, isDockIconChoice (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/shell/external-links.ts` | 97 | define tipo LinkAction, interface ServerRequestTarget, isHttpUrl, isServerApiUrl (+4) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/shell/jump-list.ts` | 158 | define interface JumpListWorkspace, asJumpListWorkspaces, interface LaunchAction, quoteWindowsCommandLineArg (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/shell/menu.ts` | 954 | define setMenuShortcuts, tipo MenuSuspension, setMenuSuspended, onTerminalMenuFocus (+9) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/shell/shortcuts.ts` | 162 | define tipo GlobalShortcutAction, setGlobalShortcutForAction, setGlobalShortcut, setGlobalShortcutSuspended (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/shell/taskbar.ts` | 165 | define badgeText, badgePixels, interface TaskbarWindowLike, interface TaskbarAttentionController (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/shell/tray.ts` | 362 | define interface TrayIconEnv, trayIconPath, interface TrayActions, interface TrayAttentionItem (+12) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/system/open-in.ts` | 721 | define tipo OpenInAppId, interface OpenInAppInfo, interface OpenInDetectDeps, listAvailableOpenInApps (+4) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/system/power-save-blocker.ts` | 21 | define setPowerSaveBlockerMode, getPowerSaveBlockerMode, isPowerSaveBlockerEnabled | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/system/prevent-lid-sleep.ts` | 426 | define parseWindowsLidActions, getPreventSleepState, setLidSleepPreventionEnabled, setSystemSleepPreventionEnabled (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/system/provider-models-fetch.ts` | 79 | define interface ProviderModelsFetchRequest, tipo ProviderModelsFetchResult, asProviderModelsFetchRequest, fetchProviderModelsViaNet | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/system/shell-env.ts` | 210 | define parseShellEnvDump, mergeShellEnv, stopShellEnvProbe, startShellEnvProbe | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/system/uninstall-power-settings.ts` | 16 | define restorePowerSettingsForUninstall | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/system/win-registry.ts` | 76 | define tipo RegQuery, buildRegQueryCommand, parseRegOutput, createRegQuery (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/system/windows-lid-state.ts` | 127 | define tipo LidActions, classe WindowsLidState, withWindowsLidLock, openWindowsLidState | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/terminal/manager.ts` | 362 | define interface PtyProcess, tipo SpawnPty, interface NativeTerminalInfo, interface TerminalManagerDeps (+11) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/terminal/processes.ts` | 77 | define interface ProcessEntry, binaryName, parseUnixProcesses, readTerminalProcesses (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/window/main-window.ts` | 779 | define interface MainWindow, createMainWindow, getMainWindow, windowForWebContents (+32) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/window/white-screen-watchdog.ts` | 224 | define STARTUP_STALL_MS, MOUNT_STALL_MS, BOOT_STALL_MS, RENDERER_GONE_GRACE_MS (+6) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/window/window-corners.ts` | 51 | define tipo CornerRadii, interface WindowCornerState, interface WindowEdgeGeometry, windowCornerRadius (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/window/window-diagnostics.ts` | 76 | define attachWindowDiagnostics | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/window/window-lifecycle.ts` | 33 | define recordWindowLifecycle, finalizeWindowLifecycle | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/App.vue` | 3155 | componente Vue App | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/api/bootstrap.ts` | 71 | define api, getKimiWebApi | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/api/config.test.ts` | 76 | teste: kimi_origin query injection (desktop app:// renderer) (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/api/config.ts` | 103 | define interface KimiApiConfig, readKimiApiConfig, normalizeServerOrigin, serverEndpointLabel | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/api/devBackend.ts` | 48 | define tipo BackendName, interface DevBackendState, initialDevBackendState, fetchDevBackendState (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/api/index.ts` | 1 | barrel: reexporta bootstrap | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/api/types.ts` | 1 | barrel: reexporta @moonshot-ai/app-core/api | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/browser-control.ts` | 17 | módulo sem exports nomeados (browser-control.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/browser-overlay.ts` | 19 | módulo sem exports nomeados (browser-overlay.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/capture-host/capture-host.ts` | 97 | módulo sem exports nomeados (capture-host.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/DebugMenu.vue` | 267 | componente Vue DebugMenu | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/ForcedUpgradeDialog.vue` | 143 | componente Vue ForcedUpgradeDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/ServerAuthDialog.vue` | 84 | componente Vue ServerAuthDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/Sidebar.vue` | 844 | componente Vue Sidebar | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/UpdateIndicator.vue` | 362 | componente Vue UpdateIndicator | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/UserMenu.vue` | 582 | componente Vue UserMenu | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser-overlay/AnnotationDetails.vue` | 109 | componente Vue AnnotationDetails | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser-overlay/AnnotationScroll.vue` | 35 | componente Vue AnnotationScroll | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser-overlay/AnnotationSection.vue` | 26 | componente Vue AnnotationSection | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser-overlay/BrowserOverlayConfirmHost.vue` | 47 | componente Vue BrowserOverlayConfirmHost | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser-overlay/BrowserOverlayMenu.vue` | 725 | componente Vue BrowserOverlayMenu | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser-overlay/BrowserOverlayMenuEntry.vue` | 79 | componente Vue BrowserOverlayMenuEntry | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser-overlay/BrowserOverlayNotice.vue` | 105 | componente Vue BrowserOverlayNotice | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser-overlay/BrowserOverlayZoomItem.vue` | 108 | componente Vue BrowserOverlayZoomItem | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/BrowserAddressBar.vue` | 293 | componente Vue BrowserAddressBar | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/BrowserControlSurface.vue` | 325 | componente Vue BrowserControlSurface | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/BrowserDeviceToolbar.vue` | 483 | componente Vue BrowserDeviceToolbar | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/BrowserDownloadButton.vue` | 224 | componente Vue BrowserDownloadButton | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/BrowserSettingsTab.vue` | 807 | componente Vue BrowserSettingsTab | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/BrowserSiteInfo.vue` | 153 | componente Vue BrowserSiteInfo | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/BrowserSitesPanel.vue` | 150 | componente Vue BrowserSitesPanel | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/BrowserUserAgentSettings.vue` | 573 | componente Vue BrowserUserAgentSettings | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/BrowserViewportResize.vue` | 91 | componente Vue BrowserViewportResize | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/browser/PanelBrowserTab.vue` | 826 | componente Vue PanelBrowserTab | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/ApprovalCard.vue` | 972 | componente Vue ApprovalCard | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/ChatDock.vue` | 962 | componente Vue ChatDock | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/ChatHeader.vue` | 519 | componente Vue ChatHeader | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/ConversationPane.vue` | 1414 | componente Vue ConversationPane | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/SessionInfoContext.vue` | 119 | componente Vue SessionInfoContext | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/SessionInfoFolder.vue` | 183 | componente Vue SessionInfoFolder | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/SessionInfoPanel.vue` | 167 | componente Vue SessionInfoPanel | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/SessionInfoTabs.vue` | 95 | componente Vue SessionInfoTabs | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/TranscriptSearch.vue` | 461 | componente Vue TranscriptSearch | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/ViewToggles.vue` | 77 | componente Vue ViewToggles | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/chat/WorkspaceHome.vue` | 161 | componente Vue WorkspaceHome | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/dialogs/LoginDialog.vue` | 310 | componente Vue LoginDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/dialogs/ScreenshotGuidanceDialog.vue` | 169 | componente Vue ScreenshotGuidanceDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/dialogs/screenshot-guidance-copy.ts` | 78 | define screenshotGuidanceCopy | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/feedback/FeedbackGuideLink.vue` | 38 | componente Vue FeedbackGuideLink | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/feedback/GlobalFeedbackDialog.vue` | 270 | componente Vue GlobalFeedbackDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/feedback/GlobalFeedbackMedia.vue` | 60 | componente Vue GlobalFeedbackMedia | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/feedback/TurnFeedbackActions.vue` | 105 | componente Vue TurnFeedbackActions | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/feedback/TurnFeedbackPopover.vue` | 395 | componente Vue TurnFeedbackPopover | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/feedback/TurnFeedbackStatus.vue` | 33 | componente Vue TurnFeedbackStatus | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/feedback/feedbackMedia.ts` | 28 | define FEEDBACK_MEDIA_LIMIT, interface FeedbackMedia, addFeedbackMedia | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/mobile/MobileSettingsSheet.vue` | 695 | componente Vue MobileSettingsSheet | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/mobile/MobileSwitcherSheet.vue` | 612 | componente Vue MobileSwitcherSheet | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/onboarding/BrandLogo.vue` | 93 | componente Vue BrandLogo | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/onboarding/OnboardingLoginStep.vue` | 358 | componente Vue OnboardingLoginStep | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/onboarding/OnboardingWizard.vue` | 437 | componente Vue OnboardingWizard | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/panel/PanelLauncher.vue` | 70 | componente Vue PanelLauncher | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/panel/PanelTabBar.vue` | 802 | componente Vue PanelTabBar | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/panel/PanelTabs.vue` | 665 | componente Vue PanelTabs | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/panel/panelAdapters.ts` | 245 | define interface PanelAdapterClient, interface PanelAdapterCtx, panelTabProps | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/panel/panelComponents.ts` | 25 | define panelComponents | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/panel/tabCloseFocus.ts` | 22 | define focusClosedPanelToggle, focusAfterTabClose | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/remote-control/RemoteControlDeviceList.vue` | 441 | componente Vue RemoteControlDeviceList | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/remote-control/RemoteControlPanel.vue` | 394 | componente Vue RemoteControlPanel | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/remote-control/RemoteControlShare.vue` | 137 | componente Vue RemoteControlShare | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/settings/DockIconPicker.vue` | 114 | componente Vue DockIconPicker | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/settings/LanguageSwitcher.vue` | 33 | componente Vue LanguageSwitcher | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/settings/PlanUsageCard.vue` | 262 | componente Vue PlanUsageCard | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/settings/RuntimeEnvironmentDialog.vue` | 169 | componente Vue RuntimeEnvironmentDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/settings/SettingsDialog.vue` | 1849 | componente Vue SettingsDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/settings/ShortcutsPanel.vue` | 410 | componente Vue ShortcutsPanel | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/terminal/PanelTermTab.vue` | 49 | componente Vue PanelTermTab | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/terminal/TerminalDropZone.vue` | 62 | componente Vue TerminalDropZone | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/terminal/TerminalPanel.vue` | 452 | componente Vue TerminalPanel | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/terminal/TerminalResizeHandle.vue` | 97 | componente Vue TerminalResizeHandle | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/terminal/TerminalView.vue` | 399 | componente Vue TerminalView | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/components/window/CustomTitleBar.vue` | 277 | componente Vue CustomTitleBar | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/terminalInstances.ts` | 37 | define interface TerminalInstance, registerTerminalInstance, markTerminalInstanceMoving, adoptTerminalInstance (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useDesktopFeedback.ts` | 361 | define interface GlobalFeedbackTarget, interface TurnFeedbackTarget, tipo FeedbackRating, FEEDBACK_DESCRIPTION_LIMIT (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useFullscreen.test.ts` | 61 | teste: createFullscreenTracker (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useFullscreen.ts` | 34 | define createFullscreenTracker, useFullscreen | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useJumpList.ts` | 87 | define interface JumpListWorkspaceEntry, tipo LaunchActionPayload, jumpListEntriesEqual, createJumpListReporter (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useMenuDragRegions.ts` | 13 | define useMenuDragRegions | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useNativeTerminal.ts` | 675 | define interface NativeTerminalTab, interface NativeTerminalBridge, canUseNativeTerminal, MAX_TERMINAL_SESSIONS (+4) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/usePreventSystemSleep.ts` | 91 | define usePreventSystemSleep | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useQuitConfirm.ts` | 145 | define createQuitConfirmHandler, useQuitConfirm | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useRemoteControl.ts` | 309 | define tipo RemoteControlApi, interface RemoteControlConflictHolder, alreadyRunningHolder, remoteControlErrorText (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useSessionInfoLayout.ts` | 109 | define SESSION_INFO_SIDEBAR_WIDTH, SESSION_INFO_MIN_CONVERSATION_WIDTH, SESSION_INFO_SIDEBAR_THRESHOLD, tipo SessionInfoMode (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useShortcuts.ts` | 229 | define tipo ShortcutOverrides, resolvedBinding, resolvedBindingKeys, interface ShortcutTooltip (+12) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useTerminalActivity.ts` | 39 | define useTerminalActivity | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useTerminalScreenReader.ts` | 29 | define useTerminalScreenReader | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useTerminalSelectionQuote.ts` | 113 | define interface XtermSelectionSource, interface TerminalSelectionQuoteOptions, interface TerminalSelectionQuote, useTerminalSelectionQuote | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useTranscriptScroll.ts` | 132 | define interface TranscriptScrollBindingOptions, toHtmlEl, useTranscriptScrollBinding | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useTranscriptStabilityProbe.ts` | 38 | define useTranscriptStabilityProbe | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useTrayAttention.ts` | 191 | define interface TrayAttentionItem, interface TrayAttentionCounts, buildTrayAttention, trayAttentionEqual (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/composables/useVibrancy.ts` | 64 | define initVibrancy, useVibrancy | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/debug/rendererErrors.ts` | 60 | define markRendererRunning, isBenignWindowError, reportRendererError | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/env.d.ts` | 29 | módulo sem exports nomeados (env.d.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/i18n/index.ts` | 18 | define availableLocales, tipo LocaleCode, i18n, setLocale | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/inspector/ContextItemDialog.vue` | 242 | componente Vue ContextItemDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/inspector/ContextPanel.vue` | 357 | componente Vue ContextPanel | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/inspector/ContextPartView.vue` | 130 | componente Vue ContextPartView | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/inspector/JsonTree.vue` | 69 | componente Vue JsonTree | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/inspector/contextCopy.ts` | 25 | define contextPartText, contextItemText | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/approvalTelemetry.ts` | 30 | define tipo ApprovalVia, tipo ApprovalTelemetryAction, approvalDecisionName | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserAddressSuggestions.ts` | 392 | define interface BrowserAddressSuggestionGroup, interface BrowserSuggestionClip, interface BrowserAddressSuggestion, normalizeBrowserSuggestionUrl (+8) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserAnnotationAssets.ts` | 23 | define collectStoredBrowserAssetIds | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserAnnotationHost.ts` | 234 | define createBrowserAnnotationHost | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserControlPresentation.ts` | 58 | define browserControlDialogLabels, watchBrowserControlPresentation | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserDeviceMenu.ts` | 47 | define profileLabelKeys, browserDeviceMenuItems | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserDialogRecords.ts` | 20 | define browserDialogRecordIcon | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserDownloads.ts` | 295 | define BROWSER_DOWNLOAD_RETENTION_MS, BROWSER_DOWNLOAD_BUBBLE_LIMIT, BROWSER_DOWNLOAD_AUTO_CLOSE_MS, tipo BrowserDownloadTranslate (+30) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserExecutionReadiness.ts` | 72 | define prepareBrowserExecution, browserCommandTakesControl, interface BrowserCommandSession, interface BrowserCommandGateOptions (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserFavicons.ts` | 69 | define browserFaviconSignature, createBrowserFaviconSource | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserFocusRequest.ts` | 30 | define createBrowserFocusRequest | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserLiveView.ts` | 29 | define createBrowserLiveView, browserControlOutOfView | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserMenuNavigation.ts` | 9 | define nextBrowserMenuIndex, revealBrowserMenuSelection | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserOverlayDialog.ts` | 139 | define browserOverlayAppDialogOpen, openBrowserOverlayDialogCount, appUiHasFocus, canUseBrowserOverlayDialog (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserOverlayMenu.ts` | 294 | define interface BrowserOverlayMenuRegistration, interface BrowserOverlayMenuHandle, registerBrowserOverlayMenu | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserOverlaySize.ts` | 7 | define measureBrowserOverlayCard | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserPageDialogs.ts` | 160 | define browserPageDialogs, browserApprovalBrowserIds, observeBrowserPageDialogs, browserPageDialogContent (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserPermissions.ts` | 83 | define browserPermissionRequests, observeBrowserPermissions, useBrowserPermissionDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserReceipts.ts` | 22 | define getBrowserReceiptBridge, deleteBrowserReceipts, copyBrowserReceipts | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserSeeThrough.ts` | 39 | define interface BrowserSeeThroughHole, BROWSER_SEE_THROUGH_CLASS, setBrowserSeeThrough, hasBrowserSeeThrough | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserTabClone.ts` | 15 | define clonedBrowserTabPayload | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserTabMenu.ts` | 26 | define tipo BrowserTabAction, isBrowserTabAction, browserTabMenuItems | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/renderer/lib/browserTabVisibility.ts` | 31 | define showBrowserTab, openBrowserLinkTab | `apps/p2` | fora de escopo: superfície de app |
