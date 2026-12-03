# Ficha 30 — @mrclrchtr/supi-code-intelligence (16.0.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@mrclrchtr/supi-code-intelligence` (`16.0.0`)
- **Slug de auditoria**: `30-mrclrchtr-supi-code-intelligence`
- **Ranking / Score (R2)**: `#30` / `53.33` (categoria `lsp-ast`)
- **Repositório / Git HEAD**: `mrclrchtr/supi` / `c812db68ae`
- **Integridade do tarball**: `tarball_sha256: 00e08aaa6fb6009d4e95cb44dac3a2c3859831b4775bf9440b8e4f2d4235f0c3` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `1.351` arquivos no tarball / `1.351` extraídos (`763` arquivos de código somando `477.988` LOC; `37` docs; `551` binários/gramáticas/licenças/artefatos auxiliares). Distribuição por pasta raiz: `node_modules/` (`1.086` arquivos de 8 dependências bundladas: `@mrclrchtr/supi-lsp`: 462, `yaml`: 233, `@mrclrchtr/supi-tree-sitter`: 185 incluindo gramáticas WASM, `fast-xml-parser`: 118, `@mrclrchtr/supi-core`: 43, `@mrclrchtr/supi-code-runtime`: 20, `smol-toml`: 19, `ignore`: 6), `src/` (`251` arquivos TypeScript: `tool/`: 101, `analysis/`: 80, `session/`: 37, `ui/`: 10, `substrate/`: 8, raiz: 6, `types/`: 3, `overview/`: 2, `diagnostics/`: 2, `gradle/`: 1, `app/`: 1), `gradle-helper/` (`11` arquivos incluindo 4 JARs totalizando `3,1 MiB`: `gradle-tooling-api-9.4.0.jar`, `slf4j-api`, `slf4j-simple`, `supi-gradle-observation.jar`), raiz (`3`).
- **Dependências npm**: `8` (todas em `bundledDependencies`: 4 pacotes `@mrclrchtr/supi-*` + `fast-xml-parser`, `ignore`, `smol-toml`, `yaml`).
- **Lifecycle scripts**: nenhum (`package.json` sem seção `scripts`).
- **Base auditada**: `~/source/pi-ext-ref-r2/30-mrclrchtr-supi-code-intelligence/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: lidos `package.json`, `README.md` (1-250), `src/extension.ts` (1-132), `src/tool/register.ts` (1-166), `src/gradle/consent.ts` (1-120), `src/analysis/refactor/apply.ts` (1-348, integral) e `src/analysis/refactor/safety.ts` (1-155, integral), além de reconciliação exata de todos os `1.351` arquivos (`src/`, `node_modules/`, `gradle-helper/lib/`). Equivalentes lidos no `nycode`: `packages/coding-agent/src/extensions/lsp/index.ts:1-140`, `packages/coding-agent/src/extensions/syntax-check/index.ts`, e PR #464 (`packages/coding-agent/src/extensions/lsp/actions.ts:1-260`, `packages/coding-agent/src/core/tools/file-mutation-queue.ts`).

## 2. Função, Arquitetura e Superfície Pi

`@mrclrchtr/supi-code-intelligence` fornece uma plataforma completa de inteligência de código combinando LSP (`@mrclrchtr/supi-lsp`), Tree-sitter em processo filho Node (`@mrclrchtr/supi-tree-sitter`), orientação de workspace (incluindo observação consent-gated de builds Gradle 9 via JARs embutidos) e refatoração semântica em duas fases (`plan` + `apply`).

- **Entrypoint Pi**: `./src/extension.ts` (`package.json:85-90`).
- **Tools registradas (`src/tool/register.ts:101-165`, 8 tools sempre ativas registradas em loop a partir de `CODE_INTELLIGENCE_TOOL_SPECS`, 1 chamada `pi.registerTool` no código-fonte)**: `code_orientation`, `code_resolve`, `code_inspect`, `code_graph`, `code_find`, `code_health`, `code_refactor_plan`, `code_refactor_apply` (todas com `outputSchema` e `structuredContent`).
- **Comandos registrados**: `/supi-ci-status` (`src/extension.ts:62`).
- **Hooks registrados**: `session_start`, `session_shutdown`, `before_agent_start` (injeta overview oculto no 1o turno de até 2.000 tokens em `src/extension.ts:99-131`), `session_compact`, `session_tree`, `session_info_changed`, `tool_result`.

## 3. Trechos Técnicos Relevantes

Validação rigorosa de ranges e rejeição de sobreposição antes de mutar arquivos em `WorkspaceEdit` (`src/analysis/refactor/safety.ts:23-53,131-145`):

```ts
if (fe.range.start.line < 0 || fe.range.end.line < 0)
  return { safe: false, reason: `Invalid range in edit for file "${fe.file}": negative line` };
