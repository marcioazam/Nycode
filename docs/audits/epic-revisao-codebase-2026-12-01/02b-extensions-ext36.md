# Revisao de codigo — `EXT36` (`extensions/transcript-rendering/{motion,question,mcp,memory,frame,run}`)

- **Lane**: `EXT36`
- **Prefixo de achados**: `U02-EXT36`
- **Escopo**:
  - `packages/coding-agent/src/extensions/transcript-rendering/{motion,question,mcp,memory,frame,run}/**` (13 arquivos)
  - `packages/coding-agent/test/extensions/transcript-rendering/{motion,question,mcp,memory,frame,run}/**` (5 arquivos iniciais)
- **Baseline de referencia (`progresso.md` / brief)**: HEAD `fe5e1035f` (com merge staged de `origin/main` `ab160f5f3`), `./test.sh` verde em `eecf17bb4`.
- **Regra do dono (2026-12-02)**: nenhum comando de execucao (testes, `tsc`, build, cobertura ou `structure.py`) rodado pela lane; apenas leitura, `rg`, `codegraph`, `git status`/`git diff` e formatacao via `biome check --write` nos arquivos proprios.

## Inventario

| Arquivo (`packages/coding-agent/`) | Linhas iniciais | Linhas finais | Lido por inteiro | Achados |
| --- | ---: | ---: | :---: | --- |
| `src/extensions/transcript-rendering/frame/result-frame.ts` | 116 | 117 | sim | U02-EXT36-006 |
| `src/extensions/transcript-rendering/frame/rise-in.ts` | 13 | 39 | sim | U02-EXT36-003 |
| `src/extensions/transcript-rendering/mcp/mcp-line.ts` | 139 | 141 | sim | U02-EXT36-004, U02-EXT36-006 |
| `src/extensions/transcript-rendering/memory/memory-line.ts` | 132 | 137 | sim | — |
| `src/extensions/transcript-rendering/motion/chrome.ts` | 165 | 174 | sim | U02-EXT36-002 |
| `src/extensions/transcript-rendering/motion/motion.ts` | 368 | 375 | sim | U02-EXT36-004, U02-EXT36-005 |
| `src/extensions/transcript-rendering/motion/shell.ts` | 361 | 366 | sim | U02-EXT36-004 |
| `src/extensions/transcript-rendering/motion/streaming-text.ts` | 335 | 332 | sim | U02-EXT36-007 |
| `src/extensions/transcript-rendering/motion/text-marks.ts` | 162 | 162 | sim | — |
| `src/extensions/transcript-rendering/motion/tool-live-state.ts` | 117 | 117 | sim | — |
| `src/extensions/transcript-rendering/motion/wordmark.ts` | 153 | 149 | sim | U02-EXT36-004 |
| `src/extensions/transcript-rendering/question/answer-block.ts` | 154 | 141 | sim | U02-EXT36-003, U02-EXT36-007 |
| `src/extensions/transcript-rendering/run/run-strip.ts` | 107 | 101 | sim | U02-EXT36-001, U02-EXT36-003, U02-EXT36-006 |
| `test/extensions/transcript-rendering/motion/chrome.test.ts` | 100 | 108 | sim | U02-EXT36-002 |
| `test/extensions/transcript-rendering/motion/motion.test.ts` | 284 | 284 | sim | — |
| `test/extensions/transcript-rendering/motion/shell.test.ts` | 174 | 174 | sim | — |
| `test/extensions/transcript-rendering/motion/streaming-text.test.ts` | 375 | 385 | sim | — |
| `test/extensions/transcript-rendering/motion/text-marks.test.ts` | 196 | 196 | sim | — |

## Achados

Revisão concluída pelo orquestrador em 2026-12-05 (as lanes de Gemini ficaram sem cota; a lane original identificou
`U02-EXT36-001..011` mas não os registrou, e a sessão guardada não os tem). Numeração refeita a partir da leitura
integral das 13 fontes.

