# Inventário `dsh`: `native-system`

Total: **31** arquivos (3003 linhas; `codigo`: 17, `teste`: 14, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `native/system/packages/entry/src/flock.c` | codigo | `packages/coding-agent/resources/bin/session-transport/transport_state.py` | [164L] Addon N-API C executando flock(LOCK\_EX / LOCK\_NB) assíncrono em execute\_lock (L55-59) via try\_lock (L96-154) com cancelamento seguro em cleanup\_lock (L84-94). |
| `native/system/packages/entry/src/flock.ts` | codigo | `apps/p2/src/runtime/locked-file.ts` | [57L] Wrapper TypeScript que resolve binding glibc/musl por plataforma em loadBinding (L12-32) e expõe tryLockExclusive (L46-57) convertendo errno negativos. |
| `native/system/packages/entry/src/index.ts` | codigo | `apps/p2/plugins/envs/sandbox-host.ts` | [127L] Localiza landlock-run via launcherPath (L69-83), formata flags de permissão em grantArgs (L94-99) e executa probe (L116-127). |
| `native/system/packages/entry/src/main.c` | codigo | `packages/evals/src/harness.ts` | [298L] Launcher C11 estático aplicando Landlock ABI 1-5 (MAX\_ABI, L94) em add\_rule (L194-218) e restrict\_self (L230-262) com fail-closed exit 125 antes de execvp em main (L264-298). |
| `native/system/scripts/assemble-prebuilds.mjs` | codigo | `packages/tui/src/` | [54L] Script que reúne prebuilds baixados do CI nos diretórios dos pacotes de plataforma. |
| `native/system/scripts/build-test-oracle.mjs` | codigo | `packages/tui/src/` | [23L] Script que compila o binário C oráculo usado nos testes de contenção flock. |
| `native/system/scripts/build.ts` | codigo | `packages/tui/src/` | [92L] Compila landlock-run estático via musl-gcc (L54-56), addon N-API v8 de flock (L57-71) e grava artefatos por rename atômico (L77-87). |
| `native/system/scripts/bump-release.mjs` | codigo | `packages/tui/src/` | [91L] Script de release que sincroniza versões entre o pacote de entrada e os pacotes de plataforma. |
| `native/system/scripts/commit-release.mjs` | codigo | `packages/tui/src/` | [42L] Script auxiliar de release que prepara commits das versões sincronizadas dos pacotes nativos. |
| `native/system/scripts/github-matrix.mjs` | codigo | `packages/tui/src/` | [69L] Script que gera a matriz de alvos darwin e linux para builds nativos no CI. |
| `native/system/scripts/pack-release.mjs` | codigo | `packages/tui/src/` | [118L] Prepara pacotes em stagePackages (L66-83), anexa proveniência OIDC com workflowRepositoryUrl (L51-63) e empacota tarballs (L93-112). |
| `native/system/scripts/publish-release.mjs` | codigo | `packages/tui/src/` | [165L] Verifica integridade existente via registryState (L82-94) e publica tarballs com backoff para TRANSIENT\_PUBLISH\_CODES (L32, L106-131). |
| `native/system/scripts/repo.mjs` | codigo | `packages/tui/src/` | [122L] Helper de repositório que valida cabeçalhos ELF64/Mach-O e símbolos N-API exportados em verifyPlatformBinaries (L51-122). |
| `native/system/scripts/verify-entry-lib.mjs` | codigo | `packages/tui/src/` | [28L] Script que verifica a presença e carga do addon nativo no diretório de entrada. |
| `native/system/scripts/verify-launcher-binary.mjs` | codigo | `packages/tui/src/` | [30L] Script que valida o binário estático landlock-run empacotado para Linux. |
| `native/system/scripts/verify-packed-install.mjs` | codigo | `packages/tui/src/` | [238L] Smoke-test de release que instala tarballs empacotados em diretório isolado e exercita flock e landlock-run. |
| `native/system/scripts/verify-release.mjs` | codigo | `packages/tui/src/` | [54L] Script orquestrador que executa verificações de matriz, empacotamento e instalação antes da publicação. |
| `native/system/test/entry.test.js` | teste | `packages/tui/src/` | [80L] Testes da API JS de entrada e resolução binária. |
| `native/system/test/fixtures/flock-binding.js` | teste | `packages/tui/src/` | [12L] Fixture carregando binding nativo de flock. |
| `native/system/test/fixtures/flock-callback-throws.js` | teste | `packages/tui/src/` | [6L] Fixture validando erro lançado no callback flock. |
| `native/system/test/fixtures/flock-child.js` | teste | `packages/tui/src/` | [42L] Processo filho de teste para contenção flock. |
| `native/system/test/fixtures/flock-import.js` | teste | `packages/tui/src/` | [22L] Fixture de importação ESM/CJS do binding flock. |
| `native/system/test/fixtures/flock-inherited-child.js` | teste | `packages/tui/src/` | [37L] Processo filho testando descritor herdado sob flock. |
| `native/system/test/fixtures/flock-io-child.js` | teste | `packages/tui/src/` | [19L] Processo filho executando I/O sob lock. |
| `native/system/test/fixtures/flock-oracle.c` | teste | `packages/tui/src/` | [75L] Oráculo C testando compatibilidade POSIX com flock. |
| `native/system/test/fixtures/flock-worker.js` | teste | `packages/tui/src/` | [31L] Worker thread testando cleanup do uv\_async flock. |
| `native/system/test/flock.test.js` | teste | `apps/p2/src/runtime/locked-file.ts` | [423L] Suíte de testes de concorrência, workers e errno flock. |
| `native/system/test/launcher.test.js` | teste | `packages/tui/src/` | [137L] Testes do launcher Landlock e falhas fail-closed. |
| `native/system/test/link-platform.mjs` | teste | `packages/tui/src/` | [10L] Helper de teste linkando pacote de plataforma. |
| `native/system/test/package-matrix.test.js` | teste | `packages/tui/src/` | [186L] Testes da matriz de pacotes nativos e ABI. |
| `native/system/test/release-packing.test.js` | teste | `packages/tui/src/` | [151L] Testes de empacotamento tarball e resolução de prebuilds. |
