# 03. Edit: Kimi Code x Nycode

Escopo: a ferramenta de edição por substituição (schema, codificação, finais de linha, correspondência).

## Kimi Code

1. Schema de uma substituição por chamada: `old_string`, `new_string`, `replace_all`
   (`packages/agent-core-v2/src/agent/tools/edit/edit.ts:12`, `:23`); descrição de 50 tokens (`edit.md`).
2. `EditTool` (`packages/agent-core-v2/src/agent/tools/edit/editTool.ts:119`) recusa `old_string == new_string` e
   delega a `FileEditService`, que lê com `errors: 'strict'` e `preserveBOM: true`
   (`packages/agent-core-v2/src/app/edit/fileEditService.ts:22`): arquivo não UTF-8 é recusado sem tocar bytes.
3. Final de linha preservado pelo `TextModel` (`packages/agent-core-v2/src/app/edit/textModel.ts:8`, `:41`).
4. Sem correspondência aproximada: a cópia precisa ser exata. Desde a 2.6.0 não exige reler o arquivo antes de editar
   nem proíbe várias edições no mesmo arquivo (`apps/kimi-code/CHANGELOG.md`, 2.6.0).

## Nycode

1. Schema com lista de edições num arquivo: `path` + `edits[]` de `oldText`/`newText`
   (`packages/coding-agent/src/core/tools/edit.ts:20-34`); 238 tokens com o schema completo (`medicoes`).
2. Lê com `buffer.toString("utf-8")` (`edit.ts:211`), separa o BOM (`splitBom`, `:215`) e regrava o arquivo inteiro.
   Bytes não UTF-8 viram U+FFFD em todo o arquivo, não só no trecho editado.
3. Final de linha preservado por linha, inclusive arquivos mistos (`applyReplacementsToOriginal`,
   `packages/coding-agent/src/core/tools/edit-diff.ts:21`, `getLineEndingAt` em `:64`).
4. Correspondência aproximada progressiva (aspas tipográficas, espaços) em `normalizeForFuzzyMatch`
   (`edit-diff.ts:77`).

## Diferenças

| Aspecto | Kimi Code | Nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Lote | 1 substituição por chamada | várias por chamada | nycode: menos voltas em edições múltiplas |
| Arquivo não UTF-8 | recusa sem tocar | corrompe o arquivo inteiro com U+FFFD | Kimi: o Nycode perde dados em arquivos Latin-1 ou binários |
| Finais de linha mistos | preservados | preservados por linha | empate |
| Tolerância de cópia | exata | aproximada | nycode: menos falhas de correspondência |
| Custo do schema | 50 tokens de descrição + schema Zod | 238 tokens com schema | Kimi mais curto; o Nycode compensa com lote |

## Impacto

- Tokens: neutro para o achado A.
- Assertividade: neutra; o achado evita corrupção silenciosa.
- Latência: neutra.
- Manutenção: muito baixa (um `TextDecoder` com `fatal: true`).

## Candidatos a achado

1. **KB1. Recusar edição e escrita parcial em arquivo não UTF-8** (A): decodificar com `TextDecoder("utf-8", { fatal: true })`
   e devolver erro explicando a codificação, sem regravar. Custo: P (`packages/coding-agent/src/core/tools/edit.ts`).
   Novo; o zcode achado 24 trata `read-before-edit`, não codificação.
2. **KB2. Edição única com `replace_all`** (C): o lote do Nycode já é mais econômico em voltas.
3. **KB3. Remover a correspondência aproximada** (C): o Kimi não tem; no Nycode ela reduz falhas e já está coberta por
   testes.

## Veredito

O `edit` do Nycode é melhor em lote e tolerância, mas corrompe arquivos não UTF-8; KB1 é classe A de custo mínimo.