| ID | Sev. | Arquivo | Achado | Correção | Status |
| --- | --- | --- | --- | --- | --- |
| U02-EXT36-001 | alta | `run/run-strip.ts` | `nome` e `cmd` vêm dos argumentos do modelo (`args.name`, `args.command`) e iam crus para a linha: OSC 52, OSC 8, limpeza de tela e controles bidi chegavam ao terminal. As linhas irmãs (`mcp-line`, `memory-line`, `answer-block`) já sanitizam | `sanitizarTextoPlano` numa linha só em `cmdDe` e no desenho (`plano`) | corrigido |
| U02-EXT36-002 | alta | `motion/chrome.ts` | `todoLinha` desenhava `args.action`, `args.id` e `args.text` crus | mesmo `plano` sobre ação, id e texto | corrigido |
| U02-EXT36-003 | média | `run/run-strip.ts`, `question/answer-block.ts` | a lógica "nasce uma vez por chave" (mapa, teto 300, progresso) e `NASCE_MS = 450` estavam copiadas nos dois e em `frame/rise-in.ts` | `progressoNasce` e `esmaeceLinhas` em `frame/rise-in.ts`, dono único de `NASCE_MS` | corrigido |
| U02-EXT36-004 | baixa | `motion/motion.ts` + 6 arquivos | a curva cúbica de saída estava em 5 cópias (`rise-in`, `mcp-line`, `shell`, `answer-block`, `run-strip` inline) e a de entrada e saída em 3 (`motion`, `streaming-text.tintaAlfa`, `wordmark.easeIO`) | `easeOut` e `easeInOut` exportados de `motion.ts` | corrigido |
| U02-EXT36-005 | baixa | `motion/motion.ts` | `Rgb = readonly number[]` obrigava 17 `!` de índice | a tupla espalha para `queued-messages/index.ts:153`, `header.ts:62,112`, `index.ts:167-168` e `motion.test.ts:58,61`, que produzem `number[]`; revertida para não sair da célula | decisão do dono: vale tipar `Rgb` como tupla `[number, number, number]` aceitando o ripple fora da célula? |
| U02-EXT36-006 | baixa | `run/run-strip.ts`, `mcp/mcp-line.ts`, `frame/result-frame.ts` | asserções não nulas (`rec!.startedAt!`, `st.uiMcpVisto!`, `fim!`, `servidor!`, `t.bg!`, `e.sintaxe!`, `e.erro!`) contra a ADR-0037 | estreitamento por variável local; `fundoNeutro` para o `bg` opcional | corrigido |
| U02-EXT36-007 | baixa | `question/answer-block.ts`, `motion/streaming-text.ts` | `as never` para passar o tema a `dicaTecla` e a cor a `shimmerText` | removidos (os tipos já batiam) | corrigido |

## TDD

- U02-EXT36-001: `run-strip.test.ts` "nome e comando do modelo saem sem sequências de terminal" (vermelho antes da
  correção, verde depois).
- U02-EXT36-002: `chrome.test.ts` "todoLinha draws the model's action, id and text without terminal sequences"
  (idem).
- U02-EXT36-003..007 são refatorações sem mudança de comportamento: cobertas pelos testes existentes de entrada
  (`run-strip.test.ts`, `answer-block.test.ts`, `mcp-line.test.ts`, `result-frame.test.ts`, `motion.test.ts`,
  `streaming-text.test.ts`).

## Estrutura

- **Antes**: 0 violacoes nos caminhos proprios (13 arquivos `src` + 5 arquivos `test`; max 375 linhas/arquivo; max 7 arquivos diretos em `src/extensions/transcript-rendering/motion`).
- **Depois**: 0 violações; `frame/rise-in.ts` ganha `progressoNasce` e `esmaeceLinhas`, nenhum arquivo novo.

## Mapa de renomeacoes

Nenhuma renomeação. Removidos: `NASCE_MS` de `run/run-strip.ts` e `question/answer-block.ts` (dono: `frame/rise-in.ts`); `ease` locais. Exportados: `easeOut`, `easeInOut` (`motion/motion.ts`).

