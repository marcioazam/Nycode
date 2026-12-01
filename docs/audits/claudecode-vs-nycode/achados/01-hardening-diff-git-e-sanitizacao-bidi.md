# Achado 01 — Hardening de `/diff` (Git RCE) e Sanitização Bidi (`U+202E`)

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; sem alteração em prompt, schema de tool, output de tool ou loop agêntico) |
| **Prioridade** | P0 |
| **Tamanho** | P |
| **Status** | Proposto (Onda 0 — PR 0.1) |

---

## 1. O que o Claude Code faz

No repositório público `anthropics/claude-code` (`v2.1.332`, commit `eb8e6d253d0dbee6e52fb0d5fdcb72c9396fe3e8`), o mod embutido `mods/diff` impõe duas barreiras de segurança distintas ao coletar e renderizar diffs de repositórios potencialmente não confiáveis:

1. **Hardening de invocação do processo `git`:**
   - `mods/diff/hooks/git/argv/diff-leading-args.ts:11-23` injeta obrigatoriamente `--no-optional-locks` (`:12`), `-c diff.relative=false`, `-c core.quotePath=false`, `--no-ext-diff` (`:18`), `--no-textconv` (`:19`), `--ita-visible-in-index` e `--ignore-submodules=dirty` antes de `diff`. Sem `--no-ext-diff` e `--no-textconv`, um `.git/config` comprometido com `diff.external` ou `diff.<driver>.textconv` executa comando arbitrário ao abrir `/diff`.
   - `mods/diff/hooks/git/argv/pinned-lead-of/pinned-lead-of.ts:13-18` fixa explicitamente `--git-dir=${repository.gitDir}` (`:16`) e `--work-tree=${repository.toplevel}` (`:17`), bloqueando a descoberta de um `.git` aninhado via `cwd`.
   - `mods/diff/hooks/git/argv/git-child-env/git-child-env.ts:8` fixa `LC_ALL: 'C'` e `LANGUAGE: ''` no ambiente do filho para parsing determinístico independente do locale do sistema.
2. **Sanitização contra Trojan Source (bidi `U+202E`), controles ANSI e caracteres invisíveis Unicode:**
   - `mods/diff/hooks/views/layout/sanitize-line/sanitize-line.ts:14-17` e `mods/diff/hooks/views/layout/sanitize-name/sanitize-name.ts:13` removem `/[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu` de toda linha de diff, nome de arquivo, nome de branch e mensagem de erro antes da renderização.
   - `mods/diff/hooks/backend/vcs-backend-of/vcs-backend-of.ts:8-11,176-177` mantém o caminho bruto apenas na chamada ao backend VCS, exibe a versão sanitizada na UI (`drawnOf`) e substitui por `"a file"` (`toldOf`) caminhos contendo invisíveis, `\t`, `\n`, `<` ou `>` antes de injetá-los em texto enviado ao modelo.
   - Cobertura verificada em **5 suítes/fixtures de teste** em `mods/diff/tests/`:
     1. `tests/views/detail/code-blocks-of.test.ts:124-130` (remove `\u001b[31m`, `RLO` `\u202E` e `\r` de linhas de código);
     2. `tests/backend/vcs-backend-of.test.ts:222,355-380` (bloqueia `..`, sanitiza `drawnOf`/erros e protege `toldOf` preservando Unicode legítimo como `'src/été 日本.ts'`, `:379`);
     3. `tests/views/pane-view.test.ts:292-345` + fixture `tests/fixtures/pane-view/vs-spoofed.ts:7-10` (branch spoofing `'ma\u202Eniam'` -> `maniam` sem `U+202E` e supressão de dica copiável `git add` para nomes shell-perigosos);
     4. `tests/register.test.ts:2870-2905` (teste ponta a ponta com `U+2028`, `\u{e0041}`, `U+202E`, `\u001b[31m` e `\r`).

---

## 2. Como o `nycode` faz

