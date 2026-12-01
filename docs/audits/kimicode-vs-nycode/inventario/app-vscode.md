# Inventário: app-vscode

Raiz `apps/vscode` (app), 170 arquivos, 29416 linhas.

| Arquivo | Linhas | Papel | Dono no nycode | Status |
|---|---:|---|---|---|
| `apps/vscode/.vscode-test.mjs` | 5 | config de build/teste (.vscode-test.mjs) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/extension-host-smoke.d.mts` | 16 | define interface ExtensionHostSmokeOptions, interface ExtensionHostSmokeResult, runExtensionHostSmoke | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/extension-host-smoke.mjs` | 177 | define runExtensionHostSmoke | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/local-cli.mjs` | 47 | define resolveLocalCli, runLocalCli | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/ovsx-publish.mjs` | 51 | script executável (ovsx-publish.mjs) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/prepare-dev.mjs` | 83 | define prepareDevEnvironment | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/publish-args.mjs` | 54 | define parsePublishArguments, publishUsage | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/vsix-package.mjs` | 139 | script executável (vsix-package.mjs) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/vsix-publish.mjs` | 44 | script executável (vsix-publish.mjs) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/vsix-targets.mjs` | 45 | define VSIX_TARGETS, extensionRoot, defaultVsixOutputDir, vsixFileName (+3) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/vsix-verify.mjs` | 485 | define verifyVsix, auditExtractedVsix | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/watch-extension.mjs` | 94 | script executável (watch-extension.mjs) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/scripts/zip.mjs` | 122 | define extractZip | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/shared/bridge.ts` | 314 | define Methods, tipo RpcMethod, interface RpcMessage, interface RpcResult (+3) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/shared/errors.ts` | 102 | define PREFLIGHT_CODES, ERROR_MESSAGES, classifyError, getUserMessage (+2) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/shared/fork-turn-index.ts` | 44 | define getForkTurnIndex | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/shared/legacy-sdk.ts` | 223 | define tipo ApprovalResponse, tipo ContentPart, interface BriefBlock, interface DiffBlock (+30) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/shared/types.ts` | 62 | define interface SessionConfig, interface ProjectFile, interface FileChange, interface ExtensionConfig (+5) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/shared/utils.ts` | 3 | define cleanSystemTags | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/KimiWebviewProvider.ts` | 179 | define classe KimiWebviewProvider | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/bridge-handler.ts` | 342 | define classe BridgeHandler | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/config/vscode-settings.ts` | 64 | define VSCodeSettings, onSettingsChange | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/extension.ts` | 287 | define activate, deactivate | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/auth.handler.ts` | 87 | define authHandlers | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/chat.handler.ts` | 221 | define chatHandlers | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/config.handler.ts` | 187 | define configHandlers, toWebviewConfig | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/file.handler.ts` | 243 | define fileHandlers | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/index.ts` | 20 | define handlers | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/mcp.handler.ts` | 312 | define mcpHandlers | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/session.handler.ts` | 271 | define sessionHandlers | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/slash-command.ts` | 320 | define interface HostSlashCommand, parseHostSlashCommand, runHostSlashCommand | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/types.ts` | 41 | define tipo BroadcastFn, tipo ReloadWebviewFn, tipo ShowLogsFn, interface HandlerContext (+1) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/handlers/workspace.handler.ts` | 43 | define workspaceHandlers | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/managers/baseline.manager.ts` | 859 | define interface BaselineSession, classe BaselineError, classe BaselineManager | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/managers/file.manager.ts` | 168 | define tipo BroadcastFn, classe FileManager | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/migration/index.ts` | 1 | barrel: reexporta legacy-migration.manager | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/migration/legacy-migration.manager.ts` | 680 | define tipo LegacyMigrationSourceOrigin, tipo LegacyMigrationWarningCode, interface LegacyMigrationWarning, interface LegacyMigrationReauthItem (+11) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/raw-modules.d.ts` | 4 | módulo sem exports nomeados (raw-modules.d.ts) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/runtime/event-adapter.ts` | 463 | define interface AdapterTokenUsage, interface SubagentParent, interface EventAdapterState, interface AdaptedToolCallPartEvent (+7) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/runtime/kimi-runtime.ts` | 327 | define interface KimiRuntimeOptions, interface OpenSessionOptions, classe KimiRuntime, normalizeEffort | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/runtime/legacy-approval.ts` | 66 | define LEGACY_APPROVAL_METADATA_KEY, interface LegacyApprovalFlags, readLegacyApprovalFlags, readMigratedLegacyApprovalFlags (+3) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/runtime/model-catalog-refresh.ts` | 83 | define interface ModelCatalogRefreshOptions, startModelCatalogRefresh | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/runtime/replay-adapter.ts` | 645 | define replaySessionToWebviewEvents, replayToWebviewEvents, replayRecordTurnCount | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/runtime/reverse-rpc.ts` | 97 | define tipo ReverseRpcEvent, classe ReverseRpcController | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/runtime/session-runtime.ts` | 615 | define tipo RuntimeBroadcast, interface SessionRuntimeOptions, interface PromptResult, classe SessionRuntime (+1) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/runtime/tool-display.ts` | 75 | define describeToolDisplay, toLegacyDisplay | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/telemetry.ts` | 85 | define interface ExtensionTelemetryOptions, activateExtensionTelemetry, deactivateExtensionTelemetry | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/utils/context.ts` | 9 | define updateLoginContext | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/utils/fs-path.ts` | 25 | define relativeFsPath, areSameFsPath, isFsPathInsideOrEqual | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/utils/hook-parts.ts` | 21 | define isUserPromptSubmitHookPart, withoutUserPromptSubmitHookParts, hookResultBody | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/utils/region.ts` | 55 | define interface ExtensionRegionOptions, readPersistedKimiOAuthRef, resolveExtensionRegion, resetExtensionRegionCache | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/utils/session-context.ts` | 230 | define buildExportMarkdown, stringifyContextHistory, isImportableTextFile, isSensitiveFile | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/utils/string.ts` | 17 | define buildCaseInsensitiveGlobLiteral | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/src/utils/workspace-path.ts` | 167 | define interface WorkspacePath, workDirUriFromPath, resolveWorkspacePath, relativeWorkspacePath (+2) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/app-init.test.ts` | 74 | teste: resolveAppView (8 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/baseline.manager.test.ts` | 406 | teste: file baselines (capture, compare, keep, and undo); legacy baselines (fallback, tombstones, and fork isolation) (29 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/bridge-handler.test.ts` | 715 | teste: Engine startup; Webview RPC boundary (validates requests before host dispatc (28 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/event-adapter.test.ts` | 580 | teste: event adapter (projects SDK events into the legacy Webview c (21 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/extension-host-smoke.test.ts` | 97 | teste: installed VSIX Extension Host smoke (3 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/extension-host/index.cjs` | 107 | módulo sem exports nomeados (index.cjs) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/fake-provider-harness.test.ts` | 94 | teste: e2e: fake provider harness (2 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/fake-provider-harness.ts` | 265 | define interface FakeProviderRequest, interface FakeProviderReply, tipo FakeProviderRouteHandler, interface FakeProviderHarness (+2) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/fork-turn-index.test.ts` | 66 | teste: fork turn index (3 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/kimi-harness.integration.test.ts` | 1455 | teste: VS Code Kimi harness integration (shares one in-process SDK (51 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/kimi-runtime.test.ts` | 1051 | teste: Model catalog refresh; Kimi runtime (owns shared SDK sessions for Webviews) (40 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/legacy-migration.manager.test.ts` | 494 | teste: legacy migration manager (discovery and migration coordinati (24 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/replay-adapter.test.ts` | 653 | teste: replay adapter (renders the public SDK resume state for the (23 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/replay-resume.integration.test.ts` | 328 | teste: VS Code replay from a public Node SDK resume state (2 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/session-runtime.test.ts` | 814 | teste: session runtime (adapts one SDK session for subscribed Webvi (26 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/settings-store.test.ts` | 585 | teste: Webview model settings persistence; Webview model metadata (29 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/telemetry.test.ts` | 220 | teste: extension telemetry composition root (10 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/vsix-package.test.ts` | 267 | teste: VSIX package CLI (target planning and validation); VSIX verifier CLI (package contract and failure details) (12 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/webview/QuestionDialog.test.tsx` | 378 | teste: QuestionDialog (12 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/webview/app-init.test.tsx` | 151 | teste: useAppInit model catalog events (4 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/webview/mention-insert.test.ts` | 51 | teste: computeMentionInsert (4 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/webview/mention-match.test.ts` | 56 | teste: mentionMatchSpans (7 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/webview/setup.ts` | 6 | módulo sem exports nomeados (setup.ts) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/webview/useDebouncedValue.test.ts` | 38 | teste: useDebouncedValue (4 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/webview/useFilePicker.test.tsx` | 218 | teste: enabled gating; search (13 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/test/workspace-paths.test.ts` | 452 | teste: Webview workspace paths (selected-directory containment); native workspace path comparison (Windows drive and UNC sema (15 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/tsdown.config.ts` | 50 | config de build/teste (tsdown.config.ts) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/vitest.config.ts` | 8 | config de build/teste (vitest.config.ts) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/vitest.projects.ts` | 34 | define vscodeProjects | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/App.tsx` | 142 | define App | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ActionMenu.tsx` | 149 | define ActionMenu | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ApprovalDialog.tsx` | 81 | define ApprovalDialog | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/BottomToolbar.tsx` | 92 | define BottomToolbar | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ChatArea.tsx` | 64 | define ChatArea | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ChatMessage.tsx` | 334 | define ChatMessage | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ChatStatus.tsx` | 117 | define TokenInfo, ChatStatus | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/CompactionCard.tsx` | 23 | define CompactionCard | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ConfigErrorScreen.tsx` | 185 | define ConfigErrorScreen | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/CopyButton.tsx` | 45 | define CopyButton | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/DisplayBlocks.tsx` | 226 | define DiffBlockView, TodoBlockView, BriefBlockView, ShellBlockView (+2) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/FileChangesPanel.tsx` | 183 | define FileChangesPanel | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/FilePickerMenu.tsx` | 132 | define interface FileItem, FilePickerMenu | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/Header.tsx` | 106 | define Header | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/InlineError.tsx` | 35 | define InlineError | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/KimiLogo.tsx` | 11 | define KimiLogo | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/KimiMascot.tsx` | 29 | define KimiMascot | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/LoginScreen.tsx` | 192 | define LoginScreen | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/MCPServersModal.tsx` | 595 | define MCPServersModal | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/Markdown.tsx` | 268 | define FileLink, Markdown | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/MediaPreviewModal.tsx` | 94 | define ImagePlaceholder, ImageLoadFail, interface StreamImagePreviewProps, StreamImagePreview (+1) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/MediaThumbnail.tsx` | 64 | define MediaThumbnail | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/PlanCard.tsx` | 30 | define PlanCard | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/PlanModeButton.tsx` | 32 | define PlanModeButton | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/QuestionDialog.tsx` | 232 | define QuestionDialog | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/QueuedMessagesPanel.tsx` | 109 | define QueuedMessagesPanel | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/SessionList.tsx` | 233 | define SessionList | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/SlashCommandMenu.tsx` | 85 | define SlashCommandMenu | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/StreamingConfirmDialog.tsx` | 59 | define StreamingConfirmDialog | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ThinkingBlock.tsx` | 63 | define ThinkingBlock | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ThinkingButton.tsx` | 78 | define ThinkingButton | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ToolRenderers.tsx` | 447 | define ToolCallCard | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/WelcomeScreen.tsx` | 20 | define WelcomeScreen | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/WorkDirModal.tsx` | 133 | define WorkDirModal | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/hooks/useExtensionImageUrl.ts` | 14 | define useExtensionImageUrl | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/index.ts` | 26 | barrel: reexporta Header, SessionList, WelcomeScreen, ChatMessage (+22) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/inputarea/InputArea.tsx` | 479 | define InputArea | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/inputarea/hooks/useClickOutside.ts` | 20 | define useClickOutside | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/inputarea/hooks/useFilePicker.tsx` | 147 | define interface FileItem, useFilePicker | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/inputarea/hooks/useInputHistory.ts` | 67 | define useInputHistory | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/inputarea/hooks/useMediaUpload.ts` | 161 | define useMediaUpload | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/inputarea/hooks/useSlashMenu.ts` | 113 | define findActiveToken, useSlashMenu | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/inputarea/utils.ts` | 29 | define computeMentionInsert | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/accordion.tsx` | 49 | módulo sem exports nomeados (accordion.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/alert-dialog.tsx` | 153 | módulo sem exports nomeados (alert-dialog.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/badge.tsx` | 33 | módulo sem exports nomeados (badge.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/button.tsx` | 54 | módulo sem exports nomeados (button.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/card.tsx` | 52 | módulo sem exports nomeados (card.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/checkbox.tsx` | 24 | módulo sem exports nomeados (checkbox.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/combobox.tsx` | 216 | módulo sem exports nomeados (combobox.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/command.tsx` | 109 | módulo sem exports nomeados (command.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/context-menu.tsx` | 201 | módulo sem exports nomeados (context-menu.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/dialog.tsx` | 110 | módulo sem exports nomeados (dialog.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/dropdown-menu.tsx` | 196 | módulo sem exports nomeados (dropdown-menu.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/field.tsx` | 153 | módulo sem exports nomeados (field.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/input-group.tsx` | 114 | módulo sem exports nomeados (input-group.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/input.tsx` | 19 | módulo sem exports nomeados (input.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/label.tsx` | 21 | módulo sem exports nomeados (label.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/popover.tsx` | 47 | módulo sem exports nomeados (popover.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/scroll-area.tsx` | 40 | módulo sem exports nomeados (scroll-area.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/select.tsx` | 129 | módulo sem exports nomeados (select.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/separator.tsx` | 21 | módulo sem exports nomeados (separator.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/sonner.tsx` | 23 | módulo sem exports nomeados (sonner.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/switch.tsx` | 36 | módulo sem exports nomeados (switch.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/tabs.tsx` | 54 | módulo sem exports nomeados (tabs.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/textarea.tsx` | 18 | módulo sem exports nomeados (textarea.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/components/ui/tooltip.tsx` | 41 | módulo sem exports nomeados (tooltip.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/hooks/useAppInit.ts` | 166 | define tipo AppStatus, tipo ConfigErrorStatus, tipo AppViewResolution, resolveAppView (+2) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/hooks/useDebouncedValue.ts` | 20 | define useDebouncedValue | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/hooks/useWelcomeHint.tsx` | 129 | define interface WelcomeHint, useWelcomeHint | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/lib/content.ts` | 59 | define Content | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/lib/media-utils.ts` | 179 | define tipo MediaType, getMediaType, getMediaTypeFromSrc, getMediaTypeFromDataUri (+5) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/lib/mention-match.ts` | 43 | define interface MentionMatchSpan, mentionMatchSpans | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/lib/text-enrichment.ts` | 143 | define tipo Segment, extractPaths, parseSegments, parseColorSegments (+3) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/lib/utils.ts` | 6 | define cn | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/main.tsx` | 31 | módulo sem exports nomeados (main.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/services/bridge.ts` | 300 | define bridge | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/services/config.ts` | 26 | define IMAGE_CONFIG, IMAGE_EXTENSIONS, VIDEO_CONFIG, VIDEO_EXTENSIONS (+2) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/services/index.ts` | 3 | barrel: reexporta bridge, recommended-mcp | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/services/recommended-mcp.ts` | 46 | define interface RecommendedMCPServer, RECOMMENDED_MCP_SERVERS, recommendedToConfig | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/stores/approval.store.ts` | 41 | define interface ApprovalRequest, useApprovalStore | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/stores/chat.store.ts` | 477 | define interface UIToolCall, interface UIStep, interface InlineError, tipo UIStepItem (+8) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/stores/event-handlers.ts` | 566 | define processEvent | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/stores/index.ts` | 20 | barrel: reexporta chat.store, settings.store, settings.store, approval.store | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/stores/settings.store.ts` | 333 | define DEFAULT_EXTENSION_CONFIG, getModelThinkingMode, providerDisplayName, interface ModelProviderGroup (+9) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/src/vite-env.d.ts` | 1 | módulo sem exports nomeados (vite-env.d.ts) | sem equivalente | fora de escopo: superfície de app |
| `apps/vscode/webview-ui/vite.config.ts` | 38 | config de build/teste (vite.config.ts) | sem equivalente | fora de escopo: superfície de app |
