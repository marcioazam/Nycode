# Leitura integral: packages-latex

OpenCode `fc31a485`. 8/8 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (2)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/latex/src/limits.ts:3-40` | \[S\] limites de entrada do LaTeX: fonte acima de DEFAULT\_MAX\_SOURCE\_LENGTH (100000 caracteres) ou aninhamento acima de DEFAULT\_MAX\_NESTING\_DEPTH (256 níveis) é recusada antes do parse; limites inteiros inválidos geram RangeError. | C (R36): LaTeX |
| `packages/latex/src/parser.ts:69-121` | \[S\] expansão de macros do usuário limitada por maxExpand (padrão 100 passes) e maxExpandedLength (padrão igual a maxSourceLength), com erro explícito ao exceder; a profundidade é checada de novo após a expansão. | C (R36): LaTeX |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/latex/src/layout.ts` | 673 | `}` | layout 2D de fórmulas matemáticas em células de terminal | U | N |
| `packages/latex/src/limits.ts` | 40 | `}` | validação de limites de tamanho e aninhamento do LaTeX | S | S |
| `packages/latex/src/markdown.ts` | 116 | `}` | renderizador de blocos LaTeX com última fórmula válida no streaming | U | N |
| `packages/latex/src/parser.ts` | 598 | `}` | parser LaTeX e expansão de macros | S | S |
| `packages/latex/src/plugin.ts` | 14 | `})` | registra o renderizador LaTeX no plugin TUI | U | N |
| `packages/latex/src/render.ts` | 11 | `}` | funções públicas de render LaTeX | U | N |
| `packages/latex/src/symbols.ts` | 315 | `}` | tabelas de símbolos, operadores e delimitadores | U | N |
| `packages/latex/src/types.ts` | 97 | `}` | tipos do parser e do layout LaTeX | U | N |
