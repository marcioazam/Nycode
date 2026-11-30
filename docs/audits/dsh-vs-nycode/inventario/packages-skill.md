# Inventário `dsh`: `packages-skill`

Total: **25** arquivos (8786 linhas; `codigo`: 7, `teste`: 18, `gerado`: 0; `sem equivalente`: 17).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/skill/skill-filesystem/src/index.ts` | codigo | `packages/coding-agent/src/core/skills.ts` | [1064L] Provedor FileSystemSkillProvider (L151-273) descobrindo raízes via ctx.fs/node:fs (discoverRoot L739-766) e invalidando cache com SkillWatchManager (L296-617). |
| `packages/skill/skill-filesystem/tests/skill-filesystem-watcher.spec.ts` | teste | `packages/coding-agent/src/utils/fs-watch.ts` | [489L] Testes Vitest de watcher Chokidar, watchFile e dispose. |
| `packages/skill/skill-filesystem/tests/skill-filesystem.spec.ts` | teste | `packages/coding-agent/src/core/skills.ts` | [1041L] Testes Vitest de prioridade, frontmatter, symlinks, ctx.fs e LRU. |
| `packages/skill/skill-office/src/index.ts` | codigo | `sem equivalente` | [139L] Plugin Cordis apply (L79-139) montando o provedor dsh-office com seção Python environment (L19-22) e SkillRead (L60-62). |
| `packages/skill/skill-office/tests/converted-pdf.spec.ts` | teste | `sem equivalente` | [32L] Teste unitário de extração de PDF convertido via regex. |
| `packages/skill/skill-office/tests/docx-validation.e2e.ts` | teste | `sem equivalente` | [61L] Teste E2E real validando edição DOCX sem renderização. |
| `packages/skill/skill-office/tests/fixtures/real-office.ts` | teste | `sem equivalente` | [106L] Fixtures compartilhadas e asserções de contexto para testes Office. |
| `packages/skill/skill-office/tests/fixtures/visual-intent.ts` | teste | `sem equivalente` | [135L] Gerador de casos E2E de intenção visual DOCX/PPTX/XLSX. |
| `packages/skill/skill-office/tests/progressive-loading.spec.ts` | teste | `sem equivalente` | [127L] Testes de carregamento progressivo da skill office nativo/PTC. |
| `packages/skill/skill-office/tests/render-context.spec.ts` | teste | `sem equivalente` | [72L] Testes unitários de detecção de imagens e chamadas office\_render. |
| `packages/skill/skill-office/tests/render-tools.e2e.ts` | teste | `sem equivalente` | [123L] Testes E2E reais de office\_render, office\_convert e tarefa comum. |
| `packages/skill/skill-office/tests/skill-office.spec.ts` | teste | `sem equivalente` | [323L] Testes Vitest de orçamentos, frontmatter, loader Cordis e falhas. |
| `packages/skill/skill-office/tests/visual-intent-docx.e2e.ts` | teste | `sem equivalente` | [4L] Entrypoint E2E de intenção visual para documentos DOCX. |
| `packages/skill/skill-office/tests/visual-intent-pptx.e2e.ts` | teste | `sem equivalente` | [4L] Entrypoint E2E de intenção visual para apresentações PPTX. |
| `packages/skill/skill-office/tests/visual-intent-xlsx.e2e.ts` | teste | `sem equivalente` | [4L] Entrypoint E2E de intenção visual para planilhas XLSX. |
| `packages/skill/skill-office/tests/xlsx-validation.e2e.ts` | teste | `sem equivalente` | [149L] Testes E2E reais de validação XLSX dados/fórmulas/layout. |
| `packages/skill/skill/src/error.ts` | codigo | `packages/coding-agent/src/core/skills.ts` | [31L] Define SKILL\_ERROR\_CODES (L12) e SkillError (L23) estendendo HarnessError para falhas tipadas de descoberta e leitura. |
| `packages/skill/skill/src/index.ts` | codigo | `packages/coding-agent/src/core/skills.ts` | [871L] Cauda de SkillRegistry (L871) com validateDefinition (L751-770), compareCodePoints (L804-808) e waitWithAbort/toError (L822-860) para conter erros hostis. |
| `packages/skill/skill/tests/skill.spec.ts` | teste | `packages/coding-agent/src/core/skills.ts` | [1275L] Testes Vitest de registro, cache, escopos e renderSkillContent. |
| `packages/skill/tool-skill/src/index.ts` | codigo | `packages/coding-agent/src/extensions/skills-compat/index.ts` | [460L] Plugin apply (L84-265) registrando a tool skill (L93-174), gestos /name (invokedSkillNames L447-460) e catálogo durável no agent/pre-step (catalogHistory L390-407). |
| `packages/skill/tool-skill/tests/tool-skill.spec.ts` | teste | `packages/coding-agent/src/extensions/skills-compat/index.ts` | [1257L] Testes Vitest da tool skill, catálogo durável e gestos /name. |
| `packages/skill/tool-workspace-dependencies/src/error.ts` | codigo | `sem equivalente` | [33L] Subclasse WorkspaceDependencyError (L25-33) de HarnessError com códigos tipados WORKSPACE\_DEPENDENCY\_ERROR\_CODES (L15-19). |
| `packages/skill/tool-workspace-dependencies/src/index.ts` | codigo | `sem equivalente` | [355L] Plugin apply (L313-355) registrando load\_workspace\_dependencies, parser de runtime.json (parsePrimaryRuntime L90-131), symlinks Python (L166-185) e instalação atômica (L276-306). |
| `packages/skill/tool-workspace-dependencies/tests/primary-runtime-copy.spec.ts` | teste | `sem equivalente` | [87L] Testes Vitest de cópia multiplataforma e symlinks Python. |
| `packages/skill/tool-workspace-dependencies/tests/tool-workspace-dependencies.spec.ts` | teste | `sem equivalente` | [544L] Testa runtime empacotado, links simbolicos e tool load\_workspace\_dependencies. |