if (fe.range.end.line < fe.range.start.line ||
    (fe.range.end.line === fe.range.start.line && fe.range.end.character < fe.range.start.character))
  return { safe: false, reason: `Edit for file "${fe.file}" has end before start` };
if (hasOverlappingEdits(edit.edits))
  return { safe: false, reason: "Overlapping edits in one or more files" };
```

Revalidação de fronteira **dentro** das filas ordenadas de mutação + staging em arquivo temporário exclusivo (`flag: "wx"` preservando modo do arquivo) + `rename` atômico + rollback em ordem reversa se um arquivo posterior falhar (`src/analysis/refactor/apply.ts:64-97,263-344`):

```ts
return withAllMutationQueues(files, async () => {
  const authority = revalidateMutationAuthority(files, options.authorizedMutationRoots);
  if (authority.kind === "unavailable") return { kind: "error", reason: authority.reason };
  const validation = validateEditAgainstFiles(edit);
  if (!validation.safe) return { kind: "error", reason: validation.reason };
  // ...
  writeFileSync(stagedFile, content, { encoding: "utf-8", flag: "wx", mode: statSync(file).mode & 0o777 });
  // ...
  for (const [file, stagedFile] of sortedStaged) { renameSync(stagedFile, file); committedFiles.push(file); }
  // catch -> rollbackCommittedFiles(committedFiles, originalContents)
});
```

Comparação direta com PR #464 (`packages/coding-agent/src/extensions/lsp/actions.ts:145-231`):

1. `positionToOffset` (`L145-L160`) **faz clamp silencioso** de linhas e colunas fora do intervalo (`Math.max(0, Math.min(...))`), não valida `end < start` e `applyTextEditsToContent` (`L163-L178`) **não rejeita edições sobrepostas** — se um servidor LSP retornar ranges inválidos ou sobrepostos, o arquivo é corrompido silenciosamente.
2. `validateWorkspaceBoundary` (`L193-L196`) executa **antes** de adquirir `withOrderedFileMutationQueues` (`L221`), deixando uma janela TOCTOU entre checagem de symlink/caminho e escrita.
3. A escrita multi-arquivo (`L213-L217`) usa `fs.writeFile` direto em loop **sem staging temporário, sem preservação explícita de permissões e sem rollback** caso o arquivo `k` falhe após `0..k-1` já terem sido sobrescritos.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` HIGH, `2` MEDIUM (`pi-package-manifest` em `package/package.json`, `pi-extension-code` em `package/src/extension.ts`), `0` LOW.
- **Inspeção manual**:
  - Empacota 4 JARs Java binários opacos (`3,1 MiB` em `gradle-helper/lib/*.jar`) e executa `java` + Gradle Tooling API quando o usuário aprova (`src/gradle/consent.ts:76-97` exige consentimento duplo: project-trust do Pi + `gradleObservation: "allow"` em `.pi/supi/config.json`, admitindo que builds Gradle podem executar código arbitrário).
  - Spawna servidores LSP configurados e processo Node filho para Tree-sitter; sem telemetria nem rede própria no runtime da extensão.
  - A lógica de `refactor/apply.ts` e `refactor/safety.ts` é excepcionalmente defensiva (anti-TOCTOU, anti-overlap, `flag: "wx"`, rollback).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: **`6.413` tokens estimados** (8 tools sempre registradas no startup sem carregamento diferido + overview oculto de até 2.000 tokens injetado no primeiro turno via `before_agent_start`).
