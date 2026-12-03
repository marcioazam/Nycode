# Inventário: app-vis

Raiz `apps/vis` (app), 108 arquivos, 14961 linhas.

| Arquivo | Linhas | Papel | Dono no Nycode | Status |
|---|---:|---|---|---|
| `apps/vis/scripts/copy-web-dist.mjs` | 23 | script executável (copy-web-dist.mjs) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/scripts/dev.mjs` | 66 | script executável (dev.mjs) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/app.ts` | 150 | define interface CreateAppOptions, createApp | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/config.ts` | 56 | define resolveKimiCodeHome, resolvePort, resolveHost, isLoopbackHost (+3) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/index.ts` | 21 | módulo sem exports nomeados (index.ts) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/agent-record-types.ts` | 369 | define interface ContextUpdateTokenCountRecord, interface MicroCompactionApplyRecord, interface StaleGuardRecordedRecord, interface StaleGuardClearedRecord (+22) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/agent-tree.ts` | 39 | define interface AgentNode, buildAgentTree, compareAgentIds | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/blob-resolver.ts` | 92 | define resolveBlobRefUrl, rehydrateWireEntries, isSafeBlobHash | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/context-projector.ts` | 606 | define interface ProjectedMessage, interface UsageTotals, interface ConfigSnapshot, interface GoalSnapshot (+2) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/cron-store.ts` | 93 | define isSafeCronId, listCronTasks | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/import-store.ts` | 150 | define isImportId, importedRootOf, importedDirOf, importSessionZip (+3) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/log-reader.ts` | 95 | define interface LogReadResult, discoverLogFiles, readLogs, parseLogLine | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/reveal.ts` | 36 | define interface RevealCommand, revealCommandFor, revealInOs | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/session-store.ts` | 382 | define isSafeAgentId, listSessions, readSessionDetail | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/task-store.ts` | 356 | define isSafeTaskId, listBackgroundTasks, interface TaskOutputMetadata, taskOutputMetadata (+3) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/web-asset.ts` | 13 | define interface WebAsset, serveWebAsset | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/wire-reader.ts` | 153 | define interface WireReadResult, readAgentWire | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/lib/zip-import.ts` | 107 | define interface ExtractOptions, classe ZipImportError, resolveSafeTarget, extractZip | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/blobs.ts` | 45 | define blobsRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/context.ts` | 52 | define contextRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/cron.ts` | 29 | define cronRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/imports.ts` | 42 | define importsRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/logs.ts` | 42 | define logsRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/session-detail.ts` | 14 | define sessionDetailRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/sessions.ts` | 36 | define sessionsRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/subagents.ts` | 17 | define subagentsRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/tasks.ts` | 91 | define tasksRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/routes/wire.ts` | 48 | define wireRoute | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/start.ts` | 45 | define interface StartVisServerOptions, interface StartedVisServer, startVisServer | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/src/startup-banner.ts` | 16 | define interface StartupBannerOptions, formatStartupBanner | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/fixtures/build.ts` | 37 | define buildSessionFixture | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/agent-tree.test.ts` | 85 | teste: agent-tree (7 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/blob-resolver.test.ts` | 140 | teste: blob-resolver; resolveBlobRefUrl (10 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/config.test.ts` | 20 | teste: hostForUrl (4 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/context-projector.test.ts` | 1134 | teste: context-projector (54 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/cron-store.test.ts` | 144 | teste: cron-store (8 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/import-store.test.ts` | 109 | teste: import-store; resolveSafeTarget (zip-slip guard) (6 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/log-reader.test.ts` | 35 | teste: parseLogLine (3 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/reveal.test.ts` | 29 | teste: reveal (3 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/session-store.test.ts` | 432 | teste: session-store (23 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/start.test.ts` | 40 | teste: startVisServer (2 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/task-store.test.ts` | 349 | teste: task-store (13 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/lib/wire-reader.test.ts` | 240 | teste: wire-reader (7 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/routes/blobs.test.ts` | 93 | teste: blobs route (7 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/routes/context.test.ts` | 145 | teste: context route (5 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/routes/cron.test.ts` | 48 | teste: cron route (3 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/routes/imports.test.ts` | 145 | teste: imports + logs routes (8 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/routes/logs.test.ts` | 74 | teste: logs route (local sessions) (4 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/test/routes/tasks.test.ts` | 139 | teste: tasks route (8 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/tsdown.config.ts` | 14 | config de build/teste (tsdown.config.ts) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/server/vitest.config.ts` | 8 | config de build/teste (vitest.config.ts) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/App.tsx` | 20 | define App | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/api.ts` | 156 | define api | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/analysis/TimelineTab.tsx` | 371 | define TimelineTab | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/context/ClearRibbon.tsx` | 17 | define ClearRibbon | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/context/CompactionRibbon.tsx` | 41 | define CompactionRibbon | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/context/ContextTab.tsx` | 311 | define ContextTab | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/context/MessageBubble.tsx` | 251 | define MessageBubble | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/context/UndoRibbon.tsx` | 19 | define UndoRibbon | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/layout/AppShell.tsx` | 140 | define AppShell | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/layout/TabBar.tsx` | 56 | define interface TabSpec, TabBar, useActiveTab | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/logs/LogsTab.tsx` | 187 | define LogsTab | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/sessions/SessionCard.tsx` | 120 | define SessionCard | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/sessions/SessionFilter.tsx` | 145 | define SessionFilter | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/sessions/SessionRail.tsx` | 177 | define tipo SessionSortKey, tipo HealthFilter, tipo SourceFilter, SessionRail | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/shared/CopyButton.tsx` | 28 | define CopyButton | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/shared/Drawer.tsx` | 50 | define Drawer | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/shared/ImagePreview.tsx` | 76 | define ImagePreview | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/shared/JsonViewer.tsx` | 193 | define JsonViewer | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/shared/Pill.tsx` | 78 | define tipo PillTone, Pill | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/shared/SizePreview.tsx` | 51 | define SizePreview, formatBytes | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/shared/ZipDropOverlay.tsx` | 93 | define isZipFile, ZipDropOverlay | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/state/StateTab.tsx` | 215 | define StateTab | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/subagents/SubagentNode.tsx` | 80 | define SubagentNode | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/subagents/SubagentTree.tsx` | 24 | define SubagentTree | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/subagents/SubagentsTab.tsx` | 28 | define SubagentsTab | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/tasks/CronTab.tsx` | 92 | define CronTab | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/tasks/TasksTab.tsx` | 263 | define TasksTab | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/wire/IssuesDrawer.tsx` | 144 | define IssuesDrawer | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/wire/TypeBadge.tsx` | 20 | define TypeBadge | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/wire/WireHeadline.tsx` | 13 | define renderHeadline | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/wire/WireRow.tsx` | 183 | define interface PairHint, WireRow | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/wire/WireRowDetail.tsx` | 91 | define WireRowDetail | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/wire/WireTab.tsx` | 303 | define WireTab | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/wire/parts.tsx` | 426 | define interface HeadlineRender, truncate, firstText, loopEventSummary (+7) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/components/wire/renderers.tsx` | 1577 | define tipo RecordType, interface WireRenderer, WIRE_RENDERERS, rendererFor | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/hooks/useContext.ts` | 14 | define useContext | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/hooks/useSession.ts` | 42 | define useSessions, useSession, useDeleteSession, useImportZip | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/hooks/useSubagents.ts` | 10 | define useAgentTree | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/hooks/useTasks.ts` | 27 | define useTasks, useCron, useLogs | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/hooks/useTheme.ts` | 69 | define tipo ThemeChoice, tipo ResolvedTheme, useTheme | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/hooks/useWire.ts` | 14 | define useWire | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/lib/analysis.ts` | 582 | define interface ContentSummary, interface ToolCallNode, interface StepNode, interface TurnNode (+8) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/lib/issues.ts` | 212 | define tipo IssueSeverity, tipo IssueKind, interface Issue, computeIssues (+1) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/main.tsx` | 30 | módulo sem exports nomeados (main.tsx) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/pages/SessionDetailPage.tsx` | 168 | define SessionDetailPage | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/pages/SessionListPage.tsx` | 35 | define SessionListPage | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/pages/SubagentDetailPage.tsx` | 133 | define SubagentDetailPage | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/types.ts` | 64 | define interface DeleteSessionResponse, interface ContextResponse | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/src/util/time.ts` | 53 | define parseTimestamp, formatRelativeTime, formatAbsoluteTime, formatWallClock (+2) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/test/analysis.test.ts` | 230 | teste: analyzeWire (10 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/test/api.test.ts` | 39 | teste: vis web api auth token handling (1 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/test/issues.test.ts` | 36 | teste: computeIssues — runtime error categories (1 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/test/renderers.test.ts` | 340 | teste: wire renderers (8 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/test/time.test.ts` | 11 | teste: parseTimestamp (1 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/test/zip-drop.test.ts` | 21 | teste: isZipFile (3 casos) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/vite.config.ts` | 39 | config de build/teste (vite.config.ts) | sem equivalente | fora de escopo: superfície de app |
| `apps/vis/web/vitest.config.ts` | 9 | config de build/teste (vitest.config.ts) | sem equivalente | fora de escopo: superfície de app |
