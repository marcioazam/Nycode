# Inventário `dsh`: `packages-util`

Total: **97** arquivos (16156 linhas; `codigo`: 52, `teste`: 44, `gerado`: 1; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/util/atomic-write/src/index.ts` | codigo | `packages/coding-agent/src/extensions/_shared/util/atomic-write.ts` | [293L] Implementa writeFileAtomic com wx+renameAtomicTemp/retry Windows (L32-96) e withFileLock PID/ESRCH/takeover (L99-293). |
| `packages/util/atomic-write/tests/atomic-write.spec.ts` | teste | `packages/coding-agent/src/utils/` | [513L] Testes Vitest com fs/kill mockados para atomic-write e takeover (L125-513). |
| `packages/util/brand/src/index.ts` | codigo | `packages/durable/src/ids.ts` | [39L] Define BRAND symbol e tipos nominais Branded&lt;B&gt;/BrandedNumber&lt;B&gt; com brandString e brandNumber (L15-39). |
| `packages/util/brand/tests/brand.spec.ts` | teste | `packages/coding-agent/src/utils/` | [13L] Testes unitarios e expectTypeOf para brandNumber (L6-13). |
| `packages/util/chunked-list/src/index.ts` | codigo | `packages/coding-agent/src/utils/` | [58L] Implementa lista imutavel em blocos CHUNK\_CAPACITY=64 com appendChunkedList, iterateChunkedList e chunkedListSchema (L8-58). |
| `packages/util/chunked-list/tests/chunked-list.spec.ts` | teste | `packages/coding-agent/src/utils/` | [59L] Testes de compartilhamento estrutural e Zod do ChunkedList (L6-59). |
| `packages/util/code-language/src/index.ts` | codigo | `packages/coding-agent/src/modes/interactive/theme/theme.ts` | [233L] Mapeia LANGUAGE\_EXTENSIONS (L30-92) em Maps imutaveis, CODE\_HIGHLIGHT\_EXTENSIONS (L104) e readLangHintForPath (L228-233). |
| `packages/util/code-language/tests/code-language.spec.ts` | teste | `packages/coding-agent/src/utils/` | [174L] Testes unitarios de languageForPath, readLangHintForPath e extensoes (L4-174). |
| `packages/util/crypto/src/index.ts` | codigo | `packages/ai/src/utils/uuid.ts` | [41L] Fornece bytesToBase64 em fatias 0x8000 (L20-27) e randomUUID RFC 9562 v4 via getRandomValues (L33-41). |
| `packages/util/crypto/tests/uuid.spec.ts` | teste | `packages/coding-agent/src/utils/` | [37L] Testes de randomUUID v4, fallback getRandomValues e bytesToBase64 (L11-37). |
| `packages/util/deque/benchmarks/drain.ts` | codigo | `packages/coding-agent/src/utils/` | [36L] Microbenchmark de insercao e drenagem de Deque ate 2M itens (L7-36). |
| `packages/util/deque/src/index.ts` | codigo | `packages/coding-agent/src/utils/` | [95L] Implementa Deque circular dinamica (MIN\_CAPACITY=16) com pushBack, pushFront, popFront e compactacao 1/4 (L6-95). |
| `packages/util/deque/tests/deque.spec.ts` | teste | `packages/coding-agent/src/utils/` | [94L] Testes FIFO/LIFO, wrap, resize e limpeza de slots em Deque (L9-94). |
| `packages/util/error/src/index.ts` | codigo | `packages/chord/src/data/errors.ts` | [22L] Define classe base HarnessError extends Error preservando readonly code, name=new.target.name e cause (L13-22). |
| `packages/util/error/tests/error.spec.ts` | teste | `packages/coding-agent/src/utils/` | [19L] Testes de instancia direta e subclasse de HarnessError (L6-19). |
| `packages/util/file-drag/src/index.ts` | codigo | `apps/p2/src/runtime/files.ts` | [76L] Define contrato FILE\_DRAG\_TOKEN\_TYPE/DesktopFileDrag e resolveDragFileName com sanitizacao Windows e limite 255B UTF-8 (L6-76). |
| `packages/util/file-drag/tests/names.spec.ts` | teste | `packages/coding-agent/src/utils/` | [31L] Testes de sanitizacao Windows, traversal e corte UTF-8 em resolveDragFileName (L4-31). |
| `packages/util/home-paths/src/index.ts` | codigo | `packages/coding-agent/src/config.ts` | [238L] Resolve DSH\_HOME/DSH\_AGENTS\_HOME, expande ~, categoriza caminhos e canonicalizeWatchPath (L42-238) |
| `packages/util/home-paths/tests/home-paths.spec.ts` | teste | `packages/coding-agent/src/utils/` | [155L] Testes Vitest de caminhos, categorias e canonicalizeWatchPath |
| `packages/util/http-proxy/src/index.ts` | codigo | `packages/coding-agent/src/core/http-dispatcher.ts` | [26L] Barrel exportando instalacao, roteamento e limpeza de proxy (L18-26) |
| `packages/util/http-proxy/src/install.ts` | codigo | `packages/coding-agent/src/core/http-dispatcher.ts` | [368L] Instala Agent/ProxyAgent global no undici e propaga env a filhos (L162-368) |
| `packages/util/http-proxy/src/policy.ts` | codigo | `packages/coding-agent/src/core/http-dispatcher.ts` | [343L] Resolve ProxyPolicy pura com ALL\_PROXY, loopback IPv4/IPv6 e diagnosticos SOCKS (L140-343) |
| `packages/util/http-proxy/tests/install-http1.spec.ts` | teste | `packages/coding-agent/src/utils/` | [146L] Testes Vitest com mock de undici para allowH2 opt-out |
| `packages/util/http-proxy/tests/install.spec.ts` | teste | `packages/coding-agent/src/utils/` | [458L] Testes Vitest de proxy global, ProxyRoute, filhos e disposicao |
| `packages/util/http-proxy/tests/matcher-parity.spec.ts` | teste | `packages/coding-agent/src/utils/` | [75L] Testes de paridade entre proxyForUrl e dispatcher real |
| `packages/util/http-proxy/tests/policy.spec.ts` | teste | `packages/coding-agent/src/utils/` | [242L] Testes unitarios de resolveProxyPolicy, bypassesProxy e isLoopbackHost |
| `packages/util/launch-environment/src/index.ts` | codigo | `packages/coding-agent/src/core/local-env.ts` | [137L] Cria LaunchEnvironmentSnapshot imutavel em camadas e detector launchedThroughSsh (L78-130) |
| `packages/util/launch-environment/tests/launch-environment.spec.ts` | teste | `packages/coding-agent/src/utils/` | [87L] Testes Vitest de snapshot em camadas e SSH |
| `packages/util/lazy-require/src/index.ts` | codigo | `packages/coding-agent/src/utils/` | [24L] Wrapper createLazyRequire com createRequire e cache apenas em sucesso (L13-24) |
| `packages/util/lazy-require/tests/fixtures/value.cjs` | teste | `packages/coding-agent/src/utils/` | [2L] Fixture CJS contando carregamentos em globalThis |
| `packages/util/lazy-require/tests/index.spec.ts` | teste | `packages/coding-agent/src/utils/` | [27L] Testes Vitest de cache em sucesso e retentativa em erro |
| `packages/util/native-command/src/desktop-entry.ts` | codigo | `packages/coding-agent/src/utils/` | [76L] Parser XDG desktopEntryFields, desktopDataDirectories e busca de icones (L16-76) |
| `packages/util/native-command/src/file-applications-linux.ts` | codigo | `packages/coding-agent/src/utils/` | [66L] Consulta associacoes Linux via gio info/mime e arquivos .desktop (L10-66) |
| `packages/util/native-command/src/file-applications-windows.ts` | codigo | `packages/coding-agent/src/utils/` | [276L] Executa C# COM via PowerShell STA para listar/abrir handlers Windows (L8-276) |
| `packages/util/native-command/src/file-applications.ts` | codigo | `packages/coding-agent/src/utils/` | [200L] API cross-platform nativeFileApplications e openNativeFileApplication (L56-200) |
| `packages/util/native-command/src/host-environment.ts` | codigo | `packages/coding-agent/src/utils/wsl.ts` | [21L] Detecta ambiente WSL por variaveis e release do kernel via isWsl (L16-21) |
| `packages/util/native-command/src/index.ts` | codigo | `packages/coding-agent/src/utils/open-browser.ts` | [27L] Barrel exportando runner, WSL, path-opener e file-applications (L6-27) |
| `packages/util/native-command/src/path-opener.ts` | codigo | `packages/coding-agent/src/utils/open-browser.ts` | [308L] Abridor e revelador nativo macOS/Explorer/WSL/xdg-open sem shell (L54-308) |
| `packages/util/native-command/src/runner.ts` | codigo | `packages/coding-agent/src/core/exec.ts` | [44L] Runner execFile sem shell runNativeCommand com AbortSignal e windowsHide (L35-44) |
| `packages/util/native-command/src/types.ts` | codigo | `packages/coding-agent/src/utils/` | [34L] Define e valida lista NativeFileApplication via parseNativeFileApplications (L4-34) |
| `packages/util/native-command/tests/file-applications-linux-native.spec.ts` | teste | `packages/coding-agent/src/utils/` | [59L] Teste de integracao Linux com gio real em XDG temporario |
| `packages/util/native-command/tests/file-applications-linux.spec.ts` | teste | `packages/coding-agent/src/utils/` | [64L] Testes unitarios de parsing de desktop entries Linux |
| `packages/util/native-command/tests/file-applications-windows.spec.ts` | teste | `packages/coding-agent/src/utils/` | [114L] Teste nativo Windows de registro COM e invocacao Shell |
| `packages/util/native-command/tests/file-applications.spec.ts` | teste | `packages/coding-agent/src/utils/` | [185L] Testes de associacoes macOS/Windows/WSL e deduplicacao de versoes |
| `packages/util/native-command/tests/host-environment.spec.ts` | teste | `packages/coding-agent/src/utils/` | [19L] Testes parametrizados de deteccao isWsl |
| `packages/util/native-command/tests/native-command.spec.ts` | teste | `packages/coding-agent/src/utils/` | [43L] Testes de runNativeCommand cobrindo stdout, exit code e abort |
| `packages/util/native-command/tests/path-opener.spec.ts` | teste | `packages/coding-agent/src/utils/` | [494L] Testes cross-platform de openNativePath, revealNativePath e Explorer URI |
| `packages/util/official-bundles/src/bundles.ts` | codigo | `packages/coding-agent/src/core/package-manager.ts` | [82L] Cataloga PROFILE\_TEMPLATES, RETIRED\_BUNDLES, OPTIONAL\_BUNDLES e ON\_DEMAND\_BUNDLES (L10-82) |
| `packages/util/official-bundles/src/catalog.generated.ts` | gerado | `packages/coding-agent/src/utils/` | [23L; gerado — excluído da análise] utilitarios compartilhados |
| `packages/util/official-bundles/src/index.ts` | codigo | `apps/p2/src/hosts/plugins.ts` | [24L] Barrel reexportando listas de bundles e OfficialBundleCatalogEntry (L8-24) |
| `packages/util/official-bundles/src/plugin-manager.ts` | codigo | `apps/p2/src/hosts/plugins.ts` | [84L] Listas estaticas PROTECTED\_PLUGINS, HIDDEN/EXTENSION/MORE/EXPERIMENTAL\_BUNDLES (L8-84) |
| `packages/util/official-bundles/tests/official-bundles.spec.ts` | teste | `packages/coding-agent/src/utils/` | [32L] Testes Vitest de catalogo offline e PROFILE\_TEMPLATES |
| `packages/util/output-retention/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/truncate.ts` | [460L] Implementa ItemRetainer, TextRetainer head/tail/headTail UTF-8-safe e formatRetentionNotice (L146-460) |
| `packages/util/output-retention/tests/output-retention.spec.ts` | teste | `packages/coding-agent/src/utils/` | [409L] Testes Vitest de ItemRetainer, TextRetainer, UTF-8 e surrogates |
| `packages/util/package-manifest/src/client-module.ts` | codigo | `packages/coding-agent/src/utils/` | [42L] Tipos de modulos browser ClientModuleMeta, ClientBundleRequire e DshClientModuleManifest (L4-42) |
| `packages/util/package-manifest/src/index.ts` | codigo | `packages/coding-agent/src/core/nycode-manifest.ts` | [25L] Barrel exportando somente tipos de manifesto e cliente (L6-25) |
| `packages/util/package-manifest/src/types.ts` | codigo | `packages/coding-agent/src/core/nycode-manifest.ts` | [100L] Interfaces DshPackageManifest, DshManifest, PluginLocalizedMeta, DshBundleManifest e DshClientManifest (L8-100) |
| `packages/util/plugin-detail/src/document.ts` | codigo | `packages/coding-agent/src/utils/` | [140L] Resolução de cadeia i18n (`languageChain`L16-22), leitura de README (`readPackageDocument`L99-111) e detecção de imagem (`detailImage` L127-140). |
| `packages/util/plugin-detail/src/files.ts` | codigo | `packages/coding-agent/src/utils/` | [283L] Leitura local confinada (`localFiles`L115-155) e busca HTTP com limite de bytes/redirecionamento em CDNs npm (`fetchBody`L179-220,`npmFiles` L261-283). |
| `packages/util/plugin-detail/src/index.ts` | codigo | `packages/coding-agent/src/utils/` | [13L] Barrel re-exportando `files`,`document`,`response`e`types`. |
| `packages/util/plugin-detail/src/response.ts` | codigo | `packages/coding-agent/src/utils/` | [37L] Montagem de resposta HTTP `detailImageResponse`(L23-37) com headers`nosniff`e CSP`sandbox`. |
| `packages/util/plugin-detail/src/types.ts` | codigo | `packages/coding-agent/src/utils/` | [12L] Tipos união `DetailFailureReason`(L9) e`NpmFileSource` (L12). |
| `packages/util/plugin-detail/tests/document.spec.ts` | teste | `packages/coding-agent/src/utils/` | [92L] Testes de `languageChain`,`markdownOf`,`readPackageDocument`e`detailImage`. |
| `packages/util/plugin-detail/tests/files.spec.ts` | teste | `packages/coding-agent/src/utils/` | [160L] Testes de `localFiles`,`fetchBody`, redirecionamentos e`npmFiles`. |
| `packages/util/plugin-market-index/src/index.ts` | codigo | `packages/coding-agent/src/utils/` | [335L] Validador estrito do índice (`parseMarketIndex`L304-321), proteção`__proto__`(`own`L78-80) e alvo de instalação (`marketInstallTarget` L330-335). |
| `packages/util/plugin-market-index/src/source.ts` | codigo | `packages/coding-agent/src/utils/` | [89L] Parser e canonicalizador de endereços Git (`parseGitMarketIndexSource`L37-72,`gitMarketIndexSource` L82-89). |
| `packages/util/plugin-market-index/src/types.ts` | codigo | `packages/coding-agent/src/utils/` | [111L] Interfaces tipadas do schema de marketplace (`MarketIndex`,`MarketPlugin`,`MarketInstallTarget` L1-111). |
| `packages/util/plugin-market-index/tests/plugin-market-index.spec.ts` | teste | `packages/coding-agent/src/utils/` | [312L] Testes de validação de `parseMarketIndex`e`marketInstallTarget`. |
| `packages/util/plugin-market-index/tests/source.spec.ts` | teste | `packages/coding-agent/src/utils/` | [53L] Testes de parsing e canonicalização de fontes Git. |
| `packages/util/ripgrep/src/index.ts` | codigo | `packages/coding-agent/src/utils/tools-manager.ts` | [109L] Resolução de binário (`resolveRgPath`L14-27), spawn com`--no-config`(`spawnRipgrep`L38-41) e leitor incremental com parada antecipada (`readRipgrepLines` L61-109). |
| `packages/util/ripgrep/tests/path.spec.ts` | teste | `packages/coding-agent/src/utils/` | [90L] Testes de `resolveRgPath` para Node, pkg e Electron ASAR. |
| `packages/util/ripgrep/tests/stream.spec.ts` | teste | `packages/coding-agent/src/utils/` | [99L] Testes de streaming `\n`/`\0`e encerramento precoce em`readRipgrepLines`. |
| `packages/util/text-search/src/index.ts` | codigo | `packages/tui/src/fuzzy.ts` | [301L] Índice de busca ranqueada (`TextSearchIndex`L240-301) com normalização Unicode (`strip`/`fold`L93-102), início de palavra CJK (`wordStart`L74-79) e`fuzzysort`sem cache global (`fuzzyNameScore` L183-210). |
| `packages/util/text-search/tests/text-search.spec.ts` | teste | `packages/coding-agent/src/utils/` | [203L] Testes de tiers, Unicode folding, pares substitutos e `update`. |
| `packages/util/time/src/cron.ts` | codigo | `packages/coding-agent/src/utils/` | [492L] Parser e avaliador Vixie cron (`Cron`L443-492,`nextCronTarget`L348-377) com horizonte de 400 anos (`CRON_SEARCH_HORIZON_YEARS` L8) e resolução de DST. |
| `packages/util/time/src/duration.ts` | codigo | `packages/coding-agent/src/utils/` | [110L] Classe imutável `Duration` (L53-110) para conversão de milissegundos e decomposição de calendário sem coerção implícita. |
| `packages/util/time/src/index.ts` | codigo | `packages/coding-agent/src/utils/` | [50L] Barrel de tempo exportando `Duration`,`Cron`,`RRule`e`canonicalClientTimeZone` (L42-45). |
| `packages/util/time/src/instant.ts` | codigo | `packages/coding-agent/src/utils/` | [313L] Helpers de instante ISO, calendário local e fuso horário com `@js-temporal/polyfill`(`resolveLocalInstant`L304-313,`canonicalizeTimeZone` L276-291). |
| `packages/util/time/src/recurrence.ts` | codigo | `packages/coding-agent/src/utils/` | [54L] Tipos e helpers unificados para recorrência (`parseRecurrence`L32-40,`recurrenceDecision` L48-54). |
| `packages/util/time/src/rrule.ts` | codigo | `packages/coding-agent/src/utils/` | [689L] Wrapper `RRule`(L639-689) com limites de segurança (`MAX_RRULE_COUNT`L18,`MAX_PERIOD_CANDIDATES` L21) e resolução DST. |
| `packages/util/time/tests/cron.spec.ts` | teste | `packages/coding-agent/src/utils/` | [360L] Testes de `Cron` para DST, flags Vixie e horizonte. |
| `packages/util/time/tests/duration.spec.ts` | teste | `packages/coding-agent/src/utils/` | [105L] Testes de `Duration.fromMilliseconds` e decomposição em partes. |
| `packages/util/time/tests/instant.spec.ts` | teste | `packages/coding-agent/src/utils/` | [265L] Testes de parsing de instantes, calendários e fusos horários. |
| `packages/util/time/tests/recurrence.spec.ts` | teste | `packages/coding-agent/src/utils/` | [104L] Testes compartilhados de `parseRecurrence`e`recurrenceDecision`. |
| `packages/util/time/tests/rrule.spec.ts` | teste | `packages/coding-agent/src/utils/` | [387L] Testes de `RRule` para validação, limites de custo e DST. |
| `packages/util/time/tests/time.spec.ts` | teste | `packages/coding-agent/src/utils/` | [29L] Testes de detecção e canonicalização de `canonicalClientTimeZone`. |
| `packages/util/timeout/src/index.ts` | codigo | `packages/coding-agent/src/utils/abort.ts` | [212L] Primitivas `TimeoutReason`(L12-22),`clampTimeout`(L45-55),`deadline`(L99-121),`idleWatchdog`rearmável com`pulse()`(L135-195) e`timeoutOf` (L206-212). |
| `packages/util/timeout/tests/timeout.spec.ts` | teste | `packages/coding-agent/src/utils/` | [306L] Testes com fake timers para `deadline`,`idleWatchdog`e`timeoutOf`. |
| `packages/util/values/src/index.ts` | codigo | `packages/chord/src/json.ts` | [293L] Validação e cópia iterativa de JSON cross-realm (`walkJsonValue`L66-150,`isJsonValue`L166-168),`deepFreeze`(L195-224) e`WeakMapWithValues` (L232-291). |
| `packages/util/values/src/partial-json.ts` | codigo | `packages/ai/src/utils/streaming-json.ts` | [666L] Scanner top-level sob demanda `PartialArguments`(L77-666) com fatiamento binário de chunks e difusão por queries observadas (`remember`/`refresh`). |
| `packages/util/values/tests/partial-json.spec.ts` | teste | `packages/ai/src/utils/streaming-json.ts` | [1260L] Testes de fragmentação, refresh incremental por step/prefix e validação lazy de PartialArguments. |
| `packages/util/values/tests/weak-map-with-values.spec.ts` | teste | `packages/coding-agent/src/utils/` | [57L] Testes unitários de lookup fraco e iteração forte em WeakMapWithValues. |
| `packages/util/workspace-path/src/file-address.ts` | codigo | `packages/coding-agent/src/utils/` | [112L] Define FileAddress (dsh-resource://file/) via sessionFileAddress (L65-68), absoluteFileAddress (L76-81) e parseFileAddress (L89-112). |
| `packages/util/workspace-path/src/index.ts` | codigo | `apps/p2/src/runtime/location.ts` | [120L] Helpers browser-safe de caminhos: isAbsoluteWorkspacePath (L17-19), resolveWorkspacePath (L27-34), abbreviateHomePath (L42-50), relativizeToCwd (L103-108) e fileMediaUrl (L116-120). |
| `packages/util/workspace-path/tests/file-address.spec.ts` | teste | `packages/coding-agent/src/utils/` | [120L] Testes de round-trip e rejeição de URIs FileAddress. |
| `packages/util/workspace-path/tests/file-media-url.spec.ts` | teste | `packages/coding-agent/src/utils/` | [32L] Testes de geração e validação de URLs api/file para web e Desktop. |
| `packages/util/workspace-path/tests/index.spec.ts` | teste | `apps/p2/src/runtime/location.ts` | [109L] Testes dos helpers de resolução, abreviação home, split e relativização. |
