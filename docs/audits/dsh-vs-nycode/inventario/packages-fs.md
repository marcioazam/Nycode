# Inventário `dsh`: `packages-fs`

Total: **79** arquivos (18603 linhas; `codigo`: 43, `teste`: 36, `gerado`: 0; `sem equivalente`: 3).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/fs/fs-local/src/fsio.ts` | codigo | `packages/durable/src/env/node.ts` | [871L] Mecânica local em Node: `resolveLocalTarget`(L180-228), leituras UTF-8/binário (L397-524),`writeFileAtomic`com`'wx'`+`sync`(L606-690) e`readForEdit`/`applyLiteralEdit` (L760-869). |
| `packages/fs/fs-local/src/index.ts` | codigo | `packages/durable/src/env/node.ts` | [396L] Implementa `LocalFileSystem`(L75-394) sobre`ctx.fs`com locks ordenados`withLocks`(L130-146),`watch` via chokidar (L76-97) e CAS/patch. |
| `packages/fs/fs-local/src/win32.ts` | codigo | `packages/coding-agent/src/core/tools/` | [134L] Helpers Win32 via `koffi`(`copyFileDaclWin32`L108-115,`replaceFileWin32` L122-134) para preservar ACLs e descritor na publicação no Windows. |
| `packages/fs/fs-local/tests/filesystem.spec.ts` | teste | `packages/coding-agent/src/core/tools` | [884L] Testes do LocalFileSystem via ctx.fs: stat, leitura, escrita, edição CAS. |
| `packages/fs/fs-local/tests/fsio.spec.ts` | teste | `packages/coding-agent/src/core/tools` | [1088L] Testes unitários de fsio: probe, escrita atômica, edição literal e errno. |
| `packages/fs/fs-local/tests/patch-mutations.spec.ts` | teste | `packages/coding-agent/src/core/tools/edit.ts` | [289L] Testes de patchText, deleteFile e moveFile com travas FIFO. |
| `packages/fs/fs-local/tests/watch.spec.ts` | teste | `packages/coding-agent/src/utils/fs-watch.ts` | [145L] Testes de inicialização, filtro e fechamento do watcher chokidar. |
| `packages/fs/fs-local/tests/win32.spec.ts` | teste | `packages/coding-agent/src/core/tools/` | [146L] Testes com mock koffi para helpers Win32 DACL e ReplaceFileW. |
| `packages/fs/fs-observation-policy/src/index.ts` | codigo | `sem equivalente` | [141L] Plugin ObservedStateGate (L21-L104) e apply (L115-L141) que rastreiam observações por sessão em WeakMap e decidem intents fs/\*. |
| `packages/fs/fs-observation-policy/src/types.ts` | codigo | `sem equivalente` | [29L] Define a interface estrutural FsObservationActor (L23-L29) para extrair agent.session como chave de observação. |
| `packages/fs/fs-observation-policy/tests/policy.spec.ts` | teste | `sem equivalente` | [257L] Testes de decisão de intenção, isolamento multi-owner e descarte HMR. |
| `packages/fs/fs-patch/src/apply.ts` | codigo | `packages/coding-agent/src/core/tools/edit-diff.ts` | [116L] Implementa applyHunks (L65-L116) e seekSequence (L37-L49) com quatro passos de normalização em MATCH\_PASSES (L29-L34). |
| `packages/fs/fs-patch/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/edit-diff.ts` | [5L] Barril exportando parsePatch, PatchParseError, applyHunks e tipos (L3-L5). |
| `packages/fs/fs-patch/src/parse.ts` | codigo | `packages/coding-agent/src/core/tools/edit.ts` | [175L] Implementa parsePatch (L140-L175) e PatchParseError (L21-L26) para sintaxe Codex \*\*\* Begin Patch com heredoc e moves. |
| `packages/fs/fs-patch/src/types.ts` | codigo | `packages/coding-agent/src/core/tools/edit-diff.ts` | [54L] Define tipos PatchHunk (L4-L15), PatchOperation (L18-L37), HunkApplyFailure (L40-L49) e ApplyHunksResult (L52-L54). |
| `packages/fs/fs-patch/tests/apply.spec.ts` | teste | `packages/coding-agent/src/core/tools/edit-diff.ts` | [129L] Testes de applyHunks com fixtures Codex, pontuação Unicode e CRLF. |
| `packages/fs/fs-patch/tests/parse.spec.ts` | teste | `packages/coding-agent/src/core/tools/edit.ts` | [205L] Testes de parsePatch cobrindo heredoc, hunks implícitos e PatchParseError. |
| `packages/fs/fs-sandbox/src/containment.ts` | codigo | `packages/coding-agent/src/core/permissions/guard/modes/paths.ts` | [76L] Implementa isPathUnder (L58-L76) com fast path lexical e fallback por dev/ino de ancestrais (L41-L43, L68-L75). |
| `packages/fs/fs-sandbox/src/index.ts` | codigo | `packages/coding-agent/src/core/permissions/gate.ts` | [181L] Subclasse SandboxedFileSystem (L55-L179) que cerca mutações com checkedTarget (L156-L178) e re-canonicalização anti-TOCTOU. |
| `packages/fs/fs-sandbox/tests/containment.spec.ts` | teste | `packages/coding-agent/src/core/permissions/guard/modes/paths.ts` | [65L] Testes de isPathUnder para raízes, case-insensitivity e identidade dev/ino. |
| `packages/fs/fs-sandbox/tests/fs-sandbox.spec.ts` | teste | `packages/coding-agent/src/core/permissions/gate.ts` | [339L] Testes de read-only, workspace-write, danger-full-access, escalonamento e symlinks. |
| `packages/fs/fs/src/errno.ts` | codigo | `packages/durable/src/env/node.ts` | [33L] Exporta `fsErrorFromErrno`(L18-33) classificando`ENOENT`/`ENOTDIR`/`EACCES`/`EPERM`/`EISDIR`em`FsError`preservando`cause`. |
| `packages/fs/fs/src/index.ts` | codigo | `packages/durable/src/env/index.ts` | [381L] Define o serviço Cordis `FileSystem`(L198-379) e eventos waterfall/emit`fs/*-intent`e`fs/observed` (L58-94). |
| `packages/fs/fs/src/types.ts` | codigo | `packages/durable/src/env/index.ts` | [226L] Define `FsTargetKey`,`FsVersion`,`FsTarget`,`FsInfo`,`FsWriteIntent`,`FsWriteOutcome`,`FsEditOutcome`e`FsError`(`FS_ERROR_CODES` L190-225). |
| `packages/fs/fs/tests/errno.spec.ts` | teste | `packages/coding-agent/src/core/tools/` | [30L] Testes Vitest mapeando códigos errno Node em `fsErrorFromErrno`. |
| `packages/fs/fs/tests/service.spec.ts` | teste | `packages/coding-agent/src/core/tools/` | [218L] Testes Vitest do contrato `FileSystem`usando`FakeFileSystem` em memória. |
| `packages/fs/tool-fs-search/src/direct-call.ts` | codigo | `packages/coding-agent/src/core/tools/grep.ts` | [28L] Extrai em acceptedDirectCallValue (L17-28) o valor aceito apenas em chamadas diretas top-level para spill. |
| `packages/fs/tool-fs-search/src/glob.ts` | codigo | `packages/coding-agent/src/core/tools/find.ts` | [386L] Implementa glob via rg --files em applyGlobTool (L311-385) com poda (L93-122), amostragem (L185-217) e spill. |
| `packages/fs/tool-fs-search/src/grep.ts` | codigo | `packages/coding-agent/src/core/tools/grep.ts` | [371L] Implementa grep via rg --json em applyGrepTool (L276-370) com parser NDJSON (L136-180), retenção e spill. |
| `packages/fs/tool-fs-search/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/index.ts` | [161L] Plugin Cordis tool-fs-search que valida limites na inicialização em apply (L129-161) e registra glob/grep. |
| `packages/fs/tool-fs-search/src/presentation.ts` | codigo | `packages/coding-agent/src/core/tools/renderers` | [212L] Projeta grepSearchMeta/globSearchMeta (L130-165) com capMetaBytes (L107-117), detachText e searchViewFromMeta (L196-212). |
| `packages/fs/tool-fs-search/src/ripgrep.d.ts` | codigo | `packages/coding-agent/src/core/tools/grep.ts` | [12L] Declara em módulo ambiente rgPath (L9-12) para tipagem de @vscode/ripgrep. |
| `packages/fs/tool-fs-search/src/search-core.ts` | codigo | `packages/coding-agent/src/core/tools` | [385L] Fornece runRipgrep (L194-259), SearchError (L91-98), retenção (L297-335) e trySaveFormattedResult (L355-384) para busca. |
| `packages/fs/tool-fs-search/tests/glob-native.perf.ts` | teste | `packages/coding-agent/src/core/tools/find.ts` | [87L] Benchmark de latência de glob sobre 20 mil arquivos. |
| `packages/fs/tool-fs-search/tests/integration.spec.ts` | teste | `packages/coding-agent/src/core/tools` | [305L] Testes de integração de glob/grep com binário ripgrep real. |
| `packages/fs/tool-fs-search/tests/load-path.spec.ts` | teste | `packages/coding-agent/src/core/tools/grep.ts` | [57L] Guarda de carregamento via Cordis Loader.unwrapExports sem export default. |
| `packages/fs/tool-fs-search/tests/presentation-retention.spec.ts` | teste | `packages/coding-agent/src/core/tools/renderers/find.ts` | [37L] Teste de GC comprovando desanexação de stdout em globSearchMeta. |
| `packages/fs/tool-fs-search/tests/presentation.spec.ts` | teste | `packages/coding-agent/src/core/tools/renderers` | [176L] Testes unitários de agrupamento, capMetaBytes e narrowing de searchViewFromMeta. |
| `packages/fs/tool-fs-search/tests/rg-path.spec.ts` | teste | `packages/coding-agent/src/core/tools/grep.ts` | [46L] Teste de erro SEARCH\_FAILED quando módulo @vscode/ripgrep falha. |
| `packages/fs/tool-fs-search/tests/tools.spec.ts` | teste | `packages/coding-agent/src/core/tools` | [1355L] Testes de busca com subprocess e spillStore simulados. |
| `packages/fs/tool-fs/src/apply-patch-output.ts` | codigo | `packages/coding-agent/src/core/tools/` | [149L] Define patchOutputSchema (L9-L38), patchToolValue (L66-L82), renderPatch (L105-L128) e patchPresentationMeta (L136-L149). |
| `packages/fs/tool-fs/src/apply-patch-presentation.ts` | codigo | `packages/coding-agent/src/core/tools/` | [47L] Projeta previews e resultados de apply\_patch via presentPatchCall (L13-L35) e presentPatchResult (L42-L47). |
| `packages/fs/tool-fs/src/apply-patch.ts` | codigo | `packages/coding-agent/src/core/tools/` | [52L] Registra seção de prompt e tool apply\_patch em applyApplyPatchTool (L17-L52). |
| `packages/fs/tool-fs/src/diff.ts` | codigo | `packages/coding-agent/src/core/tools/edit-diff.ts` | [102L] Calcula FileDiff por hunk em computeHunkDiffs (L35-L59) e valida meta persistido com diffsFromMeta (L76-L81). |
| `packages/fs/tool-fs/src/edit.ts` | codigo | `packages/coding-agent/src/core/tools/edit.ts` | [170L] Registra a tool edit em applyEditTool (L76-L170) com parseEditArgs (L47-L57) e intent fs/edit-intent. |
| `packages/fs/tool-fs/src/error.ts` | codigo | `packages/coding-agent/src/core/tools/` | [42L] Normaliza erros FS\_NOT\_OBSERVED e FS\_STALE\_VERSION com mensagens de remédio em remediateFsError (L29-L42). |
| `packages/fs/tool-fs/src/image-error.ts` | codigo | `packages/coding-agent/src/core/tools/` | [36L] Define IMAGE\_INPUT\_ERROR\_CODES (L15-L18) e a classe tipada ImageInputError (L23-L36). |
| `packages/fs/tool-fs/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/index.ts` | [103L] Plugin tool-fs (L21-L103) que valida Config (L48-L58) e registra read, read\_image, write, edit e apply\_patch. |
| `packages/fs/tool-fs/src/mutation-result.ts` | codigo | `packages/coding-agent/src/core/tools/` | [21L] Helper mutationResult (L15-L21) que emite fs/observed pós-mutação e injeta o caminho canônico. |
| `packages/fs/tool-fs/src/patch/execute.ts` | codigo | `packages/coding-agent/src/core/tools/` | [121L] Executa commit sequencial sem rollback em commitPatch (L40-L121) e detecta efeito incerto em unchanged (L17-L29). |
| `packages/fs/tool-fs/src/patch/index.ts` | codigo | `packages/coding-agent/src/core/tools/` | [36L] Orquestra planPatch, preflightPatch e commitPatch em executePatch (L22-L36). |
| `packages/fs/tool-fs/src/patch/plan.ts` | codigo | `packages/coding-agent/src/core/tools/` | [117L] Resolve alvos e mapeia falhas de patch em planPatch (L22-L68) e patchFailure (L103-L108). |
| `packages/fs/tool-fs/src/patch/preflight.ts` | codigo | `packages/coding-agent/src/core/tools/` | [157L] Simula operações de patch sem escrita em Preflight (L21-L134) e preflightPatch (L146-L157). |
| `packages/fs/tool-fs/src/patch/types.ts` | codigo | `packages/coding-agent/src/core/tools/` | [88L] Define contratos internos de execução de patch, recusas e desfechos (L6-L88). |
| `packages/fs/tool-fs/src/read-image.ts` | codigo | `packages/coding-agent/src/core/tools/read.ts` | [393L] Registra read\_image em applyReadImageTool (L289-L393) com gate assertImageCapableRoute (L126-L141) e multiplicador de coordenadas. |
| `packages/fs/tool-fs/src/read-render.ts` | codigo | `packages/coding-agent/src/core/tools/read.ts` | [264L] Constrói janela limitada e envelope XML em buildWindow (L117-L164) e formatReadOutput (L172-L190). |
| `packages/fs/tool-fs/src/read-target.ts` | codigo | `packages/coding-agent/src/core/tools/path-utils.ts` | [34L] Helper resolveRegularReadTarget (L19-L34) que valida arquivo regular e emite ausência em fs/observed. |
| `packages/fs/tool-fs/src/read.ts` | codigo | `packages/coding-agent/src/core/tools/read.ts` | [211L] Registra a tool read em applyReadTool (L69-L211) com roteamento whole/stream e apresentação de card. |
| `packages/fs/tool-fs/src/sandbox.ts` | codigo | `packages/coding-agent/src/core/permissions/gate.ts` | [146L] Controlador FsSandboxController (L38-L146) para escalonamento via ctx.approval e marcadores FS\_SANDBOX\_DENIED. |
| `packages/fs/tool-fs/src/session-cwd.ts` | codigo | `packages/coding-agent/src/core/tools/path-utils.ts` | [25L] Resolve cwd da sessão e AbortSignal em sessionResolveOptions (L17-L25). |
| `packages/fs/tool-fs/src/write.ts` | codigo | `packages/coding-agent/src/core/tools/write.ts` | [154L] Registra a tool write em applyWriteTool (L62-L154) com intent fs/write-intent e diffs pós-escrita. |
| `packages/fs/tool-fs/tests/apply-patch-presentation.spec.ts` | teste | `packages/coding-agent/src/core/tools/` | [66L] Testes de preview, renderPatch e metadados de apply\_patch. |
| `packages/fs/tool-fs/tests/apply-patch.spec.ts` | teste | `packages/coding-agent/src/core/tools/` | [207L] Testes integrados de apply\_patch em modos nativo e PTC. |
| `packages/fs/tool-fs/tests/diff.spec.ts` | teste | `packages/coding-agent/src/core/tools/edit-diff.ts` | [113L] Testes de computeHunkDiffs e validação defensiva diffsFromMeta. |
| `packages/fs/tool-fs/tests/error.spec.ts` | teste | `packages/coding-agent/src/core/tools/` | [43L] Testes unitários das mensagens remediadas em remediateFsError. |
| `packages/fs/tool-fs/tests/fs-tools.e2e.ts` | teste | `packages/coding-agent/src/core/tools/` | [79L] Testes E2E com modelo real usando read, write e edit. |
| `packages/fs/tool-fs/tests/harness.ts` | teste | `packages/coding-agent/test/suite/harness.ts` | [39L] Fixture Cordis fsHarness e waitForIdle para testes E2E. |
| `packages/fs/tool-fs/tests/integration.spec.ts` | teste | `packages/coding-agent/src/core/tools` | [674L] Testes integrados das tools fs com e sem política. |
| `packages/fs/tool-fs/tests/patch/commit.spec.ts` | teste | `packages/coding-agent/src/core/tools/` | [219L] Testes de commit sequencial e falhas incertas de patch. |
| `packages/fs/tool-fs/tests/patch/harness.ts` | teste | `packages/coding-agent/src/core/tools/` | [96L] Harness isolado com provedor real para testes de patch. |
| `packages/fs/tool-fs/tests/patch/preflight.spec.ts` | teste | `packages/coding-agent/src/core/tools/` | [258L] Testes de simulação preflight e recusas agregadas de patch. |
| `packages/fs/tool-fs/tests/patch/resolution.spec.ts` | teste | `packages/coding-agent/src/core/tools/` | [50L] Testes de preservação de ordem em falhas de resolução. |
| `packages/fs/tool-fs/tests/patch/success.spec.ts` | teste | `packages/coding-agent/src/core/tools/edit.ts` | [143L] Testes de simulação, commit, aliases e symlinks de apply\_patch. |
| `packages/fs/tool-fs/tests/read-image.spec.ts` | teste | `packages/coding-agent/src/core/tools/read.ts` | [1052L] Testes de read\_image cobrindo sniffing, gate visual e anexos. |
| `packages/fs/tool-fs/tests/read-render-retention.spec.ts` | teste | `packages/coding-agent/src/core/tools/read.ts` | [73L] Teste de retenção de heap V8 em buildWindow. |
| `packages/fs/tool-fs/tests/read-render.spec.ts` | teste | `packages/coding-agent/src/core/tools/read.ts` | [293L] Testes unitários de janelamento, langFromPath e narrowing de meta. |
| `packages/fs/tool-fs/tests/tools.spec.ts` | teste | `packages/coding-agent/src/core/tools` | [1272L] Testes de read, write, edit, política de observação e escalonamento. |
| `packages/fs/tool-str-replace-editor/src/index.ts` | codigo | `packages/coding-agent/src/core/tools` | [537L] Plugin que registra str\_replace\_editor em registerStrReplaceEditor (L432-505) unificando view, create, str\_replace e insert. |
| `packages/fs/tool-str-replace-editor/tests/tools.spec.ts` | teste | `packages/coding-agent/src/core/tools` | [690L] Testes de view/create/str\_replace/insert, política de observação e sandbox. |