Verificado em `origin/main` (`34ac275fc`):

1. **Invocação desprotegida de `git diff` em `/diff`:**
   - `packages/coding-agent/src/extensions/ui/diff.ts:66-86` (`collectChanges`): linha `:70` define `const git = (...args: string[]) => exec("git", ["-c", "core.quotepath=off", ...args], { cwd })` e linha `:73` chama `git("diff", hasHead ? "HEAD" : "--cached", "--numstat")`. Não passa `--no-ext-diff`, `--no-textconv`, `--no-optional-locks`, `-c diff.relative=false`, nem fixa `--git-dir`/`--work-tree`, nem força `LC_ALL=C`.
   - `packages/coding-agent/src/extensions/ui/diff.ts:88-96` (`loadDiff`): linha `:91` chama `exec("git", ["diff", hasHead ? "HEAD" : "--cached", "--", f.path], { cwd })` — sequer inclui `-c core.quotepath=off`, além de omitir todas as flags defensivas acima.
   - `packages/coding-agent/src/extensions/ui/diff.ts:75,90` lê arquivos não rastreados com `join(cwd, path)` sem validar que o caminho resolvido permanece sob o `toplevel` do repositório.
2. **Ausência de sanitização bidi/controle nos renderizadores de diff:**
   - `packages/coding-agent/src/extensions/ui/diff.ts:44-57,132-138` (`untrackedAsDiff`, `formatComments` e renderização da `DiffView`): não remove `\p{Cc}`, `\p{Cf}` (`U+202E` RLO, `U+2066`-`U+2069` isolates) nem `\p{Default_Ignorable_Code_Point}` (como Unicode Tags `U+E0000`-`U+E007F`) das linhas do diff nem de `f.path`.
   - `packages/coding-agent/src/extensions/ui-visual/diff.ts:36-44` (`detab`, `parse`): apenas expande `\t` para três espaços; mantém controles e bidi intactos nas linhas enviadas ao terminal.
   - `packages/coding-agent/src/modes/interactive/components/diff.ts:41-43,111-120` (`replaceTabs`, `renderDiff`): igualmente apenas substitui `\t`, sem remover caracteres de controle ou formatação bidi.
   - `packages/tui/src/utils.ts:40-42,187-192`: classifica `Default_Ignorable_Code_Point`, `Control` e `Format` (`0x2028`-`0x202E`, `0x2060`-`0x206F`) como largura zero no cálculo de colunas, mas **não os remove do buffer emitido ao terminal**.

---

## 3. Diferença concreta

| Vetor | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| Execução de `diff.external` / `diff.<driver>.textconv` em `.git/config` | Bloqueado por `--no-ext-diff` e `--no-textconv` | **Vulnerável a RCE** ao rodar `/diff` em repo com `.git/config` malicioso |
| Lock contention / escrita acidental no index | `--no-optional-locks` | Ausente (pode criar/disputar `.git/index.lock` em paralelo com IDE/hooks) |
| Descoberta de `.git` aninhado / `diff.relative` | Fixado via `--git-dir`/`--work-tree` e `-c diff.relative=false` | Ausente (usa apenas `cwd`; `diff.relative=true` quebra `join(cwd, path)`) |
| Locale em saída de `git` | `LC_ALL=C`, `LANGUAGE=""` | Herda locale do usuário |
| Trojan Source (`U+202E` RLO, `U+2066`-`U+2069`, ANSI, `\r`, `U+E0041`) em linhas e nomes de arquivo | Removido via `/[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu` nos renderizadores e sanitizado antes de ir ao prompt | Emitido integralmente ao terminal em `ui/diff.ts`, `ui-visual/diff.ts` e `modes/interactive/components/diff.ts` |

---

## 4. Benefício

