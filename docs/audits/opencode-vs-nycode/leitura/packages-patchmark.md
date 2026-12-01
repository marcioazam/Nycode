# Leitura integral: packages-patchmark

OpenCode `fc31a485`. 8/8 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (0)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/patchmark/scripts/fuzz-differential.ts` | 57 | `if (coreDiffs > 0 \|\| gfmDiffs > 0) proce` | fuzz diferencial de parser Markdown contra referências | U | N |
| `packages/patchmark/src/blocks.ts` | 967 | `}` | parser de blocos CommonMark com árvore persistente | U | N |
| `packages/patchmark/src/heal.ts` | 251 | `}` | cura de marcadores inline incompletos no streaming | U | N |
| `packages/patchmark/src/html.ts` | 302 | `}` | renderização de blocos e inlines para HTML | U | N |
| `packages/patchmark/src/index.ts` | 16 | `} from "./types"` | reexporta a API pública do patchmark | U | N |
| `packages/patchmark/src/inline.ts` | 1247 | `}` | parser inline CommonMark com delimitadores e autolinks | U | N |
| `packages/patchmark/src/stream.ts` | 962 | `}` | stream incremental de blocos Markdown para a UI | U | N |
| `packages/patchmark/src/types.ts` | 147 | `}` | tipos de blocos, inlines e frames do patchmark | U | N |
