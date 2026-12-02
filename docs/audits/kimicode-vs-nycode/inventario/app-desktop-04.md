# Inventário: app-desktop-04

Raiz `apps/desktop` (app), 188 arquivos, 39288 linhas.

| Arquivo | Linhas | Papel | Dono no Nycode | Status |
|---|---:|---|---|---|
| `apps/desktop/tests/main/server/connect.test.ts` | 703 | teste: connect; web assets wait (29 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/server/embedded-server.test.ts` | 236 | teste: startDesktopServer (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/server/region.test.ts` | 349 | teste: parseServerRegionEnvelope; serverRegionProfile (23 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/server/remote-control-restore.test.ts` | 89 | teste: Remote Control startup restore (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/server/searchWorkerBundle.test.ts` | 55 | teste: ships a runnable search worker that indexes and removes session docume (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/server/server-auth.test.ts` | 264 | teste: installEmbeddedServerAuthInjection; createDesktopAuthTokenService (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/server/server-log.test.ts` | 61 | teste: serverLogPayload; createServerLogStream (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/server/session-continue.test.ts` | 251 | teste: listBusySessions; prepareSessionContinue (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/context-menu.test.ts` | 388 | teste: editableMenuTemplate; selectionMenuTemplate (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/dock-icon.test.ts` | 50 | teste: dockIconPath; isDockIconChoice (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/external-link-failures.test.ts` | 96 | teste: external link failures (0 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/external-links.test.ts` | 210 | teste: decideWindowOpen; decideNavigation (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/jump-list.test.ts` | 198 | teste: parseLaunchArgs; asJumpListWorkspaces (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/menu-external-link-failures.test.ts` | 133 | teste: help menu external link failures (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/menu.test.ts` | 879 | teste: native accelerator completeness; menuTemplate (45 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/shortcuts.test.ts` | 431 | teste: global summon-app shortcut; global capture-screenshot shortcut (34 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/taskbar.test.ts` | 186 | teste: badgePixels; badgeText (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/shell/tray.test.ts` | 339 | teste: trayIconPath; trayOpenLabel (25 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/clamshell-lifetime.test.ts` | 66 | teste (clamshell-lifetime.test.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/open-in.test.ts` | 1006 | teste: listAvailableOpenInApps; openInApp (74 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/power-save-blocker.test.ts` | 69 | teste: power save blocker (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/prevent-lid-sleep.test.ts` | 816 | teste: parseWindowsLidActions; macOS lid sleep prevention (51 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/provider-models-fetch.test.ts` | 128 | teste: asProviderModelsFetchRequest; fetchProviderModelsViaNet (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/shell-env.test.ts` | 190 | teste: parseShellEnvDump; mergeShellEnv (18 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/uninstall-power-settings.test.ts` | 41 | teste: returns success only after power settings have been restored (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/win-registry.test.ts` | 94 | teste: buildRegQueryCommand; parseRegOutput (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/windows-lid-integration.test.ts` | 163 | teste: coordinates enable, restart and disable across three installations (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/system/windows-lid-state.test.ts` | 93 | teste: shared Windows lid ownership (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/terminal/manager.test.ts` | 411 | teste: resolveDefaultShell; defaultShellEnv (25 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/terminal/processes.test.ts` | 40 | teste: terminal process inspection (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/window/main-window.test.ts` | 1229 | teste: titleBarWindowOptions; usesCustomTitleBar (66 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/window/white-screen-watchdog.test.ts` | 293 | teste: startup stall; mount and boot stalls (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/window/window-corners.test.ts` | 40 | teste: window corner radius (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/window/window-diagnostics.test.ts` | 128 | teste: attachWindowDiagnostics (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/main/window/window-lifecycle.test.ts` | 124 | teste: window lifecycle telemetry state (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/history-window/build.mjs` | 26 | script executável (build.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/history-window/client.mjs` | 32 | define turns, sessionId, active, hasMore (+6) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/history-window/replay.mjs` | 961 | módulo sem exports nomeados (replay.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/history-window/run.cjs` | 195 | script executável (run.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/history-window/spacing.mjs` | 96 | define verifySpacing | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/history-window/stability.mjs` | 486 | define turnFileChanges | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/layout-jitter/build.mjs` | 22 | script executável (build.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/layout-jitter/client.mjs` | 35 | define turns, tasks, sessionId, hasMore (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/layout-jitter/replay.mjs` | 466 | módulo sem exports nomeados (replay.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/perf/layout-jitter/run.cjs` | 46 | script executável (run.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/activitySummary.test.ts` | 233 | teste: summarizeActivity; summarizeLive (25 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/api-bootstrap.test.ts` | 85 | teste: keeps one usable production API without exposing the DEV bridge (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/approvalTelemetry.test.ts` | 24 | teste: approvalDecisionName (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/backgroundTaskTool.test.ts` | 72 | teste: background task tool strips (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-address-bar.test.ts` | 1011 | teste: updates the open suggestion menu in place while typing (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-address-suggestions.test.ts` | 664 | teste: address suggestion highlights; address suggestion dedupe (64 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-annotation-assets.test.ts` | 20 | teste: stored browser asset roots (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-annotation-host.test.ts` | 246 | teste: browser annotation screenshot recovery controls; browser capture origin (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-control-activity.test.ts` | 157 | teste: says what the agent is doing, names and boxes the target, then settles (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-control-dialogs.test.ts` | 104 | teste: shows the notification button only once something was handled, with an (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-device-menu.test.ts` | 24 | teste: groups every preset and selects the combined row for saved aliases (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-device-toolbar.test.ts` | 104 | teste (browser-device-toolbar.test.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-download-button.test.ts` | 131 | teste: download bubble auto-open (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-download-indicator.test.ts` | 225 | teste: download indicator state; download button visuals (15 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-execution-readiness.test.ts` | 316 | teste: retains the session until its baseline is ready and hands the lease to (21 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-focus-request.test.ts` | 23 | teste (browser-focus-request.test.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-live-view.test.ts` | 167 | teste: browser live view; browser favicons (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-menu-navigation.test.ts` | 24 | teste: does not select an item in an empty menu (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-open-in-default-browser.test.ts` | 123 | teste: sits in the toolbar right before the annotation control (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-overlay-annotation-shortcut.test.ts` | 101 | teste: browser annotation confirm shortcut (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-overlay-capability.test.ts` | 87 | teste: ignores callbacks from a replaced opening and keeps the new outside-di (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-overlay-dialog.test.ts` | 158 | teste: browser overlay dialog renderer adapter (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-overlay-ime.test.ts` | 103 | teste: cycles keyboard focus inside a focused dialog (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-overlay-menu-highlight.test.ts` | 44 | teste: computes highlights from the query and renders them as escaped text se (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-overlay-menu.test.ts` | 379 | teste: browser overlay menu renderer adapter (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-overlay-size.test.ts` | 15 | teste: measures the final border box instead of the scaled entrance frame (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-page-dialog-agent.test.ts` | 372 | teste: page dialog content; page dialog and app dialogs on the shared overlay (23 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-permissions.test.ts` | 139 | teste: shows a scoped keyboard-focused prompt, retains hidden requests, and r (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-receipts.test.ts` | 41 | teste: uses the desktop receipt bridge only when all of it is available (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-see-through.test.ts` | 323 | teste: keeps the hole over a shown page so the app renderer can rise above it (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-settings-downloads.test.ts` | 476 | teste: updates the global autoplay default from Browser settings (23 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-settings-telemetry.test.ts` | 144 | teste: tracks each browser switch with an on/off value (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-site-info.test.ts` | 154 | teste: marks OS-denied permissions disabled with a notice that opens system s (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-tab-clone.test.ts` | 25 | teste: clonedBrowserTabPayload (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-tab-favicon.test.ts` | 36 | teste: isolates favicon failures by tab and retries them after a reload (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-tab-menu.test.ts` | 26 | teste: offers unmute and disables URL or fork actions where unavailable (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-tab-permission.test.ts` | 69 | teste: marks only the requesting tab until its final request ends without cha (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-tab-reveal.test.ts` | 90 | teste: scrolls a background link tab into view and plays its enter animation (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-tab-title-settings.test.ts` | 124 | teste: BrowserTabTitleSetting placement and interactions (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-tab-visibility.test.ts` | 128 | teste: shows the requested browser tab while an unrelated panel is selected (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-ui-command-queue.test.ts` | 66 | teste: browser UI command queue (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-user-agent-settings.test.ts` | 432 | teste: renders the default user agent as read-only text with a copy action (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/browser-viewport-resize.test.ts` | 15 | teste: converts centered edge movement through the display scale and preserve (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/canary-titlebar-logo.test.ts` | 62 | teste: Windows title bar logo (0 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/chat-dock-approval.test.ts` | 140 | teste: ChatDock pending approvals (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/chat-dock-question.test.ts` | 167 | teste: ChatDock pending questions (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/chat-turn-rendering.test.ts` | 742 | teste: formatTokens; formatDuration (69 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/context-copy.test.ts` | 54 | teste: context copy text (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/contextPanel.test.ts` | 260 | teste: ContextPanel live refresh (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/conversationWorkspacePicker.test.ts` | 215 | teste: lists projects with their host and leaves SSH hosts out of the picker (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/desktopFailureToasts.test.ts` | 64 | teste: desktop failure toasts (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/embedded-server-auth.test.ts` | 95 | teste: clearEmbeddedServerCredential (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/forced-upgrade.test.ts` | 154 | teste: forced upgrade controller (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/kbd.test.ts` | 158 | teste: Kbd glyph icons; Kbd on non-Apple platforms (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/keymap.test.ts` | 691 | teste: isHardcodedFindBinding; normalizeEventKey (61 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/latest-frame.test.ts` | 69 | teste: latest frame scheduler (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/local-html-files.test.ts` | 357 | teste: local pages capability; local HTML targets (27 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/loginSource.test.ts` | 51 | teste: withDesktopLoginSource (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/loupe-pixels.test.ts` | 49 | teste: loupe pixels (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/markdownCodeTheme.test.ts` | 21 | teste: Markdown source highlighting (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/menu-drag-regions.test.ts` | 31 | teste: suppresses window dragging synchronously for both native and DOM menus (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/menuAccess.test.ts` | 54 | teste: focusLeavesMenu; StandaloneAltTracker (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/mobileSwitcherWorkspaceLabel.test.ts` | 81 | teste: desktop mobile switcher workspace label (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/nativeBrowser.test.ts` | 85 | teste: native Browser bridge capability (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/nativeOpenInTrack.test.ts` | 70 | teste: openInNativeApp tracking (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/nativeWorkspacePickerTrack.test.ts` | 56 | teste: pickWorkspaceDirectoryWithFallback tracking (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/panel-launcher.test.ts` | 101 | teste: panelLauncherShortcutKeys; panelLauncherItems (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/panel-tab-context-menu.test.ts` | 60 | teste: offers moving terminal tabs to the bottom panel and hides the item for (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/panelAdapters.test.ts` | 195 | teste: desktop file preview panel adapter workspace roots; diff panel adapter workspace roots (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/perfTelemetry.test.ts` | 71 | teste: renderer perf telemetry event schemas; session_busy_longtasks (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/prevent-system-sleep.test.ts` | 46 | teste: refreshes unexpected helper exits, clears repair state, and stops poll (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/remoteControl.test.ts` | 652 | teste: useRemoteControl; remote control QR (27 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-annotation-bundle.test.ts` | 127 | teste: screenshot annotation bundle (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-editor.browser.ts` | 316 | define checkScreenshotEditor | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-geometry.test.ts` | 163 | teste: screenshot geometry (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-guidance.test.ts` | 206 | teste: screenshot guidance (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-loupe.test.ts` | 261 | teste: screenshot loupe (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-overlay.test.ts` | 1418 | teste: screenshot tools; screenshot selection modifiers (48 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-pin-geometry.test.ts` | 29 | teste: pin resize geometry (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-pin.test.ts` | 125 | teste: pinned screenshot interaction (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-shortcut-recording.test.ts` | 68 | teste: screenshot shortcut recording (0 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/screenshot-shortcut-settings.test.ts` | 101 | teste: screenshot shortcut settings entry (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/scrollArea.test.ts` | 83 | teste: ScrollArea track inset; ScrollArea overscroll (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/select-escape.test.ts` | 69 | teste: Select Escape handling (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/session-header-menu-context.test.ts` | 118 | teste: rejects old session menu actions after switching and reopening another (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/sessionAdmin.test.ts` | 939 | teste: session admin query mapping; session admin data layer (fetch orchestration) (40 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/sessionInfoLayout.test.ts` | 173 | teste: session info layout rules (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/sessionInfoObservation.test.ts` | 64 | teste: SessionInfoPanel observation (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/sessionInfoPanel.test.ts` | 761 | teste: SessionInfoFolder; SessionInfoPanel (29 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/sessionInfoTabs.test.ts` | 82 | teste: SessionInfoTabs (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/sessionIntent.test.ts` | 30 | teste: session-intent (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/settings-dialog-font-page.test.ts` | 139 | teste: grows the real Settings dialog to fit a font page and handles Escape f (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/settings-tabs.test.ts` | 46 | teste: visibleSettingsTabs (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/settingsChangedTelemetry.test.ts` | 65 | teste: settings_changed browser and font keys (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/shortcut-registration.test.ts` | 274 | teste: shortcut settings with native registration (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/sidebar-panel-reserve.test.ts` | 46 | teste: panel width bound (0 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/sidechat-snapshot.test.ts` | 104 | teste: follows to the bottom once when the user sends a message and leaves a (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/startupMilestones.test.ts` | 61 | teste: watchStartupMilestones; reportStartupMilestone (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/swarmTool.test.ts` | 240 | teste: swarm tool row (16 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/swarmToolScroll.test.ts` | 363 | teste: swarm member list scroll affordances (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/terminal-activity.test.ts` | 61 | teste: checks only visible terminals, uses the configured Windows interval, a (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/terminal-close-guard.test.ts` | 44 | teste: terminal close confirmation (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/tooltip-bubble.test.ts` | 206 | teste: TooltipBubble positioning; TooltipBubble shortcut keys (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/trace.test.ts` | 360 | teste: rejectionText; debug mode toggle (17 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/track.test.ts` | 49 | teste: track (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/turn-files-summary.test.ts` | 77 | teste: TurnFilesSummary interactivity (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/turn-injection-boundary.test.ts` | 153 | teste: conversationToTurns final answer rounds (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/turnFeedbackPopover.test.ts` | 279 | teste: TurnFeedbackActions and TurnFeedbackPopover (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/useComposerAutoFocus.test.ts` | 153 | teste: useComposerAutoFocus (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/useDesktopFeedback.test.ts` | 379 | teste: feedback account ownership; feedback form caching by host (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/useJumpList.test.ts` | 128 | teste: jumpListEntriesEqual; createJumpListReporter (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/useNativeTerminal.test.ts` | 747 | teste: canUseNativeTerminal; createNativeTerminalStore (46 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/useQuitConfirm.test.ts` | 298 | teste: createQuitConfirmHandler; update restart (19 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/useShortcuts.test.ts` | 292 | teste: useShortcuts OS-global registration failure surface; useShortcuts persisted-override migration (20 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/useTerminalSelectionQuote.test.ts` | 162 | teste: useTerminalSelectionQuote (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/useTrayAttention.test.ts` | 299 | teste: buildTrayAttention; createTrayAttentionReporter (17 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/workspaceHomeDirs.test.ts` | 64 | teste: lists every directory and badges only the first one as primary (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/workspaceHoverOpen.test.ts` | 18 | teste: directoryOpenAppId (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/workspaceStateDoneSessions.test.ts` | 301 | teste: done sessions (status view 已完成 tab) (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/workspaceStateMainView.test.ts` | 384 | teste: mainView ↔ URL binding (session admin page) (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/renderer/workspaceTrust.test.ts` | 316 | teste: workspacesStore workspace trust (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/smoke/screenshot-presentation.cjs` | 131 | módulo sem exports nomeados (screenshot-presentation.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/apiConfig.test.ts` | 11 | teste: readKimiApiConfig identity (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/ask-user-tool-parse.test.ts` | 219 | teste: parseAskInput; parseAskOutput (27 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/boot-fonts.test.ts` | 48 | teste: boot.js font prefs (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/chat-dock-question.test.ts` | 167 | teste: ChatDock pending questions (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/chat-turn-rendering.test.ts` | 58 | teste: assistantRenderBlocks; turnToMarkdown (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/confirm-dialog.test.ts` | 172 | teste: useConfirmDialog (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/event-reducer.test.ts` | 220 | teste: reduceAppEvent sessionWorkChanged; reduceAppEvent sessions reference stability (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/index-html.test.ts` | 27 | teste: index.html CSP hygiene (3 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/lib-logic.test.ts` | 952 | teste: bounded Web trace; workspace path input (94 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/mobileSwitcherWorkspaceLabel.test.ts` | 81 | teste: web mobile switcher workspace label (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/panelAdapters.test.ts` | 129 | teste: web file preview panel adapter workspace roots (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/pinned-sessions.test.ts` | 54 | teste: pinSessionId; unpinSessionId (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/server-auth.test.ts` | 353 | teste: credential persistence; fragment token intake (21 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/storage-logic.test.ts` | 345 | teste: safeGetString / safeSetString; safeRemove (42 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/swarm-result.test.ts` | 72 | teste: parseSwarmResult (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/tool-args.test.ts` | 59 | teste: parseArgRecord; str / num (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tests/web/workspace-order.test.ts` | 309 | teste: reconcileWorkspaceOrder; sortByWorkspaceOrder (39 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/tsdown.config.ts` | 44 | config de build/teste (tsdown.config.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/vite.renderer.config.ts` | 69 | config de build/teste (vite.renderer.config.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/vite.web.config.ts` | 129 | config de build/teste (vite.web.config.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/vitest.config.ts` | 33 | config de build/teste (vitest.config.ts) | `apps/p2` | fora de escopo: superfície de app |