1. **Fecha vulnerabilidade real de execução arbitrária de código (RCE local):** abrir `/diff` em um repositório clonado ou tarball contendo `.git/config` com `diff.external` ou `textconv` deixa de executar binários/scripts no host.
2. **Elimina ataques visuais Trojan Source e ANSI spoofing na revisão de código:** tanto o modal `/diff` quanto os diffs inline do `edit` (TUI padrão e `ui-visual`) passam a exibir o texto real sem reordenação bidirecional (`U+202E`), sobrescrita via `\r`, injeção de sequências de escape ANSI ou caracteres invisíveis.
3. **Elimina bugs de contenção de lock e caminhos relativos:** `--no-optional-locks` evita falhas de `.git/index.lock` concorrentes e `-c diff.relative=false` + `-c core.quotepath=off` garantem correspondência exata de caminhos em subdiretórios e nomes UTF-8.

---

## 5. Custo

- **Tokens por turno:** `0` (altera apenas flags locais de `git` e renderização TUI/visualização humana).
- **Latência:** `~0 ms` mensurável (1 chamada `git rev-parse --git-dir --show-toplevel` por abertura de `/diff`, `< 5 ms`; regex Unicode linear `O(n)` sobre as linhas visíveis do diff).
- **Manutenção:** baixo — um helper puro compartilhado de sanitização de diff + wrapper único `runGitDiff` dentro de `extensions/ui/diff.ts`.

---

## 6. Riscos

- **Quebra de acentos compostos ou emojis legítimos se a regex remover `\p{Mn}` ou ZWJ indevidamente:** `\p{Cf}` inclui `U+200D` (ZWJ) e `Default_Ignorable_Code_Point` inclui variation selectors (`U+FE0F`). Em código-fonte de diff, a remoção de `\p{Cf}` e `\p{Default_Ignorable_Code_Point}` é intencional (evita homógrafos/ocultação); preservar `\t` (expandido antes) e `\p{L}\p{N}\p{P}\p{S}\p{Mn}` garante que acentos latinos (`été`), CJK (`日本`) e operadores permaneçam intactos.
- **Extensão `exec` e passagem de `env`:** verificar se `ExtensionAPI["exec"]` aceita `env` ou se `git` deve receber `-c` / utilitário `execFile` quando `env` não for exposto em `ExtensionAPI["exec"]` (confirmar assinatura em `core/extensions/types.ts`).
- **Corrupção de ANSI gerado pelo próprio highlighter:** a sanitização precisa rodar **antes** do syntax highlighting e da aplicação de cores do tema (nunca sobre a string já colorida pelo `theme.fg`/`highlight`).

---

## 7. Nota de clean-room

`anthropics/claude-code` é software proprietário (`© Anthropic PBC. All rights reserved.`). Nenhum código-fonte, estrutura interna ou fixture de teste do repositório do Claude Code é portável. A especificação abaixo é 100% clean-room, baseada apenas nos requisitos de segurança documentados do Git (`git-diff(1)` `--no-ext-diff`, `--no-textconv`, `--no-optional-locks`) e nas propriedades Unicode padrão (`UAX #9` / Trojan Source CVE-2021-42574).

---

## 8. Spec de execução

### Arquivos a tocar

1. `packages/coding-agent/src/utils/sanitize-diff.ts` (novo helper puro compartilhado, ≤ 60 linhas).
2. `packages/coding-agent/src/extensions/ui/diff.ts` (hardening de `collectChanges`, `loadDiff`, `untrackedAsDiff`, `formatComments` e renderização de `DiffView`).
3. `packages/coding-agent/src/extensions/ui-visual/diff.ts` (sanitização de entrada antes de `detab`/`highlight`/`tokens`).
4. `packages/coding-agent/src/modes/interactive/components/diff.ts` (sanitização de `content` e linhas não parseadas em `renderDiff`).
5. `packages/coding-agent/test/` (novos testes unitários e de integração em `test/extensions/ui-diff.test.ts` e testes existentes de `ui-visual/diff` e `components/diff`).

### Contrato técnico

