# Inventário: app-desktop-01

Raiz `apps/desktop` (app), 189 arquivos, 30575 linhas.

| Arquivo | Linhas | Papel | Dono no Nycode | Status |
|---|---:|---|---|---|
| `apps/desktop/build/installer-stable.nsh` | 2 | script NSIS do instalador (installer-stable.nsh) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/build/installer.nsh` | 24 | script NSIS do instalador (installer.nsh) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/build/protocol-registration.nsh` | 33 | script NSIS do instalador (protocol-registration.nsh) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/agent-confirm.spec.ts` | 58 | teste: the agent answers a confirm dialog it opened while the user watches (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/agents-goal.spec.ts` | 130 | teste: a goal runs continuation turns, pauses, blocks, resumes and completes (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/agents-side-chat-compaction.spec.ts` | 159 | teste: outline, transcript search, side chat and manual compaction work over (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/agents-subagents.spec.ts` | 142 | teste: two background subagents run in parallel, ask for approval and report (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/agents-tasks-todos.spec.ts` | 146 | teste: background tasks and the todo list move through a release and survive (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/approval-batch-and-questions.spec.ts` | 153 | teste: parallel approvals resolve in order and the question card answers, use (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/approval-decisions.spec.ts` | 132 | teste: approval decisions under Always Ask: approve, approve for session, rej (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/approval-permission-modes.spec.ts` | 113 | teste: permission modes switch from the composer picker, change what asks, pe (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/approval-plan-review.spec.ts` | 156 | teste: plan review: revise with feedback, approve the revised plan and execut (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/async-alert-and-user-answer.spec.ts` | 58 | teste: the user answers a delayed alert the agent is waiting on, then a page (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/bash-background.spec.ts` | 121 | teste: a running command moved to the background finishes and its output stay (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/bash-tool-card.spec.ts` | 168 | teste: a Bash card streams output, copies, fails visibly, handles large outpu (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/browser-agent-control.spec.ts` | 119 | teste: the agent browses, reads, clicks and types while in control, then stop (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/browser-page-tools.spec.ts` | 142 | teste: find, zoom, device emulation and a page screenshot work on a loaded pa (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/browser-site-settings.spec.ts` | 127 | teste: site permissions are set from the address bar, reach the page, clear s (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/browser-tabs-navigation.spec.ts` | 193 | teste: browser tabs navigate, search, reorder, rename and come back after a r (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/composer-attachments.spec.ts` | 221 | teste: a prompt with a file mention, a pasted image and a dropped file reache (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/composer-commands.spec.ts` | 174 | teste: slash commands and the Add menu drive status, plan mode, goals and a f (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/composer-drafts-models.spec.ts` | 187 | teste: per-session drafts survive switching and a relaunch, and model, favour (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/composer-writing.spec.ts` | 281 | teste: next-prompt placeholder recall; prompt prediction lab toggle (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/core-turn.spec.ts` | 113 | teste: a prompt submitted before the first project survives project creation (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/desktop-feedback.spec.ts` | 858 | teste (desktop-feedback.spec.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/downloads-and-print.spec.ts` | 163 | teste: agent downloads are saved, capped and attributed, user downloads offer (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/files-git-changes.spec.ts` | 132 | teste: the git Changes view tracks agent edits, external edits and a commit a (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/files-panel-tabs.spec.ts` | 179 | teste: file tabs open from links, cycle, preview markdown and images, go stal (12 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/files-turn-changes.spec.ts` | 150 | teste: per-turn file changes are summarised, diffed, opened, survive a relaun (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/agent.ts` | 135 | teste (agent.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/agents.ts` | 16 | teste (agents.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/app.ts` | 464 | teste (app.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/approvals.ts` | 20 | teste (approvals.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/bash-card.ts` | 23 | teste (bash-card.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/browser.ts` | 219 | teste (browser.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/clipboard.ts` | 17 | teste (clipboard.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/composer.ts` | 76 | teste (composer.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/download-auth-routes.ts` | 55 | teste (download-auth-routes.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/file-chooser-interception.ts` | 38 | teste (file-chooser-interception.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/files.ts` | 84 | teste (files.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/lifecycle.ts` | 64 | teste (lifecycle.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/main-shim.cjs` | 196 | teste (main-shim.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/model.ts` | 492 | teste (model.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/native-dialog.ts` | 11 | teste (native-dialog.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/pages.ts` | 47 | teste (pages.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/processes.ts` | 89 | teste (processes.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/project.ts` | 14 | teste (project.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/sessions.ts` | 46 | teste (sessions.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/settings.ts` | 171 | teste (settings.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/smoke-reporter.ts` | 31 | teste (smoke-reporter.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/snapshot.ts` | 95 | teste (snapshot.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/terminal.ts` | 151 | teste (terminal.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/fixtures/transcript.ts` | 148 | teste (transcript.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/focus-watch/focus-watch.swift` | 150 | código nativo swift (focus-watch.swift) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/focus-watch/steal-control.cjs` | 21 | teste (steal-control.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/leave-page.spec.ts` | 90 | teste: the agent stays on a page with unsaved edits, then leaves it, and a PO (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/lifecycle-connection.spec.ts` | 140 | teste: losing the server shows connection errors with diagnostics and the app (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/lifecycle-model-errors.spec.ts` | 134 | teste: model errors fail the turn with diagnostics, retry when allowed and Co (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/lifecycle-onboarding.spec.ts` | 67 | teste: a fresh profile goes through onboarding once and an onboarded profile (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/lifecycle-quit.spec.ts` | 114 | teste: quitting asks only while a turn runs, cancel keeps it running and conf (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/lifecycle-restore.spec.ts` | 143 | teste: panel tabs, sidebar layout, pins and window size survive a relaunch an (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/mode-env.ts` | 4 | teste (mode-env.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/permissions-and-unsupported-requests.spec.ts` | 132 | teste: site permission prompts reach the user, and unsupported screen capture (5 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/pinned-workspaces.spec.ts` | 166 | teste: pinned workspaces share the pinned section, support manual reordering, (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/playwright.config.ts` | 69 | teste (playwright.config.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/remote-control.spec.ts` | 63 | teste: Remote Control restore preference is independent and survives a relaun (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/run.mjs` | 32 | teste (run.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/selection-comment.spec.ts` | 59 | teste: selection actions survive a streamed transcript update (2 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/sessions-background.spec.ts` | 151 | teste: a session keeps working in the background while another is used, and s (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/sessions-lifecycle.spec.ts` | 192 | teste: sessions are created, renamed, decorated, pinned, forked, archived, re (11 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/sessions-workspaces.spec.ts` | 155 | teste: a second workspace is added through the project dialog, organised in t (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/settings-agent-defaults.spec.ts` | 200 | teste: agent defaults shape new sessions: thinking, title, subagent model and (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/settings-appearance.spec.ts` | 169 | teste: appearance, font size and language apply app-wide and survive a relaun (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/settings-hotkeys.spec.ts` | 189 | teste: hotkeys are rebound with the recorder, guarded against conflicts, pers (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/settings-providers.spec.ts` | 191 | teste: a custom provider is added, made default, survives a relaunch, renamed (10 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/sidebar-topbar-layout.spec.ts` | 251 | teste: Canary sidebar top bar (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/terminal-panel-drag.spec.ts` | 290 | teste: bottom terminal tabs reorder by drag and move live to the right panel (13 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/terminal-panel.spec.ts` | 146 | teste: the terminal panel runs commands in tabs, guards running programs and (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/terminal-quote.spec.ts` | 117 | teste: terminal output quoted into the composer reaches the model and the ter (7 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/transcript-failures.spec.ts` | 133 | teste: failed, stopped and dropped turns render their markers, resume with Co (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/transcript-history.spec.ts` | 321 | teste: a long transcript pages in earlier turns, copies as markdown, survives (14 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/transcript-markdown.spec.ts` | 169 | teste: rich markdown replies render structure, copy exact code, open links an (9 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/transcript-streaming.spec.ts` | 148 | teste: streamed replies show thinking, fold tool runs, and keep the reader in (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/turn-esc-layering.spec.ts` | 79 | teste: Esc closes the top layer first and only a double Esc stops the running (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/turn-queue.spec.ts` | 74 | teste: messages queued during a running turn run once each, in order, after i (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/turn-reconnect.spec.ts` | 120 | teste: a turn that finishes while the renderer is disconnected settles on rec (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/turn-steer-into-wait.spec.ts` | 74 | teste: a message sent during WaitFor waits in the queue until Ctrl+S steers i (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/turn-steer-then-stop.spec.ts` | 88 | teste: Stop after a steer interrupts the running build, and a reload shows ea (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/turn-steer.spec.ts` | 115 | teste: Enter steers by default with a one-time composer tip, and Mod+Enter qu (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/turn-stop-during-approval.spec.ts` | 49 | teste: stopping a turn while a command waits for approval drops the command a (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/turn-stop-then-send.spec.ts` | 99 | teste: stopping a streaming turn keeps its partial answer and the next prompt (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/undelivered-records-and-session-cleanup.spec.ts` | 182 | teste: undelivered dialog records reach the next turn once, follow the sessio (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/undetermined-and-history-leave.spec.ts` | 114 | teste: the agent recovers from a select that never answered, then leaves edit (6 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/upload-approval.spec.ts` | 129 | teste: the agent uploads files and the user approves uploads from outside the (1 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/e2e/user-answers-and-takeover.spec.ts` | 96 | teste: the user answers and declines page dialogs, then takes the browser ove (4 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/electron-builder.config.cjs` | 232 | módulo CommonJS (electron-builder.config.cjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/native/clamshell-tool/build.mjs` | 29 | módulo sem exports nomeados (build.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/native/clamshell-tool/main.c` | 41 | código nativo c (main.c) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/native/screenshot-window-list/build.mjs` | 75 | módulo sem exports nomeados (build.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/native/screenshot-window-list/macos/capture.mm` | 147 | código nativo mm (capture.mm) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/native/screenshot-window-list/macos/main.swift` | 37 | código nativo swift (main.swift) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/native/screenshot-window-list/macos/overlay.mm` | 93 | código nativo mm (overlay.mm) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/browser-aot-plugin.d.mts` | 5 | define browserValidatorModule, browserAotPlugin | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/browser-aot-plugin.mjs` | 327 | define browserValidatorModule, browserAotPlugin | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/browser-aot-registry.ts` | 31 | define schemas | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/check-prevent-sleep.mjs` | 92 | script executável (check-prevent-sleep.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/check-screenshot-editor.mjs` | 27 | módulo sem exports nomeados (check-screenshot-editor.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/check-screenshot-pin.mjs` | 26 | script executável (check-screenshot-pin.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/ci/macos-sign-cleanup.sh` | 53 | script shell (macos-sign-cleanup.sh) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/ci/macos-sign-setup.sh` | 132 | script shell (macos-sign-setup.sh) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/ci/report-main-journeys.mjs` | 173 | define TITLE, WORKFLOW, failedJourneys, nextStep (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/ci/report-main-journeys.test.mjs` | 164 | teste: reads the failing and interrupted journeys from the Playwright summary (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/ci/select-e2e-specs.mjs` | 47 | define LABEL, selectJourneys | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/ci/select-e2e-specs.test.mjs` | 101 | teste: runs every journey outside pull requests (8 casos) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/dev.mjs` | 61 | script executável (dev.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/e2e-lint-plugin.mjs` | 37 | módulo sem exports nomeados (e2e-lint-plugin.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/kimi-core-version.mjs` | 16 | define KIMI_CORE_VERSION | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/package-local-macos.sh` | 146 | script shell (package-local-macos.sh) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/raw-text-plugin.mjs` | 25 | define rawTextPlugin | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/scripts/rebuild-native.mjs` | 32 | script executável (rebuild-native.mjs) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/global.d.ts` | 4 | módulo sem exports nomeados (global.d.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/deep-link.ts` | 82 | define DEEP_LINK_SCHEME, isKnownDeepLink, extractDeepLink, registerDeepLinkScheme (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/e2e-mode.ts` | 7 | define e2eWindowMode | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/failure-dialog.ts` | 50 | define setFailureToastSender, showFailureFeedback, showFailureDialog | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/identity.ts` | 22 | define interface DesktopHostIdentity, resolveDesktopHostIdentity | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/index.ts` | 53 | script executável (index.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/launch-state.ts` | 141 | define interface LaunchRecord, launchStatePath, asLaunchRecord, evaluatePreviousLaunch (+4) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/lifecycle.ts` | 283 | define runScreenAction, main | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/permissions.ts` | 27 | define isTrustedPermissionOrigin, installPermissionHandler | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/protocol.ts` | 162 | define RENDERER_SCHEME, RENDERER_HOST, mimeFor, registerAppSchemes (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/quit-confirm.ts` | 379 | define setQuitConfirmLocale, quitConfirmStrings, hasBusySession, parseRemoteControlEnabled (+7) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/runtime-environment.ts` | 120 | define classe RuntimeEnvironmentFieldError, runtimeEnvironmentCustomizationEnabled, readRuntimeEnvironmentOverrides, writeRuntimeEnvironmentOverrides (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/screens.ts` | 258 | define dataUrl, tipo ScreenLocale, tipo ScreenAction, tipo StartupStage (+11) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/ui-state.ts` | 393 | define interface PendingSessionContinue, interface UiState, getBrowserPreferences, getBrowserDownloadsAccess (+36) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/app/uncaught-error-notice.ts` | 13 | define installUncaughtErrorNotice | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-activity.ts` | 55 | define interface BrowserActivity, browserActivityFor, browserOperationActs | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-agent-control.ts` | 36 | define browserAgentControl, setBrowserAgentControl, browserSubagentControl, setBrowserSubagentControl | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-agent-downloads.ts` | 68 | define agentDownloadFallbackDirectory, resolveAgentDownloadLocation, downloadsAccessFromError, probeDownloadsAccessSync (+4) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-annotation-script.ts` | 370 | define BROWSER_ANNOTATION_WORLD, browserAnnotationContextTrackingScript, browserAnnotationContextTargetScript, browserAnnotationPickerScript (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-annotations.ts` | 256 | define classe BrowserAnnotationAssetStore, resetBrowserAnnotationCaptures, attachBrowserAnnotationWindow, isBrowserAnnotationPicking (+8) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-automation.ts` | 935 | define classe BrowserAutomationError, attachBrowserAutomationWindow, isBrowserAutomationRenderer, handleBrowserUiResponse (+8) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-control-ownership.ts` | 186 | define classe BrowserControlError, classe BrowserControlOwnershipState, browserControlOwnership | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-control-preload.ts` | 39 | módulo sem exports nomeados (browser-control-preload.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-control.ts` | 502 | define interface BrowserActivityTarget, interface BrowserActivityHandle, onBrowserControlDownloadAction, browserControlSessionKey (+25) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-crop.ts` | 37 | define retainBrowserScreenshot, cropBrowserScreenshot | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-data.ts` | 770 | define onBrowserDownloadsChanged, flushBrowserRecords, configureBrowserDownloadsDirectory, browserAgentDownloadLocation (+29) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-debugger.ts` | 164 | define isBrowserInputActive, observeBrowserDebuggerDetach, browserDebuggerHasConsumer, browserDebuggerGeneration (+8) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-dialog-reminder.ts` | 106 | define DESKTOP_BROWSER_DIALOGS_REMINDER_VARIANT, interface BrowserDialogReminderSource, formatBrowserDialogReminder, registerDesktopBrowserDialogReminder | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-dialogs.ts` | 650 | define tipo BrowserDialogAnswerer, interface BrowserDialogResponse, interface BrowserDialogAnswer, interface BrowserDialogInput (+34) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-element-semantics.ts` | 48 | define SENSITIVE_AUTOCOMPLETE_TOKENS, browserElementSemantics | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-elements-read.ts` | 44 | define readBrowserElements | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-favicon.ts` | 39 | define loadBrowserFavicon | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-file-read-guard.ts` | 31 | define interface FileRequestDetails, blocksFileRead, withoutFileWorkers, installFileReadFallbackGuard | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-image.ts` | 18 | define encodeBrowserImage | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-input.ts` | 169 | define tipo BrowserInputGuard, tipo BrowserInputSend, classe BrowserInputError, runBrowserInput (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-link-click-script.ts` | 32 | define BROWSER_LINK_CLICK_MAX_AGE_MS, BROWSER_LINK_CLICK_QUERY_TIMEOUT_MS, browserLinkClickTrackingScript, browserLinkClickedScript | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-local-file.ts` | 65 | define classe BrowserLocalFileError, resolveLocalHtmlFileUrl, localFileAddressUrl | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-mcp-registration.ts` | 383 | define DESKTOP_BROWSER_MCP_SERVER, DESKTOP_BROWSER_REMINDER_VARIANT, DESKTOP_BROWSER_ENABLED_REMINDER, DESKTOP_BROWSER_DIRECT_REMINDER (+4) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-mcp.ts` | 334 | define DESKTOP_BROWSER_MCP_TOOL, interface DesktopBrowserMcpHandle, interface DesktopBrowserAgentControl, interface DesktopBrowserAccess (+8) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-overlay-preload.ts` | 71 | módulo sem exports nomeados (browser-overlay-preload.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-overlay.ts` | 587 | define observeBrowserOverlayOutsidePointer, isBrowserOverlayView, attachBrowserOverlayWindow, openBrowserOverlayMenu (+14) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-page-dialogs.ts` | 503 | define interface BrowserNavigationPostData, interface BrowserPageDialogOptions, browserPageOrigin, browserFileFilters (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-page.ts` | 1005 | define classe BrowserPageError, shouldRedactBrowserElementValue, BROWSER_PAGE_SCRIPT_TIMEOUT_MS, isolated (+17) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-read-cache.ts` | 39 | define classe BrowserReadError, classe BrowserReadCache, readCursor | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-receipt-image.ts` | 160 | define interface ReceiptRect, interface ReceiptCropJob, interface ReceiptBitmap, cropReceiptBitmap | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-receipt-worker.ts` | 11 | módulo sem exports nomeados (browser-receipt-worker.ts) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-receipts.ts` | 307 | define settleBrowserReceiptWritesForTest, browserReceiptWanted, captureBrowserReceipt, withBrowserReceipt (+5) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-session-store.ts` | 147 | define interface SavedBrowserPage, interface BrowserPagePersistence, isRestorableBrowserUrl, classe BrowserSessionStore | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-sites.ts` | 287 | define BROWSER_PARTITION, onBrowserPermissionUserAnswer, getBrowserPermissionRequests, waitForBrowserPermissionRequests (+13) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-subagent-control.ts` | 113 | define DESKTOP_BROWSER_SUBAGENT_RUN, DESKTOP_BROWSER_SUBAGENT_RUN_REASON, interface DesktopBrowserSubagentRun, interface BrowserSubagentAgentState (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-system-permissions.ts` | 31 | define getBrowserSystemPermissionDenials, openBrowserSystemPermissionSettings | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-text-read.ts` | 52 | define readBrowserText | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-text-script.ts` | 87 | define collectBrowserText | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-tool-output.ts` | 38 | define elementRows, formatBrowserToolResult | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-tool-schema.ts` | 217 | define interface BrowserRunToolSchema, BROWSER_RUN_TOOL_SCHEMA | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-upload-policy.ts` | 36 | define tipo BrowserUploadPermissionMode, interface BrowserUploadContext, tipo BrowserUploadDecision, fileUploadNeedsApproval | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-user-agent-sync.ts` | 133 | define interface BrowserUserAgentSync, interface BrowserUserAgentSyncOptions, baseBrowserUserAgent, syncContentsUserAgent (+1) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-user-agent.ts` | 39 | define browserHostArchitecture, electronUserAgent, defaultBrowserUserAgent, customBrowserUserAgent (+2) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-view.ts` | 2840 | define interface BrowserEntrySnapshot, setBrowserPagePersistence, setLocalPagesExtraPrivileges, setLocalPagesPolicy (+52) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-wait-script.ts` | 57 | define inspectBrowserCondition | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/browser-wait.ts` | 85 | define classe BrowserWaitError, waitForBrowserCondition | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/downloads.ts` | 64 | define interface DownloadDeps, installDownloadHandler, setAutomaticDownloadPath | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/browser/local-pages-policy.ts` | 97 | define UNSAFE_LOCAL_PAGES_ENV, FUSE_READ_TIMEOUT_MS, electronFuseBinary, fileProtocolPrivilegesDisabled (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/collector.ts` | 429 | define withTimeout, describeDisplay, gpuFeatureSummary, summarizeGpuInfo (+10) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/crash-reporter.ts` | 22 | define startCrashReporter | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/diagnostics-export.ts` | 264 | define interface DiagnosticsEntry, collectDiagnosticsEntries, writeDiagnosticsZip, diagnosticsFileName (+3) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/incidents.ts` | 77 | define interface IncidentInput, incidentFileName, serializeIncident, writeIncident | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/log-retention.ts` | 157 | define DIAGNOSTICS_RETENTION_MS, MAX_INCIDENT_FILES, MAX_CRASH_DUMPS, MAX_CRASH_DUMP_BYTES (+7) | `apps/p2` | fora de escopo: superfície de app |
| `apps/desktop/src/main/diagnostics/log.ts` | 379 | define MAX_ROTATED_LOGS, MAIN_LOG_FILE, INCIDENTS_DIR, CRASH_DUMPS_DIR (+26) | `apps/p2` | fora de escopo: superfície de app |