## Tipagem estrita (ADR-0037)

Removidos 9 `!` (`run-strip`, `mcp-line`, `result-frame`, `chrome`) e 2 `as never` (`answer-block`, `streaming-text`). Restam os 17 `!` de índice em `motion.ts` (U02-EXT36-005, pendente).

## Testes

Orquestrador, 2026-12-05: os dois testes novos falharam antes da correção (`chrome.test.ts` e `run-strip.test.ts`, 2 failed | 11 passed) e passaram depois; `test/extensions/transcript-rendering` 32 arquivos, 321 passed, 1 skipped; `tsc --noEmit` 0 erros.

## Achados herdados

Nenhum achado em `docs/audits/plano-remediacao-2026-11-27.md` referencia `transcript-rendering`.

## Ripples fora do escopo

- `extensions/hook-message-view/index.ts:336` e `extensions/queued-messages/index.ts:156` ainda têm a própria cópia de
  `NASCE_MS = 450` e da curva cúbica; o dono é `transcript-rendering/frame/rise-in.ts`.
- `extensions/transcript-rendering/tools/other-tools.ts` (EXT37) monta `RunVisto.nome` cru; a sanitização ficou no
  desenho (`bandaRun`), que é o único consumidor.
- U02-EXT36-005 (tupla `Rgb`): ripples listados na tabela de achados.

## Candidatos a teste de propriedade

`sanitizarTextoPlano` composto com `replace(/\s+/g, " ")`: para qualquer string, a saída não tem bytes de controle C0/C1 nem bidi (não escrito nesta célula).

## O que nao foi feito e por que

- Cobertura e o `./test.sh` completo ficam para o gate final do épico.
- U02-EXT36-005 (tupla `Rgb`) não aplicado: sai da célula; virou `decisão do dono` na tabela de achados.

## Diario

- 2026-12-04: Leitura integral do brief `extensions-review.md`, tabela de particao (`EXT36`), `contrato-de-lane.md`, `AGENTS.md`, ADRs `0034..0039` e relatorio modelo `01b-coding-agent-core-rest-a.md`. Inventario inicial levantado (18 arquivos, 3451 linhas) e relatorio checkpoint criado. Proximo passo: ler os arquivos de `frame/`, `mcp/`, `memory/`, `question/`, `run/` e contexto vizinho de `transcript-rendering`.
- 2026-12-04: Concluida a leitura integral de todos os 18 arquivos proprios (`13 src` + `5 test`), de `_shared/ui/a11y.ts` e dos chamadores em `EXT37` (`tools/builtin.ts`, `tools/other-tools.ts`, `tools/cards/*.test.ts`). Revalidados os 4 achados herdados sob o antigo prefixo `ui-visual/` (`S02R5-1`, `S02R5-4`, `S02R1-2`, `S02R4-5` — todos `corrigido de fato`) e identificados `U02-EXT36-001..011`. Proximo passo: Lote 1 (`run`, `mcp`, `memory`, `question`, `frame`) — escrever testes TDD/propriedade primeiro e aplicar correcoes.
- 2026-12-05: lane caiu sem cota; o orquestrador refez a revisão, aplicou U02-EXT36-001..004, 006, 007 com TDD e registrou 005 como pendente.
- 2026-12-05: lane R1 (closure) releu integralmente os 18 arquivos (13 src + 5 test) contra o contrato de lane: confirmadas no código as correções de U02-EXT36-001..004, 006, 007 e os dois testes TDD (`run-strip.test.ts`, `chrome.test.ts`). Verificado que `startedAt` do registro de runs é relógio de parede (`Date.now`, `src/extensions/run/registry.ts:91`), coerente com `Date.now() - inicio` em `run-strip.ts`. Nenhum achado novo: linhas do modelo sanitizadas, caches e mapas com teto, relógio único sem vazamento (assinante que devolve false sai; `reiniciar` limpa), sem `any` nem `as never` nos arquivos próprios. Linhas da tabela de inventário viraram `sim`; 005 virou `decisão do dono` (nenhum achado fica pendente).