1. **Helper `packages/coding-agent/src/utils/sanitize-diff.ts`:**
   - Exportar `sanitizeDiffLine(line: string): string`:
     - Remove sequências ANSI CSI/OSC/ESC primeiro (`\x1b\[[0-9;?]*[ -/]*[@-~]`, `\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)`, `\x1b[@-Z\\-_]`), garantindo que escapes pré-existentes no conteúdo do arquivo não atuem no terminal.
     - Preserva `\t` (para expansão determinística posterior) e remove `/[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu` (exceto `\t`) e separadores de linha Unicode (`\u2028`, `\u2029`).
   - Exportar `sanitizeDisplayPath(rawPath: string): string`:
     - Aplica a mesma remoção, inclusive `\t`, `\r`, `\n`, retornando string segura para exibição em listas, títulos e comentários.
   - Exportar `isSafePromptPath(rawPath: string): boolean`:
     - Retorna `false` se o caminho bruto contiver qualquer caractere removido por `sanitizeDisplayPath`, ou `<`, `>`, `\t`, `\n`, `\r`; quando `false`, `formatComments` substitui o identificador exibido para o modelo por `sanitizeDisplayPath(rawPath)` (ou `"<arquivo com caracteres de controle>"`) sem quebrar o link visual no editor.

2. **Hardening Git em `packages/coding-agent/src/extensions/ui/diff.ts`:**
   - Adicionar `resolveGitRepo(exec, cwd)` que executa `git --no-optional-locks rev-parse --is-inside-work-tree --absolute-git-dir --show-toplevel` e retorna `{ gitDir: string; topLevel: string } | undefined`.
   - Definir `GIT_DIFF_SAFE_ARGS`:

     ```ts
     const GIT_DIFF_SAFE_ARGS = [
        "--no-optional-locks",
        "-c", "core.quotepath=off",
        "-c", "diff.relative=false",
        "-c", "diff.external=",
     ];
     ```

   - Toda invocação `git diff` (tanto `--numstat` em `collectChanges` quanto o patch em `loadDiff`) usa obrigatoriamente:

     ```ts
     [
        "--no-optional-locks",
        "--git-dir", repo.gitDir,
        "--work-tree", repo.topLevel,
        "-c", "core.quotepath=off",
        "-c", "diff.relative=false",
        "diff",
        "--no-ext-diff",
        "--no-textconv",
        "--ita-visible-in-index",
        "--ignore-submodules=dirty",
        ...
     ]
     ```

   - Garantir `LC_ALL=C` e `LANGUAGE=""` na invocação do subprocesso `git` (via opção `env` de `exec` ou `execFile` local caso `ExtensionAPI["exec"]` não suporte `env`).
   - Validar confinamento de caminhos em `collectChanges`/`loadDiff`: para arquivos não rastreados, resolver `path.resolve(repo.topLevel, f.path)` e rejeitar qualquer caminho que escape `repo.topLevel` (`relative.startsWith("..") || path.isAbsolute(relative)`).
   - Aplicar `sanitizeDiffLine` sobre toda linha exibida na `DiffView` (e em `untrackedAsDiff`) e `sanitizeDisplayPath` sobre `f.path` na renderização e em `formatComments`.

3. **Sanitização nos diffs inline de `edit`:**
   - `packages/coding-agent/src/extensions/ui-visual/diff.ts:38-44` (`parse`): aplicar `sanitizeDiffLine` em `m[3]` (e em `line` no fallback `bad`) antes de `detab`, `tokens` e `highlight`.
   - `packages/coding-agent/src/modes/interactive/components/diff.ts:111-120` (`renderDiff`): aplicar `sanitizeDiffLine` sobre `parsed.content` e linhas não parseadas antes de `replaceTabs` e `Diff.diffWords`.

### Passos ordenados

