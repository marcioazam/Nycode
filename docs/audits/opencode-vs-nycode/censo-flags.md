# Flags `OPENCODE_*` (161)

Extraídas pelo censo (`/tmp/oc-census.py`) e localizadas com `rg -m1` fora de testes. Categoria: H = afeta prompt,
loop ou tokens; I = infraestrutura/config; T = só teste. Nenhuma flag nova muda o veredito da auditoria: a única H já está
na matriz (linha 13).
Contagem: {'T': 31, 'I': 129, 'H': 1}.

| Flag | Primeiro uso (fora de testes) | Categoria |
|---|---|---|
| `OPENCODE_ACP_TEST_BIN` | `packages/cli-rs/parity/acp/run.ts:7` | T: teste |
| `OPENCODE_API_KEY` | `packages/core/src/plugin/provider/opencode.ts:484` | I: catálogo/credencial (R35) |
| `OPENCODE_APPLE_TOUCH_ICON` | `packages/app/vite.icons.ts:61` | I: build, release, desktop ou UI |
| `OPENCODE_APP_ARCHIVE` | `packages/cli/script/build-node.ts:35` | I: build, release, desktop ou UI |
| `OPENCODE_ARTIFACT` | `packages/cli/script/build.ts:228` | I: build, release, desktop ou UI |
| `OPENCODE_BIN` | `services/site/script/assets/README.md:55` | I: build, release, desktop ou UI |
| `OPENCODE_BIN_PATH` | `packages/cli/bin/opencode.cjs:33` | I: build, release, desktop ou UI |
| `OPENCODE_BUN` | `packages/cli-rs/crates/plugin/src/pipe/mod.rs:141` | I: build, release, desktop ou UI |
| `OPENCODE_CALLER` | só em testes | T: teste |
| `OPENCODE_CHANNEL` | `.github/workflows/release.yml:112` | I: build, release, desktop ou UI |
| `OPENCODE_CLAUDE_PATH` | `packages/core/src/plugin/provider/claude-agent/claude/io.ts:23` | I: configuração e caminhos |
| `OPENCODE_CLIENT` | `packages/desktop/src/main/lifecycle/environment.ts:56` | I: build, release, desktop ou UI |
| `OPENCODE_CLI_CONFIG_CONTENT` | `services/site/src/docs/content/cli/config.mdx:41` | I: build, release, desktop ou UI |
| `OPENCODE_CLI_DIST` | só em testes | T: teste |
| `OPENCODE_CLI_NAME` | `packages/cli/script/build.ts:226` | I: configuração e caminhos |
| `OPENCODE_CONFIG` | `packages/cli/src/server-process.ts:39` | I: configuração e caminhos |
| `OPENCODE_CONFIG_CONTENT` | `packages/core/script/test.ts:32` | I: configuração e caminhos |
| `OPENCODE_CONFIG_DIR` | `services/site/src/docs/v1/content/ja/cli.mdx:533` | I: build, release, desktop ou UI |
| `OPENCODE_CONFIG_PROJECT_DISABLE` | `packages/cli/src/server-process.ts:125` | I: configuração e caminhos |
| `OPENCODE_DESKTOP_APP` | `.github/workflows/release.yml:406` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_CLI_DEV` | `packages/desktop/script/dev.ts:74` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_DISABLE_PROTOCOL_REGISTRATION` | `packages/desktop/perf/startup.bench.ts:73` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_HEAP_DIRECTORY` | `packages/gui-plugins/src/debug/contract.ts:29` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_HEAP_INCLUDE_SERVER` | `packages/gui-plugins/src/debug/signal.ts:12` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_ISOLATED_SERVER` | `packages/desktop/script/dev.ts:33` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_MEMORY_LOG` | `packages/desktop/src/main/lifecycle/configure.ts:50` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_REMOTE_DEBUGGING_PORT` | `packages/desktop/script/dev.ts:228` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_REUSE_SERVER` | `packages/desktop/script/dev.ts:68` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_REUSE_SERVICE_FILE` | `packages/desktop/script/dev.ts:222` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_SERVER_CHANNEL` | `packages/desktop/script/dev.ts:32` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_TEST_ROOT` | `packages/desktop/script/dev.ts:189` | T: teste |
| `OPENCODE_DESKTOP_USER_DATA` | `packages/desktop/script/dev.ts:189` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_WSL_CLI_BUILD` | `packages/desktop/script/dev.ts:84` | I: build, release, desktop ou UI |
| `OPENCODE_DESKTOP_WSL_CLI_OUTPUT` | `packages/desktop/script/dev.ts:85` | I: build, release, desktop ou UI |
| `OPENCODE_DEV` | `script/drive/subagent-eviction.ts:14` | I: build, release, desktop ou UI |
| `OPENCODE_DIGESTS` | `.github/release/download/action.yml:25` | I: build, release, desktop ou UI |
| `OPENCODE_DIR` | `packages/cli-rs/crates/plugin/src/pipe/mod.rs:273` | I: build, release, desktop ou UI |
| `OPENCODE_DIRECTORY` | `packages/cli-rs/crates/plugin/src/pipe/mod.rs:273` | I: build, release, desktop ou UI |
| `OPENCODE_DIRECT_TRACE` | `packages/cli/src/mini-host.ts:50` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_DISABLE_AUTOUPDATE` | `packages/cli-rs/parity/cli/client.ts:94` | I: build, release, desktop ou UI |
| `OPENCODE_DISABLE_CHANNEL_DB` | `packages/cli/src/database-path.ts:8` | I: build, release, desktop ou UI |
| `OPENCODE_DISABLE_CLAUDE_CODE` | `packages/cli/src/server-process.ts:129` | I: compat. Claude Code (R27) |
| `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT` | `packages/cli/src/server-process.ts:138` | I: compat. Claude Code (R27) |
| `OPENCODE_DISABLE_CLAUDE_CODE_SKILLS` | `packages/cli/src/server-process.ts:130` | I: compat. Claude Code (R27) |
| `OPENCODE_DISABLE_EMBEDDED_WEB_UI` | `packages/desktop/src/main/lifecycle/configure.ts:23` | I: build, release, desktop ou UI |
| `OPENCODE_DISABLE_FFF` | `packages/cli/src/server-process.ts:147` | I: configuração e caminhos |
| `OPENCODE_DISABLE_FILEWATCHER` | `packages/cli/src/server-process.ts:145` | I: configuração e caminhos |
| `OPENCODE_DISABLE_FREE_MODELS` | `packages/core/src/plugin/provider/opencode.ts:194` | I: catálogo/credencial (R35) |
| `OPENCODE_DISABLE_MODELS_FETCH` | `packages/cli/script/catalog-smoke.ts:23` | I: catálogo/credencial (R35) |
| `OPENCODE_DISABLE_PROJECT_CONFIG` | `packages/cli/src/server-process.ts:125` | I: configuração e caminhos |
| `OPENCODE_DRIVE` | `script/drive/subagent-eviction.ts:9` | I: build, release, desktop ou UI |
| `OPENCODE_DRIVE_DB` | `script/drive/subagent-eviction.ts:9` | I: build, release, desktop ou UI |
| `OPENCODE_DRIVE_NOW` | `packages/cli-rs/parity/sim/clock.ts:2` | I: build, release, desktop ou UI |
| `OPENCODE_DRIVE_RENDERER` | `packages/simulation/src/frontend/simulation.ts:10` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_DRY_RUN` | `.github/release/lib.sh:5` | I: build, release, desktop ou UI |
| `OPENCODE_EDITOR_SSE_PORT` | `packages/tui/src/context/editor.ts:117` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_EXPERIMENTAL_DISABLE_FILEWATCHER` | `.github/workflows/check-test.yml:131` | I: build, release, desktop ou UI |
| `OPENCODE_EXPERIMENTAL_FILEWATCHER` | `packages/desktop/src/main/lifecycle/environment.ts:55` | I: build, release, desktop ou UI |
| `OPENCODE_EXPERIMENTAL_ICON_DISCOVERY` | `packages/desktop/src/main/lifecycle/environment.ts:54` | I: build, release, desktop ou UI |
| `OPENCODE_FAST_BOOT` | `packages/tui/src/app.tsx:387` | I: configuração e caminhos |
| `OPENCODE_FAVICON` | `packages/app/index.html:11` | I: build, release, desktop ou UI |
| `OPENCODE_FFF_FFI` | `packages/cli/vite.node.config.ts:82` | I: configuração e caminhos |
| `OPENCODE_FFF_FFI_PATH` | `packages/cli/vite.node.config.ts:241` | I: configuração e caminhos |
| `OPENCODE_FILEWATCHER_DISABLE` | `packages/cli/src/server-process.ts:145` | I: configuração e caminhos |
| `OPENCODE_FLAGS` | `packages/cli/src/commands/handlers/machine/common.ts:106` | I: configuração e caminhos |
| `OPENCODE_GITLAB_AUTH_CLIENT_ID` | `packages/core/src/plugin/provider/gitlab.ts:28` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_GIT_BASH_PATH` | `packages/cli/src/server-process.ts:142` | I: configuração e caminhos |
| `OPENCODE_HIGHLIGHTS` | `packages/cli/src/version.ts:26` | I: build, release, desktop ou UI |
| `OPENCODE_INSTALLER_TEST_ROOT` | só em testes | T: teste |
| `OPENCODE_JS_HOST_OWNER` | `packages/cli-rs/crates/plugin/src/pipe/child.rs:736` | I: build, release, desktop ou UI |
| `OPENCODE_JS_HOST_TRACE` | `packages/cli-rs/crates/plugin/src/pipe/host.ts:103` | I: build, release, desktop ou UI |
| `OPENCODE_LIBC` | `packages/cli/script/build.ts:230` | I: build, release, desktop ou UI |
| `OPENCODE_LIVE` | `packages/cli-rs/crates/api/src/events.rs:728` | I: build, release, desktop ou UI |
| `OPENCODE_LIVE_SESSIONS` | `packages/cli-rs/crates/api/tests/all/live.rs:5` | I: build, release, desktop ou UI |
| `OPENCODE_LOADED_PATH__` | `packages/session-ui/src/tools/tool-renderer.tsx:1632` | I: configuração e caminhos |
| `OPENCODE_LOADED_SKILL__` | `packages/session-ui/src/timeline-next/tools/context-group.tsx:466` | I: configuração e caminhos |
| `OPENCODE_LOCAL` | `packages/cli/src/version.ts:28` | I: configuração e caminhos |
| `OPENCODE_LOG_LEVEL` | `packages/util/src/observability/logging.ts:165` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_LUAU_TEST_CHILD` | `packages/cli-rs/crates/plugin/src/luau/tests.rs:353` | T: teste |
| `OPENCODE_MODELS` | `.github/workflows/release.yml:193` | I: build, release, desktop ou UI |
| `OPENCODE_MODELS_PATH` | `packages/core/src/models-dev/v1.ts:3` | I: catálogo/credencial (R35) |
| `OPENCODE_MODELS_SNAPSHOT` | `packages/cli/script/catalog-smoke.ts:7` | I: catálogo/credencial (R35) |
| `OPENCODE_MODELS_URL` | `packages/core/script/models-snapshot.ts:11` | I: catálogo/credencial (R35) |
| `OPENCODE_NATIVE_COMMIT` | `packages/cli-rs/crates/cli/src/help.rs:17` | I: build, release, desktop ou UI |
| `OPENCODE_NODE_ASSETS_DIR` | `packages/cli/vite.node.config.ts:45` | I: configuração e caminhos |
| `OPENCODE_NODE_PTY_PATH` | `packages/cli/vite.node.config.ts:237` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_NPM_TAG` | `.github/release/publish-npm.sh:2` | I: build, release, desktop ou UI |
| `OPENCODE_PANIC_PROBE` | `packages/cli-rs/crates/cli/src/panic.rs:33` | T: teste |
| `OPENCODE_PARCEL_WATCHER_PATH` | `packages/cli/vite.node.config.ts:238` | I: configuração e caminhos |
| `OPENCODE_PARITY_PLUGIN` | `packages/cli-rs/parity/fixtures/P.0b/reads.app.json:14` | T: teste |
| `OPENCODE_PASSWORD` | `packages/cli/src/env.ts:10` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_PASSWORD_HINT` | `packages/cli-rs/crates/store/src/environment.rs:38` | I: build, release, desktop ou UI |
| `OPENCODE_PERF_SESSION` | `packages/app/perf/README.md:104` | I: build, release, desktop ou UI |
| `OPENCODE_PERF_SITES` | `packages/cli-rs/script/perf.ts:105` | I: build, release, desktop ou UI |
| `OPENCODE_PHOTON_WASM_PATH` | `packages/cli/vite.node.config.ts:239` | I: configuração e caminhos |
| `OPENCODE_PLUGIN_JS` | `packages/cli-rs/crates/plugin/src/pipe/mod.rs:91` | I: build, release, desktop ou UI |
| `OPENCODE_PLUGIN_LIMITS` | `packages/cli-rs/crates/plugin/src/contain/mod.rs:68` | I: build, release, desktop ou UI |
| `OPENCODE_PLUGIN_LUAU` | `packages/cli-rs/crates/plugin/src/luau/mod.rs:28` | I: build, release, desktop ou UI |
| `OPENCODE_PRINT_LOGS` | `packages/cli-rs/crates/service/src/connect.rs:49` | I: build, release, desktop ou UI |
| `OPENCODE_PROJECT_IDS` | `packages/ui/src/data-display/project-avatar/project-avatar.tsx:72` | I: configuração e caminhos |
| `OPENCODE_PTY_BIN` | `packages/cli/script/opencode-pty.ts:30` | I: build, release, desktop ou UI |
| `OPENCODE_PTY_FIXTURE_ADDRESS` | `packages/process-daemon/tests/support/terminal_fixture.rs:19` | T: teste |
| `OPENCODE_PTY_HANDOFF` | `packages/cli/src/server-process.ts:49` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_PTY_RESIZE_TEST_CHILD` | `packages/process-daemon/tests/support/resize_fixture.rs:10` | T: teste |
| `OPENCODE_PTY_ROWS_TEST_CHILD` | `packages/process-daemon/tests/rows.rs:16` | T: teste |
| `OPENCODE_PTY_SOCKET_DIR` | `packages/process-daemon/README.md:52` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_PTY_UMASK_TEST_CHILD` | `packages/process-daemon/tests/pipe.rs:359` | T: teste |
| `OPENCODE_RELEASE_HIGHLIGHTS` | `packages/script/src/highlights.ts:61` | I: build, release, desktop ou UI |
| `OPENCODE_RELEASE_NOTES` | `.github/workflows/release.yml:143` | I: build, release, desktop ou UI |
| `OPENCODE_REMOTE_TARGET` | `packages/gui-plugins/src/ssh/remote-cli.ts:72` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_REPO_CLONE_GITHUB_BASE_URL` | `packages/core/src/repository.ts:166` | I: configuração e caminhos |
| `OPENCODE_REQUIRE_DIGESTS` | `.github/release/download/action.yml:26` | I: build, release, desktop ou UI |
| `OPENCODE_ROUTE` | `packages/cli-rs/crates/tui/src/features/highlights.rs:57` | I: build, release, desktop ou UI |
| `OPENCODE_RS_BIN` | `packages/cli-rs/parity/cli/client.ts:31` | I: build, release, desktop ou UI |
| `OPENCODE_RS_CLOCK_CHILD` | `packages/cli-rs/crates/tui/src/routes/session/messages/errors.rs:476` | T: teste |
| `OPENCODE_RS_LATEX_ORACLE` | `packages/cli-rs/crates/latex/src/tests.rs:12` | T: teste |
| `OPENCODE_RS_REQUIRE_TS` | `packages/cli-rs/crates/service/tests/interop.rs:22` | I: build, release, desktop ou UI |
| `OPENCODE_RS_TERMINAL_CHILD` | `packages/cli-rs/crates/tui/tests/all/settings.rs:278` | T: teste |
| `OPENCODE_SERVER_HOST` | `packages/app/README.md:81` | I: build, release, desktop ou UI |
| `OPENCODE_SERVER_MODE` | `packages/cli/script/app-assets.ts:14` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_SERVER_PASSWORD` | `services/site/src/docs/content/migrate-v1.mdx:619` | I: build, release, desktop ou UI |
| `OPENCODE_SERVER_PORT` | `packages/app/README.md:81` | I: build, release, desktop ou UI |
| `OPENCODE_SERVER_USERNAME` | `services/site/src/docs/content/migrate-v1.mdx:620` | I: build, release, desktop ou UI |
| `OPENCODE_SERVICE_ENV_TEST` | `packages/cli-rs/crates/service/tests/lifecycle.rs:357` | T: teste |
| `OPENCODE_SESSION_ENV_TEST` | só em testes | T: teste |
| `OPENCODE_SESSION_ID` | `packages/core/src/tool/plugin/shell.ts:56` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_SHOW_TTFD` | `packages/cli/src/mini-host.ts:164` | I: configuração e caminhos |
| `OPENCODE_SIMULATE` | `packages/cli/src/server-process.ts:113` | I: configuração e caminhos |
| `OPENCODE_SMOKE_OUT` | `packages/cli-rs/crates/cli/tests/windows_smoke.rs:200` | T: teste |
| `OPENCODE_SRC` | só em testes | T: teste |
| `OPENCODE_SSH_ASKPASS_PORT` | `packages/cli/src/ssh-askpass.ts:11` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_SSH_ASKPASS_TOKEN` | `packages/cli/src/ssh-askpass.ts:18` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_SSH_REGISTRATION_BEGIN` | `packages/gui-plugins/src/ssh/command.ts:239` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_SSH_REGISTRATION_END` | `packages/gui-plugins/src/ssh/command.ts:239` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_SSH_STATUS` | `packages/gui-plugins/src/ssh/bootstrap.ts:10` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_STABILITY_CAPTURE` | `packages/app/e2e/stability/README.md:38` | T: teste |
| `OPENCODE_STORY` | `packages/tui/src/plugin/builtins.ts:32` | I: build, release, desktop ou UI |
| `OPENCODE_STORY_MEDIA` | `packages/cli-rs/parity/scenarios/E.6b/fence-wrap.sim.ts:7` | I: build, release, desktop ou UI |
| `OPENCODE_TARGET` | `.github/workflows/release.yml:233` | I: build, release, desktop ou UI |
| `OPENCODE_TERMINAL` | `packages/core/src/shell.ts:984` | I: configuração e caminhos |
| `OPENCODE_TEST_DISPOSED` | `packages/cli-rs/crates/tui/tests/all/plugins.rs:367` | T: teste |
| `OPENCODE_TEST_FIXTURES` | `packages/app/src/settings/model.tsx:470` | T: teste |
| `OPENCODE_TEST_FLAG` | só em testes | T: teste |
| `OPENCODE_TEST_HOME` | `packages/util/src/global.ts:17` | T: teste |
| `OPENCODE_TEST_LMSTUDIO_KEY` | só em testes | T: teste |
| `OPENCODE_TEST_MCP_TOKEN` | só em testes | T: teste |
| `OPENCODE_TEST_MISSING` | só em testes | T: teste |
| `OPENCODE_TEST_ONBOARDING` | `packages/desktop/electron.vite.config.ts:111` | T: teste |
| `OPENCODE_TEST_REMOVED` | só em testes | T: teste |
| `OPENCODE_TEST_SHELL` | só em testes | T: teste |
| `OPENCODE_TEST_UNSET` | só em testes | T: teste |
| `OPENCODE_TOOL_GUIDANCE` | `packages/core/src/plugin/system-prompt/gpt-astra.txt:9` | H: guia por tool ativa (`session/system-prompt.ts:9-28`), já na matriz linha 13; nycode: `packages/coding-agent/src/core/system-prompt.ts:69` |
| `OPENCODE_TOOL_PARTS` | `packages/cli-rs/crates/ui/tests/all/tool_info_oracle.rs:41` | I: build, release, desktop ou UI |
| `OPENCODE_TS_BIN` | `packages/cli-rs/README.md:20` | I: build, release, desktop ou UI |
| `OPENCODE_TS_ROOT` | `packages/cli-rs/crates/service/tests/interop.rs:16` | I: build, release, desktop ou UI |
| `OPENCODE_TUI_CHANNEL` | `packages/cli-rs/script/live.sh:11` | I: build, release, desktop ou UI |
| `OPENCODE_VERSION` | `.github/release/publish-homebrew.sh:16` | I: build, release, desktop ou UI |
| `OPENCODE_WORKTREE_BASE` | `packages/core/src/worktree.ts:244` | I: servidor, PTY ou remoto (R21/R36) |
| `OPENCODE_WORKTREE_PATH` | `packages/app/src/runtime/i18n/tr.ts:833` | I: build, release, desktop ou UI |
| `OPENCODE_ZED_DB` | `packages/cli-rs/crates/tui/src/prompt/editor_context.rs:38` | I: build, release, desktop ou UI |
| `OPENCODE_ZIG_CPU` | `packages/process-daemon/README.md:382` | I: build, release, desktop ou UI |
