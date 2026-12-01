# Leitura integral: packages-merman

OpenCode `fc31a485`. 63/63 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (0)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/merman/script/layout-audit.ts` | 98 | `}` | gera relatório de auditoria de layout | U | N |
| `packages/merman/src/core/canvas.ts` | 228 | `}` | grade de células do diagrama com limite de células | U | N |
| `packages/merman/src/core/color/style.ts` | 56 | `}` | mistura e rampas de cor do diagrama | U | N |
| `packages/merman/src/core/drawing.ts` | 301 | `}` | desenho de bordas, setas e linhas do diagrama | U | N |
| `packages/merman/src/core/geometry.ts` | 347 | `}` | primitivas geométricas ortogonais do diagrama | U | N |
| `packages/merman/src/core/mermaid.ts` | 38 | `import { decodeHTMLStrict } from "entiti` | divisão de linhas e decodificação de texto Mermaid | U | N |
| `packages/merman/src/core/render-grid.ts` | 51 | `}` | converte a grade em texto estilizado | U | N |
| `packages/merman/src/core/spatial.ts` | 243 | `}` | índice espacial de colisão para rotas e caixas | U | N |
| `packages/merman/src/core/text-lines.ts` | 32 | `}` | quebra de linhas e itálico em texto de diagrama | U | N |
| `packages/merman/src/core/text.ts` | 44 | `}` | largura e medida de texto de diagrama | U | N |
| `packages/merman/src/detect.ts` | 17 | `}` | detecta o tipo de diagrama Mermaid | U | N |
| `packages/merman/src/diagnostics.ts` | 16 | `}` | erro de sintaxe Mermaid | U | N |
| `packages/merman/src/flowchart/drawing.ts` | 340 | `}` | desenha nós, arestas e subgrafos do fluxograma | U | N |
| `packages/merman/src/flowchart/labels.ts` | 144 | `}` | posiciona rótulos de arestas do fluxograma | U | N |
| `packages/merman/src/flowchart/layout.ts` | 1428 | `}` | layout de fluxogramas com faixas, subgrafos e rotas | U | N |
| `packages/merman/src/flowchart/options.ts` | 12 | `}` | opções de render do fluxograma | U | N |
| `packages/merman/src/flowchart/parser.ts` | 467 | `}` | parser Mermaid de fluxogramas | U | N |
| `packages/merman/src/flowchart/render.ts` | 10 | `}` | renderiza o fluxograma para texto | U | N |
| `packages/merman/src/flowchart/routing.ts` | 1543 | `}` | roteamento de arestas, rótulos e bordas de subgrafos | U | N |
| `packages/merman/src/flowchart/style.ts` | 79 | `}` | cores e estilos do fluxograma | U | N |
| `packages/merman/src/flowchart/types.ts` | 65 | `export type FlowchartEdgeDirection = Dia` | tipos do fluxograma | U | N |
| `packages/merman/src/gantt/diagram.ts` | 8 | `}` | ponto de entrada do render Gantt | U | N |
| `packages/merman/src/gantt/drawing.ts` | 191 | `}` | desenha eixo, tarefas e rótulos do Gantt | U | N |
| `packages/merman/src/gantt/parser.ts` | 161 | `}` | parser Mermaid de diagramas Gantt | U | N |
| `packages/merman/src/gantt/render-grid.ts` | 17 | `}` | renderiza a grade Gantt em texto ou estilo | U | N |
| `packages/merman/src/gantt/style.ts` | 36 | `}` | cores e trilhas do Gantt | U | N |
| `packages/merman/src/gantt/types.ts` | 44 | `export type GanttCellStyle = GanttBaseCe` | tipos do diagrama Gantt | U | N |
| `packages/merman/src/gitgraph/diagram.ts` | 8 | `}` | ponto de entrada do render de gitGraph | U | N |
| `packages/merman/src/gitgraph/drawing.ts` | 234 | `}` | desenha a grade de ramos e commits | U | N |
| `packages/merman/src/gitgraph/parser.ts` | 219 | `}` | parser Mermaid de gitGraph | U | N |
| `packages/merman/src/gitgraph/render-grid.ts` | 17 | `}` | renderiza a grade de gitGraph | U | N |
| `packages/merman/src/gitgraph/style.ts` | 37 | `}` | cores dos ramos e commits | U | N |
| `packages/merman/src/gitgraph/types.ts` | 36 | `\| "label"` | tipos do gitGraph | U | N |
| `packages/merman/src/markdown.ts` | 336 | `}` | renderizador de blocos Mermaid para OpenTUI | U | N |
| `packages/merman/src/palette.ts` | 75 | `}` | paleta de cores do diagrama a partir do tema | U | N |
| `packages/merman/src/plugin.ts` | 15 | `})` | registra o renderizador Mermaid no plugin TUI | U | N |
| `packages/merman/src/sequence/diagram.ts` | 8 | `}` | ponto de entrada do render de sequência | U | N |
| `packages/merman/src/sequence/drawing.ts` | 287 | `}` | desenha a grade de sequência | U | N |
| `packages/merman/src/sequence/options.ts` | 8 | `}` | normaliza a folga mínima entre participantes | U | N |
| `packages/merman/src/sequence/parser.ts` | 282 | `}` | parser Mermaid de diagramas de sequência | U | N |
| `packages/merman/src/sequence/placement.ts` | 684 | `}` | posiciona participantes, mensagens e fragmentos | U | N |
| `packages/merman/src/sequence/render-grid.ts` | 22 | `}` | renderiza a grade de sequência | U | N |
| `packages/merman/src/sequence/style.ts` | 81 | `}` | cores e desvanecimento da sequência | U | N |
| `packages/merman/src/sequence/types.ts` | 74 | `\| "noteBadge"` | tipos do diagrama de sequência | U | N |
| `packages/merman/src/state/diagram.ts` | 8 | `}` | ponto de entrada do render de estado | U | N |
| `packages/merman/src/state/drawing.ts` | 360 | `}` | desenha caixas, transições e notas de estado | U | N |
| `packages/merman/src/state/endpoint.ts` | 15 | `}` | marcadores de início e fim de estado | U | N |
| `packages/merman/src/state/layout.ts` | 1134 | `}` | layout de diagramas de estado: caixas, notas e composições | U | N |
| `packages/merman/src/state/note.ts` | 59 | `}` | conector das notas de estado | U | N |
| `packages/merman/src/state/options.ts` | 11 | `}` | normaliza o espaçamento mínimo entre estados | U | N |
| `packages/merman/src/state/parser.ts` | 224 | `}` | parser Mermaid de diagramas de estado | U | N |
| `packages/merman/src/state/render-grid.ts` | 22 | `}` | renderiza a grade de estado em texto ou estilo | U | N |
| `packages/merman/src/state/routing.ts` | 1523 | `}` | roteamento e rótulos das transições de estado | U | N |
| `packages/merman/src/state/search.ts` | 103 | `}` | busca de caminho ortogonal com orçamento de visitas | U | N |
| `packages/merman/src/state/style.ts` | 52 | `}` | cores e estilos do diagrama de estado | U | N |
| `packages/merman/src/state/types.ts` | 63 | `export type StateCellStyle = BaseStateCe` | Tipos de diagrama de estado para renderização no terminal | U | N |
| `packages/merman/src/state/visible-model.ts` | 77 | `}` | modelo visível com marcadores ocultos colapsados | U | N |
| `packages/merman/src/timeline/diagram.ts` | 8 | `}` | ponto de entrada do render de linha do tempo | U | N |
| `packages/merman/src/timeline/drawing.ts` | 109 | `}` | desenha a grade da linha do tempo | U | N |
| `packages/merman/src/timeline/parser.ts` | 119 | `}` | parser Mermaid de linha do tempo | U | N |
| `packages/merman/src/timeline/render-grid.ts` | 17 | `}` | renderiza a grade da linha do tempo | U | N |
| `packages/merman/src/timeline/style.ts` | 36 | `}` | cores e desvanecimento da linha do tempo | U | N |
| `packages/merman/src/timeline/types.ts` | 31 | `export type TimelineCellStyle = Timeline` | tipos da linha do tempo | U | N |