1. Criar `packages/coding-agent/src/utils/sanitize-diff.ts` com `sanitizeDiffLine`, `sanitizeDisplayPath` e `isSafePromptPath`.
2. Atualizar `packages/coding-agent/src/extensions/ui/diff.ts`: extrair `resolveGitRepo` e `gitSafe`, aplicar flags defensivas e `LC_ALL=C` em `collectChanges` e `loadDiff`, validar confinamento ao `topLevel`, sanitizar linhas e caminhos na `DiffView` e em `formatComments`.
3. Atualizar `packages/coding-agent/src/extensions/ui-visual/diff.ts` e `packages/coding-agent/src/modes/interactive/components/diff.ts` para sanitizar toda linha antes de realce/renderização.
4. Escrever testes unitários e de integração (incluindo repositório git temporário real com `diff.external` e `diff.evil.textconv` configurados para provar não execução).
5. Executar `npm run check` e os testes específicos com Vitest; validar cobertura `>= 80%` nos arquivos modificados.

### Testes unitários e de integração

1. **Teste de RCE em repo Git real (integração):** criar repo temporário em `os.tmpdir()`, gravar `git config diff.external "touch <marker>"` e `.gitattributes` com `*.txt diff=evil` + `git config diff.evil.textconv "touch <marker2>"`, modificar arquivo e chamar `collectChanges` + `loadDiff`. Asserção: nenhum arquivo marcador foi criado e o diff unificado padrão foi retornado.
2. **Teste de `diff.relative=true` e subdiretório:** configurar `git config diff.relative true`, rodar `collectChanges` + `loadDiff` a partir de um subdiretório e verificar que caminhos e arquivos não rastreados resolvem corretamente contra `topLevel`.
3. **Teste de sanitização bidi e controles (`sanitize-diff`):** cobrir `\u202E` (RLO), `\u2066`-`\u2069` (isolates), `\u2028`/`\u2029`, `\u{E0041}` (Unicode Tag), `\x1b[31m` (ANSI CSI), `\x1b]8;;https://evil\x07` (OSC 8), `\r` (CR); verificar que `src/été 日本.ts` e `\t` (em linhas de código) permanecem preservados.
4. **Teste nos 3 renderizadores (`ui/diff.ts`, `ui-visual/diff.ts`, `modes/interactive/components/diff.ts`):** alimentar linhas com `+\tbidi\u202Eok\r\x1b[31m` e garantir que nenhuma sequência de controle/bidi aparece na saída renderizada.
5. **Teste de `formatComments` e path traversal:** verificar rejeição de `../escape.txt` e sanitização de caminhos com `U+202E` / `\n` / `<script>` antes de formatar comentários para o editor.

### Plano de eval

**N/A — Achado Classe A.** Não altera system prompt, definições de ferramentas, outputs de ferramentas vistas pelo modelo nem loop agêntico (`0` tokens/turno). Verificação integral por testes determinísticos (unitários + integração com `git` real) e gate padrão `bench-pr` de não-regressão.

---

## 9. Critério de aceite

- `collectChanges` e `loadDiff` em `packages/coding-agent/src/extensions/ui/diff.ts` passam `--no-ext-diff`, `--no-textconv`, `--no-optional-locks`, `-c diff.relative=false`, `-c core.quotepath=off`, `--git-dir`, `--work-tree` e `LC_ALL=C`.
- Teste real com `diff.external` e `textconv` prova zero execução de comandos externos.
- Nenhum caractere `\p{Cc}` (exceto `\t` expandido), `\p{Cf}` (`U+202E`), `\p{Default_Ignorable_Code_Point}` ou ANSI embutido no conteúdo do arquivo vaza na saída de `ui/diff.ts`, `ui-visual/diff.ts` ou `modes/interactive/components/diff.ts`.
- `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura `>= 80%` no diff) passam sem avisos.

---

## 10. Rollback

Reversão isolada via `git revert <commit>` do PR 0.1 (ou remoção de `utils/sanitize-diff.ts` e reversão dos 3 arquivos de diff). Não há migração de estado persistido, schema de sessão ou formato de configuração; rollback é instantâneo e sem efeitos colaterais.
