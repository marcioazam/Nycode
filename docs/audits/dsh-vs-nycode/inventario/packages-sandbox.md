# Inventário `dsh`: `packages-sandbox`

Total: **56** arquivos (12522 linhas; `codigo`: 24, `teste`: 32, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/sandbox/sandbox-local/src/index.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [626L] Provider LocalSandboxProvider (L270-624) selecionando cadeia bwrap/landlock/seatbelt/windows-acl, cacheando probes e gerenciando grants ACL (L426-531) |
| `packages/sandbox/sandbox-local/src/profiles.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [60L] Builders de perfis CLI por plataforma (bwrapProfileArgs L17-24, landlockProfileArgs L31-37, seatbeltProfileArgs L54-60) |
| `packages/sandbox/sandbox-local/tests/acl-grants.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [422L] Testes de ciclo de vida de grants Win32 standing/temp com mock ACL |
| `packages/sandbox/sandbox-local/tests/bwrap.e2e.ts` | teste | `packages/coding-agent/src/core/permissions/` | [153L] Testes e2e reais de confinamento bwrap, namespace PID e /tmp efêmero |
| `packages/sandbox/sandbox-local/tests/extra-roots.ts` | teste | `packages/coding-agent/src/core/permissions/` | [75L] Helpers e2e checkExtraWrites e checkRedirectedRoot para raízes adicionais |
| `packages/sandbox/sandbox-local/tests/landlock.e2e.ts` | teste | `packages/coding-agent/src/core/permissions/` | [113L] Testes e2e reais do launcher landlock-run e proteção de /dev/shm |
| `packages/sandbox/sandbox-local/tests/local.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [552L] Testes unitários de dialetos, cadeia de probes, runnerCommand e fallback tsx |
| `packages/sandbox/sandbox-local/tests/packed-install.e2e.ts` | teste | `packages/coding-agent/src/core/permissions/` | [178L] Teste e2e de empacotamento pnpm/npm pack verificando binário landlock-run instalado |
| `packages/sandbox/sandbox-local/tests/packed-workspace-closure.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [37L] Testes unitários de fechamento transitivo packedWorkspaceClosure |
| `packages/sandbox/sandbox-local/tests/packed-workspace-closure.ts` | teste | `packages/coding-agent/src/core/permissions/` | [101L] Helpers readWorkspacePackages e packedWorkspaceClosure para ensaio de publicação |
| `packages/sandbox/sandbox-local/tests/seatbelt.e2e.ts` | teste | `packages/coding-agent/src/core/permissions/` | [181L] Testes e2e reais de Seatbelt sandbox-exec incluindo git worktree vinculado |
| `packages/sandbox/sandbox-policy/src/index.ts` | codigo | `packages/coding-agent/src/extensions/claude-compat/permissions/controller.ts` | [281L] Serviço SandboxPolicyService (L137-279) resolvendo modo/raiz por sessão via projection sandboxMode (L176-182), registerWritableRoot (L252-269) e contexto sandbox:policy (L184-195) |
| `packages/sandbox/sandbox-policy/src/session-mode.ts` | codigo | `packages/coding-agent/src/extensions/claude-compat/permissions/modes.ts` | [55L] Extensão do log de sessão com evento sandbox/mode (L24-39), SANDBOX\_MODES (L42) e setter setSandboxMode (L53-55) |
| `packages/sandbox/sandbox-policy/tests/admission.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [77L] Testes de admissão verificando mudanças de cwd, sandbox/mode e approval em runtime-context |
| `packages/sandbox/sandbox-policy/tests/policy.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [388L] Testes de SandboxPolicyService, registerWritableRoot e contexto sandbox:policy. |
| `packages/sandbox/sandbox-policy/tests/workspace-root.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [115L] Testes de workspaceRoot seguindo worktree via WorkingDirectoryService. |
| `packages/sandbox/sandbox-policy/tsdown.config.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [15L] Configuração tsdown (defineConfig L4-15) gerando bundle ESM em lib/. |
| `packages/sandbox/sandbox-windows-acl/assets/diagnose-windows-sandbox-acl/scripts/diagnose-windows-sandbox-acl.ps1` | codigo | `packages/coding-agent/src/core/permissions/` | [798L] Script PowerShell com P/Invoke (Initialize-NativeApi L154-210) e reparo/rollback transacional de DACLs (L535-798). |
| `packages/sandbox/sandbox-windows-acl/src/acl-skill.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [76L] Registra a skill diagnose-windows-sandbox-acl via registerAclDiagnosisSkill (L44-76) extraindo assets em tmpdir. |
| `packages/sandbox/sandbox-windows-acl/src/acl.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [448L] Edita DACL e rótulo Low via grantWrite (L377-414) e revokeWrite (L431-448) sob lock exclusivo withPathLock (L93-127). |
| `packages/sandbox/sandbox-windows-acl/src/ffi.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [314L] Declara bindings Win32Bindings (L39-112) em koffi e comparação de SID sameSidAt (L210-230). |
| `packages/sandbox/sandbox-windows-acl/src/grant.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [141L] Gerencia ciclo de grants standing e revogáveis em AclWriteGrant (L32-141). |
| `packages/sandbox/sandbox-windows-acl/src/index.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [447L] Orquestra token WRITE\_RESTRICTED, grants e spawn confinado na classe AclSandbox (L163-447). |
| `packages/sandbox/sandbox-windows-acl/src/path-boundary.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [51L] Valida disjunção canônica entre workspace e temp em assertTempRootOutsideWorkspace (L33-37) e assertPrivateTempDisjoint (L45-51). |
| `packages/sandbox/sandbox-windows-acl/src/runner.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [229L] Runner CLI (main L116-208) que configura TMP/TEMP, cria AclSandbox e espelha exitCode (L210-229). |
| `packages/sandbox/sandbox-windows-acl/src/spawn.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [60L] Adapta spawnSandboxed (L30-36), spawnSandboxedInherited (L45-51) e waitForExit (L59-61) sobre win32-process. |
| `packages/sandbox/sandbox-windows-acl/src/token.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [243L] Constrói token restrito (createRestrictedToken L216-243), integridade Low (L156-165) e default DACL (L112-145). |
| `packages/sandbox/sandbox-windows-acl/src/win32-abi.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [131L] Constantes Win32 ABI x64 e máscara GRANT\_MASK (L28) excluindo WRITE\_DAC/WRITE\_OWNER. |
| `packages/sandbox/sandbox-windows-acl/src/workspace-sid.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [54L] Deriva SIDs determinísticos S-1-4-x-y em workspaceWriteSid (L35-40) e tempWriteSid (L49-54). |
| `packages/sandbox/sandbox-windows-acl/tests/acl-failure-paths.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [863L] Testes stub de falhas e skip em acl.ts. |
| `packages/sandbox/sandbox-windows-acl/tests/acl-skill.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [69L] Testes de registro e descarte da skill ACL. |
| `packages/sandbox/sandbox-windows-acl/tests/acl.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [515L] Testes Win32 reais de grant, revoke e lock. |
| `packages/sandbox/sandbox-windows-acl/tests/control.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [100L] Testes Win32 do pipe de controle e console oculto. |
| `packages/sandbox/sandbox-windows-acl/tests/diagnose-script.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [848L] Testes Win32 do script PowerShell de diagnóstico e rollback. |
| `packages/sandbox/sandbox-windows-acl/tests/ffi.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [141L] Testes stub de getTempPath, ponteiros e sameSidAt. |
| `packages/sandbox/sandbox-windows-acl/tests/grant-failure-paths.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [149L] Testes stub de falha e AggregateError em AclWriteGrant. |
| `packages/sandbox/sandbox-windows-acl/tests/grant.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [77L] Testes Win32 de lifecycle standing vs revocable em AclWriteGrant. |
| `packages/sandbox/sandbox-windows-acl/tests/index-failure-paths.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [482L] Testes stub de init, spawn e dispose em AclSandbox. |
| `packages/sandbox/sandbox-windows-acl/tests/path-boundary.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [65L] Testes de sobreposição canônica entre workspace e temp. |
| `packages/sandbox/sandbox-windows-acl/tests/probe.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [110L] Testes Win32 ponta a ponta de confinamento em AclSandbox. |
| `packages/sandbox/sandbox-windows-acl/tests/provider-chain.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [58L] Testes do contrato argv e regras win32 no LocalSandboxProvider. |
| `packages/sandbox/sandbox-windows-acl/tests/runner.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [663L] Testes Win32 do runner cobrindo escapes, downgrade e pipes. |
| `packages/sandbox/sandbox-windows-acl/tests/skill-composition.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [63L] Testes Win32 de composição Cordis entre sandbox-local e skill. |
| `packages/sandbox/sandbox-windows-acl/tests/token-failure-paths.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [492L] Testes stub do pipeline de CreateRestrictedToken e default DACL. |
| `packages/sandbox/sandbox-windows-acl/tests/workspace-sid.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [43L] Testes de determinismo e separação de domínio de SIDs. |
| `packages/sandbox/sandbox-windows-acl/tsdown.config.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [16L] Configuração tsdown (defineConfig L7-16) gerando entries index e runner. |
| `packages/sandbox/sandbox-windows-acl/verify/abi-probe.cpp` | codigo | `packages/coding-agent/src/core/permissions/` | [94L] Programa C++ (wmain L9-94) com static\_asserts de layout/constantes Win32 ABI. |
| `packages/sandbox/sandbox/src/diagnostics.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [100L] Classificação fail-closed de falhas de spawn e stderr de runners (isRunnerSpawnFailure L33-47, classifyRunnerFailure L65-87, matchesSignature L96-100) |
| `packages/sandbox/sandbox/src/escalation.ts` | codigo | `packages/coding-agent/src/core/permissions/gate.ts` | [263L] Vocabulário e aprovação de escalonamento sandbox (WIDER\_MODES L64-67, validateEscalationArgs L88-98, approveEscalation L209-263) |
| `packages/sandbox/sandbox/src/index.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [230L] Serviço abstrato SandboxProvider (L207-226), tipos de política/argv e erros SandboxUnavailableError/SandboxPreparationError (L148-193) |
| `packages/sandbox/sandbox/src/locales.ts` | codigo | `packages/coding-agent/src/core/permissions/` | [60L] Dicionário em 8 idiomas (L4-41) e builder escalationDisplayReason (L49-60) para prompts de aprovação |
| `packages/sandbox/sandbox/src/roots.ts` | codigo | `packages/coding-agent/src/core/permissions/guard/modes/paths.ts` | [106L] Derivação canônica de diretórios graváveis com realpathSync.native e rejeição de symlinks (canonicalPath L63-74, workspaceWritableRoots L88-92, writableRoots L104-106) |
| `packages/sandbox/sandbox/tests/diagnostics.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [144L] Testes unitários de isRunnerSpawnFailure, classifyRunnerFailure e matchesSignature |
| `packages/sandbox/sandbox/tests/escalation.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [176L] Testes unitários de WIDER\_MODES, validateEscalationArgs, marcadores e approveEscalation |
| `packages/sandbox/sandbox/tests/roots.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [128L] Testes de canonicalPath, rejeição de symlinks e deduplicação em writableRoots |
| `packages/sandbox/sandbox/tests/vocabulary.spec.ts` | teste | `packages/coding-agent/src/core/permissions/` | [46L] Testes de contrato dos códigos de SandboxUnavailableError e SandboxPreparationError |
