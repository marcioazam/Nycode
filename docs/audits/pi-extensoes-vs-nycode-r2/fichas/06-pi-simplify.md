# Ficha 06 — pi-simplify (0.2.3)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-simplify@0.2.3` (`MattDevy/pi-extensions`, `head_oid: 86cbbbb1d6`, diretório `packages/pi-simplify`)
- **Autor / Licença**: Matt Devy / `MIT` (`package.json:6-7`; sem arquivo `LICENSE` no tarball apesar de listado em `files`)
- **Tarball / Integridade**: `sha256: 9af0d258ed4a6955aa9bb796630bb791ca697a972a830dade307dfa765a45198` (`tar_regular_files: 27`, `extracted_files: 27`, reconciliado 100%)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/06-pi-simplify/pkg/package/`
- **Categoria / Score R2**: `edit-ast` / `61.11`
- **Manifesto Pi (`package.json:42-46`)**: `{"extensions": ["dist/index.js"]}`; `dependencies` diretas: `0`; **lifecycle script**: `"prepack": "test -d dist || { echo 'Error: dist/ missing. Run npm run build first.' && exit 1; }"` (sinalizado `high` pelo `grego.py`).
- **Reconciliação de arquivos (27 arquivos regulares; 5 arquivos de código em `src/`, 246 LOC; 1 doc; 21 artefatos `dist/*` + `package.json`)**:

| Grupo | Arquivos | LOC | Cobertura nesta auditoria |
| --- | ---: | ---: | --- |
| Código-fonte completo (`src/{index,simplify-command,git-diff,prompt-builder,types}.ts`) | 5 | 246 | **100% lido linha a linha** |
| Metadados e documentação (`package.json`, `README.md`) | 2 | 121 | **100% lido** |
| Artefatos compilados (`dist/*.{js,d.ts,map}`) | 20 | — | Reconciliado 100% como saída direta de `tsc` sobre os 5 arquivos `src/` |

## 2. Função, Arquitetura e Superfície Pi

Extensão mínima que registra o comando `/simplify [--staged] [--ref=<ref>] [arquivos...]` (`src/index.ts:8-13`), coleta os arquivos e faixas de linhas alteradas via `git diff` e envia um prompt fixo de simplificação de código ao agente via `pi.sendUserMessage(prompt, { deliverAs: "followUp" })` (`src/simplify-command.ts:46-47`).

- **Ferramentas registradas**: `0`
- **Comandos registrados (1)**: `/simplify` (`src/index.ts:8-13`).
- **Hooks Pi**: `0`
- **Detalhes operacionais**:
  - Executa `git diff --name-status` (com fallback para `HEAD~1`) e, em seguida, dispara um `git diff --unified=0 --no-ext-diff` em paralelo para cada arquivo (`Promise.all` em `src/git-diff.ts:79-86`), gerando `N + 1` spawns do `git` sem `GIT_OPTIONAL_LOCKS=0` e sem limite de concorrência/timeout.
  - Apesar de categorizada como `edit-ast`, **não realiza nenhuma análise de AST**: apenas extrai cabeçalhos `@@ -a,b +c,d @@` (`src/git-diff.ts:38`) e insere os números de linha no template de texto em `src/prompt-builder.ts:18-48`.

## 3. Trechos Técnicos Relevantes

### 3.1 Spawns N+1 de `git diff` por arquivo alterado

```ts
// ~/source/pi-ext-ref-r2/06-pi-simplify/pkg/package/src/git-diff.ts:72-87
async function addChangedLines(
  pi: ExtensionAPI,
  cwd: string,
  options: SimplifyOptions,
  files: readonly ChangedFile[],
  ref: string,
): Promise<ChangedFile[]> {
  return Promise.all(files.map(async (file) => {
    if (file.status === "added") return file;

    const result = await pi.exec("git", diffArgs(options, ref, file.path), { cwd });
    return result.code === 0
      ? { ...file, changedLines: parseChangedLines(result.stdout) }
      : file;
  }));
}
```

Além de gerar N processos `git` simultâneos sem `GIT_OPTIONAL_LOCKS=0`, não passa `--` antes de `options.ref` em `getChangedFiles` (`src/git-diff.ts:99-106`), permitindo injeção de flags do `git` via `--ref=-...` no comando digitado pelo usuário.

### 3.2 Entrega do prompt fixo de revisão

```ts
// ~/source/pi-ext-ref-r2/06-pi-simplify/pkg/package/src/simplify-command.ts:46-47
  const prompt = buildSimplifyPrompt(files);
  pi.sendUserMessage(prompt, { deliverAs: "followUp" });
```

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `1` high (`npm-lifecycle-script`: `prepack`), `2` medium (`pi-package-manifest` e `pi-extension-code` em `package/dist/index.js`), `0` low.
- **Avaliação do achado `high`**: o script `prepack` (`package.json:55`) apenas checa `test -d dist` durante empacotamento; inofensivo na prática, mas aciona alerta de lifecycle.
- **Rede / credenciais / `eval`**: `0` chamadas de rede, `0` `eval`, `0` leitura de credenciais ou bypass de ToS.
- **Spawns**: apenas `pi.exec("git", ...)` (`src/git-diff.ts:82,106,113`); sem `GIT_OPTIONAL_LOCKS=0` e sem validação de `options.ref` contra flags iniciadas por `-`.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**:
  - Overhead permanente por turno: **0 tokens** (0 ferramentas, 0 hooks; inventário registra `13` tokens na descrição do comando).
  - Custo sob demanda ao rodar `/simplify`: ~**340–420 tokens** do template em `src/prompt-builder.ts:21-47` + lista de arquivos/faixas.
- **Latência**: N+1 chamadas `git diff` paralelas (pode causar contenção de lock `.git/index.lock` em repositórios grandes por omitir `GIT_OPTIONAL_LOCKS=0`).
- **Manutenção**: pequena (246 LOC, 0 deps), mas redundante como código separado para o que uma habilidade/comando declarativo já resolve melhor.

## 6. Licença e Viabilidade Jurídica

- **Licença**: `MIT` declarada em `package.json:6` (arquivo `LICENSE` ausente no tarball publicado).
- **Viabilidade**: permissiva, sem necessidade de reaproveitamento.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `pi-simplify@0.2.3` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Fluxo de simplificação de código | Comando `/simplify` com prompt genérico de 26 linhas baseado apenas em linhas do `git diff` (`src/prompt-builder.ts:21-47`). | **Muito superior**: habilidade `code-simplification` já embarcada em `packages/coding-agent/resources/skills/code-simplification/SKILL.md:1-39` (exige mapear chamadores via `rg` e `lsp_references`, preservar efeitos colaterais/erros/ordenação, respeitar `AGENTS.md`/`CLAUDE.md`, rodar testes caracterizadores antes/depois e carregar exemplos sob demanda). |
| Revisão de código / PR | Não cobre revisão dedicada. | **Já coberto**: `packages/coding-agent/resources/commands/code-review.md`, `packages/coding-agent/resources/agents/code-reviewer.md` e habilidade `pr-review`. |
| Segurança de leituras Git | Spawns N+1 de `git diff` sem `GIT_OPTIONAL_LOCKS=0`. | **Superior**: `PR #464 (packages/coding-agent/src/extensions/_shared/project/git-read.ts)` aplica `GIT_OPTIONAL_LOCKS=0` em leituras Git. |

## 8. Veredito, Ação e Classe

- **Ação**: **JÁ COBERTO MELHOR**
- **Classe**: **C**
- **Justificativa objetiva**: `pi-simplify` é um wrapper trivial de 246 LOC sem qualquer AST real, apenas injetando um prompt estático com faixas de `git diff`. O nycode já entrega cobertura superior na raiz do produto com a habilidade `code-simplification` (`packages/coding-agent/resources/skills/code-simplification/SKILL.md:1-39`), integrada a `rg`/`lsp_references`, além de `code-review` e `code-reviewer`.
