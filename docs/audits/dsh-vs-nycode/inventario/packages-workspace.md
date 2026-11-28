# Inventário `dsh`: `packages-workspace`

Total: **6** arquivos (3079 linhas; `codigo`: 5, `teste`: 1, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/workspace/workspace/src/entity.ts` | codigo | `apps/p2/plugins/projects/server.ts` | [235L] Implementa WorkspaceEntity (L78-L235) encapsulando attachSession, reorder, status e mutate com poda de candidatos inválidos. |
| `packages/workspace/workspace/src/index.ts` | codigo | `apps/p2/plugins/projects/server.ts` | [940L] Implementa WorkspaceRegistry (L188-L935) gerenciando bootstrap de sessões, recuperação pendingMutation, arquivo, pin e ordem durável. |
| `packages/workspace/workspace/src/paths.ts` | codigo | `apps/p2/plugins/projects/contract.ts` | [57L] Normaliza e valida caminhos qualificados de workspace via fullyQualifiedWorkspacePath (L16-L23), defaultWorkspaceTitle (L31-L37) e realpathNormalize (L52-L57). |
| `packages/workspace/workspace/src/spec.ts` | codigo | `apps/p2/plugins/projects/store.ts` | [84L] Define schemas Zod workspaceRecord (L24-L30), workspaceDomainState (L57-L65) e especificação workspaceDomainSpec (L76-L84) no domínio de armazenamento. |
| `packages/workspace/workspace/src/types.ts` | codigo | `apps/p2/plugins/projects/contract.ts` | [159L] Declara interface Workspace (L69-L159), marca WorkspaceId (L16), extensão TypertResourceMap (L18-L28) e tipos SessionActivity (L39-L60). |
| `packages/workspace/workspace/tests/workspace.spec.ts` | teste | `apps/p2/plugins/` | [1604L] Suíte de WorkspaceRegistry cobrindo bootstrap, recuperação, pin e arquivo. |
