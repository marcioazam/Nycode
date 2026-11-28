# Inventário `dsh`: `apps-desktop`

Total: **535** arquivos (63678 linhas; `codigo`: 293, `teste`: 242, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `apps/desktop/cli/dsh` | codigo | `apps/p2-mac/` | [14L] Wrapper POSIX resolvendo symlinks e executando CLI via ELECTRON\_RUN\_AS\_NODE=1 (L4-L14). |
| `apps/desktop/cli/dsh.cmd` | codigo | `apps/p2-mac/` | [5L] Wrapper batch Windows executando CLI embutida via ELECTRON\_RUN\_AS\_NODE=1 (L1-L5). |
| `apps/desktop/cli/link-entry.c` | codigo | `apps/p2-mac/` | [18L] Helper C main usando linkat para criar hardlinks absolutos sem sobrescrever (L8-L18). |
| `apps/desktop/electron-builder.config.d.mts` | codigo | `apps/p2-mac/` | [85L] Declarações TS DesktopElectronBuilderConfig e createElectronBuilderConfig para empacotamento Electron (L4-L85). |
| `apps/desktop/electron-builder.config.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [5L] Entrada padrão exportando createElectronBuilderConfig() para release Desktop (L2-L5). |
| `apps/desktop/installer/directory-report.h` | codigo | `apps/p2-mac/` | [25L] Helpers directory\_report::Content e Compose para relatórios Win32 de substituição de diretório (L8-L23). |
| `apps/desktop/installer/drawing.nsh` | codigo | `apps/p2-mac/` | [45L] Macros GDI+ NSIS InstallerPixelFont/InstallerRoundPath e InstallerDrawEditFrame para campo de caminho (L5-L45). |
| `apps/desktop/installer/extract-progress.h` | codigo | `apps/p2-mac/` | [26L] Parser incremental ExtractionProgress::Read lendo porcentagem ASCII da saída do 7-Zip (L5-L26). |
| `apps/desktop/installer/extract-report.h` | codigo | `apps/p2-mac/` | [331L] Namespace extract\_report formatando falhas do 7-Zip e exibindo TaskDialogIndirect nativo (L11-L331). |
| `apps/desktop/installer/extract.h` | codigo | `apps/p2-mac/` | [104L] InstallerExtract supervisiona 7-Zip em JobObject isolado lendo progresso via pipe (L40-L104). |
| `apps/desktop/installer/lifecycle.nsh` | codigo | `apps/p2-mac/` | [103L] Callbacks NSIS InstallerGuiInit, InstallerBeforeInstall e InstallerProgressShow/Leave gerenciando fluxo nativo (L3-L103). |
| `apps/desktop/installer/pages.nsh` | codigo | `apps/p2-mac/` | [354L] Páginas NSIS customizadas InstallerCreate, InstallerFinishLeave e InstallerPaintButton em 96-DPI (L34-L353). |
| `apps/desktop/installer/path.nsh` | codigo | `apps/p2-mac/` | [169L] InstallerValidatePath e InstallerPreflight bloqueando reparse points, pastas reservadas e falta de espaço (L5-L169). |
| `apps/desktop/installer/progress.h` | codigo | `apps/p2-mac/` | [61L] Máquina de estados InstallProgress animando estágios de extração, promoção e conclusão (L7-L61). |
| `apps/desktop/installer/restart-banner.h` | codigo | `apps/p2-mac/` | [131L] InstallerStyleRestartBanner aplica tema, DWM e layout no diálogo de reinício (L59-L131). |
| `apps/desktop/installer/restart-status.h` | codigo | `apps/p2-mac/` | [150L] InstallerStartRestartStatus e ShowRestartStatusW exibem status via rundll32 isolado em JobObject (L54-L150). |
| `apps/desktop/installer/restart-text.h` | codigo | `apps/p2-mac/` | [62L] RenderRestartParagraph rasteriza texto multilinha via DirectWrite/D2D1 em HBITMAP (L9-L62). |
| `apps/desktop/installer/theme.nsh` | codigo | `apps/p2-mac/` | [97L] Constantes de layout Figma e InstallerResolveTheme lendo tema claro/escuro do Windows (L2-L97). |
| `apps/desktop/installer/uninstall-data.h` | codigo | `apps/p2-mac/` | [196L] uninstall\_data::Remove fixa ancestrais contra reparse points e protege pastas shell e DSH\_HOME (L128-L195). |
| `apps/desktop/installer/uninstall-report.h` | codigo | `apps/p2-mac/` | [306L] Exports UninstallBegin/Prepare/Payload/Data/Finish coordenando remoção segura e relatório na desinstalação (L238-L306). |
| `apps/desktop/installer/uninstall.nsh` | codigo | `apps/p2-mac/` | [198L] Fluxo NSIS un.BeginCleanup, un.CleanData e un.CleanRegistration integrando DLL e PowerShell (L17-L198). |
| `apps/desktop/installer/window-frame.cpp` | codigo | `apps/p2-mac/` | [593L] DLL Win32 exportando moldura DWM, progresso GDI+, busca de processo e relatórios de falha (L13-L593). |
| `apps/desktop/renderer/assets/window-material.css` | codigo | `apps/p2-mac/` | [11L] CSS definindo --dsw-desktop-window-tint claro/escuro sobre vibrância nativa (L2-L11). |
| `apps/desktop/renderer/mandatory-update-frame.js` | codigo | `apps/p2/src/web/shell-bridge.ts` | [42L] Ponte MessagePort validando origem dsh-app://app para expor window.dshMandatoryUpdate no iframe (L2-L42). |
| `apps/desktop/renderer/mandatory-update.css` | codigo | `apps/p2-mac/` | [19L] Folha de estilos do diálogo bloqueante de atualização obrigatória (L1-L19). |
| `apps/desktop/renderer/mandatory-update.html` | codigo | `apps/p2-mac/` | [40L] Markup CSP-estrito do alerta modal de atualização obrigatória (L1-L40). |
| `apps/desktop/renderer/mandatory-update.js` | codigo | `apps/p2-mac/Sources/P2Mac/Updater.swift` | [118L] Renderizador render e despachante act com trava de confirmação e proteção de repetição de tecla (L9-L118). |
| `apps/desktop/renderer/policy-login-loading.html` | codigo | `apps/p2-mac/` | [48L] Placeholder offline com CSP restrita lendo ?label= para tela de login (L1-L48). |
| `apps/desktop/renderer/shell-theme.js` | codigo | `apps/p2-mac/Sources/P2Mac/Appearance.swift` | [6L] Sincroniza matchMedia prefers-color-scheme com atributo body\[data-ds-dark-theme\] (L2-L6). |
| `apps/desktop/renderer/update-dialog.css` | codigo | `apps/p2-mac/` | [42L] CSS base de modal de atualização com foco visível, animação e spinner (L1-L42). |
| `apps/desktop/renderer/update-dialog.html` | codigo | `apps/p2-mac/` | [24L] Documento HTML CSP-restrito para diálogo interativo de atualização (L1-L24). |
| `apps/desktop/renderer/update-dialog.js` | codigo | `apps/p2-mac/Sources/P2Mac/Updater.swift` | [61L] Lógica render/respond com trap de Tab, Escape cancelando e guarda monotônica de revisão (L5-L61). |
| `apps/desktop/renderer/welcome.css` | codigo | `apps/p2-mac/` | [343L] Estilos da janela de boas-vindas com tokens claro/escuro e formulário de chave API (L1-L343). |
| `apps/desktop/renderer/welcome.html` | codigo | `apps/p2-mac/` | [17L] Shell HTML da janela de boas-vindas com CSP restrita a self (L1-L17). |
| `apps/desktop/scripts/archive-desktop-ci.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [69L] verifyDesktopArchive valida runner/manifesto retido e gera ZIP/DMG via bsdtar para upload CI (L15-L69). |
| `apps/desktop/scripts/build-installed-update-worker.mjs` | codigo | `apps/p2-mac/` | [29L] Worker de build NSIS validando ppid/run.json autorizado e redigindo segredos do stderr (L9-L29). |
| `apps/desktop/scripts/command-path.ps1` | codigo | `apps/p2-mac/` | [168L] Invoke-DshCommandPath gerencia PATH de usuário no Registro via Mutex e fingerprint SHA-256 anti-TOCTOU (L2-L132). |
| `apps/desktop/scripts/desktop-build-commit.d.mts` | codigo | `apps/p2-mac/` | [32L] Tipos TS de metadados de commit e estado dirty do build Desktop (L2-L32). |
| `apps/desktop/scripts/desktop-build-commit.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [57L] readDesktopBuildCommit e resolveDesktopBuildCommit propagam hash HEAD e dirty via env (L23-L57). |
| `apps/desktop/scripts/desktop-build-paths.d.mts` | codigo | `apps/p2-mac/` | [88L] Declarações TS DesktopTargetBuildPaths e assinaturas de resolução de caminhos (L4-L88). |
| `apps/desktop/scripts/desktop-build-paths.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [128L] resolveDesktopBuildTarget e desktopTargetBuildPaths isolam artefatos por mac-arm64/mac-x64/win-x64 (L16-L128). |
| `apps/desktop/scripts/desktop-build-version-discovery.ts` | codigo | `apps/p2-mac/` | [156L] suggestDesktopBuildVersion consulta bucket COS (timeout 8s) ou disco local para numerar builds (L89-L156). |
| `apps/desktop/scripts/desktop-build-version.d.mts` | codigo | `apps/p2-mac/` | [25L] Declarações TS para validação e prefixo de versões de build Desktop (L2-L25). |
| `apps/desktop/scripts/desktop-build-version.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [104L] validateDesktopBuildVersion valida extensão semver compatível com electron-updater sem build metadata (L65-L104). |
| `apps/desktop/scripts/desktop-bundle-imports.d.mts` | codigo | `apps/p2-mac/` | [46L] Declarações TS de BundleImportPolicy e plugin packagedImportsPlugin (L4-L46). |
| `apps/desktop/scripts/desktop-bundle-imports.mjs` | codigo | `apps/p3/scripts/build-release.ts` | [90L] packagedImportsPlugin falha o bundle se houver bare import externo ausente nas dependências empacotadas (L58-L90). |
| `apps/desktop/scripts/desktop-ci-version.d.mts` | codigo | `apps/p2-mac/` | [10L] Declaração TS de desktopCiVersion para versionamento em workflows manuais (L10). |
| `apps/desktop/scripts/desktop-ci-version.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [35L] desktopCiVersion resolve modos follow-dsh, build-number e manual usando run/attempt do GitHub (L11-L35). |
| `apps/desktop/scripts/desktop-edgeone.ts` | codigo | `apps/p2-mac/` | [68L] resolveDesktopPurgeConfig e purgeDesktopInstaller disparam purge EdgeOne com redação de credenciais (L20-L68). |
| `apps/desktop/scripts/desktop-file-settings.d.mts` | codigo | `apps/p2-mac/` | [9L] Declaração TS de readDesktopPackageSettings para leitura isolada de dotenv (L9). |
| `apps/desktop/scripts/desktop-file-settings.mjs` | codigo | `apps/p2-mac/scripts/release-secrets.sh` | [40L] readDesktopPackageSettings analisa dotenv via parseEnv ocultando sintaxe com credenciais e resolve caminhos (L14-L40). |
| `apps/desktop/scripts/desktop-package-environment.d.mts` | codigo | `apps/p2-mac/` | [40L] Declarações TS de carregamento e validação do ambiente de empacotamento (L8-L40). |
| `apps/desktop/scripts/desktop-package-environment.mjs` | codigo | `apps/p2-mac/scripts/release-secrets.sh` | [158L] loadDesktopPackageEnvironment e validateDesktopPackageEnvironment isolam presets/dotenv e validam assinatura/notarização (L28-L158). |
| `apps/desktop/scripts/desktop-policy-environment.d.mts` | codigo | `apps/p2-mac/` | [15L] Interface TS DesktopPolicyEnvironment e declaração de resolveDesktopPolicyEnvironment (L2-L15). |
| `apps/desktop/scripts/desktop-policy-environment.mjs` | codigo | `apps/p2-mac/` | [44L] resolveDesktopPolicyEnvironment valida origens HTTPS e política de autenticação por deployment (L18-L44). |
| `apps/desktop/scripts/desktop-publication-summary.ts` | codigo | `apps/p2-mac/` | [81L] desktopPublicationSummary gera sumário Markdown em chinês com URLs finais e hashes SHA-256 para revisão CI (L27-L81). |
| `apps/desktop/scripts/desktop-publish-tag.ts` | codigo | `apps/p2-mac/` | [71L] publishDesktopTag cria ou reconcilia tags Git imutáveis desktop-v&lt;versão&gt; via API GitHub (L17-L71). |
| `apps/desktop/scripts/desktop-release-environment.d.mts` | codigo | `apps/p2-mac/` | [71L] Declarações TS de identidade de app, registro npm e estratégias de assinatura/notarização macOS (L2-L71). |
| `apps/desktop/scripts/desktop-release-environment.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [121L] Valida variáveis públicas de release Desktop via resolveNpmRegistry (L45), resolveDesktopAppId (L64), resolveMacOSSigningEnvironment (L77) e resolveMacOSNotarizationEnvironment (L94). |
| `apps/desktop/scripts/desktop-release-tag.ts` | codigo | `apps/p2-mac/` | [80L] Cria e envia tag git desktop-v&lt;version&gt; pós-upload via desktopReleaseTag (L31) e tagDesktopRelease (L40) retornando passos de recuperação sem falhar o upload. |
| `apps/desktop/scripts/desktop-rollback.ts` | codigo | `apps/p2-mac/` | [58L] Restaura feeds YAML históricos no store remoto após verificar bytes dos binários via rollbackDesktopChannel (L21-L58) em modo preview ou execução. |
| `apps/desktop/scripts/desktop-toolchain-preflight.ts` | codigo | `apps/p2-mac/` | [112L] Sonda ferramentas externas (tar, pwsh+Authenticode, vswhere) antes do empacotamento via probeDesktopToolchain (L87) e requireDesktopToolchain (L104). |
| `apps/desktop/scripts/desktop-upload-plan.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [273L] Valida build record, manifestos, YAML de update e SHA-512 de artefatos antes do upload ao COS via createDesktopUploadPlan (L158-L273). |
| `apps/desktop/scripts/desktop-upload-run.ts` | codigo | `apps/p2-mac/` | [131L] Executa PUTs streamed únicos sem retry no COS com Content-MD5 e journal durável (events.jsonl, plan.json, result.json) via uploadDesktopRelease (L71-L131). |
| `apps/desktop/scripts/dev.ts` | codigo | `apps/p2/scripts/dev.mjs` | [130L] Launcher de desenvolvimento Electron via main (L93-L125) e launchElectron (L60-L91) preparando estado, projeto descartável, primary-runtime e portas de debug. |
| `apps/desktop/scripts/development-app.ts` | codigo | `apps/p2-mac/scripts/build-app.sh` | [84L] Monta e registra o bundle macOS descartável Harness Dev.app com ditto/plutil/codesign/lsregister via prepareDevelopmentApp (L27-L54) e developmentLauncher (L62-L84). |
| `apps/desktop/scripts/development-project.ts` | codigo | `apps/p2-mac/` | [169L] Monta projeto npm descartável com symlinks de workspace pnpm e desktop-runtime.json para Electron em dev via prepareDevelopmentProject (L125-L169). |
| `apps/desktop/scripts/development-state.ts` | codigo | `apps/p2-mac/` | [69L] Resolve e migra diretórios .desktop-dev evitando conflito com SingletonLock ativo via prepareDevelopmentState (L43-L69) e profileInUse (L21-L32). |
| `apps/desktop/scripts/electron-builder-config.d.mts` | codigo | `apps/p2-mac/` | [2L] Declaração TypeScript re-exportando createElectronBuilderConfig de ../electron-builder.config.mjs (L2). |
| `apps/desktop/scripts/electron-builder-config.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [276L] Fábrica createElectronBuilderConfig (L48-L276) definindo hooks de assinatura/notarização, ASAR unpack, extraResources, NSIS e feeds do electron-builder. |
| `apps/desktop/scripts/flock-entry.ts` | codigo | `apps/p2/src/runtime/process-lock.ts` | [94L] Carrega de forma memoizada o addon nativo POSIX flock, compilando native/system sob demanda via createFlockEntryLoader (L38-L56) e loadFlockEntry (L90-L94). |
| `apps/desktop/scripts/installed-update-builder.ts` | codigo | `apps/p2-mac/` | [40L] Gera configuração isolada e exclusivamente assinada do electron-builder para qualificação de update Windows via createInstalledUpdateBuilderConfig (L15-L40). |
| `apps/desktop/scripts/installed-update-cos.ts` | codigo | `apps/p2-mac/` | [112L] Implementa cliente COS restrito ao namespace de qualificação com verificação de versionamento e leitura pública via createInstalledUpdateCos (L31-L112). |
| `apps/desktop/scripts/installed-update-distribution.ts` | codigo | `apps/p2-mac/` | [74L] Valida bytes do instalador e blockmap contra nightly.yml e gera manifesto de feed fixo de qualificação via planInstalledUpdateDistribution (L46-L74). |
| `apps/desktop/scripts/installed-update-identity.d.mts` | codigo | `apps/p2-mac/` | [7L] Declaração TypeScript de configureInstalledUpdateIdentity (L2-L7) para isolamento de qualificação. |
| `apps/desktop/scripts/installed-update-identity.mjs` | codigo | `apps/p2-mac/` | [27L] Redireciona userData, sessionData, DSH\_HOME e journals para diretório isolado do run de qualificação via configureInstalledUpdateIdentity (L13-L27). |
| `apps/desktop/scripts/installed-update-network.ps1` | codigo | `apps/p2-mac/` | [89L] Script PowerShell que cria/remove regra persistente de Windows Firewall para simular falha de rede na qualificação de update (L1-L89). |
| `apps/desktop/scripts/installed-update-package-content.ts` | codigo | `apps/p2-mac/` | [125L] Audita ASAR extraído, runtime dsh, dependências do updater e app-update.yml de pacote de qualificação em verifyInstalledUpdatePackageContent (L34-L125). |
| `apps/desktop/scripts/installed-update-packaging.ts` | codigo | `apps/p2-mac/` | [122L] Supervisiona builds únicos de qualificação com interlock de token de assinatura e verificação de hashes via packageInstalledUpdate (L78-L122). |
| `apps/desktop/scripts/installed-update-publication.ts` | codigo | `apps/p2-mac/` | [217L] Executa upload único de binários ou publicação do feed de qualificação sob lock e validação de journals via executeInstalledUpdatePublication (L122-L217). |
| `apps/desktop/scripts/installed-update-qualification.ts` | codigo | `apps/p2-mac/` | [278L] Aloca runs de qualificação e inspeciona/coleta journals JSONL de ciclo de update via createInstalledUpdateRun (L38) e inspectInstalledUpdateJournals (L170). |
| `apps/desktop/scripts/installed-update-signature.d.mts` | codigo | `apps/p2-mac/` | [10L] Declarações TypeScript de installedUpdateFileHash (L2) e verifyInstalledUpdateSignature (L10). |
| `apps/desktop/scripts/installed-update-signature.mjs` | codigo | `apps/p2-mac/` | [77L] Verifica assinatura Authenticode, timestamp e NsisUpdater.verifySignature sem acesso a chaves privadas via verifyInstalledUpdateSignature (L30-L51). |
| `apps/desktop/scripts/installer-directories.nsh` | codigo | `apps/p2-mac/` | [224L] Macros e funções NSIS (dshStageApplication L95, dshPromoteDirectories L170, dshRollbackDirectories L148) para troca transacional de diretórios no Windows. |
| `apps/desktop/scripts/installer-locales.d.mts` | codigo | `apps/p2-mac/` | [25L] Declarações TypeScript de InstallerLocale (L2-L11), readInstallerLocales (L18) e renderInstallerStrings (L25). |
| `apps/desktop/scripts/installer-locales.mjs` | codigo | `apps/p2-mac/` | [77L] Valida JSONs de tradução do instalador NSIS contra en\_US e gera declarações LangString via readInstallerLocales (L12) e renderInstallerStrings (L67). |
| `apps/desktop/scripts/installer.nsh` | codigo | `apps/p2-mac/` | [270L] Script NSIS principal definindo customHeader (L12), customInit (L33), customInstallerExtract (L131), customCheckAppRunning (L176) e customInstall (L249). |
| `apps/desktop/scripts/logged-notarytool.d.mts` | codigo | `apps/p2-mac/` | [9L] Declaração TypeScript de runLoggedNotarytool (L9) para adaptação de notarytool. |
| `apps/desktop/scripts/logged-notarytool.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [87L] Separa submit --wait do electron-notarize em upload (--no-wait) e wait cronometrados com redação de credenciais via runLoggedNotarytool (L32-L75). |
| `apps/desktop/scripts/macos-app-update-config.d.mts` | codigo | `apps/p2-mac/` | [36L] Declarações TypeScript de MacOSAppUpdateFeed, MacOSAppUpdateConfig e funções de app-update.yml (L1-L36). |
| `apps/desktop/scripts/macos-app-update-config.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [91L] Grava e verifica app-update.yml embutido antes da assinatura do bundle macOS via writeMacOSAppUpdateConfig (L62) e verifyMacOSAppUpdateConfig (L74). |
| `apps/desktop/scripts/macos-cache-policy.ts` | codigo | `apps/p2-mac/` | [61L] Constrói política de cache de assinaturas Mach-O vinculando certificado, identificador, entitlements e versão do SO via macOSCachePolicy (L36-L61). |
| `apps/desktop/scripts/macos-notarization-proxy.ts` | codigo | `apps/p2-mac/` | [223L] Configura e restaura proxy HTTP/HTTPS via networksetup sob lock flock e captura de sinais durante notarização via withMacOSNotarizationProxy (L151). |
| `apps/desktop/scripts/macos-package-settings.d.mts` | codigo | `apps/p2-mac/` | [24L] Declarações TypeScript de MacOSPackageSettings (L4-L9), resolveMacOSPackageSettings (L16) e macOSDownloadEnvironment (L24). |
| `apps/desktop/scripts/macos-package-settings.mjs` | codigo | `apps/p2-mac/` | [52L] Valida concorrência, nível zip e URLs de proxy macOS e monta ambiente de download via resolveMacOSPackageSettings (L20) e macOSDownloadEnvironment (L43). |
| `apps/desktop/scripts/macos-runner-service.sh` | codigo | `apps/p2-mac/` | [61L] Script Bash que instala, inicia, para e remove o serviço LaunchAgent do GitHub Actions runner na sessão gráfica macOS (L1-L61). |
| `apps/desktop/scripts/macos-runtime.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [102L] Assina e verifica binários Mach-O do runtime (preservando bundles CUA já notarizados e aplicando cache) via signMacOSRuntime (L55-L102). |
| `apps/desktop/scripts/macos-signature-cache-directory.d.mts` | codigo | `apps/p2-mac/` | [15L] Declarações TypeScript de validateMacOSSignatureCacheDirectory (L7) e resolveMacOSSignatureCacheDirectory (L15). |
| `apps/desktop/scripts/macos-signature-cache-directory.mjs` | codigo | `apps/p2-mac/` | [38L] Valida diretório privado de cache de assinaturas macOS sem ancestrais symlink e com permissão 0700 via validateMacOSSignatureCacheDirectory (L10-L27). |
| `apps/desktop/scripts/macos-signature-cache.ts` | codigo | `apps/p2-mac/` | [121L] Implementa cache endereçado por conteúdo de binários Mach-O assinados com verificação e poda de 1 GiB via cachedMacOSSignature (L49) e pruneMacOSSignatureCache (L105). |
| `apps/desktop/scripts/macos-signing-keychain.d.mts` | codigo | `apps/p2-mac/` | [17L] Declaração TypeScript de withMacOSSigningKeychain (L13-L17) para keychain PKCS#12 temporária. |
| `apps/desktop/scripts/macos-signing-keychain.mjs` | codigo | `apps/p2-mac/scripts/release-secrets.sh` | [85L] Cria keychain temporária, importa certificado PKCS#12, testa assinatura com sonda e restaura search list via withMacOSSigningKeychain (L49-L85). |
| `apps/desktop/scripts/manage-windows-signature-cache.mjs` | codigo | `apps/p2-mac/` | [28L] CLI de manutenção e migração do cache de assinaturas Windows sob lock de estágio (--from, --usage, --clear, L8-L28). |
| `apps/desktop/scripts/node-bin/node.cmd` | codigo | `apps/p2-mac/` | [3L] Script batch Windows que executa Electron com ELECTRON\_RUN\_AS\_NODE=1 e --expose-internals (L1-L3). |
| `apps/desktop/scripts/notarize-macos-disk-images.d.mts` | codigo | `apps/p2-mac/` | [23L] Declarações TypeScript de DesktopBuildArtifact (L5-L7) e notarizeMacOSDiskImageArtifact (L17-L23). |
| `apps/desktop/scripts/notarize-macos-disk-images.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [30L] Notariza, faz staple e valida DMGs após criação removendo o blockmap obsoleto via notarizeMacOSDiskImageArtifact (L17-L30). |
| `apps/desktop/scripts/notarize-macos.d.mts` | codigo | `apps/p2-mac/` | [8L] Declaração TypeScript de notarizeMacOS (L8). |
| `apps/desktop/scripts/notarize-macos.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [15L] Encapsula @electron/notarize com logged-notarytool e redação de segredos na fase notarize-and-staple via notarizeMacOS (L11-L15). |
| `apps/desktop/scripts/pack-local-packages.ts` | codigo | `apps/p3/scripts/release-local.ts` | [28L] Empacota tarballs locais da família dsh para builds Desktop não assinados validando registro de build local em main (L13-L26). |
| `apps/desktop/scripts/package-installed-update.ts` | codigo | `apps/p2-mac/` | [30L] CLI interativo de operador para autorizar e disparar build único assinado de qualificação Windows via packageInstalledUpdate (L6-L30). |
| `apps/desktop/scripts/package-macos.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [135L] Paraleliza notarização de cópias independentes para ZIP (App stapled) e DMG verificando assinaturas e feeds em packageMacOSArtifacts (L71-L135). |
| `apps/desktop/scripts/package-target.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [570L] Orquestrador principal de empacotamento por alvo (mac-arm64, mac-x64, win-x64) via packageTarget (L418-L569), parseDesktopPackageInvocation (L221) e main (L342). |
| `apps/desktop/scripts/packaging-run.d.mts` | codigo | `apps/p2-mac/` | [41L] Declarações TypeScript de recordPackagingEvent, failPackagingRun, packagingOutputRedactor e createPackagingRun (L7-L41). |
| `apps/desktop/scripts/packaging-run.mjs` | codigo | `apps/p2/src/runtime/logs.ts` | [180L] Supervisiona subprocessos de empacotamento com redação em streaming (packagingOutputRedactor L39), events.jsonl, timeout e encerramento via createPackagingRun (L67-L180). |
| `apps/desktop/scripts/packaging-step.d.mts` | codigo | `apps/p2-mac/` | [18L] Declarações TypeScript de packagingStep (L10) e packagingErrorDetails (L18). |
| `apps/desktop/scripts/packaging-step.mjs` | codigo | `apps/p2-mac/` | [49L] Registra estágios assíncronos em processo no events.jsonl e redige erros encadeados via packagingStep (L13) e packagingErrorDetails (L36). |
| `apps/desktop/scripts/prepare-cli.ts` | codigo | `apps/p2-mac/` | [17L] Copia launcher de terminal (dsh ou dsh.cmd) para runtime/cli/bin ajustando permissão executável no macOS via prepareDesktopCli (L11-L17). |
| `apps/desktop/scripts/prepare-command-link.ts` | codigo | `apps/p2-mac/` | [21L] Compila helper C link-entry no macOS com clang visando versão mínima do Electron via prepareCommandLink (L13-L21). |
| `apps/desktop/scripts/prepare-dsh.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [197L] Materializa runtime dsh em produção via pnpm isolado, valida patches/lockfile, aplica exclusões, assina macOS e executa smoke em main (L117-L195). |
| `apps/desktop/scripts/prepare-installed-update-application.ts` | codigo | `apps/p2-mac/` | [95L] Congela e verifica com SHA-256 arquivos lib, renderer e bootstrap compartilhados na qualificação via prepareInstalledUpdateApplication (L26) e verifyInstalledUpdateApplication (L68). |
| `apps/desktop/scripts/prepare-installed-update-bootstrap.ts` | codigo | `apps/p2-mac/` | [29L] Gera os módulos qualification-bootstrap.mjs e installed-update-identity.mjs por run de qualificação via prepareInstalledUpdateBootstrap (L11-L29). |
| `apps/desktop/scripts/prepare-installed-update-network.ts` | codigo | `apps/p2-mac/` | [62L] Gera plano JSON de falha de firewall vinculado ao SHA-512 do executável v1 verificado via prepareInstalledUpdateNetwork (L14-L51). |
| `apps/desktop/scripts/prepare-installed-update-runtime.ts` | codigo | `apps/p2-mac/` | [71L] Clona runtime dsh verificado em duas versões sintéticas atualizando manifests e descritores sem assinar via prepareInstalledUpdateRuntime (L24-L72). |
| `apps/desktop/scripts/prepare-installed-update.ts` | codigo | `apps/p2-mac/` | [60L] CLI dispatcher de preparação e inspeção de qualificação de updates instalados (init, bootstrap, runtime, application, files, collect, inspect em main L13-L54). |
| `apps/desktop/scripts/prepare-macos-ci.mjs` | codigo | `apps/p2-mac/` | [28L] Adapter de CI macOS que valida preset/ambiente, mascara segredos via ::add-mask:: e grava GITHUB\_OUTPUT e GITHUB\_STEP\_SUMMARY (L9-L28). |
| `apps/desktop/scripts/prepare-package-set.ts` | codigo | `apps/p3/scripts/release-local.ts` | [200L] Seleciona fechamento transitivo de tarballs do workspace para dsh e desktop-host gravando manifesto SHA-512 via selectDesktopPackageClosure (L71) e prepareDesktopPackageSet (L151). |
| `apps/desktop/scripts/prepare-primary-runtime.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [35L] Prepara e verifica payload primary-runtime (Node/Python/pnpm) do alvo Desktop via preparePrimaryRuntime (L15) e smokePrimaryRuntime (L26). |
| `apps/desktop/scripts/prepare-runtime-manifests.ts` | codigo | `apps/p2-mac/` | [26L] Aplica transformador de package.json do app-builder-lib antes da geração do manifesto de integridade via prepareRuntimeManifests (L17-L26). |
| `apps/desktop/scripts/prepare-runtime-patches.ts` | codigo | `apps/p2-mac/` | [125L] Prepara e valida patches pnpm compartilhados e runtime-only para instalação isolada do Desktop via prepareRuntimePatches (L45) e verifyRuntimePatches (L99). |
| `apps/desktop/scripts/prepare-runtime.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [78L] Baixa binário Electron alvo, prepara primary-runtime e scripts CLI (incluindo link-entry macOS) e grava versions.json via prepareElectron (L23) e main (L51). |
| `apps/desktop/scripts/prepare-windows-ci.d.mts` | codigo | `apps/p2-mac/` | [10L] Declaração TypeScript da função windowsCiVersion (L10). |
| `apps/desktop/scripts/prepare-windows-ci.mjs` | codigo | `apps/p2-mac/` | [30L] Adapter de CI Windows que resolve versão, mascara segredos de máquina e grava GITHUB\_OUTPUT e GITHUB\_STEP\_SUMMARY (L10-L30). |
| `apps/desktop/scripts/prepare-windows-installer.ps1` | codigo | `apps/p2-mac/` | [86L] Compila window-frame.dll x86 e testes nativos via cl/vswhere e converte assets PNG do instalador NSIS para BMP 24-bit (L1-L86). |
| `apps/desktop/scripts/publish-desktop-ci.ts` | codigo | `apps/p2-mac/` | [137L] Verifica pacote retido (--check) ou executa publicação idempotente no COS sob lock e tagging (--publish) via prepareDesktopPublication (L30) e main (L65). |
| `apps/desktop/scripts/publish-installed-update.ts` | codigo | `apps/p2-mac/` | [40L] CLI interativo de operador para upload de binários ou publicação do feed fixo de qualificação via main (L8-L35). |
| `apps/desktop/scripts/read-desktop-app-key.mjs` | codigo | `apps/p2-mac/` | [14L] Lê chave privada de GitHub App de arquivo, aplica ::add-mask:: e grava em GITHUB\_OUTPUT com delimitador UUID (L1-L14). |
| `apps/desktop/scripts/render-tray-icon.ts` | codigo | `apps/p2-mac/scripts/make-icon.swift` | [123L] Rasteriza SVG do tray Windows em múltiplos tamanhos via sharp e gera ICO de PNGs via renderTrayIconEntries (L100) e packIco (L44). |
| `apps/desktop/scripts/restart-banner.nsh` | codigo | `apps/p2-mac/` | [26L] Macro NSIS ShowRestartBanner (L5-L26) invocando window-frame.dll::InstallerStartRestartStatus em atualização silenciosa forçada. |
| `apps/desktop/scripts/retain-desktop-ci.ts` | codigo | `apps/p2-mac/` | [90L] Valida roteamento de runner e retém artefatos compilados e metadados de origem localmente via resolveDesktopRetentionRunner (L26) e retainDesktopCi (L43). |
| `apps/desktop/scripts/rollback-desktop-channel.ts` | codigo | `apps/p2-mac/` | [60L] CLI de rollback manual de canal que valida registro de publicação histórico e executa rollbackDesktopChannel em modo preview ou execução (L13-L60). |
| `apps/desktop/scripts/run-windows-runner-network-process.ps1` | codigo | `apps/p2-mac/` | [138L] Supervisor PowerShell que gerencia processo de rede auxiliar sob lock exclusivo e reinicia enquanto o runner está ativo (L1-L138). |
| `apps/desktop/scripts/run-windows-runner-task.ps1` | codigo | `apps/p2-mac/` | [51L] Executor de Task Scheduler Windows com orçamento persistido de tentativas que inicia o runner e desabilita a tarefa em erro (L1-L51). |
| `apps/desktop/scripts/runtime-file-policy.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [48L] Define exclusões de source maps, .d.ts, artefatos de build C++ e binários de outras plataformas do node\_modules via desktopRuntimeFileExclusion (L12-L48). |
| `apps/desktop/scripts/runtime-patch-policy.ts` | codigo | `apps/p2-mac/` | [29L] Classifica patches pnpm (shared, workspace-only, runtime-only) e define overrides em DESKTOP\_RUNTIME\_PATCHES (L10) e DESKTOP\_RUNTIME\_DEPENDENCY\_OVERRIDES (L27). |
| `apps/desktop/scripts/setup-macos-packaging.mjs` | codigo | `apps/p2-mac/scripts/release-secrets.sh` | [34L] Provisiona e verifica diretórios privados 0700 sem symlinks ancestrais e copia templates .env.example no host macOS (L5-L34). |
| `apps/desktop/scripts/setup-windows-packaging.ps1` | codigo | `apps/p2-mac/` | [49L] Cria e verifica diretórios privados de empacotamento Windows em disco fixo com ACLs restritas ao usuário, SYSTEM e Administrators (L1-L49). |
| `apps/desktop/scripts/sign-primary-runtime.ts` | codigo | `apps/p2-mac/` | [96L] Assina código nativo Windows via token de hardware, cache de assinatura e verificação smoke via signWindowsPrimaryRuntime (L23) e signWindowsDesktopRuntime (L38). |
| `apps/desktop/scripts/smoke-installer-directories.ps1` | codigo | `apps/p2-mac/` | [169L] Suite PowerShell que compila e testa 9 cenários de transação NSIS de diretórios (locks, conflito de restauração, cancelamento, archive quebrado) (L1-L169). |
| `apps/desktop/scripts/smoke-packaged-runtime.ts` | codigo | `apps/p2-mac/scripts/smoke-app.sh` | [22L] Resolve caminhos internos do pacote (.app ou win-unpacked), verifica assinaturas Windows e dispara smokePreparedRuntime (L10-L22). |
| `apps/desktop/scripts/smoke-prepared-runtime.ts` | codigo | `apps/p2-mac/scripts/smoke-app.sh` | [49L] Verifica integridade do arquivo runtime, executa runtime-payload-smoke.mjs e dispara smokeDesktopRuntime em cache privado via smokePreparedRuntime (L22-L49). |
| `apps/desktop/scripts/smoke-runtime.ts` | codigo | `apps/p2-mac/scripts/smoke-app.sh` | [238L] Inicia DesktopHostProcess isolado e testa CLI de plugins, HTTP frontend, instalação via Cordis, skill office e conversões LibreOffice via smokeDesktopRuntime (L38-L238). |
| `apps/desktop/scripts/smoke-windows.ps1` | codigo | `apps/p2-mac/` | [57L] Executa smokes de transação de diretórios e sobrescrita direta vs cópia em arquivos bloqueados no instalador NSIS (L1-L57). |
| `apps/desktop/scripts/start-macos-packaging-runner.sh` | codigo | `apps/p2-mac/` | [42L] Valida toolchain Xcode/notarytool/stapler/Node 24 no Apple Silicon e inicia o Actions runner sob env -i e caffeinate -i (L1-L42). |
| `apps/desktop/scripts/start-windows-packaging-runner.ps1` | codigo | `apps/p2-mac/` | [42L] Limpa ambiente, valida toolchain Windows/VS/pwsh, aguarda rede configurada e inicia run.cmd do runner (L1-L42). |
| `apps/desktop/scripts/test-host-updates.ts` | codigo | `apps/p2-mac/` | [54L] Script de teste que sobe Desktop Host compilado em perfil isolado para validar proteção de tarefas durante updates (L10-L54). |
| `apps/desktop/scripts/test-local-updater.mjs` | codigo | `apps/p2-mac/` | [38L] Executa coordenador de update no Electron real sem instalar o app, retendo screenshots e result.json como evidência (L9-L38). |
| `apps/desktop/scripts/test-signed-updates.mjs` | codigo | `apps/p2-mac/` | [72L] Qualifica downloads locais no Electron contra executáveis assinados e não assinados usando taskkill em timeout e retendo evidências (L9-L72). |
| `apps/desktop/scripts/test-update-channels.mjs` | codigo | `apps/p2-mac/` | [29L] Executa qualificação de transições de canal com Electron e electron-updater em diretório temporário via qualification.mjs (L10-L29). |
| `apps/desktop/scripts/test-windows-installer.mjs` | codigo | `apps/p2-mac/` | [157L] Compila testes nativos C++ do instalador e constrói/executa instaladores NSIS de teste em todos os idiomas validando UI e desinstalação (L14-L157). |
| `apps/desktop/scripts/test-windows-update-signature.mjs` | codigo | `apps/p2-mac/` | [80L] Qualifica verificação Authenticode do NsisUpdater contra controles positivo, publisher errado, ausente e não assinado sem executar instalador (L11-L80). |
| `apps/desktop/scripts/test-workspace-updates.ts` | codigo | `apps/p2-mac/` | [81L] Inicia Electron compilado com entrega local de update e IPC real do Desktop Host em ambiente isolado (L13-L81). |
| `apps/desktop/scripts/uninstall-registration.ps1` | codigo | `apps/p2-mac/` | [87L] Remove de forma segura registros de PATH, protocolo URI, entradas de desinstalação e atalhos pertencentes apenas à instalação alvo (L1-L87). |
| `apps/desktop/scripts/upload-target.ts` | codigo | `apps/p2-mac/` | [177L] CLI de upload COS por alvo (suportando --latest, --purge-only e launcher DPAPI), purge no EdgeOne e tagging git via uploadDesktopTarget (L72). |
| `apps/desktop/scripts/upload-with-credentials.ps1` | codigo | `apps/p2-mac/` | [152L] Script PowerShell (L24-152) que descriptografa credenciais COS via DPAPI (Import-Clixml, L67), limpa variáveis sensíveis do processo filho (L85-90) e executa upload-target.ts ou sonda sem rede redigindo segredos do stdout (L120-128). |
| `apps/desktop/scripts/verify-installed-update-package.ts` | codigo | `apps/p2-mac/` | [125L] Valida caminhos 7-Zip sem links/travessia (validateInstalledUpdateArchivePaths, L18-32) e audita assinatura Authenticode, conteúdo extraído e invariância de hashes de instalador Windows sem executá-lo (verifyInstalledUpdatePackage, L42-112). |
| `apps/desktop/scripts/verify-macos-signature.d.mts` | codigo | `apps/p2-mac/` | [89L] Declarações TypeScript (L8-89) para validação e assinatura codesign, notarização e verificação de .app, .dmg e Mach-Os de runtime macOS. |
| `apps/desktop/scripts/verify-macos-signature.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [214L] Assina binários Mach-O de runtime (signMacOSRuntimeCode, L117-130) e verifica codesign, hardened runtime, stapler e spctl contra identidade/Team ID esperados (verifyMacOSSignature, L150-154; verifyMacOSNotarizedApplication, L162-166). |
| `apps/desktop/scripts/verify-published-windows.ps1` | codigo | `apps/p2-mac/` | [16L] Script PowerShell (L2-16) que valida assinatura Authenticode, thumbprint e TimeStamperCertificate de instalador Windows via Get-AuthenticodeSignature sem acessar token. |
| `apps/desktop/scripts/verify-retained-desktop.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [44L] Revalida assinaturas Authenticode no Windows ou DMG/ZIP notarizado no macOS em tentativas retidas antes da publicação (verifyRetainedDesktopSignatures, L17-44), rejeitando travessia no ZIP (L38). |
| `apps/desktop/scripts/verify-runtime-archive.ts` | codigo | `apps/p2-mac/` | [53L] Verifica integridade SHA-256, bytes e bits executáveis da árvore dsh em app.asar e .unpacked contra desktop-runtime.json (verifyRuntimeArchive, L14-53), rejeitando links no ASAR. |
| `apps/desktop/scripts/windows-asar-unpack.d.mts` | codigo | `apps/p2-mac/` | [18L] Declarações TypeScript (L9-18) para prepareWindowsAsarUnpack e verifyWindowsAsarUnpack no desempacotamento de PEs Windows. |
| `apps/desktop/scripts/windows-asar-unpack.mjs` | codigo | `apps/p2-mac/` | [70L] Configura asarUnpack no electron-builder para PEs Windows preservando bytes (prepareWindowsAsarUnpack, L26-48) e valida no app.asar que cada PE está desempacotado e idêntico (verifyWindowsAsarUnpack, L58-70). |
| `apps/desktop/scripts/windows-directory-installer.d.mts` | codigo | `apps/p2-mac/` | [32L] Declarações TypeScript (L8-32) para o adaptador NSIS de substituição em estágio de diretórios no Windows. |
| `apps/desktop/scripts/windows-directory-installer.mjs` | codigo | `apps/p2-mac/` | [136L] Aplica patch em NsisTarget do electron-builder (installWindowsDirectoryInstaller, L67-97) para extração e promoção de diretórios, assinatura de 7za.exe (L84) e limpeza segura (directoryUninstaller, L104-136). |
| `apps/desktop/scripts/windows-package-settings.d.mts` | codigo | `apps/p2-mac/` | [7L] Declaração TypeScript (L7) de resolveWindowsPackageSettings para limites e compressão de empacotamento Windows. |
| `apps/desktop/scripts/windows-package-settings.mjs` | codigo | `apps/p2-mac/` | [23L] Valida limites de concorrência do cache de assinatura (1-8), workers de pack e compressão NSIS (0-9) em resolveWindowsPackageSettings (L9-23). |
| `apps/desktop/scripts/windows-packaging-priority.ps1` | codigo | `apps/p2-mac/` | [59L] Script PowerShell com P/Invoke em ntdll.dll (DshPackagingPriority, L12-30) que normaliza prioridades de CPU, I/O e página de memória do processo de empacotamento (L31-52). |
| `apps/desktop/scripts/windows-packaging-summary.d.mts` | codigo | `apps/p2-mac/` | [7L] Declaração TypeScript (L7) de windowsPackagingSummary para tabela de resumo do workflow Windows. |
| `apps/desktop/scripts/windows-packaging-summary.mjs` | codigo | `apps/p2-mac/` | [45L] Renderiza tabela Markdown com escape HTML de parâmetros allowlisted e metadados do GitHub Actions para GITHUB\_STEP\_SUMMARY (windowsPackagingSummary, L15-40). |
| `apps/desktop/scripts/windows-runner-launcher.cs` | codigo | `apps/p2-mac/` | [75L] Executável GUI C# (WindowsRunnerLauncher, L9-75) que grava process.json, drena stdout/stderr de run.ps1 com timeout de 5s e desabilita a tarefa no Task Scheduler via COM ao falhar (DisableTask, L64-74). |
| `apps/desktop/scripts/windows-runner-network.ps1` | codigo | `apps/p2-mac/` | [80L] Valida runner-network.json (Read-RunnerNetwork, L2-28), aplica variáveis de proxy (Set-RunnerNetwork, L31-37) e sonda conectividade HEAD via Node antes de iniciar o runner (Wait-RunnerNetwork, L40-80). |
| `apps/desktop/scripts/windows-runner-processes.cs` | codigo | `apps/p2-mac/` | [50L] Classe C# P/Invoke em kernel32.dll (DshRunnerProcesses.ReadParents, L30-49) que lê mapa PID-&gt;PPID via CreateToolhelp32Snapshot sem requerer permissões WMI/CIM. |
| `apps/desktop/scripts/windows-runner-scheduler.ps1` | codigo | `apps/p2-mac/` | [72L] Helpers PowerShell de criação e registro COM de tarefas no Task Scheduler (New-WindowsRunnerTaskDefinition, L2-28; Register-WindowsRunnerBootTask, L31-46) com entrada isolada de credencial. |
| `apps/desktop/scripts/windows-runner-task.ps1` | codigo | `apps/p2-mac/` | [178L] Gerenciador PowerShell de ciclo de vida da tarefa do runner Windows (install/register-boot/start/stop/status/uninstall, L4-178) com checagem de links, compilação csc.exe (L88-91) e parada da árvore via taskkill (L146-162). |
| `apps/desktop/scripts/windows-runtime-signature.d.mts` | codigo | `apps/p2-mac/` | [62L] Declarações TypeScript (L2-62) para inspeção, preservação, enumeração e assinatura Authenticode de binários PE. |
| `apps/desktop/scripts/windows-runtime-signature.mjs` | codigo | `apps/p2-mac/` | [198L] Enumera PEs por cabeçalho MZ/PE (inspectPortableExecutables, L76-108), preserva cópias assinadas idênticas (preserveWindowsRuntimeSignature, L37-50) e coordena cache restore mais assinatura em token (signWindowsCode, L136-182). |
| `apps/desktop/scripts/windows-sign.cmd` | codigo | `apps/p2-mac/` | [17L] Wrapper batch (L1-17) que copia credenciais para variáveis locais, limpa DSH\_DESKTOP\_WINDOWS\_\* do ambiente e executa signtool contra o token SafeNet (L16). |
| `apps/desktop/scripts/windows-sign.d.mts` | codigo | `apps/p2-mac/` | [101L] Declarações TypeScript (L8-101) para createWindowsTokenSigner, redação de erros, reparo de tabela PE e gancho NSIS. |
| `apps/desktop/scripts/windows-sign.mjs` | codigo | `apps/p2-mac/` | [328L] Serializa assinatura em hardware token SafeNet com intertravamento e redação de PIN (createWindowsTokenSigner, L169-246; createRedactedWindowsSigningError, L130-142), repara diretórios Authenticode inválidos (L254-300) e intercepta WineVmManager para bootstrap NSIS (L308-328). |
| `apps/desktop/scripts/windows-signature-batch.d.mts` | codigo | `apps/p2-mac/` | [17L] Declarações TypeScript (L10-17) para parseSignatureRows e inspectSignaturesBatched na verificação Authenticode em lote. |
| `apps/desktop/scripts/windows-signature-batch.mjs` | codigo | `apps/p2-mac/` | [57L] Inspeciona assinaturas Authenticode em lotes de até 4 processos pwsh com 32 arquivos cada (inspectSignaturesBatched, L45-57) validando ordem e formato estritos (parseSignatureRows, L15-27). |
| `apps/desktop/scripts/windows-signature-cache-directory.d.mts` | codigo | `apps/p2-mac/` | [14L] Declarações TypeScript (L6-14) para resolução e preparo seguro do diretório de cache de assinaturas Windows. |
| `apps/desktop/scripts/windows-signature-cache-directory.mjs` | codigo | `apps/p2-mac/` | [38L] Valida caminho local de cache (resolveWindowsSignatureCacheDirectory, L14-21) e executa script ACL verificando realpath sem redirecionamento (prepareWindowsSignatureCacheDirectory, L29-38). |
| `apps/desktop/scripts/windows-signature-cache-directory.ps1` | codigo | `apps/p2-mac/` | [40L] Script PowerShell (L2-40) que verifica disco fixo e ausência de reparse points e aplica DACL privado ao usuário atual no diretório de cache de assinatura. |
| `apps/desktop/scripts/windows-signature-cache.d.mts` | codigo | `apps/p2-mac/` | [76L] Declarações TypeScript (L5-76) para createCachedSigner, migrateSignatureCache e maintainSignatureCache. |
| `apps/desktop/scripts/windows-signature-cache.mjs` | codigo | `apps/p2-mac/` | [220L] Cache endereçado por conteúdo de PEs assinados (createCachedSigner, L131-220) com checagem de digest e timestamp antes de restaurar sem hardware, além de migração e limpeza atômica (L56-124). |
| `apps/desktop/scripts/windows-signing-preflight.ts` | codigo | `apps/p2-mac/` | [106L] Preflight de assinatura Windows (preflightWindowsSigning, L37-93) que checa certificado, ausência de falhas/locks retidos (L52-59), chave pública do token sem PIN (L76-81) e assina/verifica um executável sonda nunca executado. |
| `apps/desktop/scripts/windows-signing-stage.d.mts` | codigo | `apps/p2-mac/` | [16L] Declaração TypeScript (L2-16) de withWindowsSigningStage para exclusão mútua de estágios de assinatura. |
| `apps/desktop/scripts/windows-signing-stage.mjs` | codigo | `apps/p2-mac/` | [62L] Serializa estágios de assinatura e cache por usuário abrindo stage.lock via CreateFileW com koffi e share=0 (withWindowsSigningStage, L28-62). |
| `apps/desktop/scripts/windows-signing-state.d.mts` | codigo | `apps/p2-mac/` | [14L] Declaração TypeScript (L6-14) de beginWindowsSigningAttempt para intertravamento de tentativa em hardware token. |
| `apps/desktop/scripts/windows-signing-state.mjs` | codigo | `apps/p2-mac/` | [49L] Adquire intertravamento exclusivo attempt.json ('wx', L24) antes de invocar SignTool (beginWindowsSigningAttempt, L13-49), removendo-o somente em success() para evitar novas tentativas automáticas de PIN após falha. |
| `apps/desktop/scripts/windows-timestamp.d.mts` | codigo | `apps/p2-mac/` | [30L] Declarações TypeScript (L10-30) para normalização de assinatura e timestamping em cópias isoladas. |
| `apps/desktop/scripts/windows-timestamp.mjs` | codigo | `apps/p2-mac/` | [107L] Executa timestamping em até 3 cópias isoladas sem repetir assinatura em hardware (completeWindowsSignature, L39-107), validando invariância via signtool remove /u (normalizeWindowsSignature, L23-31) antes do rename atômico. |
| `apps/desktop/scripts/windows-token-identity.ts` | codigo | `apps/p2-mac/` | [87L] Consulta chaves públicas RSA do container SafeNet sem PIN (inspectWindowsTokenIdentity, L50-72), converte PUBLICKEYBLOB em SPKI (publicBlobKey, L27-43) e compara contra o certificado configurado. |
| `apps/desktop/scripts/windows-token-public-key.cs` | codigo | `apps/p2-mac/` | [94L] Código C# P/Invoke em advapi32.dll (DshTokenPublicKey.Read, L54-94) que exporta chaves públicas do container eToken via CRYPT\_VERIFYCONTEXT / CRYPT\_SILENT sem autenticação. |
| `apps/desktop/scripts/windows-token-public-key.ps1` | codigo | `apps/p2-mac/` | [4L] Script PowerShell de 4 linhas (L1-4) que carrega windows-token-public-key.cs e imprime as chaves públicas em JSON. |
| `apps/desktop/src/account-backend.ts` | codigo | `apps/p2-mac/Sources/P2Mac/RadiusAccount.swift` | [138L] Cliente de conta do shell Desktop (desktopAccountBackend, L86-138) que valida AccountView e destinos HTTPS/loopback (accountView, L11-45; validateBrowserDestination, L48-54) e assina streams WebSocket de estado, expiração e analytics. |
| `apps/desktop/src/backend-controller.ts` | codigo | `apps/p2-mac/Sources/P2Mac/ServerController.swift` | [157L] Controlador de ciclo de vida do backend Desktop (DesktopBackendController, L33-157) que serializa start/stop/close, aguarda cleanup anterior e publica estados starting/ready/error. |
| `apps/desktop/src/background-notice.ts` | codigo | `apps/p2-mac/` | [56L] Gerencia confirmação única no Windows antes de minimizar para a bandeja (DesktopBackgroundNotice, L18-56), persistindo marcador em disco somente após confirmação. |
| `apps/desktop/src/browser-guests.ts` | codigo | `apps/p2-mac/Sources/P2Mac/BrainPage.swift` | [170L] Gerencia partições isoladas e políticas rígidas de &lt;webview&gt; da barra lateral (DesktopBrowserGuests, L16-170), travando webPreferences, negando permissões/downloads e bloqueando requisições ao Host local (isApplicationHost, L163-169). |
| `apps/desktop/src/client-metadata.ts` | codigo | `apps/p2-mac/` | [29L] Lê DSH\_CLIENT\_VERSION embutida no build (desktopClientVersion, L9-15) e monta AccountClientMetadata com locale e offset de fuso horário em segundos (desktopClientMetadata, L22-29). |
| `apps/desktop/src/client/WelcomePage.tsx` | codigo | `apps/p2-mac/Sources/P2Mac/BrainPage.swift` | [226L] Componente React da tela de boas-vindas do Desktop (Welcome, L18-226) cobrindo entrada, validação e salvamento de API key (saveKey, L89-114), fluxo de login via navegador com cópia de link e toast de sessão expirada. |
| `apps/desktop/src/client/styles.d.ts` | codigo | `apps/p2-mac/` | [2L] Declaração ambiente TypeScript para importação de módulos \*.css no renderer Welcome. |
| `apps/desktop/src/client/welcome.tsx` | codigo | `apps/p2-mac/` | [19L] Entrada do renderer Welcome (L15-19) que monta &lt;Welcome&gt; sincronamente via flushSync e desmonta em pagehide. |
| `apps/desktop/src/command-installation.ts` | codigo | `apps/p2-mac/` | [268L] Gerencia instalação e remoção reversível do symlink do comando CLI (installFileCommand, L185-225; removeFileCommand, L233-268) sob withFileLock, fingerprints SHA-256 de lstat/readlink e preservação/restauração do lançador anterior. |
| `apps/desktop/src/command-management.ts` | codigo | `apps/p2-mac/` | [239L] Coordena diálogos nativos de gerenciamento do comando CLI dsh (DesktopCommandManager, L124-239), detectando sombreamento no shell de login (shellCommand, L112-121) e escalando privilégios via osascript no macOS (L144-166). |
| `apps/desktop/src/command-manager-entry.ts` | codigo | `apps/p2-mac/` | [46L] Worker CLI isolado (L8-46) que valida operação/fingerprint e executa comandos de link no macOS ou aciona command-path.ps1 no Windows devolvendo resultado JSON. |
| `apps/desktop/src/core-package-set.ts` | codigo | `apps/p2-mac/` | [183L] Valida descritor desktop-packages.json (parseDesktopCorePackageSet, L54-94), integridade SHA-512 de tarballs locais (verifyDesktopCorePackageSet, L131-159) e lockfiles pnpm contra resolução externa (verifyDesktopCoreLockfile, L170-183). |
| `apps/desktop/src/crash-report.ts` | codigo | `apps/p2-mac/` | [189L] Formata, grava atomicamente ('wx', 0600) e rotaciona relatórios de falha fatal crash-\*.log com tail do console do renderer e erro do Host (RendererConsoleTail, L65-88; writeCrashReport, L152-162; pruneCrashReports, L171-189). |
| `apps/desktop/src/device-info.ts` | codigo | `apps/p2-mac/` | [34L] Coleta descrição do dispositivo sem PII (platform, os, app\_arch, cpu, memory\_gib) para anexo ao formulário de feedback (readDeviceInfo, L10-17). |
| `apps/desktop/src/directory-picker.ts` | codigo | `apps/p2-mac/Sources/P2Mac/BrainPage.swift` | [30L] Registra handler IPC de seleção nativa de diretório (installDesktopDirectoryPicker, L10-30) exigindo janela/mainFrame ativos via assertDesktopSender (L18) e coalescendo chamadas simultâneas. |
| `apps/desktop/src/duration-env.ts` | codigo | `apps/p2-mac/` | [16L] Valida durações em milissegundos de variáveis de ambiente no intervalo seguro de setTimeout (1000..2147483647, resolveDurationMs, L10-16). |
| `apps/desktop/src/fatal-recovery.ts` | codigo | `apps/p2/src/web/app-boundary.tsx` | [148L] Controla diálogo nativo de recuperação após a primeira falha fatal (DesktopFatalRecovery, L51-148), gravando crash report com espera máxima de 1s, tratando EADDRINUSE e oferecendo sair, reiniciar, desabilitar plugins de terceiros ou abrir o relatório. |
| `apps/desktop/src/file-actions.ts` | codigo | `apps/p2-mac/Sources/P2Mac/BrainPage.swift` | [192L] Trata downloads via will-download com reserva exclusiva 'wx' de nome (installFileActions, L32-135) e leitura de imagem para clipboard com redirecionamento manual bloqueado para o Host e limite de bytes (clipboardImageRead, L136-191). |
| `apps/desktop/src/file-drag-files.ts` | codigo | `apps/p2-mac/` | [121L] Gerencia arquivos temporários de drag-and-drop com cota de 64 MiB (DragFiles, L22-121), escrita 'wx' 0600, retenção de 60s após uso (take, L75-88) e limpeza drenada no dispose. |
| `apps/desktop/src/file-drag.ts` | codigo | `apps/p2-mac/` | [167L] Implementa preparação cancelável e startDrag nativo via IPC (installDesktopFileDrag, L68-167), verificando SHA-256 e stat de recursos emprestados na preparação e no disparo do arraste (verifiedVersion, L38-51; sameVersion, L33-36). |
| `apps/desktop/src/host-process.ts` | codigo | `apps/p2-mac/Sources/P2Mac/ServerController.swift` | [414L] Supervisiona o processo filho Node do Host (DesktopHostProcess, L174-414), valida eventos IPC (isDesktopHostEvent, L78-125), entrega autenticação pai-filho, executa controles (updateTasks, inspectQuit, resolveDragResource) e escalona shutdown-&gt;SIGTERM-&gt;SIGKILL (L380-400). |
| `apps/desktop/src/host-protocol.ts` | codigo | `apps/p2-mac/` | [4L] Define a versão do protocolo de ciclo de vida do Desktop Host (DESKTOP\_HOST\_PROTOCOL\_VERSION = 5, L4). |
| `apps/desktop/src/ipc.ts` | codigo | `apps/p2-mac/Sources/P2Mac/HostBridge.swift` | [128L] Define canais IPC privados (DESKTOP\_IPC, L12-47), tipos de atualização e interface preload (DshDesktopProductApi, L93-111), além de assertDesktopSender validando origem dsh-app:// (L121-128). |
| `apps/desktop/src/keybindings.ts` | codigo | `apps/p2/src/tui/keybindings.ts` | [27L] Instancia ShortcutPersistence com leitura/gravação atômica 0600 em userData/keybindings.json (desktopKeybindings, L15-27). |
| `apps/desktop/src/keyboard.ts` | codigo | `apps/p2-mac/Sources/P2Mac/MainMenu.swift` | [303L] Gerencia atalhos customizáveis, aceleradores dinâmicos de menu e interceptação before-input-event na janela, iframes e webviews convidados (installDesktopShortcuts, L19-303), tratando IME/dead-keys, acordes de duas teclas e bloqueio por overlays. |
| `apps/desktop/src/locale-cache.ts` | codigo | `apps/p2-mac/` | [38L] Lê e grava com permissões 0700/0600 o último idioma confirmado do shell em desktop/locale-cache (readDesktopLocaleCache, L11-23; writeDesktopLocaleCache, L30-38). |
| `apps/desktop/src/locale.ts` | codigo | `apps/p2-mac/` | [1614L] Dicionários completos em 8 idiomas (en, zh, ja, es, fr, de, ru, pt) de textos nativos do Electron com resolução de startup e interpolação (resolveDesktopStartupLocale, L1580-1588; formatDesktopMessage, L1591-1596). |
| `apps/desktop/src/login-shell-environment.ts` | codigo | `apps/p2-mac/Sources/P2Mac/LoginEnvironment.swift` | [185L] Lê ambiente de shell de login POSIX via spawn(shell, \['-ilc', ...\]) com delimitadores NUL, proteção contra oh-my-zsh/tmux (PROBE\_ENVIRONMENT, L13), resolução ao 2º marcador e SIGKILL no grupo de processos (readDesktopLoginShellEnvironment, L172-185). |
| `apps/desktop/src/main.ts` | codigo | `apps/p2-mac/Sources/P2Mac/AppDelegate.swift` | [1633L] Entrypoint Electron (`main`L381-1616,`createWindow`L264-379) gerenciando protocolo`dsh-app://`, Host, janelas, menus, tray, updates e shutdown. |
| `apps/desktop/src/mandatory-update-ipc.ts` | codigo | `apps/p2-mac/` | [4L] Constantes IPC `MANDATORY_IPC` (L2-4) do modal obrigatório de atualização. |
| `apps/desktop/src/mandatory-update-policy.ts` | codigo | `apps/p2-mac/` | [240L] Cliente de política `DesktopMandatoryUpdatePolicy`(L130-240) e validadores`resolveDesktopPolicyConfig`(L57-94)/`desktopPolicyPage` (L102-108) com backoff e retenção de bloqueio. |
| `apps/desktop/src/mandatory-update-window.ts` | codigo | `apps/p2-mac/` | [411L] Modal/overlay bloqueante `DesktopMandatoryUpdateWindow` (L51-411) para atualização obrigatória e recuperação em falha de carga. |
| `apps/desktop/src/microphone-permissions.ts` | codigo | `apps/p2-mac/Sources/P2Mac/BrainPage.swift` | [31L] `installMicrophonePermissions`(L16-31) restringindo áudio ao frame principal`dsh-app://app`com consulta macOS`askForMediaAccess`. |
| `apps/desktop/src/node-environment.ts` | codigo | `apps/p2-mac/` | [18L] `desktopNodeEnvironment`(L12-18) definindo`ELECTRON_RUN_AS_NODE=1`,`DSH_DESKTOP_NODE_EXECUTABLE`e`PATH` privado de launchers. |
| `apps/desktop/src/operation-history.ts` | codigo | `apps/p2-mac/` | [176L] `readOperationHistory`(L86-176) e`openSegment`(L58-72) lendo cauda limitada de dois segmentos JSONL com deduplicação por inode`bigint`. |
| `apps/desktop/src/operation-journal.ts` | codigo | `apps/p2-mac/` | [208L] `OperationJournal`(L23-208) gravando registros de operações em dois segmentos JSONL rotacionados com fila limitada,`drain` e reparo. |
| `apps/desktop/src/operation-report-job.ts` | codigo | `apps/p2-mac/` | [106L] `runOperationReportJob`(L36-106) executando coleta de histórico em`Worker` (32 MiB heap) com timeout e graça de cancelamento. |
| `apps/desktop/src/operation-report-worker.ts` | codigo | `apps/p2-mac/` | [36L] Entrypoint de Worker (L1-36) validando `workerData`com Zod e invocando`appendOperationReport`(L31) sob`AbortController`. |
| `apps/desktop/src/operation-report.ts` | codigo | `apps/p2-mac/` | [62L] `appendOperationReport` (L22-62) anexando resumo limitado em bytes do histórico ao relatório básico de crash já salvo. |
| `apps/desktop/src/owned-directory.ts` | codigo | `apps/p2-mac/` | [26L] `removeOwnedDirectory`(L11-26) removendo diretórios recursivamente e fazendo apenas`unlink` em symlinks/junctions sem seguir alvos. |
| `apps/desktop/src/parent-authentication.ts` | codigo | `apps/p2-mac/Sources/P2Mac/LocalSignIn.swift` | [39L] `DesktopParentAuthentication`(L6-39) gerando segredo de 32 bytes e enviando cookie privado ao Host via canal IPC`desktop-auth`. |
| `apps/desktop/src/paths.ts` | codigo | `apps/p2/src/runtime/host-dirs.ts` | [22L] `resolveDesktopPaths`(L17-22) resolvendo caminhos`profile`e`lock`sob`resolveDshHome()`. |
| `apps/desktop/src/platform-ipc.ts` | codigo | `apps/p2-mac/` | [12L] Canais IPC `PLATFORM_IPC`(L3-9) e tipo`PlatformLocale` (L12) para bridge da visão Platform. |
| `apps/desktop/src/platform-view.ts` | codigo | `apps/p2-mac/Sources/P2Mac/BrainPage.swift` | [273L] `DesktopPlatformView`(L42-273) e`platformBounds`(L21-31) isolando`WebContentsView` em partições por conta com limpeza de storage. |
| `apps/desktop/src/policy-test-auth.ts` | codigo | `apps/p2-mac/` | [159L] `DesktopPolicyTestAuth`(L16-159) gerenciando`BrowserWindow` efêmero isolado para login Feishu de política de teste. |
| `apps/desktop/src/preload-app.ts` | codigo | `apps/p2-mac/Sources/P2Mac/HostBridge.swift` | [135L] Preload principal (`createProductApi`L16-87) expondo`dshDesktop`,`dshDesktopBoot`,`dshPlatform`,`dshOnboarding`e`__DSH_HOST_PATHS__`para`dsh-app://app`. |
| `apps/desktop/src/preload-browser.ts` | codigo | `apps/p2-mac/` | [32L] `createDesktopBrowserBridge` (L7-32) gerenciando leases do navegador lateral e listeners de abertura por lease. |
| `apps/desktop/src/preload-mandatory-overlay.ts` | codigo | `apps/p2-mac/` | [85L] `installMandatoryUpdateOverlay`(L8-85) montando iframe em shadow DOM fechado no Windows ligado por`MessageChannel`. |
| `apps/desktop/src/preload-mandatory.ts` | codigo | `apps/p2-mac/` | [16L] Preload isolado (L6-16) expondo `dshMandatoryUpdate`apenas para`dsh-app://shell/mandatory-update.html`. |
| `apps/desktop/src/preload-menu.ts` | codigo | `apps/p2-mac/` | [113L] `installWindowsMenu` (L10-113) renderizando menubar na titlebar do Windows com restauração de foco e seleção do editor. |
| `apps/desktop/src/preload-platform-account.ts` | codigo | `apps/p2-mac/` | [46L] Preload sandboxed da Platform (L5-46) expondo `window.dsh` com token síncrono e locale apenas na origem permitida. |
| `apps/desktop/src/preload-platform.ts` | codigo | `apps/p2-mac/Sources/P2Mac/WindowChrome.swift` | [33L] `markDocumentPlatform`(L10-17) e`syncWindowFullscreen`(L24-33) espelhando plataforma e fullscreen em`<html>`. |
| `apps/desktop/src/preload-theme.ts` | codigo | `apps/p2/src/web/theme.ts` | [34L] `syncNativeTheme`(L18-34) observando`data-ds-theme-source`via`MutationObserver`para atualizar`nativeTheme`. |
| `apps/desktop/src/preload-update-dialog.ts` | codigo | `apps/p2-mac/` | [14L] Preload isolado (L5-14) expondo `dshUpdateDialog`apenas para`dsh-app://shell/update-dialog.html`. |
| `apps/desktop/src/preload-welcome.ts` | codigo | `apps/p2-mac/` | [29L] Preload (L8-29) expondo `dshWelcome` com locale por argumento de processo e ações IPC de boas-vindas. |
| `apps/desktop/src/preload-windows.ts` | codigo | `apps/p2-mac/` | [62L] `syncWindowsAppearance`(L8-62) medindo cores CSS via canvas 1x1 para atualizar`titleBarOverlay` e idioma no Windows. |
| `apps/desktop/src/project-manager.ts` | codigo | `apps/p2-mac/` | [175L] `DesktopProjectManager`(L60-129) e geradores de metadados pnpm (`createRuntimeProjectMetadata` L133-149) com lock PID exclusivo. |
| `apps/desktop/src/quit-confirmation.ts` | codigo | `apps/p2-mac/` | [96L] `DesktopQuitConfirmation`(L38-96) e`resolveDesktopQuitPrompt` (L15-21) confirmando saída quando o Host relata tarefas ativas/agendadas. |
| `apps/desktop/src/release.ts` | codigo | `apps/p2-mac/` | [35L] Tipo `DesktopRelease`(L7-14) e`parseDesktopRelease` (L21-35) validando versões semver de shell, dsh, Node e pnpm. |
| `apps/desktop/src/runtime-tree.ts` | codigo | `apps/p2-mac/` | [239L] `writeDesktopRuntimeAsync`(L141-148),`readDesktopRuntime`(L175-205) e`verifyDesktopRuntime` (L214-239) selando/verificando SHA-256 e bits executáveis da árvore de runtime. |
| `apps/desktop/src/settings-file.ts` | codigo | `apps/p2/src/runtime/settings.ts` | [166L] `DesktopSettingsFile`(L78-166) e`isDesktopUpdateChannel` (L64-66) com lock de arquivo, escrita atômica e validação por campo Zod. |
| `apps/desktop/src/settings.ts` | codigo | `apps/p2/src/runtime/settings.ts` | [26L] `readDesktopSettings`(L14-26) inicializando configurações na partida e aplicando fallback seguro`false` para popup de teste. |
| `apps/desktop/src/single-instance.ts` | codigo | `apps/p2/src/runtime/process-lock.ts` | [26L] `claimDesktopSingleInstance` (L16-26) reivindicando lock de instância única e focando o owner em relançamentos. |
| `apps/desktop/src/startup-error.ts` | codigo | `apps/p2-mac/` | [13L] `desktopErrorState`(L8-13) serializando`Error`e`AggregateError` aninhados para envio ao renderer. |
| `apps/desktop/src/tray.ts` | codigo | `apps/p2-mac/Sources/P2Mac/AppDelegate.swift` | [48L] `DesktopTray` (L18-48) gerenciando ícone e menu contextual localizado na bandeja do Windows. |
| `apps/desktop/src/update-attention.ts` | codigo | `apps/p2-mac/` | [74L] `DesktopUpdateAttention`(L6-74) disparando notificação do SO,`flashFrame`(Win) e`dock.bounce` (Mac) para confirmação de update. |
| `apps/desktop/src/update-channel.ts` | codigo | `apps/p2-mac/` | [18L] `desktopUpdateChannel`(L12-18) lendo`dshDesktopUpdateChannel`(`nightly`/`stable`) do manifesto empacotado. |
| `apps/desktop/src/update-cleanup-log.ts` | codigo | `apps/p2-mac/` | [29L] `recordUpdateCleanupFailure`(L17-29) persistindo falhas de limpeza de cache em`update-cleanup.jsonl` com flush síncrono. |
| `apps/desktop/src/update-configuration.ts` | codigo | `apps/p2-mac/` | [45L] Classificadores `configurationFailure`(L11-15),`channelSaveFailure`(L22-29) e`configurationMessage` (L37-45) para erros de canal/configuração. |
| `apps/desktop/src/update-coordinator.ts` | codigo | `apps/p2-mac/Sources/P2Mac/Updater.swift` | [287L] `DesktopUpdateCoordinator`(L18-287) coordenando check, download, troca de canal e`quitAndInstall`sobre`electron-updater`. |
| `apps/desktop/src/update-dialog.ts` | codigo | `apps/p2-mac/` | [195L] `DesktopUpdateDialog`(L46-195) renderizando diálogos modais isolados via IPC`UPDATE_DIALOG_IPC` (L7) com revisão anti-stale. |
| `apps/desktop/src/update-error.ts` | codigo | `apps/p2-mac/` | [29L] `DesktopUpdatePreparationError`(L5-12) e`downloadFailureDetails`(L19-29) classificando códigos`ENOSPC`/`EACCES`/`EBUSY`. |
| `apps/desktop/src/update-journal.ts` | codigo | `apps/p2-mac/` | [74L] `DesktopUpdateJournal`(L33-74) e`desktopUpdateJournalState` (L20-30) gravando trilha JSONL whitelisted de marcos de update. |
| `apps/desktop/src/update-overlay.ts` | codigo | `apps/p2-mac/` | [83L] `DesktopUpdateOverlays`(L26-83) anexando`WebContentsView` sobre o conteúdo da janela principal bloqueando input de fundo. |
| `apps/desktop/src/update-presentation.ts` | codigo | `apps/p2-mac/` | [58L] `desktopUpdateErrorSummary`(L26-45) e`presentDesktopUpdate` (L51-58) projetando estado e erros semânticos localizados para a UI. |
| `apps/desktop/src/update-schedule.ts` | codigo | `apps/p2-mac/` | [105L] `DesktopUpdateSchedule`(L30-105) e`resolveDesktopUpdateScheduleConfig` (L19-28) agendando checks periódicos com backoff exponencial e jitter. |
| `apps/desktop/src/update-settings.ts` | codigo | `apps/p2-mac/` | [52L] `DesktopUpdateSettings`(L12-52) carregando e salvando canal selecionado com registro de falha em`.save.jsonl`. |
| `apps/desktop/src/update-window.ts` | codigo | `apps/p2-mac/` | [34L] `prepareDesktopUpdateWindow` (L16-34) saindo de fullscreen no macOS antes de diálogos com timeout de 5s. |
| `apps/desktop/src/updates/electron-updater/channel.ts` | codigo | `apps/p2-mac/` | [14L] `selectUpdateChannel`(L9-14) configurando canal em`AppUpdater`mantendo`allowDowngrade=false`e`allowPrerelease=true`. |
| `apps/desktop/src/updates/electron-updater/discard.ts` | codigo | `apps/p2-mac/` | [62L] `discardDesktopUpdate`(L16-62) encerrando servidor HTTP local e resetando campos internos e cache do`electron-updater` 6.x. |
| `apps/desktop/src/updates/electron-updater/http-executor.ts` | codigo | `apps/p2-mac/` | [53L] `DesktopUpdateHttpExecutor`(L6-53) estendendo`ElectronHttpExecutor` com timeout de inatividade por headers e chunks. |
| `apps/desktop/src/web-document.ts` | codigo | `apps/p2/src/hosts/web.ts` | [99L] `serveWebDocument`(L18-36),`removeLegacyHostCookies`(L51-56) e`forwardWebRequest` (L83-99) para proxy local autenticado. |
| `apps/desktop/src/welcome-api.ts` | codigo | `apps/p2-mac/` | [75L] Contrato `WELCOME_IPC`(L8-18),`WelcomeApi`(L57-60) e predicado`needsWelcome` (L73-75) da tela de onboarding. |
| `apps/desktop/src/welcome-backend.ts` | codigo | `apps/p2/plugins/login/logins.ts` | [159L] `connectDesktopWelcome` (L46-159) consultando settings/credenciais/provedores via RPC do Host e gravando API key. |
| `apps/desktop/src/welcome-window.ts` | codigo | `apps/p2-mac/` | [132L] `welcomeWindowOptions`(L16-49) e`openWelcomeWindow` (L59-132) abrindo janela fixa sandboxed de onboarding com handlers IPC privados. |
| `apps/desktop/src/windows-layout.ts` | codigo | `apps/p2-mac/` | [4L] Constante `WINDOWS_TITLEBAR_HEIGHT` (L4) definindo altura de 40 DIP da titlebar customizada no Windows. |
| `apps/desktop/tests/account-backend.spec.ts` | teste | `apps/p2-mac/` | [103L] Testes Vitest de projeção de conta e stream WS. |
| `apps/desktop/tests/acl-skill.built.e2e.ts` | teste | `apps/p2-mac/` | [78L] Teste E2E Windows executando skill de ACL dentro de ASAR. |
| `apps/desktop/tests/backend-controller.spec.ts` | teste | `apps/p2-mac/` | [175L] Testes Vitest do controlador de ciclo de vida do Host. |
| `apps/desktop/tests/background-notice.spec.ts` | teste | `apps/p2-mac/` | [95L] Testes Vitest do aviso único de fechamento em segundo plano. |
| `apps/desktop/tests/cli-launcher.spec.ts` | teste | `apps/p2-mac/` | [87L] Testes Vitest de argumentos e symlinks dos scripts `dsh` CLI. |
| `apps/desktop/tests/client-metadata.spec.ts` | teste | `apps/p2-mac/` | [18L] Testes Vitest de metadados e versão embutida do cliente. |
| `apps/desktop/tests/command-installation.spec.ts` | teste | `apps/p2-mac/` | [271L] Testes Vitest de instalação atômica e recibos do comando CLI. |
| `apps/desktop/tests/command-management.spec.ts` | teste | `apps/p2-mac/` | [39L] Testes Vitest e snapshots de cópia de gerenciamento CLI. |
| `apps/desktop/tests/command-manager-flow.spec.ts` | teste | `apps/p2-mac/` | [162L] Testes Vitest de fluxo do gerenciador de comando e AppleScript. |
| `apps/desktop/tests/command-path.spec.ts` | teste | `apps/p2-mac/` | [26L] Teste Windows PowerShell de preservação do PATH no registro. |
| `apps/desktop/tests/core-package-set.spec.ts` | teste | `apps/p2-mac/` | [103L] Testes Vitest de integridade do conjunto de tarballs core. |
| `apps/desktop/tests/crash-report.spec.ts` | teste | `apps/p2-mac/` | [117L] Testes Vitest de formatação, escrita 0600 e poda de crash reports. |
| `apps/desktop/tests/cua-optional-package.spec.ts` | teste | `apps/p2-mac/` | [133L] Testes Vitest de instalação fria pnpm dos pacotes opcionais CUA. |
| `apps/desktop/tests/desktop-build-commit.spec.ts` | teste | `apps/p2-mac/` | [95L] Testes Vitest de commit de build e preflight de toolchain. |
| `apps/desktop/tests/desktop-build-paths.spec.ts` | teste | `apps/p2-mac/` | [94L] Testes Vitest de isolamento de diretórios e caches de build. |
| `apps/desktop/tests/desktop-build-version-discovery.spec.ts` | teste | `apps/p2-mac/` | [92L] Testes Vitest de descoberta e numeração de versões de artefatos. |
| `apps/desktop/tests/desktop-build-version.spec.ts` | teste | `apps/p2-mac/` | [65L] Testes Vitest de validação semver e prefixo de versão de build. |
| `apps/desktop/tests/desktop-bundle-imports.spec.ts` | teste | `apps/p2-mac/` | [121L] Testes Vitest e Rolldown da política de imports empacotados. |
| `apps/desktop/tests/desktop-channel-version.spec.ts` | teste | `apps/p2-mac/` | [55L] Testes Vitest de modos de versão CI e canal `electron-builder`. |
| `apps/desktop/tests/desktop-cli.spec.ts` | teste | `apps/p2-mac/` | [40L] Testes Vitest de despacho CLI desktop com pnpm e ASAR. |
| `apps/desktop/tests/desktop-edgeone.spec.ts` | teste | `apps/p2-mac/` | [79L] Testes Vitest de purga de cache EdgeOne e redação de erros. |
| `apps/desktop/tests/desktop-package-environment.spec.ts` | teste | `apps/p2-mac/` | [390L] Testes Vitest de ambiente, concorrência e assinatura no empacotamento. |
| `apps/desktop/tests/desktop-policy-environment.spec.ts` | teste | `apps/p2-mac/` | [60L] Testes Vitest de configuração e origens da política de update. |
| `apps/desktop/tests/desktop-publication-preflight.spec.ts` | teste | `apps/p2-mac/` | [86L] Testes Vitest de preflight de publicação, retenção e staging percentual. |
| `apps/desktop/tests/desktop-publication-summary.spec.ts` | teste | `apps/p2-mac/` | [56L] Testes Vitest de sumário Markdown escapado de publicação desktop. |
| `apps/desktop/tests/desktop-publish-local-preflight.spec.ts` | teste | `apps/p2-mac/` | [50L] Testes Vitest de preflight local de publicação antes de install. |
| `apps/desktop/tests/desktop-publish-preflight.spec.ts` | teste | `apps/p2-mac/` | [50L] Testes Vitest de validação paginada de artefatos no preflight CI. |
| `apps/desktop/tests/desktop-publish-tag.spec.ts` | teste | `apps/p2-mac/` | [92L] Testes Vitest de criação idempotente de tag GitHub via API. |
| `apps/desktop/tests/desktop-publish-templates.spec.ts` | teste | `apps/p2-mac/` | [35L] Testes Vitest dos templates `.json.example` de publicação por plataforma. |
| `apps/desktop/tests/desktop-release-tag.spec.ts` | teste | `apps/p2-mac/` | [79L] Testes Vitest de tagging git `desktop-v*` e recuperação de falhas. |
| `apps/desktop/tests/desktop-rollback.spec.ts` | teste | `apps/p2-mac/` | [79L] Testes Vitest de rollback de feed YAML com verificação de binário. |
| `apps/desktop/tests/desktop-rollout.spec.ts` | teste | `apps/p2-mac/` | [437L] Testes de rollout gradual COS, purge EdgeOne e workflow CI. |
| `apps/desktop/tests/desktop-upload-plan.spec.ts` | teste | `apps/p2-mac/` | [359L] Testes do planejamento de upload e feeds no COS. |
| `apps/desktop/tests/desktop-upload-run.spec.ts` | teste | `apps/p2-mac/` | [205L] Testes de upload COS via loopback com journal e sem retry. |
| `apps/desktop/tests/development-app.spec.ts` | teste | `apps/p2-mac/` | [23L] Teste do launcher dev Electron preservando caminhos sem shell eval. |
| `apps/desktop/tests/development-project.spec.ts` | teste | `apps/p2-mac/scripts/package-app.sh` | [125L] Testes de montagem do projeto dev e desktop-runtime.json via symlinks. |
| `apps/desktop/tests/development-state.spec.ts` | teste | `apps/p2-mac/` | [75L] Testes de migração de estado dev com trava SingletonLock. |
| `apps/desktop/tests/device-info.spec.ts` | teste | `apps/p2-mac/` | [50L] Testes unitários de leitura e formatação de telemetria de hardware. |
| `apps/desktop/tests/directory-picker.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/BrainPage.swift` | [82L] Testes IPC do seletor nativo de diretórios e guarda de origem. |
| `apps/desktop/tests/fatal-recovery.spec.ts` | teste | `apps/p2/src/web/app-boundary.tsx` | [351L] Testes do diálogo de recuperação fatal, crash-report e limite UTF-16. |
| `apps/desktop/tests/file-actions.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/BrainPage.swift` | [213L] Testes de download nativo via Electron, colisão de nomes e redirecionamento. |
| `apps/desktop/tests/file-drag-files.spec.ts` | teste | `apps/p2-mac/` | [67L] Testes do buffer temporário DragFiles, cota de 64 MiB e nomes Windows. |
| `apps/desktop/tests/file-drag-release.spec.ts` | teste | `apps/p2-mac/` | [93L] Testes de liberação concorrente, graça e descarte de arquivos DragFiles. |
| `apps/desktop/tests/file-drag.spec.ts` | teste | `apps/p2-mac/` | [165L] Testes IPC do drag nativo Electron, ícone e autorização do Host. |
| `apps/desktop/tests/fixtures/artifact-update-server.mjs` | teste | `apps/p2-mac/` | [109L] Servidor HTTP loopback com ranges/blockmap e injeção de corrupção. |
| `apps/desktop/tests/fixtures/cli-console-probe.cpp` | teste | `apps/p2-mac/` | [50L] Sonda Win32 C++ em console isolado para eventos CTRL\_C/CTRL\_BREAK via JobObject. |
| `apps/desktop/tests/fixtures/command-path.ps1` | teste | `apps/p2-mac/` | [152L] Fixture PowerShell testando registro HKCU de PATH, ESTALE e desinstalação. |
| `apps/desktop/tests/fixtures/host-update-control.mjs` | teste | `apps/p2-mac/` | [4L] Plugin Cordis de teste expondo serviços do Host de qualificação. |
| `apps/desktop/tests/fixtures/host-update-qualification.mjs` | teste | `apps/p2-mac/` | [206L] Driver de qualificação exercitando updateTasks lock/unlock contra Host real. |
| `apps/desktop/tests/fixtures/installed-update-network.ps1` | teste | `apps/p2-mac/` | [44L] Fixture PowerShell simulando cmdlets NetFirewallRule para testes de rede. |
| `apps/desktop/tests/fixtures/installed-update-packaging.mjs` | teste | `apps/p2-mac/` | [19L] Fixture inerte simulando saída de empacotamento e leitura de PIN. |
| `apps/desktop/tests/fixtures/installer-directory-smoke.nsi` | teste | `apps/p2-mac/` | [74L] Script NSIS smoke-testando transação atômica e rollback de diretórios. |
| `apps/desktop/tests/fixtures/installer-write-failure-smoke.nsi` | teste | `apps/p2-mac/` | [55L] Script NSIS demonstrando falhas parciais de extração em arquivos travados. |
| `apps/desktop/tests/fixtures/local-updater.mjs` | teste | `apps/p2-mac/Sources/P2Mac/Updater.swift` | [390L] Qualificação Electron de NsisUpdater, retries, ENOSPC e atualização obrigatória. |
| `apps/desktop/tests/fixtures/macos-cache-writer.mjs` | teste | `apps/p2-mac/` | [15L] Fixture multiprocesso testando cache de assinatura macOS com IPC. |
| `apps/desktop/tests/fixtures/mandatory-frame.mjs` | teste | `apps/p2-mac/` | [35L] Proxy de driver para frame de atualização obrigatória no Windows. |
| `apps/desktop/tests/fixtures/office-conversion-inputs.py` | teste | `apps/p2-mac/` | [20L] Fixture Python gerando arquivos docx, xlsx e pptx mínimos. |
| `apps/desktop/tests/fixtures/owned-directory-smoke.mjs` | teste | `apps/p2-mac/` | [29L] Smoke test Electron validando removeOwnedDirectory sem seguir symlinks/junctions. |
| `apps/desktop/tests/fixtures/packaging-failure.mjs` | teste | `apps/p2-mac/` | [14L] Fixture mantendo processo filho vivo até falha simulada de empacotamento. |
| `apps/desktop/tests/fixtures/platform-storage-smoke.mjs` | teste | `apps/p2-mac/Sources/P2Mac/BrainPage.swift` | [126L] Smoke test Electron verificando isolamento de cookies e storage por conta. |
| `apps/desktop/tests/fixtures/pnpm-smoke.mjs` | teste | `apps/p2-mac/` | [69L] Smoke test executando pnpm offline sob ELECTRON\_RUN\_AS\_NODE e --expose-internals. |
| `apps/desktop/tests/fixtures/register-test-protocol.cjs` | teste | `apps/p2-mac/` | [4L] Fixture registrando esquema de protocolo isolado via Electron app. |
| `apps/desktop/tests/fixtures/restart-status-owner.nsi` | teste | `apps/p2-mac/` | [37L] Script NSIS segurando diretório para testar banner de reinicialização. |
| `apps/desktop/tests/fixtures/runtime-payload-smoke.mjs` | teste | `apps/p2-mac/scripts/smoke-app.sh` | [160L] Smoke test do runtime empacotado: pnpm, koffi, sharp, html, pty e rg. |
| `apps/desktop/tests/fixtures/signed-updates.mjs` | teste | `apps/p2-mac/Sources/P2Mac/Updater.swift` | [177L] Qualificação Electron de NsisUpdater validando Authenticode, SHA-512 e blockmap diferencial. |
| `apps/desktop/tests/fixtures/signing-interlock.mjs` | teste | `apps/p2-mac/` | [6L] Fixture exercitando trava de arquivo de assinatura Windows em disco. |
| `apps/desktop/tests/fixtures/update-dialogs.mjs` | teste | `apps/p2-mac/` | [169L] Qualificação Electron exercitando DesktopUpdateDialog, DesktopBackgroundNotice e foco. |
| `apps/desktop/tests/fixtures/update-overlay-visibility.mjs` | teste | `apps/p2-mac/` | [59L] Qualificação Electron verificando visibilidade e foco de overlays de atualização. |
| `apps/desktop/tests/fixtures/update-server.mjs` | teste | `apps/p2-mac/` | [91L] Servidor HTTP loopback de feeds e políticas com barreiras de sincronização. |
| `apps/desktop/tests/fixtures/update-theme.mjs` | teste | `apps/p2-mac/Sources/P2Mac/Diagnostics.swift` | [101L] Qualificação Chromium validando tokens CSS e alternância de tema claro/escuro. |
| `apps/desktop/tests/fixtures/windows-pty-exit.cjs` | teste | `apps/p2-mac/` | [28L] Sonda node-pty Windows testando saída natural e limpeza ConPTY. |
| `apps/desktop/tests/fixtures/windows-signing-stage.mjs` | teste | `apps/p2-mac/` | [27L] Fixture multiprocesso exercitando estágio de assinatura Windows e reuso de cache. |
| `apps/desktop/tests/fixtures/windows-token-public-key-fake.cs` | teste | `apps/p2-mac/` | [49L] Mock C# de API CSP Win32 testando leitura e limpeza de chaves públicas de token. |
| `apps/desktop/tests/fixtures/workspace-update-adapters.mjs` | teste | `apps/p2-mac/` | [33L] Adaptadores ESM injetando updater local e registrando consultas ao Host. |
| `apps/desktop/tests/fixtures/workspace-update-host.mjs` | teste | `apps/p2-mac/` | [51L] Plugin Cordis de controle HTTP para enfileirar tarefas e travar shutdown do Host. |
| `apps/desktop/tests/fixtures/workspace-updates-interactive.mjs` | teste | `apps/p2-mac/` | [82L] Janela Electron interativa para ensaio manual de cenários de atualização. |
| `apps/desktop/tests/fixtures/workspace-updates.mjs` | teste | `apps/p2-mac/` | [437L] Qualificação E2E Electron do fluxo completo de atualização com Host real. |
| `apps/desktop/tests/flock-entry.spec.ts` | teste | `apps/p2-mac/` | [114L] Testes de carregamento lazy e build automático do addon nativo flock. |
| `apps/desktop/tests/harness.ts` | teste | `apps/p2-mac/` | [54L] Harness prepareDesktopHome (L26-L54) isolando variáveis de ambiente e projeto sintético. |
| `apps/desktop/tests/helpers/windows-signing-corpus.ts` | teste | `apps/p2-mac/` | [52L] Helper prepareSigningCorpus (L31-L52) copiando binários com SHA-256 fixado e removendo assinatura. |
| `apps/desktop/tests/helpers/windows-signing-experiment.ts` | teste | `apps/p2-mac/` | [70L] Helper runSigningExperimentBatch (L22-L70) agendando assinaturas concorrentes com AbortSignal. |
| `apps/desktop/tests/host-process.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/ServerController.swift` | [469L] Testes de supervisão DesktopHostProcess, handshake IPC de segredo e encerramento. |
| `apps/desktop/tests/host-update-tasks.spec.ts` | teste | `apps/p2-mac/` | [170L] Testes do controle updateTasks bloqueando requisições HTTP (503) antes da atualização. |
| `apps/desktop/tests/installed-docs-asar.built.e2e.ts` | teste | `apps/p2-mac/` | [93L] Teste E2E Windows lendo docs empacotados em app.asar via PowerShell e Electron Node. |
| `apps/desktop/tests/installed-update-bootstrap.spec.ts` | teste | `apps/p2-mac/` | [93L] Testes do bootstrap de qualificação isolando caminhos persistentes por execução. |
| `apps/desktop/tests/installed-update-builder.spec.ts` | teste | `apps/p2-mac/` | [130L] Testes de congelamento de arquivos e validação de config electron-builder de qualificação. |
| `apps/desktop/tests/installed-update-cos.spec.ts` | teste | `apps/p2-mac/` | [205L] Testes de transporte COS de qualificação com SDK real contra origem loopback. |
| `apps/desktop/tests/installed-update-distribution.spec.ts` | teste | `apps/p2-mac/` | [64L] Testes de planejamento de distribuição para pares de versões de qualificação. |
| `apps/desktop/tests/installed-update-network.spec.ts` | teste | `apps/p2-mac/` | [94L] Testes de plano de falha de rede e script PowerShell de firewall de qualificação. |
| `apps/desktop/tests/installed-update-package-content.spec.ts` | teste | `apps/p2-mac/` | [272L] Testes de integridade de ASAR/runtime e validação de caminhos contra travessia no 7z. |
| `apps/desktop/tests/installed-update-packaging.spec.ts` | teste | `apps/p2-mac/` | [154L] Testes de supervisão de empacotamento Windows, interlock de token e redação de PIN. |
| `apps/desktop/tests/installed-update-publication.spec.ts` | teste | `apps/p2-mac/` | [179L] Testes de publicação em duas fases condicionada a journals de inicialização. |
| `apps/desktop/tests/installed-update-qualification.spec.ts` | teste | `apps/p2-mac/` | [254L] Testes de alocação de qualificação, máquina de estados de journals e coleta. |
| `apps/desktop/tests/installed-update-runtime.spec.ts` | teste | `apps/p2-mac/` | [73L] Testes de preparação e reetiquetagem do runtime para duas versões de qualificação. |
| `apps/desktop/tests/installed-update-signature.spec.ts` | teste | `apps/p2-mac/` | [122L] Testes de verificação somente-leitura de assinatura Authenticode e carimbo de tempo. |
| `apps/desktop/tests/installer-locales.spec.ts` | teste | `apps/p2-mac/` | [77L] Testes de geração LangString NSIS para 8 idiomas e validação de placeholders. |
| `apps/desktop/tests/installer-packaging.spec.ts` | teste | `apps/p2-mac/` | [127L] Testes de configuração electron-builder multiplataforma, política obrigatória e preloads. |
| `apps/desktop/tests/keybindings.spec.ts` | teste | `apps/p2/src/tui/keybindings.ts` | [35L] Testes de persistência de keybindings desktop e preservação de schema futuro. |
| `apps/desktop/tests/keyboard.spec.ts` | teste | `apps/p2-mac/` | [927L] Testa acordes de teclado, isolamento de webview guest e menu Settings. |
| `apps/desktop/tests/locale-cache.spec.ts` | teste | `apps/p2-mac/` | [62L] Testa persistência e fallback do cache de idioma pré-Host. |
| `apps/desktop/tests/locale.spec.ts` | teste | `apps/p2-mac/` | [55L] Testa dicionários de localização desktop, placeholders e idioma inicial. |
| `apps/desktop/tests/logged-notarytool-exit.spec.ts` | teste | `apps/p2-mac/` | [84L] Testa preservação de JSON rejeitado pela Apple e redação na saída. |
| `apps/desktop/tests/logged-notarytool.spec.ts` | teste | `apps/p2-mac/` | [82L] Testa separação submit/wait do notarytool, auth e log redigido. |
| `apps/desktop/tests/login-shell-environment.spec.ts` | teste | `apps/p2-mac/` | [187L] Testa captura de ambiente de shell login, delimitador e timeout/abort. |
| `apps/desktop/tests/macos-app-update-config.spec.ts` | teste | `apps/p2-mac/` | [75L] Testa geração e verificação de app-update.yml para feeds macOS. |
| `apps/desktop/tests/macos-cache-policy.spec.ts` | teste | `apps/p2-mac/` | [59L] Testa chaveamento e verificação estrita da política de cache codesign. |
| `apps/desktop/tests/macos-disk-image-signature.spec.ts` | teste | `apps/p2-mac/` | [58L] Testa verificação de assinatura e identidade de DMGs macOS. |
| `apps/desktop/tests/macos-notarization-proxy.spec.ts` | teste | `apps/p2-mac/` | [273L] Testa transação flock e restauração de proxy macOS na notarização. |
| `apps/desktop/tests/macos-notarized-application.spec.ts` | teste | `apps/p2-mac/` | [45L] Testa qualificação codesign, stapler e spctl de app notarizado. |
| `apps/desktop/tests/macos-package-preset.spec.ts` | teste | `apps/p2-mac/` | [105L] Testa presets de empacotamento, segredos isolados e scripts CI macOS. |
| `apps/desktop/tests/macos-package-settings.spec.ts` | teste | `apps/p2-mac/` | [42L] Testa workers, compressão ZIP e proxies independentes de download/notarização. |
| `apps/desktop/tests/macos-runtime.spec.ts` | teste | `apps/p2-mac/` | [150L] Testa assinatura Mach-O, aliases Python e entitlements JIT no runtime. |
| `apps/desktop/tests/macos-signature-cache-directory.spec.ts` | teste | `apps/p2-mac/` | [63L] Testa validação 0700 não-symlink e reuso externo do cache de assinatura. |
| `apps/desktop/tests/macos-signature-cache.spec.ts` | teste | `apps/p2-mac/` | [139L] Testa cache content-addressed de assinaturas, concorrência e proteção TOCTOU. |
| `apps/desktop/tests/macos-signature.spec.ts` | teste | `apps/p2-mac/` | [300L] Testa config electron-builder, entitlements, signIgnore, DMG ULMO e assinatura. |
| `apps/desktop/tests/macos-signing-keychain.spec.ts` | teste | `apps/p2-mac/` | [69L] Testa ciclo de vida isolado de keychain temporário para codesign. |
| `apps/desktop/tests/macos-signing-walk.spec.ts` | teste | `apps/p2-mac/` | [36L] Testa walkAsync do osx-sign evitando duplicação em symlinks de Framework. |
| `apps/desktop/tests/main-startup.spec.ts` | teste | `apps/p2-mac/` | [3218L] Testa ciclo de boot Electron, IPC, updates, janelas, menus e recovery. |
| `apps/desktop/tests/mandatory-update-policy.spec.ts` | teste | `apps/p2-mac/` | [222L] Testa política remota de update obrigatório, backoff e validação de URLs. |
| `apps/desktop/tests/mandatory-update-window.spec.ts` | teste | `apps/p2-mac/` | [429L] Testa modal/overlay de update obrigatório, fallback nativo e rebind Windows. |
| `apps/desktop/tests/microphone-permissions.spec.ts` | teste | `apps/p2-mac/` | [69L] Testa restrição de permissão de microfone ao frame principal owned. |
| `apps/desktop/tests/node-environment.spec.ts` | teste | `apps/p2-mac/` | [19L] Testa ELECTRON\_RUN\_AS\_NODE=1 e isolamento do PATH no Host vs install. |
| `apps/desktop/tests/office-resources.e2e.ts` | teste | `apps/p2-mac/` | [104L] Testa E2E de startup do Host com skills e runtime Office. |
| `apps/desktop/tests/operation-history.spec.ts` | teste | `apps/p2-mac/` | [367L] Testa leitor reverso de histórico JSONL com orçamento e BigInt dev/ino. |
| `apps/desktop/tests/operation-journal.spec.ts` | teste | `apps/p2-mac/` | [115L] Testa journal rotativo em 2 segmentos, reparo e drenagem limitada. |
| `apps/desktop/tests/operation-report-job.spec.ts` | teste | `apps/p2-mac/` | [103L] Testa worker\_threads de coleta de operações com cancelamento e timeout. |
| `apps/desktop/tests/operation-report-worker.e2e.ts` | teste | `apps/p2-mac/` | [81L] Testa E2E do worker compilado de relatório anexando histórico. |
| `apps/desktop/tests/operation-report.spec.ts` | teste | `apps/p2-mac/` | [73L] Testa concatenação whitelisted e limitada do histórico em crash report. |
| `apps/desktop/tests/owned-directory.spec.ts` | teste | `apps/p2-mac/` | [53L] Testa remoção recursiva segura preservando alvos de junctions e symlinks. |
| `apps/desktop/tests/pack-local-packages.spec.ts` | teste | `apps/p2-mac/` | [125L] Testa empacotamento local pnpm e rejeição de builds oficiais/stale. |
| `apps/desktop/tests/package-macos.spec.ts` | teste | `apps/p2-mac/` | [209L] Testa paralelismo entre notarização de .app e empacotamento de DMG/ZIP. |
| `apps/desktop/tests/package-target-errors.spec.ts` | teste | `apps/p2-mac/` | [72L] Testa redação de credenciais em falhas registradas pelo orquestrador. |
| `apps/desktop/tests/package-target-stages.spec.ts` | teste | `apps/p2-mac/` | [424L] Testa estágios de build/assinatura Windows/macOS, caches e locks de token. |
| `apps/desktop/tests/package-target.spec.ts` | teste | `apps/p2-mac/` | [159L] Testa parser de CLI de empacotamento, alvos e sanitização de env. |
| `apps/desktop/tests/packaged-runtime-verification.spec.ts` | teste | `apps/p2-mac/` | [63L] Testa checagem de versão do runtime empacotado no hook afterPack. |
| `apps/desktop/tests/packaging-run.spec.ts` | teste | `apps/p2-mac/` | [135L] Testa executor de estágios de build com redação em streaming e tree-kill. |
| `apps/desktop/tests/packaging-step.spec.ts` | teste | `apps/p2-mac/` | [39L] Testa registro de etapas de empacotamento com redação de erros aninhados. |
| `apps/desktop/tests/platform-preload.e2e.ts` | teste | `apps/p2-mac/` | [83L] Testa E2E do preload sandboxed Platform com contextBridge e origem estrita. |
| `apps/desktop/tests/platform-storage.e2e.ts` | teste | `apps/p2-mac/` | [79L] Testa E2E de persistência localStorage no Chromium entre reinícios de view. |
| `apps/desktop/tests/platform-view.spec.ts` | teste | `apps/p2-mac/` | [515L] Testa WebContentsView Platform, partições por conta, headers e lifecycle. |
| `apps/desktop/tests/policy-login-loading.spec.ts` | teste | `apps/p2-mac/` | [31L] Testa HTML placeholder de login com CSP restritiva e label por query. |
| `apps/desktop/tests/policy-test-auth.spec.ts` | teste | `apps/p2-mac/` | [177L] Testa janela sandboxed Feishu para auth de política em memória isolada. |
| `apps/desktop/tests/preload-app.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/Diagnostics.swift` | [313L] Testa isolamento de contexto e APIs da ponte preload-app. |
| `apps/desktop/tests/preload-mandatory-overlay.spec.ts` | teste | `apps/p2-mac/` | [105L] Testa overlay de atualização obrigatória via MessageChannel privado. |
| `apps/desktop/tests/preload-menu.client.spec.ts` | teste | `apps/p2-mac/` | [143L] Testa menu customizado do Windows e restauração de seleção. |
| `apps/desktop/tests/preload-platform.client.spec.ts` | teste | `apps/p2-mac/` | [33L] Testa sincronia do atributo fullscreen via IPC por plataforma. |
| `apps/desktop/tests/preload-theme.client.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/Diagnostics.swift` | [50L] Testa espelhamento de tema do DOM para nativeTheme. |
| `apps/desktop/tests/preload-windows.client.spec.ts` | teste | `apps/p2-mac/` | [55L] Testa título Windows e amostragem RGBA da paleta via canvas. |
| `apps/desktop/tests/preload.e2e.ts` | teste | `apps/p2-mac/Sources/P2Mac/Diagnostics.swift` | [92L] Testa preloads compilados em sandbox VM sem acesso fs. |
| `apps/desktop/tests/prepare-package-set.spec.ts` | teste | `apps/p2-mac/scripts/package-app.sh` | [164L] Testa fechamento de pacotes internos por plataforma e arquitetura. |
| `apps/desktop/tests/prepare-runtime-patches.spec.ts` | teste | `apps/p2-mac/` | [151L] Testa classificação, hash e aplicação offline de patches pnpm. |
| `apps/desktop/tests/prepare-windows-ci.spec.ts` | teste | `apps/p2-mac/` | [31L] Testa resolução de versão de CI Windows por modo. |
| `apps/desktop/tests/prepared-runtime-smoke.spec.ts` | teste | `apps/p2-mac/scripts/smoke-app.sh` | [65L] Testa smoke de runtime preparado e preservação de falhas. |
| `apps/desktop/tests/primary-runtime-preparation.spec.ts` | teste | `apps/p2-mac/` | [18L] Testa rejeição de payload Python-only sem node e pnpm. |
| `apps/desktop/tests/primary-runtime-signing.spec.ts` | teste | `apps/p2-mac/` | [342L] Testa assinatura Authenticode PE, cache concorrente, links e smoke. |
| `apps/desktop/tests/profile-mcp.spec.ts` | teste | `apps/p2/src/hosts/plugins.ts` | [34L] Testa composição única de dsh-mcp-resources no perfil Desktop. |
| `apps/desktop/tests/project-manager.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/DataBackup.swift` | [332L] Testa DesktopProjectManager, lock de perfil, migração e recuperação. |
| `apps/desktop/tests/ptc-runtime.spec.ts` | teste | `apps/p2-mac/` | [50L] Testa execução PTC sob ELECTRON\_RUN\_AS\_NODE com sandbox macOS. |
| `apps/desktop/tests/purge-command.spec.ts` | teste | `apps/p2-mac/` | [68L] Testa encaminhamento do script pnpm purge:latest até upload-target. |
| `apps/desktop/tests/quit-confirmation.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/AppDelegate.swift` | [113L] Testa confirmação de saída com tarefas ativas ou agendadas. |
| `apps/desktop/tests/read-desktop-app-key.spec.ts` | teste | `apps/p2-mac/scripts/release-secrets.sh` | [26L] Testa mascaramento e escrita heredoc de chave PEM no CI. |
| `apps/desktop/tests/retain-desktop-ci.spec.ts` | teste | `apps/p2-mac/` | [183L] Testa retenção, timestamps ZIP e divisão de artefatos CI. |
| `apps/desktop/tests/runtime-file-policy.spec.ts` | teste | `apps/p2-mac/` | [167L] Testa exclusão de artefatos dev, prebuilds e engines Office. |
| `apps/desktop/tests/runtime-fixture.ts` | teste | `apps/p2-mac/` | [50L] Exporta writePackage (L18-L24) e runtimeFixture (L33-L51) para materializar fixtures selados de desktop-runtime.json. |
| `apps/desktop/tests/runtime-manifests.spec.ts` | teste | `apps/p2-mac/` | [27L] Testa limpeza de manifests antes do selamento do runtime. |
| `apps/desktop/tests/runtime-preparation.spec.ts` | teste | `apps/p2-mac/scripts/package-app.sh` | [213L] Testa preparação de runtime Electron/primary/CLI e publicação atômica. |
| `apps/desktop/tests/runtime-tree-read-failure.spec.ts` | teste | `apps/p2-mac/` | [49L] Testa drenagem de leituras após falha em verifyDesktopRuntime. |
| `apps/desktop/tests/runtime-tree.spec.ts` | teste | `apps/p2-mac/` | [130L] Testa selamento SHA-256, permissões Unix e anti-link do runtime. |
| `apps/desktop/tests/settings-file.spec.ts` | teste | `apps/p2-mac/` | [222L] Testa DesktopSettingsFile com lock, preservação parcial e erros de escrita. |
| `apps/desktop/tests/settings.spec.ts` | teste | `apps/p2-mac/` | [84L] Testa inicialização, leitura segura e fallbacks de settings.json. |
| `apps/desktop/tests/shell-file-selection.spec.ts` | teste | `apps/p2-mac/` | [110L] Testa filtros ASAR no electron-builder omitindo maps e tsbuildinfo. |
| `apps/desktop/tests/shell-theme.spec.ts` | teste | `apps/p2/src/web/theme.ts` | [27L] Testa shell-theme.js aplicando tema inicial e limpando listeners. |
| `apps/desktop/tests/single-instance.spec.ts` | teste | `apps/p2-mac/` | [32L] Testa trava de instância única e foco em second-instance. |
| `apps/desktop/tests/smoke-runtime.spec.ts` | teste | `apps/p2-mac/scripts/smoke-app.sh` | [141L] Testa smoke HTTP autenticado do Host e skills Office. |
| `apps/desktop/tests/tray-icon.spec.ts` | teste | `apps/p2-mac/` | [43L] Testa empacotamento ICO Vista e ícone de bandeja commitado. |
| `apps/desktop/tests/tray.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/AppDelegate.swift` | [72L] Testa bandeja DesktopTray, menu localizado, clique e descarte. |
| `apps/desktop/tests/update-attention.spec.ts` | teste | `apps/p2-mac/` | [81L] Testa notificações silenciosas e atenção de janela DesktopUpdateAttention. |
| `apps/desktop/tests/update-channel.spec.ts` | teste | `apps/p2-mac/` | [11L] Testa leitura e validação estrita do canal de update. |
| `apps/desktop/tests/update-configuration.spec.ts` | teste | `apps/p2-mac/` | [42L] Testa classificação segura de erros de configuração e canal. |
| `apps/desktop/tests/update-coordinator.spec.ts` | teste | `apps/p2-mac/` | [451L] Testa máquina de estados DesktopUpdateCoordinator, troca de canal e descarte. |
| `apps/desktop/tests/update-dialog.spec.ts` | teste | `apps/p2-mac/` | [269L] Testa diálogo WebContentsView, validação de origem/revisão e bloqueio de entrada. |
| `apps/desktop/tests/update-discard.spec.ts` | teste | `apps/p2-mac/` | [62L] Testa descarte de cache do updater e log de falhas. |
| `apps/desktop/tests/update-error-renderer.spec.ts` | teste | `apps/p2-mac/` | [301L] Testa UI de diálogo/página obrigatória com texto anti-XSS e acessibilidade. |
| `apps/desktop/tests/update-http-executor.spec.ts` | teste | `apps/p2-mac/` | [70L] Testa timeout de inatividade HTTP renovado por chunks em downloads. |
| `apps/desktop/tests/update-journal.spec.ts` | teste | `apps/p2-mac/` | [53L] Testa diário JSONL de qualificação omitindo erros/segredos arbitrários. |
| `apps/desktop/tests/update-overlay.spec.ts` | teste | `apps/p2-mac/` | [83L] Testa ciclo de vida e contagem de bloqueio de DesktopUpdateOverlays. |
| `apps/desktop/tests/update-presentation.spec.ts` | teste | `apps/p2-mac/` | [61L] Testa resumos de erro de update sem vazamento diagnóstico. |
| `apps/desktop/tests/update-schedule.spec.ts` | teste | `apps/p2-mac/` | [186L] Testa polling periódico, backoff exponencial com jitter e descarte. |
| `apps/desktop/tests/update-settings.spec.ts` | teste | `apps/p2-mac/` | [81L] Testa leitura/gravação de canal em DesktopUpdateSettings sem reintento. |
| `apps/desktop/tests/update-window.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/Updater.swift` | [69L] Testa saída de fullscreen macOS antes de reiniciar update. |
| `apps/desktop/tests/updates/electron-updater/check-versions.mjs` | teste | `apps/p2-mac/` | [9L] Script CLI que valida versões instaladas contra verified-versions.json (L4-L9). |
| `apps/desktop/tests/updates/electron-updater/qualification.mjs` | teste | `apps/p2-mac/` | [140L] Script Electron (main L14-L138) que qualifica NsisUpdater/MacUpdater reais em servidor HTTP local sem executar instalador. |
| `apps/desktop/tests/updates/electron-updater/versions.mjs` | teste | `apps/p2-mac/` | [53L] Exporta installedVersions (L10-L17), versionFailures (L24-L30), readVerifiedVersions (L33-L35) e recordVerifiedVersions (L41-L53) para registro atômico de versões do updater. |
| `apps/desktop/tests/updates/electron-updater/versions.test.mjs` | teste | `apps/p2-mac/` | [18L] Testa controles negativos de versionFailures para plataformas e campos. |
| `apps/desktop/tests/upload-target.spec.ts` | teste | `apps/p2-mac/` | [145L] Testa comando de upload COS, purge EdgeOne e tag git. |
| `apps/desktop/tests/upload-with-credentials.spec.ts` | teste | `apps/p2-mac/` | [152L] Testa launcher PowerShell DPAPI, isolamento de ambiente e redação. |
| `apps/desktop/tests/web-document.spec.ts` | teste | `apps/p2/src/hosts/web.ts` | [94L] Testa proxy dsh-app://app/, cabeçalhos de sessão, traversal e cookies. |
| `apps/desktop/tests/welcome-flow.e2e.ts` | teste | `apps/p2-mac/Sources/P2Mac/RadiusAccount.swift` | [150L] Testa fluxo E2E de onboarding com chave e OAuth PKCE. |
| `apps/desktop/tests/welcome-host.spec.ts` | teste | `apps/p2-mac/Sources/P2Mac/LocalSignIn.swift` | [127L] Testa RPC Web autenticada de boas-vindas em connectDesktopWelcome. |
| `apps/desktop/tests/welcome-renderer.client.spec.tsx` | teste | `apps/p2-mac/` | [343L] Testa componente React Welcome, validação de chave, OAuth e avisos. |
| `apps/desktop/tests/welcome-startup.spec.ts` | teste | `apps/p2-mac/` | [312L] Testa orquestração inicial de src/main.ts, locale IPC e foco. |
| `apps/desktop/tests/welcome-window.spec.ts` | teste | `apps/p2-mac/` | [210L] Testa janela sandboxed Welcome, ownership de frame e telemetria. |
| `apps/desktop/tests/windows-asar-unpack.spec.ts` | teste | `apps/p2-mac/` | [373L] Testa desempacotamento ASAR Windows de PEs, ripgrep e engine Office. |
| `apps/desktop/tests/windows-cli-signals.spec.ts` | teste | `apps/p2-mac/` | [79L] Testa entrega de SIGINT/SIGBREAK em ELECTRON\_RUN\_AS\_NODE via sonda C++. |
| `apps/desktop/tests/windows-directory-installer.spec.ts` | teste | `apps/p2-mac/` | [72L] Testa patches NSIS de instalação em diretório e desinstalador. |
| `apps/desktop/tests/windows-installer-extract-report.cpp` | teste | `apps/p2-mac/` | [174L] Testes C++ (wmain L42-L174) de InstallerReportExtractFailure, recorte UTF-8 seguro e relatórios de falha de diretório. |
| `apps/desktop/tests/windows-installer-presentation.cpp` | teste | `apps/p2-mac/` | [32L] Teste Win32 (wmain L15-L32) verificando elevação Z-order de InstallerPresentWelcome sem WS\_EX\_TOPMOST. |
| `apps/desktop/tests/windows-installer-process-test.ps1` | teste | `apps/p2-mac/` | [49L] Testa Wait-InstallerProcess para códigos de saída e timeout com taskkill. |
| `apps/desktop/tests/windows-installer-process.ps1` | teste | `apps/p2-mac/` | [22L] Helper PowerShell definindo Stop-InstallerProcess (L2-L13) e Wait-InstallerProcess (L15-L22) para encerrar árvores de teste. |
| `apps/desktop/tests/windows-installer-progress.cpp` | teste | `apps/p2-mac/` | [79L] Testes C++ (main L7-L79) de ExtractionProgress e InstallProgress para parsing segmentado e monotonicidade. |
| `apps/desktop/tests/windows-installer-render.cpp` | teste | `apps/p2-mac/` | [304L] Harness Win32 C++ (wmain L80-L305) testando hit-test, pixels de caption, DPI, GDI leaks e aba de conclusão. |
| `apps/desktop/tests/windows-installer-smoke.ps1` | teste | `apps/p2-mac/` | [285L] Teste E2E PowerShell UIAutomation do instalador NSIS em múltiplos cenários. |
| `apps/desktop/tests/windows-installer-ui.ps1` | teste | `apps/p2-mac/` | [278L] Helper Win32 UI Automation em PowerShell/C# para janelas NSIS |
| `apps/desktop/tests/windows-package-preset.spec.ts` | teste | `apps/p2-mac/` | [125L] Testes Vitest de presets, segredos e canal Windows/macOS |
| `apps/desktop/tests/windows-packaging-priority.ps1` | teste | `apps/p2-mac/` | [66L] Teste PowerShell de herança e normalização de prioridade Windows |
| `apps/desktop/tests/windows-packaging-summary.spec.ts` | teste | `apps/p2-mac/` | [58L] Testes Vitest de escape e isolamento do resumo CI Windows |
| `apps/desktop/tests/windows-pty-exit.spec.ts` | teste | `apps/p2-mac/` | [15L] Teste Windows de limpeza de worker PTY após saída |
| `apps/desktop/tests/windows-restart-status.ps1` | teste | `apps/p2-mac/` | [49L] Teste PowerShell de ciclo de vida do processo status NSIS |
| `apps/desktop/tests/windows-runner-boot.ps1` | teste | `apps/p2-mac/` | [265L] Testes PowerShell de definição Task Scheduler e registro boot |
| `apps/desktop/tests/windows-runner-launcher.ps1` | teste | `apps/p2-mac/` | [90L] Teste de aceitação do launcher GUI sem console no Windows |
| `apps/desktop/tests/windows-runner-network-process.ps1` | teste | `apps/p2-mac/` | [146L] Testes de supervisão, PID reuse e recuperação de processo rede |
| `apps/desktop/tests/windows-runner-network.ps1` | teste | `apps/p2-mac/` | [140L] Testes PowerShell de proxy, NO\_PROXY e probe HTTP do runner |
| `apps/desktop/tests/windows-runner-processes.ps1` | teste | `apps/p2-mac/` | [22L] Teste PowerShell de leitura nativa de ancestralidade de processos Windows |
| `apps/desktop/tests/windows-runner-recovery.ps1` | teste | `apps/p2-mac/` | [49L] Testes de falha de log, contador e esgotamento do runner |
| `apps/desktop/tests/windows-runner-task.ps1` | teste | `apps/p2-mac/` | [167L] Teste integrado do Task Scheduler Windows para runner de packaging |
| `apps/desktop/tests/windows-runtime-code.spec.ts` | teste | `apps/p2-mac/` | [128L] Testes Vitest de descoberta de binários PE e limite de FDs |
| `apps/desktop/tests/windows-sign.spec.ts` | teste | `apps/p2-mac/` | [397L] Testes Vitest de assinatura SafeNet, bootstrap NSIS e redação de PIN |
| `apps/desktop/tests/windows-signature-batch.spec.ts` | teste | `apps/p2-mac/` | [56L] Testes de parsing em lote de assinaturas e caminhos Unicode longos |
| `apps/desktop/tests/windows-signature-cache-directory.spec.ts` | teste | `apps/p2-mac/` | [44L] Testes de diretório privado, ACL e repoint do cache de assinaturas |
| `apps/desktop/tests/windows-signature-cache.spec.ts` | teste | `apps/p2-mac/` | [269L] Testes Vitest de cache de assinaturas PE, migração e limpeza |
| `apps/desktop/tests/windows-signing-concurrency.perf.ts` | teste | `apps/p2-mac/` | [209L] Experimento operador comparando assinatura serial e concorrência controlada em hardware |
| `apps/desktop/tests/windows-signing-concurrency.spec.ts` | teste | `apps/p2-mac/` | [235L] Testes Vitest de orquestração e interlock do experimento de assinatura |
| `apps/desktop/tests/windows-signing-corpus.spec.ts` | teste | `apps/p2-mac/` | [71L] Testes Vitest de validação e cópia de corpus para assinatura |
| `apps/desktop/tests/windows-signing-experiment.spec.ts` | teste | `apps/p2-mac/` | [288L] Testes Vitest do escalonador concorrente e cancelamento do experimento de assinatura |
| `apps/desktop/tests/windows-signing-preflight.spec.ts` | teste | `apps/p2-mac/` | [136L] Testes Vitest de preflight de certificado, identidade e compilação de sonda |
| `apps/desktop/tests/windows-signing-stage.spec.ts` | teste | `apps/p2-mac/` | [134L] Testes multi-processo do lock de estágio de assinatura Windows |
| `apps/desktop/tests/windows-signing-state.spec.ts` | teste | `apps/p2-mac/` | [53L] Testes do interlock persistente de tentativa de assinatura em hardware |
| `apps/desktop/tests/windows-timestamp.spec.ts` | teste | `apps/p2-mac/` | [139L] Testes Vitest de retry de timestamp, normalização e integridade de publicação |
| `apps/desktop/tests/windows-token-identity.spec.ts` | teste | `apps/p2-mac/` | [113L] Testes de verificação pública de chave RSA do token CSP sem PIN |
| `apps/desktop/tests/windows-uninstall-data.cpp` | teste | `apps/p2-mac/` | [183L] Testes C++ nativos de remoção segura e proteção DSH\_HOME na desinstalação |
| `apps/desktop/tests/windows-uninstall-smoke.ps1` | teste | `apps/p2-mac/` | [375L] Teste smoke PowerShell do desinstalador NSIS e tomada de posse de registro |
| `apps/desktop/tests/windows-update-publisher.spec.ts` | teste | `apps/p2-mac/` | [99L] Testes Vitest de derivação do DN de publisher para electron-builder Windows |
| `apps/desktop/tsdown.config.ts` | codigo | `apps/p3/scripts/build-release.ts` | [114L] defineConfig (L36-114) empacota main ESM, workers, 5 preloads CJS com allowlist e welcome UI via Vite (L60-90). |
