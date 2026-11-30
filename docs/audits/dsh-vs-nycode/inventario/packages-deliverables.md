# Inventário `dsh`: `packages-deliverables`

Total: **25** arquivos (3376 linhas; `codigo`: 11, `teste`: 14, `gerado`: 0; `sem equivalente`: 14).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/deliverables/deliverable-file-references/src/index.ts` | codigo | `packages/coding-agent/src/core/system-prompt.ts` | [31L] Registra prompt estático FILE\_REFERENCE\_PROMPT na seção ui:deliverable-file-references via apply em L12-31. |
| `packages/deliverables/deliverable-file-references/tests/prompt.spec.ts` | teste | `sem equivalente` | [44L] Verifica emissão da instrução de links de arquivo. |
| `packages/deliverables/tool-present/src/index.ts` | codigo | `apps/p2/plugins/send-file/tool.ts` | [110L] Registra ferramenta present com validação stat/lstat de até Config.maxFiles arquivos e emite deliverables/presented em L15-109. |
| `packages/deliverables/tool-present/src/types.ts` | codigo | `apps/p2/plugins/send-file/contract.ts` | [17L] Declara PresentedFile e aumenta SessionEventMap com deliverables/presented em L5-16. |
| `packages/deliverables/tool-present/tests/built-errors.e2e.ts` | teste | `sem equivalente` | [62L] Testa saída compilada de erro da ferramenta present. |
| `packages/deliverables/tool-present/tests/present.spec.ts` | teste | `sem equivalente` | [220L] Testa validação de caminho, limite e evento apresentado. |
| `packages/deliverables/workspace-changes/src/capture.ts` | codigo | `packages/coding-agent/src/extensions/git-checkpoint/index.ts` | [84L] Captura estado pré-mutação com prefixo binário BINARY\_PROBE\_BYTES e objeto SHA-1 em L12-84. |
| `packages/deliverables/workspace-changes/src/compare.ts` | codigo | `packages/coding-agent/src/extensions/ui/diff.ts` | [66L] Computa hunks unificados com structuredPatch e fallback sob timeout em compareText de L6-66. |
| `packages/deliverables/workspace-changes/src/git.ts` | codigo | `apps/p2/plugins/workspace/environment.ts` | [279L] Encapsula GitRunner e snapshotTree via índice temporário com git add --all e diffTrees em L41-279. |
| `packages/deliverables/workspace-changes/src/index.ts` | codigo | `packages/coding-agent/src/extensions/git-checkpoint/index.ts` | [192L] Orquestra ciclo de turno e hooks fs/\*-intent/tools/pre-execute em apply com resolução Git em L35-192. |
| `packages/deliverables/workspace-changes/src/numstat.ts` | codigo | `packages/coding-agent/src/extensions/ui/diff.ts` | [52L] Faz parsing de saída git diff --numstat -z incluindo detecção binária em L4-52. |
| `packages/deliverables/workspace-changes/src/paths.ts` | codigo | `packages/coding-agent/src/extensions/git-checkpoint/checkpoints.ts` | [109L] Normaliza caminhos POSIX, filtra diretórios temporários e calcula canonicalPath e displayPathOf em L12-109. |
| `packages/deliverables/workspace-changes/src/recorder.ts` | codigo | `packages/coding-agent/src/extensions/git-checkpoint/index.ts` | [423L] Mantém estado por turno em TurnRecorder combinando snapshot Git e capturas fs para gerar diff sob demanda em L116-423. |
| `packages/deliverables/workspace-changes/src/types.ts` | codigo | `apps/p2/plugins/workspace/protocol.ts` | [115L] Define contratos WorkspaceChanges, WorkspaceFileDiff, WorkspaceChangedFile e augmentations de sessão/Cordis em L5-115. |
| `packages/deliverables/workspace-changes/tests/apply-patch.spec.ts` | teste | `sem equivalente` | [247L] Testa captura e diff com apply\_patch. |
| `packages/deliverables/workspace-changes/tests/capture.spec.ts` | teste | `sem equivalente` | [45L] Testa captura binária e remoção em disco. |
| `packages/deliverables/workspace-changes/tests/compare.spec.ts` | teste | `sem equivalente` | [42L] Testa comparação textual e fallback de timeout. |
| `packages/deliverables/workspace-changes/tests/current-directory.spec.ts` | teste | `sem equivalente` | [86L] Testa resolução dinâmica quando cwd muda no turno. |
| `packages/deliverables/workspace-changes/tests/git.spec.ts` | teste | `sem equivalente` | [246L] Testa helpers Git, worktrees, gitlinks e ignorados. |
| `packages/deliverables/workspace-changes/tests/loader-composition.spec.ts` | teste | `sem equivalente` | [86L] Testa composição com o loader de workspace. |
| `packages/deliverables/workspace-changes/tests/numstat.spec.ts` | teste | `sem equivalente` | [35L] Testa parser parseNumstat e arquivos binários. |
| `packages/deliverables/workspace-changes/tests/paths.spec.ts` | teste | `sem equivalente` | [70L] Testa normalização POSIX e exclusão de temporários. |
| `packages/deliverables/workspace-changes/tests/plugin.spec.ts` | teste | `sem equivalente` | [535L] Testa fluxo completo de turnos, intents e diffs. |
| `packages/deliverables/workspace-changes/tests/support.ts` | teste | `sem equivalente` | [88L] Helpers de sessão falsa e repositório para testes. |
| `packages/deliverables/workspace-changes/tests/worktree.spec.ts` | teste | `sem equivalente` | [92L] Testa detecção em worktrees e submódulos gitlink. |