- **Latência**: pesada se adotado integralmente (Tree-sitter em subprocesso Node, varredura de até 10.000 arquivos no overview inicial com deadline de 10s, possível invocação JVM/Gradle). A adoção isolada do endurecimento em `lsp/actions.ts` tem latência desprezível (<1 ms de checagem em memória + rename no mesmo filesystem).
- **Manutenção**: inviável absorver o pacote (`477.988` LOC, `1.351` arquivos, 8 pacotes bundlados, 4 JARs Java); já o endurecimento *clean-room* em `lsp/actions.ts` adiciona ~70 LOC sem dependências externas.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package.json:5`, licenças de terceiros em `gradle-helper/licenses/`).
- **Viabilidade**: totalmente compatível para adoção *clean-room* dos invariantes de segurança em `applyWorkspaceEdit`.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Capacidade | `@mrclrchtr/supi-code-intelligence` 16.0.0 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Navegação LSP, ações e honestidade | 8 tools sempre ativas (`6.413` tok/turno) + 462 arquivos `supi-lsp` | `extensions/lsp/` + `extensions/syntax-check/` + PR #464 Achado 13 (`budget.ts`, `post-edit.ts`, `actions.ts`, `cascade.ts`, `provenance.ts`) | `nycode` muito mais enxuto e já cobre o essencial |
| Tree-sitter + Gradle JARs + Overview 1o turno | 185 arquivos WASM + 3,1 MiB JARs + até 2.000 tok no 1o turno | Rejeitado por anti-bloat (sem JVM/WASM/overview automático) | Bloat desnecessário |
| **Validação estrita + atomicidade/rollback em `applyWorkspaceEdit`** | `src/analysis/refactor/{safety.ts:23-145,apply.ts:58-98,263-345}`: rejeita ranges negativos/invertidos/fora-dos-limites/sobrepostos, revalida fronteira *dentro* das filas de mutação, staging `wx` + `rename` + rollback reverso | **Lacuna real em PR #464** (`packages/coding-agent/src/extensions/lsp/actions.ts:145-231`): clamp silencioso, aceita sobreposição, valida fronteira antes do lock (TOCTOU) e faz `fs.writeFile` direto sem staging nem rollback | **Endurecimento cirúrgico Classe A** |

## 8. Veredito, Ação e Classe

- **Veredito**: `ADOTAR ideia (clean-room)` (apenas os invariantes de validação/atomicidade/rollback em `applyWorkspaceEdit`; rejeitar o pacote, as 8 tools, o Tree-sitter bundlado, os JARs Gradle e o overview de 1o turno).
- **Ação**: Endurecer `applyTextEditsToContent` e `applyWorkspaceEdit` em PR #464 (`packages/coding-agent/src/extensions/lsp/actions.ts:145-231`) para: (1) rejeitar ranges negativos, invertidos (`end < start`), fora das linhas/colunas reais do arquivo ou sobrepostos em vez de fazer clamp silencioso; (2) executar `validateWorkspaceBoundary` *dentro* de `withOrderedFileMutationQueues` (eliminando TOCTOU); (3) gravar arquivos transformados em temporários irmãos com `flag: "wx"` preservando permissões, confirmar via `rename` atômico e executar rollback reverso em caso de falha parcial.
- **Classe**: `A` (`0` tok/turno, `0` dependências novas, puramente interno ao executor de escrita de `WorkspaceEdit` em `lsp/actions.ts`, fora de prompt/schema/loop).
